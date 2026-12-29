// ---------------------------------------------------------------------------
// FIRST-PERSON LEFT-ARM IK for the reload.
//
// WHICH SKIN INSTANCE TO DRIVE - read this before touching a bone.
// The Victor rig is ONE 349-bone skin shared by every mesh, and the tree holds
// TWO separate sets of bone nodes with IDENTICAL NAMES under one skeleton root
// (Object_16). Measured on v289 with ikprobe.js:
//   set A - 10 mesh instances, bones ENABLED, left wrist at (-17.871, 3.954, -6.588)
//           this is the LIVE first-person rig, meshes on layer 5 (ViewModelCamera)
//   set B - 11 mesh instances, bones DISABLED (wrist.enabled === false),
//           left wrist at (-17.664, 3.243, -6.100)
//           a disabled duplicate that ships in the model
// Rotating set A's shoulder by 20 deg moved set A's wrist 0.1745 m and set B's
// wrist 0.0000 m, so the two sets are independent - but a lookup BY NAME can
// return either one. Never resolve a bone by name from a global search: take the
// bone array off the chosen skinInstance and index into it.
// Selection rule: a skinned mesh instance whose OWN wrist bone is enabled, and,
// when the engine reports a layer at all, that layer is the viewmodel layer (5).
// In v289 mi.layer is null on every instance, so the enabled-bone test is the one
// that actually separates set A from set B. If neither test passes, do nothing.
// ---------------------------------------------------------------------------

const L = {
    clav: 'j_clavicle_le_028',
    shoulder: 'j_shoulder_le_029',
    elbow: 'j_elbow_le_031',
    wrist: 'j_wrist_le_037'
};

// THE SKIN MUST BE THE ONE ON SCREEN. Measured: this scene carries more than one rig
// with the same bone names - a bot's weapon is built from the same model - and the old
// first-match walk returned whichever came first in the tree. The fit then measured a
// bone 20 m away from the camera and every number it produced was noise. When a group
// is given, only a skin whose wrist really hangs under that group is acceptable.
export function pickViewmodelSkin(app, vmLayerId, group) {
    let best = null;
    let firstAny = null;
    const under = (node, grp) => { let n = node; while (n) { if (n === grp) return true; n = n.parent; } return false; };
    const walk = (n) => {
        if (n.render && n.render.meshInstances) {
            for (const mi of n.render.meshInstances) {
                if (!mi.skinInstance) continue;
                // mi.layer is null on these instances in this build, so the layer
                // test only applies when the engine actually reports one
                if (vmLayerId != null && mi.layer != null && mi.layer !== vmLayerId) continue;
                const bones = mi.skinInstance.bones;
                const w = bones.find((b) => b.name === L.wrist);
                if (!w || !w.enabled) continue;
                if (!firstAny) firstAny = { mi: mi, bones: bones };
                if (group) {
                    if (!under(w, group)) continue;
                    if (!best) best = { mi: mi, bones: bones, underGroup: true };
                } else if (!best) best = { mi: mi, bones: bones, underGroup: null };
            }
        }
        for (const c of n.children || []) walk(c);
    };
    walk(app.root);
    if (!best && group && firstAny) { firstAny.underGroup = false; return firstAny; }
    return best;
}

export function armBones(bones) {
    const out = {};
    for (const k in L) out[k] = bones.find((b) => b.name === L[k]) || null;
    if (!out.clav || !out.shoulder || !out.elbow || !out.wrist) return null;
    return out;
}

// world rotation of a node, composed up the chain (this build has no getter)
function worldQuat(node) {
    const chain = [];
    let e = node;
    while (e) { chain.push(e.getRotation()); e = e.parent; }
    const q = chain[chain.length - 1].clone();
    for (let i = chain.length - 2; i >= 0; i--) q.mul(chain[i]);
    return q;
}

function parentQuat(node) {
    if (!node.parent) return null;
    return worldQuat(node.parent);
}

