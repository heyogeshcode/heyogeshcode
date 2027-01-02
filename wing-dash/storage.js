/**
 * Wing Dash — cookie save data.
 * One small cookie keeps the best score, top five runs, games played and mute.
 * Anything missing, malformed or out of range falls back to safe defaults.
 */
(function (global) {
    'use strict';

    var COOKIE_NAME = 'wingdash_save';
    var MAX_AGE = 60 * 60 * 24 * 365; // one year
    var MAX_SCORE = 999999;
    var MAX_RUNS = 5;

    function defaults() {
        return { best: 0, top5: [], games: 0, muted: false };
    }

    function wholeNumber(value, min, max) {
        var number = Number(value);
        if (!isFinite(number)) return min;
        number = Math.floor(number);
        if (number < min) return min;
        if (number > max) return max;
        return number;
    }

    function sanitize(raw) {
        var clean = defaults();
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;

        var runs = [];
        if (Array.isArray(raw.top5)) {
            raw.top5.slice(0, 20).forEach(function (item) {
                var value = wholeNumber(item, 0, MAX_SCORE);
                if (value > 0) runs.push(value);
            });
        }
        runs.sort(function (a, b) { return b - a; });
        clean.top5 = runs.slice(0, MAX_RUNS);
        clean.best = Math.max(wholeNumber(raw.best, 0, MAX_SCORE), clean.top5[0] || 0);
        clean.games = wholeNumber(raw.games, 0, 100000000);
        clean.muted = raw.muted === true;
        return clean;
    }

    function readCookie() {
        try {
            var parts = document.cookie ? document.cookie.split(/;\s*/) : [];
            for (var i = 0; i < parts.length; i += 1) {
                var separator = parts[i].indexOf('=');
                if (separator === -1) continue;
                var name = parts[i].slice(0, separator);
                if (name !== COOKIE_NAME) continue;
                var value = parts[i].slice(separator + 1);
                return decodeURIComponent(value);
            }
        } catch (error) {
            return null;
        }
        return null;
    }

    function load() {
        var text = readCookie();
        if (!text) return defaults();
        try {
            return sanitize(JSON.parse(text));
        } catch (error) {
            return defaults();
        }
    }

    function save(data) {
        var clean = sanitize(data);
        var encoded = encodeURIComponent(JSON.stringify(clean));
        var secure = global.location && global.location.protocol === 'https:' ? '; Secure' : '';
        try {
            document.cookie = COOKIE_NAME + '=' + encoded +
                '; Max-Age=' + MAX_AGE +
                '; Path=/; SameSite=Lax' + secure;
        } catch (error) {
            // Cookies can be blocked. The game still works for this visit.
        }
        return clean;
    }

    /** Record one finished run. Returns the fresh save plus whether it set a new best. */
    function recordScore(score) {
        var previous = load();
        var value = wholeNumber(score, 0, MAX_SCORE);
        var wasBest = value > previous.best && value > 0;
        var next = {
            best: Math.max(previous.best, value),
            top5: previous.top5.slice(),
            games: previous.games + 1,
            muted: previous.muted
        };
        if (value > 0) {
            next.top5.push(value);
            next.top5.sort(function (a, b) { return b - a; });
            next.top5 = next.top5.slice(0, MAX_RUNS);
        }
        return { save: save(next), isNewBest: wasBest };
    }

    function setMuted(muted) {
        var current = load();
        current.muted = muted === true;
        return save(current);
    }

    var api = {
        COOKIE_NAME: COOKIE_NAME,
        MAX_AGE: MAX_AGE,
        defaults: defaults,
        sanitize: sanitize,
        load: load,
        save: save,
        recordScore: recordScore,
        setMuted: setMuted
    };

    global.WingDashStorage = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
