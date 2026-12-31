// ragdoll-bots.mjs - a ragdoll attached to a game character that lives under a
// holder with its own scale and rotation.
//
// The rig is built once, in the character's own local frame. Each ragdoll is then
// placed by the world transform of the body entity it takes over, and the bones
// are driven in world space and converted back through that entity every frame.
//
// Everything here is inert until someone calls spawn(): the module holds no state
// of its own and imports nothing from core.mjs.

import { Ragdoll } from './ragdoll-physics.mjs?v638';

const BONE = {
    hips: /Bip01_Pelvis_00$/,
    spine1: /Bip01_Spine_01$/,
    spine2: /Bip01_Spine2_03$/,
    spine4: /Bip01_Spine4_04$/,
    neck: /Bip01_Neck1_05$/,
    head: /Bip01_Head1_06$/,
    rShoulder: /Bip01_R_UpperArm_09$/,
    rElbow: /Bip01_R_Forearm_010$/,
    rWrist: /Bip01_R_Hand_011$/,
    lShoulder: /Bip01_L_UpperArm_033$/,
    lElbow: /Bip01_L_Forearm_034$/,
    lWrist: /Bip01_L_Hand_035$/,
    rHip: /Bip01_R_Thigh_071$/,
    rKnee: /Bip01_R_Calf_072$/,
    rAnkle: /Bip01_R_Foot_073$/,
    rToe: /Bip01_R_Toe0_074$/,
    lHip: /Bip01_L_Thigh_075$/,
    lKnee: /Bip01_L_Calf_076$/,
    lAnkle: /Bip01_L_Foot_077$/,
    lToe: /Bip01_L_Toe0_078$/
};

const BODY_TABLE = [
    { key: 'hips', bone: 'hips', to: 'spine1', parent: null, radius: 0.125, mass: 12, limits: { axis: [0, 1, 0], cone: 0.45, twistMin: -0.3, twistMax: 0.3 } },
    { key: 'spine1', bone: 'spine1', to: 'spine2', parent: 'hips', radius: 0.115, mass: 8, limits: { axis: [0, 1, 0], cone: 0.4, twistMin: -0.3, twistMax: 0.3 } },
    { key: 'chest', bone: 'spine2', to: 'neck', parent: 'spine1', radius: 0.145, mass: 14, limits: { axis: [0, 1, 0], cone: 0.35, twistMin: -0.25, twistMax: 0.25 } },
    { key: 'head', bone: 'head', to: null, parent: 'chest', radius: 0.105, mass: 5, limits: { axis: [0, 1, 0], cone: 0.6, twistMin: -0.5, twistMax: 0.5 } },
    { key: 'rUpperArm', bone: 'rShoulder', to: 'rElbow', parent: 'chest', radius: 0.055, mass: 2.2, limits: { axis: 'bone', cone: 1.1, twistMin: -0.7, twistMax: 0.7 } },
    { key: 'rForearm', hinge: true, bone: 'rElbow', to: 'rWrist', parent: 'rUpperArm', radius: 0.047, mass: 1.4, limits: { axis: 'hinge', cone: 0.22, twistMin: -0.08, twistMax: 1.55 } },
    { key: 'lUpperArm', bone: 'lShoulder', to: 'lElbow', parent: 'chest', radius: 0.055, mass: 2.2, limits: { axis: 'bone', cone: 1.1, twistMin: -0.7, twistMax: 0.7 } },
    { key: 'lForearm', hinge: true, bone: 'lElbow', to: 'lWrist', parent: 'lUpperArm', radius: 0.047, mass: 1.4, limits: { axis: 'hinge', cone: 0.22, twistMin: -0.08, twistMax: 1.55 } },
    { key: 'rThigh', bone: 'rHip', to: 'rKnee', parent: 'hips', radius: 0.085, mass: 6, limits: { axis: 'bone', cone: 0.85, twistMin: -0.5, twistMax: 0.5 } },
    { key: 'rShin', hinge: true, bone: 'rKnee', to: 'rAnkle', parent: 'rThigh', radius: 0.062, mass: 3.2, limits: { axis: [1, 0, 0], cone: 0.2, twistMin: -0.1, twistMax: 1.1 } },
    { key: 'rFoot', bone: 'rAnkle', to: 'rToe', parent: 'rShin', radius: 0.055, mass: 1.1, limits: { axis: 'bone', cone: 0.5, twistMin: -0.4, twistMax: 0.4 } },
    { key: 'lThigh', bone: 'lHip', to: 'lKnee', parent: 'hips', radius: 0.085, mass: 6, limits: { axis: 'bone', cone: 0.85, twistMin: -0.5, twistMax: 0.5 } },
    { key: 'lShin', hinge: true, bone: 'lKnee', to: 'lAnkle', parent: 'lThigh', radius: 0.062, mass: 3.2, limits: { axis: [1, 0, 0], cone: 0.2, twistMin: -0.1, twistMax: 1.1 } },
    { key: 'lFoot', bone: 'lAnkle', to: 'lToe', parent: 'lShin', radius: 0.055, mass: 1.1, limits: { axis: 'bone', cone: 0.5, twistMin: -0.4, twistMax: 0.4 } }
];

