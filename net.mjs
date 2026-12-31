// Peer to peer, no server of ours. Two phones, one match.
//
// Signalling is manual on purpose: the host's offer travels inside a URL fragment
// (no server ever sees it) and the guest's answer comes back as a short code. That
// costs two taps in whatever chat they are already in, and it cannot go down.
//
// ICE servers are one constant so a relay can be dropped in without touching anything else.
//
// THERE IS A TURN RELAY IN HERE NOW, AND IT WAS VERIFIED BEFORE IT WAS ADDED. STUN-only meant two
// phones on different carriers - both behind carrier NAT - would often never find a path, and the
// failure looked identical to a broken feature.
//
// openrelay.metered.ca, the relay this file used to name, is GONE: its hostname now resolves to
// 100::1 and 192.0.2.1, which are the IPv6 discard prefix and TEST-NET-1, and it answers nothing on
// UDP 80/443/3478 or TCP 80/443. It does not go back in.
//
// turn.evan-brass.net is a free public relay (MIT, https://github.com/evan-brass/swbrd, publishes
// user/password as its credentials). MEASURED, not copied from a list: a real TURN Allocate over
// UDP 3478 and over TCP 3478 returned 0x0103 Allocate Success with XOR-RELAYED-ADDRESS and a 600 s
// lifetime. `turns:...:443?transport=tcp` did NOT answer, so it is deliberately not in this list -
// an ICE entry that never answers only costs gather time.
const TURN_USER = 'user';
const TURN_PASS = 'password';
const ICE = [
    { urls: 'turn:turn.evan-brass.net:3478', username: TURN_USER, credential: TURN_PASS },
    { urls: 'turn:turn.evan-brass.net:3478?transport=tcp', username: TURN_USER, credential: TURN_PASS },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
];

