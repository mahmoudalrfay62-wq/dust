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

import { BoundingBox, Vec3 } from 'playcanvas';

export const ASSET_SLOTS = {
    // the map replaces the blockout arena entirely; scale 1 assumes metres
    map: { url: './assets/coverfire_map.glb?v=90', scale: 1, vox: './assets/map.vox?v=90' },
    viewmodel: { url: './assets/fennec.glb?v=90' },
    // A whole first-person rig: weapon, sleeves and gloves skinned on one 89-joint
    // skeleton, with Take / Shoot / Reload / Watch / Hide clips. Swapped in for the
    // fennec when ?vm=anim is set, so the old viewmodel stays the fallback.
    viewmodelAnim: { url: './assets/animated-rifle.glb?v=90', position: [0, -1.2498, -0.5], rotation: [0, 180, 0], scale: 0.03676 },
    character: { url: './assets/velikan.glb?v=90', scale: 1 },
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

// Loads the animated first-person rig and gives it a legacy animation component,
// which is what this PlayCanvas build ships. Resolves with the entity, the
// component and the clip names in glTF order.

export function loadAnimatedViewmodel(app, slot, parent) {
    return new Promise((resolve, reject) => {
        app.assets.loadFromUrl(slot.url, 'container', (err, asset) => {
            if (err || !asset) { reject(err || new Error('anim viewmodel failed')); return; }
            const res = asset.resource;
            // Render entity first: the model+animation path in this engine throws in
            // _initBoneAabbs while culling, because the skinned mesh is queried before
            // its bones are bound. The render path draws the rig in its bind pose,
            // which for this asset is already the hands-on-weapon pose.
            const entity = res.instantiateModelEntity({});
            entity.name = 'AnimatedViewmodel';
            // the rig carries its own crosshair mesh; the game draws one already
            const hide = (n) => {
                if (n.model && n.model.meshInstances) {
                    for (const mi of n.model.meshInstances) {
                        if (mi.material && /crosshair/i.test(mi.material.name || '')) mi.visible = false;
                    }
                }
                n.children.forEach(hide);
            };
            hide(entity);
            // This engine crashes in _initBoneAabbs on this rig: a vertex blend index
            // runs past the joint list, so the cull pass throws every frame. A fixed
            // custom AABB skips that path entirely, and a viewmodel is always in front
            // of the camera anyway.
            const box = new BoundingBox(new Vec3(0, 0, 0), new Vec3(2, 2, 2));
            const fixAabb = (n) => {
                const mis = [];
                if (n.render && n.render.meshInstances) mis.push(...n.render.meshInstances);
                if (n.model && n.model.meshInstances) mis.push(...n.model.meshInstances);
                for (const mi of mis) { if (mi.skinInstance) mi.setCustomAabb(box); }
                n.children.forEach(fixAabb);
            };
            fixAabb(entity);
            const s = slot.scale === undefined ? 1 : slot.scale;
            entity.setLocalScale(s, s, s);
            if (slot.position) entity.setLocalPosition(slot.position[0], slot.position[1], slot.position[2]);
            if (slot.rotation) entity.setLocalEulerAngles(slot.rotation[0], slot.rotation[1], slot.rotation[2]);
            parent.addChild(entity);
            entity.addComponent('animation', { assets: res.animations });
            const names = res.animations.map((x) => x.name);
            // Take loops; Shoot, Reload and Hide are one-shots
            names.forEach((n, i) => {
                const clip = entity.animation.animations && entity.animation.animations[n];
                if (clip) clip.loop = (i === 0);
            });
            resolve({ entity, anim: entity.animation, clips: names });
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
