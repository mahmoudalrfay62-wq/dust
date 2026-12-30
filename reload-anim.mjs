// ---------------------------------------------------------------------------
// THE RELOAD HAND - precomputed key poses, blended.
//
// No runtime solver. The left arm's key poses are SOLVED ONCE when the viewmodel
// is built, by a coarse-to-fine coordinate search that walks the shoulder's and
// elbow's local quaternions and keeps only moves that bring the left wrist closer
// to the target. Measured on v289 for the mag grip: 0.3789 -> 0.1997 -> 0.0657 ->
// 0.0100 m, monotone, 1 cm at the hand. (The per-joint gradient climb in
// viewmodel-ik.mjs does not converge on this rig; this one does, because each
// candidate is scored from a fixed base quaternion instead of an accumulating one.)
//
// The poses are stored as local quaternions, never as Euler angles: read-back Euler
// on these bones does not return what was written.
//
// WHY NOT IK EVERY FRAME: the search costs a few thousand transform reads, and the
// rig fought every world-space assumption we made. Precomputing removes both risks.
// ---------------------------------------------------------------------------

import { pickViewmodelSkin } from './viewmodel-ik.mjs?v398';
import { initClipPlayback } from './vm-clip.mjs?v398';

const PAIRS = [['elbow', 'z'], ['elbow', 'y'], ['shoulder', 'z'], ['elbow', 'x'], ['shoulder', 'x'], ['shoulder', 'y']];

// THE CLIP PATH. When the model's own reload animation can be played, it drives the
// arm instead of the hand-authored poses - his instruction: do not adjust the model,
// put its reload in. Everything below the clip is the old pose system, kept only as
// the fallback if the clip cannot be resolved.
let CLIP = null;
let CLIP_TRIED = false;
function clipFor() {
    if (CLIP || CLIP_TRIED) return CLIP;
    // OFF BY DEFAULT: what he sees is unchanged unless the flag is passed. The clip is
    // still being framed (the gun deforms because the weapon mesh shares the left arm's
    // bones), so it stays behind ?reloadclip=1 until that is solved.
    // ON BY DEFAULT since v296. This is the reload he asked for - the model's own clip -
    // and it is what the video showed him. The authored-pose reload that ran by default
    // before is now behind ?reloadposes=1, kept for one day so the two can be compared,
    // and ?reloadclip=0 is the explicit opt-out. Two reload systems on one arm is how
    // this project got into trouble; the poses are on their way out.
    try {
        const q = new URLSearchParams(location.search);
        if (q.get('reloadposes') === '1') return null;
        if (q.get('reloadclip') === '0') return null;
        window.__clipOwn = q.get('clipown') === '1';
    } catch (e) { return null; }
    try {
        const g = window.DUST && window.DUST.game;
        if (!g) return null;
        const skin = pickViewmodelSkin(g.app, 5, g.vmGroup);
        if (!skin) return null;
        const c = initClipPlayback(g.app, skin, { clip: (function(){ try { const v = new URLSearchParams(location.search).get('clipidx'); const n = v ? parseInt(v, 10) : 3; return isFinite(n) ? n : 3; } catch (e) { return 3; } })() });
        if (!c) return null;
        // ONE SYSTEM PER BONE. The procedural magazine drop and the reload cant both
        // fight the clip (the clip moves the mag's own bones and the whole weapon), so
        // both are switched off while the clip drives. Measured reason: two systems on
        // the same nodes is exactly what made the old reload read as a still picture.
        try { g._magMesh = null; g._cantOn = false; } catch (e) { }
        CLIP = c;
        CLIP_TRIED = true;
        try { console.log('RELOAD CLIP ' + JSON.stringify({ clip: c.clip, dur: +c.duration.toFixed(3), curves: c.curves, missing: c.missing, window: c.window.map(v => +v.toFixed(3)), windowLen: +c.windowLen.toFixed(3), scaleTo15: +(c.windowLen / 1.5).toFixed(3), fitRef: c.fit && c.fit.ref, fitD0: c.fit && c.fit.d0.map(v => +v.toFixed(6)), fitDrift: c.fit && +c.fit.drift.toFixed(6), fitRotDriftDeg: c.fit && +(c.fit.rotDrift || 0).toFixed(4), fitEndErr: c.fit && +(c.fit.endErr || 0).toFixed(6), chainLen: c.fit && c.fit.chainLen, skinUnderGroup: skin && skin.underGroup, aimP: c.fit && c.fit.aimP.map(v => +v.toFixed(4)), a0P: c.fit && c.fit.a0P.map(v => +v.toFixed(4)), a1P: c.fit && c.fit.a1P.map(v => +v.toFixed(4)), dqW: c.fit && +c.fit.dqW.toFixed(5), cantBefore: c.cant && +c.cant.before.toFixed(4), cantAfter: c.cant && +c.cant.after.toFixed(4), cantPeak: c.cant && +c.cant.tPeak.toFixed(3), vmove: c.vmove, offW: c.fit && c.fit.offW.map(function(v){return +v.toFixed(4);}), worldDrift: c.fit && +c.fit.worldDrift.toFixed(4), dur: +c.duration.toFixed(3) })); } catch (e) { }
        return CLIP;
    } catch (e) { try { console.log('RELOAD CLIP FAIL ' + (e && e.stack ? String(e.stack).slice(0,700) : String(e))); } catch (e2) { } return null; }
}