// ---------------------------------------------------------------- quaternions
const qMul = (a, b) => ({
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
});
const qConj = (a) => ({ x: -a.x, y: -a.y, z: -a.z, w: a.w });
const qNorm = (q) => {
    const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
    return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
};
const qRot = (q, v) => {
    const tx = 2 * (q.y * v.z - q.z * v.y);
    const ty = 2 * (q.z * v.x - q.x * v.z);
    const tz = 2 * (q.x * v.y - q.y * v.x);
    return {
        x: v.x + q.w * tx + (q.y * tz - q.z * ty),
        y: v.y + q.w * ty + (q.z * tx - q.x * tz),
        z: v.z + q.w * tz + (q.x * ty - q.y * tx)
    };
};
const norm = (v) => { const l = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; };
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

// ------------------------------------------------------------------- the rig
// Build the body definitions once, in the character's own local frame, so they
// can be reused for every bot no matter how its holder is scaled or turned.
export function buildRig(characterEntity) {
    characterEntity.syncHierarchy();
    const inv = characterEntity.getWorldTransform().clone().invert();
    const nodes = [];
    const byName = {};
    const byEntity = new Map();
    const walk = (e) => {
        const m = e.getWorldTransform();
        const p = m.getTranslation();
        const q = e.getRotation();
        // the character carries its own scale (0.0254 on this rig), so the local
        // frame is in model units: bring it back to metres here
        const lp = inv.transformPoint(p, { x: 0, y: 0, z: 0 });
        const ws = characterEntity.getWorldTransform().getScale();
        const local = { x: lp.x * ws.x, y: lp.y * ws.y, z: lp.z * ws.z };
        // the world rotation of the character, so a bone's local rotation can be
        // recovered: R_local = conj(Q_char) * Q_bone
        const cq = characterEntity.getRotation();
        const rl = qMul(qConj({ x: cq.x, y: cq.y, z: cq.z, w: cq.w }), { x: q.x, y: q.y, z: q.z, w: q.w });
        const rec = { entity: e, name: e.name, local: { x: local.x, y: local.y, z: local.z }, quat: qNorm(rl) };
        nodes.push(rec);
        byEntity.set(e, rec);
        if (e.name && !(e.name in byName)) byName[e.name] = rec;
        for (const c of e.children) walk(c);
        return rec;
    };
    walk(characterEntity);

    const P = {};
    for (const k of Object.keys(BONE)) {
        let found = null;
        for (const n of nodes) if (BONE[k].test(n.name)) { found = n; break; }
        if (!found) return null;               // a rig without these bones is not ours
        P[k] = found;
    }

    const defs = [];
    const idx = {};
    for (const spec of BODY_TABLE) {
        const bone = P[spec.bone];
        const to = spec.to ? P[spec.to] : null;
        const b = to ? sub(to.local, bone.local) : { x: 0, y: 0.23, z: 0 };
        const d = {
            name: spec.key,
            bone: bone.name,
            mass: spec.mass,
            radius: spec.radius,
            a: [0, 0, 0],
            b: [b.x, b.y, b.z],
            parent: spec.parent ? idx[spec.parent] : -1,
            bindPos: bone.local,
            hinge: !!spec.hinge
        };
        if (d.parent >= 0) {
            const pSpec = BODY_TABLE.find((s) => s.key === spec.parent);
            const pBone = P[pSpec.bone];
            const rel = sub(bone.local, pBone.local);
            d.anchorParent = [rel.x, rel.y, rel.z];
            d.anchorChild = [0, 0, 0];
            const lim = Object.assign({}, spec.limits);
            if (lim.axis === 'bone') {
                const dir = norm(b);
                lim.axis = [dir.x, dir.y, dir.z];
            } else if (lim.axis === 'hinge') {
                // fold the limb: the axis that brings the distal bone nearest the
                // proximal joint is the one this joint really turns on
                const proximal = P[pSpec.bone].local;
                const joint = bone.local;
                const distal = to.local;
                const base = sub(distal, joint);
                let best = null;
                for (const ax of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
                    for (const sign of [1, -1]) {
                        const ang = 0.5 * sign, c = Math.cos(ang), sn = Math.sin(ang);
                        const kd = ax[0] * base.x + ax[1] * base.y + ax[2] * base.z;
                        const kxv = cross(ax, base);
                        const rot = {
                            x: base.x * c + kxv.x * sn + ax[0] * kd * (1 - c),
                            y: base.y * c + kxv.y * sn + ax[1] * kd * (1 - c),
                            z: base.z * c + kxv.z * sn + ax[2] * kd * (1 - c)
                        };
                        const d2 = Math.hypot(joint.x + rot.x - proximal.x, joint.y + rot.y - proximal.y, joint.z + rot.z - proximal.z);
                        if (!best || d2 < best.d) best = { d: d2, axis: [ax[0] * sign, ax[1] * sign, ax[2] * sign] };
                    }
                }
                lim.axis = best.axis;
                lim.twistMax = spec.limits.twistMax;
                lim.twistMin = -0.08;
            }
            d.limits = lim;
        }
        idx[spec.key] = defs.length;
        defs.push(d);
    }

    // for each driven bone: its bind local rotation, its nearest driven ancestor
    const driven = defs.map((d) => {
        const rec = byName[d.bone];
        let anc = -1;
        let node = rec.entity._parent;
        while (node && anc < 0) {
            const j = defs.findIndex((x) => x.bone === (node.name || ''));
            if (j >= 0) anc = j;
            node = node._parent;
        }
        return { boneName: rec.name, bind: rec.quat, ancestor: anc, hinge: d.hinge ? d.limits : null };
    });

    return { defs, driven, boneCount: nodes.length, pelvisLocal: { x: P.hips.local.x, y: P.hips.local.y, z: P.hips.local.z } };
}

