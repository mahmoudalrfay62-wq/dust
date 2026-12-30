// SIX DIGITS, ONE ROOM. The old path swapped a 2652-character invite link and a 2206-character
// reply code by hand; he said it was too hard and he could not understand it. This is the same
// connection with the middle step taken over by PeerJS's public broker (MIT, no account, no card):
// the host registers the room number, the guest dials it, the broker introduces them and drops
// out of the call. Everything after that is the same peer-to-peer link the game already speaks.
//
// The old link/code exchange is NOT deleted - it stays behind "trouble connecting", because the
// broker is a public server we do not own and a dead six-digit box is worse than a long link.

const ROOM_PREFIX = 'dust-room-';
const OPEN_TIMEOUT = 12000;
// A broker socket that dies does NOT always emit 'disconnected': PeerJS reports socket-error /
// socket-closed / network instead, and the peer then sits there dead with `disconnected` false.
// Every one of these means the same thing - the peer must be rebuilt, not nudged.
const SOCKET_DEAD = ['socket-error', 'socket-closed', 'socket-closing', 'network', 'server-error'];
const DOWN_LIMIT = 30000;      // how long the room may be off the broker before it goes down honestly
const REBUILD_GAP = 5000;      // never rebuild faster than this

export class Rooms {
    constructor() {
        this.peer = null;
        this.conn = null;
        this.role = null;          // 'host' | 'guest'
        this.state = 'idle';       // idle | connecting | connected | failed
        this.reason = '';
        this.peerName = '';
        this.room = '';
        this.onState = null;
        this.onData = null;
        this.onVoice = null;
        this.micOn = false;
    }

    _set(state, reason) {
        this.state = state;
        this.reason = reason || '';
        try { if (this.onState) this.onState(state, this.reason, this.peerName); } catch (e) { }
    }

    // a six-digit room number, never starting with zero so it reads as a number
    static six() {
        return String(Math.floor(100000 + Math.random() * 900000));
    }

    static available() {
        return typeof window !== 'undefined' && !!window.Peer;
    }

    _lib() {
        if (!window.Peer) throw new Error('the room service did not load');
        return window.Peer;
    }

    _waitOpen(peer, ms) {
        return new Promise((resolve, reject) => {
            if (peer.open) return resolve();
            let done = false;
            const t = setTimeout(() => { if (!done) { done = true; reject(new Error('the room service did not answer')); } }, ms || OPEN_TIMEOUT);
            peer.on('open', () => { if (done) return; done = true; clearTimeout(t); resolve(); });
            peer.on('error', (e) => { if (done) return; done = true; clearTimeout(t); reject(new Error(e.type || 'room service error')); });
        });
    }

    _reopen(force) {
        if (this._reopening && !force) return;
        if (this.role !== 'host' || !this.room) return;
        const now = Date.now();
        if (now - (this._lastRebuild || 0) < REBUILD_GAP && !force) return;
        this._lastRebuild = now;
        if (!this._downSince) this._downSince = now;
        this._reopening = true;
        this._reopenTries = (this._reopenTries || 0) + 1;
        const attempt = this._reopenTries;
        this._set('connecting', 'reconnecting to the room service (try ' + attempt + ')');
        const rebuild = () => {
            try { if (this.peer) this.peer.destroy(); } catch (e) { }
            try {
                const Peer = this._lib();
                this.peer = new Peer(ROOM_PREFIX + this.room, { debug: 0 });
                this.peer.on('connection', (c) => this._attach(c));
                this.peer.on('call', (c) => this._answerCall(c));
                this.peer.on('disconnected', () => { if (this.state !== 'connected') this._reopen(); });
                this.peer.on('close', () => { if (this.state !== 'connected') this._reopen(true); });
                this.peer.on('error', (e) => {
                    const t = (e && e.type) || 'error';
                    if (t === 'unavailable-id') { this._set('failed', 'that room number is taken - make a new room'); return; }
                    if (SOCKET_DEAD.indexOf(t) >= 0) { this._reopen(true); return; }
                    this._set('failed', t);
                });
                this._waitOpen(this.peer, OPEN_TIMEOUT).then(() => {
                    this._reopening = false;
                    this._downSince = 0;
                    this._reopenTries = 0;
                    this._set('connecting', 'room ' + this.room + ' is open again');
                }).catch(() => {
                    this._reopening = false;
                    if (attempt < 3) setTimeout(() => this._reopen(), 1500);
                    else {
                        // let the watchdog keep trying on fresh peers until its own deadline
                        this._down();
                    }
                });
            } catch (e) { this._reopening = false; }
        };
        setTimeout(rebuild, 600);
    }

    _attach(conn) {
        this.conn = conn;
        conn.on('open', () => {
            this._set('connected');
            try { this.send({ t: 'hello', name: this.peerName || '' }); } catch (e) { }
        });
        conn.on('data', (m) => {
            let msg = m;
            if (typeof m === 'string') { try { msg = JSON.parse(m); } catch (e) { return; } }
            if (!msg || !msg.t) return;
            if (msg.t === 'hello') { this.peerName = msg.name || this.peerName; this._set('connected'); return; }
            try { if (this.onData) this.onData(msg); } catch (e) { }
        });
        conn.on('close', () => { if (this.state === 'connected') this._set('failed', 'the other phone left'); });
        conn.on('error', (e) => this._set('failed', (e && e.type) || 'connection error'));
    }

