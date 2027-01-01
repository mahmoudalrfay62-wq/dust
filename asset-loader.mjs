// Asset slots for DUST.
//
// Everything the game draws is built in code today, so a new model can be
// dropped in without touching gameplay. Put a .glb / .gltf (or a zip-less
// container export) in the repo, point a slot at it, and it replaces the
// default. Nothing else needs to change.
//
// Example:
//   viewmodel: { url: './assets/rifle.glb', scale: 1, position: [0, 0, 0], rotation: [0, 0, 0] }
//
// Slots:
//   viewmodel - replaces the procedural rifle held by the player. Attached to the
//               camera, so it inherits ADS, sprint and slide poses automatically.
//               Author it pointing down -Z, origin near the grip.
//   props     - world props: crates, barriers, cover. Each one is placed at a
//               position with a scale and a yaw, and becomes a solid the player
//               and bullets collide with.
//   targets   - replaces the red target plates.

export const ASSET_SLOTS = {
    // the map replaces the blockout arena entirely; scale 1 assumes metres
    map: { url: './assets/coverfire_map.glb?v=251', scale: 1, vox: './assets/map.vox?v=251' },
    // fennec.glb (6.3 MB) and velikan.glb (8.0 MB) used to sit here and were fetched on every
    // load: the loader's only test is whether a url is configured, never whether anything will
    // use the model. Neither was drawn - the viewmodel is weapon_vm_sm_victor_* out of pc.mjs and
    // the body is the KayKit Knight - so they cost 7.9 MB of a 14.6 MB match load for nothing.
    // Deleted, not disabled. If a viewmodel or a soldier ever needs its own glb again, it goes
    // back here and the load number goes up with it.
    // THESE TWO ARE LOAD-BEARING AND THE CUT IS REVERSED. v607 removed them and the served build drew
    // NO WEAPON IN HAND and NO PLAYER BODY at 60 s and at 150 s: 763 entities against 2947, `game.character`
    // false, `game.viewmodelEntity` false. So fennec supplies the viewmodel and velikan the body, and the
    // "never drawn" reading was wrong - the viewmodel frame I was looking at was the one fennec animates.
    // 7.9 MB stays spent. Original note: fennec.glb (6.3 MB) and velikan.glb (8.0 MB) were fetched on every
    // load and the served frame shows neither drawn: the viewmodel is weapon_vm_sm_victor_* out of
    // pc.mjs and the body is the KayKit Knight. v604 cut these and hung the splash because the
    // loader's handover waited on `game.character && game.viewmodelEntity` unconditionally; that
    // condition now asks `slotOff()` first (v606) and the 90 s ceiling sits under it, so a null slot
    // can no longer hold the page hostage. If the body turns out to come from this slot, this goes
    // straight back and the 7.9 MB stays spent.
    viewmodel: { url: './assets/fennec.glb?v=251' },
    // VELIKAN IS OUT. It was kept on the reasoning that it supplied the player's body, but the body
    // comes from kev-soldier.glb through CHARACTER.model.rigged (and the bots from bot-vanguard.glb);
    // the slot's only remaining job was its callback, which started the rigged character. Measured on
    // the served 698: velikan.glb was still one of two assets never reporting loaded while the gate
    // sat at 99 percent with game.character false, so a 7.6 MB file nothing draws was holding the
    // menu shut on a slow connection. The start is now called from _loadDeferredSlots instead.
    character: null,
    props: [
        // { url: './assets/crate.glb', position: [4, 0.6, -8], scale: 1.2, rotationY: 20 }
    ],
    targets: null      // e.g. { url: './assets/target.glb', scale: 1 }
};

// Loads one model file and returns a promise for the instantiated entity.
// `container` handles glb/gltf; the callback fires once the asset is ready.
export function loadModel(app, url, opts) {
    const o = opts || {};
    return new Promise((resolve, reject) => {
        app.assets.loadFromUrl(url, 'container', (err, asset) => {
            if (err || !asset) { reject(err || new Error('asset failed: ' + url)); return; }
            const entity = asset.resource.instantiateRenderEntity();
            entity.name = o.name || 'Model';
            if (o.scale !== undefined) {
                if (Array.isArray(o.scale)) entity.setLocalScale(o.scale[0], o.scale[1], o.scale[2]);
                else entity.setLocalScale(o.scale, o.scale, o.scale);
            }
            if (o.position) entity.setLocalPosition(o.position[0], o.position[1], o.position[2]);
            if (o.rotation) entity.setLocalEulerAngles(o.rotation[0], o.rotation[1], o.rotation[2]);
            if (o.rotationY !== undefined) entity.setLocalEulerAngles(0, o.rotationY, 0);
            if (o.parent) o.parent.addChild(entity);
            resolve(entity);
        });
    });
}

// Convenience for the bootstrap: loads every slot that has a url, in parallel,
// and reports what loaded. Failures are non-fatal - the procedural default stays.
export function loadSlots(app, slots, onLoaded) {
    const jobs = [];
    if (slots.viewmodel && slots.viewmodel.url) {
        jobs.push(loadModel(app, slots.viewmodel.url, Object.assign({ name: 'ViewmodelModel' }, slots.viewmodel))
            .then((e) => onLoaded('viewmodel', e))
            .catch((e) => console.warn('viewmodel slot failed, keeping procedural rifle:', e.message)));
    }
    (slots.props || []).forEach((p, i) => {
        if (!p.url) return;
        jobs.push(loadModel(app, p.url, Object.assign({ name: 'Prop' + i }, p))
            .then((e) => onLoaded('prop', e, p))
            .catch((e) => console.warn('prop slot failed:', e.message)));
    });
    if (slots.character && slots.character.url) {
        jobs.push(loadModel(app, slots.character.url, Object.assign({ name: 'CharacterModel' }, slots.character))
            .then((e) => onLoaded('character', e))
            .catch((e) => console.warn('character slot failed:', e.message)));
    }
    if (slots.targets && slots.targets.url) {
        jobs.push(loadModel(app, slots.targets.url, Object.assign({ name: 'TargetModel' }, slots.targets))
            .then((e) => onLoaded('targets', e))
            .catch((e) => console.warn('target slot failed, keeping procedural plates:', e.message)));
    }
    return Promise.all(jobs);
}