// --------------------------------------------------------------- one ragdoll
export class BotRagdoll {
    // bodyEntity: the clone the game draws. rig: from buildRig(). world: AABBs.
    constructor(bodyEntity, rig, world, opts) {
        const o = opts || {};
        this.entity = bodyEntity;
        this.rig = rig;
        this.world = world;
        this.phys = new Ragdoll(rig.defs, world);
        this.phys.hardFreezeAfter = o.backstop || 4.0;
        if (o.substeps) this.phys.substeps = o.substeps;
        if (o.iterations) this.phys.iterations = o.iterations;

        // the world transform the body had when it died: the frame every body is
        // placed in, and the frame the bones are driven relative to
        this.entity.syncHierarchy();
        const m = this.entity.getWorldTransform();
        const p = m.getTranslation();
        const q = this.entity.getRotation();
        this.framePos = { x: p.x, y: p.y, z: p.z };
        this.frameQuat = qNorm({ x: q.x, y: q.y, z: q.z, w: q.w });

        // every bot is a clone with its own bone entities: resolve them by name
        const byName = {};
        const walk = (e) => { if (e.name && !(e.name in byName)) byName[e.name] = e; for (const c of e.children) walk(c); };
        walk(bodyEntity);
        // Each ragdoll owns its own bone references. The rig is shared, and
        // writing the clone's bones back onto it means the second corpse drives
        // the first clone's skeleton - which is a bot coming back twisted when
        // its neighbour died next to it.
        this.driven = rig.driven.map((d) => {
            const e = byName[d.boneName] || null;
            return e ? Object.assign({}, d, { entity: e }) : null;
        }).filter((d) => d);

        const pos = [], quat = [];
        for (const d of rig.defs) {
            const off = qRot(this.frameQuat, { x: d.bindPos.x, y: d.bindPos.y, z: d.bindPos.z });
            pos.push({ x: this.framePos.x + off.x, y: this.framePos.y + off.y, z: this.framePos.z + off.z });
            quat.push({ x: this.frameQuat.x, y: this.frameQuat.y, z: this.frameQuat.z, w: this.frameQuat.w });
        }
        this.phys.setBindPose(pos, quat);
        // the body that died carries momentum; a corpse that starts at rest looks
        // like it was switched on
        if (o.velocity) this.phys.addVelocity(2, o.velocity.x * 0.5, o.velocity.y * 0.5, o.velocity.z * 0.5);
        // A death is a collapse, not a switch-off. The knees give first and the
        // torso follows over them, which is slower than a free fall and reads as
        // a body losing control. fwd is the way he was facing when he was hit.
        if (o.collapse !== false) this.collapse(o.fwd || { x: 0, z: 0 }, o.collapse === undefined ? 1 : o.collapse);
        // The bones this ragdoll drives belong to it until it is released, and
        // nobody else knows they need putting back. Capture the exact local
        // transform of every one of them now, so a respawned bot is restored to
        // its pre-death pose instead of wearing the corpse's last fold.
        this.savedBones = this.driven.map((d) => {
            const lp = d.entity.getLocalPosition();
            const lq = d.entity.getLocalRotation();
            return { e: d.entity, p: { x: lp.x, y: lp.y, z: lp.z }, q: { x: lq.x, y: lq.y, z: lq.z, w: lq.w } };
        });
        const bl = this.entity.getLocalPosition();
        this.savedBodyLocal = { x: bl.x, y: bl.y, z: bl.z };
        // per-bone bind world quats, with the frame folded in
        this.bindWorld = this.driven.map((d) => qMul(this.frameQuat, d.bind));
        this.pelvisBindWorld = qRot(this.frameQuat, rig.pelvisLocal);
        this.alive = true;
        this.age = 0;
    }

