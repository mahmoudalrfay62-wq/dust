import { Script, Vec3, Vec2, Color, Entity, StandardMaterial, Texture, PIXELFORMAT_RGBA8, ADDRESS_REPEAT, FILTER_LINEAR_MIPMAP_LINEAR, FILTER_LINEAR } from 'playcanvas';
import { PlayerMovement } from './player-movement.mjs';
import { ASSET_SLOTS, loadSlots } from './asset-loader.mjs';
import { isTouchDevice, initTouchControls } from './touch.mjs';
import { Weapon } from './gun.mjs';

// Vertical slice bootstrap. Attach this one script to a single entity and it builds
// the whole test arena, the player rig, the weapon and the HUD at runtime:
//   World  -> lights, ground, walls, cover, targets
//   Player -> playerMovement (kinematic controller) + Camera -> weapon (viewmodel + hitscan)
// The arena hands its box colliders to the controller and its target boxes to the weapon.

export class Game extends Script {
    static scriptName = 'game';

    /** @attribute */
    arenaSize = 56;
    /** @attribute */
    targetCount = 8;
    /** @attribute */
    targetRespawn = 2.4;

    initialize() {
        this.colliders = [];
        this.solids = [];
        this.targets = [];
        this.score = 0;
        this.kills = 0;
        this.lastShotAt = 0;

        this.app.scene.ambientLight = new Color(0.28, 0.30, 0.34);
        this.app.scene.fog.type = 'linear';
        this.app.scene.fog.color = new Color(0.63, 0.69, 0.76);
        this.app.scene.fog.start = 90;
        this.app.scene.fog.end = 220;

        this.buildWorld();
        this.buildTargets();
        this.buildPlayer();
        this.buildHud();
        this.initTouch();
        this.applyAssetSlots();
    }

    initTouch() {
        if (!isTouchDevice()) return;
        this.touch = initTouchControls(this.mv, this.wp, this.app);
        if (this.hud && this.hud.hint) this.hud.hint.style.display = 'none';
        if (this.hud && this.hud.ammo) {
            this.hud.ammo.style.bottom = '172px';
            this.hud.ammo.style.right = '26px';
            this.hud.ammo.style.fontSize = '22px';
        }
    }

    // Drop a .glb into asset-loader.mjs and it lands here: viewmodel replaces the
    // procedural rifle, props become solid cover, targets replace the plates.
    applyAssetSlots() {
        loadSlots(this.app, ASSET_SLOTS, (kind, entity, opts) => {
            if (kind === 'viewmodel') {
                if (this.wp) this.wp.attachModel(entity);
            } else if (kind === 'prop' && opts) {
                const p = opts.position || [0, 0, 0];
                const s = opts.scale || 1;
                const sx = Array.isArray(s) ? s[0] : s, sy = Array.isArray(s) ? s[1] : s, sz = Array.isArray(s) ? s[2] : s;
                const b = {
                    min: new Vec3(p[0] - sx / 2, p[1] - sy / 2, p[2] - sz / 2),
                    max: new Vec3(p[0] + sx / 2, p[1] + sy / 2, p[2] + sz / 2)
                };
                this.solids.push(b); this.colliders.push(b);
            } else if (kind === 'targets') {
                for (const t of this.targets) {
                    if (t.entity.render) t.entity.render.enabled = false;
                    const m = entity.clone();
                    m.setPosition(t.entity.getPosition());
                    this.world.addChild(m);
                    t.model = m;
                }
            }
        });
    }

    // ------------------------------------------------------------- helpers
    mat(color, opts) {
        const m = new StandardMaterial();
        m.diffuse = color;
        m.useMetalness = true;
        m.metalness = (opts && opts.metalness) !== undefined ? opts.metalness : 0.15;
        m.gloss = (opts && opts.gloss) !== undefined ? opts.gloss : 0.35;
        if (opts && opts.map) { m.diffuseMap = opts.map; m.diffuseMapTiling = new Vec2(opts.tile || 1, opts.tile || 1); }
        if (opts && opts.emissive) { m.emissive = opts.emissive; m.emissiveIntensity = opts.emissiveIntensity || 1; }
        return m;
    }

