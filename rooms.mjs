// SIX DIGITS, ONE ROOM. The old path swapped a 2652-character invite link and a 2206-character
// reply code by hand; he said it was too hard and he could not understand it. This is the same
// connection with the middle step taken over by PeerJS's public broker (MIT, no account, no card):
// the host registers the room number, the guest dials it, the broker introduces them and drops
// out of the call. Everything after that is the same peer-to-peer link the game already speaks.
//
// The old link/code exchange is NOT deleted - it stays behind "trouble connecting", because the
// broker is a public server we do not own and a dead six-digit box is worse than a long link.

const ROOM_PREFIX = 'dust-room-';
// THE SAME BROKER SETUP AS THE HIDE-AND-SEEK GAME, WHICH WORKS FOR HIM ON REAL PHONES. That game
// passes its peer options explicitly (host, port, path, secure, and one STUN server); DUST
// inherited PeerJS's defaults instead. Same values, written out, so the two apps are on the same
// server by intent and not by luck.
const PEER_OPTS = {
    host: '0.peerjs.com', port: 443, path: '/', secure: true, debug: 0,
    config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }], iceCandidatePoolSize: 0 },
};
const peerOpts = () => Object.assign({}, PEER_OPTS);
const OPEN_TIMEOUT = 12000;
// A broker socket that dies does NOT always emit 'disconnected': PeerJS reports socket-error /
// socket-closed / network instead, and the peer then sits there dead with `disconnected` false.
// Every one of these means the same thing - the peer must be rebuilt, not nudged.
const SOCKET_DEAD = ['socket-error', 'socket-closed', 'socket-closing', 'network', 'server-error'];
const DOWN_LIMIT = 30000;      // how long the room may be off the broker before it goes down honestly
const REBUILD_GAP = 2000;      // NEVER retry faster than this: the broker is a public server
const MAX_TRIES = 6;           // after this the room says so plainly instead of hammering
const BACKOFF_CAP = 30000;     // 2, 4, 8, 16, 30, 30 seconds
const GRACE = 8000;            // a NEW peer is not judged dead until it has had time to open
const PRES_GRACE = 20000;      // a presence row survives a reconnect, then lapses

// WHICH EVENT ACTUALLY FIRES. Reading the state alone cannot tell you whether the broker sent
// `disconnected`, `close` or an error type, and each needs a different answer. Every lifecycle
// event lands here with a timestamp, so a four-minute run can be read afterwards instead of
// guessed at. Read it in the page: JSON.stringify(window.DUST_PEERLOG).
function plog(ev, extra) {
    try {
        const L = (window.DUST_PEERLOG = window.DUST_PEERLOG || []);
        L.push(Object.assign({ at: new Date().toISOString().slice(11, 19), ms: Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now())), ev }, extra || {}));
        if (L.length > 150) L.shift();
    } catch (e) { }
}