    // the first tenth of a second: knees buckle, torso tips over them
    collapse(fwd, k) {
        const b = this.phys.bodies;
        const by = {};
        for (const x of b) by[x.name] = x;
        for (const n of ['rShin', 'lShin']) if (by[n]) by[n].v.y -= 0.9 * k;
        for (const n of ['rThigh', 'lThigh']) if (by[n]) by[n].v.y -= 0.35 * k;
        for (const n of ['hips', 'spine1', 'chest', 'head']) {
            if (!by[n]) continue;
            by[n].v.x += fwd.x * 0.75 * k;
            by[n].v.z += fwd.z * 0.75 * k;
            by[n].v.y -= 0.25 * k;
        }
        // and the torso leans, rather than staying bolt upright while it drops
        if (by.chest) { by.chest.w.x += fwd.z * 1.2 * k; by.chest.w.z -= fwd.x * 1.2 * k; }
        // The arms give outward, not across the chest. This is what makes a body
        // read as a body from the shooter's eye: a corpse that falls away from
        // him is seen end-on, and arms folded under it leave a compact blob.
        // Splayed arms widen the silhouette whichever way the body lands.
        const px = fwd.z, pz = -fwd.x;              // across his facing
        for (const [n, sgn] of [['lUpperArm', 1], ['rUpperArm', -1]]) {
            const b2 = by[n];
            if (!b2) continue;
            b2.v.x += px * sgn * 0.9 * k;
            b2.v.z += pz * sgn * 0.9 * k;
            b2.v.y += 0.25 * k;
        }
        for (const [n, sgn] of [['lForearm', 1], ['rForearm', -1]]) {
            const b2 = by[n];
            if (!b2) continue;
            b2.v.x += px * sgn * 0.6 * k;
            b2.v.z += pz * sgn * 0.6 * k;
        }
    }

    step(dt) {
        if (!this.alive) return;
        this.age += dt;
        this.phys.step(Math.min(dt, 1 / 30));
        this.writeBones();
    }

    writeBones() {
        const bodies = this.phys.bodies;
        const hips = bodies[0];
        // move the entity so its pelvis sits on the simulated pelvis, keeping the
        // local rotation the game gave it
        const want = { x: hips.p.x - this.pelvisBindWorld.x, y: hips.p.y - this.pelvisBindWorld.y, z: hips.p.z - this.pelvisBindWorld.z };
        const parent = this.entity._parent;
        if (parent) {
            parent.syncHierarchy();
            const inv = parent.getWorldTransform().clone().invert();
            const local = inv.transformPoint(want, { x: 0, y: 0, z: 0 });
            this.entity.setLocalPosition(local.x, local.y, local.z);
        } else {
            this.entity.setPosition(want.x, want.y, want.z);
        }
        // A bone's world orientation is q_body * bind, because the body frame
        // started life as the character's frame at the moment of death.
        for (let i = 0; i < this.driven.length; i++) {
            const d = this.driven[i];
            let worldQ = qMul(bodies[i].q, d.bind);
            const parentWorld = d.ancestor >= 0 ? qMul(bodies[d.ancestor].q, this.driven[d.ancestor].bind) : this.frameQuat;
            if (d.hinge) {
                // the knee and elbow are clamped here, at the bone, so the clamp
                // can never add energy to the simulation
                const rel = qMul(qConj(parentWorld), worldQ);
                const u = d.hinge.axis;
                const dd = rel.x * u.x + rel.y * u.y + rel.z * u.z;
                const tw = { x: u.x * dd, y: u.y * dd, z: u.z * dd, w: rel.w };
                const tl = Math.hypot(tw.x, tw.y, tw.z, tw.w) || 1;
                tw.x /= tl; tw.y /= tl; tw.z /= tl; tw.w /= tl;
                const ang = 2 * Math.atan2(Math.sign(dd) * Math.hypot(tw.x, tw.y, tw.z), tw.w);
                const clamped = Math.min(d.hinge.twistMax, Math.max(d.hinge.twistMin, ang));
                if (Math.abs(clamped - ang) > 1e-4) {
                    const swing = qMul(rel, qConj(tw));
                    const fix = { x: u.x * Math.sin(clamped / 2), y: u.y * Math.sin(clamped / 2), z: u.z * Math.sin(clamped / 2), w: Math.cos(clamped / 2) };
                    worldQ = qMul(parentWorld, qMul(swing, fix));
                }
            }
            const local = qMul(qConj(parentWorld), worldQ);
            d.entity.setLocalRotation(local.x, local.y, local.z, local.w);
        }
    }

