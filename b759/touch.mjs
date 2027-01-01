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

// THE STAGE CAN BE TURNED A QUARTER TURN, so screen space and stage space are not
// always the same space. A thumb pushing right on the glass is pushing the game's
// forward when the stage is turned, so the deltas are turned back here. The layer
// itself lives inside #stage and rotates with it, which is what keeps every disc
// under the finger that presses it.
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
    let lookSens = 0.0032;
    let sizeScale = 1;
    // turn arrows are a setting, off by default (see layout())
    let arrowsOn = false;

    // ONE LAYER, ALWAYS. The page once loaded this module twice at two versions and a
    // second layer would have mounted over the first: one thumb, two sticks, half the
    // presses eaten. If a layer is already there, hand it back instead of building another.
    const existing = document.getElementById('dust-touch');
    if (existing) return existing;
    const pressStyle = document.createElement('style');
    // THE HIT BOX IS THE SQUARE, THE PLATE IS THE CIRCLE. A round element is only hittable
    // inside its circle, so every corner of a disc fell through to whatever sat behind it -
    // and with the discs packed together, the top of FIRE was AIM's circle. The element is a
    // plain square now (fully hittable) and the round plate is painted by ::before, which
    // takes no hits of its own. The look is identical; the whole box is the button.
    pressStyle.textContent = '#dust-touch [data-btn].dust-pressed::before{' +
        'background:radial-gradient(circle at 50% 34%, rgba(255,255,255,.34), rgba(255,138,61,.30) 58%, rgba(20,12,6,.55)) !important;' +
        'border-color:rgba(255,190,140,.85) !important;' +
        'box-shadow:inset 0 0 0 2px rgba(255,190,140,.45), 0 0 18px rgba(255,138,61,.35) !important; }' +
        '#dust-touch [data-btn].dust-pressed{ transform:scale(.94); }' +
        '#dust-touch [data-btn]::before{ content:""; position:absolute; inset:0; border-radius:50%; pointer-events:none;' +
        'background:radial-gradient(circle at 50% 34%, rgba(255,255,255,.16), rgba(12,17,24,var(--pa,.5)) 58%, rgba(6,9,13,var(--pb,.64)));' +
        'border:1.5px solid rgba(230,240,255,.30); box-sizing:border-box;' +
        'box-shadow:inset 0 1px 0 rgba(255,255,255,.22), inset 0 -6px 14px rgba(0,0,0,.30), 0 3px 12px rgba(0,0,0,.45); }' +
        '#dust-touch [data-btn] svg{ position:relative; z-index:1; }';
    document.head.appendChild(pressStyle);

    const root = document.createElement('div');
    root.id = 'dust-touch';
    root.style.cssText = [
        // LIFTED OFF THE BOTTOM AND SIDE EDGES. On a phone in landscape the bottom edge is the home
        // indicator and the gesture bar, and a thumb resting there swipes the app away mid-match or
        // drags the stick under the bar - he would read that as the controls fighting him. The whole
        // layer is inset by the safe-area insets plus a few percent of height, so the stick and the
        // button cluster clear the bar on any device. Nothing else is moved or resized.
        'position:absolute', 'inset:calc(env(safe-area-inset-top,0px) + 2vh) calc(env(safe-area-inset-right,0px) + 2vw) calc(env(safe-area-inset-bottom,0px) + 4vh) calc(env(safe-area-inset-left,0px) + 2vw)',
        'z-index:60', 'touch-action:none', 'pointer-events:none',
        'font-family:ui-monospace,SFMono-Regular,Menlo,monospace',
        'user-select:none', '-webkit-user-select:none', '-webkit-tap-highlight-color:transparent'
    ].join(';');

    // full-screen surface that owns every touch that is not a button
    const surface = document.createElement('div');
    surface.id = 'dust-surface';
    surface.style.cssText = 'position:absolute;inset:0;z-index:2;pointer-events:auto;touch-action:none;background:transparent';
    root.appendChild(surface);

    // ---------------------------------------------------------------- stick
    // Call of Duty Mobile's joystick is a fixed base in the bottom-left corner,
    // not a circle that appears under the thumb: he learns one spot and finds it
    // without looking. It scales with the screen so a small phone and a big one
    // feel the same.
    let BASE = 132, KNOB = 56, R = 52;
    const stick = document.createElement('div');
    stick.dataset.btn = 'stick';
    // THE STICK IS A CONTROL, so it is named like the rest of them. It had no id and no
    // label, which is how it became the one thing on the layer that could only be found by
    // its shape. It keeps pointer-events none on purpose: the surface owns the drag, the
    // stick is what the drag paints.
    stick.id = 'btn-stick';
    stick.setAttribute('aria-label', 'MOVE');
    stick.setAttribute('role', 'button');
    stick.style.cssText = [
        'position:absolute', 'border-radius:50%', 'border:none',
        'background:rgba(10,14,20,.34)',
        'pointer-events:none', 'opacity:.9', 'transition:opacity .12s linear',
        'box-sizing:border-box', 'z-index:3', 'display:flex', 'align-items:center', 'justify-content:center'
    ].join(';');
    const stickGlyph = document.createElement('div');
    stickGlyph.style.cssText = 'width:46%;height:46%;color:rgba(255,255,255,.30);pointer-events:none;';
    stickGlyph.innerHTML = '<svg viewBox="0 0 48 48" width="100%" height="100%" style="display:block"><path d="M24 40V12M13 23L24 11l11 12" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    stick.appendChild(stickGlyph);
    const knob = document.createElement('div');
    knob.style.cssText = [
        'position:absolute', 'left:50%', 'top:50%',
        'border-radius:50%',
        'background:rgba(255,255,255,.26)', 'border:none',
        'box-shadow:0 2px 10px rgba(0,0,0,.35)'
    ].join(';');
    stick.appendChild(knob);
    root.appendChild(stick);

    // ---------------------------------------------------------------- buttons
    // CoD Mobile's control rule, from the frames: a circle with a soft dark fill
    // at 30-40% opacity, a white glyph, NO border and NO label. The glyphs are
    // inline SVG so nothing depends on a font shipping a unicode symbol.
    // THE GLYPHS ARE LUCIDE (lucide-static 0.460.0), ISC licence, credited in CREDITS.md.
    // Sourced artwork rather than hand-drawn paths, at his request. Each is the icon's own
    // markup, scaled from its 24x24 box into this layer's 48x48 one.
    const ICON = {
        tank: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><rect x="5" y="14" width="14" height="5" rx="1.5"/><rect x="9" y="10" width="6" height="4" rx="1"/><path d="M15 11h4"/><circle cx="8" cy="19" r="1.4"/><circle cx="12" cy="19" r="1.4"/><circle cx="16" cy="19" r="1.4"/></g>',
        fire: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></g>',
        aim: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><circle cx="12" cy="12" r="10" /> <line x1="22" x2="18" y1="12" y2="12" /> <line x1="6" x2="2" y1="12" y2="12" /> <line x1="12" x2="12" y1="6" y2="2" /> <line x1="12" x2="12" y1="22" y2="18" /></g>',
        jump: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><path d="m5 12 7-7 7 7" /> <path d="M12 19V5" /></g>',
        crouch: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><circle cx="12" cy="5" r="1" /> <path d="m9 20 3-6 3 6" /> <path d="m6 8 6 2 6-2" /> <path d="M12 10v4" /></g>',
        slide: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><path d="M8 18L12 22L16 18" /> <path d="M12 2V22" /></g>',
        reload: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /> <path d="M21 3v5h-5" /> <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /> <path d="M8 16H3v5" /></g>',
        view: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" /> <circle cx="12" cy="12" r="3" /></g>',
        left: '<path d="M29 12L16 24l13 12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
        right: '<path d="M19 12l13 12-13 12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
        look: '<path d="M16 24h16M24 16v16" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".55"/>',
        nade: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" transform="scale(2)"><circle cx="11" cy="13" r="9" /> <path d="M14.35 4.65 16.3 2.7a2.41 2.41 0 0 1 3.4 0l1.6 1.6a2.4 2.4 0 0 1 0 3.4l-1.95 1.95" /> <path d="m22 2-1.5 1.5" /></g>',
        stand: '<circle cx="24" cy="12.5" r="3.6" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M24 17v13M24 30l-5.5 9M24 30l5.5 9M18.5 22h11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
        prone: '<circle cx="13.5" cy="24" r="3.4" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M17.5 26.5h15M32.5 26.5l6 4M32.5 26.5l6-4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
    };
    const makeButton = (label, alpha, icon) => {
        const el = document.createElement('div');
        el.dataset.btn = '1';
        el.dataset.label = label;
        // AN ID AND A NAME ON EVERY DISC. A probe reading the icon shape mistook the fire disc
        // for a microphone - its flame was drawn as a vertical capsule - and reported that the
        // biggest button on the screen did nothing. Naming them removes the guesswork for
        // anybody, human or not, looking at this layer.
        el.id = 'btn-' + String(label).toLowerCase();
        el.setAttribute('aria-label', label);
        el.setAttribute('role', 'button');
        // A PLATE, NOT A FLAT DISC. He said the buttons' shape needed to be better: they were
        // a plain fill with a line glyph floating on it. This is a filled translucent plate
        // with a lit top edge, a soft outer shadow and a crisp white glyph - the shape a
        // modern mobile shooter uses - and the pressed state is a visible change rather than
        // a slightly brighter fill.
        // no border-radius, no background, no border on the ELEMENT: it is the square hit box.
        // The plate that used to be here is drawn by [data-btn]::before (see pressStyle above).
        el.style.setProperty('--pa', String(alpha));
        el.style.setProperty('--pb', String(Math.min(0.62, alpha + 0.14)));
        el.style.cssText = [
            'position:absolute',
            'display:flex', 'align-items:center', 'justify-content:center',
            'color:rgba(255,255,255,.95)',
            'box-sizing:border-box',
            'text-shadow:none', 'z-index:3', 'pointer-events:auto', 'touch-action:none',
            'transition:transform .06s linear',
            '-webkit-tap-highlight-color:transparent'
        ].join(';');
        el.style.setProperty('--pa', String(alpha));
        el.style.setProperty('--pb', String(Math.min(0.62, alpha + 0.14)));
        el.innerHTML = '<svg viewBox="0 0 48 48" width="100%" height="100%" style="display:block;padding:24%;box-sizing:border-box;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))">' + (ICON[icon] || '') + '</svg>';
        root.appendChild(el);
        return el;
    };

    // Call of Duty Mobile's right-hand cluster, built for a landscape screen:
    // FIRE is the biggest button in the corner, AIM sits just above it under the
    // same thumb, JUMP to its left, the stance button above JUMP, and RELOAD a
    // step further left out of the fire thumb's path. VIEW is not a thumb control
    // in CoD, so it lives in the top-right corner with the HUD.
    const fire = makeButton('FIRE', 0.34, 'fire');
    const aim = makeButton('AIM', 0.32, 'aim');
    const jump = makeButton('JUMP', 0.30, 'jump');
    const stanceBtn = makeButton('STANCE', 0.30, 'crouch');
    // he asked for the slide button back by name: it is its own disc again, next
    // to the stance disc, and it only slides - the stance disc still cycles
    const slideBtn = makeButton('SLIDE', 0.30, 'slide');
    const reloadBtn = makeButton('RELOAD', 0.30, 'reload');
    const view = makeButton('VIEW', 0.28, 'view');
    // Hold-to-turn arrows. He plays inside Telegram's WebView, where the pan
    // gesture can eat a drag before the page ever sees a move, so these rotate
    // the camera with a plain press-and-hold and cannot be swallowed by a pan.
    const grenade = makeButton('GRENADE', 0.30, 'nade');
    // the count lives on the disc, the way CoD prints it: 2, 1, then grey
    const nadeCount = document.createElement('span');
    nadeCount.style.cssText = 'position:absolute;right:14%;bottom:10%;font:700 10px ui-monospace,monospace;color:#ffd9a3;text-shadow:0 1px 3px rgba(0,0,0,.9);pointer-events:none;';
    nadeCount.textContent = '2';
    grenade.appendChild(nadeCount);
    // ONE NEW CONTROL FOR TANKS, NOT A SECOND HUD (the button itself is made above, next to the
    // other discs, so its handler lives with them).
    const tankBtn = makeButton('TANK', 0.5, 'tank');
    // MELEE: a knife disc beside the grenade. Same forwarding as every other disc, and the action
    // counts itself in game._melee so a run can prove it fired.
    const meleeBtn = makeButton('MELEE', 0.26, 'melee');
    const meleeTap = (e) => {
        if (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }
        try { const g = window.DUST && window.DUST.game; if (g && g.meleeAttack) g.meleeAttack(); } catch (err) { }
    };
    meleeBtn.addEventListener('touchstart', meleeTap, { passive: false });
    meleeBtn.addEventListener('click', meleeTap);

    // ONE MIC ON THE SCREEN HE IS ALREADY LOOKING AT. He mutes himself mid-match without pausing,
    // and the disc is repainted from the live mic state, never from the press: a control that
    // looks live while the call is gone is worse than no control.
    const micBtn = makeButton('MIC', 0.26, 'mic');
    const micTap = async (e) => {
        if (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }
        const r = window.DUST_ROOMS;
        if (!r) return;
        try { await r.mic(!r.micOn); } catch (err) {
            try { const g2 = window.DUST && window.DUST.game; if (g2 && g2.hudToast) g2.hudToast(String((err && err.message) || 'mic refused'), 3); } catch (e2) { }
        }
        paintMic();
    };
    micBtn.addEventListener('touchstart', micTap, { passive: false });
    micBtn.addEventListener('click', micTap);
    const paintMic = () => {
        const on = !!(window.DUST_ROOMS && window.DUST_ROOMS.micOn);
        if (micBtn.textContent !== (on ? 'MIC ON' : 'MIC')) micBtn.textContent = on ? 'MIC ON' : 'MIC';
        micBtn.style.borderColor = on ? 'rgba(87,208,122,.85)' : '';
        micBtn.style.color = on ? '#b8f0c8' : '';
    };
    setInterval(paintMic, 400);

    // GET IN, GET OUT. One control; the stick drives and FIRE fires, exactly as they already do.
    const tankTap = (e) => {
        if (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }
        try { const g = window.DUST && window.DUST.game; if (g && g.toggleTank) g.toggleTank(); } catch (err) { }
    };
    tankBtn.addEventListener('touchstart', tankTap, { passive: false });
    tankBtn.addEventListener('click', tankTap);
    const turnL = makeButton('TURN_L', 0.32, 'left');
    const turnR = makeButton('TURN_R', 0.32, 'right');

    // one function owns every size and position, so a rotated screen or a
    // different phone lays out correctly instead of keeping the first size
    const layout = () => {
        // stage units, not screen units: when the stage is turned, its width is the
        // screen's height and the discs are laid out in that space
        const ss = stageSize();
        const w = ss.w, h = ss.h;
        BASE = Math.round(Math.min(168, Math.max(112, h * 0.34)));
        KNOB = Math.round(BASE * 0.42);
        R = Math.round((BASE - KNOB) / 2);
        stick.style.width = BASE + 'px';
        stick.style.height = BASE + 'px';
        stick.style.left = 'calc(' + Math.round(h * 0.09 + 18) + 'px + env(safe-area-inset-left,0px))';
        stick.style.bottom = 'calc(' + Math.round(h * 0.10) + 'px + env(safe-area-inset-bottom,0px))';
        knob.style.width = KNOB + 'px';
        knob.style.height = KNOB + 'px';
        knob.style.margin = (-KNOB / 2) + 'px 0 0 ' + (-KNOB / 2) + 'px';

        // Turn arrows: OFF by default. Call of Duty Mobile has none - the right of
        // the screen is the look area and the thumb drags there - and at his button
        // size they were eating the corner FIRE and AIM need. The setting is still
        // in the panel; when it is on they come back as narrow strips down the far
        // right edge, outside the FIRE/AIM cluster, in the order a thumb reads them:
        // the strip against the screen edge turns right.
        const arrows = arrowsOn;
        const baseS = Math.min(112, Math.max(76, h * 0.235)) * sizeScale;
        // with the arrows off, the two buttons that matter most take their room
        const fireS = Math.round(baseS * (arrows ? 1 : 1.10));
        const aimS = Math.round(fireS * (arrows ? 0.70 : 0.78));
        const jumpS = Math.round(fireS * 0.66);
        const stanceS = Math.round(fireS * 0.64);
        const reloadS = Math.round(fireS * 0.62);
        const viewS = Math.round(fireS * 0.52);
        const pad = Math.round(Math.max(14, h * 0.045));
        const place = (el, size, right, bottom) => {
            el.style.width = size + 'px';
            el.style.height = size + 'px';
            el.style.fontSize = Math.round(size / 6.4) + 'px';
            el.style.right = 'calc(' + Math.round(right) + 'px + env(safe-area-inset-right,0px))';
            el.style.bottom = 'calc(' + Math.round(bottom) + 'px + env(safe-area-inset-bottom,0px))';
            el.style.left = 'auto';
            el.style.top = 'auto';
        };
        // the parent's note: on a 390-high screen the bottom disc sat so low the
        // thumb landed half off it, so the whole right cluster lifts 6% of height
        const lift = Math.round(h * 0.06);
        const bpad = pad + lift;
        // a real gap at every size the slider allows: at 130% the aim disc was
        // landing on the SET gear and opening settings mid-fight
        const GAP = Math.round(Math.max(6, fireS * 0.10));
        // MIC sits directly above the stick: the left thumb can reach it without crossing the look
        // area, and it is clear of the FIRE/AIM cluster on the other side entirely. THIS BLOCK
        // MUST STAY BELOW GAP'S DECLARATION - it was written above it, and reading a const before
        // its own line threw a ReferenceError that killed the whole module and left ONLINE on
        // "COMING SOON" for everyone.
        micBtn.style.width = Math.round(BASE * 0.52) + 'px';
        micBtn.style.height = Math.round(BASE * 0.52) + 'px';
        micBtn.style.fontSize = Math.round(BASE * 0.52 / 6.4) + 'px';
        micBtn.style.left = 'calc(' + Math.round(h * 0.09 + 18 + (BASE - BASE * 0.52) / 2) + 'px + env(safe-area-inset-left,0px))';
        micBtn.style.right = 'auto';
        micBtn.style.top = 'auto';
        micBtn.style.bottom = 'calc(' + Math.round(h * 0.10 + BASE + GAP * 2) + 'px + env(safe-area-inset-bottom,0px))';
        const mapSize = 76;
        // when the arrows are on, their strips own the far right edge and the whole
        // right-hand cluster sits inside them, never on top of them
        const stripW = Math.round(Math.max(22, fireS * 0.26));
        const stripH = Math.round(fireS * 1.02);
        // the strips own [pad, pad + 2*stripW + GAP] and the cluster starts a full
        // gap past the strip's own edge, not at it: reserving the strips' width
        // alone left TURN_L flush against FIRE at every size
        const rEdge = pad + (arrows ? stripW * 2 + GAP * 2 : 0);
        // AIM sits a full gap above FIRE, not 0.92 of one: the old offset ate the
        // gap and left the two thumb buttons 2 px apart at every size. With the
        // arrows off it opens up further, because that band is now free.
        const aimGap = Math.round(GAP * (arrows ? 1.6 : 2.0));
        // The cluster is a chain, not a set of hand-tuned offsets: every disc's right
        // edge is the previous disc's right edge plus its own width plus one GAP, so
        // a reserved gap always binds on the placement that follows it. The old 0.94
        // and 1.72 multipliers ate it and left FIRE and JUMP 3 px apart.
        const fireR = rEdge;
        const jumpR = fireR + fireS + GAP;
        const reloadR = jumpR + jumpS + GAP;
        const nadeR = reloadR + reloadS + GAP;
        const stanceR = jumpR;
        const slideR = stanceR + stanceS + GAP;
        const nadeS = Math.round(fireS * 0.50);
        // THE THUMB CLUSTER IS PLACED IN FRACTIONS OF THE SCREEN, NOT IN A CHAIN.
        // The audit measured the old chain against Call of Duty Mobile: AIM sat 37% of the
        // screen height above FIRE, and JUMP, STANCE, SLIDE, RELOAD and GRENADE were spread
        // across the middle where neither thumb rests. CoD keeps them as a compact cluster
        // right of the right thumb, so each disc now gets an explicit x/y fraction and the
        // whole cluster moves together on any screen.
        const placeAt = (el, size, xf, yf) => {
            const right = Math.round(w * (1 - xf) - size / 2);
            const bottom = Math.round(h * (1 - yf) - size / 2);
            place(el, size, right, bottom);
        };
        // NO TWO HIT BOXES MAY OVERLAP. The audit measured the old fractions: 47% of FIRE's
        // box fired, 28% aimed, 14% was STANCE, 11% JUMP - he pressed fire and aimed instead.
        // These are three columns built from each disc's own size plus one GAP, so a box can
        // never reach into its neighbour's: column 0 = FIRE (AIM above it), column 1 = JUMP,
        // STANCE, SLIDE stacked, column 2 = RELOAD with GRENADE above it.
        const colA = rEdge;
        const colB = colA + fireS + GAP;
        const colC = colB + Math.max(jumpS, stanceS) + GAP;
        place(fire, fireS, colA, bpad);
        place(aim, aimS, colA, bpad + fireS + GAP);
        place(jump, jumpS, colB, bpad);
        place(stanceBtn, stanceS, colB, bpad + jumpS + GAP);
        place(slideBtn, stanceS, colB, bpad + jumpS + stanceS + GAP * 2);
        place(reloadBtn, reloadS, colC, bpad);
        place(grenade, nadeS, colC, bpad + reloadS + GAP);
        // the tank button sits above the grenade in the same column, still inside the chain
        place(tankBtn, nadeS, colC, bpad + reloadS + nadeS + GAP * 2);
        place(meleeBtn, nadeS, colC, bpad + reloadS + nadeS + GAP * 3 + nadeS);
        // THE DISC APPEARS WHEN THERE IS A TANK WITHIN REACH. It used to be shown for the whole
        // of WAR mode, so it was either always there (doing nothing most of the time) or - if the
        // mode flag was not what we thought - never there at all, and he had no way in. It is
        // also refreshed by a timer below, because walking up to a tank is not a layout event.
        const paintTankBtn = () => {
            try {
                const gm = window.DUST && window.DUST.game;
                const inWar = !!(gm && gm.mode === 'war');
                const near = !!(gm && gm.canMountTank && gm.canMountTank());
                // 'flex', NOT '': clearing the inline value falls back to the disc stylesheet,
                // which is what kept this button invisible on the phone while the mount code
                // underneath worked perfectly.
                tankBtn.style.display = (inWar && near) ? 'flex' : 'none';
            } catch (e) { tankBtn.style.display = 'none'; }
        };
        paintTankBtn();
        if (!window.__dustTankPaint) {
            window.__dustTankPaint = setInterval(() => {
                try { const gm = window.DUST && window.DUST.game; if (!gm) return;
                    const near = !!(gm.canMountTank && gm.canMountTank());
                    const show = (gm.mode === 'war' && near) ? 'flex' : 'none';
                    if (tankBtn.style.display !== show) tankBtn.style.display = show;
                } catch (e) { }
            }, 300);
        }
        // the arrows, when he switches them on: two narrow vertical strips at the far
        // right, bottom-aligned with FIRE, to the right of the whole cluster. The one
        // against the edge points right; the one inside it points left. Nothing about
        // this touches the left thumb, so moving and turning stay separate gestures.
        // THE MENU IS THE ONE THAT MOVES, NOT HIS CONTROLS. The cluster grows with the size
        // slider and the menu button does not, so at slider 130 the AIM ring (98x98 at 552,98)
        // overlapped MENU (69x27 at 586,96) by 1594 px^2 and the top of the aim ring opened the
        // menu instead of aiming. Nothing here shrinks a control his thumb is on mid-fight: if
        // any disc's box touches the menu button, the menu steps inboard of the minimap and up
        // to the top edge, which clears the cluster at every slider setting measured (100 and
        // 130). Checked on every layout pass, so no slider setting can push a control into it.
        // NOTE: the menu button is display:none outside a match, so this only fires in play -
        // it cannot be exercised from a menu-only harness.
        (() => {
            const menuBtn = document.getElementById('menu-toggle');
            if (!menuBtn) return;
            const discs = [fire, aim, jump, stanceBtn, slideBtn, reloadBtn, grenade];
            const touches = () => {
                const mr = menuBtn.getBoundingClientRect();
                if (!mr.width) return false;
                return discs.some((el) => {
                    const r = el.getBoundingClientRect();
                    return r.width > 0 && r.left < mr.right && r.right > mr.left && r.top < mr.bottom && r.bottom > mr.top;
                });
            };
            if (touches()) {
                menuBtn.style.top = '6px';
                menuBtn.style.bottom = 'auto';
                menuBtn.style.left = 'auto';
                menuBtn.style.right = Math.round(w * 0.20) + 'px';
            }
        })();
        if (arrows) {
            const strip = (el, right, w, hh) => {
                el.style.width = w + 'px';
                el.style.height = hh + 'px';
                el.style.borderRadius = Math.round(w * 0.34) + 'px';
                el.style.right = 'calc(' + Math.round(right) + 'px + env(safe-area-inset-right,0px))';
                el.style.bottom = 'calc(' + Math.round(bpad) + 'px + env(safe-area-inset-bottom,0px))';
                el.style.left = 'auto';
                el.style.top = 'auto';
            };
            strip(turnR, pad, stripW, stripH);
            strip(turnL, pad + stripW + GAP, stripW, stripH);
        }
        // the small icons group under the minimap with a real gap, instead of
        // touching its bottom edge
        // where the right-hand cluster ends, so the small icons can never land on it
        const clusterTop = bpad + fireS + aimGap + aimS + GAP;
        let iconsBottom = h - pad - mapSize - 12 - viewS;
        if (iconsBottom < clusterTop + GAP) {
            // no room between the minimap and the discs at this button size: the
            // small icons move to the top left under the score instead of stacking
            // on top of AIM and the turn arrow
            place(view, viewS, 0, 0);
            view.style.right = 'auto';
            view.style.bottom = 'auto';
            view.style.left = 'calc(' + pad + 'px + env(safe-area-inset-left,0px))';
            view.style.top = 'calc(' + Math.round(pad + 34) + 'px + env(safe-area-inset-top,0px))';
            place(gear, Math.round(fireS * 0.5), 0, 0);
            gear.style.right = 'auto';
            gear.style.bottom = 'auto';
            gear.style.left = 'calc(' + Math.round(pad + viewS + 8 + GAP) + 'px + env(safe-area-inset-left,0px))';
            gear.style.top = 'calc(' + Math.round(pad + 34 + (viewS - fireS * 0.5) / 2) + 'px + env(safe-area-inset-top,0px))';
        } else {
            place(view, viewS, rEdge, iconsBottom);
            place(gear, Math.round(fireS * 0.5), rEdge + viewS + 8 + GAP, iconsBottom + Math.round((viewS - fireS * 0.5) / 2));
        }
        if (padEl) place(padEl, Math.round(fireS * 1.05), rEdge + fireS * 1.95, bpad + fireS * 0.55);

    };

    const stickHome = () => {
        stick.classList.remove('on', 'sprint');
        knob.style.transform = '';
    };

    // INSIDE #stage, NOT BODY: the stage is what turns, so the discs have to turn with it
    // or every one of them lands somewhere else than where the finger presses.
    (document.getElementById('stage') || document.body).appendChild(root);

    // ---------------------------------------------------------------- diag
    // On his phone the look drag has come back dead more than once while every
    // desktop check passed, so the layer reports what it actually receives:
    // the last event, where it landed, which region claimed it, and how far the
    // yaw moved. ?diag=1 shows it; the settings panel can turn it on too.
    const diagWanted = () => /[?&]diag=1/.test(location.search) || (() => { try { return localStorage.getItem('dust-diag') === '1'; } catch (e) { return false; } })();
    const diag = document.createElement('div');
    diag.id = 'dust-diag-readout';
    diag.style.cssText = [
        'position:fixed', 'z-index:150', 'left:calc(8px + env(safe-area-inset-left,0px))',
        'top:calc(8px + env(safe-area-inset-top,0px))', 'padding:7px 9px', 'border-radius:8px',
        'background:rgba(6,10,14,.86)', 'border:1px solid rgba(150,180,210,.45)',
        'color:#d8f0ff', 'font:12px ui-monospace,monospace', 'line-height:1.5',
        'white-space:pre', 'pointer-events:none', 'display:diagWanted() ? "block" : "none"'
    ].join(';');
    document.body.appendChild(diag);
    const dstat = { ev: '-', at: [0, 0], zone: '-', yaw0: 0, yaw: 0, starts: 0, moves: 0, sens: 0 };
    const yawNow = () => (typeof mv.yaw === 'number' ? mv.yaw : 0);
    dstat.yaw0 = yawNow();
    const drawDiag = () => {
        dstat.yaw = yawNow();
        const deg = ((-dstat.yaw * 180 / Math.PI) % 360 + 360) % 360;
        diag.textContent = 'INPUT ' + (dstat.ev || 'none') +
            '\nYAW ' + Math.round(deg) + '\u00b0' +
            '\n' + ((dstat.fps || 0) < 10 ? (dstat.fps || 0).toFixed(1) : Math.round(dstat.fps)) + ' FPS' +
            (typeof dstat.death === 'number' ? '\nDEATH ' + dstat.death.toFixed(2) + 's' : '') +
            '\nDRAW ' + (window.__dustDraws == null ? '-' : window.__dustDraws) +
            '  FPS ' + ((dstat.fps || 0) < 10 ? (dstat.fps || 0).toFixed(1) : Math.round(dstat.fps || 0));
    };
    // frame rate, so one screenshot says whether the phone is rendering at all
    (() => {
        let n = 0, t0 = performance.now();
        const tick = () => {
            n++;
            try {
                // the counter is reset at the top of a frame, so only latch a real
                // positive reading or the readout sits on a dash
                const dev = window.DUST && window.DUST.app && window.DUST.app.graphicsDevice;
                const d = dev && dev._drawCallsPerFrame;
                if (typeof d === 'number' && d > 0) window.__dustDraws = d;
            } catch (e) { }
            const now = performance.now();
            if (now - t0 > 500) { dstat.fps = (n * 1000) / (now - t0); n = 0; t0 = now; if (diagWanted()) drawDiag(); }
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    })();
    window.DUST_DIAG = dstat;

    // ---------------------------------------------------------------- state
    const tMove = { id: null, ox: 0, oy: 0 };
    const tLook = { id: null, lx: 0, ly: 0 };
    // angle chase for the look ramp: target follows the finger, current chases it
    const lookChase = { tYaw: 0, tPitch: 0, cYaw: 0, cPitch: 0, on: false, last: 0, raf: 0, tau: 0.045 };
    const chaseTick = () => {
        const now = performance.now();
        const dt = Math.max(0, Math.min(0.12, (now - lookChase.last) / 1000));
        lookChase.last = now;
        const k = 1 - Math.exp(-dt / lookChase.tau);
        const dYaw = (lookChase.tYaw - lookChase.cYaw) * k;
        const dPitch = (lookChase.tPitch - lookChase.cPitch) * k;
        lookChase.cYaw += dYaw;
        lookChase.cPitch += dPitch;
        // THE SIGN IS A SETTING, NOT A GUESS. Dragging right must turn right: with the
        // camera rig rotating the player by +yaw about Y, a positive yaw is a LEFT turn, so
        // a rightward drag subtracts. ?invertX in the settings flips it for anyone who wants
        // it the other way, which is what every shooter ships.
        const inv = window.DUST_INVERT || {};
        const sgnX = inv.x ? 1 : -1, sgnY = inv.y ? 1 : -1;
        if (Math.abs(dYaw) > 1e-6) mv.yaw += sgnX * dYaw;
        if (Math.abs(dPitch) > 1e-6) mv.pitch = Math.max(-1.45, Math.min(1.45, mv.pitch - sgnY * dPitch));
        const left = Math.abs(lookChase.tYaw - lookChase.cYaw) + Math.abs(lookChase.tPitch - lookChase.cPitch);
        if (left > 1e-4) lookChase.raf = requestAnimationFrame(chaseTick);
        else { lookChase.on = false; lookChase.tYaw = lookChase.cYaw; lookChase.tPitch = lookChase.cPitch; }
    };

    // screen point -> stage point. With the stage turned a quarter turn clockwise the
    // stage's x runs down the screen and its y runs leftwards, so the screen point is
    // turned back the other way.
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
        // The finger sets a TARGET angle, exactly as before (100 px is still 18
        // degrees), and the view chases it with a short time constant. A rate
        // smoother loses distance; an angle chase cannot, because the current angle
        // always arrives. That is the CoD ramp on the way in and the hard stop on
        // the way out, with the same total turn for the same drag.
        const k2 = mv.lookPixels ? lookSens : (mv.mouseSensitivity || 0.0022);
        // half of every delta is applied in the handler itself, so the view always
        // answers the finger even if the frame loop is starved; the other half is
        // eased in by the chase, which is what gives the ramp and the soft stop
        const nowMove = dsx * k2, nowPitch = dsy * k2;
        lookChase.tYaw += nowMove;
        lookChase.tPitch += nowPitch;
        lookChase.cYaw += nowMove * 0.5;
        lookChase.cPitch += nowPitch * 0.5;
        const inv2 = window.DUST_INVERT || {};
        const sgnX2 = inv2.x ? 1 : -1, sgnY2 = inv2.y ? 1 : -1;
        mv.yaw += sgnX2 * nowMove * 0.5;
        mv.pitch = Math.max(-1.45, Math.min(1.45, mv.pitch - sgnY2 * nowPitch * 0.5));
        if (!lookChase.on) {
            lookChase.on = true;
            lookChase.last = performance.now();
            lookChase.raf = requestAnimationFrame(chaseTick);
        }
    };

    const beginMove = (sx, sy, id) => {
        const g = point(sx, sy);
        tMove.id = id;
        // the stick does not jump under the thumb: it is already there, and the
        // drag is read from where the base sits
        const r = stick.getBoundingClientRect();
        tMove.ox = r.left + r.width / 2;
        tMove.oy = r.top + r.height / 2;
        tMove.sx = sx; tMove.sy = sy;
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
    // The stick zone is measured against the canvas, not window.innerWidth: in a
    // WebView the reported window size can disagree with the picture on screen,
    // and that would hand a right-thumb drag to the stick, which looks exactly
    // like "the camera will not turn".
    const viewBox = () => {
        const c = document.getElementById('c');
        const r = c ? c.getBoundingClientRect() : null;
        if (r && r.width > 0 && r.height > 0) return { x: r.left, y: r.top, w: r.width, h: r.height };
        return { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
    };
    const isStickZone = (sx, sy) => {
        const v = viewBox();
        const r = stick.getBoundingClientRect();
        const near = sx < Math.max(r.right + 46, v.x + v.w * 0.24);
        const low = sy > Math.min(r.top - 30, v.y + v.h * 0.46);
        return near && low;
    };
    // Hit testing by geometry, not by elementFromPoint: a WebView can report an
    // unexpected element under the finger, and a wrong answer here is the
    // difference between a look drag and a dead screen. Every disc claims its own
    // circle plus a little padding; everything else is a look drag.
    // A BOX TEST, NOT A CIRCLE. The element's hit box is square now, so a circular test here
    // would disagree with the browser: a thumb on the corner of FIRE would look like a look
    // drag to this layer while the DOM said the button. Padding is 0 by default for the same
    // reason - a padded circle was what let one disc claim its neighbour's edge.
    const discAt = (el, sx, sy, pad) => {
        const r = el.getBoundingClientRect();
        if (!r || r.width <= 0) return false;
        const p = pad || 0;
        return sx >= r.left - p && sx <= r.right + p && sy >= r.top - p && sy <= r.bottom + p;
    };
    const overButton = (sx, sy) => {
        const list = [fire, aim, jump, stanceBtn, reloadBtn, view, turnL, turnR, grenade, tankBtn, micBtn, meleeBtn];
        if (padEl) list.push(padEl);
        if (typeof gear !== 'undefined' && gear) list.push(gear);
        for (let i = 0; i < list.length; i++) if (list[i] && discAt(list[i], sx, sy, 0)) return true;
        return false;
    };
    // Every finger currently on the glass. A look drag used to be refused
    // whenever tLook.id was still set from an earlier gesture whose end event
    // never arrived (a WebView does this when a finger leaves the element or the
    // app takes the focus), and from then on the view was dead while the stick
    // kept working. The id is now reclaimed as soon as no live finger owns it.
    const live = new Set();
    // While a full-screen panel is up (settings, ONLINE, the boot menu) the game is
    // paused and there is no camera to drag. This handler runs on window in the
    // capture phase, so it used to claim a touch over a settings switch as a LOOK
    // drag and preventDefault it, which killed the click before the panel ever saw
    // it. One condition on the game's own menu flag, so it cannot drift from the
    // panel's markup the way an allowlist would.
    const menuUp = () => !!(window.DUST && window.DUST.game && window.DUST.game._menuOpen);
    const onTouchStart = (e) => {
        if (e.__dust) return; e.__dust = 1;
        if (menuUp()) return;
        let claimed = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            live.add(t.identifier);
            if (tMove.id !== null && !live.has(tMove.id)) tMove.id = null;
            if (tLook.id !== null && !live.has(tLook.id)) tLook.id = null;
            dstat.starts++;
            dstat.ev = 'drag';
            dstat.at = [Math.round(t.clientX), Math.round(t.clientY)];
            // a finger on one of the buttons belongs to that button: never
            // preventDefault it, or the tap never becomes a click
            if (overButton(t.clientX, t.clientY)) { dstat.zone = 'BUTTON'; drawDiag(); continue; }
            claimed = true;
            if (isStickZone(t.clientX, t.clientY)) {
                dstat.zone = 'STICK';
                beginMove(t.clientX, t.clientY, t.identifier);
            } else {
                dstat.zone = 'LOOK';
                beginLook(t.clientX, t.clientY, t.identifier);
            }
            drawDiag();
        }
        if (claimed) e.preventDefault();
    };
    const onTouchMove = (e) => {
        if (e.__dust) return; e.__dust = 1;
        if (menuUp()) return;
        let claimed = false;
        for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            dstat.moves++;
            dstat.ev = 'drag';
            dstat.at = [Math.round(t.clientX), Math.round(t.clientY)];
            if (t.identifier === tMove.id) { stickAt(t.clientX, t.clientY); claimed = true; }
            else if (t.identifier === tLook.id) { lookAt(t.clientX, t.clientY); claimed = true; }
        }
        if (claimed) { e.preventDefault(); drawDiag(); }
    };
    const onTouchEnd = (e) => {
        if (e.__dust) return; e.__dust = 1;
        for (let i = 0; i < e.changedTouches.length; i++) {
            live.delete(e.changedTouches[i].identifier);
            endAll(e.changedTouches[i].identifier);
        }
        if (dstat.ev === 'drag') dstat.ev = 'drag';
        drawDiag();
    };
    // Telegram's Android WebView has been known to route a gesture as pointer
    // events only. Until a real touch event proves otherwise, a touch pointer is
    // handled here as well, so the look works either way.
    let touchSeen = /[?&]ptr=1/.test(location.search) ? false : true;
    const onPointerDown = (e) => {
        if (e.pointerType !== 'touch' || touchSeen) return;
        live.add(e.pointerId);
        if (tMove.id !== null && !live.has(tMove.id)) tMove.id = null;
        if (tLook.id !== null && !live.has(tLook.id)) tLook.id = null;
        dstat.starts++; dstat.ev = 'pointerdown'; dstat.at = [Math.round(e.clientX), Math.round(e.clientY)];
        if (overButton(e.clientX, e.clientY)) { dstat.zone = 'BUTTON'; drawDiag(); return; }
        if (isStickZone(e.clientX, e.clientY)) { dstat.zone = 'STICK'; beginMove(e.clientX, e.clientY, e.pointerId); }
        else { dstat.zone = 'LOOK'; beginLook(e.clientX, e.clientY, e.pointerId); }
        drawDiag();
    };
    const onPointerMove = (e) => {
        if (e.pointerType !== 'touch' || touchSeen) return;
        dstat.moves++; dstat.ev = 'pointermove'; dstat.at = [Math.round(e.clientX), Math.round(e.clientY)];
        if (e.pointerId === tMove.id) stickAt(e.clientX, e.clientY);
        else if (e.pointerId === tLook.id) lookAt(e.clientX, e.clientY);
        drawDiag();
    };
    const onPointerUp = (e) => {
        if (e.pointerType !== 'touch') return;
        live.delete(e.pointerId);
        endAll(e.pointerId);
    };
    window.addEventListener('pointerdown', onPointerDown, { capture: true });
    window.addEventListener('pointermove', onPointerMove, { capture: true });
    window.addEventListener('pointerup', onPointerUp, { capture: true });
    window.addEventListener('pointercancel', onPointerUp, { capture: true });
    const attachGesture = (target) => {
        target.addEventListener('touchstart', onTouchStart, { passive: false, capture: true });
        target.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
        target.addEventListener('touchend', onTouchEnd, { capture: true });
        target.addEventListener('touchcancel', onTouchEnd, { capture: true });
        target.addEventListener('pointerdown', onPointerDown, { capture: true });
        target.addEventListener('pointermove', onPointerMove, { capture: true });
        target.addEventListener('pointerup', onPointerUp, { capture: true });
        target.addEventListener('pointercancel', onPointerUp, { capture: true });
    };
    attachGesture(window);
    // the surface is the element his thumb actually lands on: bind the same
    // handlers there, because a WebView that swallows window-level touch
    // listeners still delivers the event to the element
    attachGesture(surface);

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
    // EVERY BUTTON RELEASES WHEN ANY FINGER LIFTS. A button whose touchstart arrived but whose
    // touchend was claimed by the surface kept its pointer id forever, and from then on every
    // press of that button was ignored because "a finger is already on it". That is how reload,
    // crouch and prone read as dead while their taps leaked through and fired the gun.
    const buttonResets = new Set();
    window.addEventListener('touchend', () => { for (const r of buttonResets) { try { r(); } catch (e) { } } }, { capture: true });
    window.addEventListener('touchcancel', () => { for (const r of buttonResets) { try { r(); } catch (e) { } } }, { capture: true });
    const bindButton = (el, onDown, onUp) => {
        let pid = null;
        const down = (sx, sy, id) => {
            if (pid !== null) return;
            pid = id;
            // the pressed state lives in a class so it cannot wipe the plate's gradient
            el.classList.add('dust-pressed');
            onDown();
            if (tLook.id === null) beginLook(sx, sy, id);
        };
        const up = () => {
            if (pid === null) return;
            const id = pid;
            pid = null;
            el.classList.remove('dust-pressed');
            if (onUp) onUp();
            if (tLook.id === id) tLook.id = null;
        };
        buttonResets.add(up);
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

    // WHILE HE IS IN A TANK, FIRE IS THE MAIN GUN. Same thumb, same disc: mounted fires a shell,
    // on foot fires the rifle. Before this the tank had a rifle in it and no cannon at all.
    bindButton(fire, () => {
        const g = window.DUST && window.DUST.game;
        if (g && g._tankMounted) { try { g.fireTankShell(); } catch (e) { } return; }
        wp.setFiring(true);
    }, () => wp.setFiring(false));
    bindButton(aim, () => { mv.ads = true; }, () => { mv.ads = false; });
    // JUMP is a tap and nothing else: a held jump is how he bunny-hops, and it must
    // never throw something he did not ask for
    bindButton(jump, () => mv.jump(), null);
    // one button for the stance, the way CoD does it: a tap while sprinting
    // slides, a tap while standing crouches, the next tap goes prone, then back up
    // one button for the stance, the way CoD does it: a tap while sprinting
    // slides, a tap while standing crouches, the next tap goes prone, then back up
    bindButton(slideBtn, () => {
        const moving = mv.speed > (mv.walkSpeed || 4) * 1.1;
        if (moving && mv.startSlide) mv.startSlide();
        else if (mv.toggleCrouch) mv.toggleCrouch();
    }, null);
    // the stance disc carries the stance he is in: a standing figure, a crouched
    // one, or a body on the floor. No new element on the screen.
    let stanceShown = '';
    const stanceTick = () => {
        // the grenade count and its greyed-out state
        try {
            const g = window.DUST && window.DUST.game;
            if (g && typeof g.nadeCount === 'number') {
                nadeCount.textContent = String(Math.max(0, g.nadeCount));
                grenade.style.opacity = g.nadeCount > 0 ? '' : '0.32';
                grenade.style.filter = g.nadeCount > 0 ? '' : 'grayscale(1)';
            }
        } catch (e) { }
        const lvl = mv ? mv.stanceLevel : 0;
        const key = lvl === 2 ? 'prone' : (lvl === 1 ? 'crouch' : 'stand');
        if (key === stanceShown) return;
        stanceShown = key;
        const svg = stanceBtn.querySelector('svg');
        if (svg) svg.innerHTML = ICON[key] || '';
    };
    const stanceTimer = setInterval(stanceTick, 200);
    // ONE PRESS STEPS THE STANCE DOWN. This handler used to hand a press to a slide when it
    // thought he was sprinting, so the first press from standing did nothing he could see and it
    // took two to crouch. SLIDE is its own disc, so this one only ever cycles the stance.
    bindButton(stanceBtn, () => {
        if (mv.cycleStance) mv.cycleStance();
        else if (mv.toggleCrouch) mv.toggleCrouch();
    }, null);
    bindButton(grenade, () => {
        const g = window.DUST && window.DUST.game;
        if (g && g.throwGrenade) g.throwGrenade();
        try { if (navigator.vibrate) navigator.vibrate(14); } catch (e) { }
    }, null);
    bindButton(view, () => { const g = window.DUST && window.DUST.game; if (g && g.toggleView) g.toggleView(); }, null);
    // RELOAD keeps its tap, and a long press swaps to the next gun. No new disc.
    // The long press is deliberately hard to trigger by accident: 650 ms (a tap is
    // 100-200 ms), only with a full magazine, and it is cancelled if he fires or
    // starts moving during the hold. A reload that runs long must never hand him a
    // different gun.
    let reloadHold = null, reloadSwapped = false, reloadShots = 0, reloadPos = null;
    bindButton(reloadBtn, () => {
        reloadSwapped = false;
        reloadShots = wp.shots || 0;
        const pp = window.DUST && window.DUST.game && window.DUST.game.player;
        reloadPos = pp ? pp.getPosition().clone() : null;
        clearTimeout(reloadHold);
        reloadHold = setTimeout(() => {
            if (!wp.swapTo || wp.swapT > 0 || wp.reloading) return;
            // full magazine only: mid-reload or near-empty does nothing at all
            if (wp.ammo !== wp.magazine) return;
            // he fired during the hold
            if ((wp.shots || 0) !== reloadShots) return;
            // or he started moving faster than a walk
            const pp2 = window.DUST && window.DUST.game && window.DUST.game.player;
            if (reloadPos && pp2) {
                const q = pp2.getPosition();
                if (Math.hypot(q.x - reloadPos.x, q.z - reloadPos.z) > 0.35) return;
            }
            if (mv && mv.speed > (mv.walkSpeed || 4) * 1.2) return;
            reloadSwapped = true;
            wp.swapTo();
            try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) { }
        }, 650);
    }, () => {
        clearTimeout(reloadHold);
        if (!reloadSwapped && wp.reload) wp.reload();
    });

    // ------------------------------------------------------------- turn buttons
    // A fixed rate per second, applied every frame while the button is held, on
    // the same yaw the drag writes. No gesture, no deltas, nothing a WebView can
    // interrupt.
    // a full turn in about 1.5 s: 2.1 rad/s needed seven seconds of holding
    const TURN_RATE = 4.2;
    let turnDir = 0, turnTimer = 0, turnPrev = 0;
    // A timer, not a frame callback: the yaw is applied by the game loop anyway,
    // and a held button must keep turning even when frames are scarce.
    const turnStep = () => {
        const now = performance.now();
        const dt = Math.min(0.25, (now - turnPrev) / 1000) || 0.016;
        turnPrev = now;
        mv.yaw -= turnDir * TURN_RATE * dt;
        dstat.turn = (dstat.turn || 0) + turnDir * TURN_RATE * dt;
    };
    const startTurn = (dir) => {
        turnDir = dir;
        turnPrev = performance.now();
        if (!turnTimer) turnTimer = setInterval(turnStep, 16);
        dstat.ev = 'turn ' + (dir > 0 ? 'right' : 'left');
        drawDiag();
    };
    const stopTurn = () => { turnDir = 0; if (turnTimer) { clearInterval(turnTimer); turnTimer = 0; } };
    bindButton(turnL, () => startTurn(-1), stopTurn);
    bindButton(turnR, () => startTurn(1), stopTurn);

    // ------------------------------------------------------------- look pad
    // The last resort, and the one that cannot be swallowed: a pad that turns at
    // a rate set by where the thumb presses. One touchstart is enough, so a
    // WebView that eats every move event still turns the camera. Off unless the
    // link carries ?pad=1.
    const PAD_ON = /[?&]pad=1/.test(location.search);
    let padEl = null, padTimer = 0, padVec = { x: 0, y: 0 }, padPrev = 0;
    const padCurve = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84);
    const padStep = () => {
        const now = performance.now();
        const dt = Math.min(0.25, (now - padPrev) / 1000) || 0.016;
        padPrev = now;
        const k = 2.6;
        mv.yaw -= padCurve(padVec.x) * k * dt;
        if (typeof mv.pitch === 'number') mv.pitch = Math.max(-1.45, Math.min(1.45, mv.pitch - padCurve(padVec.y) * k * 0.55 * dt));
        dstat.turn = (dstat.turn || 0) + padCurve(padVec.x) * k * dt;
    };
    const padAt = (sx, sy) => {
        const r = padEl.getBoundingClientRect();
        const rad = r.width / 2 || 1;
        padVec = {
            x: Math.max(-1, Math.min(1, (sx - (r.left + rad)) / rad)),
            y: Math.max(-1, Math.min(1, (sy - (r.top + rad)) / rad))
        };
        padPrev = performance.now();
        if (!padTimer) padTimer = setInterval(padStep, 16);
        dstat.ev = 'pad ' + padVec.x.toFixed(2);
        drawDiag();
    };
    const padStop = () => { padVec = { x: 0, y: 0 }; if (padTimer) { clearInterval(padTimer); padTimer = 0; } };
    if (PAD_ON) {
        padEl = makeButton('LOOK', 0.34, 'look');
        padEl.style.borderStyle = 'dashed';
        padEl.style.borderColor = 'rgba(255,255,255,.55)';
        padEl.style.fontSize = '11px';
        let padId = null;
        padEl.addEventListener('touchstart', (e) => {
            const t = e.changedTouches[0];
            padId = t.identifier;
            padAt(t.clientX, t.clientY);
            e.preventDefault(); e.stopPropagation();
        }, { passive: false });
        padEl.addEventListener('touchmove', (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === padId) { padAt(t.clientX, t.clientY); e.preventDefault(); }
            }
            e.stopPropagation();
        }, { passive: false });
        const padEnd = (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === padId) { padId = null; padStop(); }
            e.stopPropagation();
        };
        padEl.addEventListener('touchend', padEnd, { passive: false });
        padEl.addEventListener('touchcancel', padEnd, { passive: false });
        padEl.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; padAt(e.clientX, e.clientY); e.preventDefault(); e.stopPropagation(); });
        padEl.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && padTimer) padAt(e.clientX, e.clientY); });
        padEl.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') padStop(); });
        padEl.addEventListener('pointercancel', (e) => { if (e.pointerType !== 'touch') padStop(); });
    }

    // ---------------------------------------------------------------- settings
    // He can move every control and set how solid they are. The layout is kept
    // in localStorage so it survives a reload.
    const SKEY = 'dust-touch-layout-v1';   // positions only, one key for one job
    const GKEY = 'dust-settings-v2';       // btnOpacity lives here, owned by the LAYOUT tab
    const saved = (() => { try { return JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) { return {}; } })();
    const gread = () => { try { return JSON.parse(localStorage.getItem(GKEY) || '{}') || {}; } catch (e) { return {}; } };
    // Opacity has one home now. A layout saved before this change kept its opacity in
    // the layout key, so that value is carried over once rather than resetting his
    // controls to the default on the first load after the change.
    const storedOpacity = (() => {
        const g = gread();
        if (g.btnOpacity !== undefined && g.btnOpacity !== null) return Number(g.btnOpacity);
        if (saved.opacity !== undefined) return Number(saved.opacity) * 100;
        return 72;
    })();
    let opacity = Math.max(0.2, Math.min(1, storedOpacity / 100));
    const writeOpacity = (pct) => {
        const v = Math.max(20, Math.min(100, Math.round(Number(pct) || 72)));
        opacity = v / 100;
        try { const g = gread(); g.btnOpacity = v; localStorage.setItem(GKEY, JSON.stringify(g)); } catch (e) { }
        return v;
    };
    let moveMode = false;

    const controls = { FIRE: fire, AIM: aim, JUMP: jump, SLIDE: slideBtn, STANCE: stanceBtn, RELOAD: reloadBtn, TURN_L: turnL, TURN_R: turnR, VIEW: view, STICK: stick };
    const applyOpacity = () => {
        Object.values(controls).forEach((el) => {
            el.style.opacity = String(opacity);
        });
    };
    const saveLayout = () => {
        const o = { pos: {} };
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
      <div style="display:flex;gap:8px;margin-top:8px">
        <div id="dust-diag-btn" style="flex:1;text-align:center;padding:8px 0;border-radius:8px;border:1px solid rgba(150,180,210,.45)">DIAG</div>
      </div>
      <div style="opacity:.6;margin-top:8px;line-height:1.4">MOVE on, then drag any control where you want it.</div>`;
    root.appendChild(panel);   // inside the layer, so hiding the layer hides it

    const gear = document.createElement('div');
    gear.id = 'dust-gear';
    gear.dataset.label = 'SET';
    gear.style.cssText = [
        'position:absolute', 'border-radius:50%', 'display:flex', 'align-items:center', 'justify-content:center',
        'color:rgba(255,255,255,.8)', 'background:rgba(10,14,20,.34)', 'border:none', 'box-sizing:border-box',
        'z-index:4', 'pointer-events:auto', 'touch-action:none', '-webkit-tap-highlight-color:transparent'
    ].join(';');
    gear.innerHTML = '<svg viewBox="0 0 48 48" width="100%" height="100%" style="display:block;padding:24%;box-sizing:border-box"><path d="M24 17.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M24 7v4.4M24 36.6V41M9.6 24H14M34 24h4.4M13.8 13.8l3.1 3.1M31.1 31.1l3.1 3.1M34.2 13.8l-3.1 3.1M16.9 31.1l-3.1 3.1" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
    root.appendChild(gear);
    gear.addEventListener('click', (e) => {
        e.stopPropagation();
        // the gear opens the real settings panel now
        if (window.DUST_OPEN_SETTINGS) { window.DUST_OPEN_SETTINGS(); return; }
        panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    });
    gear.addEventListener('touchstart', (e) => {
        e.stopPropagation();
        e.preventDefault();
        // on a phone the touchstart is what fires, not the click: open the real
        // settings screen here too, or the gear only ever opens the old panel
        if (window.DUST_OPEN_SETTINGS) { window.DUST_OPEN_SETTINGS(); return; }
        panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
    }, { passive: false });

    // the settings screen drives the same layout state through this: one place for
    // everything, and the old floating panel is only a fallback now
    window.DUST_LAYOUT = {
        opacity: () => Math.round(opacity * 100),
        setOpacity: (v) => { writeOpacity(v); applyOpacity(); },
        move: () => !!moveMode,
        setMove: (on) => { moveMode = !!on; moveBtn.style.background = moveMode ? 'rgba(255,138,61,.75)' : ''; moveBtn.style.color = moveMode ? '#0b0f13' : ''; },
        reset: () => { try { localStorage.removeItem(SKEY); } catch (e) { } location.reload(); },
        diag: () => diagWanted(),
        setDiag: (on) => { try { localStorage.setItem('dust-diag', on ? '1' : '0'); } catch (e) { } syncDiagBtn(); drawDiag(); }
    };

    panel.querySelector('#dust-opacity').addEventListener('input', (e) => { writeOpacity(e.target.value); applyOpacity(); });
    const moveBtn = panel.querySelector('#dust-move');
    moveBtn.addEventListener('click', () => { moveMode = !moveMode; moveBtn.style.background = moveMode ? 'rgba(255,138,61,.75)' : ''; moveBtn.style.color = moveMode ? '#0b0f13' : ''; });
    panel.querySelector('#dust-reset').addEventListener('click', () => { try { localStorage.removeItem(SKEY); } catch (e) { } location.reload(); });
    const diagBtn = panel.querySelector('#dust-diag-btn');
    const syncDiagBtn = () => { diag.style.display = diagWanted() ? 'block' : 'none'; diagBtn.style.background = diagWanted() ? 'rgba(255,138,61,.75)' : ''; };
    diagBtn.addEventListener('click', () => {
        try { localStorage.setItem('dust-diag', diagWanted() ? '0' : '1'); } catch (e) { }
        syncDiagBtn(); drawDiag();
    });
    syncDiagBtn();
    drawDiag();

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


    // ------------------------------------------------------- pan capture guard
    // An Android WebView starts its own pan as soon as a thumb moves and sends
    // touchcancel to the page, which kills the drag: the legs still work because
    // the stick is short, the camera never moves because the pan took the
    // gesture. touch-action:none alone is not always enough there, so the layer
    // also refuses the default on the way in and on every move. Interactive
    // elements are left alone so their taps still become clicks.
    // The settings screen has to be exempt as a whole. Its switches are plain divs,
    // so the blanket touchstart blocker cancelled the tap before the browser could
    // turn it into a click: every switch in SET was dead on a real phone while a
    // synthetic click in a test still worked. Sliders are inputs and were fine.
    // TEXTAREA AND CONTENTEDITABLE ARE TEXT FIELDS TOO. The ONLINE panel's invite and code
    // fields are <textarea>, and this list only exempted <input> - so the layer's blanket
    // touchstart blocker cancelled the touch before the field could take focus, and he could
    // not type or paste into them at all. Anything a keyboard can write into is exempt now.
    const interactive = (el) => !!(el && el.closest && el.closest('#dust-settings, #dust-online, button, input, textarea, select, [contenteditable], [data-label], #view-toggle, #touch-toggle, #dust-gear'));
    const blockStart = (e) => { if (interactive(e.target)) return; if (e.cancelable) e.preventDefault(); };
    // the move blocker needs the same exemption as the start blocker: a tap with a
    // pixel of jitter fires touchmove, and cancelling that kills the click too
    const blockMove = (e) => { if (interactive(e.target)) return; if (e.cancelable) e.preventDefault(); };
    document.addEventListener('touchstart', blockStart, { passive: false, capture: true });
    document.addEventListener('touchmove', blockMove, { passive: false, capture: true });
    document.addEventListener('gesturestart', blockMove, { passive: false });

    layout();
    const relayout = () => { if (!saved.pos) layout(); };
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', () => setTimeout(relayout, 250));

    // the settings screen pushes its values in through this
    root.applySettings = (s) => {
        if (!s) return;
        sizeScale = (s.btnSize || 100) / 100;
        lookSens = 0.0032 * ((s.sens || 100) / 100);
        if (mv) mv.adsSensMul = (s.adsSens || 125) / 100;
        // the LAYOUT slider is the only writer of this value, so the stored one wins
        // over whatever the settings draft carries
        const dim = Math.max(0.2, Math.min(1, (gread().btnOpacity !== undefined ? Number(gread().btnOpacity) : storedOpacity) / 100));
        opacity = dim;
        const discs = [fire, aim, jump, stanceBtn, reloadBtn, view, turnL, turnR, grenade];
        if (padEl) discs.push(padEl);
        if (typeof gear !== 'undefined' && gear) discs.push(gear);
        discs.forEach((d) => { if (d) d.style.opacity = dim; });
        arrowsOn = !!s.arrows;
        turnL.style.display = s.arrows ? '' : 'none';
        turnR.style.display = s.arrows ? '' : 'none';
        if (padEl) padEl.style.display = s.pad ? '' : 'none';
        layout();
    };

    mv.touchMode = true;
    // the gate clearing in core calls this: nothing may stay held across a pause
    root.releaseAll = () => {
        padStop();
        stopTurn();
        if (wp.setFiring) wp.setFiring(false);
        if (mv.setTouchMove) mv.setTouchMove(0, 0, 0);
    };

    root.removeLayer = () => {
        document.removeEventListener('touchstart', blockStart, { capture: true });
        document.removeEventListener('touchmove', blockMove, { capture: true });
        document.removeEventListener('gesturestart', blockMove);
        stopTurn(); padStop();
        clearInterval(stanceTimer);
        [window, surface].forEach((target) => {
            target.removeEventListener('pointerdown', onPointerDown, { capture: true });
            target.removeEventListener('pointermove', onPointerMove, { capture: true });
            target.removeEventListener('pointerup', onPointerUp, { capture: true });
            target.removeEventListener('pointercancel', onPointerUp, { capture: true });
            target.removeEventListener('touchstart', onTouchStart, { capture: true });
            target.removeEventListener('touchmove', onTouchMove, { capture: true });
            target.removeEventListener('touchend', onTouchEnd, { capture: true });
            target.removeEventListener('touchcancel', onTouchEnd, { capture: true });
        });
        root.remove();
        mv.touchMode = false;
        mv.setTouchMove(0, 0, 0);
        mv.ads = false;
        if (wp.setFiring) wp.setFiring(false);
    };
    // THE LAYER MUST BE RE-LAID-OUT WHEN THE STAGE TURNS. The discs are placed from the
    // stage size, and a quarter turn swaps width and height; without this the corner discs
    // kept their landscape offsets and one of them (VIEW) ended up off the glass entirely.
    root.relayout = () => { try { layout(); } catch (e) { } };
    return root;
}
