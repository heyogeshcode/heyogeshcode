/**
 * Wing Dash — an original single-player tap-to-fly game.
 * Everything is procedural: Canvas 2D art, delta-time physics, synthesized
 * sound and a tiny cookie save. No libraries, no build step, no copied assets.
 */
(function () {
    'use strict';

    var Storage = window.WingDashStorage;
    var Sound = window.WingDashAudio;
    var TAU = Math.PI * 2;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    /* ---------------------------------------------------------------------- */
    /* Palette — shared with the portfolio                                    */
    /* ---------------------------------------------------------------------- */

    var COLORS = {
        ink: '#0b0c10',
        inkSoft: '#30343d',
        muted: '#656b78',
        line: '#e7e8e3',
        lineStrong: '#cfd2ca',
        white: '#ffffff',
        paper: '#fbfbf9',
        cobalt: '#1847f2',
        cobaltDeep: '#0d2fb8',
        sky: '#eef2ff',
        skyStrong: '#dbe4ff',
        butter: '#ffe27a',
        butterSoft: '#fff3c4',
        coral: '#ff7557',
        coralDeep: '#d94a2f',
        pink: '#ff9bb5',
        mint: '#7ddcae',
        mintDeep: '#2e9d74',
        wood: '#f6d7a8',
        woodDark: '#d59b58',
        silver: '#d5dbe8',
        silverDark: '#96a1b9'
    };

    /* Eight distinct giant pencils: four barrel patterns, three end styles
       (eraser, coloured eraser, cap + clip), each with its own imprint. */
    var PENCIL_SCHEMES = [
        {
            name: 'Cobalt', mark: 'HB', pattern: 'stripes', end: 'eraser',
            main: '#1847f2', light: '#7a97ff', dark: '#0d2fb8', lead: '#071650',
            eraser: ['#ffc1d0', '#ff9bb5', '#e77b95'], markColor: '#ffffff'
        },
        {
            name: 'Coral', mark: '2B', pattern: 'dots', end: 'mint',
            main: '#ff7557', light: '#ffb09c', dark: '#d94a2f', lead: '#6f2415',
            eraser: ['#c9f6e3', '#98e5c3', '#65c9a0'], markColor: '#ffffff'
        },
        {
            name: 'Mint', mark: 'WING', pattern: 'zigzag', end: 'eraser',
            main: '#62d3a4', light: '#b8f4da', dark: '#2e9d74', lead: '#0f4733',
            eraser: ['#ffc1d0', '#ff9bb5', '#e77b95'], markColor: '#0f4733'
        },
        {
            name: 'Butter', mark: 'No.2', pattern: 'stars', end: 'eraser',
            main: '#ffd95c', light: '#fff2ad', dark: '#d9a51e', lead: '#5c4708',
            eraser: ['#ffc1d0', '#ff9bb5', '#e77b95'], markColor: '#5c4708'
        },
        {
            name: 'Pink', mark: 'ART', pattern: 'chevron', end: 'cap',
            main: '#ff83a8', light: '#ffbdd1', dark: '#d9537d', lead: '#6d1f39',
            eraser: ['#ffc1d0', '#ff9bb5', '#e77b95'], markColor: '#6d1f39'
        },
        {
            name: 'Violet', mark: '6B', pattern: 'waves', end: 'mint',
            main: '#8a63ff', light: '#bca6ff', dark: '#5b37cf', lead: '#28155f',
            eraser: ['#c9f6e3', '#98e5c3', '#65c9a0'], markColor: '#ffffff'
        },
        {
            name: 'Teal', mark: 'SKY', pattern: 'stripes', end: 'cap',
            main: '#25b8c9', light: '#8ae6ef', dark: '#0f7f90', lead: '#053942',
            eraser: ['#c9f6e3', '#98e5c3', '#65c9a0'], markColor: '#ffffff'
        },
        {
            name: 'Tangerine', mark: '4B', pattern: 'dots', end: 'butter',
            main: '#ff9b3d', light: '#ffc98c', dark: '#d96f14', lead: '#5e2d07',
            eraser: ['#fff1b8', '#ffe27a', '#e3bd45'], markColor: '#5e2d07'
        }
    ];
    var PENCIL_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 1, 4, 0, 5, 2, 7, 3, 6];

    /* ---------------------------------------------------------------------- */
    /* World constants (world height is always 720; width follows viewport)   */
    /* ---------------------------------------------------------------------- */

    var WORLD_H = 720;
    var GROUND_H = 84;
    var GY = WORLD_H - GROUND_H;          // ground line
    var CONE_H = 46;                       // sharpened part of each pencil
    var PENCIL_HALF = 34;                  // visual half-width of the barrel
    var COLLIDE_HALF = 28;                 // forgiving horizontal hitbox
    var HIT_R = 15;                        // forgiving round bird hitbox
    var GRAVITY = 1580;
    var FLAP_VY = -470;
    var MAX_FALL = 760;
    var SPEED_START = 252;
    var SPEED_STEP = 4;
    var SPEED_MAX = 372;
    var GAP_START = 240;
    var GAP_MIN = 186;
    var FIXED_DT = 1 / 120;
    var BLINK_DUR = 0.14;

    /* ---------------------------------------------------------------------- */
    /* Helpers                                                                */
    /* ---------------------------------------------------------------------- */

    function clamp(value, min, max) {
        return Math.min(max, Math.max(min, value));
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function mod(value, span) {
        return ((value % span) + span) % span;
    }

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function pick(list) {
        return list[Math.floor(Math.random() * list.length)];
    }

    function hash(n) {
        var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
        return x - Math.floor(x);
    }

    function rgba(hex, alpha) {
        var n = parseInt(hex.slice(1), 16);
        return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
    }

    function easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    function isFlapKey(event) {
        return event.code === 'Space' || event.code === 'ArrowUp' || event.key === ' ' ||
            event.key === 'Spacebar' || event.key === 'ArrowUp' || event.key === 'Up';
    }

    /* ---------------------------------------------------------------------- */
    /* DOM                                                                    */
    /* ---------------------------------------------------------------------- */

    var homeScreen = document.getElementById('homeScreen');
    var startBtn = document.getElementById('startBtn');
    var previewCanvas = document.getElementById('previewCanvas');
    var homeBest = document.getElementById('homeBest');
    var homeGames = document.getElementById('homeGames');
    var topRuns = document.getElementById('topRuns');

    var gameLayer = document.getElementById('gameLayer');
    var gameCanvas = document.getElementById('gameCanvas');
    var scoreValue = document.getElementById('scoreValue');
    var hudScore = document.getElementById('hudScore');
    var gameBest = document.getElementById('gameBest');
    var muteBtn = document.getElementById('muteBtn');
    var pauseBtn = document.getElementById('pauseBtn');
    var homeBtn = document.getElementById('homeBtn');
    var flapHint = document.getElementById('flapHint');

    var pauseOverlay = document.getElementById('pauseOverlay');
    var resumeBtn = document.getElementById('resumeBtn');
    var pauseRestartBtn = document.getElementById('pauseRestartBtn');
    var pauseHomeBtn = document.getElementById('pauseHomeBtn');
    var pauseCard = pauseOverlay.querySelector('.overlay-card');

    var gameoverOverlay = document.getElementById('gameoverOverlay');
    var gameoverCard = gameoverOverlay.querySelector('.overlay-card');
    var finalScore = document.getElementById('finalScore');
    var finalBest = document.getElementById('finalBest');
    var newBestBadge = document.getElementById('newBestBadge');
    var gameoverNote = document.getElementById('gameoverNote');
    var resultNote = document.getElementById('resultNote');
    var retryBtn = document.getElementById('retryBtn');
    var homeOverBtn = document.getElementById('homeOverBtn');
    var liveRegion = document.getElementById('liveRegion');

    var pctx = previewCanvas.getContext('2d');
    var gctx = gameCanvas.getContext('2d');

    /* ---------------------------------------------------------------------- */
    /* State                                                                  */
    /* ---------------------------------------------------------------------- */

    var save = Storage.load();
    var mode = 'home';               // home | ready | playing | paused | dying | gameover
    var pausedFrom = null;           // ready | playing
    var gameDpr = 1;
    var gameScale = 1;
    var gameW = 1000;                // logical world width for current viewport
    var gameCssW = 0;
    var gameCssH = 0;
    var previewDpr = 1;
    var previewW = 900;
    var previewH = 360;
    var previewCssW = 0;
    var previewCssH = 0;

    var ambient = { scroll: 0, time: 0 };
    var run = createRun();
    var runCounter = 0;
    var bird = createBird();
    var previewBird = { x: 180, y: 110, angle: 0, wingPhase: 0, wingKick: 0.2, blink: 0 };
    var timers = [];
    var lastFrame = 0;
    var accumulator = 0;
    var previewTime = 0;
    var skyCache = null;
    var groundCache = null;

    function createRun() {
        return {
            id: 0,
            score: 0,
            gates: [],
            particles: [],
            floaters: [],
            speed: SPEED_START,
            gap: GAP_START,
            spawnCursor: 0,
            lastGapCenter: WORLD_H * 0.46,
            time: 0,
            dieT: 0,
            landed: false,
            finished: false,
            isNewBest: false,
            gateCount: 0,
            shake: 0,
            flash: 0
        };
    }

    function createBird() {
        return {
            x: 200,
            y: 300,
            baseY: 300,
            vy: 0,
            angle: 0,
            wingPhase: Math.random() * TAU,
            wingKick: 0.3,
            blinkIn: rand(1.6, 3.8),
            blinkT: 0,
            blink: 0,
            bobT: 0
        };
    }

    function schedule(fn, ms) {
        var id = window.setTimeout(function () {
            var index = timers.indexOf(id);
            if (index !== -1) timers.splice(index, 1);
            fn();
        }, ms);
        timers.push(id);
        return id;
    }

    function clearTimers() {
        timers.forEach(function (id) { window.clearTimeout(id); });
        timers = [];
    }

    function birdXFor(worldWidth) {
        return clamp(worldWidth * 0.27, 96, 224);
    }

    /* ---------------------------------------------------------------------- */
    /* Viewport sizing — physics stay in a 720-unit-tall world at any size    */
    /* ---------------------------------------------------------------------- */

    function resizeGame() {
        var rect = gameLayer.getBoundingClientRect();
        gameCssW = Math.max(320, rect.width || window.innerWidth);
        gameCssH = Math.max(320, rect.height || window.innerHeight);
        gameDpr = clamp(window.devicePixelRatio || 1, 1, 3);
        gameScale = gameCssH / WORLD_H;
        gameW = gameCssW / gameScale;

        gameCanvas.width = Math.round(gameCssW * gameDpr);
        gameCanvas.height = Math.round(gameCssH * gameDpr);

        if (mode !== 'home') {
            var newX = birdXFor(gameW);
            var shift = newX - bird.x;
            bird.x = newX;
            run.gates.forEach(function (gate) { gate.x += shift; });
            run.spawnCursor += shift;
        }
    }

    function resizePreview() {
        var rect = previewCanvas.getBoundingClientRect();
        previewCssW = Math.max(240, rect.width || 900);
        previewCssH = Math.max(220, rect.height || 360);
        previewDpr = clamp(window.devicePixelRatio || 1, 1, 3);
        previewW = previewCssW * 360 / previewCssH;
        previewH = 360;
        previewCanvas.width = Math.round(previewCssW * previewDpr);
        previewCanvas.height = Math.round(previewCssH * previewDpr);
    }

    /* ---------------------------------------------------------------------- */
    /* Canvas helpers                                                         */
    /* ---------------------------------------------------------------------- */

    function roundedRectPath(ctx, x, y, w, h, tl, tr, br, bl) {
        ctx.beginPath();
        ctx.moveTo(x + tl, y);
        ctx.lineTo(x + w - tr, y);
        if (tr) ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
        ctx.lineTo(x + w, y + h - br);
        if (br) ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
        ctx.lineTo(x + bl, y + h);
        if (bl) ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
        ctx.lineTo(x, y + tl);
        if (tl) ctx.quadraticCurveTo(x, y, x + tl, y);
        ctx.closePath();
    }

    function drawCloud(ctx, x, y, scale, lw, alpha) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.globalAlpha *= alpha;
        ctx.beginPath();
        ctx.moveTo(-48, 13);
        ctx.bezierCurveTo(-65, 13, -69, -6, -48, -9);
        ctx.bezierCurveTo(-49, -28, -21, -33, -10, -17);
        ctx.bezierCurveTo(-3, -37, 27, -36, 32, -14);
        ctx.bezierCurveTo(51, -20, 66, -4, 51, 9);
        ctx.bezierCurveTo(45, 14, 30, 13, 22, 13);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.11)';
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.stroke();
        // a tiny hand-drawn curl inside
        ctx.beginPath();
        ctx.arc(-12, -1, 8, 0.2, Math.PI * 1.35);
        ctx.strokeStyle = 'rgba(24, 71, 242, 0.13)';
        ctx.lineWidth = lw * 1.1;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
    }

    function drawHillLayer(ctx, W, gy, period, amp, phase, factor, scroll, fill, stroke, lw) {
        var offset = mod(scroll * factor + phase, period);
        var start = -period - offset;
        var x;

        ctx.beginPath();
        ctx.moveTo(start, gy + 2);
        for (x = start; x < W + period; x += period) {
            ctx.bezierCurveTo(x + period * 0.26, gy - amp, x + period * 0.64, gy - amp * 1.04, x + period, gy);
        }
        ctx.lineTo(W + period, gy + 6);
        ctx.lineTo(start, gy + 6);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();

        if (stroke) {
            ctx.beginPath();
            for (x = start; x < W + period; x += period) {
                if (x === start) ctx.moveTo(x, gy);
                ctx.bezierCurveTo(x + period * 0.26, gy - amp, x + period * 0.64, gy - amp * 1.04, x + period, gy);
            }
            ctx.strokeStyle = stroke;
            ctx.lineWidth = lw;
            ctx.stroke();
        }
    }

    function drawFlower(ctx, x, y, size, color) {
        ctx.save();
        ctx.translate(x, y);
        for (var i = 0; i < 5; i += 1) {
            var a = (i / 5) * TAU - Math.PI / 2;
            ctx.beginPath();
            ctx.ellipse(Math.cos(a) * size * 0.85, Math.sin(a) * size * 0.85, size * 0.55, size * 0.42, a, 0, TAU);
            ctx.fillStyle = color;
            ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.44, 0, TAU);
        ctx.fillStyle = COLORS.butter;
        ctx.fill();
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.42)';
        ctx.lineWidth = Math.max(1, size * 0.16);
        ctx.stroke();
        ctx.restore();
    }

    /* Full-screen gradients are costly to repaint every frame (especially on
       software / low-power GPUs), so the static sky, sun and ground paper are
       painted once into offscreen canvases at the current backing resolution
       and blitted each frame. Everything that moves is still drawn live. */
    function paintSky(ctx, W, H, gy, u, sunX, sunY, sunR) {
        ctx.clearRect(0, 0, W, H);
        var sky = ctx.createLinearGradient(0, 0, 0, gy);
        sky.addColorStop(0, '#c9d8ff');
        sky.addColorStop(0.42, '#e8efff');
        sky.addColorStop(0.8, '#fbf9ff');
        sky.addColorStop(1, '#fff4d6');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // Soft pastel rainbow tucked behind the hills (cached with the sky)
        var rbX = W * 0.25;
        var rbY = gy + 24 * u;
        var rbR = Math.min(gy * 0.68, W * 0.26);
        if (rbR > 90 * u) {
            var rbColors = ['#ff9bb5', '#ffb37a', '#ffe27a', '#98e5c3', '#8fb0ff'];
            ctx.lineCap = 'butt';
            for (var rb = 0; rb < rbColors.length; rb += 1) {
                ctx.beginPath();
                ctx.arc(rbX, rbY, rbR - rb * 9 * u, Math.PI * 1.02, Math.PI * 1.98);
                ctx.strokeStyle = rgba(rbColors[rb], 0.15);
                ctx.lineWidth = 8 * u;
                ctx.stroke();
            }
        }

        // Distant little flyers sketched into the paper sky
        ctx.strokeStyle = 'rgba(24, 71, 242, 0.16)';
        ctx.lineWidth = 2 * u;
        ctx.lineCap = 'round';
        var distantBirds = [
            [0.40, 0.22, 7], [0.45, 0.17, 5], [0.37, 0.30, 4]
        ];
        distantBirds.forEach(function (b) {
            var bx = W * b[0];
            var by = gy * b[1];
            var bs = b[2] * u;
            ctx.beginPath();
            ctx.moveTo(bx - bs, by + bs * 0.35);
            ctx.quadraticCurveTo(bx - bs * 0.45, by - bs * 0.3, bx, by);
            ctx.quadraticCurveTo(bx + bs * 0.45, by - bs * 0.3, bx + bs, by + bs * 0.35);
            ctx.stroke();
        });

        // Warm sunbeams wash across the paper
        var beam = ctx.createLinearGradient(sunX, sunY, sunX - W * 0.34, gy);
        beam.addColorStop(0, 'rgba(255, 244, 200, 0.28)');
        beam.addColorStop(1, 'rgba(255, 244, 200, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(sunX - sunR * 0.5, sunY - sunR * 0.35);
        ctx.lineTo(sunX - W * 0.62, gy);
        ctx.lineTo(sunX - W * 0.2, gy);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(sunX + sunR * 0.35, sunY - sunR * 0.55);
        ctx.lineTo(sunX + W * 0.18, gy);
        ctx.lineTo(sunX + W * 0.46, gy);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.translate(sunX, sunY);
        var glow = ctx.createRadialGradient(0, 0, sunR * 0.4, 0, 0, sunR * 2.5);
        glow.addColorStop(0, 'rgba(255, 226, 122, 0.42)');
        glow.addColorStop(1, 'rgba(255, 226, 122, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, sunR * 2.5, 0, TAU);
        ctx.fill();

        var sunFill = ctx.createRadialGradient(-sunR * 0.3, -sunR * 0.35, sunR * 0.1, 0, 0, sunR);
        sunFill.addColorStop(0, '#fff5bd');
        sunFill.addColorStop(0.55, '#ffe27a');
        sunFill.addColorStop(1, '#ffd257');
        ctx.beginPath();
        ctx.arc(0, 0, sunR, 0, TAU);
        ctx.fillStyle = sunFill;
        ctx.fill();
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.62)';
        ctx.lineWidth = 2.8 * u;
        ctx.stroke();
        ctx.setLineDash([2.5 * u, 11 * u]);
        ctx.beginPath();
        ctx.arc(0, 0, sunR + 27 * u, 0, TAU);
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.22)';
        ctx.lineWidth = 2.2 * u;
        ctx.stroke();
        ctx.restore();
    }

    function paintGround(ctx, W, gh) {
        ctx.clearRect(0, 0, W, gh + 2);
        var ground = ctx.createLinearGradient(0, 0, 0, gh);
        ground.addColorStop(0, '#fffefb');
        ground.addColorStop(1, '#edf2ff');
        ctx.fillStyle = ground;
        ctx.fillRect(0, 0, W, gh + 2);
    }

    function blitCached(kind, ctx, W, H, gh, scale, paint) {
        var key = W.toFixed(2) + '|' + H.toFixed(2) + '|' + gh.toFixed(2) + '|' + scale.toFixed(4);
        var cache = kind === 'sky' ? skyCache : groundCache;
        if (!cache || cache.key !== key) {
            var cw = Math.max(1, Math.round(W * scale));
            var ch = Math.max(1, Math.round(H * scale));
            var canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            var c = canvas.getContext('2d');
            if (c) {
                c.setTransform(cw / W, 0, 0, ch / H, 0, 0);
                paint(c);
                cache = { key: key, canvas: canvas };
                if (kind === 'sky') skyCache = cache;
                else groundCache = cache;
            } else {
                paint(ctx);
                return;
            }
        }
        ctx.drawImage(cache.canvas, 0, 0, W, H);
    }

    function drawAmbient(ctx, W, H, time, scroll, groundHeight) {
        var u = H / WORLD_H;
        var gh = groundHeight === undefined ? GROUND_H * u : groundHeight;
        var gy = H - gh;
        var sunX = W * 0.72;
        var sunY = gy * 0.16 + 22 * u;
        var sunR = 40 * u;
        var t = ctx.getTransform ? ctx.getTransform() : null;
        var pixelScale = t && isFinite(t.a) && t.a > 0 ? t.a : 1;

        // Painted paper sky + sun (cached, high-DPI)
        blitCached('sky', ctx, W, H, gy, pixelScale, function (c) {
            paintSky(c, W, H, gy, u, sunX, sunY, sunR);
        });

        // Soft paper-grain dots (sparse, unobtrusive)
        ctx.fillStyle = 'rgba(11, 12, 16, 0.055)';
        var dotStep = 46 * u;
        if (dotStep > 8) {
            for (var d = 0; d < 90; d += 1) {
                var dx = hash(d * 3.1 + 1) * (W + dotStep) - mod(scroll * 0.04, dotStep);
                var dy = hash(d * 7.7 + 4) * gy * 0.92;
                if (dx > -10 && dx < W + 10) ctx.fillRect(dx, dy, 1.6 * u, 1.6 * u);
            }
        }

        // Slow hand-drawn sun rays (kept live so the sun feels alive)
        ctx.save();
        ctx.translate(sunX, sunY);
        ctx.rotate(time * 0.055);
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.34)';
        ctx.lineWidth = 2.4 * u;
        ctx.lineCap = 'round';
        for (var r = 0; r < 12; r += 1) {
            var ra = (r / 12) * TAU;
            var r1 = sunR + 9 * u + (r % 2) * 3 * u;
            var r2 = sunR + 19 * u + (r % 2) * 7 * u;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ra) * r1, Math.sin(ra) * r1);
            ctx.lineTo(Math.cos(ra) * r2, Math.sin(ra) * r2);
            ctx.stroke();
        }
        ctx.restore();

        // Far clouds
        var cloudDefs = [
            { x: 0.02, y: 0.18, s: 1.02, a: 0.96 },
            { x: 0.31, y: 0.30, s: 0.74, a: 0.85 },
            { x: 0.52, y: 0.12, s: 0.9, a: 0.92 },
            { x: 0.78, y: 0.37, s: 0.62, a: 0.76 },
            { x: 0.43, y: 0.46, s: 0.52, a: 0.6 }
        ];
        var cloudSpan = W + 300 * u + 140;
        cloudDefs.forEach(function (c, index) {
            var cx = mod(c.x * cloudSpan + 30 * u - scroll * 0.07 * (0.65 + c.s), cloudSpan) - 140 * u - 40;
            var cy = c.y * gy * 0.78 + 26 * u + Math.sin(time * 0.22 + index * 1.7) * 4 * u;
            if (cx > -110 * u && cx < W + 110 * u) {
                drawCloud(ctx, cx, cy, c.s * u, 2.2 / c.s, c.a);
            }
        });

        // Distant hills
        drawHillLayer(ctx, W, gy, 430 * u, 112 * u, 40 * u, 0.16, scroll, '#d3dfff', 'rgba(24, 71, 242, 0.16)', 2.2 * u);
        drawHillLayer(ctx, W, gy, 310 * u, 70 * u, 190 * u, 0.3, scroll, '#e5edff', 'rgba(11, 12, 16, 0.1)', 2 * u);

        // Floating pencil shavings and paper sparkles
        var speckColors = [COLORS.butter, COLORS.coral, COLORS.mint, COLORS.cobalt];
        for (var s = 0; s < 9; s += 1) {
            var span = W + 140 * u;
            var sx = mod(s * 173 * u + 70 * u - scroll * 0.52, span) - 70 * u;
            var sy = (0.13 + hash(s + 3) * 0.58) * gy + Math.sin(time * 0.85 + s * 1.9) * 6 * u;
            var size = (4 + hash(s + 11) * 5) * u;
            if (sx < -20 || sx > W + 20) continue;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(time * 0.25 + s * 1.3);
            ctx.globalAlpha = 0.5 + hash(s + 7) * 0.28;
            ctx.fillStyle = speckColors[s % speckColors.length];
            ctx.beginPath();
            ctx.moveTo(0, -size * 1.6);
            ctx.quadraticCurveTo(size * 0.35, -size * 0.35, size * 1.6, 0);
            ctx.quadraticCurveTo(size * 0.35, size * 0.35, 0, size * 1.6);
            ctx.quadraticCurveTo(-size * 0.35, size * 0.35, -size * 1.6, 0);
            ctx.quadraticCurveTo(-size * 0.35, -size * 0.35, 0, -size * 1.6);
            ctx.fill();
            ctx.restore();
        }

        // Sketchbook ground (cached gradient strip on top of hills/clouds)
        ctx.save();
        ctx.translate(0, gy);
        blitCached('ground', ctx, W, gh + 2, 0, pixelScale, function (c) {
            paintGround(c, W, gh);
        });
        ctx.restore();

        // Polished-paper lip along the top of the sketchbook floor
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.fillRect(0, gy + 3.4 * u, W, 1.6 * u);

        // Ruler ticks that scroll with the ground
        var tickGap = 34 * u;
        var tickOffset = mod(scroll, tickGap);
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.24)';
        ctx.lineCap = 'round';
        for (var tx = -tickGap + tickOffset; tx < W + tickGap; tx += tickGap) {
            var tickIndex = Math.round((tx - tickOffset + scroll) / tickGap);
            var tall = mod(tickIndex, 5) === 0;
            ctx.lineWidth = (tall ? 2.2 : 1.5) * u;
            ctx.beginPath();
            ctx.moveTo(tx, gy + 7 * u);
            ctx.lineTo(tx, gy + (tall ? 19 : 13) * u);
            ctx.stroke();
        }

        // Wavy hand-drawn rule + ink top edge
        ctx.beginPath();
        ctx.moveTo(-30, gy + 1);
        ctx.lineTo(W + 30, gy + 1);
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3.2 * u;
        ctx.stroke();
        ctx.beginPath();
        for (var wx = -20; wx <= W + 20; wx += 12 * u) {
            var wy = gy + 27 * u + Math.sin((wx + scroll) * 0.045 / Math.max(u, 0.3)) * 2.4 * u;
            if (wx === -20) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
        }
        ctx.strokeStyle = 'rgba(24, 71, 242, 0.22)';
        ctx.lineWidth = 1.8 * u;
        ctx.stroke();

        // Little garden doodles
        var motifCount = Math.ceil((W + 240 * u) / (150 * u));
        for (var m = 0; m < motifCount; m += 1) {
            var base = m * 150 * u + (m % 2) * 37 * u;
            var mx = mod(base + 80 * u - scroll, W + 240 * u) - 120 * u;
            var my = gy + (48 + (m % 3) * 8) * u;
            if (mx < -30 * u || mx > W + 30 * u) continue;
            var kind = m % 5;
            if (kind === 0) {
                drawFlower(ctx, mx, my, 5.5 * u, [COLORS.coral, COLORS.butter, COLORS.cobalt, COLORS.mint][(m / 4 | 0) % 4]);
                ctx.beginPath();
                ctx.moveTo(mx, my + 3 * u);
                ctx.quadraticCurveTo(mx + 3 * u, my + 12 * u, mx - 1 * u, my + 19 * u);
                ctx.strokeStyle = 'rgba(46, 157, 116, 0.7)';
                ctx.lineWidth = 2 * u;
                ctx.stroke();
            } else if (kind === 1) {
                ctx.strokeStyle = 'rgba(46, 157, 116, 0.75)';
                ctx.lineWidth = 2.2 * u;
                ctx.beginPath();
                ctx.moveTo(mx, my + 16 * u);
                ctx.quadraticCurveTo(mx - 2 * u, my + 4 * u, mx - 8 * u, my);
                ctx.moveTo(mx, my + 16 * u);
                ctx.quadraticCurveTo(mx + 2 * u, my + 2 * u, mx + 8 * u, my - 2 * u);
                ctx.moveTo(mx, my + 16 * u);
                ctx.quadraticCurveTo(mx + 5 * u, my + 7 * u, mx + 12 * u, my + 8 * u);
                ctx.stroke();
            } else if (kind === 2) {
                ctx.fillStyle = 'rgba(207, 210, 202, 0.9)';
                ctx.beginPath();
                ctx.ellipse(mx, my + 8 * u, 9 * u, 4.5 * u, -0.15, 0, TAU);
                ctx.fill();
                ctx.strokeStyle = 'rgba(11, 12, 16, 0.28)';
                ctx.lineWidth = 1.5 * u;
                ctx.stroke();
            } else if (kind === 3) {
                ctx.strokeStyle = 'rgba(24, 71, 242, 0.35)';
                ctx.lineWidth = 2 * u;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(mx - 7 * u, my + 12 * u);
                ctx.quadraticCurveTo(mx, my + 5 * u, mx + 7 * u, my + 12 * u);
                ctx.moveTo(mx, my + 8 * u);
                ctx.lineTo(mx, my - 1 * u);
                ctx.stroke();
            } else {
                // Curled pencil shaving
                var shavingColor = [COLORS.coral, COLORS.butter, COLORS.cobalt, COLORS.mint][((m / 5) | 0) % 4];
                ctx.strokeStyle = shavingColor;
                ctx.lineWidth = 2.4 * u;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(mx - 8 * u, my + 4 * u);
                ctx.quadraticCurveTo(mx - 2 * u, my - 2 * u, mx + 4 * u, my + 3 * u);
                ctx.quadraticCurveTo(mx + 9 * u, my + 7 * u, mx + 2 * u, my + 10 * u);
                ctx.quadraticCurveTo(mx - 4 * u, my + 12 * u, mx - 5 * u, my + 6 * u);
                ctx.stroke();
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
                ctx.lineWidth = 1 * u;
                ctx.beginPath();
                ctx.moveTo(mx - 5 * u, my + 4 * u);
                ctx.quadraticCurveTo(mx, my, mx + 4 * u, my + 4 * u);
                ctx.stroke();
            }
        }
    }

    /** Home preview backdrop: sky, a faraway pencil gate and a looping trail. */
    function drawPreviewScene(ctx, W, H, time) {
        var u = H / WORLD_H;
        var gy = H - GROUND_H * u;
        var scroll = time * 76;

        drawAmbient(ctx, W, H, time, scroll, GROUND_H * u);

        // A distant gate peeks in from the right, so the stage hints at the game.
        var showGate = W > 260;
        if (showGate) {
            var gateX = W * 0.875;
            var gap = 248 * u;
            var center = gy * 0.5 - 16 * u;
            var fakeGate = {
                x: gateX,
                effectiveCenter: center,
                gapSize: gap,
                schemeTop: 0,
                schemeBottom: 4,
                shine: time + 2
            };
            drawGateReflection(ctx, fakeGate, gy, u, W, H);
            ctx.save();
            ctx.globalAlpha = 0.9;
            drawPencilGate(ctx, fakeGate, gy, u, time);
            ctx.restore();
        }

        // Looping dashed flight trail
        ctx.save();
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.26)';
        ctx.lineWidth = 2.6 * u;
        ctx.lineCap = 'round';
        ctx.setLineDash([1 * u, 11 * u]);
        ctx.lineDashOffset = -time * 16 * u;
        ctx.beginPath();
        var bx = previewBird.x;
        var by = previewBird.y;
        ctx.moveTo(W * 0.045, gy * 0.7);
        ctx.bezierCurveTo(W * 0.07, gy * 0.32, W * 0.21, gy * 0.24, bx - 48 * u, by + 36 * u);
        ctx.stroke();
        ctx.restore();
    }

    function drawPreview(time) {
        if (!previewCssW || !previewCssH) return;
        var ctx = pctx;
        var scale = previewCssH / 360;
        ctx.setTransform(previewDpr, 0, 0, previewDpr, 0, 0);
        ctx.clearRect(0, 0, previewCssW, previewCssH);
        ctx.setTransform(previewDpr * scale, 0, 0, previewDpr * scale, 0, 0);

        var W = previewW;
        var H = previewH;
        var gy = H - GROUND_H * (H / WORLD_H);

        previewBird.x = W * 0.25;
        previewBird.baseY = gy * 0.36;
        previewBird.y = previewBird.baseY + Math.sin(time * 2.5) * 9;
        previewBird.angle = Math.sin(time * 1.75 + 0.4) * 0.07 - 0.03;
        previewBird.wingPhase = time * 8.2;
        previewBird.wingKick = 0.22 + 0.16 * Math.sin(time * 4.1);
        previewBird.blink = previewBlink(time);
        previewBird.scale = W < 430 ? 0.72 : 0.86;

        drawPreviewScene(ctx, W, H, time);
        drawBird(ctx, previewBird);
    }

    function previewBlink(time) {
        var cycle = mod(time, 3.4);
        if (cycle < BLINK_DUR) return Math.sin((cycle / BLINK_DUR) * Math.PI);
        return 0;
    }

    /* ---------------------------------------------------------------------- */
    /* Giant pencil gates                                                     */
    /* ---------------------------------------------------------------------- */

    function drawPencilPattern(ctx, gx, topY, bottomY, scheme, hw, u) {
        var height = bottomY - topY;
        if (height < 12 * u) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(gx - hw + 1.5 * u, topY, hw * 2 - 3 * u, height);
        ctx.clip();

        var pattern = scheme.pattern;
        var y, x, step, startY;
        if (pattern === 'stripes') {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.19)';
            ctx.lineWidth = 6 * u;
            ctx.lineCap = 'butt';
            step = 26 * u;
            startY = Math.floor(topY / step) * step - step * 2;
            for (y = startY; y < bottomY + step * 2; y += step) {
                ctx.beginPath();
                ctx.moveTo(gx - hw, y + hw);
                ctx.lineTo(gx + hw, y - hw);
                ctx.stroke();
            }
        } else if (pattern === 'dots') {
            var stepX = 22 * u;
            var stepY = 22 * u;
            startY = Math.floor(topY / stepY) * stepY;
            for (y = startY; y < bottomY + stepY; y += stepY) {
                var row = Math.round(y / stepY);
                for (x = gx - hw + ((row & 1) ? stepX * 0.5 : 0); x < gx + hw + stepX; x += stepX) {
                    ctx.beginPath();
                    ctx.arc(x, y, 3.8 * u, 0, TAU);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
                    ctx.fill();
                    ctx.beginPath();
                    ctx.arc(x + 1.2 * u, y + 1.4 * u, 1.6 * u, 0, TAU);
                    ctx.fillStyle = rgba(scheme.dark, 0.22);
                    ctx.fill();
                }
            }
        } else if (pattern === 'zigzag') {
            step = 26 * u;
            startY = Math.floor(topY / step) * step - step;
            for (y = startY; y < bottomY + step; y += step) {
                ctx.beginPath();
                x = gx - hw - 12 * u;
                var up = true;
                ctx.moveTo(x, y);
                for (; x < gx + hw + 12 * u; x += 12 * u) {
                    ctx.lineTo(x + 6 * u, y + (up ? 5.5 * u : -5.5 * u));
                    up = !up;
                }
                ctx.strokeStyle = rgba(scheme.markColor, 0.28);
                ctx.lineWidth = 2.6 * u;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.stroke();
            }
        } else if (pattern === 'stars') {
            var starX = 30 * u;
            var starY = 34 * u;
            startY = Math.floor(topY / starY) * starY;
            for (y = startY; y < bottomY + starY; y += starY) {
                var starRow = Math.round(y / starY);
                for (x = gx - hw + ((starRow & 1) ? starX * 0.25 : starX * 0.72); x < gx + hw + starX; x += starX) {
                    drawStar(ctx, x, y, 5.5 * u, 1.8 * u, 4, 0.2 * (starRow % 3));
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
                    ctx.fill();
                }
            }
        } else if (pattern === 'chevron') {
            step = 30 * u;
            startY = Math.floor(topY / step) * step - step;
            for (y = startY; y < bottomY + step; y += step) {
                for (x = gx - hw - 8 * u; x < gx + hw + 18 * u; x += 18 * u) {
                    ctx.beginPath();
                    ctx.moveTo(x, y + 7 * u);
                    ctx.lineTo(x + 9 * u, y - 7 * u);
                    ctx.lineTo(x + 18 * u, y + 7 * u);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
                    ctx.lineWidth = 4.4 * u;
                    ctx.lineJoin = 'round';
                    ctx.lineCap = 'round';
                    ctx.stroke();
                }
            }
        } else if (pattern === 'waves') {
            step = 28 * u;
            startY = Math.floor(topY / step) * step - step;
            for (y = startY; y < bottomY + step; y += step) {
                ctx.beginPath();
                for (x = gx - hw; x <= gx + hw + 4 * u; x += 4 * u) {
                    var wy = y + Math.sin((x - gx) / (8 * u) + y * 0.05 / u) * 4.5 * u;
                    if (x <= gx - hw + 0.1) ctx.moveTo(x, wy);
                    else ctx.lineTo(x, wy);
                }
                ctx.strokeStyle = rgba(scheme.markColor, 0.24);
                ctx.lineWidth = 2.8 * u;
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    function drawPencilBody(ctx, gx, topY, bottomY, scheme, u, shine) {
        if (bottomY - topY < 1) return;
        var hw = PENCIL_HALF * u;
        var height = bottomY - topY;

        var grad = ctx.createLinearGradient(gx - hw, 0, gx + hw, 0);
        grad.addColorStop(0, scheme.light);
        grad.addColorStop(0.12, scheme.light);
        grad.addColorStop(0.32, scheme.main);
        grad.addColorStop(0.68, scheme.main);
        grad.addColorStop(0.9, scheme.dark);
        grad.addColorStop(1, scheme.dark);
        ctx.fillStyle = grad;
        ctx.fillRect(gx - hw, topY, hw * 2, height);

        drawPencilPattern(ctx, gx, topY, bottomY, scheme, hw, u);

        // Glassy paint reflections: broad highlight, crisp specular line,
        // dark reflection band and a soft bounce light on the far edge.
        ctx.save();
        ctx.beginPath();
        ctx.rect(gx - hw, topY, hw * 2, height);
        ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.fillRect(gx - hw * 0.74, topY, hw * 0.3, height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(gx - hw * 0.42, topY, hw * 0.075, height);
        ctx.fillStyle = 'rgba(11, 12, 16, 0.12)';
        ctx.fillRect(gx + hw * 0.22, topY, hw * 0.18, height);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
        ctx.fillRect(gx + hw * 0.74, topY, hw * 0.12, height);

        // A slow glossy glint travels down each barrel.
        var sweep = mod((shine || 0) * 86 * u, height + 170 * u) - 85 * u;
        ctx.save();
        ctx.translate(gx, topY + sweep);
        ctx.rotate(-0.52);
        var sheen = ctx.createLinearGradient(0, -30 * u, 0, 30 * u);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.23)');
        sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(-hw * 2.4, -30 * u, hw * 4.8, 60 * u);
        ctx.restore();
        ctx.restore();

        // Painted facets and a pencil imprint
        ctx.lineWidth = Math.max(1, 1.5 * u);
        ctx.beginPath();
        ctx.moveTo(gx + 21 * u, topY);
        ctx.lineTo(gx + 21 * u, bottomY);
        ctx.moveTo(gx - 15 * u, topY);
        ctx.lineTo(gx - 15 * u, bottomY);
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.22)';
        ctx.stroke();

        if (height > 112 * u) {
            ctx.save();
            ctx.translate(gx - 2 * u, topY + height * 0.5);
            ctx.rotate(Math.PI / 2);
            ctx.font = '700 ' + (11.5 * u) + 'px "Kalam", "Patrick Hand", cursive';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.globalAlpha = 0.72;
            ctx.fillStyle = scheme.markColor;
            ctx.fillText(scheme.mark, 0, 0);
            ctx.restore();
        }

        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3.2 * u;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx - hw, topY);
        ctx.lineTo(gx - hw, bottomY);
        ctx.moveTo(gx + hw, topY);
        ctx.lineTo(gx + hw, bottomY);
        ctx.stroke();
    }

    function drawPencilCone(ctx, gx, coneBase, tip, scheme, u, dir) {
        var hw = PENCIL_HALF * u;
        var neck = 5.8 * u;
        var leadBaseY = tip - dir * 15 * u;

        var wood = ctx.createLinearGradient(gx - hw, 0, gx + hw, 0);
        wood.addColorStop(0, '#fce9ca');
        wood.addColorStop(0.46, '#f6d7a8');
        wood.addColorStop(1, '#dfb171');
        ctx.beginPath();
        ctx.moveTo(gx - hw, coneBase);
        ctx.lineTo(gx - neck, leadBaseY);
        ctx.lineTo(gx + neck, leadBaseY);
        ctx.lineTo(gx + hw, coneBase);
        ctx.closePath();
        ctx.fillStyle = wood;
        ctx.fill();

        // Glossy highlight on the left face of the sharpened wood
        ctx.beginPath();
        ctx.moveTo(gx - hw * 0.78, coneBase);
        ctx.lineTo(gx - neck * 1.25, leadBaseY);
        ctx.lineTo(gx - neck * 0.4, leadBaseY);
        ctx.lineTo(gx - hw * 0.32, coneBase);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fill();

        ctx.strokeStyle = 'rgba(130, 82, 30, 0.36)';
        ctx.lineWidth = 1.6 * u;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx - hw * 0.6, coneBase + dir * 6 * u);
        ctx.lineTo(gx - neck * 1.9, leadBaseY - dir * 9 * u);
        ctx.moveTo(gx + hw * 0.38, coneBase + dir * 8 * u);
        ctx.lineTo(gx + neck * 0.95, leadBaseY - dir * 9 * u);
        ctx.moveTo(gx + hw * 0.02, coneBase + dir * 5 * u);
        ctx.quadraticCurveTo(gx + hw * 0.12, coneBase - dir * 4 * u, gx + neck * 0.35, leadBaseY - dir * 10 * u);
        ctx.stroke();

        // graphite / coloured lead
        ctx.beginPath();
        ctx.moveTo(gx - neck, leadBaseY);
        ctx.lineTo(gx, tip);
        ctx.lineTo(gx + neck, leadBaseY);
        ctx.closePath();
        ctx.fillStyle = scheme.lead;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.lineWidth = Math.max(1, 1.6 * u);
        ctx.beginPath();
        ctx.moveTo(gx - 1.7 * u, leadBaseY + dir * 3 * u);
        ctx.lineTo(gx - 0.4 * u, tip - dir * 7 * u);
        ctx.moveTo(gx + 1.1 * u, leadBaseY + dir * 2 * u);
        ctx.lineTo(gx + 0.8 * u, tip - dir * 10 * u);
        ctx.stroke();

        // outline the sharpened silhouette
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3.2 * u;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx - hw, coneBase);
        ctx.lineTo(gx - neck, leadBaseY);
        ctx.lineTo(gx, tip);
        ctx.lineTo(gx + neck, leadBaseY);
        ctx.lineTo(gx + hw, coneBase);
        ctx.stroke();

        // scalloped paint edge where the wood meets the barrel
        ctx.beginPath();
        ctx.moveTo(gx - hw, coneBase);
        ctx.bezierCurveTo(gx - hw * 0.55, coneBase + dir * 6 * u, gx - hw * 0.25, coneBase - dir * 3 * u, gx, coneBase + dir * 1.5 * u);
        ctx.bezierCurveTo(gx + hw * 0.3, coneBase + dir * 5 * u, gx + hw * 0.62, coneBase - dir * 3 * u, gx + hw, coneBase);
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.6 * u;
        ctx.stroke();
    }

    function pencilMetal(ctx, gx, hw) {
        var metal = ctx.createLinearGradient(gx - hw, 0, gx + hw, 0);
        metal.addColorStop(0, '#8f9bb3');
        metal.addColorStop(0.18, '#f4f7fc');
        metal.addColorStop(0.45, '#d4dcea');
        metal.addColorStop(0.72, '#aab4c9');
        metal.addColorStop(0.88, '#e6ebf4');
        metal.addColorStop(1, '#7f8aa1');
        return metal;
    }

    function drawFerrule(ctx, gx, y, u, scheme) {
        var hw = PENCIL_HALF * u;
        var ferruleH = 16 * u;
        ctx.fillStyle = pencilMetal(ctx, gx, hw);
        ctx.fillRect(gx - hw, y, hw * 2, ferruleH);
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.28)';
        ctx.lineWidth = 1.5 * u;
        ctx.beginPath();
        for (var i = 0; i < 5; i += 1) {
            var rx = gx - hw + (i + 0.5) * (hw * 2 / 5);
            ctx.moveTo(rx, y + 2 * u);
            ctx.lineTo(rx, y + ferruleH - 2 * u);
        }
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(gx - hw * 0.68, y + 2.4 * u, hw * 0.14, ferruleH - 4.8 * u);
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3.2 * u;
        ctx.lineJoin = 'round';
        ctx.strokeRect(gx - hw, y, hw * 2, ferruleH);
    }

    function drawPencilCapEnd(ctx, gx, y0, u, scheme, isBottom) {
        var hw = PENCIL_HALF * u;
        var capH = 26 * u;
        var bandH = 14 * u;
        var bandY = isBottom ? y0 : y0 + capH;
        var capY = isBottom ? y0 + bandH : y0;

        // metal band
        ctx.fillStyle = pencilMetal(ctx, gx, hw);
        ctx.fillRect(gx - hw, bandY, hw * 2, bandH);
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.26)';
        ctx.lineWidth = 1.4 * u;
        ctx.beginPath();
        ctx.moveTo(gx - hw, bandY + bandH * 0.5);
        ctx.lineTo(gx + hw, bandY + bandH * 0.5);
        ctx.stroke();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3.2 * u;
        ctx.strokeRect(gx - hw, bandY, hw * 2, bandH);

        // glossy cap, tinted with the pencil colour
        var capGrad = ctx.createLinearGradient(gx - hw, 0, gx + hw, 0);
        capGrad.addColorStop(0, scheme.light);
        capGrad.addColorStop(0.18, scheme.main);
        capGrad.addColorStop(0.7, scheme.main);
        capGrad.addColorStop(1, scheme.dark);
        if (isBottom) {
            roundedRectPath(ctx, gx - hw, capY, hw * 2, capH, 0, 0, 13 * u, 13 * u);
        } else {
            roundedRectPath(ctx, gx - hw, capY, hw * 2, capH, 13 * u, 13 * u, 0, 0);
        }
        ctx.fillStyle = capGrad;
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.fillRect(gx - hw * 0.7, capY + 4 * u, hw * 0.22, capH - 8 * u);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
        ctx.fillRect(gx - hw * 0.42, capY + 4 * u, hw * 0.06, capH - 8 * u);
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3.2 * u;
        ctx.lineJoin = 'round';
        if (isBottom) {
            roundedRectPath(ctx, gx - hw, capY, hw * 2, capH, 0, 0, 13 * u, 13 * u);
        } else {
            roundedRectPath(ctx, gx - hw, capY, hw * 2, capH, 13 * u, 13 * u, 0, 0);
        }
        ctx.stroke();

        // pocket clip
        var clipX = gx - hw * 0.58;
        var clipY = y0 + 4.5 * u;
        var clipH = 31 * u;
        roundedRectPath(ctx, clipX, clipY, 6.5 * u, clipH, 3.2 * u, 3.2 * u, 3.2 * u, 3.2 * u);
        ctx.fillStyle = '#eef2f8';
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 2.2 * u;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.28)';
        ctx.lineWidth = 1.2 * u;
        ctx.beginPath();
        ctx.moveTo(clipX + 3.2 * u, clipY + 5 * u);
        ctx.lineTo(clipX + 3.2 * u, clipY + clipH - 5 * u);
        ctx.stroke();
    }

    function drawPencilTop(ctx, gx, y0, u, scheme) {
        if (scheme.end === 'cap') {
            drawPencilCapEnd(ctx, gx, y0, u, scheme, false);
            return;
        }
        var hw = PENCIL_HALF * u;
        var eraserH = 24 * u;
        var eraser = scheme.eraser;

        var eraserGrad = ctx.createLinearGradient(gx - hw, 0, gx + hw, 0);
        eraserGrad.addColorStop(0, eraser[0]);
        eraserGrad.addColorStop(0.5, eraser[1]);
        eraserGrad.addColorStop(1, eraser[2]);
        roundedRectPath(ctx, gx - hw, y0, hw * 2, eraserH, 9 * u, 9 * u, 0, 0);
        ctx.fillStyle = eraserGrad;
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3.2 * u;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(gx - hw * 0.68, y0 + 5 * u, hw * 0.16, eraserH - 10 * u);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(gx - hw * 0.42, y0 + 5 * u, hw * 0.055, eraserH - 11 * u);

        drawFerrule(ctx, gx, y0 + eraserH, u, scheme);
    }

    function drawPencilBottom(ctx, gx, y0, u, scheme) {
        if (scheme.end === 'cap') {
            drawPencilCapEnd(ctx, gx, y0, u, scheme, true);
            return;
        }
        var hw = PENCIL_HALF * u;
        var ferruleH = 16 * u;
        var eraserH = 24 * u;

        drawFerrule(ctx, gx, y0, u, scheme);

        var ey = y0 + ferruleH;
        var eraser = scheme.eraser;
        var eraserGrad = ctx.createLinearGradient(gx - hw, 0, gx + hw, 0);
        eraserGrad.addColorStop(0, eraser[0]);
        eraserGrad.addColorStop(0.5, eraser[1]);
        eraserGrad.addColorStop(1, eraser[2]);
        roundedRectPath(ctx, gx - hw, ey, hw * 2, eraserH + 3 * u, 0, 0, 8 * u, 8 * u);
        ctx.fillStyle = eraserGrad;
        ctx.fill();
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 3.2 * u;
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fillRect(gx - hw * 0.68, ey + 4 * u, hw * 0.16, eraserH - 8 * u);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(gx - hw * 0.42, ey + 4 * u, hw * 0.055, eraserH - 9 * u);
    }

    function schemeForGate(gate, which) {
        var index = gate[which] !== undefined ? gate[which] : gate.scheme;
        return PENCIL_SCHEMES[mod(index, PENCIL_SCHEMES.length)];
    }

    function drawPencilGate(ctx, gate, gy, u, time) {
        var gx = gate.x;
        var top = gate.effectiveCenter - gate.gapSize / 2;
        var bottom = gate.effectiveCenter + gate.gapSize / 2;
        var schemeTop = schemeForGate(gate, 'schemeTop');
        var schemeBottom = schemeForGate(gate, 'schemeBottom');
        var shine = gate.shine !== undefined ? gate.shine : time;
        var cone = CONE_H * u;
        var topOrigin = 14 * u;
        var accessory = 40 * u;

        // hanging pencil (tip points down)
        var topConeBase = top - cone;
        if (topConeBase - (topOrigin + accessory) >= 14 * u) {
            drawPencilBody(ctx, gx, topOrigin + accessory, topConeBase, schemeTop, u, shine);
            drawPencilCone(ctx, gx, topConeBase, top, schemeTop, u, 1);
            drawPencilTop(ctx, gx, topOrigin, u, schemeTop);
        } else {
            drawPencilBody(ctx, gx, -12 * u, topConeBase, schemeTop, u, shine);
            drawPencilCone(ctx, gx, topConeBase, top, schemeTop, u, 1);
        }

        // grounded pencil (tip points up)
        var bottomConeBase = bottom + cone;
        if ((gy - accessory) - bottomConeBase >= 14 * u) {
            drawPencilBody(ctx, gx, bottomConeBase, gy - accessory, schemeBottom, u, shine + 1.7);
            drawPencilCone(ctx, gx, bottomConeBase, bottom, schemeBottom, u, -1);
            drawPencilBottom(ctx, gx, gy - accessory, u, schemeBottom);
        } else {
            drawPencilBody(ctx, gx, bottomConeBase, gy + 10 * u, schemeBottom, u, shine + 1.7);
            drawPencilCone(ctx, gx, bottomConeBase, bottom, schemeBottom, u, -1);
        }
    }

    /* Reflected caps, barrels and the little bird on the glossy paper floor. */
    function drawGateReflection(ctx, gate, gy, u, W, H) {
        var bottom = gate.effectiveCenter + gate.gapSize / 2;
        var accessory = 40 * u;
        var bottomConeBase = bottom + CONE_H * u;
        if ((gy - accessory) - bottomConeBase < 14 * u) return;
        var schemeBottom = schemeForGate(gate, 'schemeBottom');
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, gy, W, H - gy);
        ctx.clip();
        ctx.translate(0, gy * 2);
        ctx.scale(1, -1);
        ctx.globalAlpha = 0.16;
        drawPencilBottom(ctx, gate.x, gy - accessory, u, schemeBottom);
        ctx.restore();
    }

    function drawBirdReflection(ctx, W, H, gy, b) {
        var mirrorY = gy * 2 - b.y;
        if (mirrorY - 64 > H) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, gy, W, H - gy);
        ctx.clip();
        ctx.translate(0, gy * 2);
        ctx.scale(1, -1);
        ctx.globalAlpha = 0.15;
        drawBird(ctx, b);
        ctx.restore();
    }

    /* ---------------------------------------------------------------------- */
    /* Bird — layered feathers, flapping wings, blinking eye, tilt            */
    /* ---------------------------------------------------------------------- */

    function drawLeaf(ctx, len, width, fill, stroke, lineWidth) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(len * 0.22, -width, len * 0.7, -width * 0.95, len, 0);
        ctx.bezierCurveTo(len * 0.7, width * 0.82, len * 0.24, width * 0.7, 0, 0);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = lineWidth || 2.2;
            ctx.lineJoin = 'round';
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(len * 0.12, 0);
        ctx.quadraticCurveTo(len * 0.5, -width * 0.22, len * 0.86, 0);
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.32)';
        ctx.lineWidth = Math.max(1, (lineWidth || 2.2) * 0.55);
        ctx.lineCap = 'round';
        ctx.stroke();
    }

    function drawWing(ctx, pivotX, pivotY, angle, scale, light, dark, outline, featherLine) {
        ctx.save();
        ctx.translate(pivotX, pivotY);
        ctx.rotate(angle);
        ctx.scale(scale, scale);

        var grad = ctx.createLinearGradient(0, -14, -42, 12);
        grad.addColorStop(0, light);
        grad.addColorStop(1, dark);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.bezierCurveTo(-4, -13, -22, -21, -46, -9);
        ctx.bezierCurveTo(-43, -4, -39, 0, -33, 2);
        ctx.bezierCurveTo(-36, 5, -34, 7, -28, 9);
        ctx.bezierCurveTo(-19, 13, -6, 12, 6, 6);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.9;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // glossy highlight along the top of the wing
        ctx.beginPath();
        ctx.moveTo(2, -6);
        ctx.quadraticCurveTo(-14, -14, -32, -8);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.strokeStyle = featherLine;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-6, -2);
        ctx.quadraticCurveTo(-20, -8, -36, -7);
        ctx.moveTo(-5, 3);
        ctx.quadraticCurveTo(-18, 1, -31, 2);
        ctx.moveTo(-1, 6);
        ctx.quadraticCurveTo(-11, 8, -23, 9);
        ctx.stroke();
        ctx.restore();
    }

    function drawBird(ctx, b) {
        var ink = COLORS.ink;
        var t = b.wingPhase || 0;
        var kick = b.wingKick || 0;

        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle || 0);
        if (b.scale) ctx.scale(b.scale, b.scale);

        var flutter = Math.sin(t + 0.9);
        var wingAngle = -0.08 + Math.sin(t) * (0.42 + 0.22 * kick) + kick * 0.58;

        // far wing, behind everything
        drawWing(ctx, -3, 0, wingAngle + 0.32, 0.84, '#2453ff', '#0d2fb8', '#07165a', 'rgba(255, 255, 255, 0.3)');

        // layered tail feathers
        ctx.save();
        ctx.translate(-17, 3);
        ctx.save();
        ctx.rotate(Math.PI - 0.42 + flutter * 0.06);
        drawLeaf(ctx, 29, 9, COLORS.cobalt, ink, 2.2);
        ctx.restore();
        ctx.save();
        ctx.rotate(Math.PI + 0.38 - flutter * 0.07);
        drawLeaf(ctx, 27, 8.5, COLORS.butter, ink, 2.2);
        ctx.restore();
        ctx.save();
        ctx.rotate(Math.PI - 0.02 + flutter * 0.04);
        drawLeaf(ctx, 35, 10.5, COLORS.coral, ink, 2.3);
        ctx.restore();
        ctx.restore();

        // head tuft — two little feathers that live behind the crown
        ctx.save();
        ctx.translate(0, -21);
        ctx.rotate(-Math.PI / 2 - 0.42);
        drawLeaf(ctx, 20, 7.5, COLORS.butter, ink, 2.2);
        ctx.restore();
        ctx.save();
        ctx.translate(5, -22);
        ctx.rotate(-Math.PI / 2 + 0.08 + Math.sin(t * 0.7) * 0.06);
        drawLeaf(ctx, 23, 8, COLORS.coral, ink, 2.2);
        ctx.restore();

        // round coral body
        var bodyGrad = ctx.createLinearGradient(-13, -26, 14, 25);
        bodyGrad.addColorStop(0, '#ffa48c');
        bodyGrad.addColorStop(0.55, '#ff8063');
        bodyGrad.addColorStop(1, '#ee6043');
        ctx.beginPath();
        ctx.ellipse(0, 0, 28, 25, 0, 0, TAU);
        ctx.fillStyle = bodyGrad;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.9;
        ctx.stroke();

        // Glassy body reflections: soft sky shine, crisp glint and a warm bounce
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, 27.5, 24.5, 0, 0, TAU);
        ctx.clip();
        ctx.beginPath();
        ctx.ellipse(-9, -15, 13, 5.4, -0.5, 0, TAU);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-14, -11.5, 2.1, 0, TAU);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.66)';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(16, 17, 13, 5, 0.35, 0, TAU);
        ctx.fillStyle = 'rgba(255, 226, 122, 0.24)';
        ctx.fill();
        ctx.restore();

        // butter belly patch
        ctx.save();
        ctx.translate(6, 9);
        ctx.rotate(-0.12);
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 13, 0, 0, TAU);
        ctx.fillStyle = '#fff1c7';
        ctx.fill();
        ctx.strokeStyle = 'rgba(11, 12, 16, 0.2)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(213, 155, 88, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-5, 1, 4, 0.25, Math.PI * 0.8);
        ctx.moveTo(4, 4);
        ctx.arc(9, 5, 4, 0.2, Math.PI * 0.75);
        ctx.stroke();
        ctx.restore();

        // rosy cheek
        ctx.beginPath();
        ctx.ellipse(8, 6.5, 5.6, 3.8, 0, 0, TAU);
        ctx.fillStyle = 'rgba(217, 74, 47, 0.32)';
        ctx.fill();

        // near wing
        drawWing(ctx, -5, 3, wingAngle, 1, '#3f6bff', '#1847f2', ink, 'rgba(255, 255, 255, 0.44)');

        // eye with blink lid
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(12.5, -7.5, 8.3, 9.4, 0, 0, TAU);
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2, -20, 30, 30);
        ctx.beginPath();
        ctx.arc(15, -7.2, 4.1, 0, TAU);
        ctx.fillStyle = ink;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(16.5, -8.8, 1.45, 0, TAU);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(13.2, -10.4, 0.72, 0, TAU);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fill();
        var blink = clamp(b.blink || 0, 0, 1);
        if (blink > 0) {
            var lid = 19 * blink + 0.5;
            ctx.fillStyle = '#ff8063';
            ctx.fillRect(-2, -20, 30, lid + 1);
            ctx.beginPath();
            ctx.moveTo(-2, -20 + lid + 1);
            ctx.quadraticCurveTo(11, -16.5 + lid + 1, 25, -20 + lid + 1);
            ctx.strokeStyle = 'rgba(11, 12, 16, 0.62)';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        ctx.restore();
        ctx.beginPath();
        ctx.ellipse(12.5, -7.5, 8.3, 9.4, 0, 0, TAU);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // determined little eyebrow
        ctx.beginPath();
        ctx.moveTo(4.2, -17.8);
        ctx.quadraticCurveTo(10.5, -20.6, 17, -18.2);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.3;
        ctx.lineCap = 'round';
        ctx.stroke();

        // beak — two rounded strokes
        var beakGrad = ctx.createLinearGradient(22, -5, 39, 8);
        beakGrad.addColorStop(0, '#ffe27a');
        beakGrad.addColorStop(1, '#ffb93e');
        ctx.beginPath();
        ctx.moveTo(21, -3.6);
        ctx.quadraticCurveTo(32, -4.6, 42, -0.8);
        ctx.quadraticCurveTo(34, 4.2, 22, 4.2);
        ctx.closePath();
        ctx.fillStyle = beakGrad;
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(24, -2.5);
        ctx.quadraticCurveTo(31, -2.8, 38.5, -1.2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(22, 4.2);
        ctx.quadraticCurveTo(31, 3.9, 36.4, 2.8);
        ctx.quadraticCurveTo(32, 9.2, 22.5, 8.4);
        ctx.closePath();
        ctx.fillStyle = '#ffc24d';
        ctx.fill();
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.restore();
    }

    /* ---------------------------------------------------------------------- */
    /* Particles & floating score notes                                       */
    /* ---------------------------------------------------------------------- */

    function addParticle(p) {
        if (run.particles.length > 140) run.particles.shift();
        run.particles.push(p);
    }

    function addFloater(text, x, y, color, size) {
        run.floaters.push({ text: text, x: x, y: y, color: color || COLORS.ink, size: size || 38, life: 0.9, maxLife: 0.9 });
    }

    function spawnFlapPuff() {
        if (reduceMotion.matches) return;
        var x = bird.x - 28;
        var y = bird.y + 14;
        for (var i = 0; i < 2; i += 1) {
            addParticle({
                type: 'puff', x: x + rand(-4, 4), y: y + rand(-4, 6),
                vx: rand(-110, -40), vy: rand(20, 80), g: 30, drag: 1.8,
                life: rand(0.28, 0.44), maxLife: 0.44, size: rand(4, 8), rot: 0, vr: 0,
                color: 'rgba(255, 255, 255, 0.86)'
            });
        }
        if (Math.random() < 0.7) {
            addParticle({
                type: 'feather', x: bird.x - 16 + rand(-4, 4), y: bird.y + rand(2, 12),
                vx: rand(-70, -20), vy: rand(30, 70), g: 70, drag: 1.2,
                life: rand(0.5, 0.8), maxLife: 0.8, size: rand(5, 8), rot: rand(0, TAU), vr: rand(-4, 4),
                color: pick([COLORS.butter, COLORS.coral, COLORS.mint, '#7f9cff'])
            });
        }
    }

    function burstScore(x, y) {
        if (reduceMotion.matches) return;
        var colors = [COLORS.butter, COLORS.coral, COLORS.mint, '#7f9cff'];
        for (var i = 0; i < 5; i += 1) {
            var angle = rand(0, TAU);
            var speed = rand(60, 150);
            addParticle({
                type: 'star', x: x + rand(-8, 8), y: y + rand(-28, 28),
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 30, g: 180, drag: 1.6,
                life: rand(0.5, 0.8), maxLife: 0.8, size: rand(5, 9), rot: rand(0, TAU), vr: rand(-5, 5),
                color: colors[i % colors.length]
            });
        }
    }

    function burstHit(x, y) {
        var colors = [COLORS.coral, COLORS.butter, COLORS.cobalt, COLORS.mint, '#ffffff'];
        addParticle({
            type: 'ring', x: x, y: y, vx: 0, vy: 0, g: 0, drag: 0,
            life: 0.42, maxLife: 0.42, size: 20, rot: 0, vr: 0, color: 'rgba(11, 12, 16, 0.38)'
        });
        var count = reduceMotion.matches ? 6 : 18;
        for (var i = 0; i < count; i += 1) {
            var angle = rand(0, TAU);
            var speed = rand(80, 340);
            addParticle({
                type: i % 3 === 0 ? 'star' : (i % 3 === 1 ? 'feather' : 'dot'),
                x: x + rand(-6, 6), y: y + rand(-6, 6),
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 90, g: 420, drag: 1.3,
                life: rand(0.55, 1.05), maxLife: 1.05, size: rand(5, 10), rot: rand(0, TAU), vr: rand(-7, 7),
                color: colors[i % colors.length]
            });
        }
    }

    function dustBurst(x, y) {
        var count = reduceMotion.matches ? 3 : 8;
        for (var i = 0; i < count; i += 1) {
            addParticle({
                type: 'puff', x: x + rand(-24, 24), y: y + rand(-4, 2),
                vx: rand(-120, 120), vy: rand(-90, -20), g: 160, drag: 2.2,
                life: rand(0.35, 0.65), maxLife: 0.65, size: rand(7, 13), rot: 0, vr: 0,
                color: 'rgba(255, 255, 255, 0.9)'
            });
        }
    }

    function updateParticles(dt) {
        for (var i = run.particles.length - 1; i >= 0; i -= 1) {
            var p = run.particles[i];
            p.life -= dt;
            if (p.life <= 0) {
                run.particles.splice(i, 1);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += p.g * dt;
            if (p.drag) {
                var damp = Math.exp(-p.drag * dt);
                p.vx *= damp;
                p.vy *= damp;
            }
            p.rot += p.vr * dt;
        }
        for (var f = run.floaters.length - 1; f >= 0; f -= 1) {
            var floater = run.floaters[f];
            floater.life -= dt;
            floater.y -= 46 * dt;
            if (floater.life <= 0) run.floaters.splice(f, 1);
        }
    }

    function drawStar(ctx, x, y, outer, inner, points, rotation) {
        ctx.beginPath();
        for (var i = 0; i < points * 2; i += 1) {
            var r = i % 2 === 0 ? outer : inner;
            var a = rotation + (i / (points * 2)) * TAU - Math.PI / 2;
            if (i === 0) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
            else ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        ctx.closePath();
    }

    function drawParticles(ctx) {
        for (var i = 0; i < run.particles.length; i += 1) {
            var p = run.particles[i];
            var lifeRatio = clamp(p.life / p.maxLife, 0, 1);
            var alpha = clamp(lifeRatio * 1.8, 0, 1);

            ctx.save();
            ctx.globalAlpha = alpha;
            if (p.type === 'puff') {
                var grow = 1 + (1 - lifeRatio) * 1.4;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * grow, 0, TAU);
                ctx.fillStyle = p.color;
                ctx.fill();
            } else if (p.type === 'ring') {
                var ringGrow = 1 + (1 - lifeRatio) * 2.6;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * ringGrow, 0, TAU);
                ctx.strokeStyle = p.color;
                ctx.lineWidth = 3.4 * lifeRatio + 0.6;
                ctx.stroke();
            } else if (p.type === 'star') {
                drawStar(ctx, p.x, p.y, p.size, p.size * 0.4, 4, p.rot);
                ctx.fillStyle = p.color;
                ctx.fill();
                ctx.strokeStyle = 'rgba(11, 12, 16, 0.45)';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            } else if (p.type === 'feather') {
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rot);
                ctx.scale(1, 0.72 + 0.28 * Math.sin(p.rot * 2));
                drawLeaf(ctx, p.size * 2.1, p.size * 0.72, p.color, 'rgba(11, 12, 16, 0.48)', 1.5);
            } else {
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * 0.55, 0, TAU);
                ctx.fillStyle = p.color;
                ctx.fill();
                ctx.strokeStyle = 'rgba(11, 12, 16, 0.35)';
                ctx.lineWidth = 1.2;
                ctx.stroke();
            }
            ctx.restore();
        }

        for (var f = 0; f < run.floaters.length; f += 1) {
            var floater = run.floaters[f];
            var fade = clamp(floater.life / 0.35, 0, 1);
            ctx.save();
            ctx.globalAlpha = fade;
            ctx.font = '700 ' + floater.size + 'px "Kalam", "Patrick Hand", cursive';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
            ctx.lineWidth = 6;
            ctx.strokeText(floater.text, floater.x, floater.y);
            ctx.fillStyle = floater.color;
            ctx.fillText(floater.text, floater.x, floater.y);
            ctx.restore();
        }
    }

    /* ---------------------------------------------------------------------- */
    /* Gameplay                                                               */
    /* ---------------------------------------------------------------------- */

    function spacingFor(score) {
        return run.speed * lerp(1.62, 1.3, clamp(score / 28, 0, 1));
    }

    function nextGapCenter(gap) {
        var minC = 48 + gap / 2;
        var maxC = GY - 44 - gap / 2;
        var prev = run.lastGapCenter;
        var mid = (minC + maxC) / 2;
        var delta = rand(-1, 1) * 134;
        var target = prev + delta + (mid - prev) * 0.16;
        return clamp(target, minC, maxC);
    }

    function spawnGate(x) {
        var gap = run.gap;
        var minC = 48 + gap / 2;
        var maxC = GY - 44 - gap / 2;
        var center;
        if (run.gateCount === 0) {
            center = clamp(WORLD_H * 0.46 + rand(-30, 30), minC, maxC);
        } else {
            center = nextGapCenter(gap);
        }
        run.lastGapCenter = center;
        var wobble = run.score >= 12 ? Math.min(16, (run.score - 11) * 1.35) : 0;
        run.gates.push({
            x: x,
            gapCenter: center,
            gapSize: gap,
            effectiveCenter: center,
            passed: false,
            schemeTop: PENCIL_ORDER[run.gateCount % PENCIL_ORDER.length],
            schemeBottom: PENCIL_ORDER[(run.gateCount + 4) % PENCIL_ORDER.length],
            wobbleAmp: wobble,
            wobblePhase: rand(0, TAU),
            shine: rand(0, TAU)
        });
        run.gateCount += 1;
    }

    function spawnDue() {
        var guard = 0;
        while (run.spawnCursor <= gameW + 130 && guard < 8) {
            spawnGate(run.spawnCursor);
            run.spawnCursor += spacingFor(run.score);
            guard += 1;
        }
    }

    function updateBlink(dt) {
        if (bird.blinkT > 0) {
            bird.blinkT = Math.max(0, bird.blinkT - dt);
            if (bird.blinkT === 0) bird.blinkIn = rand(1.8, 4.6);
        } else {
            bird.blinkIn -= dt;
            if (bird.blinkIn <= 0) {
                bird.blinkT = BLINK_DUR;
                bird.blinkIn = rand(1.8, 4.6);
            }
        }
        bird.blink = bird.blinkT > 0 ? Math.sin(clamp(1 - bird.blinkT / BLINK_DUR, 0, 1) * Math.PI) : 0;
    }

    function updateBirdAnimation(dt, alive) {
        bird.wingKick = Math.max(0, bird.wingKick - dt * (alive ? 5.2 : 2.1));
        bird.wingPhase += dt * (alive ? (8.4 + bird.wingKick * 26) : 4.2);
        updateBlink(dt);
    }

    function doFlap() {
        if (mode !== 'playing') return;
        bird.vy = FLAP_VY;
        bird.wingKick = 1;
        Sound.play('flap');
        spawnFlapPuff();
    }

    function beginRun() {
        if (mode !== 'ready') return;
        mode = 'playing';
        pausedFrom = null;
        run.score = 0;
        run.time = 0;
        run.speed = SPEED_START;
        run.gap = GAP_START;
        run.spawnCursor = bird.x + run.speed * 1.45;
        run.lastGapCenter = clamp(WORLD_H * 0.46, 48 + run.gap / 2, GY - 44 - run.gap / 2);
        run.gates = [];
        run.particles = [];
        run.floaters = [];
        run.gateCount = 0;
        flapHint.classList.add('is-hidden');
        accumulator = 0;
        lastFrame = performance.now();
        spawnDue();
        updatePauseUi();
        updateHud();
        doFlap();
    }

    function collidesWith(gate) {
        if (bird.x + HIT_R <= gate.x - COLLIDE_HALF || bird.x - HIT_R >= gate.x + COLLIDE_HALF) {
            return false;
        }
        var top = gate.effectiveCenter - gate.gapSize / 2;
        var bottom = gate.effectiveCenter + gate.gapSize / 2;
        // The tips are forgiving: only the barrels and the thick part of the
        // sharpened cones count, and the bird's round core is a little smaller
        // than its feathers.
        return (bird.y - HIT_R < top - 22) || (bird.y + HIT_R > bottom + 22);
    }

    function updatePlaying(dt) {
        run.time += dt;
        run.speed = Math.min(SPEED_MAX, SPEED_START + run.score * SPEED_STEP);
        run.gap = lerp(GAP_START, GAP_MIN, clamp(run.score / 24, 0, 1));
        ambient.scroll += run.speed * dt;
        run.spawnCursor -= run.speed * dt;
        spawnDue();

        run.shake = Math.max(0, run.shake - dt * 46);
        run.flash = Math.max(0, run.flash - dt * 4.5);

        // Bird physics — fixed timestep, so 60 Hz and 120 Hz match exactly.
        bird.vy = Math.min(MAX_FALL, bird.vy + GRAVITY * dt);
        bird.y += bird.vy * dt;
        if (bird.y < 28) {
            bird.y = 28;
            if (bird.vy < 0) bird.vy = 0;
        }
        var targetAngle = clamp(bird.vy / 620, -0.46, 1.08);
        bird.angle += (targetAngle - bird.angle) * (1 - Math.exp(-9.5 * dt));
        updateBirdAnimation(dt, true);

        for (var i = run.gates.length - 1; i >= 0; i -= 1) {
            var gate = run.gates[i];
            gate.x -= run.speed * dt;
            gate.shine += dt;

            if (gate.wobbleAmp > 0) {
                var minC = 48 + gate.gapSize / 2;
                var maxC = GY - 44 - gate.gapSize / 2;
                gate.effectiveCenter = clamp(
                    gate.gapCenter + Math.sin(gate.wobblePhase + run.time * 1.85) * gate.wobbleAmp,
                    minC,
                    maxC
                );
            }

            if (!gate.passed && gate.x + COLLIDE_HALF < bird.x - 4) {
                gate.passed = true;
                run.score += 1;
                Sound.play('score');
                updateHud(true);
                burstScore(gate.x, gate.effectiveCenter);
                addFloater('+1', bird.x + 46, bird.y - 48, COLORS.cobaltDeep, 38);
            }

            if (mode === 'playing' && collidesWith(gate)) {
                beginDying(false);
                break;
            }

            if (gate.x < -130) run.gates.splice(i, 1);
        }

        if (mode !== 'playing') return;
        if (bird.y + HIT_R >= GY - 2) beginDying(true);
    }

    function beginDying(grounded) {
        if (mode !== 'playing') return;
        mode = 'dying';
        run.dieT = grounded ? 0.16 : 0;
        run.landed = !!grounded;
        run.shake = grounded ? 9 : 15;
        run.flash = grounded ? 0.3 : 0.5;
        flapHint.classList.add('is-hidden');

        if (grounded) {
            bird.y = GY - 18;
            bird.vy = 0;
        } else {
            bird.vy = Math.min(bird.vy, -175);
        }

        Sound.play('hit');
        burstHit(bird.x, bird.y);
        if (grounded) {
            dustBurst(bird.x, GY - 2);
        } else {
            schedule(function () {
                if (mode === 'dying') Sound.play('fall');
            }, 100);
        }
        updatePauseUi();
    }

    function updateDying(dt) {
        run.dieT += dt;
        run.shake = Math.max(0, run.shake - dt * 50);
        run.flash = Math.max(0, run.flash - dt * 4.8);

        if (run.landed) {
            bird.y = GY - 18;
            bird.vy = 0;
            bird.angle += (1.32 - bird.angle) * (1 - Math.exp(-12 * dt));
            updateBirdAnimation(dt, false);
            if (run.dieT >= 0.26) finishRun();
            return;
        }

        bird.vy = Math.min(MAX_FALL, bird.vy + GRAVITY * 1.08 * dt);
        bird.y += bird.vy * dt;
        bird.angle = Math.min(1.36, bird.angle + dt * 3.2);
        updateBirdAnimation(dt, false);

        if (bird.y + 18 >= GY) {
            bird.y = GY - 18;
            bird.vy = 0;
            run.landed = true;
            run.shake = Math.max(run.shake, 9);
            dustBurst(bird.x, GY - 2);
            if (run.dieT < 0.26) run.dieT = 0.26;
        }
        if (run.dieT > 1.8) finishRun();
    }

    function finishRun() {
        if (run.finished) return;
        run.finished = true;
        mode = 'gameover';

        var result = Storage.recordScore(run.score);
        save = result.save;
        run.isNewBest = result.isNewBest;

        finalScore.textContent = String(run.score);
        finalBest.textContent = String(save.best);
        newBestBadge.hidden = !result.isNewBest;
        gameoverNote.textContent = result.isNewBest ? 'a shiny new best' : 'flight log';

        if (result.isNewBest) {
            resultNote.textContent = 'A new personal best. That little bird is showing off.';
        } else if (run.score === 0) {
            resultNote.textContent = pick([
                'Every good bird has one more flight in them.',
                'A short flight, and a good lesson in pencil safety.'
            ]);
        } else if (run.score < 4) {
            resultNote.textContent = pick([
                'The sky is starting to feel friendly.',
                'Nice hops! Those pencils barely stood a chance.'
            ]);
        } else {
            resultNote.textContent = pick([
                'Those pencils never saw that coming.',
                'Smooth flying out there. The sky approves.'
            ]);
        }

        gameoverOverlay.hidden = false;
        gameoverOverlay.classList.remove('is-open');
        void gameoverOverlay.offsetWidth;
        gameoverOverlay.classList.add('is-open');

        updateHud();
        updatePauseUi();
        refreshHomeStats();

        liveRegion.textContent = 'Game over. Score ' + run.score + '. Best ' + save.best +
            (result.isNewBest ? '. New best!' : '.');

        Sound.play('gameover');
        if (result.isNewBest) {
            schedule(function () {
                if (mode === 'gameover') Sound.play('newbest');
            }, 480);
        }
        schedule(function () {
            if (mode === 'gameover') retryBtn.focus({ preventScroll: true });
        }, 80);
    }

    function resetRun() {
        clearTimers();
        run = createRun();
        runCounter += 1;
        run.id = runCounter;
        bird = createBird();
        bird.x = birdXFor(gameW);
        bird.baseY = clamp(WORLD_H * 0.43, 130, GY - 180);
        bird.y = bird.baseY;
        bird.wingPhase = rand(0, TAU);

        mode = 'ready';
        pausedFrom = null;
        accumulator = 0;
        lastFrame = performance.now();

        pauseOverlay.hidden = true;
        pauseOverlay.classList.remove('is-open');
        gameoverOverlay.hidden = true;
        gameoverOverlay.classList.remove('is-open');
        newBestBadge.hidden = true;
        flapHint.classList.remove('is-hidden');

        updatePauseUi();
        updateHud();
        updateMuteUi();
        liveRegion.textContent = 'Wing Dash ready. Tap, click, or press Space to flap.';
    }

    function restartRun() {
        resetRun();
        beginRun();
        gameCanvas.focus({ preventScroll: true });
    }

    function pauseGame(silent) {
        if (mode !== 'playing' && mode !== 'ready') return;
        pausedFrom = mode;
        mode = 'paused';
        updatePauseUi();

        pauseOverlay.hidden = false;
        pauseOverlay.classList.remove('is-open');
        void pauseOverlay.offsetWidth;
        pauseOverlay.classList.add('is-open');

        if (!silent) Sound.play('click');
        if (!silent) {
            schedule(function () {
                if (mode === 'paused') resumeBtn.focus({ preventScroll: true });
            }, 40);
        }
    }

    function resumeGame() {
        if (mode !== 'paused') return;
        mode = pausedFrom || 'playing';
        pausedFrom = null;
        pauseOverlay.hidden = true;
        pauseOverlay.classList.remove('is-open');
        accumulator = 0;
        lastFrame = performance.now();
        updatePauseUi();
        Sound.play('click');
        gameCanvas.focus({ preventScroll: true });
    }

    function togglePause() {
        if (mode === 'paused') resumeGame();
        else if (mode === 'playing' || mode === 'ready') pauseGame(false);
    }

    function toggleMute() {
        var next = !Sound.isMuted();
        Sound.setMuted(next);
        save = Storage.setMuted(next);
        updateMuteUi();
        if (!next) {
            Sound.unlock();
            Sound.play('click');
        }
        // Hand the keyboard back to the game so the next Space/ArrowUp flaps
        // instead of pressing the mute button again.
        if (mode === 'ready' || mode === 'playing') {
            gameCanvas.focus({ preventScroll: true });
        }
    }

    /* ---------------------------------------------------------------------- */
    /* HUD & screens                                                          */
    /* ---------------------------------------------------------------------- */

    function updateMuteUi() {
        var muted = Sound.isMuted();
        muteBtn.classList.toggle('is-muted', muted);
        muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
        muteBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
        muteBtn.title = muted ? 'Unmute sound' : 'Mute sound';
    }

    function updatePauseUi() {
        var paused = mode === 'paused';
        pauseBtn.classList.toggle('is-paused', paused);
        pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
        pauseBtn.setAttribute('aria-label', paused ? 'Resume game' : 'Pause game');
        pauseBtn.title = paused ? 'Resume game' : 'Pause game';
    }

    function updateHud(pop) {
        scoreValue.textContent = String(run.score);
        // While a run is in progress, show the best as it stands including the
        // current score so a record run updates the HUD immediately.
        gameBest.textContent = String(Math.max(save.best, run.score));
        if (pop) {
            hudScore.classList.remove('is-pop');
            void hudScore.offsetWidth;
            hudScore.classList.add('is-pop');
        }
    }

    function refreshHomeStats() {
        homeBest.textContent = String(save.best);
        homeGames.textContent = String(save.games);
        gameBest.textContent = String(save.best);
        startBtn.setAttribute('aria-label', 'Start the Game. Best score ' + save.best + ', games played ' + save.games + '.');

        topRuns.textContent = '';
        for (var i = 0; i < 5; i += 1) {
            var value = save.top5[i];
            var chip = document.createElement('span');
            if (value > 0) {
                chip.className = 'run-chip' + (i === 0 ? ' is-top' : '');
                chip.textContent = String(value);
            } else {
                chip.className = 'run-chip is-empty';
                chip.textContent = '—';
            }
            topRuns.appendChild(chip);
        }
    }

    function startGame() {
        Sound.unlock();
        clearTimers();
        document.body.classList.add('is-playing');
        homeScreen.setAttribute('aria-hidden', 'true');
        gameLayer.hidden = false;
        resizeGame();
        resetRun();
        gameCanvas.focus({ preventScroll: true });
    }

    function goHome() {
        clearTimers();
        mode = 'home';
        pausedFrom = null;
        gameLayer.hidden = true;
        document.body.classList.remove('is-playing');
        homeScreen.removeAttribute('aria-hidden');
        pauseOverlay.hidden = true;
        pauseOverlay.classList.remove('is-open');
        gameoverOverlay.hidden = true;
        gameoverOverlay.classList.remove('is-open');
        accumulator = 0;
        lastFrame = performance.now();
        refreshHomeStats();
        updateMuteUi();
        resizePreview();
        startBtn.focus({ preventScroll: true });
    }

    /* ---------------------------------------------------------------------- */
    /* Simulation step, rendering and main loop                               */
    /* ---------------------------------------------------------------------- */

    function step(dt) {
        if (mode === 'home' || mode === 'paused') return;
        ambient.time += dt;

        if (mode === 'ready') {
            bird.bobT += dt;
            bird.y = bird.baseY + Math.sin(bird.bobT * 2.45) * 9;
            bird.angle = Math.sin(bird.bobT * 2.45 + 0.7) * 0.055;
            bird.wingKick = 0.22 + 0.12 * Math.sin(bird.bobT * 4.1);
            bird.wingPhase += dt * 8.4;
            updateBlink(dt);
            ambient.scroll += dt * 56;
            updateParticles(dt);
            return;
        }

        if (mode === 'playing') {
            updatePlaying(dt);
            updateParticles(dt);
            return;
        }

        if (mode === 'dying') {
            updateDying(dt);
            updateParticles(dt);
            return;
        }

        if (mode === 'gameover') {
            ambient.scroll += dt * 14;
            run.shake = Math.max(0, run.shake - dt * 46);
            run.flash = Math.max(0, run.flash - dt * 4.5);
            updateParticles(dt);
        }
    }

    function drawGame() {
        var ctx = gctx;
        ctx.setTransform(gameDpr * gameScale, 0, 0, gameDpr * gameScale, 0, 0);
        ctx.clearRect(0, 0, gameW, WORLD_H);

        ctx.save();
        if (run.shake > 0.1 && !reduceMotion.matches) {
            ctx.translate((Math.random() * 2 - 1) * run.shake * 0.55, (Math.random() * 2 - 1) * run.shake * 0.55);
        }

        drawAmbient(ctx, gameW, WORLD_H, ambient.time, ambient.scroll, GROUND_H);

        // Floor reflections first, then the pencils and bird above them.
        for (var r = 0; r < run.gates.length; r += 1) {
            var reflectedGate = run.gates[r];
            if (reflectedGate.x > -120 && reflectedGate.x < gameW + 120) {
                drawGateReflection(ctx, reflectedGate, GY, 1, gameW, WORLD_H);
            }
        }
        drawBirdReflection(ctx, gameW, WORLD_H, GY, bird);

        for (var i = 0; i < run.gates.length; i += 1) {
            var gate = run.gates[i];
            if (gate.x > -120 && gate.x < gameW + 120) {
                drawPencilGate(ctx, gate, GY, 1, ambient.time);
            }
        }

        drawBird(ctx, bird);
        drawParticles(ctx);
        ctx.restore();

        if (run.flash > 0.01) {
            ctx.fillStyle = 'rgba(255, 255, 255, ' + Math.min(0.62, run.flash).toFixed(3) + ')';
            ctx.fillRect(-20, -20, gameW + 40, WORLD_H + 40);
        }
    }

    function frame(now) {
        var dt = (now - lastFrame) / 1000;
        lastFrame = now;
        if (!isFinite(dt) || dt < 0) dt = 0;
        // Keep real-time speed down to 10 fps; below that we slow down rather
        // than spiral. 60 Hz, 120 Hz and 144 Hz displays all advance identically.
        dt = Math.min(dt, 0.1);

        if (mode === 'home') {
            if (!document.hidden) {
                previewTime += dt;
                drawPreview(previewTime);
            }
        } else if (!document.hidden) {
            if (mode !== 'paused') {
                accumulator += dt;
                var steps = 0;
                while (accumulator >= FIXED_DT && steps < 12) {
                    step(FIXED_DT);
                    accumulator -= FIXED_DT;
                    steps += 1;
                    if (mode === 'paused') break;
                }
                if (steps >= 12) accumulator = 0;
            }
            drawGame();
        }

        window.requestAnimationFrame(frame);
    }

    /* ---------------------------------------------------------------------- */
    /* Input                                                                  */
    /* ---------------------------------------------------------------------- */

    startBtn.addEventListener('click', function () {
        Sound.unlock();
        Sound.play('start');
        startGame();
    });

    gameCanvas.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        event.preventDefault();
        Sound.unlock();
        if (mode === 'ready') beginRun();
        else if (mode === 'playing') doFlap();
    }, { passive: false });

    gameLayer.addEventListener('contextmenu', function (event) {
        event.preventDefault();
    });

    gameLayer.addEventListener('gesturestart', function (event) {
        event.preventDefault();
    });

    gameLayer.addEventListener('touchmove', function (event) {
        if (event.target === gameCanvas) event.preventDefault();
    }, { passive: false });

    pauseBtn.addEventListener('click', function () {
        if (mode === 'paused') resumeGame();
        else if (mode === 'playing' || mode === 'ready') pauseGame(false);
    });

    homeBtn.addEventListener('click', function () {
        Sound.play('click');
        goHome();
    });

    muteBtn.addEventListener('click', function () {
        Sound.unlock();
        toggleMute();
    });

    resumeBtn.addEventListener('click', function () {
        Sound.unlock();
        resumeGame();
    });

    pauseRestartBtn.addEventListener('click', function () {
        Sound.unlock();
        Sound.play('start');
        restartRun();
    });

    pauseHomeBtn.addEventListener('click', function () {
        Sound.play('click');
        goHome();
    });

    retryBtn.addEventListener('click', function () {
        Sound.unlock();
        Sound.play('start');
        restartRun();
    });

    homeOverBtn.addEventListener('click', function () {
        Sound.play('click');
        goHome();
    });

    gameoverOverlay.addEventListener('pointerdown', function (event) {
        if (event.target !== gameoverOverlay) return;
        event.preventDefault();
        Sound.unlock();
        Sound.play('start');
        restartRun();
    });

    window.addEventListener('keydown', function (event) {
        if (event.defaultPrevented) return;
        var key = event.key;

        if (key === 'Escape' || key === 'Esc') {
            if (mode === 'playing' || mode === 'ready' || mode === 'paused') {
                event.preventDefault();
                togglePause();
            }
            return;
        }

        if (key === 'm' || key === 'M') {
            if (mode !== 'home') {
                event.preventDefault();
                toggleMute();
            }
            return;
        }

        if (!isFlapKey(event)) return;
        if (mode === 'home') return;

        var target = event.target;
        var onControl = target && target.closest && target.closest('button, a, input, textarea, select');

        if (mode === 'gameover') {
            if (onControl && (event.code === 'Space' || key === ' ')) return; // let the focused button act
            event.preventDefault();
            Sound.unlock();
            Sound.play('start');
            restartRun();
            return;
        }

        if (mode === 'paused' || mode === 'dying') {
            if (onControl && (event.code === 'Space' || key === ' ')) return;
            event.preventDefault();
            return;
        }

        if (onControl && (event.code === 'Space' || key === ' ')) return;

        event.preventDefault();
        Sound.unlock();
        if (mode === 'ready') beginRun();
        else if (mode === 'playing') doFlap();
    }, { passive: false });

    document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
            if (mode === 'playing' || mode === 'ready') pauseGame(true);
        } else {
            lastFrame = performance.now();
            accumulator = 0;
        }
    });

    window.addEventListener('pagehide', function () {
        if (mode === 'playing' || mode === 'ready') pauseGame(true);
    });

    function onResize() {
        resizePreview();
        if (mode !== 'home') resizeGame();
    }

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', function () {
        window.setTimeout(onResize, 120);
        window.setTimeout(onResize, 320);
    });

    /* ---------------------------------------------------------------------- */
    /* Read-only snapshot (handy for testing and debugging)                   */
    /* ---------------------------------------------------------------------- */

    window.WingDashGame = {
        snapshot: function () {
            return {
                mode: mode,
                score: run.score,
                best: save.best,
                top5: save.top5.slice(),
                games: save.games,
                muted: Sound.isMuted(),
                speed: run.speed,
                gap: run.gap,
                bird: { x: bird.x, y: bird.y, vy: bird.vy },
                gates: run.gates.map(function (g) {
                    return {
                        x: g.x,
                        gapCenter: g.gapCenter,
                        effectiveCenter: g.effectiveCenter,
                        gapSize: g.gapSize,
                        passed: g.passed
                    };
                }),
                worldWidth: gameW,
                worldHeight: WORLD_H,
                groundY: GY
            };
        }
    };

    /* ---------------------------------------------------------------------- */
    /* Boot                                                                   */
    /* ---------------------------------------------------------------------- */

    function init() {
        save = Storage.load();
        Sound.setMuted(save.muted === true);
        updateMuteUi();
        updatePauseUi();
        refreshHomeStats();
        resizePreview();
        resizeGame();
        lastFrame = performance.now();
        window.requestAnimationFrame(frame);
    }

    init();
})();
