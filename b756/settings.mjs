// Settings, built to Call of Duty Mobile's shape: a left rail of categories, a
// dense list of label-and-control rows, and SAVE / RESET in the bottom right.
// Every row here maps onto something this build actually has; anything CoD
// exposes that has no equivalent is left out rather than faked.

const KEY = 'dust-settings-v2';
const OLD_KEY = 'dust-settings-v1';

export const DEFAULTS = {
    sens: 100,      // % of the base look sensitivity
    adsSens: 125,   // % multiplier while aiming
    invertY: 0,
    invertX: 0,
    view: 'first',
    fov: 72,
    btnSize: 100,   // %
    btnOpacity: 72, // %
    pad: 0,
    arrows: 0,      // turn arrows OFF: CoD Mobile has none and they cost the corner
    volume: 70,
    haptics: 1,
    // OFF by default. The pass costs about 650 draw calls a frame and nothing in
    // the scene samples it: receiveShadows is 0 on every mesh instance, so the
    // depth pass renders 650 casters into a shadow map no material reads. It is
    // invisible, and it is two thirds of the frame. The switch is here for the day
    // shadows are made real, not because they are on.
    shadows: 0,
    res: 'auto'   // render scale: 'auto', '100', '85', '70'
};

export function loadSettings() {
    try {
        const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (raw && typeof raw === 'object') return Object.assign({}, DEFAULTS, raw);
        // one-time carry-over from the old key: every value he set stays, the turn
        // arrows do not - v1 shipped them on for everybody, and they are off now
        const old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
        if (old && typeof old === 'object') {
            const s = Object.assign({}, DEFAULTS, old);
            s.arrows = 0;
            saveSettings(s);
            return s;
        }
    } catch (e) { }
    return Object.assign({}, DEFAULTS);
}

