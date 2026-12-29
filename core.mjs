import { Script, Vec3, Vec2, Mat4, Quat, Color, Entity, Layer, StandardMaterial, Texture, MeshInstance, createMesh, PRIMITIVE_TRIANGLES, SEMANTIC_POSITION, SEMANTIC_TEXCOORD0, PIXELFORMAT_RGBA8, ADDRESS_REPEAT, FILTER_LINEAR_MIPMAP_LINEAR, FILTER_LINEAR, TONEMAP_ACES, CULLFACE_FRONT, CULLFACE_NONE, BLEND_ADDITIVE, BLEND_NORMAL } from 'playcanvas';
import { PlayerMovement } from './player-movement.mjs';
import { ASSET_SLOTS, loadSlots, loadModel } from './asset-loader.mjs';
import { isTouchDevice, initTouchControls } from './touch.mjs';
import { VoxelWorld } from './voxel.mjs';
import { Weapon } from './gun.mjs';
import { Fx } from './fx.mjs?v=249';
import { applyDustSky } from './dust-sky.mjs?v=28';

// contact-shadow sprite: a real PNG with a 256-step alpha ramp, not a canvas gradient
const SHADOW_B64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAJ0klEQVR42u1c23LqOBBsyTKXkOz+/0funmtIANvaF6mq04yMkxiOyWqqVBAghurW3EcGqlSpUqVKlSpVqlSpUqVKlSpVqlSpchNxC/stnn5TlFUJuPLvaAAE+U2DrFgJuB74LYBV+tslsAcAPYAuPfZfjYSwgN/gE/jrtLwQ0AE4pYWvRkJYwO4PaedvAGyTNmQC8u4/0uun9FqsBHxeGiJgnUgISQtYA1p6PWtIl96vBMzgeFsioTW04JjeD2k1AA5JG/p7JqD5g9+d7f4WwAOARwC79JzXJn1uRZrQkLPGO0PVTLwXjfpfaUAjBOzSekp/Z03wZIaOAF4APAP4ndYzgL1ow1AAPecZDREIMnW6viwBjTjdhwT+o2jBin5fNkOvCfiH9L9ZO/bpPXbQkYDP4Adammtkh3/TkPfWBHDIaRHwlNYuvRdIC05ppz8TSRsKX18KfoF3fksEsI/pKdQ9JbIdJX/DVyBAwdednwn4Kz1mLch+qksA74WATORz0oKj7F4vBLR0zUHAP6Tl6Tq9kHGXBHiKcnjX7wwS/krrMX0+EFintNN3ZIIyAb/Te0cyQ46cbiNOXPOMg0RgmXRHGjU7CbcgICdbJZv/OKIFmwRKNhdd2uVbMT/Zke8NAlgDAkVAA/mWQyJPa1Gn9FkmYlYnHW5oelZi+7dCxBPt/r/Ta5yY5R25JQfNecQ6kXugHcshZ5AQtiez80LX5OiIyYji3OM9EFBKtjYU5ysJj2SaOBwFgRbIrOTrZ0d8Irvtjc8xmTmyeqbv4SIgA88h6t0QwI6vFT+wlYSLkzA2MQxaJDvNiVSbPp8JiPSekpXBOyXw91L+6KkAOEiY2pP5WrwJ4sjDMj8PhbWhnc9gZ+CaAgHrZE46+f5Azz0502MCv5XXOwpFe8kPmvSZ2UgIN7D9mYCVEf8/FHa9Bb4zygdKAJufxiCLY/9XIyTliOhAwGuC5uYyQ+GK4Kvdt8DfGeCvaNeyQ1S/4sTMrKlCqruf60YZ6NUI+K+UU3CC1sn1FkuAOt737P4gthoSUloFtUA2Oxq7nyOZnsxJCfwt5RR5tek7mjkLeOGKtj8YJsgiYCsFOHW6Ueo23jBzub4UJxTdeorrYwH8vPLrWRNaIq9bMgEcd69EC9gJM/gackbD9HgiwVG00xjfXypZ9xQp9eRwMwEPYoLUDKkpiksiwEnsP1Z+YA1YG3Z/MK4NChc1UfKFpVMWjnKKVjTzIKCz4x0kGetJo+KSNMCJGdKdz2sjjRZfAF+Bj0ZmqpvAWkwI/7YjmRyNegYD/Cik9EsiYIyEtdRwVhPsvnXt0sDWFCLydwTRgI6iqF6W1bDphIRhSRqgjjCIU26lNuMNE1G69mBESJioARw+tgnAlbHjORvu8HY0pqPS+BHjnbg/qgHOqEY2RoRi9XXdB8B37yChERIGo+zQkT/IDvpAZetWNtCHHPKt+gGWGYARIuICAWPmZwrwnKdAbPsgNv1E0dAL1Zp0OGDRBLhCGcEbmuEM4BW0sUjHAtsVrgvDRLZkjtbGWgn44cJvX1RDxk0kwxXMCaSg1owQ4i4AbwUKY76KAQ+GKf0w+NckwAoVUUisvJHeW4/6WQ97vsfSgikBgy9oD2CPzGOptSAFXsfLB8PhevotJQD8heUKREzRTqtUoVMS1t8aii7OBEWDGH3djwA3xXS5D5gfCOga+RykKpod8StFQ0zCogiYEoeXHLEfiZoUcPfJ3c87XutBeQKP154eMxmsBYsgoBT7l1aQ52Ma4I3nY69NAT+bmgPejj3+AvCT1q+08jjkC2nCp6a0r0GAl4hC+wK6rIHbKfWcS69f8lHclM+7OwP/ndaPtDIR1jzqIopx7Exz+Kax9EYWk+AnAu0m+IpL4PNICoP/A8A3AP/S+kZEZC14mWP3z02ANuE3KHfAHoSEcAF4X0ispoabSoKanQz+dyLgn/Q8E/CTwH/FTKd0wpXAH+v/ciNmhbfjgH7E5uMDYFtijbszAbz7vwv4e9r5i5oLanA+dMXDVk84Hz/fGI0YPwL+XGKNJLLz1fWbIp8jZj6fFmYCXw9b8KAtg/+I89mfZoSAayWJGn7m0HNP60Vi/9nBn4MAj/OjRjtj1z/i7fTDSkq5Gs/fQnQK7ihJGK8TrnQo8DME8BFTnXrmvu+WqolautX5S4fzEZQ5gB5gH0WyMuET7Cb8VQ5phBlMz9RJN4+3na+e6vLeIGAwCmSlEgcKxbFo1J/6C5/jluTVjyuFT5iesYa72ngnwOe2Xo6eojRcHN52wKYQUCKiNM2AQsRVIg9LIcCJ493I40qca5TQ74i3TXht6w2FXGAq6HGkMgupXrpCWcTjfKJuMQR42GOHOuHgJNo40PvsA1qct/asRwvkOJGQKI5Xz5Bp6URP5WMpBOiBixbnbToefOJ6C4SYjv6XSXAjDRi8kwjrsR/RAu2CfbrjdQ0CLFCiOC8u73qxvXmkY22QF0YKeto1iyNmJk6oA50KDnaObPuqBKhdtuLpV5wfeuAmx1p2v9Vz1ZM1SoKDPdFgTcppFsxdLSbBInExJsiaLtOaujPi/BMBaJWhtWxtnSvQQxt6UycloFQh1UrokTLc3rjGIjUARjp/MEK3vMvaAthBoo/WKGNvKc9Yi68A7DnNWGgO6abhYSudcBtQHvr6oxpgga83V+ok6tEJMh3rsEbZNbmzShhuJLtlAhrj8z1VQ5kEng+9yT3q3kOAVcgq1VQOsOc/S+e9eIhXzxFrSUPvJxRxfoDaOqjhDT/wSoU3rfss8mYd1hnaXFI4ih3X46G+4E8YJCZgR+DwrQk0yVMtgGTTOgDMJvJAVdCXgjmKS9KAwdCE0u0ALFOjZ76A85tp5N3P5uFAZexVAdDBuD7nLZYf4IPae/q+m2nBRzSA03ln2FsrgXIGAZajDCifUMyHKPQUpVWz0SxXCevFDHHtnyOjq0dFHylFjM3l9xjv61oaoGaox/nplMEIaZtCwW0qAYPkLQcD+MWFoVOcNIgIK7OMxuusNQPsmf1sMtYFDSidmGETpD5Dk0fL/sd7IWCqpowleR7nR4P0vj7Wgb6xscfGcNq94Qus7tdwzwR8RHuGQmTDBGguAIwf2GikAjsYDRom4aaZ8VIIYOlhtw078QHeKFOXCOCbNGm4ah1JmmXy+V4JyMCcRBtylqo9B4fx40qcCVu3pdTrn27pB5ZKQJbOyDtaXL5fg5VjOHHwMMJYDk87fOL041chAJJ15506tVulY+uqAapB1hnhqzphh/sRX6gpTY2uID5F50pjIUwdKgE2qJhIgO70OFJqtrpsVapUqVKlSpUqVapUqVKlSpUqVapUqVKlyr3Lf9749Hiuc9cyAAAAAElFTkSuQmCC';

// One cadence for every pair of legs in the game. A full cycle is 2*pi radians of
// phase, so this is 1.50 m of ground per step at any speed: the reference strip
// shows 1.3 to 1.6 m steps at four steps a second. The player used 2.5 and the bots
// used 4.4, which put the bots' legs at 11.8 steps a second - three times the
// reference - and that is the scurry he complained about.
const WALK_RAD_PER_M = 2.1;
// ONE set of walk numbers, used by the player's body and by the bots. They used to be
// duplicated: the bots bobbed 0.045 m and swung the thigh 30, the knee 40 and the arm
// 14, while the player bobbed 0.126 and swung 34, 95 and 26. The enemies are the bodies
// he looks at all match, so they glided while his own body bounced. Two places for one
// value always drift; this is the same fault as the two opacity controls.
const WALK_THIGH_SWING = 34;   // degrees, front to back
const WALK_KNEE_BEND = 95;     // degrees, trailing heel toward the seat
const WALK_ARM_SWING_L = 26;   // degrees, the free arm
const WALK_ARM_SWING_R = 8;    // degrees, the arm carrying the rifle
const WALK_BOB = 0.126;        // metres, 7 percent of a 1.8 m body
const WALK_SHOULDER_ROLL = 2.6; // degrees, the sway that stops a walk reading as a glide
// The kneel, measured on the rig rather than guessed: right knee down with the shin
// folded back, left foot planted with the shin 5.9 degrees off vertical, rear knee on
// the floor and the front foot at zero. The rear foot is lifted out of the ground by
// 2 degrees of extra calf bend so the boot does not clip through the snow.
const KNEEL_THIGH_R = 14;    // local Y, knee back and down
const KNEEL_CALF_R = 87;     // local Z, shin folded under the seat
const KNEEL_FOOT_R = 14;     // local Y, boot flat
const KNEEL_THIGH_L = -105;  // local Y, thigh forward so the hip sits over the front foot
const KNEEL_CALF_L = 90;     // local Z, front shin vertical
const KNEEL_DROP = 0.529;    // metres the body root sinks, derived from the front foot

// Vertical slice bootstrap. Attach this one script to a single entity and it builds
// the world, the player rig, the weapon and the HUD at runtime.
//
// If ASSET_SLOTS.map has a url, the real map replaces the blockout: it is loaded,
// its mesh bounds become solid cover for the player and for bullets, the floor
// height comes from its own bounds, and the spawn is chosen on clear ground.
// Without a map the blockout arena below is built instead.

export class Game extends Script {
    static scriptName = 'game';

    /** @attribute */
    arenaSize = 56;
    /** @attribute */
    targetCount = 8;
    /** @attribute */
    targetRespawn = 2.4;

    // ?fps=1 puts a frame-time overlay on screen. It exists so a number can come
    // from the phone he is actually holding instead of from a headless renderer.
    _initFpsOverlay() {
        let on = false;
        try { on = new URLSearchParams(location.search).get('fps') === '1'; } catch (e) { on = false; }
        if (!on) return;
        const d = document.createElement('div');
        d.id = 'dust-fps';
        // bottom-left is the joystick and the health bar, top-left is the score and
        // the killfeed, top-right the minimap: this sits in the clear band down the
        // left edge, below the score block and above the stick
        d.style.cssText = 'position:fixed;left:10px;top:116px;z-index:9999;pointer-events:none;' +
            'font:600 15px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;color:#eaf3fa;' +
            'text-shadow:0 1px 3px rgba(0,0,0,.95);background:rgba(8,12,16,.55);' +
            'padding:6px 9px;border-radius:6px;white-space:pre;letter-spacing:.02em;';
        d.textContent = 'fps --\nframe -- ms\ndraw --';
        document.body.appendChild(d);
        this._fpsEl = d;
        this._fpsLast = 0;
        this._fpsFrames = [];
        this._fpsT = 0;
        this._fpsStats = null;
        // count the draw calls at the device itself. app.stats.drawCalls resets on
        // its own schedule, so reading it from a timer gives 0 as often as a number.
        this._fpsDraws = 0;
        this._fpsLastDraws = null;
        try {
            const dev = this.app.graphicsDevice;
            const self = this;
            for (const m of ['draw', 'drawIndexed', 'drawInstanced', 'drawIndexedInstanced']) {
                if (typeof dev[m] !== 'function') continue;
                const orig = dev[m].bind(dev);
                dev[m] = function () { self._fpsDraws++; return orig.apply(null, arguments); };
            }
            this._fpsDrawHist = [];
            this.app.on('postrender', () => {
                // a complete frame only: the counter is reset here, so a read from a
                // timer can catch a half-drawn frame and show a nonsense number
                self._fpsDrawHist.push(self._fpsDraws);
                if (self._fpsDrawHist.length > 10) self._fpsDrawHist.shift();
                // median of the frames that actually drew something: a throttled or
                // half-drawn frame must not drag the number the player reads
                // the PEAK of the last ten complete frames. A median still dropped to a
                // single throttled frame's number; the peak never understates the cost,
                // which is what this number is for.
                let peak = 0;
                for (const v of self._fpsDrawHist) if (v > peak) peak = v;
                self._fpsLastDraws = peak;
                self._fpsDraws = 0;
            });
        } catch (e) { }
        // the counters are reset at the start of a frame, so the split has to be
        // read at the END of the frame that produced it
        try {
            this.app.on('postrender', () => {
                const dc = this.app.stats && this.app.stats.drawCalls;
                if (!dc) return;
                this._fpsStats = {
                    total: dc.total, forward: dc.forward, depth: dc.depth, shadow: dc.shadow,
                    immediate: dc.immediate, misc: dc.misc
                };
            });
        } catch (e) { }
    }

    _updateFpsOverlay() {
        if (!this._fpsTried) { this._fpsTried = true; this._initFpsOverlay(); }
        const el = this._fpsEl;
        if (!el) return;
        // out of the way of the settings panel, which is full screen
        if (el.style.display !== (this._menuOpen ? 'none' : 'block')) el.style.display = this._menuOpen ? 'none' : 'block';
        const now = performance.now();
        if (this._fpsLast) {
            const dt = now - this._fpsLast;
            this._fpsFrames.push(dt);
            if (this._fpsFrames.length > 40) this._fpsFrames.shift();
        }
        this._fpsLast = now;
        // four times a second is enough to read and cheap enough not to be the
        // thing it is measuring
        if (now - this._fpsT < 250) return;
        this._fpsT = now;
        const f = this._fpsFrames;
        const avg = f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0;
        const fps = avg > 0 ? 1000 / avg : 0;
        let total = this._fpsLastDraws;
        if (total == null) { try { total = this.app.stats.drawCalls.total; } catch (e) { total = null; } }
        // this engine build never fills the forward/depth/shadow counters, so the
        // split is counted from the layers themselves: the world layer is drawn
        // twice (forward pass plus the depth/shadow pass), which is where the big
        // half of the calls comes from
        let split = '';
        try {
            const parts = [];
            for (const l of this.app.scene.layers.layerList) {
                const n = l.meshInstances ? l.meshInstances.length : 0;
                if (n) parts.push(l.name.toLowerCase() + ' ' + n);
            }
            if (parts.length) split = '\ninst ' + parts.join(' / ');
        } catch (e) { }
        const scale = Math.round((this._resScale || 1) * 100);
        el.textContent = 'fps ' + fps.toFixed(0) + '\nframe ' + avg.toFixed(1) + ' ms' +
            '\ndraw ' + (total == null ? '--' : total) + '\nscale ' + scale + '%' + split;
    }

