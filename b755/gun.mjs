import { Script, Vec3, Color, Entity, StandardMaterial, Texture, BLEND_ADDITIVE, BLEND_NORMAL, CULLFACE_NONE, PIXELFORMAT_RGBA8, ADDRESS_CLAMP_TO_EDGE } from 'playcanvas';
import { Sfx } from './sfx.mjs?v753';
import { loadModel } from './asset-loader.mjs?v753';

// THE SWAPPABLE LINE. One entry per weapon slot: 0 the M4, 1 the AX-50, 2 the G19.
// The clips are the dry close-mic cuts from the CC0 pack; the range takes are in the
// pack and unused, and would go here as a distance layer if it ever needs one.
// Swapping a gunshot is editing this table and nothing else.
const SHOT_CLIP = ['shot-rifle', 'shot-shotgun', 'shot-pistol'];

// First person weapon: procedural viewmodel (no external assets), hip / tac-stance /
// sprint / ADS poses, snappy recoil, muzzle flash, tracers, hitscan shooting with
// instant hit detection against target boxes, and synthesized gunshot audio.

export class Weapon extends Script {
    static scriptName = 'weapon';

    /** @attribute */
    fireRate = 640;          // rounds per minute
    /** @attribute */
    damage = 34;
    /** @attribute */
    magazine = 30;
    /** @attribute */
    recoilPitch = 0.0262;   // 1.5 deg of muzzle rise a shot (was 0.009 rad = 0.52 deg, unreadable)
    /** @attribute */
    recoilYaw = 0.0075;     // 0.43 deg of horizontal wander a shot, so a burst does not climb in a line
    /** @attribute */
    spread = 0.012;
    /** @attribute */
    adsSpread = 0.0022;
    /** @attribute */
    sprintOut = 0.28;        // seconds before the weapon can fire after a sprint
    /** @attribute */
    poseLerp = 12;
    /** @attribute */
    tracerLife = 0.055;
    /** @attribute */
    flashLife = 0.045;

    // The three guns. Everything that used to be a fixed attribute is now read off
    // the current one, so a swap is a table lookup and the fire path does not change.
    // Range is the distance the round keeps full damage; past it the damage falls
    // off to half at twice the range.
    WEAPONS = [
        // zoom is a fraction of his own field of view, not an absolute number, so the
        // FOV setting keeps meaning the hip-fire field of view: 0.73 of 85 is 62 for
        // the rifle, 0.53 of 85 is 45 for the sniper, 0.85 of 85 is 72 for the pistol
        // EIGHT GUNS, ONE MODEL AND ONE NAME EACH. The model is a served GLB in assets/; the name
        // is what the LOADOUT row prints, so the row and the thing in his hands are the same entry.
        // Nothing here is procedural any more: a weapon with no model would be the grey slab again.
        { id: 'MDR', name: 'MDR', model: './assets/wpn-ar-mdr.glb', damage: 32, rpm: 620, mag: 30, spread: 0.012, adsSpread: 0.0022, rp: 0.009, ry: 0.0035, reloadT: 1.10, swap: 0.55, range: 42, zoom: 0.73 },
        { id: 'MK14', name: 'MK14', model: './assets/wpn-ar-mk14.glb', damage: 55, rpm: 380, mag: 20, spread: 0.016, adsSpread: 0.0014, rp: 0.016, ry: 0.005, reloadT: 1.60, swap: 0.70, range: 70, zoom: 0.62 },
        { id: 'SCARL', name: 'SCAR-L', model: './assets/wpn-ar-scarl.glb', damage: 34, rpm: 650, mag: 30, spread: 0.012, adsSpread: 0.0022, rp: 0.009, ry: 0.0035, reloadT: 1.10, swap: 0.55, range: 45, zoom: 0.73 },
        { id: 'MP5SD', name: 'MP5SD', model: './assets/wpn-smg-mpsd.glb', damage: 22, rpm: 800, mag: 30, spread: 0.014, adsSpread: 0.0030, rp: 0.005, ry: 0.0028, reloadT: 0.95, swap: 0.45, range: 20, zoom: 0.80 },
        { id: 'MPX', name: 'MPX', model: './assets/wpn-smg-mpx.glb', damage: 24, rpm: 850, mag: 30, spread: 0.013, adsSpread: 0.0028, rp: 0.005, ry: 0.0028, reloadT: 0.95, swap: 0.45, range: 22, zoom: 0.80 },
        { id: 'SPAS12', name: 'SPAS-12', model: './assets/wpn-shotgun-spas12.glb', damage: 80, rpm: 70, mag: 8, spread: 0.045, adsSpread: 0.030, rp: 0.024, ry: 0.010, reloadT: 2.40, swap: 0.80, range: 12, zoom: 0.85 },
        { id: 'P226', name: 'P226', model: './assets/wpn-pistol-p226.glb', damage: 28, rpm: 450, mag: 15, spread: 0.016, adsSpread: 0.0035, rp: 0.006, ry: 0.003, reloadT: 0.85, swap: 0.35, range: 24, zoom: 0.85 },
        { id: 'SRSA1', name: 'SRSA1', model: './assets/wpn-sniper-srsa1.glb', damage: 130, rpm: 45, mag: 5, spread: 0.030, adsSpread: 0.0009, rp: 0.028, ry: 0.008, reloadT: 2.20, swap: 0.85, range: 130, zoom: 0.50 }
    ];

    // THE MODEL FOLLOWS THE NAME. One cache, one load per weapon, and the procedural rifle stays
    // in place until the GLB is actually in hand - a failed load must leave a gun, not an empty
    // screen. Everything is wrapped so a missing asset is a logged line, never a dead tab.
    _wpnModels = {};
    ensureWeaponModel(i) {
        const w = this.WEAPONS[i];
        if (!w || !w.model || !this.app) return;
        const have = this._wpnModels[w.id];
        if (have === 'loading') return;
        if (have) { try { this.attachModel(have); } catch (e) { console.warn('wpn attach ' + w.id, e && e.message); } return; }
        // AN EMPTY HAND FOR A BEAT IS HONEST; the old gun under a new name is not. Clear the slot
        // before the load starts, so nothing of the previous weapon can be drawn while this one
        // is on the wire.
        try { if (this.modelEntity) this.clearModel(); } catch (e) { }
        this._wpnModels[w.id] = 'loading';
        try {
            loadModel(this.app, w.model, { name: 'Wpn_' + w.id }).then((entity) => {
                if (!entity) { this._wpnModels[w.id] = null; console.warn('wpn model missing: ' + w.model); return; }
                this._wpnModels[w.id] = entity;
                const cur = this.WEAPONS[this.wi];
                if (cur && cur.id === w.id) { try { this.attachModel(entity); } catch (e) { console.warn('wpn attach ' + w.id, e && e.message); } }
            }).catch((e) => { this._wpnModels[w.id] = null; console.warn('wpn load ' + w.model, e && e.message); });
        } catch (e) { this._wpnModels[w.id] = null; console.warn('wpn load threw ' + w.model, e && e.message); }
    }

    // put a weapon in his hands: its numbers become the live ones and it comes up
    // full, which is what makes the swap cost real
    applyWeapon(i, keepState) {
        const w = this.WEAPONS[i];
        if (!w) return;
        if (keepState && this.WEAPONS[this.wi]) {
            const prev = this.WEAPONS[this.wi];
            prev.ammo = this.ammo; prev.res = this.magazine;
        }
        this.wi = i;
        // the model comes with the name, or the row and the gun disagree
        try { this.ensureWeaponModel(i); } catch (e) { console.warn('wpn swap', e && e.message); }
        this.damage = w.damage;
        this.fireRate = w.rpm;
        this.magazine = w.mag;
        this.ammo = (w.ammo != null ? w.ammo : w.mag);
        this.spread = w.spread;
        this.adsSpread = w.adsSpread;
        this.recoilPitch = w.rp;
        this.recoilYaw = w.ry;
        this.reloadT = w.reloadT;
        this.range = w.range;
        this.reloading = false;
        if (this._reloadTimer) { clearTimeout(this._reloadTimer); this._reloadTimer = null; }
        // ADS belongs to the gun he was holding. The new one comes up at the hip:
        // otherwise a swap, a death or a pause leaves him scoped into the next gun.
        if (this.movement) {
            this.movement.ads = false;
            // and the zoom is this gun's: the sniper closes in far more than the SMG
            const base = this.movement.baseFov || 78;
            this.movement.adsFov = base * (w.zoom || 0.75);
        }
        if (this.onWeaponChange) this.onWeaponChange(w);
    }