export function saveSettings(s) {
    try {
        // btnOpacity belongs to the LAYOUT tab. Keep whatever is on disk so saving
        // another setting cannot quietly put the buttons back to the old value.
        let disk = {};
        try { disk = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { }
        const out = Object.assign({}, s);
        if (disk.btnOpacity !== undefined) out.btnOpacity = disk.btnOpacity;
        localStorage.setItem(KEY, JSON.stringify(out));
    } catch (e) { }
}

// ---- the rows, per category ------------------------------------------------
const ROWS = {
    preferences: [
        { key: 'sens', label: 'Look sensitivity', type: 'range', min: 20, max: 200, step: 5, unit: '%' },
        { key: 'adsSens', label: 'ADS sensitivity', type: 'range', min: 50, max: 200, step: 5, unit: '%' },
        { key: 'invertX', label: 'Invert horizontal look', type: 'switch' },
        { key: 'invertY', label: 'Invert vertical look', type: 'switch' }
    ],
    basic: [
        { key: 'view', label: 'View', type: 'select', options: [['first', 'First person'], ['third', 'Third person']] },
        { key: 'fov', label: 'Field of view', type: 'range', min: 60, max: 95, step: 1, unit: '' }
    ],
    controls: [
        { key: 'btnSize', label: 'Button size', type: 'range', min: 80, max: 130, step: 5, unit: '%' },
        { key: 'arrows', label: 'Turn arrows', type: 'switch' },
        { key: 'pad', label: 'Look pad', type: 'switch' }
    ],
    audio: [
        { key: 'volume', label: 'Master volume', type: 'range', min: 0, max: 100, step: 5, unit: '' },
        { key: 'haptics', label: 'Haptics', type: 'switch' },
        { key: 'shadows', label: 'Shadows', type: 'switch' },
        { key: 'res', label: 'Render scale', type: 'select', options: [['auto', 'Auto'], ['100', '100%'], ['85', '85%'], ['70', '70%']] }
    ]
};
const RAIL = [
    ['preferences', 'PREFERENCES'],
    ['basic', 'BASIC'],
    ['controls', 'CONTROLS'],
    ['layout', 'LAYOUT'],
    ['audio', 'AUDIO AND GRAPHICS']
];

export function initSettings(game) {
    let draft = loadSettings();
    let cat = 'preferences';
    let panel = null;

    const css = document.createElement('style');
    css.textContent = `
      #dust-settings { position: fixed; inset: 0; z-index: 160; display: none; background: #070a0f; box-shadow: 0 0 0 100vmax #070a0f; color: #dfe9f3;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
      #dust-settings .wrap { position: absolute; inset: 0; display: flex; flex-direction: column;
        padding: calc(10px + env(safe-area-inset-top,0px)) calc(12px + env(safe-area-inset-right,0px)) calc(10px + env(safe-area-inset-bottom,0px)) calc(12px + env(safe-area-inset-left,0px)); }
      #dust-settings .head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
      #dust-settings .head b { font-size: 13px; letter-spacing: .22em; color: #f2f7fc; }
      #dust-settings .head span { font-size: 9px; letter-spacing: .18em; color: #7f97ab; }
      #dust-settings .body { flex: 1; display: flex; gap: 10px; min-height: 0; }
      /* wide enough for "AUDIO AND GRAPHICS" on one line: at 148px it wrapped and the
         second line ran into the rail's left edge, which reads as a clipped label */
      #dust-settings .rail { width: 170px; flex: 0 0 170px; display: flex; flex-direction: column; gap: 2px; }
      #dust-settings .rail div { padding: 7px 9px; font-size: 10px; letter-spacing: .10em; line-height: 1.45; color: #9fb6c9;
        border-left: 2px solid transparent; cursor: pointer; white-space: nowrap; }
      #dust-settings .rail div.on { color: #fff; border-left-color: #ff8a3d; background: rgba(255,255,255,.06); }
      #dust-settings .rows { flex: 1; overflow: auto; padding-right: 4px; }
      #dust-settings .row { display: flex; align-items: center; justify-content: space-between; gap: 12px;
        padding: 6px 8px; border-bottom: 1px solid rgba(255,255,255,.06); }
      #dust-settings .row label { font-size: 11px; color: #cfdeea; letter-spacing: .04em; }
      #dust-settings .ctl { display: flex; align-items: center; gap: 8px; }
      #dust-settings .ctl input[type=range] { width: 120px; accent-color: #ff8a3d; }
      #dust-settings .val { font-size: 10px; color: #9fb6c9; min-width: 34px; text-align: right; }
      #dust-settings select { background: rgba(255,255,255,.08); color: #e8f1f8; border: none; border-radius: 3px;
        font: 11px ui-monospace, monospace; padding: 4px 6px; }
      #dust-settings .sw { width: 34px; height: 18px; border-radius: 9px; background: rgba(255,255,255,.16); position: relative; cursor: pointer; }
      #dust-settings .sw i { position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: #cfdeea; transition: transform .12s; }
      #dust-settings .sw.on { background: rgba(255,138,61,.85); }
      #dust-settings .sw.on i { transform: translateX(16px); background: #fff; }
      #dust-settings .foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 8px; }
      #dust-settings .btn { padding: 7px 16px; border-radius: 4px; font: 700 11px ui-monospace, monospace;
        letter-spacing: .16em; background: rgba(255,255,255,.10); color: #e8f1f8; cursor: pointer; border: none; }
      #dust-settings .btn.save { background: #ff8a3d; color: #16100b; }
    `;
    document.head.appendChild(css);

    const el = document.createElement('div');
    el.id = 'dust-settings';
    el.innerHTML = `<div class="wrap">
        <div class="head"><b>SETTINGS</b><span>DUST</span></div>
        <div class="body"><div class="rail"></div><div class="rows"></div></div>
        <div class="foot"><div class="btn" id="ds-close">CLOSE</div><div class="btn" id="ds-reset">RESET</div><div class="btn save" id="ds-save">SAVE</div></div>
      </div>`;
    document.body.appendChild(el);

    const rail = el.querySelector('.rail');
    const rows = el.querySelector('.rows');

    const drawRail = () => {
        rail.innerHTML = '';
        RAIL.forEach(([id, label]) => {
            const d = document.createElement('div');
            d.textContent = label;
            d.className = id === cat ? 'on' : '';
            d.addEventListener('click', () => { cat = id; drawRail(); drawRows(); });
            rail.appendChild(d);
        });
    };

    // LAYOUT is not a list of values: it is the editor for the controls themselves.
    // It lives here so there is one place for everything, which is the whole reason
    // the old floating panel kept getting lost.
    const drawLayout = () => {
        rows.innerHTML = '';
        const L = window.DUST_LAYOUT;
        const mk = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; if (text) e.textContent = text; return e; };
        if (!L) { rows.appendChild(mk('div', 'color:#9fb6c9;font-size:11px', 'the touch layer is not mounted yet — start a match and come back')); return; }
        const rowA = mk('div', 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.06)');
        rowA.appendChild(mk('label', 'font-size:11px;color:#cfdeea;letter-spacing:.04em', 'Button transparency'));
        const inp = document.createElement('input');
        inp.type = 'range'; inp.min = 20; inp.max = 100; inp.step = 5; inp.value = L.opacity();
        inp.style.width = '150px'; inp.style.accentColor = '#ff8a3d';
        inp.addEventListener('input', () => L.setOpacity(inp.value));
        rowA.appendChild(inp);
        rows.appendChild(rowA);
        const rowB = mk('div', 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.06)');
        rowB.appendChild(mk('label', 'font-size:11px;color:#cfdeea;letter-spacing:.04em', 'Move controls'));
        const sw = mk('div', 'width:34px;height:18px;border-radius:9px;position:relative;cursor:pointer;background:' + (L.move() ? 'rgba(255,138,61,.85)' : 'rgba(255,255,255,.16)'));
        sw.innerHTML = '<i style="position:absolute;top:2px;left:' + (L.move() ? '18px' : '2px') + ';width:14px;height:14px;border-radius:50%;background:' + (L.move() ? '#fff' : '#cfdeea') + '"></i>';
        sw.addEventListener('click', () => {
            const on = !L.move();
            L.setMove(on);
            sw.style.background = on ? 'rgba(255,138,61,.85)' : 'rgba(255,255,255,.16)';
            sw.firstChild.style.left = on ? '18px' : '2px';
            sw.firstChild.style.background = on ? '#fff' : '#cfdeea';
            hint.textContent = on ? 'Move is ON: close this panel and drag any control where you want it.' : 'Move is off: the controls do what they look like again.';
        });
        rowB.appendChild(sw);
        rows.appendChild(rowB);
        const rowC = mk('div', 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.06)');
        rowC.appendChild(mk('label', 'font-size:11px;color:#cfdeea;letter-spacing:.04em', 'Touch diagnostics'));
        const sw2 = mk('div', 'width:34px;height:18px;border-radius:9px;position:relative;cursor:pointer;background:' + (L.diag() ? 'rgba(255,138,61,.85)' : 'rgba(255,255,255,.16)'));
        sw2.innerHTML = '<i style="position:absolute;top:2px;left:' + (L.diag() ? '18px' : '2px') + ';width:14px;height:14px;border-radius:50%;background:' + (L.diag() ? '#fff' : '#cfdeea') + '"></i>';
        sw2.addEventListener('click', () => {
            const on = !L.diag();
            L.setDiag(on);
            sw2.style.background = on ? 'rgba(255,138,61,.85)' : 'rgba(255,255,255,.16)';
            sw2.firstChild.style.left = on ? '18px' : '2px';
            sw2.firstChild.style.background = on ? '#fff' : '#cfdeea';
        });
        rowC.appendChild(sw2);
        rows.appendChild(rowC);
        const rowD = mk('div', 'display:flex;gap:8px;padding:12px 0');
        const btn = mk('div', 'padding:8px 16px;border-radius:4px;border:1px solid rgba(200,216,232,.2);background:rgba(255,255,255,.06);color:#e7eef7;font:700 11px ui-monospace,monospace;letter-spacing:.14em;cursor:pointer', 'RESET LAYOUT');
        btn.addEventListener('click', () => L.reset());
        rowD.appendChild(btn);
        rows.appendChild(rowD);
        const hint = mk('div', 'color:#8fa6ba;font-size:11px;line-height:1.5', 'Move on, then close this panel and drag any control where you want it. RESET puts every control back where it started.');
        rows.appendChild(hint);
    };

    const drawRows = () => {
        if (cat === 'layout') { drawLayout(); return; }
        rows.innerHTML = '';
        (ROWS[cat] || []).forEach((r) => {
            const row = document.createElement('div');
            row.className = 'row';
            const lab = document.createElement('label');
            lab.textContent = r.label;
            const ctl = document.createElement('div');
            ctl.className = 'ctl';
            if (r.type === 'range') {
                const inp = document.createElement('input');
                inp.type = 'range'; inp.min = r.min; inp.max = r.max; inp.step = r.step;
                inp.value = draft[r.key];
                const val = document.createElement('span');
                val.className = 'val';
                val.textContent = draft[r.key] + (r.unit || '');
                inp.addEventListener('input', () => { draft[r.key] = Number(inp.value); val.textContent = inp.value + (r.unit || ''); });
                ctl.appendChild(inp); ctl.appendChild(val);
            } else if (r.type === 'select') {
                const sel = document.createElement('select');
                r.options.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); });
                sel.value = draft[r.key];
                sel.addEventListener('change', () => { draft[r.key] = sel.value; });
                ctl.appendChild(sel);
            } else {
                const sw = document.createElement('div');
                sw.className = 'sw' + (draft[r.key] ? ' on' : '');
                sw.innerHTML = '<i></i>';
                sw.addEventListener('click', () => { draft[r.key] = draft[r.key] ? 0 : 1; sw.className = 'sw' + (draft[r.key] ? ' on' : ''); });
                ctl.appendChild(sw);
            }
            row.appendChild(lab); row.appendChild(ctl);
            rows.appendChild(row);
        });
    };

    // The match stops while the panel is up. He opens SET to nudge a slider in the
    // middle of a fight, and before this the bots kept shooting: health 12.9 to 0
    // behind a full-screen panel with no death overlay and no red arc, then a
    // respawn while he was still in the menu.
    const open = (startCat) => {
        draft = loadSettings();
        if (startCat && ROWS[startCat]) cat = startCat;
        drawRail(); drawRows(); el.style.display = 'block';
        if (game) game._menuOpen = true;
        if (game && game.setPaused) { try { game.setPaused(true); } catch (e) { } }
    };
    const close = () => {
        el.style.display = 'none';
        if (game) game._menuOpen = false;
        // core re-applies the pause from the portrait gate on its next frame, so a
        // phone held upright still stays paused with the panel shut
        if (game && game.setPaused) { try { game.setPaused(false); } catch (e) { } }
    };

    el.querySelector('#ds-save').addEventListener('click', () => { saveSettings(draft); applySettings(draft, game); close(); });
    // CLOSE leaves every value exactly as it was when the panel opened: open()
    // reloads the draft from storage, so closing simply throws the draft away
    el.querySelector('#ds-close').addEventListener('click', () => { close(); });
    el.querySelector('#ds-reset').addEventListener('click', () => { draft = Object.assign({}, DEFAULTS); drawRows(); });
    window.DUST_SETTINGS = { open, close };

    applySettings(loadSettings(), game);
    // the touch layer can be mounted after this runs (it is, on every boot), and a
    // layer built from defaults keeps its defaults until someone pushes settings
    // into it. This is that push, for whoever mounts one.
    window.DUST_APPLY_SETTINGS = () => { try { applySettings(loadSettings(), game); } catch (e) { } };
    return { open, close };
}

// push a settings object into the running build
export function applySettings(s, game) {
    try { window.DUST_AUDIO_MUL = Math.max(0, Math.min(1, (s.volume == null ? 70 : s.volume) / 100)); } catch (e) { }
    if (!game) return;
    if (game.touch && game.touch.applySettings) game.touch.applySettings(s);
    if (game.setView && s.view) game.setView(s.view);
    if (game.setFov && s.fov) game.setFov(s.fov);
    // the shadow pass: off is worth a couple of hundred draw calls a frame on a
    // phone that is struggling, and it persists with his other settings
    if (game.setShadows) game.setShadows(s.shadows == null ? true : !!s.shadows);
    // render scale: the backing store shrinks, the CSS size does not, so the HUD
    // stays sharp and only the 3D costs less fill
    if (game.setRenderScale) game.setRenderScale(s.res == null ? 'auto' : s.res);
}
