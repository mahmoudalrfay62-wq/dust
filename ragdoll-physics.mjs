// ragdoll-physics.mjs - position-based rigid-body ragdoll, no external engine.
//
// Why this and not ammo.js: the build ships no physics library (pc.mjs has the
// PlayCanvas physics module, which expects a global `Ammo`, but ammo itself is
// not in the repo), and the map is already represented in the game as a list of
// world AABBs. A PBD ragdoll collides against those AABBs directly, costs a few
// hundred microseconds per body set, and adds no download.
//
// Bodies are capsules with a reference point at the proximal joint (the bone
// origin). Each joint is a 3-DOF point constraint plus a swing/twist limit.
// Everything is solved in world space, in fixed substeps.

const GRAVITY = -9.81;

// tunable at construction time (the page sets it from the URL)
export const PHYS = { inertiaCap: 60 };

// ---------------------------------------------------------------- quaternions
function qMul(a, b, o) {
    const ax = a.x, ay = a.y, az = a.z, aw = a.w;
    const bx = b.x, by = b.y, bz = b.z, bw = b.w;
    o.x = aw * bx + ax * bw + ay * bz - az * by;
    o.y = aw * by - ax * bz + ay * bw + az * bx;
    o.z = aw * bz + ax * by - ay * bx + az * bw;
    o.w = aw * bw - ax * bx - ay * by - az * bz;
    return o;
}
function qConj(a, o) { o.x = -a.x; o.y = -a.y; o.z = -a.z; o.w = a.w; return o; }
function qNorm(q) {
    const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
    q.x /= l; q.y /= l; q.z /= l; q.w /= l;
    return q;
}
// rotate vector v by unit quaternion q
function qRot(q, v, o) {
    const x = v.x, y = v.y, z = v.z;
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const tx = 2 * (qy * z - qz * y);
    const ty = 2 * (qz * x - qx * z);
    const tz = 2 * (qx * y - qy * x);
    o.x = x + qw * tx + (qy * tz - qz * ty);
    o.y = y + qw * ty + (qz * tx - qx * tz);
    o.z = z + qw * tz + (qx * ty - qy * tx);
    return o;
}
// integrate q by angular velocity w over h:  q += 0.5 * (w,0) * q * h
function qIntegrate(q, w, h) {
    const hx = w.x * h, hy = w.y * h, hz = w.z * h;
    const dx = 0.5 * (hx * q.w + hy * q.z - hz * q.y);
    const dy = 0.5 * (hy * q.w + hz * q.x - hx * q.z);
    const dz = 0.5 * (hz * q.w + hx * q.y - hy * q.x);
    const dw = 0.5 * (-hx * q.x - hy * q.y - hz * q.z);
    q.x += dx; q.y += dy; q.z += dz; q.w += dw;
    return qNorm(q);
}
function qFromAxisAngle(ax, ay, az, ang, o) {
    const s = Math.sin(ang * 0.5);
    o.x = ax * s; o.y = ay * s; o.z = az * s; o.w = Math.cos(ang * 0.5);
    return o;
}
// angular velocity that takes q0 to q1 over h
function qDeltaOmega(q1, q0, h, o) {
    // dq = q1 * conj(q0)
    const c = qConj(q0, { x: 0, y: 0, z: 0, w: 1 });
    const d = qMul(q1, c, { x: 0, y: 0, z: 0, w: 1 });
    if (d.w < 0) { d.x = -d.x; d.y = -d.y; d.z = -d.z; d.w = -d.w; }
    const s = Math.hypot(d.x, d.y, d.z);
    const ang = 2 * Math.atan2(s, d.w);
    const k = s > 1e-9 ? ang / s / h : 0;
    o.x = d.x * k; o.y = d.y * k; o.z = d.z * k;
    return o;
}

// -------------------------------------------------------------------- 3x3 math
// column-major-free: plain row arrays [m00,m01,m02, m10,m11,m12, m20,m21,m22]
// R * m * R^T for a full 3x3 m (world inertia from a body-local tensor)
function mat3FromQuat(q, m, o) {
    const x = q.x, y = q.y, z = q.z, w = q.w;
    const xx = x * x, yy = y * y, zz = z * z;
    const xy = x * y, xz = x * z, yz = y * z;
    const wx = w * x, wy = w * y, wz = w * z;
    const r00 = 1 - 2 * (yy + zz), r01 = 2 * (xy - wz), r02 = 2 * (xz + wy);
    const r10 = 2 * (xy + wz), r11 = 1 - 2 * (xx + zz), r12 = 2 * (yz - wx);
    const r20 = 2 * (xz - wy), r21 = 2 * (yz + wx), r22 = 1 - 2 * (xx + yy);
    const m00 = m[0], m01 = m[1], m02 = m[2];
    const m10 = m[3], m11 = m[4], m12 = m[5];
    const m20 = m[6], m21 = m[7], m22 = m[8];
    // T = R * m
    const t00 = r00 * m00 + r01 * m10 + r02 * m20, t01 = r00 * m01 + r01 * m11 + r02 * m21, t02 = r00 * m02 + r01 * m12 + r02 * m22;
    const t10 = r10 * m00 + r11 * m10 + r12 * m20, t11 = r10 * m01 + r11 * m11 + r12 * m21, t12 = r10 * m02 + r11 * m12 + r12 * m22;
    const t20 = r20 * m00 + r21 * m10 + r22 * m20, t21 = r20 * m01 + r21 * m11 + r22 * m21, t22 = r20 * m02 + r21 * m12 + r22 * m22;
    // o = T * R^T
    o[0] = t00 * r00 + t01 * r01 + t02 * r02;
    o[1] = t00 * r10 + t01 * r11 + t02 * r12;
    o[2] = t00 * r20 + t01 * r21 + t02 * r22;
    o[3] = t10 * r00 + t11 * r01 + t12 * r02;
    o[4] = t10 * r10 + t11 * r11 + t12 * r12;
    o[5] = t10 * r20 + t11 * r21 + t12 * r22;
    o[6] = t20 * r00 + t21 * r01 + t22 * r02;
    o[7] = t20 * r10 + t21 * r11 + t22 * r12;
    o[8] = t20 * r20 + t21 * r21 + t22 * r22;
    return o;
}

// solve A x = b, 3x3, Cramer with a singularity guard
function solve3(A, b, o) {
    const a00 = A[0], a01 = A[1], a02 = A[2];
    const a10 = A[3], a11 = A[4], a12 = A[5];
    const a20 = A[6], a21 = A[7], a22 = A[8];
    const c00 = a11 * a22 - a12 * a21;
    const c01 = a12 * a20 - a10 * a22;
    const c02 = a10 * a21 - a11 * a20;
    const det = a00 * c00 + a01 * c01 + a02 * c02;
    if (Math.abs(det) < 1e-12) { o.x = 0; o.y = 0; o.z = 0; return o; }
    const id = 1 / det;
    const bx = b.x, by = b.y, bz = b.z;
    o.x = id * (c00 * bx + (a02 * a21 - a01 * a22) * by + (a01 * a12 - a02 * a11) * bz);
    o.y = id * (c01 * bx + (a00 * a22 - a02 * a20) * by + (a02 * a10 - a00 * a12) * bz);
    o.z = id * (c02 * bx + (a01 * a20 - a00 * a21) * by + (a00 * a11 - a01 * a10) * bz);
    return o;
}

