// DUST sky + environment loader. Drop into the repo and call applyDustSky(app) after app.start().
// Verified against PlayCanvas v2.11.0 (the pc.mjs in this repo).
//
// Route A (recommended): the .hdr file. Loads as RGBE, generates the skybox cubemap and the
// prefiltered environment atlas.
// Route B (smaller download): six face PNGs into scene.prefilteredCubemaps.
//
// Measured on this engine, software renderer (upper bound): Route A prefilter ~11.3 s,
// Route B ~0.70 s, atlas 512x512 either way. Measure on the phone before shipping.

import { Asset, Color, EnvLighting, Texture, PIXELFORMAT_RGBA8, FILTER_LINEAR, FILTER_LINEAR_MIPMAP_LINEAR, ADDRESS_REPEAT, ADDRESS_CLAMP_TO_EDGE } from 'playcanvas';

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
    // SUNSET PALETTE. The day sky's own fog (pale blue-grey) and a near-black ambient
    // were what this used to write; the map is lit by a low warm sun now, so the haze
    // is warm and the ambient keeps the shadowed faces readable.
    app.scene.ambientLight = new Color(0.070, 0.068, 0.090);
    app.scene.fog.type = 'linear';
    app.scene.fog.color = new Color(0.74, 0.52, 0.30);
    app.scene.fog.start = 22;
    app.scene.fog.end = 150;
}

export function tuneSun(sunEntity) {
    sunEntity.setEulerAngles(SUN_EULER[0], SUN_EULER[1], SUN_EULER[2]);
}

// ---------------------------------------------------------------- sunset sky
// THE SKY AND THE LIGHT COME FROM ONE PICTURE. The day HDR was lighting the map with a
// bright blue sky, which is why a warm sun over white snow still read as daylight: the
// environment atlas was outvoting the key light. This paints the sunset as an
// equirectangular image, then builds both the skybox the player sees and the environment
// atlas the materials are lit by from that same image, so they cannot disagree.
const SUNSET_LOOK = {
    elev: 13,
    az: 236,
    zenith: [18, 24, 44],
    upper: [46, 40, 66],
    mid: [108, 62, 74],
    horizon: [206, 108, 52],
    horizonHot: [238, 170, 100],
    ground: [30, 24, 20]
};

export function paintSunset(W = 1024, H = 512, look = SUNSET_LOOK) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const rgb = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')';
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0.00, rgb(look.zenith));
    grad.addColorStop(0.28, rgb(look.upper));
    grad.addColorStop(0.45, rgb(look.mid));
    grad.addColorStop(0.505, rgb(look.horizon));
    grad.addColorStop(0.545, rgb(look.horizonHot));
    grad.addColorStop(0.60, rgb(look.mid));
    grad.addColorStop(1.00, rgb(look.ground));
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    // the sun sits at its own azimuth, a little above the horizon line
    const su = (((look.az % 360) + 360) % 360) / 360 * W;
    const sv = H * 0.5 - (look.elev / 90) * H * 0.5;
    const glow = g.createRadialGradient(su, sv, 0, su, sv, W * 0.26);
    glow.addColorStop(0.00, 'rgba(255,226,176,1)');
    glow.addColorStop(0.06, 'rgba(255,186,104,0.85)');
    glow.addColorStop(0.22, 'rgba(246,140,66,0.34)');
    glow.addColorStop(1.00, 'rgba(246,140,66,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    g.beginPath();
    g.arc(su, sv, H * 0.022, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,246,220,1)';
    g.fill();
    return cv;
}

export function applySunsetSky(app) {
    const W = 1024, H = 512;
    const cv = paintSunset(W, H);
    const tex = new Texture(app.graphicsDevice, {
        width: W, height: H, format: PIXELFORMAT_RGBA8,
        mipmaps: true, minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR,
        addressU: ADDRESS_REPEAT, addressV: ADDRESS_CLAMP_TO_EDGE, name: 'sunsetSky'
    });
    tex.setSource(cv);
    const skybox = EnvLighting.generateSkyboxCubemap(tex);
    const lighting = EnvLighting.generateLightingSource(tex);
    const envAtlas = EnvLighting.generateAtlas(lighting);
    lighting.destroy();
    app.scene.skybox = skybox;
    app.scene.envAtlas = envAtlas;
    // the environment lights every material, so it is the brightest thing in the scene
    // unless it is held back: 0.45 keeps the metal reflections while letting the low
    // sun be the light that shapes the map
    app.scene.skyboxIntensity = 0.45;
    tuneScene(app);
    return envAtlas;
}
