// TWO-BONE IK FOR ONE ARM, solved in world space.
//
// The left hand has to sit on the foregrip, and no clip in either container does that on this
// rig: the aim clip's two hands measure 0.25 m apart while the weapon's grip-to-foregrip span
// is 0.37 m, so a clip-derived pose can never satisfy both hands. This solves the arm instead.
//
// Everything is computed from the CURRENT world transforms and written back as world rotations
// (Entity.setRotation), so it does not care what the clip or the parent chain did this frame -
// the IK always wins, which is what "weld the hand" means. Both quaternions are worked out
// BEFORE either is written, because a read after a write returns a stale world transform.
import { Vec3, Quat } from 'playcanvas';

const v3 = (p) => ({ x: p.x, y: p.y, z: p.z });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a) => Math.hypot(a.x, a.y, a.z);
const norm = (a) => { const l = len(a) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
const add = (a, b, s) => ({ x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s });

/**
 * @returns {{reached:number, elbow:[number,number,number], hand:[number,number,number]}|null}
 */
export function solveTwoBoneIK(upper, fore, hand, target, poleHint, forcePole) {
    const S = v3(upper.getPosition());
    const E = v3(fore.getPosition());
    const H = v3(hand.getPosition());
    const a = len(sub(E, S));          // shoulder to elbow
    const b = len(sub(H, E));          // elbow to hand
    if (!(a > 1e-4) || !(b > 1e-4)) return null;

    const toT = sub(target, S);
    let d = len(toT);
    if (d < 1e-5) return null;
    const u = norm(toT);
    // keep the triangle solvable
    d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, d));

    // angle at the shoulder between the arm line and the upper arm
    const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
    const A = Math.acos(cosA);

    // bend plane: the part of the current elbow offset that is perpendicular to u. If the arm is
    // dead straight there is no plane, so use the hint (or straight down) instead.
    let p = sub(E, S);
    const pd = p.x * u.x + p.y * u.y + p.z * u.z;
    p = { x: p.x - pd * u.x, y: p.y - pd * u.y, z: p.z - pd * u.z };
    // forcePole: bend the joint toward this direction instead of wherever it currently is. Used by
    // the prone legs, where the knee has to break downward toward the ground and the clip leaves it
    // pointing up.
    if (forcePole) {
        const hd = forcePole.x * u.x + forcePole.y * u.y + forcePole.z * u.z;
        p = { x: forcePole.x - hd * u.x, y: forcePole.y - hd * u.y, z: forcePole.z - hd * u.z };
    }
    if (len(p) < 1e-4) {
        const hint = poleHint || { x: 0, y: -1, z: 0 };
        const hd = hint.x * u.x + hint.y * u.y + hint.z * u.z;
        p = { x: hint.x - hd * u.x, y: hint.y - hd * u.y, z: hint.z - hd * u.z };
        if (len(p) < 1e-4) p = { x: u.y, y: -u.x, z: 0 };
    }
    p = norm(p);

    // the two new joints
    const Enew = add(add(S, u, a * cosA), p, a * Math.sin(A));
    const Tnew = add(S, u, d);

    // capture everything BEFORE writing anything
    const upDir0 = norm(sub(E, S));
    const foreDir0 = norm(sub(H, E));
    const upDir1 = norm(sub(Enew, S));
    const foreDir1 = norm(sub(Tnew, Enew));
    const rotU0 = upper.getRotation().clone();
    const rotF0 = fore.getRotation().clone();

    const q1 = new Quat();
    q1.setFromDirections(new Vec3(upDir0.x, upDir0.y, upDir0.z), new Vec3(upDir1.x, upDir1.y, upDir1.z));
    q1.mul(rotU0);
    const q2 = new Quat();
    q2.setFromDirections(new Vec3(foreDir0.x, foreDir0.y, foreDir0.z), new Vec3(foreDir1.x, foreDir1.y, foreDir1.z));
    q2.mul(rotF0);

    upper.setRotation(q1);
    fore.setRotation(q2);

    return { reached: Math.hypot(Tnew.x - target.x, Tnew.y - target.y, Tnew.z - target.z), elbow: [Enew.x, Enew.y, Enew.z], hand: [Tnew.x, Tnew.y, Tnew.z] };
}