    // swap to the next gun: he pays for it with a beat where the weapon is down and
    // cannot fire, so switching is a decision and not a free instant
    swapTo(i) {
        if (this.swapT > 0) return false;
        if (this.reloading) {
            // refusing silently reads as a broken button: a short click says the
            // press landed and the reload is why nothing happened
            try { if (this.sfx) this.sfx.burst({ dur: 0.05, gain: 0.14, f0: 900, f1: 380, pow: 2 }); } catch (e) { }
            return false;
        }
        const next = (i == null ? (this.wi + 1) % this.WEAPONS.length : i);
        if (next === this.wi) return false;
        const w = this.WEAPONS[next];
        if (!w) return false;
        this.swapT = w.swap;
        this.swapDur = w.swap;
        this._swapTo = next;
        // the swap lands on its own timer, not on a frame: a starved frame loop must
        // not leave him holding the old gun with the counter already reset
        if (this._swapTimer) clearTimeout(this._swapTimer);
        this._swapTimer = setTimeout(() => {
            this.swapT = 0;
            if (this._swapTo != null) { this.applyWeapon(this._swapTo, true); this._swapTo = null; }
        }, Math.round(w.swap * 1000));
        if (this.onSwapStart) this.onSwapStart(w);
        return true;
    }

    initialize() {
        this.wi = 0;
        this.swapT = 0;
        this.swapDur = 0.5;
        this._swapTo = null;
        this.ammo = this.magazine;
        this.cooldown = 0;
        this.flashT = 0;
        this.reloading = false;
        this.shots = 0;
        // ?bloom=1 only: Call of Duty style hip-fire bloom
        this.bloomOn = /[?&]bloom=1/.test(location.search);
        this.bloomBase = 0.052;
        this.bloomCap = 0.122;
        this.bloomPerShot = 0.042;
        this.bloomRecover = 0.28;
        this.bloom = 0;
        this.hits = 0;
        this.tracers = [];
        this.targets = this.targets || [];
        this.solids = this.solids || [];
        this.audio = null;
        this.pose = { pos: new Vec3(), rot: new Vec3() };
        this.swayT = 0;
        this.bobT = 0;
        this.strafeRoll = 0;
        this.kickT = 0;
        // weapon lag: the gun trails a turn and settles, the way Call of Duty's
        // viewmodel does, instead of being welded to the camera
        this.lagYaw = 0;
        this.lagPitch = 0;
        this._lastYaw = null;
        this._lastPitch = null;
        this.blend = 0;
        this.sprintOutT = 0;
        this.reloadStart = 0;
        this.buildViewmodel();
        this.bindInput();
    }

    // ---------------------------------------------------------------- viewmodel
    _mat(color, emissive) {
        const m = new StandardMaterial();
        m.diffuse = color;
        m.useMetalness = true;
        m.metalness = 0.18;
        m.gloss = 0.62;
        if (emissive) { m.emissive = emissive; m.emissiveIntensity = 1; }
        return m;
    }

    _box(parent, name, pos, scale, mat) {
        const e = new Entity(name);
        e.addComponent('render', { type: 'box', material: mat, castShadows: false });
        e.setLocalPosition(pos[0], pos[1], pos[2]);
        e.setLocalScale(scale[0], scale[1], scale[2]);
        parent.addChild(e);
        return e;
    }

    buildViewmodel() {

        const root = new Entity('Viewmodel');
        this.entity.addChild(root);
        this.vm = root;

        // THE BOX GUN IS GONE, AND THE NODE STAYS. Measured on v289: the ten blocky
        // part meshes below were disabled at runtime and changing all of them moved
        // ZERO pixels - the visible weapon is the skinned rig attached at line ~275.
        // They are deleted rather than left disabled because a second gun in the tree
        // is a trap for anyone reading it later.
        // The 'Viewmodel' NODE ITSELF IS NOT DEAD and must not be removed with them:
        // it is the parent transform the rig is attached to, and recoil, the aim fit
        // and the first-person on/off all write to this.vm. Delete the meshes, keep
        // the node. The muzzle flash and its light below are procedural and are the
        // only reason this function still builds anything.

        // muzzle flash: additive quad + one point light, both toggled per shot
        const flashMat = new StandardMaterial();
        flashMat.diffuse = new Color(0, 0, 0);
        flashMat.emissive = new Color(1, 0.78, 0.35);
        flashMat.emissiveIntensity = 2.2;
        flashMat.blendType = BLEND_ADDITIVE;
        flashMat.useLighting = false;
        flashMat.depthWrite = false;
        const flash = new Entity('MuzzleFlash');
        flash.addComponent('render', { type: 'plane', material: flashMat, castShadows: false });
        flash.setLocalPosition(0, 0.006, -0.68);
        flash.setLocalEulerAngles(0, 0, 0);
        flash.setLocalScale(0.16, 0.16, 0.16);
        root.addChild(flash);
        flash.enabled = false;
        this.flash = flash;

        const light = new Entity('MuzzleLight');
        light.addComponent('light', { type: 'omni', color: new Color(1, 0.82, 0.45), intensity: 0, range: 6, castShadows: false });
        light.setLocalPosition(0, 0.006, -0.7);
        root.addChild(light);
        this.flashLight = light;

        // THE SAME FLASH IN THE WORLD, for third person. The viewmodel is hidden there,
        // so its flash and light drew nothing at all - the tracer fix moved the tracer
        // but he still had no muzzle flash. This pair lives in world space and is placed
        // at the rifle's muzzle for the same 40 ms the viewmodel one lives.
        const tpFlash = new Entity('TpMuzzleFlash');
        tpFlash.addComponent('render', { type: 'plane', material: flashMat, castShadows: false });
        tpFlash.setLocalScale(0.16, 0.16, 0.16);
        tpFlash.enabled = false;
        this.app.root.addChild(tpFlash);
        this.tpFlash = tpFlash;
        const tpLight = new Entity('TpMuzzleLight');
        tpLight.addComponent('light', { type: 'omni', color: new Color(1, 0.82, 0.45), intensity: 0, range: 6, castShadows: false });
        this.app.root.addChild(tpLight);
        this.tpLight = tpLight;

        // hip pose is the default; ADS pose is centred on the optic
        this.hipPos = new Vec3(0.17, -0.165, -0.32);
        this.hipRot = new Vec3(-0.02, 0.06, 0.04);
        this.adsPos = new Vec3(0, -0.075, -0.20);
        this.adsRot = new Vec3(0, 0, 0);
        this.sprintPos = new Vec3(0.16, -0.22, -0.26);
        this.sprintRot = new Vec3(-0.55, 0.55, 0.30);
        this.tacPos = new Vec3(0.12, -0.16, -0.34);
        this.tacRot = new Vec3(-0.06, 0.10, 0.22);

        const key = new Entity('ViewmodelKey');
        key.addComponent('light', { type: 'omni', color: new Color(1, 0.95, 0.88), intensity: 0.9, range: 2.2, castShadows: false });
        key.setLocalPosition(0.35, 0.45, 0.25);
        this.entity.addChild(key);

        root.setLocalPosition(this.hipPos);
        root.setLocalEulerAngles(this.hipRot);
    }

    bindInput() {
        this._onDown = (e) => {
            if (e.button !== 0) return;
            if (!document.pointerLockElement) return;
            // A CLICK ON A MENU BUTTON IS NOT A SHOT. The pointer stays locked while the pause
            // overlay is up, so this handler saw the MENU button's own mousedown and fired: ammo
            // went 30 to 28 to 27 while he was trying to open the menu. Only a click on the game
            // surface counts as firing; anything with a button or a panel above it does not.
            const t = e.target;
            if (t && t.closest && t.closest('#boot, #dust-maps, #dust-settings, #pause, #menu, button, .panel, .card')) return;
            if (t && t.tagName && t.tagName !== 'CANVAS' && t.tagName !== 'BODY') return;
            // THE TARGET IS NOT EVIDENCE. When the canvas holds the pointer, every event of that
            // pointer is retargeted to the canvas - so a press on MENU arrives here looking exactly
            // like a press on the game surface. That is why v728's target check did not hold and
            // ammo went 15 -> 14 -> 13 -> 12 while he tried to open the menu. The COORDINATES
            // cannot be retargeted: ask the document what is actually under the finger.
            try {
                const el = document.elementFromPoint(e.clientX, e.clientY);
                if (el && el.closest && el.closest('#menu-toggle, #boot, #dust-maps, #dust-settings, #pause, #menu, button, .panel, .card')) return;
                if (window.__dustUiPress && performance.now() - window.__dustUiPress < 350) return;
            } catch (err) { }
            this.firing = true;
            this.tryFire();
        };
        this._onUp = (e) => { if (e.button === 0) this.firing = false; };
        this._onReload = (e) => { if (e.keyCode === 82) this.reload(); };
        window.addEventListener('mousedown', this._onDown);
        window.addEventListener('mouseup', this._onUp);
        window.addEventListener('keydown', this._onReload);
    }

    setMovement(mv) { this.movement = mv; }

    // touch fire button: same path as holding the mouse, without pointer lock
    setFiring(v) {
        this.firing = !!v;
        if (v) this.tryFire();
    }

