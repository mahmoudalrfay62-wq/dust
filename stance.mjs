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
import { solveTwoBoneIK } from './arm-ik.mjs?v695';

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
export function fitSlideLegs(pb, blend, forward, opts) {
    const hips = pb && pb['B-hips'];
    if (!hips) return;
    const L = footOf(pb, 'L'), R = footOf(pb, 'R');
    if (!L || !R) return;
    const hp = hips.getPosition();
    const f = forward || new Vec3(0, 0, 1);
    const fl = Math.hypot(f.x, f.z) || 1;
    const ux = f.x / fl, uz = f.z / fl;
    // A SLIDE IS LOW AND LONG. The hips drop and slide BACK over the trailing leg, the lead foot is
    // out in front on the deck, the trailing foot is tucked under and slightly behind the hips, and
    // the whole body is leaned back by leanBody() on the model root before this runs.
    const back = (opts && opts.back != null) ? opts.back : 0.22;
    const deck = (opts && opts.deck != null) ? opts.deck : ((opts && opts.leadY != null) ? opts.leadY : 0.02);   // deck level in bone space
    hips.setPosition(hp.x - ux * back, hp.y - SLIDE_DROP * blend, hp.z - uz * back);
    const lead = new Vec3(hp.x + ux * 0.80, deck, hp.z + uz * 0.80);
    const trail = new Vec3(hp.x - ux * 0.12, deck, hp.z - uz * 0.12);
    solveTwoBoneIK(pb['B-thigh.L'], pb['B-shin.L'], L, lead, null, new Vec3(0, -1, 0));
    solveTwoBoneIK(pb['B-thigh.R'], pb['B-shin.R'], R, trail, null, new Vec3(0, -1, 0));
}

/**
 * LEAN THE WHOLE BODY BACK, for a slide. Written on the MODEL ROOT, not on a bone: a rotation put on
 * B-hips moved nothing at all (identical frames at 50, 70 and 90 degrees), the same way a rotation
 * on B-spine moved nothing. Whatever drives these bones, it is not a hierarchy that carries a
 * parent's rotation down, so the lean goes where it demonstrably works - the root - and the legs are
 * solved onto their deck targets afterwards.
 * @param {number} deg negative leans back (toward the trailing leg)
 */
export function leanBody(root, deg, forward) {
    if (!root || !deg) return;
    const f = forward || new Vec3(0, 0, 1);
    const fl = Math.hypot(f.x, f.z) || 1;
    const fx = f.x / fl, fz = f.z / fl;
    const axis = new Vec3(-fz, 0, fx);
    const q = new Quat();
    q.setFromAxisAngle(axis, deg * Math.PI / 180);
    q.mul(root.getLocalRotation().clone());
    root.setLocalRotation(q);
}

/**
 * THE WEAPON'S FORWARD IN PRONE IS THE OTHER WAY (measured: the barrel read dot -0.90 against
 * hips->head before this, +0.87 after).
 */
export function proneForward(f) {
    return new Vec3(-(f ? f.x : 0), 0, -(f ? f.z : -1));
}

/**
 * LIFT THE PRONE HEAD so he looks down his sights instead of at the deck.
 */
export function liftProneHead(pb) {
    const head = pb && pb['B-head'];
    if (!head) return;
    const m = head.getWorldTransform().data;
    const up = new Vec3(m[4], m[5], m[6]);
    const ul = up.length();
    if (ul < 1e-4) return;
    up.mulScalar(1 / ul);
    const q = new Quat();
    q.setFromDirections(up, new Vec3(0, 1, 0));
    q.mul(head.getRotation().clone());
    head.setRotation(q);
}

/**
 * PUT THE TOE ON THE DECK. The leg solve places the ANKLE, so the foot's own angle decides where the
 * toe ends up: the first slide dug it 0.16 m under the deck, the next floated it 0.19 m above. This
 * aims the foot so the toe lands on the surface under itself, which is measurable rather than
 * guessed, and it is the same trick as the head: rotate the bone by the vector it has to close.
 */
export function plantFoot(pb, side, deck = 0.02) {
    const foot = pb && pb['B-foot.' + side], toe = pb && pb['B-toe.' + side];
    if (!foot || !toe) return;
    const F = foot.getWorldTransform().getTranslation();
    const T = toe.getWorldTransform().getTranslation();
    const v1 = new Vec3(T.x - F.x, T.y - F.y, T.z - F.z);
    const v2 = new Vec3(T.x - F.x, deck - F.y, T.z - F.z);
    if (v1.length() < 1e-4 || v2.length() < 1e-4) return;
    const q = new Quat();
    q.setFromDirections(v1, v2);
    q.mul(foot.getRotation().clone());
    foot.setRotation(q);
}

/**
 * LEVEL THE TOE THROUGH THE SHIN, because a rotation written on the FOOT bone changes nothing in
 * this rig (measured: the toe stayed at 0.19 m above the deck with the foot rotated, in the render
 * and in the numbers). The shin does respond, so the foot is swung about the knee by the angle
 * between the ankle-to-toe line and the deck. The ankle rises a little as a result, which is inside
 * the leg and invisible.
 */
