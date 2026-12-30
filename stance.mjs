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
import { solveTwoBoneIK } from './arm-ik.mjs?v483';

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
    const f = forward || new Vec3(0, 0, -1);
    const fl = Math.hypot(f.x, f.z) || 1;
    const ux = f.x / fl, uz = f.z / fl;
    // THE FEET GO ON THE DECK, NOT AT THE HIPS. The first attempt put both targets at the SAME
    // height as the sunk hips, so the lead foot floated 0.19 m in the air (measured on the page:
    // hips 0.34, lead foot 0.32). A slide is a body low over the ground with the lead leg thrown
    // out in front and the trailing leg folded under it - the feet belong on the surface.
    hips.setPosition(hp.x, hp.y - SLIDE_DROP * blend, hp.z);
    const deck = 0.02;                                    // the page's ground plane is y=0
    // THE LEAD LEG GOES FORWARD AND THE TRAILING LEG TUCKED UNDER THE HIP. v480 threw the "lead"
    // leg 0.72 m along a forward vector that was itself backwards for this body, so the frame read
    // as a kneeling man with a leg out behind him. The lead foot is out in front, the trailing foot
    // is under and slightly behind the hips, and both are on the deck.
    const back = (opts && opts.back != null) ? opts.back : 0.22;   // hips behind the lead foot
    const lead = new Vec3(hp.x + ux * 0.80, deck, hp.z + uz * 0.80);
    const trail = new Vec3(hp.x - ux * 0.12, deck, hp.z - uz * 0.12);
    // the hips slide back over the trailing leg, which is what makes the body long instead of stacked
    hips.setPosition(hp.x - ux * back, hp.y - SLIDE_DROP * blend, hp.z - uz * back);
    // THE RECLINE GOES ON THE HIPS, NOT THE SPINE. A rotation written onto B-spine moved nothing at
    // all (the head height did not change between a 50 and a 70 degree lean), so the spine bone is
    // not the parent of the torso in this rig. The hips are, and the legs are solved AFTER this, so
    // they still land on their planted targets while everything above leans back.
    const lean = (opts && opts.lean != null) ? opts.lean : -50;
    if (lean) {
        const axis = new Vec3(-uz, 0, ux);                 // up x forward, flattened
        const q = new Quat();
        q.setFromAxisAngle(axis, lean * Math.PI / 180);
        q.mul(hips.getRotation().clone());
        hips.setRotation(q);
    }
    solveTwoBoneIK(pb['B-thigh.L'], pb['B-shin.L'], L, lead, null, new Vec3(0, -1, 0));
    solveTwoBoneIK(pb['B-thigh.R'], pb['B-shin.R'], R, trail, null, new Vec3(0, -1, 0));
}

/**
 * THE WEAPON'S FORWARD IN PRONE IS THE OTHER WAY. Measured on the served v476, prone forced: the
 * rifle's own +Z axis (the barrel, dot +0.99 with his toes when he stands) read dot -0.90 against
 * the hips-to-head direction, i.e. the barrel pointed at his FEET. The prone clip lays him
 * head-first along +Z while the player entity still faces -Z, so the carry basis turns round for
 * this stance. The page calls this too, so a still from the page stays evidence about the game.
 */
export function proneForward(f) {
    return new Vec3(-(f ? f.x : 0), 0, -(f ? f.z : -1));
}

/**
 * LIFT THE PRONE HEAD. On v474 his neck and helmet droop below the shoulder line, face down: a
 * prone SHOOTER looks down his sights, so the head comes up level with the ground rather than
 * hanging under the chest. The head bone's own world up is rotated onto world up, which fixes the
 * droop by however much it is instead of by a guessed angle.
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
 * RECLINE THE TORSO. A slide is not a crouch and not a kneel: the body is low and long with the
 * shoulders BEHIND the hips, so the spine is rotated backward about the lateral axis. The lateral
 * axis is world up crossed with the body's forward, which needs no naming agreement about which
 * way the model was authored.
 * @param {number} deg how far back to lean
 * @param {Vec3} forward flattened body forward, world space
 */
export function reclineTorso(pb, deg, forward) {
    const spine = pb && (pb['B-spine'] || pb['B-chest']);
    if (!spine || !deg) return;
    const f = forward || new Vec3(0, 0, 1);
    const fl = Math.hypot(f.x, f.z) || 1;
    const fx = f.x / fl, fz = f.z / fl;
    const axis = new Vec3(-fz, 0, fx);                    // up x forward, flattened
    const q = new Quat();
    q.setFromAxisAngle(axis, deg * Math.PI / 180);
    q.mul(spine.getRotation().clone());
    spine.setRotation(q);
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
