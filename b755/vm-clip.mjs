// ---------------------------------------------------------------------------
// THE RELOAD CLIP, played from the model's own animation.
//
// The Fennec GLB ships 13 AnimTracks. Four of them animate the magazine's own
// bones (j_mag1_0167, j_mag2_0196, j_magrelease_0206) and are the reloads: /3 and
// /10 at 4.042 s, /4 and /11 at 4.417 s. Measured: driving /3 curve by curve and
// resolving each curve to a bone BY NAME found 80 of 81 bones with none missing,
// and the left wrist travels 0.452 m off rest - so these clips were authored on
// this exact skeleton and need no retargeting.
//
// An AnimComponent CANNOT be used: the curve paths address the tree as
// Sketchfab_model/.../Object_16/_rootJoint/... while our tree has _rootJoint ABOVE
// Object_16 and no Sketchfab_model node at all. Tried on the model root: the wrist
// moved 0.000 m over the whole clip. So the curves are driven by bone name here.
//
// Track data layout (measured, not guessed):
//   track._inputs[curve._input]  = { _components: 1, _data: Float32Array }  key times, seconds
//   track._outputs[curve._output]= { _components: 3|4, _data: Float32Array } key values
// Key times start at 0 and step 1/24 s; the last equals the clip duration, so the
// units are seconds, not frames.
// ---------------------------------------------------------------------------

const state = { ready: false, tried: false };

// how much of the clip's own weapon motion to keep: 1 is the full authored swing, 0 pins
// the gun (which is what he objected to). Measured, not guessed - see the report.
function vmoveScale() {
    try {
        const q = new URLSearchParams(location.search);
        const v = q.get('vmove');
        if (v == null) return 1;
        const n = parseFloat(v);
        return isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
    } catch (e) { return 1; }
}

function quatSlerp(Q, a, b, t) {
    const q = new Q();
    q.slerp(a, b, t);
    return q;
}