    initialize() {
        // ?slowdeath=1 runs the death clock at a tenth speed so the fall can be
        // looked at frame by frame; __dustDeathClock pins it to one value
        this.deathClockScale = /[?&]slowdeath=1/.test(location.search) ? 0.1 : 1;
        this.colliders = [];
        this.solids = [];
        this.targets = [];
        this._nades = [];
        this._nadeCd = 0;
        this.nadeCount = 2;
        this.score = 0;
        // health starts full and is the only health there is: the HUD used to read
        // a property on the movement script that never existed
        this.health = 100;
        // his record: deaths and the best score he has reached, for the profile card
        this.deaths = 0;
        this.bestScore = 0;
        // paused: the match stops simulating while the phone is upright behind the
        // turn gate. Nothing is torn down, the state he returns to is the one he left.
        this.paused = false;
        this._pausedAt = 0;
        this.kills = 0;
        this.lastShotAt = 0;
        this.groundY = 0;
        this.mapSlot = ASSET_SLOTS.map || null;
        this.usingMap = !!(this.mapSlot && this.mapSlot.url);

        this.app.scene.ambientLight = new Color(0.34, 0.37, 0.42);
        this.app.scene.fog.type = 'linear';
        // The map is about 115 m across, so 120 to 420 meant nothing in it was ever
        // fogged and the mountains at the back read as sharp as the wall beside you.
        // 30 to 160 puts the far half of the compound in haze and makes the range
        // recede, which is the difference between a place and a model on a table.
        this.app.scene.fog.color = new Color(0.42, 0.45, 0.55);
        this.app.scene.fog.start = 30;
        this.app.scene.fog.end = 160;

        this.world = new Entity('World');
        this.app.root.addChild(this.world);

        this.buildLights();
        if (!this.usingMap) this.buildBlockout();
        this.buildTargets();
        this.buildPlayer();
        this.buildHud();
        this.initTouch();
        this.applyAssetSlots();
        if (this.usingMap) this.loadMap();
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

    // ------------------------------------------------------ character pose
    // A bind-pose soldier reads as a statue. These are fixed rotations on the
    // shoulder and elbow bones: arms down, slight bend, so the silhouette is a
    // man standing with a rifle rather than a man with his arms out.
    poseCharacter(entity) {
        const bones = {};
        const index = (e) => { bones[e.name] = e; e.children.forEach(index); };
        index(entity);
        const bone = (re) => bones[Object.keys(bones).find((n) => re.test(n))];
        const set = (re, x, y, z) => { const b = bone(re); if (b) b.setLocalEulerAngles(x, y, z); };
        // tested on the live rig: Z on the upper arm swings it down against the
        // torso, X on the forearm is the elbow hinge (Z and Y send the arm out)
        // Z on the upper arm is the only axis that brings the arm in against the
        // torso: -60 hangs it down, anything toward 0 splays it out sideways, so
        // this stays at -60 and the carry height comes from the elbow bend
        set(/Bip01_R_UpperArm/, 0, 0, -60);
        set(/Bip01_R_Forearm/, 90, 0, 0);
        // left hand up on the foregrip: the arm comes forward and across with
        // the elbow bent, so he reads as carrying the rifle two-handed at
        // low-ready instead of dangling it one-handed at his side
        set(/Bip01_L_UpperArm/, 0, 0, -58);
        set(/Bip01_L_Forearm/, 22, 0, 0);
        this.charBones = bones;
        this.handBone = bone(/Anim_Attachment_RH_012$/);
    }

    // ------------------------------------------------------- held weapon
    // Third person needs a rifle in his hands. The Fennec rig is parented to the
    // right hand attachment bone. Two facts about the rig were measured on the
    // live model rather than guessed: the barrel runs along the rig's own +Y,
    // and the grip sits at (-2.47, -17.33, -12.36) in the rig's own units
    // (0.0254 m each, so 0.06 m left, 0.44 m back, 0.31 m below its origin).
    // Mounting the rig's origin at the bone is what left the rifle floating
    // beside the hand with its muzzle in the floor.
    mountHeldWeapon() {
        if (this.heldWeapon || !this.handBone || !this.viewmodelEntity || !this.character) return;
        this.heldWeapon = this.makeHeldWeapon(this.character, this.handBone);
        try {
            const bones = {}; const index = (e) => { bones[e.name] = e; e.children.forEach(index); }; index(this.character);
            const chestKey = Object.keys(bones).find((n) => /Bip01_Spine2|Bip01_Spine1/.test(n));
            if (chestKey) this.chestWeapon = this.makeChestWeapon(this.character, bones[chestKey]);
            // REVERTED: the chest mount never rendered correctly on this rig - three
            // attempts, all of which passed the numeric checks and failed the eye. The
            // hand mount is the carry, low and all, until someone builds it properly.
        } catch (e) { }
    }

    // The rifle carried ACROSS THE CHEST, parented to the spine rather than the hand.
    // The hand bone is where the hand is: with the arm hanging at his side, no mount
    // offset on the hand can put a rifle across his chest, because the mount controls
    // orientation and the hand controls position. Parenting to the spine fixes the
    // position on the body, which is the part that has to be right at the distance he
    // sees another player, and the arms are then posed roughly toward it.
    // The rifle carried across the chest, as a normal scene node under the body root.
    // It is NOT parented to a bone: bones on this rig carry their own scale and roll,
    // and a clone inside one renders at a fraction of its size and vanishes inside the
    // torso - which is exactly what the first two attempts did while the numbers said
    // the mount was correct. The chest bone's world transform is read every frame and
    // the rifle is placed in the body's own space from it, so no bone maths touches it.
    makeChestWeapon(bodyEntity, chestBone) {
        if (!chestBone || !this.viewmodelEntity || !bodyEntity) return null;
        const clone = this.viewmodelEntity.clone();
        clone.name = 'ChestWeapon';
        clone.setLocalScale(1, 1, 1);
        const fix = (e) => {
            if (e.render) {
                e.render.layers = [0];
                e.render.enabled = e.render.meshInstances.some((mi) => mi.material && /weapon/i.test(mi.material.name || ''));
            }
            e.children.forEach(fix);
        };
        fix(clone);
        bodyEntity.addChild(clone);
        clone.chestBone = chestBone;
        clone.bodyRoot = bodyEntity;
        // the rig's barrel runs along its own +Y; this lays it along the body's forward
        const d1 = new Quat(); d1.setFromEulerAngles(90, 0, 0);
        const d2 = new Quat(); d2.setFromEulerAngles(0, 0, -14);
        const d3 = new Quat(); d3.setFromEulerAngles(0, -90, 0);
        d1.mul(d2); d1.mul(d3);
        clone.carryQ = d1;
        return clone;
    }

    // One transform per frame per body: read where the chest bone is, put the rifle a
    // little in front of it, and copy the body's rotation with the carry offset.
    _updateChestWeapon(w, bodyEntity) {
        if (!w || !w.chestBone) return;
        const bone = w.chestBone;
        const bp = bone.getPosition();
        const bf = bodyEntity.forward;
        const body = bodyEntity.getRotation();
        const parentInv = new Quat(body.x, body.y, body.z, body.w).invert();
        const world = new Quat(body.x, body.y, body.z, body.w);
        world.mul(w.carryQ);
        const local = new Quat();
        local.mul2(parentInv, world);
        w.setLocalRotation(local);
        // world target in front of the chest, converted into the body's own space
        const tx = bp.x + bf.x * 0.30, ty = bp.y + 0.02, tz = bp.z + bf.z * 0.30;
        const op = bodyEntity.getPosition();
        const delta = new Vec3(tx - op.x, ty - op.y, tz - op.z);
        const out = new Vec3();
        parentInv.transformVector(delta, out);
        const sc = bodyEntity.getLocalScale();
        w.setLocalPosition(out.x / (sc.x || 1), out.y / (sc.y || 1), out.z / (sc.z || 1));
    }

    // The same rifle, mounted the same way, on any body: the player and every bot.
    // It used to exist only on the player, so the bots walked around holding
    // nothing at all while their arms were posed around a rifle that was not there.
    makeHeldWeapon(bodyEntity, bone) {
        if (!bone || !this.viewmodelEntity || !bodyEntity) return null;
        const clone = this.viewmodelEntity.clone();
        clone.name = 'HeldWeapon';
        clone.setLocalPosition(0, 0, 0);
        clone.setLocalScale(1, 1, 1);
        const fix = (e) => {
            if (e.render) {
                e.render.layers = [0];
                e.render.enabled = e.render.meshInstances.some((mi) => mi.material && /weapon/i.test(mi.material.name || ''));
            }
            e.children.forEach(fix);
        };
        fix(clone);
        bone.addChild(clone);
        const Quat = clone.getRotation().constructor;
        const Vec3 = clone.getPosition().constructor;
        // muzzle up and across the chest: this is the carry the reference footage
        // shows, a one-handed hold at the hip with the barrel rising past the
        // shoulder, not the old muzzle-down hang that read as walking with a rifle
        const desired = new Quat();
        desired.setFromEulerAngles(90, 0, 0);
        const swing = new Quat();
        swing.setFromEulerAngles(0, 0, -14);
        desired.mul(swing);
        const body = bodyEntity.getRotation();
        const world = new Quat(body.x, body.y, body.z, body.w);
        world.mul(desired);
        const chain = [];
        let e = bone;
        while (e) { chain.push(e); e = e.parent; }
        const total = new Quat();
        total.set(0, 0, 0, 1);
        for (let i = chain.length - 1; i >= 0; i--) total.mul(chain[i].getRotation());
        const local = new Quat(total.x, total.y, total.z, total.w).invert();
        local.mul(world);
        clone.setLocalRotation(local);
        // slide the rig so the measured grip point lands in the palm
        const grip = new Vec3(-2.47, -17.33, -12.36);
        const off = new Vec3();
        local.transformVector(grip, off);
        clone.setLocalPosition(-off.x, -off.y, -off.z);
        return clone;
    }

    // ------------------------------------------------------- viewmodel fit
    // Measure the loaded weapon in the viewmodel camera's own space, scale it to
    // a rifle's length and set it low and to the right, the way a first-person
    // weapon sits. Numbers come from the model, never from a guess.
    fitViewmodel(entity) {
        const apply = () => {
            if (!this.vmGroup || !this.vmCamera) return false;
            const inv = this.vmCamera.getWorldTransform().clone().invert();
            const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
            const p = new Vec3();
            const walk = (n) => {
                if (n.render && n.render.enabled) {
                    for (const mi of n.render.meshInstances) {
                        const a = mi.aabb;
                        if (!a || !a.center || !a.halfExtents) continue;
                        for (let k = 0; k < 8; k++) {
                            p.set(a.center.x + ((k & 1) ? a.halfExtents.x : -a.halfExtents.x),
                                  a.center.y + ((k & 2) ? a.halfExtents.y : -a.halfExtents.y),
                                  a.center.z + ((k & 4) ? a.halfExtents.z : -a.halfExtents.z));
                            inv.transformPoint(p, p);
                            mn[0] = Math.min(mn[0], p.x); mx[0] = Math.max(mx[0], p.x);
                            mn[1] = Math.min(mn[1], p.y); mx[1] = Math.max(mx[1], p.y);
                            mn[2] = Math.min(mn[2], p.z); mx[2] = Math.max(mx[2], p.z);
                        }
                    }
                }
                n.children.forEach(walk);
            };
            walk(entity);
            if (mn[0] > 1e8) return false;
            const longest = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
            if (!(longest > 0.001)) return false;
            // anchor the fit on the barrel, not the box centre: the magazine
            // hangs a long way below the receiver and drags a centre fit down.
            // muzzle sits 0.62 m ahead, the top of the receiver just under the
            // crosshair, the receiver body right of centre.
            const depth = mx[2] - mn[2];
            const sc = (depth > longest * 0.7 ? 0.62 / depth : 0.60 / longest);
            const pz = -0.62 - sc * mn[2];
            const py = -0.06 - sc * mx[1];
            const px = 0.10 - sc * ((mn[0] + mx[0]) / 2);
            this.vmGroup.setLocalScale(sc, sc, sc);
            this.vmGroup.setLocalPosition(px, py, pz);
            this.viewmodelFit = { scale: sc, size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] };
            return true;
        };
        // mesh instances only carry a world AABB once a frame has rendered
        let tries = 0;
        const tick = () => { if (apply() || ++tries > 40) return; setTimeout(tick, 100); };
        setTimeout(tick, 120);
    }

    // ----------------------------------------------------- reload magazine
    // The Victor rig ships the magazine as its own mesh (material
    // weapon_vm_sm_victor_mag), so the reload can drop it out of the well and
    // bring a fresh one back up instead of only dipping the rifle.
    setupMagazine() {
        if (this._magMesh || !this.viewmodelEntity) return;
        let mag = null, bullets = null, body = null;
        const walk = (n) => {
            if (n.render && n.render.meshInstances && n.render.meshInstances.length) {
                for (const mi of n.render.meshInstances) {
                    const nm = (mi.material && mi.material.name) || '';
                    if (!mag && /victor_mag$/i.test(nm)) mag = n;
                    if (!bullets && /victor_bullet$/i.test(nm)) bullets = n;
                    if (!body && /victor_body$/i.test(nm)) body = mi;
                }
            }
            n.children.forEach(walk);
        };
        walk(this.viewmodelEntity);
        if (!mag || !mag.render || !mag.render.meshInstances.length) return;
        const mi = mag.render.meshInstances[0];
        this._magMesh = mag;
        this._magBullets = bullets;
        this._magBase = mag.getLocalPosition().clone();
        // "out of the well" is measured, not assumed: the direction from the
        // receiver's centre to the magazine's, in world space, then carried into
        // the magazine parent's own space so the offset holds at any scale
        const magC = (mi.aabb && mi.aabb.center) ? mi.aabb.center : null;
        const bodyC = (body && body.aabb && body.aabb.center) ? body.aabb.center : null;
        const dir = new Vec3();
        if (magC && bodyC) dir.set(magC.x - bodyC.x, magC.y - bodyC.y, magC.z - bodyC.z);
        if (dir.lengthSq() < 1e-9) dir.set(0, -1, 0);
        dir.normalize();
        const he = (mi.aabb && mi.aabb.halfExtents) ? Math.max(mi.aabb.halfExtents.x, mi.aabb.halfExtents.y, mi.aabb.halfExtents.z) : 0.1;
        const dist = Math.max(0.20, he * 2.6);
        const inv = mag.parent.getWorldTransform().clone().invert();
        const drop = new Vec3();
        inv.transformVector(dir.mulScalar(dist), drop);
        this._magDrop = drop;
        this._magT = 0;
    }

    // ------------------------------------------------- contact shadows
    // The engine's own shadow map never allocates in this build: ShadowMap.create
    // throws in create2dMap because shadowTypeInfo.get() misses for every type,
    // including the default, so the sun's shadow pass is dead. Until that is
    // fixed upstream, a dark sprite pinned to the ground under each body is the
    // depth cue the white yard needs.
    _contactTex() {
        if (this._contactTexture) return this._contactTexture;
        // A 2D canvas loses its alpha on this device, which is the same reason the
        // FX sheets drew as boxes: the contact patch was a hard-edged square with a
        // gradient painted inside it that never reached the shader. This is a real
        // PNG instead, 256 alpha steps, reaching zero at 72% of the half-width, so
        // the outer 14% of the quad is fully transparent on every side.
        const tex = new Texture(this.app.graphicsDevice, {
            width: 96, height: 96, format: PIXELFORMAT_RGBA8, mipmaps: false,
            addressU: 1, addressV: 1, name: 'contact'
        });
        const img = new Image();
        img.onload = () => { try { tex.setSource(img); tex.upload(); } catch (e) {} };
        img.src = SHADOW_B64;
        this._contactTexture = tex;
        return tex;
    }

    _contactDisc() {
        if (this._contactMesh) return this._contactMesh;
        // A 20-sided disc with NO texture. The shadow used to carry a sprite in the
        // opacity slot, and a material with useLighting false and black diffuse and
        // emissive draws nothing at all once a texture is bound to it. The falloff
        // is built out of concentric discs instead: no canvas, no alpha channel, no
        // texture, nothing that can go transparent.
        const SIDES = 20;
        const pos = [0, 0, 0], nrm = [0, 1, 0], idx = [];
        for (let i = 0; i <= SIDES; i++) {
            const a = (i / SIDES) * Math.PI * 2;
            pos.push(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5);
            nrm.push(0, 1, 0);
        }
        for (let i = 1; i <= SIDES; i++) idx.push(0, i, i + 1);
        this._contactMesh = createMesh(this.app.graphicsDevice, pos, { indices: idx, normals: nrm });
        return this._contactMesh;
    }

    _makeContact(size, sharedMat) {
        const e = new Entity('ContactShadow');
        // eight concentric discs, each a little darker than the one outside it, so
        // the darkness falls off toward the rim in steps small enough to read as a
        // gradient. The outermost disc is the only one at the rim, so the edge step
        // is 0.08 of black, not a filled shape.
        const RAD = [1.0, 0.86, 0.72, 0.58, 0.44, 0.32, 0.22, 0.14];
        const OP = 0.05;   // softer: eight steps of 0.05, about 0.34 of black at the centre
        const mats = [];
        for (let i = 0; i < RAD.length; i++) {
            const mat = new StandardMaterial();
            mat.useLighting = false;
            mat.diffuse = new Color(0, 0, 0);
            mat.emissive = new Color(0, 0, 0);
            mat.blendType = BLEND_NORMAL;
            mat.depthWrite = false;
            mat.cull = CULLFACE_NONE;
            mat.opacity = OP;
            mat.update();
            const c = new Entity('ContactRing' + i);
            c.addComponent('render', { meshInstances: [new MeshInstance(this._contactDisc(), mat)], castShadows: false, receiveShadows: false });
            c.setLocalScale(RAD[i], 1, RAD[i]);
            c.setLocalPosition(0, i * 0.0015, 0);
            e.addChild(c);
            mats.push({ mat, base: OP });
        }
        e.setLocalScale(size, 1, size);
        this.world.addChild(e);
        return { e, mats, mat: mats[0].mat };
    }

    setupContactShadows() {
        if (this._contact) return;
        this._contact = { bots: [], player: this._makeContact(1.8) };
    }

    updateContactShadows() {
        if (!this._contact) return;
        const cam = this.camera || (this.wp && this.wp.entity);
        const camPos = cam ? cam.getPosition() : null;
        const place = (slot, ent, size) => {
            if (!ent) { slot.e.enabled = false; return; }
            const p = ent.getPosition();
            // 0.10 clear of the collision floor, not 0.02: the snow mesh sits a
            // little above the floor, so the old offset buried every shadow in it
            const y = (this.groundY != null ? Math.max(this.groundY, p.y) : p.y) + 0.10;
            slot.e.setPosition(p.x, y, p.z);
            slot.e.setLocalScale(size, 1, size);
            let a = 0.55;
            if (camPos) {
                const d = Math.hypot(camPos.x - p.x, camPos.z - p.z);
                a = 0.55 * Math.max(0.15, Math.min(1, 1 - d / 45));
            }
            if (slot.mats) { for (const mm of slot.mats) mm.mat.opacity = mm.base * (a / 0.55); }
            else slot.mat.opacity = a;
            slot.e.enabled = true;
        };
        // the prop quads are built the moment the map lands, before the voxel
        // floor is known, so their height is corrected here every frame
        if (this._propShadows && this._propShadows.length) {
            const py = (this.groundY || 0) + 0.08;
            for (let i = 0; i < this._propShadows.length; i++) {
                const sp = this._propShadows[i];
                const q = sp.e.getPosition();
                sp.e.setPosition(q.x, py, q.z);
            }
        }
        place(this._contact.player, this.player, 0.9);
        const bots = this._bots || [];
        for (let i = 0; i < bots.length; i++) {
            const b = bots[i];
            if (!this._contact.bots[i]) this._contact.bots[i] = this._makeContact(1.2);
            const holder = b && b.holder;
            const alive = holder && holder.enabled && !(b.target && b.target.dead) && !b.dying;
            if (!alive) { this._contact.bots[i].e.enabled = false; continue; }
            place(this._contact.bots[i], holder, 0.6);
        }
    }



    updateMagazine(dt) {
        if (!this._magMesh || !this.wp) return;
        const setK = (k, visible) => {
            const p = this._magBase, d = this._magDrop;
            this._magMesh.setLocalPosition(p.x + d.x * k, p.y + d.y * k, p.z + d.z * k);
            this._magMesh.enabled = visible;
            if (this._magBullets) this._magBullets.enabled = visible;
        };
        if (!this.wp.reloading) {
            if (this._magT) { setK(0, true); this._magT = 0; }
            return;
        }
        this._magT = 1;
        const rt = Math.min(1, Math.max(0, (performance.now() - (this.wp.reloadStart || 0)) / 1100));
        // 0.10-0.36 out, gone 0.36-0.50, 0.50-0.84 back up and seated, then hold
        let k;
        if (rt < 0.10) k = 0;
        else if (rt < 0.36) k = (rt - 0.10) / 0.26;
        else if (rt < 0.50) k = 1;
        else if (rt < 0.84) k = 1 - (rt - 0.50) / 0.34;
        else k = 0;
        const ease = k * k * (3 - 2 * k);
        setK(ease, !(rt >= 0.35 && rt < 0.51));
    }