// ------------------------------------------------------------------ the bodies
class Body {
    constructor(def) {
        this.name = def.name;
        this.bone = def.bone || null;
        this.mass = def.mass;
        this.invMass = 1 / def.mass;
        this.radius = def.radius;
        this.a = { x: def.a[0], y: def.a[1], z: def.a[2] };    // capsule start, local
        this.b = { x: def.b[0], y: def.b[1], z: def.b[2] };    // capsule end, local
        this.p = { x: 0, y: 0, z: 0 };                          // world origin (= proximal joint)
        this.q = { x: 0, y: 0, z: 0, w: 1 };
        this.v = { x: 0, y: 0, z: 0 };
        this.w = { x: 0, y: 0, z: 0 };
        this.p0 = { x: 0, y: 0, z: 0 };
        this.q0 = { x: 0, y: 0, z: 0, w: 1 };
        this.parent = def.parent === undefined ? -1 : def.parent;
        this.anchorParent = def.anchorParent ? { x: def.anchorParent[0], y: def.anchorParent[1], z: def.anchorParent[2] } : null;
        this.anchorChild = def.anchorChild ? { x: def.anchorChild[0], y: def.anchorChild[1], z: def.anchorChild[2] } : null;
        this.limits = def.limits || null;                       // {cone, twist, axis:[x,y,z]}
        this.invIWorld = [1, 0, 0, 0, 1, 0, 0, 0, 1];
        this.bound = 0;
        this.frozen = false;
        this.still = 0;
        this.limitQ = { x: 0, y: 0, z: 0, w: 1 };
        this.fp = { x: 0, y: 0, z: 0 };
        this.fq = { x: 0, y: 0, z: 0, w: 1 };

        // capsule inertia about the capsule centre, moved to the body origin
        const L = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y, this.b.z - this.a.z);
        const r = this.radius;
        const m = this.mass;
        const axis = { x: this.b.x - this.a.x, y: this.b.y - this.a.y, z: this.b.z - this.a.z };
        const al = L || 1;
        axis.x /= al; axis.y /= al; axis.z /= al;
        const iAxis = 0.5 * m * r * r;
        const iPerp = m * (3 * r * r + L * L) / 12;
        // centre offset from origin
        const cx = (this.a.x + this.b.x) * 0.5, cy = (this.a.y + this.b.y) * 0.5, cz = (this.a.z + this.b.z) * 0.5;
        const d2 = cx * cx + cy * cy + cz * cz;
        // parallel axis: I_o = I_c + m(|d|^2 I - d d^T)
        const dxx = cx * cx, dyy = cy * cy, dzz = cz * cz;
        const dxy = cx * cy, dxz = cx * cz, dyz = cy * cz;
        // build I_c as axis-aligned approximation (capsule axis not aligned to
        // the body axes, so distribute: axis part along `axis`, perp elsewhere)
        const axx = axis.x * axis.x, ayy = axis.y * axis.y, azz = axis.z * axis.z;
        const axy = axis.x * axis.y, axz = axis.x * axis.z, ayz = axis.y * axis.z;
        const ixx = iPerp + (iAxis - iPerp) * axx;
        const iyy = iPerp + (iAxis - iPerp) * ayy;
        const izz = iPerp + (iAxis - iPerp) * azz;
        const ixy = (iAxis - iPerp) * axy;
        const ixz = (iAxis - iPerp) * axz;
        const iyz = (iAxis - iPerp) * ayz;
        const I = [
            ixx + m * (dyy + dzz), ixy - m * dxy, ixz - m * dxz,
            ixy - m * dxy, iyy + m * (dxx + dzz), iyz - m * dyz,
            ixz - m * dxz, iyz - m * dyz, izz + m * (dxx + dyy)
        ];
        // invert the 3x3 (symmetric, positive definite)
        const inv = inv3(I);
        // A short, light body (a foot) has a tiny inertia and a huge inverse:
        // one contact correction spins it and the joint turns that spin into a
        // 5 m/s kick. Cap the inverse inertia, which is the same as giving very
        // small bodies a floor of rotational mass.
        let biggest = 0;
        for (const v of inv) biggest = Math.max(biggest, Math.abs(v));
        const cap = PHYS.inertiaCap;
        const scale = biggest > cap ? cap / biggest : 1;
        this.invILocal = inv.map((v) => v * scale * 0.25);   // x4 inertia: a PBD chain needs it
        this.bound = Math.max(Math.hypot(this.a.x, this.a.y, this.a.z), Math.hypot(this.b.x, this.b.y, this.b.z)) + r;
    }
}

function inv3(m) {
    const a00 = m[0], a01 = m[1], a02 = m[2];
    const a10 = m[3], a11 = m[4], a12 = m[5];
    const a20 = m[6], a21 = m[7], a22 = m[8];
    const c00 = a11 * a22 - a12 * a21;
    const c01 = a12 * a20 - a10 * a22;
    const c02 = a10 * a21 - a11 * a20;
    const det = a00 * c00 + a01 * c01 + a02 * c02;
    const id = Math.abs(det) < 1e-12 ? 0 : 1 / det;
    return [
        c00 * id, (a02 * a21 - a01 * a22) * id, (a01 * a12 - a02 * a11) * id,
        c01 * id, (a00 * a22 - a02 * a20) * id, (a02 * a10 - a00 * a12) * id,
        c02 * id, (a01 * a20 - a00 * a21) * id, (a00 * a11 - a01 * a10) * id
    ];
}

