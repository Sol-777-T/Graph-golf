/**
 * Graph Golf - Web Audio Synthesizer Module
 * Dynamic sound effects synthesized in real-time. Zero external assets.
 */

const GameAudio = (() => {
    let ctx = null;
    let enabled = true;

    function init() {
        if (ctx) return;
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            ctx = new AudioContextClass();
        } catch (e) {
            console.warn("Web Audio API not supported in this browser.", e);
        }
    }

    function toggle(state) {
        enabled = state;
        if (enabled && ctx && ctx.state === 'suspended') {
            ctx.resume();
        }
    }

    function isEnabled() {
        return enabled;
    }

    // Play a golf swing / launch swoosh
    function playLaunch() {
        if (!enabled) return;
        init();
        if (ctx.state === 'suspended') ctx.resume();

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(80, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.3);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(200, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(2000, ctx.currentTime + 0.3);

        gain.gain.setValueAtTime(0.01, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

        osc.start();
        osc.stop(ctx.currentTime + 0.3);
    }

    // Play a gentle neon hum while flying
    function playHum(frequency = 300) {
        if (!enabled) return null;
        init();
        if (ctx.state === 'suspended') ctx.resume();

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(frequency, ctx.currentTime);

        gain.gain.setValueAtTime(0.04, ctx.currentTime);

        osc.start();
        
        return {
            updateFrequency: (f) => {
                if (ctx && osc) {
                    osc.frequency.setTargetAtTime(Math.max(50, Math.min(1000, f)), ctx.currentTime, 0.05);
                }
            },
            stop: () => {
                try {
                    gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
                    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
                    osc.stop(ctx.currentTime + 0.15);
                } catch (e) {}
            }
        };
    }

    // Play a collision crash
    function playCrash() {
        if (!enabled) return;
        init();
        if (ctx.state === 'suspended') ctx.resume();

        // White noise node
        const bufferSize = ctx.sampleRate * 0.4; // 0.4 seconds
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.4);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

        // Low synth thump helper
        const subOsc = ctx.createOscillator();
        const subGain = ctx.createGain();
        subOsc.type = 'sawtooth';
        subOsc.frequency.setValueAtTime(120, ctx.currentTime);
        subOsc.frequency.linearRampToValueAtTime(40, ctx.currentTime + 0.2);
        subGain.gain.setValueAtTime(0.25, ctx.currentTime);
        subGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        subOsc.connect(subGain);
        subGain.connect(ctx.destination);

        noise.start();
        subOsc.start();
        noise.stop(ctx.currentTime + 0.4);
        subOsc.stop(ctx.currentTime + 0.25);
    }

    // Play water splash
    function playSplash() {
        if (!enabled) return;
        init();
        if (ctx.state === 'suspended') ctx.resume();

        // White noise splash
        const bufferSize = ctx.sampleRate * 0.5;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(2500, ctx.currentTime + 0.3);
        filter.Q.setValueAtTime(3, ctx.currentTime);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);

        // Sine wave bubbly rising pitch
        const bubble = ctx.createOscillator();
        const bubbleGain = ctx.createGain();
        bubble.type = 'sine';
        bubble.frequency.setValueAtTime(150, ctx.currentTime);
        bubble.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.25);
        bubbleGain.gain.setValueAtTime(0.1, ctx.currentTime);
        bubbleGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        bubble.connect(bubbleGain);
        bubbleGain.connect(ctx.destination);

        noise.start();
        bubble.start();
        noise.stop(ctx.currentTime + 0.5);
        bubble.stop(ctx.currentTime + 0.25);
    }

    // Play level completed win fanfare (chime melody)
    function playWin() {
        if (!enabled) return;
        init();
        if (ctx.state === 'suspended') ctx.resume();

        const tempo = 0.12; // beat time
        const notes = [
            { f: 523.25, d: 1 },  // C5
            { f: 659.25, d: 1 },  // E5
            { f: 783.99, d: 1 },  // G5
            { f: 1046.50, d: 3.5 } // C6
        ];

        let timeOffset = ctx.currentTime;
        notes.forEach((note) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const filter = ctx.createBiquadFilter();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(note.f, timeOffset);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(1500, timeOffset);

            gain.gain.setValueAtTime(0.12, timeOffset);
            gain.gain.setValueAtTime(0.12, timeOffset + note.d * tempo - 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, timeOffset + note.d * tempo);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);

            osc.start(timeOffset);
            osc.stop(timeOffset + note.d * tempo);

            // Add a little subtle high sine wave echo for sparkles
            const shimmer = ctx.createOscillator();
            const shimmerGain = ctx.createGain();
            shimmer.type = 'sine';
            shimmer.frequency.setValueAtTime(note.f * 2, timeOffset);
            shimmerGain.gain.setValueAtTime(0.03, timeOffset);
            shimmerGain.gain.exponentialRampToValueAtTime(0.001, timeOffset + note.d * tempo * 0.8);
            shimmer.connect(shimmerGain);
            shimmerGain.connect(ctx.destination);
            shimmer.start(timeOffset);
            shimmer.stop(timeOffset + note.d * tempo);

            timeOffset += note.d * tempo;
        });
    }

    // Play keypress click
    function playClick() {
        if (!enabled) return;
        init();
        if (ctx.state === 'suspended') ctx.resume();

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'sine';
        osc.frequency.setValueAtTime(1000, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.05);

        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

        osc.start();
        osc.stop(ctx.currentTime + 0.06);
    }

    // Play error buzz
    function playError() {
        if (!enabled) return;
        init();
        if (ctx.state === 'suspended') ctx.resume();

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(120, ctx.currentTime);
        osc2.frequency.setValueAtTime(122, ctx.currentTime); // detuned

        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 0.15);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);

        osc1.start();
        osc2.start();
        osc1.stop(ctx.currentTime + 0.2);
        osc2.stop(ctx.currentTime + 0.2);
    }

    return {
        toggle,
        isEnabled,
        playLaunch,
        playHum,
        playCrash,
        playSplash,
        playWin,
        playClick,
        playError
    };
})();
