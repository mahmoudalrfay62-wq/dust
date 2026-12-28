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

const mm = (q) => { try { return window.matchMedia(q).matches; } catch (e) { return false; } };

// Detection is deliberately redundant: phones report themselves through several
// different signals and some in-app browsers hide one or two of them. Any single
// one of these is enough, and the page also mounts the layer on the first real
// touch and behind an on-screen toggle, so a miss is recoverable.
export function isTouchDevice() {
    if (location.search.indexOf('touch=0') >= 0) return false;
    if (location.search.indexOf('touch=1') >= 0) return true;
    if ((navigator.maxTouchPoints || 0) > 0) return true;
    if ('ontouchstart' in window) return true;
    if (mm('(pointer: coarse)') || mm('(any-pointer: coarse)')) return true;
    // deliberately not '(hover: none)' on its own: headless desktops and some
    // laptops report it without any touch input at all
    if (/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle|Opera Mini/i.test(navigator.userAgent || '')) return true;
    // a narrow window is NOT a phone signal on its own: a desktop window at
    // 800 px wide would mount touch controls it cannot use
    return false;
}

// True when the phone is upright and the game would be laid out wrong.
export function isPortraitPhone() {
    return isTouchDevice() && window.innerHeight > window.innerWidth;
}

export function initTouchControls(mv, wp, app) {
    const root = document.createElement('div');
    root.id = 'dust-touch';
    root.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:60', 'touch-action:none', 'pointer-events:auto',
        'font-family:ui-monospace,SFMono-Regular,Menlo,monospace',
        'user-select:none', '-webkit-user-select:none', '-webkit-tap-highlight-color:transparent'
    ].join(';');

    const btnStyle = (size, right, bottom, label, opacity) => [
        'position:absolute', `right:calc(${right}px + env(safe-area-inset-right,0px))`, `bottom:calc(${bottom}px + env(safe-area-inset-bottom,0px))`,
        `width:${size}px`, `height:${size}px`, 'border-radius:50%',
        'display:flex', 'align-items:center', 'justify-content:center',
        'font-size:12px', 'letter-spacing:.08em', 'color:#eaf2ff',
        `background:rgba(18,26,34,${opacity || 0.42})`, 'border:1px solid rgba(150,180,210,.45)',
        'backdrop-filter:blur(2px)'
    ].join(';');

    // movement stick
    const stick = document.createElement('div');
    stick.style.cssText = 'position:absolute;left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));width:132px;height:132px;border-radius:50%;background:rgba(18,26,34,.34);border:1px solid rgba(150,180,210,.35)';
    const knob = document.createElement('div');
    knob.style.cssText = 'position:absolute;left:38px;top:38px;width:56px;height:56px;border-radius:50%;background:rgba(210,225,240,.55);border:1px solid rgba(255,255,255,.5)';
    stick.dataset.btn = 'stick';
    stick.appendChild(knob);
    root.appendChild(stick);

    // laid out for landscape: FIRE under the right thumb, SLIDE to its left
    // (reachable while the stick is sprinting), JUMP and AIM on the row above
    const fire = document.createElement('div');
    fire.textContent = 'FIRE';
    fire.style.cssText = btnStyle(92, 24, 24, 'FIRE', 0.55);
    const slide = document.createElement('div');
    slide.textContent = 'SLIDE';
    slide.style.cssText = btnStyle(76, 130, 32, 'SLIDE', 0.5);
    const jump = document.createElement('div');
    jump.textContent = 'JUMP';
    jump.style.cssText = btnStyle(64, 40, 130, 'JUMP', 0.4);
    const aim = document.createElement('div');
    aim.textContent = 'AIM';
    aim.style.cssText = btnStyle(64, 136, 130, 'AIM', 0.4);
    [slide, fire, aim, jump].forEach((b) => { b.dataset.btn = '1'; root.appendChild(b); });

    document.body.appendChild(root);

    // ---------------------------------------------------------------- input
    // Touch events first: every mobile browser has them, including the in-app
    // webviews that swallow pointer events. Pointer events are the fallback for
    // a touchscreen desktop. Both drive the same four functions.
    const useTouchEvents = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;

    let stickId = null;
    let cx = 0, cy = 0, radius = 66;
    const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };

    const stickRect = () => {
        const r = stick.getBoundingClientRect();
        cx = r.left + r.width / 2;
        cy = r.top + r.height / 2;
        radius = r.width / 2;
    };
    const stickAt = (x, y) => {
        let dx = x - cx, dy = y - cy;
        const len = Math.hypot(dx, dy) || 1;
        const clamped = Math.min(len, radius);
        dx = (dx / len) * clamped;
        dy = (dy / len) * clamped;
        setKnob(dx, dy);
        // screen space: +dx right, +dy down. Game space: +x strafe right, +y forward.
        const strafe = dx / radius;
        const forward = -dy / radius;
        mv.setTouchMove(strafe, forward, Math.hypot(strafe, forward));
    };
    const stickEnd = () => {
        stickId = null;
        setKnob(0, 0);
        mv.setTouchMove(0, 0, 0);
    };

    let lookId = null, lx = 0, ly = 0;
    const lookStart = (x, y, id) => { lookId = (id === undefined ? 0 : id); lx = x; ly = y; };
    const lookMove = (x, y) => {
        if (lookId === null) return;
        mv.lookDelta(x - lx, y - ly);
        lx = x; ly = y;
    };
    const lookEnd = () => { lookId = null; };

    const inButton = (el) => {
        while (el && el !== root) {
            if (el.dataset && el.dataset.btn) return true;
            el = el.parentNode;
        }
        return false;
    };

    const beginStick = () => { stickRect(); stickId = 'S'; };
    const beginLook = (x, y, id) => {
        if (x < window.innerWidth * 0.30) return;   // the left edge is the stick's
        lookStart(x, y, id);
    };

    if (useTouchEvents) {
        const touchById = (list, id) => { for (let i = 0; i < list.length; i++) if (list[i].identifier === id) return list[i]; return null; };

        stick.addEventListener('touchstart', (e) => {
            beginStick(); stickId = e.changedTouches[0].identifier;
            stickAt(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
            e.preventDefault(); e.stopPropagation();
        }, { passive: false });
        stick.addEventListener('touchmove', (e) => {
            const t = touchById(e.touches, stickId);
            if (!t) return;
            stickAt(t.clientX, t.clientY);
            e.preventDefault(); e.stopPropagation();
        }, { passive: false });
        const stickDone = (e) => { stickEnd(); e.preventDefault(); e.stopPropagation(); };
        stick.addEventListener('touchend', stickDone, { passive: false });
        stick.addEventListener('touchcancel', stickDone, { passive: false });

        root.addEventListener('touchstart', (e) => {
            const t = e.changedTouches[0];
            if (!t) return;
            if (inButton(e.target)) return;
            beginLook(t.clientX, t.clientY, t.identifier);
        }, { passive: false });
        root.addEventListener('touchmove', (e) => {
            const t = touchById(e.touches, lookId);
            if (!t) return;
            lookMove(t.clientX, t.clientY);
            e.preventDefault();
        }, { passive: false });
        root.addEventListener('touchend', (e) => { if (touchById(e.changedTouches, lookId)) lookEnd(); }, { passive: true });
        root.addEventListener('touchcancel', () => lookEnd(), { passive: true });

        [slide, fire, aim, jump].forEach((el) => {
            const down = (e) => { el.dataset.down = '1'; el.style.background = 'rgba(255,138,61,.55)'; e.stopPropagation(); e.preventDefault(); };
            el.addEventListener('touchstart', (e) => { down(e); el.dispatchEvent(new Event('btn-down')); }, { passive: false });
            const up = (e) => { el.style.background = ''; el.dispatchEvent(new Event('btn-up')); e.stopPropagation(); };
            el.addEventListener('touchend', up, { passive: false });
            el.addEventListener('touchcancel', up, { passive: false });
        });
    } else {
        stick.addEventListener('pointerdown', (e) => {
            beginStick(); stickId = e.pointerId;
            stickAt(e.clientX, e.clientY);
            try { stick.setPointerCapture(e.pointerId); } catch (err) { }
            e.preventDefault();
        });
        stick.addEventListener('pointermove', (e) => {
            if (e.pointerId !== stickId) return;
            stickAt(e.clientX, e.clientY);
            e.preventDefault();
        });
        stick.addEventListener('pointerup', () => stickEnd());
        stick.addEventListener('pointercancel', () => stickEnd());

        root.addEventListener('pointerdown', (e) => {
            if (inButton(e.target)) return;
            beginLook(e.clientX, e.clientY, e.pointerId);
            try { root.setPointerCapture(e.pointerId); } catch (err) { }
            e.preventDefault();
        }, { passive: false });
        const pm = (e) => { if (lookId === null) return; lookMove(e.clientX, e.clientY); e.preventDefault(); };
        root.addEventListener('pointermove', pm, { passive: false });
        document.addEventListener('pointermove', pm, { passive: false });
        const pu = () => lookEnd();
        root.addEventListener('pointerup', pu);
        root.addEventListener('pointercancel', pu);
        document.addEventListener('pointerup', pu);
    }

    // ---------------------------------------------------------------- buttons
    const hold = (el, onDown, onUp) => {
        const press = () => { el.style.background = 'rgba(255,138,61,.55)'; onDown(); };
        const release = () => { el.style.background = ''; if (onUp) onUp(); };
        el.addEventListener('btn-down', press);
        el.addEventListener('btn-up', release);
        el.addEventListener('pointerdown', (e) => { if (useTouchEvents) return; press(); e.preventDefault(); e.stopPropagation(); });
        el.addEventListener('pointerup', () => { if (!useTouchEvents) release(); });
        el.addEventListener('pointercancel', () => { if (!useTouchEvents) release(); });
        el.addEventListener('pointerleave', () => { if (!useTouchEvents) release(); });
    };

    hold(fire, () => wp.setFiring(true), () => wp.setFiring(false));
    hold(aim, () => { mv.ads = true; }, () => { mv.ads = false; });
    hold(jump, () => mv.jump(), null);
    hold(slide, () => mv.toggleCrouch(), null);

    // the slide button doubles as the sprint reminder: if he is not moving fast
    // enough to slide, a tap still crouches, so it never does nothing
    mv.touchMode = true;
    root.removeLayer = () => { root.remove(); mv.touchMode = false; mv.setTouchMove(0, 0, 0); };
    return root;
}
