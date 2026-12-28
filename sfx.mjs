import { SFX_B64 } from './sfx-assets.mjs?v=168';

// Sample playback. One decode at boot, then every shot reuses the buffer: the
// synthesised noise burst this replaces was the reason a gunshot sounded like a
// hiss rather than a gun.
export class Sfx {
    constructor() {
        this.ctx = null;
        this.bufs = {};
        this.ready = false;
        this.voices = [];
    }

    // the audio context can only start from a user gesture, so it is created on the
    // first shot, not at boot
    _ensure() {
        if (this.ctx) return this.ctx;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this._decode();
        return this.ctx;
    }

    _decode() {
        const keys = Object.keys(SFX_B64);
        let left = keys.length;
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const bin = atob(SFX_B64[key].split(',')[1]);
            const bytes = new Uint8Array(bin.length);
            for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
            this.ctx.decodeAudioData(bytes.buffer, (buf) => {
                this.bufs[key] = buf;
                if (--left === 0) this.ready = true;
            }, () => { if (--left === 0) this.ready = true; });
        }
    }

    play(key, gainVal) {
        const ac = this._ensure();
        if (!ac || !this.bufs[key]) return false;
        if (ac.state === 'suspended') ac.resume();
        const src = ac.createBufferSource();
        src.buffer = this.bufs[key];
        // a tiny random detune and level keeps a burst of fire from sounding looped
        src.playbackRate.value = 0.94 + Math.random() * 0.12;
        const g = ac.createGain();
        g.gain.value = gainVal === undefined ? 0.75 : gainVal;
        src.connect(g); g.connect(ac.destination);
        src.start();
        return true;
    }
}
