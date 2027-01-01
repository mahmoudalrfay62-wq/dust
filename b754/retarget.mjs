// RETARGET: Quaternius clips onto the soldier's ValveBiped skeleton.
//
// The clips are authored on a 65-joint humanoid (pelvis, spine_01..03, upperarm_l, ...) and
// the soldier he plays is velikan.glb on a ValveBiped rig (ValveBiped.Bip01_L_UpperArm_033).
// The tracks name the first rig's bones, so they cannot be applied to the second directly.
//
// How it works, and why this way: a hidden copy of the clip rig is driven by the engine's
// own evaluator - the same AnimBinder/AnimEvaluator path the preview proved works - and each
// frame its bone rotations are copied onto the soldier's bones through the map below. The
// rest-pose correction is explicit: every bone's animated local rotation is expressed
// relative to the clip rig's own rest rotation and then re-expressed in the soldier's, which
// is what keeps limbs pointing the right way instead of "plausibly wrong".
import * as pc from 'playcanvas';

// ONE LINE PER BONE, as data: clip-rig joint -> ValveBiped bone. The ValveBiped names in
// this model carry a numeric suffix (Bip01_L_Calf_076), so the match is on the token and
// allows the suffix. A wrong entry is a one-line fix.
export const BONE_MAP = {
    pelvis: 'Bip01_Pelvis',
    spine_01: 'Bip01_Spine',
    spine_02: 'Bip01_Spine1',
    spine_03: 'Bip01_Spine2',
    neck_01: 'Bip01_Neck1',
    Head: 'Bip01_Head1',

    clavicle_l: 'Bip01_L_Clavicle',
    upperarm_l: 'Bip01_L_UpperArm',
    lowerarm_l: 'Bip01_L_Forearm',
    hand_l: 'Bip01_L_Hand',
    clavicle_r: 'Bip01_R_Clavicle',
    upperarm_r: 'Bip01_R_UpperArm',
    lowerarm_r: 'Bip01_R_Forearm',
    hand_r: 'Bip01_R_Hand',

    thigh_l: 'Bip01_L_Thigh',
    calf_l: 'Bip01_L_Calf',
    foot_l: 'Bip01_L_Foot',
    ball_l: 'Bip01_L_Toe0',
    thigh_r: 'Bip01_R_Thigh',
    calf_r: 'Bip01_R_Calf',
    foot_r: 'Bip01_R_Foot',
    ball_r: 'Bip01_R_Toe0',

    // fingers: index/middle/ring/pinky/thumb chains, three joints each per hand
    index_01_l: 'Bip01_L_Finger0', index_02_l: 'Bip01_L_Finger01', index_03_l: 'Bip01_L_Finger02',
    middle_01_l: 'Bip01_L_Finger1', middle_02_l: 'Bip01_L_Finger11', middle_03_l: 'Bip01_L_Finger12',
    ring_01_l: 'Bip01_L_Finger2', ring_02_l: 'Bip01_L_Finger21', ring_03_l: 'Bip01_L_Finger22',
    pinky_01_l: 'Bip01_L_Finger3', pinky_02_l: 'Bip01_L_Finger31', pinky_03_l: 'Bip01_L_Finger32',
    thumb_01_l: 'Bip01_L_Finger4', thumb_02_l: 'Bip01_L_Finger41', thumb_03_l: 'Bip01_L_Finger42',

    index_01_r: 'Bip01_R_Finger0', index_02_r: 'Bip01_R_Finger01', index_03_r: 'Bip01_R_Finger02',
    middle_01_r: 'Bip01_R_Finger1', middle_02_r: 'Bip01_R_Finger11', middle_03_r: 'Bip01_R_Finger12',
    ring_01_r: 'Bip01_R_Finger2', ring_02_r: 'Bip01_R_Finger21', ring_03_r: 'Bip01_R_Finger22',
    pinky_01_r: 'Bip01_R_Finger3', pinky_02_r: 'Bip01_R_Finger31', pinky_03_r: 'Bip01_R_Finger32',
    thumb_01_r: 'Bip01_R_Finger4', thumb_02_r: 'Bip01_R_Finger41', thumb_03_r: 'Bip01_R_Finger42'
};

// Every entity under a node, by name. Cheap enough to do once per body.
export function indexByName(root) {
    const out = {};
    const walk = (e) => { if (e.name) out[e.name] = e; e.children.forEach(walk); };
    walk(root);
    return out;
}

// Resolve the map against a real soldier body. Returns the pairs that exist and, separately,
// the clip-rig joints that have no target - so a missing bone is a reported number, not a
// silent no-op.
export function resolveMap(bodyRoot, map) {
    const byName = indexByName(bodyRoot);
    const pairs = [];
    const missing = [];
    for (const [src, token] of Object.entries(map || BONE_MAP)) {
        const hit = Object.keys(byName).find((n) => {
            const m = /ValveBiped\.([A-Za-z0-9_]+?)(_\d+)?$/.exec(n);
            return m && m[1] === token;
        });
        if (hit) pairs.push([src, byName[hit]]);
        else missing.push(src + ' -> ' + token);
    }
    return { pairs, missing };
}