export function levelToe(pb, side, forward, deck = 0.02) {
    const shin = pb && pb['B-shin.' + side], foot = pb && pb['B-foot.' + side], toe = pb && pb['B-toe.' + side];
    if (!shin || !foot || !toe) return;
    const A = foot.getWorldTransform().getTranslation();
    const T = toe.getWorldTransform().getTranslation();
    const v1 = new Vec3(T.x - A.x, T.y - A.y, T.z - A.z);
    const v2 = new Vec3(T.x - A.x, deck - A.y, T.z - A.z);
    if (v1.length() < 1e-4 || v2.length() < 1e-4) return;
    const f = forward || new Vec3(0, 0, 1);
    const fl = Math.hypot(f.x, f.z) || 1;
    const axis = new Vec3(-f.z / fl, 0, f.x / fl);
    const ang = Math.acos(Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y + v1.z * v2.z) / (v1.length() * v2.length()))));
    const sign = (v1.y > v2.y) ? 1 : -1;                 // the toe has to come DOWN
    const q = new Quat();
    q.setFromAxisAngle(axis, sign * ang);
    q.mul(shin.getRotation().clone());
    shin.setRotation(q);
}

/**
 * LIFT THE PRONE CHEST TO THE HIP LINE. The audit's frame on v496 shows the hips as the highest
 * point of the body with the head end hanging below them, and the numbers agree: hips 2.64, chest
 * 2.36, head 2.66. The chest bone sits 0.28 m under the hips, so the torso sags in the middle. This
 * rotates the spine so the chest comes back up to the hip line, keeping the horizontal span it
 * already had. The limbs and the deck placement are untouched.
 */
export function levelProneTorso(pb) {
    const hips = pb && pb['B-hips'], chest = pb && pb['B-chest'];
    const spine = pb && (pb['B-spine'] || pb['B-chest']);
    if (!hips || !chest || !spine) return null;
    const H = hips.getWorldTransform().getTranslation();
    const chestBefore = +chest.getWorldTransform().getTranslation().y.toFixed(2);
    // ITERATE, BECAUSE ONE WORLD-SPACE DELTA APPLIED AS A LOCAL ROTATION IS OFF BY THE PARENT.
    // Measured: a hand-written 45 degrees on B-spine lifts the chest 33 cm, so rotations DO work
    // and DO propagate down this chain (B-hips > B-spine > B-chest > B-neck > B-head). What did not
    // work was my single correction: it computes the world-space delta and applies it as a local
    // rotation, so the hips' own rotation rotates the correction away and the chest moved 4 cm
    // instead of 28. Re-measuring after each application makes the error cancel instead of compound.
    for (let i = 0; i < 5; i++) {
        const C = chest.getWorldTransform().getTranslation();
        const v1 = new Vec3(C.x - H.x, C.y - H.y, C.z - H.z);
        const span = Math.hypot(v1.x, v1.z);
        if (span < 1e-4 || Math.abs(v1.y) < 0.02) break;
        const v2 = new Vec3(v1.x / span, 0, v1.z / span);
        const q = new Quat();
        q.setFromDirections(v1, v2);
        q.mul(spine.getRotation().clone());
        spine.setRotation(q);
    }
    const chestAfter = +chest.getWorldTransform().getTranslation().y.toFixed(2);
    return { chestBefore, chestAfter, hips: +H.y.toFixed(2) };
}

/**
 * LEVEL THE HEAD, so he looks forward instead of at the deck. Shared by prone and slide.
 */
export function levelHead(pb) {
    const head = pb && pb['B-head'];
    if (!head) return;
    const m = head.getWorldTransform().data;
    const up = new Vec3(m[4], m[5], m[6]);
    const ul = up.length();
    if (ul < 1e-4) return;
    up.mulScalar(1 / ul);
    const q = new Quat();
    q.setFromDirections(up, new Vec3(0, 1, 0));
    q.mul(head.getRotation().clone());
    head.setRotation(q);
}

/**
 * PRONE: a body lying flat. Ankles at the hip line, feet 1.05 m behind the hips, knee breaking
 * downward so it never becomes the highest point of the leg.
 * @param {Vec3} forward flattened body forward, world space
 */
export function fitProneLegs(pb, forward, opts) {
    const hips = pb && pb['B-hips'];
    if (!hips) return;
    const hp0 = hips.getPosition();
    // THE WHOLE BODY COMES DOWN, NOT JUST THE LEGS. The audit's side frame on v474 shows snow
    // between him and his own shadow along his entire length - 5 to 10 cm of daylight, scaled off
    // the 0.76 m rifle. The limbs are above the deck too, so one sink brings everything down
    // together: the hips move down and every leg target is derived from them, and the torso and
    // head hang off the hips and follow. Everything below is written in terms of hp.
    // THE SINK IS RELATIVE TO THE DECK, NOT A CONSTANT. The page's ground is y=0 and the map's deck
    // is about 2.63 (his own contact shadow), so a constant 0.10 put the body 0.01 above the deck on
    // the page and 0.12 BELOW it in the game - the page rendered a clean prone and the game rendered
    // a heap. With a deck given, the hips are placed a centimetre above it, exactly as the page does.
    const deckGiven = (opts && opts.deck != null) ? opts.deck : null;
    if (deckGiven != null) hips.setPosition(hp0.x, deckGiven + 0.01, hp0.z);
    else hips.setPosition(hp0.x, hp0.y - PRONE_SINK, hp0.z);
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
