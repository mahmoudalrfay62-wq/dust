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
        // WORLD-SPACE REST ROTATIONS, not local ones. Copying local rotations assumes both
        // rigs orient their bones the same way inside each bone's own frame, and they do not:
        // this soldier's arms are bound in an A-pose and the clip rig's in a T-pose, so the
        // legs landed within 2 cm of the clip and the hands came out 36 cm high and 25 cm
        // forward. The copy pass works in world space instead - the same rotation the clip
        // applies in the world is applied to the soldier's bone - which is independent of how
        // either rig stores its local axes.
        this.rest = new Map();
        const srcBones = indexByName(sourceRoot);
        for (const [src, dst] of this.res.pairs) {
            const sb = srcBones[src];
            if (!sb || !dst) continue;
            this.rest.set(src, {
                dst,
                srcRestWorld: sb.getRotation().clone(),
                dstRestWorld: dst.getRotation().clone()
            });
        }
        this._q = new pc.Quat();
        this._i = new pc.Quat();
        this._p = new pc.Quat();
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
            // delta = srcWorldNow * inverse(srcWorldRest): the rotation the clip has applied
            // to this bone since the bind pose, in world space.
            this._i.copy(rec.srcRestWorld).invert();
            this._q.copy(sb.getRotation()).mul(this._i);
            // dstWorld = delta * dstRestWorld
            const dstWorld = this._p.copy(this._q).mul(rec.dstRestWorld);
            // back into the soldier's parent frame, because setLocalRotation is what writes
            const parent = dst.parent;
            if (parent) {
                this._i.copy(parent.getRotation()).invert();
                dstWorld.mul(this._i);
            }
            dst.setLocalRotation(dstWorld);
        }
    }

    destroy() {
        try { this.evaluator.removeClips(); } catch (e) { }
        this.evaluator = null;
    }
}