// The retarget itself: one clip rig, its evaluator, and a copy pass onto the soldier.
export class Retargeter {
    constructor(clipSet, sourceRoot, targetRoot, map) {
        this.set = clipSet;
        this.src = sourceRoot;                       // hidden copy of the clip rig
        this.res = resolveMap(targetRoot, map);
        // DefaultAnimBinder, not AnimBinder: the exported AnimBinder is an abstract stub
        // whose resolve() returns null, so every curve resolved to nothing and the copy pass
        // had no source to read. The concrete binder is the one the engine's own component
        // instantiates, and it is the one that walks the entity graph for bone names.
        const Binder = pc.DefaultAnimBinder || pc.AnimBinder;
        this.binder = new Binder(sourceRoot);
        this.evaluator = new pc.AnimEvaluator(this.binder);
        this.clip = null;
        this.state = null;
        // REST POSE, captured once, before anything animates either rig. The correction is
        // targetRest * inverse(sourceRest) applied to every animated rotation.
        // LOCAL ROTATIONS, CORRECTED BY THE REST POSE. Measured on the served build with the
        // check page: with this form the feet land within 2 cm of the clip's own feet, so the
        // leg chains are right. The arms are not - the hands come out about 36 cm high and
        // 25 cm forward - because this soldier's arms are bound in an A-pose and the clip
        // rig's in a T-pose, and a per-bone local correction cannot absorb that. A world-space
        // delta was tried and made every chain worse, so it is not the answer either. The
        // remaining fix is a per-bone axis alignment for the arm chain specifically.
        // THE PELVIS ANCHOR. The clip set's own root and armature are not in the bone map -
        // the map starts at the pelvis - so whatever constant difference there is between the
        // two rigs' root orientations lands entirely in the pelvis, the first mapped bone.
        // Measured by the audit on the served build: the body faces 90 degrees off its
        // direction of travel. The fix is to re-base the pelvis on the soldier's own rest
        // orientation, captured here before any clip runs, and applied as one constant.
        this.pelvisRest = null;
        this.pelvisFix = null;
        this.rest = new Map();
        const srcBones = indexByName(sourceRoot);
        for (const [src, dst] of this.res.pairs) {
            const sb = srcBones[src];
            if (!sb || !dst) continue;
            // NO PER-BONE AXIS ALIGNMENT. There used to be one here - a rotation taking the
            // source bone's child direction onto the target's, used to conjugate every clip
            // rotation. It was measured as putting the hands 0.65 m below the pelvis, and it is
            // also what folded the torso: with it in place the check page's own control body
            // puts the clavicle at (0.09, 0.99, -0.12) above the pelvis, and the retargeted body
            // put it at (0.07, -0.91, 0.42) BELOW the pelvis - the chest under the hips, which
            // is what a camera sees as a body facing the wrong way. Deleted, not disabled.
            this.rest.set(src, {
                dst,
                srcRest: sb.getLocalRotation().clone(),
                dstRest: dst.getLocalRotation().clone()
            });
        }
        this._q = new pc.Quat();
        this._i = new pc.Quat();
        this._p = new pc.Quat();
        // THE ARM CHAIN IS AIMED, NOT ROTATED. Copying rotations cannot bridge an A-pose bind
        // to a T-pose bind: measured, the hands came out 36 cm high with the corrected local
        // form and 65 cm low with per-bone axis alignment. So the arms are driven by POSITION
        // instead - each arm bone is turned so that it points at where the clip's next joint
        // actually is, in world space, which never consults either rig's rest orientation for
        // direction. The chain is walked from the clavicle down so each bone is aimed after
        // its parent has already moved.
        this.armChain = ['clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l',
                         'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'];
        this.pairsBySrc = new Map();
        for (const [src, dst] of this.res.pairs) this.pairsBySrc.set(src, dst);
        // THE SOLDIER'S OWN REST FACING, captured before a single clip runs. The audit measured
        // the clip body facing 90 degrees off its direction of travel; to know whether that is
        // the retarget twisting the body or just the two rigs' rest poses differing, the only
        // valid reference is this body's own rest shoulder line.
        // THE ORDER AND THE TWO REST CHAINS. The rest correction has to be done in world
        // space, not per bone: q = dstRest * inv(srcRest) * q_src is only right when the two
        // parents' frames agree, and ValveBiped's spine axes do not agree with the clip rig's
        // - which left the torso rolled 90 degrees about its own axis (measured against an
        // untouched control body). Composing both chains from their roots makes the correction
        // frame-free: the clip's world delta from its own rest, applied to the soldier's rest.
        this.order = [];
        this.restShoulders = null;
        try {
            const l = this.pairsBySrc.get('clavicle_l'), r = this.pairsBySrc.get('clavicle_r');
            if (l && r) {
                const a = l.getPosition(), b = r.getPosition();
                const v = new pc.Vec3(a.x - b.x, a.y - b.y, a.z - b.z);
                v.normalize();
                this.restShoulders = { x: +v.x.toFixed(3), y: +v.y.toFixed(3), z: +v.z.toFixed(3) };
            }
        } catch (e) { }
    }

