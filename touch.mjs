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
    const root = document.createElement('div');
    root.id = 'dust-touch';
    root.style.cssText = [
        'position:absolute', 'inset:0', 'z-index:60', 'touch-action:none', 'pointer-events:auto',
        'font-family:ui-monospace,SFMono-Regular,Menlo,monospace',
        'user-select:none', '-webkit-user-select:none', '-webkit-tap-highlight-color:transparent'
    ].join(';');

    // ---------------------------------------------------------------- stick
    const STICK = 150;
    const stick = document.createElement('div');
    stick.dataset.btn = 'stick';
    stick.style.cssText = [
        'position:absolute', 'left:18px', 'bottom:18px',
        `width:${STICK}px`, `height:${STICK}px`, 'border-radius:50%',
        'background:rgba(16,24,32,.42)', 'border:2px solid rgba(160,190,220,.45)',
        'box-sizing:border-box'
    ].join(';');
    const knob = document.createElement('div');
    const KNOB = 64;
    knob.style.cssText = [
        'position:absolute', `left:${(STICK - KNOB) / 2 - 2}px`, `top:${(STICK - KNOB) / 2 - 2}px`,
        `width:${KNOB}px`, `height:${KNOB}px`, 'border-radius:50%',
        'background:rgba(214,228,242,.62)', 'border:2px solid rgba(255,255,255,.55)',
        'box-shadow:0 2px 8px rgba(0,0,0,.35)', 'box-sizing:border-box', 'transition:background .12s'
    ].join(';');
    stick.appendChild(knob);
    root.appendChild(stick);

    // ---------------------------------------------------------------- buttons
    const makeButton = (label, size, right, bottom, alpha) => {
        const el = document.createElement('div');
        el.dataset.btn = '1';
        el.dataset.label = label;
        el.textContent = label;
        el.style.cssText = [
            'position:absolute', `right:${right}px`, `bottom:${bottom}px`,
            `width:${size}px`, `height:${size}px`, 'border-radius:50%',
            'display:flex', 'align-items:center', 'justify-content:center',
            `font-size:${Math.round(size / 6.2)}px`, 'font-weight:700', 'letter-spacing:.06em',
            'color:#eef4fb', `background:rgba(18,26,34,${alpha})`,
            'border:2px solid rgba(160,190,220,.5)', 'box-sizing:border-box',
            'text-shadow:0 1px 3px rgba(0,0,0,.6)', 'transition:transform .06s, background .06s'
        ].join(';');
        root.appendChild(el);
        return el;
    };
    const fire = makeButton('FIRE', 104, 18, 18, 0.5);
    const slide = makeButton('SLIDE', 84, 30, 130, 0.46);
    const jump = makeButton('JUMP', 72, 130, 24, 0.42);
    const aim = makeButton('AIM', 72, 128, 118, 0.42);

    document.body.appendChild(root);

    // ---------------------------------------------------------------- stick logic
    let stickId = null, scx = 0, scy = 0, sradius = STICK / 2;
    const knobHome = () => { knob.style.transform = 'translate(0px, 0px)'; };

    const measureStick = () => {
        const r = stick.getBoundingClientRect();
        scx = r.left + r.width / 2;
        scy = r.top + r.height / 2;
        sradius = STICK / 2;
    };
    const stickAt = (p) => {
        let dx = p.x - scx, dy = p.y - scy;
        const len = Math.hypot(dx, dy) || 1;
        const clamped = Math.min(len, sradius);
        const kx = (dx / len) * clamped, ky = (dy / len) * clamped;
        knob.style.transform = `translate(${kx}px, ${ky}px)`;
        const g = toGame(kx / sradius, ky / sradius);
        // game space: +x strafes right, +y walks forward
        mv.setTouchMove(g.x, -g.y, Math.hypot(g.x, g.y));
    };
    const stickRelease = () => {
        stickId = null;
        knobHome();
        knob.style.background = 'rgba(214,228,242,.62)';
        mv.setTouchMove(0, 0, 0);
    };

    // ---------------------------------------------------------------- look logic
    let lookId = null, lx = 0, ly = 0;
    const lookBegin = (p, id) => { lookId = id; lx = p.x; ly = p.y; };
    const lookMoveTo = (p) => {
        if (lookId === null) return;
        const g = toGame(p.x - lx, p.y - ly);
        mv.lookDelta(g.x, g.y);
        lx = p.x; ly = p.y;
    };
    const lookEnd = (id) => { if (id === undefined || id === lookId) lookId = null; };

    const isButton = (el) => {
        let n = el;
        while (n && n !== root) { if (n.dataset && n.dataset.btn) return true; n = n.parentNode; }
        return false;
    };

    // ---------------------------------------------------------------- buttons logic
    const bindButton = (el, onDown, onUp) => {
        let active = false;
        const down = () => {
            if (active) return;             // no double-trigger while held
            active = true;
            el.style.background = 'rgba(255,138,61,.72)';
            el.style.transform = 'scale(.94)';
            onDown();
        };
        const up = () => {
            if (!active) return;            // never release something not held
            active = false;
            el.style.background = '';
            el.style.transform = '';
            if (onUp) onUp();
        };
        el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); down(); });
        el.addEventListener('pointerup', (e) => { e.stopPropagation(); up(); });
        el.addEventListener('pointercancel', up);
        el.addEventListener('pointerleave', up);
        el.addEventListener('touchstart', (e) => { e.preventDefault(); e.stopPropagation(); down(); }, { passive: false });
        el.addEventListener('touchend', (e) => { e.stopPropagation(); up(); }, { passive: false });
        el.addEventListener('touchcancel', up);
        el.cleanup = up;
    };

    bindButton(fire, () => wp.setFiring(true), () => wp.setFiring(false));
    bindButton(aim, () => { mv.ads = true; }, () => { mv.ads = false; });
    bindButton(jump, () => mv.jump(), null);
    bindButton(slide, () => mv.toggleCrouch(), null);

    // ---------------------------------------------------------------- wiring
    // Touch events first (every phone has them, including in-app webviews);
    // pointer events cover a touchscreen desktop. Both paths convert to stage
    // space, and neither can run the other's logic twice.
    let usingTouch = false;
    const onTouchStart = (e) => {
        usingTouch = true;
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.target === stick || stick.contains(t.target)) {
                if (stickId === null) { stickId = t.identifier; measureStick(); stickAt({ x: t.clientX, y: t.clientY }); knob.style.background = 'rgba(255,138,61,.8)'; }
            } else if (!isButton(t.target) && lookId === null) {
                const p = { x: t.clientX, y: t.clientY };
                if (p.x >= window.innerWidth * 0.26) lookBegin(p, t.identifier);
            }
        }
        if (!isButton(e.target)) e.preventDefault();
    };
    const onTouchMove = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === stickId) stickAt({ x: t.clientX, y: t.clientY });
            else if (t.identifier === lookId) lookMoveTo({ x: t.clientX, y: t.clientY });
        }
        e.preventDefault();
    };
    const onTouchEnd = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
            const id = e.changedTouches[i].identifier;
            if (id === stickId) stickRelease();
            if (id === lookId) lookEnd(id);
        }
    };
    root.addEventListener('touchstart', onTouchStart, { passive: false });
    root.addEventListener('touchmove', onTouchMove, { passive: false });
    root.addEventListener('touchend', onTouchEnd, { passive: true });
    root.addEventListener('touchcancel', onTouchEnd, { passive: true });

    let pStick = null, pLook = null;
    root.addEventListener('pointerdown', (e) => {
        if (usingTouch) return;
        if (e.target === stick || stick.contains(e.target)) {
            pStick = e.pointerId; measureStick(); stickAt({ x: e.clientX, y: e.clientY });
            try { root.setPointerCapture(e.pointerId); } catch (err) { }
        } else if (!isButton(e.target)) {
            const p = { x: e.clientX, y: e.clientY };
            if (p.x >= window.innerWidth * 0.26) { pLook = e.pointerId; lookBegin(p, e.pointerId); }
            try { root.setPointerCapture(e.pointerId); } catch (err) { }
        }
    });
    const onPointerMove = (e) => {
        if (usingTouch) return;
        if (e.pointerId === pStick) stickAt({ x: e.clientX, y: e.clientY });
        else if (e.pointerId === pLook) lookMoveTo({ x: e.clientX, y: e.clientY });
    };
    root.addEventListener('pointermove', onPointerMove);
    const onPointerUp = (e) => {
        if (usingTouch) return;
        if (e.pointerId === pStick) { pStick = null; stickRelease(); }
        if (e.pointerId === pLook) { pLook = null; lookEnd(e.pointerId); }
    };
    root.addEventListener('pointerup', onPointerUp);
    root.addEventListener('pointercancel', onPointerUp);

    mv.touchMode = true;
    root.removeLayer = () => {
        root.remove();
        mv.touchMode = false;
        mv.setTouchMove(0, 0, 0);
        mv.ads = false;
        if (wp.setFiring) wp.setFiring(false);
    };
    return root;
}
