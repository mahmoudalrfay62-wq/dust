// Touch controls for DUST.
//
// Left thumb: a stick for movement - push it to the rim and he is sprinting,
// which is what makes the slide reachable without a second control to hold.
// Right thumb: drag anywhere on the right of the screen to look, plus four
// buttons: SLIDE (next to FIRE so it is easy to hit while sprinting), FIRE,
// AIM and JUMP.
//
// The whole layer lives inside #stage, which can be turned a quarter turn on a
// phone held upright. Every coordinate that arrives here is screen space, so it
// is converted to stage space first: the stick, the drag and the buttons then
// all agree with what he sees on screen.

const mm = (q) => { try { return window.matchMedia(q).matches; } catch (e) { return false; } };

export function isTouchDevice() {
    if (location.search.indexOf('touch=0') >= 0) return false;
    if (location.search.indexOf('touch=1') >= 0) return true;
    if ((navigator.maxTouchPoints || 0) > 0) return true;
    if ('ontouchstart' in window) return true;
    if (mm('(pointer: coarse)') || mm('(any-pointer: coarse)')) return true;
    if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|Opera Mini/i.test(navigator.userAgent || '')) return true;
    return false;
}

export function isPortraitPhone() {
    return isTouchDevice() && window.innerHeight > window.innerWidth;
}

// Screen-space movement -> the game's own axes. When the stage is turned a
// quarter turn on a phone held upright, dragging down the screen is the game's
// right and dragging right is the game's up, so the deltas are turned back.
export function toGame(dx, dy) {
    if (!document.body.classList.contains('dust-rotated')) return { x: dx, y: dy };
    return { x: dy, y: -dx };
}

export function isRotated() {
    return document.body.classList.contains('dust-rotated');
}

export function stageSize() {
    if (document.body.classList.contains('dust-rotated')) return { w: window.innerHeight, h: window.innerWidth };
    return { w: window.innerWidth, h: window.innerHeight };
}

