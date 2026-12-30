// THE CARRY, IN ONE PLACE. Both the game (core.mjs) and the check page (kev-test.html) build the
// weapon's carry orientation from this file, because they disagreed all evening: the check page
// solved its own rotation from the hand-to-hand axis while the game used the body facing, and a
// still from the check page was therefore not evidence about the game. One function, two callers.
//
// The basis: barrel along the body's forward tilted 5 degrees down, the weapon's own +Y (its
// sights - measured off the mesh: sights at +0.166, magazine at -0.119) up against world up.
import { Vec3, Quat } from 'playcanvas';

/** The pistol grip in the rifle's own space: the lowest cluster at the rear of the mesh. */
export const RIFLE_GRIP_LOCAL = [0, -0.055, -0.01];
/** The handguard's underside, forward of the magazine: y 0.036..0.123 at z 0.30-0.42. */
export const RIFLE_FORE_LOCAL = [0, 0.045, 0.36];

/**
 * @param {Vec3} forward  flattened body forward in world space
 * @param {number} downDeg  how far the muzzle hangs below level
 * @returns {Quat} world rotation for the rifle
 */
export function carryQuat(forward, downDeg = 5) {
    const fx = forward.x, fz = forward.z;
    const fl = Math.hypot(fx, fz) || 1;
    const ux0 = fx / fl, uz0 = fz / fl;
    const d = downDeg * Math.PI / 180, cs = Math.cos(d), sn = Math.sin(d);
    const bx = ux0 * cs, by = -sn, bz = uz0 * cs;          // barrel
    const dp = by;                                          // (0,1,0) . barrel
    let ux = -dp * bx, uy = 1 - dp * by, uz = -dp * bz;     // up, perpendicular to the barrel
    const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const xx = uy * bz - uz * by, xy = uz * bx - ux * bz, xz = ux * by - uy * bx;
    const m = new Float32Array([
        xx, xy, xz, 0,
        ux, uy, uz, 0,
        bx, by, bz, 0,
        0, 0, 0, 1
    ]);
    const q = new Quat();
    // column-major, exactly as Mat4 stores it
    const mtx = { data: m };
    q.setFromMat4(mtx);
    return q;
}