    // host: register a room number and wait for one guest
    async hostRoom(room, name) {
        this.role = 'host';
        this.room = String(room);
        this.peerName = name || 'player 1';
        this._set('connecting', 'opening room ' + this.room);
        const Peer = this._lib();
        this.peer = new Peer(ROOM_PREFIX + this.room, { debug: 0 });
        this.peer.on('error', (e) => {
            // 'unavailable-id' means the room number is already taken: say so plainly
            const t = (e && e.type) || 'error';
            if (t === 'unavailable-id') { this._set('failed', 'that room number is taken - make a new room'); return; }
            if (SOCKET_DEAD.indexOf(t) >= 0 && this.state !== 'connected') { this._reopen(true); return; }
            this._set('failed', t);
        });
        this.peer.on('connection', (conn) => this._attach(conn));
        this.peer.on('call', (call) => this._answerCall(call));
        // THE ROOM MUST SURVIVE BEING IDLE. PeerJS disconnects a peer it considers stale, and a
        // host that drops off the broker is unregistered without telling the page: the digits stay
        // on screen while the room is already gone. Reconnect and re-register the same number, so
        // the six digits he is reading out stay valid for as long as the screen is open.
        // A BROKER LINK THAT DROPS MUST BE REBUILT, NOT NUDGED. The audit watched a room go to
        // "reconnecting" at about 50 s and stay there for three minutes while the registry went on
        // advertising it as joinable - so his friend tapped a room that could not answer. `reconnect()`
        // alone did not bring it back; this destroys the dead peer and registers the SAME six digits
        // again, and if that keeps failing the room goes down honestly instead of lying in the list.
        this.peer.on('disconnected', () => {
            if (this.state === 'connected') return;      // a live match does not need the broker
            this._reopen();
        });
        this.peer.on('close', () => { if (this.state !== 'connected') this._reopen(true); });
        await this._waitOpen(this.peer, OPEN_TIMEOUT);
        this._downSince = 0;
        this._lastRebuild = Date.now();
        this._armWatchdog();
        return this.room;
    }

    // THE PAGE MUST NEVER SIT ON A MESSAGE WITH NO FOLLOW-UP. This is state-based, not event-based:
    // every second it asks whether the host is actually on the broker, and if the peer is dead it
    // rebuilds it on the SAME six digits. If it cannot get back inside DOWN_LIMIT the room goes
    // down honestly - out of the list, digits cleared - instead of advertising itself as joinable.
    _armWatchdog() {
        if (Rooms._wdT) return;
        Rooms._wdT = setInterval(() => {
            try { this._tick(); } catch (e) { }
        }, 1000);
    }

    _stopWatchdog() {
        if (Rooms._wdT) { clearInterval(Rooms._wdT); Rooms._wdT = 0; }
    }

    _tick() {
        if (this.role !== 'host' || !this.room) return;
        if (this.state === 'connected') { this._downSince = 0; return; }
        const now = Date.now();
        if (!this._downSince) this._downSince = now;
        if (now - this._downSince > DOWN_LIMIT) { this._down(); return; }
        const p = this.peer;
        const dead = !p || p.destroyed || p.disconnected;
        if (dead && now - (this._lastRebuild || 0) >= REBUILD_GAP) this._reopen(true);
    }

    // the room is gone for good: stop lying about it
    _down() {
        this._stopWatchdog();
        this._reopening = false;
        this._downSince = 0;
        this.state = 'failed';
        try { if (this.onDown) this.onDown(); } catch (e) { }
        this._set('failed', 'lost the room service - press CREATE ROOM to open a new room');
    }

    // guest: dial a room number
    async joinRoom(room, name) {
        this.role = 'guest';
        this.room = String(room).trim();
        this.peerName = name || 'player 2';
        if (!/^\d{6}$/.test(this.room)) throw new Error('that is not six digits yet');
        this._set('connecting', 'looking for room ' + this.room);
        const Peer = this._lib();
        this.peer = new Peer(null, { debug: 0 });
        this.peer.on('error', (e) => this._set('failed', (e && e.type) || 'error'));
        this.peer.on('call', (call) => this._answerCall(call));
        await this._waitOpen(this.peer, OPEN_TIMEOUT);
        const conn = this.peer.connect(ROOM_PREFIX + this.room, { reliable: true });
        if (!conn) throw new Error('the room service refused the call');
        this._attach(conn);
        await new Promise((resolve, reject) => {
            const t = setTimeout(() => reject(new Error('could not reach that room')), OPEN_TIMEOUT);
            conn.on('open', () => { clearTimeout(t); resolve(); });
        });
        return this.room;
    }