export function initTouchControls(mv, wp, app) {
    // Ported from the old DUST build so the feel is identical: the stick appears
    // wherever the left thumb lands, the knob clamps at 52 px, it springs home on
    // release, and the right thumb turns the view at 0.0032 rad per pixel. The
    // fire and aim buttons also feed the look drag, so the same thumb can spin
    // while it keeps firing.
    const R = 52;
    const LOOK_SENS = 0.0032;

    const root = document.createElement('div');
    root.id = 'dust-touch';
    root.style.cssText = [
        'position:absolute', 'inset:0', 'z-index:60', 'touch-action:none', 'pointer-events:none',
        'font-family:ui-monospace,SFMono-Regular,Menlo,monospace',
        'user-select:none', '-webkit-user-select:none', '-webkit-tap-highlight-color:transparent'
    ].join(';');

    // full-screen surface that owns every touch that is not a button
    const surface = document.createElement('div');
    surface.id = 'dust-surface';
    surface.style.cssText = 'position:absolute;inset:0;z-index:2;pointer-events:auto;touch-action:none;background:transparent';
    root.appendChild(surface);

    // ---------------------------------------------------------------- stick
    const BASE = 132, KNOB = 56;
    const stick = document.createElement('div');
    stick.dataset.btn = 'stick';
    stick.style.cssText = [
        'position:absolute', `width:${BASE}px`, `height:${BASE}px`, 'border-radius:50%',
        'border:2px solid rgba(255,255,255,.26)', 'background:rgba(255,255,255,.06)',
        'pointer-events:none', 'opacity:.26', 'transition:opacity .12s linear',
        'box-sizing:border-box', 'z-index:3'
    ].join(';');
    const knob = document.createElement('div');
    knob.style.cssText = [
        'position:absolute', 'left:50%', 'top:50%', `width:${KNOB}px`, `height:${KNOB}px`,
        'margin:-28px 0 0 -28px', 'border-radius:50%',
        'background:rgba(255,255,255,.30)', 'border:2px solid rgba(255,255,255,.55)',
        'box-shadow:0 2px 10px rgba(0,0,0,.35)'
    ].join(';');
    stick.appendChild(knob);
    root.appendChild(stick);

    const stickHome = () => {
        stick.classList.remove('on', 'sprint');
        stick.style.left = 'calc(26px + env(safe-area-inset-left,0px))';
        stick.style.top = 'calc(100% - 158px - env(safe-area-inset-bottom,0px))';
        knob.style.transform = '';
    };
    stickHome();

    // ---------------------------------------------------------------- buttons
    const makeButton = (label, size, right, bottom, alpha) => {
        const el = document.createElement('div');
        el.dataset.btn = '1';
        el.dataset.label = label;
        el.textContent = label;
        el.style.cssText = [
            'position:absolute', `right:calc(${right}px + env(safe-area-inset-right,0px))`,
            `bottom:calc(${bottom}px + env(safe-area-inset-bottom,0px))`,
            `width:${size}px`, `height:${size}px`, 'border-radius:50%',
            'display:flex', 'align-items:center', 'justify-content:center',
            `font-size:${Math.round(size / 6.2)}px`, 'font-weight:700', 'letter-spacing:.06em',
            'color:#ffe9d8', `background:radial-gradient(circle at 50% 42%,rgba(255,122,47,${alpha + 0.12}),rgba(255,122,47,${alpha - 0.15}))`,
            'border:2px solid rgba(255,190,150,.5)', 'box-sizing:border-box',
            'text-shadow:0 1px 3px rgba(0,0,0,.6)', 'z-index:3', 'pointer-events:auto', 'touch-action:none'
        ].join(';');
        root.appendChild(el);
        return el;
    };
    // Kept tight in the bottom-right corner: the right side of the screen is his
    // look area, so the buttons must not blanket it. A drag that starts on one of
    // them still turns the camera, but the empty space has to be the default.
    // Call of Duty Mobile's arrangement, which is what he asked for: FIRE is the
    // biggest button in the bottom-right corner, AIM sits just above it, JUMP to
    // its left, and CROUCH/PRONE above JUMP. RELOAD is a step further left, out of
    // the fire thumb's way. VIEW is not a thumb control in CoD, so it moves up to
    // the top-right corner beside the HUD.
    const fire = makeButton('FIRE', 86, 18, 24, 0.3);
    const aim = makeButton('AIM', 62, 26, 128, 0.26);
    const jump = makeButton('JUMP', 58, 118, 30, 0.24);
    const crouch = makeButton('CROUCH', 56, 120, 106, 0.24);
    const reloadBtn = makeButton('RELOAD', 54, 206, 40, 0.24);
    const view = makeButton('VIEW', 46, 14, 236, 0.2);

    document.body.appendChild(root);

    // ---------------------------------------------------------------- state
    const tMove = { id: null, ox: 0, oy: 0 };
    const tLook = { id: null, lx: 0, ly: 0 };

    const point = (sx, sy) => {
        if (!document.body.classList.contains('dust-rotated')) return { x: sx, y: sy, w: window.innerWidth, h: window.innerHeight };
        return { x: sy, y: window.innerWidth - sx, w: window.innerHeight, h: window.innerWidth };
    };

    const stickAt = (sx, sy) => {
        const g = point(sx, sy);
        // the knob is a screen-space element: its offset has to be the raw
        // screen delta, or in the turned portrait layout it slides sideways
        // out of its base instead of following the thumb
        let kx = sx - (tMove.sx || sx), ky = sy - (tMove.sy || sy);
        const km = Math.hypot(kx, ky);
        if (km > R) { kx *= R / km; ky *= R / km; }
        knob.style.transform = `translate(${kx}px,${ky}px)`;
        let dx = g.x - tMove.ox, dy = g.y - tMove.oy;
        const m = Math.hypot(dx, dy);
        if (m > R) { dx *= R / m; dy *= R / m; }
        const nx = dx / R, ny = dy / R;
        const mag = Math.min(1, Math.hypot(nx, ny));
        stick.classList.toggle('sprint', mag > 0.92);
        // game space: +x strafes right, -y walks forward
        mv.setTouchMove(nx, -ny, mag);
    };

    const lookAt = (sx, sy) => {
        // Read in SCREEN space, never in game space. The stage may be turned a
        // quarter turn for portrait, but his thumb is on the glass: dragging
        // right must turn the view right and dragging up must look up, in every
        // orientation. The old code swapped the axes when the stage was rotated,
        // so a horizontal drag produced pure pitch and the camera looked dead.
        const dsx = sx - tLook.lx, dsy = sy - tLook.ly;
        tLook.lx = sx; tLook.ly = sy;
        if (mv.lookPixels) mv.lookPixels(dsx, dsy, LOOK_SENS);
        else mv.lookDelta(dsx, dsy);
    };

    const beginMove = (sx, sy, id) => {
        const g = point(sx, sy);
        tMove.id = id;
        tMove.ox = g.x; tMove.oy = g.y;
        tMove.sx = sx; tMove.sy = sy;
        stick.style.left = (sx - BASE / 2) + 'px';
        stick.style.top = (sy - BASE / 2) + 'px';
        stick.classList.add('on');
        knob.style.transform = '';
    };
    const beginLook = (sx, sy, id) => { tLook.id = id; tLook.lx = sx; tLook.ly = sy; };
    const endAll = (id) => {
        if (id === tMove.id) { tMove.id = null; mv.setTouchMove(0, 0, 0); stickHome(); }
        if (id === tLook.id) tLook.id = null;
    };

    // ---------------------------------------------------------------- surface
    // Touch lives on the window in the capture phase. In an in-app browser (the
    // one that opens a link from a chat) a drag can be taken by the page's own
    // scrolling before any element under the finger sees it, so the game has to
    // claim the gesture first. The whole screen turns the view except the
    // stick's corner and the buttons: one thumb anywhere else is a look drag.
    const isStickZone = (sx, sy) => sx < window.innerWidth * 0.46 && sy > window.innerHeight * 0.52;
    const overButton = (sx, sy) => {
        const el = document.elementFromPoint(sx, sy);
        // the game's own buttons, plus the HUD buttons that are not part of this
        // layer: a tap on those must not be swallowed by the look surface
        return !!(el && el.closest && el.closest('[data-label], #view-toggle, #touch-toggle'));
    };
    const onTouchStart = (e) => {
        let claimed = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            // a finger on one of the buttons belongs to that button: never
            // preventDefault it, or the tap never becomes a click
            if (overButton(t.clientX, t.clientY)) continue;
            claimed = true;
            if (isStickZone(t.clientX, t.clientY)) {
                if (tMove.id === null) beginMove(t.clientX, t.clientY, t.identifier);
            } else if (tLook.id === null) {
                beginLook(t.clientX, t.clientY, t.identifier);
            }
        }
        if (claimed) e.preventDefault();
    };
    const onTouchMove = (e) => {
        let claimed = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === tMove.id) { stickAt(t.clientX, t.clientY); claimed = true; }
            else if (t.identifier === tLook.id) { lookAt(t.clientX, t.clientY); claimed = true; }
        }
        if (claimed) e.preventDefault();
    };
    const onTouchEnd = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) endAll(e.changedTouches[i].identifier);
    };
    window.addEventListener('touchstart', onTouchStart, { passive: false, capture: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
    window.addEventListener('touchend', onTouchEnd, { capture: true });
    window.addEventListener('touchcancel', onTouchEnd, { capture: true });

    surface.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return;
        if (e.clientX < window.innerWidth * 0.46) beginMove(e.clientX, e.clientY, e.pointerId);
        else beginLook(e.clientX, e.clientY, e.pointerId);
        try { surface.setPointerCapture(e.pointerId); } catch (err) { }
        e.preventDefault();
    });
    surface.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        if (e.pointerId === tMove.id) stickAt(e.clientX, e.clientY);
        else if (e.pointerId === tLook.id) lookAt(e.clientX, e.clientY);
    });
    const ptrEnd = (e) => { if (e.pointerType !== 'touch') endAll(e.pointerId); };
    surface.addEventListener('pointerup', ptrEnd);
    surface.addEventListener('pointercancel', ptrEnd);

    // ---------------------------------------------------------------- buttons
    // Each button holds its own pointer id, and while it is held the same finger
    // keeps driving the look, exactly like the old build.
    const bindButton = (el, onDown, onUp) => {
        let pid = null;
        const down = (sx, sy, id) => {
            if (pid !== null) return;
            pid = id;
            el.style.background = 'rgba(255,138,61,.72)';
            el.style.transform = 'scale(.94)';
            onDown();
            beginLook(sx, sy, id);
        };
        const up = () => {
            if (pid === null) return;
            const id = pid;
            pid = null;
            el.style.background = '';
            el.style.transform = '';
            if (onUp) onUp();
            if (tLook.id === id) tLook.id = null;
        };
        el.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; down(t.clientX, t.clientY, t.identifier); e.preventDefault(); e.stopPropagation(); }, { passive: false });
        el.addEventListener('touchmove', (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === pid) { lookAt(t.clientX, t.clientY); e.preventDefault(); }
            }
            e.stopPropagation();
        }, { passive: false });
        const tup = (e) => { for (let i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === pid) { up(); } e.stopPropagation(); };
        el.addEventListener('touchend', tup, { passive: false });
        el.addEventListener('touchcancel', tup, { passive: false });
        el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; down(e.clientX, e.clientY, e.pointerId); e.preventDefault(); e.stopPropagation(); });
        el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && e.pointerId === pid) lookAt(e.clientX, e.clientY); });
        el.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch' && e.pointerId === pid) up(); });
        el.addEventListener('pointercancel', (e) => { if (e.pointerType !== 'touch' && e.pointerId === pid) up(); });
    };

    bindButton(fire, () => wp.setFiring(true), () => wp.setFiring(false));
    bindButton(aim, () => { mv.ads = true; }, () => { mv.ads = false; });
    bindButton(jump, () => mv.jump(), null);
    // one button for the stance, the way CoD does it: a tap while sprinting
    // slides, a tap while standing crouches, the next tap goes prone, then back up
    bindButton(crouch, () => { if (mv.speed > mv.walkSpeed * 1.25) mv.toggleCrouch(); else mv.cycleStance(); }, null);
    bindButton(view, () => { const g = window.DUST && window.DUST.game; if (g && g.toggleView) g.toggleView(); }, null);
    bindButton(reloadBtn, () => { if (wp.reload) wp.reload(); }, null);

    // ---------------------------------------------------------------- settings
    // He can move every control and set how solid they are. The layout is kept
    // in localStorage so it survives a reload.
    const SKEY = 'dust-touch-layout-v1';
    const saved = (() => { try { return JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) { return {}; } })();
    let opacity = saved.opacity !== undefined ? saved.opacity : 0.72;
    let moveMode = false;

    const controls = { FIRE: fire, AIM: aim, JUMP: jump, CROUCH: crouch, RELOAD: reloadBtn, VIEW: view, STICK: stick };
    const applyOpacity = () => {
        Object.values(controls).forEach((el) => {
            el.style.opacity = String(opacity);
        });
    };
    const saveLayout = () => {
        const o = { opacity, pos: {} };
        Object.entries(controls).forEach(([k, el]) => {
            o.pos[k] = [el.style.left, el.style.top, el.style.right, el.style.bottom];
        });
        try { localStorage.setItem(SKEY, JSON.stringify(o)); } catch (e) { }
    };
    if (saved.pos) {
        Object.entries(saved.pos).forEach(([k, v]) => {
            const el = controls[k];
            if (!el || !v) return;
            el.style.left = v[0] || ''; el.style.top = v[1] || '';
            el.style.right = v[2] || ''; el.style.bottom = v[3] || '';
        });
    }
    applyOpacity();

    const panel = document.createElement('div');
    panel.style.cssText = [
        'position:fixed', 'z-index:140', 'right:12px', 'top:96px', 'width:210px',
        'padding:12px', 'border-radius:12px', 'background:rgba(10,15,20,.92)',
        'border:1px solid rgba(150,180,210,.35)', 'color:#dfe9f3', 'display:none',
        'font:12px ui-monospace,monospace', 'pointer-events:auto'
    ].join(';');
    panel.innerHTML = `
      <div style="font-weight:700;letter-spacing:.1em;margin-bottom:10px">CONTROLS</div>
      <div style="opacity:.8;margin-bottom:4px">Transparency</div>
      <input id="dust-opacity" type="range" min="20" max="100" value="${Math.round(opacity * 100)}" style="width:100%">
      <div style="display:flex;gap:8px;margin-top:10px">
        <div id="dust-move" style="flex:1;text-align:center;padding:8px 0;border-radius:8px;border:1px solid rgba(150,180,210,.45)">MOVE</div>
        <div id="dust-reset" style="flex:1;text-align:center;padding:8px 0;border-radius:8px;border:1px solid rgba(150,180,210,.45)">RESET</div>
      </div>
      <div style="opacity:.6;margin-top:8px;line-height:1.4">MOVE on, then drag any control where you want it.</div>`;
    root.appendChild(panel);   // inside the layer, so hiding the layer hides it

    const gear = document.createElement('div');
    gear.textContent = 'SET';
    gear.style.cssText = [
        // clear of the HUD buttons: this used to sit exactly on VIEW and ate
        // every tap meant for it
        'position:fixed', 'z-index:141', 'right:12px', 'bottom:246px', 'padding:6px 10px',
        'border-radius:8px', 'font:600 11px ui-monospace,monospace', 'letter-spacing:.1em',
        'color:#cfe0f0', 'background:rgba(14,20,28,.62)', 'border:1px solid rgba(150,180,210,.45)',
        'pointer-events:auto'
    ].join(';');
    root.appendChild(gear);
    gear.addEventListener('click', (e) => { e.stopPropagation(); panel.style.display = panel.style.display === 'none' ? 'block' : 'none'; });
    gear.addEventListener('touchstart', (e) => { e.stopPropagation(); panel.style.display = panel.style.display === 'none' ? 'block' : 'none'; e.preventDefault(); }, { passive: false });

    panel.querySelector('#dust-opacity').addEventListener('input', (e) => { opacity = Number(e.target.value) / 100; applyOpacity(); saveLayout(); });
    const moveBtn = panel.querySelector('#dust-move');
    moveBtn.addEventListener('click', () => { moveMode = !moveMode; moveBtn.style.background = moveMode ? 'rgba(255,138,61,.75)' : ''; moveBtn.style.color = moveMode ? '#0b0f13' : ''; });
    panel.querySelector('#dust-reset').addEventListener('click', () => { try { localStorage.removeItem(SKEY); } catch (e) { } location.reload(); });

    // dragging a control in move mode repositions it instead of using it
    const makeDraggable = (el) => {
        let start = null;
        el.addEventListener('touchstart', (e) => {
            if (!moveMode) return;
            const t = e.changedTouches[0];
            const r = el.getBoundingClientRect();
            start = { x: t.clientX, y: t.clientY, left: r.left, top: r.top };
            el.style.right = 'auto'; el.style.bottom = 'auto';
            el.style.left = r.left + 'px'; el.style.top = r.top + 'px';
            e.stopPropagation(); e.preventDefault();
        }, { passive: false, capture: true });
        el.addEventListener('touchmove', (e) => {
            if (!moveMode || !start) return;
            const t = e.changedTouches[0];
            el.style.left = Math.max(0, start.left + (t.clientX - start.x)) + 'px';
            el.style.top = Math.max(0, start.top + (t.clientY - start.y)) + 'px';
            e.stopPropagation(); e.preventDefault();
        }, { passive: false, capture: true });
        el.addEventListener('touchend', (e) => { if (moveMode && start) { start = null; saveLayout(); e.stopPropagation(); } }, { passive: false, capture: true });
    };
    Object.values(controls).forEach(makeDraggable);


    mv.touchMode = true;
    root.removeLayer = () => {
        window.removeEventListener('touchstart', onTouchStart, { capture: true });
        window.removeEventListener('touchmove', onTouchMove, { capture: true });
        window.removeEventListener('touchend', onTouchEnd, { capture: true });
        window.removeEventListener('touchcancel', onTouchEnd, { capture: true });
        root.remove();
        mv.touchMode = false;
        mv.setTouchMove(0, 0, 0);
        mv.ads = false;
        if (wp.setFiring) wp.setFiring(false);
    };
    return root;
}
