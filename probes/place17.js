const puppeteer = require('puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 760, height: 520, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { try { Element.prototype.requestFullscreen = () => Promise.resolve(); } catch (e) {} });
  await p.goto('http://127.0.0.1:8123/play.html?v281&bots=0&camfreeze=1&cb=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
  await p.waitForFunction(() => window.DUST && window.DUST.game && window.DUST.game.mapReady, { polling: 200, timeout: 90000 });
  await p.evaluate(() => { const b = document.getElementById('m-play'); if (b) b.click(); });
  await sleep(4500);
  await p.evaluate(() => { const g = window.DUST.game; if (g.setView) g.setView('third'); });
  await sleep(1200);
  // step 1: unskin + scale, and stash the reference entities
  const init = await p.evaluate(() => {
    const g = window.DUST.game, hw = g.heldWeapon;
    const unskin = (e) => { if (e.render && e.render.meshInstances) e.render.meshInstances.forEach((mi) => { if (mi.skinInstance) mi.skinInstance = null; }); e.children.forEach(unskin); };
    unskin(hw);
    hw.setLocalPosition(0, 0, 0); hw.setLocalRotation(0, 0, 0, 1); hw.setLocalScale(1, 1, 1);
    g.update = function () {}; if (g.mv && g.mv.update) g.mv.update = function () {};
    g.app.autoRender = false;
    g.app.render();
    let muzzle = null, sling = null;
    const f = (e) => { if (!muzzle && /^tag_flash_0153$/.test(e.name)) muzzle = e; if (!sling && /^tag_sling_0150$/.test(e.name)) sling = e; e.children.forEach(f); };
    f(hw);
    window.__mz = muzzle; window.__sl = sling;
    const bb = { mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9] };
    const w = (e) => { if (e.render && e.render.enabled && e.render.meshInstances) e.render.meshInstances.forEach((mi) => { const a = mi.aabb; if (!a) return; const c = [a.center.x, a.center.y, a.center.z], h = [a.halfExtents.x, a.halfExtents.y, a.halfExtents.z]; for (let i = 0; i < 3; i++) { bb.mn[i] = Math.min(bb.mn[i], c[i] - h[i]); bb.mx[i] = Math.max(bb.mx[i], c[i] + h[i]); } }); e.children.forEach(w); };
    w(hw);
    const longest = Math.max(bb.mx[0] - bb.mn[0], bb.mx[1] - bb.mn[1], bb.mx[2] - bb.mn[2]);
    const k = 0.85 / longest;
    hw.setLocalScale(k, k, k);
    g.app.render();
    return { k: +k.toFixed(3), hasMuzzle: !!muzzle, hasSling: !!sling };
  });
  console.log('INIT ' + JSON.stringify(init));
  const rows = [];
  for (let pass = 0; pass < 5; pass++) {
    const r = await p.evaluate((pass) => {
      const g = window.DUST.game, hw = g.heldWeapon;
      const V = hw.getPosition().constructor, Q = hw.getRotation().constructor;
      const mw = window.__mz.getWorldTransform().getTranslation();
      const sw = window.__sl.getWorldTransform().getTranslation();
      const axis = new V(mw.x - sw.x, mw.y - sw.y, mw.z - sw.z); axis.normalize();
      const f = g.camera.forward; const fwd = new V(f.x, 0, f.z); fwd.normalize();
      const dot = Math.max(-1, Math.min(1, axis.dot(fwd)));
      const ax = new V(); axis.cross(fwd, ax);
      const q = new Q();
      if (ax.lengthSq() < 1e-10) { if (dot < 0) q.setFromAxisAngle(new V(0, 1, 0), 180); else q.set(0, 0, 0, 1); }
      else { ax.normalize(); q.setFromAxisAngle(ax, Math.acos(dot) * 180 / Math.PI); }
      const ch = []; let ce = hw.parent; while (ce) { ch.push(ce); ce = ce.parent; }
      const Prot = new Q(); Prot.set(0, 0, 0, 1);
      for (let i = ch.length - 1; i >= 0; i--) Prot.mul(ch[i].getRotation());
      const invProt = new Q(Prot.x, Prot.y, Prot.z, Prot.w).invert();
      const lc = new Q(); lc.mul2(invProt, q); lc.mul2(lc, Prot);
      const cur = hw.getLocalRotation();
      const nw = new Q(); nw.mul2(lc, cur);
      hw.setLocalRotation(nw);
      // position: the muzzle to hand + forward*0.55, measured after the rotation settles
      g.app.render();
      const mw2 = window.__mz.getWorldTransform().getTranslation();
      const hand = hw.parent.getWorldTransform().getTranslation();
      const tgt = { x: hand.x + fwd.x * 0.55, y: hand.y - 0.04, z: hand.z + fwd.z * 0.55 };
      const pos = hw.getPosition();
      hw.setPosition(pos.x + (tgt.x - mw2.x), pos.y + (tgt.y - mw2.y), pos.z + (tgt.z - mw2.z));
      g.app.render();
      const mw3 = window.__mz.getWorldTransform().getTranslation();
      const sw3 = window.__sl.getWorldTransform().getTranslation();
      const a3 = new V(mw3.x - sw3.x, mw3.y - sw3.y, mw3.z - sw3.z); a3.normalize();
      return { pass, dotBefore: +dot.toFixed(3), dot: +a3.dot(fwd).toFixed(3), y: +a3.y.toFixed(3), err: +Math.hypot(mw3.x - tgt.x, mw3.y - tgt.y, mw3.z - tgt.z).toFixed(3) };
    }, pass);
    rows.push(r);
  }
  console.log('PASSES ' + JSON.stringify(rows));
  await p.evaluate(() => window.DUST.game.app.render());
  await p.screenshot({ path: '/downloads/pc-fps/P17-behind.png' });
  await p.evaluate(() => { const g = window.DUST.game, pl = g.player, dbg = g._debugCam; const t = pl.getWorldTransform().getTranslation(); const Vec = pl.getPosition().constructor; dbg.setPosition(t.x - 2.6, t.y + 1.5, t.z - 1.0); dbg.lookAt(new Vec(t.x, t.y + 1.2, t.z)); g.app.render(); });
  await p.screenshot({ path: '/downloads/pc-fps/P17-side.png' });
  console.log('ERR ' + JSON.stringify(errs.slice(0, 2)));
  await b.close();
})().catch(e => { console.log('ERR ' + e.message); process.exit(1); });
