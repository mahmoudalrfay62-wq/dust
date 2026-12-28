# DUST - assets

Everything in the slice is built from code, so a model can be dropped in without touching
gameplay. `asset-loader.mjs` holds three slots. Fill one in, upload the file, done.

```js
export const ASSET_SLOTS = {
    viewmodel: { url: './assets/rifle.glb', scale: 1, position: [0.17, -0.165, -0.32], rotation: [0, 0, 0] },
    props: [
        { url: './assets/crate.glb', position: [6, 0.6, -8], scale: 1.2, rotationY: 20 },
        { url: './assets/barrier.glb', position: [-9, 0.5, 2], scale: [3, 1, 1], rotationY: 0 }
    ],
    targets: { url: './assets/target.glb', scale: 1 }
};
```

## Slots

**viewmodel** - replaces the rifle in the player's hands. It is parented to the camera, so
ADS, tactical sprint, slide, sway, bob and recoil all keep working on it. Author it pointing
down -Z with the origin near the grip. Use `position` to sit it in frame and `scale` to match
the world.

**props** - world cover. Each one is placed at `position` with `scale` (a number or `[x, y, z]`)
and `rotationY`, and automatically becomes solid: the player collides with it and bullets stop
on it. The collision box is axis-aligned, so keep rotated props roughly box-shaped.

**targets** - replaces the red plates. Each loaded copy is placed on an existing pedestal and
keeps the hit box, health and respawn from the game, so aim and scoring do not change.

## Rules that keep it safe

- A slot that is empty, or a file that fails to load, leaves the procedural default in place.
  A missing asset never breaks the build.
- Supported formats: `.glb` and `.gltf` (plus the textures they reference). `.fbx` and `.obj`
  need converting to glb first - PlayCanvas loads containers, not raw FBX.
- Keep the total under about 20 MB and prefer low-to-mid poly with PBR textures, since this
  runs in a browser at 60 fps.
- Upload the files into `assets/` in this repo, then commit the slot change in
  `asset-loader.mjs`. Nothing else needs editing.
