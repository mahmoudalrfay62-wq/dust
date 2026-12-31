// DUST accounts, friends and presence. One Worker, one D1 database, no dependencies.
//
// WHAT IT IS FOR: every player has their own account (name, birthday, email - nothing else), and can
// find a friend by their handle, add them, see when they are online, and join their lobby in one tap.
//
// WHAT IT NEVER DOES: it never returns another player's email to anyone, never logs a password, a
// salt, a hash or a token, and never stores a password in any recoverable form. PBKDF2-SHA256 with a
// per-user random salt, 100k iterations, compared in constant time.

const CORS = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type,authorization',
    'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
    'cache-control': 'no-store',
};

const ONLINE_MS = 90000;          // a heartbeat older than this is not "online". 45 s was tight for a
                                  // phone that suspends the tab when he switches to WhatsApp to send his
                                  // username: he would drop off his friend's list and flicker back. Two players
                                  // cost nothing at 90 s, and the heartbeat itself stays at 20 s.
const TOKEN_DAYS = 60;

const json = (o, status) => new Response(JSON.stringify(o), {
    status: status || 200,
    headers: Object.assign({ 'content-type': 'application/json; charset=utf-8' }, CORS),
});

const b64 = (buf) => btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rnd = (n) => { const b = new Uint8Array(n); crypto.getRandomValues(b); return b; };
const hex = (buf) => Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join('');

async function pbkdf2(password, saltB64) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: unb64(saltB64), iterations: 100000, hash: 'SHA-256' }, key, 256);
    return b64(bits);
}

// constant time, so a wrong password cannot be found one character at a time
function same(a, b) {
    const x = String(a || ''), y = String(b || '');
    if (x.length !== y.length) return false;
    let d = 0;
    for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
    return d === 0;
}

const clean = (s, max) => String(s == null ? '' : s).trim().slice(0, max || 40);
const handle = (s) => clean(s, 20).toLowerCase().replace(/[^a-z0-9_]/g, '');

async function auth(env, request) {
    const h = request.headers.get('authorization') || '';
    const token = h.replace(/^Bearer\s+/i, '').trim();
    if (!token) return null;
    const row = await env.DB.prepare('SELECT user_id, seen FROM sessions WHERE token = ?').bind(token).first();
    if (!row) return null;
    const now = Date.now();
    if (now - (row.seen || 0) > TOKEN_DAYS * 86400000) {
        await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
        return null;
    }
    await env.DB.prepare('UPDATE sessions SET seen = ? WHERE token = ?').bind(now, token).run();
    const user = await env.DB.prepare('SELECT id, username, display, birthday, email, seen, lobby FROM users WHERE id = ?').bind(row.user_id).first();
    return user || null;
}

// the public face of a player: no email, ever
const pub = (u, now) => {
    const on = !!(u.seen && now - u.seen < ONLINE_MS);
    // FOUR WORDS, NEVER A GUESS: offline, online (sitting in the menu), lobby (has a lobby open),
    // match (playing). One word on his friend's row is the whole point.
    const raw = u.pstate !== undefined ? u.pstate : u.state;
    const state = !on ? 'offline' : (raw === 'match' ? 'match' : ((u.lobby && u.lobby !== '') ? 'lobby' : 'online'));
    return {
        username: u.username,
        display: u.display,
        online: on,
        lobby: on ? (u.lobby || null) : null,
        state,
    };
};

// LAZY SCHEMA. Two things arrived after the first deploy: a per-player state (online / lobby /
// match) and invitations. Both are created here on first use, so the database needs nothing done to
// it by hand and the repo stays the only source of truth.
let schemaReady = false;
async function ensure(env) {
    if (schemaReady) return;
    try { await env.DB.prepare('ALTER TABLE users ADD COLUMN state TEXT').run(); } catch (e) { }
    try {
        await env.DB.prepare('CREATE TABLE IF NOT EXISTS invites (from_id TEXT, to_id TEXT, lobby TEXT, created INTEGER, PRIMARY KEY (from_id, to_id))').run();
    } catch (e) { }
    schemaReady = true;
}

