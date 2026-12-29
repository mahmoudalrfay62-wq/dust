// DUST sky + environment loader. Drop into the repo and call applyDustSky(app) after app.start().
// Verified against PlayCanvas v2.11.0 (the pc.mjs in this repo).
//
// Route A (recommended): the .hdr file. Loads as RGBE, generates the skybox cubemap and the
// prefiltered environment atlas.
// Route B (smaller download): six face PNGs into scene.prefilteredCubemaps.
//
// Measured on this engine, software renderer (upper bound): Route A prefilter ~11.3 s,
// Route B ~0.70 s, atlas 512x512 either way. Measure on the phone before shipping.

import { Asset, Color, EnvLighting } from 'playcanvas';

const SUN_EULER = [-42, 34, 0];          // matches the HDRI sun: elevation 48, azimuth 34 from -Z
// pale blue-white, the sky's own band above the ridge (136,150,169 sampled off the
// live frame): on snow, distance goes pale toward the sky, not grey
const FOG_COLOR = [136 / 255, 150 / 255, 169 / 255];

function loadAsset(app, name, url) {
    const asset = new Asset(name, 'texture', { url }, { mipmaps: false });
    app.assets.add(asset);
    return new Promise((resolve, reject) => {
        asset.once('load', () => resolve(asset.resource));
        asset.once('error', (err) => reject(new Error('failed to load ' + url + ': ' + err)));
        app.assets.load(asset);
    });
}

// Route A
export async function applyDustSky(app, url = './assets/dust-sky-day-1k.hdr') {
    const source = await loadAsset(app, 'dust-sky', url);
    const skybox = EnvLighting.generateSkyboxCubemap(source);
    const lighting = EnvLighting.generateLightingSource(source);
    const envAtlas = EnvLighting.generateAtlas(lighting);
    lighting.destroy();

    app.scene.skybox = skybox;
    app.scene.envAtlas = envAtlas;
    app.scene.skyboxIntensity = 1.0;
    tuneScene(app);
    return envAtlas;
}

// Route B
export async function applyDustSkyFaces(app, dir = './assets/sky') {
    const faces = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
    const texs = [];
    for (const f of faces) {
        texs.push(await loadAsset(app, 'face_' + f, dir + '/' + f + '.png'));
    }
    app.scene.prefilteredCubemaps = texs; // the Scene prefilters these into the env atlas
    app.scene.skybox = texs[0];
    app.scene.skyboxIntensity = 1.0;
    tuneScene(app);
    return app.scene.envAtlas;
}

// Ambient now comes from the sky, so kill the flat ambient that was standing in for it.
export function tuneScene(app) {
    app.scene.ambientLight = new Color(0.04, 0.04, 0.05);
    app.scene.fog.color = new Color(FOG_COLOR[0], FOG_COLOR[1], FOG_COLOR[2]);
}

export function tuneSun(sunEntity) {
    sunEntity.setEulerAngles(SUN_EULER[0], SUN_EULER[1], SUN_EULER[2]);
}