    // Put every bone back where it was before the ragdoll took it, and the body
    // entity back in its own frame. Explicit writes: the pose path cannot know
    // which bones a ragdoll moved, so "let the pose overwrite it" leaves the
    // spine, neck and hands folded forever.
    restore() {
        for (const b of this.savedBones) {
            try {
                b.e.setLocalPosition(b.p.x, b.p.y, b.p.z);
                b.e.setLocalRotation(b.q.x, b.q.y, b.q.z, b.q.w);
            } catch (e) { }
        }
        try { this.entity.setLocalPosition(this.savedBodyLocal.x, this.savedBodyLocal.y, this.savedBodyLocal.z); } catch (e) { }
        this.alive = false;
    }

    dispose() {
        this.alive = false;
    }
}

// ----------------------------------------------------------------- the manager
// Owns the cap, the distance gate and the backstop clock, so a caller only has to
// say "this bot died" and get back either a ragdoll or null.
export class RagdollManager {
    constructor(opts) {
        const o = opts || {};
        this.maxLive = o.maxLive === undefined ? 3 : o.maxLive;
        this.maxDistance = o.maxDistance === undefined ? 22 : o.maxDistance;
        this.live = [];
        this.rig = null;
        this.world = o.world || [];
        this.stats = { spawned: 0, skippedFar: 0, skippedCap: 0, stepped: 0, stepMs: 0, stepMsMax: 0 };
    }

    setRig(rig) { this.rig = rig; }

    // returns the ragdoll, or null when the bot should keep the old death
    spawn(bodyEntity, cameraPos, opts) {
        if (!this.rig || !bodyEntity) return null;
        if (cameraPos) {
            // opts.from is where the body actually is: a character's root entity
            // carries the model's own origin offset, which is not the corpse.
            const p = (opts && opts.from) || bodyEntity.getWorldTransform().getTranslation();
            const d = Math.hypot(p.x - cameraPos.x, p.y - cameraPos.y, p.z - cameraPos.z);
            if (d > this.maxDistance) { this.stats.skippedFar++; return null; }
        }
        if (this.live.length >= this.maxLive) {
            // freeze the oldest rather than drop the new one: the corpse he is
            // looking at now is the one that matters
            const oldest = this.live.shift();
            oldest.phys.hardFreezeAfter = 0;
            oldest.phys.wake = function () { };
            for (const b of oldest.phys.bodies) {
                b.frozen = true;
                b.fp = { ...b.p };
                b.fq = { ...b.q };
                b.v = { x: 0, y: 0, z: 0 };
                b.w = { x: 0, y: 0, z: 0 };
            }
            this.stats.skippedCap++;
        }
        const r = new BotRagdoll(bodyEntity, this.rig, this.world, opts);
        this.live.push(r);
        this.stats.spawned++;
        return r;
    }

    // the cost of this frame, measured, so the caller can gate on it
    update(dt) {
        if (!this.live.length) return 0;
        const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        for (const r of this.live) r.step(dt);
        const ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
        this.stats.stepMs += ms;
        this.stats.steped = (this.stats.steped || 0) + 1;
        if (ms > this.stats.stepMsMax) this.stats.stepMsMax = ms;
        this.stats.lastMs = ms;
        return ms;
    }

