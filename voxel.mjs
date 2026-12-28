// Voxel collision for DUST.
//
// Axis-aligned bounding boxes are useless for the coverfire map: its buildings are
// rotated, so 86 boxes blanket the whole yard and the player cannot take a step.
// Instead the map is voxelised once at load into a 3D occupancy grid, and the player
// and the bullets are tested against that. Cell size is a parameter: smaller cells
// keep doorways and gaps between containers walkable.
//
// Cost is a load-time pass over the triangles plus one byte per cell; queries after
// that are a single array lookup.

import { Vec3 } from 'playcanvas';

const _p = new Vec3();

export class VoxelWorld {
    constructor(cell) {
        this.cell = cell || 0.6;
        this.minX = Infinity; this.maxX = -Infinity;
        this.minY = Infinity; this.maxY = -Infinity;
        this.minZ = Infinity; this.maxZ = -Infinity;
        this.nx = 0; this.ny = 0; this.nz = 0;
        this.data = null;
        this.triangles = 0;
    }

    // --- indexing -----------------------------------------------------------
    _ix(x) { return Math.floor((x - this.minX) / this.cell); }
    _iy(y) { return Math.floor((y - this.minY) / this.cell); }
    _iz(z) { return Math.floor((z - this.minZ) / this.cell); }

    inside(x, y, z) {
        const ix = this._ix(x), iy = this._iy(y), iz = this._iz(z);
        return ix >= 0 && ix < this.nx && iy >= 0 && iy < this.ny && iz >= 0 && iz < this.nz;
    }

    isSolid(x, y, z) {
        const ix = this._ix(x), iy = this._iy(y), iz = this._iz(z);
        if (ix < 0 || ix >= this.nx || iy < 0 || iy >= this.ny || iz < 0 || iz >= this.nz) return false;
        return this.data[(iy * this.nz + iz) * this.nx + ix] === 1;
    }

    // solid, and tall enough to actually stop him: low kerbs and ledges are stepped over
    blocks(x, y, z, feetY, stepUp) {
        const ix = this._ix(x), iy = this._iy(y), iz = this._iz(z);
        if (ix < 0 || ix >= this.nx || iy < 0 || iy >= this.ny || iz < 0 || iz >= this.nz) return false;
        if (this.data[(iy * this.nz + iz) * this.nx + ix] !== 1) return false;
        const top = this.minY + (iy + 1) * this.cell;
        return top > feetY + (stepUp === undefined ? 0.45 : stepUp);
    }

    // top surface of the nearest solid cell at or below y, searching down `depth` metres
    floorAt(x, y, z, depth) {
        const d = depth || 4;
        const steps = Math.ceil(d / this.cell);
        for (let i = 0; i <= steps; i++) {
            const yy = y - i * this.cell;
            if (this.isSolid(x, yy, z)) return this.minY + (this._iy(yy) + 1) * this.cell;
        }
        return -Infinity;
    }

    // DDA ray march: returns distance to the first solid cell, or -1
    raycast(origin, dir, maxDist) {
        const max = maxDist || 150;
        const stepLen = this.cell * 0.5;
        let t = 0;
        while (t < max) {
            const x = origin.x + dir.x * t;
            const y = origin.y + dir.y * t;
            const z = origin.z + dir.z * t;
            if (this.isSolid(x, y, z)) return t;
            t += stepLen;
        }
        return -1;
    }

    // --- building -----------------------------------------------------------
    // The map's vertex data is not readable from the engine (its meshes come back
    // without CPU-side positions), so the grid is baked offline from the same glb by
    // vox.py and shipped next to it as a compact RLE file.
    static async load(url) {
        const tf = performance.now();
        const res = await fetch(url);
        if (!res.ok) throw new Error('vox fetch failed: ' + res.status);
        const buf = new Uint8Array(await res.arrayBuffer());
        console.log('tl voxfetch', Math.round(performance.now() - tf), 'bytes', buf.length);
        const dv = new DataView(buf.buffer);
        const magic = String.fromCharCode(buf[0], buf[1], buf[2], buf[3]);
        if (magic !== 'DVX1') throw new Error('bad vox magic ' + magic);
        const world = new VoxelWorld();
        world.nx = dv.getUint32(4, true);
        world.ny = dv.getUint32(8, true);
        world.nz = dv.getUint32(12, true);
        world.minX = dv.getFloat32(16, true);
        world.minY = dv.getFloat32(20, true);
        world.minZ = dv.getFloat32(24, true);
        world.cell = dv.getFloat32(28, true);
        world.maxX = world.minX + world.nx * world.cell;
        world.maxY = world.minY + world.ny * world.cell;
        world.maxZ = world.minZ + world.nz * world.cell;
        const total = world.nx * world.ny * world.nz;
        world.data = new Uint8Array(total);
        let o = 32, p = 0;
        while (o < buf.length && p < total) {
            const count = dv.getUint32(o, true);
            const val = buf[o + 4];
            o += 5;
            if (val) world.data.fill(1, p, Math.min(total, p + count));
            p += count;
        }
        console.log('tl voxdecode', Math.round(performance.now() - tf), 'runs to', o);
        world.triangles = 0;
        return world;
    }
}