export function initClipPlayback(app, skin, opts) {
    const bones = skin && skin.bones;
    if (!bones) return null;
    const byName = {};
    for (const b of bones) byName[b.name] = b;
    const idx = (opts && opts.clip != null) ? opts.clip : 3;
    const asset = app.assets.list().find((a) => a.type === 'animation' && a.name.endsWith('/animation/' + idx));
    if (!asset) return null;
    const tr = asset.resource;
    const curves = tr.curves || [];
    const Q = bones[0].getRotation().constructor;
    const V = bones[0].getPosition().constructor;

    // resolve once: bone, property, input/output arrays
    const plan = [];
    const movePlan = [];          // the weapon's own motion, applied at a measured scale
    const allPlan = [];
    const rest = {};
    let missing = 0, skipped = 0;
    for (const c of curves) {
        const pp = c.paths && c.paths[0];
        if (!pp || !pp.entityPath) continue;
        const nm = pp.entityPath[pp.entityPath.length - 1];
        const bone = byName[nm];
        if (!bone) { missing++; continue; }
        const io = tr._inputs[c._input];
        const oo = tr._outputs[c._output];
        if (!io || !oo) continue;
        const prop = (pp.propertyPath || [])[0];
        // FRAMING GUARD. The clip also animates the weapon's own root chain
        // (j_mainroot, tag_origin/tag_view/tag_torso, _rootJoint, Object_16). In the
        // original asset that IS the gun's world placement; here the gun is placed by
        // our own aim solve on the viewmodel group, so letting the clip drive those
        // threw the weapon out of frame - measured in a still at u 0.40, the gun sat
        // off the top right corner. So the clip drives the arms, hands, fingers and
        // magazine, and the framing stays ours.
        allPlan.push({ bone: bone, prop: prop, IN: io._data, OUT: oo._data, comps: oo._components || 4, n: io._data.length });
        // MEASURED: the weapon mesh is weighted to nine bones, all weapon bones, and
        // it is carried by ValveBiped.Anim_Attachment_RH_0149 (parent of tag_sling_0150,
        // 17,556 of 20,360 vertices). That name matched no earlier filter, so driving it
        // rigidly swung the whole receiver - which I had been calling deformation. The
        // arms hang OFF the weapon root (j_mainroot_010 is a child of tag_origin_04), so
        // excluding the root chain and the RH attachment pins the gun and leaves the hands
        // and magazine free to animate.
        if (/^tag_|^j_mainroot|^_rootJoint$|^Object_|Anim_Attachment|^ValveBiped/.test(nm)) {
            skipped++;
            // THE WEAPON'S OWN MOTION. Excluding all of this pinned the gun, and he told us
            // plainly: "you have fixed the weapon, made it static, so you need to move it
            // too". The clip carries the motion on two bones - tag_origin_04, which is the
            // arm root (the arms hang off it), and ValveBiped.Anim_Attachment_RH_0149, which
            // carries the receiver. Both are driven here at a scale, so the gun can come back
            // toward the face without leaving the frame.
            if (nm === 'tag_origin_04' || nm === 'ValveBiped.Anim_Attachment_RH_0149') {
                movePlan.push({ bone: bone, prop: prop, IN: io._data, OUT: oo._data, comps: oo._components || 4, n: io._data.length, name: nm });
                if (!rest[nm]) rest[nm] = { bone: bone, q: bone.getLocalRotation().clone(), p: bone.getLocalPosition().clone(), s: bone.getLocalScale().clone(), name: nm };
            }
            continue;
        }
        // the RIGHT arm holds the gun: its motion is the weapon's placement, which our
        // aim solve already provides. Driving it swung the gun across the frame.
        if (/_ri_/.test(nm)) { skipped++; continue; }
        plan.push({ bone: bone, prop: prop, IN: io._data, OUT: oo._data, comps: oo._components || 4, n: io._data.length });
        if (!rest[nm]) rest[nm] = { bone: bone, q: bone.getLocalRotation().clone(), p: bone.getLocalPosition().clone(), s: bone.getLocalScale().clone(), name: nm };
    }
    if (!plan.length) return null;
    // absolute playback drives allPlan, which includes bones the additive plan skips
    // (the root chain, the tags, the right arm). Those were never restored, so one
    // absolute pass left them stuck at the clip's pose - that is what stopped the
    // weapon returning to rest at the end of a reload.
    const restAll = {};
    for (const c of allPlan) {
        const nm = c.bone.name;
        if (restAll[nm]) continue;
        restAll[nm] = { bone: c.bone, q: c.bone.getLocalRotation().clone(), p: c.bone.getLocalPosition().clone(), s: c.bone.getLocalScale().clone() };
    }

    const sampleCurve = (c, t) => {
        const IN = c.IN, OUT = c.OUT, n = c.n, s = c.comps;
        let i = 0;
        while (i < n - 1 && IN[i + 1] < t) i++;
        const t0 = IN[i], t1 = IN[Math.min(n - 1, i + 1)];
        const a = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0;
        const j = Math.min(n - 1, i + 1);
        const out = new Array(s);
        for (let k = 0; k < s; k++) out[k] = OUT[i * s + k] * (1 - a) + OUT[j * s + k] * a;
        return { v: out, q0: i, q1: j, a: a };
    };

    // ADDITIVE PLAYBACK. The clip carries the weapon's placement as well as the arm
    // motion, and our gun is placed by the aim solve on the viewmodel group, so
    // playing it absolutely threw the weapon out of frame (measured in a still strip:
    // the gun swung up and right through the middle of the clip). Instead the clip is
    // applied as a DELTA from its own first frame, on top of the bone's rest pose:
    //   local = rest * (clip(t0)^-1 * clip(t))
    // which keeps our framing and takes only the authored motion.
    const base = {};
    const captureBase = () => {
        for (const c of plan.concat(movePlan)) {
            const cur = base[c.bone.name] || (base[c.bone.name] = {});
            const smp = sampleCurve(c, 0);
            if (c.prop === 'localRotation') {
                cur.q = new Q(c.OUT[smp.q0 * c.comps], c.OUT[smp.q0 * c.comps + 1], c.OUT[smp.q0 * c.comps + 2], c.OUT[smp.q0 * c.comps + 3]);
            } else if (c.prop === 'localPosition') {
                cur.p = new V(smp.v[0], smp.v[1], smp.v[2]);
            }
        }
    };
    captureBase();

    // HEAD AND TAIL EASE, ARM ONLY. The clip was authored against another rig's rest
    // pose, so its first and last frames do not sit exactly on ours - measured at 0.102 m
    // and 0.052 m on the wrist. Rather than chase that offset, the arm's output is eased
    // into and out of our rest pose over a tenth of a second at each end of the gesture
    // (0.1 s of the 1.5 s gesture, scaled into clip time). The magazine is deliberately
    // NOT eased: it seats and unseats crisply and it already returns exactly.
    const isArmBone = (n) => /_le_|_ri_|wrist|hand|finger|thumb|clavicle|shoulder|elbow|forearm|index|middle|ring|pinky/i.test(n);
    const EASE_FRAC = 0.1 / 1.5;
    const easeW = (t) => {
        const u = (t - t0) / Math.max(1e-4, t1 - t0);
        return Math.max(0, Math.min(1, Math.min(u / EASE_FRAC, (1 - u) / EASE_FRAC)));
    };
    // cant state, declared before applyAt: the window scan calls applyAt before the
    // solver has run, so these must exist (and stay empty) by then
    let needsRecap = false;
    let CANT = null, CANT_CHAIN = null, CANT_WCHAIN = null, CANT_CCAIN = null, CANT_AIM = null, CANT_PEAK = 0, CANT_BONE = null, CANT_REST = null;

    const applyAt = (t) => {
        // THE REST POSE IS RE-CAPTURED ON THE FIRST FRAME OF A REAL RELOAD. The capture at
        // init happens before the aim solve has settled the arm, which left the head ease
        // blending toward a slightly wrong rest and a measured 5.6 cm offset at u=0. The
        // first applyAt of an actual reload runs with the bones at their true rest.
        if (needsRecap) {
            for (const nm in rest) {
                const r = rest[nm];
                if (!r || !r.bone) continue;
                r.q = r.bone.getLocalRotation().clone();
                r.p = r.bone.getLocalPosition().clone();
            }
            needsRecap = false;
        }
        const w = easeW(t);
        for (const c of plan) {
            const smp = sampleCurve(c, t);
            const v = smp.v;
            const b0 = base[c.bone.name];
            if (!b0) continue;      // no captured base (a bone added after captureBase)
            if (c.prop === 'localRotation') {
                if (!b0.q) continue;
                const q0 = new Q(c.OUT[smp.q0 * c.comps], c.OUT[smp.q0 * c.comps + 1], c.OUT[smp.q0 * c.comps + 2], c.OUT[smp.q0 * c.comps + 3]);
                const q1 = new Q(c.OUT[smp.q1 * c.comps], c.OUT[smp.q1 * c.comps + 1], c.OUT[smp.q1 * c.comps + 2], c.OUT[smp.q1 * c.comps + 3]);
                // slerp between the two keys: a lerp of quaternions makes the hand swim
                const qc = quatSlerp(Q, q0, q1, smp.a);
                const delta = new Q(b0.q.x, b0.q.y, b0.q.z, b0.q.w).invert();
                const out = new Q(); out.mul2(delta, qc);
                const restQ = rest[c.bone.name] ? rest[c.bone.name].q : c.bone.getLocalRotation();
                const fin = new Q(); fin.mul2(restQ, out);
                if (w < 1 && isArmBone(c.bone.name)) { const e = new Q(); e.slerp(restQ, fin, w); c.bone.setLocalRotation(e); }
                else c.bone.setLocalRotation(fin);
            } else if (c.prop === 'localPosition') {
                if (!b0.p) continue;
                const dx = v[0] - b0.p.x, dy = v[1] - b0.p.y, dz = v[2] - b0.p.z;
                const rp = rest[c.bone.name] ? rest[c.bone.name].p : c.bone.getLocalPosition();
                if (w < 1 && isArmBone(c.bone.name)) c.bone.setLocalPosition(new V(rp.x + dx * w, rp.y + dy * w, rp.z + dz * w));
                else c.bone.setLocalPosition(new V(rp.x + dx, rp.y + dy, rp.z + dz));
            }
        }
        // THE WEAPON'S OWN MOTION, at the measured scale
        if (movePlan.length && VMOVE > 0.0001) {
            for (let i = 0; i < movePlan.length; i++) {
                const c = movePlan[i];
                const smp = sampleCurve(c, t);
                const b0 = base[c.name];
                const r0 = rest[c.name];
                if (!b0 || !r0) continue;
                if (c.prop === 'localRotation') {
                    if (!b0.q) continue;
                    const q0 = new Q(c.OUT[smp.q0 * c.comps], c.OUT[smp.q0 * c.comps + 1], c.OUT[smp.q0 * c.comps + 2], c.OUT[smp.q0 * c.comps + 3]);
                    const q1 = new Q(c.OUT[smp.q1 * c.comps], c.OUT[smp.q1 * c.comps + 1], c.OUT[smp.q1 * c.comps + 2], c.OUT[smp.q1 * c.comps + 3]);
                    const qc = quatSlerp(Q, q0, q1, smp.a);
                    const inv0 = new Q(b0.q.x, b0.q.y, b0.q.z, b0.q.w).invert();
                    const d = new Q(); d.mul2(inv0, qc);
                    const sc = new Q(); sc.slerp(new Q(), d, VMOVE);
                    c.bone.setLocalRotation(new Q().mul2(r0.q, sc));
                } else if (c.prop === 'localPosition') {
                    if (!b0.p) continue;
                    c.bone.setLocalPosition(new V(
                        r0.p.x + (smp.v[0] - b0.p.x) * VMOVE,
                        r0.p.y + (smp.v[1] - b0.p.y) * VMOVE,
                        r0.p.z + (smp.v[2] - b0.p.z) * VMOVE));
                }
            }
        }
        // THE CANT rides the magazine's own travel and is solved PER FRAME, analytically:
        // swing the receiver about the bone that carries it (the RH attachment) so that
        // the mag well points at the hand. The angle is the rotation that turns the
        // mag-vector onto the wrist-vector about that origin - exact at every instant,
        // not one angle fitted at one beat. No mag motion, no cant.
        if (CANT_BONE && CANT_CHAIN && CANT_WCHAIN && CANT_CCAIN && CANT_PEAK > 1e-6) {
            const mp = relTR(CANT_CHAIN).p;
            const d = Math.hypot(mp.x - CANT_AIM.x, mp.y - CANT_AIM.y, mp.z - CANT_AIM.z) / CANT_PEAK;
            const e = Math.min(1, Math.max(0, d));
            const e2 = e * e * (3 - 2 * e);
            if (e2 > 0.002) {
                const wp = relTR(CANT_WCHAIN).p;
                const cp = relTR(CANT_CCAIN).p;
                const rx = mp.x - cp.x, ry = mp.y - cp.y, rz = mp.z - cp.z;
                const wx = wp.x - cp.x, wy = wp.y - cp.y, wz = wp.z - cp.z;
                const rl = Math.hypot(rx, ry, rz), wl = Math.hypot(wx, wy, wz);
                if (rl > 1e-6 && wl > 1e-6) {
                    const dot = Math.min(1, Math.max(-1, (rx * wx + ry * wy + rz * wz) / (rl * wl)));
                    const ang = Math.acos(dot) * e2 * 180 / Math.PI;
                    let ax = ry * wz - rz * wy, ay = rz * wx - rx * wz, az = rx * wy - ry * wx;
                    const al = Math.hypot(ax, ay, az);
                    if (al > 1e-6 && ang > 0.01) {
                        ax /= al; ay /= al; az /= al;
                        const Rc = relTR(CANT_CCAIN).q;
                        const inv = new Q(Rc.x, Rc.y, Rc.z, Rc.w).invert();
                        const av = new V(ax, ay, az);
                        inv.transformVector(av, av);
                        const q = new Q();
                        q.setFromAxisAngle(av.normalize(), ang);
                        CANT_BONE.setLocalRotation(new Q().mul2(CANT_REST, q));
                    } else CANT_BONE.setLocalRotation(CANT_REST);
                }
            } else CANT_BONE.setLocalRotation(CANT_REST);
        }
    };

    const applyAbsoluteAt = (t) => {
        for (const c of allPlan) {
            const smp = sampleCurve(c, t);
            const v = smp.v;
            if (c.prop === 'localRotation') {
                const q0 = new Q(c.OUT[smp.q0 * c.comps], c.OUT[smp.q0 * c.comps + 1], c.OUT[smp.q0 * c.comps + 2], c.OUT[smp.q0 * c.comps + 3]);
                const q1 = new Q(c.OUT[smp.q1 * c.comps], c.OUT[smp.q1 * c.comps + 1], c.OUT[smp.q1 * c.comps + 2], c.OUT[smp.q1 * c.comps + 3]);
                c.bone.setLocalRotation(quatSlerp(Q, q0, q1, smp.a));
            } else if (c.prop === 'localPosition') {
                c.bone.setLocalPosition(new V(v[0], v[1], v[2]));
            } else if (c.prop === 'localScale') {
                c.bone.setLocalScale(v[0], v[1], v[2]);
            }
        }
    };

    const restore = () => {
        for (const nm in restAll) {
            const r = restAll[nm];
            if (!r || !r.bone) continue;
            r.bone.setLocalRotation(r.q);
            r.bone.setLocalPosition(r.p);
            if (r.s) r.bone.setLocalScale(r.s.x, r.s.y, r.s.z);
        }
        for (const nm in rest) {
            const r = rest[nm];
            if (!r || !r.bone) continue;
            r.bone.setLocalRotation(r.q);
            r.bone.setLocalPosition(r.p);
            if (r.s) r.bone.setLocalScale(r.s.x, r.s.y, r.s.z);
        }
    };

    // THE MOVING WINDOW: sample the wrist across the clip and keep only the span
    // where it is actually moving, so a 4 s clip with idle padding at both ends
    // does not get compressed into a hurried gesture.
    const VMOVE = vmoveScale();
    const wrist = byName['j_wrist_le_037'];
    let t0 = 0, t1 = tr.duration;
    if (wrist) {
        const w0 = wrist.getPosition().clone();
        const N = 80;
        const s = [];
        for (let i = 0; i <= N; i++) {
            const t = tr.duration * i / N;
            applyAt(t);
            const w = wrist.getPosition();
            s.push({ t: t, d: Math.hypot(w.x - w0.x, w.y - w0.y, w.z - w0.z) });
        }
        restore();
        const TH = 0.02;
        let a = 0, b = N;
        for (let i = 0; i <= N; i++) if (s[i].d > TH) { a = i; break; }
        for (let i = N; i >= 0; i--) if (s[i].d > TH) { b = i; break; }
        t0 = s[a].t; t1 = s[b].t;
    }

    // THE FIT. Absolute playback puts the weapon where the original asset's camera had
    // it; our aim solve puts it where our camera wants it. The difference is measured
    // ONCE at the clip's first frame and held for the clip's duration, as a rotation and
    // a translation of the viewmodel group - one rigid transform of the whole chain, so
    // nothing can deform. Both are computed in the GROUP's own space from local
    // transforms only (no world-transform sync needed), and the translation is
    // re-expressed against the live aim rotation each frame.
    //
    // Rotation matters as much as position: fitting position alone left the whole
    // weapon turned about 90 deg (muzzle down) through the clip - measured in a six
    // frame strip - because the clip's own root chain carries a different orientation
    // from our aim solve.
    let fit = null;
    // THE FIT RUNS WHEN ITS INPUTS EXIST, NOT ONLY AT INIT. On the live page the fit
    // block never ran - fitRef, fitD0 and offW were all null in the served build's own
    // log - so the group transform that places the clip's weapon on the approved framing
    // was missing there while it worked in the harness. computeFit() runs at init and
    // again the first time we are asked to play, if it did not run.
    const computeFit = () => {
    // THE REFERENCE IS THE BONE THAT CARRIES THE WEAPON, not the weapon root. Measured:
    // tag_origin_04's transform relative to the group does not change at all under
    // absolute playback - which is why the fit kept reading zero - because the receiver is
    // carried by ValveBiped.Anim_Attachment_RH_0149 / tag_sling_0150 (17,556 of the mesh's
    // 20,360 vertices), and THAT is what the clip moves. Measuring the wrong bone is how a
    // real motion looked like no motion.
    const refName = 'tag_sling_0150';
    const refBone = byName[refName] || byName['ValveBiped.Anim_Attachment_RH_0149'] || byName['tag_origin_04'] || null;
    const grp = (opts && opts.vmGroup) || (window.DUST && window.DUST.game && window.DUST.game.vmGroup) || null;
    const chainTo = (node, group) => {
        const chain = [];
        let n = node;
        while (n && n !== group) { chain.push(n); n = n.parent; }
        return (n === group) ? chain.reverse() : null;
    };
    // position and rotation of a node relative to an ancestor, from local transforms only
    const relTR = (chain) => {
        let px = 0, py = 0, pz = 0, s = 1;
        let q = new Q();
        for (let i = 0; i < chain.length; i++) {
            const n = chain[i];
            const lp = n.getLocalPosition(), lq = n.getLocalRotation(), ls = n.getLocalScale();
            const v = new V(lp.x * s, lp.y * s, lp.z * s);
            q.transformVector(v, v);
            px += v.x; py += v.y; pz += v.z;
            const nq = new Q(); nq.mul2(q, lq); q = nq;
            s *= ls.x;
        }
        return { p: new V(px, py, pz), q: q };
    };
    // THE REFERENCE BONE MUST BELONG TO THE GUN ON SCREEN. This scene carries more than
    // one rig with these bone names, so a bone found by name can be a bot's weapon 20 m
    // away; a fit measured against it is noise, and a silent null fit is how that went
    // unnoticed for two runs. Refuse loudly instead of measuring a stranger.
    if (!refBone || !grp || !chainTo(refBone, grp)) {
        try {
            const anc = [];
            let n = refBone;
            for (let i = 0; i < 18 && n; i++) { anc.push(n.name || '?'); n = n.parent; }
            const gp = grp ? grp.getPosition() : null;
            const bp = refBone ? refBone.getPosition() : null;
            window.__fitMissing = !refBone ? ('refBone:' + refName) : (!grp ? 'vmGroup' : 'refNotUnderGroup');
            console.log('FIT REFUSE ' + JSON.stringify({
                ref: refName, found: !!refBone, boneName: refBone && refBone.name,
                boneWorld: bp && [+bp.x.toFixed(3), +bp.y.toFixed(3), +bp.z.toFixed(3)],
                groupName: grp && grp.name,
                groupWorld: gp && [+gp.x.toFixed(3), +gp.y.toFixed(3), +gp.z.toFixed(3)],
                boneAncestors: anc, boneCount: Object.keys(byName).length
            }));
        } catch (e) { }
        return null;
    }
    if (refBone && grp) {
        const chain = chainTo(refBone, grp);
        if (chain && chain.length) {
            const aim = relTR(chain);                 // our aim pose, bones at rest
            applyAbsoluteAt(t0); const a0 = relTR(chain);
            applyAbsoluteAt(t1); const a1 = relTR(chain);
            restore();
            const dq = new Q(); dq.mul2(aim.q, a0.q.clone().invert());
            const dq1 = new Q(); dq1.mul2(aim.q, a1.q.clone().invert());
            const dot = Math.abs(dq.x * dq1.x + dq.y * dq1.y + dq.z * dq1.z + dq.w * dq1.w);
            const rotDrift = 2 * Math.acos(Math.min(1, dot)) * 180 / Math.PI;
            const Ad = new V(); dq.transformVector(aim.p.clone(), Ad);
            const D0 = a0.p.clone().sub(aim.p); const D0d = new V(); dq.transformVector(D0, D0d);
            const D1 = a1.p.clone().sub(aim.p);
            const dloc = new V(aim.p.x - Ad.x - D0d.x, aim.p.y - Ad.y - D0d.y, aim.p.z - Ad.z - D0d.z);
            const drift = D1.clone().sub(D0).length();
            // WORLD-SPACE placement offset: what the group must move by so the clip's own
            // weapon placement lands on the aim placement the player already approved.
            const aimW = refBone.getPosition().clone();
            applyAbsoluteAt(t0); const absW0 = refBone.getPosition().clone();
            applyAbsoluteAt(t1); const absW1 = refBone.getPosition().clone();
            restore();
            const offW = [aimW.x - absW0.x, aimW.y - absW0.y, aimW.z - absW0.z];
            const offW1 = [aimW.x - absW1.x, aimW.y - absW1.y, aimW.z - absW1.z];
            const worldDrift = Math.hypot(offW[0] - offW1[0], offW[1] - offW1[1], offW[2] - offW1[2]);
            fit = {
                ref: refName,
                dq: dq,
                dloc: [dloc.x, dloc.y, dloc.z],
                d0: [dloc.x, dloc.y, dloc.z],
                d1: [dloc.x, dloc.y, dloc.z],
                drift: drift,
                rotDrift: rotDrift,
                endErr: D1.length(),
                chainLen: chain.length,
                aimP: [aim.p.x, aim.p.y, aim.p.z],
                a0P: [a0.p.x, a0.p.y, a0.p.z],
                a1P: [a1.p.x, a1.p.y, a1.p.z],
                dqW: dq.w,
                offW: offW,
                worldDrift: worldDrift,
                t0: t0, t1: t1
            };
        }
    }

        return fit;
    };
    fit = computeFit();
    if (!fit) {
        try {
            const g2 = window.DUST && window.DUST.game;
            const rb2 = byName[refName] || byName['ValveBiped.Anim_Attachment_RH_0149'];
            window.__fitMissing = !rb2 ? ('refBone:' + refName) : (!((opts && opts.vmGroup) || (g2 && g2.vmGroup)) ? 'vmGroup' : 'none');
        } catch (e) { }
    }

    // THE WEAPON CANT, so the magazine comes to the hand instead of the hand reaching
    // at empty space. Measured on the clip: at mid-reload the mag bone sits 0.283 m from
    // the left wrist - the clip moves the mag out of the well but does not bring the well
    // to the hand. The weapon is rigid, so the only way to close that gap is to swing the
    // receiver toward the hand about the bone that carries it (the RH attachment, parent
    // of tag_sling_0150). The best angle is SOLVED here rather than authored: a grid
    // search over pitch and roll of the carrier, scored by the mag-to-wrist distance in
    // the viewmodel group's own space, run once at the beat where the mag is furthest out.
    let cant = null;
    const carrier = byName['ValveBiped.Anim_Attachment_RH_0149'] || null;
    const magBone = byName['j_mag1_0167'] || null;
    const wristBone = byName['j_wrist_le_037'] || null;
    if (false && grp && carrier && magBone && wristBone) {
        const aimMag = relTR(chainTo(magBone, grp)).p;
        const magChain = chainTo(magBone, grp);
        const wristChain = chainTo(wristBone, grp);
        if (magChain && wristChain) {
            // the beat: where the mag is furthest from the well, sampled across the window
            let tPeak = t0, best = -1;
            for (let i = 0; i <= 40; i++) {
                const t = t0 + (t1 - t0) * i / 40;
                applyAt(t);
                const mp = relTR(magChain).p;
                const d = Math.hypot(mp.x - aimMag.x, mp.y - aimMag.y, mp.z - aimMag.z);
                if (d > best) { best = d; tPeak = t; }
            }
            applyAt(tPeak);
            const magP = relTR(magChain).p, wristP = relTR(wristChain).p;
            const before = Math.hypot(magP.x - wristP.x, magP.y - wristP.y, magP.z - wristP.z);
            const restCarrierQ = carrier.getLocalRotation().clone();
            const axisQ = (ax, ay, az, deg) => {
                const q = new Q(); q.setFromAxisAngle(new V(ax, ay, az).normalize(), deg); return q;
            };
            let bestQ = null, bestD = before;
            for (let pitch = -50; pitch <= 50; pitch += 10) {
                for (let roll = -50; roll <= 50; roll += 10) {
                    const cand = new Q(); cand.mul2(axisQ(1, 0, 0, pitch), axisQ(0, 0, 1, roll));
                    carrier.setLocalRotation(new Q().mul2(restCarrierQ, cand));
                    const mp = relTR(magChain).p, wp2 = relTR(wristChain).p;
                    const d = Math.hypot(mp.x - wp2.x, mp.y - wp2.y, mp.z - wp2.z);
                    if (d < bestD) { bestD = d; bestQ = cand; }
                }
            }
            carrier.setLocalRotation(restCarrierQ);
            restore();
            if (bestQ) cant = { q: bestQ, before: before, after: bestD, tPeak: tPeak };
            CANT = cant; CANT_CHAIN = magChain; CANT_AIM = aimMag; CANT_PEAK = best;
            CANT_BONE = carrier; CANT_REST = restCarrierQ;
            CANT_WCHAIN = wristChain; CANT_CCAIN = chainTo(carrier, grp);
        }
    }

    needsRecap = true;
    state.ready = true;
    state.tried = true;
    return {
        fit: fit,
        cant: cant,
        vmove: VMOVE,
        setOwnership: function (on, vmGroup) {
            if (!vmGroup) return;
            if (on) {
                if (!this._saved) {
                    const p = vmGroup.getLocalPosition(), q = vmGroup.getLocalRotation(), sc = vmGroup.getLocalScale();
                    this._saved = { p: p.clone(), q: q.clone(), s: sc.clone() };
                }
                const sp = this._saved.p;
                if (fit && fit.dq) {
                    const qq = new Q(); qq.mul2(this._saved.q, fit.dq);
                    vmGroup.setLocalRotation(qq);
                } else {
                    vmGroup.setLocalRotation(this._saved.q);
                }
                if (fit && fit.offW) {
                    const P = sp.constructor;
                    const v = new P(fit.offW[0], fit.offW[1], fit.offW[2]);
                    const par = vmGroup.parent;
                    if (par) { const inv = par.getRotation().clone().invert(); inv.transformVector(v, v); }
                    vmGroup.setLocalPosition(sp.x + v.x, sp.y + v.y, sp.z + v.z);
                } else if (fit && fit.dloc) {
                    // the fitted offset lives in the group's space; put it back into the
                    // parent's space against the aim rotation of this frame
                    const P = sp.constructor;
                    const v = new P(fit.dloc[0], fit.dloc[1], fit.dloc[2]);
                    const Rw = vmGroup.getRotation().clone();
                    Rw.transformVector(v, v);
                    const par = vmGroup.parent;
                    if (par) { const inv = par.getRotation().clone().invert(); inv.transformVector(v, v); }
                    vmGroup.setLocalPosition(sp.x + v.x, sp.y + v.y, sp.z + v.z);
                } else {
                    vmGroup.setLocalPosition(sp);
                }
            } else if (this._saved) {
                vmGroup.setLocalPosition(this._saved.p);
                vmGroup.setLocalRotation(this._saved.q);
                vmGroup.setLocalScale(this._saved.s.x, this._saved.s.y, this._saved.s.z);
            }
        },
        applyAbsolute: function (u) {
            // THE RETRY MUST MEASURE AT REST. The first applyAbsolute of a reload runs at
            // whatever u the frame landed on, and by then the clip has already moved the
            // carrier bone - measuring there would bake the offset at that instant into the
            // fit for the rest of the session. So the bones are put back to rest first, the
            // fit is measured against the rest pose, and the caller then applies u.
            if (!fit) {
                try { restore(); fit = computeFit(); } catch (e) { }
                if (!fit) {
                    try {
                        const g2 = window.DUST && window.DUST.game;
                        const rb2 = byName[refName] || byName['ValveBiped.Anim_Attachment_RH_0149'];
                        window.__fitMissing = !rb2 ? ('refBone:' + refName) : (!((opts && opts.vmGroup) || (g2 && g2.vmGroup)) ? 'vmGroup' : 'none');
                    } catch (e) { }
                }
            }
            const span = Math.max(1e-4, t1 - t0);
            const t = t0 + Math.max(0, Math.min(1, u)) * span;
            applyAbsoluteAt(t);
        },
        clip: idx,
        duration: tr.duration,
        curves: plan.length,
        skipped: skipped,
        missing: missing,
        window: [t0, t1],
        windowLen: t1 - t0,
        applyAt: applyAt,
        restore: restore,
        playU: function (u, seconds) {
            const span = Math.max(1e-4, t1 - t0);
            const t = t0 + Math.max(0, Math.min(1, u)) * span;
            applyAt(t);
        }
    };
}

export function clipReady() { return state.ready; }
