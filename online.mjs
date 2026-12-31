import { Net } from './net.mjs?v641';
import { Rooms, listRooms, listPresence, registerRoom, dropRoom } from './rooms.mjs?v641';
import { initAccount } from './account.mjs?v641';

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
  /* THE PANEL MUST FIT OR SCROLL IN LANDSCAPE. He plays in landscape, and at 844x390 the content
     ran to y=446 with nothing reachable below the fold - MIC and the status line were simply gone.
     A hard max-height on the scrolling body means it scrolls inside the viewport whatever the
     parent's transform is doing. */
  #dust-online .body { max-width: 640px; width: 100%; flex: 1 1 auto; min-height: 0; overflow-y: auto;
    max-height: calc(100vh - 104px); overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding-bottom: 14px; }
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
  /* A SHORT PHONE MUST SHOW THE LIST AND START WITHOUT SCROLLING. An iPhone SE in Safari is
     568 px tall with the browser's own chrome eating more; the door used to end at 562 of 576.
     Nothing is removed here - the same controls, tighter. */
  @media (max-height: 640px) {
    #dust-online { padding: 5px 8px 0 !important; }
    #dust-online .body { max-height: calc(100vh - 82px) !important; gap: 5px !important; }
    #dust-online .head { margin-bottom: 5px !important; }
    #dust-online #on-list { max-height: 62px !important; }
    #dust-online #on-digits { font-size: 30px !important; }
    #dust-online .btn { padding: 6px 14px !important; }
    #dust-online .state { margin-top: 8px !important; padding: 7px 9px !important; }
    #dust-online label { margin: 5px 0 3px !important; }
  }
