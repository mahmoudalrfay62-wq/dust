const puppeteer = require('puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 640, height: 440, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.evaluateOnNewDocument(() => { try { Element.prototype.requestFullscreen = () => Promise.resolve(); } catch (e) {} });
  await p.goto('http://127.0.0.1:8123/play.html?v281&bots=0&cb=' + Date.now(), { waitUntil: 'load', timeout: 60000 });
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
    const stockNow = () => { let s2 = null; const w = (e) => { if (e.render && e.render.enabled && e.render.meshInstances) e.render.meshInstances.forEach((mi) => { if (!s2 && /stock/.test((mi.material && mi.material.name) || '') && mi.aabb) s2 = new V(mi.aabb.center.x, mi.aabb.center.y, mi.aabb.center.z); }); e.children.forEach(w); }; w(h); return s2; };
    const cf = g.camera.forward; const fwd = new V(cf.x, 0, cf.z); fwd.normalize();
    const ch = []; let ce = h.parent; while (ce) { ch.push(ce); ce = ce.parent; }
    const Prot = new Q(); Prot.set(0, 0, 0, 1);
    for (let i = ch.length - 1; i >= 0; i--) Prot.mul(ch[i].getRotation());
    const invProt = new Q(Prot.x, Prot.y, Prot.z, Prot.w).invert();
    const measure = () => { const m = mz.getWorldTransform().getTranslation(); const s = stockNow(); const a = new V(m.x - s.x, m.y - s.y, m.z - s.z); a.normalize(); return a; };
    const out = [];
    const cands = {
      direct: (q) => q,
      inv_q_prot: (q) => { const L = new Q(); L.mul2(invProt, q); L.mul2(L, Prot); return L; },
      prot_q_inv: (q) => { const L = new Q(); L.mul2(Prot, q); L.mul2(L, invProt); return L; },
      conj: (q) => new Q(-q.x, -q.y, -q.z, q.w),
      conj_flip: (q) => { const f2 = new Q(); f2.setFromAxisAngle(new V(0, 1, 0), 180); const cf2 = new Q(-f2.x, -f2.y, -f2.z, f2.w); const cq = new Q(-q.x, -q.y, -q.z, q.w); const L = new Q(); L.mul2(cf2, cq); return L; }
    };
    for (const name of Object.keys(cands)) {
      h.setLocalRotation(0, 0, 0, 1); g.app.render();
      const a0 = measure();
      const d0 = Math.max(-1, Math.min(1, a0.dot(fwd)));
      const cx = a0.y * fwd.z - a0.z * fwd.y, cy = a0.z * fwd.x - a0.x * fwd.z, cz = a0.x * fwd.y - a0.y * fwd.x;
      const cl = Math.hypot(cx, cy, cz) || 1;
      const q = new Q(); q.setFromAxisAngle(new V(cx / cl, cy / cl, cz / cl), Math.acos(d0) * 180 / Math.PI);
      h.setLocalRotation(cands[name](q));
      g.app.render();
      const a1 = measure();
      out.push({ name, before: +d0.toFixed(3), after: +a1.dot(fwd).toFixed(3), y: +a1.y.toFixed(3) });
    }
    return { out };
  });
  console.log('FR ' + JSON.stringify(r));
  console.log('ERR ' + JSON.stringify(errs.slice(0, 2)));
  await b.close();
})().catch(e => { console.log('ERR ' + e.message); process.exit(1); });
