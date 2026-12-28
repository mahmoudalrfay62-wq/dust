import { Entity, Vec3, Color, ShaderMaterial, MeshInstance, createMesh, Texture, PIXELFORMAT_RGBA8, FILTER_LINEAR, SEMANTIC_POSITION, SEMANTIC_TEXCOORD0, BLEND_ADDITIVE, BLEND_NORMAL } from 'playcanvas';
import { FX_B64 } from './fx-assets.mjs?v=179';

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

    // a sheet is a 4x1 grid of frames; the decal and the tracer are single images
    _slice(key, img) {
        const n = (key === 'hole' || key === 'tracer') ? 1 : 4;
        const cw = Math.floor(img.width / n), ch = img.height;
        const list = [];
        for (let i = 0; i < n; i++) {
            const c = document.createElement('canvas');
            c.width = cw; c.height = ch;
            c.getContext('2d').drawImage(img, i * cw, 0, cw, ch, 0, 0, cw, ch);
            list.push(this._tex(c));
        }
        this.frames[key] = list;
        this.mats[key] = this._material(key === 'spark' || key === 'tracer');
    }

    _entity(name, mat) {
        const e = new Entity(name);
        e.addComponent('render', { meshInstances: [new MeshInstance(this.quad, mat)], castShadows: false, receiveShadows: false });
        e.enabled = false;
        this.app.root.addChild(e);
        return e;
    }

    _ensurePools() {
        if (this.pools) return;
        this.pools = {};
        for (let k = 0; k < KINDS.length; k++) {
            const kind = KINDS[k];
            if (!this.mats[kind]) continue;
            const list = [];
            for (let i = 0; i < PUFF_POOL; i++) {
                list.push({ e: this._entity('FxPuff', this.mats[kind]), age: 0, life: 0, size: 1, grow: 0, frame: -1, alive: false });
            }
            this.pools[kind] = list;
            this.puffs = this.puffs.concat(list);
        }
    }

    // A puff at a point on a surface: kind is dust, spark, soft or blood.
    puff(kind, pos, normal, scale) {
        if (!this.ready) return;
        this._ensurePools();
        const list = this.pools && this.pools[kind];
        if (!list) return;
        let p = null;
        for (let i = 0; i < list.length; i++) if (!list[i].alive) { p = list[i]; break; }
        if (!p) return;
        p.alive = true;
        p.age = 0;
        p.kind = kind;
        p.frame = -1;
        p.life = kind === 'spark' ? 0.20 : 0.36;
        p.size = (scale || 1) * (kind === 'blood' ? 0.55 : 0.7);
        p.grow = kind === 'spark' ? 0.5 : 1.2;
        p.e.enabled = true;
        p.e.setPosition(pos.x + normal.x * 0.04, pos.y + normal.y * 0.04, pos.z + normal.z * 0.04);
        p.e.setLocalScale(p.size, p.size, p.size);
        const m = this.mats[kind];
        m.setParameter('uColor', [1, 1, 1, 1]);
        m.setParameter('uMap', this.frames[kind][0]);
        m.update();
    }

    decal(pos, normal) {
        if (!this.ready || !this.mats.hole) return;
        if (!this.decals.length) {
            for (let i = 0; i < DECAL_POOL; i++) {
                const mat = this._material(false);
                mat.setParameter('uMap', this.frames.hole[0]);
                mat.setParameter('uColor', [1, 1, 1, 0.95]);
                mat.update();
                this.decals.push({ e: this._entity('FxDecal', mat), mat, age: 0, life: 0, alive: false });
            }
        }
        let d = null;
        for (let i = 0; i < this.decals.length; i++) if (!this.decals[i].alive) { d = this.decals[i]; break; }
        if (!d) {
            let oldest = this.decals[0];
            for (let i = 1; i < this.decals.length; i++) if (this.decals[i].age > oldest.age) oldest = this.decals[i];
            d = oldest;
        }
        d.alive = true;
        d.age = 0;
        // a bullet hole does not expire. The pool is the cap: when it is full the
        // oldest hole is recycled. A hole that vanishes off a wall that is still on
        // screen is more noticeable than no hole at all.
        d.life = Infinity;
        d.e.enabled = true;
        const sc = 0.17 + Math.random() * 0.05;
        d.e.setLocalScale(sc, sc, sc);
        d.e.setPosition(pos.x + normal.x * 0.015, pos.y + normal.y * 0.015, pos.z + normal.z * 0.015);
        const to = this._v;
        to.set(pos.x + normal.x * 2, pos.y + normal.y * 2, pos.z + normal.z * 2);
        d.e.lookAt(to);
        d.mat.setParameter('uColor', [1, 1, 1, 0.95]);
        d.mat.update();
    }

    update(dt) {
        if (!this.ready) return;
        const cam = this.camera && this.camera.getPosition ? this.camera.getPosition() : null;
        for (let i = 0; i < this.puffs.length; i++) {
            const p = this.puffs[i];
            if (!p.alive) continue;
            p.age += dt;
            const k = p.age / p.life;
            if (k >= 1) { p.alive = false; p.e.enabled = false; continue; }
            const frames = this.frames[p.kind];
            const f = Math.min(frames.length - 1, Math.floor(k * frames.length));
            if (p.frame !== f) {
                p.frame = f;
                // one material per kind: advancing it advances every live puff of that
                // kind, which at four frames over a third of a second nobody can see
                const m = this.mats[p.kind];
                m.setParameter('uMap', frames[f]);
                m.update();
            }
            const s = p.size * (1 + p.grow * k);
            p.e.setLocalScale(s, s, s);
            if (cam) p.e.lookAt(cam);
        }
        for (let i = 0; i < this.decals.length; i++) {
            const d = this.decals[i];
            if (!d.alive) continue;
            d.age += dt;
        }
    }
}