// ------------------------------------------------------------------ the solver
export class Ragdoll {
    // defs: body definitions (world bind positions in metres, identity bind rotation)
    // world: { aabbs: [{min:{x,y,z}, max:{x,y,z}}] }
    constructor(defs, world) {
        this.bodies = defs.map((d) => new Body(d));
        this.world = world;
        this.substeps = 2;
        this.iterations = 8;
        this.relax = 0.7;
        this.linDamp = 0.25;
        this.angDamp = 2.5;
        this.friction = 0.55;
        // freeze rule: per-body thresholds, or a total-energy floor when set
        this.freezeV = 0.15;
        this.freezeW = 0.6;
        this.freezeT = 0.4;
        this.freezeEnergy = null;
        this.lastKE = 0;
        // damp on contact: a body touching the world loses velocity every step.
        // Every shipped ragdoll is damped this hard; a pure one never sleeps.
        this.contactDamp = 0.85;      // per frame, applied per substep as its root
        this.contactCap = 0.3;        // a contact correction may add at most this much
        // a hard ceiling on what any single body may carry. A corpse's limbs never
        // realistically exceed this, and a glitch that would fling one across the
        // yard stops here instead. A ceiling only ever removes energy.
        this.maxSpeed = 4;           // m/s
        this.maxSpin = 12;           // rad/s
        this.contactFriction = 0.35;  // tangential velocity kept per frame while touching
        this.contactNormalKeep = 0.95; // normal velocity kept per frame while touching
        this.contactBodies = new Set();
        // straggler rule and the hard backstop: nothing twitches past this long
        // after the corpse first touches the world
        this.stragglerV = 0.4;
        this.stragglerW = 1.5;
        this.stragglerT = 0.8;
        this.hardFreezeAfter = 4.0;
        this.landTime = -1;
        this.time = 0;
        this.backstopUsed = 0;
        this.sleepTimer = 0;
        this.sleeping = false;
        this.contacts = [];
        this._scratch = { a: { x: 0, y: 0, z: 0 }, b: { x: 0, y: 0, z: 0 }, c: { x: 0, y: 0, z: 0 }, q: { x: 0, y: 0, z: 0, w: 1 }, K: [0, 0, 0, 0, 0, 0, 0, 0, 0], l: { x: 0, y: 0, z: 0 } };
        // joints: one anchor pair per parent/child link (a body can carry several)
        this.joints = [];
        for (let i = 0; i < this.bodies.length; i++) {
            const b = this.bodies[i];
            if (b.parent < 0) continue;
            let lim = b.limits;
            if (lim && Array.isArray(lim.axis)) {
                lim = Object.assign({}, lim, { axis: { x: lim.axis[0], y: lim.axis[1], z: lim.axis[2] } });
            }
            this.joints.push({
                p: b.parent,
                c: i,
                ap: b.anchorParent,
                ac: b.anchorChild || { x: 0, y: 0, z: 0 },
                limits: lim
            });
        }
        this.updateInertia();
    }

    // place the bodies from the current bone world transforms
    setBindPose(positions, quats) {
        for (let i = 0; i < this.bodies.length; i++) {
            const b = this.bodies[i];
            if (positions[i]) { b.p.x = positions[i].x; b.p.y = positions[i].y; b.p.z = positions[i].z; }
            if (quats[i]) { b.q.x = quats[i].x; b.q.y = quats[i].y; b.q.z = quats[i].z; b.q.w = quats[i].w; }
            b.v.x = b.v.y = b.v.z = 0;
            b.w.x = b.w.y = b.w.z = 0;
            b.p0.x = b.p.x; b.p0.y = b.p.y; b.p0.z = b.p.z;
            b.q0.x = b.q.x; b.q0.y = b.q.y; b.q0.z = b.q.z; b.q0.w = b.q.w;
        }
        for (const b of this.bodies) { b.frozen = false; b.still = 0; }
        this.updateInertia();
        this.sleeping = false;
        this.sleepTimer = 0;
        // a reset must also clear the landing clock, or the next run inherits it
        this.landTime = -1;
        this.time = 0;
        this.backstopUsed = 0;
    }

    updateInertia() {
        const out = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        for (const b of this.bodies) mat3FromQuat(b.q, b.invILocal, b.invIWorld);
    }

    wake() { this.sleeping = false; this.sleepTimer = 0; }

    // an impulse at a world point on a body: linear plus the torque about its origin
    impulseAt(i, point, dir, J) {
        for (let k = 0; k < this.bodies.length; k++) this.wakeBody(k);
        const b = this.bodies[i];
        b.v.x += dir.x * J * b.invMass;
        b.v.y += dir.y * J * b.invMass;
        b.v.z += dir.z * J * b.invMass;
        const r = { x: point.x - b.p.x, y: point.y - b.p.y, z: point.z - b.p.z };
        const t = { x: r.y * dir.z * J - r.z * dir.y * J, y: r.z * dir.x * J - r.x * dir.z * J, z: r.x * dir.y * J - r.y * dir.x * J };
        const dW = mulM3(b.invIWorld, t);
        b.w.x += dW.x; b.w.y += dW.y; b.w.z += dW.z;
        this.wake();
        return { v: { ...b.v }, w: { ...b.w } };
    }

    // signed joint angles, for verification: twist about the limit axis, plus swing
    jointAngles() {
        const out = [];
        for (const j of this.joints) {
            if (!j.limits) continue;
            const A = this.bodies[j.p], B = this.bodies[j.c];
            const rel = qMul(qConj(A.q, { x: 0, y: 0, z: 0, w: 1 }), B.q, { x: 0, y: 0, z: 0, w: 1 });
            const u = j.limits.axis;
            const d = rel.x * u.x + rel.y * u.y + rel.z * u.z;
            const tw = { x: u.x * d, y: u.y * d, z: u.z * d, w: rel.w };
            const tl = Math.hypot(tw.x, tw.y, tw.z, tw.w) || 1;
            tw.x /= tl; tw.y /= tl; tw.z /= tl; tw.w /= tl;
            const twist = 2 * Math.atan2(Math.sign(d) * Math.hypot(tw.x, tw.y, tw.z), tw.w);
            const swingQ = qMul(rel, qConj(tw, { x: 0, y: 0, z: 0, w: 1 }), { x: 0, y: 0, z: 0, w: 1 });
            const swing = 2 * Math.acos(Math.min(1, Math.max(-1, swingQ.w)));
            out.push({ child: B.name, twist: +twist.toFixed(3), swing: +swing.toFixed(3), twistMax: j.limits.twistMax, twistMin: j.limits.twistMin });
        }
        return out;
    }

    addVelocity(i, vx, vy, vz) {
        const b = this.bodies[i];
        b.v.x += vx; b.v.y += vy; b.v.z += vz;
        this.wake();
    }