const enc = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export class Net {
    constructor() {
        this.pc = null;
        this.dc = null;
        this.role = null;          // 'host' | 'guest'
        this.state = 'idle';       // idle | connecting | connected | failed
        this.reason = '';
        this.peerName = '';
        this.onState = null;       // (state, reason) => void
        this.onData = null;        // (msg) => void
        this.onVoice = null;       // (stream) => void
        this.micOn = false;
        this._voiceTrack = null;
        this._helloDone = false;
    }

    _set(state, reason) {
        this.state = state;
        this.reason = reason || '';
        try { if (this.onState) this.onState(state, this.reason, this.peerName); } catch (e) { }
    }

    _makePeer() {
        // NO TRICKLE. The pasted code is the only transport between the two phones, so every
        // candidate has to be inside the SDP before it is serialised. Trickle sends candidates
        // after the description, and there is nowhere for them to go through a copied string:
        // both codes went out with zero a=candidate lines and ICE had nothing to connect to.
        const pc = new RTCPeerConnection({ iceServers: ICE, iceCandidatePoolSize: 0, bundlePolicy: 'max-bundle' });
        pc.onconnectionstatechange = () => {
            const s = pc.connectionState;
            if (s === 'connected') this._set('connected');
            else if (s === 'failed') this._set('failed', 'the phones could not reach each other - even the relay could not get through');
            else if (s === 'disconnected') this._set('failed', 'connection dropped');
        };
        pc.oniceconnectionstatechange = () => {
            if (pc.iceConnectionState === 'failed') this._set('failed', 'network path failed - the relay did not get through either');
        };
        // the audio m-line exists from the start. Adding a track later would need a
        // second offer/answer, and manual signalling has no renegotiation path, so
        // the mic swaps its track into this transceiver instead.
        try { this._audioTr = pc.addTransceiver('audio', { direction: 'sendrecv' }); } catch (e) { this._audioTr = null; }
        pc.ontrack = (e) => {
            try { if (this.onVoice) this.onVoice(e.streams[0]); } catch (err) { }
        };
        return pc;
    }

    _attachChannel(dc) {
        this.dc = dc;
        dc.onopen = () => {
            this._set('connected');
            this._send({ t: 'hello', name: this._name || '' });
        };
        dc.onclose = () => { if (this.state === 'connected') this._set('failed', 'the other phone closed the game'); };
        dc.onmessage = (e) => {
            let m = null;
            try { m = JSON.parse(e.data); } catch (err) { return; }
            if (m.t === 'hello') {
                this.peerName = m.name || 'player 2';
                this._set('connected');
                return;
            }
            try { if (this.onData) this.onData(m); } catch (err) { }
        };
    }

    _send(obj) {
        try { if (this.dc && this.dc.readyState === 'open') this.dc.send(JSON.stringify(obj)); } catch (e) { }
    }

    send(obj) { this._send(obj); }

    // ICE GATHERING HAS TO FINISH BEFORE THE CODE IS MADE. A single-shot SDP cannot carry a
    // candidate that arrives after it, so a code built mid-gathering is a code with nothing in
    // it - which is exactly what happened: 1549 characters of offer, zero a=candidate lines.
    // The clock is long enough for STUN to answer and short enough that nobody stares at it.
    _gather(pc, ms) {
        return new Promise((resolve) => {
            if (pc.iceGatheringState === 'complete') return resolve();
            let done = false;
            const finish = () => { if (done) return; done = true; resolve(); };
            pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') finish(); });
            // a network with no STUN answer still gathers host candidates and then sits at
            // "gathering" forever on some builds; stop once the count has stopped growing
            let last = -1, stall = 0;
            const tick = setInterval(() => {
                const n = this._candCount(pc.localDescription ? pc.localDescription.sdp : '');
                if (n === last) { if (++stall >= 6 && n > 0) { clearInterval(tick); finish(); } }
                else { last = n; stall = 0; }
            }, 250);
            setTimeout(() => { clearInterval(tick); finish(); }, ms || 9000);
        });
    }

    // how many network paths are actually inside this SDP
    _candCount(sdp) {
        const m = String(sdp || '').match(/^a=candidate:/gm);
        return m ? m.length : 0;
    }

    _mustHaveCandidates(sdp, what) {
        const n = this._candCount(sdp);
        if (n === 0) {
            // A code with no candidates is a silent failure: the other phone cannot reach this
            // one, the paste looks fine, and nothing on screen says why. Refuse to hand it out.
            throw new Error('this phone found no network path for the ' + what + ' (0 ICE candidates) — turn Wi-Fi on and press RETRY');
        }
        return n;
    }

    // host: returns a link to send. Everything is in the fragment.
    async host(name) {
        this.role = 'host';
        this._name = name || 'player 1';
        this._set('connecting', 'waiting for the other phone to answer');
        const pc = this._makePeer();
        this.pc = pc;
        this._attachChannel(pc.createDataChannel('dust', { ordered: true }));
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await this._gather(pc, 9000);
        const sdp = pc.localDescription.sdp;
        this.offerCand = this._mustHaveCandidates(sdp, 'invite');
        const payload = enc(JSON.stringify({ v: 1, sdp, name: this._name, c: this.offerCand }));
        const base = location.origin + location.pathname;
        return base + '#dustjoin=' + payload;
    }

    // guest: takes the host's link fragment, returns the answer code to send back
    async join(linkOrCode, name) {
        this.role = 'guest';
        this._name = name || 'player 2';
        this._set('connecting', 'answering the host');
        let raw = String(linkOrCode || '').trim();
        const i = raw.indexOf('#dustjoin=');
        if (i >= 0) raw = raw.slice(i + '#dustjoin='.length);
        let offer = null;
        try { offer = JSON.parse(dec(raw)); } catch (e) { throw new Error('that link is not a DUST invite'); }
        if (!offer || !offer.sdp) throw new Error('that link is not a DUST invite');
        const pc = this._makePeer();
        this.pc = pc;
        pc.ondatachannel = (e) => this._attachChannel(e.channel);
        await pc.setRemoteDescription({ type: 'offer', sdp: offer.sdp });
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await this._gather(pc, 9000);
        const sdp = pc.localDescription.sdp;
        this.answerCand = this._mustHaveCandidates(sdp, 'reply');
        return enc(JSON.stringify({ v: 1, sdp, name: this._name, c: this.answerCand }));
    }

    // host: takes the code the guest sent back
    async acceptAnswer(code) {
        if (!this.pc) throw new Error('no invite is open — press CREATE INVITE again');
        const raw = String(code || '').trim();
        let ans = null;
        try { ans = JSON.parse(dec(raw)); } catch (e) { throw new Error('that code is not a reply'); }
        if (!ans || !ans.sdp) throw new Error('that code is not a reply');
        // ONE FAILED ATTEMPT MUST NOT EAT THE INVITE. Pressing CONNECT a second time with the
        // same reply used to hit "wrong state" and leave him redoing the whole exchange; if the
        // answer is already applied, re-arm the connection instead of failing.
        if (this._answerApplied === raw) {
            this._set('connecting', 'retrying the connection');
            try { this.pc.restartIce && this.pc.restartIce(); } catch (e) { }
            return true;
        }
        this._set('connecting', 'connecting to the other phone');
        await this.pc.setRemoteDescription({ type: 'answer', sdp: ans.sdp });
        this._answerApplied = raw;
        this.peerCand = this._candCount(ans.sdp);
        return true;
    }

    // ---------------------------------------------------------------- voice
    static micAvailable() {
        return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }

    async mic(on) {
        if (!this.pc) return false;
        if (!on) {
            this.micOn = false;
            if (this._voiceTrack) { try { this._voiceTrack.stop(); } catch (e) { } this._voiceTrack = null; }
            try { if (this._audioTr) await this._audioTr.sender.replaceTrack(null); } catch (e) { }
            return true;
        }
        if (!Net.micAvailable()) throw new Error('this browser will not give a web page the microphone');
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
        const track = stream.getAudioTracks()[0];
        this._voiceTrack = track;
        // swap the track into the transceiver that was already negotiated
        if (this._audioTr) { await this._audioTr.sender.replaceTrack(track); this._audioTr.direction = 'sendrecv'; }
        else this.pc.addTrack(track, stream);
        this.micOn = true;
        return true;
    }

    // the audio the other phone is sending, taken from the receiver rather than
    // waiting for an ontrack event (the transceiver is negotiated up front, so the
    // event has usually already fired by the time anyone turns a mic on)
    remoteAudio() {
        if (!this.pc) return null;
        try {
            const rec = this.pc.getReceivers().find((r) => r.track && r.track.kind === 'audio');
            if (!rec || !rec.track) return null;
            if (this._remoteStream && this._remoteStream.getAudioTracks()[0] === rec.track) return this._remoteStream;
            this._remoteStream = new MediaStream([rec.track]);
            return this._remoteStream;
        } catch (e) { return null; }
    }

    close() {
        try { if (this.dc) this.dc.close(); } catch (e) { }
        try { if (this.pc) this.pc.close(); } catch (e) { }
        this.dc = null; this.pc = null;
        this._set('idle');
    }
}
