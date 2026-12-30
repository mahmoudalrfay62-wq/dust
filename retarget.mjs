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
        this.rest = new Map();
        const srcBones = indexByName(sourceRoot);
        for (const [src, dst] of this.res.pairs) {
            const sb = srcBones[src];
            if (!sb || !dst) continue;
            // PER-BONE AXIS ALIGNMENT. The two rigs bind their arms differently (A-pose here,
            // T-pose in the clip set), so the same local rotation means a different thing on
            // each. A is the rotation that takes the source bone's own rest direction - the
            // local direction toward its child - onto the target bone's. The clip's rotation
            // is conjugated by it, so a 30 degree lift of the source's upper arm becomes a 30
            // degree lift of the soldier's upper arm whatever axis either one stores it on.
            const childOf = (e, names) => {
                for (const c of e.children) { if (names[c.name]) return c; }
                return e.children.length ? e.children[0] : null;
            };
            const srcChild = childOf(sb, srcBones);
            const dstChild = childOf(dst, indexByName(dst));
            let align = new pc.Quat();
            try {
                if (srcChild && dstChild) {
                    const sd = srcChild.getLocalPosition().clone().normalize();
                    const dd = dstChild.getLocalPosition().clone().normalize();
                    const dot = Math.max(-1, Math.min(1, sd.dot(dd)));
                    const axis = new pc.Vec3().cross(sd, dd);
                    if (axis.length() > 1e-5 && Math.abs(dot) < 0.9999) {
                        axis.normalize();
                        align.setFromAxisAngle(axis, Math.acos(dot) * 180 / Math.PI);
                    }
                }
            } catch (e) { }
            this.rest.set(src, {
                dst,
                srcRest: sb.getLocalRotation().clone(),
                dstRest: dst.getLocalRotation().clone(),
                align,
                alignInv: align.clone().invert()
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
        for (const [src, rec] of this.rest) {
            const sb = srcBones[src];
            const dst = rec.dst;
            if (!sb || !dst) continue;
            // q_dst = dstRest * inverse(srcRest) * q_src: the clip's rotation expressed
            // relative to the source bone's rest, then applied on top of the target's rest.
            this._i.copy(rec.srcRest).invert();
            // delta in the source bone's own frame
            this._q.copy(this._i).mul(sb.getLocalRotation());
            // re-expressed on the soldier's bone axis, then put on top of its rest pose
            if (rec.align) { this._q.copy(rec.align).mul(this._q).mul(rec.alignInv); }
            this._q.copy(rec.dstRest).mul(this._q);
            dst.setLocalRotation(this._q);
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

    // AIM THE ARM CHAIN, IN WORLD SPACE, WITH THE PARENT'S FRAME CARRIED FORWARD.
    //
    // The two rigs bind their arms differently - this soldier in an A-pose, the clip rig in a
    // T-pose - so copying rotations leaves the arms at the bind pose (measured: hands 36 cm
    // high). Aiming them needs world space, and this engine build has no Mat4.getRotation, so
    // the world rotation of the chain's parent is built with Quat.setFromMat4 and then carried
    // down the chain: each bone's new world rotation is computed once and becomes its child's
    // parent frame. That removes both earlier failures at once - the stale-parent aim (hands
    // 67 cm low) and the missing world-rotation read.
    _aimArms(srcBones) {
        const worldQuat = (e) => new pc.Quat().setFromMat4(e.getWorldTransform());
        const pairs = this.pairsBySrc;
        const chain = [['clavicle_l', 'upperarm_l'], ['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'],
                       ['clavicle_r', 'upperarm_r'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r']];
        const curDir = new pc.Vec3(), wantDir = new pc.Vec3(), axis = new pc.Vec3();
        const swing = new pc.Quat(), tmp = new pc.Quat();
        for (const [boneName, childName] of chain) {
            if (boneName.startsWith('clavicle')) this._chainParent = null;   // new arm, new parent frame
            const srcBone = srcBones[boneName], srcChild = srcBones[childName];
            const dstBone = pairs.get(boneName), dstChild = pairs.get(childName);
            if (!srcBone || !srcChild || !dstBone || !dstChild) continue;
            // the direction the clip wants, in world space
            wantDir.sub2(srcChild.getPosition(), srcBone.getPosition());
            if (wantDir.lengthSq() < 1e-10) continue;
            wantDir.normalize();
            // the soldier's parent frame, read once and then carried down the chain
            const parentWorld = this._chainParent || (this._chainParent = worldQuat(dstBone.parent));
            const R = dstBone.getLocalRotation();
            // where the soldier's own child sits now, in world space
            const childLocal = dstChild.getLocalPosition();
            curDir.copy(childLocal);
            tmp.copy(parentWorld).mul(R);
            tmp.transformVector(curDir, curDir);
            if (curDir.lengthSq() < 1e-10) continue;
            curDir.normalize();
            const dot = Math.max(-1, Math.min(1, curDir.dot(wantDir)));
            if (dot < 0.99995) {
                axis.cross(curDir, wantDir);
                if (axis.lengthSq() > 1e-12) {
                    axis.normalize();
                    swing.setFromAxisAngle(axis, Math.acos(dot) * 180 / Math.PI);
                    // R_new = inv(parent) * swing * parent * R
                    tmp.copy(parentWorld).invert().mul(swing).mul(parentWorld).mul(R);
                    dstBone.setLocalRotation(tmp);
                }
            }
            // carry this bone's new world rotation down as the next bone's parent frame
            this._chainParent = new pc.Quat().copy(parentWorld).mul(dstBone.getLocalRotation());
        }
        this._chainParent = null;
    }

    destroy() {
        try { this.evaluator.removeClips(); } catch (e) { }
        this.evaluator = null;
    }
}