async function readBody(request) {
    try { return await request.json(); } catch (e) { return {}; }
}

export default {
    async fetch(request, env) {
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
        const url = new URL(request.url);
        const p = url.pathname.replace(/\/+$/, '') || '/';
        const now = Date.now();

        try {
            if (p === '/' || p === '/api') return json({ ok: true, service: 'dust-api', now });

            // ---------------------------------------------------------------- register
            if (p === '/api/auth/register' && request.method === 'POST') {
                const b = await readBody(request);
                const username = handle(b.username);
                const display = clean(b.display, 20) || username;
                const email = clean(b.email, 120);
                const birthday = clean(b.birthday, 20);
                const password = String(b.password || '');
                if (username.length < 3) return json({ ok: false, error: 'username must be at least 3 characters (a-z, 0-9, _)' }, 400);
                if (password.length < 6) return json({ ok: false, error: 'password must be at least 6 characters' }, 400);
                if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: 'that email does not look right' }, 400);
                if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return json({ ok: false, error: 'birthday must be YYYY-MM-DD' }, 400);
                const taken = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
                if (taken) return json({ ok: false, error: 'that username is taken' }, 409);
                const id = hex(rnd(12));
                const salt = b64(rnd(16));
                const hash = await pbkdf2(password, salt);
                await env.DB.prepare(
                    'INSERT INTO users (id, username, display, email, birthday, salt, hash, created, seen, lobby) VALUES (?,?,?,?,?,?,?,?,?,NULL)'
                ).bind(id, username, display, email, birthday, salt, hash, now, now).run();
                const token = hex(rnd(32));
                await env.DB.prepare('INSERT INTO sessions (token, user_id, created, seen) VALUES (?,?,?,?)').bind(token, id, now, now).run();
                return json({ ok: true, token, me: { username, display, birthday, email } });
            }

            // ---------------------------------------------------------------- login
            if (p === '/api/auth/login' && request.method === 'POST') {
                const b = await readBody(request);
                const username = handle(b.username);
                const password = String(b.password || '');
                const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
                // one message for both cases: a wrong username and a wrong password look the same
                if (!u) return json({ ok: false, error: 'wrong username or password' }, 401);
                const hash = await pbkdf2(password, u.salt);
                if (!same(hash, u.hash)) return json({ ok: false, error: 'wrong username or password' }, 401);
                const token = hex(rnd(32));
                await env.DB.prepare('INSERT INTO sessions (token, user_id, created, seen) VALUES (?,?,?,?)').bind(token, u.id, now, now).run();
                await env.DB.prepare('UPDATE users SET seen = ? WHERE id = ?').bind(now, u.id).run();
                return json({ ok: true, token, me: { username: u.username, display: u.display, birthday: u.birthday, email: u.email } });
            }

            // ---------------------------------------------------------------- me
            if (p === '/api/me') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                return json({ ok: true, me: { username: me.username, display: me.display, birthday: me.birthday, email: me.email } });
            }

            if (p === '/api/auth/logout' && request.method === 'POST') {
                const h = request.headers.get('authorization') || '';
                const token = h.replace(/^Bearer\s+/i, '').trim();
                if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
                return json({ ok: true });
            }

            // ---------------------------------------------------------------- heartbeat / presence
            if (p === '/api/heartbeat' && request.method === 'POST') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                await ensure(env);
                const b = await readBody(request);
                const lobby = b.lobby === undefined ? me.lobby : (b.lobby ? clean(b.lobby, 12) : null);
                const state = ['menu', 'lobby', 'match'].indexOf(b.state) >= 0 ? b.state : (lobby ? 'lobby' : 'menu');
                await env.DB.prepare('UPDATE users SET seen = ?, lobby = ?, state = ? WHERE id = ?').bind(now, lobby, state, me.id).run();
                return json({ ok: true, onlineMs: ONLINE_MS, lobby, state });
            }

            // ---------------------------------------------------------------- friends
            if (p === '/api/friends' && request.method === 'GET') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                const rows = await env.DB.prepare(
                    'SELECT f.state, f.a, f.b, u.username, u.display, u.seen, u.lobby, u.state AS pstate ' +
                    'FROM friends f JOIN users u ON u.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END ' +
                    'WHERE f.a = ? OR f.b = ?'
                ).bind(me.id, me.id, me.id).all();
                const friends = [], incoming = [], outgoing = [];
                for (const r of rows.results || []) {
                    const item = pub(r, now);
                    if (r.state === 'friends') friends.push(item);
                    else if (r.b === me.id) incoming.push(item);     // they asked me
                    else outgoing.push(item);                        // I asked them
                }
                // ONLINE FRIENDS FIRST, then the rest by name, so the list does not jump around when
                // someone drops: an offline friend keeps his row, he just moves down.
                const rank = (p) => (p.state === 'lobby' ? 0 : p.state === 'online' ? 1 : p.state === 'match' ? 2 : 3);
                friends.sort((x, y) => rank(x) - rank(y) || String(x.display).localeCompare(String(y.display)));
                await ensure(env);
                const inv = await env.DB.prepare(
                    'SELECT i.lobby, u.username, u.display FROM invites i JOIN users u ON u.id = i.from_id WHERE i.to_id = ?'
                ).bind(me.id).all();
                return json({
                    ok: true,
                    me: { username: me.username, display: me.display },
                    friends, incoming, outgoing, onlineMs: ONLINE_MS,
                    myLobby: me.lobby || null,
                    invites: (inv.results || []).map((r) => ({ username: r.username, display: r.display, lobby: r.lobby })),
                });
            }

            // ---------------------------------------------------------------- who is on the server
            // ONE LIST. He asked to see the name of anyone who is on the server, friend or not, so
            // this returns every player seen inside the presence window with the one action that
            // makes sense for them. No email, no birthday: the public face only.
            if (p === '/api/players' && request.method === 'GET') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'sign in to see who is online' }, 401);
                const rows = await env.DB.prepare(
                    'SELECT id, username, display, seen, lobby, state FROM users WHERE seen > ? ORDER BY display LIMIT 60'
                ).bind(now - ONLINE_MS).all();
                const fr = await env.DB.prepare('SELECT a, b FROM friends WHERE state = ? AND (a = ? OR b = ?)')
                    .bind('friends', me.id, me.id).all();
                const isFriend = new Set((fr.results || []).map((r) => (r.a === me.id ? r.b : r.a)));
                const players = (rows.results || []).map((u) => Object.assign(pub(u, now), {
                    friend: isFriend.has(u.id),
                    you: u.id === me.id,
                }));
                players.sort((x, y) => (x.you ? -1 : 0) - (y.you ? -1 : 0) ||
                    (y.friend ? 1 : 0) - (x.friend ? 1 : 0) ||
                    String(x.display).localeCompare(String(y.display)));
                return json({ ok: true, players, onlineMs: ONLINE_MS, myLobby: me.lobby || null });
            }

            // SEARCH BY ID OR NAME, so he does not have to remember a handle exactly.
            if (p === '/api/search' && request.method === 'GET') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'sign in first' }, 401);
                const q = handle(new URL(request.url).searchParams.get('q') || '');
                if (!q) return json({ ok: true, found: [] });
                const rows = await env.DB.prepare(
                    'SELECT id, username, display, seen, lobby, state FROM users WHERE username LIKE ? OR lower(display) LIKE ? LIMIT 12'
                ).bind(q + '%', '%' + q + '%').all();
                const fr = await env.DB.prepare('SELECT a, b FROM friends WHERE state = ? AND (a = ? OR b = ?)')
                    .bind('friends', me.id, me.id).all();
                const isFriend = new Set((fr.results || []).map((r) => (r.a === me.id ? r.b : r.a)));
                const found = (rows.results || []).filter((u) => u.id !== me.id).map((u) => Object.assign(pub(u, now), {
                    friend: isFriend.has(u.id),
                }));
                return json({ ok: true, found });
            }

            if (p === '/api/friends/request' && request.method === 'POST') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                const b = await readBody(request);
                const other = await env.DB.prepare('SELECT id, username, display FROM users WHERE username = ?').bind(handle(b.username)).first();
                if (!other) return json({ ok: false, error: 'no player with that username' }, 404);
                if (other.id === me.id) return json({ ok: false, error: 'that is you' }, 400);
                const existing = await env.DB.prepare(
                    'SELECT a, b, state FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)'
                ).bind(me.id, other.id, other.id, me.id).first();
                if (existing) {
                    if (existing.state === 'friends') return json({ ok: false, error: 'you are already friends' }, 409);
                    // they already asked me: accepting is the same tap
                    if (existing.a === other.id) {
                        await env.DB.prepare('UPDATE friends SET state = ? WHERE a = ? AND b = ?').bind('friends', other.id, me.id).run();
                        return json({ ok: true, state: 'friends', with: { username: other.username, display: other.display } });
                    }
                    return json({ ok: true, state: 'pending', with: { username: other.username, display: other.display } });
                }
                await env.DB.prepare('INSERT INTO friends (a, b, state, created) VALUES (?,?,?,?)').bind(me.id, other.id, 'pending', now).run();
                return json({ ok: true, state: 'pending', with: { username: other.username, display: other.display } });
            }

            if (p === '/api/friends/accept' && request.method === 'POST') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                const b = await readBody(request);
                const other = await env.DB.prepare('SELECT id, username, display FROM users WHERE username = ?').bind(handle(b.username)).first();
                if (!other) return json({ ok: false, error: 'no player with that username' }, 404);
                const r = await env.DB.prepare('UPDATE friends SET state = ? WHERE a = ? AND b = ? AND state = ?')
                    .bind('friends', other.id, me.id, 'pending').run();
                if (!r.meta || !r.meta.changes) return json({ ok: false, error: 'no request from that player' }, 404);
                return json({ ok: true, state: 'friends', with: { username: other.username, display: other.display } });
            }

            if (p === '/api/friends/remove' && request.method === 'POST') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                const b = await readBody(request);
                const other = await env.DB.prepare('SELECT id, username FROM users WHERE username = ?').bind(handle(b.username)).first();
                if (!other) return json({ ok: false, error: 'no player with that username' }, 404);
                await env.DB.prepare('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)')
                    .bind(me.id, other.id, other.id, me.id).run();
                return json({ ok: true, removed: other.username });
            }

            // ---------------------------------------------------------------- invitations
            // AN INVITATION HE HAS TO ANSWER. PUBG does not move a friend into your squad silently:
            // it tells him, and he accepts or declines. That is the thing the old system got wrong.
            if (p === '/api/invite' && request.method === 'POST') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                await ensure(env);
                const b = await readBody(request);
                const other = await env.DB.prepare('SELECT id, username, display, seen, lobby FROM users WHERE username = ?').bind(handle(b.username)).first();
                if (!other) return json({ ok: false, error: 'no player with that username' }, 404);
                if (other.id === me.id) return json({ ok: false, error: 'that is you' }, 400);
                // THE INVITATION DOES NOT NEED A TRANSPORT. The lobby code is allocated HERE, on the
                // server, so a single tap on INVITE always has something to say even if the peer link
                // has not been opened yet - the connection is the game's business, not the invitation's.
                let lobby = clean(b.lobby || me.lobby, 12);
                if (!lobby) {
                    for (let i = 0; i < 6 && !lobby; i++) {
                        const c = String(100000 + Math.floor(Math.random() * 900000));
                        const clash = await env.DB.prepare('SELECT id FROM users WHERE lobby = ? AND seen > ?').bind(c, now - ONLINE_MS).first();
                        if (!clash) lobby = c;
                    }
                }
                if (!lobby) return json({ ok: false, error: 'could not open a lobby - try again' }, 409);
                if (me.lobby !== lobby) await env.DB.prepare('UPDATE users SET lobby = ?, state = ? WHERE id = ?').bind(lobby, 'lobby', me.id).run();
                if (!other.seen || now - other.seen > ONLINE_MS) return json({ ok: false, error: 'they are not online right now' }, 409);
                await env.DB.prepare('INSERT INTO invites (from_id, to_id, lobby, created) VALUES (?,?,?,?) ON CONFLICT(from_id, to_id) DO UPDATE SET lobby = excluded.lobby, created = excluded.created')
                    .bind(me.id, other.id, lobby, now).run();
                return json({ ok: true, lobby, invited: { username: other.username, display: other.display } });
            }

            if (p === '/api/invite/accept' && request.method === 'POST') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                await ensure(env);
                const b = await readBody(request);
                const other = await env.DB.prepare('SELECT id, username, display FROM users WHERE username = ?').bind(handle(b.username)).first();
                if (!other) return json({ ok: false, error: 'no player with that username' }, 404);
                const inv = await env.DB.prepare('SELECT lobby FROM invites WHERE from_id = ? AND to_id = ?').bind(other.id, me.id).first();
                if (!inv || !inv.lobby) return json({ ok: false, error: 'that invitation is gone' }, 404);
                await env.DB.prepare('DELETE FROM invites WHERE from_id = ? AND to_id = ?').bind(other.id, me.id).run();
                // HE IS IN THE SQUAD FROM THIS MOMENT: his own row carries the host's lobby, so the
                // host's squad panel shows both names before the peer link is even open.
                await env.DB.prepare('UPDATE users SET lobby = ?, state = ? WHERE id = ?').bind(inv.lobby, 'lobby', me.id).run();
                return json({ ok: true, join: { username: other.username, display: other.display, lobby: inv.lobby } });
            }

            if (p === '/api/invite/decline' && request.method === 'POST') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                await ensure(env);
                const b = await readBody(request);
                const other = await env.DB.prepare('SELECT id, username FROM users WHERE username = ?').bind(handle(b.username)).first();
                if (!other) return json({ ok: false, error: 'no player with that username' }, 404);
                await env.DB.prepare('DELETE FROM invites WHERE from_id = ? AND to_id = ?').bind(other.id, me.id).run();
                return json({ ok: true, declined: other.username });
            }

            // ---------------------------------------------------------------- lobby: one tap in
            if (p === '/api/lobby/join' && request.method === 'POST') {
                const me = await auth(env, request);
                if (!me) return json({ ok: false, error: 'not signed in' }, 401);
                const b = await readBody(request);
                const who = await env.DB.prepare('SELECT id, username, display, seen, lobby FROM users WHERE username = ?').bind(handle(b.username)).first();
                if (!who) return json({ ok: false, error: 'no player with that username' }, 404);
                if (!who.seen || now - who.seen > ONLINE_MS) return json({ ok: false, error: 'they are not online right now' }, 409);
                if (!who.lobby) return json({ ok: false, error: 'they are online but not in a lobby' }, 409);
                // HE IS IN THAT LOBBY FROM THIS MOMENT. The squad panel is built from the friends list,
                // so without this his name never reaches the host's slot 2 - which is exactly what
                // happened when the client's own heartbeat lost the race with the peer connection.
                await env.DB.prepare('UPDATE users SET lobby = ?, state = ? WHERE id = ?').bind(who.lobby, 'lobby', me.id).run();
                return json({ ok: true, join: { username: who.username, display: who.display, lobby: who.lobby } });
            }

            return json({ ok: false, error: 'no such route', path: p }, 404);
        } catch (e) {
            // never echo internals back to a client
            return json({ ok: false, error: 'server error' }, 500);
        }
    },
};