    // one frame
    step(dt) {
        if (this.sleeping) return;
        this.time += dt;
        const h = dt / this.substeps;
        for (let s = 0; s < this.substeps; s++) this.substep(h);
        // resting damping: a corpse that is nearly still must come to rest, not
        // creep for ever. Below the thresholds the velocities are bled off.
        let vmax = 0, wmax = 0;
        for (const b of this.bodies) {
            vmax = Math.max(vmax, Math.hypot(b.v.x, b.v.y, b.v.z));
            wmax = Math.max(wmax, Math.hypot(b.w.x, b.w.y, b.w.z));
        }
        if (vmax < 0.7 && wmax < 3.0) {
            for (const b of this.bodies) {
                b.v.x *= 0.86; b.v.y *= 0.86; b.v.z *= 0.86;
                b.w.x *= 0.8; b.w.y *= 0.8; b.w.z *= 0.8;
            }
        }
        // total kinetic energy: a corpse rocking in place has almost none, even
        // when individual bodies drift above the velocity thresholds
        let ke = 0;
        for (const b of this.bodies) ke += 0.5 * b.mass * (b.v.x * b.v.x + b.v.y * b.v.y + b.v.z * b.v.z);
        this.lastKE = ke;
        if (this.landTime < 0 && this.contactBodies.size > 0) this.landTime = this.time;
        // per-body freezing: a body that has been still for a moment is pinned.
        // This is the case where "stop solving" is the correct physics - a limb
        // wedged under the corpse should not keep fighting its own constraint.
        for (let i = 0; i < this.bodies.length; i++) {
            const b = this.bodies[i];
            if (b.frozen) {
                // wake only on a real move by a joint neighbour: freezing never
                // wakes anyone, so there is no loop to oscillate in
                for (const j of this.joints) {
                    const other = j.p === i ? this.bodies[j.c] : (j.c === i ? this.bodies[j.p] : null);
                    if (other && !other.frozen && Math.hypot(other.v.x, other.v.y, other.v.z) > 0.5) { this.wakeBody(i); break; }
                }
                continue;
            }
            const sp = Math.hypot(b.v.x, b.v.y, b.v.z);
            const ws = Math.hypot(b.w.x, b.w.y, b.w.z);
            const okByEnergy = this.freezeEnergy === null || ke < this.freezeEnergy;
            const straggler = sp < this.stragglerV && ws < this.stragglerW;
            const backstop = this.landTime >= 0 && this.time - this.landTime > this.hardFreezeAfter;
            if ((sp < this.freezeV && ws < this.freezeW && okByEnergy) || straggler || backstop) {
                b.still += dt;
                if (b.still > (straggler ? this.stragglerT : this.freezeT) || backstop) {
                    if (backstop && b.still <= this.stragglerT) this.backstopUsed++;
                    b.frozen = true;
                    b.fp.x = b.p.x; b.fp.y = b.p.y; b.fp.z = b.p.z;
                    b.fq.x = b.q.x; b.fq.y = b.q.y; b.fq.z = b.q.z; b.fq.w = b.q.w;
                    b.v.x = b.v.y = b.v.z = 0; b.w.x = b.w.y = b.w.z = 0;
                }
            } else b.still = 0;
        }
        // whole ragdoll asleep when every body is pinned
        let allFrozen = true;
        for (const b of this.bodies) if (!b.frozen) { allFrozen = false; break; }
        if (allFrozen) this.sleeping = true;
        this.frozenCount = this.bodies.reduce((n, b) => n + (b.frozen ? 1 : 0), 0);
    }

    wakeBody(i) {
        const b = this.bodies[i];
        b.frozen = false;
        b.still = 0;
        this.sleeping = false;
    }

    frozenBodies() { return this.bodies.filter((b) => b.frozen).length; }

    substep(h) {
        const bodies = this.bodies;
        // ---- integrate
        for (const b of bodies) {
            if (b.frozen) {
                b.p0.x = b.p.x; b.p0.y = b.p.y; b.p0.z = b.p.z;
                b.q0.x = b.q.x; b.q0.y = b.q.y; b.q0.z = b.q.z; b.q0.w = b.q.w;
                b.vx0 = b.vy0 = b.vz0 = 0; b.wx0 = b.wy0 = b.wz0 = 0;
                b.v.x = b.v.y = b.v.z = 0; b.w.x = b.w.y = b.w.z = 0;
                continue;
            }
            b.p0.x = b.p.x; b.p0.y = b.p.y; b.p0.z = b.p.z;
            b.q0.x = b.q.x; b.q0.y = b.q.y; b.q0.z = b.q.z; b.q0.w = b.q.w;
            b.vx0 = b.v.x; b.vy0 = b.v.y; b.vz0 = b.v.z;
            b.wx0 = b.w.x; b.wy0 = b.w.y; b.wz0 = b.w.z;
            b.limitQ.x = 0; b.limitQ.y = 0; b.limitQ.z = 0; b.limitQ.w = 1;
            b.v.y += GRAVITY * h;
            const ld = 1 - this.linDamp * h;
            b.v.x *= ld; b.v.y *= ld; b.v.z *= ld;
            const ad = 1 - this.angDamp * h;
            b.w.x *= ad; b.w.y *= ad; b.w.z *= ad;
            b.p.x += b.v.x * h; b.p.y += b.v.y * h; b.p.z += b.v.z * h;
            qIntegrate(b.q, b.w, h);
            mat3FromQuat(b.q, b.invILocal, b.invIWorld);
        }
        // ---- solve
        this.contacts.length = 0;
        this.contactBodies.clear();
        for (let it = 0; it < this.iterations; it++) {
            for (const j of this.joints) {
                this.solveJoint(bodies[j.p], bodies[j.c], j);
                // the limit is a clamp, not a constraint to iterate to: applied
                // every iteration it rotates the limb sixteen times a frame and
                // pumps angular energy, which is what stopped bodies sleeping
                if (j.limits && it === 0) this.solveLimits(bodies[j.p], bodies[j.c], j, true);
            }
            this.solveWorld(it === this.iterations - 1);
            if (!this.noSelf) this.solveSelf();
        }
        // ---- a frozen body is pinned: the solver may push it, it does not move
        for (const b of bodies) {
            if (!b.frozen) continue;
            b.p.x = b.fp.x; b.p.y = b.fp.y; b.p.z = b.fp.z;
            b.q.x = b.fq.x; b.q.y = b.fq.y; b.q.z = b.fq.z; b.q.w = b.fq.w;
            b.v.x = b.v.y = b.v.z = 0;
            b.w.x = b.w.y = b.w.z = 0;
            mat3FromQuat(b.q, b.invILocal, b.invIWorld);
        }
        // ---- velocity from positions, clamped: an unconverged constraint must
        // not turn into a 20 m/s body
        const VMAX = 12, WMAX = 18;
        for (const b of bodies) {
            if (b.frozen) continue;
            b.v.x = (b.p.x - b.p0.x) / h;
            b.v.y = (b.p.y - b.p0.y) / h;
            b.v.z = (b.p.z - b.p0.z) / h;
            // a correction may slow a body down as fast as it likes, but it may
            // not launch it: cap the speed at what it came in with plus a margin
            const sp0 = Math.hypot(b.vx0, b.vy0, b.vz0);
            let sp = Math.hypot(b.v.x, b.v.y, b.v.z);
            const touching = this.contactBodies.has(b);
            const cap = Math.min(VMAX, sp0 + (touching ? this.contactCap : 1.2));
            if (sp > cap && sp > 1e-9) { const k = cap / sp; b.v.x *= k; b.v.y *= k; b.v.z *= k; sp = cap; }
            const qNoClamp = qMul(b.q, qConj(b.limitQ, { x: 0, y: 0, z: 0, w: 1 }), { x: 0, y: 0, z: 0, w: 1 });
            qDeltaOmega(qNoClamp, b.q0, h, b.w);
            if (touching) {
                const d = Math.pow(this.contactDamp, 1 / this.substeps);
                b.v.x *= d; b.v.y *= d; b.v.z *= d;
                b.w.x *= d; b.w.y *= d; b.w.z *= d;
                // friction is not damping: it acts on the motion ALONG the surface.
                // Without it a standing body has nothing stopping it travelling,
                // which is why a collapse slid metres across the floor.
                const n = b.lastNormal;
                if (n) {
                    const vn = b.v.x * n.x + b.v.y * n.y + b.v.z * n.z;
                    const tx = b.v.x - n.x * vn, ty = b.v.y - n.y * vn, tz = b.v.z - n.z * vn;
                    const fk = Math.pow(this.contactFriction, 1 / this.substeps);
                    const nk = Math.pow(this.contactNormalKeep, 1 / this.substeps);
                    b.v.x = n.x * vn * nk + tx * fk;
                    b.v.y = n.y * vn * nk + ty * fk;
                    b.v.z = n.z * vn * nk + tz * fk;
                    // and the spin about the normal, so a body does not pirouette
                    const wn = b.w.x * n.x + b.w.y * n.y + b.w.z * n.z;
                    b.w.x = n.x * wn * fk + (b.w.x - n.x * wn);
                    b.w.y = n.y * wn * fk + (b.w.y - n.y * wn);
                    b.w.z = n.z * wn * fk + (b.w.z - n.z * wn);
                }
            }
            const ws0 = Math.hypot(b.wx0, b.wy0, b.wz0);
            let ws = Math.hypot(b.w.x, b.w.y, b.w.z);
            const wcap = Math.min(WMAX, ws0 + 4);
            if (ws > wcap && ws > 1e-9) { const k = wcap / ws; b.w.x *= k; b.w.y *= k; b.w.z *= k; }
            // the absolute ceiling, after every other term has had its say
            const spA = Math.hypot(b.v.x, b.v.y, b.v.z);
            if (spA > this.maxSpeed) { const k = this.maxSpeed / spA; b.v.x *= k; b.v.y *= k; b.v.z *= k; }
            const wsA = Math.hypot(b.w.x, b.w.y, b.w.z);
            if (wsA > this.maxSpin) { const k = this.maxSpin / wsA; b.w.x *= k; b.w.y *= k; b.w.z *= k; }
            mat3FromQuat(b.q, b.invILocal, b.invIWorld);
        }
        // ---- contact friction and the inelastic normal response
        if (this.contacts.length && !this.noFriction) this.applyFriction();
    }