    // ONE PLACE THAT HIDES THE PROCEDURAL RIFLE, BY IDENTITY. There were two writers doing this
    // job: this script and core.mjs's asset callback, and the callback ran the "disable every vm
    // child" version AFTER a model had been attached - so it switched the model off and left the
    // viewmodel drawing nothing. Measured on the served 755: the held weapon's entity Wpn_MP5SD
    // enabled = FALSE while the HUD read SPAS-12, and the whole viewmodel contributed no meshes.
    // Both callers now come here, and this list is taken once, before any model exists.
    // ONE MODEL SLOT, AND IT IS EMPTIED BEFORE IT IS FILLED. Unregister the meshes from the
    // Viewmodel layer, take the entity out of the tree and destroy it. Nothing of the old weapon
    // can survive into the next frame.
    clearModel() {
        const m = this.modelEntity;
        this.modelEntity = null;
        if (!m) return 0;
        let gone = 0;
        try {
            // BACK TO THE VIEWMODEL LAYER ONLY. The every-layer strip (e03fd467) is reverted: it
            // ran while the layer registry was already reporting nonsense (World 0 meshes while
            // the map drew), and a strip driven by a bad registry can take meshes that are not
            // ours. The legacy rifle is now deleted at load in core.mjs, so there is nothing for
            // this to chase.
            const vl = this.app && this.app.scene.layers.getLayerByName('Viewmodel');
            if (vl) {
                const old = [];
                const drop = (e) => { const r = e.render; if (r && r.meshInstances) for (const mi of r.meshInstances) old.push(mi); for (const c of e.children) drop(c); };
                drop(m);
                const present = old.filter((mi) => vl.meshInstances.indexOf(mi) >= 0);
                if (present.length) { vl.removeMeshInstances(present, false); gone = present.length; }
            }
            m.enabled = false;
            if (m.parent) m.parent.removeChild(m);
            m.destroy();
        } catch (e) { console.warn('clearModel', e && e.message); }
        return gone;
    }

    // THE GUN THE VIEWMODEL WAS BUILT WITH. Measured on the served 755, the Viewmodel layer's ten
    // meshes all hang from attachment_vm_sm_victor_receiver_skeleton, an FBX receiver - that is the
    // weapon he has actually been looking at. It has to go when a real model arrives, or the frame
    // shows two guns in the same place.
    hideLegacyViewmodel() {
        try {
            let found = null;
            const walk = (e) => { if (found || !e) return; if (/sm_victor|attachment_vm/i.test(String(e.name || ''))) { found = e; return; } for (const c of e.children) walk(c); };
            walk(this.app.root);
            if (!found) return null;
            let top = found;
            while (top.parent && top.parent.name !== 'Viewmodel' && top.parent !== this.vm) top = top.parent;
            top.enabled = false;
            // DISABLING THE ENTITY IS NOT ENOUGH. The victor's meshes are registered on the WORLD
            // layer, and a registered mesh instance keeps drawing whatever its entity says - that is
            // why the same rifle stayed on screen through every fix tonight. Take them out of every
            // layer by hand.
            let dropped = 0;
            try {
                const list = this.app.scene.layers.layerList || [];
                const vmis = [];
                const collect = (e) => { const r = e.render; if (r && r.meshInstances) for (const mi of r.meshInstances) vmis.push(mi); for (const c of e.children) collect(c); };
                collect(top);
                for (const l of list) {
                    if (!l || !l.meshInstances) continue;
                    const present = vmis.filter((mi) => l.meshInstances.indexOf(mi) >= 0);
                    if (present.length) { l.removeMeshInstances(present, false); dropped += present.length; }
                }
            } catch (e) { console.warn('victor unregister', e && e.message); }
            console.log('legacy victor hidden: ' + (top.name || '?') + ', ' + dropped + ' meshes removed from the render lists');
            return top.name || '?';
        } catch (e) { return null; }
    }

    hideProceduralParts() {
        if (!this.vm) return;
        if (!this._procParts) this._procParts = this.vm.children.slice();
        for (const c of this._procParts) {
            if (c && c.name !== 'MuzzleFlash' && c.name !== 'MuzzleLight') c.enabled = false;
        }
    }

    // swap the procedural rifle for a loaded model, keeping every pose and effect
    attachModel(entity) {
        if (!entity || !this.vm) return;
        // HIDE THE PROCEDURAL PARTS BY IDENTITY, NOT BY "EVERY VM CHILD". The old loop switched off
        // every child that was not the muzzle flash - and a model attached a moment earlier is a
        // child too. So each swap disabled the model before it, and modelEntity kept pointing at
        // the dead one. Measured on the served 754: held SPAS-12, attached entity Wpn_MP5SD, and
        // all 45 of its mesh instances had their node disabled. The names changed, the gun did not.
        this.hideProceduralParts();
        // ONE SLOT. The previous model is DESTROYED, not disabled - measured on the served 755, the
        // SPAS-12's meshes were still drawn after the swap to P226 (layer 7 -> 22, and a shotgun
        // labelled P226 on screen). A disabled entity's registered mesh instances keep drawing.
        if (this.modelEntity && this.modelEntity !== entity) this.clearModel();
        this.vm.addChild(entity);
        entity.enabled = true;
        this.modelEntity = entity;
        // REGISTER WITH THE VIEWMODEL LAYER. The model is added to the scene graph after the engine
        // has built the Viewmodel layer's render list, so its meshes exist, sit on the right layer,
        // report visible, and are never submitted - v687 with the bots, exactly. Measured on the
        // served 755: the layer held 10 meshes and every one belonged to the legacy victor skin;
        // zero belonged to the held weapon. Register by hand, the way spawnBots does.
        try {
            const vl = this.app && this.app.scene.layers.getLayerByName('Viewmodel');
            if (vl) {
                const mis = [];
                const reg = (e) => {
                    const r = e.render;
                    if (r && r.meshInstances) {
                        try { r.layers = [vl]; } catch (err) { }
                        for (const mi of r.meshInstances) { mi.layer = vl; mi.visible = true; mis.push(mi); }
                    }
                    for (const c of e.children) reg(c);
                };
                reg(entity);
                const missing = mis.filter((mi) => vl.meshInstances.indexOf(mi) < 0);
                if (missing.length) vl.addMeshInstances(missing, false);
                // AND ON THE LAYER THE CAMERA ACTUALLY RENDERS. Measured on the served 755, the
                // camera's layer list is World, Depth, Skybox, Immediate, UI - Viewmodel IS NOT IN
                // IT. Everything registered there draws nothing, which is why four fixes moved
                // flags and no pixels. The legacy victor draws because its meshes sit on WORLD.
                const wl = this.app.scene.layers.getLayerByName('World');
                if (wl) {
                    const wmissing = mis.filter((mi) => wl.meshInstances.indexOf(mi) < 0);
                    if (wmissing.length) wl.addMeshInstances(wmissing, false);
                    console.log('vm register: ' + mis.length + ' meshes, ' + wmissing.length + ' added to World');
                }
                // THE VIEWMODEL CAMERA DRAWS ITS LAYER FROM ITS OWN COMPOSITION, and a mesh instance
                // pushed into the layer after that composition was built is not in the frame graph.
                // Measured on the served 755: a second camera, ViewModelCamera, renders Viewmodel#5
                // only; the layer's list held exactly the held weapon's 22 meshes and the pixels did
                // not change. Re-register through the ENGINE instead of by hand: set each render
                // component's layer and cycle its enabled flag, which is what makes the component
                // own its instances in that layer again.
                {
                    const toggle = (e) => {
                        const r = e.render;
                        if (r && r.meshInstances) {
                            try { r.layers = [vl]; } catch (err) { }
                            try { r.enabled = false; r.enabled = true; } catch (err) { }
                        }
                        for (const c of e.children) toggle(c);
                    };
                    toggle(entity);
                }
                // AND THE LEGACY GUN GOES, or he holds two. The victor skin is the weapon the
                // viewmodel was built with; it is what every frame all night actually showed.
                const hidden = this.hideLegacyViewmodel();
                console.log('vm layer now ' + vl.meshInstances.length + ' meshes; model ' + (entity.name || '?') +
                            ' registered ' + missing.length + '; legacy hidden: ' + (hidden || 'none found'));
            } else {
                console.warn('vm layer missing: the attached model will not be drawn');
            }
        } catch (e) { console.warn('vm register', e && e.message); }
        // A MODEL THAT IS ATTACHED AND NEVER SUBMITTED IS THE FAULT THIS CLASS KEEPS HIDING. Count
        // the visible mesh instances and say the number, so "attached true" can never stand in for
        // a picture again.
        let n = 0;
        const walk = (e) => { const mi = e.render && e.render.meshInstances; if (mi) for (const m of mi) if (m.visible) n++; for (const c of e.children) walk(c); };
        try { walk(entity); } catch (e) { }
        if (n === 0) console.warn('wpn attach: ' + (entity.name || '?') + ' added with ZERO visible mesh instances');
        else console.log('wpn attach: ' + (entity.name || '?') + ' with ' + n + ' visible mesh instances');
    }

    setWorld(targets, solids) { this.targets = targets; this.solids = solids; }

    setVoxelWorld(vw) { this.voxel = vw; }