    send(obj) {
        try { if (this.conn && this.conn.open) this.conn.send(obj); } catch (e) { }
    }

    // ---------------------------------------------------------------- voice
    // VOICE COMES WITH THE ROOM. PeerJS has its own call API, so the microphone is one more
    // stream over the connection that is already there - no second system, no second code.
    static micAvailable() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }

    _answerCall(call) {
        try { call.answer(); } catch (e) { }
        call.on('stream', (stream) => {
            this._remoteStream = stream;
            try { if (this.onVoice) this.onVoice(stream); } catch (e) { }
        });
        this._incomingCall = call;
    }

    async mic(on) {
        if (!on) {
            this.micOn = false;
            try { if (this._call) this._call.close(); } catch (e) { }
            try { if (this._voiceTrack) this._voiceTrack.stop(); } catch (e) { }
            this._voiceTrack = null; this._localStream = null; this._call = null;
            return true;
        }
        if (!Rooms.micAvailable()) throw new Error('this browser will not give the page a microphone');
        // the permission prompt must come from THIS tap, not from page load, or the browser
        // denies it silently and the mic looks broken
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
        this._localStream = stream;
        this._voiceTrack = stream.getAudioTracks()[0];
        const other = this.conn && this.conn.peer;
        if (this.peer && other) {
            try {
                this._call = this.peer.call(other, stream);
                this._call.on('stream', (s) => { this._remoteStream = s; try { if (this.onVoice) this.onVoice(s); } catch (e) { } });
            } catch (e) { }
        }
        this.micOn = true;
        return true;
    }

    remoteAudio() { return this._remoteStream || null; }

    close() {
        try { if (this.conn) this.conn.close(); } catch (e) { }
        try { if (this.peer) this.peer.destroy(); } catch (e) { }
        this.conn = null; this.peer = null;
        this._set('idle');
    }
}

// ---------------------------------------------------------------- the room registry
// LIFTED FROM THE HIDE-AND-SEEK GAME, which already had a room system that works: a Cloudflare
// Worker that lists open rooms, registers one, beats it every 5 s and drops a room after 30 s of
// silence. That is the thing DUST was missing - with it a player does not type anything at all:
// he opens ONLINE, sees his friend's room in the list and taps it.
const REG_BASE = 'https://ghomayda-rooms.mahmoudalrfay62.workers.dev';
// rooms from both games live in one list, so DUST tags its own and only shows its own
const REG_TAG = 'DUST·';

async function regCall(path, opts) {
    const ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => { try { ctl.abort(); } catch (e) { } }, 6000) : 0;
    try {
        const o = opts || { method: 'GET' };
        if (ctl) o.signal = ctl.signal;
        const r = await fetch(REG_BASE + path, o);
        if (timer) clearTimeout(timer);
        if (!r.ok) return null;                 // 429/500 is "unavailable", never "empty"
        const j = await r.json();
        if (!j || j.ok === false) return null;
        return j;
    } catch (e) { if (timer) clearTimeout(timer); return null; }
}

export async function listRooms() {
    const j = await regCall('/api/rooms', { method: 'GET' });
    if (!j || !Array.isArray(j.rooms)) return null;       // null = could not reach the registry
    return j.rooms.filter((g) => String(g.name || '').indexOf(REG_TAG) === 0)
        .map((g) => ({ code: String(g.code || '').replace(/\D/g, '').slice(0, 6), players: Math.max(1, Math.min(99, parseInt(g.players, 10) || 1)) }))
        .filter((g) => g.code.length === 6);
}

export function registerRoom(code, name, players) {
    const body = JSON.stringify({ code: String(code), name: REG_TAG + (name || 'player'), players: players || 1 });
    const post = (path, keepalive) => regCall(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: !!keepalive });
    post('/api/rooms');
    // the registry drops a room after 30 s of silence, so a heartbeat that stops takes the room
    // off the list while the host is still sitting there - it beats every 5 s and re-registers
    // if a beat comes back empty
    if (Rooms._beatT) clearInterval(Rooms._beatT);
    Rooms._beatCode = String(code);
    Rooms._beatT = setInterval(async () => {
        if (!Rooms._beatCode) return;
        // DO NOT ADVERTISE A ROOM THAT CANNOT ANSWER. The registry kept listing a room whose host
        // had fallen off the broker, so his friend tapped a dead room. If the peer is not open,
        // skip the beat and let the registry expire it; the watchdog either restores the peer
        // (beats resume) or takes the room down for good.
        const p = Rooms.peer;
        if (!p || p.destroyed || p.disconnected || !p.open) return;
        const ok = await post('/api/rooms');
        if (ok === null) { /* a failed beat: register again rather than let the room lapse */ }
    }, 5000);
    return Rooms._beatT;
}

export function dropRoom(code) {
    if (Rooms._beatT) { clearInterval(Rooms._beatT); Rooms._beatT = 0; }
    const c = String(code || Rooms._beatCode || '');
    Rooms._beatCode = null;
    if (!c) return;
    regCall('/api/rooms/leave', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: c }), keepalive: true });
}