    // ---- point (ball) joint: keep anchorParent on A and anchorChild on B together
    solveJoint(A, B, joint) {
        const s = this._scratch;
        const ra = qRot(A.q, joint.ap, s.a);
        const rb = qRot(B.q, joint.ac, s.b);
        const pa = { x: A.p.x + ra.x, y: A.p.y + ra.y, z: A.p.z + ra.z };
        const pb = { x: B.p.x + rb.x, y: B.p.y + rb.y, z: B.p.z + rb.z };
        const C = { x: pb.x - pa.x, y: pb.y - pa.y, z: pb.z - pa.z };
        const err = Math.hypot(C.x, C.y, C.z);
        if (err < 1e-6) return;
        // effective mass matrix (the scratch is reused, so clear it)
        const K = s.K;
        K[0] = K[1] = K[2] = K[3] = K[4] = K[5] = K[6] = K[7] = K[8] = 0;
        addPointMass(K, ra, A.invIWorld, A.invMass);
        addPointMass(K, rb, B.invIWorld, B.invMass);
        const lam = solve3(K, C, s.l);
        // A moves +, B moves -
        const k = this.relax;
        A.p.x += A.invMass * lam.x * k; A.p.y += A.invMass * lam.y * k; A.p.z += A.invMass * lam.z * k;
        B.p.x -= B.invMass * lam.x * k; B.p.y -= B.invMass * lam.y * k; B.p.z -= B.invMass * lam.z * k;
        rotateByImpulse(A, ra, lam, k);
        rotateByImpulse(B, rb, lam, -k);
    }

    // ---- swing/twist limit on the child body
    solveLimits(A, B, joint, first) {
        const lim = joint.limits;
        const rel = qMul(qConj(A.q, { x: 0, y: 0, z: 0, w: 1 }), B.q, { x: 0, y: 0, z: 0, w: 1 });
        // swing-twist about the joint axis (the parent's bone direction)
        const u = lim.axis;
        const d = rel.x * u.x + rel.y * u.y + rel.z * u.z;
        let twist = { x: u.x * d, y: u.y * d, z: u.z * d, w: rel.w };
        const tl = Math.hypot(twist.x, twist.y, twist.z, twist.w) || 1;
        twist.x /= tl; twist.y /= tl; twist.z /= tl; twist.w /= tl;
        const twistAngle = 2 * Math.atan2(Math.sign(d) * Math.hypot(twist.x, twist.y, twist.z), twist.w);
        const swing = qMul(rel, qConj(twist, { x: 0, y: 0, z: 0, w: 1 }), { x: 0, y: 0, z: 0, w: 1 });
        const sw = Math.min(1, Math.max(-1, swing.w));
        const swingAngle = 2 * Math.acos(sw);
        const swingAxis = { x: swing.x, y: swing.y, z: swing.z };
        const sl = Math.hypot(swingAxis.x, swingAxis.y, swingAxis.z);
        const tMin = lim.twistMin !== undefined ? lim.twistMin : -(lim.twist || 0);
        const tMax = lim.twistMax !== undefined ? lim.twistMax : (lim.twist || 0);
        const uw = qRot(A.q, u, { x: 0, y: 0, z: 0 });        // the same axis in world
        const wa2 = traceInv(A.invIWorld), wb2 = traceInv(B.invIWorld);
        const ka = wa2 + wb2 > 1e-9 ? wb2 / (wa2 + wb2) : 0.5;

        // (1) velocity clamp on the twist: a limit may only remove energy
        const wr = (B.w.x - A.w.x) * uw.x + (B.w.y - A.w.y) * uw.y + (B.w.z - A.w.z) * uw.z;
        const atMax = twistAngle >= tMax - 0.02, atMin = twistAngle <= tMin + 0.02;
        if ((atMax && wr > 0) || (atMin && wr < 0)) {
            A.w.x += uw.x * wr * ka; A.w.y += uw.y * wr * ka; A.w.z += uw.z * wr * ka;
            B.w.x -= uw.x * wr * (1 - ka); B.w.y -= uw.y * wr * (1 - ka); B.w.z -= uw.z * wr * (1 - ka);
        }

        // (2) velocity clamp on the swing: outside the cone the sideways rate is
        // bled off, again with no positional rotation
        if (swingAngle > lim.cone) {
            const rx = B.w.x - A.w.x, ry = B.w.y - A.w.y, rz = B.w.z - A.w.z;
            const along = rx * uw.x + ry * uw.y + rz * uw.z;
            const px = rx - uw.x * along, py = ry - uw.y * along, pz = rz - uw.z * along;
            A.w.x += px * 0.5 * ka; A.w.y += py * 0.5 * ka; A.w.z += pz * 0.5 * ka;
            B.w.x -= px * 0.5 * (1 - ka); B.w.y -= py * 0.5 * (1 - ka); B.w.z -= pz * 0.5 * (1 - ka);
        }

        // (3) safety net: only a gross violation gets a positional nudge, so the
        // clamp cannot fight the point constraints over a few degrees
        const violation = Math.max(0, twistAngle - tMax) + Math.max(0, tMin - twistAngle) + Math.max(0, swingAngle - lim.cone);
        if (violation > 0.4) {
            const tA = Math.min(tMax, Math.max(tMin, twistAngle));
            const sA = Math.min(lim.cone, swingAngle);
            const qs = sl > 1e-6 ? qFromAxisAngle(swingAxis.x / sl, swingAxis.y / sl, swingAxis.z / sl, sA, { x: 0, y: 0, z: 0, w: 1 }) : { x: 0, y: 0, z: 0, w: 1 };
            const qt = qFromAxisAngle(u.x, u.y, u.z, tA, { x: 0, y: 0, z: 0, w: 1 });
            const relFixed = qMul(qs, qt, { x: 0, y: 0, z: 0, w: 1 });
            const targetB = qMul(A.q, relFixed, { x: 0, y: 0, z: 0, w: 1 });
            const qb0 = { x: B.q.x, y: B.q.y, z: B.q.z, w: B.q.w };
            const qa0 = { x: A.q.x, y: A.q.y, z: A.q.z, w: A.q.w };
            slerpTo(B.q, targetB, 0.2);
            qNorm(B.q);
            const targetA = qMul(B.q, qConj(relFixed, { x: 0, y: 0, z: 0, w: 1 }), { x: 0, y: 0, z: 0, w: 1 });
            slerpTo(A.q, targetA, 0.06);
            qNorm(A.q);
            const dqB = qMul(B.q, qConj(qb0, { x: 0, y: 0, z: 0, w: 1 }), { x: 0, y: 0, z: 0, w: 1 });
            B.limitQ = qMul(dqB, B.limitQ, { x: 0, y: 0, z: 0, w: 1 });
            const dqA = qMul(A.q, qConj(qa0, { x: 0, y: 0, z: 0, w: 1 }), { x: 0, y: 0, z: 0, w: 1 });
            A.limitQ = qMul(dqA, A.limitQ, { x: 0, y: 0, z: 0, w: 1 });
            mat3FromQuat(A.q, A.invILocal, A.invIWorld);
            mat3FromQuat(B.q, B.invILocal, B.invIWorld);
        }
    }

