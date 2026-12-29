// Peer to peer, no server of ours. Two phones, one match.
//
// Signalling is manual on purpose: the host's offer travels inside a URL fragment
// (no server ever sees it) and the guest's answer comes back as a short code. That
// costs two taps in whatever chat they are already in, and it cannot go down.
//
// ICE servers are one constant so a relay can be dropped in without touching
// anything else. TURN is empty on purpose: the free public relay that used to work
// (openrelay.metered.ca with the old public credentials) no longer hands out relay
// candidates - it now wants an account and an API key - and an account is exactly
// what this is not allowed to need.

const ICE = [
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
        const pc = new RTCPeerConnection({ iceServers: ICE, iceCandidatePoolSize: 2 });
        pc.onconnectionstatechange = () => {
            const s = pc.connectionState;
            if (s === 'connected') this._set('connected');
            else if (s === 'failed') this._set('failed', 'the phones could not reach each other (strict network, no relay available)');
            else if (s === 'disconnected') this._set('failed', 'connection dropped');
        };
        pc.oniceconnectionstatechange = () => {
            if (pc.iceConnectionState === 'failed') this._set('failed', 'network path failed (strict NAT on one side, no relay available)');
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

    _gather(pc) {
        return new Promise((resolve) => {
            if (pc.iceGatheringState === 'complete') return resolve();
            const done = () => resolve();
            pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') done(); });
            setTimeout(done, 2500);   // never hang: a partial candidate list usually still connects
        });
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
        await this._gather(pc);
        const payload = enc(JSON.stringify({ v: 1, sdp: pc.localDescription.sdp, name: this._name }));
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
        await this._gather(pc);
        return enc(JSON.stringify({ v: 1, sdp: pc.localDescription.sdp, name: this._name }));
    }

    // host: takes the code the guest sent back
    async acceptAnswer(code) {
        if (!this.pc) throw new Error('no invite is open');
        let ans = null;
        try { ans = JSON.parse(dec(String(code || '').trim())); } catch (e) { throw new Error('that code is not a reply'); }
        if (!ans || !ans.sdp) throw new Error('that code is not a reply');
        this._set('connecting', 'connecting to the other phone');
        await this.pc.setRemoteDescription({ type: 'answer', sdp: ans.sdp });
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
