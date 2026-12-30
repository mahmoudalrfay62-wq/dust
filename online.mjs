import { Net } from './net.mjs?v519';
import { Rooms } from './rooms.mjs?v528';

// The ONLINE panel: host or join, manual signalling, and a state line the player
// can act on. Built to the same shape as the settings panel so it does not look
// like a second program bolted onto the first.

const CSS = `
  /* THE PANEL MUST FIT THE PHONE IT IS OPENED ON. It was a fixed-height block of 711 px of
     content inside a 360 px screen with overflow visible, so PASTE THE REPLY CODE, CONNECT,
     MIC, MUTE THEM, RETRY and CLOSE all sat below the bottom edge with no way to reach them -
     and CLOSE is the one a player needs to get back out. It is a column now: the head and the
     tabs stay put, the body scrolls inside itself, and CLOSE lives in the head where a thumb
     can always hit it without scrolling anything. */
  #dust-online { position: fixed; inset: 0; z-index: 170; display: none; background: #070a0f; box-shadow: 0 0 0 100vmax #070a0f; color: #dfe9f3;
    font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; padding: 8px 12px 0; box-sizing: border-box;
    flex-direction: column; overflow: hidden; }
  #dust-online .head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; flex: 0 0 auto; }
  #dust-online .head b { font-size: 13px; letter-spacing: .22em; color: #f2f7fc; }
  #dust-online .tabs { display: flex; gap: 6px; margin-bottom: 8px; flex: 0 0 auto; }
  #dust-online .tab { padding: 7px 16px; border: 1px solid rgba(200,216,232,.18); border-radius: 4px; cursor: pointer;
    letter-spacing: .16em; color: #9fb6c9; background: rgba(255,255,255,.03); }
  #dust-online .tab.on { color: #fff; border-color: #ff8a3d; background: rgba(255,138,61,.14); }
  #dust-online .body { max-width: 640px; width: 100%; flex: 1 1 auto; min-height: 0; overflow-y: auto;
    overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding-bottom: 14px; }
  #dust-online .head .sub { font-size: 9px; letter-spacing: .18em; color: #7f97ab; white-space: nowrap;
    overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  #dust-online .head .btn { margin-left: auto; flex: 0 0 auto; min-height: 40px; padding: 8px 20px; }
  #dust-online label { display: block; font-size: 10px; letter-spacing: .16em; color: #8fa6ba; margin: 8px 0 4px; }
  #dust-online input, #dust-online textarea { width: 100%; box-sizing: border-box; background: rgba(255,255,255,.06);
    border: 1px solid rgba(200,216,232,.16); border-radius: 4px; color: #eaf3fa; padding: 8px 9px;
    font: 12px/1.4 ui-monospace, monospace; }
  #dust-online textarea { height: 58px; resize: none; word-break: break-all; }
  #dust-online .row { display: flex; gap: 8px; align-items: center; margin-top: 10px; flex-wrap: wrap; }
  #dust-online .btn { padding: 8px 18px; border-radius: 4px; font: 700 11px ui-monospace, monospace; letter-spacing: .16em;
    border: 1px solid rgba(200,216,232,.2); background: rgba(255,255,255,.06); color: #e7eef7; cursor: pointer; }
  #dust-online .btn.primary { background: #ff8a3d; color: #16100b; border-color: #ff8a3d; }
  #dust-online .btn[disabled] { opacity: .45; cursor: default; }
  #dust-online .state { margin-top: 14px; padding: 9px 11px; border-radius: 4px; border: 1px solid rgba(200,216,232,.14);
    background: rgba(255,255,255,.04); font-size: 12px; }
  #dust-online .state.ok { border-color: rgba(87,208,122,.55); color: #b8f0c8; }
  #dust-online .state.bad { border-color: rgba(255,120,90,.6); color: #ffc3b4; }
  #dust-online .hint { color: #8fa6ba; font-size: 11px; margin-top: 8px; }
  #dust-online .mic { margin-top: 12px; }
`;