    // ---- one contact, applied through the contact constraint. Every world path
    // below funnels into this, so friction and the inelastic normal response are
    // identical whichever world the ragdoll is standing in.
    _applyContact(b, cx, cy, cz, nx, ny, nz, depth, collect) {
        const rr = { x: cx - b.p.x, y: cy - b.p.y, z: cz - b.p.z };
        // a contact exists even inside the slop: friction and the inelastic
        // normal response still apply there
        this.contactBodies.add(b);
        b.lastNormal = { x: nx, y: ny, z: nz };
        if (collect) this.contacts.push({ body: b, r: { x: rr.x, y: rr.y, z: rr.z }, n: { x: nx, y: ny, z: nz } });
        const cd = Math.min(depth - 0.01, 0.04);
        if (cd <= 0) return;
        const C = { x: nx * cd, y: ny * cd, z: nz * cd };
        const K = [b.invMass, 0, 0, 0, b.invMass, 0, 0, 0, b.invMass];
        addPointMass(K, rr, b.invIWorld, 0);
        const lam = solve3(K, C, { x: 0, y: 0, z: 0 });
        b.p.x += lam.x * 0.9; b.p.y += lam.y * 0.9; b.p.z += lam.z * 0.9;
        rotateByImpulse(b, rr, lam, 0.9);
    }

    // The game's map is a grid of solid cells, not a box list. Read as a stack of
    // boxes it is a staircase: a body lying across a cell boundary gets a sideways
    // push from the seam, and a seam push is energy the solver did not have - that
    // is what threw a corpse metres across the floor. So the grid is read as a
    // FLOOR (the top of the highest solid cell under the sphere) plus WALLS (a
    // horizontal push out of a neighbouring solid cell), and nothing else.
    _voxelContacts(b, cx, cy, cz, collect) {
        const v = this.world, c = v.cell, R = b.radius;
        const ix = Math.floor((cx - v.minX) / c);
        const iy = Math.floor((cy - v.minY) / c);
        const iz = Math.floor((cz - v.minZ) / c);
        if (iy < 0 || iy >= v.ny) return;
        const solid = (i, k) => i >= 0 && i < v.nx && k >= 0 && k < v.nz
            && v.data[(iy * v.nz + k) * v.nx + i] === 1;
        // the sphere's own cell is solid: it is inside a wall, and the floor under
        // it is that wall's roof. Pushing it up there is how a corpse gets thrown,
        // so a sphere inside a column only ever leaves by the nearest side.
        if (solid(ix, iz)) {
            const x0 = v.minX + ix * c, z0 = v.minZ + iz * c;
            const ex0 = cx - x0, ex1 = x0 + c - cx, ez0 = cz - z0, ez1 = z0 + c - cz;
            const m = Math.min(ex0, ex1, ez0, ez1);
            if (m === ex0) this._applyContact(b, cx, cy, cz, -1, 0, 0, ex0 + R, collect);
            else if (m === ex1) this._applyContact(b, cx, cy, cz, 1, 0, 0, ex1 + R, collect);
            else if (m === ez0) this._applyContact(b, cx, cy, cz, 0, 0, -1, ez0 + R, collect);
            else this._applyContact(b, cx, cy, cz, 0, 0, 1, ez1 + R, collect);
            return;
        }
        const fy = v.floorAt(cx, cy + R, cz, R + c * 1.5);
        if (fy > -Infinity) {
            const pen = fy - (cy - R);
            if (pen > 0) this._applyContact(b, cx, cy, cz, 0, 1, 0, pen, collect);
        }
        const top = v.minY + (iy + 1) * c;
        if (top < cy - R) return;
        // four neighbours: push back out along the face it overlaps
        if (solid(ix - 1, iz)) {
            const pen = (v.minX + (ix - 1) * c + c) - (cx - R);
            if (pen > 0) this._applyContact(b, cx, cy, cz, 1, 0, 0, pen, collect);
        }
        if (solid(ix + 1, iz)) {
            const pen = (cx + R) - (v.minX + (ix + 1) * c);
            if (pen > 0) this._applyContact(b, cx, cy, cz, -1, 0, 0, pen, collect);
        }
        if (solid(ix, iz - 1)) {
            const pen = (v.minZ + (iz - 1) * c + c) - (cz - R);
            if (pen > 0) this._applyContact(b, cx, cy, cz, 0, 0, 1, pen, collect);
        }
        if (solid(ix, iz + 1)) {
            const pen = (cz + R) - (v.minZ + (iz + 1) * c);
            if (pen > 0) this._applyContact(b, cx, cy, cz, 0, 0, -1, pen, collect);
        }
    }