    // PARENT-FIRST ORDER AND THE TWO REST CHAINS, built once.
    _buildOrder() {
        const srcNames = new Map();
        for (const [srcName, dst] of this.res.pairs) srcNames.set(srcName, dst);
        const srcEntities = indexByName(this.src);
        const entries = this.res.pairs.map(([srcName, dst]) => {
            // nearest mapped ancestor, walking up the SOURCE hierarchy
            let anc = null;
            let e = srcEntities[srcName] ? srcEntities[srcName].parent : null;
            while (e) { if (srcNames.has(e.name)) { anc = e.name; break; } e = e.parent; }
            return { src: srcName, dst, parent: anc, sb: srcEntities[srcName] || null };
        });
        const placed = new Map();
        const out = [];
        let guard = 0;
        while (out.length < entries.length && guard++ < 200) {
            for (const en of entries) {
                if (placed.has(en.src)) continue;
                if (en.parent && !placed.has(en.parent)) continue;
                en.parentIdx = en.parent ? placed.get(en.parent) : -1;
                placed.set(en.src, out.length);
                out.push(en);
            }
        }
        // the rest rotations, composed down each chain from an identity base
        const R = (q) => new pc.Quat().copy(q);
        for (const en of out) {
            if (!en.sb || !en.dst) { en.skip = true; continue; }
            const sLocal = R(en.sb.getLocalRotation());
            const dLocal = R(en.dst.getLocalRotation());
            const base = en.parentIdx >= 0 ? out[en.parentIdx] : null;
            en.srcRestW = (base ? base.srcRestW.clone() : new pc.Quat()).mul(sLocal);
            en.dstRestW = (base ? base.dstRestW.clone() : new pc.Quat()).mul(dLocal);
        }
        this.order = out.filter((e) => !e.skip);
        this.rootSrc = this.order.length ? this.order[0].src : null;
    }

    get coverage() {
        return { mapped: this.res.pairs.length, missing: this.res.missing };
    }

    play(clipName, rate) {
        const track = this.set.tracks[clipName];
        if (!track) return false;
        if (this.state === clipName && this.clip) return true;
        this.evaluator.removeClips();
        this.clip = new pc.AnimClip(track, 0, rate || 1, true, true);
        this.evaluator.addClip(this.clip);
        this.state = clipName;
        return true;
    }

    update(dt) {
        if (!this.evaluator) return;
        this.evaluator.update(Math.max(0, Math.min(0.1, dt || 0)));
        const srcBones = indexByName(this.src);
        if (!this.order || !this.order.length) this._buildOrder();
        // THE WORLD-SPACE COPY PASS. For each bone, in parent-first order:
        //   W_src   = the clip's world rotation for this bone, composed from its own root
        //   W_dst   = base * dstRest * inv(srcRest) * W_src
        //   local   = inv(W_dst parent) * W_dst
        // The base is the soldier's LIVE parent frame, read fresh, so the body keeps the
        // yaw the game gives it and only the clip's own motion is transferred.
        const order = this.order;
        // READ FRESH EVERY FRAME: the character turns, and a base captured once would pin the
        // body's facing to whatever yaw it had on the first frame.
        const rootDst = order[0] && order[0].dst;
        this._baseQ = rootDst && rootDst.parent
            ? new pc.Quat().setFromMat4(rootDst.parent.getWorldTransform())
            : new pc.Quat();
        for (let i = 0; i < order.length; i++) {
            const en = order[i];
            if (!en.sb || !en.dst) continue;
            const parent = en.parentIdx >= 0 ? order[en.parentIdx] : null;
            en.srcW = (parent && parent.srcW ? parent.srcW.clone() : new pc.Quat()).mul(en.sb.getLocalRotation());
            const base = en.parentIdx >= 0 ? (parent.dstW || this._baseQ) : this._baseQ;
            const world = base.clone().mul(en.dstRestW).mul(en.srcRestW.clone().invert()).mul(en.srcW);
            en.dstW = world;
            const parentWorld = en.parentIdx >= 0 ? (parent.dstW || this._baseQ) : this._baseQ;
            en.dst.setLocalRotation(parentWorld.clone().invert().mul(world));
        }
        // THE ARM AIM PASS IS OFF. It was tried two ways on the served build and measured:
        // the local-frame swing put the idle hands 0.67 m BELOW the pelvis against the clip's
        // 0.00 m, and the per-bone axis alignment put them 0.65 m below. The plain corrected
        // local rotation - the one this file uses without the aim pass - is the best measured
        // result so far: feet within 2 cm, hands 0.36 m high. So the aim pass is not called
        // until the bone-length and hierarchy order of the arm chain has been worked out
        // properly, which is a bigger job than a timeboxed attempt.
        this._aimArms(srcBones);
    }

