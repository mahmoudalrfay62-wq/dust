const puppeteer = require('puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 640, height: 440, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { try { Element.prototype.requestFullscreen = () => Promise.resolve(); } catch (e) {} });
  await p.goto('http://127.0.0.1:8123/play.html?v281&bots=0&camfreeze=1&cb=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.DUST && window.DUST.game && window.DUST.game.mapReady, { polling: 200, timeout: 90000 });
  await p.evaluate(() => { const b = document.getElementById('m-play'); if (b) b.click(); });
  await sleep(4500);
  await p.evaluate(() => { const g = window.DUST.game; if (g.setView) g.setView('third'); });
  await sleep(1200);
  const r = await p.evaluate(() => {
    const g = window.DUST.game, hw = g.heldWeapon;
    const V = hw.getPosition().constructor, Q = hw.getRotation().constructor;
    g.update = function () {}; if (g.mv && g.mv.update) g.mv.update = function () {};
    g.app.autoRender = false;
    const unskin = (e) => { if (e.render && e.render.meshInstances) e.render.meshInstances.forEach((mi) => { if (mi.skinInstance) mi.skinInstance = null; }); e.children.forEach(unskin); };
    unskin(hw);
    const Entity = hw.constructor;
    const h = new Entity('WHolder');
    hw.parent.addChild(h);
    hw.children.slice().forEach((k) => h.addChild(k));
    hw.enabled = false;
    g.app.render();
    let mz = null; const f = (e) => { if (!mz && /^tag_flash_0153$/.test(e.name)) mz = e; e.children.forEach(f); }; f(h);
    const partOf = (re) => { let s2 = null; const w = (e) => { if (e.render && e.render.enabled && e.render.meshInstances) e.render.meshInstances.forEach((mi) => { if (!s2 && re.test((mi.material && mi.material.name) || '') && mi.aabb) s2 = new V(mi.aabb.center.x, mi.aabb.center.y, mi.aabb.center.z); }); e.children.forEach(w); }; w(h); return s2; };
    const cf = g.camera.forward; const fwd = new V(cf.x, 0, cf.z); fwd.normalize();
    const upW = new V(0, 1, 0);
    // source basis from the weapon's own geometry: barrel = stock -> muzzle, up = mag -> receiver
    const stock = partOf(/stock/), body = partOf(/body/), mag = partOf(/mag/);
    const muzzle = mz.getWorldTransform().getTranslation();
    const bx = new V(muzzle.x - stock.x, muzzle.y - stock.y, muzzle.z - stock.z); bx.normalize();
    let uy = new V(body.x - mag.x, body.y - mag.y, body.z - mag.z);
    // orthonormalise up against the barrel
    const d = uy.dot(bx); uy = new V(uy.x - bx.x * d, uy.y - bx.y * d, uy.z - bx.z * d); uy.normalize();
    // hand-computed cross (Vec3.cross writes into this in this build)
    const bz = new V(bx.y * uy.z - bx.z * uy.y, bx.z * uy.x - bx.x * uy.z, bx.x * uy.y - bx.y * uy.x);
    // target basis
    const ty = new V(upW.x - fwd.x * upW.dot(fwd), upW.y - fwd.y * upW.dot(fwd), upW.z - fwd.z * upW.dot(fwd)); ty.normalize();
    const tz = new V(fwd.y * ty.z - fwd.z * ty.y, fwd.z * ty.x - fwd.x * ty.z, fwd.x * ty.y - fwd.y * ty.x);
    // R = T * S^T  (S columns bx,uy,bz ; T columns fwd,ty,tz)
    const S = [[bx.x, uy.x, bz.x], [bx.y, uy.y, bz.y], [bx.z, uy.z, bz.z]];
    const T = [[fwd.x, ty.x, tz.x], [fwd.y, ty.y, tz.y], [fwd.z, ty.z, tz.z]];
    const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let s3 = 0; for (let k = 0; k < 3; k++) s3 += T[i][k] * S[j][k]; R[i][j] = s3; }
    const tr = R[0][0] + R[1][1] + R[2][2];
    let qx, qy, qz, qw;
    if (tr > 0) { const S4 = Math.sqrt(tr + 1) * 2; qw = 0.25 * S4; qx = (R[2][1] - R[1][2]) / S4; qy = (R[0][2] - R[2][0]) / S4; qz = (R[1][0] - R[0][1]) / S4; }
    else if (R[0][0] > R[1][1] && R[0][0] > R[2][2]) { const S4 = Math.sqrt(1 + R[0][0] - R[1][1] - R[2][2]) * 2; qw = (R[2][1] - R[1][2]) / S4; qx = 0.25 * S4; qy = (R[0][1] + R[1][0]) / S4; qz = (R[0][2] + R[2][0]) / S4; }
    else if (R[1][1] > R[2][2]) { const S4 = Math.sqrt(1 + R[1][1] - R[0][0] - R[2][2]) * 2; qw = (R[0][2] - R[2][0]) / S4; qx = (R[0][1] + R[1][0]) / S4; qy = 0.25 * S4; qz = (R[1][2] + R[2][1]) / S4; }
    else { const S4 = Math.sqrt(1 + R[2][2] - R[0][0] - R[1][1]) * 2; qw = (R[1][0] - R[0][1]) / S4; qx = (R[0][2] + R[2][0]) / S4; qy = (R[1][2] + R[2][1]) / S4; qz = 0.25 * S4; }
    const q = new Q(qx, qy, qz, qw);
    const measure = () => {
      const m = mz.getWorldTransform().getTranslation(); const st = partOf(/stock/); const bd = partOf(/body/); const mg = partOf(/mag/);
      const a = new V(m.x - st.x, m.y - st.y, m.z - st.z); a.normalize();
      const u = new V(bd.x - mg.x, bd.y - mg.y, bd.z - mg.z); u.normalize();
      return { dot: +a.dot(fwd).toFixed(3), up: +u.dot(upW).toFixed(3) };
    };
    const cands = {
      direct: (qq) => qq,
      conj: (qq) => new Q(-qq.x, -qq.y, -qq.z, qq.w)
    };
    const out = [];
    for (const name of Object.keys(cands)) {
      h.setLocalRotation(cands[name](q)); g.app.render();
      const m = measure();
      out.push({ name, ...m });
    }
    // keep the better one and pin the muzzle
    const best = out.slice().sort((a, b2) => (b2.dot + b2.up) - (a.dot + a.up))[0];
    h.setLocalRotation(cands[best.name](q)); g.app.render();
    const hand = h.parent.getWorldTransform().getTranslation();
    const m0 = mz.getWorldTransform().getTranslation();
    const pos = h.getPosition();
    h.setPosition(pos.x + (hand.x + fwd.x * 0.55 - m0.x), pos.y + (hand.y - 0.06 - m0.y), pos.z + (hand.z + fwd.z * 0.55 - m0.z));
    g.app.render();
    const fin = measure();
    return { out, best: best.name, final: fin };
  });
  console.log('TA ' + JSON.stringify(r));
  await p.evaluate(() => { const g = window.DUST.game, dbg = g._debugCam; const pl = g.player; const t = pl.getWorldTransform().getTranslation(); const Vec = pl.getPosition().constructor; if (dbg) { dbg.setPosition(t.x - 2.6, t.y + 1.5, t.z - 1.0); dbg.lookAt(new Vec(t.x, t.y + 1.2, t.z)); } g.app.render(); });
  await p.screenshot({ path: '/downloads/pc-fps/TA-side.png' });
  console.log('ERR ' + JSON.stringify(errs.slice(0, 2)));
  await b.close();
})().catch(e => { console.log('ERR ' + e.message); process.exit(1); });