// shortest arc from a to b, both unit vectors of the same Vec3 class
function arc(a, b) {
    const dot = a.x * b.x + a.y * b.y + a.z * b.z;
    if (dot > 0.999999) return null;
    const Q = a.constructor === Object ? null : null;
    // cross
    const cx = a.y * b.z - a.z * b.y;
    const cy = a.z * b.x - a.x * b.z;
    const cz = a.x * b.y - a.y * b.x;
    const len = Math.hypot(cx, cy, cz);
    const w = 1 + dot;
    if (len < 1e-8) return { x: 0, y: 1, z: 0, w: 0 }; // 180 deg, any perpendicular
    const inv = 1 / Math.hypot(cx, cy, cz, w);
    return { x: cx * inv, y: cy * inv, z: cz * inv, w: w * inv };
}

// Reach the left wrist onto targetWorld. Two-bone analytic solve, no iteration:
//   1. the upper arm is aimed along a direction chosen so that a forearm of length
//      b, bent by the law of cosines, can land exactly on the target;
//   2. the elbow is then aimed straight at the target.
// A previous version recomputed the bend axis from the current arm plane every
// iteration and the axis flipped sign, walking the hand away from the target
// (measured: 8 iterations -> 0.274 m error, 12 -> 0.814 m). The bend plane is now
// fixed once, from the shoulder-to-target line and a pole vector, and never moves.
// Returns the residual distance so the caller logs the error instead of assuming it.
export function reachLeftHand(app, skin, targetWorld, opts) {
    const arm = armBones(skin.bones);
    if (!arm) return { ok: false, error: 'bones missing' };
    const Vec3 = arm.shoulder.getPosition().constructor;
    const Quat = arm.shoulder.getRotation().constructor;
    const T = new Vec3(targetWorld[0], targetWorld[1], targetWorld[2]);

    const S = arm.shoulder.getPosition().clone();
    const E0 = arm.elbow.getPosition().clone();
    const W0 = arm.wrist.getPosition().clone();
    const a = S.distance(E0);
    const b = E0.distance(W0);
    if (a < 1e-5 || b < 1e-5) return { ok: false, error: 'zero bone length' };

    const toT = new Vec3(T.x - S.x, T.y - S.y, T.z - S.z);
    let d = toT.length();
    const dMin = Math.abs(a - b) + 1e-3;
    const dMax = a + b - 1e-3;
    if (d < 1e-5) return { ok: false, error: 'target on shoulder' };
    const dirT = toT.clone().normalize();

    // the pole: where the elbow should point. down and out to the left by default,
    // overridable, and never parallel to the reach direction
    const pole = new Vec3(
        (opts && opts.pole) ? opts.pole[0] : -1,
        (opts && opts.pole) ? opts.pole[1] : -1,
        (opts && opts.pole) ? opts.pole[2] : 0.2
    ).normalize();
    const axis = new Vec3(
        dirT.y * pole.z - dirT.z * pole.y,
        dirT.z * pole.x - dirT.x * pole.z,
        dirT.x * pole.y - dirT.y * pole.x
    );
    if (axis.length() < 1e-4) { axis.set(0, 1, 0); }
    axis.normalize();

    // angle at the shoulder between the upper arm and the shoulder-target line
    const dc = Math.max(dMin, Math.min(dMax, d));
    let cosA = (a * a + dc * dc - b * b) / (2 * a * dc);
    cosA = Math.max(-1, Math.min(1, cosA));
    const alphaDeg = Math.acos(cosA) * 180 / Math.PI * ((opts && opts.sign) ? opts.sign : 1);

    // aim the upper arm: rotate the shoulder-target line by alpha about the axis
    const aimQ = new Quat();
    aimQ.setFromAxisAngle(axis, alphaDeg);
    const dirUpper = new Vec3();
    aimQ.transformVector(dirT, dirUpper);

    const curUpper = new Vec3(E0.x - S.x, E0.y - S.y, E0.z - S.z).normalize();
    const q1 = arc(curUpper, dirUpper);
    if (q1) {
        const cur = worldQuat(arm.shoulder);
        const dq = new Quat(q1.x, q1.y, q1.z, q1.w);
        const want = new Quat(); want.mul2(dq, cur);
        const pq = parentQuat(arm.shoulder);
        const local = new Quat();
        if (pq) { const inv = new Quat(pq.x, pq.y, pq.z, pq.w).invert(); local.mul2(inv, want); }
        else local.copy(want);
        arm.shoulder.setRotation(local);
    }

    // aim the forearm from the new elbow position straight at the target
    const E1 = arm.elbow.getPosition().clone();
    const W1 = arm.wrist.getPosition().clone();
    const curFore = new Vec3(W1.x - E1.x, W1.y - E1.y, W1.z - E1.z).normalize();
    const wantFore = new Vec3(T.x - E1.x, T.y - E1.y, T.z - E1.z).normalize();
    const q2 = arc(curFore, wantFore);
    if (q2) {
        const cur = worldQuat(arm.elbow);
        const dq = new Quat(q2.x, q2.y, q2.z, q2.w);
        const want = new Quat(); want.mul2(dq, cur);
        const pq = parentQuat(arm.elbow);
        const local = new Quat();
        if (pq) { const inv = new Quat(pq.x, pq.y, pq.z, pq.w).invert(); local.mul2(inv, want); }
        else local.copy(want);
        arm.elbow.setRotation(local);
    }

    const fin = arm.wrist.getPosition();
    const err = Math.hypot(fin.x - T.x, fin.y - T.y, fin.z - T.z);
    return { ok: true, error: err, wrist: [fin.x, fin.y, fin.z], target: [T.x, T.y, T.z], upper: a, fore: b, reachable: d <= dMax };
}