    // ---- collisions against world boxes, three spheres along each capsule
    solveWorld(collect) {
        const world = this.world;
        const voxel = (world && !Array.isArray(world) && typeof world.isSolid === 'function' && world.data) ? world : null;
        for (const b of this.bodies) {
            for (let k = 0; k < 3; k++) {
                const t = k / 2;
                const lx = b.a.x + (b.b.x - b.a.x) * t;
                const ly = b.a.y + (b.b.y - b.a.y) * t;
                const lz = b.a.z + (b.b.z - b.a.z) * t;
                const r = qRot(b.q, { x: lx, y: ly, z: lz }, { x: 0, y: 0, z: 0 });
                const cx = b.p.x + r.x, cy = b.p.y + r.y, cz = b.p.z + r.z;
                if (voxel) { this._voxelContacts(b, cx, cy, cz, collect); continue; }
                for (let i = 0; i < world.length; i++) {
                    const box = world[i];
                    // broadphase for a static list: one centre + reach per box,
                    // cached on the box itself, skips almost all of them.
                    if (box._rc === undefined || box._rc.x0 !== box.min.x || box._rc.x1 !== box.max.x
                        || box._rc.y0 !== box.min.y || box._rc.y1 !== box.max.y
                        || box._rc.z0 !== box.min.z || box._rc.z1 !== box.max.z) {
                        box._rc = {
                            x: (box.min.x + box.max.x) * 0.5,
                            y: (box.min.y + box.max.y) * 0.5,
                            z: (box.min.z + box.max.z) * 0.5,
                            r: Math.hypot(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z) * 0.5,
                            x0: box.min.x, x1: box.max.x, y0: box.min.y, y1: box.max.y, z0: box.min.z, z1: box.max.z
                        };
                    }
                    const rc = box._rc;
                    const reach = rc.r + b.radius;
                    if (Math.abs(cx - rc.x) > reach || Math.abs(cy - rc.y) > reach || Math.abs(cz - rc.z) > reach) continue;
                    // closest point on the AABB
                    const qx = Math.min(Math.max(cx, box.min.x), box.max.x);
                    const qy = Math.min(Math.max(cy, box.min.y), box.max.y);
                    const qz = Math.min(Math.max(cz, box.min.z), box.max.z);
                    const dx = cx - qx, dy = cy - qy, dz = cz - qz;
                    const dist = Math.hypot(dx, dy, dz);
                    let nx, ny, nz, depth;
                    if (dist > 1e-6) {
                        if (dist >= b.radius) continue;
                        nx = dx / dist; ny = dy / dist; nz = dz / dist;
                        depth = b.radius - dist;
                    } else {
                        // centre inside the box: push out along the shallowest axis
                        const ex = Math.min(cx - box.min.x, box.max.x - cx);
                        const ey = Math.min(cy - box.min.y, box.max.y - cy);
                        const ez = Math.min(cz - box.min.z, box.max.z - cz);
                        const m = Math.min(ex, ey, ez);
                        if (m === ex) { nx = cx - box.min.x < box.max.x - cx ? -1 : 1; ny = 0; nz = 0; }
                        else if (m === ey) { nx = 0; ny = cy - box.min.y < box.max.y - cy ? -1 : 1; nz = 0; }
                        else { nx = 0; ny = 0; nz = cz - box.min.z < box.max.z - cz ? -1 : 1; }
                        depth = m + b.radius;
                    }
                    this._applyContact(b, cx, cy, cz, nx, ny, nz, depth, collect);
                }
            }
        }
    }

    // ---- self collision: non-adjacent bodies, nearest spheres only
    solveSelf() {
        const bodies = this.bodies;
        for (let i = 0; i < bodies.length; i++) {
            for (let j = i + 1; j < bodies.length; j++) {
                if (this.areAdjacent(i, j)) continue;
                const A = bodies[i], B = bodies[j];
                const dx = B.p.x - A.p.x, dy = B.p.y - A.p.y, dz = B.p.z - A.p.z;
                const reach = A.bound + B.bound;
                if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
                // one sphere per body at the capsule mid-point keeps this cheap
                const ra = qRot(A.q, { x: (A.a.x + A.b.x) / 2, y: (A.a.y + A.b.y) / 2, z: (A.a.z + A.b.z) / 2 }, { x: 0, y: 0, z: 0 });
                const rb = qRot(B.q, { x: (B.a.x + B.b.x) / 2, y: (B.a.y + B.b.y) / 2, z: (B.a.z + B.b.z) / 2 }, { x: 0, y: 0, z: 0 });
                const ca = { x: A.p.x + ra.x, y: A.p.y + ra.y, z: A.p.z + ra.z };
                const cb = { x: B.p.x + rb.x, y: B.p.y + rb.y, z: B.p.z + rb.z };
                let nx = cb.x - ca.x, ny = cb.y - ca.y, nz = cb.z - ca.z;
                let d = Math.hypot(nx, ny, nz);
                const want = (A.radius + B.radius) * 0.9;
                if (d > want || d < 1e-6) continue;
                nx /= d; ny /= d; nz /= d;
                const depth = want - d;
                const half = depth * 0.5;
                A.p.x -= nx * half; A.p.y -= ny * half; A.p.z -= nz * half;
                B.p.x += nx * half; B.p.y += ny * half; B.p.z += nz * half;
            }
        }
    }

    areAdjacent(i, j) {
        const A = this.bodies[i], B = this.bodies[j];
        if (A.parent === j || B.parent === i) return true;
        if (A.parent >= 0 && A.parent === B.parent) return true;   // siblings (arms next to chest)
        return false;
    }