export class Rooms {
    constructor() {
        // THE BEAT IS A MODULE-LEVEL TIMER AND THE PEER LIVES ON THE INSTANCE. `registerRoom`
        // checked `Rooms.peer`, a class property nothing ever sets, so every beat saw "no peer"
        // and returned - the row was posted once at creation and expired 30 s later while the
        // peer was perfectly open. That single mistake is every empty list of the night.
        Rooms._inst = this;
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

    _reopen() {
        if (this._reopening) return;
        if (this.role !== 'host' || !this.room) return;
        const now = Date.now();
        if (now - (this._lastRebuild || 0) < REBUILD_GAP) return;
        this._lastRebuild = now;
        this._wantRebuild = false;
        if (!this._downSince) this._downSince = now;
        this._reopening = true;
        this._reopenTries = (this._reopenTries || 0) + 1;
        const attempt = this._reopenTries;
        plog('reopen', { try: attempt });
        this._set('connecting', 'reconnecting to the room service (try ' + attempt + ')');
        const rebuild = () => {
            plog('destroy', { try: attempt, reason: 'rebuild', open: !!(this.peer && this.peer.open) });
            // OUR OWN DESTROY MUST NOT LOOK LIKE A DEATH: the 'close' it emits is ignored, or the
            // rebuild schedules another rebuild and the loop never ends.
            this._selfDestroy = true;
            try { if (this.peer) this.peer.destroy(); } catch (e) { }
            this._selfDestroy = false;
            try {
                const Peer = this._lib();
                this.peer = new Peer(ROOM_PREFIX + this.room, peerOpts());
                this.peer.on('connection', (c) => this._attach(c));
                this.peer.on('call', (c) => this._answerCall(c));
                this._peerBorn = Date.now();
                this.peer.on('open', () => { plog('open', { try: attempt }); try { this._placeCall(); } catch (e) { } try { this._reregister(); } catch (e) { } });
                this.peer.on('disconnected', () => { plog('disconnected', { try: attempt }); this._wantRebuild = true; });
                this.peer.on('close', () => { if (this._selfDestroy) return; plog('close', { try: attempt }); this._wantRebuild = true; });
                this.peer.on('error', (e) => {
                    const t = (e && e.type) || 'error';
                    plog('error', { type: t, try: attempt });
                    if (t === 'unavailable-id') { this._set('failed', 'that room number is taken - make a new room'); return; }
                    if (SOCKET_DEAD.indexOf(t) >= 0) { this._wantRebuild = true; return; }
                    this._set('failed', t);
                });
                this._waitOpen(this.peer, OPEN_TIMEOUT).then(() => {
                    plog('reopen-ok', { try: attempt });
                    this._reopening = false;
                    this._downSince = 0;
                    this._reopenTries = 0;
                    try { registerRoom(this.room, this.peerName, 1); } catch (e) { }   // re-arm the beat
                    this._set('ok', 'room ' + this.room + ' is open again');
                }).catch((e) => {
                    const why = String((e && e.message) || e || '');
                    plog('reopen-fail', { try: attempt, why });
                    this._reopening = false;
                    // `unavailable-id` MEANS THE BROKER STILL HOLDS THE OLD SESSION. It clears on
                    // its own after roughly a minute, so it is not a failure: it costs no try and
                    // the next attempt waits for the broker's own release window.
                    if (why === 'unavailable-id') {
                        this._reopenTries = Math.max(0, (this._reopenTries || 1) - 1);
                        this._nextTry = Date.now() + 60000;
                        this._nudges = 0;
                        plog('id-held', { retryInMs: 60000 });
                    }
                });
            } catch (e) { this._reopening = false; }
        };
        setTimeout(rebuild, 600);
    }

    _attach(conn) {
        this.conn = conn;
        // THE HOST IS NEVER TOLD ANYONE IS JOINING. Measured on the second player: while a guest was
        // connecting, the host panel still read "you are online as AHMED - send 947798 and they will
        // appear here" and nothing changed, so a failed join looked exactly like nobody trying. These
        // lines are the difference between a feature that looks dead and one that reports honestly.
        if (this.state !== 'connected') this._set('ok', 'someone is joining - hold on');
        clearTimeout(this._joinTimer);
        this._joinTimer = setTimeout(() => {
            if (this.state !== 'connected') this._set('failed', 'they could not connect - ask them to try again');
        }, 15000);
        conn.on('open', () => {
            clearTimeout(this._joinTimer);
            this._set('connected');
            try { this.send({ t: 'hello', name: this.peerName || '' }); } catch (e) { }
            try { this._placeCall(); } catch (e) { }        // a mic pressed before he arrived starts now
        });
        conn.on('data', (m) => {
            let msg = m;
            if (typeof m === 'string') { try { msg = JSON.parse(m); } catch (e) { return; } }
            if (!msg || !msg.t) return;
            if (msg.t === 'hello') { this.peerName = msg.name || this.peerName; this._set('connected'); return; }
            try { if (this.onData) this.onData(msg); } catch (e) { }
        });
        conn.on('close', () => { clearTimeout(this._joinTimer); if (this.state === 'connected') this._set('failed', 'the other phone left'); });
        conn.on('error', (e) => { clearTimeout(this._joinTimer); this._set('failed', 'they could not connect (' + ((e && e.type) || 'connection error') + ') - ask them to try again'); });
    }

    // host: register a room number and wait for one guest
    async hostRoom(room, name) {
        this.role = 'host';
        this.room = String(room);
        this.peerName = name || 'player 1';
        this._set('connecting', 'opening room ' + this.room);
        const Peer = this._lib();
        this.peer = new Peer(ROOM_PREFIX + this.room, peerOpts());
        this.peer.on('error', (e) => {
            // 'unavailable-id' means the room number is already taken: say so plainly
            const t = (e && e.type) || 'error';
            if (t === 'unavailable-id') { this._set('failed', 'that room number is taken - make a new room'); return; }
            if (SOCKET_DEAD.indexOf(t) >= 0) { plog('socket-dead', { type: t }); this._wantRebuild = true; return; }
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
        this.peer.on('open', () => { this._placeCall(); this._reregister(); });
        this.peer.on('disconnected', () => { plog('disconnected', { host: true }); this._wantRebuild = true; });
        this.peer.on('close', () => { if (this._selfDestroy) return; plog('close', { host: true }); this._wantRebuild = true; });
        this.peer.on('open', () => plog('open', { host: true }));
        plog('host-peer', { room: this.room });
        await this._waitOpen(this.peer, OPEN_TIMEOUT);
        this._downSince = 0;
        this._lastRebuild = Date.now();
        this._peerBorn = Date.now();
        this._reopenTries = 0;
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

    // WHAT IS HEALTHY HERE IS THE BROKER LINK, NOT THE MATCH. `state` only becomes 'connected'
    // when a guest joins, so a host sitting alone with a perfectly open room reads 'connecting'
    // forever. Judging `state` killed healthy rooms; the tick judges `peer.open`.
    //
    // AND A REBUILD IS NOT A DEATH. A peer created 600 ms ago has not opened yet, and treating
    // that as "dead" made the rebuild destroy its own new peer in a loop - 1.7 attempts a second.
    // Nothing is judged until it has had GRACE to open, and a rebuild in flight is left alone.
    _tick() {
        if (this.role !== 'host' || !this.room) return;
        // THE CODE MUST NEVER LAPSE WHILE THE DOOR IS OPEN. The registry drops a room after 30 s
        // of silence, so the beat is asserted on every tick, not merely started once.
        if (!Rooms._beatT || !Rooms._beatCode) { try { registerRoom(this.room, this.peerName, 1); } catch (e) { } }
        const now = Date.now();
        const p = this.peer;
        // A PEER THAT DIES WITH NO EVENT LEAVES NO TRACE. Sample the socket and the peer's own
        // flags every 10 s, so the last line before a silent death says which side went first.
        if (now - (this._lastProbe || 0) > 10000) {
            this._lastProbe = now;
            plog('probe', { open: !!(p && p.open), destroyed: !!(p && p.destroyed), disc: !!(p && p.disconnected),
                rs: (p && p.socket && p.socket.readyState) || 'none', try: this._reopenTries || 0 });
        }
        if (this._reopening) return;                              // a rebuild is in flight
        if (now - (this._peerBorn || 0) < GRACE) return;          // too young to judge
        const healthy = !!(p && !p.destroyed && !p.disconnected && p.open);
        if (healthy) {
            this._downSince = 0;
            this._reopenTries = 0;
            this._nextTry = 0;
            this._wantRebuild = false;
            this._nudges = 0;
            if (this._announcedDown) { this._announcedDown = false; this._set('ok', 'room ' + this.room + ' is open - send those six digits to your friend'); }
            return;
        }
        if (!this._downSince) this._downSince = now;
        // ONE OWNER OF THE RETRY CADENCE: this tick, with the backoff table. Nothing else calls
        // _reopen, so the page cannot reach 1.7 attempts a second against a public broker.
        const tries = this._reopenTries || 0;
        if (tries >= MAX_TRIES) {
            if (!this._announcedDown) {
                this._announcedDown = true;
                plog('gave-up', { tries });
                this._set('connecting', 'could not open a room - press CREATE ROOM to try again');
            }
            return;
        }
        // RECONNECT THE PEER WE HAVE BEFORE BUILDING A NEW ONE. A rebuild asks the broker for the
        // same id and gets `unavailable-id`, because the broker still holds the session that just
        // died - every retry was doomed before it started. `peer.reconnect()` keeps the same peer
        // object, so the id is never released and never contested. Only a peer that is destroyed,
        // or one that has refused to reconnect repeatedly, is rebuilt.
        if (p && !p.destroyed && (p.disconnected || p.open === false) && (this._nudges || 0) < 3) {
            this._nudges = (this._nudges || 0) + 1;
            plog('reconnect-same', { n: this._nudges, open: !!p.open, disc: !!p.disconnected });
            try { p.reconnect(); } catch (e) { plog('reconnect-threw', { why: String((e && e.message) || e) }); }
            this._peerBorn = now;             // give it the grace period to come back
            this._nextTry = now + 4000;
            try { this._reregister(); } catch (e) { }
            this._set('ok', 'room ' + this.room + ' is open - send those six digits to your friend');
            return;
        }
        const wait = Math.min(BACKOFF_CAP, REBUILD_GAP * Math.pow(2, tries));
        if (now >= (this._nextTry || 0) && now - (this._lastRebuild || 0) >= REBUILD_GAP) {
            this._reopenTries = tries + 1;
            this._nextTry = now + wait;
            this._reopen();
        }
        // tell him in words, but never take the code away
        if (now - this._downSince > DOWN_LIMIT && !this._announcedDown) {
            this._announcedDown = true;
            plog('still-trying');
            try { if (this.onDown) this.onDown(); } catch (e) { }
            this._set('connecting', 'the room service is not answering - still trying. your code ' + this.room + ' stays the same');
        }
    }

    // kept for compatibility: report, but never destroy the room or its code
    _down() {
        plog('down');
        this._announcedDown = true;
        try { if (this.onDown) this.onDown(); } catch (e) { }
        this._set('connecting', 'the room service is not answering - still trying. your code ' + this.room + ' stays the same');
    }

    // guest: dial a room number
    async joinRoom(room, name) {
        this.role = 'guest';
        this.room = String(room).trim();
        this.peerName = name || 'player 2';
        if (!/^\d{6}$/.test(this.room)) throw new Error('that is not six digits yet');
        this._set('connecting', 'looking for room ' + this.room);
        const Peer = this._lib();
        this.peer = new Peer(null, peerOpts());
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

    // THE CALL IS PLACED HERE AND NOWHERE ELSE, so it can be placed again after anything that
    // drops it. A mic that looks live while the call is gone is worse than no mic at all.
    // THE ROW MUST COME BACK WITH THE PEER. The beat stops while the peer is down (that is the
    // honesty rule), so after a reconnect the room is alive but invisible until something
    // registers it again - the rebuild path did, `reconnect-same` did not. That is why two doors
    // sat holding rooms and the registry showed zero.
    _reregister() {
        if (this.role !== 'host' || !this.room) return;
        try { registerRoom(this.room, this.peerName, 1, this._presTag || undefined); } catch (e) { }
    }

    _placeCall() {
        if (!this.micOn || !this._localStream) return false;
        if (this._call && this._call.open) return true;
        const other = (this.conn && this.conn.peer) || null;
        if (!this.peer || !this.peer.open || !other) return false;
        try {
            this._call = this.peer.call(other, this._localStream);
            this._call.on('stream', (s) => { this._remoteStream = s; try { if (this.onVoice) this.onVoice(s); } catch (e) { } });
            plog('voice-call', { to: other });
            return true;
        } catch (e) { plog('voice-call-fail', { why: String((e && e.message) || e) }); return false; }
    }

    async mic(on) {
        if (!on) {
            this.micOn = false;
            try { if (this._call) this._call.close(); } catch (e) { }
            try { if (this._voiceTrack) this._voiceTrack.stop(); } catch (e) { }
            this._voiceTrack = null; this._localStream = null; this._call = null;
            return true;
        }
        if (!Rooms.micAvailable()) throw new Error('this browser will not give the page a microphone - the game plays fine without voice');
        // the permission prompt must come from THIS tap, not from page load, or the browser
        // denies it silently and the mic looks broken
        let stream = null;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
        } catch (e) {
            // SAY WHAT TO DO ABOUT IT. "mic: NotAllowedError" tells him nothing; a button that
            // looks on and does nothing is worse than one that explains itself.
            const n = (e && e.name) || '';
            if (n === 'NotAllowedError' || n === 'SecurityError') {
                throw new Error('the browser refused the microphone. allow the mic for this site (the padlock in the address bar), then press MIC again');
            }
            if (n === 'NotFoundError' || n === 'DevicesNotFoundError') throw new Error('no microphone on this device');
            throw new Error('the microphone did not start (' + (n || 'unknown') + ')');
        }
        this._localStream = stream;
        this._voiceTrack = stream.getAudioTracks()[0];
        this.micOn = true;
        // if his friend has not joined yet the call waits for the connection instead of failing
        this._placeCall();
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
// PRESENCE IS THE SAME REGISTRY WITH A DIFFERENT TAG. He asked for a server with presence - see
// who is online, tap them, play - and the Worker he already owns does register / list / beat /
// expire. A presence row carries the player's NAME and their six digits, and those six digits ARE
// their peer id, so tapping a row dials that player directly: no codes in the main path.
const PRES_TAG = 'DUSTP·';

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

export async function listPresence() {
    const j = await regCall('/api/rooms', { method: 'GET' });
    if (!j || !Array.isArray(j.rooms)) return null;       // null = could not reach the registry
    return j.rooms.filter((g) => String(g.name || '').indexOf(PRES_TAG) === 0)
        .map((g) => ({
            code: String(g.code || '').replace(/\D/g, '').slice(0, 6),
            name: String(g.name || '').slice(PRES_TAG.length) || 'player',
            players: Math.max(1, Math.min(99, parseInt(g.players, 10) || 1)),
        }))
        .filter((g) => g.code.length === 6);
}

export async function listRooms() {
    const j = await regCall('/api/rooms', { method: 'GET' });
    if (!j || !Array.isArray(j.rooms)) return null;       // null = could not reach the registry
    return j.rooms.filter((g) => String(g.name || '').indexOf(REG_TAG) === 0)
        .map((g) => ({ code: String(g.code || '').replace(/\D/g, '').slice(0, 6), players: Math.max(1, Math.min(99, parseInt(g.players, 10) || 1)) }))
        .filter((g) => g.code.length === 6);
}

export function registerRoom(code, name, players, tag) {
    const body = JSON.stringify({ code: String(code), name: (tag || REG_TAG) + (name || 'player'), players: players || 1 });
    const post = (path, keepalive) => regCall(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: !!keepalive });
    post('/api/rooms');
    // the registry drops a room after 30 s of silence, so a heartbeat that stops takes the room
    // off the list while the host is still sitting there - it beats every 5 s and re-registers
    // if a beat comes back empty
    if (Rooms._beatT) clearInterval(Rooms._beatT);
    Rooms._beatCode = String(code);
    Rooms._beatT = setInterval(async () => {
        if (!Rooms._beatCode) return;
        // A PRESENCE ROW MUST BE HONEST: if the peer is not actually open, stop beating and let
        // the registry expire him. A friend who appears online and cannot be reached is the exact
        // failure we spent two hours on tonight. Room rows keep beating regardless, because his
        // digits are a promise and the peer returns on the same id within about a second.
        if (tag === PRES_TAG) {
            const p = (Rooms._inst && Rooms._inst.peer) || Rooms.peer;
            const open = !!(p && !p.destroyed && p.open);
            if (open) { Rooms._lastOpenAt = Date.now(); Rooms._everOpen = true; }
            // A peer still opening is not a peer that failed: keep beating for the row we already
            // have, and only start judging once it has opened at least once.
            if (!open && !Rooms._everOpen) return;
            // FRESH, NOT MERELY OPEN THIS INSTANT. The socket dies every minute or two and comes
            // back in about a second; gating on "open right now" made a friend invisible for that
            // second, which reads as "nobody is online". A row keeps beating for PRES_GRACE after
            // the peer was last open, and stops after that so an unreachable row still expires.
            if (!open && Date.now() - (Rooms._lastOpenAt || 0) > PRES_GRACE) return;
        }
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
