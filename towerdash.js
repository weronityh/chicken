/* =====================================================================
   TOWER TOWN — «Башня» (towerdash.js)
   Оригинальный визуал: вечерний городок, дома-этажи, кран-балка с клешнёй,
   процедурный звук (WebAudio, без аудиофайлов). Работает поверх window.__tdHost.
   ===================================================================== */
(function () {
    'use strict';

    const H = window.__tdHost;
    if (!H) { console.warn('[towerdash] host bridge not found'); return; }
    const TW = H.tw;

    const IMG_BASE = 'towerdash/assets/v2/';
    const P = 132;          // шаг этажа (вирт. px)
    const K = 0.68;         // масштаб спрайта дома (300 * K = 204)
    const ROPE = 80;        // длина подвеса дома под клешнёй (вирт. px)
    const MAXW = 15000;
    const BET_MIN = 1, BET_MAX = 150;
    const BET_PRESETS = [1, 3, 5, 10, 20, 50, 100, 150];
    const BET_STEPS = [1, 2, 3, 5, 10, 15, 20, 30, 50, 75, 100, 150];
    const DIFF_KEYS = ['EASY', 'MEDIUM', 'HARD'];
    const DIFF_LABEL = { EASY: 'ЛЁГКАЯ', MEDIUM: 'СРЕДНЯЯ', HARD: 'СЛОЖНАЯ' };
    const TD_POSES_KEY = 'td_blockPoses';
    const MUSIC_NAMES = ['musicMainLayer1', 'musicMainLayer2', 'musicMainLayer3', 'musicMainLayer4', 'musicBonus1', 'musicBonus2'];
    /* 15 webp в towerdash/assets/v2 — больше никаких картинок игре не нужно */
    const IMG_NAMES = [
        'bg', 'logo', 'crane', 'coin', 'smoke',
        'blk_base_brick', 'blk_base_shop', 'blk_mid_brick', 'blk_mid_glass', 'blk_mid_wood', 'blk_mid_panel',
        'blk_top_mansard', 'blk_top_flat', 'blk_top_spire', 'blk_broken'
    ];

    const EL = {};
    const td = {
        inited: false, loaded: false,
        root: null, stage: null, canvas: null, ctx: null,
        vu: 1, vw: 592, vh: 1066, fx: 296, dpr: 1,
        t0: performance.now(), last: 0, hudAcc: 0, lastBal: -1,
        mode: 'idle',           // idle | play | bonus
        n: 0, cam: 0, camAnim: null,
        blocks: [],             // { e, skin, xOff }
        falling: null,          // { skin, xOff, e, cx0, cy0, rot0, t0, dur }
        brokenBlock: null,      // { skin, xOff }
        brokenFall: null,       // { skin, cx0, cy0, dir, t0, dur }
        hangVisible: true,
        skyMix: 0, skyTarget: 0, alt: 0, worldShift: 0,
        popups: [], flashes: [], smokes: [], coins: [], shake: null,
        resetFx: null, flow: false, busy: false, losing: false,
        bonus: null, bonusToken: 0, bonusSeq: 0,
        manualLadder: false, lowIdx: 0,
        bet: 10, difficulty: 'MEDIUM', betPopVal: 10,
        autoCfg: { cashStep: 3, rounds: 10, inf: false }, autoTimer: null,
        unlocked: false, imgs: new Map(), xCache: new Map(), poses: null,
        music: {}, loops: {}, sfxPool: new Map(),
        nodes: [], lbls: [],
        localActiveSince: 0, authIssuedAt: 0, retryT: null,
        qcTimers: [],
        stars: [], clouds: []
    };

    /* ------------------------------------------------------------------ utils */
    function tdClamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
    function tdClamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
    function tdEaseOutCubic(p) { return 1 - Math.pow(1 - p, 3); }
    function tdSmooth(p) { p = tdClamp01(p); return p * p * (3 - 2 * p); }
    function tdWait(ms) { return new Promise(function (r) { setTimeout(r, Math.max(0, ms)); }); }
    function tdFmtNum(m) {
        const n = Number(m);
        if (!Number.isFinite(n) || n <= 0) return '0.00';
        if (n >= 1000) return String(Math.round(n));
        return n.toFixed(2);
    }
    /* множитель: единый вид «×1,14» (знак умножения, запятая) */
    function tdFmtMult(m) {
        const n = Number(m);
        if (!Number.isFinite(n) || n <= 0) return '×0,00';
        if (n >= 1000) return '×' + Math.round(n).toLocaleString('ru-RU');
        return '×' + n.toFixed(2).replace('.', ',');
    }
    /* звёзды: всегда два знака после запятой — «8,50», «1 000,21» */
    function tdFmtMoney(n) {
        const v = Number(n) || 0;
        try { return v.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
        catch (e) { return v.toFixed(2).replace('.', ','); }
    }
    function tdHash(str) {
        let h = 2166136261 >>> 0;
        for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
        h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
        return h >>> 0;
    }
    function tdHexToRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
    function tdMixHex(a, b, t) {
        const A = tdHexToRgb(a), B = tdHexToRgb(b); t = tdClamp01(t);
        return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')';
    }
    /* верх последнего уложенного дома; ниже остаётся место ещё на 3–4 этажа до HUD */
    function tdLandY() { return td.vh - 706; }
    function tdBlockHalf() { return 150 * K; }

    /* ------------------------------------------------------------------ images */
    function tdImg(name) {
        let im = td.imgs.get(name);
        if (!im) {
            im = new Image();
            im.onload = function () { im._ok = true; };
            im.src = IMG_BASE + name + '.webp';
            td.imgs.set(name, im);
        }
        return im;
    }
    function tdImgOk(im) { return !!(im && im.complete && im.naturalWidth > 0); }

    function tdPreload() {
        const jobs = IMG_NAMES.slice();
        return new Promise(function (resolve) {
            let done = 0, finished = false; const total = jobs.length || 1;
            const fin = function () { if (finished) return; finished = true; resolve(); };
            const to = setTimeout(fin, 7000);
            const tick = function () {
                done++;
                if (EL.tdLoadFill) EL.tdLoadFill.style.width = Math.min(100, Math.round(done / total * 100)) + '%';
                if (done >= total) { clearTimeout(to); fin(); }
            };
            jobs.forEach(function (name) {
                let im = td.imgs.get(name);
                if (im && (im._ok || im._done)) { tick(); return; }
                if (!im) { im = new Image(); td.imgs.set(name, im); }
                im.onload = function () { im._ok = true; im._done = true; tick(); };
                im.onerror = function () { im._done = true; tick(); };
                im.src = IMG_BASE + name + '.webp';
            });
        });
    }

    /* ------------------------------------------------------------------ poses / skins */
    function tdLoadPoses() {
        if (td.poses) return td.poses;
        try { td.poses = JSON.parse(localStorage.getItem(TD_POSES_KEY) || '{}') || {}; } catch (e) { td.poses = {}; }
        if (typeof td.poses !== 'object' || Array.isArray(td.poses)) td.poses = {};
        return td.poses;
    }
    function tdSavePoses() {
        try {
            const p = tdLoadPoses(); const keys = Object.keys(p);
            if (keys.length > 20) { for (let i = 0; i < keys.length - 20; i++) delete p[keys[i]]; }
            localStorage.setItem(TD_POSES_KEY, JSON.stringify(p));
        } catch (e) {}
    }
    function tdXOff(key, e) {
        let arr = td.xCache.get(key);
        if (!arr) { arr = []; td.xCache.set(key, arr); }
        if (arr[e] !== undefined) return arr[e];
        let v;
        const persist = !(String(key).indexOf('b:') === 0);
        if (persist) {
            const poses = tdLoadPoses();
            const saved = poses[key] && poses[key][e];
            if (typeof saved === 'number' && isFinite(saved)) v = saved;
        }
        if (v === undefined) {
            const rnd = tdHash(key + '|x' + e) / 4294967296;
            v = Math.round(Math.max(-85, Math.min(85, (rnd * 2 - 1) * 85)) * 10) / 10;
            if (persist) {
                const poses = tdLoadPoses();
                if (!poses[key]) poses[key] = [];
                poses[key][e] = v;
                tdSavePoses();
            }
        }
        arr[e] = v;
        return v;
    }
    /* Дома-этажи (towerdash/assets/v2):
       blk_base_brick «Кирпичный дом», blk_base_shop «Лавка»,
       blk_mid_brick «Кирпичный этаж», blk_mid_glass «Стеклянный этаж»,
       blk_mid_wood «Деревянный этаж», blk_mid_panel «Панельный этаж»,
       blk_top_mansard «Мансарда», blk_top_flat «Плоская крыша с баком», blk_top_spire «Башенка со шпилем»,
       blk_broken «Руины». */
    const SKIN_MIDS = ['blk_mid_brick', 'blk_mid_glass', 'blk_mid_wood', 'blk_mid_panel'];
    const SKIN_TOPS = ['blk_top_mansard', 'blk_top_flat', 'blk_top_spire'];
    function tdSkin(key, e, len) {
        if (e <= 0) return (tdHash(key + '|b') & 1) ? 'blk_base_shop' : 'blk_base_brick';
        if (e >= len - 1) return SKIN_TOPS[tdHash(key + '|r' + e) % SKIN_TOPS.length];
        return SKIN_MIDS[tdHash(key + '|r' + e) % SKIN_MIDS.length];
    }
    function tdBrokenSkin(skin) { return 'blk_broken'; }
    function tdCurrentKey() {
        if (td.mode === 'bonus' && td.bonus) return td.bonus.key;
        return TW.gameId || 'idle';
    }

    /* ------------------------------------------------------------------ audio (WebAudio-синтез) */
    /* Никаких mp3: все звуки и фоновая музыка синтезируются осцилляторами и шумом. */
    const AU = { ctx: null, master: null, musicBus: null, sfxBus: null, noise: null, gains: {}, timer: null, on: false, next: 0, step: 0, loops: {} };

    function tdAuEnsure() {
        if (AU.ctx) return AU.ctx;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try {
            AU.ctx = new AC();
            AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.85; AU.master.connect(AU.ctx.destination);
            AU.musicBus = AU.ctx.createGain(); AU.musicBus.gain.value = 1; AU.musicBus.connect(AU.master);
            AU.sfxBus = AU.ctx.createGain(); AU.sfxBus.gain.value = 1; AU.sfxBus.connect(AU.master);
            const len = Math.floor(AU.ctx.sampleRate * 1);
            const buf = AU.ctx.createBuffer(1, len, AU.ctx.sampleRate);
            const d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            AU.noise = buf;
            tdAuGraph();
            if (!AU.timer) AU.timer = setInterval(tdMusicPump, 60);
        } catch (e) { AU.ctx = null; }
        return AU.ctx;
    }
    function tdAuGraph() {
        if (!AU.ctx) return;
        for (let i = 0; i < MUSIC_NAMES.length; i++) {
            if (AU.gains[i]) continue;
            try {
                const g = AU.ctx.createGain(); g.gain.value = 0; g.connect(AU.musicBus);
                AU.gains[i] = g;
            } catch (e) {}
        }
    }
    function tdTone(o) {
        const ctx = AU.ctx; if (!ctx || ctx.state !== 'running') return;
        try {
            const t0 = ctx.currentTime + Math.max(0, o.t || 0);
            const dur = Math.max(0.02, o.dur || 0.15);
            const osc = ctx.createOscillator(); const g = ctx.createGain();
            osc.type = o.type || 'sine';
            osc.frequency.setValueAtTime(Math.max(20, o.f || 440), t0);
            if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + dur);
            const v = Math.max(0.0002, o.vol === undefined ? 0.2 : o.vol);
            const atk = Math.min(dur * 0.5, o.attack === undefined ? 0.006 : o.attack);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(v, t0 + atk);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            osc.connect(g); g.connect(o.dest || AU.sfxBus);
            osc.start(t0); osc.stop(t0 + dur + 0.04);
        } catch (e) {}
    }
    function tdNoise(o) {
        const ctx = AU.ctx; if (!ctx || ctx.state !== 'running' || !AU.noise) return;
        try {
            const t0 = ctx.currentTime + Math.max(0, o.t || 0);
            const dur = Math.max(0.02, o.dur || 0.15);
            const src = ctx.createBufferSource(); src.buffer = AU.noise; src.loop = true;
            const flt = ctx.createBiquadFilter(); flt.type = o.type || 'lowpass';
            flt.frequency.setValueAtTime(Math.max(30, o.f || 1200), t0);
            if (o.f2) flt.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t0 + dur);
            flt.Q.value = o.q || 0.8;
            const g = ctx.createGain(); const v = Math.max(0.0002, o.vol === undefined ? 0.2 : o.vol);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(v, t0 + Math.min(dur * 0.5, o.attack === undefined ? 0.006 : o.attack));
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
            src.connect(flt); flt.connect(g); g.connect(o.dest || AU.sfxBus);
            src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
        } catch (e) {}
    }
    function tdArp(freqs, step, dur, type, vol, t0) {
        for (let i = 0; i < freqs.length; i++) tdTone({ f: freqs[i], t: (t0 || 0) + i * step, dur: dur, type: type, vol: vol });
    }
    function tdSfx(name, vol) {
        if (!name || !H.soundOn || !td.unlocked) return;
        if (!AU.ctx) return;
        const V = Math.max(0, Math.min(1, vol === undefined ? 1 : vol));
        const n = String(name);
        try {
            if (/^blockLaunch|^uiSwoosh/.test(n)) {
                tdNoise({ dur: 0.24, vol: 0.16 * V, type: 'bandpass', f: 420, f2: 2600, q: 1.1 });
                tdTone({ f: 300, f2: 760, dur: 0.22, type: 'triangle', vol: 0.11 * V });
            } else if (/^blockHit|^bonusBlockHit/.test(n)) {
                const k = parseInt(n.replace(/\D+/g, ''), 10) || 1;
                tdTone({ f: 150 - k * 9, f2: 48, dur: 0.22, type: 'sine', vol: 0.46 * V, attack: 0.002 });
                tdNoise({ dur: 0.08, vol: 0.2 * V, type: 'lowpass', f: 800 + k * 130 });
                tdTone({ f: 500 + k * 60, dur: 0.07, type: 'triangle', vol: 0.1 * V });
            } else if (/^blockDestroy|^bonusBlockDestroy/.test(n)) {
                tdNoise({ dur: 0.5, vol: 0.34 * V, type: 'lowpass', f: 1700, f2: 160 });
                tdTone({ f: 180, f2: 46, dur: 0.48, type: 'sawtooth', vol: 0.16 * V });
                tdTone({ f: 240, f2: 70, dur: 0.3, type: 'square', vol: 0.06 * V, t: 0.05 });
            } else if (/^AttemptLost/.test(n)) {
                tdTone({ f: 392, f2: 220, dur: 0.32, type: 'triangle', vol: 0.22 * V });
                tdTone({ f: 294, f2: 165, dur: 0.36, type: 'triangle', vol: 0.2 * V, t: 0.12 });
            } else if (/^stingerFail/.test(n)) {
                tdTone({ f: 330, f2: 150, dur: 0.42, type: 'sawtooth', vol: 0.12 * V });
                tdNoise({ dur: 0.3, vol: 0.16 * V, type: 'lowpass', f: 900, f2: 200 });
            } else if (/^stingerWin/.test(n)) {
                tdArp([523.25, 659.25, 783.99, 1046.5], 0.085, 0.34, 'triangle', 0.2 * V);
            } else if (/^stingerCashoutWinLabel|^uiCashoutWinLabel|^modalWinOpen/.test(n)) {
                tdArp([659.25, 880, 1318.5], 0.06, 0.26, 'triangle', 0.14 * V);
            } else if (/^modalCoinFallEnd/.test(n)) {
                for (let i = 0; i < 4; i++) tdTone({ f: 1500 + Math.random() * 1300, t: i * 0.05, dur: 0.09, type: 'triangle', vol: 0.13 * V });
            } else if (/^ConstructionComplete/.test(n)) {
                tdArp([392, 523.25, 659.25, 783.99, 1046.5], 0.1, 0.42, 'triangle', 0.2 * V);
                tdArp([523.25, 659.25, 783.99], 0.02, 0.7, 'triangle', 0.09 * V, 0.55);
                tdNoise({ t: 0.5, dur: 0.5, vol: 0.08 * V, type: 'highpass', f: 4500 });
            } else if (/^FreeSpinsCounterIncrease/.test(n)) {
                tdTone({ f: 880, dur: 0.09, type: 'triangle', vol: 0.16 * V });
                tdTone({ f: 1174.7, t: 0.06, dur: 0.12, type: 'triangle', vol: 0.14 * V });
            } else if (/^FreeSpinsCounterFinal/.test(n)) {
                tdTone({ f: 659.25, dur: 0.12, type: 'triangle', vol: 0.14 * V });
                tdTone({ f: 987.77, t: 0.08, dur: 0.16, type: 'triangle', vol: 0.12 * V });
            } else if (/^FreeSpinsBuildingSwap/.test(n)) {
                tdNoise({ dur: 0.22, vol: 0.14 * V, type: 'bandpass', f: 700, f2: 2400, q: 1.2 });
                tdTone({ f: 392, f2: 587.3, dur: 0.2, type: 'triangle', vol: 0.12 * V });
            } else if (/^uiBonusMultiplierShow/.test(n)) {
                tdArp([440, 554.4, 659.3], 0.07, 0.24, 'square', 0.07 * V);
            } else if (/^QualityControl/.test(n)) {
                tdTone({ f: 170, f2: 70, dur: 0.12, type: 'sine', vol: 0.34 * V, attack: 0.002 });
                tdTone({ f: 1318.5, t: 0.07, dur: 0.16, type: 'triangle', vol: 0.14 * V });
                tdTone({ f: 1760, t: 0.14, dur: 0.2, type: 'triangle', vol: 0.12 * V });
            } else if (/^modalClose/.test(n)) {
                tdTone({ f: 520, f2: 320, dur: 0.11, type: 'triangle', vol: 0.13 * V });
            } else if (/^uiTransition/.test(n)) {
                tdNoise({ dur: 0.16, vol: 0.1 * V, type: 'bandpass', f: 900, f2: 1900, q: 1.0 });
            } else if (/^buyBonusOpen/.test(n)) {
                tdTone({ f: 523.25, dur: 0.1, type: 'triangle', vol: 0.16 * V });
                tdTone({ f: 783.99, t: 0.08, dur: 0.2, type: 'triangle', vol: 0.16 * V });
            } else if (/^voiceCharacterLine/.test(n)) {
                const k = parseInt(n.replace(/\D+/g, ''), 10) || 1;
                const fail = /Fail/.test(n), bs = /BonusStart/.test(n);
                const base = fail ? 250 : (bs ? 440 : 330);
                const seq = fail ? [-3, -5, -7] : (bs ? [0, 4, 7, 12] : [0, 3, 5, 3]);
                for (let i = 0; i < seq.length; i++) {
                    const f = base * Math.pow(2, seq[i] / 12) * (1 + (k % 3) * 0.06);
                    tdTone({ f: f, t: i * 0.095, dur: 0.11, type: 'square', vol: 0.055 * V, attack: 0.02 });
                    tdTone({ f: f * 2, t: i * 0.095, dur: 0.09, type: 'triangle', vol: 0.05 * V });
                }
            }
        } catch (e) {}
    }
    function tdLoopStart(name, vol) {
        if (!H.soundOn || !td.unlocked || !AU.ctx) return;
        const v = vol === undefined ? 0.4 : vol;
        if (/modalCoinFallLoop/.test(name)) {
            tdLoopStop(name);
            let k = 0;
            AU.loops[name] = setInterval(function () {
                if (!H.soundOn || !td.unlocked || !AU.ctx) return;
                const f = 1500 + ((k++ * 397) % 1300);
                tdTone({ f: f, dur: 0.07, type: 'triangle', vol: 0.2 * v });
                if (k % 3 === 0) tdTone({ f: f * 1.5, dur: 0.05, type: 'sine', vol: 0.12 * v });
            }, 95);
        }
    }
    function tdLoopStop(name) {
        const t = AU.loops[name];
        if (t) { clearInterval(t); delete AU.loops[name]; }
    }
    function tdVoiceFail() { tdSfx('voiceCharacterLineFail' + (1 + Math.floor(Math.random() * 4)), 0.9); }
    function tdVoiceWin() { tdSfx('voiceCharacterLineWin' + (1 + Math.floor(Math.random() * 4)), 0.95); }
    function tdVoiceBonusStart() { tdSfx('voiceCharacterLineBonusStart' + (1 + Math.floor(Math.random() * 3)), 0.95); }

    function tdInitAudio() {
        MUSIC_NAMES.forEach(function (n) { td.music[n] = { vol: 0, lastVol: -1 }; });
    }
    function tdUnlockAudio() {
        if (td.unlocked) return;
        td.unlocked = true;
        const ctx = tdAuEnsure();
        if (!ctx) return;
        try { if (ctx.state === 'suspended' && ctx.resume) ctx.resume(); } catch (e) {}
        AU.next = 0;
        tdUpdateMusic(0.05);
    }
    const MUS_ROOTS = [45, 45, 41, 41, 48, 48, 43, 43];
    function tdMidi(m) { return 440 * Math.pow(2, (m - 69) / 12); }
    function tdMusicStep(i, t) {
        const ctx = AU.ctx; if (!ctx) return;
        const s = i % 16;
        const root = MUS_ROOTS[(i >> 2) % 8];
        const rel = function () { return t - ctx.currentTime; };
        const g = function (idx) { return AU.gains[idx] || AU.musicBus; };
        const on = function (idx) { const m = td.music[MUSIC_NAMES[idx]]; return !!(m && m.vol > 0.004); };
        if (on(0)) {
            if (s % 4 === 0) {
                tdTone({ f: tdMidi(root - 12), t: rel(), dur: 0.5, type: 'triangle', vol: 0.34, dest: g(0), attack: 0.01 });
                tdTone({ f: 110, f2: 44, t: rel(), dur: 0.14, type: 'sine', vol: 0.3, dest: g(0), attack: 0.002 });
            }
            if (s % 2 === 0) tdNoise({ t: rel(), dur: 0.035, vol: 0.045, type: 'highpass', f: 6500, dest: g(0) });
        }
        if (on(1) && s % 2 === 0) {
            const arp = [12, 19, 24, 19, 12, 19, 24, 19];
            tdTone({ f: tdMidi(root + arp[(s >> 1) % 8]), t: rel(), dur: 0.17, type: 'triangle', vol: 0.17, dest: g(1) });
        }
        if (on(2) && s % 2 === 0) {
            const mel = [12, 15, 19, 17, 15, 12, 10, 12];
            tdTone({ f: tdMidi(root + 12 + mel[(s >> 1) % 8]), t: rel() + 0.06, dur: 0.3, type: 'sine', vol: 0.2, dest: g(2), attack: 0.03 });
        }
        if (on(3) && s % 4 === 2) {
            tdTone({ f: tdMidi(root + 24 + (s % 8 === 2 ? 0 : 7)), t: rel(), dur: 0.26, type: 'triangle', vol: 0.14, dest: g(3) });
        }
        if (on(4)) {
            const pat = [0, 4, 7, 12, 7, 4, 12, 16];
            tdTone({ f: tdMidi(root + 12 + pat[s % 8]), t: rel(), dur: 0.09, type: 'square', vol: 0.055, dest: g(4) });
            if (s % 4 === 2) tdNoise({ t: rel(), dur: 0.07, vol: 0.09, type: 'bandpass', f: 1800, q: 0.7, dest: g(4) });
        }
        if (on(5) && s % 2 === 0) {
            tdTone({ f: tdMidi(root + 24 + [0, 7, 12, 7][(s >> 1) % 4]), t: rel(), dur: 0.22, type: 'triangle', vol: 0.15, dest: g(5) });
        }
    }
    function tdMusicPump() {
        const ctx = AU.ctx; if (!ctx) return;
        if (!AU.on || ctx.state !== 'running') { AU.next = 0; return; }
        const now = ctx.currentTime;
        if (AU.next < now) AU.next = now + 0.06;
        let guard = 0;
        while (AU.next < now + 0.24 && guard++ < 8) {
            tdMusicStep(AU.step, AU.next);
            AU.step++; AU.next += 0.125;
        }
    }
    function tdUpdateMusic(dt) {
        const inTower = H.currentView === 'tower';
        const active = td.unlocked && H.soundOn && inTower && !document.hidden;
        AU.on = !!active;
        const bonus = !!(TW.bonusPlaying && td.mode === 'bonus');
        const alt = td.alt;
        for (let i = 0; i < MUSIC_NAMES.length; i++) {
            const n = MUSIC_NAMES[i];
            const m = td.music[n]; if (!m) continue;
            const isBonus = n.indexOf('Bonus') >= 0;
            let tgt = 0;
            if (active) {
                if (bonus) {
                    tgt = n === 'musicBonus1' ? 0.30 : (n === 'musicBonus2' ? 0.28 : 0);
                } else if (!isBonus) {
                    if (n === 'musicMainLayer1') tgt = 0.30;
                    else if (n === 'musicMainLayer2') tgt = 0.26 * tdClamp01((alt - 0.12) / 0.24);
                    else if (n === 'musicMainLayer3') tgt = 0.28 * tdClamp01((alt - 0.36) / 0.24);
                    else if (n === 'musicMainLayer4') tgt = 0.30 * tdClamp01((alt - 0.60) / 0.25);
                }
            }
            m.vol += (tgt - m.vol) * Math.min(1, dt * 4);
            if (Math.abs(m.vol - tgt) < 0.002) m.vol = tgt;
            if (m.vol !== m.lastVol) {
                m.lastVol = m.vol;
                const g = AU.gains[i];
                if (g && AU.ctx) {
                    try { g.gain.setTargetAtTime(Math.max(0, Math.min(1, m.vol * 0.9)), AU.ctx.currentTime, 0.06); }
                    catch (e) { try { g.gain.value = m.vol * 0.9; } catch (e2) {} }
                }
            }
        }
    }
    function tdToggleSound() {
        H.soundOn = !H.soundOn;
        try { H.saveSetting('soundOn', H.soundOn); } catch (e) {}
        tdUpdateUI();
        if (H.soundOn) tdSfx('modalClose', 0.5);
    }

    /* ------------------------------------------------------------------ effects */
    function tdShake(dur, amp) { td.shake = { t0: performance.now(), dur: dur, amp: amp }; }
    function tdMakePopup(text, size, opts) {
        opts = opts || {};
        return {
            text: text, size: size || 78, t0: performance.now(), dur: opts.dur || 950,
            x: opts.x !== undefined ? opts.x : td.fx,
            y: opts.y !== undefined ? opts.y : (td.vh - 508),
            rise: opts.rise !== undefined ? opts.rise : 26
        };
    }
    function tdPopFx(text, opts) {
        opts = opts || {};
        const cyr = /[А-Яа-яЁё]/.test(text);
        const size = opts.size || (/^\+/.test(text) ? 68 : (cyr ? 58 : 78));
        td.popups.push(tdMakePopup(text, size, opts));
    }
    /* Дым (smoke.webp): p — прогресс 0..1, scale — размер в долях 256-текстуры (вирт. px / 256) */
    function tdSpawnMissSmoke(x, y) {
        const now = performance.now();
        td.smokes.push({ x: x + (Math.random() * 60 - 30), y: y - 10 + Math.random() * 20, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 30, scale: 0.92 + Math.random() * 0.22, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.9, alpha: 0.9, delay: 0, dur: 520, t0: now });
        td.smokes.push({ x: x + (Math.random() * 80 - 40), y: y + (Math.random() * 30 - 20), vx: (Math.random() - 0.5) * 80, vy: -20 - Math.random() * 25, scale: 0.78 + Math.random() * 0.22, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.9, alpha: 0.85, delay: 70, dur: 600, t0: now });
        for (let i = 0; i < 3; i++) {
            td.smokes.push({ x: x + (Math.random() * 130 - 65), y: y + (Math.random() * 60 - 20), vx: (Math.random() - 0.5) * 110, vy: -10 + Math.random() * 30, scale: 0.7 + Math.random() * 0.3, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.2, alpha: 0.8, delay: 30 + i * 55, dur: 520 + Math.random() * 160, t0: now });
        }
    }
    function tdSpawnLandSmoke(xOff) {
        const now = performance.now();
        const x = td.fx + xOff, y = tdLandY() + 30;
        td.smokes.push({ x: x - 105, y: y, vx: -50, vy: -8, scale: 0.5, rot: Math.random() * 6.28, vr: -0.5, alpha: 0.5, delay: 0, dur: 420, t0: now });
        td.smokes.push({ x: x + 105, y: y, vx: 50, vy: -8, scale: 0.5, rot: Math.random() * 6.28, vr: 0.5, alpha: 0.5, delay: 20, dur: 420, t0: now });
    }
    function tdCoinBurst(n) {
        const now = performance.now();
        for (let i = 0; i < n; i++) {
            const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.3;
            const sp = 250 + Math.random() * 430;
            td.coins.push({
                x: td.fx + (Math.random() - 0.5) * 220,
                y: td.vh * 0.38 + (Math.random() - 0.5) * 80,
                vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: 1450,
                size: 44 + Math.random() * 28, spin: 7 + Math.random() * 7, phase: Math.random() * 14, life: 1.15 + Math.random() * 0.35,
                t0: now
            });
        }
    }
    function tdHideQc() {
        td.qcTimers.forEach(function (t) { clearTimeout(t); });
        td.qcTimers = [];
        if (EL.tdQc) EL.tdQc.classList.remove('show', 'hide');
    }
    function tdShowQC(mult) {
        if (!EL.tdQc) return;
        tdHideQc();
        EL.tdQcVal.textContent = tdFmtMult(mult);
        // reflow, чтобы transition сработал заново
        void EL.tdQc.offsetWidth;
        EL.tdQc.classList.add('show');
        tdSfx('QualityControl', 0.75);
        td.qcTimers.push(setTimeout(function () {
            EL.tdQc.classList.remove('show');
            EL.tdQc.classList.add('hide');
            td.qcTimers.push(setTimeout(function () { EL.tdQc.classList.remove('hide'); }, 220));
        }, 1150));
    }
    function tdShowWin(win) {
        if (!EL.tdWin) return;
        EL.tdWinAmt.textContent = '+' + tdFmtMoney(win) + ' ★';
        EL.tdWin.hidden = false;
        EL.tdWin.style.animation = 'none';
        void EL.tdWin.offsetWidth;
        EL.tdWin.style.animation = '';
    }
    function tdHideWin() { if (EL.tdWin) EL.tdWin.hidden = true; }
    function tdShowLose() {
        if (!EL.tdLose) return;
        const bet = Number(TW.bet) || td.bet || 0;
        const steps = Math.max(0, Math.floor(Number(TW.step) || 0));
        EL.tdLoseAmt.textContent = '−' + tdFmtMoney(bet) + ' ★';
        EL.tdLoseSub.textContent = steps > 0
            ? ('Дом рухнул на ' + (steps + 1) + '-м этаже · построено этажей: ' + steps)
            : 'Первый дом не удержался — попробуйте ещё раз!';
        EL.tdLose.hidden = false;
        EL.tdLose.style.animation = 'none';
        void EL.tdLose.offsetWidth;
        EL.tdLose.style.animation = '';
    }
    function tdHideLose() { if (EL.tdLose) EL.tdLose.hidden = true; }

    /* ------------------------------------------------------------------ camera & tweens */
    const anims = new Set();
    function anim(ms, fn, ease) {
        return new Promise(function (res) {
            if (ms <= 0 || H.reduceMotion) { try { fn(1, 1); } catch (e) {} res(); return; }
            anims.add({ t0: performance.now(), ms: ms, fn: fn, res: res, ease: ease || null });
        });
    }
    function tdAnimCam(to, dur) {
        if (td.camAnim && td.camAnim.resolve) { const old = td.camAnim; td.camAnim = null; try { old.resolve(); } catch (e) {} }
        return new Promise(function (resolve) {
            if (dur <= 0 || H.reduceMotion) { td.cam = to; td.camAnim = null; resolve(); return; }
            td.camAnim = { from: td.cam, to: to, t0: performance.now(), dur: dur, resolve: resolve };
        });
    }
    function tdFinishCam() {
        if (!td.camAnim) return;
        const c = td.camAnim; td.cam = c.to; td.camAnim = null;
        try { c.resolve(); } catch (e) {}
    }
    function tdSetBusy(v) {
        td.busy = !!v;
        TW.busy = !!v;
        H.towerBusy = !!v;
    }

    /* ------------------------------------------------------------------ crane */
    function tdCraneAt(tSec) {
        const px = td.fx + 88 * Math.sin(Math.PI * tSec);
        const rot = 0.115 * Math.sin(2 * Math.PI * tSec / 1.7 + 0.7);
        const craneY = 106 + 14 * Math.sin(2 * Math.PI * tSec / 2.6 + 0.4);
        return { px: px, rot: rot, craneY: craneY, clawY: craneY + 42 };
    }
    function tdHangCenter(cr) {
        const s = Math.sin(cr.rot), c = Math.cos(cr.rot);
        return { x: cr.px - ROPE * s, y: cr.clawY + ROPE * c };
    }

    /* ------------------------------------------------------------------ ladder */
    function tdUpdateLadder() {
        if (!EL.tdLadTrack) return;
        const list = H.twMultList(); const N = Math.max(1, list.length);
        const len = N;
        const step = td.mode === 'play' ? Math.max(0, Math.floor(Number(TW.step) || 0)) : (td.mode === 'bonus' ? td.n : 0);
        const curStep = step <= 0 ? 0 : Math.max(1, step - 1);
        const maxLow = Math.max(0, N - 4);
        if (!td.manualLadder) td.lowIdx = tdClamp(curStep - 1, 0, maxLow);
        else td.lowIdx = tdClamp(td.lowIdx, 0, maxLow);
        const low = td.lowIdx;
        const VH = td.vh, downY = VH - 232 - (td.navLift || 0) / td.vu;
        const nodeY = function (k) { return downY - 94 - 118.5 * k; };
        const upY = nodeY(3) - 104;
        const px = function (v) { return 'calc(var(--vu) * ' + v.toFixed(2) + 'px)'; };

        EL.tdLadTrack.style.top = px(upY);
        EL.tdLadTrack.style.height = px(downY - upY);

        let fillTop = null;
        if (curStep > 0) {
            const k = curStep - 1 - low;
            if (k >= 0) fillTop = k > 3 ? nodeY(3) : nodeY(k);
        }
        if (fillTop === null) { EL.tdLadFill.style.display = 'none'; }
        else {
            EL.tdLadFill.style.display = '';
            EL.tdLadFill.style.top = px(fillTop);
            EL.tdLadFill.style.height = px(Math.max(0, downY - fillTop));
        }

        for (let k = 0; k < 4; k++) {
            const node = td.nodes[k], lbl = td.lbls[k];
            if (!node || !lbl) continue;
            const stepN = low + 1 + k;
            const y = nodeY(k);
            node.style.top = px(y);
            lbl.style.top = px(y - 37);
            const m = Number(list[Math.min(stepN, len) - 1]) || 1;
            lbl.textContent = tdFmtMult(m);
            const isCur = curStep > 0 && stepN === curStep && stepN <= len;
            const isDone = curStep > 0 && stepN < curStep;
            node.classList.toggle('cur', isCur);
            node.classList.toggle('done', isDone);
            lbl.classList.toggle('cur', isCur);
            lbl.classList.toggle('done', isDone);
        }

        const canScroll = (td.mode === 'play' && !td.busy && !td.flow) ||
            (td.mode === 'bonus' && td.bonus && td.bonus.type === 'threeLives' && !td.flow);
        const canUp = canScroll && low < maxLow;
        const canDown = canScroll && low > 0;
        EL.tdLadUp.style.top = px(upY);
        EL.tdLadDown.style.top = px(downY);
        EL.tdLadUp.disabled = !canUp; EL.tdLadUp.classList.toggle('is-grey', !canUp);
        EL.tdLadDown.disabled = !canDown; EL.tdLadDown.classList.toggle('is-grey', !canDown);
    }
    function tdLadderScroll(dir) {
        const list = H.twMultList(); const N = Math.max(1, list.length); const maxLow = Math.max(0, N - 4);
        const canScroll = (td.mode === 'play' && !td.busy && !td.flow) ||
            (td.mode === 'bonus' && td.bonus && td.bonus.type === 'threeLives' && !td.flow);
        if (!canScroll) return;
        const next = tdClamp(td.lowIdx + dir, 0, maxLow);
        if (next === td.lowIdx) return;
        td.lowIdx = next; td.manualLadder = true;
        tdUpdateLadder();
    }

    /* ------------------------------------------------------------------ UI */
    function tdUpdatePrices() {
        if (EL.tdBonusPrice3) EL.tdBonusPrice3.textContent = H.formatStars(td.bet * 50) + ' ⭐';
        if (EL.tdBonusPriceBc) EL.tdBonusPriceBc.textContent = H.formatStars(td.bet * 100) + ' ⭐';
    }
    function tdUpdateCities() {}
    function tdUpdateCityHud(round, acc) {
        if (EL.tdCityRound) EL.tdCityRound.textContent = 'ДОМ ' + Math.max(1, round) + '/13';
        if (EL.tdCitySum) EL.tdCitySum.textContent = tdFmtMult(acc);
    }
    function tdUpdateLives(n) {
        if (!EL.tdLivesRow) return;
        const items = EL.tdLivesRow.children;
        for (let i = 0; i < items.length; i++) items[i].classList.toggle('off', i >= n);
    }
    function tdUpdateUI() {
        if (!EL.tdGo) return;
        const mode = td.mode;
        const busy = !!td.busy, flow = !!td.flow, losing = !!td.losing;
        const inPlay = mode === 'play', inBonus = mode === 'bonus', inIdle = mode === 'idle';
        const stepNow = Math.max(0, Math.floor(Number(TW.step) || 0));

        // GO
        EL.tdGo.classList.toggle('play', inIdle);
        const goLocked = flow || losing || (inIdle ? busy : (busy || inBonus || !TW.active));
        EL.tdGo.disabled = goLocked;
        EL.tdGo.classList.toggle('dim', inBonus || ((inIdle || inPlay) && goLocked));
        if (!inIdle) EL.tdGoTxt.textContent = 'GO';

        // right zones
        EL.tdRightIdle.hidden = !inIdle;
        EL.tdCashBtn.hidden = !inPlay || losing;
        const cashWait = inPlay && stepNow < 1;
        EL.tdCashBtn.classList.toggle('wait', cashWait);
        const cashLocked = busy || flow || !TW.active || stepNow < 1;
        EL.tdCashBtn.disabled = cashLocked;
        EL.tdCashBtn.classList.toggle('dim', cashLocked && !cashWait);
        EL.tdCashVal.textContent = tdFmtMoney(Number(TW.winPreview) || 0);

        EL.tdBonusCell.hidden = !inBonus;
        if (inBonus && td.bonus) {
            if (td.bonus.type === 'buildYourCity') {
                EL.tdBonusLbl.textContent = 'ИТОГО';
                EL.tdBonusVal.textContent = tdFmtMult(Number(td.bonus.acc) || 0);
            } else {
                EL.tdBonusLbl.textContent = 'БОНУС';
                EL.tdBonusVal.textContent = tdFmtMult(H.twCurrentMult());
            }
        }

        // buy bonus
        EL.tdBuyBonus.hidden = !inIdle;
        EL.tdBuyBonus.disabled = busy || flow || losing;

        // bet / difficulty
        const lockCtl = !inIdle || busy || flow || losing;
        EL.tdBetBtn.classList.toggle('locked', lockCtl);
        EL.tdBetVal.textContent = H.formatStars(td.bet);
        EL.tdDiffVal.textContent = DIFF_LABEL[td.difficulty] || td.difficulty;
        EL.tdBetUp.disabled = lockCtl || td.bet >= BET_MAX;
        EL.tdBetDown.disabled = lockCtl || td.bet <= BET_MIN;
        const di = DIFF_KEYS.indexOf(td.difficulty);
        EL.tdDiffUp.disabled = lockCtl || di >= DIFF_KEYS.length - 1;
        EL.tdDiffDown.disabled = lockCtl || di <= 0;

        // подсказка «как играть» — только в спокойном idle
        if (EL.tdHint) EL.tdHint.hidden = !(inIdle && !busy && !flow && !losing);

        // баланс (в шапке приложения); в самой игре элемента может не быть
        const bal = Number(H.balance) || 0;
        td.lastBal = bal;
        if (EL.tdBalVal) EL.tdBalVal.textContent = tdFmtMoney(bal);

        // auto chip
        const autoOn = !!TW.auto.on;
        EL.tdAutoChip.hidden = !autoOn;
        if (autoOn) EL.tdAutoChipTxt.textContent = 'АВТО · ' + (TW.auto.cashStep || 3) + ' · ' + (td.autoCfg.inf ? '∞' : Math.max(0, TW.auto.roundsLeft | 0));

        // sound / menu / auto toggle labels
        EL.tdSoundBtn.classList.toggle('muted', !H.soundOn);
        if (EL.tdMenuSound) EL.tdMenuSound.textContent = H.soundOn ? 'ЗВУК: ВКЛ' : 'ЗВУК: ВЫКЛ';
        if (EL.tdAutoToggle) {
            EL.tdAutoToggle.textContent = autoOn ? 'ОСТАНОВИТЬ' : 'СТАРТ';
            EL.tdAutoToggle.classList.toggle('red', autoOn);
            EL.tdAutoToggle.classList.toggle('gold', !autoOn);
        }
        tdUpdateLadder();
        tdUpdatePrices();
    }

    /* ------------------------------------------------------------------ state resets */
    function tdUpdateAutoChip() {
        if (!EL.tdAutoChip) return;
        const autoOn = !!TW.auto.on;
        EL.tdAutoChip.hidden = !autoOn;
        if (autoOn) EL.tdAutoChipTxt.textContent = 'АВТО · ' + (TW.auto.cashStep || 3) + ' · ' + (td.autoCfg.inf ? '∞' : Math.max(0, TW.auto.roundsLeft | 0));
    }

    function tdResetIdle(keepBusy) {
        td.n = 0; td.blocks = []; td.cam = 0; td.camAnim = null;
        td.falling = null; td.brokenBlock = null; td.brokenFall = null; td.hangVisible = true;
        td.popups = []; td.flashes = []; td.smokes = []; td.coins = []; td.shake = null;
        td.manualLadder = false; td.lowIdx = 0;
        td.losing = false;
        td.bonus = null; td.bonusToken++;
        td.localActiveSince = 0;
        TW.bonusPlaying = false; TW.active = false; TW.gameId = ''; TW.step = 0; TW.winPreview = 0;
        TW.difficulty = td.difficulty;
        TW.multipliers = H.twFallbackTable(td.difficulty);
        td.mode = 'idle'; td.skyTarget = 0;
        td.root.classList.remove('td-city');
        EL.tdLives.hidden = true; EL.tdCityHud.hidden = true;
        tdHideWin(); EL.tdComplete.hidden = true; tdHideQc(); tdHideLose();
        if (!keepBusy) tdSetBusy(false);
        tdUpdateUI();
    }

    /* Сброс раунда: сначала плавно затемняем сцену, на пике затемнения
       переключаем состояние на idle (чтобы старые кнопки/суммы не висели
       поверх затемнения), затем проявляем стартовый экран. */
    function tdResetFlow(done) {
        return new Promise(function (resolve) {
            tdSetBusy(true);
            td.flow = true;
            tdUpdateUI();
            const dur = H.reduceMotion ? 480 : 1000;
            const peak = Math.round(dur * 0.5);
            if (td.resetT1) clearTimeout(td.resetT1);
            if (td.resetT2) clearTimeout(td.resetT2);
            td.resetFx = { t0: performance.now(), dur: dur, peak: 0.5 };
            td.resetT1 = setTimeout(function () {
                td.resetT1 = null;
                tdResetIdle(true);
            }, peak);
            td.resetT2 = setTimeout(function () {
                td.resetT2 = null;
                td.resetFx = null; td.flow = false;
                tdSetBusy(false);
                tdUpdateUI();
                if (done) { try { done(); } catch (e) {} }
                resolve();
            }, dur);
        });
    }

    /* ------------------------------------------------------------------ base game flow */
    function tdErrText(res) {
        const msg = (res && res.error) || 'Ошибка сети';
        H.showAppToast(msg);
        H.hapticNotify('error');
        return String(msg || '');
    }
    /* Сервер держит блокировку 600 мс на игровые запросы (ответ 429 «Слишком быстро…»).
       Это не ошибка раунда: тихо повторяем запрос чуть позже, не показывая тост. */
    function tdIsFastErr(res) { return !!(res && /слишком быстро|подождите/i.test(String(res.error || ''))); }
    function tdBusyRetry(fn, delay) {
        if (td.retryT) clearTimeout(td.retryT);
        td.retryT = setTimeout(function () {
            td.retryT = null;
            if (H.currentView === 'tower' && !td.busy && !td.flow && !TW.bonusPlaying) fn();
        }, delay || 650);
    }

    async function tdStart(bonusType) {
        if (td.busy || td.flow || TW.bonusPlaying || td.mode !== 'idle') return;
        if (TW.active) { tdDoStep(); return; }
        const bet = H.twClampBet(td.bet);
        td.bet = bet; TW.bet = bet; H.twLastBet = bet;
        const bonusMeta = bonusType ? H.TW_BONUS[bonusType] : null;
        if (bonusMeta && TW.auto.on) tdAutoStop();
        const cost = bonusMeta ? bet * bonusMeta.priceMult : bet;
        if ((Number(H.balance) || 0) < cost) {
            H.showAppToast(bonusMeta ? 'Недостаточно звёзд: бонус стоит ' + H.formatStars(cost) + ' ⭐' : 'Недостаточно звёзд');
            H.hapticNotify('error');
            if (TW.auto.on) tdAutoStop();
            tdUpdateUI();
            return;
        }
        tdSetBusy(true);
        tdUpdateUI();
        H.haptic('medium');
        tdSfx(bonusMeta ? 'buyBonusOpen' : 'uiSwooshToStart', 0.85);
        const payload = bonusMeta ? { bet: bet, difficulty: td.difficulty, bonusType: bonusType } : { bet: bet, difficulty: td.difficulty };
        const res = await H.api('/api/tower/start', payload);
        if (!res || !res.ok) {
            tdSetBusy(false);
            if (!(res && res.needSub)) {
                if (tdIsFastErr(res)) {
                    tdUpdateUI();
                    tdBusyRetry(function () { tdStart(bonusType); });
                    return;
                }
                const msg = tdErrText(res);
                if (TW.auto.on) tdAutoStop();
                if (/уже есть активная игра/i.test(msg)) { try { await H.authUser(); } catch (e) {} }
            }
            tdUpdateUI();
            return;
        }
        if (res.bonus) {
            await tdRunBonus(res, bonusType || res.bonusType);
            return;
        }
        H.applyServerBalance(res.balance, false);
        TW.active = true; TW.gameId = String(res.gameId || ''); TW.bet = bet; TW.difficulty = td.difficulty;
        TW.multipliers = H.twParseList(res.multipliers, td.difficulty);
        TW.step = 0; TW.winPreview = 0; TW.bonusPlaying = false;
        td.localActiveSince = performance.now();
        td.n = 0; td.blocks = []; td.cam = 0; td.camAnim = null;
        td.falling = null; td.brokenBlock = null; td.brokenFall = null; td.hangVisible = true;
        td.popups = []; td.flashes = []; td.smokes = []; td.coins = []; td.shake = null;
        td.manualLadder = false; td.lowIdx = 0; td.skyTarget = 1;
        td.losing = false;
        td.mode = 'play';
        td.root.classList.remove('td-city');
        EL.tdLives.hidden = true; EL.tdCityHud.hidden = true;
        tdHideWin(); EL.tdComplete.hidden = true; tdHideQc(); tdHideLose();
        tdSetBusy(false);
        tdUpdateUI();
        tdSfx('uiTransition', 0.5);
        tdAutoContinue();
    }

    async function tdDoStep() {
        if (td.busy || td.flow || td.mode !== 'play' || !TW.active) return;
        if (TW.bonusPlaying) return;
        const list = H.twMultList(); const len = Math.max(1, list.length);
        if ((Number(TW.step) || 0) >= len) return;
        tdFinishCam();
        tdSetBusy(true);
        tdUpdateUI();
        const key = TW.gameId;
        const e = td.n;
        const xOff = tdXOff(key, e);
        const skin = tdSkin(key, e, len);
        const now = performance.now();
        const cr = tdCraneAt((now - td.t0) / 1000);
        const C = tdHangCenter(cr);
        const apiP = H.api('/api/tower/step', { gameId: TW.gameId });
        tdSfx('blockLaunch', 0.85);
        H.haptic('light');
        td.hangVisible = false;
        const fallDur = H.reduceMotion ? 1 : 390;
        td.falling = { skin: skin, xOff: xOff, e: e, cx0: C.x, cy0: C.y, rot0: cr.rot, t0: now, dur: fallDur };
        await tdWait(fallDur);
        td.falling = null;
        const res = await apiP;
        if (!res || !res.ok) {
            td.hangVisible = true;
            if (!(res && res.needSub)) {
                const msg = (res && res.error) || 'Ошибка сети';
                const fast = tdIsFastErr(res);
                if (!fast) tdErrText(res);
                if (fast) {
                    tdSetBusy(false); tdUpdateUI();
                    if (TW.auto.on) tdAutoContinue();
                    else tdBusyRetry(tdDoStep);
                    return;
                }
                if (TW.auto.on) tdAutoStop();
                if (/завершен|не найден|пройдите хотя бы/i.test(msg)) {
                    await tdResetFlow();
                    tdAutoContinue();
                    return;
                }
            }
            tdSetBusy(false);
            tdUpdateUI();
            return;
        }
        if (res.lost) {
            await tdMissFx(skin, xOff);
            return;
        }
        // success
        const newStep = Math.max(1, Math.min(len, Math.floor(Number(res.step) || (TW.step + 1))));
        const mult = Number(res.multiplier) || Number(list[newStep - 1]) || 1;
        td.n = newStep;
        td.blocks.push({ e: e, skin: skin, xOff: xOff });
        td.hangVisible = newStep < len;
        td.manualLadder = false;
        TW.step = newStep;
        TW.multipliers = TW.multipliers && TW.multipliers.length ? TW.multipliers : list;
        TW.winPreview = Number(res.winPreview) || Math.min((Number(TW.bet) || 0) * mult, MAXW);
        td.cam = -P;
        const camP = tdAnimCam(0, 520);
        // fx
        const fy = tdLandY() - P + tdBlockHalf();
        td.flashes.push({ t0: performance.now(), dur: 550, x: td.fx, y: fy, s: 2.4 });
        td.popups.length = 0;
        tdShowQC(mult);
        tdSfx('blockHit' + (1 + Math.floor(Math.random() * 5)), 0.9);
        H.haptic('medium');
        tdSpawnLandSmoke(xOff);
        if (Math.random() < 0.32) tdSfx('voiceCharacterLineMove' + (1 + Math.floor(Math.random() * 8)), 0.5);
        tdUpdateUI();
        if (newStep >= len) {
            await camP;
            await tdShowComplete();
            return;
        }
        tdSetBusy(false);
        tdUpdateUI();
        tdAutoContinue();
    }

    async function tdMissFx(skin, xOff) {
        const broken = tdBrokenSkin(skin);
        // Раунд проигран: следующий дом не показываем, кэшаут убираем и
        // показываем понятный итог «БАШНЯ РУХНУЛА!» с суммой проигрыша.
        td.hangVisible = false;
        td.losing = true;
        TW.active = false;
        TW.winPreview = 0;
        td.brokenBlock = { skin: broken, xOff: xOff };
        tdSfx('blockDestroy', 0.95);
        tdSfx('stingerFail', 0.9);
        tdVoiceFail();
        H.hapticNotify('error');
        tdShake(320, 9);
        tdSpawnMissSmoke(td.fx + xOff, tdLandY() - P + tdBlockHalf() + 46);
        tdUpdateUI();
        tdShowLose();
        await tdWait(H.reduceMotion ? 60 : 300);
        td.brokenBlock = null;
        const dir = xOff >= 0 ? 1 : -1;
        td.brokenFall = { skin: broken, cx0: td.fx + xOff, cy0: tdLandY() - P + tdBlockHalf(), dir: dir, t0: performance.now(), dur: H.reduceMotion ? 1 : 640 };
        await tdWait(H.reduceMotion ? 60 : 640);
        td.brokenFall = null;
        // даём прочитать итог, затем плавный сброс (плашка уйдёт на пике затемнения)
        await tdWait(H.reduceMotion ? 120 : 520);
        await tdResetFlow();
        tdAutoContinue();
    }

    async function tdShowComplete() {
        EL.tdComplete.hidden = false;
        tdSfx('ConstructionComplete', 0.95);
        H.haptic('heavy');
        await tdWait(H.reduceMotion ? 500 : 1550);
        EL.tdComplete.hidden = true;
        await tdCashout(true);
    }

    async function tdShowWinFlow(win) {
        tdShowWin(win);
        tdSfx('stingerWin', 0.95);
        tdVoiceWin();
        tdSfx('stingerCashoutWinLabel', 0.9);
        tdSfx('uiCashoutWinLabel', 0.85);
        tdSfx('modalWinOpen', 0.8);
        tdLoopStart('modalCoinFallLoop', 0.4);
        tdCoinBurst(13);
        await tdWait(H.reduceMotion ? 450 : 900);
        tdLoopStop('modalCoinFallLoop');
        tdSfx('modalCoinFallEnd', 0.8);
        await tdWait(H.reduceMotion ? 120 : 250);
    }

    async function tdCashout(force) {
        if (td.mode !== 'play' || !TW.active || td.flow) return;
        if (td.busy && !force) return;
        if (!((Number(TW.step) || 0) >= 1) && !force) return;
        tdFinishCam();
        tdSetBusy(true);
        tdUpdateUI();
        H.haptic('medium');
        const res = await H.api('/api/tower/cashout', { gameId: TW.gameId });
        if (!res || !res.ok) {
            if (res && res.needSub) { tdSetBusy(false); tdUpdateUI(); return; }
            if (tdIsFastErr(res)) {
                tdSetBusy(false); tdUpdateUI();
                if (TW.auto.on) tdAutoContinue();
                else tdBusyRetry(function () { tdCashout(force); });
                return;
            }
            const msg = tdErrText(res);
            if (TW.auto.on) tdAutoStop();
            if (/завершен|не найден|пройдите хотя бы/i.test(msg)) {
                await tdResetFlow();
                tdAutoContinue();
                return;
            }
            tdSetBusy(false);
            tdUpdateUI();
            return;
        }
        const win = Math.max(0, Number(res.win) || 0);
        H.applyServerBalance(res.balance, true);
        H.handleLiveWinsPayload(res);
        tdUpdateUI();
        await tdShowWinFlow(win);
        tdHideWin();
        await tdWait(H.reduceMotion ? 60 : 150);
        await tdResetFlow();
        tdAutoContinue();
    }

    /* ------------------------------------------------------------------ bonus games */
    async function tdRunBonus(res, bonusType) {
        const token = ++td.bonusToken;
        const btype = String(res.bonusType || bonusType || 'threeLives');
        const key = 'b:' + (++td.bonusSeq) + ':' + Date.now();
        td.bonus = { type: btype, key: key, res: res, acc: 0, round: 0, token: token };
        TW.bonusPlaying = true; TW.active = false; TW.gameId = '';
        td.bet = H.twClampBet(td.bet); TW.bet = td.bet; H.twLastBet = td.bet;
        TW.difficulty = String(res.difficulty || td.difficulty || 'MEDIUM').toUpperCase();
        if (!H.TW_DIFFS[TW.difficulty]) TW.difficulty = td.difficulty;
        TW.multipliers = H.twParseList(res.multipliers, TW.difficulty);
        TW.step = 0; TW.winPreview = 0;
        td.n = 0; td.blocks = []; td.cam = 0; td.camAnim = null;
        td.falling = null; td.brokenBlock = null; td.brokenFall = null; td.hangVisible = true;
        td.popups = []; td.flashes = []; td.smokes = []; td.coins = []; td.shake = null;
        td.manualLadder = false; td.lowIdx = 0; td.skyTarget = 1; td.skyMix = 1;
        td.losing = false;
        td.mode = 'bonus';
        td.root.classList.toggle('td-city', btype === 'buildYourCity');
        tdHideWin(); EL.tdComplete.hidden = true; tdHideQc(); tdHideLose();
        EL.tdLives.hidden = btype !== 'threeLives';
        EL.tdCityHud.hidden = btype !== 'buildYourCity';
        if (btype === 'threeLives') tdUpdateLives(3);
        else tdUpdateCityHud(1, 0);
        H.applyServerBalance(res.balance, true);
        H.handleLiveWinsPayload(res);
        tdSetBusy(true);
        tdSfx('uiBonusMultiplierShow', 0.85);
        tdVoiceBonusStart();
        H.haptic('medium');
        tdUpdateUI();
        await tdWait(H.reduceMotion ? 150 : 500);
        if (td.bonusToken !== token) return;
        if (btype === 'threeLives') await tdBonusThreeLives(res, token);
        else await tdBonusBuildCity(res, token);
        if (td.bonusToken !== token) return;
        const win = Math.max(0, Number(res.win) || 0);
        EL.tdLives.hidden = true; EL.tdCityHud.hidden = true;
        tdUpdateUI();
        await tdWait(H.reduceMotion ? 100 : 300);
        if (td.bonusToken !== token) return;
        if (win > 0) {
            await tdShowWinFlow(win);
            tdHideWin();
            await tdWait(H.reduceMotion ? 60 : 180);
        } else {
            tdSfx('stingerFail', 0.85);
            H.hapticNotify('error');
            await tdWait(H.reduceMotion ? 200 : 300);
        }
        if (td.bonusToken !== token) return;
        await tdResetFlow();
        tdAutoContinue();
    }

    async function tdBonusThreeStep(ok) {
        const key = tdCurrentKey();
        const list = H.twMultList(); const len = Math.max(1, list.length);
        const e = td.n;
        const xOff = tdXOff(key, e);
        const skin = tdSkin(key, e, len);
        if (ok) {
            tdFinishCam();
            const now = performance.now();
            const cr = tdCraneAt((now - td.t0) / 1000);
            const C = tdHangCenter(cr);
            td.hangVisible = false;
            tdSfx('blockLaunch', 0.7);
            H.haptic('light');
            const dur = H.reduceMotion ? 1 : 270;
            td.falling = { skin: skin, xOff: xOff, e: e, cx0: C.x, cy0: C.y, rot0: cr.rot, t0: now, dur: dur };
            await tdWait(dur);
            td.falling = null;
            td.n = e + 1;
            td.blocks.push({ e: e, skin: skin, xOff: xOff });
            td.hangVisible = td.n < len;
            td.manualLadder = false;
            td.cam = -P;
            const camP = tdAnimCam(0, 260);
            const mult = Number(list[td.n - 1]) || 1;
            TW.step = td.n;
            TW.winPreview = Math.min((Number(TW.bet) || 0) * mult, MAXW);
            tdSfx('bonusBlockHit' + (1 + Math.floor(Math.random() * 5)), 0.9);
            H.haptic('medium');
            td.flashes.push({ t0: performance.now(), dur: 420, x: td.fx, y: tdLandY() - P + tdBlockHalf(), s: 2.0 });
            td.popups.length = 0;
            td.popups.push(tdMakePopup(tdFmtMult(mult), 72));
            tdUpdateUI();
            await camP;
        } else {
            tdFinishCam();
            td.hangVisible = true;
            const broken = tdBrokenSkin(skin);
            td.brokenBlock = { skin: broken, xOff: xOff };
            tdSfx('bonusBlockDestroy', 0.95);
            tdSfx('AttemptLost', 0.9);
            H.hapticNotify('error');
            tdShake(320, 8);
            tdSpawnMissSmoke(td.fx + xOff, tdLandY() - P + tdBlockHalf() + 46);
            await tdWait(H.reduceMotion ? 60 : 380);
            td.brokenBlock = null;
            const dir = xOff >= 0 ? 1 : -1;
            td.brokenFall = { skin: broken, cx0: td.fx + xOff, cy0: tdLandY() - P + tdBlockHalf(), dir: dir, t0: performance.now(), dur: 500 };
            await tdWait(H.reduceMotion ? 60 : 500);
            td.brokenFall = null;
        }
    }

    async function tdBonusThreeLives(res, token) {
        const attempts = (res.result && Array.isArray(res.result.attempts)) ? res.result.attempts : [];
        let lives = 3;
        tdUpdateLives(lives);
        for (let ai = 0; ai < attempts.length; ai++) {
            if (td.bonusToken !== token) return;
            const seq = Array.isArray(attempts[ai]) ? attempts[ai] : [];
            for (let i = 0; i < seq.length; i++) {
                if (td.bonusToken !== token) return;
                const ok = !!seq[i];
                await tdBonusThreeStep(ok);
                if (td.bonusToken !== token) return;
                if (!ok) {
                    lives = Math.max(0, lives - 1);
                    tdUpdateLives(lives);
                    tdVoiceFail();
                    await tdWait(H.reduceMotion ? 120 : 320);
                    break;
                }
                await tdWait(H.reduceMotion ? 50 : 140);
            }
            if (td.bonusToken !== token) return;
            const len = Math.max(1, H.twMultList().length);
            if (td.n >= len) break;
        }
    }

    async function tdBonusCityStep() {
        const key = tdCurrentKey();
        const list = H.twMultList(); const len = Math.max(1, list.length);
        const e = td.n;
        const xOff = tdXOff(key, e);
        const skin = tdSkin(key, e, len);
        tdFinishCam();
        const now = performance.now();
        const cr = tdCraneAt((now - td.t0) / 1000);
        const C = tdHangCenter(cr);
        td.hangVisible = false;
        tdSfx('blockLaunch', 0.5);
        H.haptic('light');
        const dur = H.reduceMotion ? 1 : 150;
        td.falling = { skin: skin, xOff: xOff, e: e, cx0: C.x, cy0: C.y, rot0: cr.rot, t0: now, dur: dur };
        await tdWait(dur);
        td.falling = null;
        td.n = e + 1;
        td.blocks.push({ e: e, skin: skin, xOff: xOff });
        td.hangVisible = td.n < len;
        td.manualLadder = false;
        td.cam = -P;
        const camP = tdAnimCam(0, 170);
        TW.step = td.n; TW.winPreview = 0;
        tdSfx('bonusBlockHit' + (1 + Math.floor(Math.random() * 5)), 0.55);
        H.haptic('light');
        tdUpdateUI();
        await camP;
    }

    async function tdBonusBuildCity(res, token) {
        const towers = (res.result && Array.isArray(res.result.towers)) ? res.result.towers : [];
        let acc = 0;
        for (let t = 0; t < towers.length; t++) {
            if (td.bonusToken !== token) return;
            tdFinishCam();
            td.n = 0; td.blocks = []; td.cam = 0; td.falling = null; td.brokenBlock = null; td.brokenFall = null; td.hangVisible = true;
            td.manualLadder = false; td.lowIdx = 0;
            TW.step = 0;
            td.bonus.acc = acc; td.bonus.round = t + 1;
            tdUpdateCityHud(t + 1, acc);
            tdUpdateUI();
            tdSfx('FreeSpinsCounterIncrease', 0.55);
            await tdWait(H.reduceMotion ? 40 : 360);
            if (td.bonusToken !== token) return;
            const reached = Math.max(0, Math.min(H.twMultList().length || 1, Math.floor(Number(towers[t] && towers[t].reachedStep) || 0)));
            for (let s = 0; s < reached; s++) {
                if (td.bonusToken !== token) return;
                await tdBonusCityStep();
                await tdWait(H.reduceMotion ? 20 : 100);
            }
            if (td.bonusToken !== token) return;
            const tm = Number(towers[t] && towers[t].multiplier) || 0;
            if (tm > 0) {
                acc += tm;
                tdSfx('FreeSpinsCounterIncrease', 0.8);
                td.popups.length = 0;
                tdPopFx('+' + tdFmtMult(tm));
                H.haptic('medium');
            } else {
                td.popups.length = 0;
                tdPopFx('МИМО');
                tdSfx('stingerFail', 0.35);
                H.haptic('light');
            }
            td.bonus.acc = acc; td.bonus.round = t + 1;
            tdUpdateCityHud(t + 1, acc);
            tdUpdateUI();
            tdSfx('FreeSpinsCounterFinal', 0.5);
            await tdWait(H.reduceMotion ? 140 : 700);
            if (td.bonusToken !== token) return;
            if (t < towers.length - 1) {
                tdSfx('FreeSpinsBuildingSwap', 0.8);
                await tdWait(H.reduceMotion ? 30 : 160);
            }
        }
    }

    /* ------------------------------------------------------------------ auto play */
    function tdSaveAuto() {
        try { H.saveSetting('tdAuto', { cashStep: td.autoCfg.cashStep, rounds: td.autoCfg.rounds, inf: !!td.autoCfg.inf }); } catch (e) {}
    }
    function tdAutoStart() {
        const d = H.TW_DIFFS[td.difficulty] || H.TW_DIFFS.MEDIUM;
        const c = td.autoCfg;
        c.cashStep = Math.max(1, Math.min(d.N, Math.floor(Number(c.cashStep) || 3)));
        c.rounds = Math.max(1, Math.min(100, Math.floor(Number(c.rounds) || 10)));
        tdSaveAuto();
        TW.auto.on = true; TW.auto.cashStep = c.cashStep; TW.auto.inf = !!c.inf;
        TW.auto.total = c.inf ? 0 : c.rounds;
        TW.auto.roundsLeft = c.inf ? 0 : c.rounds;
        tdCloseSheets();
        tdUpdateUI();
        tdAutoTick();
    }
    function tdAutoStop() {
        if (td.autoTimer) { clearTimeout(td.autoTimer); td.autoTimer = null; }
        const was = TW.auto.on;
        TW.auto.on = false; TW.auto.inf = false; TW.auto.roundsLeft = 0;
        if (was) tdUpdateUI();
    }
    function tdAutoContinue() {
        if (!TW.auto.on) return;
        if (td.autoTimer) clearTimeout(td.autoTimer);
        const d = H.reduceMotion ? 200 : 620;
        td.autoTimer = setTimeout(function () { td.autoTimer = null; tdAutoTick(); }, d);
    }
    function tdAutoTick() {
        if (!TW.auto.on) return;
        if (H.currentView !== 'tower') { tdAutoStop(); return; }
        if (td.flow || td.busy) { tdAutoContinue(); return; }
        if (td.mode === 'bonus') { tdAutoStop(); return; }
        if (td.mode === 'play' && TW.active) {
            const list = H.twMultList(); const len = Math.max(1, list.length);
            const cs = Math.max(1, Math.min(len, TW.auto.cashStep || 3));
            if ((Number(TW.step) || 0) >= cs || (Number(TW.step) || 0) >= len) { tdCashout(false); return; }
            tdDoStep();
            return;
        }
        if (td.mode === 'idle') {
            if (!td.autoCfg.inf && (TW.auto.roundsLeft | 0) <= 0) {
                tdAutoStop();
                H.showAppToast('Автоигра завершена');
                return;
            }
            if (!td.autoCfg.inf) { TW.auto.roundsLeft = Math.max(0, (TW.auto.roundsLeft | 0) - 1); }
            tdUpdateAutoChip();
            tdStart();
        }
    }

    /* ------------------------------------------------------------------ auth / restore */
    function tdRestoreActive(active) {
        tdFinishCam();
        const diff = String(active.difficulty || TW.difficulty || 'MEDIUM').toUpperCase();
        td.difficulty = H.TW_DIFFS[diff] ? diff : (H.TW_DIFFS[td.difficulty] ? td.difficulty : 'MEDIUM');
        TW.difficulty = td.difficulty;
        TW.multipliers = H.twParseList(active.multipliers, td.difficulty);
        const list = TW.multipliers; const len = Math.max(1, list.length);
        TW.gameId = String(active.gameId);
        TW.bet = H.twClampBet(active.bet); td.bet = TW.bet; H.twLastBet = TW.bet;
        td.localActiveSince = performance.now();
        TW.active = true; TW.bonusPlaying = false;
        const n = Math.max(0, Math.min(len, Math.floor(Number(active.step) || 0)));
        TW.step = n; td.n = n;
        td.cam = 0; td.camAnim = null; td.falling = null; td.brokenBlock = null; td.brokenFall = null;
        td.hangVisible = n < len;
        td.blocks = [];
        for (let e = 0; e < n; e++) td.blocks.push({ e: e, xOff: tdXOff(TW.gameId, e), skin: tdSkin(TW.gameId, e, len) });
        const mult = n > 0 ? (Number(list[n - 1]) || 1) : 0;
        TW.winPreview = n > 0 ? Math.min(TW.bet * mult, MAXW) : 0;
        if (Number(active.winPreview) > 0) TW.winPreview = Math.min(Number(active.winPreview), MAXW);
        td.popups = []; td.flashes = []; td.smokes = []; td.coins = []; td.shake = null;
        td.manualLadder = false; td.lowIdx = 0; td.losing = false;
        td.mode = 'play'; td.skyTarget = 1; td.skyMix = 1;
        td.root.classList.remove('td-city');
        tdHideWin(); EL.tdComplete.hidden = true; EL.tdLives.hidden = true; EL.tdCityHud.hidden = true; tdHideQc(); tdHideLose();
        tdSetBusy(false);
        tdUpdateUI();
    }
    function tdApplyAuth() {
        if (H.currentView !== 'tower') return;
        if (td.flow || td.busy || TW.bonusPlaying) { TW.hasPendingAuth = false; TW.pendingAuth = null; return; }
        const active = TW.pendingAuth;
        TW.hasPendingAuth = false;
        if (active && active.gameId) {
            if (TW.active && TW.gameId === String(active.gameId) && Number(active.step) <= (Number(TW.step) || 0)) { tdUpdateUI(); return; }
            tdRestoreActive(active);
        } else {
            if (TW.active) { tdResetIdle(); }
            else { tdUpdateUI(); }
        }
    }
    function tdHandleAuth(active) {
        if (td.busy || td.flow || TW.bonusPlaying) return;
        if (!active && TW.active && td.localActiveSince && td.localActiveSince > (td.authIssuedAt || 0)) return;
        TW.pendingAuth = active || null;
        TW.hasPendingAuth = true;
        if (H.currentView === 'tower') tdApplyAuth();
    }
    function tdOnEnter() {
        tdInit();
        tdResize();
        tdCloseSheets(true);
        td.bet = H.twClampBet(H.twLastBet || td.bet || 10);
        if (td.mode === 'idle') TW.bet = td.bet;
        if (TW.hasPendingAuth) tdApplyAuth();
        tdUpdateUI();
        td.authIssuedAt = performance.now();
        try { H.authUser(); } catch (e) {}
    }

    /* ------------------------------------------------------------------ sheets */
    function tdOpenSheet(id) {
        tdCloseSheets(true);
        const el = document.getElementById(id);
        if (!el) return;
        if (id === 'tdSheetAuto') tdSyncAutoSheet();
        if (id === 'tdSheetBonus') tdUpdatePrices();
        el.classList.add('open');
        EL.tdMask.classList.add('open');
        tdSfx('uiTransition', 0.4);
    }
    function tdCloseBetPop() {
        if (EL.tdBetPop) EL.tdBetPop.classList.remove('open');
    }
    function tdCloseSheets(silent) {
        ['tdSheetMenu', 'tdSheetBonus', 'tdSheetAuto'].forEach(function (id) {
            const el = document.getElementById(id); if (el) el.classList.remove('open');
        });
        tdCloseBetPop();
        if (EL.tdMask) EL.tdMask.classList.remove('open');
        if (!silent) tdSfx('modalClose', 0.5);
    }
    function tdOpenBetPop() {
        if (td.mode !== 'idle' || td.busy || td.flow) return;
        tdCloseSheets(true);
        td.betPopVal = td.bet;
        tdSyncBetPop();
        EL.tdBetPop.classList.add('open');
        EL.tdMask.classList.add('open');
    }
    function tdSyncBetPop() {
        if (!EL.tdBpBet) return;
        EL.tdBpBet.textContent = '★ ' + H.formatStars(td.betPopVal);
        EL.tdBetInput.value = String(td.betPopVal);
        if (EL.tdBetPresets) {
            EL.tdBetPresets.querySelectorAll('button').forEach(function (b) {
                b.classList.toggle('active', Number(b.getAttribute('data-bet')) === td.betPopVal);
            });
        }
    }
    function tdApplyBetPop() {
        const v = H.twClampBet(td.betPopVal);
        tdSetBet(v);
        tdCloseSheets();
    }
    function tdSetBet(v) {
        const b = H.twClampBet(v);
        td.bet = b;
        if (td.mode === 'idle') TW.bet = b;
        H.twLastBet = b;
        try { H.saveSetting('twLastBet', b); } catch (e) {}
        td.betPopVal = b;
        tdUpdateUI();
        if (EL.tdBetPop && EL.tdBetPop.classList.contains('open')) tdSyncBetPop();
    }
    function tdCycleBet(dir) {
        if (td.mode !== 'idle' || td.busy || td.flow) return;
        let cur = td.bet;
        if (dir > 0) {
            for (let i = 0; i < BET_STEPS.length; i++) { if (BET_STEPS[i] > cur) { cur = BET_STEPS[i]; break; } }
        } else {
            for (let i = BET_STEPS.length - 1; i >= 0; i--) { if (BET_STEPS[i] < cur) { cur = BET_STEPS[i]; break; } }
        }
        H.haptic('light');
        tdSetBet(cur);
    }
    function tdCycleDiff(dir) {
        if (td.mode !== 'idle' || td.busy || td.flow) return;
        const i = DIFF_KEYS.indexOf(td.difficulty);
        const ni = tdClamp(i + dir, 0, DIFF_KEYS.length - 1);
        if (ni === i) return;
        td.difficulty = DIFF_KEYS[ni];
        TW.difficulty = td.difficulty;
        TW.multipliers = H.twFallbackTable(td.difficulty);
        td.manualLadder = false; td.lowIdx = 0;
        try { H.saveSetting('towerDiff', td.difficulty); } catch (e) {}
        H.haptic('light');
        tdSfx('modalClose', 0.35);
        tdUpdateUI();
    }
    function tdSyncAutoSheet() {
        if (!EL.tdAutoStepVal) return;
        const d = H.TW_DIFFS[td.difficulty] || H.TW_DIFFS.MEDIUM; const N = d.N;
        const c = td.autoCfg;
        c.cashStep = tdClamp(Math.floor(Number(c.cashStep) || 3), 1, N);
        c.rounds = tdClamp(Math.floor(Number(c.rounds) || 10), 1, 100);
        EL.tdAutoStepVal.max = String(N);
        EL.tdAutoStepVal.value = String(c.cashStep);
        EL.tdAutoRoundsVal.value = String(c.rounds);
        EL.tdAutoInf.checked = !!c.inf;
        EL.tdAutoRoundsMinus.disabled = EL.tdAutoRoundsVal.disabled = EL.tdAutoRoundsPlus.disabled = !!c.inf;
    }

    /* ------------------------------------------------------------------ draw */
    /* дом-блок: спрайт 300×300 (весь дом), рисуем по центру (cx, cy) */
    function tdDrawBlock(ctx, name, cx, cy, scale, rot, alpha) {
        const im = tdImg(name);
        if (!tdImgOk(im)) return;
        ctx.save();
        if (alpha !== undefined && alpha !== 1) ctx.globalAlpha *= Math.max(0, alpha);
        ctx.translate(cx, cy);
        if (rot) ctx.rotate(rot);
        ctx.drawImage(im, -150 * scale, -150 * scale, 300 * scale, 300 * scale);
        ctx.restore();
    }
    function tdDrawSmoke(ctx, s, now) {
        const age = now - s.t0 - s.delay;
        if (age < 0) return;
        const p = Math.min(1, age / s.dur);
        const im = tdImg('smoke');
        if (!tdImgOk(im)) return;
        const sc = s.scale * (0.55 + 0.95 * tdEaseOutCubic(p));
        const alpha = Math.max(0, (1 - p * p)) * s.alpha;
        if (alpha <= 0.01) return;
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.translate(s.x + s.vx * p, s.y + s.vy * p);
        ctx.rotate(s.rot + (s.vr || 0) * p);
        ctx.drawImage(im, -128 * sc, -128 * sc, 256 * sc, 256 * sc);
        ctx.restore();
    }
    /* кран-балка: процедурная ферма на всю ширину сцены + тележка с клешнёй (crane.webp) */
    function tdDrawCrane(ctx, cr) {
        const vw = td.vw, by = 42, bh = 20;
        ctx.save();
        // ферма
        ctx.fillStyle = '#241a52';
        ctx.fillRect(-40, by - 4, vw + 80, bh + 8);
        ctx.fillStyle = '#ffd23f';
        ctx.fillRect(-40, by, vw + 80, bh);
        ctx.fillStyle = '#f2a51c';
        ctx.fillRect(-40, by + bh - 5, vw + 80, 5);
        ctx.strokeStyle = '#241a52'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
        ctx.beginPath();
        const seg = 46;
        for (let x = -seg, i = 0; x < vw + seg; x += seg, i++) {
            ctx.moveTo(x, by + 1); ctx.lineTo(x + seg, by + bh - 1);
            ctx.moveTo(x + seg, by + 1); ctx.lineTo(x, by + bh - 1);
            ctx.moveTo(x, by + 1); ctx.lineTo(x, by + bh - 1);
        }
        ctx.stroke();
        // рельс снизу
        ctx.fillStyle = '#3a2d7a';
        ctx.fillRect(-40, by + bh + 4, vw + 80, 4);
        // тросы подъёма тележки к балке
        ctx.strokeStyle = '#1c1638'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cr.px - 40, cr.craneY - 54); ctx.lineTo(cr.px - 40, by + bh + 8);
        ctx.moveTo(cr.px + 40, cr.craneY - 54); ctx.lineTo(cr.px + 40, by + bh + 8);
        ctx.stroke();
        // тележка + клешня (якорь крюка в локальной (80,140) из 160×150)
        const im = tdImg('crane');
        if (tdImgOk(im)) ctx.drawImage(im, cr.px - 80, cr.clawY - 140, 160, 150);
        // мигалки на концах балки
        const blink = 0.55 + 0.45 * Math.sin(performance.now() / 240);
        ctx.globalAlpha = blink;
        ctx.fillStyle = '#ff6b5e';
        ctx.beginPath(); ctx.arc(14, by - 10, 6, 0, 6.2832); ctx.fill();
        ctx.beginPath(); ctx.arc(vw - 14, by - 10, 6, 0, 6.2832); ctx.fill();
        ctx.restore();
    }
    function tdDrawRopes(ctx, cr, C) {
        const c = Math.cos(cr.rot), s = Math.sin(cr.rot);
        ctx.save();
        ctx.lineCap = 'round';
        // точки крепления тросов на крыше масштабируются вместе со спрайтом дома
        const A = 92 * (K / 0.95);
        const pts = [[-A, -A], [A, -A]];
        for (let i = 0; i < pts.length; i++) {
            const lx = pts[i][0], ly = pts[i][1];
            const ax = C.x + lx * c - ly * s, ay = C.y + lx * s + ly * c;
            ctx.beginPath();
            ctx.moveTo(cr.px + (lx < 0 ? -6 : 6), cr.clawY + (lx < 0 ? 4 : 8));
            ctx.lineTo(ax, ay);
            ctx.strokeStyle = '#1c1638'; ctx.lineWidth = 5; ctx.stroke();
            ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.2; ctx.stroke();
            // крепление на крыше
            ctx.fillStyle = '#1c1638';
            ctx.beginPath(); ctx.arc(ax, ay, 5, 0, 6.2832); ctx.fill();
        }
        ctx.restore();
    }
    function tdDrawFlash(ctx, f, now) {
        const p = tdClamp01((now - f.t0) / f.dur);
        const a = Math.max(0, 1 - p);
        if (a <= 0.01) return;
        const r = 60 + 130 * tdEaseOutCubic(p) * (f.s || 2) * 0.55;
        ctx.save();
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r);
        g.addColorStop(0, 'rgba(255,240,190,' + (0.95 * a).toFixed(3) + ')');
        g.addColorStop(0.45, 'rgba(255,210,63,' + (0.55 * a).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,107,94,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, 6.2832); ctx.fill();
        if (p < 0.7) {
            ctx.globalAlpha = (1 - p / 0.7);
            ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 5; ctx.lineCap = 'round';
            const r1 = 26 + 80 * tdEaseOutCubic(p), r2 = r1 + 16;
            for (let i = 0; i < 8; i++) {
                const ang = i * Math.PI / 4 + 0.2;
                ctx.beginPath();
                ctx.moveTo(f.x + Math.cos(ang) * r1, f.y + Math.sin(ang) * r1);
                ctx.lineTo(f.x + Math.cos(ang) * r2, f.y + Math.sin(ang) * r2);
                ctx.stroke();
            }
        }
        ctx.restore();
    }
    function tdDrawCloud(ctx, x, y, w, h, col, a) {
        if (a <= 0.01) return;
        ctx.save();
        ctx.globalAlpha *= a;
        ctx.fillStyle = col;
        const r = h / 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arc(x + r, y, r, Math.PI * 0.5, Math.PI * 1.5);
        ctx.arc(x + w * 0.36, y - h * 0.28, r * 1.15, Math.PI * 0.95, Math.PI * 1.9);
        ctx.arc(x + w * 0.64, y - h * 0.16, r * 1.05, Math.PI * 1.15, Math.PI * 1.95);
        ctx.arc(x + w - r, y, r, Math.PI * 1.5, Math.PI * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    function tdDrawPopup(ctx, p, now) {
        const pr = tdClamp01((now - p.t0) / p.dur);
        let sc;
        if (pr < 0.26) sc = 0.3 + (1.12 - 0.3) * tdEaseOutCubic(pr / 0.26);
        else if (pr < 0.40) sc = 1.12 - 0.12 * ((pr - 0.26) / 0.14);
        else sc = 1;
        const alpha = pr < 0.78 ? 1 : Math.max(0, 1 - (pr - 0.78) / 0.22);
        if (alpha <= 0.01) return;
        const rise = p.rise * tdEaseOutCubic(Math.min(1, pr / 0.5));
        const txt = p.text || '';
        const cyr = /[А-Яа-яЁё]/.test(txt);
        const size = p.size;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y - rise);
        ctx.scale(sc, sc);
        ctx.font = cyr ? ('900 ' + size + 'px "Segoe UI", Arial, sans-serif') : ('900 ' + size + 'px "Arial Black", "Segoe UI Black", Impact, sans-serif');
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.miterLimit = 2;
        const g = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
        g.addColorStop(0, '#fff6d8'); g.addColorStop(0.5, '#ffd23f'); g.addColorStop(1, '#ff8a3d');
        ctx.shadowColor = 'rgba(12,8,40,0.55)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 7;
        ctx.lineWidth = size * 0.14;
        ctx.strokeStyle = '#241a52';
        ctx.strokeText(txt, 0, 0);
        ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        ctx.fillStyle = g;
        ctx.fillText(txt, 0, 0);
        ctx.restore();
    }

    function tdDraw(now) {
        const ctx = td.ctx; if (!ctx) return;
        const dpr = td.dpr, vu = td.vu, vw = td.vw, vh = td.vh, fx = td.fx;
        const tSec = (now - td.t0) / 1000;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, td.canvas.width, td.canvas.height);
        let shx = 0, shy = 0;
        if (td.shake) {
            const p = (now - td.shake.t0) / td.shake.dur;
            if (p >= 1) td.shake = null;
            else { const a = td.shake.amp * (1 - p); shx = Math.sin(p * 26) * a; shy = Math.cos(p * 31) * a; }
        }
        ctx.setTransform(dpr * vu, 0, 0, dpr * vu, shx * dpr * vu, shy * dpr * vu);

        const skyMix = td.skyMix, alt = td.alt, ws = td.worldShift;
        const landY = tdLandY();   // верх последнего уложенного дома (над HUD остаётся 3–4 этажа)

        /* --- фон: вечерний городок (bg.webp, 1170×2000), прижат к низу сцены --- */
        const bg = tdImg('bg');
        if (tdImgOk(bg)) {
            const BW = 1170, BH = 2000;
            const sc = Math.max(vw / BW, vh / BH);
            const dw = BW * sc, dh = BH * sc;
            const dx = (vw - dw) / 2;
            const dy = (vh - dh) + Math.min(P * 10, ws * 0.10);
            ctx.drawImage(bg, dx, dy, dw, dh);
        } else {
            const g = ctx.createLinearGradient(0, 0, 0, vh);
            g.addColorStop(0, '#17123d'); g.addColorStop(0.55, '#5a2d7c'); g.addColorStop(0.8, '#ff6b5e'); g.addColorStop(1, '#ffb86b');
            ctx.fillStyle = g; ctx.fillRect(-40, -40, vw + 80, vh + 80);
        }
        /* ночной оверлей с высотой башни */
        if (alt > 0.01) {
            const g = ctx.createLinearGradient(0, 0, 0, vh);
            g.addColorStop(0, 'rgba(12,9,44,' + (0.62 * alt).toFixed(3) + ')');
            g.addColorStop(0.7, 'rgba(24,14,64,' + (0.34 * alt).toFixed(3) + ')');
            g.addColorStop(1, 'rgba(24,14,64,' + (0.12 * alt).toFixed(3) + ')');
            ctx.fillStyle = g; ctx.fillRect(-40, -40, vw + 80, vh + 80);
            // тёплое свечение у горизонта
            const hg = ctx.createRadialGradient(fx, vh * 0.72, 10, fx, vh * 0.72, vh * 0.55);
            hg.addColorStop(0, 'rgba(255,140,90,' + (0.20 * alt).toFixed(3) + ')');
            hg.addColorStop(1, 'rgba(255,140,90,0)');
            ctx.fillStyle = hg; ctx.fillRect(-40, 0, vw + 80, vh);
        }

        /* --- звёзды (процедурные) --- */
        const starA = 0.25 + alt * 0.75;
        if (starA > 0.03) {
            for (let i = 0; i < td.stars.length; i++) {
                const s = td.stars[i];
                const tw = 0.55 + 0.45 * Math.sin(tSec * s.sp + s.ph);
                const a = tdClamp01(starA * tw);
                if (a <= 0.03) continue;
                let sy = (s.y - ws * 0.10) % (vh * 0.72); if (sy < 0) sy += vh * 0.72;
                const sx = s.x * (vw / 592) % (vw + 20) - 10;
                const r = 1.1 + tdClamp01((s.s - 0.055) / 0.075) * 1.9;
                ctx.globalAlpha = a;
                ctx.fillStyle = '#fff3d6';
                ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.fill();
                if (r > 1.7) {
                    ctx.strokeStyle = 'rgba(255,243,214,' + (0.7 * a).toFixed(3) + ')'; ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(sx - r * 2.4, sy); ctx.lineTo(sx + r * 2.4, sy);
                    ctx.moveTo(sx, sy - r * 2.4); ctx.lineTo(sx, sy + r * 2.4);
                    ctx.stroke();
                }
            }
            ctx.globalAlpha = 1;
        }

        /* --- облака (процедурные) --- */
        const cloudA = Math.max(0.12, 0.85 - alt * 0.55);
        for (let i = 0; i < td.clouds.length; i++) {
            const c = td.clouds[i];
            const span = vw + c.w + 160;
            let x = (c.x * span + c.sp * tSec) % span; if (x < 0) x += span; x -= c.w + 80;
            const y = c.y - ws * 0.06 * c.dp;
            tdDrawCloud(ctx, x, y, c.w, c.h, c.col, cloudA * c.a);
        }

        /* --- вспышки приземления --- */
        for (let i = 0; i < td.flashes.length; i++) tdDrawFlash(ctx, td.flashes[i], now);

        /* --- дым --- */
        for (let i = 0; i < td.smokes.length; i++) tdDrawSmoke(ctx, td.smokes[i], now);

        /* --- уложенные дома --- */
        for (let i = 0; i < td.blocks.length; i++) {
            const b = td.blocks[i];
            const top = landY + P * (td.n - 1 - b.e) + td.cam;
            tdDrawBlock(ctx, b.skin, fx + b.xOff, top + tdBlockHalf(), K, 0, 1);
        }
        if (td.brokenBlock) {
            tdDrawBlock(ctx, td.brokenBlock.skin, fx + td.brokenBlock.xOff, landY - P + tdBlockHalf(), K, 0, 1);
        }

        /* --- кран + висящий дом --- */
        const cr = tdCraneAt(tSec);
        tdDrawCrane(ctx, cr);
        if (td.hangVisible && !td.falling && !td.flow && !td.resetFx) {
            const list = H.twMultList(); const len = Math.max(1, list.length);
            const e = td.mode === 'play' && !TW.active ? 0 : td.n;
            if (e < len) {
                const key = tdCurrentKey();
                const skin = tdSkin(key, e, len);
                const C = tdHangCenter(cr);
                tdDrawRopes(ctx, cr, C);
                tdDrawBlock(ctx, skin, C.x, C.y, K, cr.rot, 1);
            }
        }

        /* --- падающий дом --- */
        if (td.falling) {
            const f = td.falling;
            const p = tdClamp01((now - f.t0) / f.dur);
            const tx = fx + f.xOff, ty = landY - P + tdBlockHalf();
            const x = f.cx0 + (tx - f.cx0) * p;
            const y = f.cy0 + (ty - f.cy0) * (p * p);
            const rot = f.rot0 * (1 - p);
            tdDrawBlock(ctx, f.skin, x, y, K, rot, 1);
        }

        /* --- рушащийся дом --- */
        if (td.brokenFall) {
            const b = td.brokenFall;
            const p = tdClamp01((now - b.t0) / b.dur);
            const x = b.cx0 + b.dir * 110 * p;
            const y = b.cy0 + 1650 * p * p;
            const rot = b.dir * (0.35 + 5.2 * p);
            tdDrawBlock(ctx, b.skin, x, y, K, rot, 1);
            td.brokenBlock = null;
        }

        /* --- всплывающие подписи --- */
        for (let i = 0; i < td.popups.length; i++) tdDrawPopup(ctx, td.popups[i], now);

        /* --- монеты (coin.webp, вращение через scaleX) --- */
        const coin = tdImg('coin');
        if (tdImgOk(coin)) {
            for (let i = 0; i < td.coins.length; i++) {
                const c = td.coins[i];
                const age = (now - c.t0) / 1000;
                if (age < 0 || age > c.life) continue;
                const alpha = Math.min(1, (c.life - age) / 0.25);
                const sx = Math.max(0.16, Math.abs(Math.cos(age * (c.spin || 8) + (c.phase || 0))));
                const sz = c.size;
                ctx.save();
                ctx.globalAlpha = Math.max(0, alpha);
                ctx.translate(c.x, c.y);
                ctx.scale(sx, 1);
                ctx.drawImage(coin, -sz / 2, -sz / 2, sz, sz);
                ctx.restore();
            }
        }

        /* --- занавес сброса --- */
        if (td.resetFx) {
            const p = tdClamp01((now - td.resetFx.t0) / td.resetFx.dur);
            let a;
            // на пике (p ~ 0.5) занавес полностью непрозрачен — в этот момент состояние уже idle
            if (p < 0.36) a = tdSmooth(p / 0.36);
            else if (p < 0.52) a = 1;
            else a = 1 - tdSmooth((p - 0.52) / 0.48);
            if (a > 0.001) {
                ctx.globalAlpha = a; ctx.fillStyle = '#1b1040';
                ctx.fillRect(-40, -40, vw + 80, vh + 80);
                ctx.globalAlpha = 1;
            }
        }
    }

    /* ------------------------------------------------------------------ main loop */
    function tdLoop(now) {
        requestAnimationFrame(tdLoop);
        if (!td.last) td.last = now;
        let dt = (now - td.last) / 1000; td.last = now;
        if (dt > 0.1) dt = 0.1; if (dt < 0) dt = 0;

        if (anims.size) {
            anims.forEach(function (a) {
                const p = tdClamp01((now - a.t0) / a.ms);
                const e = a.ease ? a.ease(p) : p;
                try { a.fn(e, p); } catch (err) {}
                if (p >= 1) { anims.delete(a); try { a.res(); } catch (err) {} }
            });
        }
        if (td.camAnim) {
            const c = td.camAnim;
            const p = tdClamp01((now - c.t0) / c.dur);
            td.cam = c.from + (c.to - c.from) * tdEaseOutCubic(p);
            if (p >= 1) { td.cam = c.to; td.camAnim = null; try { c.resolve(); } catch (err) {} }
        }
        const ws = td.n <= 0 ? 0 : P * (td.n - 1) + td.cam;
        td.worldShift = ws;
        const altTarget = td.mode === 'bonus' ? 1 : tdClamp01(ws / (P * 26));
        td.alt += (altTarget - td.alt) * Math.min(1, dt * 5);
        if (Math.abs(altTarget - td.alt) < 0.0005) td.alt = altTarget;
        td.skyMix += (td.skyTarget - td.skyMix) * Math.min(1, dt * 4.5);
        if (Math.abs(td.skyTarget - td.skyMix) < 0.0005) td.skyMix = td.skyTarget;

        if (td.popups.length) td.popups = td.popups.filter(function (p) { return now - p.t0 < p.dur; });
        if (td.flashes.length) td.flashes = td.flashes.filter(function (f) { return now - f.t0 < f.dur; });
        if (td.smokes.length) td.smokes = td.smokes.filter(function (s) { return now - s.t0 < s.dur + s.delay; });
        if (td.coins.length) {
            td.coins = td.coins.filter(function (c) {
                const age = (now - c.t0) / 1000;
                if (age > c.life) return false;
                c.x += c.vx * dt; c.y += c.vy * dt; c.vy += c.g * dt;
                return true;
            });
        }
        if (td.resetFx && (now - td.resetFx.t0) / td.resetFx.dur >= 1) td.resetFx = null;

        if (td.loaded && H.currentView === 'tower') tdDraw(now);
        tdUpdateMusic(dt);

        td.hudAcc += dt;
        if (td.hudAcc > 0.15) {
            td.hudAcc = 0;
            const b = Number(H.balance) || 0;
            if (b !== td.lastBal) { td.lastBal = b; if (EL.tdBalVal) EL.tdBalVal.textContent = tdFmtMoney(b); }
        }
    }

    /* ------------------------------------------------------------------ resize */
    function tdResize() {
        const root = td.root; if (!root) return;
        const w = root.clientWidth, h = root.clientHeight;
        if (!w || !h) return;
        let vu, vw, vh, fx;
        if (w / h > 592 / 1066) { vu = h / 1066; vw = w / vu; vh = 1066; fx = vw / 2; }
        else { vu = w / 592; vw = 592; vh = h / vu; fx = 296; }
        td.vu = vu; td.vw = vw; td.vh = vh; td.fx = fx;
        /* сдвиг нижнего HUD вверх, если его перекрывает нижняя навигация приложения */
        let navOff = 0;
        let navb = 0;
        try {
            const nav = document.querySelector('.cr-bottom-nav');
            if (nav && getComputedStyle(nav).display !== 'none') {
                const rr = root.getBoundingClientRect(), nr = nav.getBoundingClientRect();
                if (rr.height > 0 && nr.height > 0 && nr.width > 0) {
                    const o = rr.bottom - nr.top;
                    if (o > 0 && o < h * 0.3) { navOff = o; navb = Math.ceil(o + 6); }
                }
            }
        } catch (e) {}
        const navLift = navOff > 0 ? Math.max(0, Math.ceil(navOff - 85 * vu + 6)) : 0;
        td.navLift = navLift;
        td.navb = navb;
        root.style.setProperty('--vu', vu.toFixed(5));
        root.style.setProperty('--vw', vw.toFixed(2));
        root.style.setProperty('--vh', vh.toFixed(2));
        root.style.setProperty('--fx', fx.toFixed(2));
        root.style.setProperty('--navl', navLift + 'px');
        root.style.setProperty('--navb', navb + 'px');
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        td.dpr = dpr;
        if (td.stage && td.canvas) {
            const cw = td.stage.clientWidth, ch = td.stage.clientHeight;
            if (cw > 0 && ch > 0) {
                const nw = Math.max(1, Math.round(cw * dpr)), nh = Math.max(1, Math.round(ch * dpr));
                if (td.canvas.width !== nw) td.canvas.width = nw;
                if (td.canvas.height !== nh) td.canvas.height = nh;
            }
        }
        tdUpdateLadder();
    }

    /* ------------------------------------------------------------------ init */
    function tdInit() {
        if (td.inited) return;
        const root = document.getElementById('towerView');
        if (!root) return;
        td.inited = true;
        td.root = root;
        td.stage = document.getElementById('tdStage');
        td.canvas = document.getElementById('tdCanvas');
        try { td.ctx = td.canvas ? td.canvas.getContext('2d') : null; } catch (e) { td.ctx = null; }

        const ids = ['tdStage', 'tdCanvas', 'tdSoundBtn', 'tdMenuBtn', 'tdLadder', 'tdLadTrack', 'tdLadFill', 'tdLadUp', 'tdLadDown',
            'tdBuyBonus', 'tdLives', 'tdLivesRow', 'tdCityHud', 'tdCityRound', 'tdCitySum', 'tdQc', 'tdQcHead', 'tdQcVal',
            'tdHint', 'tdLose', 'tdLoseAmt', 'tdLoseSub', 'tdBalVal',
            'tdBetBtn', 'tdBetVal', 'tdBetUp', 'tdBetDown', 'tdGo', 'tdGoTxt', 'tdDiffUp', 'tdDiffDown', 'tdRightIdle', 'tdDiffVal',
            'tdCashBtn', 'tdCashVal', 'tdBonusCell', 'tdBonusLbl', 'tdBonusVal', 'tdBalVal', 'tdAutoChip', 'tdAutoChipTxt',
            'tdWin', 'tdWinAmt', 'tdComplete', 'tdMask', 'tdSheetMenu', 'tdSheetBonus', 'tdSheetAuto',
            'tdBetPop', 'tdBpBet', 'tdBetPresets', 'tdBetInput', 'tdBetPopOk', 'tdBetMinus', 'tdBetPlus',
            'tdLoading', 'tdLoadFill', 'tdMenuSound', 'tdMenuAuto', 'tdMenuBonus', 'tdMenuRules',
            'tdBuyThreeLives', 'tdBuyBuildCity', 'tdBonusPrice3', 'tdBonusPriceBc',
            'tdAutoStepMinus', 'tdAutoStepVal', 'tdAutoStepPlus', 'tdAutoRoundsMinus', 'tdAutoRoundsVal', 'tdAutoRoundsPlus',
            'tdAutoInf', 'tdAutoToggle'];
        ids.forEach(function (id) { EL[id] = document.getElementById(id); });

        td.nodes = Array.prototype.slice.call(root.querySelectorAll('.td-lad-node'));
        td.lbls = Array.prototype.slice.call(root.querySelectorAll('.td-lad-lbl'));

        // сохранённые настройки
        try {
            const st = JSON.parse(localStorage.getItem('sp_settings_v1') || '{}') || {};
            if (st.twLastBet) td.bet = H.twClampBet(st.twLastBet);
            if (st.towerDiff && H.TW_DIFFS[String(st.towerDiff).toUpperCase()]) td.difficulty = String(st.towerDiff).toUpperCase();
            if (st.tdAuto && typeof st.tdAuto === 'object') {
                td.autoCfg.cashStep = tdClamp(Math.floor(Number(st.tdAuto.cashStep) || 3), 1, 40);
                td.autoCfg.rounds = tdClamp(Math.floor(Number(st.tdAuto.rounds) || 10), 1, 100);
                td.autoCfg.inf = !!st.tdAuto.inf;
            }
        } catch (e) {}
        TW.bet = td.bet; TW.difficulty = td.difficulty;
        TW.multipliers = H.twFallbackTable(td.difficulty);

        // звёзды и облака (детерминированно)
        (function () {
            let seed = 20270101;
            const rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
            for (let i = 0; i < 34; i++) {
                td.stars.push({ x: rnd() * 620 - 14, y: rnd() * 760, s: 0.055 + rnd() * 0.075, ph: rnd() * 6.283, sp: 0.8 + rnd() * 1.8 });
            }
        })();
        td.clouds = [
            { x: 0.10, y: 150, w: 190, h: 46, sp: 4.5, dp: 1.0, a: 0.38, col: '#b07ad6' },
            { x: 0.62, y: 330, w: 240, h: 52, sp: 3.2, dp: 1.3, a: 0.44, col: '#ff9c8a' },
            { x: 0.86, y: 250, w: 150, h: 38, sp: 5.2, dp: 1.1, a: 0.32, col: '#8a6ad0' },
            { x: 0.40, y: 520, w: 300, h: 56, sp: 6.0, dp: 1.6, a: 0.40, col: '#ffb08a' },
            { x: 0.26, y: 680, w: 210, h: 44, sp: 3.0, dp: 1.9, a: 0.34, col: '#ff8f9a' }
        ];

        tdInitAudio();
        tdBind();
        tdResize();
        window.addEventListener('resize', tdResize, { passive: true });
        window.addEventListener('orientationchange', function () { setTimeout(tdResize, 120); }, { passive: true });
        if (window.ResizeObserver && td.root) {
            try { new ResizeObserver(function () { tdResize(); }).observe(td.root); } catch (e) {}
        }
        document.addEventListener('visibilitychange', function () { td.last = 0; });

        tdUpdateUI();
        requestAnimationFrame(tdLoop);

        tdPreload().then(function () {
            const minWait = Math.max(0, 420 - (performance.now() - td.t0));
            setTimeout(function () {
                td.loaded = true;
                if (EL.tdLoading) {
                    EL.tdLoading.classList.add('hide');
                    setTimeout(function () { if (EL.tdLoading) EL.tdLoading.hidden = true; }, 420);
                }
            }, minWait);
        });
    }

    function tdBind() {
        const on = function (el, ev, fn) { if (el) el.addEventListener(ev, fn); };

        // разблокировка звука первым жестом
        ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
            window.addEventListener(ev, tdUnlockAudio, { capture: true, passive: true });
        });

        // кнопки управления
        on(EL.tdGo, 'click', function () {
            tdUnlockAudio();
            if (td.busy || td.flow) return;
            if (td.mode === 'play' && TW.active) { tdDoStep(); return; }
            if (td.mode === 'idle') tdStart();
        });
        on(EL.tdCashBtn, 'click', function () { tdUnlockAudio(); tdCashout(false); });
        on(EL.tdBuyBonus, 'click', function () { tdUnlockAudio(); if (td.mode !== 'idle' || td.busy || td.flow) return; tdOpenSheet('tdSheetBonus'); });
        on(EL.tdSoundBtn, 'click', function () { tdUnlockAudio(); tdToggleSound(); });
        on(EL.tdMenuBtn, 'click', function () { tdUnlockAudio(); if (EL.tdSheetMenu.classList.contains('open')) tdCloseSheets(); else tdOpenSheet('tdSheetMenu'); });
        on(EL.tdMask, 'click', function () { tdCloseSheets(); });

        // ставка
        on(EL.tdBetBtn, 'click', function () { tdUnlockAudio(); tdOpenBetPop(); });
        on(EL.tdBetUp, 'click', function () { tdCycleBet(1); });
        on(EL.tdBetDown, 'click', function () { tdCycleBet(-1); });
        on(EL.tdDiffUp, 'click', function () { tdCycleDiff(1); });
        on(EL.tdDiffDown, 'click', function () { tdCycleDiff(-1); });

        // лестница
        on(EL.tdLadUp, 'click', function () { tdLadderScroll(1); });
        on(EL.tdLadDown, 'click', function () { tdLadderScroll(-1); });

        // закрытие шитов
        td.root.querySelectorAll('[data-close-sheet]').forEach(function (b) {
            on(b, 'click', function () { tdCloseSheets(); });
        });

        // меню
        on(EL.tdMenuAuto, 'click', function () { tdOpenSheet('tdSheetAuto'); });
        on(EL.tdMenuBonus, 'click', function () { tdOpenSheet('tdSheetBonus'); });
        on(EL.tdMenuRules, 'click', function () { tdCloseSheets(true); try { H.rpOpenInfo('tower'); } catch (e) {} });
        on(EL.tdMenuSound, 'click', function () { tdToggleSound(); });

        // покупка бонусов
        [[EL.tdBuyThreeLives, 'threeLives'], [EL.tdBuyBuildCity, 'buildYourCity']].forEach(function (pair) {
            on(pair[0], 'click', function () {
                tdUnlockAudio();
                if (td.busy || td.flow || td.mode !== 'idle') return;
                tdCloseSheets(true);
                tdStart(pair[1]);
            });
        });

        // поп-ап ставки
        if (EL.tdBetPresets) {
            EL.tdBetPresets.innerHTML = BET_PRESETS.map(function (b) { return '<button type="button" data-bet="' + b + '">' + b + '</button>'; }).join('');
            EL.tdBetPresets.addEventListener('click', function (e) {
                const b = e.target && e.target.closest ? e.target.closest('button[data-bet]') : null;
                if (!b) return;
                td.betPopVal = H.twClampBet(b.getAttribute('data-bet'));
                tdSyncBetPop();
                H.haptic('light');
            });
        }
        on(EL.tdBetMinus, 'click', function () { td.betPopVal = H.twClampBet(td.betPopVal - 1); tdSyncBetPop(); });
        on(EL.tdBetPlus, 'click', function () { td.betPopVal = H.twClampBet(td.betPopVal + 1); tdSyncBetPop(); });
        on(EL.tdBetPopOk, 'click', function () { tdApplyBetPop(); });
        on(EL.tdBetInput, 'change', function () { td.betPopVal = H.twClampBet(EL.tdBetInput.value); tdSyncBetPop(); });
        on(EL.tdBetInput, 'keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tdApplyBetPop(); } });

        // автоигра
        function autoStepClamp() {
            const d = H.TW_DIFFS[td.difficulty] || H.TW_DIFFS.MEDIUM;
            td.autoCfg.cashStep = tdClamp(Math.floor(Number(td.autoCfg.cashStep) || 1), 1, d.N);
            td.autoCfg.rounds = tdClamp(Math.floor(Number(td.autoCfg.rounds) || 1), 1, 100);
            tdSaveAuto(); tdSyncAutoSheet();
            if (TW.auto.on) { TW.auto.cashStep = td.autoCfg.cashStep; }
            tdUpdateAutoChip();
        }
        on(EL.tdAutoStepMinus, 'click', function () { td.autoCfg.cashStep = (Number(td.autoCfg.cashStep) || 1) - 1; autoStepClamp(); });
        on(EL.tdAutoStepPlus, 'click', function () { td.autoCfg.cashStep = (Number(td.autoCfg.cashStep) || 1) + 1; autoStepClamp(); });
        on(EL.tdAutoStepVal, 'change', function () { td.autoCfg.cashStep = EL.tdAutoStepVal.value; autoStepClamp(); });
        on(EL.tdAutoRoundsMinus, 'click', function () { td.autoCfg.rounds = (Number(td.autoCfg.rounds) || 1) - 1; autoStepClamp(); });
        on(EL.tdAutoRoundsPlus, 'click', function () { td.autoCfg.rounds = (Number(td.autoCfg.rounds) || 1) + 1; autoStepClamp(); });
        on(EL.tdAutoRoundsVal, 'change', function () { td.autoCfg.rounds = EL.tdAutoRoundsVal.value; autoStepClamp(); });
        on(EL.tdAutoInf, 'change', function () { td.autoCfg.inf = !!EL.tdAutoInf.checked; tdSaveAuto(); tdSyncAutoSheet(); });
        on(EL.tdAutoToggle, 'click', function () {
            if (TW.auto.on) { tdAutoStop(); tdCloseSheets(); }
            else tdAutoStart();
        });
        on(EL.tdAutoChip, 'click', function () { tdAutoStop(); H.haptic('light'); });
    }

    /* ------------------------------------------------------------------ exports */
    window.tdOnEnter = tdOnEnter;
    window.tdHandleAuth = tdHandleAuth;
    window.tdApplyAuth = tdApplyAuth;
    window.tdResetToIdle = function () { tdResetIdle(false); };
    window.tdDebug = td;

    tdInit();
})();
