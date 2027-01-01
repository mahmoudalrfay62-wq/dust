// ACCOUNTS, FRIENDS AND ONE-TAP JOIN for DUST.
//
// The server is the Cloudflare worker in worker/dust-api.js. This module is the only thing in the
// game that talks to it, and it owns the whole account surface: sign up, sign in, the friends list,
// adding someone by their handle, accepting them, and joining a friend's lobby.
//
// THE RULE THIS IS BUILT TO: he must never again be able to ask "did that work?". Every action
// prints the other player's NAME and leaves it on the screen - the friend appears in the list with
// ONLINE or OFFLINE beside them, and that row IS the confirmation. Nothing here fades away.

const API = 'https://dust-api.mahmoudalrfay62.workers.dev';
const TOKEN_KEY = 'dust-token';
const HEARTBEAT_MS = 20000;
const POLL_MS = 5000;

const CSS = `
    /* HIS OWN ROW IS PINNED, NOT A LIST ITEM. It must not scroll out of view or be cut by the box edge. */
    .acct .me { flex: 0 0 auto; margin-bottom: 2px; border-bottom: 1px solid rgba(200,216,232,.10); padding-bottom: 2px; }
  .acct { display: flex; flex-direction: column; gap: 8px; }
  .acct .acct-head { display: flex; align-items: baseline; gap: 8px; padding: 8px 10px; border-radius: 5px;
    background: rgba(255,138,61,.10); border: 1px solid rgba(255,138,61,.35); }
  .acct .acct-head .who { font: 800 15px ui-monospace, monospace; letter-spacing: .10em; color: #ffb37a; }
  .acct .acct-head .tag { font: 600 10px ui-monospace, monospace; letter-spacing: .16em; color: #8fa6ba; }
  .acct .acct-head .out { margin-left: auto; font: 700 10px ui-monospace, monospace; letter-spacing: .14em;
    background: none; border: 1px solid rgba(200,216,232,.25); color: #9fb6c9; border-radius: 4px; padding: 5px 10px; cursor: pointer; }
  /* ONE ROW HEIGHT, WHATEVER THE ROW IS OFFERING. A row with a button was 43 px and the same row once
     the invitation had gone (a word instead of a button) was 31 px, so the box re-cut itself shorter
     the moment he tapped something - 78 px became 66 px with nothing else changed. Every row is now the
     same height, so the list cannot change size because an action turned into a word. */
  .acct .list .fr { min-height: 43px; box-sizing: border-box; }
  .acct .fr { display: flex; align-items: center; gap: 8px; padding: 7px 9px; border-radius: 4px;
    background: rgba(255,255,255,.04); border: 1px solid rgba(200,216,232,.12); }
  .acct .fr .nm { font: 700 13px ui-monospace, monospace; letter-spacing: .08em; color: #eaf3fa; flex: 1; min-width: 0;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .acct .fr .st { font: 700 9px ui-monospace, monospace; letter-spacing: .14em; }
  .acct .fr .st.on { color: #7ee2a0; }
  .acct .fr .st.off { color: #7f97ab; }
  .acct .fr .st.wait { color: #ffcf8a; }
  .acct .acct-head .st.wait { color: #ffcf8a; }
  /* TWO COLUMNS IN LANDSCAPE: the squad on the left, the friends on the right. He plays at
     844x390 and a single stacked column put the friends list below the fold. */
  .acct { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 6px; }
  .acct .authwrap { flex: 1 1 auto; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 3px; padding-bottom: 2px; }
  .acct .authwrap input { padding: 4px 9px; }
  .acct .authwrap .row.submit { position: sticky; bottom: 0; background: #070a0f; padding: 4px 0 2px; }
  .acct .authwrap .sect { margin-top: 0; }
  .acct .list { flex: 1 1 auto; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; padding-right: 2px; }
  .acct .row.search { margin: 0; }
  .acct .fr.hit { border-color: rgba(255,138,61,.55); background: rgba(255,138,61,.10); }
  .acct .cols { display: flex; gap: 14px; align-items: stretch; flex: 1 1 auto; min-height: 0; }
  .acct .col { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 5px; min-height: 0; }
  .acct .col.left { flex: 0 0 45%; }
  .acct .col.right { flex: 1 1 55%; overflow-y: auto; overscroll-behavior: contain; padding-right: 2px; }
  .acct .slot { display: flex; gap: 10px; align-items: center; justify-content: space-between; padding: 5px 8px; border-radius: 4px;
    background: rgba(255,255,255,.03); border: 1px solid rgba(200,216,232,.10); }
  .acct .slot.on { border-color: rgba(126,226,160,.35); background: rgba(126,226,160,.07); }
  .acct .slot .n { font: 700 10px ui-monospace, monospace; color: #7f97ab; width: 16px; text-align: center; flex: 0 0 16px; }
  .acct .slot .nm { flex: 1; min-width: 0; font: 700 12px ui-monospace, monospace; letter-spacing: .06em;
    color: #eaf3fa; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .acct .slot .nm.empty { color: #5d7186; }
  .acct .slot .st { flex: 0 0 auto; padding-left: 8px; text-align: right; }
  .acct .inv { display: flex; gap: 6px; align-items: center; padding: 6px 8px; border-radius: 4px;
    background: rgba(255,138,61,.12); border: 1px solid rgba(255,138,61,.45); }
  .acct .inv .nm { flex: 1; min-width: 0; font: 700 11px ui-monospace, monospace; color: #ffd7bb;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .acct .st.lob { color: #ffcf8a; }
  .acct .st.mat { color: #8fc6ff; }
  .acct .fr .st.bad { color: #ff9d86; }
  .acct .btn { padding: 6px 12px; border-radius: 4px; font: 700 10px ui-monospace, monospace; letter-spacing: .14em;
    border: 1px solid rgba(200,216,232,.2); background: rgba(255,255,255,.06); color: #e7eef7; cursor: pointer; }
  .acct .btn.go { background: #ff8a3d; color: #16100b; border-color: #ff8a3d; }
  .acct .row { display: flex; gap: 6px; align-items: center; }
  .acct input { flex: 1; min-width: 0; background: rgba(255,255,255,.06); border: 1px solid rgba(200,216,232,.16);
    border-radius: 4px; color: #eaf3fa; padding: 7px 9px; font: 12px ui-monospace, monospace; }
  .acct .note { font: 600 10px ui-monospace, monospace; letter-spacing: .10em; color: #9fb6c9; }
  .acct .note.good { color: #7ee2a0; }
  .acct .note.bad { color: #ff9d86; }
  .acct .sect { font: 700 9px ui-monospace, monospace; letter-spacing: .2em; color: #7f97ab; margin-top: 2px; }
`;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function load() {
    try {
        const raw = localStorage.getItem(TOKEN_KEY);
        if (!raw) return null;
        const j = JSON.parse(raw);
        return (j && j.token) ? j : null;
    } catch (e) { return null; }
}
function save(v) {
    try { if (v) localStorage.setItem(TOKEN_KEY, JSON.stringify(v)); else localStorage.removeItem(TOKEN_KEY); } catch (e) { }
}

