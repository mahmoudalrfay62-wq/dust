// STANCE POSES IN ONE PLACE. Neither container has a crouch clip, a slide clip, or a prone pose
// that comes out right on its own, so these poses are built on top of whatever clip is playing:
// keep the feet where the clip planted them, move the hips, and let the two-bone solve bend the
// knees. Both the game (core.mjs) and the capture page (stance.html) call THESE functions, for the
// reason carry.mjs exists: a still from a page that solves its own pose is not evidence about the
// game, and every argument we had after dark was settled by a picture.
//
// EVERY TARGET IS RELATIVE TO THE HIPS, never to the world. The map stands the player about 2.6 m
// up, so a world height dragged the prone legs through the floor for three builds.
import { Vec3, Quat } from 'playcanvas';
import { solveTwoBoneIK } from './arm-ik.mjs?v479';

/** standing hips to crouched hips, metres */
export const CROUCH_DROP = 0.42;
/** how far the whole prone body sinks so the torso meets the deck, metres */
export const PRONE_SINK = 0.10;
/** standing hips to sliding hips, metres */
export const SLIDE_DROP = 0.58;

const footOf = (pb, s) => pb['B-foot.' + s] || null;

/**
 * CROUCH: feet stay planted, hips drop, knees break forward.
 * @param {object} pb      bone map (B-hips, B-thigh.L, B-shin.L, B-foot.L, ...)
 * @param {number} blend   0 standing .. 1 full crouch
 * @param {Vec3} forward   flattened body forward, world space
 */
export function fitCrouchLegs(pb, blend, forward) {
    const hips = pb && pb['B-hips'];
    if (!hips) return;
    const L = footOf(pb, 'L'), R = footOf(pb, 'R');
    if (!L || !R) return;
    const lp = L.getPosition().clone();
    const rp = R.getPosition().clone();
    const hp = hips.getPosition();
    hips.setPosition(hp.x, hp.y - CROUCH_DROP * blend, hp.z);
    const fwd = forward || new Vec3(0, 0, -1);
    solveTwoBoneIK(pb['B-thigh.L'], pb['B-shin.L'], L, lp, null, fwd);
    solveTwoBoneIK(pb['B-thigh.R'], pb['B-shin.R'], R, rp, null, fwd);
}

/**
 * SLIDE: lower than a crouch, the lead leg thrown forward and the trailing leg tucked under.
 * Built against stance.html frames, not against theory.
 * @param {Vec3} forward flattened body forward, world space
 */
export function fitSlideLegs(pb, blend, forward) {
    const hips = pb && pb['B-hips'];
    if (!hips) return;
    const L = footOf(pb, 'L'), R = footOf(pb, 'R');
    if (!L || !R) return;
    const hp = hips.getPosition();
    const f = forward || new Vec3(0, 0, -1);
    const fl = Math.hypot(f.x, f.z) || 1;
    const ux = f.x / fl, uz = f.z / fl;
    // THE FEET GO ON THE DECK, NOT AT THE HIPS. The first attempt put both targets at the SAME
    // height as the sunk hips, so the lead foot floated 0.19 m in the air (measured on the page:
    // hips 0.34, lead foot 0.32). A slide is a body low over the ground with the lead leg thrown
    // out in front and the trailing leg folded under it - the feet belong on the surface.
    hips.setPosition(hp.x, hp.y - SLIDE_DROP * blend, hp.z);
    const deck = 0.02;                                    // the page's ground plane is y=0
    const lead = new Vec3(hp.x + ux * 0.72, deck, hp.z + uz * 0.72);
    const trail = new Vec3(hp.x + ux * 0.10, deck, hp.z + uz * 0.10);
    solveTwoBoneIK(pb['B-thigh.L'], pb['B-shin.L'], L, lead, null, new Vec3(0, -1, 0));
    solveTwoBoneIK(pb['B-thigh.R'], pb['B-shin.R'], R, trail, null, new Vec3(0, -1, 0));
}

/**
 * PRONE: a body lying flat. Ankles at the hip line, feet 1.05 m behind the hips, knee breaking
 * downward so it never becomes the highest point of the leg.
 * @param {Vec3} forward flattened body forward, world space
 */
export function fitProneLegs(pb, forward) {
    const hips = pb && pb['B-hips'];
    if (!hips) return;
    const hp0 = hips.getPosition();
    // THE WHOLE BODY COMES DOWN, NOT JUST THE LEGS. The audit's side frame on v474 shows snow
    // between him and his own shadow along his entire length - 5 to 10 cm of daylight, scaled off
    // the 0.76 m rifle. The limbs are above the deck too, so one sink brings everything down
    // together: the hips move down and every leg target is derived from them, and the torso and
    // head hang off the hips and follow. Everything below is written in terms of hp.
    hips.setPosition(hp0.x, hp0.y - PRONE_SINK, hp0.z);
    const hp = hips.getPosition();
    const f = forward || new Vec3(0, 0, -1);
    const fl = Math.hypot(f.x, f.z) || 1;
    const ux = f.x / fl, uz = f.z / fl;
    const gy = hp.y - 0.02;                               // ankles at the hip line
    const reach = 1.05;                                   // hips to ankle, a lying leg
    const solveLeg = (thigh, shin, foot, target) => {
        if (!thigh || !shin || !foot) return;
        solveTwoBoneIK(thigh, shin, foot, target, null, new Vec3(0, -1, 0));
    };
    solveLeg(pb['B-thigh.L'], pb['B-shin.L'], pb['B-foot.L'], new Vec3(hp.x - ux * reach, gy, hp.z - uz * reach));
    solveLeg(pb['B-thigh.R'], pb['B-shin.R'], pb['B-foot.R'], new Vec3(hp.x - ux * reach + uz * 0.16, gy, hp.z - uz * reach - ux * 0.16));
}