    // ----------------------------------------------------------------- sky
    // A gradient sky is the largest area of the screen and costs no assets: a
    // sphere parented to the camera, radius under the far clip, lit by nothing.
    buildSky(camera) {
        const c = document.createElement('canvas');
        c.width = 2; c.height = 256;
        const g = c.getContext('2d');
        const grad = g.createLinearGradient(0, 0, 0, 256);
        grad.addColorStop(0.00, 'rgb(96,140,196)');
        grad.addColorStop(0.45, 'rgb(150,182,216)');
        grad.addColorStop(0.63, 'rgb(200,215,228)');
        grad.addColorStop(1.00, 'rgb(126,130,136)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 2, 256);

        const tex = new Texture(this.app.graphicsDevice, {
            width: 2, height: 256, format: PIXELFORMAT_RGBA8,
            mipmaps: false, minFilter: FILTER_LINEAR, magFilter: FILTER_LINEAR,
            addressU: ADDRESS_REPEAT, addressV: ADDRESS_REPEAT, name: 'skyGradient'
        });
        tex.setSource(c);

        const mat = new StandardMaterial();
        mat.useLighting = false;
        mat.diffuseMap = tex;
        mat.cull = CULLFACE_FRONT;
        mat.depthWrite = false;
        // the sphere sits 400 m out, past the fog end: without this the fog
        // flattens the whole gradient back into one horizon colour
        mat.useFog = false;
        mat.update();

        const sky = new Entity('Sky');
        sky.addComponent('render', { type: 'sphere', material: mat, castShadows: false });
        sky.setLocalScale(800, 800, 800);
        camera.addChild(sky);
        // the gradient is the stand-in until the HDRI sky and its environment
        // atlas finish loading; then it stands down
        this.gradientSky = sky;
    }

    // ------------------------------------------------------- sky + env atlas
    // An HDR skybox on its own only paints the background: the prefiltered
    // environment atlas is what gives metal something to reflect, which is why
    // the weapon's metalness-1 materials resolved to black without it.
    loadSkyPack() {
        const start = () => {
            applyDustSky(this.app, './assets/dust-sky-day-1k.hdr').then(() => {
                if (this.gradientSky) this.gradientSky.enabled = false;
                // the pack's sun sits at 48 degrees; the yard reads flatter there, so
                // buildLights keeps a lower sun for longer shadows
            }).catch((e) => {
                console.warn('sky pack failed, keeping the gradient', e);
            });
        };
        // the prefilter is seconds of pure CPU on the main thread. Run it after
        // the character and the weapon are in, so READY reports the wait the
        // player actually has to sit through; the atlas swaps in silently and
        // the gradient sky covers the gap.
        const waitFor = () => {
            if (this.character && this.viewmodelEntity) { setTimeout(start, 500); return; }
            setTimeout(waitFor, 200);
        };
        waitFor();
    }

    // ------------------------------------------------------------- lights
    buildLights() {
        const sun = new Entity('Sun');
        sun.addComponent('light', { type: 'directional', color: new Color(1.0, 0.97, 0.92), intensity: 1.35,
            castShadows: true, shadowResolution: 1024, shadowDistance: 70, normalOffsetBias: 0.08, shadowIntensity: 1.0 });
        // a lower sun throws long shadows across the yard, which is the depth
        // cue a flat white floor is missing
        sun.setEulerAngles(34, 34, 0);
        this.world.addChild(sun);
        this.sun = sun;

        const fill = new Entity('Fill');
        fill.addComponent('light', { type: 'directional', color: new Color(0.58, 0.68, 0.86), intensity: 0.45, castShadows: false });
        fill.setEulerAngles(-28, -140, 0);
        this.world.addChild(fill);
    }

    // ------------------------------------------------------------- blockout
    buildBlockout() {
        // the fallback world: mark the map ready too, or the title card never lifts
        this.mapReady = true;
        const world = this.world;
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

        const barrierMat = this.mat(new Color(0.55, 0.57, 0.50), { metalness: 0.1, gloss: 0.3 });
        for (const b of [[-11, 0.6, 1, 6, 1.2, 1.0], [11, 0.6, -7, 5, 1.2, 1.0], [-18, 0.6, -6, 1.0, 1.2, 8], [18, 0.6, -14, 1.0, 1.2, 6]]) {
            this.box(world, 'Barrier', [b[0], b[1], b[2]], [b[3], b[4], b[5]], barrierMat);
        }

        this.box(world, 'StartLine', [0, 0.02, 6], [10, 0.04, 0.35], accentMat, { solid: false });
    }

    // ------------------------------------------------------------- real map
    loadMap() {
        // The voxel grid comes from its own file, so it does not have to wait for
        // the map glb to arrive: both go out together and the build starts as soon
        // as the second of the two is in.
        if (!this._voxP) {
            this._voxP = VoxelWorld.load(this.mapSlot.vox || './assets/map.vox');
            this._voxT0 = performance.now();
        }
        loadModel(this.app, this.mapSlot.url, {
            name: 'Map',
            scale: this.mapSlot.scale || 1,
            position: this.mapSlot.position || [0, 0, 0],
            rotation: this.mapSlot.rotation,
            parent: this.world
        }).then((entity) => {
            console.log('tl mapglb', Math.round(performance.now()));
            this.mapEntity = entity;
            // the map is static: drawing it a second time into the depth pass every
            // frame buys nothing. The player, the bots and the viewmodel keep theirs.
            if (!/[?&]staticshadow=1/.test(location.search)) this._cullStaticShadows(entity);
            // container quads stay OFF in the shipped build; they are only built
            // behind ?props=1 so a still can prove them before they are default
            this._propShadows = [];
            if (/[?&]props=1/.test(location.search)) this.buildPropShadows(entity);
            if (/[?&]merge=1/.test(location.search)) this.applyMapBatching();
            this.buildMapWorld(entity);
        }).catch((e) => {
            console.warn('map failed to load, keeping the blockout:', e && e.message);
            this.usingMap = false;
            this.buildBlockout();
        });
    }

    // GRAPHICS > Render scale. The canvas backing store shrinks while the CSS size
    // stays put, so the DOM HUD stays sharp and only the 3D gets cheaper. 'auto'
    // watches the frame time and steps down when the phone is struggling.
    setRenderScale(mode) {
        this._resMode = (mode === '100' || mode === '85' || mode === '70') ? mode : 'auto';
        this._resScale = this._resMode === 'auto' ? (this._resScale || 1) : parseInt(this._resMode, 10) / 100;
        this._resFt = [];
        this._resLast = 0;
        this._resChangedAt = 0;
        this._applyRenderScale();
    }

    _applyRenderScale() {
        try {
            const dev = this.app.graphicsDevice;
            dev.maxPixelRatio = Math.max(0.5, Math.min(1, this._resScale || 1));
            this.app.resizeCanvas();
        } catch (e) { }
    }

    _autoRenderScale() {
        if (this._resMode !== 'auto' || this.paused) return;
        const now = performance.now();
        if (this._resLast) { this._resFt.push(now - this._resLast); if (this._resFt.length > 60) this._resFt.shift(); }
        this._resLast = now;
        if (this._resFt.length < 30) return;
        if (now - (this._resChangedAt || 0) < 2500) return;   // hysteresis: no flapping
        let sum = 0; for (const v of this._resFt) sum += v;
        const avg = sum / this._resFt.length;
        const cur = this._resScale || 1;
        if (avg > 20 && cur > 0.7) { this._resScale = Math.max(0.7, cur - 0.15); this._resChangedAt = now; this._resFt.length = 0; this._applyRenderScale(); }
        else if (avg < 12 && cur < 1) { this._resScale = Math.min(1, cur + 0.15); this._resChangedAt = now; this._resFt.length = 0; this._applyRenderScale(); }
    }

    // GRAPHICS > Shadows. On: the sun casts, the player, bots and viewmodel have
    // their shadows, static map geometry does not. Off: no shadow pass at all,
    // which is the cheap mode for a phone that is struggling.
    setShadows(on) {
        this._shadowsOn = !!on;
        // app.scene.lights is EMPTY in this build: the real lights are components on
        // entities, so the collection that looked obvious does nothing at all
        try {
            const lights = this.app.root.findComponents('light') || [];
            this._lightCount = lights.length;
            for (const l of lights) {
                if (l.type === 'directional') l.castShadows = !!on;
            }
        } catch (e) { }
        try { if (this.app.scene.layers.getLayerByName('World')) this.app.scene.layers.getLayerByName('World').enabled = true; } catch (e) { }
    }

    _cullStaticShadows(root) {
        let off = 0;
        const walk = (e) => {
            if (e.render && e.render.meshInstances) {
                for (const mi of e.render.meshInstances) if (mi.castShadow) { mi.castShadow = false; off++; }
            }
            for (const c of e.children) walk(c);
        };
        try { walk(root); } catch (e) { }
        this._staticShadowOff = off;
        console.log('static shadow instances off', off);
    }

    // a soft dark quad under every container and vehicle in the map. Named match
    // on the map's own cargo meshes: this is a baked contact patch, not a shadow
    // pass, and it costs one quad each.
    buildPropShadows(root) {
        if (!root) return;
        try { if (!this._contact) this.setupContactShadows(); } catch (e) { return; }
        if (!this._contact) return;
        const re = /cargo|container|truck|van|vehicle|trailer/i;
        let n = 0;
        const walk = (e) => {
            if (n < 40 && e.render && e.render.meshInstances && e.render.meshInstances.length && re.test(e.name)) {
                const mi = e.render.meshInstances[0];
                const aabb = mi.aabb;
                if (aabb && aabb.halfExtents) {
                    const hx = Math.max(0.8, aabb.halfExtents.x * 2.4);
                    const hz = Math.max(0.8, aabb.halfExtents.z * 2.4);
                    const wp = e.getPosition();
                    // one shared material for every prop quad, built by the same
                    // code path as the boot shadow rather than a second copy
                    if (!this._propMat) this._propMat = this._makeContact(1).mat;
                    const slot = this._makeContact(1, this._propMat);
                    slot.e.setLocalScale(hx, 0.02, hz);
                    slot.e.setPosition(wp.x, (this.groundY || 0) + 0.08, wp.z);
                    slot.mat.opacity = 0.45;
                    this._propShadows = this._propShadows || [];
                    this._propShadows.push(slot);
                    n++;
                }
            }
            e.children.forEach(walk);
        };
        walk(root);
        console.log('contact quads under props:', n);
    }

    // one draw per material instead of one per mesh node: PlayCanvas's own
    // batcher, static, map geometry only. Behind ?merge=1 until the look is proven.
    applyMapBatching() {
        try {
            const b = this.app.batcher;
            if (!b || !this.mapEntity) return 0;
            const group = b.addGroup('mapBatch', false, 400, undefined, [0]);
            let n = 0;
            const walk = (e) => {
                if (e.render && e.render.meshInstances) {
                    for (let i = 0; i < e.render.meshInstances.length; i++) {
                        const mi = e.render.meshInstances[i];
                        if (mi && mi.material) { mi.batchGroupId = group.id; n++; }
                    }
                }
                e.children.forEach(walk);
            };
            walk(this.mapEntity);
            b.generate();
            console.log('map batch: ' + n + ' mesh instances in group ' + group.id);
            return n;
        } catch (e) {
            console.warn('map batch failed, leaving the map unbatched:', e && e.message);
            return 0;
        }
    }

    buildMapWorld(entity) {
        const t0 = this._voxT0 || performance.now();
        console.log('tl voxstart', Math.round(performance.now()));
        return (this._voxP || VoxelWorld.load(this.mapSlot.vox || './assets/map.vox')).then((vw) => {
            console.log('tl voxparsed', Math.round(performance.now()));
            return this.applyVoxelWorld(vw, t0);
        }).catch((e) => {
            console.warn('voxel load failed, keeping the blockout:', e && e.message);
            this.usingMap = false;
            this.buildBlockout();
        });
    }

    // yield to the browser so the page can paint between slices of the spawn scan
    _yieldFrame() {
        // setTimeout, not requestAnimationFrame: a frame on a slow renderer costs
        // most of a second, and the scan yields dozens of times, which turned a
        // 13 s build into a 48 s one. This still lets the browser paint.
        return new Promise((resolve) => setTimeout(resolve, 0));
    }

    async applyVoxelWorld(vw, t0) {
        this.voxel = vw;
        this.mv.setVoxelWorld(vw);
        this.wp.setVoxelWorld(vw);

        // find a spawn: a column with floor under it and 1.9 m of clear air above
        // a spawn needs room to move: 2.2 m of clear air in every direction, not just
        // enough to stand, otherwise he starts nose-first into a silo
        const clear = (x, z) => {
            const floor = vw.floorAt(x, vw.maxY, z, vw.maxY - vw.minY);
            if (!isFinite(floor)) return null;
            const hs = [0.4, 1.2, 1.75];
            for (let h = 0; h < hs.length; h++) if (vw.isSolid(x, floor + hs[h], z)) return null;
            for (const r of [0.6, 1.2, 1.8, 2.2]) {
                for (let a = 0; a < 12; a++) {
                    const ang = (a * Math.PI) / 6;
                    const px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r;
                    if (vw.blocks(px, floor + 0.4, pz, floor) || vw.blocks(px, floor + 1.2, pz, floor)) return null;
                }
            }
            return floor;
        };
        const cx = (vw.minX + vw.maxX) / 2, cz = (vw.minZ + vw.maxZ) / 2;
        // collect every standable spot, then take the most common floor level: that is
        // the yard itself, not a catwalk or a container roof
        // This scan is the load freeze: every column costs a floor search down
        // the whole map plus 96 clearance probes, and on a phone that is many
        // seconds of a dead page. It runs in slices now, yielding a frame
        // between them, so the indicator keeps moving and the page breathes.
        const spots = [];
        const heights = new Map();
        let lastYield = performance.now();
        for (let x = vw.minX + 6; x <= vw.maxX - 6; x += 2) {
            for (let z = vw.minZ + 6; z <= vw.maxZ - 6; z += 2) {
                const f = clear(x, z);
                if (f === null) continue;
                spots.push({ x, z, f });
                heights.set(f, (heights.get(f) || 0) + 1);
            }
            // yield on a time budget, not a fixed count: on a fast phone that is
            // every few milliseconds, on a slow one it does not add a frame of
            // wait per six columns
            if (performance.now() - lastYield > 60) {
                lastYield = performance.now();
                const pct = Math.round(((x - vw.minX) / Math.max(1, vw.maxX - vw.minX)) * 100);
                const el = document.getElementById('load');
                if (el) el.textContent = 'BUILDING MAP ' + Math.min(99, pct) + '%';
                await this._yieldFrame();
            }
        }
        let yardLevel = 0, bestCount = -1;
        heights.forEach((count, level) => { if (count > bestCount) { bestCount = count; yardLevel = level; } });
        let spawn = null, floorY = yardLevel;
        let bestD = Infinity;
        for (const s of spots) {
            if (Math.abs(s.f - yardLevel) > 0.3) continue;
            const d = Math.hypot(s.x - cx, s.z - cz);
            if (d < bestD) { bestD = d; spawn = { x: s.x, z: s.z }; floorY = s.f; }
        }
        this.spawnSpots = spots.length;
        if (this.mapSlot.spawn) { spawn = { x: this.mapSlot.spawn[0], z: this.mapSlot.spawn[1] }; }
        if (!spawn) { spawn = { x: cx, z: cz }; }
        if (this.mapSlot.floorY !== undefined) floorY = this.mapSlot.floorY;

        this.spawn = spawn;
        this.groundY = floorY;
        this.spawnY = floorY + 0.05;
        this.player.setPosition(spawn.x, floorY + 0.05, spawn.z);
        this.mv.setGroundY(floorY);
        this.mv.vel.set(0, 0, 0);
        this.placeTargets(spawn, floorY);
        this.setupContactShadows();
        if (this.hud && this.hud.state) this.hud.state.textContent = 'map ready';
        this.mapReady = true;
        console.log('voxel', vw.nx + 'x' + vw.ny + 'x' + vw.nz, 'tris', vw.triangles,
            'cell', vw.cell, 'built in', Math.round(performance.now() - t0) + 'ms',
            'floor', floorY.toFixed(2), 'spawn', spawn.x.toFixed(1), spawn.z.toFixed(1));
    }

    buildMapColliders(entity) {
        const boxes = [];
        const scale = new Vec3();
        const center = new Vec3();
        const renders = entity.findComponents('render');
        for (let i = 0; i < renders.length; i++) {
            const r = renders[i];
            for (let m = 0; m < r.meshInstances.length; m++) {
                const mi = r.meshInstances[m];
                if (!mi || !mi.aabb) continue;
                // mi.aabb is already in world space
                const hx = mi.aabb.halfExtents.x;
                const hy = mi.aabb.halfExtents.y;
                const hz = mi.aabb.halfExtents.z;
                center.copy(mi.aabb.center);
                if (hy < 0.25 || (hx < 0.25 && hz < 0.25)) continue;      // railings, wires, clutter
                boxes.push({
                    min: new Vec3(center.x - hx, center.y - hy, center.z - hz),
                    max: new Vec3(center.x + hx, center.y + hy, center.z + hz),
                    vol: (hx * 2) * (hy * 2) * (hz * 2)
                });
            }
        }
        // overall bounds: floor height and the playable footprint
        let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const b of boxes) {
            minX = Math.min(minX, b.min.x); maxX = Math.max(maxX, b.max.x);
            minZ = Math.min(minZ, b.min.z); maxZ = Math.max(maxZ, b.max.z);
            minY = Math.min(minY, b.min.y); maxY = Math.max(maxY, b.max.y);
        }
        if (!isFinite(minY)) { this.buildBlockout(); return; }

        // the ground and the mountain ring are huge: anything spanning most of the map is scenery
        const spanX = maxX - minX, spanZ = maxZ - minZ;
        const kept = boxes.filter((b) => {
            const sx = b.max.x - b.min.x, sz = b.max.z - b.min.z;
            return !(sx > spanX * 0.8 && sz > spanZ * 0.8);
        });
        kept.sort((a, b) => b.vol - a.vol);
        const cap = 240;
        const use = kept.slice(0, cap);

        this.solids.length = 0;
        this.colliders.length = 0;
        for (const b of use) {
            this.solids.push(b);
            this.colliders.push(b);
        }

        // the yard floor: the top of the largest flat slab near the middle of the map
        const midX = (minX + maxX) / 2, midZ = (minZ + maxZ) / 2;
        // floor = the top of the biggest slab that actually sits under the middle of
        // the map, so we stand on the yard and not on a container roof
        let floorY = 0, floorArea = 0;
        let yard = null;
        for (const b of boxes) {
            const sx = b.max.x - b.min.x, sz = b.max.z - b.min.z;
            const area = sx * sz;
            if (area < 200) continue;
            if (b.max.y < -8 || b.max.y > 8) continue;
            if (sx > spanX * 0.7 && sz > spanZ * 0.7) continue;   // the terrain shell, not the yard
            if (area > floorArea) { floorArea = area; floorY = b.max.y; yard = b; }
        }
        // an explicit floor/spawn in the slot always wins: every map is different
        if (this.mapSlot.floorY !== undefined) floorY = this.mapSlot.floorY;
        this.groundY = floorY;
        this.spawnY = floorY + 0.05;
        this.mapBounds = { minX, maxX, minZ, maxZ, minY, maxY };

        // spawn on clear ground: walk a coarse grid from the middle of the map
        const cx = yard ? (yard.min.x + yard.max.x) / 2 : (minX + maxX) / 2;
        const cz = yard ? (yard.min.z + yard.max.z) / 2 : (minZ + maxZ) / 2;
        let spawn = null;
        const step = 3;
        const free = (x, z) => {
            const r = 2.2;
            for (let i = 0; i < use.length; i++) {
                const b = use[i];
                if (b.max.y <= floorY + 0.4) continue;                 // walkable ground
                if (b.min.y >= floorY + 1.9) continue;                 // overhead: catwalks, bridges
                const dx = Math.max(b.min.x - x, 0, x - b.max.x);
                const dz = Math.max(b.min.z - z, 0, z - b.max.z);
                if (dx * dx + dz * dz < r * r) return false;
            }
            return true;
        };
        for (let ring = 0; ring < 24 && !spawn; ring++) {
            for (let a = 0; a < 16 && !spawn; a++) {
                const ang = (a / 16) * Math.PI * 2;
                const x = cx + Math.cos(ang) * ring * step;
                const z = cz + Math.sin(ang) * ring * step;
                if (x < minX + 4 || x > maxX - 4 || z < minZ + 4 || z > maxZ - 4) continue;
                if (yard && (x < yard.min.x + 3 || x > yard.max.x - 3 || z < yard.min.z + 3 || z > yard.max.z - 3)) continue;
                if (free(x, z)) spawn = { x, z };
            }
        }
        if (!spawn) spawn = { x: cx, z: cz };
        if (this.mapSlot.spawn) spawn = { x: this.mapSlot.spawn[0], z: this.mapSlot.spawn[1] };

        this.spawn = spawn;
        this.player.setPosition(spawn.x, floorY + 0.05, spawn.z);
        this.mv.setGroundY(floorY);
        this.mv.vel.set(0, 0, 0);
        this.placeTargets(spawn, floorY);

        if (this.hud && this.hud.state) this.hud.state.textContent = 'map loaded';
        console.log('map colliders', use.length, 'of', boxes.length, 'floor', minY.toFixed(2), 'spawn', spawn.x.toFixed(1), spawn.z.toFixed(1));
    }

    placeTargets(spawn, floorY) {
        // a fan of plates down range from the spawn, on whatever clear ground is there
        const spots = [];
        for (let i = 0; i < this.targets.length; i++) {
            const row = i % 3;
            const col = Math.floor(i / 3);
            const dist = 12 + col * 6;
            const spread = (row - 1) * 6;
            spots.push([spawn.x + spread, floorY + 1.4, spawn.z - dist]);
        }
        for (let i = 0; i < this.targets.length; i++) {
            const t = this.targets[i];
            const s = spots[i];
            t.entity.setPosition(s[0], s[1], s[2]);
            t.box.min.set(s[0] - 0.55, s[1] - 0.75, s[2] - 0.18);
            t.box.max.set(s[0] + 0.55, s[1] + 0.75, s[2] + 0.18);
        }
    }

