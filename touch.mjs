// Touch controls for DUST.
//
// Left thumb: a floating stick for movement - push to the rim and he is sprinting,
// which is what makes the slide reachable without a second control to hold.
// Right thumb: drag anywhere on the right of the screen to look, and four buttons:
// SLIDE (big, next to the fire button so it is easy to hit while sprinting),
// FIRE, AIM and JUMP.
//
// Nothing here runs on a desktop: the whole layer only mounts when the device has
// touch, or when the page is opened with ?touch=1 to preview it.

export function isTouchDevice() {
    if (location.search.indexOf('touch=1') >= 0) return true;
    if (location.search.indexOf('touch=0') >= 0) return false;
    return ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
}

export function initTouchControls(mv, wp, app) {
    const root = document.createElement('div');
    root.id = 'dust-touch';
    root.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:60', 'touch-action:none',
        'font-family:ui-monospace,SFMono-Regular,Menlo,monospace',
        'user-select:none', '-webkit-user-select:none', '-webkit-tap-highlight-color:transparent'
    ].join(';');

    const btnStyle = (size, right, bottom, label, opacity) => [
        'position:absolute', `right:${right}px`, `bottom:${bottom}px`,
        `width:${size}px`, `height:${size}px`, 'border-radius:50%',
        'display:flex', 'align-items:center', 'justify-content:center',
        'font-size:12px', 'letter-spacing:.08em', 'color:#eaf2ff',
        `background:rgba(18,26,34,${opacity || 0.42})`, 'border:1px solid rgba(150,180,210,.45)',
        'backdrop-filter:blur(2px)'
    ].join(';');

    // movement stick
    const stick = document.createElement('div');
    stick.style.cssText = 'position:absolute;left:22px;bottom:26px;width:132px;height:132px;border-radius:50%;background:rgba(18,26,34,.34);border:1px solid rgba(150,180,210,.35)';
    const knob = document.createElement('div');
    knob.style.cssText = 'position:absolute;left:38px;top:38px;width:56px;height:56px;border-radius:50%;background:rgba(210,225,240,.55);border:1px solid rgba(255,255,255,.5)';
    stick.appendChild(knob);
    root.appendChild(stick);

    const slide = document.createElement('div');
    slide.textContent = 'SLIDE';
    slide.style.cssText = btnStyle(74, 108, 112, 'SLIDE', 0.5);
    const fire = document.createElement('div');
    fire.textContent = 'FIRE';
    fire.style.cssText = btnStyle(86, 26, 34, 'FIRE', 0.55);
    const aim = document.createElement('div');
    aim.textContent = 'AIM';
    aim.style.cssText = btnStyle(62, 122, 196, 'AIM', 0.4);
    const jump = document.createElement('div');
    jump.textContent = 'JUMP';
    jump.style.cssText = btnStyle(62, 34, 148, 'JUMP', 0.4);
    [slide, fire, aim, jump].forEach((b) => root.appendChild(b));

    document.body.appendChild(root);

    // ---------------------------------------------------------------- stick
    let stickId = null;
    let cx = 0, cy = 0, radius = 66;
    const setKnob = (dx, dy) => {
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
    };
    stick.addEventListener('pointerdown', (e) => {
        stickId = e.pointerId;
        const r = stick.getBoundingClientRect();
        cx = r.left + r.width / 2;
        cy = r.top + r.height / 2;
        radius = r.width / 2;
        try { stick.setPointerCapture(e.pointerId); } catch (err) { /* synthetic touch */ }
        e.preventDefault();
    });
    stick.addEventListener('pointermove', (e) => {
        if (e.pointerId !== stickId) return;
        let dx = e.clientX - cx, dy = e.clientY - cy;
        const len = Math.hypot(dx, dy) || 1;
        const clamped = Math.min(len, radius);
        dx = (dx / len) * clamped;
        dy = (dy / len) * clamped;
        setKnob(dx, dy);
        const nx = dx / radius;         // +1 right
        const ny = dy / radius;         // +1 down (backwards)
        mv.setTouchMove(nx, -ny, Math.hypot(nx, ny));
        e.preventDefault();
    });
    const endStick = (e) => {
        if (e.pointerId !== stickId) return;
        stickId = null;
        setKnob(0, 0);
        mv.setTouchMove(0, 0, 0);
    };
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);

    // ---------------------------------------------------------------- look
    let lookId = null, lx = 0, ly = 0;
    root.addEventListener('pointerdown', (e) => {
        if (e.target !== root) return;
        if (e.clientX < window.innerWidth * 0.4) return;   // left side belongs to the stick
        lookId = e.pointerId;
        lx = e.clientX; ly = e.clientY;
        try { root.setPointerCapture(e.pointerId); } catch (err) { /* synthetic touch */ }
    });
    root.addEventListener('pointermove', (e) => {
        if (e.pointerId !== lookId) return;
        const dx = e.clientX - lx, dy = e.clientY - ly;
        lx = e.clientX; ly = e.clientY;
        mv.lookDelta(dx, dy);
    });
    const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
    root.addEventListener('pointerup', endLook);
    root.addEventListener('pointercancel', endLook);

    // ---------------------------------------------------------------- buttons
    const hold = (el, onDown, onUp) => {
        el.addEventListener('pointerdown', (e) => {
            el.style.background = 'rgba(255,138,61,.55)';
            onDown();
            e.preventDefault();
        });
        const up = () => { el.style.background = ''; if (onUp) onUp(); };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('pointerleave', up);
    };

    hold(fire, () => wp.setFiring(true), () => wp.setFiring(false));
    hold(aim, () => { mv.ads = true; }, () => { mv.ads = false; });
    hold(jump, () => mv.jump(), null);
    hold(slide, () => mv.toggleCrouch(), null);

    // the slide button doubles as the sprint reminder: if he is not moving fast
    // enough to slide, a tap still crouches, so it never does nothing
    mv.touchMode = true;
    return root;
}