    applyFriction() {
        for (const c of this.contacts) {
            const b = c.body;
            const vp = {
                x: b.v.x + (b.w.y * c.r.z - b.w.z * c.r.y),
                y: b.v.y + (b.w.z * c.r.x - b.w.x * c.r.z),
                z: b.v.z + (b.w.x * c.r.y - b.w.y * c.r.x)
            };
            const vn = vp.x * c.n.x + vp.y * c.n.y + vp.z * c.n.z;
            const speed = Math.hypot(b.v.x, b.v.y, b.v.z);
            if (speed < 0.25) {
                // static friction: below a quarter metre a second a touching body
                // is not allowed to keep creeping
                b.v.x *= 0.5; b.v.y *= 0.5; b.v.z *= 0.5;
                b.w.x *= 0.6; b.w.y *= 0.6; b.w.z *= 0.6;
            }
            if (vn > 0) {
                // no restitution: kill the outward component the position solve
                // just created, or a body pushed out of the floor comes back up
                b.v.x -= c.n.x * vn; b.v.y -= c.n.y * vn; b.v.z -= c.n.z * vn;
                continue;
            }
            let tx = vp.x - c.n.x * vn, ty = vp.y - c.n.y * vn, tz = vp.z - c.n.z * vn;
            const tl = Math.hypot(tx, ty, tz);
            if (tl < 1e-5) continue;
            tx /= tl; ty /= tl; tz /= tl;
            const K = [b.invMass, 0, 0, 0, b.invMass, 0, 0, 0, b.invMass];
            addPointMass(K, c.r, b.invIWorld, 0);
            const eff = tx * (K[0] * tx + K[1] * ty + K[2] * tz) + ty * (K[3] * tx + K[4] * ty + K[5] * tz) + tz * (K[6] * tx + K[7] * ty + K[8] * tz);
            if (eff < 1e-9) continue;
            const jt = -tl / eff * this.friction;
            b.v.x += tx * jt * b.invMass; b.v.y += ty * jt * b.invMass; b.v.z += tz * jt * b.invMass;
            const torque = { x: c.r.y * tz * jt - c.r.z * ty * jt, y: c.r.z * tx * jt - c.r.x * tz * jt, z: c.r.x * ty * jt - c.r.y * tx * jt };
            const dW = mulM3(b.invIWorld, torque);
            b.w.x += dW.x; b.w.y += dW.y; b.w.z += dW.z;
        }
    }

    // deepest penetration of any body sphere into a world box (for diagnostics)
    worstPenetration() {
        let worst = 0;
        for (const b of this.bodies) {
            for (let k = 0; k < 3; k++) {
                const t = k / 2;
                const lx = b.a.x + (b.b.x - b.a.x) * t;
                const ly = b.a.y + (b.b.y - b.a.y) * t;
                const lz = b.a.z + (b.b.z - b.a.z) * t;
                const r = qRot(b.q, { x: lx, y: ly, z: lz }, { x: 0, y: 0, z: 0 });
                const cx = b.p.x + r.x, cy = b.p.y + r.y, cz = b.p.z + r.z;
                for (const box of this.world) {
                    const qx = Math.min(Math.max(cx, box.min.x), box.max.x);
                    const qy = Math.min(Math.max(cy, box.min.y), box.max.y);
                    const qz = Math.min(Math.max(cz, box.min.z), box.max.z);
                    const d = Math.hypot(cx - qx, cy - qy, cz - qz);
                    const inside = cx > box.min.x && cx < box.max.x && cy > box.min.y && cy < box.max.y && cz > box.min.z && cz < box.max.z;
                    const pen = inside ? b.radius + 0.001 : Math.max(0, b.radius - d);
                    if (pen > worst) worst = pen;
                }
            }
        }
        return worst;
    }
}

// ---------------------------------------------------------------- solver helpers
function addPointMass(K, r, invI, invM) {
    // K += invM*I + skew(r) * invI * skew(r)^T
    const rx = r.x, ry = r.y, rz = r.z;
    // S = skew(r)
    const S = [0, -rz, ry, rz, 0, -rx, -ry, rx, 0];
    // M = invI * S^T
    const i0 = invI[0], i1 = invI[1], i2 = invI[2], i3 = invI[3], i4 = invI[4], i5 = invI[5], i6 = invI[6], i7 = invI[7], i8 = invI[8];
    const t0 = 0, t1 = -rz, t2 = ry;          // S^T column-major view rows
    // compute S * invI * S^T by two matrix products
    const A = [
        S[0] * i0 + S[1] * i3 + S[2] * i6, S[0] * i1 + S[1] * i4 + S[2] * i7, S[0] * i2 + S[1] * i5 + S[2] * i8,
        S[3] * i0 + S[4] * i3 + S[5] * i6, S[3] * i1 + S[4] * i4 + S[5] * i7, S[3] * i2 + S[4] * i5 + S[5] * i8,
        S[6] * i0 + S[7] * i3 + S[8] * i6, S[6] * i1 + S[7] * i4 + S[8] * i7, S[6] * i2 + S[7] * i5 + S[8] * i8
    ];
    const ST = [S[0], S[3], S[6], S[1], S[4], S[7], S[2], S[5], S[8]];
    for (let r0 = 0; r0 < 3; r0++) {
        for (let c0 = 0; c0 < 3; c0++) {
            K[r0 * 3 + c0] += A[r0 * 3] * ST[c0] + A[r0 * 3 + 1] * ST[3 + c0] + A[r0 * 3 + 2] * ST[6 + c0];
        }
    }
    K[0] += invM; K[4] += invM; K[8] += invM;
}

function rotateByImpulse(b, r, lam, sign) {
    // dtheta = invI * (r x lam) * sign ; apply as a quaternion step
    const tx = r.y * lam.z - r.z * lam.y;
    const ty = r.z * lam.x - r.x * lam.z;
    const tz = r.x * lam.y - r.y * lam.x;
    const d = mulM3(b.invIWorld, { x: tx * sign, y: ty * sign, z: tz * sign });
    const ang = Math.min(Math.hypot(d.x, d.y, d.z), 0.35);
    if (ang < 1e-9) return;
    const dq = qFromAxisAngle(d.x / ang, d.y / ang, d.z / ang, ang, { x: 0, y: 0, z: 0, w: 1 });
    const q = qMul(dq, b.q, { x: 0, y: 0, z: 0, w: 1 });
    b.q.x = q.x; b.q.y = q.y; b.q.z = q.z; b.q.w = q.w;
    qNorm(b.q);
    mat3FromQuat(b.q, b.invILocal, b.invIWorld);
}

function mulM3(m, v) {
    return {
        x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
        y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
        z: m[6] * v.x + m[7] * v.y + m[8] * v.z
    };
}

function traceInv(m) { return Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8]); }

function slerpTo(q, target, t) {
    let dot = q.x * target.x + q.y * target.y + q.z * target.z + q.w * target.w;
    let sx = target.x, sy = target.y, sz = target.z, sw = target.w;
    if (dot < 0) { dot = -dot; sx = -sx; sy = -sy; sz = -sz; sw = -sw; }
    if (dot > 0.9995) {
        q.x += (sx - q.x) * t; q.y += (sy - q.y) * t; q.z += (sz - q.z) * t; q.w += (sw - q.w) * t;
        return qNorm(q);
    }
    const theta = Math.acos(Math.min(1, Math.max(-1, dot)));
    const s = Math.sin(theta);
    const a = Math.sin((1 - t) * theta) / s;
    const b = Math.sin(t * theta) / s;
    q.x = q.x * a + sx * b; q.y = q.y * a + sy * b; q.z = q.z * a + sz * b; q.w = q.w * a + sw * b;
    return qNorm(q);
}

export { qMul, qRot, qNorm };