export function initOnline(game) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const el = document.createElement('div');
    el.id = 'dust-online';
    el.innerHTML = `
      <div class="head"><b>ONLINE</b><span class="sub">PEER TO PEER · NO SERVERS</span><button class="btn" id="on-close-top">CLOSE</button></div>
      <div class="tabs">
        <div class="tab on" id="on-host-tab">HOST</div>
        <div class="tab" id="on-join-tab">JOIN</div>
      </div>
      <div class="body">
        <div id="on-rooms">
          <div class="row" style="margin-top:4px">
            <button class="btn primary" id="on-create">CREATE ROOM</button>
            <button class="btn" id="on-joinroom-tab">JOIN ROOM</button>
          </div>
          <div id="on-created" style="display:none">
            <label>GIVE THESE SIX DIGITS TO YOUR FRIEND</label>
            <div id="on-digits" style="font:700 46px/1.1 ui-monospace,monospace;letter-spacing:.16em;color:#ffb066;margin:6px 0 2px">------</div>
            <div class="row"><button class="btn" id="on-copy-digits">COPY THE DIGITS</button></div>
            <div class="hint" id="on-wait">waiting for your friend to type them in</div>
          </div>
          <div id="on-joining" style="display:none">
            <label>TYPE YOUR FRIEND'S SIX DIGITS</label>
            <input id="on-room" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="123456"
                   style="font:700 34px/1.2 ui-monospace,monospace;letter-spacing:.22em;text-align:center">
            <div class="row"><button class="btn primary" id="on-join-room">JOIN</button></div>
          </div>
        </div>
        <div id="on-old" style="display:none">
          <label>THE LONG WAY, IF THE ROOM DOES NOT ANSWER</label>
          <div class="row"><button class="btn" id="on-old-host">HOST WITH A LINK</button><button class="btn" id="on-old-join">JOIN WITH A LINK</button></div>
          <div id="on-old-body" style="display:none">
            <label>YOUR NAME</label>
            <input id="on-host-name" value="player 1" maxlength="16">
            <div class="row"><button class="btn primary" id="on-make">CREATE INVITE</button></div>
            <label>SEND THIS LINK TO YOUR FRIEND</label>
            <textarea id="on-link" readonly placeholder="the invite appears here"></textarea>
            <div class="row"><button class="btn" id="on-copy-link">COPY LINK</button></div>
            <label>PASTE THE REPLY CODE THEY SEND BACK</label>
            <textarea id="on-reply" placeholder="reply code"></textarea>
            <div class="row"><button class="btn primary" id="on-accept">CONNECT</button></div>
            <label>OR PASTE THE INVITE LINK THEY SENT YOU</label>
            <textarea id="on-invite" placeholder="invite link"></textarea>
            <div class="row"><button class="btn primary" id="on-join-go">JOIN</button></div>
            <label>THEN SEND THIS CODE BACK</label>
            <textarea id="on-answer" readonly placeholder="the reply code appears here"></textarea>
            <div class="row"><button class="btn" id="on-copy-answer">COPY CODE</button></div>
          </div>
        </div>
        <div id="on-ready" style="display:none">
          <div class="row"><button class="btn primary" id="on-ready-btn" style="flex:1;min-height:56px;font-size:15px">READY</button></div>
          <div class="hint" id="on-ready-line">press READY when you are set - the match starts when you both are</div>
        </div>
        <div class="row mic"><button class="btn" id="on-mic">MIC OFF</button><button class="btn" id="on-mute">MUTE THEM</button><span class="hint" id="on-mic-why"></span></div>
        <div class="state" id="on-state">not connected</div>
        <div class="state" id="on-link-info">-</div>
        <div class="row"><button class="btn" id="on-retry">RETRY</button><button class="btn" id="on-close">CLOSE</button></div>
      </div>`;

    document.body.appendChild(el);

    const $ = (id) => el.querySelector('#' + id);
    const net = new Net();
    const rooms = new Rooms();
    window.DUST_NET = net;
    window.DUST_ROOMS = rooms;
    // whatever transport is carrying the match has to be the one the game talks to
    const useTransport = (t) => {
        window.DUST_NET = t;
        t.onData = (m) => {
            if (onReadyMsg(m)) return;                    // the ready handshake stays in the panel
            try { if (game && game._netData) game._netData(m); } catch (e) { }
        };
        paintReady();
    };

    const setState = (text, kind) => {
        const s = $('on-state');
        s.textContent = text;
        s.className = 'state' + (kind ? ' ' + kind : '');
    };
    const onTransportState = (state, reason, peer) => {
        // the game needs the same event: it is what starts the state sync
        try { if (game && game.netEvent) game.netEvent(state, reason, peer); } catch (e) { }
        if (state === 'connected') { clearTimeout(connectTimer); setState('connected to ' + (peer || 'the other phone'), 'ok'); paintReady(); }
        else if (state === 'failed' || state === 'idle') { ready.peerAsked = false; ready.started = false; window.__dustStarting = false; paintReady(); }
        else if (state === 'connecting') setState('connecting — ' + (reason || ''), '');
        else if (state === 'failed') {
            // A DEAD ROOM MUST NOT BE A DEAD END. If the room does not answer, the old
            // link/code exchange appears right here, in the same panel, without a hunt.
            setState('failed — ' + (reason || 'unknown') + '. Use the long way below, or press RETRY.', 'bad');
            const old = $('on-old'); if (old) old.style.display = '';
        }
        else setState('not connected', '');
    };
    net.onState = onTransportState;
    rooms.onState = onTransportState;

    // ---------------------------------------------------------------- ready and start
    // HIS OWN FLOW, because it is the clearer one: THE HOST IS THE ADMIN. The joiner presses
    // READY, which is a request and starts nothing; the host sees that his friend wants to
    // start and presses START, which begins the match for both at the same moment. The joiner
    // is never left on a dead screen - he is told he is waiting on the host by name.
    const ready = { peerAsked: false, started: false };
    const isHost = () => !!(window.DUST_NET && window.DUST_NET.role === 'host');
    const peerLabel = () => (window.DUST_NET && window.DUST_NET.peerName) || 'your friend';
    const paintReady = () => {
        const strip = $('on-ready');
        const connected = !!(window.DUST_NET && window.DUST_NET.state === 'connected');
        if (strip) strip.style.display = connected ? '' : 'none';
        const btn = $('on-ready-btn');
        const line = $('on-ready-line');
        if (!connected) return;
        if (btn) {
            btn.textContent = isHost() ? 'START' : 'READY';
            btn.className = 'btn primary';
            btn.disabled = false;
        }
        if (line) {
            if (isHost()) {
                line.textContent = ready.peerAsked
                    ? peerLabel() + ' wants to start - press START'
                    : 'waiting for ' + peerLabel() + ' to be ready';
            } else {
                line.textContent = ready.started
                    ? 'starting'
                    : 'waiting for ' + peerLabel() + ' to start the match';
            }
        }
    };
    const startBoth = () => {
        if (window.__dustStarting) return;
        window.__dustStarting = true;
        setState('starting the match', 'ok');
        setTimeout(() => {
            try { const b = document.getElementById('on-close-top'); if (b) b.click(); } catch (e) { }
            const play = document.getElementById('m-play');
            if (play) { try { play.click(); } catch (e) { } }
            else { try { const g = window.DUST && window.DUST.game; if (g && g.startMatch) g.startMatch('dm'); } catch (e) { } }
        }, 250);
    };
    const onReadyMsg = (m) => {
        if (!m) return false;
        if (m.t === 'ready') {          // the joiner asking to start
            ready.peerAsked = true;
            paintReady();
            return true;
        }
        if (m.t === 'start') {          // the host starting the match for both
            ready.started = true;
            paintReady();
            startBoth();
            return true;
        }
        return false;
    };
    const showCreated = (on) => { const e = $('on-created'); if (e) e.style.display = on ? '' : 'none'; };
    const showJoining = (on) => { const e = $('on-joining'); if (e) e.style.display = on ? '' : 'none'; };
    const showOld = (on) => { const e = $('on-old'); if (e) e.style.display = on ? '' : 'none'; const b = $('on-old-body'); if (b && on) b.style.display = ''; };
    // A TAP IS NOT A CLICK ON HIS PHONE. Every control in this panel listened for click only,
    // and the audit found the mic button never changed its label on a real touch while a
    // synthetic click worked. One helper binds both, with the synthesised click that follows a
    // touch swallowed so one press is one action.
    const tap = (el, fn) => {
        if (!el) return;
        let lastTouch = 0;
        el.addEventListener('touchend', (e) => { e.stopPropagation(); e.preventDefault(); lastTouch = performance.now(); fn(e); }, { passive: false });
        el.addEventListener('click', (e) => { if (performance.now() - lastTouch < 500) return; e.stopPropagation(); fn(e); });
    };
    // CREATE ROOM: make the number, register it, show it big
    tap($('on-create'), async (e) => {
        ack(e.currentTarget, 'OPENING…', 'CREATE ROOM');
        showJoining(false); showCreated(true); showOld(false);
        const digits = Rooms.six();
        const el = $('on-digits'); if (el) el.textContent = digits;
        useTransport(rooms);
        rooms._name = (($('on-host-name') && $('on-host-name').value) || 'player 1');
        try {
            await rooms.hostRoom(digits, rooms._name);
            setState('room ' + digits + ' is open — send those six digits to your friend', 'ok');
            const w = $('on-wait'); if (w) w.style.display = '';
        } catch (err) {
            setState('failed — ' + (err.message || 'the room service did not answer') + '. Use the long way below, or press RETRY.', 'bad');
            showOld(true);
        }
    });
    tap($('on-copy-digits'), async (e) => {
        const el = $('on-digits'); const v = el ? el.textContent.trim() : '';
        if (!v || v === '------') { ack(e.currentTarget, 'NOTHING YET'); return; }
        try { await navigator.clipboard.writeText(v); ack(e.currentTarget, 'COPIED', 'COPY THE DIGITS'); }
        catch (err) { ack(e.currentTarget, 'SELECT THE DIGITS AND COPY', 'COPY THE DIGITS'); }
    });
    // JOIN ROOM: one field, one button
    tap($('on-joinroom-tab'), () => { showCreated(false); showJoining(true); showOld(false); const f = $('on-room'); if (f) setTimeout(() => { try { f.focus(); } catch (e) { } }, 60); });
    tap($('on-join-room'), async (e) => {
        const f = $('on-room'); const v = f ? String(f.value || '').replace(/\D/g, '').slice(0, 6) : '';
        if (v.length !== 6) { setState('the room number is six digits', 'bad'); return; }
        ack(e.currentTarget, 'JOINING…', 'JOIN');
        useTransport(rooms);
        rooms._name = (($('on-join-name') && $('on-join-name').value) || 'player 2');
        try { await rooms.joinRoom(v, rooms._name); }
        catch (err) { setState('failed — ' + (err.message || 'no answer') + '. Use the long way below, or press RETRY.', 'bad'); showOld(true); }
    });
    tap($('on-ready-btn'), () => {
        const t = window.DUST_NET;
        if (isHost()) {
            // the admin starts it, for both
            try { if (t && t.send) t.send({ t: 'start' }); } catch (e) { }
            startBoth();
        } else {
            // the joiner asks; the host decides
            ready.started = false;
            try { if (t && t.send) t.send({ t: 'ready' }); } catch (e) { }
            paintReady();
        }
    });
    tap($('on-old-host'), () => { showOld(true); });
    tap($('on-old-join'), () => { showOld(true); });

    // NOTHING MAY FAIL SILENTLY. A request that never answers used to leave WORKING…
    // on the button until it quietly reset itself, with no code, no error and no log:
    // from the player's seat the invite simply did not happen. Every async control now
    // has a clock on it and says what happened.
    const withTimeout = (promise, ms, what) => Promise.race([
        promise,
        new Promise((_, rej) => setTimeout(() => rej(new Error('no answer from the relay after ' + Math.round(ms / 1000) + ' s (' + what + ')')), ms))
    ]);
    tap($('on-make'), async (e) => {
        ack(e.currentTarget, 'WORKING…', 'CREATE INVITE');
        setState('gathering the invite…');
        clearTimeout(connectTimer);
        try {
            const link = await withTimeout(net.host($('on-host-name').value.trim() || 'player 1'), 8000, 'create invite');
            if (!link) { setState('the relay returned no link — invites are not available yet', 'bad'); return; }
            $('on-link').value = link;
            // say how many network paths the link carries: a code with none cannot connect and
            // must never read as "ready"
            setState('invite ready — ' + (net.offerCand || 0) + ' network path' + ((net.offerCand === 1) ? '' : 's')
                + ' in the link. Send it, then paste their reply code below');
        } catch (e) { setState('failed — ' + (e.message || 'could not make an invite') + '. Press RETRY.', 'bad'); }
    });
    tap($('on-accept'), async (e) => {
        ack(e.currentTarget, 'CONNECTING…', 'CONNECT');
        armTimeout(12000);
        try { await withTimeout(net.acceptAnswer($('on-reply').value), 8000, 'connect'); setState('connecting…'); }
        catch (e) { setState('failed — ' + (e.message || 'bad reply code') + '. Press RETRY.', 'bad'); }
    });
    tap($('on-join-go'), async (e) => {
        ack(e.currentTarget, 'WORKING…', 'JOIN');
        setState('answering the invite…');
        armTimeout(60000);
        try {
            const code = await withTimeout(net.join($('on-invite').value, $('on-join-name').value.trim() || 'player 2'), 8000, 'join');
            if (!code) { setState('the relay returned no reply code — joining is not available yet', 'bad'); return; }
            $('on-answer').value = code;
            setState('reply ready — ' + (net.answerCand || 0) + ' network path' + ((net.answerCand === 1) ? '' : 's')
                + ' in the code. Send it back to the host');
        } catch (e) { setState('failed — ' + (e.message || 'could not read that invite') + '. Press RETRY.', 'bad'); }
    });
    // A PRESS ALWAYS ANSWERS. A button that silently does nothing is the fault, not a
    // button that says it cannot do the thing yet.
    const ack = (btn, text, back) => {
        if (!btn) return;
        const was = btn.textContent;
        btn.textContent = text;
        setTimeout(() => { btn.textContent = back || was; }, 1600);
    };
    const copy = async (id, btn) => {
        const v = $(id).value;
        if (!v) { ack(btn, 'NOTHING TO COPY YET'); return; }
        try { await navigator.clipboard.writeText(v); btn.textContent = 'COPIED'; }
        catch (e) { $(id).select(); btn.textContent = 'SELECTED — COPY IT'; }
        setTimeout(() => { btn.textContent = btn.id === 'on-copy-link' ? 'COPY LINK' : 'COPY CODE'; }, 1600);
    };
    tap($('on-copy-link'), (e) => copy('on-link', e.currentTarget));
    tap($('on-copy-answer'), (e) => copy('on-answer', e.currentTarget));

    // the mic says why it is off rather than disappearing
    const micBtn = $('on-mic');
    const why = $('on-mic-why');
    if (!Net.micAvailable()) {
        micBtn.disabled = true;
        // the label has to say what it is, not sit there reading MIC OFF as if it worked
        micBtn.textContent = 'MIC NOT AVAILABLE';
        why.textContent = 'this browser will not give a web page the microphone — the game plays fine without voice';
    } else {
        tap(micBtn, async () => {
            try {
                const on = !net.micOn;
                await net.mic(on);
                micBtn.textContent = on ? 'MIC ON' : 'MIC OFF';
                why.textContent = on ? 'your mic is going to the other phone' : '';
            } catch (e) { why.textContent = e.message || 'the microphone was refused'; }
        });
    }

    // who is host, and the round trip, because those are the two things anyone
    // asks about when a match feels wrong
    setInterval(() => {
        const info = $('on-link-info');
        if (!info) return;
        if (net.state !== 'connected') { info.textContent = '—'; return; }
        const rtt = (game && game._netRtt != null) ? (game._netRtt + ' ms round trip') : 'measuring…';
        const role = net.role === 'host' ? 'you are HOST (this phone owns the bots and the health)' : 'you are GUEST (the host owns the bots and the health)';
        info.textContent = role + ' · ' + rtt;
    }, 500);

    // and the other phone, muted at our end
    let muted = false;
    tap($('on-mute'), () => {
        muted = !muted;
        $('on-mute').textContent = muted ? 'THEM MUTED' : 'MUTE THEM';
        try { if (game && game.setPeerMuted) game.setPeerMuted(muted); } catch (e) { }
    });

    tap($('on-retry'), (e) => {
        ack(e.currentTarget, 'CLOSING…', 'RETRY');
        setState('closing the connection…', '');
        try { net.close(); } catch (err) { }
        setState('not connected', '');
    });
    const close = () => { el.style.display = 'none'; if (game) game._menuOpen = false; if (game && game.setPaused) { try { game.setPaused(false); } catch (e) { } } };
    tap($('on-close'), close);
    // the one in the head, which is the only one reachable without scrolling on a phone
    tap($('on-close-top'), close);
    const open = () => {
        el.style.display = 'flex';
        if (game) game._menuOpen = true;
        if (game && game.setPaused) { try { game.setPaused(true); } catch (e) { } }
    };
    window.DUST_ONLINE = { open, close, net, rooms };

    // an invite link opens straight into the join tab with the link already in place
    try {
        const h = location.hash || '';
        if (h.indexOf('#dustjoin=') === 0) {
            // an old invite link still works: it opens the long way with the link already in it
            showCreated(false); showJoining(false); showOld(true);
            $('on-invite').value = location.href;
            open();
            setState('invite loaded — press JOIN, then send the code back');
        }
    } catch (e) { }

    return { open, close, net, rooms };
}
