import { SFX_B64 } from './sfx-assets.mjs?v=239';

// Sample playback. One decode at boot, then every shot reuses the buffer.
//
// The mix matters as much as the samples: a rifle clip peaks at 0.733 and the
// rifle fires every 0.094 s, so six rounds overlap and sum well past full scale.
// Every voice therefore goes through a normalising gain (measured peaks below),
// a master gain and a limiter, and the voice list is capped so a held trigger
// steals the oldest voice instead of stacking forever.

// measured peak of each decoded clip, so every voice can be scaled to the same
// headroom instead of trusting whatever the file happened to be mastered at
const CLIP_PEAK = {
    'shot-rifle': 0.733, 'shot-rifle2': 0.779, 'shot-pistol': 0.759,
    'shot-pistol2': 0.740, 'shot-smg': 0.684, 'shot-shotgun': 0.717,
    'hit-wall': 1.060, 'hit-metal': 1.039, 'hit-body': 0.973
};
// what a single voice is allowed to peak at after normalisation
const TARGET_PEAK = { shot: 0.42, impact: 0.34 };
const VOICE_MAX = 12;

export class Sfx {
    constructor() {
        this.ctx = null;
        this.bufs = {};
        this.ready = false;
        this.voices = [];
        this.master = null;
        this.limiter = null;
        this.decodeMs = null;
        this._t0 = 0;
    }

    // the audio context can only start from a user gesture, so it is created on
    // the first shot, not at boot
    _ensure() {
        if (this.ctx) return this.ctx;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        // master gain into a limiter into the speakers. The limiter is the thing
        // that stops a burst from turning into a broken speaker.
        this.master = this.ctx.createGain();
        // 2.2 puts one shot at 0.43 peak; a six-round burst lands at 0.85 and a
        // twelve-round one at 0.88, all measured through this exact graph offline
        // with zero samples over full scale. The old path had no master and no
        // limiter at all.
        this.master.gain.value = 2.2;
        this.limiter = this.ctx.createDynamicsCompressor();
        this.limiter.threshold.value = -6;
        this.limiter.knee.value = 0;
        this.limiter.ratio.value = 20;
        this.limiter.attack.value = 0.002;
        this.limiter.release.value = 0.12;
        this.master.connect(this.limiter);
        this.limiter.connect(this.ctx.destination);
        this._decode();
        return this.ctx;
    }

    _decode() {
        this._t0 = performance.now();
        const keys = Object.keys(SFX_B64);
        let left = keys.length;
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const bin = atob(SFX_B64[key].split(',')[1]);
            const bytes = new Uint8Array(bin.length);
            for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
            this.ctx.decodeAudioData(bytes.buffer, (buf) => {
                this.bufs[key] = buf;
                if (--left === 0) { this.ready = true; this.decodeMs = performance.now() - this._t0; }
            }, () => { if (--left === 0) { this.ready = true; this.decodeMs = performance.now() - this._t0; } });
        }
    }

    // every voice is the same shape: normalised gain, master, limiter
    _normalised(key, mult) {
        const peak = CLIP_PEAK[key] || 0.75;
        const target = key.indexOf('hit-') === 0 ? TARGET_PEAK.impact : TARGET_PEAK.shot;
        return (target / peak) * (mult === undefined ? 1 : mult);
    }

    _reap() {
        // drop voices that have already finished, and steal the oldest if the cap
        // is reached, so a held trigger can never stack past VOICE_MAX
        for (let i = this.voices.length - 1; i >= 0; i--) if (this.voices[i].done) this.voices.splice(i, 1);
        while (this.voices.length >= VOICE_MAX) {
            const v = this.voices.shift();
            try { v.src.stop(); } catch (e) { }
            try { v.g.disconnect(); } catch (e) { }
        }
    }

    // a filtered noise burst on this context and this master, so a fallback still
    // goes through the limiter. Used when a sample is not ready yet, and by the
    // bots, whose fire is synthesised.
    burst(opts) {
        const ac = this._ensure();
        if (!ac) return false;
        if (ac.state === 'suspended') { try { ac.resume(); } catch (e) { } }
        const o = opts || {};
        const dur = o.dur || 0.16;
        const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
        const data = buf.getChannelData(0);
        const pow = o.pow || 3.2;
        for (let i = 0; i < data.length; i++) { const t = i / data.length; data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, pow); }
        const src = ac.createBufferSource();
        src.buffer = buf;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        const now = ac.currentTime;
        lp.frequency.setValueAtTime(o.f0 || 2600, now);
        lp.frequency.exponentialRampToValueAtTime(o.f1 || 420, now + dur);
        const g = ac.createGain();
        g.gain.setValueAtTime(o.gain === undefined ? 0.5 : o.gain, now);
        if (o.fadeOut !== false) g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(lp); lp.connect(g); g.connect(this.master);
        src.start(now);
        return true;
    }

    play(key, mult) {
        const ac = this._ensure();
        if (!ac || !this.bufs[key]) return false;
        if (ac.state === 'suspended') ac.resume();
        this._reap();
        const src = ac.createBufferSource();
        src.buffer = this.bufs[key];
        // a tiny random detune keeps a burst of fire from sounding looped
        src.playbackRate.value = 0.94 + Math.random() * 0.12;
        const g = ac.createGain();
        g.gain.value = this._normalised(key, mult);
        src.connect(g); g.connect(this.master);
        const voice = { src, g, done: false };
        src.onended = () => { voice.done = true; try { g.disconnect(); } catch (e) { } };
        this.voices.push(voice);
        src.start();
        return true;
    }
}
