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
    // the sky's brightness is owned by core.mjs, next to the exposure it compensates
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
    // the sky's brightness is owned by core.mjs, next to the exposure it compensates
    tuneScene(app);
    return app.scene.envAtlas;
}

// THE AMBIENT IS NOT SET HERE. This function used to write 0.070/0.068/0.090, and because
// it runs when the photo sky finishes loading - after the game's preset has already set the
// ambient - it won the race and put the match back to near-dark. The preset in core.mjs is
// the one owner of that value now.
export function tuneScene(app) {
    // THE FOG IS NOT SET HERE. core.mjs applySkySet is the only writer. This ran when the
    // photo finished loading, after applySkySet had already put the chosen set's fog on the
    // scene, and painted a fixed orange over it - so a morning sky sat on a sunset haze and
    // the sand went yellow. It writes nothing now; the export stays so the callers do not
    // have to know.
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
    elev: 11,
    az: 236,
    zenith: [22, 34, 66],
    upper: [58, 54, 96],
    mid: [146, 84, 88],
    horizon: [236, 132, 62],
    horizonHot: [255, 196, 120],
    ground: [34, 26, 22]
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
    // THE SUN ITSELF: a bright core with a second, tighter halo on top of the wide glow,
    // so it reads as a sun and not as a lighter patch of sky
    const halo = g.createRadialGradient(su, sv, 0, su, sv, W * 0.075);
    halo.addColorStop(0.00, 'rgba(255,248,226,1)');
    halo.addColorStop(0.18, 'rgba(255,214,150,0.72)');
    halo.addColorStop(1.00, 'rgba(255,170,90,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, W, H);
    // AN EXPLICIT SUN. He asked for a sun you can see rather than a glow: a solid disc with
    // a hard edge and a thin bright rim, so it reads as an object in the sky and not as a
    // lighter patch of it.
    const sunR = H * 0.052;
    g.beginPath();
    g.arc(su, sv, sunR, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255,251,235,1)';
    g.fill();
    g.lineWidth = Math.max(1.5, sunR * 0.10);
    g.strokeStyle = 'rgba(255,238,196,0.95)';
    g.stroke();
    // and the tight bloom that sits on the disc's edge
    const rim = g.createRadialGradient(su, sv, sunR * 0.92, su, sv, sunR * 1.9);
    rim.addColorStop(0, 'rgba(255,226,168,0.85)');
    rim.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = rim;
    g.fillRect(0, 0, W, H);
    // CLOUDS. An empty sky is what he complained about: long soft bands low down where the
    // sunset catches them, and a few higher and thinner, warm underneath and grey on top.
    // CLOUDS WITH SHAPE. Faint bands read as haze, which is what he complained about: each
    // cloud is now a cluster of overlapping lobes, lit on the top with the sunset colour and
    // dark underneath, with a flat shaded base - the shape of a cloud rather than a smear.
    const lobe = (cx, cy, rx, ry, top, bottom, alpha) => {
        const cg = g.createLinearGradient(cx, cy - ry, cx, cy + ry);
        cg.addColorStop(0, 'rgba(' + top[0] + ',' + top[1] + ',' + top[2] + ',' + alpha + ')');
        cg.addColorStop(0.55, 'rgba(' + bottom[0] + ',' + bottom[1] + ',' + bottom[2] + ',' + (alpha * 0.95) + ')');
        cg.addColorStop(1, 'rgba(' + bottom[0] + ',' + bottom[1] + ',' + bottom[2] + ',0)');
        g.fillStyle = cg;
        g.beginPath();
        g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
    };
    const cloud = (cx, cy, w, seedIn, lit, alpha) => {
        let sd = seedIn;
        const rr = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
        const lobes = 6 + Math.floor(rr() * 4);
        const top = [lit[0], lit[1], lit[2]];
        const bottom = [Math.round(lit[0] * 0.52), Math.round(lit[1] * 0.46), Math.round(lit[2] * 0.50)];
        // the shaded base first, so the lit lobes sit on top of it
        g.save();
        g.globalAlpha = 1;
        const baseW = w * 0.95, baseH = w * 0.20;
        const bg = g.createLinearGradient(cx, cy - baseH, cx, cy + baseH);
        bg.addColorStop(0, 'rgba(' + bottom[0] + ',' + bottom[1] + ',' + bottom[2] + ',' + (alpha * 0.9) + ')');
        bg.addColorStop(1, 'rgba(' + bottom[0] + ',' + bottom[1] + ',' + bottom[2] + ',0)');
        g.fillStyle = bg;
        g.beginPath();
        g.ellipse(cx, cy + baseH * 0.25, baseW, baseH, 0, 0, Math.PI * 2);
        g.fill();
        for (let i = 0; i < lobes; i++) {
            const t = lobes === 1 ? 0.5 : i / (lobes - 1);
            const lx = cx + (t - 0.5) * w * 1.5;
            const hump = Math.sin(t * Math.PI);
            const ly = cy - hump * w * 0.16 + (rr() - 0.5) * w * 0.05;
            const rx = w * (0.16 + rr() * 0.14);
            const ry = rx * (0.55 + hump * 0.45);
            lobe(lx, ly, rx, ry, top, bottom, alpha * (0.75 + 0.25 * hump));
        }
        g.restore();
    };
    // a seeded scatter, so the sky is the same every load and on every phone
    let seed = 20261230;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 9; i++) {
        const cx = rnd() * W;
        const cy = H * (0.40 + rnd() * 0.12);          // low, in the sunset band
        const w = W * (0.07 + rnd() * 0.10);
        cloud(cx, cy, w, (i + 3) * 7919, [255, 198, 152], 0.50 + rnd() * 0.26);
    }
    for (let i = 0; i < 5; i++) {
        const cx = rnd() * W;
        const cy = H * (0.24 + rnd() * 0.14);          // higher, cooler, smaller
        const w = W * (0.05 + rnd() * 0.07);
        cloud(cx, cy, w, (i + 11) * 104729, [206, 196, 214], 0.36 + rnd() * 0.18);
    }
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
    // 0.45 dimmed the whole sky to half, which is why a sunset read as a flat dark
    // gradient. The metal still gets its reflections at 0.8, and the sky is a sky again.
    app.scene.skyboxIntensity = 0.8;
    tuneScene(app);
    return envAtlas;
}