// THE EMPTY RELOAD IS A DIFFERENT CLIP, not a different pose set. Measured on the
// model's own tracks: /3 (4.042 s, 81 curves, 49 bones) moves the magazine but never
// touches j_charging_handle_0152 or j_bolt_0151 - that is the tactical reload. /4
// (4.417 s, 106 curves, 63 bones) moves the mag AND the bolt (2.07 model units), the
// charging handle (1.39) and the bolt release (0.15) - that is the empty reload.
// Behind its own flag so the live tactical path is untouched: ?reloadclipempty=1.
let CLIP_E = null;
let CLIP_E_TRIED = false;
function clipForEmpty() {
    if (CLIP_E || CLIP_E_TRIED) return CLIP_E;
    try {
        const q = new URLSearchParams(location.search);
        // the empty reload keeps its own flag until the tactical one has been accepted
        if (q.get('reloadclipempty') !== '1') { CLIP_E_TRIED = true; return null; }
        if (q.get('reloadposes') === '1' || q.get('reloadclip') === '0') { CLIP_E_TRIED = true; return null; }
    } catch (e) { return null; }
    try {
        const g = window.DUST && window.DUST.game;
        if (!g) return null;
        const skin = pickViewmodelSkin(g.app, 5, g.vmGroup);
        if (!skin) return null;
        const c = initClipPlayback(g.app, skin, { clip: 4 });
        if (!c) { CLIP_E_TRIED = true; return null; }
        try { g._magMesh = null; g._cantOn = false; } catch (e) { }
        CLIP_E = c;
        CLIP_E_TRIED = true;
        try { console.log('RELOAD CLIP EMPTY ' + JSON.stringify({ clip: c.clip, dur: +c.duration.toFixed(3), curves: c.curves, missing: c.missing, window: c.window.map(function (v) { return +v.toFixed(3); }), windowLen: +c.windowLen.toFixed(3), scaleTo15: +(c.windowLen / 1.5).toFixed(3) })); } catch (e) { }
        return CLIP_E;
    } catch (e) { CLIP_E_TRIED = true; try { console.log('RELOAD CLIP EMPTY FAIL ' + (e && e.stack ? String(e.stack).slice(0, 500) : String(e))); } catch (e2) { } return null; }
}

// KNOWN, MEASURED, NOT A BUG IN THE CLIP: on the empty reload the bolt j_bolt_0151 is
// 0.050 m off rest at the end of the gesture. The clip's moving window ends at 3.809 s
// of its 4.417 s, so the tail that would bring the bolt home is never played. If anyone
// ever sees the bolt not returning, that is the cause: a window-edge fix, not a pose fix.
// (Charging handle and magazine both return exactly; the weapon root never moves.)
//
// which clip this reload should play
function clipActive() {
    try {
        const g = window.DUST && window.DUST.game;
        if (g && g.wp && g.wp.reloadEmpty) { const e = clipForEmpty(); if (e) return e; }
    } catch (e) { }
    return clipFor();
}

function slerpQ(Q, a, b, t) {
    const out = new Q();
    out.slerp(a, b, t);
    return out;
}