export function restPose(arm) {
    return { shoulder: arm.shoulder.getLocalRotation().clone(), elbow: arm.elbow.getLocalRotation().clone() };
}

// NUMERIC REACH - the one that works.
// WHY THIS EXISTS: the analytic solve above was written against the engine's
// rotation conventions and could not be made to land. Measured on v289, applying a
// KNOWN 40 deg world rotation through that code path missed the predicted elbow
// position by 0.356 m (one composition order) and 0.423 m (the other), so the
// world/local conversion itself is unreliable here - this build has no world-rotation
// getter and the bone chain carries scale. Twelve sign/pole variants of the analytic
// solve bottomed out at 0.4265 m of wrist error.
// So this one never composes a world quaternion at all: it hill-climbs the joints'
// own LOCAL Euler angles, measuring the wrist after every trial rotation and keeping
// only the moves that reduce the distance to the target. Slower to read, impossible
// to get the conventions wrong. It returns the error after every iteration so a
// regression shows up as a rising number instead of a claim that it works.
export function reachLeftHandNumeric(app, skin, targetWorld, opts) {
    const arm = armBones(skin.bones);
    if (!arm) return { ok: false, error: 'bones missing' };
    const Vec3 = arm.shoulder.getPosition().constructor;
    const T = new Vec3(targetWorld[0], targetWorld[1], targetWorld[2]);
    const err = () => {
        const w = arm.wrist.getPosition();
        return Math.hypot(w.x - T.x, w.y - T.y, w.z - T.z);
    };
    const iters = (opts && opts.iterations) || 10;
    const h = (opts && opts.probeDeg) || 2.0;
    const gain = (opts && opts.gain) || 0.7;
    const joints = [arm.shoulder, arm.elbow];
    const history = [+err().toFixed(4)];
    for (let it = 0; it < iters; it++) {
        for (const j of joints) {
            for (let ax = 0; ax < 3; ax++) {
                const base = j.getLocalEulerAngles();
                const b = [base.x, base.y, base.z];
                const cur = err();
                const probe = b.slice();
                probe[ax] += h;
                j.setLocalEulerAngles(probe[0], probe[1], probe[2]);
                const d = (err() - cur) / h;              // degrees of error per degree turned
                j.setLocalEulerAngles(b[0], b[1], b[2]);
                if (Math.abs(d) < 1e-6) continue;
                const step = Math.max(-20, Math.min(20, -d * gain));
                const trial = b.slice();
                trial[ax] += step;
                j.setLocalEulerAngles(trial[0], trial[1], trial[2]);
                if (err() >= cur) j.setLocalEulerAngles(b[0], b[1], b[2]);
            }
        }
        history.push(+err().toFixed(4));
        if (history[history.length - 1] < 0.005) break;
    }
    const w = arm.wrist.getPosition();
    return { ok: true, error: err(), history: history, wrist: [w.x, w.y, w.z], target: [T.x, T.y, T.z] };
}