    // the corpse is being taken away: stop stepping it. The caller re-poses the
    // body, because the bones are left where the ragdoll put them.
    remove(r) {
        const i = this.live.indexOf(r);
        if (i >= 0) this.live.splice(i, 1);
        // hand the skeleton back exactly as it was taken
        try { r.restore(); } catch (e) { }
    }

    avgStepMs() { return this.stats.steped ? this.stats.stepMs / this.stats.steped : 0; }
}

// ------------------------------------------------------------------ the hook
// Everything the game needs for a physics death lives behind these four calls:
// a flag check in the constructor, die(bot) on the death frame, update(dt) once
// a frame, and pose(bot, dt) at the top of the corpse's own branch. No rig, no
// manager, no bone work, and no pose rules in the game file.
export class DeathRagdoll {
    constructor(game) {
        this.game = game;
        this.mgr = null;          // null = not built yet, false = not available
        this.ms = 0;              // measured cost of the last frame that solved
        this.gated = false;       // this frame goes back to the canned tip
        this.hold = 4.5;          // the freeze lands at 4 s, so the hide waits for it
        this.maxMs = 6;           // per-frame physics budget, measured every frame
    }

    // the rig is built from the character, the manager from the map's own
    // collision, and both are made on the first death so nothing is paid for
    // until a body actually falls
    _build() {
        if (this.mgr !== null) return this.mgr;
        this.mgr = false;
        try {
            const g = this.game;
            if (!g || !g.character) return this.mgr;
            const rig = buildRig(g.character);
            if (!rig || !rig.defs || !rig.defs.length) return this.mgr;
            const m = new RagdollManager({ world: g.voxel || g.solids, maxLive: 3, maxDistance: 22 });
            m.setRig(rig);
            this.mgr = m;
            window.__dustRagdoll = m;     // the numbers are read from here
        } catch (e) { console.warn('ragdoll: init failed', e); this.mgr = false; }
        return this.mgr;
    }

    // a bot died: hand its body to physics, or leave the canned death alone
    die(bot) {
        try {
            const m = this._build();
            if (!m || !bot || !bot.body) return null;
            const g = this.game;
            const eye = g.player && g.player.getPosition ? g.player.getPosition() : null;
            const from = bot.holder && bot.holder.getPosition ? bot.holder.getPosition() : null;
            // the way he was facing when he was hit: a body falls over its toes,
            // not straight down
            let yaw = 0;
            try { yaw = bot.deathYaw !== undefined ? bot.deathYaw : bot.holder.getEulerAngles().y; } catch (e) { }
            const rad = yaw * Math.PI / 180;
            const fwd = { x: Math.sin(rad), z: Math.cos(rad) };
            const r = m.spawn(bot.body, eye, from ? { from, fwd } : { fwd });
            if (r) bot.ragdoll = r;
            return r;
        } catch (e) { console.warn('ragdoll: spawn failed', e); return null; }
    }

    // once a frame. The gate is measured per frame, not averaged: a frame that
    // spent more than the budget in the solver does not solve the next one, and
    // that corpse goes back to the canned tip for it, so nothing hangs in the air.
    update(dt) {
        const m = this.mgr;
        if (!m || !m.live.length) { this.ms = 0; this.gated = false; return; }
        if (this.ms > this.maxMs) { this.gated = true; this.ms *= 0.5; return; }
        this.gated = false;
        this.ms = m.update(dt) || 0;
    }

    // at the top of the corpse's branch. True means physics owns the pose this
    // frame and the canned tip must not touch it. The death clock, the hide and
    // the release all happen here, so the game file keeps none of it.
    pose(bot, dt) {
        if (!bot.ragdoll || this.gated) return false;
        const g = this.game;
        bot.dying += dt * (g && g.deathClockScale ? g.deathClockScale : 1);
        if (typeof window.__dustDeathClock === 'number') bot.dying = window.__dustDeathClock;
        if (bot.dying > this.hold) {
            bot.hiddenClock = bot.dying;
            bot.dying = -1;
            if (bot.holder) bot.holder.enabled = false;
            this.release(bot);
            return false;                 // let the respawn check run this frame
        }
        return true;
    }

    // give the skeleton back exactly as it was taken, then re-pose from clean
    release(bot) {
        try { if (this.mgr && bot.ragdoll) this.mgr.remove(bot.ragdoll); } catch (e) { }
        bot.ragdoll = null;
        try { if (this.game.poseCharacter) this.game.poseCharacter(bot.body); } catch (e) { }
    }
}
