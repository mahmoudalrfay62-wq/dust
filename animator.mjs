// THE ANIMATOR. One clip set, one state machine, driving any body that carries the rig
// the clips were authored on.
//
// The clips are Quaternius Universal Animation Library 1 + 2 (CC0 1.0), 24 clips on one
// 65-joint humanoid. They are played here through the engine's own evaluator - AnimBinder
// resolves a track's node paths against a real entity hierarchy and AnimEvaluator writes
// the values - because the AnimComponent's own binding layer silently did nothing on a
// container-instantiated glTF: the states registered, the layer reported playing, and the
// body stayed in its bind pose. This path has no state graph to misconfigure.
import * as pc from 'playcanvas';

// The clip names in the GLB, in the order the file lists them. The engine names a track
// after its resource path ('anims-core.glb/animation/4'), not after the clip, so the names
// are recovered by index; the count is checked on load and a mismatch is logged rather than
// silently playing the wrong clip.
export const CLIP_NAMES = ['Crouch_Fwd_Loop', 'Crouch_Idle_Loop', 'Death01', 'Hit_Chest',
    'Hit_Head', 'Idle_Loop', 'Jog_Fwd_Loop', 'Jump_Land', 'Jump_Loop', 'Jump_Start',
    'Pistol_Aim_Down', 'Pistol_Aim_Neutral', 'Pistol_Aim_Up', 'Pistol_Idle_Loop',
    'Punch_Cross', 'Punch_Jab', 'Sprint_Loop', 'Walk_Loop', 'Hit_Knockback', 'Melee_Hook',
    'Melee_Hook_Rec', 'Slide_Exit', 'Slide_Loop', 'Slide_Start'];

// The states the game actually has, mapped onto the clips. One place: a state that is not
// in here has no clip and falls back to idle rather than to nothing.
export const STATE_CLIP = {
    idle: 'Idle_Loop',
    walk: 'Walk_Loop',
    jog: 'Jog_Fwd_Loop',
    sprint: 'Sprint_Loop',
    crouch: 'Crouch_Fwd_Loop',
    crouchIdle: 'Crouch_Idle_Loop',
    slideStart: 'Slide_Start',
    slide: 'Slide_Loop',
    slideExit: 'Slide_Exit',
    aim: 'Pistol_Idle_Loop',
    aimUp: 'Pistol_Aim_Up',
    aimDown: 'Pistol_Aim_Down',
    punchJab: 'Punch_Jab',
    punchCross: 'Punch_Cross',
    melee: 'Melee_Hook',
    hit: 'Hit_Chest',
    hitHead: 'Hit_Head',
    death: 'Death01',
    jump: 'Jump_Loop',
    land: 'Jump_Land'
};

// The clips authored for their own stride. A jog plays at 0.93 s and a sprint at 0.67 s, so
// the playback rate is driven from the speed the body is actually travelling; without this
// a walking body slides its feet at jog cadence.
const STRIDE = { Walk_Loop: 1.55, Jog_Fwd_Loop: 4.4, Sprint_Loop: 6.6, Crouch_Fwd_Loop: 1.15 };

export class ClipSet {
    constructor(resource) {
        this.resource = resource;
        this.tracks = {};
        const list = resource.animations || [];
        if (list.length !== CLIP_NAMES.length) {
            console.warn('anim set: expected', CLIP_NAMES.length, 'clips, got', list.length);
        }
        // A CONTAINER'S animations ARE ASSETS, NOT TRACKS. Each entry is an asset whose
        // .resource is the AnimTrack; handing the asset straight to AnimClip made the
        // evaluator read _inputs off an object that does not have one, which is the
        // "cannot read properties of undefined (reading 'length')" that killed the first
        // three attempts at this. The track is taken out of the asset here, once.
        list.forEach((entry, i) => {
            const track = (entry && entry.resource) ? entry.resource : entry;
            const name = CLIP_NAMES[i] || (track && track.name) || ('clip' + i);
            this.tracks[name] = track;
        });
        this.names = Object.keys(this.tracks);
    }

    static load(app, url) {
        return new Promise((resolve, reject) => {
            app.assets.loadFromUrl(url, 'container', (err, asset) => {
                if (!asset || !asset.resource) { reject(err || new Error('anim set failed: ' + url)); return; }
                resolve(new ClipSet(asset.resource));
            });
        });
    }

    // A body carrying this rig, ready to be animated. The caller parents it and places it.
    newBody() {
        const e = this.resource.instantiateRenderEntity();
        e.name = 'AnimBody';
        return e;
    }

    animator(entity) { return new BodyAnimator(this, entity); }
}

export class BodyAnimator {
    constructor(set, entity) {
        this.set = set;
        this.entity = entity;
        this.state = 'idle';
        this.rate = 1;
        const Binder = pc.DefaultAnimBinder || pc.AnimBinder;
        this.binder = new Binder(entity);
        this.evaluator = new pc.AnimEvaluator(this.binder);
        this.clip = null;
    }

    // Hard cut for now: the engine's evaluator blends clips by weight, and wiring a
    // crossfade is the next step. A cut between two locomotion clips at the same phase is
    // barely visible; a cut into a punch is meant to be a snap.
    play(state, rate) {
        const name = STATE_CLIP[state] || STATE_CLIP.idle;
        const track = this.set.tracks[name];
        if (!track) return false;
        if (rate !== undefined && rate > 0) this.rate = rate;
        if (this.state === state && this.clip) return true;
        this.evaluator.removeClips();
        this.clip = new pc.AnimClip(track, 0, this.rate, true, true);
        this.evaluator.addClip(this.clip);
        this.state = state;
        return true;
    }

    // Drive from what the body is doing: speed picks the clip inside a locomotion band, and
    // the playback rate follows the speed inside that band.
    locomotion(speed, stance) {
        const spd = Math.max(0, speed || 0);
        let state = 'idle', rate = 1;
        if (stance === 1) {
            state = spd > 0.4 ? 'crouch' : 'crouchIdle';
            rate = Math.min(1.6, Math.max(0.6, spd / 1.15));
        } else if (spd > 4.6) {
            state = 'sprint';
            rate = Math.min(1.5, Math.max(0.7, spd / STRIDE.Sprint_Loop));
        } else if (spd > 1.7) {
            state = 'jog';
            rate = Math.min(1.5, Math.max(0.7, spd / STRIDE.Jog_Fwd_Loop));
        } else if (spd > 0.4) {
            state = 'walk';
            rate = Math.min(1.5, Math.max(0.7, spd / STRIDE.Walk_Loop));
        }
        return this.play(state, rate);
    }

    update(dt) {
        if (!this.evaluator) return;
        this.evaluator.update(Math.max(0, Math.min(0.1, dt || 0)));
    }

    destroy() {
        try { this.evaluator.removeClips(); } catch (e) { }
        this.evaluator = null;
        this.clip = null;
    }
}