// THE MENU READS THE PROFILE RECORD, not the account, so signing in has to write the name where
// the menu looks. Setting the element alone was not enough: the menu repaints that card from
// localStorage on its own schedule and put MAHMOUD straight back.
function applyName(display) {
    if (!display) return;
    const up = String(display).toUpperCase().slice(0, 14);
    try {
        const raw = localStorage.getItem('dust-profile');
        const prof = raw ? JSON.parse(raw) : {};
        prof.name = up;
        localStorage.setItem('dust-profile', JSON.stringify(prof));
    } catch (e) { }
    try { const p = document.getElementById('p-name'); if (p) p.textContent = up; } catch (e) { }
}

export function initAccount(opts) {
    const mount = opts.mount;
    const onJoinLobby = opts.onJoinLobby || (() => { });
    const ensureLobby = opts.ensureLobby || (async () => null);
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    // the stylesheet is written for .acct and this is the element it means
    try { if (mount) mount.classList.add('acct'); } catch (e) { }

    let session = load();          // {token, me:{username,display,birthday,email}}
    let data = null;               // last /api/friends payload
    let lobby = null;              // the room code this player is hosting or in
    let busy = false;
    let visible = false;
    const notes = {};              // per-username note, e.g. "could not connect"

    const call = async (path, body, method) => {
        const headers = { 'content-type': 'application/json' };
        if (session && session.token) headers.authorization = 'Bearer ' + session.token;
        const r = await fetch(API + path, { method: method || (body ? 'POST' : 'GET'), headers, body: body ? JSON.stringify(body) : undefined });
        let j = null;
        try { j = await r.json(); } catch (e) { }
        if (r.status === 401 && session) { session = null; save(null); paint(); }
        return { status: r.status, body: j || {} };
    };

    // ------------------------------------------------------------------ rendering
    const paint = () => {
        if (!mount) return;
        if (!session) { paintAuth(); return; }
        paintFriends();
    };

    const paintAuth = () => {
        const html = `
          <div class="acct-head"><span class="who">SIGN IN TO PLAY ONLINE</span><span class="tag">an account is required</span></div>
          <div class="row"><input id="ac-user" placeholder="username (a-z 0-9 _)" autocapitalize="off" autocomplete="username"></div>
          <div class="row"><input id="ac-display" placeholder="your name, e.g. MAHMOUD" maxlength="20"></div>
          <div class="row"><input id="ac-pass" type="password" placeholder="password (6+)" autocomplete="new-password"></div>
          <div class="row"><input id="ac-email" type="email" placeholder="email" autocapitalize="off"></div>
          <div class="row"><input id="ac-birth" type="date" placeholder="birthday"></div>
          <div class="row submit"><button class="btn go" id="ac-register">CREATE ACCOUNT</button><button class="btn" id="ac-login">I HAVE ONE</button></div>
          <div class="note" id="ac-note">one account per player - your name, birthday and email, nothing else</div>`;
        // the form is taller than a 390-tall panel, so it scrolls inside itself
        mount.innerHTML = '<div class="authwrap">' + html + '</div>';
        bindAuth();
    };

    const bindAuth = () => {
        const q = (id) => mount.querySelector('#' + id);
        const note = (t, k) => { const n = q('ac-note'); if (n) { n.textContent = t; n.className = 'note' + (k ? ' ' + k : ''); } };
        const val = (id) => { const e = q(id); return e ? String(e.value || '').trim() : ''; };
        const doRegister = async () => {
            const username = val('ac-user').toLowerCase(), password = q('ac-pass').value, display = val('ac-display');
            const email = val('ac-email'), birthday = val('ac-birth');
            if (!username || !password || !email || !birthday) { note('username, password, email and birthday are all needed', 'bad'); return; }
            note('creating…');
            let r;
            try { r = await call('/api/auth/register', { username, password, display: display || username, email, birthday }); }
            catch (e) { note('could not reach the server - try again', 'bad'); return; }
            if (r.body && r.body.ok) { session = { token: r.body.token, me: r.body.me }; save(session); applyName(session.me.display); note(''); paint(); opts.onSignedIn && opts.onSignedIn(session.me); }
            else note((r.body && r.body.error) || 'could not create the account', 'bad');
        };
        const doLogin = async () => {
            const username = val('ac-user').toLowerCase(), password = q('ac-pass').value;
            if (!username || !password) { note('username and password', 'bad'); return; }
            note('signing in…');
            let r;
            try { r = await call('/api/auth/login', { username, password }); }
            catch (e) { note('could not reach the server - try again', 'bad'); return; }
            if (r.body && r.body.ok) { session = { token: r.body.token, me: r.body.me }; save(session); applyName(session.me.display); note(''); paint(); opts.onSignedIn && opts.onSignedIn(session.me); }
            else note((r.body && r.body.error) || 'wrong username or password', 'bad');
        };
        const reg = q('ac-register'); if (reg) reg.onclick = doRegister;
        const log = q('ac-login'); if (log) log.onclick = doLogin;
    };

    const row = (p, kind) => {
        const st = kind === 'incoming' ? 'wait' : (p.online ? 'on' : 'off');
        const stText = kind === 'incoming' ? 'WANTS TO ADD YOU' : (p.online ? 'ONLINE' : 'OFFLINE');
        const note = notes[p.username];
        const action = kind === 'incoming'
            ? `<button class="btn go" data-accept="${esc(p.username)}">ACCEPT</button>`
            : (kind === 'friends' && p.online && p.lobby ? `<button class="btn go" data-join="${esc(p.username)}">JOIN</button>` : '');
        return `<div class="fr">
            <span class="nm">${esc(p.display || p.username)}</span>
            <span class="st ${st}">${note ? esc(note) : stText}</span>
            ${action}
          </div>`;
    };

    // FOUR WORDS ON A ROW, ONE BUTTON BESIDE THEM. This is the PUBG shape he asked for twice:
    // ONLINE (sitting in the menu), IN LOBBY (has a lobby open), IN MATCH (playing), OFFLINE.
    const WORD = { online: 'ONLINE', lobby: 'IN LOBBY', match: 'IN MATCH', offline: 'OFFLINE', wait: 'WAITING' };
    const stOf = (p) => p.state || (p.online ? 'online' : 'offline');

    // ONE LIST. His words: take the ONLINE section and make it a list of whoever is on the server -
    // a friend with him, or anyone else who is there - and a search for a friend by name or ID. So
    // there are no squad slots and no second panel: the header says who he is, the box searches, and
    // everything else is one list of names with one action each.
    const paintFriends = () => {
        if (performance.now() < holdPaint && mount.querySelector('.list')) return;
        const me = session.me || {};
        const inc = (data && data.incoming) || [];
        const invites = (data && data.invites) || [];
        const out = (data && data.outgoing) || [];
        const myLobby = (data && data.myLobby) || lobby || null;
        // THE HEADER AND THE BOTTOM LINE MUST SAY THE SAME THING. The header flipped to IN LOBBY the
        // instant the invitation went out, while the line underneath said it was still waiting to be
        // accepted - two lines that read as a disagreement. Until somebody accepts, he is WAITING.
        const squadNow = ((data && data.friends) || []).filter((f) => f.lobby && String(f.lobby) === String(myLobby || '')).length;
        const mine = (invitedTo && !squadNow) ? 'wait' : (lobby ? 'lobby' : 'online');
        const list = (players || []).slice();
        // SEARCH RESULTS SIT ON TOP OF THE LIST, marked, so the thing he looked for is where he looks.
        const seen = new Set();
        const rows = [];
        // HE MUST ALWAYS BE ABLE TO SEE HIS OWN NAME - it is the first row, whatever the search found
        const meRow = list.filter((p) => p.you)[0] || { username: me.username, display: me.display || me.username, state: 'online', you: true };
        rows.push({ p: meRow, hit: false });
        seen.add(meRow.username); seen.add(String(meRow.username || '').toLowerCase());
        for (const p of (found || [])) { if (!seen.has(p.username) && !seen.has(String(p.username || '').toLowerCase())) { rows.push({ p: p, hit: true }); seen.add(p.username); seen.add(String(p.username || '').toLowerCase()); } }
        for (const p of list) { if (!seen.has(p.username) && !seen.has(String(p.username || '').toLowerCase())) { rows.push({ p: p, hit: false }); seen.add(String(p.username || '').toLowerCase()); } }
        // HIS SAVED FRIENDS STAY IN THE LIST WHEN THEY ARE OFFLINE. The list is "who is on the server",
        // but a friend he added must not vanish and leave him searching for the same person again -
        // that is exactly what he asked the friends section for. Offline friends sit at the bottom,
        // marked FRIEND so he can tell a saved friend from a stranger.
        // ONE ROW PER PERSON, matched on the account AND on the name he reads: a live row always wins,
        // and the saved-friend row only fills in somebody who is not already on the list.
        const seenNames = new Set(rows.map((r) => String((r.p.display || r.p.username) || '').toLowerCase()));
        for (const p of ((data && data.friends) || [])) {
            const key = String(p.username || '').toLowerCase();
            const nm = String(p.display || p.username || '').toLowerCase();
            if (!key || seen.has(key) || seen.has(p.username) || seenNames.has(nm)) continue;
            seen.add(key); seenNames.add(nm);
            rows.push({ p: Object.assign({}, p, { state: 'offline', friend: true }), hit: false });
        }
        // the squad is still what gates START; it just has no panel of its own any more
        squadSize = list.filter((p) => p.friend && p.lobby && String(p.lobby) === String(myLobby)).length;
        const row = (p, hit) => {
            const st = stOf(p);
            const note = notes[p.username];
            let act = '';
            if (p.you) act = '<span class="st on">YOU</span>';
            else if (p.friend) {
                // AN INVITATION THAT IS ALREADY OUT IS NOT AN INVITATION HE CAN SEND AGAIN. The row said
                // INVITE after the invitation had gone, so it was offering to do a thing it had already
                // done and the button would have sent a second one. It says INVITED and it is not a button.
                if (sentTo[p.username]) act = '<span class="st wait">INVITED</span>';
                else if (st === 'lobby') act = `<button class="btn go" data-join="${esc(p.username)}">JOIN</button>`;
                else if (st === 'online' || st === 'match') act = `<button class="btn" data-invite="${esc(p.username)}">INVITE</button>`;
                else act = '<span class="st off">FRIEND</span>';
            } else {
                act = `<button class="btn go" data-adduser="${esc(p.username)}">ADD</button>`;
            }
            return `<div class="fr${hit ? ' hit' : ''}">
                <span class="nm">${esc(p.display || p.username)}</span>
                <span class="st ${st === 'offline' ? 'off' : st === 'match' ? 'mat' : st === 'lobby' ? 'lob' : 'on'}">${note ? esc(note) : (WORD[st] || 'OFFLINE')}</span>
                ${act}
              </div>`;
        };
        const html = `
          <div class="acct-head">
            <span class="who">${esc(me.display || me.username || 'YOU')}</span>
            <span class="tag">@${esc(me.username || '')}</span>
            <span class="st ${mine}">${WORD[mine]}</span>
            <button class="out" id="ac-out">SIGN OUT</button>
          </div>
          <div class="row search">
            <input id="ac-q" placeholder="search a friend by name or ID" autocapitalize="off" value="${esc(lastQuery)}">
            <button class="btn" id="ac-search">SEARCH</button>
          </div>
          <div class="me">${row(meRow, false)}</div>
          <div class="list">
            ${invites.map((v) => `<div class="inv">
                <span class="nm">${esc(v.display || v.username)} invited you to their lobby</span>
                <button class="btn go" data-inv-accept="${esc(v.username)}">ACCEPT</button>
                <button class="btn" data-inv-decline="${esc(v.username)}">DECLINE</button>
              </div>`).join('')}
            ${inc.map((p) => `<div class="fr req">
                <span class="nm">${esc(p.display || p.username)} wants to add you</span>
                <button class="btn go" data-accept="${esc(p.username)}">ACCEPT</button>
                <button class="btn" data-decline="${esc(p.username)}">DECLINE</button>
              </div>`).join('')}
            ${out.map((p) => `<div class="fr">
                <span class="nm">${esc(p.display || p.username)}</span>
                <span class="st wait">WAITING</span>
              </div>`).join('')}
            ${rows.length > 1 ? rows.slice(1).map((r) => row(r.p, r.hit)).join('')
                : (playersRead
                    ? '<div class="note">nobody else is on the server right now - search for a friend by name or ID above</div>'
                    : '<div class="note">looking for players…</div>')}
          </div>`;
        const sig = [me.username, mine, lastQuery,
            rows.map((r) => r.p.username + stOf(r.p) + (r.p.lobby || '') + (r.hit ? 'h' : '') + (sentTo[r.p.username] ? 'i' : '')).join(','),
            inc.map((p) => p.username).join(','), out.map((p) => p.username).join(','),
            invites.map((v) => v.username + v.lobby).join(','),
            Object.keys(notes).map((k) => k + notes[k]).join(','), lastMsg.text || ''].join('|');
        if (sig === lastSig && mount.querySelector('.list')) return;
        lastSig = sig;
        mount.innerHTML = html;
        fitList();
        fitWatch();
        try { requestAnimationFrame(() => { fitList(); fitWatch(); }); } catch (e) { }
    };

    // A ROW CUT IN HALF IS WORSE THAN A CLEAN EDGE. The list is sized to a whole number of rows so its
    // bottom edge falls between two of them, and a line underneath says there is more.
    // A ROW CUT IN HALF IS WORSE THAN A CLEAN EDGE. Rows are not all the same height (one with a
    // button is taller than his own row), so the box is cut at the bottom edge of the last row that
    // fits whole - measured from the rows themselves, not from an assumed row height.
    let fitH = 0;
    let moreBelow = false;
    const sentTo = {};      // who an invitation has already gone to
    let playersRead = false; // has the first /api/players answer come back
    const fitList = () => {
        const box = mount.querySelector('.list');
        if (!box) return;
        box.style.maxHeight = '';
        const kids = [...box.children];
        if (!kids.length) return;
        const top = box.getBoundingClientRect().top;
        const avail = box.clientHeight;
        // A BOX THAT FITS IS NOT CUT AT ALL. Cutting to the content height made the list collapse to a
        // sliver whenever there were few rows - a small box is not a clean edge, it is a broken list. The
        // cut only exists for content that OVERFLOWS: then it lands on the bottom edge of the last whole row.
        if (box.scrollHeight <= avail + 2) {
            box.style.maxHeight = '';
            fitH = box.clientHeight;
            moreBelow = false;
            return;
        }
        let cut = 0;
        for (const k of kids) {
            const b = k.getBoundingClientRect().bottom - top;
            if (b <= avail + 1) cut = b; else break;
        }
        if (cut > 0) box.style.maxHeight = Math.round(cut) + 'px';
        fitH = box.clientHeight;
        // THE CUE IS NOT A ROW OF ITS OWN. A line added under the list takes its height from the list the
        // moment the list starts to overflow - the same fault as a status line in its own box. The list
        // reports whether there is more, and the panel's single bottom line says it.
        moreBelow = box.scrollHeight > box.clientHeight + 2;
        const stale = mount.querySelector('#ac-more');
        if (stale) stale.remove();
    };

    // THE CUT MUST BE RE-TAKEN WHEN THE SPACE CHANGES, NOT ONLY WHEN THE LIST IS PAINTED. The line under the
    // list ("reaching your friend") appears after an action, a row grows when its action turns into a button,
    // and a rotated phone changes the height - each of those shrinks the box after fitList has cut it, and the
    // next row came back sliced with the cue sitting on the slice. So the list re-measures whenever the height
    // it actually has stops matching the height it was cut for.
    let fitRO = null;
    const fitWatch = () => {
        try {
            if (!fitRO) {
                fitRO = new ResizeObserver(() => {
                    try {
                        const b = mount.querySelector('.list');
                        if (b && Math.abs(b.clientHeight - fitH) > 1) fitList();
                    } catch (e) { }
                });
                window.addEventListener('resize', () => { try { fitList(); } catch (e) { } });
            }
            fitRO.disconnect();
            fitRO.observe(mount);
            const box = mount.querySelector('.list');
            if (box) fitRO.observe(box);
        } catch (e) { }
    };

    // ONE DELEGATED HANDLER ON THE MOUNT. The list repaints on its poll, so a button replaced
    // between the press and the release would never fire its own click; this listener lives on the
    // container, a press starts the action immediately, and repaints are held off after a press.
    let holdPaint = 0;
    let lastSig = '';
    let invitedTo = null;
    let lastAct = { key: '', at: 0 };
    const say = (t, k) => {
        lastMsg = { text: t || '', kind: k || '' };
        const n = mount.querySelector('#ac-msg');
        if (n) { n.textContent = t || ''; n.className = 'note' + (k ? ' ' + k : ''); }
        else paintFriends();
    };
    const act = async (e) => {
        const el = (e.target && e.target.closest) ? e.target.closest(
            '[data-accept],[data-decline],[data-invite],[data-inv-accept],[data-inv-decline],[data-join],[data-adduser],#ac-out,#ac-search') : null;
        if (!el) return;
        const key = (el.id || '') + '|' + (el.getAttribute('data-accept') || el.getAttribute('data-decline') ||
            el.getAttribute('data-invite') || el.getAttribute('data-inv-accept') || el.getAttribute('data-inv-decline') ||
            el.getAttribute('data-join') || el.getAttribute('data-adduser') || '');
        if (lastAct.key === key && performance.now() - lastAct.at < 800) return;
        lastAct = { key: key, at: performance.now() };
        try { if (e.cancelable) e.preventDefault(); e.stopPropagation(); } catch (err) { }
        const val = (k) => el.getAttribute(k);
        try {
            if (el.id === 'ac-out') {
                try { await call('/api/auth/logout', {}); } catch (err) { }
                session = null; save(null); data = null; players = []; found = []; lastSig = ''; paint();
                opts.onSignedOut && opts.onSignedOut();
                return;
            }
            if (el.id === 'ac-search') {
                const inp = mount.querySelector('#ac-q');
                lastQuery = ((inp && inp.value) || '').trim();
                if (!lastQuery) { found = []; say(''); lastSig = ''; paintFriends(); return; }
                const r = await call('/api/search?q=' + encodeURIComponent(lastQuery), null, 'GET');
                found = (r.body && r.body.found) || [];
                say(found.length ? '' : 'no player called ' + lastQuery, found.length ? '' : 'bad');
                lastSig = '';
                paintFriends();
                return;
            }
            if (val('data-adduser')) {
                const u = val('data-adduser');
                const r = await call('/api/friends/request', { username: u });
                if (r.body && r.body.ok) say(r.body.state === 'friends' ? 'you are friends now' : 'request sent to ' + u + ' - they appear in the list until they accept', 'good');
                else say((r.body && r.body.error) || 'could not send that', 'bad');
                lastSig = ''; await refresh(); paintFriends();
                return;
            }
            if (val('data-accept')) {
                const u = val('data-accept');
                const r = await call('/api/friends/accept', { username: u });
                if (r.body && r.body.ok) say(((r.body.with && r.body.with.display) || u) + ' is now your friend', 'good');
                else say((r.body && r.body.error) || 'could not accept', 'bad');
                lastSig = ''; await refresh(); paintFriends();
                return;
            }
            if (val('data-decline')) {
                const u = val('data-decline');
                await call('/api/friends/remove', { username: u });
                say('declined ' + u, '');
                lastSig = ''; await refresh(); paintFriends();
                return;
            }
            if (val('data-invite')) {
                const u = val('data-invite');
                say('inviting ' + u + '…');
                // THE INVITATION GOES OUT ON THE TAP. It used to wait for the peer transport to open a
                // lobby first, and in a browser that cannot gather ICE candidates that wait never
                // finished - so the button looked dead. The server allocates the lobby.
                const r = await call('/api/invite', { username: u, lobby: lobby || null });
                if (r.body && r.body.ok) {
                    if (r.body.lobby) { lobby = r.body.lobby; try { if (account) account.setLobby(lobby); } catch (err) { } }
                    invitedTo = { u: u, display: (r.body.invited && r.body.invited.display) || u };
                    sentTo[u] = invitedTo.display;
                    say('invited ' + invitedTo.display + ' - they will see it', 'good');
                    // THE CODE GOES WITH THE CALL. Opening a room with a fresh code here is what put the
                    // host and the guest in two different rooms: the invitation said one number and the
                    // transport hosted another.
                    setTimeout(() => { try { ensureLobby(lobby); } catch (err) { } }, 30);
                } else say((r.body && r.body.error) || 'could not invite them', 'bad');
                lastSig = ''; await refresh(); paintFriends();
                return;
            }
            if (val('data-inv-accept')) {
                const u = val('data-inv-accept');
                const r = await call('/api/invite/accept', { username: u });
                if (r.body && r.body.ok) {
                    const j = r.body.join || {};
                    notes[u] = 'CONNECTING';
                    lobby = j.lobby || lobby;
                    say('joining ' + (j.display || u) + '…', 'good');
                    lastSig = ''; paintFriends();
                    try { onJoinLobby(j.lobby, u); } catch (err) { }
                    setTimeout(() => { try { refresh(); } catch (err) { } }, 1200);
                } else say((r.body && r.body.error) || 'that invitation is gone', 'bad');
                lastSig = ''; await refresh(); paintFriends();
                return;
            }
            if (val('data-inv-decline')) {
                const u = val('data-inv-decline');
                await call('/api/invite/decline', { username: u });
                say('declined ' + u, '');
                lastSig = ''; await refresh(); paintFriends();
                return;
            }
            if (val('data-join')) {
                const u = val('data-join');
                const r = await call('/api/lobby/join', { username: u });
                if (r.body && r.body.ok) {
                    const j = r.body.join || {};
                    notes[u] = 'CONNECTING';
                    lobby = j.lobby || lobby;
                    lastSig = ''; paintFriends();
                    say('joining ' + (j.display || u) + '…', 'good');
                    try { onJoinLobby(j.lobby, u); } catch (err) { }
                    setTimeout(() => { try { refresh(); } catch (err) { } }, 1200);
                } else {
                    notes[u] = 'COULD NOT CONNECT';
                    say((r.body && r.body.error) || 'could not join them', 'bad');
                    lastSig = ''; paintFriends();
                }
                await refresh();
                return;
            }
        } catch (err) { say('something went wrong - try again', 'bad'); }
    };
    mount.addEventListener('pointerdown', act, true);
    mount.addEventListener('click', act);
    mount.addEventListener('touchend', act, { passive: false });
    mount.addEventListener('pointerdown', () => { holdPaint = performance.now() + 700; }, true);
    mount.addEventListener('touchstart', () => { holdPaint = performance.now() + 700; }, { passive: true, capture: true });

    let lastMsg = { text: '', kind: '' };
    let players = [];        // everyone on the server right now
    let found = [];          // the last search
    let lastQuery = '';
    let squadSize = 0;
    let playing = false;

    // ------------------------------------------------------------------ server calls
    const refresh = async () => {
        if (!session || busy) return;
        busy = true;
        try {
            try {
                const pl = await call('/api/players', null, 'GET');
                if (pl.body && pl.body.ok) { players = pl.body.players || []; playersRead = true; }
            } catch (e) { }
            const r = await call('/api/friends', null, 'GET');
            if (r.body && r.body.ok) {
                // A REQUEST THAT BECAME A FRIENDSHIP HAS TO SAY SO. The row already read FRIENDS with the
                // friend's name and ONLINE beside it, but the line under the list kept saying "request sent
                // ... they appear below until they accept". A row and a sentence contradicting each other is
                // exactly the thing he complained about, and he will believe the sentence. So the moment a
                // poll sees an outgoing request turn into a friend, that line becomes the friend's name.
                const wasOut = ((data && data.outgoing) || []).map((p) => p.username);
                const wasFriend = new Set(((data && data.friends) || []).map((p) => p.username));
                data = r.body;
                for (const p of (data.friends || [])) {
                    if (wasOut.indexOf(p.username) >= 0 && !wasFriend.has(p.username)) {
                        lastMsg = { text: (p.display || p.username) + ' is now your friend', kind: 'good' };
                    }
                }
                if (r.body.me) { session.me = Object.assign({}, session.me, { username: r.body.me.username, display: r.body.me.display }); save(session); }
                if (invitedTo) {
                    const inSquad = ((r.body.friends) || []).some((p) => p.username === invitedTo.u && p.lobby && String(p.lobby) === String(r.body.myLobby || ''));
                    const isFriend = ((r.body.friends) || []).some((p) => p.username === invitedTo.u);
                    if (inSquad) { lastMsg = { text: invitedTo.display + ' is in your squad', kind: 'good' }; delete sentTo[invitedTo.u]; invitedTo = null; }
                    else if (!isFriend && !(r.body.outgoing || []).some((p) => p.username === invitedTo.u)) { invitedTo = null; lastMsg = { text: '', kind: '' }; }
                }
                if (visible) paintFriends();
                // a failed join clears once they are reachable again
                for (const k of Object.keys(notes)) if (notes[k] === 'COULD NOT CONNECT') delete notes[k];
            }
        } catch (e) { }
        busy = false;
    };

    const heartbeat = async () => {
        if (!session) return;
        try { await call('/api/heartbeat', { lobby: lobby || null, state: playing ? 'match' : (lobby ? 'lobby' : 'menu') }); } catch (e) { }
    };

    let pollT = 0, beatT = 0;
    const startTimers = () => {
        if (pollT) return;
        pollT = setInterval(() => { if (visible && session) refresh(); }, POLL_MS);
        beatT = setInterval(() => { if (session) heartbeat(); }, HEARTBEAT_MS);
        // HE IS ONLINE THE INSTANT HE LOOKS AT IT. A phone suspends the tab when he switches to WhatsApp to
        // send his username, so waiting for the 20 s timer to come round left him showing OFFLINE on his
        // friend's list and then flickering back - "my friend disappeared" on the first thing he does.
        // Coming back to the page beats immediately, and the list is re-read at the same time.
        const wake = () => {
            if (!session) return;
            if (document.visibilityState === 'hidden') return;
            heartbeat();
            if (visible) refresh();
        };
        document.addEventListener('visibilitychange', wake);
        window.addEventListener('focus', wake);
    };

    paint();

    // THE MENU SHOWS WHO HE IS SIGNED IN AS, from the account and not from a hardcoded string.
    // The stats card already had the name MAHMOUD in it; that word is now his display name.
    try { applyName(session && session.me && session.me.display); } catch (e) { }

    return {
        open() { visible = true; paint(); if (session) { refresh(); heartbeat(); } startTimers(); },
        close() { visible = false; },
        me() { return session ? session.me : null; },
        // online.mjs tells us the room this player is in, so friends can join them
        setLobby(code) { lobby = code || null; if (session) heartbeat(); },
        // how many friends share his lobby - the START button is gated on this
        squadSize() { return squadSize; },
        // is there a row below the visible edge of the list
        moreBelow() { return moreBelow; },
        // who an invitation has gone to and is still unanswered, if anyone
        waitingFor() { return invitedTo ? (invitedTo.display || invitedTo.u) : null; },
        // playing puts IN MATCH beside his name for his friends
        setPlaying(v) { playing = !!v; if (session) heartbeat(); },
        refresh,
        signedIn() { return !!session; }
    };
}
