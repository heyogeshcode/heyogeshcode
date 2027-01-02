/**
 * Wing Dash — tiny Web Audio synth.
 * Every sound is shaped in code; no audio files, no duplicate sound effects.
 * The AudioContext is only created after a real tap/click/key press so phones
 * stay happy. A gentle compressor keeps the mix soft and clip-free.
 */
(function (global) {
    'use strict';

    var ctx = null;
    var master = null;
    var compressor = null;
    var noiseBuffer = null;
    var muted = false;
    var MASTER_LEVEL = 0.62;

    function AudioCtor() {
        return global.AudioContext || global.webkitAudioContext || null;
    }

    function isSupported() {
        return !!AudioCtor();
    }

    function ensureContext() {
        if (muted) return null;
        var Ctor = AudioCtor();
        if (!Ctor) return null;

        if (!ctx) {
            try {
                ctx = new Ctor();
                master = ctx.createGain();
                master.gain.value = MASTER_LEVEL;

                compressor = ctx.createDynamicsCompressor();
                compressor.threshold.value = -20;
                compressor.knee.value = 24;
                compressor.ratio.value = 5;
                compressor.attack.value = 0.004;
                compressor.release.value = 0.22;

                master.connect(compressor);
                compressor.connect(ctx.destination);

                noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.7), ctx.sampleRate);
                var channel = noiseBuffer.getChannelData(0);
                for (var i = 0; i < channel.length; i += 1) {
                    channel[i] = Math.random() * 2 - 1;
                }
            } catch (error) {
                ctx = null;
                master = null;
                return null;
            }
        }

        if (ctx.state === 'suspended') {
            try { ctx.resume(); } catch (error) { /* ignored */ }
        }
        return ctx;
    }

    /** Shape one oscillator note. */
    function tone(options) {
        if (!ctx) return;
        var start = options.start;
        var dur = options.dur;
        var peak = Math.max(0.0002, options.gain);
        var attack = options.attack === undefined ? 0.008 : options.attack;

        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = options.type || 'sine';
        osc.frequency.setValueAtTime(options.freq, start);

        if (options.to) {
            var glideEnd = start + (options.glide || dur);
            osc.frequency.exponentialRampToValueAtTime(Math.max(20, options.to), glideEnd);
        }

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(gain);
        if (options.lowpass) {
            var filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(options.lowpass, start);
            filter.Q.value = 0.4;
            gain.connect(filter);
            filter.connect(master);
        } else {
            gain.connect(master);
        }

        osc.start(start);
        osc.stop(start + dur + 0.04);
    }

    /** Shape one filtered noise puff. */
    function noise(options) {
        if (!ctx || !noiseBuffer) return;
        var start = options.start;
        var dur = options.dur;
        var peak = Math.max(0.0002, options.gain);
        var attack = options.attack === undefined ? 0.008 : options.attack;

        var source = ctx.createBufferSource();
        source.buffer = noiseBuffer;

        var filter = ctx.createBiquadFilter();
        filter.type = options.type || 'bandpass';
        filter.frequency.setValueAtTime(options.freq || 900, start);
        if (options.to) {
            filter.frequency.exponentialRampToValueAtTime(Math.max(40, options.to), start + dur);
        }
        filter.Q.value = options.q === undefined ? 0.8 : options.q;

        var gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);

        source.start(start);
        source.stop(start + dur + 0.03);
    }

    var sounds = {
        click: function (t) {
            tone({ freq: 620, to: 760, type: 'triangle', start: t, dur: 0.075, gain: 0.085, attack: 0.004 });
            tone({ freq: 1240, to: 1380, type: 'sine', start: t, dur: 0.045, gain: 0.022, attack: 0.004 });
        },

        start: function (t) {
            [392.0, 523.25, 659.25, 783.99].forEach(function (freq, index) {
                tone({
                    freq: freq,
                    type: index % 2 === 0 ? 'triangle' : 'sine',
                    start: t + index * 0.075,
                    dur: 0.2,
                    gain: 0.1,
                    attack: 0.012
                });
            });
            tone({ freq: 196, to: 261.63, type: 'sine', start: t, dur: 0.36, gain: 0.045, attack: 0.04 });
            noise({ type: 'highpass', freq: 2600, start: t, dur: 0.22, gain: 0.02, attack: 0.05 });
        },

        flap: function (t) {
            noise({ type: 'bandpass', freq: 700, to: 1500, q: 0.7, start: t, dur: 0.105, gain: 0.065, attack: 0.012 });
            tone({ freq: 370, to: 540, type: 'sine', start: t, dur: 0.09, gain: 0.07, attack: 0.008 });
            tone({ freq: 740, to: 1080, type: 'triangle', start: t + 0.01, dur: 0.06, gain: 0.024, attack: 0.006 });
        },

        score: function (t) {
            tone({ freq: 987.77, type: 'sine', start: t, dur: 0.2, gain: 0.085, attack: 0.008 });
            tone({ freq: 1975.53, type: 'sine', start: t, dur: 0.12, gain: 0.022, attack: 0.006 });
            tone({ freq: 1318.51, type: 'sine', start: t + 0.085, dur: 0.26, gain: 0.095, attack: 0.008 });
            tone({ freq: 2637.02, type: 'sine', start: t + 0.085, dur: 0.16, gain: 0.02, attack: 0.006 });
        },

        hit: function (t) {
            tone({ freq: 175, to: 58, type: 'sine', start: t, dur: 0.18, gain: 0.2, attack: 0.004 });
            tone({ freq: 110, to: 46, type: 'triangle', start: t, dur: 0.14, gain: 0.085, attack: 0.004 });
            noise({ type: 'lowpass', freq: 650, to: 180, q: 0.5, start: t, dur: 0.1, gain: 0.1, attack: 0.004 });
        },

        fall: function (t) {
            tone({ freq: 640, to: 185, type: 'sine', start: t, dur: 0.48, gain: 0.078, attack: 0.02, glide: 0.46 });
            tone({ freq: 320, to: 92, type: 'triangle', start: t, dur: 0.46, gain: 0.032, attack: 0.03, glide: 0.44 });
        },

        gameover: function (t) {
            [392.0, 329.63, 261.63].forEach(function (freq, index) {
                tone({
                    freq: freq,
                    type: 'triangle',
                    start: t + index * 0.13,
                    dur: 0.3,
                    gain: 0.075,
                    attack: 0.012
                });
                tone({
                    freq: freq / 2,
                    type: 'sine',
                    start: t + index * 0.13,
                    dur: 0.3,
                    gain: 0.032,
                    attack: 0.02
                });
            });
        },

        newbest: function (t) {
            [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach(function (freq, index) {
                tone({
                    freq: freq,
                    type: index < 2 ? 'triangle' : 'sine',
                    start: t + index * 0.085,
                    dur: 0.3,
                    gain: 0.085,
                    attack: 0.008
                });
                tone({
                    freq: freq * 2,
                    type: 'sine',
                    start: t + index * 0.085 + 0.01,
                    dur: 0.16,
                    gain: 0.02,
                    attack: 0.006
                });
            });
            noise({ type: 'highpass', freq: 4200, start: t + 0.26, dur: 0.38, gain: 0.022, attack: 0.08 });
        }
    };

    function play(name) {
        if (muted) return;
        var sound = sounds[name];
        if (!sound) return;
        var context = ensureContext();
        if (!context) return;
        try {
            sound(context.currentTime + 0.006);
        } catch (error) {
            // Audio is a nice-to-have; gameplay must never stop for it.
        }
    }

    /** Call from a real user gesture before the first sound. */
    function unlock() {
        ensureContext();
    }

    function setMuted(value) {
        muted = value === true;
        if (!muted) {
            // Only restore gain if audio was already unlocked by a real gesture.
            if (ctx && ctx.state === 'suspended') {
                try { ctx.resume(); } catch (error) { /* ignored */ }
            }
            if (ctx && master) {
                var now = ctx.currentTime;
                master.gain.cancelScheduledValues(now);
                master.gain.setTargetAtTime(MASTER_LEVEL, now, 0.015);
            }
        } else if (ctx && master) {
            var time = ctx.currentTime;
            master.gain.cancelScheduledValues(time);
            master.gain.setTargetAtTime(0.0001, time, 0.012);
        }
    }

    function isMuted() {
        return muted;
    }

    global.WingDashAudio = {
        play: play,
        unlock: unlock,
        setMuted: setMuted,
        isMuted: isMuted,
        isSupported: isSupported,
        _sounds: Object.keys(sounds)
    };
})(window);