    // ------------------------------------------------------------- targets
    buildTargets() {
        // ACES desaturates a saturated red, so the plates read as dark maroon
        // on the snow; a little emissive in their own colour makes them pop
        const plateMat = this.mat(new Color(0.62, 0.16, 0.14), { metalness: 0.25, gloss: 0.55,
            emissive: new Color(0.62, 0.16, 0.14), emissiveIntensity: 0.2 });
        const pedestalMat = this.mat(new Color(0.25, 0.27, 0.29), { metalness: 0.3, gloss: 0.4 });
        const spots = [
            [-6, -24], [2, -24], [10, -24],
            [-18, -8], [18, -8],
            [-10, 12], [10, 12], [0, 16]
        ];
        for (let i = 0; i < this.targetCount; i++) {
            const s = spots[i % spots.length];
            if (!this.usingMap) this.box(this.world, 'Pedestal' + i, [s[0], 0.5, s[1]], [0.9, 1.0, 0.9], pedestalMat);
            const plate = new Entity('Target' + i);
            plate.addComponent('render', { type: 'box', material: plateMat.clone(), castShadows: false });
            plate.setPosition(s[0], 1.75, s[1]);
            plate.setLocalScale(1.1, 1.5, 0.35);
            this.world.addChild(plate);
            const box = {
                min: new Vec3(s[0] - 0.55, 1.0, s[1] - 0.18),
                max: new Vec3(s[0] + 0.55, 2.5, s[1] + 0.18)
            };
            const t = {
                entity: plate, box, hp: 100, dead: false, flash: 0,
                baseColor: new Color(0.62, 0.16, 0.14)
            };
            t.onDeath = () => {
                t.dead = true;
                t.entity.enabled = false;
                this.kills++;
                this.score += 100;
                this.updateHud();
                this.addKill('YOU', 'TARGET');
                setTimeout(() => {
                    t.hp = 100; t.dead = false; t.entity.enabled = true;
                    if (t.entity.render) t.entity.render.material.diffuse = t.baseColor.clone();
                }, this.targetRespawn * 1000);
            };
            this.targets.push(t);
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
            clearColor: new Color(0.66, 0.73, 0.82),
            fov: 78,
            nearClip: 0.05,
            farClip: 600
        });
        camera.camera.toneMapping = TONEMAP_ACES;
        this.buildSky(camera);
        this.app.scene.exposure = 0.90;
        this.loadSkyPack();
        const camRig = new Entity('CameraRig');
        player.addChild(camRig);
        this.camRig = camRig;
        camera.setLocalPosition(0, 1.68, 0);
        camRig.addChild(camera);
        this.camera = camera;

        // --- viewmodel pass -------------------------------------------------
        // The gun is drawn by its own camera on its own layer, with a tiny near
        // plane and a cleared depth buffer, after the world. That is what stops
        // the viewmodel from clipping into walls and lets it be scaled honestly
        // in metres instead of being shrunk until it stops intersecting the map.
        const vmLayer = new Layer({ name: 'Viewmodel' });
        this.app.scene.layers.push(vmLayer);
        this.vmLayer = vmLayer;
        // the main camera draws everything except the viewmodel layer
        const allLayers = this.app.scene.layers.layerList || [];
        const worldIds = allLayers.filter((l) => l.id !== vmLayer.id).map((l) => l.id);
        camera.camera.layers = worldIds.length ? worldIds : [0];

        const vmCamera = new Entity('ViewModelCamera');
        vmCamera.addComponent('camera', {
            fov: 60,
            nearClip: 0.01,
            farClip: 10,
            clearColorBuffer: false,
            clearDepthBuffer: true,
            priority: 1,
            layers: [vmLayer.id]
        });
        vmCamera.camera.toneMapping = TONEMAP_ACES;
        const vmKey = new Entity('ViewModelKey');
        vmKey.addComponent('light', { type: 'directional', color: new Color(1, 0.97, 0.92), intensity: 2.1, castShadows: false, layers: [vmLayer.id] });
        vmKey.setEulerAngles(35, 25, 0);
        vmCamera.addChild(vmKey);
        const vmFill = new Entity('ViewModelFill');
        vmFill.addComponent('light', { type: 'directional', color: new Color(0.72, 0.8, 0.95), intensity: 1.0, castShadows: false, layers: [vmLayer.id] });
        const vmAmb = new Entity('ViewModelAmbient');
        vmAmb.addComponent('light', { type: 'omni', color: new Color(0.75, 0.8, 0.9), intensity: 0.5, castShadows: false, layers: [vmLayer.id] });
        vmAmb.setLocalPosition(0.3, -0.1, -0.5);
        vmCamera.addChild(vmAmb);
        vmFill.setEulerAngles(-20, 200, 0);
        vmCamera.addChild(vmFill);
        vmCamera.setLocalPosition(0, 1.68, 0);
        player.addChild(vmCamera);
        this.vmCamera = vmCamera;

        // group the viewmodel hangs off: the rig's eye sits 64.3 Source units
        // above the model origin, which at 0.0254 is 1.63 m
        const vmGroup = new Entity('ViewModelGroup');
        // the rig's weapon is offset behind its origin and its barrel runs along
        // the rig's +Y; a half turn about Y brings the whole gun in front of the
        // camera with the muzzle down -Z, where the camera looks
        vmGroup.setLocalEulerAngles(0, 180, 0);
        vmGroup.setLocalPosition(0, 0, 0);
        vmGroup.setLocalScale(1, 1, 1);
        vmCamera.addChild(vmGroup);
        this.vmGroup = vmGroup;


        player.addComponent('script');
        this.mv = player.script.create(PlayerMovement);
        this.mv.setCamera(camera);
        this.mv.setColliders(this.colliders);

        this.viewMode = 'first';
        this.setView = (mode) => {
            this.viewMode = mode;
            if (mode === 'third') {
                // over-the-right-shoulder, the way CoD frames it: the camera
                // sits right of his spine so his body reads left of centre and
                // the middle of the screen stays clear
                this.camRig.setLocalPosition(0.55, 0.05, 2.9);
                this.camRig.setLocalEulerAngles(-6, 0, 0);
                if (this.vmGroup) this.vmGroup.enabled = false;
                if (this.vmCamera) this.vmCamera.enabled = false;
                // the procedural viewmodel hangs off the main camera entity, so it
                // would keep drawing through the world pass: hide it explicitly
                if (this.wp && this.wp.vm) this.wp.vm.enabled = false;
                if (this.character) this.character.enabled = true;
            } else {
                this.camRig.setLocalPosition(0, 0, 0);
                this.camRig.setLocalEulerAngles(0, 0, 0);
                if (this.vmGroup) this.vmGroup.enabled = true;
                if (this.vmCamera) this.vmCamera.enabled = true;
                if (this.wp && this.wp.vm) this.wp.vm.enabled = true;
                if (this.character) this.character.enabled = false;
            }
        };
        this.toggleView = () => this.setView(this.viewMode === 'first' ? 'third' : 'first');