// A PHOTOGRAPHED SKY, NOT A PAINTED ONE. He asked for blue with real clouds and a visible
// sun, and no amount of procedural painting gives that: this is a 4096x2048 equirectangular
// panorama (Poly Haven kloofendal_48d_partly_cloudy_puresky, CC0), turned into the scene
// skybox and into the environment atlas so the light in the sky and the light on the metal
// are the same light.
// THE SKY HE LOOKS AT AND THE LIGHT THAT LANDS ON THE FLOOR ARE TWO DIFFERENT JOBS.
// This built both from one picture, so the sunset panorama's amber environment atlas was
// what lit the ground: hue 43, saturation 36-52, the sand turning orange no matter what the
// sun colour or the fog said. The floor is lit by the atlas, not by either of those, which
// is why dialling the sun down changed nothing.
// Now the skybox comes from the picture for the set, and the atlas can come from a SECOND
// picture - the neutral daylight panorama - so a sunset sky lights the map like daylight and
// the floor stays sand. Pass no lightUrl and nothing changes: same picture for both.
const loadPhoto = (u) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('photo sky failed to load: ' + u));
    im.src = u;
});

export function applyPhotoSky(app, url = './assets/sky-4k.jpg', lightUrl = null) {
    return loadPhoto(url).then((img) => {
        // THE SKYBOX SOURCE IS HALF SIZE. A 4096x2048 source makes a 1024-per-face
        // cubemap with full mips, and on a software renderer that is a stall per frame
        // for a sky that is a smooth gradient to the eye. 2048x1024 is the same sky and
        // a quarter of the texture memory on his phone.
        const W2 = Math.min(2048, img.width), H2 = W2 / 2;
        const cv0 = document.createElement('canvas');
        cv0.width = W2; cv0.height = H2;
        cv0.getContext('2d').drawImage(img, 0, 0, W2, H2);
        const tex = new Texture(app.graphicsDevice, {
            width: W2, height: H2, format: PIXELFORMAT_RGBA8,
            mipmaps: true, minFilter: FILTER_LINEAR_MIPMAP_LINEAR, magFilter: FILTER_LINEAR,
            addressU: ADDRESS_REPEAT, addressV: ADDRESS_CLAMP_TO_EDGE, name: 'photoSky'
        });
        tex.setSource(cv0);
        const skybox = EnvLighting.generateSkyboxCubemap(tex);
        // THE ATLAS PICTURE. Same panorama unless a second one is named, and it is loaded
        // and drawn only for the lighting source - the skybox above is already built.
        const lightImg = (lightUrl && lightUrl !== url) ? loadPhoto(lightUrl) : Promise.resolve(img);
        return lightImg.then((limg) => {
            // THE ENVIRONMENT ATLAS IS BUILT FROM A QUARTER-SIZE COPY. Prefiltering a
            // 4096x2048 panorama on the main thread is seconds of stall on a phone, and
            // the atlas is 512 wide either way - the full-resolution image is only needed
            // for the sky he actually looks at.
            let src = tex;
            try {
                const cv = document.createElement('canvas');
                cv.width = Math.min(1024, limg.width); cv.height = cv.width / 2;
                const c2 = cv.getContext('2d');
                c2.drawImage(limg, 0, 0, cv.width, cv.height);
                src = new Texture(app.graphicsDevice, {
                    width: cv.width, height: cv.height, format: PIXELFORMAT_RGBA8,
                    mipmaps: false, minFilter: FILTER_LINEAR, magFilter: FILTER_LINEAR,
                    addressU: ADDRESS_REPEAT, addressV: ADDRESS_CLAMP_TO_EDGE, name: 'photoSkyLight'
                });
                src.setSource(cv);
            } catch (e) { src = tex; }
            const lighting = EnvLighting.generateLightingSource(src);
            const envAtlas = EnvLighting.generateAtlas(lighting);
            lighting.destroy();
            app.scene.skybox = skybox;
            app.scene.envAtlas = envAtlas;
            app.scene.skyboxIntensity = 1.0;
            tuneScene(app);
            return envAtlas;
        });
    });
}