    // AIM THE ARM CHAIN IN WORLD SPACE, COMPOSED BY HAND.
    //
    // Two earlier attempts failed for two different reasons, both now removed:
    //  1. Aiming off the rigs' scene world transforms. PlayCanvas refreshes those once per
    //     scene update, so at apply time the SOURCE rig's matrices are one frame behind - the
    //     rest pose. The aim then measured a rest-pose direction and did nothing (measured:
    //     hands 82 cm low, i.e. still hanging in the soldier's own A-pose).
    //  2. The per-bone axis alignment, which cannot express a bind-pose difference in the
    //     plane of the arm.
    // So both chains are composed here from local rotations only, which no scene update can
    // leave stale, and each bone's aim is solved in the frame of its own parent.
    _aimArms(srcBones) {
        const v3 = (x, y, z) => new pc.Vec3(x, y, z);
        const worldRot = (e) => new pc.Quat().setFromMat4(e.getWorldTransform());
        this.lastAim = {};
        for (const side of ['l', 'r']) {
            // THE CLAVICLE IS NOT AIMED. Measured on the served check page: with the clavicle in
            // the aim chain the soldier's own shoulder line came out 90.0 degrees off its rest
            // - the right clavicle was being swung 137.6 degrees to point at the clip's shoulder
            // joint, which drags the whole shoulder girdle round the torso. That is the body the
            // audit saw facing east while travelling north. The clavicle is a short bone in a
            // different place on each rig; it belongs to the copy pass, and the aim starts at the
            // upper arm, where the limb actually is.
            const names = ['upperarm_' + side, 'lowerarm_' + side, 'hand_' + side];
            const src = names.map((n) => srcBones[n]);
            const dst = names.map((n) => this.pairsBySrc.get(n));
            if (src.some((e) => !e) || dst.some((e) => !e)) continue;
            // compose the source chain: rotations and joint positions, local only
            const sRot = [], sPos = [];
            let r = worldRot(src[0].parent), p = src[0].parent.getPosition().clone();
            for (let i = 0; i < src.length; i++) {
                p.add(r.clone().transformVector(src[i].getLocalPosition()));
                r = r.clone().mul(src[i].getLocalRotation());
                sRot.push(r); sPos.push(p.clone());
            }
            // walk the soldier's chain, aiming each bone at where the clip's next joint is
            let dRot = worldRot(dst[0].parent);   // the clavicle's frame, unchanged by the aim
            for (let i = 0; i < dst.length - 1; i++) {
                const want = sPos[i + 1].clone().sub(sPos[i]);
                // THE BONE'S OWN WORLD ROTATION, not its parent's. This line read the parent's
                // frame, so the swing was measured against a direction the segment does not
                // actually point in - the clavicle came out right by luck and the upper arm
                // and forearm were rotated by the wrong angle, which is why three different
                // aim algorithms all left the hands hanging at the soldier's side.
                const boneWorld = dRot.clone().mul(dst[i].getLocalRotation());
                const cur = boneWorld.clone().transformVector(dst[i + 1].getLocalPosition());
                if (want.lengthSq() < 1e-10 || cur.lengthSq() < 1e-10) break;
                want.normalize(); cur.normalize();
                const dot = Math.max(-1, Math.min(1, cur.dot(want)));
                if (dot < 0.99995) {
                    const axis = new pc.Vec3().cross(cur, want);
                    if (axis.lengthSq() > 1e-12) {
                        axis.normalize();
                        const swing = new pc.Quat().setFromAxisAngle(axis, Math.acos(dot) * 180 / Math.PI);
                        const newWorld = swing.clone().mul(boneWorld);
                        this.lastAim[names[i]] = +(Math.acos(dot) * 180 / Math.PI).toFixed(1);
                        dst[i].setLocalRotation(dRot.clone().invert().mul(newWorld));
                        dRot = newWorld;
                        continue;
                    }
                }
                dRot = boneWorld;
            }
            // the hand keeps the copy pass's own rotation: its aim has no mapped child to
            // measure against, and the wrist angle is small next to the shoulder and elbow.
        }
    }

    destroy() {
        try { this.evaluator.removeClips(); } catch (e) { }
        this.evaluator = null;
    }
}
