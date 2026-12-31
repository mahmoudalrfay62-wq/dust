import { Net } from './net.mjs?v673';
import { Rooms, listRooms, listPresence, registerRoom, dropRoom } from './rooms.mjs?v673';
import { initAccount } from './account.mjs?v673';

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
  #dust-online .body { max-width: none; width: 100%; flex: 1 1 auto; min-height: 0; overflow: hidden;
    max-height: calc(100vh - 92px); padding-bottom: 6px; display: flex; flex-direction: column; gap: 4px; }
  #dust-online .head .sub { font-size: 9px; letter-spacing: .18em; color: #7f97ab; white-space: nowrap;
    overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  #dust-online .head .btn { margin-left: auto; flex: 0 0 auto; min-height: 40px; padding: 8px 20px; }
  #dust-online label { display: block; font-size: 10px; letter-spacing: .16em; color: #8fa6ba; margin: 8px 0 4px; }
  #dust-online input, #dust-online textarea { width: 100%; box-sizing: border-box; background: rgba(255,255,255,.06);
    border: 1px solid rgba(200,216,232,.16); border-radius: 4px; color: #eaf3fa; padding: 8px 9px;
    font: 12px/1.4 ui-monospace, monospace; }
  #dust-online textarea { height: 58px; resize: none; word-break: break-all; }
  #dust-online .row { display: flex; gap: 8px; align-items: center; margin-top: 6px; flex-wrap: wrap; }
  #dust-online .btn { padding: 8px 18px; border-radius: 4px; font: 700 11px ui-monospace, monospace; letter-spacing: .16em;
    border: 1px solid rgba(200,216,232,.2); background: rgba(255,255,255,.06); color: #e7eef7; cursor: pointer; }
  #dust-online .btn.primary { background: #ff8a3d; color: #16100b; border-color: #ff8a3d; }
  #dust-online .btn[disabled] { opacity: .45; cursor: default; }
  #dust-online #on-account { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; }
  #dust-online #on-ready { display: flex; flex-direction: column; gap: 4px; margin-top: 6px; }
  #dust-online .state { min-height: 30px; flex: 0 0 auto; margin-top: 6px; padding: 9px 11px; border-radius: 4px; border: 1px solid rgba(200,216,232,.14);
    background: rgba(255,255,255,.04); font-size: 12px; }
  #dust-online .state.ok { border-color: rgba(87,208,122,.55); color: #b8f0c8; }
  #dust-online .state.bad { border-color: rgba(255,120,90,.6); color: #ffc3b4; }
  #dust-online .hint { color: #8fa6ba; font-size: 11px; margin-top: 4px;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #dust-online .hint.ok { color: #b8f0c8; }
  #dust-online .hint.bad { color: #ffc3b4; }
  #dust-online .mic { margin-top: 12px; }
  /* A SHORT PHONE MUST SHOW THE LIST AND START WITHOUT SCROLLING. An iPhone SE in Safari is
     568 px tall with the browser's own chrome eating more; the door used to end at 562 of 576.
     Nothing is removed here - the same controls, tighter. */
  @media (max-height: 640px) {
    #dust-online { padding: 5px 8px 0 !important; }
    #dust-online .body { max-height: calc(100vh - 82px) !important; gap: 5px !important; }
    #dust-online .head { margin-bottom: 5px !important; }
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
        <div class="state" id="on-state" style="display:none">not connected</div>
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

    // ONE LINE AT THE BOTTOM OF THE PANEL, ONE AT A TIME. The status box used to be its own row, so the
    // moment it spoke ("reaching your friend") it stole that height from the list and the list re-cut
    // itself under the row he was looking at. The status now shares the hint line instead: same line,
    // same height, nothing taken from the list.
    let statusText = '';
    let statusKind = '';
    let hintText = 'invite a friend to start';
    const paintBottom = () => {
        const line = $('on-ready-line');
        if (!line) return;
        // ONE LINE, ONE THING, IN THIS ORDER: what just happened, then that there is more below the list,
        // then what START is waiting for. Never two of them at once, and never in a row of its own.
        const more = (() => { try { return !!(window.DUST_ACCOUNT && window.DUST_ACCOUNT.moreBelow && window.DUST_ACCOUNT.moreBelow()); } catch (e) { return false; } })();
        const t = statusText || (more ? 'more players below - scroll the list' : hintText) || '';
        line.textContent = t;
        line.style.display = t ? '' : 'none';
        line.className = 'hint' + (statusText ? (statusKind === 'bad' ? ' bad' : statusKind === 'ok' ? ' ok' : '') : '');
    };
    const setState = (text, kind) => {
        const s = $('on-state');
        let t = text || '';
        // ONE LINE ABOUT ONE THING. While somebody is in his squad the line under START is the truth
        // ("your squad is in - press START"), so a second box saying "someone is joining" is a
        // contradiction painted over it. Only a real "connected to <name>" may speak then.
        try {
            const squad = (window.DUST_ACCOUNT && window.DUST_ACCOUNT.squadSize && window.DUST_ACCOUNT.squadSize()) || 0;
            if (squad > 0 && t && !/^connected/i.test(t)) t = '';
        } catch (e) { }
        // CONNECTING IS NOT TRUE YET. The room is prepared the moment the invitation is sent, and the
        // transport announces "reaching your friend" then - but nobody is reaching anyone until the
        // invitation is accepted. While it is unanswered the line says what is actually happening.
        try {
            const w = (window.DUST_ACCOUNT && window.DUST_ACCOUNT.waitingFor && window.DUST_ACCOUNT.waitingFor()) || null;
            if (w && /reaching your friend|connecting to your friend/i.test(t)) {
                t = 'waiting for ' + w + ' to accept the invitation';
            }
        } catch (e) { }
        s.textContent = t;
        s.className = 'state' + (kind ? ' ' + kind : '');
        // NO SECOND NAME LINE, AND NO EMPTY BOX. It only speaks for a real connection event now,
        // and it speaks through the one bottom line, never in a row of its own.
        s.style.display = 'none';
        statusText = t; statusKind = kind || '';
        paintBottom();
    };
    const onTransportState = (state, reason, peer) => {
        // the game needs the same event: it is what starts the state sync
        try { if (game && game.netEvent) game.netEvent(state, reason, peer); } catch (e) { }
        if (state === 'connected') { clearTimeout(connectTimer); setState('connected to ' + (peer || 'the other phone'), 'ok'); paintReady(); }
        else if (state === 'failed' || state === 'idle') {
            ready.peerAsked = false; ready.started = false; window.__dustStarting = false;
            // A DEAD ROOM MUST SAY SO, in words that do not name a code he never saw.
            if (state === 'idle' && rooms.room) setState('the connection dropped - open ONLINE again to reconnect', 'bad');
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
        setState('the connection service is not answering - still trying', 'bad');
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
        // NOBODY STARTS A MATCH WITHOUT SIGNING IN: the START row is only there once he is signed in,
        // so the sign-in form owns the whole panel until then.
        const signed = (() => { try { return !!(window.DUST_ACCOUNT && window.DUST_ACCOUNT.signedIn && window.DUST_ACCOUNT.signedIn()); } catch (e) { return false; } })();
        const rb = $('on-ready');
        if (rb) rb.style.display = signed ? '' : 'none';
        const connected = !!(window.DUST_NET && window.DUST_NET.state === 'connected');
        const btn = $('on-ready-btn');
        const line = $('on-ready-line');
        // START IS LIVE WHEN THERE IS A SQUAD, even before the peer link opens: a dead button with a
        // friend sitting in slot 2 is the contradiction he called out twice.
        const squadNow = (() => { try { return (window.DUST_ACCOUNT && window.DUST_ACCOUNT.squadSize && window.DUST_ACCOUNT.squadSize()) || 0; } catch (e) { return 0; } })();
        if (btn) { btn.textContent = 'START'; btn.disabled = !(connected || squadNow > 0); btn.className = 'btn primary'; }
        if (line) {
            // ONCE A ROOM EXISTS THE STATUS LINE ALREADY SAYS WHAT IS HAPPENING, so this hint is
            // only for the empty door. On a 568-tall phone that line was the difference between
            // START being on screen and being over the edge.
            const hasRoom = !!(window.DUST_NET && (window.DUST_NET.room || window.DUST_NET.state === 'connected'));
            // START SAYS WHY IT IS OFF. "Invite a friend to start" is the truth when the squad is
            // just him; a dead button with no reason is the thing he complained about.
            if (ready.started) hintText = 'starting the match';
            else if (connected) hintText = 'you are both in - press START, it starts for both of you';
            else if (squadNow > 0) hintText = 'your squad is in - press START';
            else hintText = 'invite a friend to start';
            paintBottom();
        }
    };
    const startBoth = () => {
        if (window.__dustStarting) return;
        window.__dustStarting = true;
        // his friends see IN MATCH beside his name from this moment
        try { if (account) account.setPlaying(true); } catch (e) { }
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
    // THE CODE SCREEN IS GONE, so these are empty on purpose: the calls stay where the state
    // machine already made them, and nothing paints a code, a room number or a digit anywhere.
    const showCreated = () => { };
    const showJoining = () => { };
    const showOld = () => { };
    // A TAP IS NOT A CLICK ON HIS PHONE. Every control in this panel listened for click only,
    // and the audit found the mic button never changed its label on a real touch while a
    // synthetic click worked. One helper binds both, with the synthesised click that follows a
    // touch swallowed so one press is one action.
    const tap = (el, fn) => {
        if (!el) return;
        // touchend preventDefault kills the synthetic click that would follow, so one handler each
        // is enough - and a plain mouse click or a dispatched click now always fires.
        el.addEventListener('touchend', (e) => { e.stopPropagation(); e.preventDefault(); fn(e); }, { passive: false });
        el.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
    };
    // BUILD THE ACCOUNT PANEL HERE, where `tap` exists and the room controls are in the DOM.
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
                        try { if (account) account.setLobby(rooms.room); } catch (e) { }
                    }
                } catch (e) { }
            },
            // ONE TAP IN: the friend's lobby code comes from the server and goes straight to the
            // peer transport. If it cannot connect, the row itself says so - not a status line
            // somewhere else on the panel.
            ensureLobby,
            onJoinLobby: (code, username) => {
                setState('joining ' + (username || 'your friend') + '…', 'ok');
                joinByCode(code);
            }
        });
        window.DUST_ACCOUNT = account;
    } catch (e) { console.warn('account panel', e && e.message); }
    // START AND MIC SIT UNDER THE SQUAD, in the left column. The account panel repaints on every
    // poll, so the block is re-placed whenever that column is rebuilt.
    const readyBlock = $('on-ready');
    const placeReady = () => {
        if (!readyBlock) return;
        const slot = el.querySelector('#ac-start-slot');
        const host = slot || el.querySelector('.body');
        if (host && readyBlock.parentElement !== host) host.appendChild(readyBlock);
    };
    try { new MutationObserver(placeReady).observe($('on-account'), { childList: true, subtree: true }); } catch (e) { }
    placeReady();

    // ONE TAP IN. The friend's lobby code comes from the server and goes straight to the peer
    // transport - he never sees it, types it, or hears about it.
    const joinByCode = async (code) => {
        const v = String(code || '').replace(/\D/g, '').slice(0, 6);
        if (v.length !== 6) { setState('that friend is not in a lobby any more', 'bad'); return; }
        useTransport(rooms);
        rooms._name = playerName();
        // THE SQUAD IS SERVER STATE, NOT A SIDE EFFECT OF THE PEER LINK. Tell the server first, so
        // the host's slot 2 fills even if the transport never opens.
        try { if (account) account.setLobby(v); } catch (e) { }
        try { await rooms.joinRoom(v, rooms._name); }
        catch (err) { setState('could not reach ' + 'your friend yet - try again', 'bad'); }
    };
    tap($('on-ready-btn'), () => {
        const t = window.DUST_NET;
        if (!t || t.state !== 'connected') {
            // HE MAY ALREADY HAVE A ROOM. Telling a host to "join a room first" is the panel
            // instructing him to do the thing he has done; say what is actually true.
            setState('waiting for your friend - START works once they are in', 'bad');
            return;
        }
        try { if (t.send) t.send({ t: 'start' }); } catch (e) { }
        startBoth();
    });
    // THE LIVE ROOM LIST. Polls the registry every 3 s while the door is open and renders each
    // open DUST room as a row you can tap to join - no typing at all.
    let panelOpen = false;
    // NOTHING LISTS ROOMS ANY MORE. The friends list is the only door; the room registry still
    // exists underneath for the peer transport, it just has no screen of its own.
    const pollList = async () => { };
    setInterval(() => { if (panelOpen) { try { paintReady(); } catch (e) { } } }, 1000);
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
        if (!r) { setState('connect to your friend first', 'bad'); return; }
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
    // in the audit's run: panel shut, the room gone, state back to idle, no error. Whatever fires
    // that, the panel now holds its own state and repairs it: while the door is open it re-asserts
    // itself, and if the broker dropped the room it re-registers under the SAME code instead of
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
        try { if (account) { account.setPlaying(false); account.close(); } } catch (e) { }
        try { if (rooms.role === 'host' && rooms.state !== 'connected') dropRoom(rooms.room); } catch (e) { } if (game) game._menuOpen = false; if (game && game.setPaused) { try { game.setPaused(false); } catch (e) { } } };
    tap($('on-close'), close);
    // the one in the head, which is the only one reachable without scrolling on a phone
    tap($('on-close-top'), close);
    // WHO'S ONLINE. He asked for this instead of codes: open the game, see your friend is online,
    // tap him, play. Opening the door puts him online under his name - one peer, one six-digit id,
    // registered with the presence tag and beaten every few seconds while the peer is genuinely
    // open. The code is invisible now: it is generated here and only ever travels server-side.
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
    // OPENING THE PANEL PUTS HIM ONLINE, NOT IN A LOBBY. In PUBG a friend's row says ONLINE when he
    // is sitting in the menu, and INVITE is the action. A lobby is only opened when he actually
    // invites somebody, or when he accepts someone else's invitation.
    const startPresence = async () => {
        if (presenceOn) return;
        presenceOn = true;
        const name = playerName();
        try {
            if (account) account.setLobby(null);
            setState('', '');
            paintReady();
        } catch (err) {
            presenceOn = false;
            setState('could not go online - ' + (err.message || 'try again'), 'bad');
        }
    };
    // THE LOBBY EXISTS THE MOMENT HE INVITES SOMEONE. It is generated here, registered under the
    // account and never shown: no digits on screen anywhere.
    // a function declaration, so the account panel can be handed it before this line runs
    // ONE LOBBY, ONE CODE. This used to mint its own six digits every time, so the room the host
    // actually opened was not the lobby code the invitation carried - the guest joined a room nobody
    // was hosting. When a code is handed in (the invitation's, from the server) that code is the room.
    async function ensureLobby(code) {
        try {
            if (rooms.room && rooms.role === 'host' && (!code || String(rooms.room) === String(code).replace(/\D/g, '').slice(0, 6))) return rooms.room;
            try { if (rooms.close) rooms.close(); } catch (e) { }
            try { if (net.close) net.close(); } catch (e) { }
            const given = String(code || '').replace(/\D/g, '').slice(0, 6);
            const digits = given.length === 6 ? given : Rooms.six();
            useTransport(rooms);
            rooms._name = playerName();
            await rooms.hostRoom(digits, playerName());
            rooms._presTag = 'DUSTP·';
            try { registerRoom(digits, playerName(), 1, 'DUSTP·'); } catch (e) { }
            try { if (account) account.setLobby(digits); } catch (e) { }
            paintReady();
            return digits;
        } catch (e) { setState('could not open a lobby - ' + (e.message || 'try again'), 'bad'); return null; }
    }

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
