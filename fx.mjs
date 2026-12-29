import { Entity, Vec3, Color, ShaderMaterial, MeshInstance, createMesh, Texture, PIXELFORMAT_RGBA8, FILTER_LINEAR, SEMANTIC_POSITION, SEMANTIC_TEXCOORD0, BLEND_ADDITIVE, BLEND_NORMAL, PRIMITIVE_TRIANGLES, BoundingBox } from 'playcanvas';
import { FX_B64 } from './fx-assets.mjs?v=250';

// Hit feedback: puffs on surfaces, a puff on a body, and holes that stay.
//
// Two earlier attempts drew nothing usable: a StandardMaterial never sampled its
// maps on the primitives in this build (every sprite came out a solid rectangle),
// and flat-coloured boxes were invisible. So this draws its own quad with its own
// shader: a position, a uv, one texture, one tint. Everything is pooled and built
// once at boot, and nothing allocates a texture, a material or an entity while the
// match is running.
const VERT = [
    'attribute vec3 aPosition;',
    'attribute vec2 aUv0;',
    'uniform mat4 matrix_model;',
    'uniform mat4 matrix_viewProjection;',
    'varying vec2 vUv;',
    'void main(void) {',
    '    vUv = aUv0;',
    '    gl_Position = matrix_viewProjection * matrix_model * vec4(aPosition, 1.0);',
    '}'
].join('\n');

const FRAG_NORMAL = [
    'varying vec2 vUv;',
    'uniform sampler2D uMap;',
    'uniform vec4 uColor;',
    'void main(void) {',
    '    vec4 c = texture2D(uMap, vUv);',
    '    float a = c.a * uColor.a;',
    '    if (a < 0.02) discard;',
    '    gl_FragColor = vec4(c.rgb * uColor.rgb, a);',
    '}'
].join('\n');

const FRAG_ADD = [
    'varying vec2 vUv;',
    'uniform sampler2D uMap;',
    'uniform vec4 uColor;',
    'void main(void) {',
    '    vec4 c = texture2D(uMap, vUv);',
    '    float a = c.a * uColor.a;',
    '    if (a < 0.02) discard;',
    '    gl_FragColor = vec4(c.rgb * uColor.rgb * a, 1.0);',
    '}'
].join('\n');

const KINDS = ['dust', 'spark', 'soft', 'blood'];
const PUFF_POOL = 12;
const DECAL_POOL = 32;

export class Fx {
    constructor(app, camera) {
        this.app = app;
        this.camera = camera;
        this.ready = false;
        this.frames = {};
        this.mats = {};
        this.puffs = [];
        this.decals = [];
        this._v = new Vec3();
        this._c = new Vec3();
    }