// one pose: greedy coordinate search in the bones' own local quaternion space
export function solvePose(arm, rest, target) {
    const Vec3 = arm.shoulder.getPosition().constructor;
    const Q = arm.shoulder.getRotation().constructor;
    const T = new Vec3(target[0], target[1], target[2]);
    const axes = { x: new Vec3(1, 0, 0), y: new Vec3(0, 1, 0), z: new Vec3(0, 0, 1) };
    // PLAUSIBILITY. A pure distance search found a pose that put the wrist on the mag
    // by swinging the forearm across the middle of the screen - anatomically absurd and
    // it blocks the view. The score therefore adds a penalty unless the elbow hangs
    // BELOW the wrist and BEHIND it, which is how an arm holding a foregrip sits.
    // Measured on the first attempt: 1 cm at the hand, arm across the frame.
    const err = () => {
        const w = arm.wrist.getPosition();
        const e = arm.elbow.getPosition();
        const dist = Math.hypot(w.x - T.x, w.y - T.y, w.z - T.z);
        const elbowHigh = Math.max(0, e.y - w.y + 0.02);
        const elbowFront = Math.max(0, (w.z - e.z) + 0.02);
        return dist + 2.0 * elbowHigh + 1.0 * elbowFront;
    };
    arm.shoulder.setLocalRotation(rest.shoulder);
    arm.elbow.setLocalRotation(rest.elbow);
    const state = { shoulder: rest.shoulder.clone(), elbow: rest.elbow.clone() };
    const history = [];
    for (const step of [15, 7, 3, 1]) {
        for (const pair of PAIRS) {
            const jn = pair[0], an = pair[1];
            let bestE = err();
            let bestQ = null;
            const base = state[jn];
            for (let deg = -60; deg <= 60; deg += step) {
                const d = new Q(); d.setFromAxisAngle(axes[an], deg);
                const q = new Q(); q.mul2(base, d);
                arm[jn].setRotation(q);
                const e = err();
                if (e < bestE - 1e-6) { bestE = e; bestQ = q.clone(); }
            }
            if (bestQ) { state[jn] = bestQ; arm[jn].setRotation(bestQ); }
        }
        history.push(+err().toFixed(4));
    }
    const wf = arm.wrist.getPosition();
    const out = {
        shoulder: state.shoulder.clone(),
        elbow: state.elbow.clone(),
        err: err(),
        dist: Math.hypot(wf.x - T.x, wf.y - T.y, wf.z - T.z),
        history: history
    };
    arm.shoulder.setLocalRotation(rest.shoulder);
    arm.elbow.setLocalRotation(rest.elbow);
    return out;
}

// The seven beats from RELOAD-POSES.md, as fractions of the reload's own duration.
// Each beat finishes before the next starts: that is what makes a slow reload read
// as a person working rather than a blend floating between two poses.
export const BEATS_EMPTY = [
    { at: 0.00, key: 'guard' },
    { at: 0.15, key: 'travel' },
    { at: 0.23, key: 'grip' },
    { at: 0.32, key: 'pull' },
    { at: 0.43, key: 'gone' },
    { at: 0.57, key: 'up' },
    { at: 0.64, key: 'seat' },
    { at: 0.74, key: 'bolt' },
    { at: 0.85, key: 'boltback' },
    { at: 0.93, key: 'bolt' },
    { at: 1.00, key: 'guard' }
];

export const BEATS_TACTICAL = [
    { at: 0.00, key: 'guard' },
    { at: 0.20, key: 'travel' },
    { at: 0.30, key: 'grip' },
    { at: 0.42, key: 'pull' },
    { at: 0.56, key: 'gone' },
    { at: 0.74, key: 'up' },
    { at: 0.83, key: 'seat' },
    { at: 1.00, key: 'guard' }
];
export const BEATS = BEATS_TACTICAL;

// Build the key poses for one rig. magDrop is the magazine's own drop vector, so the
// hand follows the mag it is holding instead of guessing a path.
export function buildReloadPoses(arm, rest, magWorld, magDropWorld) {
    const Vec3 = arm.shoulder.getPosition().constructor;
    const mag = new Vec3(magWorld[0], magWorld[1], magWorld[2]);
    const drop = new Vec3(magDropWorld[0], magDropWorld[1], magDropWorld[2]);
    const w0 = arm.wrist.getPosition().clone();
    const guard = [w0.x, w0.y, w0.z];
    const at = (k) => [mag.x + drop.x * k, mag.y + drop.y * k, mag.z + drop.z * k];
    const mid = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const targets = {
        guard: guard,
        travel: mid(guard, at(0), 0.55),
        grip: [mag.x, mag.y - 0.04, mag.z + 0.02],
        pull: at(0.45),
        gone: at(1.0),
        up: at(0.15),
        seat: at(0),
        // the charging handle sits at the rear top of the receiver, behind and above
        // the mag well. Authored, like the drop direction, because no node names it.
        bolt: [mag.x, mag.y + 0.16, mag.z + 0.34],
        boltback: [mag.x, mag.y + 0.16, mag.z + 0.50]
    };
    const poses = {};
    const report = {};
    for (const k in targets) {
        const p = solvePose(arm, rest, targets[k]);
        poses[k] = p;
        report[k] = { dist: +p.dist.toFixed(4), score: +p.err.toFixed(4), target: targets[k].map((v) => +v.toFixed(3)), history: p.history };
    }
    return { poses: poses, report: report };
}

