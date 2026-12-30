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
            this._set('failed', t === 'unavailable-id' ? 'that room number is taken - make a new room' : t);
        });
        this.peer.on('connection', (conn) => this._attach(conn));
        // THE ROOM MUST SURVIVE BEING IDLE. PeerJS disconnects a peer it considers stale, and a
        // host that drops off the broker is unregistered without telling the page: the digits stay
        // on screen while the room is already gone. Reconnect and re-register the same number, so
        // the six digits he is reading out stay valid for as long as the screen is open.
        this.peer.on('disconnected', () => {
            if (this.state === 'connected') return;      // a live match does not need the broker
            try { this.peer.reconnect(); this._set('connecting', 'reconnecting to the room service'); } catch (e) { }
        });
        await this._waitOpen(this.peer, OPEN_TIMEOUT);
        return this.room;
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

    // voice is a later item on his list; the game calls these defensively
    static micAvailable() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
    async mic() { throw new Error('voice is not wired to rooms yet'); }
    remoteAudio() { return null; }

    close() {
        try { if (this.conn) this.conn.close(); } catch (e) { }
        try { if (this.peer) this.peer.destroy(); } catch (e) { }
        this.conn = null; this.peer = null;
        this._set('idle');
    }
}