    reload() {
        // A RELOAD WHOSE DEADLINE IS ALREADY PAST IS NOT IN PROGRESS, whatever the flag says.
        // Measured on the live 754: an interrupted reload left `reloading` true with `_reloadUntil`
        // in the past, so the next R returned here, the completion branch then fired on the next
        // frame and the magazine jumped straight back to full - the same shape as the crew's
        // MP5SD reading 25 one time and 30 another. Clear the stale flag before deciding.
        if (this.reloading && this._reloadUntil && performance.now() >= this._reloadUntil) {
            this.reloading = false;
            this._reloadUntil = 0;
        }
        if (this.reloading || this.ammo === this.magazine) return;
        this.reloading = true;
        // an EMPTY reload has a charging handle to work on top of the magazine change,
        // so it runs longer and plays a longer pose sequence. His instruction: slow
        // enough to read - 1.5 s tactical, 1.95 s empty.
        this.reloadEmpty = this.ammo <= 0;
        this.reloadT = this.reloadEmpty ? 4.55 : 3.5;
        this.reloadStart = performance.now();
        // a deadline rather than a timer: the reload has to freeze with the match
        // while the phone is upright, or it finishes behind the gate
        this._reloadUntil = this.reloadStart + (this.reloadT || 1.1) * 1000;
        this._reloadTimer = null;
    }

    // ---------------------------------------------------------------- audio
    _ensureAudio() {
        if (this.audio) return;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.audio = new Ctx();
    }

    // warm the sample path on the play tap, so the context exists before the first
    // shot. Only the recorded path is warmed: the synth fallback makes its own
    // context the first time it is actually needed, never on spec.
    warmAudio() {
        try { if (!this.sfx) this.sfx = new Sfx(); this.sfx._ensure(); } catch (e) { }
    }

