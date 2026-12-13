// One audio route for the team sheets, both coaches and every match.
const AUDIO_RETRY_MS = 1800;
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.output = null;
        this.muted = false;
        this.timers = new Set();
        this.primed = false;
        this.pending = null;
        this.clock = null;
        for (const type of ['pointerdown','touchstart','touchend','keydown','click']) {
            document.addEventListener(type, event => {
                if (event.isTrusted) this.unlock();
            }, {capture:true, passive:true});
        }
        const renew = () => {
            this.primed = false;
            this.clock = null;
            if (document.hidden) {
                this.clearResume();
                this.stop();
            } else if (!this.muted && this.ctx && this.ctx.state !== 'closed') {
                // Auto can continue without a tap. Only resume an existing route.
                this.resume(this.ctx, true);
            }
        };
        document.addEventListener('visibilitychange', renew);
        window.addEventListener('pageshow', renew);
    }
    clearResume() {
        if (this.pending) clearTimeout(this.pending.timer);
        this.pending = null;
    }
    resume(ctx, automatic = false) {
        // A foreground attempt waiting on Safari permission must never swallow a tap.
        if (!automatic && this.pending?.automatic) this.clearResume();
        if (this.pending || ctx.state === 'running') return;
        const attempt = this.pending = {automatic};
        const finish = () => {
            // A late completion must not clear a more recent attempt.
            if (this.pending !== attempt) return;
            this.clearResume();
            if (ctx.state !== 'running') {
                this.primed = false;
                this.stop();
            }
        };
        attempt.timer = setTimeout(finish, AUDIO_RETRY_MS);
        try { Promise.resolve(ctx.resume()).then(finish, finish); }
        catch { finish(); }
    }
    unlock() {
        if (this.muted || document.hidden) return;
        // Safari can lose the underlying route even when the property still says playback.
        try {
            if (navigator.audioSession) navigator.audioSession.type = 'playback';
        } catch { /* Playback-session selection is optional. */ }
        try {
            let ctx = this.ctx;
            const now = performance.now();
            // A broken device route can leave the state "running" with a frozen clock.
            const stalled = ctx?.state === 'running' && this.clock &&
                ctx.currentTime === this.clock.time && now - this.clock.at >= AUDIO_RETRY_MS;
            if (ctx && (ctx.state === 'closed' || stalled)) {
                this.stop();
                this.clearResume();
                ctx.onstatechange = null;
                if (stalled) {
                    try { Promise.resolve(ctx.close()).catch(() => {}); } catch {}
                }
                ctx = this.ctx = this.clock = null;
            }
            if (!ctx) {
                const Audio = window.AudioContext || window.webkitAudioContext;
                if (!Audio) return;
                try { ctx = new Audio({latencyHint:'interactive'}); }
                catch { ctx = new Audio(); }
                this.ctx = ctx;
                this.primed = false;
                ctx.onstatechange = () => {
                    if (this.ctx !== ctx) return;
                    this.clock = null;
                    if (ctx.state === 'running') this.clearResume();
                    else this.primed = false;
                };
            }
            if (ctx.state !== 'running') this.clock = null;
            else if (this.clock?.time !== ctx.currentTime) this.clock = {time:ctx.currentTime, at:now};

            // Start a real source on the gesture stack, before any promise or timer.
            if (!this.primed) {
                try {
                    const primer = ctx.createBufferSource();
                    primer.buffer = ctx.createBuffer(1, 1, ctx.sampleRate || 44100);
                    primer.connect(ctx.destination);
                    primer.start(0);
                    this.primed = true;
                } catch { /* A failed primer must not prevent resume. */ }
            }
            this.resume(ctx);
        } catch { /* Audio may be disabled. Retry on the next gesture. */ }
    }
    later(fn, ms) {
        if (this.muted || document.hidden) return;
        const timer = setTimeout(() => {
            this.timers.delete(timer);
            fn();
        }, ms);
        this.timers.add(timer);
    }
    stop() {
        for (const timer of this.timers) clearTimeout(timer);
        this.timers.clear();
        // Keep Safari's unlocked context. Old voices cannot reach the new output.
        try { this.output?.disconnect(); } catch {}
        this.output = null;
    }
    setMuted(muted) {
        if (this.muted === muted) return;
        this.muted = muted;
        if (muted) {
            this.stop();
            this.clearResume();
            this.primed = false;
        } else {
            // The capture listener ran while muted. Unlock inside this click.
            this.unlock();
            this.playTone(740, 'triangle', .16, .1);
        }
    }
    play(draw) {
        const ctx = this.ctx;
        if (this.muted || document.hidden || !ctx) return;
        // The audio clock holds scheduled voices during resume. Start the first
        // cue now, without waiting for a promise or delaying gameplay.
        if (ctx.state !== 'running' && !this.pending) return;
        try {
            if (!this.output) {
                const output = ctx.createGain();
                output.connect(ctx.destination);
                this.output = output;
            }
            draw(ctx);
        } catch { /* A failed node must never interrupt the match. */ }
    }
    playTone(freq, type, duration, vol=0.1) {
        this.play(ctx => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, ctx.currentTime);
            gain.gain.setValueAtTime(vol, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(this.output);
            osc.start();
            osc.stop(ctx.currentTime + duration);
        });
    }
    playNoise(duration, vol=0.2) {
        this.play(ctx => {
            const bufferSize = ctx.sampleRate * duration;
            const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
            const noise = ctx.createBufferSource();
            noise.buffer = buffer;
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(vol, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
            noise.connect(gain);
            gain.connect(this.output);
            noise.start();
        });
    }
    diceTick() { this.playNoise(.035, .075); this.playTone(480 + Math.random()*240, 'triangle', .05, .06); }
    heartbeat() {
        this.playTone(132,'sine',.15,.16);
        this.later(() => this.playTone(106,'sine',.12,.11),135);
    }
    gasp() {
        this.playNoise(.23,.09);
        this.playTone(330,'sine',.18,.09);
        this.later(() => this.playTone(247,'sine',.29,.08),110);
    }
    step() { this.playTone(280,'triangle',.12,.07); }
    cheer() {
        this.play(ctx => {
            const t = ctx.currentTime;
            const buffer = ctx.createBuffer(1,ctx.sampleRate*1.4,ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
            const noise = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), volume = ctx.createGain();
            noise.buffer = buffer;
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(550,t);
            filter.frequency.linearRampToValueAtTime(1000,t+.4);
            volume.gain.setValueAtTime(0,t);
            volume.gain.linearRampToValueAtTime(.14,t+.24);
            volume.gain.exponentialRampToValueAtTime(.001,t+1.4);
            noise.connect(filter).connect(volume).connect(this.output);
            noise.start();
        });
    }
    success() { this.playTone(600, 'sine', 0.1, 0.1); this.later(() => this.playTone(800, 'sine', 0.2, 0.1), 100); }
    fail() { this.playTone(300, 'sawtooth', 0.23, 0.05); }
    tackle() { this.playNoise(0.2, 0.3); this.playTone(150, 'square', 0.16, 0.07); }
    fanfare() { [440, 554, 659, 880].forEach((f, i) => this.later(() => this.playTone(f, 'sine', 0.3, 0.15), i * 150)); }
    injury() {
        if (this.muted) return;
        this.playTone(160, 'sawtooth', 0.18, 0.07);
        this.later(() => this.playTone(110, 'square', 0.22, 0.055), 90);
        this.later(() => this.playNoise(0.15, 0.18), 40);
    }
    turnStart() {
        this.playTone(1046.50, 'sine', 0.3, 0.05); // C6
        this.later(() => this.playTone(1318.51, 'sine', 0.6, 0.05), 100); // E6
    }
    startWhistle() {
        this.play(ctx => {
            const t = ctx.currentTime;
            const duration = 0.5;

            // 1. Main Tone
            const toneOsc = ctx.createOscillator();
            toneOsc.type = 'sine';

            // Vibrato: LFO modifying the frequency
            const lfo = ctx.createOscillator();
            lfo.type = 'sine';
            lfo.frequency.setValueAtTime(45, t); // faster vibrato
            const lfoGain = ctx.createGain();
            lfoGain.gain.setValueAtTime(200, t); // deeper freq modulation

            lfo.connect(lfoGain);
            lfoGain.connect(toneOsc.frequency);

            toneOsc.frequency.setValueAtTime(2300, t);
            toneOsc.frequency.linearRampToValueAtTime(2600, t + 0.05);
            toneOsc.frequency.linearRampToValueAtTime(2450, t + duration);

            // 2. Breath Noise
            const bufferSize = ctx.sampleRate * duration;
            const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
            const data = noiseBuffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

            const noiseSource = ctx.createBufferSource();
            noiseSource.buffer = noiseBuffer;

            const bpf = ctx.createBiquadFilter();
            bpf.type = 'bandpass';
            bpf.frequency.value = 2500;
            bpf.Q.value = 3;
            noiseSource.connect(bpf);

            // 3. Gain Envelope
            const masterGain = ctx.createGain();
            masterGain.gain.setValueAtTime(0, t);
            masterGain.gain.linearRampToValueAtTime(0.075, t + 0.02); // sharper attack
            masterGain.gain.setValueAtTime(0.075, t + 0.3); // hold
            masterGain.gain.exponentialRampToValueAtTime(0.01, t + duration); // clean fade

            const noiseGain = ctx.createGain();
            noiseGain.gain.value = 0.9; // increased noise presence
            bpf.connect(noiseGain);
            noiseGain.connect(masterGain);
            toneOsc.connect(masterGain);

            masterGain.connect(this.output);

            toneOsc.start(t);
            lfo.start(t);
            noiseSource.start(t);

            toneOsc.stop(t + duration);
            lfo.stop(t + duration);
            noiseSource.stop(t + duration);
        });
    }
}
window.FurbowlSound = new SoundEngine();