    box(parent, name, pos, scale, material, opts) {
        const e = new Entity(name);
        e.addComponent('render', { type: 'box', material, castShadows: false, receiveShadows: false });
        e.setPosition(pos[0], pos[1], pos[2]);
        e.setLocalScale(scale[0], scale[1], scale[2]);
        if (opts && opts.rotY) e.setEulerAngles(0, opts.rotY, 0);
        parent.addChild(e);
        const b = {
            min: new Vec3(pos[0] - scale[0] / 2, pos[1] - scale[1] / 2, pos[2] - scale[2] / 2),
            max: new Vec3(pos[0] + scale[0] / 2, pos[1] + scale[1] / 2, pos[2] + scale[2] / 2)
        };
        if (opts && opts.solid !== false) { this.solids.push(b); this.colliders.push(b); }
        return { entity: e, box: b };
    }

    concreteTexture() {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#6f7378';
        ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < 2600; i++) {
            const g = 90 + Math.random() * 70;
            ctx.fillStyle = `rgba(${g},${g},${g + 4},${0.06 + Math.random() * 0.12})`;
            const r = 1 + Math.random() * 3;
            ctx.fillRect(Math.random() * size, Math.random() * size, r, r);
        }
        ctx.strokeStyle = 'rgba(40,44,48,0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, size - 2, size - 2);
        const tex = new Texture(this.app.graphicsDevice, {
            width: size, height: size, format: PIXELFORMAT_RGBA8,
            mipmaps: true, minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR,
            addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT, name: 'concrete'
        });
        tex.setSource(canvas);
        return tex;
    }

    // ------------------------------------------------------------- world
    buildWorld() {
        const world = new Entity('World');
        this.app.root.addChild(world);
        this.world = world;

        const sun = new Entity('Sun');
        sun.addComponent('light', { type: 'directional', color: new Color(1.0, 0.96, 0.88), intensity: 1.35, castShadows: false });
        sun.setEulerAngles(48, 34, 0);
        world.addChild(sun);

        const fill = new Entity('Fill');
        fill.addComponent('light', { type: 'directional', color: new Color(0.55, 0.66, 0.85), intensity: 0.45, castShadows: false });
        fill.setEulerAngles(-30, -140, 0);
        world.addChild(fill);

        const tex = this.concreteTexture();
        const groundMat = this.mat(new Color(0.82, 0.84, 0.86), { map: tex, tile: this.arenaSize / 2.2, metalness: 0.05, gloss: 0.2 });
        const ground = new Entity('Ground');
        ground.addComponent('render', { type: 'box', material: groundMat, castShadows: false, receiveShadows: false });
        ground.setPosition(0, -0.5, 0);
        ground.setLocalScale(this.arenaSize, 1, this.arenaSize);
        world.addChild(ground);
        this.solids.push({ min: new Vec3(-this.arenaSize / 2, -1, -this.arenaSize / 2), max: new Vec3(this.arenaSize / 2, 0, this.arenaSize / 2) });

        const wallMat = this.mat(new Color(0.42, 0.45, 0.48), { metalness: 0.1, gloss: 0.25 });
        const accentMat = this.mat(new Color(0.72, 0.38, 0.12), { metalness: 0.2, gloss: 0.4 });
        const h = this.arenaSize / 2;
        const wallH = 5;
        this.box(world, 'WallN', [0, wallH / 2, -h], [this.arenaSize, wallH, 1.2], wallMat);
        this.box(world, 'WallS', [0, wallH / 2, h], [this.arenaSize, wallH, 1.2], wallMat);
        this.box(world, 'WallE', [h, wallH / 2, 0], [1.2, wallH, this.arenaSize], wallMat);
        this.box(world, 'WallW', [-h, wallH / 2, 0], [1.2, wallH, this.arenaSize], wallMat);

        // a lit back wall so the arena reads in screenshots
        const backdrop = this.box(world, 'Backdrop', [0, 3.2, -h + 0.9], [this.arenaSize - 3, 6, 0.2], this.mat(new Color(0.20, 0.23, 0.27)), { solid: false });
        backdrop.entity.render.material.emissive = new Color(0.05, 0.06, 0.08);

        // cover: crates, barriers, pillars. Deliberately arranged so a slide has room.
        const crateMat = this.mat(new Color(0.30, 0.33, 0.30), { metalness: 0.05, gloss: 0.3 });
        const crates = [
            [-9, 0.9, -12, 1.8], [-9, 2.7, -12, 1.8],
            [11, 0.9, -14, 1.8], [11, 0.9, -10.5, 1.8],
            [-16, 1.0, 4, 2.0], [16, 1.0, 2, 2.0],
            [-7, 1.1, -19, 2.2], [-10.5, 1.1, -19, 2.2],
            [6, 1.1, 8, 2.2], [-7, 1.1, 9, 2.2],
            [20, 1.1, -4, 2.2], [-20, 1.1, -2, 2.2]
        ];
        for (let i = 0; i < crates.length; i++) {
            const c = crates[i];
            this.box(world, 'Crate' + i, [c[0], c[1], c[2]], [c[3], c[3], c[3]], crateMat, { rotY: (i % 3) * 12 });
        }

        const pillarMat = this.mat(new Color(0.52, 0.53, 0.55), { metalness: 0.2, gloss: 0.45 });
        for (const p of [[-24, -24], [24, -24], [-24, 22], [24, 22]]) {
            this.box(world, 'Pillar', [p[0], 4, p[1]], [2.4, 8, 2.4], pillarMat);
        }

        // low barriers: the thing you slide behind
        const barrierMat = this.mat(new Color(0.55, 0.57, 0.50), { metalness: 0.1, gloss: 0.3 });
        for (const b of [[-11, 0.6, 1, 6, 1.2, 1.0], [11, 0.6, -7, 5, 1.2, 1.0], [-18, 0.6, -6, 1.0, 1.2, 8], [18, 0.6, -14, 1.0, 1.2, 6]]) {
            this.box(world, 'Barrier', [b[0], b[1], b[2]], [b[3], b[4], b[5]], barrierMat);
        }

        // painted start line so movement is legible in a still
        this.box(world, 'StartLine', [0, 0.02, 6], [10, 0.04, 0.35], accentMat, { solid: false });
    }

    // ------------------------------------------------------------- targets
    buildTargets() {
        const world = this.world;
        const plateMat = this.mat(new Color(0.62, 0.16, 0.14), { metalness: 0.25, gloss: 0.55 });
        const pedestalMat = this.mat(new Color(0.25, 0.27, 0.29), { metalness: 0.3, gloss: 0.4 });
        const spots = [
            [-6, -24], [2, -24], [10, -24],
            [-18, -8], [18, -8],
            [-10, 12], [10, 12], [0, 16]
        ];
        for (let i = 0; i < Math.min(this.targetCount, spots.length); i++) {
            const s = spots[i];
            const ped = this.box(world, 'Pedestal' + i, [s[0], 0.5, s[1]], [0.9, 1.0, 0.9], pedestalMat);
            const plate = new Entity('Target' + i);
            plate.addComponent('render', { type: 'box', material: plateMat.clone(), castShadows: false });
            plate.setPosition(s[0], 1.75, s[1]);
            plate.setLocalScale(1.1, 1.5, 0.35);
            world.addChild(plate);
            const box = {
                min: new Vec3(s[0] - 0.55, 1.0, s[1] - 0.18),
                max: new Vec3(s[0] + 0.55, 2.5, s[1] + 0.18)
            };
            const t = {
                entity: plate, box, hp: 100, dead: false, flash: 0,
                baseColor: new Color(0.62, 0.16, 0.14), home: plate.getPosition().clone(),
                onDeath: null
            };
            t.onDeath = () => {
                t.dead = true;
                t.entity.enabled = false;
                this.kills++;
                this.score += 100;
                this.updateHud();
                setTimeout(() => {
                    t.hp = 100; t.dead = false; t.entity.enabled = true;
                    t.entity.render.material.diffuse = t.baseColor.clone();
                }, this.targetRespawn * 1000);
            };
            this.targets.push(t);
            void ped;
        }
    }

    // ------------------------------------------------------------- player
    buildPlayer() {
        const player = new Entity('Player');
        player.setPosition(0, 0, 17);
        this.app.root.addChild(player);
        this.player = player;

        const camera = new Entity('Camera');
        camera.addComponent('camera', {
            clearColor: new Color(0.62, 0.70, 0.80),
            fov: 78,
            nearClip: 0.05,
            farClip: 260
        });
        camera.setLocalPosition(0, 1.68, 0);
        player.addChild(camera);
        this.camera = camera;

        player.addComponent('script');
        this.mv = player.script.create(PlayerMovement);
        this.mv.setCamera(camera);
        this.mv.setColliders(this.colliders);

        camera.addComponent('script');
        this.wp = camera.script.create(Weapon);
        this.wp.setMovement(this.mv);
        this.wp.setWorld(this.targets, this.solids);
        this.wp.onShot = () => { this.lastShotAt = performance.now(); this.updateHud(); };

        // invisible body so the shadow/position reads; kept out of the way
        void this.colliders.length;
    }

    // ------------------------------------------------------------- hud
    buildHud() {
        const wrap = document.createElement('div');
        wrap.id = 'fps-hud';
        wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#e8eef5;z-index:50;';
        wrap.innerHTML = `
          <div id="hud-top" style="position:absolute;top:14px;left:16px;font-size:12px;line-height:1.5;text-shadow:0 1px 3px rgba(0,0,0,.8);">
            <div id="hud-score" style="font-size:18px;letter-spacing:.08em;">SCORE 0</div>
            <div id="hud-state" style="opacity:.85;">idle</div>
            <div id="hud-speed" style="opacity:.85;">0.0 m/s</div>
          </div>
          <div id="hud-ammo" style="position:absolute;right:18px;bottom:16px;font-size:26px;letter-spacing:.06em;text-shadow:0 1px 3px rgba(0,0,0,.8);">30 / 30</div>
          <div style="position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1.5px 0 0 -1.5px;background:#eaf2ff;border-radius:50%;box-shadow:0 0 4px rgba(0,0,0,.9);"></div>
          <div id="hud-hint" style="position:absolute;left:50%;bottom:70px;transform:translateX(-50%);font-size:13px;opacity:.9;text-shadow:0 1px 3px rgba(0,0,0,.8);">click to lock mouse &nbsp;|&nbsp; WASD move &nbsp; SHIFT sprint &nbsp; C slide &nbsp; SPACE jump &nbsp; RMB aim</div>
        `;
        document.body.appendChild(wrap);
        this.hud = {
            score: wrap.querySelector('#hud-score'),
            state: wrap.querySelector('#hud-state'),
            speed: wrap.querySelector('#hud-speed'),
            ammo: wrap.querySelector('#hud-ammo'),
            hint: wrap.querySelector('#hud-hint')
        };
        this._hudTick = 0;
        this.updateHud();
    }

    updateHud() {
        if (!this.hud) return;
        this.hud.score.textContent = 'SCORE ' + this.score;
        const w = this.wp;
        if (w) this.hud.ammo.textContent = w.ammo + ' / ' + w.magazine;
    }

    update(dt) {
        const mv = this.mv;
        if (!mv) return;
        this._hudTick += dt;
        if (this._hudTick > 0.08) {
            this._hudTick = 0;
            const label = mv.slideT > 0 ? 'SLIDE ' + mv.slideT.toFixed(2) + 's' : (mv.state || 'idle');
            if (this.hud.state) this.hud.state.textContent = label + (mv.ads ? '  |  ADS' : '');
            if (this.hud.speed) this.hud.speed.textContent = mv.speed.toFixed(1) + ' m/s';
            if (this.hud.hint) this.hud.hint.style.opacity = document.pointerLockElement ? '0' : '0.9';
        }
        // target hit flash
        for (let i = 0; i < this.targets.length; i++) {
            const t = this.targets[i];
            if (t.flash > 0) {
                t.flash -= dt;
                const m = t.entity.render && t.entity.render.material;
                if (m) {
                    const k = Math.max(0, t.flash / 0.12);
                    m.emissive = new Color(1 * k, 0.85 * k, 0.6 * k);
                    m.emissiveIntensity = 1.5;
                }
            } else if (t.entity.render && t.entity.render.material && t.entity.render.material.emissive) {
                t.entity.render.material.emissive = new Color(0, 0, 0);
            }
        }
    }
}