        camera.addComponent('script');
        this.wp = camera.script.create(Weapon);
        // hit feedback sits beside the weapon: one pool, built once, used by every shot
        this.fx = new Fx(this.app, this.camera);
        this.fx.init();
        this.wp.fx = this.fx;
        this.wp.setMovement(this.mv);
        this.wp.setWorld(this.targets, this.solids);
        this.wp.onShot = () => {
            this.lastShotAt = performance.now();
            this._engaged = true;
            this.updateHud();
            if (this.playVmClip) this.playVmClip(1, 0.18);
        };
        // the reload timer used to refill the mag in silence, so the counter sat
        // on 0/30 until the next shot
        this.wp.onReloaded = () => this.updateHud();
        this.wp.onWeaponChange = () => this.updateHud();
        this.wp.onSwapStart = () => this.updateHud();
    }

    // ------------------------------------------------------------- asset slots
    initTouch() {
        const mount = () => {
            if (this.touch) return;
            this.touch = initTouchControls(this.mv, this.wp, this.app);
            // a freshly mounted layer is laid out from defaults; push the stored
            // settings into it here so a reload honours every flag, not just the
            // ones that happen to survive the boot order
            if (window.DUST_APPLY_SETTINGS) window.DUST_APPLY_SETTINGS();
            if (this.hud && this.hud.hint) this.hud.hint.style.display = 'none';
            // the ammo pill keeps CoD's place at the bottom centre-right: it is
            // outside the fire thumb's cluster and clear of the weapon
            // the card owns the screen until he taps: the buttons used to be
            // drawn over "tap to play"
            if (this.touch) this.touch.style.display = 'none';
            document.body.classList.add('dust-touch-on');
        };
        const unmount = () => {
            if (!this.touch) return;
            if (this.touch.removeLayer) this.touch.removeLayer(); else this.touch.remove();
            this.touch = null;
            document.body.classList.remove('dust-touch-on');
            if (this.hud && this.hud.hint) this.hud.hint.style.display = '';
        };
        this.enableTouch = mount;
        this.showTouch = () => { if (this.touch) this.touch.style.display = ''; };
        this.disableTouch = unmount;
        this.toggleTouch = () => { if (this.touch) unmount(); else mount(); };

        if (isTouchDevice()) mount();

        // Belt and braces: the first real touch anywhere mounts the layer even if
        // every detection signal missed. Capture phase so nothing swallows it.
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'touch' || e.pointerType === 'pen') mount();
        }, { capture: true });
        window.addEventListener('touchstart', () => mount(), { capture: true, passive: true });
    }

    applyAssetSlots() {
        loadSlots(this.app, ASSET_SLOTS, (kind, entity, opts) => {
            if (kind === 'viewmodel') {
                if (this.vmGroup) {
                    this.vmGroup.addChild(entity);
                    entity.setLocalPosition(0, 0, 0);
                    entity.setLocalScale(1, 1, 1);
                    entity.setLocalEulerAngles(0, 0, 0);
                    // the rig ships the weapon together with the shooter's arms,
                    // gloves and a kneepad. First person wants the weapon only.
                    // hide by material, not node name: the arm, glove and
                    // kneepad meshes hang off nodes with names that do not
                    // mention them, but every weapon mesh carries a
                    // weapon_vm_* material
                    const strip = (e) => {
                        if (e.render) {
                            const isGun = e.render.meshInstances.some((mi) => mi.material && /weapon/i.test(mi.material.name || ''));
                            if (!isGun) e.render.enabled = false;
                        }
                        e.children.forEach(strip);
                    };
                    strip(entity);
                    // the weapon runs along the rig's +Y: a quarter turn about X
                    // lays the barrel down -Z, where the camera looks
                    entity.setLocalEulerAngles(-90, 0, 0);
                    // the model's meshes are born on the world layer; the viewmodel
                    // camera only draws the viewmodel layer, so move every mesh
                    const vmId = this.vmLayer.id;
                    const setLayers = (e) => {
                        if (e.render) { e.render.layers = [vmId]; }
                        e.children.forEach(setLayers);
                    };
                    setLayers(entity);
                    // glTF defaults metallicFactor to 1 and this scene has no
                    // environment map, so every metal part resolves to black.
                    // Clamp metalness so the baked texture reads.
                    const fixMat = (e) => {
                        if (e.render) {
                            for (const m of e.render.meshInstances) {
                                const mat = m.material;
                                if (mat && 'metalness' in mat) {
                                    mat.metalness = 0.25;
                                    mat.gloss = 0.55;
                                    mat.update();
                                }
                            }
                        }
                        e.children.forEach(fixMat);
                    };
                    fixMat(entity);
                    this.fitViewmodel(entity);
                    if (this.wp && this.wp.vm) {
                        this.wp.vm.children.forEach((c) => {
                            if (c.name !== 'MuzzleFlash' && c.name !== 'MuzzleLight') c.enabled = false;
                        });
                    }
                    this.viewmodelEntity = entity;
                    this.mountHeldWeapon();
                    this.setupMagazine();
                }
            } else if (kind === 'character') {
                this.character = entity;
                entity.setLocalPosition(0, 0, 0);        // feet on the floor
                entity.setLocalScale(0.0254, 0.0254, 0.0254);
                // the Velikan rig is Z-up: its tallest axis is Z, so without the
                // X rotation the soldier lies flat on the floor in third person
                entity.setLocalEulerAngles(-90, 180, 0);
                this.player.addChild(entity);
                entity.enabled = (this.viewMode === 'third');
                // the rig ships in an A-pose: drop the arms to the sides so the
                // soldier reads as standing, not as a mannequin on a rack
                this.poseCharacter(entity);
                this.setupPlayerWalk();
                this.mountHeldWeapon();
                // bots are the default: he opens one link and lands in a fight.
                // ?bots=0 is the escape hatch that gives the clean range
                if (!/[?&]bots=0/.test(location.search)) this.spawnBots();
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

    // ------------------------------------------------------------- bots
    // Optional opposition behind ?bots=1, so the plain URL stays a clean range
    // and a broken bot can never break the link that ships. Small on purpose:
    // they walk at him, stop, shoot with a hit chance, die to his hits and come
    // back. No navmesh, no cover, no squads.
    spawnBots() {
        if (this._bots || !this.character || !this.wp) return;
        this._bots = [];
        const p0 = this.player.getPosition();
        const baseY = p0.y;
        // one bot belongs in his opening view: straight down the yard from the
        // spawn, so the first thing he sees is an enemy walking at him
        let fx = 0, fz = -1;
        try {
            const f = this.camera.forward;
            const fl = Math.hypot(f.x, f.z) || 1;
            fx = f.x / fl; fz = f.z / fl;
        } catch (e) { }
        const spots = [[p0.x + fx * 7.5, p0.z + fz * 7.5], [-9, -15], [13, -6]];
        const names = ['VIPER', 'HAVOC', 'SABLE'];
        // a few seconds of quiet so he can see one, aim, and shoot before he is
        // under fire; they walk in rather than sprint
        // hold fire until he has actually started playing: the title card is up
        // while the bots would otherwise already be shooting at him
        this._botsQuiet = Number.MAX_SAFE_INTEGER;
        this._botsSpawnedAt = performance.now();
        const keepBone = this.handBone;
        for (let i = 0; i < spots.length; i++) {
            const holder = new Entity('BotHolder' + i);
            this.world.addChild(holder);
            const body = this.character.clone();
            body.name = 'BotBody' + i;
            body.setLocalScale(0.0254, 0.0254, 0.0254);
            body.setLocalEulerAngles(-90, 180, 0);
            body.enabled = true;
            holder.addChild(body);
            this.poseCharacter(body);
            const botHand = this.handBone;
            this.handBone = keepBone;
            // the bots hold the same rifle the player does, in the same carry
            const botGun = this.makeHeldWeapon(body, botHand);
            let botChestW = null;
            // the chest rifle replaces the hand one on the bots too: the bodies he
            // actually looks at all match are the enemies
            try {
                const bb = {}; const idxb = (e) => { bb[e.name] = e; e.children.forEach(idxb); }; idxb(body);
                const ck = Object.keys(bb).find((n) => /Bip01_Spine2|Bip01_Spine1/.test(n));
                if (ck) { /* chest mount reverted; the hand rifle is the carry */ }
            } catch (e) { }
            // The mesh trim is gone. It hid whole bots once and then took their
            // heads off, and it was only saving draw calls we no longer need:
            // three bots on screen cost about 300 calls, which is fine. A bot is
            // now the whole soldier, nothing missing.
            const fm = new StandardMaterial();
            fm.diffuse = new Color(0, 0, 0);
            fm.emissive = new Color(1, 0.82, 0.42);
            fm.emissiveIntensity = 2.6;
            fm.blendType = BLEND_ADDITIVE;
            fm.useLighting = false;
            fm.depthWrite = false;
            const flash = new Entity('BotFlash');
            flash.addComponent('render', { type: 'plane', material: fm, castShadows: false });
            flash.setLocalScale(0.26, 0.26, 0.26);
            flash.setLocalPosition(0.34, 1.32, 0.5);
            flash.enabled = false;
            holder.addChild(flash);
            holder.setPosition(spots[i][0], baseY, spots[i][1]);
            const t = {
                entity: holder, hp: 100, dead: false, flash: 0,
                box: { min: new Vec3(spots[i][0] - 0.45, baseY + 0.15, spots[i][1] - 0.45),
                       max: new Vec3(spots[i][0] + 0.45, baseY + 1.85, spots[i][1] + 0.45) }
            };
            // the rig ships with no animation clips, so the walk is procedural:
            // the legs swing from the distance he has actually travelled, which
            // is what stops him gliding across the snow like a statue
            const bones = {};
            const indexBones = (e) => { bones[e.name] = e; e.children.forEach(indexBones); };
            indexBones(body);
            const boneOf = (re) => { const k = Object.keys(bones).find((n) => re.test(n)); return k ? bones[k] : null; };
            const snap = (e) => { if (!e) return null; const a = e.getLocalEulerAngles(); return { x: a.x, y: a.y, z: a.z }; };
            const thighL = boneOf(/Bip01_L_Thigh/), thighR = boneOf(/Bip01_R_Thigh/);
            const calfL = boneOf(/Bip01_L_Calf/), calfR = boneOf(/Bip01_R_Calf/);
            const armL = boneOf(/Bip01_L_UpperArm/), armR = boneOf(/Bip01_R_UpperArm/);
            const footR = boneOf(/Bip01_R_Foot/);
            const walk = { phase: 0, thighL, thighR, calfL, calfR, armL, armR, footR,
                bTL: snap(thighL), bTR: snap(thighR), bCL: snap(calfL), bCR: snap(calfR),
                bAL: snap(armL), bAR: snap(armR), bFR: snap(footR) };
            const bot = { holder, body, flash, gun: botGun, chestWeapon: botChestW, target: t, name: names[i], spot: spots[i], nextFire: 0, respawnAt: 0, walk };
            t.onDeath = () => {
                t.dead = true;
                // he drops where he stood instead of blinking out: the body tips
                // over and settles, then disappears
                bot.dying = 0;
                // remember which way he was facing, so the body goes over backwards
                // away from the shot instead of always folding the same way
                try { bot.deathYaw = holder.getEulerAngles().y; } catch (e) { bot.deathYaw = 0; }
                this.kills++;
                this.score += 100;
                this.updateHud();
                this.addKill('YOU', bot.name);
                bot.respawnAt = performance.now() + 5000;
            };
            this.wp.targets.push(t);
            this._bots.push(bot);
        }
    }

    // A respawn re-arms the bots with armBotsQuiet, but the gate clearing did not:
    // the pause froze them mid-aim, and the instant the phone was upright again they
    // resumed firing while his thumbs were still off the glass. That is what he
    // described as "the screen flipped and I was dead". Same mechanism, shorter
    // window: he is re-orienting, not respawning, and the bots did not move.
    _rearmBotsQuiet(ms) {
        if (!this._bots || !this._bots.length) return;
        // never shorten a window that is already running: closing SET inside the
        // first three seconds of a match must not cut the opening quiet to 1.5 s
        this._botsQuiet = Math.max(this._botsQuiet || 0, performance.now() + (ms || 1500));
        for (const b of this._bots) b.nextFire = Math.max(b.nextFire || 0, this._botsQuiet + 150 + Math.random() * 500);
    }

    armBotsQuiet() {
        if (!this._bots || this._botsArmed) return;
        this._botsArmed = true;
        this._botsQuiet = performance.now() + 3000;
        for (const b of this._bots) b.nextFire = this._botsQuiet + 200 + Math.random() * 600;
        // the player is only put on his real spawn when play starts, so the bots
        // are placed relative to him now
        const p0 = this.player.getPosition();
        this.placeBotsAround(p0);
        // remember where that was: the very next frame is where the map drops him
        // on his spawn, and that jump has to be seen to re-place them
        this._botsPrevP = { x: p0.x, z: p0.z };
    }

    // one bot straight down his view, the other two off to the sides. Called
    // when play starts and again if he is teleported onto the real spawn.
    placeBotsAround(p) {
        if (!this._bots) return;
        let fx = 0, fz = -1;
        try {
            const f = this.camera.forward;
            const fl = Math.hypot(f.x, f.z) || 1;
            fx = f.x / fl; fz = f.z / fl;
        } catch (e) { }
        const rx = -fz, rz = fx;                       // right-hand side of his view
        // the near bot has to read as a person walking at him, not a dot: at
        // this camera's 78 degree vertical field of view a 1.9 m soldier is only
        // ~57 px tall at 8 m, so he spawns at 5 m and walks in to 4.2 m
        const layout = [[5, 0], [15, -7], [19, 8]];
        const holds = [4.2, 11, 12];
        for (let i = 0; i < this._bots.length; i++) {
            const spec = layout[i] || layout[0];
            const b = this._bots[i];
            b.holdDist = holds[i] || 11;
            const x = p.x + fx * spec[0] + rx * spec[1];
            const z = p.z + fz * spec[0] + rz * spec[1];
            b.holder.setPosition(x, p.y, z);
            const t = b.target;
            t.hp = 100; t.dead = false;
            t.box.min.set(x - 0.45, p.y + 0.15, z - 0.45);
            t.box.max.set(x + 0.45, p.y + 1.85, z + 0.45);
            b.holder.enabled = true;
        }
    }

    // if the start gesture never arrives (a reload while already playing, a
    // harness driving the page), the bots still have to wake up eventually
    botsSafetyArm(now) {
        // no timer: the bots only wake when he actually starts playing
        return;
    }

    updateBots(dt) {
        if (!this._bots || !this.player) return;
        const p = this.player.getPosition();
        const now = performance.now();
        const baseY = p.y;
        const cam = this.app.root.findByName('Camera') || null;
        this.botsSafetyArm(now);
        // the map drops him on his real spawn a moment after play starts: if he
        // jumps further than a frame of running, put the bots around the new spot
        const jump = this._botsPrevP ? Math.hypot(p.x - this._botsPrevP.x, p.z - this._botsPrevP.z) : 999;
        this._botsPrevP = { x: p.x, z: p.z };
        if (this._botsArmed && jump > 1.5) this.placeBotsAround(p);
        for (const b of this._bots) {
            const t = b.target;
            if (t.dead) {
                if (b.dying !== undefined && b.dying >= 0) {
                    // he lies there for three seconds, then the snow takes him over
                    // the last 0.4: one transform on the holder, no material change
                    const HOLD = 3.0, DROP = 0.4;
                    b.dying += dt * this.deathClockScale;
                    if (typeof window.__dustDeathClock === 'number') b.dying = window.__dustDeathClock;
                    if (window.DUST_DIAG) window.DUST_DIAG.death = b.dying;
                    // stagger, then go over backwards, then lie there a beat and
                    // sink. Call of Duty's bodies do not snap to the floor.
                    const STAG = 0.10, FALL = 0.52, REST = 0.70, SINK = 0.45;
                    const dy = b.deathYaw !== undefined ? b.deathYaw : b.holder.getEulerAngles().y;
                    let tip = 0, sink = 0;
                    if (b.dying < STAG) {
                        tip = -7 * (b.dying / STAG);
                    } else if (b.dying < STAG + FALL) {
                        const k = (b.dying - STAG) / FALL;
                        const e = 1 - Math.pow(1 - k, 3);
                        tip = -7 - 83 * e;
                    } else if (b.dying < STAG + FALL + REST) {
                        tip = -90;
                    } else {
                        const k = Math.min(1, (b.dying - STAG - FALL - REST) / SINK);
                        tip = -90;
                        // no sink at all. A body moving downward through the floor
                        // reads as a glitch every time it happens, and no reference
                        // frame shows one. The body simply lies there and is taken
                        // away when the pool needs the slot.
                        sink = 0;
                    }
                    b.holder.setEulerAngles(tip, dy, 0);
                    const q0 = b.holder.getPosition();
                    b.holder.setPosition(q0.x, baseY + 0.05 - sink, q0.z);
                    // (the 2.6 m drop that used to be here is gone: the body lies
                    // where it fell and is hidden when the clock runs out)
                    if (b.dying > HOLD) {
                        // remember the clock value at the moment he is hidden, so a
                        // probe can prove the body was not taken away early
                        b.hiddenClock = b.dying;
                        b.dying = -1;
                        b.holder.enabled = false;
                    }
                }
                if (now > b.respawnAt) {
                    // come back away from him, so he never has one in his face
                    let best = b.spot, bd = -1;
                    for (const sp of b.spot.length ? [b.spot] : [b.spot]) { /* keep the spawn */ }
                    const ang = Math.random() * Math.PI * 2;
                    const dist = 16 + Math.random() * 8;
                    best = [p.x + Math.cos(ang) * dist, p.z + Math.sin(ang) * dist];
                    b.holder.setPosition(best[0], baseY, best[1]);
                    t.hp = 100;
                    t.dead = false;
                    b.dying = undefined;
                    b.holder.setEulerAngles(0, b.holder.getEulerAngles().y, 0);
                    b.holder.enabled = true;
                    b.nextFire = now + 900;
                }
                continue;
            }
            const hp = b.holder.getPosition();
            const dx = p.x - hp.x, dz = p.z - hp.z;
            const d = Math.hypot(dx, dz) || 1;
            const hold = b.holdDist || 11;
            let moved = 0;
            // far away they run in, close up they walk: a bot that crawls at one
            // speed reads like a target dummy
            const speed = now < (this._botsQuiet || 0) ? 1.5 : (d > 18 ? 3.5 : 2.3);
            if (d > hold + 0.8) {
                // close the gap
                const step = Math.min(speed * dt, d - hold);
                b.holder.setPosition(hp.x + (dx / d) * step, baseY, hp.z + (dz / d) * step);
                moved = step;
            } else if (d < hold - 1.4) {
                // too close: back off a little
                const step = Math.min(1.2 * dt, hold - d);
                b.holder.setPosition(hp.x - (dx / d) * step, baseY, hp.z - (dz / d) * step);
                moved = step;
            } else {
                // in range: keep circling him instead of standing like a statue
                if (!b.strafeDir) { b.strafeDir = Math.random() < 0.5 ? 1 : -1; b.strafeLeft = 1.8 + Math.random() * 2.2; }
                // counted in game time, not wall clock: on a slow frame rate the
                // wall-clock version flipped direction far too often
                b.strafeLeft -= dt;
                if (b.strafeLeft <= 0) { b.strafeDir = -b.strafeDir; b.strafeLeft = 1.8 + Math.random() * 2.6; }
                const step = Math.min(1.45 * dt, 3);
                const sx2 = -dz / d, sz2 = dx / d;          // sideways in the yard
                const nx2 = hp.x + sx2 * step * b.strafeDir, nz2 = hp.z + sz2 * step * b.strafeDir;
                // do not strafe into a wall
                const blocked = this.voxel ? this.voxel.blocks(nx2, baseY + 0.9, nz2, baseY) : false;
                if (!blocked) {
                    b.holder.setPosition(nx2, baseY, nz2);
                    moved = step;
                } else {
                    b.strafeDir = -b.strafeDir;
                    b.strafeLeft = 1.2;
                }
            }
            this.animateBotWalk(b, moved, baseY);
            // face him, and lean back for a beat when the shot lands
            const flinch = t.flash > 0 ? (t.flash / 0.12) * 9 : 0;
            b.holder.setEulerAngles(-flinch, Math.atan2(dx, dz) * 180 / Math.PI + 180, 0);
            // hit box follows the body
            const np = b.holder.getPosition();
            t.box.min.set(np.x - 0.45, np.y + 0.15, np.z - 0.45);
            t.box.max.set(np.x + 0.45, np.y + 1.85, np.z + 0.45);
            // shoot back
            // he must be able to see him: a shot through a container reads as broken
            let canSee = true;
            if (this.wp && this.wp.voxel) {
                const eye = new Vec3(np.x, np.y + 1.5, np.z);
                const tgt = new Vec3(p.x, p.y + 1.0, p.z);
                const dv = tgt.sub(eye);
                const len = dv.length() || 1;
                dv.normalize();
                const solid = this.wp.voxel.raycast(eye, dv, len);
                canSee = !(solid > 0 && solid < len - 0.5);
            }
            // acquisition: how long from first sight to the first shot, and how long
            // the engagement ran. CoD Mobile is 0.35 s visible-to-kill and a kill
            // every 2.5-3 s in a busy stretch.
            if (canSee) {
                if (!b.seenAt) b.seenAt = now;
                if (b.acquireAt == null) b.acquireAt = b.seenAt + 250 + Math.random() * 150;
            } else {
                if (b.seenAt) {
                    const len = (b.lastShotAt || b.seenAt) - b.seenAt;
                    if (b.lastShotAt) window.DUST_ENGAGE = { acquireMs: Math.round((b.firstShotAt || 0) - b.seenAt), engageMs: Math.round(len) };
                    b.seenAt = 0; b.acquireAt = null; b.firstShotAt = 0; b.lastShotAt = 0;
                }
                b.nextFire = now + 250;
            }
            const engaged = this._engaged || (this.mv && (this.mv.speed > 0.6 || this.mv.state === 'sprint'));
            if (engaged) this._engaged = true;
            if (canSee && d < 30 && now > b.nextFire && now > (b.acquireAt || 0) && now > (this._botsQuiet || 0)) {
                if (!b.firstShotAt) b.firstShotAt = now;
                b.lastShotAt = now;
                b.nextFire = now + 700 + Math.random() * 500;
                b.flash.enabled = true;
                setTimeout(() => { b.flash.enabled = false; }, 70);
                this.botShot(d);
                if (Math.random() < 0.42) {
                    // angle of the shooter relative to where he is looking, so
                    // the damage arc points at the right side of the screen
                    let angDeg = 0;
                    if (cam) {
                        const f = cam.forward;
                        const fl = Math.hypot(f.x, f.z) || 1;
                        const fx = f.x / fl, fz = f.z / fl;
                        const vx = (np.x - p.x) / d, vz = (np.z - p.z) / d;
                        angDeg = Math.atan2(fx * vz - fz * vx, fx * vx + fz * vz) * 180 / Math.PI;
                    }
                    // remember who did it and from where: the death screen points
                    // the camera at him and prints his name
                    this._lastHit = { name: b.name, dx: np.x - p.x, dz: np.z - p.z, at: now };
                    this.takeDamage(6 + Math.random() * 6, angDeg);
                }
            }
        }
    }

    // ------------------------------------------------------------- audio
    // Bots used to fire in complete silence, which made the red flash read as a
    // glitch rather than as being shot at. Same synth as the weapon, quieter and
    // pitched down, and one short cue for a hit or a kill.
    _audioCtx() {
        const wp = this.wp;
        if (!wp) return null;
        // the one context: the sample player's, never a second one
        try { if (!wp.sfx) wp.warmAudio(); } catch (e) { }
        const ac = (wp.sfx && wp.sfx.ctx) || wp.audio;
        if (!ac) return null;
        if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { } }
        return ac;
    }

    // bots, hit cues and grenades go through the same master and limiter as the gun
    _audioOut() {
        const wp = this.wp;
        return (wp && wp.sfx && wp.sfx.master) || null;
    }

    botShot(dist) {
        const ac = this._audioCtx();
        if (!ac || ac.state !== 'running') return;
        const now = ac.currentTime;
        const dur = 0.17;
        const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) { const t = i / data.length; data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3); }
        const src = ac.createBufferSource();
        src.buffer = buf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1150, now);
        lp.frequency.exponentialRampToValueAtTime(240, now + dur);
        const g = ac.createGain();
        const vol = 0.18 * Math.max(0.22, 1 - (dist || 0) / 40);
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(lp); lp.connect(g); g.connect(this._audioOut() || ac.destination);
        src.start(now);
    }

    hitCue(kill) {
        const ac = this._audioCtx();
        if (!ac || ac.state !== 'running') return;
        const now = ac.currentTime;
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(kill ? 700 : 1150, now);
        g.gain.setValueAtTime(0.05, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        o.connect(g); g.connect(this._audioOut() || ac.destination);
        o.start(now); o.stop(now + 0.08);
    }

    // The player's own rig gets the same procedural cycle as the bots. In third
    // person his soldier used to slide across the snow with rigid legs, which is
    // exactly what he complained about in the enemies.
    setupPlayerWalk() {
        const bones = this.charBones;
        if (!bones) return;
        const bone = (re) => { const k = Object.keys(bones).find((n) => re.test(n)); return k ? bones[k] : null; };
        const snap = (e) => { if (!e) return null; const a = e.getLocalEulerAngles(); return { x: a.x, y: a.y, z: a.z }; };
        const thighL = bone(/Bip01_L_Thigh/), thighR = bone(/Bip01_R_Thigh/);
        const calfL = bone(/Bip01_L_Calf/), calfR = bone(/Bip01_R_Calf/);
        const armL = bone(/Bip01_L_UpperArm/), armR = bone(/Bip01_R_UpperArm/);
        const footR = bone(/Bip01_R_Foot/);
        this.playerWalk = { phase: 0, thighL, thighR, calfL, calfR, armL, armR, footR,
            bTL: snap(thighL), bTR: snap(thighR), bCL: snap(calfL), bCR: snap(calfR), bAL: snap(armL), bAR: snap(armR), bFR: snap(footR) };
    }

    updatePlayerWalk(dt) {
        const w = this.playerWalk;
        if (!w || !this.character) return;
        if (this.viewMode !== 'third') return;              // first person shows none of him
        const mv = this.mv;
        const speed = mv ? mv.speed : 0;
        const set = (bone, base, ax, v) => {
            if (!bone || !base) return;
            const a = { x: base.x, y: base.y, z: base.z };
            a[ax] = base[ax] + v;
            bone.setLocalEulerAngles(a.x, a.y, a.z);
        };
        const t = performance.now() / 1000;
        // stance: the body sinks into a crouch and tips over onto its front for
        // prone, pivoting at the feet so it does not float
        const cb = mv ? (mv.crouchBlend || 0) : 0;
        const pb = mv ? (mv.proneBlend || 0) : 0;
        const drop = cb * KNEEL_DROP + pb * 0.30;
        // 86 degrees, not 74: at 74 his hips stayed in the air and it read as a dive
        // rather than a body on the floor. The ground scan below keeps the bones
        // from sinking through it.
        const tip = cb * 14 + pb * 86;
        // Tip about the parent's right axis, not the rig's own X: the rig is Z-up
        // with a 180 yaw, so adding to its Euler X rolled him onto his side.
        if (!this._standQ) { this._standQ = new Quat(); this._standQ.setFromEulerAngles(-90, 180, 0); }
        const axis = new Vec3(1, 0, 0);
        const tipQ = new Quat();
        tipQ.setFromAxisAngle(axis, tip);
        // forward lean into the run, from the reference sheet: a slight pitch that
        // grows with speed and fades out the moment he crouches or goes prone
        // 0.20 rad is 11.5 degrees at full sprint: the reference leans into the run
        // with the shoulders ahead of the hips, and 0.10 read as bolt upright
        const leanAmt = Math.min(1, Math.max(0, (speed - 1.5) / 3.5)) * 0.20 * (1 - Math.min(1, cb + pb));
        const leanQ = new Quat();
        leanQ.setFromAxisAngle(axis, leanAmt);
        const q1 = new Quat();
        q1.mul2(tipQ, this._standQ);
        const outQ = new Quat();
        outQ.mul2(leanQ, q1);
        this.character.setRotation(outQ);
        // The root sits at his feet, so tipping him over leaves the body in the air.
        // Drop the body until its lowest bone touches the ground, measured, not guessed.
        if (cb > 0.02 || pb > 0.02) {
            const p = this.player.getPosition();
            let minY = Infinity;
            const scan = (n) => {
                if (n.name && n.name.charAt(0) === 'j_') {
                    const wp = n.getPosition();
                    if (wp.y < minY) minY = wp.y;
                }
                n.children.forEach(scan);
            };
            scan(this.character);
            if (isFinite(minY)) {
                const need = p.y + 0.03 - minY;
                if (need < 0) {
                    const lp = this.character.getLocalPosition();
                    this.character.setLocalPosition(lp.x, lp.y + need, lp.z);
                }
            }
        }
        // the rifle follows his aim pitch, clamped: a chest-mounted rifle that keeps
        // pointing at the floor while he looks up reads worse than a low one
        if (this.chestWeapon && this.character) this._updateChestWeapon(this.chestWeapon, this.character);
        // the cycle fades in over 0.18 s instead of switching on with the first
        // frame of movement: distance-driven legs otherwise snap to full stride
        const ampTarget = speed > 0.4 ? 1 : 0;
        if (this._legAmp == null) this._legAmp = ampTarget;
        const ampStep = dt > 0 ? dt / 0.18 : 1;
        this._legAmp = ampTarget > this._legAmp ? Math.min(ampTarget, this._legAmp + ampStep) : Math.max(ampTarget, this._legAmp - ampStep);
        const amp = this._legAmp;
        if (speed > 0.4) {
            // stride cadence from the reference: a 0.5 s cycle at about 5 m/s, which
            // is four steps a second. 2.5 rad per metre gives 0.51 s at 4.95 m/s;
            // the old 1.6 gave 0.79 s, a full third slower than the footage.
            w.phase += speed * dt * WALK_RAD_PER_M;
            const s = Math.sin(w.phase);
            // the planted foot lands under the body, not out in front of it: the
            // thigh swing is biased backwards so the forward reach is shorter than
            // the drive back, which is the thing that makes a run read heavy
            const bias = 8;
            // 34 degrees of thigh swing, not 28: the reference stride is longer
            // front to back, and the planted-foot bias grows with it
            set(w.thighL, w.bTL, 'y', s * WALK_THIGH_SWING * amp - bias * amp - (cb * 34 + pb * 0));
            set(w.thighR, w.bTR, 'y', -s * WALK_THIGH_SWING * amp - bias * amp - (cb * 34 + pb * 0));
            // the trailing heel comes up toward the seat in the reference: a 38 degree
            // knee bend read as a shuffle, so the bend is 95 now
            set(w.calfL, w.bCL, 'z', Math.max(0, -s) * WALK_KNEE_BEND * amp + (cb * 46 + pb * 8));
            set(w.calfR, w.bCR, 'z', Math.max(0, s) * WALK_KNEE_BEND * amp + (cb * 46 + pb * 8));
            // and the arms swing opposite the legs, which 10 degrees did not show
            set(w.armL, w.bAL, 'y', -s * WALK_ARM_SWING_L * amp + pb * 42);
            set(w.armR, w.bAR, 'y', s * WALK_ARM_SWING_R * amp - pb * 42);
            // body bob from the reference: 7 to 9 percent of body height. 0.126 m on
            // a 1.8 m body is 7 percent; ours was 0.045, about 2.5 percent, a third
            // of theirs. The weapon bob is a separate number and stays where it is.
            this.character.setLocalPosition(0, Math.abs(Math.sin(w.phase)) * WALK_BOB * amp - drop, 0);
        } else {
            // standing: a slow breath, so he is not a statue either
            // THE KNEEL, not a squat: the right knee goes down and back with the shin
            // folded under the seat, the left foot stays planted in front with the
            // shin vertical, and the torso stays upright. Measured on this rig: the
            // thigh folds on local Y and the left calf folds on local Z, which is why
            // the two sides do not use the same axis. A symmetric rotation of both
            // legs cannot put one knee down while the other foot plants, whatever the
            // numbers, which is what made the first attempt lie flat.
            set(w.thighR, w.bTR, 'y', cb * KNEEL_THIGH_R);
            set(w.calfR, w.bCR, 'z', cb * KNEEL_CALF_R);
            set(w.thighL, w.bTL, 'y', cb * KNEEL_THIGH_L);
            set(w.calfL, w.bCL, 'z', cb * KNEEL_CALF_L);
            if (w.footR && w.bFR) set(w.footR, w.bFR, 'y', cb * KNEEL_FOOT_R);
            set(w.armL, w.bAL, 'y', pb * 42); set(w.armR, w.bAR, 'y', -pb * 42);
            this.character.setLocalPosition(0, Math.sin(t * 1.1) * 0.008 - drop, 0);
        }
    }

    // The walk cycle: thighs swing opposite each other, the knee only bends one
    // way, the arms counter-swing and the body bobs on each step. Driven by
    // distance travelled, so a bot that is standing still does not walk on the spot.
    animateBotWalk(b, moved, baseY) {
        const w = b.walk;
        if (!w) return;
        if (moved <= 0) {
            // standing: legs back to rest, a slow breath so he is not a statue
            const t = performance.now() / 1000;
            const set0 = (bone, base) => { if (bone && base) bone.setLocalEulerAngles(base.x, base.y, base.z); };
            set0(w.thighL, w.bTL); set0(w.thighR, w.bTR); set0(w.calfL, w.bCL); set0(w.calfR, w.bCR);
            set0(w.armL, w.bAL); set0(w.armR, w.bAR);
            if (b.body) b.body.setLocalEulerAngles(-90, 180, 0);
            const p0 = b.holder.getPosition();
            b.holder.setPosition(p0.x, baseY + Math.sin(t * 1.1) * 0.008, p0.z);
            return;
        }
        w.phase += moved * WALK_RAD_PER_M;
        const s = Math.sin(w.phase);
        // measured on this rig: the thigh swings about its local Y and the knee
        // bends about its local Z. X is the twist axis and does nothing visible.
        const set = (bone, base, ax, v) => {
            if (!bone || !base) return;
            const a = { x: base.x, y: base.y, z: base.z };
            a[ax] = base[ax] + v;
            bone.setLocalEulerAngles(a.x, a.y, a.z);
        };
        // the same constants the player's own body uses, so the enemies cannot drift
        // back to a glide the way they did while the numbers lived in two places
        set(w.thighL, w.bTL, 'y', s * WALK_THIGH_SWING);
        set(w.thighR, w.bTR, 'y', -s * WALK_THIGH_SWING);
        set(w.calfL, w.bCL, 'z', Math.max(0, -s) * WALK_KNEE_BEND);
        set(w.calfR, w.bCR, 'z', Math.max(0, s) * WALK_KNEE_BEND);
        set(w.armL, w.bAL, 'y', -s * WALK_ARM_SWING_L);
        set(w.armR, w.bAR, 'y', s * WALK_ARM_SWING_R);
        // shoulders roll with the stride and the body rises on each step: from
        // the front, that sway is what reads as walking rather than gliding
        if (b.body) b.body.setLocalEulerAngles(-90, 180, s * WALK_SHOULDER_ROLL);
        // the bot's chest rifle is a scene node too, so it needs the same per-frame
        // placement the player's body gets
        const p = b.holder.getPosition();
        const bob = Math.abs(Math.sin(w.phase)) * WALK_BOB;
        b.holder.setPosition(p.x, baseY + bob, p.z);
    }

    // ------------------------------------------------------------- hud
    buildHud() {
        const wrap = document.createElement('div');
        wrap.id = 'fps-hud';
        wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#e8eef5;z-index:50;';
        // Call of Duty Mobile's in-match composition, scaled for a 780x390 phone:
        // score block top-left with the killfeed hanging under it, ammo in a bar
        // at the bottom centre-right, a thin health bar bottom-left, and nothing
        // else on screen. Panels are dark translucent chips with a thin accent
        // edge; the numbers carry the weight, the labels are small and spaced.
        // no borders anywhere: CoD's HUD is soft dark fills with white type
        const chip = 'background:rgba(8,12,17,.38);border:none;border-radius:4px;';
        wrap.innerHTML = `
          <div id="hud-top" style="position:absolute;top:calc(8px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));display:flex;flex-direction:column;gap:4px;align-items:flex-start;">
            <div style="${chip}padding:3px 9px 4px 8px;display:flex;align-items:baseline;gap:7px;">
              <span style="font-size:19px;font-weight:700;letter-spacing:.02em;line-height:1;color:#f2f7fc;text-shadow:0 1px 3px rgba(0,0,0,.95);">0</span>
              <span id="hud-score-label" style="font-size:8px;letter-spacing:.22em;color:#c6d8e6;text-shadow:0 1px 3px rgba(0,0,0,.95);">SCORE</span>
            </div>
            <div id="hud-state" style="display:none;">idle</div>
            <div id="hud-speed" style="display:none;">0.0 m/s</div>
            <div id="hud-health" style="display:none;">100 HP</div>
          </div>
          <div id="hud-pop" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.9);font:700 16px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.06em;color:#ffd9a3;opacity:0;text-shadow:0 1px 4px rgba(0,0,0,.95);pointer-events:none;transition:opacity 240ms ease-out,transform 240ms ease-out;">+100</div>
          <div id="hud-feed" style="position:absolute;top:calc(44px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));font-size:10.5px;line-height:1.55;text-shadow:0 1px 3px rgba(0,0,0,.9);letter-spacing:.02em;"></div>
          <div id="hud-dead" style="position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:rgba(20,0,0,.55);color:#ffd9c9;font-size:34px;letter-spacing:.18em;">YOU DIED<div id="hud-dead-by" style="font-size:15px;letter-spacing:.14em;margin-top:12px;color:#ffb59a;text-shadow:0 1px 3px rgba(0,0,0,.8);"></div><div style="font-size:13px;letter-spacing:.12em;margin-top:10px;opacity:.8">respawning</div></div>
          <div id="hud-ammo" style="position:absolute;right:calc(30% + env(safe-area-inset-right,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));display:flex;align-items:baseline;gap:5px;${chip}padding:3px 8px 4px 8px;">
            <span id="hud-ammo-mag" style="font-size:19px;font-weight:700;line-height:1;color:#f2f7fc;text-shadow:0 1px 3px rgba(0,0,0,.95);">30</span>
            <span style="font-size:11px;color:#c6d8e6;text-shadow:0 1px 3px rgba(0,0,0,.95);">/</span>
            <span id="hud-ammo-res" style="font-size:12px;color:#cfe0ee;text-shadow:0 1px 3px rgba(0,0,0,.95);">120</span>
            <span id="hud-ammo-name" style="font-size:9px;letter-spacing:.16em;color:#9fb6c9;margin-left:3px;text-shadow:0 1px 3px rgba(0,0,0,.95);">M4</span>
          </div>
          <canvas id="hud-map" width="132" height="132" style="position:absolute;right:calc(18px + env(safe-area-inset-right,0px));top:calc(18px + env(safe-area-inset-top,0px));width:76px;height:76px;border-radius:7px;background:rgba(8,12,17,.34);"></canvas>
          <div id="hud-hp" style="position:absolute;left:calc(10px + env(safe-area-inset-left,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:6px;">
            <span style="font-size:8px;letter-spacing:.2em;color:#dfeaf4;text-shadow:0 1px 3px rgba(0,0,0,.95);">HP</span>
            <div style="width:132px;height:6px;background:rgba(6,10,14,.66);box-shadow:0 1px 3px rgba(0,0,0,.55);border:none;border-radius:3px;overflow:hidden;">
              <div id="hud-hp-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#57d07a,#8fe6a4);"></div>
            </div>
            <span id="hud-hp-num" style="font-size:10px;color:#eaf3fa;text-shadow:0 1px 3px rgba(0,0,0,.95);">100</span>
          </div>
          <div style="position:absolute;left:50%;top:50%;width:3px;height:3px;margin:-1.5px 0 0 -1.5px;background:#eaf2ff;border-radius:50%;box-shadow:0 0 4px rgba(0,0,0,.9);"></div>
          <svg id="hud-hit" width="46" height="46" viewBox="0 0 46 46" style="position:absolute;left:50%;top:50%;margin:-23px 0 0 -23px;opacity:0;transform-origin:center;">
            <g stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"><line x1="9" y1="9" x2="16" y2="16"/><line x1="37" y1="9" x2="30" y2="16"/><line x1="9" y1="37" x2="16" y2="30"/><line x1="37" y1="37" x2="30" y2="30"/></g>
          </svg>
          <div id="hud-dmg" style="position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 68% 68% at center,rgba(150,0,0,0) 52%,rgba(150,0,0,.55) 100%);"></div>
          <div id="hud-arc" style="position:absolute;left:50%;top:50%;width:132px;height:132px;margin:-66px 0 0 -66px;border-radius:50%;border-top:3px solid rgba(255,70,70,.9);opacity:0;transform-origin:center;"></div>
          <div id="hud-hint" style="position:absolute;left:50%;bottom:70px;transform:translateX(-50%);font-size:13px;opacity:.9;text-shadow:0 1px 3px rgba(0,0,0,.8);">click to lock mouse &nbsp;|&nbsp; WASD move &nbsp; SHIFT sprint &nbsp; C slide &nbsp; SPACE jump &nbsp; RMB aim</div>
        `;
        (document.getElementById('stage') || document.body).appendChild(wrap);
        // the feed lives outside the HUD wrapper: inside it the rows never painted
        // rows go straight into the top-left block: an intermediate container,
        // for reasons this renderer keeps to itself, never painted its children
        const feed = wrap.querySelector('#hud-feed');
        this.hud = {
            score: wrap.querySelector('#hud-score-label'),
            scoreNum: wrap.querySelector('#hud-top span'),
            ammoMag: wrap.querySelector('#hud-ammo-mag'),
            ammoRes: wrap.querySelector('#hud-ammo-res'),
            ammoName: wrap.querySelector('#hud-ammo-name'),
            hpFill: wrap.querySelector('#hud-hp-fill'),
            map: wrap.querySelector('#hud-map'),
            slotAmmo: wrap.querySelector('#hud-slot-ammo'),
            hpNum: wrap.querySelector('#hud-hp-num'),
            health: wrap.querySelector('#hud-health'),
            dead: wrap.querySelector('#hud-dead'),
            state: wrap.querySelector('#hud-state'),
            speed: wrap.querySelector('#hud-speed'),
            ammo: wrap.querySelector('#hud-ammo'),
            hint: wrap.querySelector('#hud-hint'),
            hit: wrap.querySelector('#hud-hit'),
            pop: wrap.querySelector('#hud-pop'),
            dmg: wrap.querySelector('#hud-dmg'),
            arc: wrap.querySelector('#hud-arc'),
            feed: feed
        };
        this._hudTick = 0;
        this._killLine = 0;
        this.updateHud();
    }

    // the points for a kill, where he is looking: CoD holds it about 1.2 s. It is
    // the difference between a number ticking in the corner and "that was worth it".
    scorePop(points) {
        const el = this.hud && this.hud.pop;
        if (!el) return;
        el.textContent = '+' + Math.round(points || 0);
        el.style.transition = 'none';
        el.style.opacity = '1';
        el.style.transform = 'translate(-50%,-50%) scale(1.12)';
        clearTimeout(this._popT);
        clearTimeout(this._popFade);
        this._popT = setTimeout(() => {
            el.style.transition = 'opacity 240ms ease-out, transform 240ms ease-out';
            el.style.opacity = '0';
            el.style.transform = 'translate(-50%,-92%) scale(.94)';
        }, 1200);
    }

    // a confirmed hit flashes four ticks at the centre; a kill turns them orange
    hitmark(kill) {
        const el = this.hud && this.hud.hit;
        if (!el) return;
        const hold = this._hitHold || 40;
        this._hitHold = 0;
        const g = el.querySelector('g');
        if (g) g.setAttribute('stroke', kill ? '#ff8a3d' : '#ffffff');
        el.style.transition = 'none';
        el.style.opacity = '1';
        el.style.transform = kill ? 'scale(1.5)' : 'scale(1)';
        clearTimeout(this._hitT);
        this._hitT = setTimeout(() => {
            el.style.transition = 'opacity 160ms linear';
            el.style.opacity = '0';
        }, hold);
    }

    // red at the edges, stronger as health drops, plus an arc pointing at the
    // direction the hit came from for about a second
    takeDamage(amount, dirDeg) {
        const before = (this.health == null ? 100 : this.health);
        this.health = Math.max(0, before - amount);
        const lost = before - this.health;
        if (lost <= 0) return;   // nothing was taken: no flash, no arc
        // the flinch. A red edge and an arc tell him where it came from; only a
        // camera move tells him he was hit. 2.9 degrees up, gone in 120 ms.
        // Accumulate, never replace: the offset the previous hit has already put
        // into mv.pitch is taken back out first, or a second hit inside 120 ms
        // strands it and a sustained burst walks his view up for good.
        if (this.mv) {
            const prev = this._jolt;
            if (prev && prev.off) this.mv.pitch -= prev.off;
            this._jolt = { at: performance.now(), amp: 0.05, off: 0 };
        }
        const k = 1 - this.health / 100;
        // a short flash per hit, edge only: holding a red wash over the middle of
        // the frame while health is low costs the player the picture
        const dmg = this.hud && this.hud.dmg;
        if (dmg) {
            dmg.style.transition = 'none';
            dmg.style.opacity = String(0.22 + 0.12 * Math.min(1, k * 1.6));
            clearTimeout(this._dmgT);
            this._dmgT = setTimeout(() => {
                dmg.style.transition = 'opacity 380ms ease-out';
                dmg.style.opacity = '0';
            }, 40);
        }
        const arc = this.hud && this.hud.arc;
        if (arc && typeof dirDeg === 'number') {
            arc.style.transition = 'none';
            arc.style.transform = 'rotate(' + dirDeg.toFixed(0) + 'deg)';
            // it fills as he is worn down, so by the time it kills him it is
            // already at full instead of appearing at the moment of death
            arc.style.opacity = String(Math.min(1, 0.45 + 0.55 * Math.min(1, k * 1.5)));
            clearTimeout(this._arcT);
            this._arcT = setTimeout(() => {
                arc.style.transition = 'opacity 400ms ease-out';
                arc.style.opacity = '0';
            }, 700);
        }
        if (this.health <= 0) this.die();
    }

    setPaused(v) {
        v = !!v;
        if (v === this.paused) return;
        const now = performance.now();
        this.paused = v;
        if (v) {
            this._pausedAt = now;
            // the gate takes the thumb off AIM without a touch-up, so the aim has to
            // be released here or he resumes still scoped
            if (this.mv) this.mv.ads = false;
            return;
        }
        const shift = now - (this._pausedAt || now);
        this._pausedAt = 0;
        // The gate just cleared. Give him 1.5 s before the bots can fire again, and
        // drop every held input: a WebView that swallowed the touch-up while the
        // layer was hidden would otherwise leave him running forward on resume.
        this._rearmBotsQuiet(1500);
        try { if (this.mv && this.mv.setTouchMove) this.mv.setTouchMove(0, 0, 0); } catch (e) { }
        try { if (this.wp && this.wp.setFiring) this.wp.setFiring(false); } catch (e) { }
        try { if (this.touch && this.touch.releaseAll) this.touch.releaseAll(); } catch (e) { }
        // every clock that was running gets its remaining time back
        if (this._dead && this._deadUntil) this._deadUntil += shift;
        if (this._deathCut) this._deathCut.at += shift;
        try { if (this.wp && this.wp.shiftTimers) this.wp.shiftTimers(shift); } catch (e) { }
        // the grenade fuse is deliberately NOT shifted: g.t counts UP toward g.fuse
        // and the whole sim is frozen while paused, so nothing advanced and nothing
        // needs giving back. Subtracting here moved a count-up clock backwards and
        // the Math.max clamp handed any long pause a fresh fuse.
    }

    // what the player holds: ammo readout, crosshair and the first-person weapon.
    // Everything else on the HUD is match information and stays up on death.
    setCombatHud(on) {
        const h = this.hud;
        if (h) {
            if (h.ammo) h.ammo.style.display = on ? 'flex' : 'none';
            if (h.hit) h.hit.style.opacity = on ? h.hit.style.opacity : '0';
            if (h.hint) h.hint.style.display = on ? '' : 'none';
        }
        try { if (this.viewmodelEntity) this.viewmodelEntity.enabled = !!on; } catch (e) { }
    }

    die() {
        if (this._dead) return;
        this._dead = true;
        this.health = 0;
        this.deaths = (this.deaths || 0) + 1;
        this.updateHud();
        const el = this.hud && this.hud.dead;
        if (el) {
            el.style.display = 'flex';
            const nm = el.querySelector('#hud-dead-by');
            if (nm) {
                // same construction as the feed row: two isolated runs
                const label = (this._lastHit && this._lastHit.name) || '';
                nm.textContent = '';
                if (label) {
                    const a = document.createElement('span');
                    a.textContent = 'KILLED BY';
                    a.setAttribute('dir', 'ltr');
                    a.style.cssText = 'display:inline-block;unicode-bidi:isolate;';
                    const b2 = document.createElement('span');
                    b2.textContent = label;
                    b2.setAttribute('dir', 'auto');
                    b2.style.cssText = 'display:inline-block;unicode-bidi:isolate;margin-left:4px;';
                    nm.appendChild(a); nm.appendChild(b2);
                }
            }
        }
        // the weapon goes with him, the ammo with it; score, minimap and the
        // killfeed stay up, which is what CoD does
        this.setCombatHud(false);
        // out of the sight the moment he dies, not at the respawn: the death fall
        // plays with the FOV zoomed and the sight up otherwise, for the whole fall
        if (this.mv) this.mv.ads = false;
        // the red arc is at full when it kills him, and it stays there while the
        // panel is up instead of fading out under it
        if (this.hud && this.hud.arc) {
            clearTimeout(this._arcT);
            this.hud.arc.style.transition = 'none';
            this.hud.arc.style.opacity = '1';
        }
        // and the red vignette builds underneath the whole fall instead of flashing
        if (this.hud && this.hud.dmg) {
            clearTimeout(this._dmgT);
            this.hud.dmg.style.transition = 'opacity 450ms ease-out';
            this.hud.dmg.style.opacity = '0.62';
        }
        // The death FALL, not a whip and not a still frame. Timed off the reference:
        // the hit throws his view up and rolls it, the ground leaves the frame, and
        // by half a second he is down at ground level and stays there. No yaw toward
        // the killer: turning his head is the thing that read as a glitch.
        // Driven through the movement controller's own inputs (pitch, tilt, eye
        // height), so the camera write path is not touched.
        this._deathTurn = null;
        this._deathCut = null;
        const mv0 = this.mv;
        this._fall = (mv0 && mv0.pitch != null) ? {
            t0: performance.now(),
            pitch: mv0.pitch, eye: mv0.standEyeHeight,
            tiltLerp: mv0.tiltLerp, eyeNow: mv0.eye
        } : null;
        if (this._fall && mv0) {
            // the roll is written every frame from update(); a strafe tilt would pull
            // it back to level, so the tilt chase is switched off for the fall
            mv0.tiltLerp = 0;
        }
        // a deadline, not a timer: the respawn has to freeze with the match while the
        // phone is upright, and a live setTimeout would fire behind the gate
        clearTimeout(this._respawnT);
        this._respawnT = null;
        this._deadUntil = performance.now() + 3000;
        const respawnNow = () => {
            if (el) el.style.display = 'none';
            this._dead = false;
            this._deathTurn = null;
            // hand the movement controller its own inputs back
            if (this._fall && this.mv) {
                this.mv.pitch = 0;
                this.mv.tilt = 0;
                this.mv.tiltLerp = this._fall.tiltLerp;
                this.mv.standEyeHeight = this._fall.eye;
                this.mv.eye = this._fall.eyeNow;
            }
            this._fall = null;
            this._jolt = null;
            // he comes back at the hip, never scoped
            if (this.mv) this.mv.ads = false;
            // the cut holds the view on the killer, so it has to be released with the
            // respawn or he comes back facing the man who shot him for the rest of the match
            this._deathCut = null;
            this.nadeCount = 2;                 // two a life, as CoD gives them
            // he comes back facing the way the spawn faces, not the way the man who
            // shot him was standing
            if (this.mv && this._spawnYaw != null) this.mv.yaw = this._spawnYaw;
            this.setCombatHud(true);
            this.health = 100;
            // a full-health player must never still be showing the red damage arc
            if (this.hud && this.hud.arc) { clearTimeout(this._arcT); this.hud.arc.style.opacity = '0'; }
            if (this.hud && this.hud.dmg) { clearTimeout(this._dmgT); this.hud.dmg.style.opacity = '0'; }
            const s = this.spawn;
            // the spawn's own height, never his current one: dying off the map
            // used to put him back in mid-air, still falling
            if (s) this.player.setPosition(s.x, (this.spawnY != null ? this.spawnY : ((this.groundY || 0) + 0.05)), s.z);
            if (this.mv) { this.mv.vel.y = 0; this.mv.speed = 0; }
            if (this._bots) {
                this._botsArmed = false;
                this.armBotsQuiet();
            }
            this.updateHud();
            try { if (window.DUST_PROFILE) window.DUST_PROFILE.paint(); } catch (e) { }
        };
        this._respawn = respawnNow;
    }

    // ---------------------------------------------------------------- online
    // Peer to peer. The host is authoritative: it owns the bots and every health
    // value, the guest sends its own transform and its shots and renders whatever
    // the host tells it. State goes out at 18 Hz and is interpolated on arrival.
    netEvent(state, reason, peer) {
        this._netPeer = peer || '';
        this._netState = state;
        if (state === 'connected') { this._netWasConnected = true; this._netStart(); }
        else if (state === 'failed' || state === 'idle') this._netStop();
    }

    _netStart() {
        const net = window.DUST_NET;
        if (!net || this._netOn) return;
        this._netOn = true;
        this._netStartSend();
        this._netIsHost = net.role === 'host';
        // nothing arrives unless the transport is told where to put it
        net.onData = (m) => { try { this._netData(m); } catch (e) { } };
        // a first online match is a duel: bots are off while online, because two
        // clients running their own bots would disagree about everything
        if (this._bots) for (const b of this._bots) { b.holder.enabled = false; }
        this._botsOnlineOff = true;
        this._netTick = 0;
        this._netRtt = null;
        this._netPingAt = 0;
        this._makeRemote();
        this._guestHp = 100;
        // the remote body becomes a real target, so the ordinary fire path can hit
        // him: same raycast, same aim assist, same blood. Its box follows the
        // interpolated position every frame.
        const rEnt = this._remote ? this._remote.entity : null;
        this._netTarget = { remote: true, entity: rEnt, hp: 100, dead: false, flash: 0, box: { min: new Vec3(0, 0, 0), max: new Vec3(0, 0, 0) } };
        if (this.wp && this.wp.targets) this.wp.targets.push(this._netTarget);
        if (this.wp) {
            this.wp.onShotFired = (o, d) => { try { this._netShotFired(o, d); } catch (e) { } };
            this.wp.onRemoteHit = (dmg, at) => { try { this._netRemoteHit(dmg, at); } catch (e) { } };
        }
        // their voice arrives on the audio transceiver that was negotiated with the
        // connection. Poll it for a few seconds after connect: the receiver's track
        // only becomes live once the other side swaps a microphone into it.
        net.onVoice = (stream) => { try { this._netVoice(stream); } catch (e) { } };
        let tries = 0;
        const grabVoice = () => {
            if (!this._netOn) return;
            try { const st = net.remoteAudio && net.remoteAudio(); if (st) this._netVoice(st); } catch (e) { }
            if (++tries < 40) setTimeout(grabVoice, 1500);
        };
        setTimeout(grabVoice, 1200);
        this._netSay('hello', { name: net._name || '' });
        this._netPingAt = performance.now();
        this._netSay('ping', { ts: this._netPingAt });
    }

    // a short line on screen, because a dropped match with no words is a dead end
    _toast(text, ms) {
        try {
            let el = document.getElementById('dust-toast');
            if (!el) {
                el = document.createElement('div');
                el.id = 'dust-toast';
                // Below the death screen, never on it. At 54% the middle of the toast
                // sat on the "respawning" line, so a drop while he was dead covered the
                // one line that told him what was happening. Anchored to the bottom
                // instead: under the respawn text at every phone height, and above the
                // FIRE and stick discs.
                // Three things this box must never do: sit on the death screen, eat a tap
                // meant for a control, or draw over the settings screen. pointer-events
                // none is the whole of the tap problem - nothing in it is tappable - and
                // z-index 130 puts it under the settings panel (160) and above the
                // controls (60), so it can never cover the screen he is changing.
                el.style.cssText = 'position:fixed;left:50%;top:63%;transform:translateX(-50%);z-index:130;pointer-events:none;' +
                    'padding:10px 16px;border-radius:6px;background:rgba(8,12,16,.88);border:1px solid rgba(255,120,90,.55);' +
                    'color:#ffd9cf;font:600 13px/1.5 ui-monospace,Menlo,monospace;text-align:center;max-width:52vw;';
                document.body.appendChild(el);
            }
            el.textContent = text;
            el.style.display = 'block';
            clearTimeout(this._toastT);
            this._toastT = setTimeout(() => { el.style.display = 'none'; }, ms || 4000);
        } catch (e) { }
    }

    _netStop() {
        this._netOn = false;
        this._netStopSend();
        // back to a normal match: the bots return and he is told what happened
        try {
            if (this._botsOnlineOff && this._bots) {
                for (const b of this._bots) { b.holder.enabled = true; b.target.dead = false; b.target.hp = 100; b.dying = -1; }
                this._botsOnlineOff = false;
                this.armBotsQuiet();
            }
        } catch (e) { }
        if (this._netWasConnected) { this._toast('انقطع الاتصال. رجعت للعب مع البوتات', 5000); this._netWasConnected = false; }
        try {
            if (this._netTarget && this.wp && this.wp.targets) {
                const i = this.wp.targets.indexOf(this._netTarget);
                if (i >= 0) this.wp.targets.splice(i, 1);
            }
            this._netTarget = null;
        } catch (e) { }
        try { if (window.DUST_NET) window.DUST_NET.onData = null; } catch (e) { }
        if (this._remote) { this._remote.entity.enabled = false; }
    }

    _netSay(t, obj) {
        const net = window.DUST_NET;
        if (!net || !this._netOn) return;
        net.send(Object.assign({ t }, obj || {}));
    }

    _netData(m) {
        if (!m || !m.t) return;
        if (m.t === 'ping') { this._netSay('pong', { ts: m.ts }); return; }
        if (m.t === 'pong') { this._netRtt = Math.round(performance.now() - m.ts); return; }
        if (m.t === 'hello') { this._netPeer = m.name || this._netPeer; return; }
        if (m.t === 'p') { this._netRemoteState(m); return; }
        if (m.t === 'shot') { this._netRemoteShot(m); return; }
        if (m.t === 'hp') { this._netHp(m); return; }
        if (m.t === 'respawn') { this._guestHp = 100; return; }
        if (m.t === 'hit') { this._netHit(m); return; }
        if (m.t === 'death') { if (m.who === 'guest' && !this._dead) this.die(); return; }
    }

    // the other phone's body, driven by what it sends
    _makeRemote() {
        if (this._remote) { this._remote.entity.enabled = true; return this._remote; }
        if (!this.character) return null;
        let clone = null;
        try { clone = this.character.clone(); } catch (e) { clone = null; }
        if (!clone) return null;
        clone.name = 'RemotePlayer';
        clone.enabled = true;
        this.world.addChild(clone);
        this._remote = {
            entity: clone,
            from: { x: 0, y: 0, z: 0, yaw: 0 },
            to: { x: 0, y: 0, z: 0, yaw: 0 },
            t: 1, speed: 0, lastX: 0, lastZ: 0, phase: 0
        };
        return this._remote;
    }

    _netRemoteState(m) {
        this._netRecv = (this._netRecv || 0) + 1;
        const r = this._remote || this._makeRemote();
        if (!r) return;
        // The window the body is drawn over is the gap we actually measured between
        // two packets, not a fixed 0.09 s. A fixed window snaps at every late
        // packet; this one speeds up when packets are close and stretches when they
        // are far apart. Floored so a burst does not make the move instant, capped
        // so one long gap does not make the body crawl for a second.
        const nowMs = performance.now();
        const prevAt = r.lastAt || 0;
        const raw = prevAt ? (nowMs - prevAt) / 1000 : 0.09;
        r.gap = Math.min(0.30, Math.max(0.05, raw));
        r.lastAt = nowMs;
        // start from the body as it is drawn right now, not from the last target:
        // a packet that arrives mid-slide blends back instead of teleporting
        const cur = r.drawn || r.from;
        // How long the slide takes is proportional to how far he has to move. A 5 cm
        // step should take about one packet interval; a 10 m correction must not cross
        // the map in 83 ms, which is what a fixed window did (2 m per frame at 60 fps).
        const jump = Math.hypot(m.x - cur.x, m.z - cur.z);
        r.slide = Math.min(0.35, Math.max(0.05, r.gap * (1 + jump / 0.9)));
        r.from.x = cur.x; r.from.y = cur.y; r.from.z = cur.z; r.from.yaw = cur.yaw;
        const dtp = Math.max(0.02, raw);
        r.vx = (m.x - cur.x) / dtp;
        r.vy = (m.y - cur.y) / dtp;
        r.vz = (m.z - cur.z) / dtp;
        r.to.x = m.x; r.to.y = m.y; r.to.z = m.z; r.to.yaw = m.yaw;
        r.t = 0;
    }

    // The position stream runs on real time, not on frames. It used to be a dt
    // accumulator inside the render loop, which meant a phone running at 15 fps
    // could only ever send 15 packets a second however fast the game wanted them,
    // and the other player stuttered exactly on the devices that needed it most.
    _netStartSend() {
        if (this._netSendTimer) return;
        this._netSendTimer = setInterval(() => {
            if (!this._netOn || this.paused) return;
            try {
                const p = this.player.getPosition();
                this._netSay('p', { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +(this.mv ? this.mv.yaw : 0).toFixed(3) });
            } catch (e) { }
        }, 55);
    }

    _netStopSend() {
        if (this._netSendTimer) { clearInterval(this._netSendTimer); this._netSendTimer = null; }
    }

    // A shot fired on this phone. Damage is decided by the ordinary target path:
    // the remote body is in wp.targets, so a shot that hits it calls _netRemoteHit.
    // This message is cosmetic only - the other phone plays the report and shows
    // the tracer. It carries no damage and nobody resolves it as a hit.
    _netShotFired(o, d) {
        if (!this._netOn || this._netIsHost) return;
        this._netSay('shot', { o: [+o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2)], d: [+d.x.toFixed(3), +d.y.toFixed(3), +d.z.toFixed(3)] });
    }

    // The guest reports that it hit us. The host checks the claim before it costs
    // anyone health: the point has to be inside our own body, inside the weapon's
    // range, not a repeated shot id, and not faster than the gun can fire.
    _netHit(m) {
        if (!this._netIsHost || !m || !m.at) return;
        const now = performance.now();
        // 1. a shot id may only be used once
        this._netSeen = this._netSeen || new Set();
        if (m.id != null) {
            if (this._netSeen.has(m.id)) return;
            this._netSeen.add(m.id);
            if (this._netSeen.size > 96) { const first = this._netSeen.values().next().value; this._netSeen.delete(first); }
        }
        // 2. no faster than a trigger can physically pull: 40 ms floor
        if (now - (this._netLastHit || 0) < 40) return;
        // 3. the point has to be inside the body the host knows it has
        const p = this.player.getPosition();
        const x = m.at[0], y = m.at[1], z = m.at[2];
        const inside = x > p.x - 0.6 && x < p.x + 0.6 && z > p.z - 0.6 && z < p.z + 0.6 && y > p.y - 0.2 && y < p.y + 2.0;
        if (!inside) return;
        // No range clause: the box above is 1.2 m, so the point is already at most
        // 1.2 m from the centre and every weapon reaches 22 m or more. It could never
        // fire, and a check that never fires is not a check.
        this._netLastHit = now;
        this.takeDamage(m.dmg || 30, null);
        this._netSay('hp', { who: 'host', hp: this.health });
        if (this.health <= 0) this._netSay('death', { who: 'host' });
    }

    // the guest's shot arrives here: the host tests it against its own body
    _netVoice(stream) {
        if (!stream) return;
        let el = this._voiceEl;
        if (!el) {
            el = document.createElement('audio');
            el.id = 'dust-voice';
            el.autoplay = true;
            el.playsInline = true;
            el.style.display = 'none';
            document.body.appendChild(el);
            this._voiceEl = el;
        }
        el.srcObject = stream;
        el.muted = !!this._peerMuted;
        try { el.play().catch(() => { }); } catch (e) { }
    }

    setPeerMuted(on) {
        this._peerMuted = !!on;
        if (this._voiceEl) this._voiceEl.muted = this._peerMuted;
    }

    // A hit on the other phone's body. The shooter's own raycast found it, through
    // the same path every bullet uses. The host decides what it is worth.
    _netRemoteHit(dmg, at) {
        if (!this._netOn) return;
        if (this._netIsHost) {
            // the host hit the guest: it owns that health, so it applies it here
            this._guestHp = Math.max(0, (this._guestHp == null ? 100 : this._guestHp) - dmg);
            this._netSay('hp', { who: 'guest', hp: this._guestHp });
            if (this._guestHp <= 0) this._netSay('death', { who: 'guest' });
            return;
        }
        this._netShotId = (this._netShotId || 0) + 1;
        this._netSay('hit', {
            id: this._netShotId,
            dmg: Math.round(dmg),
            at: [+at.x.toFixed(2), +at.y.toFixed(2), +at.z.toFixed(2)],
            range: (this.wp && this.wp.range) || 120
        });
    }

    _netHp(m) {
        if (!m) return;
        if (m.who === 'host') { this._peerHp = m.hp; return; }
        if (m.who !== 'guest') return;
        const hp = Math.max(0, Math.min(100, m.hp));
        this.health = hp;
        this.updateHud();
        if (hp <= 0 && !this._dead) this.die();
    }

    _netRemoteShot(m) {
        // the other phone fired: the report and the tracer, nothing else. Damage is
        // decided by their own raycast and reported as a hit, which the host checks.
        try { if (this.sfx) this.sfx.burst({ dur: 0.16, gain: 0.4, f0: 2400, f1: 420, pow: 3.2 }); } catch (e) { }
    }

    _netUpdate(dt) {
        if (!this._netOn) return;
        const net = window.DUST_NET;
        if (!net) return;
        // the body goes out on its own real-time timer (_netStartSend), never on a frame
        // round trip, once a second, for the panel
        const now = performance.now();
        if (now - (this._netPingAt || 0) > 1000) { this._netPingAt = now; this._netSay('ping', { ts: now }); }
        // and the other phone's body, interpolated rather than snapped
        const r = this._remote;
        if (r && r.entity && r.entity.enabled) {
            if (r.t < 1) r.t = Math.min(1, r.t + dt / (r.slide || r.gap || 0.09));
            const k = r.t * r.t * (3 - 2 * r.t);   // smoothstep
            let x = r.from.x + (r.to.x - r.from.x) * k;
            let y = r.from.y + (r.to.y - r.from.y) * k;
            let z = r.from.z + (r.to.z - r.from.z) * k;
            const yaw = r.from.yaw + (r.to.yaw - r.from.yaw) * k;
            // A missing packet holds him exactly where he was. Freeze reads as a stall,
            // which is honest; extrapolation walks him into walls and then snaps back.
            r.drawn = { x, y, z, yaw };
            const dx = x - r.lastX, dz = z - r.lastZ;
            r.speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
            r.lastX = x; r.lastZ = z;
            this._netApplied = (this._netApplied || 0) + 1;
            // the hitbox follows the body that is drawn, not the last packet
            const nt = this._netTarget;
            if (nt) {
                nt.box.min.set(x - 0.45, y + 0.05, z - 0.45);
                nt.box.max.set(x + 0.45, y + 1.85, z + 0.45);
                nt.dead = false;
            }
            r.entity.setPosition(x, y, z);
            r.entity.setEulerAngles(0, yaw * 180 / Math.PI, 0);
        }
    }

    // ------------------------------------------------------------- grenades
    // One type: a frag with an arc, a 2.5 s fuse, damage that falls off with
    // distance and a blast he can see. Thrown from the JUMP disc on a long press.
    throwGrenade() {
        if (!this.grenadeReady()) return false;
        if ((this.nadeCount || 0) <= 0) return false;
        this.nadeCount--;
        const cam = this.wp && this.wp.entity;
        if (!cam) return false;
        this._nadeCd = performance.now() + 700;
        const f = cam.forward.clone();
        const o = cam.getPosition().clone();
        const ent = new Entity('Grenade');
        ent.addComponent('render', { type: 'sphere', material: this._nadeMat(), castShadows: false });
        ent.setLocalScale(0.16, 0.16, 0.16);
        ent.setPosition(o.x + f.x * 0.6, o.y + f.y * 0.6, o.z + f.z * 0.6);
        this.world.addChild(ent);
        const g = { ent, fuse: 2.5, t: 0, vel: new Vec3(f.x * 19 + (this.mv ? 0 : 0), f.y * 19 + 5.2, f.z * 19) };
        this._nades.push(g);
        return true;
    }

    grenadeReady() {
        return !(this._nadeCd && performance.now() < this._nadeCd);
    }

    _nadeMat() {
        if (!this._nadeM) {
            this._nadeM = new StandardMaterial();
            this._nadeM.diffuse = new Color(0.16, 0.19, 0.14);
            this._nadeM.metalness = 0.5;
            this._nadeM.gloss = 0.4;
            this._nadeM.update();
        }
        return this._nadeM;
    }

    _blastMat() {
        if (!this._blastM) {
            this._blastM = new StandardMaterial();
            this._blastM.emissive = new Color(1.0, 0.55, 0.16);
            this._blastM.diffuse = new Color(0.3, 0.12, 0.02);
            this._blastM.opacity = 0.85;
            this._blastM.blendType = BLEND_NORMAL;
            this._blastM.useFog = false;
            this._blastM.update();
        }
        return this._blastM;
    }

    updateGrenades(dt) {
        if (!this._nades || !this._nades.length) return;
        const ground = (this.groundY != null ? this.groundY : 0) + 0.08;
        for (let i = this._nades.length - 1; i >= 0; i--) {
            const g = this._nades[i];
            g.t += dt;
            g.vel.y -= 18 * dt;
            const p = g.ent.getPosition();
            let nx = p.x + g.vel.x * dt, ny = p.y + g.vel.y * dt, nz = p.z + g.vel.z * dt;
            // the map is solid: stop it on a wall rather than through it
            try {
                if (this.voxel && this.voxel.blocks && this.voxel.blocks(nx, ny, nz, ny - 0.08)) { nx = p.x; nz = p.z; g.vel.x *= -0.35; g.vel.z *= -0.35; }
            } catch (e) { }
            if (ny < ground) { ny = ground; g.vel.y = -g.vel.y * 0.32; g.vel.x *= 0.62; g.vel.z *= 0.62; if (Math.abs(g.vel.y) < 1.2) g.vel.y = 0; }
            g.ent.setPosition(nx, ny, nz);
            if (g.t >= g.fuse) { this._nades.splice(i, 1); this.explode(nx, ny, nz, g.ent); }
        }
    }

    explode(x, y, z, ent) {
        const R = 6.5, MAX = 120;
        // the flash: a sphere that swells and goes out
        const blast = new Entity('Blast');
        blast.addComponent('render', { type: 'sphere', material: this._blastMat(), castShadows: false });
        blast.setPosition(x, y, z);
        blast.setLocalScale(0.4, 0.4, 0.4);
        this.world.addChild(blast);
        // the fireball steps per frame rather than by the wall clock: a starved frame
        // loop used to jump straight to the end and the blast never drew at all
        let k = 0;
        const grow = () => {
            k += 0.11;
            if (k >= 1) { blast.destroy(); return; }
            // the visible fireball reaches the damage radius, so what you see is what
            // hurts: the sphere primitive has radius 0.5, so scale 2*R is radius R
            const s = 0.4 + k * R * 2.0;
            blast.setLocalScale(s, s, s);
            requestAnimationFrame(grow);
        };
        requestAnimationFrame(grow);
        try { if (this.wp && this.wp._puff) this.wp._puff('spark', new Vec3(x, y, z), { pool: 14, from: 0.1, to: 0.5, alpha: 0.8, life: 0.4, rise: 2.2 }); } catch (e) { }
        if (ent) setTimeout(() => { try { ent.destroy(); } catch (e) { } }, 60);
        // Line of sight: the grenade's own flight stops on the map, so damage must
        // too, or a nade that bounces off a wall hurts everyone behind it. This is
        // the same DDA the flight and the bullets use, not a second probe.
        const los = (tx, ty, tz) => {
            if (!this.voxel || !this.voxel.raycast) return true;
            const dx = tx - x, dy = ty - y, dz = tz - z;
            const d = Math.hypot(dx, dy, dz);
            if (d < 0.35) return true;                 // the blast is on top of them
            const dir = new Vec3(dx / d, dy / d, dz / d);
            try { return this.voxel.raycast(new Vec3(x, y, z), dir, d - 0.25) < 0; } catch (e) { return true; }
        };
        // damage by distance, plates and bots alike
        const list = (this.wp && this.wp.targets) || [];
        for (const t of list) {
            if (t.dead || !t.box) continue;
            const cx = (t.box.min.x + t.box.max.x) / 2, cy = (t.box.min.y + t.box.max.y) / 2, cz = (t.box.min.z + t.box.max.z) / 2;
            const d = Math.hypot(cx - x, cy - y, cz - z);
            if (d > R || !los(cx, cy, cz)) continue;
            const dmg = MAX * (1 - d / R);
            t.hp -= dmg;
            t.flash = 0.12;
            const killed = t.hp <= 0;
            if (killed && t.onDeath) t.onDeath();
        }
        // and to him, if he stayed in it
        const pp = this.player && this.player.getPosition();
        if (pp) {
            const d = Math.hypot(pp.x - x, pp.y + 0.9 - y, pp.z - z);
            if (d < R && this.health > 0 && los(pp.x, pp.y + 0.9, pp.z)) this.takeDamage(MAX * (1 - d / R), null);
        }
    }

    // debug aid for a browser that cannot take pointer lock: aim at the nearest
    // live plate and fire, holding the hitmarker long enough to be photographed
    debugFireAtTarget() {
        const wp = this.wp, mv = this.mv;
        if (!wp || !mv || !wp.targets) return false;
        const cp = wp._camPos(new Vec3());
        let best = null, bd = 1e9;
        for (const t of wp.targets) {
            if (t.dead) continue;
            const c = t.entity.getPosition();
            const d = Math.hypot(c.x - cp.x, c.y - cp.y, c.z - cp.z);
            if (d < bd) { bd = d; best = t; }
        }
        if (!best) return false;
        const c = best.entity.getPosition();
        const dx = c.x - cp.x, dy = c.y - cp.y, dz = c.z - cp.z;
        const flat = Math.hypot(dx, dz) || 1;
        // the yaw and pitch sign conventions on this rig were never worth
        // trusting, so try the four yaw candidates and both pitch signs, read
        // the camera's own forward vector after each, and keep the best
        const yaws = [Math.atan2(-dx, -dz), Math.atan2(dx, dz), Math.atan2(dz, -dx), Math.atan2(-dz, dx)];
        const pitches = [Math.atan2(dy, flat), -Math.atan2(dy, flat)];
        const cam = this.camera;
        const cand = [];
        for (const y of yaws) for (const pt of pitches) cand.push([y, pt]);
        let idx = 0, bestDot = -2, bestPair = cand[0];
        this._hitHold = 2500;
        const step = () => {
            const pair = cand[idx];
            mv.yaw = pair[0];
            mv.pitch = pair[1];
            requestAnimationFrame(() => {
                if (cam) {
                    const f = cam.forward;
                    const fl = Math.hypot(f.x, f.y, f.z) || 1;
                    const dot = (f.x * dx + f.y * dy + f.z * dz) / (fl * Math.hypot(dx, dy, dz) || 1);
                    if (dot > bestDot) { bestDot = dot; bestPair = pair; }
                }
                idx++;
                if (idx < cand.length) { step(); return; }
                mv.yaw = bestPair[0];
                mv.pitch = bestPair[1];
                requestAnimationFrame(() => {
                    wp.cooldown = 0;
                    wp.reloading = false;
                    wp.tryFire();
                });
            });
        };
        step();
        return true;
    }

    // proves the hit-confirmation path itself, with no ballistics in the way
    debugHitDemo() {
        this._hitHold = 2500;
        this.hitmark(false);
        this.addKill('YOU', 'TARGET');
        return true;
    }

    addKill(killer, victim) {
        // one line, in the feed, which has its own container: the rows used to be
        // prepended into the score block and the five-row trim ate the score
        const feed = this.hud && this.hud.feed;
        if (!feed) return;
        const row = document.createElement('div');
        // Two runs, not one text node. A single node lets the bidi algorithm reorder
        // a mixed-script or space-terminated name inside the line, and then the
        // painted order stops matching the layout. Each run carries its own
        // direction and is isolated, so prefix-then-name is always what paints.
        const pre = document.createElement('span');
        pre.textContent = killer + '  killed';
        pre.setAttribute('dir', 'ltr');
        pre.style.cssText = 'display:inline-block;unicode-bidi:isolate;';
        const who = document.createElement('span');
        who.textContent = victim;
        who.setAttribute('dir', 'auto');
        who.style.cssText = 'display:inline-block;unicode-bidi:isolate;margin-left:4px;';
        row.appendChild(pre); row.appendChild(who);
        // the map is snow white, so a bare white row disappears into it: give
        // every feed line its own dark plate the way the rest of the HUD needs
        row.style.cssText = 'display:block;width:max-content;margin-bottom:3px;opacity:1;background:rgba(10,14,20,.62);border:1px solid rgba(150,180,210,.35);' +
            'border-radius:5px;padding:2px 7px;color:#e8eef5;text-shadow:0 1px 2px rgba(0,0,0,.9);';
        feed.insertBefore(row, feed.firstChild);
        while (feed.children.length > 4) feed.removeChild(feed.lastChild);
        setTimeout(() => {
            row.style.transition = 'opacity 600ms linear';
            row.style.opacity = '0';
            setTimeout(() => row.remove(), 700);
        }, 5200);
    }

    // ------------------------------------------------------------- minimap
    // CoD's radar: a rounded rectangle top-right showing what is around him
    // relative to where he faces. Only real data - the bots' positions - is
    // plotted; there is no invented map underneath.
    drawMap() {
        const c = this.hud && this.hud.map;
        if (!c || !this.player) return;
        const g = c.getContext('2d');
        if (!g) return;
        const W = c.width, H = c.height, R = W / 2;
        const range = 42; // metres to the edge
        g.clearRect(0, 0, W, H);
        // dish
        g.fillStyle = 'rgba(8,12,17,.34)';
        g.beginPath();
        g.roundRect ? g.roundRect(0, 0, W, H, 10) : g.rect(0, 0, W, H);
        g.fill();
        // grid
        g.strokeStyle = 'rgba(170,205,230,.16)';
        g.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
            g.beginPath(); g.moveTo((W / 4) * i, 0); g.lineTo((W / 4) * i, H); g.stroke();
            g.beginPath(); g.moveTo(0, (H / 4) * i); g.lineTo(W, (H / 4) * i); g.stroke();
        }
        const yaw = this.mv ? this.mv.yaw : 0;
        const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
        const p = this.player.getPosition();
        const plot = (x, z, colour, size) => {
            const dx = x - p.x, dz = z - p.z;
            // rotate into his frame: forward is up on the radar
            const rx = dx * cos - dz * sin;
            const rz = dx * sin + dz * cos;
            const px = R + (rx / range) * R, py = R + (rz / range) * R;
            if (px < 3 || px > W - 3 || py < 3 || py > H - 3) return;
            g.fillStyle = colour;
            g.beginPath(); g.arc(px, py, size, 0, Math.PI * 2); g.fill();
        };
        if (this._bots) {
            for (const b of this._bots) {
                const e = b.target && b.target.entity;
                if (!e || (b.target && b.target.dead)) continue;
                const bp = e.getPosition();
                plot(bp.x, bp.z, 'rgba(240,90,80,.95)', 4);
            }
        }
        // his own arrow, always centre, pointing up
        g.fillStyle = 'rgba(240,247,252,.95)';
        g.beginPath();
        g.moveTo(R, R - 9); g.lineTo(R - 6, R + 7); g.lineTo(R, R + 3); g.lineTo(R + 6, R + 7);
        g.closePath(); g.fill();
        // compass: a readable arc across the top rim and the heading letter, so
        // which way he faces is legible at a glance on a phone
        g.strokeStyle = 'rgba(255,255,255,.55)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(R, R, R - 4, -Math.PI * 0.78, -Math.PI * 0.22);
        g.stroke();
        const deg = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
        const letters = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        const heading = letters[Math.round(deg / 45) % 8];
        g.font = 'bold ' + Math.round(W * 0.14) + 'px ui-monospace, monospace';
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.fillStyle = 'rgba(255,255,255,.92)';
        g.shadowColor = 'rgba(0,0,0,.9)';
        g.shadowBlur = 4;
        g.fillText(heading, R, 3);
        g.shadowBlur = 0;
    }

    // settings hook: field of view on the live camera
    setFov(deg) {
        const cam = this.camera;
        if (!cam || !cam.camera) return;
        cam.camera.fov = Math.max(50, Math.min(100, Number(deg) || 72));
        // the movement script re-derives fov every frame from baseFov, so set both
        if (this.mv) {
            this.mv.baseFov = cam.camera.fov;
            // the ADS zoom is a fraction of his number, so it has to follow it
            const w = this.wp && this.wp.WEAPONS ? this.wp.WEAPONS[this.wp.wi] : null;
            this.mv.adsFov = this.mv.baseFov * ((w && w.zoom) || 0.75);
        }
        if (cam.camera.calculateProjection) cam.camera.calculateProjection();
    }

    // A HUD that quietly shows a plausible default is worse than no HUD: it lies.
    // Every HUD read of another object's property goes through hudNum, and a
    // missing one is recorded and shown in diag instead of passing as real data.
    hudWarn(what) {
        try {
            const list = (window.DUST_HUD_WARNINGS = window.DUST_HUD_WARNINGS || []);
            const line = what;
            if (list.indexOf(line) < 0) {
                list.push(line);
                if (list.length <= 4) console.warn('hud read missing:', what);
            }
            if (this.hud && this.hud.state && /[?&]diag=1/.test(location.search)) {
                this.hud.state.style.display = '';
                this.hud.state.textContent = 'HUD? ' + list.slice(0, 3).join(' ');
            }
        } catch (e) { }
    }

    hudNum(obj, key, fallback, where) {
        const v = obj ? obj[key] : undefined;
        if (v == null || typeof v !== 'number' || !isFinite(v)) { this.hudWarn(where + '.' + key); return fallback; }
        return v;
    }

    updateHud() {
        if (!this.hud) return;
        if (this.hud.scoreNum) this.hud.scoreNum.textContent = String(this.score);
        if ((this.score || 0) > (this.bestScore || 0)) this.bestScore = this.score;
        const w = this.wp;
        if (w) {
            if (this.hud.ammoMag) this.hud.ammoMag.textContent = String(this.hudNum(w, 'ammo', 0, 'ammo'));
            if (this.hud.ammoRes) this.hud.ammoRes.textContent = String(this.hudNum(w, 'magazine', 0, 'magazine'));
            if (this.hud.ammoName) {
                const cur = w.WEAPONS && w.WEAPONS[w.wi || 0];
                this.hud.ammoName.textContent = cur ? cur.name : '';
            }
        }
        // this used to read this.mv.health, which has never existed on the movement
        // script, so the bar and the number sat at 100 for every health value. The
        // real value is this.health, written by takeDamage and die.
        const hp = Math.max(0, Math.min(100, Math.round(this.hudNum(this, 'health', 100, 'hp'))));
        if (this.hud.hpFill) {
            this.hud.hpFill.style.width = hp + '%';
            this.hud.hpFill.style.background = hp > 60 ? 'linear-gradient(90deg,#57d07a,#8fe6a4)' : (hp > 30 ? 'linear-gradient(90deg,#e8c14a,#f3d97a)' : 'linear-gradient(90deg,#d84a3a,#f07a6a)');
        }
        if (this.hud.hpNum) this.hud.hpNum.textContent = String(hp);
    }

    update(dt) {
        this._updateFpsOverlay();
        const mv = this.mv;
        if (!mv) return;
        // the phone is upright: the gate is up, so the world holds still. Deadlines
        // are shifted by the paused span on resume, so a reload, a swap or a respawn
        // in flight finishes with the time it had left, not with a huge delta.
        // The body class is the source of truth, checked every frame: a missed resize
        // event used to leave him paused in landscape, which is the worse failure.
        const portraitNow = document.body.classList.contains('dust-portrait');
        // the settings panel pauses too, and a phone turned upright while the panel
        // is open must not unpause behind it: one wanted-pause for both
        const wantPause = portraitNow || !!this._menuOpen;
        if (wantPause !== this.paused) this.setPaused(wantPause);
        // the network runs even while the match is paused: the ONLINE panel is open
        // for the whole handshake, and a paused match must not freeze the connection
        this._netUpdate(dt);
        if (this.paused) return;
        // the death turn: ease the yaw toward the killer for a third of a second.
        // This writes yaw only; the camera euler path is untouched.
        if (this._dead && this._deadUntil && performance.now() >= this._deadUntil) {
            this._deadUntil = 0;
            if (this._respawn) this._respawn();
        }
        if (this._nades && this._nades.length) this.updateGrenades(dt);
        if (this.fx) this.fx.update(dt);
        // the fall and the flinch are written here, every frame, into the movement
        // controller's inputs. The camera euler write itself is untouched.
        // the menu is free decode time: warm the samples the moment the game has a
        // weapon, so the first shot of the match is not waiting on a decode
        if (!this._warmed && this.wp) {
            this._warmed = true;
            try { this.wp.warmAudio(); } catch (e) { }
        }
        this._autoRenderScale();
        const nowMs = performance.now();
        if (this._dead && this._fall && this.mv) {
            const f = this._fall, mv = this.mv;
            const p = Math.min(1, (nowMs - f.t0) / 450);
            const e = 1 - (1 - p) * (1 - p);          // fast out, settling
            mv.pitch = f.pitch + 0.52 * e;            // thrown up, ~30 degrees
            mv.tilt = 0.436 * e;                      // rolled, 25 degrees
            // eye is written directly as well as the target height: the controller
            // lerps toward the target at its own rate, which left the camera at knee
            // height half a second after death instead of on the ground
            mv.standEyeHeight = f.eye + (0.35 - f.eye) * e;
            mv.eye = f.eyeNow + (0.35 - f.eyeNow) * e;        // down to the ground
        } else if (this._jolt && this.mv && !this._dead) {
            const j = this._jolt, mv = this.mv;
            const t = Math.min(1, (nowMs - j.at) / 120);
            const want = j.amp * (1 - t);
            // a delta, so the player's own aim during those 120 ms is not fought
            mv.pitch += (want - j.off);
            j.off = want;
            if (t >= 1) this._jolt = null;
        }
        if (this._deathCut && nowMs >= this._deathCut.at) {
            // one jump, then hold it: the cut is written every frame after the hold
            // because the angle chase pulls a single one-shot write straight back to
            // where the camera was looking, which is how the whip came back the first
            // time. It is cleared on respawn, so the view never eases anywhere.
            this.mv.yaw = this._deathCut.yaw;
        }
        // out of bounds: the yard has edges and he could walk off one forever
        const pp = this.player && this.player.getPosition();
        const ground = (this.groundY != null) ? this.groundY : 0;
        if (pp && pp.y < ground - 25 && !this._dead) this.die();
        // the facing he spawned with, remembered once so a respawn can restore it
        if (this._spawnYaw == null && this.mv) this._spawnYaw = this.mv.yaw;
        // hit stop: a short near-freeze on every confirmed hit, then straight
        // back to normal time
        const now = performance.now();
        this.app.timeScale = now < (this._hitStopUntil || 0) ? 0.12 : 1;
        if (this.wp && !this.wp._hooked) {
            this.wp._hooked = true;
            this.wp.onHit = (kill) => {
                this.hitmark(kill);
                this.hitCue(kill);
                if (kill) this.scorePop(100);
                // a hit freezes the world for a frame or two: that is what makes
                // a shot land rather than just draw a mark
                this._hitStopUntil = performance.now() + (kill ? 95 : 55);
            };
        }
        // safety net: the voxel map has a floor edge 70-80 m out and at least one
        // corridor with no wall in front of it, so a player who gets out there can
        // drop off the world. Catch the fall and put him back on the spawn.
        if (this.player) {
            const pp = this.player.getPosition();
            if (pp.y < (this.groundY || 0) - 6) {
                const s = this.spawn;
                if (s) this.player.setPosition(s.x, (this.spawnY != null ? this.spawnY : ((this.groundY || 0) + 0.05)), s.z);
                if (this.mv) { this.mv.vel.set(0, 0, 0); this.mv.speed = 0; }
                this._fellOut = (this._fellOut || 0) + 1;
            }
        }
        this.updateBots(dt);
        this.updatePlayerWalk(dt);
        this.updateMagazine(dt);
        this.updateContactShadows();
        this._hudTick += dt;
        if (this._hudTick > 0.08) {
            this._hudTick = 0;
            if (this._killLine > 0) {
                this._killLine -= 0.08;
                if (this._killLine <= 0 && this.hud.state) this.hud.state.style.color = '';
            } else {
                const label = mv.slideT > 0 ? 'SLIDE ' + mv.slideT.toFixed(2) + 's' : (mv.state || 'idle');
                if (this.hud.state) this.hud.state.textContent = label + (mv.ads ? '  |  ADS' : '');
            }
            if (this.hud.speed) this.hud.speed.textContent = mv.speed.toFixed(1) + ' m/s';
            // the ammo counter is refreshed here too: it used to sit on 0/30 after
            // a reload until the next shot
            if (this.wp) {
                if (this.hud.ammoMag) this.hud.ammoMag.textContent = String(this.wp.ammo);
                if (this.hud.ammoRes) this.hud.ammoRes.textContent = String(this.wp.magazine);
                if (this.hud.slotAmmo) this.hud.slotAmmo.textContent = String(this.wp.ammo);
            }
            this.drawMap();
            if (this.hud.health) {
                const hp = this.health == null ? 100 : this.health;
                this.hud.health.textContent = Math.round(hp) + ' HP';
                this.hud.health.style.color = hp > 60 ? '#9fe6a0' : (hp > 30 ? '#ffd479' : '#ff8a7a');
            }
            if (this.hud.hint) {
                // touch mode has no pointer lock at all, so the old rule kept the
                // desktop legend on screen for every phone player. It also goes
                // once he has moved, whether he is on a mouse or not.
                const touch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window || window.matchMedia('(pointer: coarse)').matches;
                if (mv && mv.speed > 0.5) this._hintDone = true;
                this.hud.hint.style.opacity = (touch || this._hintDone) ? '0' : (document.pointerLockElement ? '0' : '0.9');
            }
        }
        for (let i = 0; i < this.targets.length; i++) {
            const t = this.targets[i];
            if (!t.entity) continue;   // the online body has a box and an entity, not a target rig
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