// u in 0..1 over the reload; returns the blended local rotations to write
// WHICH BEAT TABLE. Tactical by default, the charging-handle table when the weapon
// was empty. The caller in core.mjs is not passing the flag because core.mjs (250 KB)
// cannot be pushed through the GitHub web editor - its editor times out - and the
// upload page renames a second upload of the same file to "core (2).mjs". So the flag
// is read here, from the weapon the game already exposes, and the 4th argument stays
// available for when core.mjs can be edited normally again.
function beatsFor(beats) {
    if (beats) return beats;
    try {
        const wp = window.DUST && window.DUST.game && window.DUST.game.wp;
        if (wp && wp.reloadEmpty) return BEATS_EMPTY;
    } catch (e) { }
    return BEATS_TACTICAL;
}

// SLOW MOTION FOR THE AUDIT, not a demo path: the same function, the same phases, only
// the clock is remapped. ?reloadslow=4 plays the gesture at a quarter speed so a
// renderer that manages 1.5 fps can still sample twenty frames of it. Default is 1.
let SLOW = null;
let SLOW_U = 0;
let SLOW_LAST = 0;
function slowU(u) {
    if (SLOW == null) {
        try { const q = new URLSearchParams(location.search); SLOW = Math.max(1, parseFloat(q.get('reloadslow')) || 1); } catch (e) { SLOW = 1; }
    }
    if (SLOW <= 1) return u;
    if (u < SLOW_LAST - 1e-6 || u === 0) SLOW_U = 0;      // a new reload started
    const du = Math.max(0, u - SLOW_LAST);
    SLOW_LAST = u;
    SLOW_U = Math.min(1, SLOW_U + du / SLOW);
    return SLOW_U;
}

export function poseAt(poses, u, Q, beats) {
    u = slowU(u);
    const clip = clipActive();
    if (clip) {
        const g = window.DUST && window.DUST.game;
        try { if (g) g._cantOn = false; } catch (e) { }
        // CLIP OWNS THE VIEWMODEL: the clip places the weapon absolutely and the aim
        // offset is zeroed for the duration, handed back at the end. Guarded so a throw
        // cannot leave a frozen gun: ownership is dropped on the last frame and on any
        // exception, and a hard timer releases it regardless.
        try {
            if ((window.__clipOwn || window.__clipAbs !== false) && g && g.vmGroup) {
                if (u < 0.999) {
                    clip.setOwnership(true, g.vmGroup);
                    clip.applyAbsolute(u);
                    if (!window.__clipTimer) {
                        window.__clipTimer = setTimeout(function () { try { clip.setOwnership(false, g.vmGroup); } catch (e) { } window.__clipTimer = null; }, 4000);
                    }
                } else {
                    clip.setOwnership(false, g.vmGroup);
                    if (window.__clipTimer) { clearTimeout(window.__clipTimer); window.__clipTimer = null; }
                }
            } else {
                clip.playU(u);
                // the procedural hand IK lives in core.mjs and runs AFTER poseAt in the
                // same frame, so it overwrites the clip's arm (measured: the wrist sits
                // 0.635 m off rest at u=0, where additive playback is identity). Re-apply
                // the clip on 'prerender', which fires after every update handler and
                // before the draw, so the clip has the last word on the arm.
                window.__clipU = u; window.__clipObj = clip;
                if (!window.__clipHook) {
                    window.__clipHook = true;
                    try {
                        g.app.on('prerender', function () {
                            if (window.__clipU == null) return;
                            try { (window.__clipObj || clip).playU(window.__clipU); } catch (e) { }
                        });
                    } catch (e) { }
                }
            }
        } catch (e) {
            window.__clipU = null;
            try { if (g && g.vmGroup) clip.setOwnership(false, g.vmGroup); } catch (e2) { }
        }
        // THE ARM IS NOT OURS WHEN THE CLIP DRIVES. Measured: this clip's curves animate
        // weapon bones only - not one arm bone - so every bit of left-arm motion in the
        // clip path was our own solver running on the same frame as the clip. Two systems
        // on one frame is what flickered the hand away and folded the elbow over. The clip
        // path now returns { clip: true } and the caller leaves the arm at rest, travelling
        // with the weapon, exactly as it sits when the gun is idle.
        if (u >= 0.999) clip.restore();
        return { clip: true };
    }
    const BEATS = beatsFor(beats);
    const x = Math.max(0, Math.min(1, u));
    let i = 0;
    while (i < BEATS.length - 2 && x > BEATS[i + 1].at) i++;
    const a = BEATS[i], b = BEATS[i + 1];
    const span = Math.max(1e-4, b.at - a.at);
    let t = (x - a.at) / span;
    t = t * t * (3 - 2 * t);                       // smoothstep, per segment
    const pa = poses[a.key], pb = poses[b.key];
    const sh = new Q(); sh.slerp(pa.shoulder, pb.shoulder, t);
    const el = new Q(); el.slerp(pa.elbow, pb.elbow, t);
    return { shoulder: sh, elbow: el };
}