`;

export function initOnline(game) {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const el = document.createElement('div');
    el.id = 'dust-online';
    el.innerHTML = `
      <div class="head"><b>ONLINE</b><button class="sub" id="on-name-edit" style="background:none;border:0;padding:0;color:#8fa6ba;font:700 9px ui-monospace,monospace;letter-spacing:.14em;cursor:pointer">YOU</button><button class="btn" id="on-close-top">CLOSE</button></div>
      <div id="on-namerow" style="display:none;gap:6px;align-items:center;margin-bottom:6px">
        <input id="on-name" maxlength="14" placeholder="your name" style="flex:1;font:700 14px system-ui,sans-serif;padding:6px 8px">
        <button class="btn" id="on-name-save" style="min-height:34px">SET</button>
      </div>
      <div class="body" style="display:flex;flex-direction:column;gap:6px">
        <!-- THE ACCOUNT AND FRIENDS LIST IS THE DOOR. Nothing above it, nothing beside it: his name,
             his friends with ONLINE or OFFLINE, and the ADD box. The six-digit code is still here as
             the transport fallback but it is ONE LINE that opens on a tap, because it was eating the
             bottom two thirds of the panel in landscape and he asked for it to stop being the door. -->
        <div id="on-account"></div>
        <div class="state" id="on-state" style="margin-top:2px">not connected</div>
        <button class="btn" id="on-code-toggle" style="align-self:flex-start;min-height:30px;padding:5px 12px;font-size:9px;letter-spacing:.16em;color:#9fb6c9">OR USE A CODE</button>
        <div id="on-code" style="display:none;flex-direction:column;gap:8px">
        <div id="on-list" style="display:flex;flex-direction:column;gap:4px;max-height:78px;overflow-y:auto"></div>
        <button class="btn primary" id="on-create" style="min-height:44px">CREATE ROOM</button>
        <div id="on-created" style="display:none;text-align:center">
          <div id="on-digits" style="font:700 40px/1.05 ui-monospace,monospace;letter-spacing:.14em;color:#ffb066">------</div>
          <div class="hint" id="on-wait">tap the digits to copy them · SHARE sends them to your friend</div>
          <div class="row" style="justify-content:center"><button class="btn" id="on-share" style="min-height:36px">SHARE</button></div>
        </div>
        <div style="display:flex;gap:8px;align-items:stretch">
          <input id="on-room" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="123456"
                 style="flex:1;font:700 26px/1.1 ui-monospace,monospace;letter-spacing:.18em;text-align:center;padding:6px 4px">
          <button class="btn" id="on-paste" style="min-width:74px">PASTE</button>
          <button class="btn primary" id="on-join-room" style="min-width:88px">JOIN</button>
        </div>
        </div>
        <!-- START AND MIC SHARE ONE ROW. Stacked they pushed the START button itself 30 px below the
             fold on a 844x390 landscape screen; side by side the whole door fits without scrolling. -->
        <div id="on-ready" style="display:flex;flex-direction:column;gap:4px;margin-top:2px">
          <div style="display:flex;gap:8px;align-items:stretch">
            <button class="btn primary" id="on-ready-btn" disabled style="flex:1;min-height:44px;font-size:16px;letter-spacing:.18em">START</button>
            <button class="btn" id="on-mic-door" style="min-width:104px;min-height:44px">MIC OFF</button>
          </div>
          <div class="hint" id="on-ready-line">you need a friend in the room first</div>
        </div>
        <div class="state" id="on-link-info" style="display:none">-</div>
      </div>`;


    document.body.appendChild(el);

    const $ = (id) => el.querySelector('#' + id);
    const net = new Net();
    const rooms = new Rooms();
    // THE ACCOUNT PANEL. It owns sign-up, sign-in, the friends list and the one-tap join; when a
    // friend's JOIN is tapped it hands the code to the room path below, so the transport that
    // actually carries the match is unchanged.
    let account = null;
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
    // THE CODE IS A FALLBACK, NOT THE DOOR. One line under the friends list; tapping it opens the
    // room-code block, tapping again folds it away. Signed out, it starts open, because then it is
    // the only way in.
    const setCodeOpen = (on) => {
        const c = $('on-code'), t = $('on-code-toggle');
        if (c) c.style.display = on ? 'flex' : 'none';
        if (t) t.textContent = on ? 'HIDE CODE' : 'OR USE A CODE';
    };
    const onTransportState = (state, reason, peer) => {
        // the game needs the same event: it is what starts the state sync
        try { if (game && game.netEvent) game.netEvent(state, reason, peer); } catch (e) { }
        if (state === 'connected') { clearTimeout(connectTimer); setState('connected to ' + (peer || 'the other phone'), 'ok'); paintReady(); }
        else if (state === 'failed' || state === 'idle') {
            ready.peerAsked = false; ready.started = false; window.__dustStarting = false;
            // A ROOM THAT DIES MUST SAY SO. It used to reset to "not connected" while he was still
            // reading the digits out, which looks exactly like the game rejecting his friend.
            const d = $('on-digits');
            if (d && d.textContent.trim() !== '------' && state === 'idle') {
                setState('the room closed — press CREATE ROOM to open it again', 'bad');
            }
            paintReady();
        }
        // A HEALTHY ROOM MUST NOT WEAR A "connecting —" PREFIX. The open message was painted as
        // state 'connecting', so a room that was perfectly fine read "connecting - room 262804 is
        // open". 'ok' is the state for a good message that is not a connected match.
        else if (state === 'ok') setState(reason || 'ready', 'ok');
        else if (state === 'connecting') setState('connecting — ' + (reason || ''), '');
        else if (state === 'failed') {
            // A DEAD ROOM MUST NOT BE A DEAD END. If the room does not answer, the old
            // link/code exchange appears right here, in the same panel, without a hunt.
            setState('lost the connection — ' + (reason || 'unknown') + '. Press RETRY.', 'bad');
            const old = $('on-old'); if (old) old.style.display = '';
        }
        else setState('not connected', '');
    };
    net.onState = onTransportState;
    rooms.onState = onTransportState;
    // IF THE ROOM CANNOT BE RECOVERED, TAKE IT OUT OF THE LIST. A room advertised as joinable that
    // cannot answer is what made him think his correct digits were wrong.
    // THE DIGITS ARE HIS TO KEEP. This used to drop the row and blank the code to "------" -
    // which is what he saw: he read a code out, it vanished, and his friend asked for another
    // one. Nothing here touches the code any more. The room keeps trying, and the panel says so
    // in words. Only CLOSE ends the room.
    rooms.onDown = () => {
        setState('the room service is not answering - still trying. your code ' + (rooms.room || '') + ' stays the same', 'bad');
        paintReady();
    };

    // ---------------------------------------------------------------- ready and start
    // HIS OWN FLOW, because it is the clearer one: THE HOST IS THE ADMIN. The joiner presses
    // READY, which is a request and starts nothing; the host sees that his friend wants to
    // start and presses START, which begins the match for both at the same moment. The joiner
    // is never left on a dead screen - he is told he is waiting on the host by name.
    const ready = { peerAsked: false, started: false };
    const isHost = () => !!(window.DUST_NET && window.DUST_NET.role === 'host');
    const peerLabel = () => (window.DUST_NET && window.DUST_NET.peerName) || 'your friend';
    // ONE BUTTON, ALWAYS ON SCREEN. It says START, it is greyed until two people are in, and
    // whoever presses it starts the match for both - fewer rules than host-and-joiner, which is
    // what he asked for. Before this the strip only appeared once connected, so on his phone he
    // saw no start button at all.
    const paintReady = () => {
        const connected = !!(window.DUST_NET && window.DUST_NET.state === 'connected');
        const btn = $('on-ready-btn');
        const line = $('on-ready-line');
        if (btn) { btn.textContent = 'START'; btn.disabled = !connected; btn.className = 'btn primary'; }
        if (line) {
            // ONCE A ROOM EXISTS THE STATUS LINE ALREADY SAYS WHAT IS HAPPENING, so this hint is
            // only for the empty door. On a 568-tall phone that line was the difference between
            // START being on screen and being over the edge.
            const hasRoom = !!(window.DUST_NET && (window.DUST_NET.room || window.DUST_NET.state === 'connected'));
            if (ready.started) { line.textContent = 'starting the match'; line.style.display = ''; }
            else if (connected) { line.textContent = 'you are both in - press START, it starts for both of you'; line.style.display = ''; }
            // HE HAS A ROOM AND NOBODY IN IT: say that, do not instruct him to make one.
            else if (hasRoom) { line.textContent = 'waiting for your friend - START works once they are in'; line.style.display = ''; }
            else { line.textContent = 'make a room or join one, then press START'; line.style.display = ''; }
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
    const showOld = (on) => { const e = $('on-old'); if (e) e.style.display = 'none'; };   // one screen, no second set of steps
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
    // BUILD THE ACCOUNT PANEL HERE, where `tap` exists and the room controls are in the DOM.
    tap($('on-code-toggle'), () => {
        const c = $('on-code');
        setCodeOpen(!!(c && c.style.display === 'none'));
    });
    try {
        account = initAccount({
            mount: $('on-account'),
            onSignedIn: (me) => {
                try {
                    const nm = String((me && (me.display || me.username)) || '').toUpperCase().slice(0, 14);
                    const p = document.getElementById('p-name');
                    if (p && nm) p.textContent = nm;
                    // THE STATE LINE NAMES HIM TOO. Signing in while the room was already open used to
                    // leave the device name on that line, so the panel said "player 832" for a player
                    // whose account his friend could see. Re-register the room under the account name
                    // and say it out loud.
                    if (nm && rooms && rooms.room) {
                        rooms._name = nm;
                        if (rooms.role === 'host') { try { registerRoom(rooms.room, nm, 1, 'DUSTP·'); } catch (e) { } }
                        if (rooms.state !== 'connected') setState('you are online as ' + nm, 'ok');
                    }
                    setCodeOpen(false);   // signed in: the code goes back to being a fallback
                } catch (e) { }
            },
            // ONE TAP IN: the friend's lobby code goes into the room field and the existing join
            // path runs unchanged. If it cannot connect, the row itself says so - not a status line
            // somewhere else on the panel.
            onJoinLobby: (code, username) => {
                const f = $('on-room'); if (f) f.value = String(code || '');
                const b = $('on-join-room'); if (b) { try { b.click(); } catch (e) { } }
                setState('joining ' + (username || 'your friend') + '…', 'ok');
            }
        });
        window.DUST_ACCOUNT = account;
        setCodeOpen(!(account && account.me && account.me()));
    } catch (e) { console.warn('account panel', e && e.message); }

    // CREATE ROOM: make the number, register it, show it big
    tap($('on-create'), async (e) => {
        ack(e.currentTarget, 'OPENING…', 'CREATE ROOM');
        showJoining(false); showCreated(true); showOld(false);
        try { if (rooms.close) rooms.close(); } catch (e) { }     // one panel, one room
        try { if (net.close) net.close(); } catch (e) { }
        const digits = Rooms.six();
        const el = $('on-digits'); if (el) el.textContent = digits;
        useTransport(rooms);
        rooms._name = (($('on-host-name') && $('on-host-name').value) || 'player 1');
        try {
            await rooms.hostRoom(digits, rooms._name);
            try { registerRoom(digits, rooms._name, 1); } catch (e) { }   // it shows up in everyone's list
            // TELL THE SERVER HE IS IN A LOBBY, so a friend's JOIN has a code to hand him.
            try { if (account) account.setLobby(digits); } catch (e) { }
            setState('room ' + digits + ' is open — send those six digits to your friend', 'ok');
            const w = $('on-wait'); if (w) w.style.display = '';
        } catch (err) {
            setState('the room service did not answer — ' + (err.message || 'try again') + '. Press CREATE ROOM again.', 'bad');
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
        try { await rooms.joinRoom(v, rooms._name); try { if (account) account.setLobby(v); } catch (e) { } }
        catch (err) { setState('no answer yet — ' + (err.message || 'the room may still be opening') + '. Press JOIN again.', 'bad'); }
    });
    tap($('on-ready-btn'), () => {
        const t = window.DUST_NET;
        if (!t || t.state !== 'connected') {
            // HE MAY ALREADY HAVE A ROOM. Telling a host to "join a room first" is the panel
            // instructing him to do the thing he has done; say what is actually true.
            const mine = (window.DUST_ROOMS && window.DUST_ROOMS.room) || '';
            setState(mine
                ? 'waiting for your friend to join room ' + mine + ' - START works once they are in'
                : 'make a room, or join one, then press START', 'bad');
            return;
        }
        try { if (t.send) t.send({ t: 'start' }); } catch (e) { }
        startBoth();
    });
    // THE LIVE ROOM LIST. Polls the registry every 3 s while the door is open and renders each
    // open DUST room as a row you can tap to join - no typing at all.
    let panelOpen = false;
    let listBusy = false;
    const paintList = (rooms) => {
        const box = $('on-list'); if (!box) return;
        if (rooms === null) { box.innerHTML = '<div class="hint">room list not available - type the digits below</div>'; return; }
        // NEVER TELL A HOST HE HAS NO ROOM. While he is hosting, the list may be empty of OTHER
        // rooms - that says nothing about his own, and "no open rooms yet" read to him as "you
        // have nothing to give away" while he was trying to give a number away.
        if (!rooms.length) {
            const mine = (window.DUST_ROOMS && window.DUST_ROOMS.room) || '';
            box.innerHTML = mine
                ? '<div class="hint">your room ' + mine + ' is open - waiting for your friend</div>'
                : '<div class="hint">no open rooms yet - make one below</div>';
            return;
        }
        const mine = (window.DUST_ROOMS && window.DUST_ROOMS.room) || '';
        // ONE ROW PER ROOM. The registry can hold the same room twice for a moment (a re-register
        // racing a beat), and a friend listed twice is a coin toss. Identity is the DIGITS, never
        // the name: two devices can share a default name, but never a room number.
        const seen = new Set();
        const others = rooms.filter((r) => {
            const c = String(r.code);
            if (!c || c === String(mine) || seen.has(c)) return false;
            seen.add(c);
            return true;
        });
        if (!others.length) {
            box.innerHTML = '<div class="hint">' + (mine ? 'nobody else is online yet - your room ' + mine + ' is open' : 'nobody else is online yet') + '</div>';
            return;
        }
        // THE DIGITS BELONG IN THE ROW. A name alone cannot identify a room, and two devices with
        // the same default name made two different rooms look identical.
        box.innerHTML = others.map((r) => '<button class="btn" data-join="' + r.code + '" style="display:flex;justify-content:space-between;gap:6px;min-height:40px">'
            + '<span style="font:700 12px ui-monospace,monospace;letter-spacing:.08em;opacity:.85">' + r.code + '</span>'
            + '<span style="font:700 14px system-ui,sans-serif;flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (r.name || 'player') + '</span>'
            + '<span style="opacity:.8;font:700 10px ui-monospace,monospace">JOIN</span></button>').join('');
        Array.from(box.querySelectorAll('[data-join]')).forEach((b) => {
            const go = async (e) => {
                if (e) { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }
                const code = b.getAttribute('data-join');
                // A ROW CAN VANISH UNDER HIS THUMB: someone else joined it, or the host closed it.
                // The list stays exactly as it is and the message says what happened - the screen
                // must not reset under two people tapping at once.
                b.disabled = true;
                b.style.opacity = '.5';
                const f = $('on-room'); if (f) f.value = code;
                const jb = $('on-join-room');
                // A FRIEND WHO IS MID-RECONNECT IS NOT A DEAD ROW. The socket comes back in about a
                // second; one failed dial used to end it with "no answer". Retry quietly for a few
                // seconds before saying anything.
                try { if (jb) jb.click(); } catch (err) { }
                [2500, 5000, 8000].forEach((ms) => setTimeout(() => {
                    try {
                        const r2 = window.DUST_ROOMS;
                        if (!r2 || r2.state === 'connected') return;
                        if (r2.conn && r2.conn.open) return;
                        const jb2 = $('on-join-room'); if (jb2) jb2.click();
                    } catch (e) { }
                }, ms));
                setTimeout(() => { b.disabled = false; b.style.opacity = ''; pollList(); }, 6000);
            };
            b.addEventListener('click', go);
            b.addEventListener('touchend', go, { passive: false });
        });
    };
    const pollList = async () => {
        if (listBusy || !panelOpen) return;
        listBusy = true;
        try { paintList(await listPresence()); } catch (e) { paintList(null); }
        listBusy = false;
    };
    setInterval(() => { if (panelOpen) pollList(); }, 3000);
    setInterval(() => { if (panelOpen) { try { paintReady(); } catch (e) { } } }, 1000);
    pollList();

    // ONE TAP TO COPY, ONE TAP TO PASTE, ONE TAP TO SEND. He copies the digits one-handed while
    // talking to his friend, so the whole number is the target and the copy is never silent.
    const copyChain = async (text) => {
        // clipboard API -> hidden textarea + execCommand -> select it so a long-press copy works
        try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return 'api'; } } catch (e) { }
        try {
            const ta = document.createElement('textarea');
            ta.value = text; ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-9999px;top:0';
            document.body.appendChild(ta);
            ta.select(); ta.setSelectionRange(0, text.length);
            const ok = document.execCommand && document.execCommand('copy');
            document.body.removeChild(ta);
            if (ok) return 'exec';
        } catch (e) { }
        try {
            const d = $('on-digits');
            if (d) { const r = document.createRange(); r.selectNodeContents(d); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
        } catch (e) { }
        return 'selected';
    };
    const flash = (el) => { if (!el) return; el.style.transition = 'transform .12s ease'; el.style.transform = 'scale(1.08)'; setTimeout(() => { el.style.transform = ''; }, 160); };
    tap($('on-digits'), async () => {
        const d = $('on-digits'); const v = d ? d.textContent.trim() : '';
        if (!v || v === '------') { setState('make a room first', 'bad'); return; }
        const how = await copyChain(v);
        flash(d);
        try { if (navigator.vibrate) navigator.vibrate(30); } catch (e) { }
        setState(how === 'selected' ? 'digits selected - copy them' : 'copied ' + v, 'ok');
    });
    tap($('on-paste'), async () => {
        try {
            const t = await navigator.clipboard.readText();
            const f = $('on-room');
            if (f && t) { f.value = String(t).replace(/\D/g, '').slice(0, 6); setState('pasted', 'ok'); return; }
        } catch (e) { }
        setState('long-press the box and paste', '');
        const f = $('on-room'); if (f) { try { f.focus(); } catch (e) { } }
    });
    tap($('on-share'), async () => {
        const d = $('on-digits'); const v = d ? d.textContent.trim() : '';
        if (!v || v === '------') { setState('make a room first', 'bad'); return; }
        const text = 'DUST room ' + v + ' — open ' + location.origin + location.pathname;
        try {
            if (navigator.share) { await navigator.share({ title: 'DUST', text }); return; }
        } catch (e) { }
        const how = await copyChain(v);
        flash(d);
        setState(how === 'selected' ? 'digits selected - copy them' : 'copied ' + v, 'ok');
    });

    // ONE MIC, ONE LABEL, PERMISSION ON THE TAP. The prompt has to come from this press or the
    // browser denies it silently and the mic looks broken.
    const micDoor = $('on-mic-door');
    const paintMic = () => {
        if (!micDoor) return;
        const on = !!(window.DUST_ROOMS && window.DUST_ROOMS.micOn);
        micDoor.textContent = on ? 'MIC ON ●' : 'MIC OFF';
        micDoor.style.borderColor = on ? 'rgba(87,208,122,.75)' : '';
        micDoor.style.color = on ? '#b8f0c8' : '';
    };
    tap(micDoor, async () => {
        const r = window.DUST_ROOMS;
        if (!r) { setState('join a room first', 'bad'); return; }
        try {
            await r.mic(!r.micOn);
            paintMic();
            setState(r.micOn ? 'your mic is live' : 'mic off', r.micOn ? 'ok' : '');
        } catch (e) { setState('mic: ' + (e.message || 'refused'), 'bad'); paintMic(); }
    });
    setInterval(paintMic, 1500);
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
    if (!micBtn) { /* the mic lives in the match now, not on the door */ }
    else if (!Net.micAvailable()) {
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
    // A ROOM MUST STAY OPEN WHILE THE SCREEN IS UP. It died on its own within a couple of minutes
    // in the audit's run: panel shut, digits gone, state back to idle, no error. Whatever fires
    // that, the panel now holds its own state and repairs it: while the door is open it re-asserts
    // itself, and if the broker dropped the room it re-registers the SAME six digits instead of
    // silently going back to "not connected" while he is reading them out.
    setInterval(() => {
        if (!panelOpen) return;
        try { if (el.style.display === 'none') el.style.display = 'flex'; } catch (e) { }
        // the room's own watchdog owns recovery now: it rebuilds a dead peer on the same six
        // digits and takes the room down honestly if it cannot. `peer.reconnect()` here used to
        // set "reconnecting to the room service" and then never come back.
        paintReady();
    }, 4000);
    const close = () => {
        panelOpen = false; el.style.display = 'none';
        try { if (account) account.close(); } catch (e) { }
        try { if (rooms.role === 'host' && rooms.state !== 'connected') dropRoom(rooms.room); } catch (e) { } if (game) game._menuOpen = false; if (game && game.setPaused) { try { game.setPaused(false); } catch (e) { } } };
    tap($('on-close'), close);
    // the one in the head, which is the only one reachable without scrolling on a phone
    tap($('on-close-top'), close);
    // WHO'S ONLINE. He asked for this instead of codes: open the game, see your friend is online,
    // tap him, play. Opening the door puts him online under his name - one peer, one six-digit id,
    // registered with the presence tag and beaten every few seconds while the peer is genuinely
    // open. The same digits stay on screen and still work as a code if anything goes wrong.
    const NAME_KEY = 'dust-player-name';
    const playerName = () => {
        try {
            const v = (localStorage.getItem(NAME_KEY) || '').trim();
            if (v) return v.slice(0, 14);
            // UNIQUE PER DEVICE. Two phones both defaulting to "player 832" made the list a row of
            // identical strangers, which is a coin toss rather than a friend list.
            let id = localStorage.getItem('dust-device');
            if (!id) { id = Math.random().toString(36).slice(2, 6).toUpperCase(); localStorage.setItem('dust-device', id); }
            const d = 'player ' + id;
            localStorage.setItem(NAME_KEY, d);
            return d;
        } catch (e) { return 'player ' + Math.random().toString(36).slice(2, 6).toUpperCase(); }
    };
    let presenceOn = false;
    const startPresence = async () => {
        if (presenceOn) return;
        presenceOn = true;
        const name = playerName();
        try {
            if (rooms.role === 'host' && rooms.room) { registerRoom(rooms.room, name, 1, 'DUSTP·'); return; }
            try { if (rooms.close) rooms.close(); } catch (e) { }
            try { if (net.close) net.close(); } catch (e) { }
            const digits = Rooms.six();
            const el2 = $('on-digits'); if (el2) el2.textContent = digits;
            useTransport(rooms);
            rooms._name = name;
            await rooms.hostRoom(digits, name);
            rooms._presTag = 'DUSTP·';          // so a reconnect re-registers under the same tag
            registerRoom(digits, name, 1, 'DUSTP·');
            showCreated(true); showJoining(false); showOld(false);
            // DO NOT PAINT OVER A CONNECTION THAT ALREADY LANDED. This message is written after an
            // await, so a friend who joined in the meantime had his "connected" replaced by "you
            // are online" - a healthy match reading like it never connected.
            if (rooms.state !== 'connected') {
                // DO NOT NAME A CONTROL HE CANNOT SEE. In HOST view with nobody else online there is
                // no friend row in the list, and "tap your friend in the list" pointed at nothing.
                // The words follow the list: a row to tap, or the number to send.
                const hasFriend = (() => {
                    try { const b = $('on-list'); return !!(b && b.querySelector('[data-join]')); } catch (e) { return false; }
                })();
                // SAY THE ACCOUNT NAME, NOT "player 832". Once he is signed in, the name on this
                // line is the name his friends see.
                const who = (() => { try { const a = window.DUST_ACCOUNT && window.DUST_ACCOUNT.me(); return (a && (a.display || a.username)) || name; } catch (e) { return name; } })();
                setState('you are online as ' + who + ' - '
                    + (hasFriend ? 'tap your friend in the list, or send ' + digits
                                 : 'send ' + digits + ' and they will appear here'), 'ok');
            }
            paintReady();
        } catch (err) {
            presenceOn = false;
            setState('could not go online - ' + (err.message || 'try CREATE ROOM below'), 'bad');
            showOld(true);
        }
    };

    // NAME, ONCE. It is remembered on the device and re-registered immediately, so his friend
    // sees a name he recognises instead of another "player 832".
    const nameRow = $('on-namerow'), nameInput = $('on-name'), nameSave = $('on-name-save');
    const showName = () => {
        if (!nameRow) return;
        const on = nameRow.style.display === 'none';
        nameRow.style.display = on ? 'flex' : 'none';
        if (on && nameInput) { nameInput.value = playerName(); try { nameInput.focus(); } catch (e) { } }
    };
    tap($('on-name-edit'), showName);
    const commitName = () => {
        try {
            const v = (nameInput.value || '').trim().slice(0, 14);
            if (!v) return;
            localStorage.setItem(NAME_KEY, v);
            rooms._name = v;
            if (rooms.role === 'host' && rooms.room) registerRoom(rooms.room, v, 1, 'DUSTP·');
            setState('you are online as ' + v, 'ok');
            nameRow.style.display = 'none';
            pollList();
        } catch (e) { }
    };
    tap(nameSave, commitName);
    if (nameInput) nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') commitName(); });

    const open = () => {
        panelOpen = true;
        el.style.display = 'flex';
        if (game) game._menuOpen = true;
        if (game && game.setPaused) { try { game.setPaused(true); } catch (e) { } }
        try { startPresence(); } catch (e) { }
        try { if (account) account.open(); } catch (e) { }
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