    init() {
        const keys = Object.keys(FX_B64);
        let left = keys.length;
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const img = new Image();
            img.onload = () => { this._slice(key, img); if (--left === 0) this.ready = true; };
            img.onerror = () => { if (--left === 0) this.ready = true; };
            img.src = FX_B64[key];
        }
        // one quad, its own uvs: the box and plane primitives here have none that a
        // map can sample
        this.quad = createMesh(this.app.graphicsDevice,
            [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
            { uvs: [0, 1, 1, 1, 1, 0, 0, 0], indices: [0, 1, 2, 0, 2, 3], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1] });
    }

    _tex(canvas) {
        const t = new Texture(this.app.graphicsDevice, {
            width: canvas.width, height: canvas.height, format: PIXELFORMAT_RGBA8,
            mipmaps: false, minFilter: FILTER_LINEAR, magFilter: FILTER_LINEAR,
            addressU: 1, addressV: 1, name: 'fx'
        });
        t.setSource(canvas);
        return t;
    }

    _material(additive) {
        const m = new ShaderMaterial({
            uniqueName: additive ? 'FxAdd' : 'FxNormal',
            vertexGLSL: VERT,
            fragmentGLSL: additive ? FRAG_ADD : FRAG_NORMAL,
            attributes: { aPosition: SEMANTIC_POSITION, aUv0: SEMANTIC_TEXCOORD0 }
        });
        m.blendType = additive ? BLEND_ADDITIVE : BLEND_NORMAL;
        m.depthWrite = false;
        m.depthTest = true;
        m.cull = 0;
        m.update();
        return m;
    }

    // A sheet is a 4x1 grid of frames; the decal and the tracer are single images.
    // The whole image goes straight to the GPU and each quad takes UVs into its own
    // frame. Slicing into a 2D canvas first was what turned every effect into a hard
    // black square: the alpha did not survive that intermediate canvas, so the shader
    // sampled alpha 1 across the quad and the sheet's black background came through.
    // No canvas, no copy, nothing re-encoded.
    _slice(key, img) {
        const n = (key === 'hole' || key === 'tracer') ? 1 : 4;
        this.frames[key] = [this._tex(img)];
        this.frameCount = this.frameCount || {};
        this.frameCount[key] = n;
        this.mats[key] = this._material(key === 'spark' || key === 'tracer');
    }

    _entity(name, mat) {
        const e = new Entity(name);
        e.addComponent('render', { meshInstances: [new MeshInstance(this.quad, mat)], castShadows: false, receiveShadows: false });
        e.enabled = false;
        this.app.root.addChild(e);
        return e;
    }

    // One mesh per kind, with every quad of that kind inside it. Before this each
    // puff and each hole was its own entity with its own material, which is 68 draw
    // calls for effects nobody looks at for more than a third of a second.
    _batch(name, count, mat) {
        const dev = this.app.graphicsDevice;
        const positions = new Float32Array(count * 12);
        const uvs = new Float32Array(count * 8);
        const normals = new Float32Array(count * 12);
        const indices = [];
        for (let q = 0; q < count; q++) {
            const v = q * 4;
            uvs[q * 8 + 0] = 0; uvs[q * 8 + 1] = 1;
            uvs[q * 8 + 2] = 1; uvs[q * 8 + 3] = 1;
            uvs[q * 8 + 4] = 1; uvs[q * 8 + 5] = 0;
            uvs[q * 8 + 6] = 0; uvs[q * 8 + 7] = 0;
            indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
        }
        const mesh = createMesh(dev, positions, { uvs: uvs, indices: indices, normals: normals });
        const uvArr = uvs;
        // a batch whose vertices are rewritten every frame cannot be frustum-culled
        // against the bounds it was born with (all zeros, at the origin): the whole
        // batch vanished. Give it bounds that always intersect.
        mesh.aabb = new BoundingBox(new Vec3(-1e4, -1e4, -1e4), new Vec3(1e4, 1e4, 1e4));
        const mi = new MeshInstance(mesh, mat);
        if ('cull' in mi) mi.cull = false;
        mi.castShadow = false;
        mi.receiveShadows = false;
        const e = new Entity(name);
        e.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false });
        this.app.root.addChild(e);
        return { mesh, mi, e, positions, uvs: uvArr, count };
    }

    _ensurePools() {
        if (this.batches) return;
        this.batches = {};
        this.puffs = [];
        for (const kind of KINDS) {
            if (!this.mats[kind]) continue;
            const b = this._batch('FxPuffs-' + kind, PUFF_POOL, this.mats[kind]);
            b.slots = [];
            for (let i = 0; i < PUFF_POOL; i++) {
                const s = { kind, batch: b, i, alive: false, age: 0, life: 0, size: 1, grow: 0, frame: -1, c: new Vec3() };
                b.slots.push(s);
                this.puffs.push(s);
            }
            this.batches[kind] = b;
        }
        if (this.mats.hole) {
            const mat = this._material(false);
            mat.setParameter('uMap', this.frames.hole[0]);
            mat.setParameter('uColor', [1, 1, 1, 0.95]);
            mat.update();
            const b = this._batch('FxDecals', DECAL_POOL, mat);
            b.slots = [];
            for (let i = 0; i < DECAL_POOL; i++) {
                const s = { batch: b, i, alive: false, age: 0, sc: 0.2 };
                b.slots.push(s);
                this.decals.push(s);
            }
            this.batches.hole = b;
        }
    }

    // write one quad into a batch: centre, two axes, half size
    _quad(b, i, cx, cy, cz, ax, ay, az, bx, by, bz, half) {
        const p = b.positions, o = i * 12;
        const h = half;
        p[o + 0] = cx - ax * h - bx * h; p[o + 1] = cy - ay * h - by * h; p[o + 2] = cz - az * h - bz * h;
        p[o + 3] = cx + ax * h - bx * h; p[o + 4] = cy + ay * h - by * h; p[o + 5] = cz + az * h - bz * h;
        p[o + 6] = cx + ax * h + bx * h; p[o + 7] = cy + ay * h + by * h; p[o + 8] = cz + az * h + bz * h;
        p[o + 9] = cx - ax * h + bx * h; p[o + 10] = cy - ay * h + by * h; p[o + 11] = cz - az * h + bz * h;
    }

    _hide(b, i) { const p = b.positions, o = i * 12; for (let k = 0; k < 12; k++) p[o + k] = 0; }

    // one frame of a 4x1 sheet into one slot's uvs
    _setUv(b, i, f, n) {
        if (!b.uvs) return;
        const u0 = f / n, u1 = (f + 1) / n, o = i * 8;
        b.uvs[o + 0] = u0; b.uvs[o + 1] = 1;
        b.uvs[o + 2] = u1; b.uvs[o + 3] = 1;
        b.uvs[o + 4] = u1; b.uvs[o + 5] = 0;
        b.uvs[o + 6] = u0; b.uvs[o + 7] = 0;
    }

    _flush(b) {
        b.mesh.setPositions(b.positions);
        if (b.uvs) b.mesh.setUvs(0, b.uvs, 2);   // channel 0, two components
        b.mesh.update(PRIMITIVE_TRIANGLES);
    }

    // A puff at a point on a surface: kind is dust, spark, soft or blood.
    puff(kind, pos, normal, scale) {
        if (!this.ready) return;
        this._ensurePools();
        const b = this.batches && this.batches[kind];
        if (!b) return;
        let s = null;
        for (let i = 0; i < b.slots.length; i++) if (!b.slots[i].alive) { s = b.slots[i]; break; }
        if (!s) return;
        s.alive = true;
        s.age = 0;
        s.frame = -1;
        s.life = kind === 'spark' ? 0.20 : 0.36;
        // dust is 1.4x: the new soft art reads about half the footprint the old hard
        // box had, so the quad grows to put the visible cloud back near that size
        // 1.33 m base for dust and soft: the new art's half-alpha core is about 1.6x
        // narrower than the old sheet and carries about a quarter of its alpha, so
        // 1.9x linear puts the footprint and the density back where they were
        // 0.85 base for dust and soft: the density comes from the sheet's own alpha,
        // not from the quad. 1.33 put an 88 px cloud on his screen for one bullet.
        // 0.67 base: the sheet now blooms, so its mid-life core is 0.69 of the quad
        // instead of a flat 0.55. 0.85 x 0.55/0.69 = 0.67 keeps the mid-life core at
        // 0.68 m and the cloud at the 60 px ceiling while it expands at birth and death.
        s.size = (scale || 1) * (kind === 'blood' ? 0.55 : (kind === 'dust' || kind === 'soft' ? 0.67 : 0.7));
        s.grow = kind === 'spark' ? 0.5 : 1.2;
        s.c.set(pos.x + normal.x * 0.04, pos.y + normal.y * 0.04, pos.z + normal.z * 0.04);
        const m = this.mats[kind];
        m.setParameter('uColor', [1, 1, 1, 1]);
        m.setParameter('uMap', this.frames[kind][0]);
        m.update();
        s.frame = 0;
        this._setUv(b, s.i, 0, this.frameCount[kind] || 1);
    }

    // A hole that stays. The pool is the cap: when it is full the oldest is
    // recycled, and nothing expires on its own.
    decal(pos, normal) {
        if (!this.ready || !this.mats.hole) return;
        this._ensurePools();
        const b = this.batches.hole;
        if (!b) return;
        let s = null;
        for (let i = 0; i < b.slots.length; i++) if (!b.slots[i].alive) { s = b.slots[i]; break; }
        if (!s) {
            let oldest = b.slots[0];
            for (let i = 1; i < b.slots.length; i++) if (b.slots[i].age > oldest.age) oldest = b.slots[i];
            s = oldest;
        }
        s.alive = true;
        s.age = 0;
        const sc = 0.17 + Math.random() * 0.05;
        // a basis on the surface: the quad lies in the plane of the wall
        let nx = normal.x, ny = normal.y, nz = normal.z;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        let rx = -nz, ry = 0, rz = nx;
        let rl = Math.hypot(rx, ry, rz);
        if (rl < 0.001) { rx = 1; ry = 0; rz = 0; rl = 1; }
        rx /= rl; rz /= rl;
        const ux = ny * rz - nz * ry, uy = nz * rx - nx * rz, uz = nx * ry - ny * rx;
        this._quad(b, s.i, pos.x + nx * 0.015, pos.y + ny * 0.015, pos.z + nz * 0.015, rx, ry, rz, ux, uy, uz, sc * 0.5);
        this._flush(b);
    }

    update(dt) {
        if (!this.ready || !this.batches) return;
        const cam = this.camera;
        const right = cam && cam.right ? cam.right : null;
        const up = cam && cam.up ? cam.up : null;
        for (const kind of KINDS) {
            const b = this.batches[kind];
            if (!b) continue;
            let dirty = false;
            for (let i = 0; i < b.slots.length; i++) {
                const p = b.slots[i];
                if (!p.alive) continue;
                p.age += dt;
                const k = p.age / p.life;
                if (k >= 1) { p.alive = false; this._hide(b, p.i); dirty = true; continue; }
                const n = this.frameCount[kind] || 1;
                const f = Math.min(n - 1, Math.floor(k * n));
                if (p.frame !== f) { p.frame = f; this._setUv(b, p.i, f, n); }
                const s = p.size * (1 + p.grow * k);
                const ax = right ? right.x : 1, ay = right ? right.y : 0, az = right ? right.z : 0;
                const bx = up ? up.x : 0, by = up ? up.y : 1, bz = up ? up.z : 0;
                this._quad(b, p.i, p.c.x, p.c.y, p.c.z, ax, ay, az, bx, by, bz, s * 0.5);
                dirty = true;
            }
            if (dirty) this._flush(b);
        }
        for (let i = 0; i < this.decals.length; i++) {
            const d = this.decals[i];
            if (d.alive) d.age += dt;
        }
    }
}