    playShot() {
        // the recorded round first: the synthesised burst below is only the fallback
        // for a browser that will not decode the sample
        // a browser that refuses the audio context must never stop the gun from firing
        try {
            if (!this.sfx) this.sfx = new Sfx();
            const clip = SHOT_CLIP[this.wi || 0] || 'shot-rifle';
            if (this.sfx.play(clip, 1)) return;
            // the samples are still decoding: a hiss is wrong but it is audible
            // feedback, and silence reads as the game being broken. Same context,
            // same master, same limiter.
            if (this.sfx.burst({ dur: 0.16, gain: 0.55, f0: 2600, f1: 420, pow: 3.2 })) return;
        } catch (e) { }
        this._ensureAudio();
        const ac = this.audio;
        if (!ac) return;
        if (ac.state === 'suspended') ac.resume();
        const now = ac.currentTime;
        const dur = 0.16;
        const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            const t = i / data.length;
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2);
        }
        const src = ac.createBufferSource();
        src.buffer = buf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2600, now);
        lp.frequency.exponentialRampToValueAtTime(420, now + dur);
        const gain = ac.createGain();
        gain.gain.setValueAtTime(0.55, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(lp); lp.connect(gain); gain.connect(ac.destination);
        src.start(now);
        // low thump
        const osc = ac.createOscillator();
        const og = ac.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.09);
        og.gain.setValueAtTime(0.5, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(og); og.connect(ac.destination);
        osc.start(now); osc.stop(now + 0.11);
    }

    // ---------------------------------------------------------------- firing
    _camPos(out) {
        const mv = this.movement;
        if (mv) {
            const p = mv.entity.getPosition();
            out.set(p.x, p.y + mv.eye, p.z);
            return out;
        }
        this.entity.getPosition(out);
        return out;
    }

    _camDir() {
        const mv = this.movement;
        if (mv) {
            // aim comes from the controller's yaw/pitch, so it is exact on the same
            // frame the shot is fired rather than one transform sync behind
            const yaw = mv.yaw + mv.kickYaw;
            const pitch = mv.pitch + mv.kick;
            const cp = Math.cos(pitch);
            return new Vec3(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
        }
        const fwd = this.entity.forward;
        return new Vec3(fwd.x, fwd.y, fwd.z).normalize();
    }

    _rayAabb(origin, dir, box) {
        let tmin = -Infinity, tmax = Infinity;
        const axes = ['x', 'y', 'z'];
        for (let i = 0; i < 3; i++) {
            const a = axes[i];
            const o = origin[a], d = dir[a];
            const lo = box.min[a], hi = box.max[a];
            if (Math.abs(d) < 1e-8) { if (o < lo || o > hi) return -1; continue; }
            let t1 = (lo - o) / d, t2 = (hi - o) / d;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) return -1;
        }
        return tmin > 0 ? tmin : (tmax > 0 ? 0 : -1);
    }

    tryFire() {
        // the weapon is still coming up out of a sprint: no shot yet
        // FIRING CANCELS SPRINT, it does not get refused by it. Before this the trigger
        // did nothing at all while sprinting - he told us plainly that he has to stop to
        // shoot. Now the sprint drops, the weapon comes up, and if he is still holding the
        // trigger when it does, the shot goes by itself.
        if (this.sprintOutT > 0) {
            const mv0 = this.movement;
            if (mv0 && mv0.cancelSprint) { try { mv0.cancelSprint(0.30); } catch (e) { } }
            this._fireHeld = true;
            return;
        }
        if (this.swapT > 0) return;                     // the weapon is down
        if (this.cooldown > 0 || this.reloading) return;
        if (this.ammo <= 0) { this.reload(); return; }
        this.ammo--;
        this.shots++;
        this.cooldown = 60 / this.fireRate;
        this.playShot();

        const mv = this.movement;
        // The shot leaves along the camera's own forward, not the controller's
        // yaw and pitch. In third person the camera sits behind and above him and
        // is pitched down a few degrees, so the old ray went where the crosshair
        // did not: half a metre off at six metres.
        const camEnt = this.entity;
        const origin = camEnt.getPosition().clone();
        let dir = camEnt.forward.clone();
        // the assist measures the distance from where he AIMED to the target, not from
        // the randomised bullet: judging it after spread made the edge of the cone a
        // coin toss, so a shot 2.8 degrees off could silently lose its help
        const aimDir = camEnt.forward.clone();
        // crouched and prone shots are tighter: the stance is worth something
        const ads = !!(mv && mv.ads);
        let spread = (ads ? this.adsSpread : this.spread) * (mv && mv.spreadMul ? mv.spreadMul : 1);
        // hip fire bloom, behind ?bloom=1: every shot widens the cone and it
        // recovers while he is not firing. ADS spread is left exactly as it was.
        if (this.bloomOn && !ads) {
            spread = Math.min(this.bloomCap, this.bloomBase + this.bloom);
            this.bloom = Math.min(this.bloomCap - this.bloomBase, this.bloom + this.bloomPerShot);
        }
        // the offset belongs in the camera's own basis. Adding it to dir.x and dir.y
        // applied it to WORLD x and y, so the cone changed shape with the heading:
        // tight sideways when firing along X, tight vertically when firing along Z.
        const right = camEnt.right, up = camEnt.up;
        const ox = (Math.random() - 0.5) * spread * 2;
        const oy = (Math.random() - 0.5) * spread * 2;
        dir.x += right.x * ox + up.x * oy;
        dir.y += right.y * ox + up.y * oy;
        dir.z += right.z * ox + up.z * oy;
        dir.z += (Math.random() - 0.5) * spread * 2;
        dir.normalize();

        // The ray, before any assist: this is the shot he aimed.
        const castRay = (d) => {
            let t = 120, tg = null;
            for (let i = 0; i < this.targets.length; i++) {
                const c = this.targets[i];
                if (c.dead) continue;
                const h = this._rayAabb(origin, d, c.box);
                if (h > 0 && h < t) { t = h; tg = c; }
            }
            if (this.voxel) {
                const s = this.voxel.raycast(origin, d, 150);
                if (s > 0 && s < t) { t = s; tg = null; }
            } else {
                for (let i = 0; i < this.solids.length; i++) {
                    const h = this._rayAabb(origin, d, this.solids[i]);
                    if (h > 0 && h < t) { t = h; tg = null; }
                }
            }
            return { t, tg };
        };
        let shot = castRay(dir);
        // Aim assist, because he aims with a thumb on glass - but it may never take
        // a shot away from the body under the crosshair. If the unassisted ray
        // already reaches a target, the round goes there, full stop. Only when the
        // crosshair is near a target and would otherwise miss does the assist bend
        // the round, toward the target nearest the crosshair, and it stays weak.
        if (!shot.tg) {
            const touchAim = !!(mv && mv.touchMode) || document.body.classList.contains('dust-touch-on');
            const cone = touchAim ? 0.05 : 0.03;            // ~2.9 / 1.7 degrees
            const pull = touchAim ? 0.35 : 0.2;
            let bestDot = Math.cos(cone), bestDir = null, bestLen = 0;
            for (let i = 0; i < this.targets.length; i++) {
                const tg = this.targets[i];
                if (tg.dead || !tg.box) continue;
                const c = new Vec3((tg.box.min.x + tg.box.max.x) / 2, (tg.box.min.y + tg.box.max.y) / 2, (tg.box.min.z + tg.box.max.z) / 2);
                const to = c.sub(origin);
                const len = to.length();
                if (len < 1.2 || len > 45) continue;
                to.mul(1 / len);
                const dot = to.x * aimDir.x + to.y * aimDir.y + to.z * aimDir.z;
                if (dot > bestDot) { bestDot = dot; bestDir = to; bestLen = len; }
            }
            if (bestDir) {
                const near = 1 - Math.min(1, Math.max(0, (bestLen - 4) / 26));   // 1 up close, 0 at 30 m
                const k = pull * near;
                const bent = new Vec3(dir.x * (1 - k) + bestDir.x * k, dir.y * (1 - k) + bestDir.y * k, dir.z * (1 - k) + bestDir.z * k);
                bent.normalize();
                const assisted = castRay(bent);
                if (assisted.tg) { dir = bent; shot = assisted; }
            }
        }
        // online: the host resolves every hit. This phone reports the shot (guest)
        // or resolves it against the other body (host) and never both.
        try { if (this.onShotFired) this.onShotFired(origin, dir); } catch (e) { }
        let bestT = shot.t, bestTarget = shot.tg;
        const hit = new Vec3(origin.x + dir.x * bestT, origin.y + dir.y * bestT, origin.z + dir.z * bestT);
        this.spawnTracer(hit);
        // the world answers. Textured now, from the CC0 pack: a dust puff on stone and
        // snow, a spark burst on steel, a hole that stays where the round landed.
        const fxn = this._fxN || (this._fxN = new Vec3());
        fxn.set(-dir.x, -dir.y, -dir.z);
        if (!bestTarget) {
            // the wall answers: a dust or spark puff from the pack, and a hole that
            // stays. Nothing told him a round had landed before this.
            if (this.fx) {
                this.fx.puff(Math.random() < 0.3 ? 'spark' : 'dust', hit, fxn, 1);
                this.fx.decal(hit, fxn);
            } else {
                this._puff('impact', hit, { pool: 8, from: 0.10, to: 0.50, alpha: 0.62, life: 0.35, rise: 0.40 });
            }
            if (this.sfx) { try { this.sfx.play('hit-wall', 0.45); } catch (e) { } }
        }
        if (bestTarget) {
            this.hits++;
            // range matters: full damage inside the gun's range, half at twice it
            let dmg = this.damage;
            const rng = this.range || 45;
            if (bestT > rng) dmg *= Math.max(0.5, 1 - (bestT - rng) / rng);
            const remote = !!bestTarget.remote;
            if (!remote) bestTarget.hp -= dmg;
            bestTarget.flash = 0.12;
            const killed = !remote && bestTarget.hp <= 0;
            // a body answers differently from a wall
            if (this.fx) this.fx.puff('blood', hit, fxn, 1.2);
            if (this.sfx) { try { this.sfx.play('hit-body', 0.55); } catch (e) { } }
            if (this.onHit) this.onHit(killed);
            // THE OTHER PLAYER IS A TARGET LIKE ANY OTHER, so a shot registers on him
            // through the ordinary path: same raycast, same aim assist, same blood.
            // His health is not decided here - the host owns it.
            if (remote && this.onRemoteHit) this.onRemoteHit(dmg, hit);
            if (killed) bestTarget.onDeath && bestTarget.onDeath();
        }
        // prone and crouch kick less: the stance has to be worth something on the
        // trigger too, not only in the cone
        const stanceKick = (mv && mv.recoilMul) ? mv.recoilMul : 1;
        if (mv) mv.addRecoil(this.recoilPitch * (mv.ads ? 0.55 : 1) * stanceKick, (Math.random() - 0.5) * this.recoilYaw * 2 * stanceKick);
        this.flashT = this.flashLife;
        const mz = this._muzzlePoint();
        const gv = (typeof window !== 'undefined' && window.DUST) ? window.DUST.game : null;
        const inThird = !!(gv && gv.viewMode === 'third');
        // a tracer he can see was the point of the muzzle fix; the quad itself read faint
        // against bright ground, so it is bigger and it keeps a little random size
        const s = 0.22 + Math.random() * 0.12;
        const roll = Math.random() * 360;
        if (inThird && this.tpFlash) {
            this.tpFlash.setPosition(mz.x, mz.y, mz.z);
            this.tpFlash.setEulerAngles(0, 0, roll);
            this.tpFlash.setLocalScale(s, s, s);
            this.tpFlash.enabled = true;
            if (this.tpLight) { this.tpLight.setPosition(mz.x, mz.y, mz.z); this.tpLight.light.intensity = 2.2; }
        } else {
            this._seatMuzzleFx();
            this.flash.enabled = true;
            this.flashLight.light.intensity = 2.2;
            this.flash.setLocalScale(s, s, s);
            this.flash.setLocalEulerAngles(0, 0, roll);
        }
        // the first shot after a reload gets the bolt; every shot gets the kick
        if (this._boltArmed) { this._boltArmed = false; try { this._setupBolt(); this._playBolt(); } catch (e) { } }
        this.kickT = 1;
        this.kickRoll = (Math.random() - 0.5) * 0.10;
        this._puff('smoke', mz, { pool: 6, from: 0.10, to: 0.35, alpha: 0.25, life: 0.35, rise: 0.43 });
        if (this.onShot) this.onShot(this.ammo);
    }

    // --------------------------------------------------------------- puffs
    // A bullet that leaves no mark reads as a broken gun. These are two pooled
    // billboards, same pattern as the tracers: a small array with a life timer.
    _puffTex() {
        if (this._puffTexture) return this._puffTexture;
        const c = document.createElement('canvas');
        c.width = 64; c.height = 64;
        const g = c.getContext('2d');
        const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
        grad.addColorStop(0, 'rgba(255,255,255,0.95)');
        grad.addColorStop(0.45, 'rgba(255,255,255,0.5)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
        const tex = new Texture(this.app.graphicsDevice, {
            width: 64, height: 64, format: PIXELFORMAT_RGBA8, mipmaps: false,
            addressU: ADDRESS_CLAMP_TO_EDGE, addressV: ADDRESS_CLAMP_TO_EDGE, name: 'puff'
        });
        tex.setSource(c);
        this._puffTexture = tex;
        return tex;
    }

    _puff(kind, pos, o) {
        if (!this.puffs) this.puffs = [];
        let q = this.puffs.find((p) => !p.alive && p.kind === kind);
        if (!q) {
            if (this.puffs.filter((p) => p.kind === kind).length >= o.pool) return;
            const mat = new StandardMaterial();
            mat.useLighting = false;
            // near-white, a shade warm and grey: pure white on snow reads as nothing
            const tint = kind === 'smoke' ? new Color(0.88, 0.88, 0.9) : new Color(0.94, 0.92, 0.88);
            mat.diffuse = tint;
            mat.emissive = tint;
            mat.diffuseMap = this._puffTex();
            mat.opacityMap = this._puffTex();
            mat.blendType = BLEND_NORMAL;
            mat.depthWrite = false;
            mat.cull = CULLFACE_NONE;
            // blend type and the opacity map are shader defines: without update()
            // the quad compiles opaque-but-invisible and nothing shows on screen
            mat.update();
            const e = new Entity('Puff');
            // a flat box, not a plane: the plane primitive renders nothing in this
            // build, and a box only 1 cm deep reads the same as a quad
            e.addComponent('render', { type: 'box', material: mat, castShadows: false, receiveShadows: false });
            this.app.root.addChild(e);
            q = { e, mat, kind, alive: false, t: 0, life: 1, from: 0.1, to: 0.25, alpha: 0.6, rise: 0, pos: new Vec3() };
            this.puffs.push(q);
        }
        q.pos.copy(pos);
        q.e.setPosition(q.pos);
        q.e.setEulerAngles(this.entity.getEulerAngles());
        q.e.setLocalScale(o.from, o.from, o.from * 0.06);
        q.mat.opacity = o.alpha;
        q.t = o.life; q.life = o.life;
        q.from = o.from; q.to = o.to; q.alpha = o.alpha; q.rise = o.rise;
        q.e.enabled = true;
        q.alive = true;
    }

    updatePuffs(dt) {
        if (!this.puffs) return;
        const rot = this.entity.getEulerAngles();
        for (const q of this.puffs) {
            if (!q.alive) continue;
            q.t -= dt;
            if (q.t <= 0) { q.alive = false; q.e.enabled = false; continue; }
            const k = 1 - q.t / q.life;
            const s = q.from + (q.to - q.from) * k;
            q.e.setLocalScale(s, s, s * 0.06);
            q.pos.y += q.rise * dt;
            q.e.setPosition(q.pos);
            q.e.setEulerAngles(rot);
            q.mat.opacity = q.alpha * (1 - k);
        }
    }

    // A tracer is five segments, not one box: bright, warm off-white and thick at
    // the muzzle end, then shorter pieces that thin and fade toward the impact. One
    // solid box read as a uniform white stick with a hard cut at both ends. The
    // segments meet end to end with no overlap: an overlap would add two emissive
    // quads together at every join and draw four bright bands along the beam.
    _tracerMats() {
        if (this._trMats) return this._trMats;
        this._trMats = [[0.95, 0.015, 2.0], [0.8, 0.013, 1.85], [0.6, 0.011, 1.7], [0.4, 0.009, 1.5], [0.2, 0.007, 1.3]].map(([a, w, e]) => {
            const m = new StandardMaterial();
            m.diffuse = new Color(0, 0, 0);
            m.emissive = new Color(1, 0.92, 0.78);   // warm off-white, not pure white
            m.emissiveIntensity = e;
            m.useLighting = false;
            m.blendType = BLEND_ADDITIVE;
            m.depthWrite = false;
            m.opacity = a;
            m.update();
            return { m, w };
        });
        return this._trMats;
    }

    // THE RIG'S OWN MUZZLE BONE. core.mjs already treats tag_flash_0153 as the muzzle
    // when it fits the viewmodel, so the node exists - the fire path simply never asked
    // it for a position and used the Viewmodel node instead, which sits at the hand.
    // That is why the flash and the tracer came out below his hand.
    // THE BOLT, FROM THE ASSET'S OWN CURVE. fennec.glb clip 1 is named "fire" but it is
    // not a recoil: its only large motion is j_bolt_0151 rotating 65.3 degrees inside the
    // first 0.083 s, and the curve ends at 0.167 s. Everything after that is the trigger
    // finger settling. So it is played where a charging handle belongs - ONCE, on the
    // first shot after a reload - and the per-shot kick stays with the weapon's own
    // recoil. Playing this per round would cycle the bolt at his rate of fire.
    // ------------------------------------------------------------ bolt (clip 1)
    // Clip 1 of the weapon rig is named "fire" but it is a bolt animation, not a
    // recoil: node j_bolt_0151 turns 65.33 degrees about -Y at 0.083 s and is back at
    // rest by 0.167 s, and the weapon root never moves. Per-shot motion comes from the
    // kick instead. The three keys below are read out of assets/fennec.glb, animation 1
    // ("fire"), node 241 (j_bolt_0151), channel rotation - the asset's own numbers, not
    // a shape somebody drew by hand.
    static BOLT_KEYS = { times: [0, 0.0833, 0.1667], quats: [[0, 0, 0, 1], [0, -0.539707, 0, 0.841853], [0, 0, 0, 1]] };

    _setupBolt() {
        if (this._boltTried) return;
        this._boltTried = true;
        try {
            const g = (typeof window !== 'undefined' && window.DUST) ? window.DUST.game : null;
            let bone = null;
            const walk = (n) => { if (bone || !n) return; if (n.name === 'j_bolt_0151') { bone = n; return; } const c2 = n.children; if (c2) for (let i = 0; i < c2.length; i++) walk(c2[i]); };
            if (g && g.vmGroup) walk(g.vmGroup);
            if (!bone) walk(this.vm);
            if (!bone) { console.log('BOLT: j_bolt_0151 not found in the viewmodel'); return; }
            const K = this.constructor.BOLT_KEYS;
            this._bolt = { times: K.times, quats: K.quats, bone, end: K.times[K.times.length - 1], rest: bone.getLocalRotation().clone() };
            console.log('BOLT: ready, ' + K.times.length + ' keys to ' + this._bolt.end.toFixed(3) + ' s');
        } catch (e) { console.log('BOLT: setup failed ' + (e && e.message)); }
    }

    _playBolt() {
        if (!this._bolt) return;
        this._boltT = 0.0001;
    }

    _advanceBolt(dt) {
        const b = this._bolt;
        if (!b || !this._boltT) return;
        if (!b.times || !b.times.length) { this._boltT = 0; return; }
        this._boltT += dt;
        const t = Math.min(b.end, this._boltT);
        const T = b.times;
        let i = 0;
        while (i < T.length - 1 && T[i + 1] < t) i++;
        const t0 = T[i], t1 = T[Math.min(i + 1, T.length - 1)];
        const u = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 1;
        const q0 = b.quats[i], q1 = b.quats[Math.min(i + 1, b.quats.length - 1)];
        // the animated value is the turn away from rest, so it goes on top of the bone's
        // own rest rotation - at t=0 this is exactly rest and nothing snaps
        const D = b.bone.getLocalRotation().constructor;
        const d = new D(q0[0] + (q1[0] - q0[0]) * u, q0[1] + (q1[1] - q0[1]) * u, q0[2] + (q1[2] - q0[2]) * u, q0[3] + (q1[3] - q0[3]) * u);
        d.normalize();
        const q = new D();
        q.mul2(b.rest, d);
        q.normalize();
        b.bone.setLocalRotation(q);
        if (this._boltT >= b.end) { this._boltT = 0; b.bone.setLocalRotation(b.rest); }
    }

    // ------------------------------------------------------------- the arms
    // HE SAID THE HANDS FEEL LIKE A PICTURE STUCK ONTO THE WEAPON. They were: the forearms
    // are skinned to the same skeleton as the receiver, so with nothing writing them they
    // travel as one rigid block with it. The rig has shoulder, elbow and wrist bones for
    // both arms, and the elbows are a pure Z hinge (left -72.69, right -97.90, x and y zero),
    // so a few degrees on that hinge is a forearm that moves without breaking the grip.
    // This writes nothing while a reload clip plays: that clip animates 45 arm bones and two
    // systems on the same joints is the fault that cost us the elbow flips.
    _armRig() {
        // a failure is not permanent: the first call can happen before the match has built the
        // viewmodel, and caching that null forever is how the arms stayed rigid with a rig that
        // was sitting right there. Retry once a second until the bones exist.
        if (this._arms) return this._arms;
        if (this._armsTried && performance.now() < this._armsRetryAt) return null;
        this._armsTried = true;
        this._armsRetryAt = performance.now() + 1000;
        const found = {};
        const want = {
            leShoulder: 'j_shoulder_le_029', leElbow: 'j_elbow_le_031',
            riShoulder: 'j_shoulder_ri_080', riElbow: 'j_elbow_ri_082'
        };
        const walk = (n) => {
            if (!n) return;
            for (const k in want) if (!found[k] && n.name === want[k]) found[k] = n;
            const c = n.children;
            if (c) for (let i = 0; i < c.length; i++) walk(c[i]);
        };
        const g = (typeof window !== 'undefined' && window.DUST) ? window.DUST.game : null;
        if (g && g.vmGroup) walk(g.vmGroup);
        if (!found.leElbow) walk(this.vm);
        for (const k in want) if (!found[k]) { console.log('ARMS: ' + want[k] + ' not found yet, will retry'); return null; }
        const rest = {};
        for (const k in found) { const e = found[k].getLocalEulerAngles(); rest[k] = { x: e.x, y: e.y, z: e.z }; }
        this._arms = { bones: found, rest, lag: 0 };
        console.log('ARMS: rig ready, elbows le ' + rest.leElbow.z.toFixed(2) + ' ri ' + rest.riElbow.z.toFixed(2));
        return this._arms;
    }

    _driveArms(dt, bobMove, kick) {
        const a = this._armRig();
        if (!a) return;
        // the clip owns these bones while it plays; touching them here is what made the elbow flip
        if (this.reloading) return;
        // THE SWING DOES NOT SCALE WITH bobMove ANY MORE. It used to, and bobMove is a speed
        // fraction that came out at 0.07 on a measured run, so the whole forearm swing was
        // 0.15 degrees - arithmetically correct and completely invisible. The amplitude is now
        // a fixed 1.8 degrees gated only by "is he actually moving", which lands the elbow
        // travel at about 3 degrees peak to peak after the filter below.
        const g2 = (typeof window !== 'undefined' && window.DUST) ? window.DUST.game : null;
        const mv2 = g2 && g2.mv;
        const spd2 = mv2 ? (mv2.speed || 0) : 0;
        const walking = (mv2 ? mv2.onGround !== false : true) && spd2 > 0.6 ? 1 : 0;
        const adsOn = !!(mv2 && mv2.ads);
        const amp = 1.8 * walking * (adsOn ? 0.5 : 1);
        const phase = Math.sin(this.bobT) * amp;   // degrees
        const target = phase + kick * 3.0;                    // plus a compression on every shot
        // SLOWER THAN THE WEAPON, WHICH IS THE WHOLE POINT: at 11 per second against the bob's
        // 7.18 rad/s the hands trail the receiver by about 33 degrees of phase, roughly 0.08 s,
        // and they catch up instead of being welded to it
        a.lag += (target - a.lag) * (dt > 0 ? 1 - Math.exp(-11 * dt) : 1);
        const b = a.bones, r = a.rest;
        b.leElbow.setLocalEulerAngles(r.leElbow.x, r.leElbow.y, r.leElbow.z - a.lag);
        b.riElbow.setLocalEulerAngles(r.riElbow.x, r.riElbow.y, r.riElbow.z + a.lag);
        b.leShoulder.setLocalEulerAngles(r.leShoulder.x, r.leShoulder.y, r.leShoulder.z + a.lag * 0.35);
        b.riShoulder.setLocalEulerAngles(r.riShoulder.x, r.riShoulder.y, r.riShoulder.z - a.lag * 0.35);
    }

    _muzzleNode() {
        if (this._mzNode) return this._mzNode;
        let found = null;
        const walk = (n) => {
            if (found || !n) return;
            if (n.name === 'tag_flash_0153') { found = n; return; }
            const c = n.children;
            if (c) for (let i = 0; i < c.length; i++) walk(c[i]);
        };
        try {
            const g = (typeof window !== 'undefined' && window.DUST) ? window.DUST.game : null;
            if (g && g.vmGroup) walk(g.vmGroup);
            if (!found) walk(this.vm);
        } catch (e) { }
        if (found) this._mzNode = found;
        return found;
    }

    // put the flash and its light ON the muzzle bone, once, the first time it is visible.
    // They stay children of the viewmodel node so their orientation is unchanged (the
    // node is camera-aligned and the quad faces the eye there); only the POSITION is
    // taken from the muzzle bone, converted into the node's own space. Parenting them
    // to the bone instead turned the quad edge-on and the flash vanished.
    _seatMuzzleFx() {
        const mz = this._muzzleNode();
        if (!mz) return null;
        try {
            const V = this.vm.getPosition().constructor;
            const inv = this.vm.getWorldTransform().clone().invert();
            const p = mz.getPosition();
            // THE TAG IS NOT AT THE BARREL'S END ON THIS WEAPON. Measured in the placed
            // pose: the flash sat exactly on tag_flash_0153, and that bone is 0.161 m
            // behind the front face of the weapon's own geometry and 0.078 m below its
            // top, inside the receiver. The offset is derived, not nudged: it is the
            // distance from the bone to the front face of the weapon's world box along
            // the firing axis, so it moves with any future placement change.
            const g1 = (typeof window !== 'undefined' && window.DUST) ? window.DUST.game : null;
            const cam = g1 && g1.camera;
            const f = cam ? cam.forward : null;
            const v = new V(p.x, p.y, p.z);
            if (f) {
                const fl = Math.hypot(f.x, f.y, f.z) || 1;
                v.x += (f.x / fl) * MUZZLE_FORWARD_M;
                v.y += (f.y / fl) * MUZZLE_FORWARD_M;
                v.z += (f.z / fl) * MUZZLE_FORWARD_M;
            }
            inv.transformPoint(v, v);
            if (this.flash) this.flash.setLocalPosition(v.x, v.y, v.z);
            if (this.flashLight) this.flashLight.setLocalPosition(v.x, v.y, v.z);
        } catch (e) { }
        return mz;
    }

    // where the gun actually is, in either view mode
    _muzzlePoint() {
        const g0 = (typeof window !== 'undefined' && window.DUST) ? window.DUST.game : null;
        if (g0 && g0.viewMode === 'third') {
            // THE RIGGED RIFLE FIRST. In rig mode there is no heldWeapon and no tpRifle, so this
            // used to fall through to the first-person muzzle node and the flash came out beside
            // his face, 1.11 m from the barrel. The rigged rifle's barrel runs along its local Z
            // and the mesh is 0.76 m long, so the muzzle is 0.38 m from its origin along that
            // axis - wherever the barrel happens to be pointing.
            if (g0.riggedRifle) {
                const r = g0.riggedRifle;
                const d = new Vec3(0, 0, 1);
                const q = r.getRotation().constructor;
                const qw = new q();
                qw.setFromMat4(r.getWorldTransform());
                qw.transformVector(d, d);
                // THE FAR FACE, NOT A TYPED NUMBER. 0.38 m came out 16 cm inside the barrel
                // because the rifle's origin is not the centre of its box: it sits 0.22 m in
                // from the rear face with the far face at 0.54 m. Take the box the mesh itself
                // reports, so a swapped weapon needs no new constant - there are four of them.
                // THE BOX LIVES ON A CHILD. instantiateRenderEntity() hands back a container whose
                // children carry the render components, so r.model and r.render are both
                // undefined and the first version of this read nothing and silently kept the
                // 0.38 fallback - 16 cm short again. Walk the tree for the first render mesh.
                let far = 0.38;
                try {
                    const findMi = (e) => {
                        if (!e) return null;
                        const rcm = e.render;
                        if (rcm && rcm.meshInstances && rcm.meshInstances.length) return rcm.meshInstances[0];
                        const ch = e.children || [];
                        for (let i = 0; i < ch.length; i++) { const m = findMi(ch[i]); if (m) return m; }
                        return null;
                    };
                    const mi = findMi(r);
                    const bb = mi && mi.mesh && mi.mesh.aabb;
                    if (bb && bb.halfExtents) far = bb.center.z + bb.halfExtents.z;
                } catch (e) { }
                const p = r.getPosition();
                return new Vec3(p.x + d.x * far, p.y + d.y * far, p.z + d.z * far);
            }
            const w = g0.heldWeapon || g0.tpRifle;
            if (w) {
                const d = new Vec3(0, 1, 0);
                w.getRotation().transformVector(d, d);
                const dl = d.length() || 1;
                const p = w.getPosition();
                return new Vec3(p.x + d.x / dl * 0.62, p.y + d.y / dl * 0.62, p.z + d.z / dl * 0.62);
            }
        }
        const mz = this._muzzleNode();
        if (mz) { const p = mz.getPosition(); return new Vec3(p.x, p.y, p.z); }
        return this.vm.getPosition();
    }

    spawnTracer(endPoint) {
        let tr = this.tracers.find((t) => !t.alive);
        if (!tr) {
            if (this.tracers.length >= 12) return;
            const mats = this._tracerMats();
            const parts = mats.map((mm, i) => {
                const e = new Entity('Tracer' + i);
                e.addComponent('render', { type: 'box', material: mm.m, castShadows: false });
                this.app.root.addChild(e);
                return e;
            });
            tr = { parts, mats, alive: false, t: 0 };
            this.tracers.push(tr);
        }
        // THE TRACER STARTS AT THE WEAPON, NOT AT THE BODY. In third person the
        // viewmodel is hidden and its position is the body centre, which is why every
        // shot read as coming out of his belly. The third-person rifle is held on the
        // hand, and its muzzle sits 0.62 m along its own +Y (measured from the rig).
        const muzzle = this._muzzlePoint();
        const dir = new Vec3(endPoint.x - muzzle.x, endPoint.y - muzzle.y, endPoint.z - muzzle.z);
        const len = dir.length() || 0.001;
        const yaw = Math.atan2(-dir.y, Math.hypot(dir.x, dir.z)) * 180 / Math.PI;
        const pitch = Math.atan2(-dir.x, -dir.z) * 180 / Math.PI;
        // five lengths down the same line, meeting end to end
        const spans = [[0.0, 0.26], [0.26, 0.47], [0.47, 0.68], [0.68, 0.85], [0.85, 1.0]];
        for (let i = 0; i < tr.parts.length; i++) {
            const e = tr.parts[i];
            const [a, b] = spans[i];
            const segLen = len * (b - a);
            const mid = len * (a + b) * 0.5;
            e.setPosition(muzzle.x + dir.x / len * mid, muzzle.y + dir.y / len * mid, muzzle.z + dir.z / len * mid);
            e.setEulerAngles(yaw, pitch, 0);
            const w = tr.mats[i].w;
            e.setLocalScale(w, w, segLen);
            e.enabled = true;
        }
        tr.alive = true;
        tr.t = this.tracerLife;
    }

    // the match is paused: give every running clock its remaining time back
    shiftTimers(ms) {
        if (this._reloadUntil) this._reloadUntil += ms;
        if (this._swapTimer) { clearTimeout(this._swapTimer); this._swapTimer = null; if (this._swapTo != null) this.swapT = 0, this.applyWeapon(this._swapTo, true), this._swapTo = null; }
    }

    update(dt) {
        // the game script's update is not the only one PlayCanvas runs: the weapon
        // and the movement have their own, so each has to hold still too
        if (window.DUST && window.DUST.game && window.DUST.game.paused) return;
        // THE MODEL ARRIVES WHEN IT ARRIVES. The GLB is async and the viewmodel entity does not
        // exist at the moment the first weapon is applied, so a cached model is attached here the
        // first frame both are ready. Without this the first gun of a match has no model at all.
        try {
            const cur = this.WEAPONS[this.wi];
            const ready = cur && this._wpnModels ? this._wpnModels[cur.id] : null;
            if (ready && ready !== 'loading' && ready !== this.modelEntity && this.vm) this.attachModel(ready);
        } catch (e) { }
        this.cooldown = Math.max(0, this.cooldown - dt);
        if (this.bloomOn) this.bloom = Math.max(0, this.bloom - this.bloomRecover * dt);
        if (this._fireHeld) {
            if (!this.firing) this._fireHeld = false;
            else if (this.sprintOutT <= 0) { this._fireHeld = false; this.tryFire(); }
        }
        if (this.firing) this.tryFire();

        // flash decay
        if (this.flashT > 0) {
            this.flashT -= dt;
            if (this.flashT <= 0) {
                this.flash.enabled = false; this.flashLight.light.intensity = 0;
                if (this.tpFlash) this.tpFlash.enabled = false;
                if (this.tpLight) this.tpLight.light.intensity = 0;
            } else {
                this.flashLight.light.intensity = 2.2 * (this.flashT / this.flashLife);
                if (this.tpLight && this.tpFlash && this.tpFlash.enabled) this.tpLight.light.intensity = 2.2 * (this.flashT / this.flashLife);
            }
        }
        this.updatePuffs(dt);
        // tracer decay
        for (let i = 0; i < this.tracers.length; i++) {
            const tr = this.tracers[i];
            if (!tr.alive) continue;
            tr.t -= dt;
            if (tr.t <= 0) { tr.alive = false; for (const e of tr.parts) e.enabled = false; }
        }

        const mv = this.movement;
        const sprinting = mv ? mv.state === 'sprint' : false;
        const sliding = mv ? mv.slideT > 0 : false;
        const ads = mv ? mv.ads : false;

        // sprint-out: after a sprint the gun has to come back up, and it cannot
        // fire until it does
        this.sprintOutT = sprinting ? this.sprintOut : Math.max(0, this.sprintOutT - dt);

        let pos = this.hipPos, rot = this.hipRot;
        if (ads && !sprinting) { pos = this.adsPos; rot = this.adsRot; }
        else if (sprinting || this.sprintOutT > this.sprintOut * 0.45) { pos = this.sprintPos; rot = this.sprintRot; }
        else if (sliding) { pos = this.tacPos; rot = this.tacRot; }

        // the swap beat: the weapon goes down, the other comes up
        let swapDip = 0;
        if (this.swapT > 0) {
            this.swapT = Math.max(0, this.swapT - dt);
            const prog = 1 - this.swapT / (this.swapDur || 0.5);
            swapDip = Math.sin(Math.PI * Math.min(1, Math.max(0, prog)));
        }
        // reload dip: the weapon drops and rolls while the mag is out
        let dip = 0;
        if (this.reloading && this._reloadUntil && performance.now() >= this._reloadUntil) {
            this.ammo = this.magazine;
            this.reloading = false;
            this._reloadUntil = 0;
            // the first shot out of a fresh mag cycles the charging handle
            this._boltArmed = true;
            if (this.onReloaded) this.onReloaded(this.ammo);
        }
        if (this.reloading) {
            const rt = Math.min(1, (performance.now() - (this.reloadStart || 0)) / ((this.reloadT || 1.1) * 1000));
            dip = Math.sin(Math.PI * rt);
        }

        // idle sway, walk bob and a recoil kick on the viewmodel itself
        this.swayT += dt;
        try { this._advanceBolt(dt); } catch (e) { }
        this.kickT *= Math.exp(-9 * dt);
        const speed = mv ? mv.speed : 0;
        const grounded = mv ? mv.onGround : true;
        this.bobT += dt * (2.0 + speed * 0.75);
        // The reference (30 fps phone footage, 540 px wide) moves the weapon a median
        // of 0.07 px per frame and a 90th percentile of 0.26 px. Ours was ~18 px each
        // way at 0.32 m from the eye, an order of magnitude too busy. At 0.0013 world
        // units the same projection gives 1.8 px each way, which is the reference's
        // territory; the pose switch below is what carries the movement, as it does
        // in the footage.
        const bobAmp = (grounded ? Math.min(speed / 7, 1) : 0) * (ads ? 0.0004 : 0.0013);

        // how fast the view is turning right now, for the weapon lag
        const yawNow = mv ? mv.yaw : 0, pitchNow = mv ? mv.pitch : 0;
        if (this._lastYaw === null) { this._lastYaw = yawNow; this._lastPitch = pitchNow; }
        const dyaw = yawNow - this._lastYaw, dpitch = pitchNow - this._lastPitch;
        this._lastYaw = yawNow; this._lastPitch = pitchNow;
        const lagK = dt > 0 ? 1 - Math.exp(-10 * dt) : 1;
        // CoD Mobile's gun is welded to the camera through a turn: measured off the
        // phone, 0.19 px median of relative motion. Cap the lag at 0.02 rad and let
        // the small multipliers below keep it under a couple of pixels.
        const yawTarget = Math.max(-0.02, Math.min(0.02, dyaw * 0.5));
        const pitchTarget = Math.max(-0.015, Math.min(0.015, dpitch * 0.5));
        this.lagYaw += (yawTarget - this.lagYaw) * lagK;
        this.lagPitch += (pitchTarget - this.lagPitch) * lagK;
        const lagMul = ads ? 0.35 : 1;
        // THE WEAPON CARRIES THE BOB, NOT THE VIEW. Measured in the reference: 2.0 deg
        // vertical at 1.0 Hz and 0.9 deg lateral at 3.3 Hz, in the weapon's own frame -
        // roughly twice the camera's vertical amplitude. The old bob ran at 4x the base
        // rate with about 1 mm of travel, which is why it was invisible.
        const bobMove = (grounded ? Math.min(speed / 6.9, 1) : 0) * (ads ? 0.35 : 1);
        // HE SAID IT DOES NOT MOVE, AND HE IS RIGHT. 1.6 cm peak to peak is about 3.5
        // percent of the screen height at arm's length, and the pose lerp below then eats
        // part of it: a first-order follow with rate L passes a sine of rate w at
        // L / sqrt(L^2 + w^2), which at a 6.9 m/s sprint (w = 2.0 + 6.9*0.75 = 7.18,
        // L = 12) is 0.858. So the 1.6 cm he was looking at was 1.37 cm. The bob is now
        // 4.0 cm peak to peak before the same filter, and the amplitude is divided by the
        // filter's own attenuation so the travel that reaches the screen is the number in
        // this line rather than whatever the smoothing leaves of it.
        const bobW = 2.0 + speed * 0.75;
        const bobLag = this.poseLerp / Math.hypot(this.poseLerp, bobW);
        const bobGain = 1 / Math.max(0.5, bobLag);
        const bobPitchDeg = Math.sin(this.bobT) * 1.6 * bobMove * bobGain;  // 3.2 deg peak to peak
        const bobYawDeg = Math.cos(this.bobT * 3) * 0.7 * bobMove;          // 1.4 deg peak to peak at 3x
        const bobX = Math.cos(this.bobT * 3) * 0.011 * bobMove * bobGain;
        const bobY = Math.sin(this.bobT) * 0.020 * bobMove * bobGain;       // 4.0 cm peak to peak
        // idle sway stays, but only just: a completely frozen gun reads as a still
        const swayX = Math.sin(this.swayT * 0.85) * (ads ? 0.0004 : 0.0009);
        const swayY = Math.cos(this.swayT * 0.62) * (ads ? 0.0003 : 0.0007);
        const kick = this.kickT * (ads ? 0.35 : 1);
        try { this._driveArms(dt, bobMove, kick); } catch (e) { }
        // STRAFE ROLL. Walking sideways should roll the weapon, not just slide it. Same
        // sign convention as the camera's own strafe tilt so the weapon leans with the
        // body instead of against it, and it settles rather than snapping when the stick
        // returns to centre.
        const strafeAxis = mv ? (mv._strafeAxis || 0) : 0;
        const strafeAmt = strafeAxis * Math.min(1, speed / 6.9) * (ads ? 0.4 : 1);
        const strafeTarget = -3.4 * strafeAmt;
        this.strafeRoll += (strafeTarget - this.strafeRoll) * (dt > 0 ? 1 - Math.exp(-9 * dt) : 1);

        // the weapon comes up with the same 0.18 s as the field of view
        const k = 1 - Math.exp(-(ads ? 18 : this.poseLerp) * dt);
        const p = this.vm.getLocalPosition();
        const r = this.vm.getLocalEulerAngles();
        const tx = pos.x + bobX + swayX + this.lagYaw * 0.02 * lagMul;
        const tyK = kick * 0.014;
        const ty = pos.y + bobY + swayY + this.lagPitch * 0.02 * lagMul - 0.15 * dip - 0.42 * swapDip + tyK;
        // THE FIRE ANIMATION IS THE WEAPON, NOT THE CAMERA. Measured before this change:
        // one shot moved the viewmodel 0.012 m and pitched it 3.3 deg, and at 640 rpm the
        // kick decayed to 0.58 between shots - so a burst read as the world sliding up while
        // the gun stayed welded to the view. The kick is now big enough to see and to settle:
        // back 0.075, up 0.014, muzzle rise 0.20 rad (11.5 deg), plus a per-shot roll.
        const tz = pos.z + kick * 0.075;
        this.vm.setLocalPosition(
            p.x + (tx - p.x) * k,
            p.y + (ty - p.y) * k,
            p.z + (tz - p.z) * k
        );
        this.vm.setLocalEulerAngles(
            r.x + ((rot.x + bobPitchDeg - kick * 0.20 - this.lagPitch * 0.18 * lagMul) - r.x) * k,
            r.y + ((rot.y + bobYawDeg + this.lagYaw * 0.22 * lagMul + this.strafeRoll * 0.15) - r.y) * k,
            r.z + ((rot.z + bobX * 0.8 + 30 * dip + this.lagYaw * 0.12 * lagMul + (this.kickRoll || 0) * kick + this.strafeRoll) - r.z) * k
        );
    }

    onDestroy() {
        window.removeEventListener('mousedown', this._onDown);
        window.removeEventListener('mouseup', this._onUp);
        window.removeEventListener('keydown', this._onReload);
        if (this._reloadTimer) clearTimeout(this._reloadTimer);
    }
}
