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
        if (/^tag_|^j_mainroot|^_rootJoint$|^Object_/.test(nm)) { skipped++; continue; }
        // the RIGHT arm holds the gun: its motion is the weapon's placement, which our
        // aim solve already provides. Driving it swung the gun across the frame.
        if (/_ri_/.test(nm)) { skipped++; continue; }
        plan.push({ bone: bone, prop: prop, IN: io._data, OUT: oo._data, comps: oo._components || 4, n: io._data.length });
        if (!rest[nm]) rest[nm] = { bone: bone, q: bone.getLocalRotation().clone(), p: bone.getLocalPosition().clone(), s: bone.getLocalScale().clone(), name: nm };
    }
    if (!plan.length) return null;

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
        for (const c of plan) {
            if (base[c.bone.name]) continue;
            const smp = sampleCurve(c, 0);
            if (c.prop === 'localRotation') {
                base[c.bone.name] = { q: new Q(c.OUT[smp.q0 * c.comps], c.OUT[smp.q0 * c.comps + 1], c.OUT[smp.q0 * c.comps + 2], c.OUT[smp.q0 * c.comps + 3]) };
            } else if (c.prop === 'localPosition') {
                base[c.bone.name] = { p: new V(smp.v[0], smp.v[1], smp.v[2]) };
            }
        }
    };
    captureBase();

    const applyAt = (t) => {
        for (const c of plan) {
            const smp = sampleCurve(c, t);
            const v = smp.v;
            const b0 = base[c.bone.name];
            if (c.prop === 'localRotation') {
                const q0 = new Q(c.OUT[smp.q0 * c.comps], c.OUT[smp.q0 * c.comps + 1], c.OUT[smp.q0 * c.comps + 2], c.OUT[smp.q0 * c.comps + 3]);
                const q1 = new Q(c.OUT[smp.q1 * c.comps], c.OUT[smp.q1 * c.comps + 1], c.OUT[smp.q1 * c.comps + 2], c.OUT[smp.q1 * c.comps + 3]);
                // slerp between the two keys: a lerp of quaternions makes the hand swim
                const qc = quatSlerp(Q, q0, q1, smp.a);
                const delta = new Q(b0.q.x, b0.q.y, b0.q.z, b0.q.w).invert();
                const out = new Q(); out.mul2(delta, qc);
                const restQ = rest[c.bone.name] ? rest[c.bone.name].q : c.bone.getLocalRotation();
                const fin = new Q(); fin.mul2(restQ, out);
                c.bone.setLocalRotation(fin);
            } else if (c.prop === 'localPosition') {
                const dx = v[0] - b0.p.x, dy = v[1] - b0.p.y, dz = v[2] - b0.p.z;
                const rp = rest[c.bone.name] ? rest[c.bone.name].p : c.bone.getLocalPosition();
                c.bone.setLocalPosition(new V(rp.x + dx, rp.y + dy, rp.z + dz));
            }
        }
    };

    const restore = () => {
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

    state.ready = true;
    state.tried = true;
    return {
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
