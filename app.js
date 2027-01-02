(function () {
'use strict';
const BOT_USERNAME = 'ChickenRoadStar_bot';
const BOT_LINK = `https://t.me/${BOT_USERNAME}`;
const chickenRoot = document.getElementById('chickenScreen');
const API_URL = 'https://chicken-api.reghot21.workers.dev';
const tg = window.Telegram?.WebApp;

/* ===== АДАПТИВНОЕ КАЧЕСТВО (PERF) =====
   Сильные телефоны работают как раньше. На слабых (Android ?4 ядер или ?2 ГБ памяти)
   либо если кадры стабильно ниже 45 FPS — на <html> вешается класс perf-lite:
   CSS отключает дорогие blur/фоновые анимации/анимации теней, canvas рисуется в 1.25x
   вместо 2x. Картинки, тексты и логика не меняются.
   Ручное переключение: ?perf=lite или ?perf=full в ссылке (запоминается). */
const PERF = (() => {
    const root = document.documentElement;
    const cores = Number(navigator.hardwareConcurrency) || 0;
    const mem = Number(navigator.deviceMemory) || 0;
    const isAndroid = /Android/i.test(String(navigator.userAgent || '')) || navigator.userAgentData?.platform === 'Android';
    let q = '';
    try { q = String(new URLSearchParams(location.search).get('perf') || '').toLowerCase(); } catch (e) {}
    let saved = '';
    try { saved = localStorage.getItem('sp_perf_lite') || ''; } catch (e) {}
    const forceLite = q === 'lite' || saved === '1';
    const forceFull = q === 'full' || saved === '0';
    let lite = false, monitoring = false;
    const api = {
        get lite() { return lite; },
        apply(on) {
            on = !!on;
            try { localStorage.setItem('sp_perf_lite', on ? '1' : '0'); } catch (e) {}
            if (lite === on) return;
            lite = on;
            root.classList.toggle('perf-lite', on);
            try { resizeRocketCanvas(); } catch (e) {}
            try { window.dispatchEvent(new CustomEvent('sp-perf-change', { detail: { lite: on } })); } catch (e) {}
        }
    };
    if (forceLite) { api.apply(true); return api; }
    if (forceFull) { api.apply(false); return api; }
    // 1) Заведомо слабое устройство — облегчаем сразу, не дожидаясь просадок
    if ((mem && mem <= 2) || (cores && cores <= 2) || (isAndroid && cores && cores <= 4) || (isAndroid && window.devicePixelRatio >= 3)) {
        api.apply(true);
        return api;
    }
    // 2) Динамика: если после загрузки одно окно 1.2 сек стабильно ниже 45 FPS — включаем perf-lite
    let t0 = 0, frames = 0;
    const tick = (ts) => {
        if (!monitoring) return;
        if (document.hidden) { t0 = 0; frames = 0; requestAnimationFrame(tick); return; }
        if (!t0) { t0 = ts; frames = 0; requestAnimationFrame(tick); return; }
        frames++;
        const dt = ts - t0;
        if (dt >= 1200) {
            const fps = (frames * 1000) / dt;
            t0 = ts; frames = 0;
            if (fps < 45) { monitoring = false; api.apply(true); return; }
        }
        requestAnimationFrame(tick);
    };
    const startMonitor = () => { if (monitoring || lite) return; monitoring = true; t0 = 0; frames = 0; requestAnimationFrame(tick); };
    const later = () => setTimeout(startMonitor, 2500);
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
    return api;
})();

function tgConfirm(msg) {
    if (tg?.showConfirm) {
        return new Promise((resolve) => {
            try {
                tg.showConfirm(String(msg), (ok) => resolve(Boolean(ok)));
            } catch (e) {
                resolve(window.confirm(msg));
            }
        });
    }
    return Promise.resolve(window.confirm(msg));
}
if (tg) {
    const safeTg = (fn) => { try { fn(); } catch (e) {} };
    safeTg(() => tg.ready());
    safeTg(() => tg.expand());
    safeTg(() => tg.disableVerticalSwipes?.());
    safeTg(() => tg.setHeaderColor?.('#070C0A'));
    safeTg(() => tg.setBackgroundColor?.('#070C0A'));
    const requestFs = () => {
        try {
            if (tg.isVersionAtLeast?.('8.0') && tg.requestFullscreen) {
                const p = tg.requestFullscreen();
                if (p && typeof p.catch === 'function') {
                    p.catch(() => { safeTg(() => tg.expand()); });
                }
            }
        } catch (e) {}
    };
    safeTg(requestFs);
    const onFsFailed = () => { safeTg(() => tg.expand()); };
    tg.onEvent?.('fullscreenFailed', onFsFailed);
    const syncViewport = () => {
        const root = document.documentElement;
        const stableVh = Number(tg.viewportStableHeight) || 0;
        const activeEl = document.activeElement;
        const isTyping = !!(activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA'));
        let vh = stableVh > 100 ? stableVh : 0;
        // Fallback на window.innerHeight не применяем, пока открыта экранная клавиатура (фокус в INPUT/TEXTAREA),
        // чтобы --app-vh не сжимался и интерфейс не «прыгал».
        if (!vh && !isTyping) vh = window.innerHeight || root.clientHeight || 0;
        if (vh > 100) root.style.setProperty('--app-vh', `${vh}px`);
        const num = (v) => (typeof v === 'number' && isFinite(v) && v > 0) ? v : 0;
        const safeTop = num(tg.safeAreaInset?.top);
        const contentSafeTop = num(tg.contentSafeAreaInset?.top);
        /* safe-area: если Telegram не отдал значение — отдаём управление env(safe-area-inset-top) из CSS */
        if (safeTop > 0) root.style.setProperty('--tg-safe-area-inset-top', `${safeTop}px`);
        else root.style.removeProperty('--tg-safe-area-inset-top');
        root.style.setProperty('--tg-content-safe-area-inset-top', tg.isFullscreen === false ? '0px' : `${contentSafeTop}px`);
        const safeBottom = num(tg.safeAreaInset?.bottom);
        if (safeBottom > 0) root.style.setProperty('--tg-safe-area-inset-bottom', `${safeBottom}px`);
        else root.style.removeProperty('--tg-safe-area-inset-bottom');
    };
    ['viewportChanged', 'fullscreenChanged', 'safeAreaChanged', 'contentSafeAreaChanged'].forEach(ev => tg.onEvent?.(ev, syncViewport));
    window.addEventListener('resize', syncViewport, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(syncViewport, 120), { passive: true });
    syncViewport();
}

const SOUND_FILES = {
    step: 'step.mp3',
    death: 'death.mp3',
    win: 'win.mp3'
};

// Пользовательские настройки (звук, автоигра) переживают перезапуск мини-приложения
const APP_SETTINGS_KEY = 'sp_settings_v1';
let _appSettings = {};
try { _appSettings = JSON.parse(localStorage.getItem(APP_SETTINGS_KEY) || '{}'); } catch (e) { _appSettings = {}; }
if (!_appSettings || typeof _appSettings !== 'object' || Array.isArray(_appSettings)) _appSettings = {};
function saveSetting(key, val) {
    try {
        _appSettings[key] = val;
        localStorage.setItem(APP_SETTINGS_KEY, JSON.stringify(_appSettings));
    } catch (e) {}
}

let balance = 0;
let pickaxeBusy = false;
let towerBusy = false;
let fishBusy = false, fishAuto = false, fishTurbo = false, fishTnt = false, fkReady = false;
let fkState = { fishBars: {}, fishFreeSpins: 0, fishFreeBet: 0, fishFreeTotal: 0, fishFsGrid: null, fishFsCount: 0 };
let pkAutoPlaying = false;

/* ---------- КИРКА (Falling Pickaxe) — состояние совместимости (убрано) ---------- */
let soundOn = _appSettings.soundOn !== false;
let allTimeWon = 0, allTimeLost = 0;
let nextCashbackAt = 0, cashbackAmountAvail = 0, canCashback = false;
let nextWheelAt = 0, canWheel = false;
let refCount = 0, refEarned = 0, refMonthEarned = 0, refMonthKey = '', refList = [];
let topWinsList = [];
let myWithdraws = [];
const FIRST_DEPOSIT_BONUS_PCT = 10; // должно совпадать с FIRST_DEPOSIT_BONUS_PCT в worker.js (0.10)
let firstDepositBonusAvailable = false, userWagered = 0, userRequiredWager = 0, bonusTargetBalance = 0;
let pendingBonusWagerRequired = 0, pendingBonusWagerProgress = 0;
let userTotalDonated = 0, userRealDonated = 0, userHasAdminGiven = false, minDonatedToWithdraw = 0, pendingDepositPromoPct = 0, pendingDepositPromoCode = '';
let withdrawableBalance = 0, lockedBonusBalance = 0, firstDepositUnlockTarget = 0;
let happyHourPct = 0;
let dailyWagered = 0, dailyQuestTarget = 800, dailyQuestReward = 15, dailyQuestClaimed = false;
let vipLevel = 0, vipName = 'Новичок', vipCashbackPct = 5;let streakCount = 0, streakClaimedToday = false, streakRewards = [1, 1, 2, 3, 4, 5, 10];
let streakLockUntilDay7 = false;
let channelUrl = '';
let leaderboardTab = 'race', leaderboardData = null, leaderboardReqSeq = 0;
let isAdminUser = false, adminPromosCache = [], adminPromoTab = 'stats';
let navLocks = { cashier: false, home: false, bonuses: false, profile: false };

/* ===== Админ-панель: состояние ===== */
let adminTab = 'overview'; // overview | withdraws | players | promo | access
let adminPlayersOffset = 0, adminPlayersLimit = 25, adminPlayersHasMore = true, adminPlayersFilter = 'all', adminPlayersSearch = '', adminPlayersLoading = false;
let adminWithdrawsOffset = 0, adminWithdrawsLimit = 25, adminWithdrawsHasMore = true, adminWithdrawsStatus = 'pending', adminWithdrawsLoading = false;
let adminOverviewLoaded = false;

/* ===== Админ-панель: фикс экранной клавиатуры на мобильных ===== */
function admKeyboardBind() {
    const modals = [document.getElementById('adminModal'), document.getElementById('adminPlayerModal')];
    modals.forEach(modal => {
        if (!modal || modal._admKb) return;
        modal._admKb = true;
        const getScroll = () => modal.id === 'adminPlayerModal' ? modal.querySelector('.adm-player-body') : modal.querySelector('.adm-panels');
        const vv = window.visualViewport;
        const apply = () => {
            const active = document.activeElement;
            if (!active || (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA')) return;
            if (!modal.contains(active)) return;
            const scroll = getScroll();
            if (!scroll) return;
            const vh = vv ? vv.height : window.innerHeight;
            scroll.style.paddingBottom = Math.max(24, window.innerHeight - vh + 16) + 'px';
            try { active.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
        };
        const reset = () => { const scroll = getScroll(); if (scroll) scroll.style.paddingBottom = ''; };
        modal.addEventListener('focusin', apply, true);
        modal.addEventListener('focusout', reset, true);
        if (vv) vv.addEventListener('resize', apply);
        window.addEventListener('resize', apply);
    });
    // Кнопки действий и пресеты гарантированно закрывают клавиатуру (blur инпута).
    const blurActive = () => { const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) a.blur(); };
    ['admPlayerGiveBtn','admPlayerTakeBtn','admGiveGiftBtn'].forEach(id => { const b = document.getElementById(id); if (b) b.addEventListener('click', blurActive); });
    document.querySelectorAll('#adminPlayerModal .adm-preset').forEach(b => b.addEventListener('click', blurActive));
    document.querySelectorAll('#adminPlayerModal .adm-chip,#admPlayerModal .adm-history-tab').forEach(b => b.addEventListener('click', blurActive));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const active = document.activeElement;
            const modal = document.getElementById('adminModal') || document.getElementById('adminPlayerModal');
            if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && modal && modal.contains(active)) active.blur();
        }
    });
}

/* ===== Views / lobby ===== */
let currentView = 'cases';
let recentWinsList = [];
let appToastTimer = null;

/* ===== Rocket ===== */
let rocketBetAmount = 10;
let rocketAutoEnabled = false;
let rocketAutoCashout = 2;
let rocketBetActive = false;
let rocketStarting = false;
let rocketCashing = false;
let rocketFlying = false;
let rocketCashedOut = false;
let rocketCashoutMult = 0;
let rocketCashoutWin = 0;
let rocketOptimistic = null;
let rocketRoundId = null;
let rocketStartedAt = 0;
let rocketMultiplier = 1;
let rocketCrashTarget = 0;
let rocketGrowthK = 0.00008;
let rocketServerMult = 0;
let rocketServerOffset = 0;
let rocketPollTimer = null;
let rocketBgTickTimer = null;
let rocketPollBusy = false;
let rocketRaf = 0;
let rocketCrashTimer = null;
let rocketPhase = 'waiting';
let rocketBetEndAt = 0;
let rocketTimeLeftMs = 0;
let rocketMyBet = null;
let rocketBets = [];
let rocketLastBets = [];
let rocketHistoryValues = [];
let rocketStars = [];
let rocketTrailStars = [];
let rocketExhaustAcc = 0;
let rocketLastSceneTime = 0;
let rocketCanvasW = 0, rocketCanvasH = 0, rocketDpr = 1;

// Картинки ракеты создаются здесь, но их загрузка отложена до preloadRocketAssets()
// (вызывается при входе на экран ракеты и в фоновой догрузке), чтобы не тянуть ~830 КБ на старте.
const planeImg = new Image();
planeImg.onerror = () => { planeImg.src = 'kyricasamolet.png'; };
const explosionImg = new Image();
explosionImg.onerror = () => { explosionImg.src = 'goldstar.webp'; };
const goldStarImg = new Image();
goldStarImg.src = 'goldstar.webp';
const rocketBgImg = new Image();
// Космический фон рисуется градиентом в drawRocketScene (без внешней картинки).
rocketBgImg.onerror = () => { /* fallback to canvas gradient in drawRocketScene */ };
let rocketAssetsPreloaded = false;
function preloadRocketAssets() {
    if (rocketAssetsPreloaded) return;
    rocketAssetsPreloaded = true;
    explosionImg.src = 'goldstar.webp'; // файла explosion.png нет в репозитории — сразу фолбэк, без лишнего 404
    planeImg.src = 'kyricasamolet.webp';
    rocketSpinFrames.forEach((im, i) => { if (!im.src) im.src = 'rocket_spin_' + (i + 1) + '.webp'; });
}
let rocketPlanePos = { x: 0, y: 0, angle: 0 };
let rocketCrashFx = { active: false, x: 0, y: 0, angle: 0, startTime: 0, particles: [] };
let rocketClouds = [];
let rocketWindLines = [];
let rocketCloudWindInit = false;
    function renderWithdrawHistory() {
        const box = document.getElementById('withdrawHistory');
        const countEl = document.getElementById('cashierHistoryCount');
        if (!box) return;
        if (countEl) countEl.textContent = `Всего: ${myWithdraws.length}`;
        if (!myWithdraws.length) {
            box.innerHTML = '<div class="rc-hist-empty">Транзакций пока нет</div>';
            return;
        }
        box.innerHTML = myWithdraws.map(w => {
                const statusClass = w.status === 'done' ? 'done' : 'pending';
                const statusText = w.status === 'done' ? '✓ Выплачено' : 'На рассмотрении';
                const isGift = w && (w.type === 'cases' || w.giftId || w.giftName || w.giftNames || (Array.isArray(w.gifts) && w.gifts.length));
                const amountText = `${formatStars(w.amount)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
                const giftLabel = withdrawalGiftNames(w) || w.giftId || 'Подарок';
                const typeHtml = isGift
                    ? `🎁 Вывод подарка: ${escapeHtml(String(giftLabel))} (${amountText})`
                    : 'Вывод средств';
                return `<div class="rc-hist-row">
                    <div class="rc-hist-left">
                        <span class="rc-hist-type">${typeHtml}</span>
                        <span class="rc-hist-status ${statusClass}">${statusText}</span>
                    </div>
                    <span class="rc-hist-amount">${formatStars(w.amount)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:16px;height:16px;"></span>
                </div>`;
            }).join('');
    }
let liveQueue = [], liveInitialized = false, liveShowing = false, liveHideTimer = null;
const seenLiveIds = new Set();
let adminUsersCache = [], selectedAdminPlayer = null;

function formatCashbackClock(ms) {
    const totalMin = Math.max(0, Math.ceil(Number(ms) / 60000));
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${h} ч ${m} мин`;
}
function isCashbackReady() {
    return (canCashback === true || Date.now() >= Number(nextCashbackAt || 0)) && Number(cashbackAmountAvail) > 0;
}
function updateCashbackTimer() {
    const cbInfo = document.getElementById('cashbackInfo');
    const cbBtn = document.getElementById('claimCashbackBtn');
    const cbBtnOld = document.getElementById('claimCashbackBtnOld');
    const hubStatus = document.getElementById('hubCashbackStatus');
    const bonusDot = document.getElementById('bonusNavDot');
    const profileCashbackAmount = document.getElementById('cashbackAmount');
    const profileCashbackTimer = document.getElementById('cashbackTimer');
    const profileClaimBtn = document.getElementById('claimCashbackBtn');
    const cbModalTimer = document.getElementById('cbModalTimer');
    const hubCashbackTimer = document.getElementById('hubCashbackTimer');
    const hubCashbackBannerBtn = document.getElementById('hubCashbackBannerBtn');
    if (!cbInfo || !cbBtn) return;

    const now = Date.now();
    const diff = Math.max(0, Number(nextCashbackAt || 0) - now);
    const hasAmount = Number(cashbackAmountAvail) > 0;
    const canClaim = (canCashback === true || diff <= 0) && hasAmount;
    canCashback = canClaim;

    if (!canClaim && diff > 0) {
        const clock = formatCashbackClock(diff);
        cbInfo.textContent = `Через ${clock}`;
        cbBtn.disabled = true;
        cbBtn.style.opacity = '0.5';
        cbBtn.textContent = 'Забрать кэшбэк';
        if (cbBtnOld) { cbBtnOld.disabled = true; cbBtnOld.style.opacity = '0.5'; cbBtnOld.textContent = 'Забрать кэшбэк'; }
        if (hubStatus) {
            hubStatus.textContent = `Через ${clock}`;
            hubStatus.style.color = '#8b95a7';
        }
        // Живой таймер на верхней плитке кэшбэка
        if (hubCashbackTimer) {
            hubCashbackTimer.textContent = `Через ${clock}`;
            hubCashbackTimer.style.display = 'block';
        }
        if (hubCashbackBannerBtn) {
            hubCashbackBannerBtn.style.display = 'none';
            hubCashbackBannerBtn.disabled = true;
            hubCashbackBannerBtn.onclick = null;
        }
        // Таймер внутри блока кэшбэка
        if (cbModalTimer) cbModalTimer.textContent = `Через ${clock}`;
        if (profileCashbackAmount) profileCashbackAmount.textContent = formatStars(cashbackAmountAvail);
        if (profileCashbackTimer) profileCashbackTimer.textContent = `Через ${clock}`;
        if (profileClaimBtn) {
            profileClaimBtn.classList.remove('active');
            profileClaimBtn.classList.add('inactive');
            profileClaimBtn.textContent = 'Забрать кэшбэк';
            profileClaimBtn.onclick = null;
        }
    } else {
        const amountStars = formatStars(cashbackAmountAvail);
        cbInfo.innerHTML = hasAmount
            ? `Доступно: ${amountStars} <img class="inline-star" src="goldstar.webp" alt="⭐">`
                : withGoldStars('Доступен ⭐');
        cbBtn.disabled = !hasAmount;
        cbBtn.style.opacity = hasAmount ? '1' : '0.5';
        cbBtn.textContent = 'Забрать кэшбэк';
        if (cbBtnOld) { cbBtnOld.disabled = !hasAmount; cbBtnOld.style.opacity = hasAmount ? '1' : '0.5'; cbBtnOld.textContent = 'Забрать кэшбэк'; }
        if (hubStatus) {
            if (hasAmount) {
                hubStatus.innerHTML = `+${amountStars} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
                hubStatus.style.color = '#3ee27a';
            } else {
                hubStatus.innerHTML = `0 <img class="inline-star" src="goldstar.webp" alt="⭐">`;
                hubStatus.style.color = '#8b95a7';
            }
        }
        // Время вышло — скрываем таймер и показываем доступную сумму
        if (hubCashbackTimer) hubCashbackTimer.style.display = 'none';
        if (hubCashbackBannerBtn) {
            hubCashbackBannerBtn.style.display = '';
            hubCashbackBannerBtn.innerHTML = withGoldStars(hasAmount ? `Забрать +${amountStars} ⭐` : 'Доступен ⭐');
            hubCashbackBannerBtn.disabled = !hasAmount;
            hubCashbackBannerBtn.style.opacity = hasAmount ? '1' : '0.6';
            hubCashbackBannerBtn.onclick = hasAmount ? claimCashback : null;
        }
        if (cbModalTimer) cbModalTimer.textContent = hasAmount ? 'Доступно сейчас' : 'Пока нет начислений';
        if (profileCashbackAmount) profileCashbackAmount.textContent = amountStars;
        if (profileCashbackTimer) profileCashbackTimer.textContent = hasAmount ? 'Доступно сейчас' : 'Пока нет начислений';
        if (profileClaimBtn) {
            if (hasAmount) {
                profileClaimBtn.classList.remove('inactive');
                profileClaimBtn.classList.add('active');
                profileClaimBtn.textContent = 'Забрать кэшбэк';
                profileClaimBtn.onclick = claimCashback;
            } else {
                profileClaimBtn.classList.remove('active');
                profileClaimBtn.classList.add('inactive');
                profileClaimBtn.textContent = 'Забрать кэшбэк';
                profileClaimBtn.onclick = null;
            }
        }
    }
    if (bonusDot) {
        const questReady = dailyWagered >= dailyQuestTarget && !dailyQuestClaimed;
        bonusDot.style.display = (canClaim || questReady || canWheel) ? 'block' : 'none';
    }
    updateLobbyCashbackCard();
    updateBonusBannerCards();
}

/* ===== КОЛЕСО ФОРТУНЫ ===== */
let wheelSpinning = false;
let wheelRotation = 0;
const WHEEL_SECTORS = [
    { index: 0, label: '+2 ⭐', color: '#05C476', value: 2, type: 'stars' },
    { index: 1, label: '+5 ⭐', color: '#05C476', value: 5, type: 'stars' },
    { index: 2, label: '+10 ⭐', color: '#05C476', value: 10, type: 'stars' },
    { index: 3, label: '+15 ⭐', color: '#05C476', value: 15, type: 'stars' },
    { index: 4, label: '+25 ⭐', color: '#F59E0B', value: 25, type: 'stars' },
    { index: 5, label: '+50 ⭐', color: '#F59E0B', value: 50, type: 'stars' },
    { index: 6, label: '+15% деп', color: '#F59E0B', value: 15, type: 'deposit_pct' },
    { index: 7, label: '+25% деп', color: '#F59E0B', value: 25, type: 'deposit_pct' }
];

function updateWheelUI() {
    const btn = document.getElementById('wheelSpinBtn');
    const timer = document.getElementById('wheelTimer');
    const hubTimer = document.getElementById('hubWheelTimer');
    const hubBtn = document.getElementById('hubWheelBtn');
    const now = Date.now();
    const diff = Math.max(0, Number(nextWheelAt || 0) - now);
    const adminBypass = isAdminUser === true;
    const ready = adminBypass || diff <= 0 || canWheel === true;
    if (btn) {
        btn.disabled = wheelSpinning || !ready;
        if (adminBypass) btn.textContent = 'Крутить (админ)';
        else if (!ready) btn.textContent = 'Крутить можно раз в 24 часа';
        else btn.textContent = 'Крутить';
    }
    if (hubBtn) {
        hubBtn.disabled = wheelSpinning || !ready;
        if (adminBypass) hubBtn.textContent = 'Крутить (админ)';
        else if (!ready) hubBtn.textContent = 'Таймер';
        else hubBtn.textContent = 'Крутить';
    }
    if (timer) {
        if (adminBypass) timer.textContent = 'Режим админа: без лимита';
        else if (ready) timer.textContent = 'Крутить можно сейчас';
        else timer.textContent = `Через ${formatCashbackClock(diff)}`;
    }
    if (hubTimer) {
        if (adminBypass) { hubTimer.textContent = 'Режим админа: без лимита'; hubTimer.style.display = 'none'; }
        else if (ready) { hubTimer.textContent = 'Крутить можно сейчас'; hubTimer.style.display = 'none'; }
        else { hubTimer.textContent = `Через ${formatCashbackClock(diff)}`; hubTimer.style.display = 'block'; }
    }
    const resultEl = document.getElementById('wheelResult');
    if (resultEl) resultEl.textContent = '';
}

function openBonusWheel() {
    const modal = document.getElementById('bonusWheelModal');
    if (!modal) return;
    modal.classList.add('open');
    updateWheelUI();
}

function closeBonusWheel() {
    const modal = document.getElementById('bonusWheelModal');
    if (!modal) return;
    modal.classList.remove('open');
}

async function spinWheel() {
    if (wheelSpinning) return;
    wheelSpinning = true;
    updateWheelUI();
    const res = await api('/api/bonus/wheel');
    if (!res.ok) {
        showAppToast(res.error || 'Колесо пока недоступно');
        hapticNotify('error');
        wheelSpinning = false;
        updateWheelUI();
        return;
    }
    const sectorIndex = res.sectorIndex;
    const sector = WHEEL_SECTORS[sectorIndex];
    // целевой угол: сектор под верхнюю стрелку (0: +2? … 7: +25% деп, по 45° по часовой от 12 часов)
    let offsetInSector;
    if (sectorIndex === 4) {
        offsetInSector = Math.random() < 0.75
            ? 39 + Math.random() * 3.5
            : 12 + Math.random() * 21;
    } else if (sectorIndex === 6) {
        offsetInSector = Math.random() < 0.75
            ? 2.5 + Math.random() * 3.5
            : 12 + Math.random() * 21;
    } else {
        offsetInSector = 10 + Math.random() * 25;
    }
    const startDeg = wheelRotation;
    const desiredMod = ((360 - (sectorIndex * 45 + offsetInSector)) % 360 + 360) % 360;
    const currentMod = ((startDeg % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const targetDeg = startDeg + 5 * 360 + delta;
    const duration = 4800;
    const ease = (t) => t < 1 ? 1 - Math.pow(1 - t, 4) : 1;
    const wheelImgEl = document.getElementById('wheelImg');
    const wheelPtrEl = document.getElementById('wheelPointer');
    let lastBoundary = null;
    let rafId = null;
    function frame(nowTs) {
        const t = Math.min(1, (nowTs - startTime) / duration);
        const eased = ease(t);
        const currentDeg = startDeg + (targetDeg - startDeg) * eased;
        wheelRotation = currentDeg % 360;
        if (wheelImgEl) wheelImgEl.style.transform = `rotate(${wheelRotation}deg)`;
        // отслеживаем пересечение границ секторов под стрелкой
        const boundary = Math.floor(currentDeg / 45);
        if (lastBoundary !== null && boundary !== lastBoundary) {
            if (wheelPtrEl) {
                wheelPtrEl.style.transform = 'translateX(-50%) rotate(-24deg)';
                setTimeout(() => { if (wheelPtrEl) wheelPtrEl.style.transform = 'translateX(-50%) rotate(0deg)'; }, 70);
            }
            haptic('light');
            if (soundOn) tone(950, 0.025, 'triangle', 0.03);
        }
        lastBoundary = boundary;
        if (t < 1) {
            rafId = requestAnimationFrame(frame);
        } else {
            wheelRotation = targetDeg % 360;
            if (wheelImgEl) wheelImgEl.style.transform = `rotate(${wheelRotation}deg)`;
            wheelSpinning = false;
            updateWheelUI();
            if (res.balance !== undefined) { applyServerBalance(res.balance, true); updateFirstDepositUI(); }
            applyBonusServerState(res);
            if (res.pendingDepositPromoPct !== undefined) pendingDepositPromoPct = Number(res.pendingDepositPromoPct) || 0;
            if (res.pendingDepositPromoCode !== undefined) pendingDepositPromoCode = String(res.pendingDepositPromoCode || '');
            updateFirstDepositUI();
            const prizeText = sector.type === 'stars'
                ? `Вы выиграли ${sector.label}!`
                : `Вы выиграли ${sector.label}!`;
            const resultEl = document.getElementById('wheelResult');
            if (resultEl) resultEl.innerHTML = withGoldStars(prizeText);
            showAppToast(prizeText);
            sfxWin();
            hapticNotify('success');
            nextWheelAt = res.nextWheelAt;
            canWheel = false;
            updateWheelUI();
            updateCashbackTimer();
        }
    }
    const startTime = performance.now();
    requestAnimationFrame(frame);
}

const wheelImgEl = document.getElementById('wheelImg');
const wheelSpinBtnEl = document.getElementById('wheelSpinBtn');
if (wheelSpinBtnEl) wheelSpinBtnEl.addEventListener('click', spinWheel);
if (wheelImgEl) wheelImgEl.addEventListener('click', () => { openBonusWheel(); });

// Секундный таймер с паузой при сворачивании вкладки.
let cashbackTickerId = null;
function startCashbackTicker() {
    updateCashbackTimer();
    updateWheelUI();
    if (cashbackTickerId !== null) return;
    cashbackTickerId = setInterval(() => {
        if (document.hidden) return;
        updateCashbackTimer();
        updateWheelUI();
    }, 60000);
}
function stopCashbackTicker() {
    if (cashbackTickerId === null) return;
    clearInterval(cashbackTickerId);
    cashbackTickerId = null;
}
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        stopCashbackTicker(); // ставим таймер на паузу
    } else {
        updateCashbackTimer(); // сразу пересчитываем оставшееся время
        startCashbackTicker();
    }
});
if (!document.hidden) startCashbackTicker();

/* ===== СТРИК ВХОДА (7 ДНЕЙ) / ГОНКА ДНЯ / ПОДПИСКА ===== */
function getStreakRewardsSafe() {
    const defaults = [1, 1, 2, 3, 4, 5, 10];
    const src = Array.isArray(streakRewards) ? streakRewards : [];
    return defaults.map((def, i) => Number(src[i] ?? def) || 0);
}
function getStreakProgress() {
    const activeCount = Math.max(0, Math.min(7, Number(streakCount) || 0));
    const doneCount = streakClaimedToday ? activeCount : (activeCount % 7);
    const curDay = streakClaimedToday ? 0 : (doneCount + 1);
    return { activeCount, doneCount, curDay };
}
function updateLobbyStreakWidget() {
    const el = document.getElementById('lobbyStreakSub');
    if (!el) return;
    const rewards = getStreakRewardsSafe();
    const { activeCount, doneCount, curDay } = getStreakProgress();
    if (streakClaimedToday) {
        el.textContent = activeCount >= 7
            ? `Стрик ${activeCount} дн. • завтра новый круг`
            : `Сегодня получено • стрик ${activeCount} дн.`;
    } else {
        const reward = rewards[curDay - 1] || 0;
        el.innerHTML = withGoldStars(`День ${curDay} из 7 • награда ${formatStars(reward)} ⭐`);
    }
}
function renderStreakModal() {
    const grid = document.getElementById('streakGrid');
    const btn = document.getElementById('claimStreakBtn');
    const desc = document.getElementById('streakDesc');
    const rewards = getStreakRewardsSafe();
    const { activeCount, doneCount, curDay } = getStreakProgress();
    if (grid) {
        grid.innerHTML = rewards.map((reward, i) => {
            const day = i + 1;
            const cls = ['streak-day'];
            if (day <= doneCount) cls.push('done');
            if (day === curDay) cls.push('cur');
            return `<div class="${cls.join(' ')}"><span>День ${day}</span><b>${formatStars(reward)} <img src="goldstar.webp" alt="⭐"></b></div>`;
        }).join('');
    }
    if (desc) {
        desc.textContent = streakClaimedToday
            ? `Стрик: ${activeCount} дн. подряд. Возвращайся завтра за следующей наградой!`
            : `Сегодня день ${curDay} из 7. Забери награду и продли стрик!`;
    }
    const lockHint = document.getElementById('streakLockHint');
    if (lockHint) {
        lockHint.style.display = streakLockUntilDay7 ? 'block' : 'none';
        lockHint.innerHTML = withGoldStars(streakLockUntilDay7
            ? 'Вывод бонусных звёзд откроется после получения награды 7-го дня стрика (или после пополнения от 100 ⭐).'
            : '');
    }
    if (btn) {
        if (streakClaimedToday) {
            btn.disabled = true;
            btn.textContent = 'Сегодня уже получено';
        } else {
            const reward = rewards[curDay - 1] || 0;
            btn.disabled = false;
            btn.innerHTML = withGoldStars(`Забрать +${formatStars(reward)} ⭐`);
        }
    }
}
function openStreakModal() {
    closeModals();
    renderStreakModal();
    document.getElementById('streakModal')?.classList.add('open');
}
window.openStreakModal = openStreakModal;

async function claimStreakReward() {
    const btn = document.getElementById('claimStreakBtn');
    if (!btn || btn.disabled || streakClaimedToday) return;
    btn.disabled = true;
    btn.textContent = 'Запрос...';
    try {
        const res = await api('/api/bonus/streak');
        if (res && res.ok) {
            streakCount = Number(res.streakCount ?? res.day ?? streakCount) || 0;
            streakClaimedToday = true;
            if (res.streakLockUntilDay7 !== undefined) streakLockUntilDay7 = !!res.streakLockUntilDay7;
            if (Array.isArray(res.streakRewards) && res.streakRewards.length) {
                streakRewards = res.streakRewards.map(v => Number(v) || 0);
            }
            if (res.balance !== undefined) applyServerBalance(res.balance, true);
            if (res.requiredWager !== undefined) userRequiredWager = Number(res.requiredWager) || userRequiredWager;
            applyBonusServerState(res);
            const reward = Number(res.reward) || 0;
            renderStreakModal();
            updateLobbyStreakWidget();
            showAppToast(`Награда за вход +${formatStars(reward)} ⭐ получена!`);
            hapticNotify('success');
            sfxWin();
            return;
        }
        if (res && res.needSub) {
            // #subRequiredModal уже открыта внутри api()
            renderStreakModal();
            return;
        }
        showAppToast(res?.error || 'Не удалось получить награду');
        hapticNotify('error');
    } catch (e) {
        showAppToast('Ошибка соединения');
    } finally {
        renderStreakModal();
        updateLobbyStreakWidget();
    }
}
document.getElementById('claimStreakBtn')?.addEventListener('click', claimStreakReward);

function openChannelLink() {
    let url = String(channelUrl || '').trim();
    if (!url) {
        showAppToast('Ссылка на канал не настроена');
        return;
    }
    if (url.startsWith('@')) url = `https://t.me/${url.slice(1)}`;
    else if (!/^https?:\/\//i.test(url)) url = `https://${url.replace(/^\/+/, '')}`;
    try {
        if (tg?.openTelegramLink) {
            tg.openTelegramLink(url);
            return;
        }
    } catch (e) {}
    try { window.open(url, '_blank'); } catch (e) {}
}
document.getElementById('subOpenChannelBtn')?.addEventListener('click', openChannelLink);

function syncLeaderboardTabs() {
    const isRace = leaderboardTab === 'race';
    document.getElementById('lbTabRace')?.classList.toggle('active', isRace);
    document.getElementById('lbTabRefs')?.classList.toggle('active', !isRace);
    const titleEl = document.getElementById('lbModalTitle');
    if (titleEl) titleEl.textContent = isRace ? 'Гонка дня' : 'Топ рефоводов';
    const noteEl = document.getElementById('lbNote');
    if (noteEl) {
        noteEl.innerHTML = withGoldStars(isRace
            ? 'Топ-5 игроков по обороту за сегодня делят призовой фонд 100 ⭐'
            : 'Топ-10 рефоводов по доходу с друзей за этот месяц');
    }
}
function renderLeaderboardBanner() {
    const banner = document.getElementById('lbMyRankBanner');
    if (!banner) return;
    if (leaderboardTab === 'race') {
        const myWager = Number(leaderboardData?.myDailyWager) || 0;
        const prizes = Array.isArray(leaderboardData?.prizes) && leaderboardData.prizes.length
            ? leaderboardData.prizes
            : [45, 25, 15, 10, 5];
        const fund = prizes.reduce((sum, p) => sum + (Number(p) || 0), 0);
        banner.innerHTML = `Ваш оборот сегодня: <b>${formatStars(myWager)}</b> <img class="inline-star" src="goldstar.webp" alt="⭐"><br>Призовой фонд: <b>${formatStars(fund)}</b> <img class="inline-star" src="goldstar.webp" alt="⭐">`;
    } else {
        const monthEarned = Number(leaderboardData?.myRefMonthEarned ?? refMonthEarned) || 0;
        banner.innerHTML = `Ваши друзья: <b>${formatStars(refCount)}</b><br>За месяц: <b>${formatStars(monthEarned)}</b> <img class="inline-star" src="goldstar.webp" alt="⭐">`;
    }
}
function renderLeaderboard() {
    const list = document.getElementById('lbList');
    if (!list) return;
    renderLeaderboardBanner();
    const isRace = leaderboardTab === 'race';
    const rows = isRace
        ? (Array.isArray(leaderboardData?.dailyTop) ? leaderboardData.dailyTop : [])
        : (Array.isArray(leaderboardData?.refTop) ? leaderboardData.refTop : []);
    if (!rows.length) {
        list.innerHTML = `<div class="ref-list-empty">${isRace ? 'Сегодня ещё нет ставок — стань первым!' : 'Пока нет рефоводов — приглашай друзей!'}</div>`;
        return;
    }
    list.innerHTML = rows.map((it, idx) => {
        const place = Number(it?.place) || (idx + 1);
        const pClass = place >= 1 && place <= 3 ? ` p${place}` : '';
        const name = it?.name || (it?.username ? `@${it.username}` : (it?.firstName || 'Игрок'));
        const value = isRace
            ? Number(it?.wager ?? it?.dailyWagered ?? 0)
            : Number(it?.refMonthEarned ?? it?.earned ?? 0);
        const subText = isRace
            ? (Number(it?.prize) > 0 ? `Приз: ${formatStars(it.prize)} ⭐` : 'Участвует в гонке')
            : `Друзей: ${Number(it?.refCount) || 0}`;
        return `<div class="lb-row${pClass}">
            <div class="lb-place">${place}</div>
            <div class="lb-info">
                <div class="lb-name">${escapeHtml(String(name))}</div>
                <div class="lb-sub">${withGoldStars(subText)}</div>
            </div>
            <div class="lb-val">${formatStars(value)} <img src="goldstar.webp" alt="⭐"></div>
        </div>`;
    }).join('');
}
async function loadLeaderboardData() {
    const seq = ++leaderboardReqSeq;
    const list = document.getElementById('lbList');
    if (list) list.innerHTML = '<div class="ref-list-empty">Загрузка...</div>';
    try {
        const res = await api('/api/leaderboard');
        if (seq !== leaderboardReqSeq) return;
        if (!res || !res.ok) {
            leaderboardData = null;
            renderLeaderboardBanner();
            if (list) list.innerHTML = `<div class="ref-list-empty">${escapeHtml(res?.error || 'Не удалось загрузить таблицу')}</div>`;
            return;
        }
        leaderboardData = res;
        renderLeaderboard();
    } catch (e) {
        if (seq !== leaderboardReqSeq) return;
        if (list) list.innerHTML = '<div class="ref-list-empty">Ошибка сети</div>';
    }
}
function openLeaderboardModal() {
    closeModals();
    leaderboardTab = 'race';
    leaderboardData = null;
    syncLeaderboardTabs();
    document.getElementById('leaderboardModal')?.classList.add('open');
    loadLeaderboardData();
}
async function switchLeaderboardTab(tab) {
    leaderboardTab = tab === 'refs' ? 'refs' : 'race';
    syncLeaderboardTabs();
    await loadLeaderboardData();
}
window.openLeaderboardModal = openLeaderboardModal;
window.switchLeaderboardTab = switchLeaderboardTab;

document.getElementById('admOverviewPayoutRaceBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('admOverviewPayoutRaceBtn');
    if (!btn || btn.disabled) return;
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Выплата...';
    try {
        const res = await api('/api/admin/payout-race', {}, 20000);
        if (res && res.ok) {
            const paid = Array.isArray(res.paid) ? res.paid : (Array.isArray(res.winners) ? res.winners : []);
            const total = Number(res.totalPaid) || paid.reduce((sum, p) => sum + (Number(p?.prize) || 0), 0);
            showAppToast(paid.length
                ? `Выплачено ${paid.length} игрокам: ${formatStars(total)} ⭐`
                : 'Вчерашняя гонка без победителей');
            hapticNotify('success');
        } else {
            hapticNotify('error');
            showAppToast(res?.error || 'Не удалось выплатить призы');
        }
    } catch (e) {
        showAppToast('Ошибка сети');
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
    }
});

document.getElementById('admOverviewCasesPoolBtn')?.addEventListener('click', async () => {
    const input = document.getElementById('admOverviewCasesPoolInput');
    const status = document.getElementById('admOverviewCasesPoolStatus');
    const btn = document.getElementById('admOverviewCasesPoolBtn');
    if (!input) return;
    const val = Number(input.value);
    if (!Number.isFinite(val)) { if (status) status.textContent = 'Укажите число'; return; }
    if (btn) btn.disabled = true;
    if (status) status.textContent = 'Сохраняю…';
    try {
        const res = await api('/api/admin/cases-bank', { setPool: val }, 20000);
        if (res && res.ok && res.casesBank) {
            const b = res.casesBank;
            const poolEl = document.getElementById('admOverviewCasesPool');
            if (poolEl) poolEl.innerHTML = `${formatStars(Number(b.pool) || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
            if (status) status.innerHTML = withGoldStars(`Резерв установлен: ${formatStars(Number(b.pool) || 0)} ⭐`);
            input.value = '';
            setTimeout(() => { if (status) status.textContent = ''; }, 2500);
            hapticNotify('success');
        } else {
            if (status) status.textContent = res?.error || 'Не удалось установить резерв';
            hapticNotify('error');
        }
    } catch (e) {
        if (status) status.textContent = 'Ошибка сети';
        hapticNotify('error');
    } finally {
        if (btn) btn.disabled = false;
    }
});

function updateCashbackBtn() {
    const btn = document.getElementById('claimCashbackBtn');
    const amountEl = document.getElementById('cashbackAmount');
    const timerEl = document.getElementById('cashbackTimer');
    if (!btn) return;
    const amount = Number(cashbackAmountAvail) || 0;
    const now = Date.now();
    const canClaim = (canCashback === true || now >= Number(nextCashbackAt || 0)) && amount > 0;
    if (amountEl) amountEl.textContent = formatStars(amount);
    btn.style.opacity = canClaim ? '1' : '0.5';
    if (canClaim) {
        btn.disabled = false;
        btn.classList.remove('inactive');
        btn.classList.add('active');
        btn.textContent = 'Забрать кэшбэк';
        btn.onclick = claimCashback;
        if (timerEl) timerEl.textContent = 'Доступно сейчас';
    } else {
        btn.disabled = true;
        btn.classList.remove('active');
        btn.classList.add('inactive');
        const remaining = Math.max(0, Number(nextCashbackAt || 0) - now);
        btn.textContent = 'Забрать кэшбэк';
        btn.onclick = null;
        if (timerEl) timerEl.textContent = (remaining > 0 && !canCashback)
            ? `Через ${formatCashbackClock(remaining)}`
            : 'Пока нет начислений';
    }
}

function getDepositBonusPct() {
    const basePct = Math.max(firstDepositBonusAvailable ? FIRST_DEPOSIT_BONUS_PCT : 0, Number(pendingDepositPromoPct) || 0);
    return Math.max(basePct, Number(happyHourPct) || 0);
}

function updateFirstDepositPreview() {
    const preview = document.getElementById('firstDepPreview');
    const input = document.getElementById('customDepositInput');
    if (!preview) return;
    // Точная копия расчёта из worker.js (successful_payment):
    // 1-й и 2-й+ депозит: применяется только один наибольший бонус — промо/стартовый или Счастливый час.
    const promoPct = Math.max(0, Number(pendingDepositPromoPct) || 0);
    const basePct = firstDepositBonusAvailable ? Math.max(FIRST_DEPOSIT_BONUS_PCT, promoPct) : promoPct;
    const hhPct = Math.max(0, Number(happyHourPct) || 0);
    let effectivePct, effectiveHhPct;
    if (hhPct > basePct) {
        effectiveHhPct = hhPct;
        effectivePct = 0;
    } else {
        effectiveHhPct = 0;
        effectivePct = basePct;
    }
    if (!input || (effectivePct <= 0 && effectiveHhPct <= 0)) {
        preview.style.display = 'none';
        return;
    }
    const amount = Math.floor(Number(input.value) || 0);
    if (amount >= 10 && amount <= 500) {
        const starsWithHappyHour = +(amount + amount * (effectiveHhPct / 100)).toFixed(2);
        const bonus = +(amount * (effectivePct / 100)).toFixed(2);
        const total = +(starsWithHappyHour + bonus).toFixed(2);
        const parts = [];
        if (effectiveHhPct > 0) parts.push(`+${formatStars(+(starsWithHappyHour - amount).toFixed(2))} ⭐ счастливый час ${effectiveHhPct}%`);
        if (effectivePct > 0) parts.push(`+${formatStars(bonus)} ⭐ бонус ${effectivePct}%`);
        const details = parts.length ? ` (${parts.join(', ')})` : '';
        preview.innerHTML = withGoldStars(`Оплата ${formatStars(amount)} ⭐ → получите ${formatStars(total)} ⭐${details}`);
        preview.style.display = 'block';
    } else {
        preview.style.display = 'none';
    }
}

function updateFirstDepositUI() {
    ['firstDepBannerPct', 'bonusFirstDepPctTitle', 'bonusFirstDepPctBtn'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(FIRST_DEPOSIT_BONUS_PCT);
    });
    const banner = document.getElementById('firstDepBanner');
    const card = document.getElementById('bonusFirstDepCard');
    const promoBanner = document.getElementById('depositPromoBanner');
    const hubPromoStatus = document.getElementById('hubPromoStatus');
    const bonusPromoActiveBanner = document.getElementById('bonusPromoActiveBanner');

    if (banner) banner.style.display = firstDepositBonusAvailable ? 'block' : 'none';
    if (card) card.style.display = firstDepositBonusAvailable ? 'flex' : 'none';
    const firstDepDesc = card?.querySelector('.bonus-rp-desc');
    if (firstDepDesc) {
        firstDepDesc.innerHTML = firstDepositBonusAvailable
            ? 'Пополни от 100 <img class="inline-star" src="goldstar.webp" alt="⭐"> и забери бонус'
            : 'Бонус доступен при первом пополнении от 100 <img class="inline-star" src="goldstar.webp" alt="⭐">';
    }

    if (promoBanner) {
        if (pendingDepositPromoPct > 0) {
            promoBanner.innerHTML = `Промокод <b style="color:#fff;">${escapeHtml(pendingDepositPromoCode)}</b>: <b style="color:#3ee27a;">+${pendingDepositPromoPct}%</b> к этому пополнению`;
            promoBanner.style.display = 'block';
        } else {
            promoBanner.style.display = 'none';
            promoBanner.innerHTML = '';
        }
    }

    if (hubPromoStatus) {
        if (pendingDepositPromoPct > 0) {
            hubPromoStatus.textContent = `+${pendingDepositPromoPct}% к депозиту`;
            hubPromoStatus.style.color = '#3ee27a';
        } else {
            hubPromoStatus.textContent = 'Ввести код';
            hubPromoStatus.style.color = '#8b95a7';
        }
    }

    if (bonusPromoActiveBanner) {
        if (pendingDepositPromoPct > 0) {
            bonusPromoActiveBanner.innerHTML = `Активен промокод <b style="color:#fff;">${escapeHtml(pendingDepositPromoCode)}</b>: <b style="color:#3ee27a;">+${pendingDepositPromoPct}%</b> к следующему пополнению <button class="fin-inline-btn" style="width:auto; margin-top:0; margin-left:8px; padding:0 10px; font-size:11px;" onclick="closeBonusModals(); openCashierTab('deposit')">Пополнить ></button>`;
            bonusPromoActiveBanner.style.display = 'block';
        } else {
            bonusPromoActiveBanner.style.display = 'none';
            bonusPromoActiveBanner.innerHTML = '';
        }
    }
    updateFirstDepositPreview();
    updateLobbyUI();
}

function updateNavLocksUI() {
    const navMap = {
        cashier: [document.getElementById('navShopBtn')],
        home: [document.getElementById('navGameBtn')],
        bonuses: [document.getElementById('navBonusBtn'), document.getElementById('navWheelBtn')],
        profile: [document.getElementById('menuBtn')]
    };
    Object.entries(navMap).forEach(([key, btns]) => {
        btns.forEach(btn => {
            if (!btn) return;
            const locked = navLocks[key] === true;
            if (locked) {
                btn.classList.add('nav-locked');
                btn.style.opacity = '0.5';
                btn.style.pointerEvents = 'none';
                // Add lock badge if not present
                if (!btn.querySelector('.nav-lock-badge')) {
                    const badge = document.createElement('span');
                    badge.className = 'nav-lock-badge';
                    badge.style.cssText = 'position:absolute; top:-4px; right:-4px; width:16px; height:16px; border-radius:50%; background:#ff6b6b; color:#fff; font-size:9px; display:flex; align-items:center; justify-content:center; border:2px solid #070C0A; z-index:10;';
                    badge.textContent = '🔒';
                    btn.style.position = 'relative';
                    btn.appendChild(badge);
                }
            } else {
                btn.classList.remove('nav-locked');
                btn.style.opacity = '';
                btn.style.pointerEvents = '';
                const badge = btn.querySelector('.nav-lock-badge');
                if (badge) badge.remove();
            }
        });
    });
    // Also handle header balance click (cashier) and top-up button
    const hdrBalance = document.querySelector('.hdr-balance');
    const topupBtn = document.querySelector('.topup-pill-btn');
    if (navLocks.cashier) {
        if (hdrBalance) { hdrBalance.style.opacity = '0.5'; hdrBalance.style.pointerEvents = 'none'; }
        if (topupBtn) { topupBtn.style.opacity = '0.5'; topupBtn.style.pointerEvents = 'none'; }
    } else {
        if (hdrBalance) { hdrBalance.style.opacity = ''; hdrBalance.style.pointerEvents = ''; }
        if (topupBtn) { topupBtn.style.opacity = ''; topupBtn.style.pointerEvents = ''; }
    }
}

function checkNavLock(section) {
    if (navLocks[section]) {
        showAppToast('Раздел временно закрыт');
        return false;
    }
    return true;
}

function updateDailyQuestUI() {
    const title = document.getElementById('dailyQuestTitle');
    const desc = document.getElementById('dailyQuestDesc');
    const fill = document.getElementById('dailyQuestFill');
    const progressText = document.getElementById('dailyQuestProgressText');
    const btn = document.getElementById('claimDailyQuestBtn');
    const hubStatus = document.getElementById('hubQuestStatus');
    const bonusDot = document.getElementById('bonusNavDot');
    const ready = dailyWagered >= dailyQuestTarget && !dailyQuestClaimed;
    if (title) title.innerHTML = `Ежедневный квест (+${formatStars(dailyQuestReward)} <img class="inline-star" src="goldstar.webp" alt="⭐">)`;
    if (desc) desc.innerHTML = withGoldStars(`Вам необходимо совершить ставок на ${formatStars(dailyQuestTarget)} ⭐ для получения бонуса`);
    if (progressText) progressText.innerHTML = withGoldStars(`${formatStars(dailyWagered)} / ${formatStars(dailyQuestTarget)} ⭐`);
    if (fill) fill.style.transform = `scaleX(${Math.max(0, Math.min(1, dailyQuestTarget > 0 ? dailyWagered / dailyQuestTarget : 0)).toFixed(3)})`;
    if (!btn) return;
    btn.disabled = false;
    btn.style.opacity = '1';
    if (dailyQuestClaimed) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.textContent = 'Получено сегодня';
    } else if (dailyWagered < dailyQuestTarget) {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.innerHTML = `Забрать +${formatStars(dailyQuestReward)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
    } else {
        btn.innerHTML = `Забрать +${formatStars(dailyQuestReward)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
    }
    if (hubStatus) {
        if (dailyQuestClaimed) {
            hubStatus.textContent = 'Получено';
            hubStatus.style.color = '#8b95a7';
        } else if (ready) {
            hubStatus.innerHTML = `Забрать +${formatStars(dailyQuestReward)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
            hubStatus.style.color = '#3ee27a';
        } else {
            hubStatus.innerHTML = `${formatStars(dailyWagered)} / ${formatStars(dailyQuestTarget)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
            hubStatus.style.color = '#8b95a7';
        }
    }
    if (bonusDot) {
        const cashbackReady = (canCashback === true || nextCashbackAt <= Date.now()) && cashbackAmountAvail > 0;
        bonusDot.style.display = (ready || cashbackReady) ? 'block' : 'none';
    }
    updateLobbyUI();
    updateBonusBannerCards();
}

function updateBonusBannerCards() {
    const cbBtn = document.getElementById('hubCashbackBannerBtn');
    const cbTimer = document.getElementById('hubCashbackTimer');
    if (cbBtn) {
        const canCb = (canCashback === true || nextCashbackAt <= Date.now()) && cashbackAmountAvail > 0;
        if (canCb) {
            cbBtn.innerHTML = withGoldStars(`Забрать +${formatStars(cashbackAmountAvail)} ⭐`);
            cbBtn.disabled = false; cbBtn.style.opacity = '1'; cbBtn.onclick = (e) => { e.stopPropagation(); claimCashback(); };
            if (cbTimer) cbTimer.style.display = 'none';
        } else {
            const diff = Math.max(0, Number(nextCashbackAt || 0) - Date.now());
            if (diff > 0 && !canCashback) {
                cbBtn.textContent = 'Недоступно';
                cbBtn.disabled = true; cbBtn.style.opacity = '0.85'; cbBtn.onclick = null;
                if (cbTimer) {
                    cbTimer.textContent = `Через ${formatCashbackClock(diff)}`;
                    cbTimer.style.display = 'block';
                }
            } else {
                cbBtn.innerHTML = withGoldStars('Доступен ⭐');
                cbBtn.disabled = true; cbBtn.style.opacity = '0.6'; cbBtn.onclick = null;
                if (cbTimer) cbTimer.style.display = 'none';
            }
        }
    }
    const qBtn = document.getElementById('hubQuestBannerBtn');
    if (qBtn) {
        if (dailyQuestClaimed) { qBtn.textContent = 'Получено'; qBtn.disabled = true; qBtn.style.opacity='0.5'; qBtn.onclick = null; }
        else { qBtn.textContent = 'Открыть'; qBtn.disabled=false; qBtn.style.opacity='1'; qBtn.onclick = (e) => { e.stopPropagation(); openQuestBanner(); }; }
    }
    const rBtn = document.getElementById('hubRefBannerBtn');
    if (rBtn) rBtn.textContent = `Друзья (${refCount})`;
}

function openCashbackBanner() { openBonusesHub(); document.getElementById('bonusCashbackModal')?.classList.add('open'); }
function openQuestBanner() { openBonusesHub(); document.getElementById('bonusQuestModal')?.classList.add('open'); }
function openPromoBanner() { openBonusesHub(); document.getElementById('bonusPromoModal')?.classList.add('open'); }
function openRefBanner() { openBonusesHub(); document.getElementById('bonusRefModal')?.classList.add('open'); updateReferralCard(); renderRefList(); }
function highlightReferralFrame(el) {
    if (!el) return;
    el.classList.remove('ref-highlight', 'ref-scroll-highlight');
    void el.offsetWidth;
    el.classList.add(el.id === 'bonusRefCard' ? 'ref-highlight' : 'ref-scroll-highlight');
    clearTimeout(el._refHighlightTimer);
    el._refHighlightTimer = setTimeout(() => {
        el.classList.remove('ref-highlight', 'ref-scroll-highlight');
    }, 1700);
}
function openRefBonusFromCard() {
    const card = document.getElementById('bonusRefCard');
    const modal = document.getElementById('bonusRefModal');
    if (card) highlightReferralFrame(card);
    if (modal) {
        openRefBanner();
        return;
    }
    // Фолбэк, если модальное окно рефералки отсутствует: плавно ведём к блоку «Друзья (5%)».
    let target = null;
    document.querySelectorAll('h1, h2, h3, .rc-title, .bonus-rp-detail-title').forEach((el) => {
        if (!target && /Друзья\s*\(5%\)/i.test((el.textContent || '').trim())) {
            target = el.closest('.rp-card, .rc-sheet, section') || el;
        }
    });
    target = target || card;
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    highlightReferralFrame(target);
}

/* ===== Lobby UI ===== */
function showAppToast(text) {
    const el = document.getElementById('appToast');
    if (!el) return;
    el.innerHTML = withGoldStars(text);
    el.classList.add('show');
    clearTimeout(appToastTimer);
    appToastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
function isSuppressedError(errText) {
    const e = String(errText || '');
    return e.includes('Слишком быстро') || e.includes('Конфликт запроса');
}

function updateLobbyCashbackCard() {
    const status = document.getElementById('lobbyCashbackStatus');
    if (!status) return;
    const diff = Number(nextCashbackAt || 0) - Date.now();
    if (diff > 0 && canCashback !== true) {
        status.textContent = `Через ${formatCashbackClock(diff)}`;
        status.style.color = '#8b95a7';
    } else if (cashbackAmountAvail > 0) {
        status.innerHTML = `Доступно: +${formatStars(cashbackAmountAvail)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
        status.style.color = '#3ee27a';
    } else {
        status.innerHTML = `Доступно: 0 <img class="inline-star" src="goldstar.webp" alt="⭐">`;
        status.style.color = '#8b95a7';
    }
}

function renderLobbyWins() {
    const box = document.getElementById('lobbyWinsList');
    if (!box) return;
    const items = recentWinsList.filter(it => it && Number(it.win) >= 70).slice(0, 5);
    if (!items.length) {
        box.innerHTML = '<div class="lobby-wins-empty">Пока нет заносов — стань первым 🔥</div>';
        return;
    }
    box.innerHTML = items.map((it) => {
        const rawName = it.username ? String(it.username) : (it.firstName || (it.userId ? `Игрок ${it.userId}` : 'Игрок'));
        const name = it.username && !rawName.startsWith('@') ? `@${rawName}` : rawName;
        const initial = (rawName.replace(/^@+/, '') || 'И')[0].toUpperCase();
        const isHighMult = Number.isFinite(it.mult) && it.mult >= 10;
        const multHtml = isHighMult ? `<span class="win-mult-badge">x${Number(it.mult).toFixed(2)}</span>` : '';
        const allowedGameViews = ['slots', 'rocket', 'pickaxe', 'fishing', 'cases', 'upgrade', 'lobby', 'tower'];
        const rawDiff = String(it.game || it.difficulty || '').toLowerCase();
        const gView = allowedGameViews.includes(rawDiff) ? rawDiff : 'lobby';
        return `<div class="lobby-win-row${isHighMult ? ' win-row-mega' : ''}" onclick="showView('${gView}')" style="cursor:pointer;">
            <span class="lobby-win-avatar">${escapeHtml(initial)}</span>
            <span class="lobby-win-info">
                <span class="lobby-win-name">${escapeHtml(name)}</span>
                <span class="lobby-win-sub">${isHighMult ? 'Мега-занос · ' : ''}Нажми, чтобы повторить →</span>
            </span>
            <span class="lobby-win-amount${isHighMult ? ' high-mult' : ''}">+${formatStars(it.win)} <img class="inline-star" src="goldstar.webp" alt="⭐"></span>
            ${multHtml}
        </div>`;
    }).join('');
}

/* ===== Lobby banner carousel state ===== */
let bannerSlideEls = [];
let bannerDotsEls = [];
let bannerActiveIdx = 0;
let bannerTimer = null;

function updateBannerVisibility() {
    const firstDep = document.getElementById('bannerSlideFirstDep');
    const hh = document.getElementById('bannerSlideHappyHour');
    const quest = document.getElementById('bannerSlideQuest');
    const ref = document.getElementById('bannerSlideRef');

    if (firstDep) firstDep.style.display = firstDepositBonusAvailable ? 'block' : 'none';
    if (hh) hh.style.display = happyHourPct > 0 ? 'block' : 'none';
    if (quest) quest.style.display = !dailyQuestClaimed ? 'block' : 'none';
    if (ref) ref.style.display = 'block';
    const wheel = document.getElementById('bannerSlideWheel');
    if (wheel) wheel.style.display = 'block';

    buildBannerSlides();
}

function buildBannerSlides() {
    const track = document.getElementById('bannerTrack');
    const dots = document.getElementById('bannerDots');
    const carousel = document.getElementById('bannerCarousel');

    if (!track || !dots) return;

    const visible = Array.from(track.querySelectorAll('.banner-slide'))
        .filter(s => s.style.display !== 'none');

    bannerSlideEls = visible;
    const visibleLen = visible.length;

    dots.innerHTML = '';
    bannerDotsEls = visible.map((_, i) => {
        const btn = document.createElement('button');
        btn.className = 'banner-dot';
        btn.type = 'button';
        btn.setAttribute('aria-label', `Слайд ${i + 1}`);
        btn.onclick = (e) => { e.stopPropagation(); bannerGoTo(i, true); };
        dots.appendChild(btn);
        return btn;
    });

    if (visibleLen === 0) {
        if (carousel) carousel.style.display = 'none';
        stopBannerTimer();
        bannerActiveIdx = 0;
        return;
    }

    if (carousel) carousel.style.display = 'block';

    if (bannerActiveIdx >= visibleLen) bannerActiveIdx = visibleLen - 1;
    if (visibleLen <= 1) {
        stopBannerTimer();
    } else {
        bannerGoTo(bannerActiveIdx, true);
    }
}

function bannerGoTo(idx, resetTimer = true) {
    if (bannerSlideEls.length === 0) return;
    idx = ((idx % bannerSlideEls.length) + bannerSlideEls.length) % bannerSlideEls.length;
    bannerActiveIdx = idx;
    const track = document.getElementById('bannerTrack');
    if (track) track.style.transform = `translateX(-${bannerActiveIdx * 100}%)`;
    bannerDotsEls.forEach((d, i) => d.classList.toggle('active', i === bannerActiveIdx));
    const prog = document.getElementById('bannerProgress');
    if (prog) {
        prog.style.transition = 'none';
        prog.style.transform = 'scaleX(0)';
        void prog.offsetWidth;
        prog.style.transition = 'transform 5s linear';
        prog.style.transform = 'scaleX(1)';
    }
    updateBannerHappyHour();
    updateBannerQuest();
    if (resetTimer) startBannerTimer();
}

function bannerNext() { bannerGoTo(bannerActiveIdx + 1); }
function startBannerTimer() {
    stopBannerTimer();
    bannerTimer = setInterval(bannerNext, 5000);
}
function stopBannerTimer() { if (bannerTimer) { clearInterval(bannerTimer); bannerTimer = null; } }

function updateBannerHappyHour() {
    const el = document.getElementById('bannerHappyHourPct');
    if (el) el.textContent = String(Number(happyHourPct || 0));
}
function updateBannerQuest() {
    const el = document.getElementById('bannerQuestProgress');
    if (el) el.textContent = formatStars(dailyWagered);
}

/* swipe support */
(function bannerSwipe() {
    const track = document.getElementById('bannerTrack');
    if (!track) return;
    let startX = 0, startTime = 0, isDown = false, hasMoved = false;
    track.addEventListener('pointerdown', (e) => {
        isDown = true; hasMoved = false; startX = e.clientX; startTime = Date.now();
        track.style.transition = 'none';
        stopBannerTimer();
    }, { passive: true });
    track.addEventListener('pointermove', (e) => {
        if (!isDown) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 8) hasMoved = true;
        track.style.transform = `translateX(${-bannerActiveIdx * 100 + dx / track.parentElement.clientWidth * 100}%)`;
    }, { passive: true });
    track.addEventListener('pointerup', (e) => {
        if (!isDown) { isDown = false; return; }
        isDown = false;
        const dx = e.clientX - startX;
        const dt = Date.now() - startTime;
        track.style.transition = '';
        if (hasMoved && (Math.abs(dx) > track.parentElement.clientWidth * 0.25 || (Math.abs(dx) > 30 && dt < 300))) {
            bannerGoTo(dx > 0 ? bannerActiveIdx - 1 : bannerActiveIdx + 1);
        } else if (!hasMoved) {
            const slide = bannerSlideEls[bannerActiveIdx];
            if (slide) {
                const btn = slide.querySelector('.banner-btn');
                if (btn) btn.click();
            }
        } else {
            bannerGoTo(bannerActiveIdx);
        }
    }, { passive: true });
    track.addEventListener('pointercancel', () => { isDown = false; hasMoved = false; track.style.transition = ''; bannerGoTo(bannerActiveIdx); });
})();

function updateLobbyUI() {
    const promoStatus = document.getElementById('lobbyPromoStatus');
    if (promoStatus) {
        if (pendingDepositPromoPct > 0) {
            promoStatus.textContent = `Активен +${pendingDepositPromoPct}%`;
            promoStatus.style.color = '#3ee27a';
        } else {
            promoStatus.textContent = 'Ввести код';
            promoStatus.style.color = '#8b95a7';
        }
    }
    updateBannerVisibility();
    updateBannerHappyHour();
    updateBannerQuest();
    updateLobbyCashbackCard();
    renderLobbyWins();
}

const balanceEl = document.getElementById('balanceVal');
const depositBalanceEl = document.getElementById('depositBalanceVal');
const topWalletBar = document.getElementById('topWalletBar');

function formatStars(n) {
    const num = Number(n) || 0;
    return Number.isInteger(num)
        ? num.toLocaleString('ru-RU')
        : (+num.toFixed(2)).toLocaleString('ru-RU');
}
let shownBalance = 0, _countRaf = 0;
const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function setBalanceText(v) {
    const f = formatStars(v);
    if (balanceEl) balanceEl.textContent = f;
    if (depositBalanceEl) depositBalanceEl.textContent = f;
    const menuBalEl = document.getElementById('menuProfileBalance');
    if (menuBalEl) menuBalEl.textContent = f;
    const rpBig = document.getElementById('rpBalanceBig');
    if (rpBig) rpBig.textContent = f;
    const cashierHeaderBal = document.getElementById('cashierHeaderBalanceVal');
    if (cashierHeaderBal) cashierHeaderBal.textContent = f;
    const shopBalEl = document.getElementById('shopBalanceVal');
    if (shopBalEl) shopBalEl.textContent = f;
    // Баланс в футере «Рыбалки» (плитка BALANCE) обновляется синхронно с верхним балансом
    const fkBalEl = document.getElementById('fkBalanceVal');
    if (fkBalEl) { fkBalEl.textContent = f; fkFitBalance(); }
}
function updateBalanceUI(newBal, animate = false) {
    const prev = shownBalance;
    balance = Number(newBal) || 0;
    cancelAnimationFrame(_countRaf);
    if (animate && topWalletBar) {
        topWalletBar.classList.remove('bump');
        void topWalletBar.offsetWidth;
        topWalletBar.classList.add('bump');
    }
    if (animate && !reduceMotion && balance !== prev) {
        const t0 = performance.now(), dur = 400, target = balance;
        const intOnly = Number.isInteger(target) && Number.isInteger(prev);
        const tick = (now) => {
            const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
            if (k < 1) {
                const v = prev + (target - prev) * e;
                shownBalance = intOnly ? Math.round(v) : +v.toFixed(2);
                setBalanceText(shownBalance);
                _countRaf = requestAnimationFrame(tick);
            } else { shownBalance = target; setBalanceText(target); }
        };
        _countRaf = requestAnimationFrame(tick);
    } else { shownBalance = balance; setBalanceText(balance); }
    updateProfileStats();
}
function applyServerBalance(serverBal, animate = false) {
    const adjusted = Number(serverBal) || 0;
    updateBalanceUI(Math.max(0, adjusted), animate);
}

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null, masterGain = null;
const customAudioBuffers = {};
const customBufferLoading = {};
const customHtmlAudio = {};
const customHtmlLoading = {};

function ensureAudio() {
    if (!soundOn || !AudioCtx) return null;
    try {
        if (!audioCtx) { audioCtx = new AudioCtx(); masterGain = audioCtx.createGain(); masterGain.gain.value = 0.85; masterGain.connect(audioCtx.destination); }
        if (audioCtx.state === 'suspended') audioCtx.resume();
        return audioCtx;
    } catch (e) { return null; }
}
function preloadCustomSound(key) {
    const src = SOUND_FILES[key];
    if (!src) return;

    if (!customHtmlLoading[key]) {
        customHtmlLoading[key] = true;
        const a = new Audio();
        a.preload = 'auto';
        a.src = src;
        a.addEventListener('error', () => { customHtmlAudio[key] = null; });
        a.addEventListener('canplaythrough', () => { customHtmlAudio[key] = a; }, { once: true });
    }

    const ctx = ensureAudio();
    if (ctx && !customAudioBuffers[key] && !customBufferLoading[key]) {
        customBufferLoading[key] = true;
        fetch(src)
            .then(r => (r.ok ? r.arrayBuffer() : Promise.reject()))
            .then(buf => ctx.decodeAudioData(buf))
            .then(decoded => { customAudioBuffers[key] = decoded; })
            .catch(() => { customBufferLoading[key] = false; });
    }
}
function playCustomSound(key, fallbackFn, vol = 0.9) {
    if (!soundOn) return;
    const ctx = ensureAudio();
    if (ctx && customAudioBuffers[key]) {
        try {
            const srcNode = ctx.createBufferSource();
            srcNode.buffer = customAudioBuffers[key];
            const g = ctx.createGain();
            g.gain.value = vol;
            srcNode.connect(g);
            g.connect(masterGain || ctx.destination);
            srcNode.start(0);
            return;
        } catch (e) {}
    }
    const htmlAudio = customHtmlAudio[key];
    if (htmlAudio) {
        try {
            htmlAudio.volume = Math.min(1, Math.max(0, vol));
            htmlAudio.currentTime = 0;
            htmlAudio.play().catch(() => fallbackFn?.());
            return;
        } catch (e) {}
    }
    preloadCustomSound(key);
    fallbackFn?.();
}
document.addEventListener('pointerdown', () => {
    ensureAudio();
    preloadCustomSound('step');
    preloadCustomSound('death');
    preloadCustomSound('win');
}, { once: true });

function tone(freq, dur = 0.1, type = 'triangle', vol = 0.06, delay = 0, slideTo = null) {
    const ctx = ensureAudio(); if (!ctx) return;
    try {
        const t = ctx.currentTime + delay, osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = type; osc.frequency.setValueAtTime(freq, t);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g); g.connect(masterGain); osc.start(t); osc.stop(t + dur + 0.03);
    } catch (e) {}
}
function sfxStart() { [392, 523, 659].forEach((f, i) => tone(f, 0.1, 'triangle', 0.055, i * 0.075)); }
function sfxStep(step) {
    playCustomSound('step', () => {
        const b = 460 + Math.min(step, 12) * 34;
        tone(b, 0.07, 'triangle', 0.055);
        tone(b * 1.5, 0.09, 'sine', 0.04, 0.05);
    }, 0.9);
}
function sfxWin() {
    playCustomSound('win', () => {
        [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.065, i * 0.085));
    }, 0.9);
}
function sfxLoss() {
    playCustomSound('death', () => {
        [330, 294, 262, 196].forEach((f, i) => tone(f, 0.17, 'sawtooth', 0.07, i * 0.105));
    }, 0.95);
}
// Безопасная обёртка над Telegram HapticFeedback (не падает вне Telegram / на старых клиентах)
let _lastHaptic = 0;
function haptic(style = 'light') {
    try {
        const now = Date.now();
        if (now - _lastHaptic < 40) return;
        _lastHaptic = now;
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(style);
    } catch (e) {}
}
function hapticNotify(type) {
    try { window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.(type); } catch (e) {}
}
document.addEventListener('pointerdown', (e) => {
    const btn = e.target.closest?.('button, [role="button"], .cr-nav-item, .q-bet, .diff-btn, .pack-btn, .bet-edge-btn, .adm-q');
    if (btn && !btn.disabled) haptic('light');
}, { passive: true });

let pendingBalanceApi = 0;
const BALANCE_MUTATING_PATH = /^\/api\/(game\/|mines\/|rocket\/|pickaxe\/|tower\/|slots\/|roulette\/|cases\/(open|sell|sell-all|withdraw)|upgrade\/|wheel50\/|fishing\/|coinflip\/|gifts\/|bonus\/|promo\/|withdraw$|admin\/give$)/;
async function api(path, payload = {}, timeoutMs = 25000) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const countsForBalance = BALANCE_MUTATING_PATH.test(path);
    if (countsForBalance) pendingBalanceApi++;
    try {
        const res = await fetch(`${API_URL}${path}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ initData: tg?.initData || '', ...payload }),
            signal: controller.signal
        });
        const data = await res.json();
        // Пробрасываем HTTP-статус (409/429 и т.п.), чтобы игры могли корректно обработать конфликт/лимит.
        if (data && typeof data === 'object') data._status = res.status;
        try { rpTrack(path, payload, data); } catch (e) {}
        if (data && data.needSub) {
            if (data.channelUrl) channelUrl = String(data.channelUrl);
            const subModal = document.getElementById('subRequiredModal');
            if (subModal) subModal.classList.add('open');
        }
        return data;
    } catch (e) {
        return { ok: false, error: 'Ошибка сети' };
    } finally {
        clearTimeout(timeout);
        if (countsForBalance) pendingBalanceApi = Math.max(0, pendingBalanceApi - 1);
    }
}
function liveEntryKey(it) {
    return it.id ? String(it.id) : `${it.userId || it.username}_${it.ts || 0}_${it.win}`;
}
function processLiveQueue() {
    if (liveShowing || !liveQueue.length) return;
    const el = document.getElementById('liveWinPill');
    if (!el) return;
    const item = liveQueue.shift();
    liveShowing = true;
    const liveName = escapeHtml(item.username);
    if (item.bet !== undefined && item.bet !== null && item.mult !== undefined && item.mult !== null) {
        el.innerHTML = `<span>🐤</span><span>${liveName}</span><span style="color:#8b95a7;"> • </span><span>${formatStars(item.bet)}→</span><span style="color:#3ee27a; font-weight:800;">+${formatStars(item.win)} <img class="inline-star" src="goldstar.webp" alt="⭐"></span><span style="color:#8b95a7; font-size:11px;">(x${Number(item.mult).toFixed(2)})</span>`;
    } else {
        el.innerHTML = `<span>🐤</span><span>${liveName}</span><span style="color:#3ee27a; font-weight:800;">+${formatStars(item.win)}</span><span><img class="inline-star" src="goldstar.webp" alt="⭐"></span>`;
    }
    el.classList.add('show');
    clearTimeout(liveHideTimer);
    liveHideTimer = setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => {
            liveShowing = false;
            processLiveQueue();
        }, 280);
    }, 4000);
}
function handleLiveWinsPayload(data) {
    if (!data) return;
    if (Array.isArray(data.topWins)) topWinsList = data.topWins;
    const rawItems = Array.isArray(data.liveWins) ? data.liveWins : (Array.isArray(data.items) ? data.items : []);
    const items = rawItems.filter(it => it && Number(it.win) >= 70);
    const serverNow = Number(data.serverNow) || Date.now();
    if (items.length) {
        recentWinsList = items.slice(0, 5);
        renderLobbyWins();
    }

    if (!liveInitialized) {
        liveInitialized = true;
        for (const it of [...items].reverse()) {
            const key = liveEntryKey(it);
            seenLiveIds.add(key);
            if (it.ts && (serverNow - Number(it.ts)) <= 5000) {
                liveQueue.push(it);
            }
        }
    } else {
        for (const it of [...items].reverse()) {
            const key = liveEntryKey(it);
            if (!seenLiveIds.has(key)) {
                seenLiveIds.add(key);
                if (!it.ts || (serverNow - Number(it.ts)) <= 20000) {
                    liveQueue.push(it);
                }
            }
        }
    }
    if (seenLiveIds.size > 200) {
        const keep = items.map(liveEntryKey);
        seenLiveIds.clear();
        keep.forEach(k => seenLiveIds.add(k));
    }
    processLiveQueue();
}

async function fetchLiveWins() {
    if (!tg?.initData) return;
    try {
        const d = await api('/api/live-wins');
        if (d.ok) {
            handleLiveWinsPayload(d);
            if (d.navLocks) {
                const newLocks = { ...navLocks, ...d.navLocks };
                const changed = JSON.stringify(newLocks) !== JSON.stringify(navLocks);
                navLocks = newLocks;
                if (changed) updateNavLocksUI();
            }
        }
    } catch (e) {}
}
function getReferralUserId() {
    return String(tg?.initDataUnsafe?.user?.id || '');
}
function getReferralLink() {
    const userId = getReferralUserId();
    return userId
        ? `${BOT_LINK}?startapp=ref_${userId}`
        : `${BOT_LINK}?startapp=1`;
}
function getReferralCode() {
    const userId = getReferralUserId();
    return `REF${userId || '1'}`;
}
function updateReferralCard() {
    const countEl = document.getElementById('refCount');
    const earnedEl = document.getElementById('refEarned');
    const activeEl = document.getElementById('refActive');
    const earnedBigEl = document.getElementById('refEarnedBig');
    const incomeStateEl = document.getElementById('refIncomeState');
    const linkEl = document.getElementById('refLinkText');
    const codeEl = document.getElementById('refPromoCode');
    const hubRefStatus = document.getElementById('hubRefStatus');
    const activeCount = (refList || []).filter(r => Number(r.earned || r.stars || 0) > 0).length;
    if (countEl) countEl.textContent = String(refCount);
    if (activeEl) activeEl.textContent = String(activeCount);
    if (earnedEl) earnedEl.innerHTML = `${formatStars(refEarned)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
    if (earnedBigEl) earnedBigEl.textContent = formatStars(refEarned);
    if (incomeStateEl) {
        const monthVal = Number(refMonthEarned) || 0;
        incomeStateEl.innerHTML = withGoldStars(monthVal > 0 ? `За месяц: +${formatStars(monthVal)} ⭐` : 'За месяц: 0 ⭐');
        incomeStateEl.classList.toggle('earned', monthVal > 0);
        if (refMonthKey) incomeStateEl.title = `Период: ${refMonthKey}`;
    }
    if (linkEl) {
        if ('value' in linkEl) linkEl.value = getReferralLink();
        else linkEl.textContent = getReferralLink();
    }
    if (codeEl) codeEl.textContent = getReferralCode();
    if (hubRefStatus) hubRefStatus.innerHTML = `${refCount} • ${formatStars(refEarned)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
}
function renderRefList() {
    const box = document.getElementById('refListBox');
    if (!box) return;
    if (!refList || refList.length === 0) {
        box.innerHTML = `<div class="ref-empty-card">
            <div class="ref-empty-ico">🎁</div>
            <div class="ref-empty-title">Пока никого</div>
            <div class="ref-empty-text">Отправьте ссылку или промокод — приглашённые друзья появятся здесь.</div>
            <button class="ref-empty-btn" type="button" onclick="copyReferralLink()">Скопировать ссылку</button>
        </div>`;
        return;
    }
    box.innerHTML = refList.map(r => {
        const rawName = r.username ? String(r.username) : (r.name || 'Друг');
        const name = escapeHtml(rawName);
        const earned = Number(r.stars || r.earned || 0);
        const initial = escapeHtml((String(rawName).replace(/^@+/, '') || 'Д')[0].toUpperCase());
        const meta = earned > 0 ? 'С бонусом' : 'Приглашён · пока без пополнений';
        return `<div class="ref-list-item${earned > 0 ? ' is-active' : ''}">
            <div class="ref-list-user"><span class="ref-list-avatar">${initial}</span><div style="min-width:0;"><div class="ref-list-name">${name}</div><div class="ref-list-meta">${meta}</div></div></div>
            <div class="ref-list-stars">+${formatStars(earned)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
        </div>`;
    }).join('');
}
function updateProfileStats() {
    const refCountValueEl = document.getElementById('refCountValue');
    const refEarnedValueEl = document.getElementById('refEarnedValue');
    if (refCountValueEl) refCountValueEl.textContent = String(refCount);
    if (refEarnedValueEl) refEarnedValueEl.innerHTML = `${formatStars(refEarned)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:16px;height:16px;">`;
}
async function refCopyText(text, btnId) {
    let copied = false;
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            copied = true;
        }
    } catch (e) {}
    if (!copied) {
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
            document.body.appendChild(ta);
            ta.select();
            ta.setSelectionRange(0, ta.value.length);
            copied = document.execCommand('copy');
            ta.remove();
        } catch (e) {}
    }
    showBanner(copied ? 'Скопировано!' : 'Не удалось скопировать', copied ? 'win' : 'lose');
    const status = document.getElementById('refCopyStatus');
    if (status) {
        status.textContent = copied ? 'Скопировано!' : 'Не удалось скопировать';
        status.classList.toggle('error', !copied);
        status.classList.add('show');
        clearTimeout(status._statusTimer);
        status._statusTimer = setTimeout(() => status.classList.remove('show'), 1600);
    }
    const btn = document.getElementById(btnId || 'copyRefBtn');
    if (copied && btn) {
        const original = btn.textContent;
        btn.textContent = 'Скопировано!';
        clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => { btn.textContent = original; }, 1400);
    }
    return copied;
}
function copyReferralLink() {
    return refCopyText(getReferralLink(), 'copyRefBtnHub');
}
function copyReferralCode() {
    return refCopyText(getReferralCode(), 'copyRefCodeBtn');
}
function shareReferral() {
    const link = getReferralLink();
    const text = `Играй в SermatPlay ⭐ Бонус +${FIRST_DEPOSIT_BONUS_PCT}% к первому пополнению! Приглашай друзей — получай 5 ⭐ за друга и процент с его игры.`;
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
    const webApp = window.Telegram?.WebApp;
    try {
        if (webApp?.openTelegramLink) {
            webApp.openTelegramLink(shareUrl);
            return;
        }
        if (webApp?.switchInlineQuery) {
            webApp.switchInlineQuery('invite', ['users', 'groups', 'channels']);
            return;
        }
    } catch (e) {}
    try { window.open(shareUrl, '_blank'); } catch (e) {}
}
let authCompleteResolve = null;
const authCompletePromise = new Promise(resolve => { authCompleteResolve = resolve; });
async function authUser() {
    try {
        await authUserRequest();
    } finally {
        if (authCompleteResolve) {
            authCompleteResolve();
            authCompleteResolve = null;
        }
    }
}
async function authUserRequest() {
    if (!tg?.initData) { updateBalanceUI(0); return; }
    try {
        const startParam = window.Telegram?.WebApp?.initDataUnsafe?.start_param || '';
        const data = await api('/api/auth', startParam ? { refBy: startParam } : {});
        if (data.ok) {
            applyServerBalance(data.balance);
            normalizeRocketHistory(data);
            renderRocketHistory();
            window.currentBonusBalance = Number(data.bonusBalance || 0);
            pendingBonusWagerRequired = Number(data.bonusWagerRequired || 0);
            pendingBonusWagerProgress = Number(data.bonusWagerProgress || 0);
            const bonusEl = document.getElementById('rpBonusBalanceVal');
            if (bonusEl) bonusEl.textContent = formatStars(window.currentBonusBalance);
            renderPendingBonusInfo();
            allTimeWon = data.totalWon || 0; allTimeLost = data.totalLost || 0;
            refCount = Number(data.refCount) || 0;
            if (Array.isArray(data.withdraws)) { myWithdraws = data.withdraws; renderWithdrawHistory(); }
            refEarned = Number(data.refEarned) || 0;
            refMonthEarned = Number(data.refMonthEarned) || 0;
            refMonthKey = String(data.refMonthKey || '');
            refList = Array.isArray(data.refList) ? data.refList : [];
            renderRefList();
            updateReferralCard();
            updateProfileStats();
            handleLiveWinsPayload(data);
            nextCashbackAt = Number(data.nextCashbackAt) || 0;
            canCashback = !!data.canCashback;
            cashbackAmountAvail = Number(data.cashbackAmount) || 0;
            nextWheelAt = Number(data.nextWheelAt) || 0;
            canWheel = !!data.canWheel;
            updateCashbackTimer();
            updateWheelUI();
            isAdminUser = !!data.isAdmin;
            if (isAdminUser) { 
                document.getElementById('adminOpenBtn').style.display = 'flex'; 
                document.getElementById('adminOpenBtnSettings').style.display = 'flex'; 
                const adminSupBtn = document.getElementById('adminSupportBtnSettings');
                if (adminSupBtn) adminSupBtn.style.display = 'flex';
                startAdminSupportBadgePolling();
            }
            if (typeof updateSupportUnreadUI === 'function') updateSupportUnreadUI(Number(data.supportUnread) || 0);
            // navLocks from backend
            if (data.navLocks) {
                navLocks = { ...navLocks, ...data.navLocks };
                updateNavLocksUI();
            }
            firstDepositBonusAvailable = !!data.firstDepositBonusAvailable;
            happyHourPct = Number(data.happyHourPct || 0);
            document.querySelectorAll('.hh-pct-num').forEach(el => el.textContent = String(happyHourPct));
            document.querySelectorAll('.hh-img-banner').forEach(el => el.style.display = happyHourPct > 0 ? 'flex' : 'none');
            userWagered = Number(data.totalWagered) || 0;
            userRequiredWager = Number(data.requiredWager) || 0;
            bonusTargetBalance = Number(data.bonusTargetBalance) || 0;
            userTotalDonated = Number(data.totalDonated) || 0;
            userRealDonated = Number(data.realDonated) || 0;
            withdrawableBalance = Number(data.withdrawable ?? data.balance) || 0;
            lockedBonusBalance = Number(data.lockedBonus) || 0;
            firstDepositUnlockTarget = Number(data.firstDepositUnlockTarget) || 0;
            userHasAdminGiven = !!data.hasAdminGiven;
            minDonatedToWithdraw = Number(data.minDonatedToWithdraw) || 0;
            const srvResetSeq = Number(data.statsResetSeq) || 0;
            const seqKey = 'rp_reset_seq_' + (tg?.initDataUnsafe?.user?.id || 'guest');
            try {
                const curSeq = Number(localStorage.getItem(seqKey) || 0);
                if (srvResetSeq > curSeq) {
                    rpSave([]);
                    localStorage.setItem(seqKey, String(srvResetSeq));
                    rpRenderStats();
                }
            } catch (e) {}
            pendingDepositPromoPct = Number(data.pendingDepositPromoPct) || 0;
            pendingDepositPromoCode = String(data.pendingDepositPromoCode || '');
            dailyWagered = Number(data.dailyWagered) || 0;
            dailyQuestTarget = Number(data.dailyQuestTarget) || 500;
            dailyQuestReward = Number(data.dailyQuestReward) || 20;
            dailyQuestClaimed = !!data.dailyQuestClaimed;
            vipLevel = Number(data.vipLevel) || 0;
            vipName = String(data.vipName || 'Новичок');
            {
                const rawCb = Number(data.vipCashbackPct);
                vipCashbackPct = Number.isFinite(rawCb) && rawCb > 0
                    ? +(rawCb <= 1 ? rawCb * 100 : rawCb).toFixed(2)
                    : 5;
            }
            updateVipCardUI(data);
            streakCount = Number(data.streakCount) || 0;
            streakClaimedToday = !!data.streakClaimedToday;
            streakLockUntilDay7 = !!data.streakLockUntilDay7;
            if (Array.isArray(data.streakRewards) && data.streakRewards.length) {
                streakRewards = data.streakRewards.map(v => Number(v) || 0);
            }
            channelUrl = String(data.channelUrl || '');
            const cashbackTitleEl = document.getElementById('profileCashbackTitle');
            if (cashbackTitleEl) cashbackTitleEl.textContent = `Кэшбэк ${vipCashbackPct}% • ${vipName}`;
            updateLobbyStreakWidget();
            updateFirstDepositUI();
            updateWithdrawWagerBox();
            updateDailyQuestUI();
            updateBonusBannerCards();
            updateLobbyUI();
            fkApplyState(data);
           if (data.pickaxeFreeSpins !== undefined) pkFreeSpins = Number(data.pickaxeFreeSpins) || 0;
            if (data.pickaxeFreeBet !== undefined) pkFreeBet = Number(data.pickaxeFreeBet) || 0;
            if (data.pickaxeConsecutiveLosses !== undefined) {
                pkConsecutiveLosses = Number(data.pickaxeConsecutiveLosses) || 0;
            }
            pkSync();
            if (Array.isArray(data.casesInventory)) {
                casesInventory = data.casesInventory;
                casesSyncInvCount();
                casesRenderInventory();
                if (typeof upgSyncUI === 'function') { upgSyncUI(); }
            }
            if (window.tdHandleAuth) {
                try { window.tdHandleAuth(data.activeTower || null); } catch (e) {}
            } else if (typeof twHandleAuth === 'function') {
                try { twHandleAuth(data.activeTower || null); } catch (e) {}
            }
        }
    } catch (e) { console.error(e); }
}

let adminGiftPrices = {};
async function loadAdminGifts() {
    if (!isAdminUser) return;
    try {
        const res = await api('/api/admin/gift-price', { list: true });
        if (res && res.ok && res.gifts) {
            adminGiftPrices = res.gifts;
        }
        renderGiftPriceUI();
    } catch (e) { console.error(e); }
}

function renderGiftPriceUI() {
    const giftPriceList = document.getElementById('giftPriceList');
    if (!giftPriceList) return;

    // Список подарков приходит с сервера (GIFT_CONFIG живёт в worker.js)
    let html = '';
    for (const giftId in adminGiftPrices) {
        const gift = adminGiftPrices[giftId];
        if (!gift || !gift.tgPrice) continue;
        html += `
            <div class="adm-access-row" style="padding: 8px 0; border-bottom: 1px solid var(--stroke);">
                <div style="flex: 1;">
                    <strong>${gift.name || giftId}</strong><br>
                    <small>tgPrice: ${gift.tgPrice} ⭐ | value: ${gift.value}</small>
                </div>
                <input class="adm-input" style="width: 80px; margin-left: 10px;" 
                       type="number" 
                       id="gift_price_${giftId}" 
                       value="${gift.tgPrice}" 
                       min="1"
                       inputmode="numeric">
                <button class="adm-btn small" style="margin-left: 5px;" 
                        data-gift-id="${giftId}"
                        onclick="saveGiftPrice('${giftId}')">Сохр.</button>
            </div>
        `;
    }
    giftPriceList.innerHTML = html ? html : '<div class="adm-empty">Подарки не найдены</div>';
}

function saveGiftPrice(giftId) {
    const tgPrice = Number(document.getElementById(`gift_price_${giftId}`)?.value) || 0;
    api('/api/admin/gift-price', { giftId, tgPrice })
        .then(res => {
            if (res && res.ok) {
                if (adminGiftPrices[giftId]) {
                    adminGiftPrices[giftId].tgPrice = res.tgPrice;
                    adminGiftPrices[giftId].value = res.value;
                }
                renderGiftPriceUI();
                showAppToast(`Цена ${giftId} обновлена`);
            } else {
                showAppToast((res && res.error) || 'Ошибка сохранения');
            }
        })
        .catch(() => showAppToast('Ошибка сохранения'));
}

const VIP_LEVEL_ICONS = ['🌱', '🥉', '🥈', '🥇', '💎'];
const VIP_LEVEL_NAMES = ['Новичок', 'Бронза', 'Серебро', 'Золото', 'VIP'];
const VIP_LEVEL_CASHBACK = [5, 7, 9, 11, 13];
function updateVipCardUI(data) {
    const card = document.getElementById('rpVipCard');
    if (!card) return;
    const d = data || {};
    const rawLevel = Number(d.vipLevel);
    const level = Number.isFinite(rawLevel) ? Math.max(0, Math.min(4, Math.round(rawLevel))) : 0;

    const iconEl = document.getElementById('rpVipIcon');
    const nameEl = document.getElementById('rpVipName');
    const cbEl = document.getElementById('rpVipCashback');
    const nextEl = document.getElementById('rpVipNextText');
    const barEl = document.getElementById('rpVipBar');
    const fillEl = document.getElementById('rpVipBarFill');
    const progressEl = document.getElementById('rpVipProgressText');
    const pctEl = document.getElementById('rpVipPct');

    const name = String(d.vipName || VIP_LEVEL_NAMES[level] || 'Новичок');
    const rawCb = Number(d.vipCashbackPct);
    const cbPct = Number.isFinite(rawCb) && rawCb > 0
        ? (rawCb <= 1 ? rawCb * 100 : rawCb)
        : VIP_LEVEL_CASHBACK[level];
    const current = Math.max(0, Number(d.vipCurrentWager) || 0);
    const hasNext = d.vipNextLevelWager !== null && d.vipNextLevelWager !== undefined && Number.isFinite(Number(d.vipNextLevelWager));
    const nextWager = hasNext ? Number(d.vipNextLevelWager) : null;
    const isMax = level >= 4 || !hasNext;
    let pct = Number(d.vipProgressPct);
    if (!Number.isFinite(pct)) pct = 0;
    pct = isMax ? 100 : Math.max(0, Math.min(100, pct));

    if (iconEl) iconEl.textContent = VIP_LEVEL_ICONS[level] || VIP_LEVEL_ICONS[0];
    if (nameEl) nameEl.textContent = name;
    if (cbEl) cbEl.textContent = String(+cbPct.toFixed(2));
    if (nextEl) {
        nextEl.textContent = isMax
            ? '💎 ЭЛИТА · МАКСИМУМ'
            : `До ${String(d.vipNextName || (VIP_LEVEL_NAMES[level + 1] || 'следующего ранга'))}`;
        nextEl.classList.toggle('is-max', isMax);
    }
    if (fillEl) fillEl.style.width = pct.toFixed(1) + '%';
    if (barEl) barEl.setAttribute('aria-valuenow', String(Math.round(pct)));
    if (pctEl) pctEl.textContent = (Number.isInteger(pct) ? pct : pct.toFixed(1)) + '%';
    if (progressEl) {
        progressEl.innerHTML = withGoldStars(isMax
            ? `${formatStars(current)} ⭐ · МАКСИМУМ`
            : `${formatStars(current)} / ${formatStars(nextWager)} ⭐`);
    }
    card.dataset.vipLevel = String(level);
}

function showBanner(text, type, ms = 1600) {
    if (isSuppressedError(text)) return;
    showAppToast(text);
}

async function buyStars(amount) {
    amount = Math.floor(Number(amount) || 0);
    if (amount < DEPOSIT_MIN) { showBanner(`Депозит от ${DEPOSIT_MIN} ⭐`, 'lose'); return; }
    if (amount > 500) { showBanner('Максимум 500 ⭐', 'lose'); return; }
    if (!tg?.initData) { showBanner('Откройте игру в Telegram', 'lose'); return; }
    const btn = document.getElementById('depositSubmitBtn');
    if (btn) btn.disabled = true;
    try {
        const data = await api('/api/create-invoice', { amount });
        if (!data.ok || !data.invoiceUrl) { showBanner(data.error || 'Ошибка инвойса', 'lose'); return; }
        closeModals();
        const hadFirstDepBonus = firstDepositBonusAvailable;
        const bonusPct = getDepositBonusPct();
        const startBalance = Number(balance || 0);
        const targetBalance = startBalance + amount;
        tg.openInvoice(data.invoiceUrl, async (status) => { 
            if (status !== 'paid') return;
            // Ждём, пока сервер (вебхук Telegram) реально зачислит звёзды на баланс.
            // Обычно это 0.5–5 секунд; опрашиваем до 25 секунд, чтобы не нужно было перезаходить.
            showBanner(`Оплата получена, зачисляем ${amount} ⭐...`, 'win');
            let credited = false;
            const deadline = Date.now() + 25000;
            while (Date.now() < deadline) {
                try { await authUser(); } catch (e) {}
                if (Number(balance || 0) >= targetBalance - 0.001) { credited = true; break; }
                await new Promise(r => setTimeout(r, 1000));
            }
            if (credited) {
                if (bonusPct > 0) {
                    const bonus = Math.floor(amount * bonusPct / 100);
                    const total = amount + bonus;
                    showBanner(`+${total} ⭐ (+${bonus} ⭐ бонус ${bonusPct}%)`, 'win');
                } else {
                    showBanner(`+${amount} ⭐ зачислено!`, 'win');
                }
            } else {
                showBanner('Платёж обрабатывается. Баланс обновится автоматически...', 'win');
                // Продолжаем тихо сверяться с сервером, без перезахода.
                let tries = 0;
                const retry = async () => {
                    tries++;
                    try { await authUser(); } catch (e) {}
                    if (Number(balance || 0) >= targetBalance - 0.001) {
                        if (bonusPct > 0) {
                            const bonus = Math.floor(amount * bonusPct / 100);
                            showBanner(`+${amount + bonus} ⭐ (+${bonus} ⭐ бонус ${bonusPct}%)`, 'win');
                        } else {
                            showBanner(`+${amount} ⭐ зачислено!`, 'win');
                        }
                        return;
                    }
                    if (tries < 30) setTimeout(retry, 3000);
                };
                setTimeout(retry, 3000);
            }
        });
    } catch (e) { showBanner('Ошибка оплаты', 'lose'); }
    finally {
        if (btn) btn.disabled = false;
    }
}



function buildDeduplicatedTop(list) {
    const normName = (n) => String(n || '').replace(/^@+/, '').trim().toLowerCase();
    const merged = [];
    for (const it of (list || [])) {
        if (!it) continue;
        const winVal = Number(it.win) || 0;
        const uid = it.userId != null && it.userId !== '' ? String(it.userId) : '';
        const uname = normName(it.username);

        const idx = merged.findIndex(prev => {
            if (uid && prev._uid) return uid === prev._uid;
            if (uname && prev._uname && uname !== 'игрок') return uname === prev._uname;
            return false;
        });

        if (idx === -1) {
            merged.push({ ...it, win: winVal, _uid: uid, _uname: uname });
        } else {
            const prev = merged[idx];
            const best = winVal >= prev.win ? it : prev;
            merged[idx] = {
                ...best,
                userId: uid || prev.userId || prev._uid || undefined,
                username: best.username || prev.username || it.username,
                win: Math.max(prev.win, winVal),
                _uid: uid || prev._uid,
                _uname: uname || prev._uname
            };
        }
    }
    return merged
        .map(({ _uid, _uname, ...rest }) => rest)
        .sort((a, b) => b.win - a.win)
        .slice(0, 15);
}

function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}
    function safeJsonParse(str, fallback) {
    try { return JSON.parse(str); } catch (e) { return fallback; }
}
function withGoldStars(str) {
    return escapeHtml(str).replace(/[⭐🌟]/g, '<img class="inline-star" src="goldstar.webp" alt="⭐">');
}
function adminRtpBadge() {
    // RTP фиксирован для всех игроков и игр — персональных режимов больше нет.
    return '<span class="adm-badge muted">RTP 94%</span>';
}
function renderAdminUsersList() {
    const box = document.getElementById('admPlayersList');
    const countEl = document.getElementById('admPlayersCount');
    if (!box) return;
    const q = adminPlayersSearch;
    const filter = adminPlayersFilter;
    const now = Date.now();
    const filtered = adminUsersCache.filter(u => {
        if (q) {
            const name = `${u.firstName || ''} ${u.username || ''} ${u.tgId || ''}`.toLowerCase();
            if (!name.includes(q) && !name.includes(q.replace(/^@/, ''))) return false;
        }
        if (filter === 'online') return (now - Number(u.lastSeenAt || 0)) <= 15 * 60 * 1000;
        if (filter === '24h') return (now - Number(u.lastSeenAt || 0)) <= 24 * 60 * 60 * 1000;
        if (filter === 'donated') return Number(u.totalDonated || 0) > 0;
        return true;
    });
    if (countEl) countEl.textContent = q ? `найдено: ${filtered.length}` : `${filtered.length} игроков`;
    if (!filtered.length) {
        box.innerHTML = `<div class="adm-empty">${adminUsersCache.length ? 'Игроки не найдены' : 'Список игроков пуст'}</div>`;
        return;
    }
    box.innerHTML = '';
    filtered.forEach(u => {
        const displayName = u.username ? `@${escapeHtml(String(u.username).replace(/^@+/, ''))}` : (u.firstName || `ID ${u.tgId}`);
        const initial = (Array.from(String(u.firstName || u.username || 'U'))[0] || 'U').toUpperCase();
        const isOnline = (now - Number(u.lastSeenAt || 0)) <= 15 * 60 * 1000;
        const lastSeenText = formatLastSeen(u.lastSeenAt || 0);
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'adm-user-row';
        row.innerHTML = `
            <span class="adm-u-ava">${escapeHtml(initial)}</span>
            <span class="adm-u-info">
                <div class="adm-u-name"><span>${escapeHtml(displayName)}</span> <span class="adm-badge ${isOnline ? 'green' : 'muted'}">ID ${escapeHtml(u.tgId)}</span></div>
                <div class="adm-u-sub">
                    ${isOnline ? '<span class="adm-online-dot"></span><span>Онлайн</span>' : `<span>${lastSeenText}</span>`}
                    <span class="adm-badge ${u.totalDonated > 0 ? 'gold' : 'muted'}">Деп ${formatStars(u.totalDonated || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐"></span>
                    <span class="adm-badge muted">inv ${u.invCount || 0}</span>
                </div>
            </span>
            <span class="adm-u-bal">${formatStars(u.balance || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐"></span>
        `;
        row.onclick = () => openAdminPlayerCard(u);
        box.appendChild(row);
    });
}
function admStarsHtml(v, opts) {
    const o = opts || {};
    const num = Number(v) || 0;
    const sign = num < 0 ? '−' : (o.plus && num > 0 ? '+' : '');
    const val = formatStars(Math.abs(num));
    return o.noStar ? `${sign}${val}` : `${sign}${val} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
}
function admFormatDateTime(ts) {
    const n = Number(ts) || 0;
    if (!n) return '';
    const d = new Date(n);
    const p = (x) => String(x).padStart(2, '0');
    return `${p(d.getDate())}.${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function admGameInfo(key) {
    const k = String(key || '').toLowerCase();
    if (k === 'rocket') return { ico: '🚀', name: 'Ракетка' };
    if (k === 'mines') return { ico: '💣', name: 'Мины' };
    if (k === 'cases' || k === 'case') return { ico: '🎁', name: 'Кейсы' };
    if (k === 'slots') return { ico: '🎰', name: 'Слоты 3×3' };
    if (k === 'pickaxe') return { ico: '⛏️', name: 'Кирка' };
    if (k === 'upgrade') return { ico: '⬆️', name: 'Апгрейд' };
    if (k === 'fishing') return { ico: '🎣', name: 'Рыбалка' };
    if (k === 'tower') return { ico: '🏗', name: 'Башня' };
    return { ico: '🎮', name: k ? k.charAt(0).toUpperCase() + k.slice(1) : 'Игра' };
}
function admResetPlayerDetailsView() {
    const setHTML = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.innerHTML = withGoldStars(text); };
    setHTML('admPNetProfit', '…');
    setHTML('admPTurnover', '…');
    setText('admPGamesPlayed', '…');
    setText('admPFinanceNote', '');
    const formula = document.getElementById('admPProfitFormula');
    if (formula) formula.textContent = 'Депозиты − (выведено + баланс)';
    const netEl = document.getElementById('admPNetProfit');
    if (netEl) netEl.classList.remove('neg');
    setText('admPWagerDone', '…');
    setText('admPWagerReq', '…');
    setText('admPWagerLeft', '…');
    const fill = document.getElementById('admPWagerFill');
    if (fill) fill.style.transform = 'scaleX(0)';
    const bar = document.getElementById('admPWagerBar');
    if (bar) bar.classList.remove('done');
    const badge = document.getElementById('admPWagerBadge');
    if (badge) { badge.className = 'adm-badge muted'; badge.textContent = '…'; }
    const hintEl = document.getElementById('admPWagerHint');
    if (hintEl) { hintEl.textContent = 'Загрузка данных вейджера…'; hintEl.classList.remove('warn'); }
    const resetBtn = document.getElementById('admPlayerResetWagerBtn');
    if (resetBtn) resetBtn.disabled = true;
    setText('admPGamesCount', '');
    setText('admPDepCount', '');
    setText('admPWithdrawCount', '');
    const loading = '<div class="adm-empty">Загрузка...</div>';
    setHTML('admInvGrid', loading);
    setText('admInvTotal', '…');
    document.getElementById('admLoadError')?.remove();
    ['admPGamesList', 'admPDepositsList', 'admPWithdrawsList'].forEach(id => setHTML(id, loading));
    // Журнал транзакций: сброс и инвалидация предыдущих запросов
    adminTransactionsSeq++;
    adminTransactionsOffset = 0;
    adminTransactionsHasMore = false;
    adminTransactionsLoading = false;
    adminTransactionsUserId = '';
    setHTML('admTransactionsList', loading);
    setText('admTransactionsPageInfo', 'Стр. 1');
    const txPrev = document.getElementById('admTransactionsPrevBtn');
    const txNext = document.getElementById('admTransactionsNextBtn');
    if (txPrev) txPrev.disabled = true;
    if (txNext) txNext.disabled = true;
}
function adminRenderPlayerDetails(p) {
    if (!p) return;
    const setHTML = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.innerHTML = withGoldStars(text); };

    // Компактная сводка
    setText('admSummaryName', p.firstName || (p.username ? `@${String(p.username).replace(/^@+/, '')}` : `Игрок ${p.tgId}`));
    setText('admSummaryTgId', String(p.tgId || p.id || ''));
    setText('admSummaryLastSeen', formatLastSeen(p.lastSeenAt || 0));
    document.getElementById('admSummaryAva').textContent = (Array.from(String(p.firstName || p.username || 'U'))[0] || 'U').toUpperCase();
    const bonusBal = Math.max(0, Number(p.bonusBalance || 0));
    const totalBal = Math.max(0, Number(p.balance || 0));
    const realBal = Math.max(0, +(totalBal - bonusBal).toFixed(2));
    setHTML('admSummaryBalance', `${formatStars(realBal)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`);
    setHTML('admSummaryBonus', `${formatStars(bonusBal)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`);
    setHTML('admSummaryDeposits', `${formatStars(p.totalDeposits || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`);
    setHTML('admSummaryWithdraws', `${formatStars(p.totalWithdrawn || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`);
    const net = Number(p.netProfit) || 0;
    const profitEl = document.getElementById('admSummaryProfit');
    if (profitEl) { profitEl.innerHTML = `${net >= 0 ? '+' : ''}${formatStars(net)}`; profitEl.classList.toggle('neg', net < 0); }

    // Уведомления (RTP фиксирован — 94%)
    const notifyCb = document.getElementById('admPlayerNotify');
    if (notifyCb) notifyCb.checked = Boolean(p.notifyEnabled);

    // Финансовый дашборд
    const netEl = document.getElementById('admPNetProfit');
    if (netEl) {
        netEl.innerHTML = admStarsHtml(net, { plus: true });
        netEl.classList.toggle('neg', net < 0);
    }
    setHTML('admPTurnover', admStarsHtml(p.totalWagered));
    setText('admPGamesPlayed', (p.gamesPlayed === null || p.gamesPlayed === undefined) ? '—' : formatStars(p.gamesPlayed));
    setText('admPFinanceNote', `${formatStars(p.paymentsCount || 0)} пополн. · ${formatStars(p.withdrawsCount || 0)} вывод.`);
    const gSpan = (p.giftedRealTotal > 0)
        ? ` <span class="adm-fin-note">(в т.ч. админ-депозиты ${admStarsHtml(p.giftedRealTotal, { noStar: true })})</span>`
        : '';
    setHTML('admPProfitFormula',
        `Депозиты <b>${admStarsHtml(p.totalDeposits, { noStar: true })}</b>${gSpan} − (выведено <b>${admStarsHtml(p.totalWithdrawn, { noStar: true })}</b>` +
        (Number(p.withdrawnPending) > 0 ? ` <span class="adm-fin-note">(в обработке ${admStarsHtml(p.withdrawnPending, { noStar: true })})</span>` : '') +
        ` + баланс <b>${admStarsHtml(p.balance, { noStar: true })}</b>)`
    );

    // Вейджер
    const req = Math.max(0, Number(p.requiredWager) || 0);
    const storedReq = Math.max(0, Number(p.storedRequiredWager) || 0);
    const wag = Math.max(0, Number(p.totalWagered) || 0);
    const left = Math.max(0, Number(p.wagerLeft) || 0);
    const bonusTarget = Math.max(0, Number(p.bonusTargetBalance) || 0);
    const wagerDone = req <= 0 || left <= 0 || wag >= req;
    const pct = req > 0 ? Math.max(0, Math.min(100, Number(p.wagerPct) || ((wag / req) * 100))) : 100;
    setText('admPWagerDone', `${formatStars(wag)} ⭐`);
    setText('admPWagerReq', req > 0 ? `${formatStars(req)} ⭐` : 'Не требуется');
    setText('admPWagerLeft', wagerDone ? '0 ⭐' : `${formatStars(left)} ⭐`);
    const fill = document.getElementById('admPWagerFill');
    if (fill) fill.style.transform = `scaleX(${((wagerDone ? 100 : pct) / 100).toFixed(4)})`;
    const bar = document.getElementById('admPWagerBar');
    if (bar) bar.classList.toggle('done', wagerDone);
    const badge = document.getElementById('admPWagerBadge');
    if (badge) {
        badge.className = `adm-badge ${wagerDone ? 'green' : (bonusTarget > 0 ? 'gold' : 'red')}`;
        badge.textContent = wagerDone ? '✅ Отыгран' : '⏳ В отыгрыше';
    }
    const hints = [];
    if (!wagerDone) hints.push(`Осталось отыграть ${formatStars(left)} ⭐.`);
    if (storedReq > req + 0.009) hints.push(`В профиле указан вейджер ${formatStars(storedReq)} ⭐, но при текущем балансе он не блокирует вывод.`);
    if (bonusTarget > 0) hints.push(`Для вывода также нужно дойти до баланса ${formatStars(bonusTarget)} ⭐ (бонусная цель).`);
    if (!hints.length) hints.push('Нет активного отложенного бонуса — реальные звёзды можно выводить сразу.');
    const hintEl = document.getElementById('admPWagerHint');
    if (hintEl) {
        hintEl.innerHTML = withGoldStars(hints.join(' '));
        hintEl.classList.toggle('warn', !wagerDone || bonusTarget > 0);
    }
    const resetBtn = document.getElementById('admPlayerResetWagerBtn');
    if (resetBtn) resetBtn.disabled = !(storedReq > 0 || req > 0 || bonusTarget > 0);

    // Инвентарь + подарок + история
    adminRenderPlayerInventory({ casesInventory: Array.isArray(p.casesInventory) ? p.casesInventory : [] });
    renderAdminPlayerHistory(p);
    loadAdminTransactions(String(p.id || p.tgId || ''), 0);
}

function renderAdminPlayerHistory(p) {
    const setText = (id, text) => { const el = document.getElementById(id); if (el) el.innerHTML = withGoldStars(text); };
    // Игры
    const games = Array.isArray(p.recentGames) ? p.recentGames : [];
    const gamesBox = document.getElementById('admPGamesList');
    setText('admPGamesCount', games.length ? `${games.length} шт.` : '');
    if (gamesBox) {
        if (!games.length) gamesBox.innerHTML = '<div class="adm-empty">Игр пока нет</div>';
        else gamesBox.innerHTML = games.map(g => {
            const info = admGameInfo(g.game);
            const bet = Math.abs(Number(g.bet) || 0);
            const win = Number(g.win) || 0;
            const isWin = g.ok === true || win > 0;
            const mult = Number(g.mult) || 0;
            const parts = [`Ставка ${formatStars(bet)} ⭐`];
            if (mult > 0) parts.push(`x${(+mult.toFixed(2)).toLocaleString('ru-RU')}`);
            if (String(g.game).toLowerCase() !== 'rocket' && Number(g.step) > 0) parts.push(`шаг ${Number(g.step)}`);
            const when = admFormatDateTime(g.ts);
            if (when) parts.push(when);
            return `<div class="adm-hist-row">
                <span class="adm-hist-ico">${info.ico}</span>
                <div class="adm-hist-main">
                    <div class="adm-hist-title">${escapeHtml(info.name)}</div>
                    <div class="adm-hist-sub">${withGoldStars(parts.join(' · '))}</div>
                </div>
                <div class="adm-hist-val ${isWin ? 'win' : 'lose'}">${isWin ? '+' + formatStars(win) : '−' + formatStars(bet)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
            </div>`;
        }).join('');
    }
    // Пополнения
    const deps = Array.isArray(p.deposits) ? p.deposits : [];
    setText('admPDepCount', `${formatStars(p.paymentsCount || deps.length)} шт. · ${formatStars(p.paymentsTotal || 0)} ⭐`);
    const depBox = document.getElementById('admPDepositsList');
    if (depBox) {
        depBox.innerHTML = deps.length ? deps.map(d => {
            const when = admFormatDateTime(d.createdAt);
            const sub = [when || 'дата не указана', d.id ? `ID ${String(d.id).slice(0, 14)}` : ''].filter(Boolean).join(' · ');
            return `<div class="adm-hist-row">
                <span class="adm-hist-ico"><img class="inline-star" src="goldstar.webp" alt="⭐"></span>
                <div class="adm-hist-main">
                    <div class="adm-hist-title">Пополнение Stars</div>
                    <div class="adm-hist-sub">${escapeHtml(sub)}</div>
                </div>
                <div class="adm-hist-val gold">+${formatStars(d.stars)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
            </div>`;
        }).join('') : '<div class="adm-empty">Пополнений не было</div>';
    }
    // Выводы
    const wds = Array.isArray(p.withdraws) ? p.withdraws : (Array.isArray(p.recentWithdraws) ? p.recentWithdraws : []);
    setText('admPWithdrawCount', `${formatStars(p.withdrawsCount || wds.length)} шт. · ${formatStars(p.totalWithdrawn || 0)} ⭐`);
    const wdBox = document.getElementById('admPWithdrawsList');
    if (wdBox) {
        wdBox.innerHTML = wds.length ? wds.map(w => {
            const isCase = String(w.type || '') === 'cases';
            const st = String(w.status || 'pending').toLowerCase();
            const stLabel = st === 'done' ? 'Выплачено' : (st === 'pending' ? 'В ожидании' : st);
            const stCls = st === 'done' ? 'green' : (st === 'pending' ? 'gold' : 'muted');
            const gNames = withdrawalGiftNames(w);
            const gTg = withdrawalGiftTgPrice(w);
            const title = isCase
                ? (String(gNames).includes(',') ? `Подарки: ${gNames || '—'}` : `Подарок «${gNames || '—'}»`)
                : 'Вывод Stars';
            const when = admFormatDateTime(w.createdAt || w.ts);
            const sub = [
                when || 'дата не указана',
                w.doneAt ? `выплачено ${admFormatDateTime(w.doneAt)}` : '',
                isCase && gTg > 0 ? `цена в Telegram: ${formatStars(gTg)} ⭐` : ''
            ].filter(Boolean).join(' · ');
            const amount = Number(w.amount) || 0;
            return `<div class="adm-hist-row">
                <span class="adm-hist-ico">${isCase ? '🎁' : '💸'}</span>
                <div class="adm-hist-main">
                    <div class="adm-hist-title">${escapeHtml(title)}</div>
                    <div class="adm-hist-sub">${withGoldStars(sub)}</div>
                </div>
                <div class="adm-hist-side">
                    <div class="adm-hist-val ${st === 'done' ? 'lose' : 'gold'}">${formatStars(amount)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
                    <span class="adm-badge ${stCls}">${escapeHtml(stLabel)}</span>
                </div>
            </div>`;
        }).join('') : '<div class="adm-empty">Заявок на вывод не было</div>';
    }
}

/* ===== Журнал транзакций (D1: transactions) ===== */
let adminTransactionsOffset = 0;
let adminTransactionsHasMore = false;
let adminTransactionsLoading = false;
let adminTransactionsUserId = '';
let adminTransactionsSeq = 0;
let adminPlayerDetailsSeq = 0;
const ADMIN_TX_PAGE_SIZE = 25;

function admTxInfo(type) {
    const k = String(type || '').toLowerCase();
    const map = {
        bet: { ico: '🎲', name: 'Ставка' },
        win: { ico: '🏆', name: 'Выигрыш' },
        deposit: { ico: '<img class="inline-star" src="goldstar.webp" alt="⭐">', name: 'Пополнение' },
        gift_sell: { ico: '💰', name: 'Продажа подарка' },
        gift_buy: { ico: '🛍', name: 'Покупка подарка' },
        withdraw: { ico: '💸', name: 'Вывод подарками' },
        gift_withdraw: { ico: '🎁', name: 'Заявка на вывод подарка' },
        bonus: { ico: '🎉', name: 'Бонус' },
        referral_bonus: { ico: '👥', name: 'Реферальный бонус' },
        admin_give: { ico: '🛠', name: 'Админ: выдача' },
        admin_take: { ico: '🛠', name: 'Админ: списание' },
        admin_deposit: { ico: '🛠', name: 'Админ: депозит' },
        admin_reset: { ico: '🧹', name: 'Сброс цикла' },
        admin_gift_add: { ico: '🎁', name: 'Админ: подарок выдан' },
        admin_gift_remove: { ico: '🎁', name: 'Админ: подарок удалён' }
    };
    return map[k] || { ico: '🧾', name: k ? k.charAt(0).toUpperCase() + k.slice(1) : 'Операция' };
}

function admTxMetaText(meta) {
    if (!meta || typeof meta !== 'object') return '';
    const parts = [];
    const push = (label, val) => {
        if (val === undefined || val === null || val === '') return;
        const s = String(val);
        parts.push(label ? `${label}: ${s}` : s);
    };
    const m = meta;
    if (m.kind === 'cashback') parts.push('кэшбэк');
    else if (m.kind === 'wheel') parts.push('колесо фортуны');
    else if (m.kind === 'daily_quest') parts.push('ежедневный квест');
    else if (m.kind === 'streak') parts.push(`стрик, день ${m.day ?? '?'}`);
    else if (m.kind === 'promo') { parts.push('промокод'); push('код', m.code); }
    if (m.game) {
        const gameNames = { rocket: 'Ракетка', mines: 'Мины', cases: 'Кейсы', upgrade: 'Апгрейдер', wheel50: 'Колесо x50', fishing: 'Рыбалка', pickaxe: 'Кирка', slots: 'Слоты', roulette: 'Рулетка', coinflip: 'Орёл/Решка', tower: 'Башня' };
        parts.push(gameNames[String(m.game)] || String(m.game));
    }
    if (m.difficulty) push('сложность', m.difficulty);
    if (m.caseId) push('кейс', m.caseId);
    if (m.mult && Number(m.mult) > 0) parts.push(`x${(+Number(m.mult).toFixed(2)).toLocaleString('ru-RU')}`);
    if (m.bet && Number(m.bet) > 0) parts.push(`ставка ${formatStars(m.bet)} ⭐`);
    if (m.giftId) push('подарок', m.giftId);
    if (m.name) push('', m.name);
    if (Array.isArray(m.giftIds) && m.giftIds.length) push('подарки', m.giftIds.join(', '));
    if (m.soldCount) push('продано', `${m.soldCount} шт.`);
    if (m.value && Number(m.value) > 0) parts.push(`${formatStars(m.value)} ⭐`);
    if (m.stars && Number(m.stars) > 0) parts.push(`${formatStars(m.stars)} ⭐`);
    if (m.bonus && Number(m.bonus) > 0) parts.push(`бонус ${formatStars(m.bonus)} ⭐`);
    if (m.code && m.kind !== 'promo') push('код', m.code);
    if (m.provider === 'ton') {
        parts.push('TON');
        if (m.tonAmount && Number(m.tonAmount) > 0) parts.push(`${tonFmt(Number(m.tonAmount))} TON`);
    }
    if (m.chargeId) push(m.provider === 'ton' ? 'заявка' : 'charge', String(m.chargeId).slice(0, 32));
    if (m.txHash) push('tx', String(m.txHash).slice(0, 12));
    if (m.withdrawId) push('заявка', String(m.withdrawId));
    if (m.roundId) push('раунд', String(m.roundId));
    if (m.gameId) push('игра', String(m.gameId));
    if (m.itemId && !m.name) push('item', String(m.itemId).slice(0, 22));
    return parts.join(' · ');
}

function renderAdminTransactions(items) {
    const box = document.getElementById('admTransactionsList');
    if (!box) return;
    if (!Array.isArray(items) || items.length === 0) {
        box.innerHTML = '<div class="adm-empty">Транзакций пока нет</div>';
        return;
    }
    box.innerHTML = items.map(tx => {
        const info = admTxInfo(tx.type);
        const amount = Number(tx.amount) || 0;
        const isZero = Math.abs(amount) < 0.005;
        const when = admFormatDateTime(tx.createdAt);
        const metaText = admTxMetaText(tx.meta);
        const sub = [when, metaText].filter(Boolean).join(' · ') || '—';
        const valCls = isZero ? 'muted' : (amount > 0 ? 'win' : 'lose');
        const valText = isZero
            ? `${formatStars(tx.balanceAfter)} ⭐`
            : `${amount > 0 ? '+' : '−'}${formatStars(Math.abs(amount))} ⭐`;
        const balText = `${formatStars(tx.balanceBefore)} → ${formatStars(tx.balanceAfter)} ⭐`;
        return `<div class="adm-hist-row">
            <span class="adm-hist-ico">${info.ico}</span>
            <div class="adm-hist-main">
                <div class="adm-hist-title">${escapeHtml(info.name)}</div>
                <div class="adm-hist-sub">${withGoldStars(sub)}</div>
                <div class="adm-hist-sub" style="opacity:.75;">Баланс: ${withGoldStars(balText)}</div>
            </div>
            <div class="adm-hist-side">
                <div class="adm-hist-val ${valCls}">${withGoldStars(valText)}</div>
            </div>
        </div>`;
    }).join('');
}

function updateAdminTransactionsPager() {
    const page = Math.floor(adminTransactionsOffset / ADMIN_TX_PAGE_SIZE) + 1;
    const info = document.getElementById('admTransactionsPageInfo');
    if (info) info.textContent = `Стр. ${page}`;
    const prev = document.getElementById('admTransactionsPrevBtn');
    const next = document.getElementById('admTransactionsNextBtn');
    if (prev) prev.disabled = adminTransactionsLoading || adminTransactionsOffset <= 0;
    if (next) next.disabled = adminTransactionsLoading || !adminTransactionsHasMore;
}

async function loadAdminTransactions(userId, offset = 0) {
    const id = String(userId || '');
    if (!/^\d+$/.test(id)) {
        adminTransactionsSeq++;
        adminTransactionsLoading = false;
        adminTransactionsOffset = 0;
        adminTransactionsHasMore = false;
        adminTransactionsUserId = '';
        renderAdminTransactions([]);
        updateAdminTransactionsPager();
        return false;
    }
    const seq = ++adminTransactionsSeq;
    const safeOffset = Math.max(0, Math.floor(Number(offset) || 0));
    adminTransactionsUserId = id;
    adminTransactionsOffset = safeOffset;
    adminTransactionsLoading = true;
    updateAdminTransactionsPager();
    const box = document.getElementById('admTransactionsList');
    if (box) box.innerHTML = '<div class="adm-empty">Загрузка...</div>';
    try {
        const res = await api('/api/admin/transactions', { userId: id, offset: safeOffset }, 15000);
        if (seq !== adminTransactionsSeq) return false;
        if (!selectedAdminPlayer || adminSelectedUserId() !== id) return false;
        if (!res || !res.ok) {
            adminTransactionsLoading = false;
            adminTransactionsHasMore = false;
            renderAdminTransactions([]);
            if (box) box.innerHTML = `<div class="adm-empty">${escapeHtml((res && res.error) || 'Не удалось загрузить транзакции')}</div>`;
            updateAdminTransactionsPager();
            return false;
        }
        const items = Array.isArray(res.items) ? res.items : [];
        adminTransactionsLoading = false;
        adminTransactionsOffset = Number(res.offset) || safeOffset;
        adminTransactionsHasMore = Boolean(res.hasMore);
        renderAdminTransactions(items);
        updateAdminTransactionsPager();
        return true;
    } catch (e) {
        if (seq !== adminTransactionsSeq) return false;
        adminTransactionsLoading = false;
        adminTransactionsHasMore = false;
        renderAdminTransactions([]);
        if (box) box.innerHTML = '<div class="adm-empty">Ошибка сети при загрузке транзакций</div>';
        updateAdminTransactionsPager();
        return false;
    }
}

document.getElementById('admTransactionsPrevBtn')?.addEventListener('click', () => {
    if (adminTransactionsLoading || adminTransactionsOffset <= 0) return;
    loadAdminTransactions(adminTransactionsUserId || adminSelectedUserId(), Math.max(0, adminTransactionsOffset - ADMIN_TX_PAGE_SIZE));
});
document.getElementById('admTransactionsNextBtn')?.addEventListener('click', () => {
    if (adminTransactionsLoading || !adminTransactionsHasMore) return;
    loadAdminTransactions(adminTransactionsUserId || adminSelectedUserId(), adminTransactionsOffset + ADMIN_TX_PAGE_SIZE);
});

function renderAdminGiftPicker() {
    const grid = document.getElementById('admGiftList');
    const previewImg = document.getElementById('admGiftPreviewImg');
    const previewName = document.getElementById('admGiftPreviewName');
    const previewPrice = document.getElementById('admGiftPreviewPrice');
    const selId = document.getElementById('admGiftSelectedId');
    const giveBtn = document.getElementById('admGiveGiftBtn');
    const search = document.getElementById('admGiftSearch');
    if (!grid) return;
    let selected = null;
    const gifts = CASE_GIFTS.filter(g => g.type !== 'stars');
    const render = () => {
        const q = (search.value || '').toLowerCase();
        grid.innerHTML = gifts.filter(g => {
            if (!q) return true;
            const name = String(g.name || '').toLowerCase();
            return name.includes(q) || String(g.value || 0).includes(q) || String(g.tgPrice || 0).includes(q);
        }).map(g => {
            const active = selected && selected.id === g.id ? 'selected' : '';
            return `<div class="adm-gift-item ${active}" data-gift-id="${escapeHtml(g.id)}">
                <img src="${escapeHtml(g.img)}" alt="${escapeHtml(g.name)}">
                <div class="adm-gift-item-name">${escapeHtml(g.name)}</div>
                <div class="adm-gift-item-price">${formatStars(Number(g.tgPrice || 0))} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
            </div>`;
        }).join('');
    };
    grid.onclick = (e) => {
        const item = e.target.closest('.adm-gift-item');
        if (!item) return;
        grid.querySelectorAll('.adm-gift-item').forEach(x => x.classList.remove('selected'));
        item.classList.add('selected');
        const gid = item.getAttribute('data-gift-id');
        const g = gifts.find(x => x.id === gid);
        selected = g;
        if (previewImg) previewImg.src = g.img;
        if (previewName) previewName.textContent = g.name;
        if (previewPrice) previewPrice.innerHTML = withGoldStars(`${formatStars(Number(g.tgPrice || 0))} ⭐`);
        if (selId) selId.value = g.id;
        if (giveBtn) giveBtn.disabled = false;
    };
    if (search) search.oninput = render;
    render();
    if (gifts.length && !selected) {
        const first = grid.querySelector('.adm-gift-item');
        if (first) first.click();
    }
}

function admShowLoadError(userId, message) {
    const body = document.querySelector('#adminPlayerModal .adm-player-body');
    if (!body) return;
    document.getElementById('admLoadError')?.remove();
    const box = document.createElement('div');
    box.id = 'admLoadError';
    box.className = 'adm-load-error';
    const text = document.createElement('span');
    text.textContent = `Не удалось загрузить данные игрока: ${message}`;
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'adm-btn ghost';
    retry.textContent = 'Повторить';
    retry.onclick = () => { box.remove(); loadAdminPlayerDetails(userId); };
    box.append(text, retry);
    body.prepend(box);
}

async function loadAdminPlayerDetails(userId) {
    const id = String(userId || selectedAdminPlayer?.id || selectedAdminPlayer?.tgId || '');
    if (!id) return false;
    const seq = ++adminPlayerDetailsSeq;
    try {
        const res = await api('/api/admin/player', { userId: id }, 15000);
        if (seq !== adminPlayerDetailsSeq) return false;
        if (!selectedAdminPlayer || String(selectedAdminPlayer.id) !== id) return false;
        if (!res || !res.ok || !res.player) {
            admShowLoadError(id, (res && res.error) || 'Пустой ответ сервера');
            return false;
        }
        document.getElementById('admLoadError')?.remove();
        const p = res.player;
        Object.assign(selectedAdminPlayer, {
            balance: p.balance,
            totalDonated: p.totalDeposits,
            totalWon: p.totalWon,
            totalLost: p.totalLost,
            bonusBalance: p.bonusBalance,
            totalDeposits: p.totalDeposits,
            totalWithdrawn: p.totalWithdrawn,
            netProfit: p.netProfit,
            currentRtp: p.currentRtp,
            casesInventory: p.casesInventory,
            totalWagered: p.totalWagered,
            requiredWager: p.requiredWager,
            lastSeenAt: p.lastSeenAt,
            username: p.username,
            firstName: p.firstName,
            id: p.id || selectedAdminPlayer.id,
            tgId: p.tgId || p.id || selectedAdminPlayer.tgId || selectedAdminPlayer.id,
            notifyEnabled: p.notifyEnabled
        });
        const cached = adminUsersCache.find(x => String(x.id) === id || String(x.tgId) === id);
        if (cached) {
            cached.balance = p.balance;
            cached.totalDonated = p.totalDeposits;
            cached.totalWon = p.totalWon;
            cached.totalLost = p.totalLost;
            cached.casesInventory = p.casesInventory;
            cached.lastSeenAt = p.lastSeenAt;
        }
        adminRenderPlayerDetails(p);
        return true;
    } catch (e) {
        console.error('[admin/player]', e);
        if (seq === adminPlayerDetailsSeq) admShowLoadError(id, e?.message || 'Ошибка отображения');
        return false;
    }
}

function openAdminPlayerCard(u) {
    selectedAdminPlayer = u;
    const title = u.firstName || (u.username ? `@${String(u.username).replace(/^@+/, '')}` : `Игрок ${u.tgId}`);
    document.getElementById('admPlayerTitle').textContent = title;
    document.getElementById('admPlayerSub').textContent = u.username ? `@${String(u.username).replace(/^@+/, '')} • ID ${u.tgId}` : `ID ${u.tgId}`;
    document.getElementById('admSummaryName').textContent = title;
    document.getElementById('admSummaryTgId').textContent = String(u.tgId || u.id || '');
    document.getElementById('admSummaryLastSeen').textContent = formatLastSeen(u.lastSeenAt || 0);
    document.getElementById('admSummaryAva').textContent = (Array.from(String(u.firstName || u.username || 'U'))[0] || 'U').toUpperCase();
    document.getElementById('admSummaryBalance').innerHTML = `${formatStars(u.balance || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`;
    document.getElementById('admSummaryBonus').innerHTML = `0 <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`;
    document.getElementById('admSummaryDeposits').innerHTML = `${formatStars(u.totalDonated || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`;
    document.getElementById('admSummaryWithdraws').innerHTML = `${formatStars(u.totalWithdrawn || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`;
    document.getElementById('admSummaryProfit').innerHTML = '—';
    document.getElementById('admPlayerAmount').value = '';
    const realCb = document.getElementById('admAsRealDeposit');
    if (realCb) realCb.checked = false;
    const notifyCb = document.getElementById('admPlayerNotify');
    if (notifyCb) {
        notifyCb.checked = Boolean(u.notifyEnabled);
        notifyCb.onchange = async () => {
            try {
                await api('/api/admin/toggle-notify', { userId: String(u.id || u.tgId || ''), enabled: notifyCb.checked === true }, 15000);
            } catch (e) {
                notifyCb.checked = !notifyCb.checked;
            }
        };
    }
    admResetPlayerDetailsView();
    closeModals();
    document.getElementById('adminPlayerModal').classList.add('open');
    const giftSearch = document.getElementById('admGiftSearch');
    if (giftSearch) giftSearch.value = '';
    renderAdminGiftPicker();
    loadAdminPlayerDetails(u.id || u.tgId);
}

function adminRenderPlayerInventory(u) {
    const grid = document.getElementById('admInvGrid');
    const totalEl = document.getElementById('admInvTotal');
    if (!grid) return;
    const inv = Array.isArray(u.casesInventory) ? u.casesInventory : [];
    let total = 0;
    if (inv.length === 0) {
        grid.innerHTML = '<div class="adm-empty">Инвентарь пуст</div>';
        if (totalEl) totalEl.textContent = '0';
        return;
    }
    const itemsHtml = inv.map(it => {
        const g = GIFT_BY_ID[it.giftId] || {};
        const name = it.name || g.name || 'Подарок';
        const img = it.img || g.img || 'goldstar.webp';
        const value = Number(it.value || g.value || 0);
        total += value;
        return `<div class="adm-inv-item">
            <img class="adm-inv-img" src="${escapeHtml(img)}" alt="${escapeHtml(name)}">
            <div class="adm-inv-name">${escapeHtml(name)}</div>
            <div class="adm-inv-val">${formatStars(value)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
            <button class="adm-inv-remove" data-item-id="${escapeHtml(String(it.id || ''))}" title="Удалить подарок">✕</button>
        </div>`;
    }).join('');
    grid.innerHTML = itemsHtml;
    if (totalEl) totalEl.textContent = formatStars(total);
    grid.querySelectorAll('.adm-inv-remove').forEach(btn => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const itemId = btn.getAttribute('data-item-id');
            adminRemoveGift(itemId);
        };
    });
}

let adminRemoveGiftBusy = false;
async function adminRemoveGift(itemId) {
    if (!selectedAdminPlayer || adminRemoveGiftBusy || !itemId) return;
    const userId = adminSelectedUserId();
    if (!/^\d+$/.test(userId)) { showBanner('Не удалось определить ID игрока — откройте карточку заново', 'lose'); return; }
    if (!(await tgConfirm('Удалить этот подарок из инвентаря игрока?'))) return;
    adminRemoveGiftBusy = true;
    try {
        const res = await api('/api/admin/give-gift', {
            userId,
            username: selectedAdminPlayer.username || '',
            action: 'remove',
            itemId
        }, 20000);
        if (res && res.ok) {
            if (Array.isArray(res.casesInventory)) {
                selectedAdminPlayer.casesInventory = res.casesInventory;
                adminRenderPlayerInventory({ casesInventory: res.casesInventory });
            }
            showBanner('Подарок удалён', 'win', 2000);
            await loadAdminPlayerDetails(userId);
        } else {
            showBanner((res && res.error) || 'Ошибка удаления', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    } finally {
        adminRemoveGiftBusy = false;
    }
}
async function loadAdminPanelData() {
    if (adminTab === 'overview') return loadAdminOverview();
    if (adminTab === 'withdraws') return loadAdminWithdraws();
    if (adminTab === 'players') return loadAdminPlayers();
    if (adminTab === 'promo') return loadAdminPromos();
    if (adminTab === 'access') return loadAdminAccess();
}

async function loadAdminOverview(force = false) {
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.innerHTML = withGoldStars(val); };
    const setCB = (id, val) => { const el = document.getElementById(id); if (el) el.innerHTML = val; };
    try {
        const res = await api('/api/admin/stats', force ? { force: true } : {}, 20000);
        if (res && res.ok) {
            const netProfit = Number(res.netProfit) || 0;
            const profitEl = document.getElementById('admOverviewNetProfit');
            if (profitEl) {
                profitEl.innerHTML = `${netProfit >= 0 ? '+' : ''}${formatStars(netProfit)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
                profitEl.classList.toggle('neg', netProfit < 0);
            }
            const profitSub = document.getElementById('admOverviewProfitSub');
            if (profitSub) {
                profitSub.innerHTML = `Депозиты: <b>${formatStars(res.totalDonated)}</b> <img class="inline-star" src="goldstar.webp" alt="⭐"><span class="sep">•</span>Выплачено из них: <b>${formatStars(res.ownWithdrawnDone || 0)}</b> <img class="inline-star" src="goldstar.webp" alt="⭐"><span class="sep">•</span>Ждут выплаты: <b>${formatStars(res.ownWithdrawnPending || 0)}</b> <img class="inline-star" src="goldstar.webp" alt="⭐">`;
            }
            setText('admOverviewUsers', formatStars(res.usersCount || 0));
            setText('admOverviewOnline15', formatStars(res.online15m || 0));
            const onlineSub = document.getElementById('admOverviewOnlineSub');
            if (onlineSub) onlineSub.innerHTML = `за 24 ч <b>${formatStars(res.active24h || 0)}</b>`;
            setCB('admOverviewCasesBet', `${formatStars(Number((res.casesBank || {}).totalBet) || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐">`);
            setCB('admOverviewCasesOut', `${formatStars(Number((res.casesBank || {}).totalOut) || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐">`);
            setCB('admOverviewCasesPool', `${formatStars(Number((res.casesBank || {}).pool) || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐">`);
            setCB('admOverviewCasesProfit', `${formatStars(Number((res.casesBank || {}).houseProfit) || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐">`);
            setText('admOverviewTurnover', formatStars(res.totalWon || 0));
        }
    } catch (e) {
        const profitEl = document.getElementById('admOverviewNetProfit');
        if (profitEl) profitEl.textContent = 'Ошибка загрузки';
    }
}

async function loadAdminWithdraws() {
    const box = document.getElementById('admWithdrawsList');
    const countEl = document.getElementById('admWithdrawsPendingCount');
    if (!box) return;
    if (adminWithdrawsLoading) return;
    adminWithdrawsLoading = true;
    box.innerHTML = '<div class="adm-empty">Загрузка заявок...</div>';
    try {
        const res = await api('/api/admin/withdraws', { status: adminWithdrawsStatus, limit: adminWithdrawsLimit, offset: adminWithdrawsOffset }, 20000);
        if (res && res.ok) {
            const items = Array.isArray(res.items) ? res.items : [];
            if (adminWithdrawsOffset === 0) box.innerHTML = '';
            if (countEl) {
                const pending = Number(res.items && res.items.filter(it => String(it.status || '').toLowerCase() === 'pending').length || 0);
                countEl.textContent = `Ожидают: ${pending}`;
            }
            if (!items.length) {
                if (adminWithdrawsOffset === 0) box.innerHTML = '<div class="adm-empty">Заявок нет</div>';
            } else {
                items.forEach(w => {
                    const isCase = String(w.type || '') === 'cases';
                    const st = String(w.status || 'pending').toLowerCase();
                    const stCls = st === 'done' ? 'green' : (st === 'pending' ? 'gold' : 'muted');
                    const stLabel = st === 'done' ? 'Выплачено' : (st === 'pending' ? 'В ожидании' : st);
                    const name = w.username ? `@${escapeHtml(String(w.username).replace(/^@+/, ''))}` : (w.firstName || `ID ${w.tgId}`);
                    const gNames = withdrawalGiftNames(w);
                    const gTg = withdrawalGiftTgPrice(w);
                    const giftInfo = isCase
                        ? `<br><span style="font-size:11px;color:#8aa694;">Подарки: ${escapeHtml(gNames || '—')}${gTg > 0 ? ` · в Telegram: ${formatStars(gTg)} <img class="inline-star" src="goldstar.webp" alt="⭐">` : ''}</span>`
                        : '';
                    const hasReal = w.hasRealDeposit ? ' <span style="color:#10F296;font-weight:800;">• деп есть</span>' : '';
                    const when = admFormatDateTime(w.createdAt || w.ts);
                    const row = document.createElement('div');
                    row.className = 'adm-hist-row adm-wd-row';
                    row.innerHTML = `
                        <div style="flex:1;min-width:0;">
                            <div class="adm-hist-title">${escapeHtml(name)} <span class="adm-badge ${stCls}" style="font-size:9px;margin-left:6px;">${escapeHtml(stLabel)}</span></div>
                            <div class="adm-hist-sub">ID ${escapeHtml(w.tgId || '')}${hasReal} ${when ? '· ' + when : ''}${giftInfo}</div>
                        </div>
                        <div class="adm-hist-val gold">${formatStars(Number(w.amount || 0))} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
                        <button class="adm-btn green" style="height:36px;padding:0 10px;font-size:11px;" data-wd-id="${escapeHtml(String(w._docId || w.id || ''))}" data-wd-tgid="${escapeHtml(String(w.tgId || ''))}">✅ Подтвердить</button>
                    `;
                    box.appendChild(row);
                });
            }
            adminWithdrawsHasMore = Boolean(res.hasMore);
            const moreBtn = document.getElementById('admWithdrawsMoreBtn');
            // no more btn in withdraws for now; handled by hasMore
        }
    } catch (e) {
        if (adminWithdrawsOffset === 0) box.innerHTML = '<div class="adm-empty">Ошибка сети</div>';
    } finally {
        adminWithdrawsLoading = false;
    }
}

async function loadAdminPlayers() {
    const box = document.getElementById('admPlayersList');
    const moreRow = document.getElementById('admPlayersMoreRow');
    const moreBtn = document.getElementById('admPlayersMoreBtn');
    const countEl = document.getElementById('admPlayersCount');
    if (!box) return;
    if (adminPlayersLoading) return;
    adminPlayersLoading = true;
    if (adminPlayersOffset === 0) {
        adminUsersCache = [];
        box.innerHTML = '<div class="adm-empty">Загрузка игроков...</div>';
    }
    try {
        const res = await api('/api/admin/users', {
            search: adminPlayersSearch,
            filter: adminPlayersFilter,
            limit: adminPlayersLimit,
            offset: adminPlayersOffset
        }, 20000);
        if (res && res.ok) {
            const users = Array.isArray(res.users) ? res.users : [];
            users.forEach(u => adminUsersCache.push(u));
            renderAdminUsersList();
            if (countEl) countEl.textContent = adminPlayersSearch ? `найдено: ${adminUsersCache.length}` : `${adminUsersCache.length} игроков`;
            adminPlayersHasMore = Boolean(res.hasMore);
            if (moreRow) moreRow.style.display = adminPlayersHasMore ? '' : 'none';
        }
    } catch (e) {
        if (adminPlayersOffset === 0) box.innerHTML = '<div class="adm-empty">Ошибка сети</div>';
    } finally {
        adminPlayersLoading = false;
    }
}

function formatLastSeen(ts) {
    const n = Number(ts) || 0;
    if (!n) return '—';
    const d = new Date(n);
    const now = new Date();
    const diff = now - d;
    if (diff <= 15 * 60 * 1000) return '● Онлайн';
    const p = (x) => String(x).padStart(2, '0');
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes} мин назад`;
    const hours = Math.floor(diff / 3600000);
    if (hours < 24) return `${hours} ч назад`;
    const isToday = d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    if (isToday) return `сегодня в ${p(d.getHours())}:${p(d.getMinutes())}`;
    const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = d.getDate() === yesterday.getDate() && d.getMonth() === yesterday.getMonth() && d.getFullYear() === yesterday.getFullYear();
    if (isYesterday) return `вчера в ${p(d.getHours())}:${p(d.getMinutes())}`;
    return `${p(d.getDate())}.${p(d.getMonth() + 1)} в ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function switchAdminTab(tab) {
    const allowed = ['overview', 'withdraws', 'players', 'promo', 'access', 'gifts'];
    adminTab = allowed.includes(tab) ? tab : 'overview';
    const tabMap = {
        overview: ['admTabOverview', 'admPanelOverview'],
        withdraws: ['admTabWithdraws', 'admPanelWithdraws'],
        players: ['admTabPlayers', 'admPanelPlayers'],
        promo: ['admTabPromo', 'admPanelPromo'],
        access: ['admTabAccess', 'admPanelAccess'],
        gifts: ['admTabGifts', 'admPanelGifts']
    };
    Object.entries(tabMap).forEach(([key, [btnId, panelId]]) => {
        const btn = document.getElementById(btnId);
        const panel = document.getElementById(panelId);
        if (btn) btn.classList.toggle('active', adminTab === key);
        if (panel) panel.classList.toggle('active', adminTab === key);
    });
    admKeyboardBind();
    if (adminTab === 'overview' && !adminOverviewLoaded) { loadAdminOverview(); adminOverviewLoaded = true; }
    else if (adminTab === 'overview') loadAdminOverview();
    else if (adminTab === 'withdraws') loadAdminWithdraws();
    else if (adminTab === 'players') loadAdminPlayers();
    else if (adminTab === 'promo' && isAdminUser) loadAdminPromos();
    else if (adminTab === 'access' && isAdminUser) loadAdminAccess();
    else if (adminTab === 'gifts' && isAdminUser) loadAdminGifts();
}

function renderAdminPromosList() {
    const box = document.getElementById('admPromosList');
    if (!box) return;
    if (!adminPromosCache.length) {
        box.innerHTML = '<div class="top-row" style="justify-content:center; color:var(--muted);">Промокодов пока нет</div>';
        return;
    }
    box.innerHTML = '';
    adminPromosCache.forEach(p => {
        const row = document.createElement('div');
        row.className = 'adm-user-row';
        const typeLabel = p.type === 'deposit_pct'
            ? `+${formatStars(Number(p.value) || 0)}% к депо`
            : `+${formatStars(Number(p.value) || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
        row.innerHTML = `
            <span class="adm-u-info">
                <div class="adm-u-name">${escapeHtml(p.code)}</div>
                <div class="adm-u-sub">${typeLabel} • Использовано: ${formatStars(Number(p.usedCount) || 0)} / ${formatStars(Number(p.maxUses) || 0)} • Вейджер x${Number(p.wagerMult) || 0}</div>
            </span>
            <button type="button" class="fin-inline-btn ghost" style="height:32px; padding:0 10px; font-size:11px;">${p.active ? 'Откл' : 'Вкл'}</button>
        `;
        row.querySelector('button').onclick = async (e) => {
            e.stopPropagation();
            await toggleAdminPromo(p);
        };
        box.appendChild(row);
    });
}

async function loadAdminPromos() {
    const box = document.getElementById('admPromosList');
    if (!box || !isAdminUser || adminTab !== 'promo') return;
    box.innerHTML = '<div class="top-row" style="justify-content:center; color:var(--muted);">Загрузка промокодов...</div>';
    try {
        const res = await api('/api/admin/promos');
        if (!res.ok) {
            box.innerHTML = `<div class="top-row" style="justify-content:center; text-align:center; color:var(--muted);">${escapeHtml(res.error || 'Ошибка загрузки')}</div>`;
            return;
        }
        adminPromosCache = Array.isArray(res.promos) ? res.promos : (Array.isArray(res.items) ? res.items : (Array.isArray(res) ? res : []));
        renderAdminPromosList();
        await loadAdminPromoConfig();
    } catch (e) {
        box.innerHTML = '<div class="top-row" style="justify-content:center; color:var(--muted);">Ошибка сети</div>';
    }
}

async function loadAdminPromoConfig() {
    try {
        const res = await api('/api/admin/promo-config');
        if (res.ok) {
            const hh = document.getElementById('admHappyHourPct');
            const hhToggle = document.getElementById('admHappyHourToggle');
            const hhVal = Number(res.happyHourPct || 0);
            if (hh) hh.value = hhVal;
            if (hhToggle) hhToggle.checked = hhVal > 0;
            syncBroadcastTemplate(false);
        }
    } catch (e) {}
}

function syncBroadcastTemplate(force = false) {
    const el = document.getElementById('admBroadcastText');
    if (!el) return;
    if (el.dataset.dirty === '1' && !force) return;
    const hh = document.getElementById('admHappyHourPct');
    const pct = hh ? Number(hh.value) || 0 : 0;
    if (pct > 0) {
        el.value = `⚡ Действует Счастливый час (+${pct}% к пополнению)!\n\nНЕ ПРОПУСТИ — заходи и забирай бонус прямо сейчас 👇`;
    } else {
        el.value = `⚡ Действует Счастливый час!\n\nНЕ ПРОПУСТИ — заходи и начинай выигрывать прямо сейчас 👇`;
    }
}

async function createAdminPromo() {
    if (!isAdminUser) { showBanner('Доступ запрещён', 'lose'); return; }
    const codeInput = document.getElementById('admPromoCode');
    const valueInput = document.getElementById('admPromoValue');
    const maxUsesInput = document.getElementById('admPromoMaxUses');
    const wagerInput = document.getElementById('admPromoWager');
    const code = String(codeInput?.value || '').trim().toUpperCase();
    const type = document.getElementById('admPromoType')?.value === 'deposit_pct' ? 'deposit_pct' : 'stars';
    const value = Number(valueInput?.value) || 0;
    const maxUses = Math.max(1, Math.floor(Number(maxUsesInput?.value) || 50));
    const wagerMult = Math.max(0, Number(wagerInput?.value) || 0);
    if (!code || value <= 0) { showBanner('Укажите код и значение', 'lose'); return; }
    const btn = document.getElementById('adminCreatePromoBtn');
    if (btn) btn.disabled = true;
    try {
        const res = await api('/api/admin/promo', { code, type, value, maxUses, wagerMult, active: true });
        if (res.ok) {
            showBanner('Промокод создан', 'win');
            if (codeInput) codeInput.value = '';
            if (valueInput) valueInput.value = '';
            await loadAdminPromos();
        } else {
            showBanner(res.error || 'Ошибка создания', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    } finally {
        if (btn) btn.disabled = false;
    }
}

async function toggleAdminPromo(p) {
    try {
        const res = await api('/api/admin/promo', {
            code: p.code,
            type: p.type,
            value: Number(p.value) || 0,
            maxUses: Number(p.maxUses) || 0,
            wagerMult: Number(p.wagerMult) || 0,
            active: !p.active
        });
        if (res.ok) {
            showBanner(p.active ? 'Промокод отключён' : 'Промокод включён', 'win');
            await loadAdminPromos();
        } else {
            showBanner(res.error || 'Ошибка', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    }
}

async function saveAdminPromoConfig() {
    const hh = document.getElementById('admHappyHourPct');
    const hhPct = hh ? Number(hh.value) || 0 : 0;
    try {
        const res = await api('/api/admin/promo-config', { happyHourPct: hhPct });
        if (res.ok) {
            happyHourPct = Number(res.happyHourPct ?? hhPct) || 0;
            document.querySelectorAll('.hh-pct-num').forEach(el => el.textContent = String(happyHourPct));
            document.querySelectorAll('.hh-img-banner').forEach(el => el.style.display = happyHourPct > 0 ? 'flex' : 'none');
            updateFirstDepositPreview();
            showBanner('Акции сохранены', 'win');
        } else {
            showBanner(res.error || 'Ошибка сохранения', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    }
}

async function broadcastSend({ testOnly = false, offset = 0, limit = 20 } = {}) {
    const textEl = document.getElementById('admBroadcastText');
    const text = String(textEl ? textEl.value : '').trim();
    if (!text) { showBanner('Введите текст сообщения', 'lose'); return; }
    const btn = document.getElementById('admBroadcastBtn');
    const testBtn = document.getElementById('admBroadcastTestBtn');
    const status = document.getElementById('admBroadcastStatus');
    const origBtnText = btn ? btn.textContent : '';
    let totalSent = 0;
    let totalFailed = 0;
    let totalUsers = 0;
    let curOffset = offset;
    let hadError = false;

    const setBusy = (busy) => {
        if (btn) {
            btn.disabled = busy;
            if (busy) {
                btn.textContent = testOnly ? 'Отправка теста...' : 'Отправка...';
            } else {
                btn.textContent = origBtnText;
            }
        }
        if (testBtn) testBtn.disabled = busy;
        if (textEl) textEl.disabled = busy;
        if (status) {
            status.style.display = '';
            if (busy) status.textContent = testOnly ? 'Отправка теста...' : 'Запуск рассылки...';
        }
    };

    setBusy(true);
    try {
        while (true) {
            const res = await api('/api/admin/broadcast', { text, testOnly, offset: curOffset, limit }, 20000);
            if (!res || !res.ok) {
                hadError = true;
                showBanner(res ? (res.error || 'Ошибка рассылки') : 'Ошибка рассылки', 'lose');
                break;
            }
            totalUsers = res.total || 0;
            totalSent += res.sent || 0;
            totalFailed += res.failed || 0;
            const processed = res.processed || 0;
            if (status) status.textContent = `Отправка: ${processed} / ${totalUsers} (доставлено: ${totalSent})...`;
            if (res.done || testOnly || processed <= curOffset) break;
            curOffset = processed;
        }
        if (!hadError && !testOnly && status) {
            status.textContent = `Рассылка завершена: доставлено ${totalSent}, не дошло ${totalFailed}`;
            status.style.display = '';
        }
        if (!hadError && !testOnly) {
            showBanner(`Рассылка завершена: доставлено ${totalSent}, не дошло ${totalFailed}`, 'win', 3500);
        } else if (!hadError && testOnly) {
            if (totalSent > 0) showBanner('Тест отправлен вам в бота ✅', 'win');
            else showBanner('Тест не доставлен. Нажмите /start в боте.', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети при рассылке', 'lose');
    } finally {
        setBusy(false);
    }
}

document.getElementById('admBroadcastTestBtn')?.addEventListener('click', () => {
    if (!isAdminUser) { showBanner('Доступ запрещён', 'lose'); return; }
    const text = String(document.getElementById('admBroadcastText')?.value || '').trim();
    if (!text) { showBanner('Введите текст сообщения', 'lose'); return; }
    broadcastSend({ testOnly: true });
});

document.getElementById('admBroadcastBtn')?.addEventListener('click', async () => {
    if (!isAdminUser) { showBanner('Доступ запрещён', 'lose'); return; }
    const text = String(document.getElementById('admBroadcastText')?.value || '').trim();
    if (!text) { showBanner('Введите текст сообщения', 'lose'); return; }
    if (!await tgConfirm('Отправить это сообщение всем игрокам в Telegram?')) return;
    broadcastSend({ testOnly: false, offset: 0, limit: 20 });
});

document.getElementById('admBroadcastText')?.addEventListener('input', (e) => {
    const el = e.target;
    el.dataset.dirty = el.value.trim() ? '1' : '';
});

function adminSelectedUserId() {
    if (!selectedAdminPlayer) return '';
    return String(selectedAdminPlayer.id || selectedAdminPlayer.tgId || '');
}
function setAdminPlayerBalanceUI(value) {
    const html = `${formatStars(value)} <img class="inline-star" src="goldstar.webp" alt="⭐" style="width:13px;height:13px;vertical-align:-1px;">`;
    const summary = document.getElementById('admSummaryBalance');
    if (summary) summary.innerHTML = html;
    const legacy = document.getElementById('admPBalance');
    if (legacy) legacy.innerHTML = html;
}
let adminBalanceBusy = false;
async function adminChangePlayerBalance(sign) {
    if (!selectedAdminPlayer || adminBalanceBusy) return;
    const raw = Math.abs(Number(document.getElementById('admPlayerAmount').value) || 0);
    if (!raw) { showBanner('Введите сумму ⭐', 'lose'); return; }
    const amount = sign * raw;
    const asRealDeposit = sign > 0 && Boolean(document.getElementById('admAsRealDeposit')?.checked);
    const userId = adminSelectedUserId();
    if (!/^\d+$/.test(userId)) { showBanner('Не удалось определить ID игрока — откройте карточку заново', 'lose'); return; }
    adminBalanceBusy = true;
    const giveBtn = document.getElementById('admPlayerGiveBtn');
    const takeBtn = document.getElementById('admPlayerTakeBtn');
    if (giveBtn) giveBtn.disabled = true;
    if (takeBtn) takeBtn.disabled = true;
    try {
        const res = await api('/api/admin/give', {
            userId,
            username: selectedAdminPlayer.username || '',
            amount,
            asRealDeposit
        }, 25000);
        if (res && res.ok) {
            selectedAdminPlayer.balance = res.newBalance;
            selectedAdminPlayer.tgId = selectedAdminPlayer.tgId || userId;
            const cached = adminUsersCache.find(x => String(x.id) === userId || String(x.tgId) === userId || (selectedAdminPlayer.username && x.username === selectedAdminPlayer.username));
            if (cached) cached.balance = res.newBalance;
            setAdminPlayerBalanceUI(res.newBalance);
            const amtEl = document.getElementById('admPlayerAmount');
            if (amtEl) amtEl.value = '';
            renderAdminUsersList();
            showBanner(`Баланс обновлён: ${formatStars(res.newBalance)} ⭐`, 'win');
            loadAdminPlayerDetails(userId);
            const myUn = (tg?.initDataUnsafe?.user?.username || '').toLowerCase();
            const myId = tg?.initDataUnsafe?.user?.id;
            if ((myId && String(userId) === String(myId)) || (myUn && res.username === myUn)) {
                applyServerBalance(res.newBalance, true);
            }
        } else {
            showBanner((res && res.error) || 'Ошибка', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    } finally {
        adminBalanceBusy = false;
        if (giveBtn) giveBtn.disabled = false;
        if (takeBtn) takeBtn.disabled = false;
    }
}

async function adminResetPlayerCycle() {
    if (!selectedAdminPlayer) return;
    const confirmed = await tgConfirm('Сбросить баланс и круг игрока? Баланс станет 0 ⭐, круг начнётся заново.');
    if (!confirmed) return;
    const userId = adminSelectedUserId();
    try {
        const res = await api('/api/admin/give', {
            userId,
            amount: 0,
            resetCycle: true
        });
        if (res.ok) {
            const newBalance = Number(res.newBalance ?? 0);
            selectedAdminPlayer.balance = newBalance;
            const cached = adminUsersCache.find(x => String(x.id) === String(userId) || (selectedAdminPlayer.username && x.username === selectedAdminPlayer.username));
            if (cached) cached.balance = newBalance;
            setAdminPlayerBalanceUI(newBalance);
            const amtEl = document.getElementById('admPlayerAmount');
            if (amtEl) amtEl.value = '';
            renderAdminUsersList();
            showBanner('Баланс и круг игрока обнулены', 'win');
            loadAdminPlayerDetails(userId);
            const myTgId = tg?.initDataUnsafe?.user?.id;
            if (myTgId && String(userId) === String(myTgId)) {
                applyServerBalance(newBalance, true);
            }
        } else {
            showBanner(res.error || 'Ошибка сброса', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    }
}

async function adminResetPlayerWager() {
    if (!selectedAdminPlayer) return;
    const userId = adminSelectedUserId();
    if (!userId) return;
    const confirmed = await tgConfirm('Сбросить вейджер игрока? requiredWager станет 0, игрок сможет выводить средства без отыгрыша.');
    if (!confirmed) return;
    const btn = document.getElementById('admPlayerResetWagerBtn');
    if (btn) btn.disabled = true;
    try {
        const res = await api('/api/admin/give', {
            userId,
            amount: 0,
            resetWager: true
        });
        if (res && res.ok) {
            const cached = adminUsersCache.find(x => String(x.id) === userId);
            if (cached) cached.requiredWager = 0;
            if (selectedAdminPlayer) selectedAdminPlayer.requiredWager = 0;
            showBanner('Вейджер сброшен: 0 ⭐', 'win');
            const refreshed = await loadAdminPlayerDetails(userId);
            if (!refreshed && btn) btn.disabled = false;
        } else {
            showBanner((res && res.error) || 'Ошибка сброса вейджера', 'lose');
            if (btn) btn.disabled = false;
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
        if (btn) btn.disabled = false;
    }
}

/* ===== Вывод подарками ===== */
const WITHDRAW_MIN = 15;
const DEPOSIT_MIN = 15;
const withdrawInput = document.getElementById('withdrawInput');
const withdrawErrorEl = document.getElementById('withdrawError');
const withdrawSubmitBtn = document.getElementById('withdrawSubmitBtn');
const withdrawChips = document.getElementById('withdrawChips');
const withdrawGiftSelection = document.getElementById('withdrawGiftSelection');
const withdrawAmountLabel = document.getElementById('withdrawAmountLabel');
const withdrawAmountRow = document.getElementById('withdrawAmountRow');
const withdrawGiftList = document.getElementById('withdrawGiftList');
const withdrawGiftBudgetEl = document.getElementById('withdrawGiftBudget');
const withdrawGiftSummaryEl = document.getElementById('withdrawGiftSummary');
const withdrawGiftRemainingEl = document.getElementById('withdrawGiftRemaining');
const withdrawGiftErrorEl = document.getElementById('withdrawGiftError');
const withdrawGiftConfirmBtn = document.getElementById('withdrawGiftConfirmBtn');
const withdrawGiftBackBtn = document.getElementById('withdrawGiftBackBtn');
let withdrawBusy = false;
let selectedWithdrawGifts = [];
let withdrawAvailableGifts = [];
let withdrawGiftBudget = 0;
function resetWithdrawGiftSelectionUI() {
    selectedWithdrawGifts = [];
    withdrawAvailableGifts = [];
    withdrawGiftBudget = 0;
    if (withdrawGiftErrorEl) withdrawGiftErrorEl.textContent = '';
    if (withdrawGiftList) withdrawGiftList.innerHTML = '';
    if (withdrawGiftSelection) {
        withdrawGiftSelection.style.display = 'none';
        withdrawGiftSelection.setAttribute('aria-hidden', 'true');
    }
    if (withdrawSubmitBtn) withdrawSubmitBtn.style.display = '';
    if (withdrawChips) withdrawChips.style.display = '';
    if (withdrawInput) withdrawInput.style.display = '';
    if (withdrawAmountLabel) withdrawAmountLabel.style.display = '';
    if (withdrawAmountRow) withdrawAmountRow.style.display = '';
    const maxBtn = document.getElementById('withdrawMaxBtn');
    if (maxBtn) maxBtn.style.display = '';
}
function setWithdrawError(t) { withdrawErrorEl.innerHTML = withGoldStars(t || ''); }
function getClientWithdrawable() {
    const b = Number(balance) || 0;
    const locked = Number(lockedBonusBalance) || 0;
    if (locked <= 0) return Math.floor(b);
    if (firstDepositUnlockTarget > 0 && b >= firstDepositUnlockTarget) return Math.floor(b);
    return Math.floor(Math.max(0, b - locked));
}
document.getElementById('withdrawMaxBtn').onclick = () => {
    withdrawInput.value = getClientWithdrawable();
    setWithdrawError('');
    updateWithdrawSubmitBtn();
};
withdrawInput.addEventListener('input', () => setWithdrawError(''));
const closeWithdrawGiftModal = () => {
    resetWithdrawGiftSelectionUI();
    setWithdrawError('');
    updateWithdrawGiftSummary();
};
withdrawGiftBackBtn.onclick = closeWithdrawGiftModal;
document.getElementById('withdrawGiftCloseBtn')?.addEventListener('click', closeWithdrawGiftModal);
withdrawGiftSelection?.addEventListener('click', (e) => {
    if (e.target === withdrawGiftSelection) closeWithdrawGiftModal();
});
withdrawGiftConfirmBtn.onclick = confirmGiftWithdraw;
async function submitWithdraw() {
    if (withdrawBusy) return;
    const amount = Math.floor(Number(withdrawInput.value) || 0);
    if (amount < WITHDRAW_MIN) { setWithdrawError(`Минимальный вывод — ${WITHDRAW_MIN} ⭐`); hapticNotify('error'); return; }
    const avail = getClientWithdrawable();
    if (amount > avail) {
        const hint = lockedBonusBalance > 0
            ? (firstDepositUnlockTarget > 0 ? ` (бонус ${formatStars(lockedBonusBalance)} ⭐ сгорит; дойдите до баланса ${formatStars(firstDepositUnlockTarget)} ⭐, чтобы вывести всё)` : ` (бонус ${formatStars(lockedBonusBalance)} ⭐ сгорит)`)
            : '';
        setWithdrawError(`Доступно к выводу: ${avail} ⭐${hint}`);
        hapticNotify('error');
        return;
    }
    if (!tg?.initData) { setWithdrawError('Откройте игру в Telegram'); return; }
    const pendingBon = Number(window.currentBonusBalance || 0);
    if (pendingBon > 0 || lockedBonusBalance > 0) {
        const msg = pendingBon > 0
            ? `Отложенный бонус ${formatStars(pendingBon)} ⭐ не выводится и сгорит при выводе. Продолжить?`
            : `Неотыгранный бонус ${formatStars(lockedBonusBalance)} ⭐ сгорит при выводе. Продолжить?`;
        const okGo = await tgConfirm(msg);
        if (!okGo) return;
    }
    withdrawBusy = true; withdrawSubmitBtn.disabled = true;
    withdrawSubmitBtn.textContent = 'Загрузка подарков...';
    try {
        const data = await api('/api/withdraw', { amount });
        if (data && data.ok) {
            if (data.withdrawId) {
                if (data.balance !== undefined) applyServerBalance(data.balance, true);
                withdrawableBalance = Number(data.withdrawable ?? data.balance ?? withdrawableBalance);
                lockedBonusBalance = 0;
                if (data.bonusTargetBalance !== undefined) bonusTargetBalance = Number(data.bonusTargetBalance) || 0;
                window.currentBonusBalance = Number(data.bonusBalance || 0);
                pendingBonusWagerRequired = 0;
                pendingBonusWagerProgress = 0;
                renderPendingBonusInfo();
                updateWithdrawWagerBox();
                if (Array.isArray(data.withdraws)) { myWithdraws = data.withdraws; renderWithdrawHistory(); }
                closeModals();
                hapticNotify('success');
                const forfeited = Number(data.forfeitedBonus || 0);
                showBanner(forfeited > 0 ? `Заявка отправлена! Бонус ${formatStars(forfeited)} ⭐ сгорел.` : 'Заявка на вывод отправлена!', 'win', 2600);
            } else if (Array.isArray(data.available)) {
                withdrawBusy = false; withdrawSubmitBtn.disabled = false;
                selectedWithdrawGifts = [];
                withdrawGiftBudget = Number(data.amount) || 0;
                withdrawGiftBudgetEl.textContent = String(withdrawGiftBudget);
                withdrawAvailableGifts = Array.isArray(data.available) ? data.available : [];
                if (withdrawGiftErrorEl) withdrawGiftErrorEl.textContent = '';
                setWithdrawError('');
                renderWithdrawGifts(withdrawAvailableGifts, withdrawGiftBudget);
                withdrawSubmitBtn.style.display = 'none';
                withdrawChips.style.display = 'none';
                withdrawInput.style.display = 'none';
                if (withdrawAmountLabel) withdrawAmountLabel.style.display = 'none';
                if (withdrawAmountRow) withdrawAmountRow.style.display = 'none';
                document.getElementById('withdrawMaxBtn').style.display = 'none';
                withdrawGiftSelection.style.display = 'flex';
                withdrawGiftSelection.setAttribute('aria-hidden', 'false');
                if (withdrawGiftList) withdrawGiftList.scrollTop = 0;
                updateWithdrawGiftSummary();
            } else {
                if (!isSuppressedError(data && data.error)) setWithdrawError((data && data.error) || 'Не удалось отправить заявку');
                hapticNotify('error');
            }
        } else {
            if (!isSuppressedError(data && data.error)) setWithdrawError((data && data.error) || 'Не удалось отправить заявку');
            hapticNotify('error');
        }
    } catch (e) {
        setWithdrawError('Ошибка соединения, попробуйте ещё раз');
        hapticNotify('error');
    } finally {
        if (!withdrawGiftSelection.style.display || withdrawGiftSelection.style.display === 'none') {
            withdrawBusy = false; withdrawSubmitBtn.disabled = false; updateWithdrawSubmitBtn();
            withdrawSubmitBtn.textContent = 'Вывести';
        }
    }
}
async function confirmGiftWithdraw() {
    if (withdrawBusy) return;
    if (selectedWithdrawGifts.length === 0) { if (withdrawGiftErrorEl) withdrawGiftErrorEl.textContent = 'Выберите хотя бы один подарок'; hapticNotify('error'); return; }
    const amount = withdrawGiftBudget || Math.floor(Number(withdrawInput.value) || 0);
    withdrawBusy = true; withdrawGiftConfirmBtn.disabled = true;
    withdrawGiftConfirmBtn.textContent = 'Отправка...';
    try {
        const data = await api('/api/withdraw', { amount, giftIds: selectedWithdrawGifts.map(g => g.giftId) });
        if (data && data.ok) {
            if (data.balance !== undefined) applyServerBalance(data.balance, true);
            withdrawableBalance = Number(data.withdrawable ?? data.balance ?? withdrawableBalance);
            lockedBonusBalance = 0;
            window.currentBonusBalance = Number(data.bonusBalance || 0);
            pendingBonusWagerRequired = 0;
            pendingBonusWagerProgress = 0;
            renderPendingBonusInfo();
            updateWithdrawWagerBox();
            if (Array.isArray(data.withdraws)) { myWithdraws = data.withdraws; renderWithdrawHistory(); }
            resetWithdrawGiftSelectionUI();
            closeModals();
            hapticNotify('success');
            const forfeited = Number(data.forfeitedBonus || 0);
            showBanner(forfeited > 0 ? `Заявка отправлена! Бонус ${formatStars(forfeited)} ⭐ сгорел.` : 'Заявка на вывод подарками отправлена!', 'win', 2600);
        } else {
            const msg = (data && data.error) || 'Не удалось отправить заявку';
            if (withdrawGiftErrorEl) withdrawGiftErrorEl.textContent = msg;
            if (!isSuppressedError(data && data.error)) setWithdrawError(msg);
            hapticNotify('error');
        }
    } catch (e) {
        if (withdrawGiftErrorEl) withdrawGiftErrorEl.textContent = 'Ошибка соединения, попробуйте ещё раз';
        setWithdrawError('Ошибка соединения, попробуйте ещё раз');
        hapticNotify('error');
    } finally {
        withdrawBusy = false; withdrawGiftConfirmBtn.disabled = false;
        withdrawGiftConfirmBtn.textContent = 'Оформить вывод подарками →';
        updateWithdrawGiftSummary();
    }
}
function withdrawalGiftNames(w) {
    if (!w) return '';
    if (Array.isArray(w.gifts) && w.gifts.length) {
        return w.gifts.map(g => (g && (g.name || g.giftId)) || '').filter(Boolean).join(', ');
    }
    if (w.giftNames) return String(w.giftNames);
    if (w.giftName) return String(w.giftName);
    if (Array.isArray(w.giftIds) && w.giftIds.length) return w.giftIds.map(id => (CASE_GIFTS.find(g => g.id === id)?.name || id)).join(', ');
    return w.giftId ? String(w.giftId) : '';
}
function withdrawalGiftTgPrice(w) {
    if (!w) return 0;
    if (Number(w.tgPrice) > 0) return Number(w.tgPrice);
    if (Array.isArray(w.gifts) && w.gifts.length) {
        return +w.gifts.reduce((s, g) => s + Number((g && g.tgPrice) || 0), 0).toFixed(2);
    }
    return 0;
}
function withdrawGiftCost(g) {
    return Number((g && (g.tgPrice || g.value)) || 0);
}
function renderWithdrawGifts(available, budget) {
    const b = Number(budget) || 0;
    if (!withdrawGiftList) return;
    const selectedTotal = selectedWithdrawGifts.reduce((s, x) => s + withdrawGiftCost(x), 0);
    const remaining = Math.max(0, +(b - selectedTotal).toFixed(2));
    withdrawGiftList.innerHTML = '';
    if (!Array.isArray(available) || available.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'wdg-empty';
        empty.innerHTML = withGoldStars(`Для суммы ${b} ⭐ пока нет подходящих подарков. Уменьшите сумму или выберите обычный вывод звёзд.`);
        withdrawGiftList.appendChild(empty);
        return;
    }
    for (const g of available) {
        const val = withdrawGiftCost(g);
        const selected = selectedWithdrawGifts.some(sg => sg.giftId === g.giftId);
        const tooBig = !selected && val > remaining;
        const el = document.createElement('div');
        el.className = 'wdg-item' + (selected ? ' selected' : '') + (tooBig ? ' disabled' : '');
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', tooBig ? '-1' : '0');
        el.setAttribute('aria-pressed', selected ? 'true' : 'false');
        el.title = tooBig ? `Не хватает ${val - remaining} ⭐ до остатка бюджета` : (selected ? 'Нажмите, чтобы убрать' : 'Нажмите, чтобы выбрать');
        el.innerHTML = (selected ? '<span class="wdg-item-check" aria-hidden="true">✓</span>' : '')
            + `<img class="wdg-item-img" src="${escapeHtml(g.img || 'goldstar.webp')}" alt="" loading="lazy" draggable="false">`
            + `<div class="wdg-item-name">${escapeHtml(g.name || '')}</div>`
            + `<div class="wdg-item-price">${val} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>`
            + (Number(g.value || 0) !== val ? `<div class="wdg-item-nom">номинал ${Number(g.value || 0)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>` : '');
        if (!tooBig) {
            el.onclick = () => toggleWithdrawGift(g);
            el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleWithdrawGift(g); } };
        }
        withdrawGiftList.appendChild(el);
    }
}
function toggleWithdrawGift(g) {
    const idx = selectedWithdrawGifts.findIndex(sg => sg.giftId === g.giftId);
    if (idx >= 0) {
        selectedWithdrawGifts.splice(idx, 1);
        if (withdrawGiftErrorEl) withdrawGiftErrorEl.textContent = '';
    } else {
        const total = +(selectedWithdrawGifts.reduce((s, x) => s + withdrawGiftCost(x), 0) + withdrawGiftCost(g)).toFixed(2);
        const budget = Number(withdrawGiftBudget || withdrawGiftBudgetEl?.textContent || 0);
        if (total > budget) {
            if (withdrawGiftErrorEl) withdrawGiftErrorEl.innerHTML = withGoldStars(`Не хватает ${total - budget} ⭐: сумма выбранных подарков не может превышать ${budget} ⭐`);
            hapticNotify('error'); return;
        }
        selectedWithdrawGifts.push(g);
        if (withdrawGiftErrorEl) withdrawGiftErrorEl.textContent = '';
    }
    renderWithdrawGifts(withdrawAvailableGifts, withdrawGiftBudget);
    updateWithdrawGiftSummary();
}
function updateWithdrawGiftSummary() {
    const count = selectedWithdrawGifts.length;
    const total = +selectedWithdrawGifts.reduce((s, g) => s + withdrawGiftCost(g), 0).toFixed(2);
    const budget = Number(withdrawGiftBudget || withdrawGiftBudgetEl?.textContent || 0);
    const remaining = Math.max(0, +(budget - total).toFixed(2));
    if (withdrawGiftSummaryEl) {
        withdrawGiftSummaryEl.innerHTML = withGoldStars(`Выбрано: ${count} ${count === 1 ? 'подарок' : (count >= 2 && count <= 4 ? 'подарка' : 'подарков')} · ${total} ⭐`);
    }
    if (withdrawGiftRemainingEl) {
        if (count > 0 && total < WITHDRAW_MIN) {
            withdrawGiftRemainingEl.innerHTML = withGoldStars(`До минимального вывода ${WITHDRAW_MIN} ⭐ не хватает ${+(WITHDRAW_MIN - total).toFixed(2)} ⭐`);
            withdrawGiftRemainingEl.style.color = '#ffb020';
        } else {
            withdrawGiftRemainingEl.innerHTML = withGoldStars(`Остаток бюджета: ${remaining} ⭐ из ${budget} ⭐`);
            withdrawGiftRemainingEl.style.color = '#8b95a7';
        }
    }
    const notEnough = count === 0 || total < WITHDRAW_MIN;
    if (withdrawGiftConfirmBtn) {
        withdrawGiftConfirmBtn.disabled = notEnough || withdrawBusy;
        withdrawGiftConfirmBtn.style.opacity = notEnough ? '0.5' : '1';
        withdrawGiftConfirmBtn.textContent = 'Оформить вывод подарками →';
    }
}
window._withdrawAvailableGifts = [];
withdrawSubmitBtn.onclick = submitWithdraw;
withdrawInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitWithdraw(); });

const tgUser = tg?.initDataUnsafe?.user;
if (tgUser) {
    document.getElementById('menuUserName').textContent = tgUser.username ? `@${tgUser.username}` : (tgUser.first_name || 'Игрок');
    const av = document.getElementById('menuAvatar');
    if (tgUser.photo_url) av.innerHTML = `<img src="${escapeHtml(tgUser.photo_url)}" alt="">`;
    else av.textContent = (tgUser.first_name || 'W')[0].toUpperCase();
}
updateReferralCard();

// Support buttons open in-app chat with administration
function openSupportLink() {
    openSupportChat();
}
document.getElementById('navSupportBtn')?.addEventListener('click', openSupportChat);
document.getElementById('navSupportBtnSettings')?.addEventListener('click', () => { closeSettingsPanel(); openSupportChat(); });
document.getElementById('adminSupportBtnSettings')?.addEventListener('click', () => { closeSettingsPanel(); openAdminSupportChat(); });

// Admin button in profile top row
document.getElementById('adminOpenBtn')?.addEventListener('click', () => {
    closeModals();
    switchAdminTab('overview');
    document.getElementById('adminModal').classList.add('open');
    loadAdminPanelData();
});

document.getElementById('howToBtn').onclick = () => { closeModals(); document.getElementById('howModal').classList.add('open'); };
document.getElementById('menuTopBtn').onclick = () => {
    closeSettingsPanel();
    closeModals();
    const box = document.getElementById('topListBox');
    const top = buildDeduplicatedTop(topWinsList);
    box.innerHTML = '';
    if (!top.length) {
        box.innerHTML = '<div class="top-row" style="justify-content:center; color:var(--muted);">Пока нет выигрышей</div>';
    } else {
        top.forEach((it, i) => {
            const rawName = it.username ? String(it.username) : (it.firstName || `Игрок ${it.userId || ''}`);
            const name = it.username ? (rawName.startsWith('@') ? rawName : `@${rawName}`) : rawName;
            const multText = (it.mult !== undefined && it.mult !== null)
                ? ` <span style="font-size:10px; color:#8b95a7;">(x${Number(it.mult).toFixed(2)})</span>`
                : '';
            const row = document.createElement('div');
            row.className = 'top-row';
            row.innerHTML = `<span>${i + 1}. ${escapeHtml(name)}</span><span style="color:#ffd04a;">${formatStars(it.win)} <img class="inline-star" src="goldstar.webp" alt="⭐">${multText}</span>`;
            box.appendChild(row);
        });
    }
    document.getElementById('topModal').classList.add('open');
};

function openCashierTab(tab) {
    if (pickaxeBusy) { showAppToast('Сначала завершите активный раунд'); return; }
    if (!checkNavLock('cashier')) return;
    closeModals();
    document.getElementById('cashierModal').classList.add('open');
    switchCashierTab(tab);
    authUser();
}
function updateWithdrawWagerBox() {
    const bonusBox = document.getElementById('withdrawBonusTargetBox');
    const bonusText = document.getElementById('withdrawBonusTargetText');
    if (bonusBox && bonusText) {
        if (bonusTargetBalance > 0) {
            bonusText.innerHTML = withGoldStars(`${formatStars(balance)} / ${formatStars(bonusTargetBalance)} ⭐`);
            bonusBox.style.display = 'block';
        } else {
            bonusBox.style.display = 'none';
        }
    }
    const hint = document.getElementById('withdrawDonationHint');
    if (hint) {
        if (minDonatedToWithdraw > 0 && userTotalDonated < minDonatedToWithdraw) {
            hint.innerHTML = `Для вывода нужно пополнение от <b style="color:#fff;">${formatStars(minDonatedToWithdraw)} <img class="inline-star" src="goldstar.webp" alt="⭐"></b> <span style="color:#8b95a7;">(сейчас внесено ${formatStars(userTotalDonated)} <img class="inline-star" src="goldstar.webp" alt="⭐">)</span>`;
            hint.style.display = 'block';
        } else {
            hint.style.display = 'none';
            hint.innerHTML = '';
        }
    }
    const streakLockHint = document.getElementById('withdrawStreakLockHint');
    if (streakLockHint) {
        streakLockHint.style.display = streakLockUntilDay7 ? 'block' : 'none';
    }
    const box = document.getElementById('withdrawWagerBox');
    if (!box) return;
    const bonusBalNow = Number(window.currentBonusBalance || 0);
    // Отыгрыш отложенного бонуса: реальные ставки засчитываются в прогресс,
    // после выполнения бонус переводится в реальные Stars.
    if (bonusBalNow > 0 && pendingBonusWagerRequired > 0) {
        box.style.display = 'block';
        const txt = document.getElementById('withdrawWagerText');
        if (txt) txt.innerHTML = withGoldStars(`${formatStars(Math.min(pendingBonusWagerProgress, pendingBonusWagerRequired))} / ${formatStars(pendingBonusWagerRequired)} ⭐`);
        const fill = document.getElementById('withdrawWagerFill');
        if (fill) fill.style.width = `${Math.max(0, Math.min(100, (pendingBonusWagerProgress / pendingBonusWagerRequired) * 100)).toFixed(1)}%`;
    } else {
        box.style.display = 'none';
    }
}
function applyBonusServerState(data) {
    if (!data) return;
    if (data.bonusBalance !== undefined) window.currentBonusBalance = Number(data.bonusBalance || 0);
    if (data.bonusWagerRequired !== undefined) pendingBonusWagerRequired = Number(data.bonusWagerRequired || 0);
    if (data.bonusWagerProgress !== undefined) pendingBonusWagerProgress = Number(data.bonusWagerProgress || 0);
    renderPendingBonusInfo();
    updateWithdrawWagerBox();
}
function renderPendingBonusInfo() {
    const bonusBal = Number(window.currentBonusBalance || 0);
    const req = Number(pendingBonusWagerRequired || 0);
    const prog = Number(pendingBonusWagerProgress || 0);
    const infoEl = document.getElementById('rpBonusWagerVal');
    if (infoEl) {
        if (bonusBal > 0 && req > 0) {
            infoEl.innerHTML = withGoldStars(`${formatStars(Math.min(prog, req))} / ${formatStars(req)} ⭐`);
        } else if (bonusBal > 0) {
            infoEl.textContent = 'готов к переводу';
        } else {
            infoEl.textContent = '—';
        }
    }
    const partEl = document.getElementById('cashierBonusPart');
    if (partEl) partEl.innerHTML = `${formatStars(bonusBal)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
    const banner = document.getElementById('withdrawBonusInfoBanner');
    if (banner) banner.style.display = bonusBal > 0 ? 'block' : 'none';
}
function switchCashierTab(tab) {
    if (tab !== 'deposit' && tab !== 'withdraw' && tab !== 'history') tab = 'deposit';
    if (tab !== 'withdraw') {
        const wgs = document.getElementById('withdrawGiftSelection');
        if (wgs) { wgs.style.display = 'none'; wgs.setAttribute('aria-hidden', 'true'); }
        const wsb = document.getElementById('withdrawSubmitBtn');
        if (wsb) wsb.style.display = '';
        const wc = document.getElementById('withdrawChips');
        if (wc) wc.style.display = '';
        const wi = document.getElementById('withdrawInput');
        if (wi) wi.style.display = '';
        const wmb = document.getElementById('withdrawMaxBtn');
        if (wmb) wmb.style.display = '';
        const wal = document.getElementById('withdrawAmountLabel');
        if (wal) wal.style.display = '';
        const war = document.getElementById('withdrawAmountRow');
        if (war) war.style.display = '';
        selectedWithdrawGifts = [];
        updateWithdrawGiftSummary();
        setWithdrawError('');
    }
    rcSyncTabs(tab);
    document.getElementById('cashierDepositTab').style.display = tab === 'deposit' ? 'flex' : 'none';
    document.getElementById('cashierWithdrawTab').style.display = tab === 'withdraw' ? 'flex' : 'none';
    const historyTab = document.getElementById('cashierHistoryTab');
    if (historyTab) historyTab.style.display = tab === 'history' ? 'flex' : 'none';
    if (tab === 'deposit') {
        const needBanner = document.getElementById('depositNeedBanner');
        if (needBanner) needBanner.style.display = 'none';
        document.getElementById('depositBalanceVal').textContent = formatStars(balance);
        // Сумму и выбранный чип не сбрасываем: игрок мог ввести свою сумму и переключиться на другую вкладку.
        // Подсветку чипа «100» ставим только при первом открытии, когда ни один чип ещё не выбран.
        if (!document.querySelector('#depositChips .rc-add.active')) {
            document.querySelector('#depositChips .rc-add[data-add="100"]')?.classList.add('active');
        }
        rcFit(document.getElementById('customDepositInput'));
        updateDepositSubmitBtn();
        updateFirstDepositUI();
        // Если открыта вкладка TON / GRAM — обновляем курс, статус заявки и превью.
        if (document.querySelector('.rc-paytab.active')?.dataset.pay === 'ton' && typeof tonEnsureRateIfNeeded === 'function') {
            tonEnsureRateIfNeeded();
            if (typeof tonRestoreOrder === 'function') tonRestoreOrder();
            rcFit(document.getElementById('tonAmountInput'));
            if (typeof tonRefreshUI === 'function') tonRefreshUI();
        }
    } else if (tab === 'withdraw') {
        document.getElementById('withdrawBalanceVal').textContent = formatStars(balance);
        document.getElementById('withdrawInput').value = '';
        rcFit(document.getElementById('withdrawInput'));
        document.getElementById('withdrawError').textContent = '';
        const wgsEl = document.getElementById('withdrawGiftSelection');
        if (wgsEl) { wgsEl.style.display = 'none'; wgsEl.setAttribute('aria-hidden', 'true'); }
        document.getElementById('withdrawSubmitBtn').style.display = '';
        document.getElementById('withdrawChips').style.display = '';
        document.getElementById('withdrawInput').style.display = '';
        document.getElementById('withdrawMaxBtn').style.display = '';
        const wal = document.getElementById('withdrawAmountLabel');
        if (wal) wal.style.display = '';
        const war = document.getElementById('withdrawAmountRow');
        if (war) war.style.display = '';
        selectedWithdrawGifts = [];
        updateWithdrawGiftSummary();
        // Reset withdraw chips
        document.querySelectorAll('#withdrawChips .cashier-chip').forEach(c => c.classList.remove('active'));
        updateWithdrawSubmitBtn();
        updateWithdrawWagerBox();
        const bonusBal = Number(window.currentBonusBalance || 0);
        const banner = document.getElementById('withdrawBonusInfoBanner');
        const partEl = document.getElementById('cashierBonusPart');
        if (banner && partEl) {
            if (bonusBal > 0) {
                partEl.innerHTML = `${formatStars(bonusBal)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
                banner.style.display = 'block';
            } else {
                banner.style.display = 'none';
            }
        }
    } else if (tab === 'history') {
        renderWithdrawHistory();
    }
}

/* ============================================================
   PROFILE MODAL: Settings Panel, Stats Tabs, Cashback
   ============================================================ */

// Settings Panel
// Settings Panel
function openSettingsPanel() {
    const panel = document.getElementById('settingsPanel');
    const overlay = document.getElementById('settingsPanelOverlay');
    if (panel) { panel.classList.add('open'); }
    if (overlay) { overlay.classList.add('open'); }
    if (typeof isAdminUser !== 'undefined' && isAdminUser) {
        try { refreshAdminSupportBadge(); } catch (e) {}
    }
}
function closeSettingsPanel() {
    const panel = document.getElementById('settingsPanel');
    const overlay = document.getElementById('settingsPanelOverlay');
    if (panel) { panel.classList.remove('open'); }
    if (overlay) { overlay.classList.remove('open'); }
}

function openCashbackInfo() {
    closeModals();
    updateCashbackTimer();
    const t = document.getElementById('cashbackModalTitle');
    if (t) t.textContent = `Кэшбэк ${vipCashbackPct}%`;
    const d = document.getElementById('cashbackModalDesc');
    if (d) d.textContent = `Возврат ${vipCashbackPct}% от чистого минуса`;
    document.getElementById('bonusCashbackModal').classList.add('open');
}

function claimDailyQuest() {
    const btn = document.getElementById('claimDailyQuestBtn');
    if (btn) btn.onclick?.();
}

async function claimCashback() {
    if (!tg?.initData) { showBanner('Откройте игру в Telegram', 'lose'); return; }
    const btn = document.getElementById('claimCashbackBtn');
    const btnOld = document.getElementById('claimCashbackBtnOld');
    if (!btn) return;
    btn.disabled = true; btn.textContent = 'Запрос...';
    if (btnOld) { btnOld.disabled = true; btnOld.textContent = 'Запрос...'; }
    try {
        const data = await api('/api/bonus/cashback');
        if (data && data.ok) {
            if (data.balance !== undefined) applyServerBalance(data.balance, true);
            const got = Number(data.cashback) || 0;
            // После успешного получения кэшбэк на сервере обнулён — синхронизируем состояние мгновенно.
            cashbackAmountAvail = 0;
            canCashback = false;
            nextCashbackAt = data.nextCashbackAt !== undefined
                ? Number(data.nextCashbackAt) || 0
                : Date.now() + 24 * 60 * 60 * 1000;
            if (data.requiredWager !== undefined) userRequiredWager = Number(data.requiredWager) || userRequiredWager;
            applyBonusServerState(data);
            showBanner(`Кэшбэк +${formatStars(got)} ⭐ на отложенный бонус!`, 'win');
            updateCashbackTimer();
            updateCashbackBtn();
            updateBonusBannerCards();
            updateWithdrawWagerBox();
            updateProfileStats();
        } else {
            if (data?.nextCashbackAt !== undefined) nextCashbackAt = Number(data.nextCashbackAt) || 0;
            showBanner(data?.error || 'Не удалось забрать кэшбэк', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка соединения', 'lose');
    } finally {
        if (btnOld) { btnOld.textContent = 'Забрать кэшбэк'; }
        btn.textContent = 'Забрать кэшбэк';
        updateCashbackTimer();
        updateCashbackBtn();
        updateBonusBannerCards();
        btn.disabled = !isCashbackReady();
        btn.style.opacity = isCashbackReady() ? '1' : '0.5';
        if (btnOld) {
            btnOld.disabled = !isCashbackReady();
            btnOld.style.opacity = isCashbackReady() ? '1' : '0.5';
        }
    }
}

/* ============================================================
   VIEW SWITCHING + LOBBY
   ============================================================ */
const appEl = document.getElementById('chickenApp');
const lobbyViewEl = document.getElementById('lobbyView');
const rocketViewEl = document.getElementById('rocketView');
const hdrBackBtn = document.getElementById('hdrBackBtn');

/* ================= НАВИГАЦИЯ «НАЗАД» ================= */
let navHistory = [];
let navRestoreInProgress = false;
let navPointerState = null;

function getOpenModalIds() {
    return Array.from(document.querySelectorAll('#chickenScreen .modal-bg.open'))
        .map(m => m.id)
        .filter(Boolean);
}

function captureNavSnapshot() {
    return { view: currentView || 'cases', modals: getOpenModalIds() };
}

function sameNavState(a, b) {
    return !!a && !!b && a.view === b.view && a.modals.join('|') === b.modals.join('|');
}

function pushNavState(state) {
    if (!state) return;
    const top = navHistory[navHistory.length - 1];
    if (sameNavState(top, state)) return;
    navHistory.push({ view: state.view, modals: state.modals.slice() });
    if (navHistory.length > 30) navHistory.shift();
}

function isAnyModalOpen() {
    return !!document.querySelector('#chickenScreen .modal-bg.open');
}

function shouldShowBackButton() {
    return (!!currentView && currentView !== 'lobby' && currentView !== 'cases') || isAnyModalOpen();
}

// Нативная кнопка «Назад» есть только в Telegram Bot API 6.1+
// (в более старых клиентах объект BackButton существует, но ничего не делает)
function hasTelegramBackButton() {
    if (!tg?.BackButton) return false;
    try {
        if (typeof tg.isVersionAtLeast === 'function' && !tg.isVersionAtLeast('6.1')) return false;
    } catch (e) {
        return false;
    }
    return true;
}

function syncNavChrome() {
    if (!navRestoreInProgress) {
        const current = captureNavSnapshot();
        while (navHistory.length && sameNavState(navHistory[navHistory.length - 1], current)) {
            navHistory.pop();
        }
    }
    const showBack = shouldShowBackButton();
    const nativeBack = hasTelegramBackButton();
    if (nativeBack) {
        try { showBack ? tg.BackButton.show() : tg.BackButton.hide(); } catch (e) {}
    }
    if (hdrBackBtn) {
        hdrBackBtn.style.display = (!nativeBack && showBack) ? 'flex' : 'none';
    }
}

function restoreNavState(state) {
    if (!state) return;
    navRestoreInProgress = true;
    try {
        document.querySelectorAll('#chickenScreen .modal-bg.open').forEach(m => {
            m.classList.remove('open');
            delete m.dataset.navTracked;
        });
        closeSettingsPanel();
        if (state.view !== currentView) {
            showView(state.view, { fromHistory: true });
        } else {
            syncActiveNavForView(state.view);
        }
        state.modals.forEach(id => {
            const modal = document.getElementById(id);
            if (modal) {
                modal.dataset.navTracked = '1';
                modal.classList.add('open');
            }
        });
    } finally {
        navRestoreInProgress = false;
    }
    syncNavChrome();
}

function handleBackNavigation() {
    if (navRestoreInProgress) return;
    if (currentView === 'cases' && casesCaseDetailPanel && casesCaseDetailPanel.style.display !== 'none') {
        casesCloseDetail();
        return;
    }
    const target = navHistory[navHistory.length - 1];
    if (!target) {
        if (isAnyModalOpen()) { closeModals(); syncNavChrome(); return; }
        if (currentView !== 'cases') goCases();
        return;
    }
    if (target.view === 'lobby' && currentView !== 'lobby' &&
        (rocketStarting || rocketCashing || pickaxeBusy || fishBusy || slotsSpinning || upgSpinning || towerBusy)) {
        showAppToast('Сначала завершите активный раунд');
        hapticNotify('warning');
        return;
    }
    navHistory.pop();
    restoreNavState(target);
}

if (hasTelegramBackButton()) {
    try {
        if (typeof tg.BackButton.onClick === 'function') {
            tg.BackButton.onClick(handleBackNavigation);
        } else {
            tg.onEvent?.('backButtonClicked', handleBackNavigation);
        }
    } catch (e) {}
}

function syncActiveNavForView(view) {
    if (view === 'cases' || view === 'upgrade') setActiveNav('navGameBtn');
    else if (view === 'lobby' || view === 'rocket' || view === 'pickaxe' || view === 'fishing' || view === 'slots' || view === 'tower') setActiveNav('navShopBtn');
}

function goLobby() {
    if (rocketStarting || rocketCashing || pickaxeBusy || fishBusy || slotsSpinning || upgSpinning || towerBusy) {
        showAppToast('Сначала завершите активный раунд');
        hapticNotify('warning');
        return;
    }
    casesAbortAllAnimations();
    showView('lobby');
}

function goCases() {
    casesAbortAllAnimations();
    showView('cases');
}

function showView(view, opts) {
    if (view !== 'lobby' && view !== 'rocket' && view !== 'pickaxe' && view !== 'fishing' && view !== 'cases' && view !== 'upgrade' && view !== 'slots' && view !== 'tower') return;
    const gameBusy = rocketStarting || rocketCashing || pickaxeBusy || fishBusy || slotsSpinning || upgSpinning || towerBusy;
    if ((view === 'lobby' || view === 'cases') && gameBusy && currentView !== view) {
        showAppToast('Сначала завершите активный раунд');
        hapticNotify('warning');
        return;
    }
    if (currentView === 'tower' && towerBusy && view !== 'tower') {
        showAppToast('Сначала завершите активный раунд');
        hapticNotify('warning');
        return;
    }
    // При уходе с экрана кейсов (или переключении вкладок) принудительно сбрасываем активную прокрутку
    if (currentView === 'cases' || view !== 'cases') casesAbortAllAnimations();

    if (currentView !== view) sgOnLeaveView(currentView);
    if (view !== 'pickaxe') pkAutoPlaying = false;
    if (view !== 'fishing') fishAuto = false;

    // Остановить анимацию кирки при уходе с экрана — предотвращаем параллельные игровые циклы
    if (currentView === 'pickaxe' && view !== 'pickaxe') {
        pkDestroyPickaxe();
    }

    if (!opts?.fromHistory) {
        if (view === 'lobby' || view === 'cases') {
            navHistory = [];
        } else {
            const snapshot = captureNavSnapshot();
            if ((snapshot.view === 'lobby' || snapshot.view === 'cases') && snapshot.modals.length === 0) navHistory = [];
            pushNavState(snapshot);
        }
    }

    closeModals();
    const prevView = currentView;
    if (prevView === 'cases') casesCloseWinPopup();
    currentView = view;
    if (view !== 'rocket' && !rocketBetActive) stopRocketPolling();
    if (view !== 'rocket') stopRocketCountdown();
    if (appEl) appEl.dataset.view = view;
    if (lobbyViewEl) lobbyViewEl.style.display = view === 'lobby' ? 'block' : 'none';
    if (rocketViewEl) rocketViewEl.style.display = view === 'rocket' ? 'flex' : 'none';
    const fishingViewEl = document.getElementById('fishingView');
    if (fishingViewEl) fishingViewEl.style.display = view === 'fishing' ? 'flex' : 'none';
    const pickaxeViewEl = document.getElementById('pickaxeView');
    if (pickaxeViewEl) pickaxeViewEl.style.display = view === 'pickaxe' ? 'flex' : 'none';
    const slotsViewEl = document.getElementById('slotsView');
    if (slotsViewEl) slotsViewEl.style.display = view === 'slots' ? 'flex' : 'none';
    const casesViewEl = document.getElementById('casesView');
    if (casesViewEl) casesViewEl.style.display = view === 'cases' ? 'flex' : 'none';
    const upgradeViewEl = document.getElementById('upgradeView');
    if (upgradeViewEl) upgradeViewEl.style.display = view === 'upgrade' ? 'flex' : 'none';
    const towerViewEl = document.getElementById('towerView');
    if (towerViewEl) towerViewEl.style.display = view === 'tower' ? 'flex' : 'none';

    syncActiveNavForView(view);

    if (view === 'lobby') {
        updateLobbyUI();
        fetchLiveWins();
    } else if (view === 'rocket') {
        preloadRocketAssets();
        rocketCrashFx.active = false;
        stopRocketCanvasLoop();
        resizeRocketCanvas();
        if (rocketPhase === 'waiting') startRocketCountdown();
        else stopRocketCountdown();
        startRocketPolling();
        requestAnimationFrame(() => {
            resizeRocketCanvas();
            renderRocketHistory();
            syncRocketBetUI();
            renderRocketParticipants();
            startRocketCanvasLoop();
        });
    } else if (view === 'fishing') {
        window.initFishing();
    } else if (view === 'pickaxe') {
        // При открытии вкладки «Кирка» синхронизируем баланс и фриспины с сервера
        authUser();
        initPickaxe();
    } else if (view === 'slots') {
        sgOnEnterView('slots');
    } else if (view === 'cases') {
        casesInit();
    } else if (view === 'upgrade') {
        upgWire();
        if (!upgSpinning) upgSyncUI();
    } else if (view === 'tower') {
        if (window.tdOnEnter) window.tdOnEnter(); else twOnEnter();
    }

    syncNavChrome();
}

/* ============================================================
   ROCKET GAME
   ============================================================ */
const rocketCanvas = document.getElementById('rocketCanvas');
const rocketCtx = rocketCanvas ? rocketCanvas.getContext('2d') : null;
const rocketMultEl = document.getElementById('rocketMult');
const rocketStateEl = document.getElementById('rocketState');
const rocketCrashBadge = document.getElementById('rocketCrashBadge');
const rocketHistoryEl = document.getElementById('rocketHistory');
const rocketBetInput = document.getElementById('rocketBetInput');
const rocketActionBtn = document.getElementById('rocketActionBtn');
const rocketAutoToggle = document.getElementById('rocketAutoToggle');
const rocketAutoInput = document.getElementById('rocketAutoCashout');
const rocketParticipantsEl = document.getElementById('rocketParticipants');
const rocketParticipantsStateEl = document.getElementById('rocketParticipantsState');
// Кэш DOM-ссылок и последних записанных значений для горячих обновлений Ракетки
const rkPartsCountEl = document.getElementById('rocketPartsCount');
const rkPartsBankEl = document.getElementById('rocketPartsBank');
let _rocketBetChips = null;
const rkUiState = { lockSig: '', actionSig: '', partsSig: '' };
let rocketMultText = '';
let rocketMultCrashed = null;
let rocketMultNumNode = null;
let rocketStateHtmlCache = null;

function rocketNumber(source, keys) {
    if (!source || typeof source !== 'object') return 0;
    const objects = [source, source.round, source.data, source.betInfo].filter(o => o && typeof o === 'object');
    for (const obj of objects) {
        for (const key of keys) {
            const raw = obj[key];
            if (raw === undefined || raw === null || raw === '') continue;
            const num = Number(raw);
            if (Number.isFinite(num)) return num;
        }
    }
    return 0;
}

function rocketString(source, keys) {
    if (!source || typeof source !== 'object') return '';
    const objects = [source, source.round, source.data].filter(o => o && typeof o === 'object');
    for (const obj of objects) {
        for (const key of keys) {
            if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return String(obj[key]);
        }
    }
    return '';
}

function syncRocketServerTime(data) {
    const serverNow = Number(data && data.serverNow);
    if (Number.isFinite(serverNow) && serverNow > 0) {
        rocketServerOffset = serverNow - Date.now();
    }
}

function normalizeRocketHistory(source) {
    const raw = source && (source.rocketHistory || source.history || source.crashes || source.lastCrashes || (source.round && source.round.history));
    if (!Array.isArray(raw) || !raw.length) return;
    const values = raw.map(it => {
        if (it && typeof it === 'object') return Number(it.rocketK ?? it.mult ?? it.multiplier ?? it.value ?? it.x ?? it.crashAt);
        return Number(it);
    }).filter(v => Number.isFinite(v) && v > 0);
    if (values.length) rocketHistoryValues = values.slice(0, 14);
}

function setRocketGrowthFrom(data) {
    const k = rocketNumber(data, ['rocketK', 'growthK', 'growth', 'k', 'speed']);
    // rocketK — только скорость роста для Math.exp, а не цель краша.
    rocketGrowthK = (k > 0 && k < 1) ? k : 0.00008;
}

function renderRocketHistory() {
    const el = document.getElementById('rocketHistoryStrip');
    if (!el) return;
    el.innerHTML = rocketHistoryValues.slice(0, 12).map(v => {
        const num = Number(v) || 1;
        const tier = num >= 10 ? 'tier-high' : (num >= 2 ? 'tier-mid' : 'tier-low');
        return `<span class="rocket-hist-chip ${tier}">${num.toFixed(2).replace('.', ',')}×</span>`;
    }).join('');
}

function addRocketCrashToHistory(value) {
    const num = Number(value) || 1;
    if (rocketHistoryValues[0] !== num) rocketHistoryValues.unshift(num);
    rocketHistoryValues = rocketHistoryValues.slice(0, 14);
    renderRocketHistory();
}

function updateRocketMultUI() {
    if (!rocketMultEl) return;
    const crashed = rocketPhase === 'crashed';
    const txt = rocketMultiplier.toFixed(2);
    // Раньше innerHTML переписывался каждый кадр; теперь только при смене сотых или статуса краша.
    if (txt === rocketMultText && crashed === rocketMultCrashed) return;
    rocketMultText = txt;
    rocketMultCrashed = crashed;
    rocketMultEl.classList.toggle('crashed', crashed);
    if (!rocketMultNumNode || rocketMultNumNode.parentNode !== rocketMultEl) {
        const span = rocketMultEl.querySelector('span');
        if (!span) {
            rocketMultEl.innerHTML = `${txt}<span>x</span>`;
            rocketMultNumNode = rocketMultEl.firstChild;
            return;
        }
        let first = rocketMultEl.firstChild;
        if (!first || first.nodeType !== 3) {
            first = document.createTextNode(txt);
            rocketMultEl.insertBefore(first, span);
        }
        rocketMultNumNode = first;
    }
    if (rocketMultNumNode.nodeValue !== txt) rocketMultNumNode.nodeValue = txt;
}

function rocketBetFromInput() {
    const raw = Math.floor(Number(rocketBetInput && rocketBetInput.value) || 0);
    return Math.min(150, Math.max(1, raw));
}

function syncRocketBetUI(forceValue) {
    rocketBetAmount = rocketBetAmount || 10;
    if (rocketBetInput && (forceValue || document.activeElement !== rocketBetInput)) {
        const betStr = String(Math.floor(rocketBetAmount));
        if (rocketBetInput.value !== betStr) rocketBetInput.value = betStr;
    }
    const myBetStatus = String((rocketMyBet && rocketMyBet.status) || '').toLowerCase();
    const betPlaced = rocketBetActive || myBetStatus === 'active' || myBetStatus === 'won';
    const locked = betPlaced || rocketStarting || rocketCashing || rocketPhase !== 'waiting';
    const autoLocked = betPlaced || rocketStarting || rocketCashing;

    // Блокировки полей и чипов меняются только при смене фазы/статуса ставки.
    const lockSig = `${locked ? 1 : 0}${autoLocked ? 1 : 0}`;
    if (lockSig !== rkUiState.lockSig) {
        rkUiState.lockSig = lockSig;
        if (rocketBetInput) rocketBetInput.disabled = locked;
        if (!_rocketBetChips) _rocketBetChips = Array.from(document.querySelectorAll('.rocket-bet-chip'));
        for (const btn of _rocketBetChips) { if (btn.disabled !== locked) btn.disabled = locked; }
        if (rocketAutoToggle) rocketAutoToggle.disabled = autoLocked;
        if (rocketAutoInput) rocketAutoInput.disabled = autoLocked;
    }

    if (!rocketActionBtn) return;
    const activeBetAmount = Number(rocketMyBet && (rocketMyBet.bet ?? rocketMyBet.amount)) || rocketBetAmount;
    let actionKey = '', actionContent = '', actionAsHtml = false;
    let actionCashout = false, actionGold = false, actionDisabled = false;
    if (rocketStarting) {
        actionKey = 'starting'; actionContent = 'Загрузка…'; actionDisabled = true;
    } else if (rocketCashing && !rocketCashedOut) {
        actionKey = 'cashing'; actionContent = 'Забираем…'; actionCashout = true; actionDisabled = true;
    } else if (rocketPhase === 'flying') {
        if (rocketBetActive && !rocketCashedOut) {
            const winTxt = (rocketBetAmount * rocketMultiplier).toFixed(2);
            actionKey = 'fly-win:' + winTxt;
            actionContent = `<img class="inline-star" src="goldstar.webp" alt="⭐"> Забрать +${winTxt} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
            actionAsHtml = true; actionCashout = true; actionGold = rocketMultiplier >= 1.01;
        } else if (rocketCashedOut) {
            const win = rocketCashoutWin > 0 ? rocketCashoutWin : rocketBetAmount * rocketCashoutMult;
            const winTxt = Number(win).toFixed(2);
            actionKey = 'fly-won:' + winTxt;
            actionContent = `<img class="inline-star" src="goldstar.webp" alt="⭐"> Забрано +${winTxt} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
            actionAsHtml = true; actionCashout = true; actionDisabled = true;
        } else {
            actionKey = 'fly-watch'; actionContent = 'Раунд идёт • наблюдаем'; actionDisabled = true;
        }
    } else if (rocketPhase === 'crashed') {
        actionKey = 'crashed'; actionContent = 'Краш • ждём новый раунд'; actionDisabled = true;
    } else if (betPlaced) {
        actionKey = 'bet-placed:' + activeBetAmount;
        actionContent = `<img class="inline-star" src="goldstar.webp" alt="⭐"> Ставка принята (${formatStars(activeBetAmount)} <img class="inline-star" src="goldstar.webp" alt="⭐">)`;
        actionAsHtml = true; actionDisabled = true;
    } else {
        actionKey = 'place'; actionContent = 'Сделать ставку';
    }
    const actionSig = actionKey + '|' + (actionCashout ? 1 : 0) + (actionGold ? 1 : 0) + (actionDisabled ? 1 : 0);
    if (actionSig !== rkUiState.actionSig) {
        rkUiState.actionSig = actionSig;
        rocketActionBtn.classList.toggle('is-cashout', actionCashout);
        rocketActionBtn.classList.toggle('is-gold', actionGold);
        if (rocketActionBtn.disabled !== actionDisabled) rocketActionBtn.disabled = actionDisabled;
        if (actionAsHtml) rocketActionBtn.innerHTML = actionContent;
        else rocketActionBtn.textContent = actionContent;
    }

    try { if (typeof rkSyncSheet === 'function') rkSyncSheet(); } catch (e) {}
    // Participants stats bar
    if (rkPartsCountEl || rkPartsBankEl) {
        const shown = rocketDisplayedBets();
        const bets = shown.bets;
        let totalBank = 0;
        for (let i = 0; i < bets.length; i++) {
            const b = bets[i];
            totalBank += Number((b && (b.bet ?? b.amount)) ?? 0) || 0;
        }
        const partsSig = (shown.last ? 'last|' : 'cur|') + bets.length + '|' + totalBank;
        if (partsSig !== rkUiState.partsSig) {
            rkUiState.partsSig = partsSig;
            if (rkPartsCountEl) rkPartsCountEl.textContent = String(bets.length);
            if (rkPartsBankEl) rkPartsBankEl.textContent = formatStars(totalBank);
        }
    }
}

function rocketDisplayedBets() {
    const cur = Array.isArray(rocketBets) ? rocketBets : [];
    if (cur.length) return { bets: cur, last: false };
    const lastArr = Array.isArray(rocketLastBets) ? rocketLastBets : [];
    if (lastArr.length) return { bets: lastArr, last: true };
    return { bets: [], last: false };
}

function rocketStatusText(text) {
    if (!rocketStateEl) return;
    const html = withGoldStars(text);
    if (html === rocketStateHtmlCache) return;
    rocketStateHtmlCache = html;
    rocketStateEl.innerHTML = html;
}

function renderRocketParticipants() {
    if (!rocketParticipantsEl) return;
    const rows = [];
    const seen = new Set();
    const shown = rocketDisplayedBets();
    const bets = shown.bets;
    const showingLast = shown.last;
    let mineListed = false;

    bets.forEach(b => {
        if (!showingLast && b && (b.mine === true || rocketBetIsMine(b, rocketMyBet))) mineListed = true;
        if (!b || typeof b !== 'object') return;
        const raw = String(b.username || b.name || b.firstName || b.userName || (b.userId ? `Игрок ${b.userId}` : b.id ? `Игрок ${b.id}` : 'Игрок'));
        const name = b.username && !raw.startsWith('@') ? `@${raw}` : raw;
        const key = String(b.userId || b.id || raw);
        if (seen.has(key)) return;
        seen.add(key);
        const status = String(b.status || '').toLowerCase();
        const bet = Number(b.bet ?? b.amount ?? b.stake) || 0;
        const win = Number(b.win ?? b.payout) || 0;
        const mult = Number(b.mult ?? b.multiplier ?? b.x) || 0;
        const won = status === 'won';
        let sub = 'Ставка';
        if (won) sub = mult > 0 ? `Вывел на x${mult.toFixed(2)}` : 'Забрал';
        else if (status === 'active') sub = 'В игре';
        else if (status === 'lost') sub = 'Краш';
        const amountNum = won ? win : bet;
        rows.push({
            name,
            initial: (raw.replace(/^@+/, '') || 'И')[0].toUpperCase(),
            sub,
            amount: formatStars(amountNum),
            amountWin: won,
            mult
        });
    });

    const myBetStatus = String((rocketMyBet && rocketMyBet.status) || '').toLowerCase();
    if (rocketMyBet && typeof rocketMyBet === 'object' && (myBetStatus === 'active' || myBetStatus === 'won')) {
        const me = tg?.initDataUnsafe?.user;
        const myName = me?.username ? `@${me.username}` : (me?.first_name || 'Вы');
        const alreadyShown = mineListed || rows.some(r => r.name === myName);
        if (!alreadyShown && (!rows.length || showingLast)) {
            const status = myBetStatus;
            const bet = Number(rocketMyBet.bet ?? rocketMyBet.amount) || rocketBetAmount;
            const win = Number(rocketMyBet.win ?? rocketMyBet.payout) || rocketCashoutWin || 0;
            const won = status === 'won';
            const amountNum = won ? win : bet;
            rows.push({
                name: myName,
                initial: (myName.replace(/^@+/, '') || 'В')[0].toUpperCase(),
                sub: won ? 'Забрал' : 'В игре',
                amount: formatStars(amountNum),
                amountWin: won,
                mult: Number(rocketMyBet.mult ?? rocketMyBet.multiplier) || 0,
                current: showingLast
            });
        }
    }

    if (!rows.length) {
        rocketParticipantsEl.innerHTML = '<div class="rocket-part-empty">Пока никого нет. Сделайте первую ставку 🚀</div>';
        return;
    }

    const lastLabel = showingLast ? '<div class="rocket-part-empty" style="padding:4px 0 8px;font-size:11px;">Прошлый раунд</div>' : '';
    rocketParticipantsEl.innerHTML = lastLabel + rows.map(r => `<div class="rocket-part-row">
        <span class="rocket-part-ava">${escapeHtml(r.initial)}</span>
        <span class="rocket-part-info">
            <span class="rocket-part-name">${escapeHtml(r.name)}</span>
            <span class="rocket-part-amt">${escapeHtml(r.amount)} <img class="inline-star" src="goldstar.webp" alt="⭐"></span>
        </span>
        ${r.amountWin ? `<span class="rocket-part-right"><span class="rocket-part-win-badge">x${r.mult ? r.mult.toFixed(2) : '—'} <b>+${escapeHtml(r.amount)}</b> <img class="inline-star" src="goldstar.webp" alt="⭐"></span></span>` : ''}
    </div>`).join('');
}

function resizeRocketCanvas() {
    if (!rocketCanvas || !rocketCtx) return;
    const scene = document.getElementById('rocketScene');
    if (!scene) return;
    const w = Math.max(1, scene.clientWidth);
    const h = Math.max(1, scene.clientHeight);
    rocketCanvasW = w;
    rocketCanvasH = h;
    rocketDpr = Math.min(window.devicePixelRatio || 1, PERF.lite ? 1.25 : 2);
    rocketCanvas.width = Math.round(w * rocketDpr);
    rocketCanvas.height = Math.round(h * rocketDpr);
    rocketCanvas.style.width = `${w}px`;
    rocketCanvas.style.height = `${h}px`;
    rocketCtx.setTransform(rocketDpr, 0, 0, rocketDpr, 0, 0);

    rocketStars = [];
    const count = Math.max(36, Math.round((w * h) / 6500));
    for (let i = 0; i < count; i++) {
        rocketStars.push({
            x: Math.random() * w,
            y: Math.random() * h * 0.72,
            r: Math.random() * 1.35 + 0.35,
            phase: Math.random() * Math.PI * 2,
            speed: 0.6 + Math.random() * 1.4
        });
    }
    if (typeof rkInitScene === 'function') rkInitScene(w, h);
}

function drawRocketTree(ctx, x, baseY, size, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, baseY - size);
    ctx.lineTo(x - size * 0.36, baseY - size * 0.42);
    ctx.lineTo(x - size * 0.22, baseY - size * 0.42);
    ctx.lineTo(x - size * 0.5, baseY);
    ctx.lineTo(x + size * 0.5, baseY);
    ctx.lineTo(x + size * 0.22, baseY - size * 0.42);
    ctx.lineTo(x + size * 0.36, baseY - size * 0.42);
    ctx.closePath();
    ctx.fill();
}

/* ===== RUBUP-стиль: облака, физика и векторная ракета ===== */
const RK = { w: 390, h: 280, layers: [], wind: [], off: [0, 0], smoke: [], phys: null, prevPhase: '', smokeAcc: 0, lastNow: 0, lift: 0 };
function rkClamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rkSmooth(v) { v = rkClamp(v, 0, 1); return v * v * (3 - 2 * v); }

function rkInitScene(w, h) {
    RK.w = w; RK.h = h;
    const mk = (base, rmin, rmax, col, rim, speed, seed) => {
        const P = w * 1.35 + 160;
        let x = 0, sd = seed * 977;
        const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
        const bumps = [];
        while (x < P) {
            const r = rmin + rnd() * (rmax - rmin);
            bumps.push({ x, r, dy: (rnd() - 0.5) * 10 });
            x += r * (0.9 + rnd() * 0.7);
        }
        return { base, col, rim, speed, P, bumps };
    };
    RK.layers = [
        mk(0.80, 28, 52, '#06180f', 'rgba(52,235,140,0.10)', 10, 3),
        mk(0.90, 34, 64, '#0a2418', 'rgba(52,235,140,0.17)', 22, 7)
    ];
    RK.wind = [];
    for (let i = 0; i < 16; i++) RK.wind.push({ x: Math.random() * w, y: Math.random() * h, len: 30 + Math.random() * 60, sp: 0.8 + Math.random() * 1.2, a: 0.05 + Math.random() * 0.1 });
}

function rkDrawBackdrop(ctx, w, h, t, now) {
    const dt = RK.lastNow ? Math.min(0.05, Math.max(0.001, (now - RK.lastNow) / 1000)) : 0.016;
    RK.lastNow = now;
    const flying = rocketPhase === 'flying';
    const mult = Math.max(1, rocketMultiplier || 1);
    if (!RK.layers.length) rkInitScene(w, h);

    ctx.clearRect(0, 0, w, h);
    // Градиенты фона зависят только от размера сцены — кэшируем, не создаём каждый кадр.
    if (!RK.bgGrad || RK.bgGrad.w !== w || RK.bgGrad.h !== h) {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#020a06'); g.addColorStop(1, '#05140d');
        const neb = ctx.createRadialGradient(w * 0.75, h * 0.3, 0, w * 0.75, h * 0.3, w * 0.6);
        neb.addColorStop(0, 'rgba(16,242,150,0.08)'); neb.addColorStop(1, 'rgba(16,242,150,0)');
        RK.bgGrad = { w, h, sky: g, neb };
    }
    ctx.fillStyle = RK.bgGrad.sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = RK.bgGrad.neb; ctx.fillRect(0, 0, w, h);

    // звёзды: на старте почти неподвижны, в полёте уплывают вниз-влево
    const drift = flying ? (18 + Math.min(70, mult * 7)) * dt : 0;
    for (const st of rocketStars) {
        if (drift) {
            st.x -= drift * 0.6 * st.r; st.y += drift * 0.32 * st.r;
            if (st.x < -4) st.x = w + 4;
            if (st.y > h * 0.8) st.y = -4;
        }
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
        ctx.globalAlpha = tw * 0.8;
        ctx.fillStyle = '#b4d9c5';
        ctx.beginPath(); ctx.arc(st.x, st.y, Math.min(2.2, st.r + 0.3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // полосы ветра — только в полёте
    if (flying) {
        const wsp = (60 + mult * 18) * dt;
        ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 1.2;
        for (const l of RK.wind) {
            l.x -= wsp * l.sp; l.y += wsp * l.sp * 0.5;
            if (l.x < -l.len) l.x = w + l.len;
            if (l.y > h + l.len) l.y = -l.len;
            ctx.strokeStyle = 'rgba(170,255,215,' + l.a + ')';
            ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + l.len * 0.35, l.y + l.len * 0.18); ctx.stroke();
        }
        ctx.restore();
    }

    // тёмные облака у низа; когда ракета взлетает, они уходят вниз
    const sink = rkClamp(RK.lift, 0, 1);
    const spMul = flying ? 3 + mult * 0.7 : 1;
    RK.layers.forEach((L, i) => {
        RK.off[i] += L.speed * spMul * dt;
        const yBase = L.base * h + sink * (i ? 1 : 0.8) * h * 0.38;
        if (yBase > h + 70) return;
        // Без map()/новых объектов на кадр: координаты считаем на месте для rim и заливки.
        const off = RK.off[i], P = L.P;
        ctx.fillStyle = L.rim;
        for (const b of L.bumps) {
            const x = (((b.x - off) % P) + P) % P - 80;
            ctx.beginPath(); ctx.arc(x, yBase + b.dy - 2, b.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = L.col;
        for (const b of L.bumps) {
            const x = (((b.x - off) % P) + P) % P - 80;
            ctx.beginPath(); ctx.arc(x, yBase + b.dy, b.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillRect(0, yBase, w, h - yBase + 2);
    });
}

function rkStepPhysics(dt, now, w, h) {
    const sc = rkClamp(w / 390, 0.8, 1.3);
    const P = RK.phys || (RK.phys = { x: 0, y: 0, vx: 0, vy: 0, ang: -0.1, av: 0, thr: 0.25, shake: 0, init: false, arrive: 0 });
    const rest = { x: w * 0.27, y: h * 0.575 };
    const cruise = { x: w * 0.60, y: h * 0.52 };
    const phase = rocketPhase;
    const flying = rocketFlying && phase === 'flying';
    const sec = flying && rocketStartedAt ? Math.max(0, ((Date.now() + rocketServerOffset) - rocketStartedAt) / 1000) : 0;

    if (!P.init) {
        P.init = true;
        if (flying && sec > 2.5) { P.x = cruise.x; P.y = cruise.y; } else { P.x = rest.x; P.y = rest.y; }
    }
    if (RK.prevPhase !== phase) {
        // новый раунд: ракета подлетает слева и тормозит на площадке
        if (phase === 'waiting' && RK.prevPhase && RK.prevPhase !== 'waiting') {
            P.x = -70 * sc; P.y = rest.y - 18 * sc; P.vx = w * 0.9; P.vy = 0; P.ang = -0.1; P.av = 0; P.arrive = 1;
        }
        RK.prevPhase = phase;
    }
    if (phase !== 'flying' && phase !== 'waiting') return;

    let tx, ty, kp, kd, thrT, shakeT;
    if (flying) {
        const ramp = rkSmooth((sec - 0.30) / 1.7);                // 0.3 с вибрации на старте, потом разгон
        const wx = Math.sin(sec * 0.9) * w * 0.06 + Math.sin(sec * 2.1) * w * 0.015;
        const wy = Math.cos(sec * 1.25) * h * 0.05 + Math.sin(sec * 2.6) * h * 0.012;
        tx = rest.x + (cruise.x + wx - rest.x) * ramp;
        ty = rest.y + (cruise.y + wy - rest.y) * ramp;
        kp = 7; kd = 3.2;
        thrT = 0.55 + 0.45 * rkSmooth((sec - 0.1) / 1.2);
        shakeT = sec < 0.9 ? 0.5 + sec * 1.6 : 0.35 + rkClamp(((rocketMultiplier || 1) - 1) / 10, 0, 1) * 0.9;
    } else {
        tx = rest.x; ty = rest.y + Math.sin(now / 1000 * 2.1) * 3 * sc;
        if (P.arrive && Math.abs(P.x - rest.x) < 6 && Math.abs(P.vx) < 40) P.arrive = 0;
        kp = P.arrive ? 16 : 12; kd = 7;
        thrT = P.arrive ? 0.8 : 0.28;
        shakeT = 0.12;
    }

    // пружина-демпфер по позиции (даёт перелёт и покачивание)
    const ax = kp * (tx - P.x) - kd * P.vx;
    const ay = kp * (ty - P.y) - kd * P.vy;
    P.vx += ax * dt; P.vy += ay * dt;
    P.x += P.vx * dt; P.y += P.vy * dt;

    // Нос «задирается» самой картинкой (~45° вправо-вверх), поэтому контейнер
    // почти не докручиваем: на старте -8°, к набору высоты плавно до +14°.
    // Так ракета идёт по пологой дуге, а не встаёт вертикально.
    const RK_START_ANGLE = -8 * Math.PI / 180;
    const RK_CLIMB_ANGLE = 14 * Math.PI / 180;
    let angT = -0.10;
    if (flying) {
        const climbT = rkSmooth(rkClamp((sec - 0.2) / 2.2, 0, 1));
        angT = RK_START_ANGLE + (RK_CLIMB_ANGLE - RK_START_ANGLE) * climbT;
    }
    const aA = 30 * (angT - P.ang) - 7 * P.av;
    P.av += aA * dt; P.ang += P.av * dt;

    P.thr += (thrT - P.thr) * Math.min(1, dt * 5);
    P.shake += (shakeT - P.shake) * Math.min(1, dt * 6);
    RK.lift = rkClamp((rest.y - P.y) / Math.max(1, rest.y - cruise.y), 0, 1.2);
    rocketPlanePos = { x: P.x, y: P.y, angle: P.ang };

    // дым и огонь из сопла
    RK.smokeAcc += dt;
    const rate = 0.016 + (1 - P.thr) * 0.03;
    while (false && RK.smokeAcc >= rate) {
        RK.smokeAcc -= rate;
        const ca = Math.cos(P.ang), sa = Math.sin(P.ang);
        const lx = -46 * sc, ly = (Math.random() - 0.5) * 5;
        const dir = P.ang + Math.PI + (Math.random() - 0.5) * 0.5;
        const sp = 50 + P.thr * 140 + Math.random() * 40;
        RK.smoke.push({
            x: P.x + lx * ca - ly * sa, y: P.y + lx * sa + ly * ca,
            vx: Math.cos(dir) * sp + P.vx * 0.35, vy: Math.sin(dir) * sp + P.vy * 0.35,
            r: (5 + Math.random() * 4) * sc, grow: 14 + Math.random() * 10,
            life: 1, decay: 0.9 + Math.random() * 0.5, warm: Math.random() < 0.45
        });
    }
    // облако пыли у площадки при старте
    if (false && flying && sec < 1.3 && Math.random() < dt * 40) {
        const dirx = Math.random() < 0.5 ? -1 : 1;
        RK.smoke.push({ x: rest.x + (Math.random() - 0.5) * 50 * sc, y: rest.y + 30 * sc, vx: dirx * (60 + Math.random() * 100), vy: -10 - Math.random() * 20, r: (9 + Math.random() * 5) * sc, grow: 18, life: 1, decay: 0.7, warm: false });
    }
    if (RK.smoke.length > 40) RK.smoke.splice(0, RK.smoke.length - 40);
}

function rkDrawSmoke(ctx, dt) {
    for (let i = RK.smoke.length - 1; i >= 0; i--) {
        const p = RK.smoke[i];
        p.life -= p.decay * dt;
        if (p.life <= 0) { RK.smoke.splice(i, 1); continue; }
        const dr = Math.exp(-1.7 * dt);
        p.vx *= dr; p.vy = p.vy * dr - 14 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.grow * dt;
    }
    ctx.save();
    for (const p of RK.smoke) {
        if (p.warm && p.life > 0.55) continue;
        ctx.fillStyle = 'rgba(150,215,185,' + (Math.max(0, p.life) * 0.30).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const p of RK.smoke) {
        if (!(p.warm && p.life > 0.55)) continue;
        const a = ((p.life - 0.55) / 0.45) * 0.55;
        ctx.fillStyle = 'rgba(255,' + Math.round(120 + 110 * (p.life - 0.55) / 0.45) + ',60,' + a.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
}

function rkDrawRocketLive(ctx, now) {
    const P = RK.phys;
    if (!P || !P.init) return;
    const ldt = rkLiveNow ? Math.min(100, now - rkLiveNow) : 16; rkLiveNow = now;
    if (rocketPhase === 'flying') {
        const m = rocketMultiplier || 1;
        const iv = m > 5 ? 45 : (m > 2.5 ? 60 : 85);
        rkFrameAcc += ldt;
        while (rkFrameAcc >= iv) {
            rkFrameAcc -= iv;
            const nx = (rkFrameIdx + 1) % 7, im = rocketSpinFrames[nx];
            if (im && im.complete && im.naturalWidth > 0) rkFrameIdx = nx;
        }
    } else { rkFrameIdx = 0; rkFrameAcc = 0; }
    const bob = Math.sin(now * 0.0031) * 4;
    const sx = (Math.sin(now * 0.093) + Math.sin(now * 0.171) * 0.5) * P.shake * 1.5;
    const sy = (Math.cos(now * 0.117) + Math.cos(now * 0.203) * 0.5) * P.shake * 1.3;
    const fl = rocketPhase === 'flying';
    const jit = Math.sin(now * 0.071) * P.shake * 0.012 + Math.sin(now * 0.0042) * (fl ? 0.04 : 0.05) + Math.sin(now * 0.0097) * (fl ? 0.05 : 0.0);
    drawRocketPlane(ctx, P.x + sx, P.y + sy + bob, P.ang + jit, { flame: true, thr: P.thr, t: now / 1000 });
}

// 7 кадров вращения ракеты — создаются заранее, но src выставляется в preloadRocketAssets()
// (при входе на экран ракеты или в фоновой догрузке после загрузки лобби).
const rocketSpinFrames = [];
for (let i = 1; i <= 7; i++) rocketSpinFrames.push(new Image());
let rkFrameIdx = 0, rkFrameAcc = 0, rkLiveNow = 0;

// Спрайт ракеты увеличен ровно в 1.7 раза относительно прежних 130px.
// safety-fit лишь страхует от обрезки на очень низкой сцене.
const ROCKET_SPRITE_BASE_W = 130;
const ROCKET_SPRITE_ZOOM = 1.7 * 0.85; // текущий размер уменьшен на 15% > 1.445
const ROCKET_NOZZLE_LOCAL = { x: -0.30, y: 0.30 }; // 20% от левого края, 80% от верха спрайта

function rkRocketSpriteMetrics() {
    const sc = rkClamp((RK.w || 390) / 390, 0.8, 1.3);
    let frameImg = rocketSpinFrames[rkFrameIdx];
    if (!(frameImg && frameImg.complete && frameImg.naturalWidth > 0)) frameImg = rocketSpinFrames[0];
    const aspect = (frameImg && frameImg.complete && frameImg.naturalWidth > 0)
        ? frameImg.naturalHeight / frameImg.naturalWidth
        : 1;
    let dw = ROCKET_SPRITE_BASE_W * ROCKET_SPRITE_ZOOM * sc;
    let dh = dw * aspect;
    const sceneW = RK.w || 390;
    const sceneH = RK.h || 280;
    const fit = Math.min(1, (sceneW * 0.86) / dw, (sceneH * 0.82) / dh);
    dw *= fit; dh *= fit;
    return { dw, dh, frameImg, sc, fit };
}

// Две точки сопел в локальных координатах спрайта (ось X — вправо, Y — вниз).
function rkRocketNozzleLocals(dw, dh) {
    const bx = ROCKET_NOZZLE_LOCAL.x * dw;
    const by = ROCKET_NOZZLE_LOCAL.y * dh;
    const off = Math.min(dw, dh) * 0.032; // разносим сопла по перпендикуляру к корпусу
    return [
        { x: bx - off, y: by - off },
        { x: bx + off, y: by + off }
    ];
}

function drawRocketPlane(ctx, x, y, angle, opt) {
    opt = opt || {};
    const sc = rkClamp((RK.w || 390) / 390, 0.8, 1.3);
    const met = rkRocketSpriteMetrics();
    const frameImg = met.frameImg;
    if (frameImg && frameImg.complete && frameImg.naturalWidth > 0) {
        const dw = met.dw, dh = met.dh;
        ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
        if (opt.flame) {   // неоново-зелёное свечение из двух сопел
            const gp = 0.75 + 0.25 * Math.sin((opt.t || 0) * 30);
            const glowK = dw / (ROCKET_SPRITE_BASE_W * sc);
            const gr = (24 + 24 * (opt.thr || 0)) * sc * glowK * gp;
            ctx.globalCompositeOperation = 'lighter';
            for (const n of rkRocketNozzleLocals(dw, dh)) {
                const gg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, gr);
                gg.addColorStop(0, 'rgba(180,255,220,0.9)');
                gg.addColorStop(0.32, 'rgba(25,245,138,0.55)');
                gg.addColorStop(1, 'rgba(25,245,138,0)');
                ctx.fillStyle = gg;
                ctx.beginPath(); ctx.arc(n.x, n.y, gr, 0, Math.PI * 2); ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
        }
        ctx.shadowColor = 'rgba(16,242,150,0.45)'; ctx.shadowBlur = 0;
        ctx.drawImage(frameImg, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
        return;
    }
    const thr = opt.flame ? (opt.thr || 0) : 0;
    const t = opt.t || performance.now() / 1000;
    const OUT = '#151833';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(sc, sc);
    ctx.lineJoin = 'round';

    if (opt.flame) {
        const fl = 0.85 + 0.15 * Math.sin(t * 37) + 0.08 * Math.sin(t * 61);
        const L = (16 + 58 * thr) * fl;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const flame = (len, wid, c0, c1) => {
            const g = ctx.createLinearGradient(-42, 0, -42 - len, 0);
            g.addColorStop(0, c0); g.addColorStop(1, c1);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(-42, -wid);
            ctx.quadraticCurveTo(-42 - len * 0.55, -wid * 0.9, -42 - len, 0);
            ctx.quadraticCurveTo(-42 - len * 0.55, wid * 0.9, -42, wid);
            ctx.closePath(); ctx.fill();
        };
        flame(L, 10, 'rgba(255,150,40,0.9)', 'rgba(255,80,20,0)');
        flame(L * 0.72, 7, 'rgba(255,215,90,0.95)', 'rgba(255,160,40,0)');
        flame(L * 0.42, 4, 'rgba(255,255,230,1)', 'rgba(255,240,180,0)');
        ctx.restore();
    }

    ctx.shadowColor = 'rgba(124,92,240,0.55)';
    ctx.shadowBlur = 0;

    // стабилизаторы (белые с пятнами)
    const fin = (sgn, shade) => {
        ctx.fillStyle = shade;
        ctx.strokeStyle = OUT; ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-6, sgn * 11); ctx.lineTo(-30, sgn * 33); ctx.lineTo(-45, sgn * 33); ctx.lineTo(-38, sgn * 9);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = OUT;
        ctx.beginPath(); ctx.ellipse(-31, sgn * 24, 4.5, 3, 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-20, sgn * 17, 3, 2.2, -0.2, 0, Math.PI * 2); ctx.fill();
    };
    fin(-1, '#c9cfee');
    fin(1, '#f4f6ff');

    // сопло
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#3a3f66'; ctx.strokeStyle = OUT; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.rect(-48, -7, 8, 14); ctx.fill(); ctx.stroke();

    // корпус
    const body = () => {
        ctx.beginPath();
        ctx.moveTo(-42, -12);
        ctx.lineTo(10, -15);
        ctx.quadraticCurveTo(38, -14, 58, 0);
        ctx.quadraticCurveTo(38, 14, 10, 15);
        ctx.lineTo(-42, 12);
        ctx.closePath();
    };
    ctx.shadowColor = 'rgba(124,92,240,0.55)'; ctx.shadowBlur = 0;
    const bg = ctx.createLinearGradient(0, -15, 0, 15);
    bg.addColorStop(0, '#ffe9a0'); bg.addColorStop(0.45, '#f2c14a'); bg.addColorStop(0.78, '#d19a2a'); bg.addColorStop(1, '#a8731a');
    ctx.fillStyle = bg; body(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save(); body(); ctx.clip();
    const ng = ctx.createLinearGradient(0, -15, 0, 15);
    ng.addColorStop(0, '#ffffff'); ng.addColorStop(1, '#c7cdf0');
    ctx.fillStyle = ng; ctx.fillRect(38, -20, 30, 40);               // белый носовой конус
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(38, -16); ctx.lineTo(38, 16); ctx.stroke();
    ctx.setLineDash([3, 3]); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-34, -8); ctx.lineTo(30, -9); ctx.stroke();    // «строчка» на корпусе
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(21,24,51,0.22)'; ctx.fillRect(-30, -20, 7, 40);       // тёмный пояс
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(0, -9, 26, 2.4, -0.03, 0, Math.PI * 2); ctx.fill(); // блик
    ctx.restore();
    ctx.strokeStyle = OUT; ctx.lineWidth = 2.8; body(); ctx.stroke();

    // иллюминатор
    ctx.fillStyle = OUT; ctx.beginPath(); ctx.arc(14, -1, 9.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e9b43c'; ctx.beginPath(); ctx.arc(14, -1, 8.4, 0, Math.PI * 2); ctx.fill();
    const gl = ctx.createRadialGradient(12, -3, 1, 14, -1, 6.4);
    gl.addColorStop(0, '#d4f6ff'); gl.addColorStop(0.55, '#3ea6ff'); gl.addColorStop(1, '#1b3a8a');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(14, -1, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(14, -1, 3.8, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();

    ctx.restore();
}


function rocketSmooth01(v) {
    v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v);
}

const ROCKET_PATH_KEYS = [
    { p: 0.00, x: 0.12, y: 0.88 },
    { p: 0.45, x: 0.50, y: 0.45 },
    { p: 1.00, x: 0.50, y: 0.45 }
];

function rocketPathSample(p) {
    p = Math.max(0, Math.min(1, p));
    let i = 0;
    while (i < ROCKET_PATH_KEYS.length - 2 && p > ROCKET_PATH_KEYS[i + 1].p) i++;
    const a = ROCKET_PATH_KEYS[i];
    const b = ROCKET_PATH_KEYS[i + 1];
    const t = rocketSmooth01((p - a.p) / Math.max(0.0001, b.p - a.p));
    return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t
    };
}

function rocketFlightPose(progress, timeSec, w, h) {
    const lift = Math.min(1, timeSec / 2.8); // плавный взлёт за 2.8 сек (ease-out)
    const easeLift = 1 - Math.pow(1 - lift, 3); // ease-out кубическая кривая
    const p = Math.max(0, Math.min(0.45, progress * easeLift)); // стоп в центре (p?0.45)
    const cur = rocketPathSample(p);
    const before = rocketPathSample(Math.max(0, p - 0.015));
    const after = rocketPathSample(Math.min(0.45, p + 0.015));
    const dx = (after.x - before.x) * w;
    const dy = (after.y - before.y) * h;
    let baseAngle = Math.atan2(dy, dx);
    if (!Number.isFinite(baseAngle)) baseAngle = -Math.PI / 4;

    // Базовый угол: нос вверх-вправо ? -28°
    const basePitch = -28 * Math.PI / 180;

    // Фигура Лиссажу после выхода в центральную зону (p ? 0.45)
    const lissX = Math.sin(timeSec * 0.0014) * (w * 0.11);
    const lissY = Math.cos(timeSec * 0.0021) * (h * 0.06);

    // Динамический тангаж: привязан к вертикальной скорости (производной Лиссажу по Y)
    const vertSpeed = -Math.sin(timeSec * 0.0021) * (h * 0.06) * 0.0021;
    const pitchFromSpeed = Math.max(-0.56, Math.min(0.35, vertSpeed * 0.012)); // примерно -32° … -20°

    const angle = basePitch + pitchFromSpeed;

    return { x: cur.x * w + lissX, y: cur.y * h + lissY, angle, progress: p };
}

function spawnRocketExhaustStar(plane) {
    if (rocketTrailStars.length >= 36) return;
    const met = rkRocketSpriteMetrics();
    const nozzles = rkRocketNozzleLocals(met.dw, met.dh);
    const n = nozzles[Math.random() < 0.5 ? 0 : 1];
    const cos = Math.cos(plane.angle);
    const sin = Math.sin(plane.angle);
    const sx = plane.x + n.x * cos - n.y * sin;
    const sy = plane.y + n.x * sin + n.y * cos;
    // картинка уже повёрнута носом вправо-вверх (~45°), поэтому «назад» — это 135°.
    const speed = 38 + Math.random() * 62;
    const dir = plane.angle + Math.PI * 0.75 + (Math.random() - 0.5) * 0.42;
    const zoomK = met.dw / (ROCKET_SPRITE_BASE_W * met.sc);
    rocketTrailStars.push({
        x: sx + (Math.random() - 0.5) * 3,
        y: sy + (Math.random() - 0.5) * 3,
        vx: Math.cos(dir) * speed,
        vy: Math.sin(dir) * speed,
        life: 1,
        decay: 0.55 + Math.random() * 0.4,
        size: (9 + Math.random() * 7) * zoomK,
        gravity: 55 + Math.random() * 55,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 3.2
    });
}

function spawnRocketDebrisStars(x, y, count) {
    for (let i = 0; i < count; i++) {
        if (rocketTrailStars.length >= 40) break;
        const dir = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 180;
        rocketTrailStars.push({
            x,
            y,
            vx: Math.cos(dir) * speed,
            vy: Math.sin(dir) * speed - 30,
            life: 1,
            decay: 0.65 + Math.random() * 0.55,
            size: 15 + Math.random() * 15,
            gravity: 190 + Math.random() * 130,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 6.5
        });
    }
}

function drawRocketExhaustStars(ctx, dt, plane, allowSpawn) {
    if (allowSpawn) {
        // 1–2 звёздочки за тик (~каждые 4 кадра), без «каши» из частиц.
        rocketExhaustAcc += dt;
        const spawnGap = 0.06;
        let guard = 0;
        while (rocketExhaustAcc >= spawnGap && guard++ < 3) {
            rocketExhaustAcc -= spawnGap;
            const count = Math.random() < 0.3 ? 2 : 1;
            for (let i = 0; i < count; i++) spawnRocketExhaustStar(plane);
        }
    } else {
        rocketExhaustAcc = 0;
    }

    for (let i = rocketTrailStars.length - 1; i >= 0; i--) {
        const s = rocketTrailStars[i];
        s.life -= s.decay * dt;
        if (s.life <= 0) {
            rocketTrailStars.splice(i, 1);
            continue;
        }
        s.vy += s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rotation += s.rotSpeed * dt;
    }

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (const s of rocketTrailStars) {
        const life = Math.max(0, Math.min(1, s.life));
        const fadeIn = Math.min(1, (1 - life) * 9); // мягкое появление без вспышки
        const scaleEase = Math.pow(life, 0.85);
        const size = s.size * (0.22 + 0.78 * scaleEase);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rotation);
        ctx.globalAlpha = fadeIn * Math.pow(life, 1.35);
        ctx.shadowColor = 'rgba(255, 200, 60, 0.65)';
        ctx.shadowBlur = 0;
        if (goldStarImg.complete && goldStarImg.naturalWidth > 0) {
            ctx.drawImage(goldStarImg, -size / 2, -size / 2, size, size);
        } else {
            ctx.fillStyle = 'rgba(255, 214, 70, 1)';
            ctx.beginPath();
            for (let j = 0; j < 5; j++) {
                const a = j * 4 * Math.PI / 5 - Math.PI / 2;
                const px = Math.cos(a) * size * 0.5;
                const py = Math.sin(a) * size * 0.5;
                if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }
    ctx.restore();
}

function drawRocketPlaneVector(ctx, x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    const t = Date.now() / 1000;
    const flick = 0.85 + 0.15 * Math.sin(t * 23) + 0.08 * Math.sin(t * 41);

    // Пламя из сопла: изумрудно-золотое.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flameOuter = ctx.createLinearGradient(-15, 0, -46 * flick, 0);
    flameOuter.addColorStop(0, 'rgba(255, 230, 120, 0.95)');
    flameOuter.addColorStop(0.35, 'rgba(255, 180, 40, 0.85)');
    flameOuter.addColorStop(0.72, 'rgba(0, 230, 138, 0.6)');
    flameOuter.addColorStop(1, 'rgba(0, 180, 100, 0)');
    ctx.fillStyle = flameOuter;
    ctx.beginPath();
    ctx.moveTo(-14, -5.5);
    ctx.quadraticCurveTo(-30, -10, -45 * flick, 0);
    ctx.quadraticCurveTo(-30, 10, -14, 5.5);
    ctx.closePath();
    ctx.fill();

    const flameInner = ctx.createLinearGradient(-14, 0, -30 * flick, 0);
    flameInner.addColorStop(0, 'rgba(255, 255, 220, 1)');
    flameInner.addColorStop(0.45, 'rgba(255, 220, 80, 0.95)');
    flameInner.addColorStop(1, 'rgba(255, 180, 40, 0)');
    ctx.fillStyle = flameInner;
    ctx.beginPath();
    ctx.moveTo(-14, -2.8);
    ctx.quadraticCurveTo(-23, -5, -31 * flick, 0);
    ctx.quadraticCurveTo(-23, 5, -14, 2.8);
    ctx.closePath();
    ctx.fill();

    // Искры.
    ctx.fillStyle = 'rgba(255, 230, 120, 0.9)';
    const sparks = [
        [-27, -7, 1.5], [-34, 4.5, 1.1], [-22, 8, 1.0],
        [-39, -3.5, 0.85], [-30, 9.5, 0.7], [-43, 2, 0.6]
    ];
    sparks.forEach((s, i) => {
        const drift = Math.sin(t * 7 + i * 1.7) * 1.6;
        ctx.globalAlpha = 0.45 + 0.45 * Math.abs(Math.sin(t * 9 + i));
        ctx.beginPath();
        ctx.arc(s[0] - flick * 3, s[1] + drift, s[2], 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // Хвостовые стабилизаторы.
    ctx.fillStyle = '#05C476';
    ctx.beginPath();
    ctx.moveTo(-10, -6.5);
    ctx.lineTo(-19, -15);
    ctx.lineTo(-5.5, -6.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, 6.5);
    ctx.lineTo(-19, 15);
    ctx.lineTo(-5.5, 6.2);
    ctx.closePath();
    ctx.fill();

    // Корпус ракеты — серебристо-изумрудный.
    ctx.shadowColor = 'rgba(0, 230, 138, 0.9)';
    ctx.shadowBlur = 0;
    const body = ctx.createLinearGradient(0, -9, 0, 9);
    body.addColorStop(0, '#e8fff4');
    body.addColorStop(0.35, '#b8f5d8');
    body.addColorStop(0.62, '#6eeab5');
    body.addColorStop(1, '#059669');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.bezierCurveTo(15, -6.2, 2, -9, -14, -6.5);
    ctx.lineTo(-14, 6.5);
    ctx.bezierCurveTo(2, 9, 15, 6.2, 21, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Носовой обтекатель.
    const nose = ctx.createLinearGradient(8, -7, 21, 0);
    nose.addColorStop(0, '#34D399');
    nose.addColorStop(1, '#10B981');
    ctx.fillStyle = nose;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.bezierCurveTo(15, -5.4, 11, -6.6, 8, -6.8);
    ctx.lineTo(8, 6.8);
    ctx.bezierCurveTo(11, 6.6, 15, 5.4, 21, 0);
    ctx.closePath();
    ctx.fill();

    // Иллюминатор с пилотом в шлеме.
    ctx.beginPath();
    ctx.arc(3.5, 0, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = '#04210f';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#86efac';
    ctx.stroke();

    // Шлем.
    ctx.beginPath();
    ctx.arc(3.5, 0.5, 3.3, 0, Math.PI * 2);
    ctx.fillStyle = '#e8fff4';
    ctx.fill();
    // Забрало.
    ctx.beginPath();
    ctx.arc(4.6, 0.3, 2.35, -1.25, 1.25);
    ctx.fillStyle = '#05C476';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(5.4, -0.5, 0.7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fill();

    // Сопло.
    ctx.fillStyle = '#047857';
    ctx.beginPath();
    ctx.moveTo(-14, -4.5);
    ctx.lineTo(-17, -5.5);
    ctx.lineTo(-17, 5.5);
    ctx.lineTo(-14, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawRocketScene(now) {
    if (!rocketCtx) return;
    const ctx = rocketCtx;
    const w = rocketCanvasW || 1, h = rocketCanvasH || 1;
    const t = now / 1000;

    rkDrawBackdrop(ctx, w, h, t, now);

    const frameDt = rocketLastSceneTime
        ? Math.min(0.05, Math.max(0.001, (now - rocketLastSceneTime) / 1000))
        : 0.016;
    rocketLastSceneTime = now;

    rkStepPhysics(frameDt, now, w, h);
    rkDrawSmoke(ctx, frameDt);
    drawRocketExhaustStars(ctx, frameDt, rocketPlanePos, rocketPhase === 'flying' || rocketPhase === 'waiting');

    if (rocketPhase === 'crashed' && rocketCrashFx.active) {
        const fx = rocketCrashFx;
        const elapsed = Math.max(0, now - fx.startTime);

        // Вспышка взрыва и кольца ударной волны.
        if (elapsed < 650) {
            const fp = elapsed / 650;
            const alpha = (1 - fp) * (1 - fp);
            const flashRadius = 60 + 150 * fp;
            const ringRadius = 8 + 220 * fp;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';

            const flashGrad = ctx.createRadialGradient(fx.x, fx.y, 0, fx.x, fx.y, flashRadius);
            flashGrad.addColorStop(0, `rgba(255, 255, 235, ${0.95 * alpha})`);
            flashGrad.addColorStop(0.22, `rgba(255, 214, 90, ${0.8 * alpha})`);
            flashGrad.addColorStop(0.5, `rgba(255, 110, 25, ${0.4 * alpha})`);
            flashGrad.addColorStop(1, 'rgba(255, 40, 0, 0)');
            ctx.fillStyle = flashGrad;
            ctx.beginPath();
            ctx.arc(fx.x, fx.y, flashRadius, 0, Math.PI * 2);
            ctx.fill();

            for (let ring = 0; ring < 2; ring++) {
                const rr = ringRadius * (ring === 0 ? 1 : 0.58);
                const ra = alpha * (ring === 0 ? 0.85 : 0.5);
                ctx.strokeStyle = `rgba(255, ${ring === 0 ? 220 : 160}, ${ring === 0 ? 120 : 50}, ${ra})`;
                ctx.lineWidth = ring === 0 ? 3 : 1.5;
                ctx.shadowColor = `rgba(255, 190, 80, ${ra})`;
                ctx.shadowBlur = 0;
                ctx.beginPath();
                ctx.arc(fx.x, fx.y, rr, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.shadowBlur = 0;

            if (explosionImg.complete && explosionImg.naturalWidth > 0) {
                const imgScale = 0.45 + fp * 2.3;
                const drawW = 130 * imgScale;
                const drawH = drawW * (explosionImg.naturalHeight / explosionImg.naturalWidth);
                ctx.globalAlpha = alpha * 0.95;
                ctx.save();
                ctx.translate(fx.x, fx.y);
                ctx.rotate((fp - 0.5) * 0.35);
                ctx.drawImage(explosionImg, -drawW / 2, -drawH / 2, drawW, drawH);
                ctx.restore();
            }
            ctx.restore();
        }

        // Искры/дым от падающего самолёта.
        const fallStart = 0;
        if (elapsed > fallStart && elapsed < 900) {
            fx.fallAcc = (fx.fallAcc || 0) + frameDt;
            while (fx.fallAcc >= 0.035) {
                fx.fallAcc -= 0.035;
                if (fx.particles.length >= 40) { fx.fallAcc = 0; break; }
                const dir = Math.random() * Math.PI * 2;
                const speed = 25 + Math.random() * 80;
                const smoke = Math.random() < 0.4;
                fx.particles.push({
                    x: fx.planeX + (Math.random() - 0.5) * 26,
                    y: fx.planeY + (Math.random() - 0.5) * 18,
                    vx: Math.cos(dir) * speed,
                    vy: Math.sin(dir) * speed - 10,
                    life: 1,
                    decay: smoke ? 1.2 : 1.8,
                    size: smoke ? 4 + Math.random() * 6 : 1.2 + Math.random() * 2.2,
                    color: smoke ? 'rgba(90, 95, 100, 0.55)' : 'rgba(255, 205, 90, 1)',
                    gravity: smoke ? -20 : 120,
                    rotation: 0,
                    rotSpeed: 0
                });
            }
        }

        // Частицы взрыва.
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = fx.particles.length - 1; i >= 0; i--) {
            const p = fx.particles[i];
            p.life -= (p.decay || 0.7) * frameDt;
            if (p.life <= 0) {
                fx.particles.splice(i, 1);
                continue;
            }
            p.vy += (p.gravity === undefined ? 300 : p.gravity) * frameDt;
            p.x += p.vx * frameDt;
            p.y += p.vy * frameDt;
            p.rotation += (p.rotSpeed || 0) * frameDt;
            const alpha = Math.max(0, Math.min(1, p.life));
            ctx.globalAlpha = alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.35 + alpha * 0.65)), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // Падающий самолёт: его подбрасывает, он вращается и кувырком уходит вниз.
        let planeAlpha = 0;
        if (fx.planeX !== undefined) {
            const gravity = 1350;
            fx.planeVx *= (1 - Math.min(1, 0.4 * frameDt));
            fx.planeVy += gravity * frameDt;
            fx.planeX += fx.planeVx * frameDt;
            fx.planeY += fx.planeVy * frameDt;
            fx.planeAngle += (fx.planeSpin || 4.5) * frameDt;
            const fadeStart = 520;
            const fadeDur = 750;
            planeAlpha = elapsed <= fadeStart ? 1 : Math.max(0, 1 - (elapsed - fadeStart) / fadeDur);
            if (false && planeAlpha > 0 && fx.planeY < h + 180) {
                ctx.save();
                ctx.globalAlpha = planeAlpha;
                drawRocketPlane(ctx, fx.planeX, fx.planeY, fx.planeAngle);
                ctx.restore();
            }
        }

        const planeGone = elapsed > 1400 || fx.planeY > h + 180 || planeAlpha <= 0;
        if (fx.particles.length === 0 && planeGone) {
            fx.active = false;
        }
    } else if (rocketPhase === 'flying' || rocketPhase === 'waiting') {
        rkDrawRocketLive(ctx, now);
    }
}

function startRocketCanvasLoop() {
    if (rocketRaf || document.hidden || window.__rkCovered) return;
    rocketRaf = requestAnimationFrame(rocketDrawFrame);
}
function stopRocketCanvasLoop() {
    cancelAnimationFrame(rocketRaf);
    rocketRaf = 0;
}
let rocketLastFrameAt = 0;
function rocketDrawFrame(now) {
    if (currentView !== 'rocket' || document.hidden || window.__rkCovered) { rocketRaf = 0; return; }
    // На слабых устройствах (perf-lite) canvas-сцена рисуется в ~30 FPS: логика множителя
    // считается по Date.now(), поэтому математика и тайминги раунда не меняются.
    if (PERF.lite && rocketLastFrameAt && now - rocketLastFrameAt < 32) {
        rocketRaf = requestAnimationFrame(rocketDrawFrame);
        return;
    }
    rocketLastFrameAt = now;
    if (rocketFlying) updateRocketTick();
    drawRocketScene(now);
    rocketRaf = requestAnimationFrame(rocketDrawFrame);
}

function updateRocketTick() {
    if (!rocketFlying || rocketPhase !== 'flying') return;
    const elapsedMs = Math.max(0, (Date.now() + rocketServerOffset) - rocketStartedAt);
    let mult = Math.min(100, +Math.exp((rocketGrowthK || 0.00008) * elapsedMs).toFixed(2));
    if (!Number.isFinite(mult) || mult < 1) mult = 1;
    if (rocketServerMult > mult) mult = rocketServerMult;
    rocketMultiplier = mult;
    updateRocketMultUI();
    syncRocketBetUI();
    if (rocketBetActive && !rocketCashedOut && rocketAutoEnabled && rocketAutoCashout > 1) {
        if (rocketMultiplier >= rocketAutoCashout) {
            cashoutRocket(true);
        }
    }
}

// Фоновая страховка: автовывод и множитель продолжают работать, даже если игрок ушёл с экрана Ракетки.
// Интервал существует только пока активна ставка, чтобы не крутить таймер вхолостую.
function startRocketBgTick() {
    if (rocketBgTickTimer) return;
    rocketBgTickTimer = setInterval(() => {
        if (!rocketFlying || !rocketBetActive || currentView === 'rocket') return;
        updateRocketTick();
    }, 100);
}
function stopRocketBgTick() {
    if (rocketBgTickTimer) clearInterval(rocketBgTickTimer);
    rocketBgTickTimer = null;
}
function syncRocketBgTick() {
    if (rocketBetActive) startRocketBgTick();
    else stopRocketBgTick();
}

// Плавный обратный отсчёт фазы ставок с крупными цифрами в правом верхнем углу арены.
let rocketCountdownRaf = 0;
let rocketCountdownCurrent = 0;
let rocketCountdownTarget = 0;
const rkCountdownWrapEl = document.getElementById('rocketCountdownWrap');
const rkCountdownNumEl = document.getElementById('rocketCountdown');
const rkCountdownArcEl = document.getElementById('rocketRingArc');
let rkCountdownArcLast = '';
function rocketCountdownTick() {
    if (document.hidden) { rocketCountdownRaf = 0; return; }
    if (rocketPhase !== 'waiting' || currentView !== 'rocket') {
        if (rkCountdownWrapEl && !rkCountdownWrapEl.classList.contains('hidden')) rkCountdownWrapEl.classList.add('hidden');
        rocketCountdownRaf = 0;
        return;
    }
    let left = rocketTimeLeftMs;
    if (rocketBetEndAt > 0) left = Math.max(0, rocketBetEndAt - (Date.now() + rocketServerOffset));
    const seconds = Math.ceil(left / 1000);
    rocketCountdownTarget = seconds;

    if (rkCountdownWrapEl && rkCountdownWrapEl.classList.contains('hidden')) rkCountdownWrapEl.classList.remove('hidden');
    if (!window.__rkCdMax || left > window.__rkCdMax) window.__rkCdMax = Math.max(1000, left);
    if (rkCountdownArcEl) {
        const arcOffset = String(289.03 * (1 - Math.max(0, Math.min(1, left / window.__rkCdMax))));
        if (arcOffset !== rkCountdownArcLast) {
            rkCountdownArcLast = arcOffset;
            rkCountdownArcEl.style.strokeDashoffset = arcOffset;
        }
    }

    // Плавная смена цифры
    if (rocketCountdownCurrent !== rocketCountdownTarget) {
        rocketCountdownCurrent = rocketCountdownTarget;
        if (rkCountdownNumEl) {
            rkCountdownNumEl.textContent = rocketCountdownCurrent >= 1 ? String(rocketCountdownCurrent) : '';
        }
    }

    // Текст статуса внизу (rocketStatusText сам пропускает запись, если строка не изменилась)
    rocketStatusText(`Ставки: ${Math.max(0, rocketCountdownCurrent)}с`);

    rocketCountdownRaf = requestAnimationFrame(rocketCountdownTick);
}
function startRocketCountdown() {
    if (rocketCountdownRaf) return;
    rocketCountdownRaf = requestAnimationFrame(rocketCountdownTick);
}
function stopRocketCountdown() {
    window.__rkCdMax = 0;
    rkCountdownArcLast = '';
    cancelAnimationFrame(rocketCountdownRaf);
    rocketCountdownRaf = 0;
    if (rkCountdownWrapEl) rkCountdownWrapEl.classList.add('hidden');
}

// Отсчёт запускается/останавливается точечно из pollRocketStatus() и showView('rocket').

function rocketResolveRoundId(data) {
    if (!data || typeof data !== 'object') return null;
    const candidates = [data.gameId, data.roundId, data.round_id, data.id, data.round && (data.round.gameId || data.round.roundId || data.round.id), data.data && (data.data.gameId || data.data.roundId || data.data.id)];
    for (const c of candidates) {
        if (c !== undefined && c !== null && c !== '') return c;
    }
    return rocketRoundId;
}

function rocketPollNextDelay() {
    const now = Date.now() + rocketServerOffset;
    if (rocketPhase === 'crashed') return 3050;
    if (rocketPhase === 'waiting') {
        const betEndAt = Number(rocketBetEndAt || 0);
        const toEnd = betEndAt > 0 ? Math.max(0, betEndAt - now) : 0;
        return Math.min(2500, Math.max(120, toEnd + 120));
    }
    if (rocketPhase === 'flying') return rocketBetActive ? 1300 : 3500;
    return 2500;
}
function rocketSchedulePoll() {
    if (rocketPollTimer) clearTimeout(rocketPollTimer);
    rocketPollTimer = null;
    if (document.hidden) return;
    if (currentView !== 'rocket' && !rocketBetActive) { stopRocketPolling(); return; }
    const delay = rocketPollNextDelay();
    rocketPollTimer = setTimeout(() => {
        rocketPollTimer = null;
        pollRocketStatus();
    }, delay);
}
function startRocketPolling() {
    pollRocketStatus();
    rocketSchedulePoll();
}
function stopRocketPolling() {
    if (rocketPollTimer) clearTimeout(rocketPollTimer);
    rocketPollTimer = null;
}

async function pollRocketStatus() {
    if (rocketPollBusy) return;
    if (currentView !== 'rocket' && !rocketBetActive) { stopRocketPolling(); return; }
    rocketPollBusy = true;
    try {
        const statusPayload = {};
        if (rocketRoundId !== null && rocketRoundId !== undefined) statusPayload.roundId = rocketRoundId;
        const data = await api('/api/rocket/status', statusPayload);
        if (!data) return;
        if (data.ok === false) return;
        // Пока идёт оптимистичный кэшаут, не даём поллингу откатывать UI до ответа сервера.
        if (rocketOptimistic) return;
        syncRocketServerTime(data);

        const phaseRaw = String(data.phase || (data.crashed ? 'crashed' : 'waiting')).toLowerCase();
        const phase = phaseRaw === 'flying' || phaseRaw === 'crashed' ? phaseRaw : 'waiting';
        const prevPhase = rocketPhase;
        const incomingRound = data.roundId ?? data.round_id ?? data.gameId;
        const newRound = incomingRound !== undefined && incomingRound !== null && String(incomingRound) !== String(rocketRoundId);
        const roundRestart = phase === 'waiting' && prevPhase !== 'waiting';

        if (newRound || roundRestart) {
            rocketRoundId = incomingRound !== undefined && incomingRound !== null ? incomingRound : rocketRoundId;
            rocketCashedOut = false;
            rocketCashoutMult = 0;
            rocketCashoutWin = 0;
            rocketBetActive = false;
            rocketMyBet = null;
            rocketMultiplier = 1;
            rocketServerMult = 0;
            rocketCrashTarget = 0;
            rocketStartedAt = 0;
            rocketCrashBadge?.classList.remove('show');
        } else if (incomingRound !== undefined && incomingRound !== null) {
            rocketRoundId = incomingRound;
        }

        if (Array.isArray(data.history)) {
            rocketHistoryValues = data.history.map(h => {
                if (h && typeof h === 'object') return Number(h.crashPoint ?? h.mult ?? h.multiplier ?? h.value ?? h.x);
                return Number(h);
            }).filter(v => Number.isFinite(v) && v > 0).slice(0, 14);
        }
        const incomingBets = Array.isArray(data.bets) ? data.bets : [];
        const incomingLastBets = Array.isArray(data.lastBets) ? data.lastBets : [];
        if (incomingBets.length) {
            rocketBets = incomingBets;
            if (phase === 'waiting') rocketLastBets = [];
        } else if (phase === 'waiting') {
            if (incomingLastBets.length) {
                rocketLastBets = incomingLastBets.map(b => ({
                    ...b,
                    status: b && b.status === 'active' ? 'lost' : b?.status
                }));
            } else if (rocketLastBets.length) {
                rocketLastBets = rocketLastBets.map(b => ({
                    ...b,
                    status: b && b.status === 'active' ? 'lost' : b?.status
                }));
            }
            rocketBets = [];
        } else {
            rocketBets = [];
            rocketLastBets = [];
        }

        rocketMyBet = data.myBet && typeof data.myBet === 'object' ? data.myBet : null;
        const myStatus = String((rocketMyBet && rocketMyBet.status) || '').toLowerCase();
        if (rocketMyBet) {
            const myBetAmount = Number(rocketMyBet.bet ?? rocketMyBet.amount);
            if (Number.isFinite(myBetAmount) && myBetAmount > 0) rocketBetAmount = myBetAmount;
            if (myStatus === 'active') {
                rocketBetActive = true;
            } else if (myStatus === 'won') {
                rocketBetActive = false;
                rocketCashedOut = true;
                rocketCashoutMult = Number(rocketMyBet.mult ?? rocketMyBet.multiplier) || rocketCashoutMult || 1;
                rocketCashoutWin = Number(rocketMyBet.win ?? rocketMyBet.payout) || rocketCashoutWin || (rocketBetAmount * rocketCashoutMult);
            } else if (myStatus === 'lost' || myStatus === 'crashed') {
                rocketBetActive = false;
            }
        }

        rocketGrowthK = Number(data.k) || rocketGrowthK || 0.00008;
        const timeLeft = Number(data.timeLeftMs);
        if (Number.isFinite(timeLeft) && timeLeft >= 0 && phase === 'waiting') {
            rocketTimeLeftMs = timeLeft;
            rocketBetEndAt = Date.now() + rocketServerOffset + timeLeft;
        } else if (phase === 'waiting') {
            let betEndAt = Number(data.betEndAt) || 0;
            if (betEndAt > 0 && betEndAt < 100000000000) betEndAt *= 1000;
            rocketBetEndAt = betEndAt;
            rocketTimeLeftMs = betEndAt > 0 ? Math.max(0, betEndAt - (Date.now() + rocketServerOffset)) : 0;
        }

        rocketPhase = phase;
        if (rocketViewEl) rocketViewEl.classList.toggle('rocket-waiting', phase === 'waiting');
        if (phase === 'waiting') {
            if (currentView === 'rocket') startRocketCountdown();
            rocketFlying = false;
            rocketMultiplier = 1;
            rocketServerMult = 0;
            rocketStartedAt = 0;
            rocketCrashTarget = 0;
            rocketCrashBadge?.classList.remove('show');
            rocketStatusText(`Ставки: ${Math.ceil(Math.max(0, rocketTimeLeftMs) / 1000)}с`);
        } else if (phase === 'flying') {
            stopRocketCountdown();
            rocketFlying = true;
            rocketStartedAt = Number(data.flyStartAt) || rocketStartedAt || Date.now();
            const serverMult = Number(data.serverMult ?? data.mult ?? data.multiplier) || 0;
            if (serverMult > rocketServerMult) rocketServerMult = serverMult;
            rocketCrashBadge?.classList.remove('show');
            updateRocketTick();
            const shownWin = rocketCashoutWin > 0 ? rocketCashoutWin : rocketBetAmount * rocketCashoutMult;
            rocketStatusText(rocketCashedOut ? `Вы забрали +${formatStars(shownWin)} ⭐` : '');
            if (currentView === 'rocket') startRocketCanvasLoop();
        } else {
            stopRocketCountdown();
            rocketFlying = false;
            const crashPoint = Number(data.crashPoint ?? data.serverMult ?? data.crashMult) || rocketMultiplier || 1;
            if (prevPhase !== 'crashed') {
                crashRocket(crashPoint);
            } else {
                rocketMultiplier = crashPoint;
            }
        }
        syncRocketBgTick();

        if (data.balance !== undefined) applyServerBalance(data.balance, false);

        updateRocketMultUI();
        syncRocketBetUI();
        renderRocketParticipants();
        renderRocketHistory();
    } catch (e) {
    } finally {
        rocketPollBusy = false;
        rocketSchedulePoll();
    }
}

async function startRocketRound() {
    if (rocketStarting || rocketCashing) return;
    if (rocketPhase !== 'waiting') { showAppToast('Ставки принимаются только в ожидании раунда'); return; }
    if (rocketBetActive || (rocketMyBet && /^(active|won)$/.test(String(rocketMyBet.status || '').toLowerCase()))) {
        showAppToast('Вы уже сделали ставку в этом раунде');
        return;
    }
    if (!tg?.initData) { showAppToast('Откройте игру в Telegram'); return; }
    const bet = rocketBetFromInput();
    if (!Number.isFinite(bet) || bet < 1) { showAppToast('Минимальная ставка — 1 ⭐'); return; }
    if (bet > 150) { showAppToast('Максимальная ставка — 150 ⭐'); return; }
    if (bet > balance) {
        openCashierTab('deposit');
        showAppToast('Пополните баланс для игры');
        return;
    }

    rocketStarting = true;
    rocketBetActive = true;
    startRocketBgTick();
    rocketBetAmount = bet;
    rocketCashedOut = false;
    rocketCashoutMult = 0;
    rocketCashoutWin = 0;
    rocketStatusText(`Ставка принята (${formatStars(bet)} ⭐)`);
    syncRocketBetUI();
    renderRocketParticipants();
    try {
        const data = await api('/api/rocket/start', {
            bet,
            autoCashout: rocketAutoEnabled ? rocketAutoCashout : 0
        });
        if (!data || data.ok === false) {
            rocketBetActive = false;
            rocketMyBet = null;
            if (!isSuppressedError(data && data.error)) showAppToast((data && data.error) || 'Не удалось сделать ставку');
            return;
        }
        syncRocketServerTime(data);
        const incomingRound = data.roundId ?? data.round_id ?? data.gameId;
        if (incomingRound !== undefined && incomingRound !== null) rocketRoundId = incomingRound;
        const myBet = data.myBet && typeof data.myBet === 'object' ? data.myBet : { status: 'active', bet };
        if (myBet.bet === undefined && myBet.amount === undefined) myBet.bet = bet;
        rocketMyBet = myBet;
        rocketBetActive = String(myBet.status || 'active').toLowerCase() === 'active';
        if (Array.isArray(data.bets) && data.bets.length) {
            rocketBets = data.bets;
            rocketLastBets = [];
        }
        if (data.balance !== undefined) applyServerBalance(data.balance, true);
        if (data.totalWagered !== undefined) userWagered = Number(data.totalWagered) || userWagered;
        if (data.dailyWagered !== undefined) { dailyWagered = Number(data.dailyWagered) || 0; updateDailyQuestUI(); }
        if (data.requiredWager !== undefined) userRequiredWager = Number(data.requiredWager) || 0;
        if (data.bonusTargetBalance !== undefined) bonusTargetBalance = Number(data.bonusTargetBalance) || 0;
        updateWithdrawWagerBox();
        rocketStatusText(`Ставка принята (${formatStars(bet)} ⭐)`);
        haptic('medium');
        startRocketPolling();
        if (currentView === 'rocket') startRocketCanvasLoop();
    } catch (e) {
        rocketBetActive = false;
        rocketMyBet = null;
        showAppToast('Ошибка сети, попробуйте ещё раз');
    } finally {
        rocketStarting = false;
        syncRocketBgTick();
        syncRocketBetUI();
        renderRocketParticipants();
        renderRocketHistory();
    }
}

function rocketMyTgId() {
    const id = tg?.initDataUnsafe?.user?.id;
    return id !== undefined && id !== null ? String(id) : '';
}
function rocketBetIsMine(b, myBet) {
    if (!b || typeof b !== 'object') return false;
    if (b.mine === true) return true;
    const myId = rocketMyTgId();
    const myTg = myBet && myBet.tgId !== undefined && myBet.tgId !== null ? String(myBet.tgId) : '';
    if (myId && String(b.tgId || '') === myId) return true;
    if (myTg && String(b.tgId || '') === myTg) return true;
    const user = tg?.initDataUnsafe?.user;
    const myName = user?.username ? `@${user.username}` : (user?.first_name || '');
    return !!(myName && String(b.username || '') === myName);
}
function hideAppToastImmediately() {
    clearTimeout(appToastTimer);
    appToastTimer = null;
    document.getElementById('appToast')?.classList.remove('show');
}
function rollbackRocketOptimistic(showCrash, crashPoint) {
    const opt = rocketOptimistic;
    if (!opt) return;
    rocketOptimistic = null;

    // Откатываем баланс и состояние ставки к значению до клика.
    updateBalanceUI(opt.prevBalance, false);
    rocketBetActive = opt.prevBetActive;
    rocketCashedOut = opt.prevCashedOut;
    rocketCashoutMult = opt.prevCashoutMult;
    rocketCashoutWin = opt.prevCashoutWin;
    syncRocketBgTick();
    rocketMyBet = opt.prevMyBet && typeof opt.prevMyBet === 'object' ? { ...opt.prevMyBet } : opt.prevMyBet;
    rocketBets = opt.prevBets.map(b => (b && typeof b === 'object' ? { ...b } : b));
    if (rocketStateEl) { rocketStateEl.innerHTML = opt.prevStatusHtml; rocketStateHtmlCache = opt.prevStatusHtml; }
    hideAppToastImmediately();

    if (showCrash) {
        if (rocketMyBet && typeof rocketMyBet === 'object') {
            rocketMyBet = { ...rocketMyBet, status: 'lost', mult: 0, win: 0 };
        }
        rocketBets = rocketBets.map(b => (rocketBetIsMine(b, opt.prevMyBet)
            ? { ...b, status: 'lost', mult: 0, win: 0 }
            : b));
        crashRocket(crashPoint || opt.currentMult || rocketMultiplier || 1);
    } else {
        syncRocketBetUI();
        renderRocketParticipants();
    }
}

async function cashoutRocket(auto = false) {
    if (!rocketFlying || !rocketBetActive || rocketCashedOut || rocketCashing || rocketStarting) return;
    if (rocketRoundId === null || rocketRoundId === undefined) return;

    // Мгновенный оптимистичный кэшаут: фиксируем текущий множитель и примерный выигрыш.
    const currentMult = Math.max(1, Number(rocketMultiplier) || 1);
    const bet = Number(rocketBetAmount) || Number(rocketMyBet && (rocketMyBet.bet ?? rocketMyBet.amount)) || 0;
    const estimatedWin = +(bet * currentMult).toFixed(2);

    rocketCashing = true;
    const optimistic = {
        prevBalance: Number(balance) || 0,
        prevBetActive: rocketBetActive,
        prevCashedOut: rocketCashedOut,
        prevCashoutMult: rocketCashoutMult,
        prevCashoutWin: rocketCashoutWin,
        prevMyBet: rocketMyBet && typeof rocketMyBet === 'object' ? { ...rocketMyBet } : rocketMyBet,
        prevBets: Array.isArray(rocketBets) ? rocketBets.map(b => (b && typeof b === 'object' ? { ...b } : b)) : [],
        prevStatusHtml: rocketStateEl ? rocketStateEl.innerHTML : '',
        currentMult,
        estimatedWin
    };
    rocketOptimistic = optimistic;

    rocketBetActive = false;
    stopRocketBgTick();
    rocketCashoutMult = currentMult;
    rocketCashoutWin = estimatedWin;

    const myId = rocketMyTgId();
    const meUser = tg?.initDataUnsafe?.user;
    const myName = meUser?.username ? `@${meUser.username}` : (meUser?.first_name || 'Вы');
    if (rocketMyBet && typeof rocketMyBet === 'object') {
        rocketMyBet = { ...rocketMyBet, status: 'won', mult: currentMult, win: estimatedWin, bet: Number(rocketMyBet.bet ?? bet) };
    } else {
        rocketMyBet = { tgId: myId, username: myName, status: 'won', mult: currentMult, win: estimatedWin, bet };
    }
    let patchedMine = false;
    rocketBets = (Array.isArray(rocketBets) ? rocketBets : []).map((b) => {
        if (!rocketBetIsMine(b, optimistic.prevMyBet)) return b;
        patchedMine = true;
        return { ...b, status: 'won', mult: currentMult, win: estimatedWin };
    });
    if (!patchedMine) {
        rocketBets = [{
            tgId: rocketMyBet.tgId || myId,
            username: rocketMyBet.username || myName,
            bet,
            mult: currentMult,
            win: estimatedWin,
            status: 'won'
        }, ...rocketBets];
    }

    // Блокируем кнопку и показываем «Забираем…» до подтверждения сервера.
    // Баланс, победный звук и тост применяются только после ответа /api/rocket/cashout,
    // чтобы не было «выигрыша, который потом откатился в краш».
    rocketCashedOut = false;
    rocketStatusText('Забираем…');
    syncRocketBetUI();
    renderRocketParticipants();

    try {
        const data = await api('/api/rocket/cashout', {
            roundId: rocketRoundId,
            isAuto: Boolean(auto)
        });

        if (data && (data.ok !== false || data.alreadyWon === true) && (data.alreadyWon === true || !data.crashed)) {
            // Успех (в т.ч. alreadyWon): начисляем баланс, звук, тост только после подтверждения сервера.
            const serverBet = data.myBet && typeof data.myBet === 'object' ? data.myBet : null;
            const finalMultRaw = data.mult ?? data.multiplier ?? (serverBet && (serverBet.mult ?? serverBet.multiplier));
            const finalMult = finalMultRaw !== undefined && finalMultRaw !== null && Number(finalMultRaw) > 0 ? Number(finalMultRaw) : optimistic.currentMult;
            const winRaw = data.win ?? data.amount ?? data.payout ?? (serverBet && (serverBet.win ?? serverBet.payout));
            const win = winRaw !== undefined && winRaw !== null && winRaw !== ''
                ? (Number(winRaw) || 0)
                : (data.alreadyWon === true ? optimistic.estimatedWin : +(bet * finalMult).toFixed(2));

            rocketCashedOut = true;
            rocketBetActive = false;
            rocketCashoutMult = finalMult;
            rocketCashoutWin = win;

            if (serverBet) {
                rocketMyBet = serverBet;
            } else if (rocketMyBet && typeof rocketMyBet === 'object') {
                rocketMyBet = { ...rocketMyBet, status: 'won', mult: finalMult, win, bet };
            }
            if (Array.isArray(data.bets) && data.bets.length) {
                rocketBets = data.bets;
            } else {
                rocketBets = (Array.isArray(rocketBets) ? rocketBets : []).map((b) => (
                    rocketBetIsMine(b, optimistic.prevMyBet)
                        ? { ...b, status: 'won', mult: finalMult, win }
                        : b
                ));
            }

            if (data.balance !== undefined && data.balance !== null) applyServerBalance(data.balance, false);
            else updateBalanceUI(optimistic.prevBalance + win, false);
            if (data.totalWagered !== undefined) userWagered = Number(data.totalWagered) || userWagered;
            if (data.dailyWagered !== undefined) { dailyWagered = Number(data.dailyWagered) || 0; updateDailyQuestUI(); }
            if (data.requiredWager !== undefined) userRequiredWager = Number(data.requiredWager) || 0;
            if (data.bonusTargetBalance !== undefined) bonusTargetBalance = Number(data.bonusTargetBalance) || 0;
            updateWithdrawWagerBox();
            handleLiveWinsPayload(data);
            rocketStatusText(`Вы забрали +${formatStars(win)} ⭐`);
            showAppToast(`Выигрыш +${formatStars(win)} ⭐`);
            sfxWin();
            hapticNotify('success');
            renderRocketParticipants();
            syncRocketBetUI();
            rocketOptimistic = null;
        } else if (data && data.ok && data.crashed) {
            // Ракета взорвалась на сервере раньше клика — откат и состояние «КРАШ».
            rollbackRocketOptimistic(true, Number(data.crashPoint ?? data.serverMult ?? data.mult) || optimistic.currentMult);
        } else {
            const err = String((data && data.error) || '');
            rollbackRocketOptimistic(false, optimistic.currentMult);
            if (!isSuppressedError(err)) showAppToast(err || 'Не удалось забрать ставку');
        }
    } catch (e) {
        rollbackRocketOptimistic(false, optimistic.currentMult);
        showAppToast('Ошибка сети, попробуйте ещё раз');
    } finally {
        rocketCashing = false;
        if (rocketOptimistic === optimistic) rocketOptimistic = null;
        syncRocketBgTick();
        syncRocketBetUI();
        renderRocketParticipants();
    }
}

function crashRocket(value) {
    const mult = Math.max(1, Number(value) || rocketMultiplier || 1);
    rocketPhase = 'crashed';
    rocketFlying = false;
    rocketBetActive = false;
    stopRocketBgTick();
    stopRocketCountdown();
    rocketCashing = false;
    rocketStarting = false;
    rocketMultiplier = mult;
    updateRocketMultUI();
    addRocketCrashToHistory(mult);
    rocketStatusText(`Краш на x${mult.toFixed(2)}`);
    rocketCrashBadge?.classList.add('show');
    syncRocketBetUI();
    renderRocketParticipants();
    blackHapticCrash();

    if (rocketPlanePos.x || rocketPlanePos.y) {
        const now = performance.now();
        const particles = [];
        const count = 24 + Math.floor(Math.random() * 8);
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 50 + Math.random() * 240;
            const isSmoke = Math.random() < 0.38;
            const isSpark = !isSmoke && Math.random() < 0.6;
            particles.push({
                x: rocketPlanePos.x + (Math.random() - 0.5) * 14,
                y: rocketPlanePos.y + (Math.random() - 0.5) * 14,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 25,
                life: 1,
                decay: isSmoke ? 0.55 + Math.random() * 0.35 : 0.75 + Math.random() * 0.6,
                size: isSmoke ? 5 + Math.random() * 8 : 1.8 + Math.random() * 3.2,
                color: isSmoke
                    ? `rgba(80, 85, 90, ${0.3 + Math.random() * 0.3})`
                    : (isSpark
                        ? `rgba(255, ${190 + Math.floor(Math.random() * 60)}, ${60 + Math.floor(Math.random() * 60)}, 1)`
                        : `rgba(255, ${120 + Math.floor(Math.random() * 70)}, ${40 + Math.floor(Math.random() * 40)}, 1)`),
                gravity: isSmoke ? -18 : 220 + Math.random() * 180,
                isSpark,
                rotation: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 5
            });
        }
        const baseAngle = rocketPlanePos.angle;
        rocketCrashFx = {
            active: true,
            x: rocketPlanePos.x,
            y: rocketPlanePos.y,
            angle: baseAngle,
            startTime: now,
            particles,
            planeX: rocketPlanePos.x,
            planeY: rocketPlanePos.y,
            planeAngle: baseAngle,
            planeVx: Math.cos(baseAngle) * (70 + Math.random() * 60),
            planeVy: Math.sin(baseAngle) * (70 + Math.random() * 60) - 80,
            planeSpin: (Math.random() < 0.5 ? -1 : 1) * (4.2 + Math.random() * 2.6),
            fallAcc: 0
        };
        spawnRocketDebrisStars(rocketPlanePos.x, rocketPlanePos.y, 10 + Math.floor(Math.random() * 6));
    }

    clearTimeout(rocketCrashTimer);
    rocketCrashTimer = setTimeout(() => {
        rocketCrashBadge?.classList.remove('show');
    }, 2200);
}

function blackHapticCrash() {
    try { window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred?.('error'); } catch (e) {}
    sfxLoss();
}

document.querySelectorAll('.rocket-bet-chip[data-rocket-bet]').forEach(btn => {
    btn.onclick = () => {
        haptic('light');
        if (rocketPhase !== 'waiting' || rocketBetActive || rocketStarting || rocketCashing) return;
        rocketBetAmount = Math.max(1, Math.floor(Number(btn.dataset.rocketBet)));
        syncRocketBetUI(true);
    };
});
document.getElementById('rocketMaxBtn')?.addEventListener('click', () => {
    if (rocketPhase !== 'waiting' || rocketBetActive || rocketStarting || rocketCashing) return;
    const maxBet = Math.min(150, Math.floor(balance));
    rocketBetAmount = Math.max(1, maxBet);
    syncRocketBetUI(true);
});
document.getElementById('rocketSoundBtn')?.addEventListener('click', () => {
    soundOn = !soundOn;
    saveSetting('soundOn', soundOn);
    document.querySelectorAll('.switch, .settings-switch').forEach(s => s.classList.toggle('on', soundOn));
    document.getElementById('rocketSoundBtn')?.classList.toggle('active', soundOn);
    try { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light'); } catch (e) {}
});
document.getElementById('rocketFairBtn')?.addEventListener('click', () => {
    rpOpenInfo('fair');
});
document.getElementById('rocketHelpBtn')?.addEventListener('click', () => {
    rpOpenInfo('fair');
});
rocketBetInput?.addEventListener('input', () => {
    const val = Math.floor(Number(rocketBetInput.value) || 0);
    rocketBetAmount = Math.max(1, val || 1);
    syncRocketBetUI(false);
});
rocketBetInput?.addEventListener('blur', () => syncRocketBetUI(true));
rocketAutoToggle?.addEventListener('change', () => { rocketAutoEnabled = !!rocketAutoToggle.checked; });
rocketAutoInput?.addEventListener('input', () => {
    const normalized = String(rocketAutoInput.value || '').replace(',', '.');
    rocketAutoCashout = Math.max(1.1, Number(normalized) || 2);
});
rocketAutoInput?.addEventListener('blur', () => {
    const normalized = String(rocketAutoInput.value || '').replace(',', '.');
    rocketAutoCashout = Math.max(1.1, Number(normalized) || 2);
    rocketAutoInput.value = rocketAutoCashout.toFixed(2);
});
rocketActionBtn?.addEventListener('click', () => {
    if (rocketPhase === 'flying' && rocketBetActive && !rocketCashedOut) cashoutRocket(false);
    else if (rocketPhase === 'waiting' && !rocketBetActive && !rocketStarting && !rocketCashing) startRocketRound();
});


/* ===== Шторка «Ставка в Ракетке» ===== */
const rkSheetEl = document.getElementById('rkSheet');
const rkBackdropEl = document.getElementById('rkSheetBackdrop');
const rkPlaceBtnEl = document.getElementById('rkPlaceBtn');
let rkSheetChips = null;
let rkSheetSig = '';
function rkPositionSheet() {
    const nav = document.querySelector('.cr-bottom-nav');
    let bottom = 0;
    if (nav) { const r = nav.getBoundingClientRect(); if (r.height > 0) bottom = Math.max(0, window.innerHeight - r.top); }
    if (rkSheetEl) rkSheetEl.style.bottom = bottom + 'px';
    if (rkBackdropEl) rkBackdropEl.style.bottom = bottom + 'px';
}
function rkOpenSheet() {
    if (!rkSheetEl) return;
    rkPositionSheet();
    syncRocketBetUI(true);
    rkSheetEl.classList.add('open');
    rkBackdropEl && rkBackdropEl.classList.add('open');
    try { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light'); } catch (e) {}
}
function rkCloseSheet() {
    rkSheetEl && rkSheetEl.classList.remove('open');
    rkBackdropEl && rkBackdropEl.classList.remove('open');
}
function rkSyncSheet() {
    const btn = rkPlaceBtnEl;
    if (!btn) return;
    const amt = Math.max(1, Math.floor(Number(rocketBetInput && rocketBetInput.value) || rocketBetAmount || 1));
    const blocked = rocketBetActive || rocketStarting || rocketCashing || rocketPhase !== 'waiting';
    const sig = amt + '|' + (blocked ? 1 : 0);
    if (sig === rkSheetSig) return;
    rkSheetSig = sig;
    btn.innerHTML = `Поставить ${amt} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
    btn.disabled = blocked;
    if (blocked) rkCloseSheet();
    if (!rkSheetChips) rkSheetChips = Array.from(document.querySelectorAll('#rkSheet .rocket-bet-chip[data-rocket-bet]'));
    for (const b of rkSheetChips) b.classList.toggle('on', Number(b.dataset.rocketBet) === amt);
}
// кнопка на экране: до старта открывает шторку, в полёте остаётся «Забрать»
rocketViewEl?.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#rocketActionBtn');
    if (!b) return;
    if (rocketPhase === 'waiting' && !rocketBetActive && !rocketStarting && !rocketCashing && !b.disabled) {
        e.stopImmediatePropagation(); e.stopPropagation();
        rkOpenSheet();
    }
}, true);
rkBackdropEl?.addEventListener('click', rkCloseSheet);
document.getElementById('rkGrab')?.addEventListener('click', rkCloseSheet);
(function () {
    const grab = document.getElementById('rkGrab');
    let y0 = null;
    grab?.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
    grab?.addEventListener('touchmove', e => { if (y0 !== null && e.touches[0].clientY - y0 > 50) { y0 = null; rkCloseSheet(); } }, { passive: true });
})();
document.getElementById('rkPlaceBtn')?.addEventListener('click', () => {
    haptic('light');
    rkCloseSheet();
    startRocketRound();
});
rocketBetInput?.addEventListener('input', rkSyncSheet);
document.querySelectorAll('#rkSheet .rocket-bet-chip').forEach(b => b.addEventListener('click', () => setTimeout(rkSyncSheet, 0)));
window.addEventListener('resize', rkPositionSheet);

/* ===== Энергосбережение: пауза анимаций при сворачивании и под модалками ===== */
(function () {
    const root = document.documentElement;
    function covered() { return !!document.querySelector('#chickenScreen .modal-bg.open'); }
    function sync() {
        window.__rkCovered = covered();
        const stop = document.hidden;
        root.classList.toggle('perf-paused', stop);
        if (stop || window.__rkCovered) {
            if (rocketRaf) { cancelAnimationFrame(rocketRaf); rocketRaf = 0; }
        } else if (currentView === 'rocket') {
            startRocketCanvasLoop();
        }
        if (!document.hidden) {
            if (currentView === 'rocket' || rocketBetActive) { try { pollRocketStatus(); } catch (e) {} }
        }
    }
    document.addEventListener('visibilitychange', sync);
    const mo = new MutationObserver(sync);
    document.querySelectorAll('#chickenScreen .modal-bg').forEach(m => mo.observe(m, { attributes: true, attributeFilter: ['class'] }));
    sync();
})();

/* ============================================================
   РЫБАЛКА (Fish Boom 1:1)
   ============================================================ */

// Официальное поле Fish Boom: 4 колонки × 5 строк, индекс = row * 4 + col.
const FK_GRID_COLS = 4;
const FK_GRID_ROWS = 5;
const FK_CELL_COUNT = FK_GRID_COLS * FK_GRID_ROWS;
const FK_VIEW_COLS = FK_GRID_COLS;
const FK_VIEW_ROWS = FK_GRID_ROWS;
const FK_MAX_BAR = 55;
// Типы бэкенда -> визуальные спрайты (Low1 — мелкая оранжевая, ..., High1 — золотой король).
const FK_TYPE_TO_VISUAL = { Low1: 'small', Low2: 'medium', Med1: 'big', Med2: 'shark', High1: 'gold', High2: 'big', Dynamite: 'tnt', Empty: 'empty' };

const fkEl = id => document.getElementById(id);
const fkMs = ms => fishTurbo ? ms / 2 : ms;
const fkWait = ms => new Promise(r => setTimeout(r, fkMs(ms)));
const fkReduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

let fkGridData = [];
let fkCellEls = [];
let fkSeaEl, fkRigsEl, fkGridEl, fkFloatsEl, fkFxEl, fkWinEl, fkBarEl, fkBonusTextEl, fkCastBtnEl, fkBuyBtnEl;
let fkFitObs = null;

/* ---------- Спрайты (inline SVG, «рыбы с большими глазами» как в Fish Boom) ---------- */
const FK_HOOK_SVG = '<svg viewBox="0 0 20 20" fill="none" stroke="#eef8ff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display:block;width:20px;height:20px"><path d="M10 3 L10 11 Q10 16.5 15 16.5 Q18 16 18.5 12"/><path d="M18.5 12 L16.4 14.6" stroke-width="1.8"/><circle cx="10" cy="2.8" r="1.8" fill="#ffd166" stroke="#8a5a00" stroke-width="1"/></svg>';

// Удочка: кончик (место выхода лески) в точке (7, 43), рукоять уходит вверх-вправо.
const FK_ROD_SVG = '<svg viewBox="0 0 72 48" aria-hidden="true">'
  + '<defs><linearGradient id="fkRodG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".45" stop-color="#d08a32"/><stop offset="1" stop-color="#6e3a12"/></linearGradient></defs>'
  + '<path d="M67 5 C50 8 28 20 7 43" fill="none" stroke="#3a1d08" stroke-width="7.5" stroke-linecap="round"/>'
  + '<path d="M67 5 C50 8 28 20 7 43" fill="none" stroke="url(#fkRodG)" stroke-width="4.4" stroke-linecap="round"/>'
  + '<path d="M62 7 C48 11 31 20 12 39" fill="none" stroke="#fff4cf" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>'
  + '<path d="M65 7 L68 3" stroke="#2a1406" stroke-width="6" stroke-linecap="round"/>'
  + '<circle cx="56" cy="17" r="5.4" fill="#ffd35a" stroke="#5a3208" stroke-width="2"/><circle cx="56" cy="17" r="2" fill="#8a5a12"/>'
  + '<circle cx="7" cy="43" r="4.6" fill="#ffe27a" stroke="#4a2600" stroke-width="1.7"/><circle cx="7" cy="43" r="1.7" fill="#fff"/>'
  + '</svg>';
// Высота кончика удочки над сценой (должна совпадать с top у .fk-line в CSS)
const FK_ROD_TIP_Y = 26;

const FK_FISH_PAL = {
  small:  { hi: '#ffd98a', mid: '#ff9d2e', lo: '#e2650c', fin: '#ffb347', finLo: '#cf5208', line: '#6b2a06', scale: '#b84a0a', lip: '#ff6f61', lipLine: '#7a1c14' },
  medium: { hi: '#a6f27c', mid: '#3fcc58', lo: '#15803d', fin: '#74e37e', finLo: '#117a3a', line: '#0b4524', scale: '#0e6a34', lip: '#ffa24a', lipLine: '#7a3510' },
  big:    { hi: '#dcb0ff', mid: '#9d55f2', lo: '#5b21b6', fin: '#b981ff', finLo: '#4c1d95', line: '#2c0f63', scale: '#5a23a8', lip: '#d8a6ff', lipLine: '#3b1580' },
  shark:  { hi: '#ffa795', mid: '#f2483b', lo: '#b91c1c', fin: '#ff7566', finLo: '#8f140d', line: '#5a0c08', scale: '#8f1a12', lip: '#ff9686', lipLine: '#5a0c08' },
};

const FK_DORSAL = {
  round: '<path d="M40 29 C44 14 58 8 70 11 C66 16 66 22 70 30 Z" fill="%F%" stroke="%L%" stroke-width="2.4" stroke-linejoin="round"/><path d="M48 25 L52 15 M56 24 L59 14 M64 25 L66 16" stroke="%L%" stroke-width="1.4" opacity=".35" stroke-linecap="round" fill="none"/>',
  spiky: '<path d="M34 30 L41 11 L49 23 L57 7 L64 22 L74 10 L76 31 Z" fill="%F%" stroke="%L%" stroke-width="2.4" stroke-linejoin="round"/><path d="M44 25 L41 15 M57 22 L57 12 M68 24 L74 15" stroke="%L%" stroke-width="1.3" opacity=".35" stroke-linecap="round" fill="none"/>',
  tall:  '<path d="M34 32 C36 14 48 4 60 6 C67 8 66 15 72 19 C79 23 82 29 82 34 Z" fill="%F%" stroke="%L%" stroke-width="2.4" stroke-linejoin="round"/><path d="M44 26 C46 16 52 11 58 11 M56 28 C58 19 63 15 68 16 M68 30 C70 25 74 23 77 24" stroke="%L%" stroke-width="1.4" opacity=".38" stroke-linecap="round" fill="none"/>',
};

function fkFishSvg(type) {
  const p = FK_FISH_PAL[type] || FK_FISH_PAL.small;
  const id = 'fk' + type;
  const shape = type === 'big' ? 'spiky' : type === 'shark' ? 'tall' : 'round';
  const dorsal = FK_DORSAL[shape].split('%F%').join('url(#' + id + 'Fin)').split('%L%').join(p.line);
  return `<svg viewBox="0 0 120 100" class="fk-sprite fk-sprite-fish fk-fish-${type}" aria-hidden="true">
  <defs>
    <linearGradient id="${id}Body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.hi}"/><stop offset=".42" stop-color="${p.mid}"/><stop offset="1" stop-color="${p.lo}"/></linearGradient>
    <linearGradient id="${id}Belly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.hi}" stop-opacity=".95"/><stop offset="1" stop-color="${p.hi}" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}Fin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.fin}"/><stop offset="1" stop-color="${p.finLo}"/></linearGradient>
    <radialGradient id="${id}Eye" cx="42%" cy="36%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#f4fbff"/><stop offset="1" stop-color="#c6d8e6"/></radialGradient>
  </defs>
  <ellipse cx="56" cy="91" rx="36" ry="5" fill="#03203c" opacity=".3"/>
  <g class="fk-tail">
    <path d="M88 52 C98 44 108 30 118 24 C114 38 110 46 108 52 C110 58 114 66 118 80 C108 74 98 60 88 52 Z" fill="url(#${id}Fin)" stroke="${p.line}" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M94 52 L112 36 M94 52 L112 68" stroke="${p.line}" stroke-width="1.3" opacity=".35" fill="none" stroke-linecap="round"/>
  </g>
  ${dorsal}
  <path d="M90 52 C88 33 70 22 48 23 C30 24 14 36 10 51 C13 65 30 79 50 81 C70 83 88 71 90 52 Z" fill="url(#${id}Body)" stroke="${p.line}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M22 40 C34 28 58 24 76 32 C62 30 40 32 26 44 Z" fill="#fff" opacity=".3"/>
  <path d="M14 56 C24 68 40 77 54 78 C70 79 82 71 88 60 C76 68 60 71 44 69 C32 67 22 62 14 56 Z" fill="url(#${id}Belly)" opacity=".9"/>
  <g stroke="${p.scale}" stroke-width="1.8" fill="none" opacity=".45" stroke-linecap="round">
    <path d="M56 42 q4.5 5.5 0 11"/><path d="M64 40 q4.5 5.5 0 11"/><path d="M72 42 q4.5 5.5 0 11"/>
    <path d="M60 55 q4.5 5.5 0 11"/><path d="M68 54 q4.5 5.5 0 11"/><path d="M76 52 q4 5 0 10"/>
  </g>
  <path d="M50 60 C57 65 65 68 72 64 C68 74 55 75 48 67 Z" fill="url(#${id}Fin)" stroke="${p.line}" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M11 55 C4 56 1 62 4 67 C8 72 18 72 23 66 C18 64 14 60 16 56 Z" fill="${p.lip}" stroke="${p.lipLine}" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M7 63 C11 64 16 64 20 62" stroke="${p.lipLine}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".75"/>
  <circle cx="38" cy="37" r="12.5" fill="url(#${id}Eye)" stroke="${p.line}" stroke-width="2.4"/>
  <circle cx="22" cy="42" r="10.5" fill="url(#${id}Eye)" stroke="${p.line}" stroke-width="2.4"/>
  <circle cx="36" cy="39" r="6.2" fill="#16202c"/><circle cx="33.6" cy="36" r="2.3" fill="#fff"/>
  <circle cx="20" cy="44" r="5.4" fill="#16202c"/><circle cx="18" cy="41.6" r="2" fill="#fff"/>
</svg>`;
}

function fkGoldSvg() {
  return `<svg viewBox="0 0 140 100" class="fk-sprite fk-sprite-fish fk-fish-gold" aria-hidden="true">
  <defs>
    <linearGradient id="fkGoldBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe36e"/><stop offset=".4" stop-color="#ffc21a"/><stop offset=".8" stop-color="#f09a00"/><stop offset="1" stop-color="#c97400"/></linearGradient>
    <linearGradient id="fkGoldFin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff176"/><stop offset=".55" stop-color="#ffc107"/><stop offset="1" stop-color="#d98400"/></linearGradient>
    <linearGradient id="fkGoldBelly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbd6" stop-opacity=".95"/><stop offset="1" stop-color="#ffe27a" stop-opacity="0"/></linearGradient>
    <radialGradient id="fkGoldEye" cx="42%" cy="36%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset=".7" stop-color="#fffdf2"/><stop offset="1" stop-color="#f0d79a"/></radialGradient>
  </defs>
  <ellipse cx="64" cy="91" rx="40" ry="5" fill="#3a2400" opacity=".32"/>
  <g class="fk-tail">
    <path d="M104 52 C114 44 126 26 138 18 C134 36 130 46 128 52 C130 58 134 68 138 84 C126 76 114 60 104 52 Z" fill="url(#fkGoldFin)" stroke="#8a4b00" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M112 52 L130 30 M112 52 L130 74" stroke="#8a4b00" stroke-width="1.3" opacity=".4" fill="none" stroke-linecap="round"/>
  </g>
  <path d="M36 34 L42 15 L50 27 L58 7 L66 24 L75 9 L82 26 L92 13 L94 38 Z" fill="url(#fkGoldFin)" stroke="#8a4b00" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M50 30 L50 22 M58 28 L58 16 M66 28 L66 18 M75 28 L75 17 M84 30 L88 22" stroke="#8a4b00" stroke-width="1.3" opacity=".4" stroke-linecap="round" fill="none"/>
  <circle cx="58" cy="25" r="3.2" fill="#ff4d5e" stroke="#7a1420" stroke-width="1.4"/>
  <path d="M106 52 C101 37 84 27 62 27 C43 27 25 36 14 45 C8 49 4 51 6 56 C14 65 34 76 58 77 C82 78 100 69 106 52 Z" fill="url(#fkGoldBody)" stroke="#8a4b00" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M24 42 C38 32 60 29 80 35 C64 33 44 36 28 46 Z" fill="#fff" opacity=".42"/>
  <path d="M12 56 C22 66 40 75 58 76 C80 77 98 68 104 56 C92 67 72 71 54 69 C36 67 22 62 12 56 Z" fill="url(#fkGoldBelly)" opacity=".95"/>
  <g stroke="#b86a00" stroke-width="1.8" fill="none" opacity=".5" stroke-linecap="round">
    <path d="M62 44 q5 6 0 12"/><path d="M70 41 q5 6 0 12"/><path d="M78 42 q5 6 0 12"/><path d="M86 45 q5 6 0 11"/>
    <path d="M66 57 q5 6 0 12"/><path d="M74 56 q5 6 0 12"/><path d="M82 55 q5 5 1 11"/><path d="M90 54 q4 5 0 10"/>
  </g>
  <path d="M56 61 C64 66 73 69 81 64 C77 76 62 77 54 68 Z" fill="url(#fkGoldFin)" stroke="#8a4b00" stroke-width="1.9" stroke-linejoin="round"/>
  <path d="M10 52 C2 52 0 58 3 63 C7 69 18 69 23 63 C18 62 13 58 15 54 Z" fill="#ffb02e" stroke="#7a3d00" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M6 60 C10 61 15 61 20 59" stroke="#7a3d00" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".75"/>
  <circle cx="50" cy="40" r="11" fill="url(#fkGoldEye)" stroke="#7a4300" stroke-width="2.4"/>
  <circle cx="32" cy="45" r="10.5" fill="url(#fkGoldEye)" stroke="#7a4300" stroke-width="2.4"/>
  <circle cx="47.5" cy="42" r="5.8" fill="#1c1508"/><circle cx="45.4" cy="39.4" r="2.2" fill="#fff"/>
  <circle cx="29.5" cy="47" r="5.6" fill="#1c1508"/><circle cx="27.6" cy="44.6" r="2.1" fill="#fff"/>
  <g class="fk-spark"><circle cx="108" cy="22" r="2.2" fill="#fff" opacity="0"/><circle cx="22" cy="28" r="1.7" fill="#fff" opacity="0"/><circle cx="118" cy="60" r="1.8" fill="#fff" opacity="0"/><circle cx="70" cy="12" r="1.5" fill="#fff" opacity="0"/></g>
</svg>`;
}

function fkTntSvg() {
  return `<svg viewBox="0 0 120 100" class="fk-sprite fk-sprite-tnt" aria-hidden="true">
  <defs>
    <radialGradient id="fkTntBubble" cx="34%" cy="28%" r="76%"><stop offset="0" stop-color="#ffffff" stop-opacity=".75"/><stop offset=".38" stop-color="#c9f4ff" stop-opacity=".3"/><stop offset=".78" stop-color="#5cc6ee" stop-opacity=".14"/><stop offset="1" stop-color="#2a8fd0" stop-opacity=".34"/></radialGradient>
    <linearGradient id="fkTntRed" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff7a5c"/><stop offset=".35" stop-color="#f43f2e"/><stop offset="1" stop-color="#a81414"/></linearGradient>
    <linearGradient id="fkTntCap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a3412"/><stop offset="1" stop-color="#431407"/></linearGradient>
  </defs>
  <circle cx="60" cy="52" r="43" fill="url(#fkTntBubble)" stroke="rgba(224,250,255,.9)" stroke-width="2.6"/>
  <path d="M26 44 A37 37 0 0 1 56 16" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="4" stroke-linecap="round"/>
  <path d="M88 68 A37 37 0 0 1 74 82" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="3" stroke-linecap="round"/>
  <circle cx="102" cy="22" r="4.6" fill="rgba(215,246,255,.35)" stroke="rgba(230,250,255,.85)" stroke-width="1.5"/>
  <circle cx="108" cy="12" r="2.4" fill="rgba(215,246,255,.4)" stroke="rgba(230,250,255,.8)" stroke-width="1.2"/>
  <circle cx="18" cy="24" r="3" fill="rgba(215,246,255,.35)" stroke="rgba(230,250,255,.8)" stroke-width="1.2"/>
  <g transform="rotate(-24 60 54)">
    <path d="M58 34 C54 24 66 20 66 12 C66 7 74 6 76 2" fill="none" stroke="#b45309" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M58 34 C54 24 66 20 66 12 C66 7 74 6 76 2" fill="none" stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"/>
    <rect x="50" y="32" width="20" height="48" rx="6" fill="url(#fkTntRed)" stroke="#5c0c0c" stroke-width="2.6"/>
    <rect x="53" y="28" width="14" height="8" rx="2.5" fill="url(#fkTntCap)" stroke="#431407" stroke-width="1.6"/>
    <rect x="53.5" y="38" width="4" height="36" rx="2" fill="#fff" opacity=".38"/>
    <text x="60" y="64" text-anchor="middle" fill="#fff" font-family="Montserrat, Arial, sans-serif" font-weight="900" font-size="11.5" letter-spacing=".4">TNT</text>
    <g class="fk-spark">
      <circle cx="77" cy="2" r="3" fill="#fff59d" opacity="0"/>
      <circle cx="74" cy="0" r="2.2" fill="#ffb703" opacity="0"/>
      <circle cx="81" cy="5" r="1.9" fill="#fb8500" opacity="0"/>
      <circle cx="72" cy="6" r="1.5" fill="#fff" opacity="0"/>
    </g>
  </g>
</svg>`;
}

function fkBootSvg() {
  return `<svg viewBox="0 0 120 100" class="fk-sprite fk-sprite-boot" aria-hidden="true">
  <defs>
    <linearGradient id="fkBootBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b07a48"/><stop offset=".55" stop-color="#7c4a22"/><stop offset="1" stop-color="#4a2a10"/></linearGradient>
    <linearGradient id="fkBootCuff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c99562"/><stop offset="1" stop-color="#8a5a2c"/></linearGradient>
  </defs>
  <ellipse cx="58" cy="90" rx="36" ry="5" fill="#031c38" opacity=".32"/>
  <g transform="rotate(-10 60 55)">
    <path d="M52 24 H86 V62 C86 68 80 72 74 74 L36 82 C24 84 16 78 16 69 C16 60 24 56 34 55 L52 52 Z" fill="url(#fkBootBody)" stroke="#2c1908" stroke-width="2.8" stroke-linejoin="round"/>
    <rect x="49" y="16" width="40" height="13" rx="5" fill="url(#fkBootCuff)" stroke="#2c1908" stroke-width="2.6"/>
    <path d="M20 76 C30 84 54 80 84 68 L86 76 C58 88 30 90 20 84 Z" fill="#231207" stroke="#170b03" stroke-width="2"/>
    <rect x="58" y="40" width="20" height="18" rx="4" fill="#5f8fa8" opacity=".55" stroke="#2c1908" stroke-width="1.6"/>
    <path d="M62 44 L74 54 M74 44 L62 54" stroke="#2c1908" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M58 34 C56 30 60 28 60 24 M74 34 C72 30 76 28 76 24" stroke="#2c1908" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M56 58 C54 64 56 68 60 70" stroke="#2c1908" stroke-width="1.6" fill="none" opacity=".5" stroke-linecap="round"/>
  </g>
  <circle cx="98" cy="34" r="4" fill="rgba(215,246,255,.3)" stroke="rgba(230,250,255,.8)" stroke-width="1.4"/>
  <circle cx="104" cy="24" r="2.2" fill="rgba(215,246,255,.35)" stroke="rgba(230,250,255,.8)" stroke-width="1.2"/>
</svg>`;
}

function fkSpriteSvg(type) {
  if (type === 'gold') return fkGoldSvg();
  if (type === 'tnt') return fkTntSvg();
  if (type === 'boot') return fkBootSvg();
  if (FK_FISH_PAL[type]) return fkFishSvg(type);
  return fkFishSvg('small');
}

/* ---------- Выплаты на чёрных плашках (как в Fish Boom: $3, $1 500, TNT) ---------- */
function fkCurrentBet() {
  if (fkState.fishFreeSpins > 0) return Number(fkState.fishFreeBet) || Number(fkEl('fkBet')?.value) || 1;
  return Number(fkEl('fkBet')?.value) || 1;
}

function fkFormatMoney(v) {
  const n = Math.round(Math.max(0, Number(v) || 0) * 100) / 100;
  const s = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  const parts = s.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return '$' + parts.join('.');
}

function fkLabelFor(type, mult, bet) {
  if (type === 'tnt') return 'TNT';
  if (type === 'empty') return '';
  return fkFormatMoney((Number(mult) || 0) * bet);
}

function fkLabelK(text) {
  const n = String(text).length;
  if (n <= 4) return 0.225;
  if (n === 5) return 0.195;
  if (n === 6) return 0.17;
  if (n === 7) return 0.148;
  if (n === 8) return 0.132;
  return 0.118;
}

function fkNormalizeCell(raw, idx) {
  const r = raw || {};
  const ft = r.ft || r.type || 'Empty';
  const visual = FK_TYPE_TO_VISUAL[ft] || 'empty';
  const m = (ft === 'Dynamite' || ft === 'Empty') ? 0 : Number(r.amount ?? r.m ?? 0);
  const cell = { t: visual, ft: ft, m: m, raw: r, index: idx };
  if (ft === 'High2') cell.pair = true;
  return cell;
}

function fkBuildCell(c, idx, slot) {
  const type = c.t;
  const mult = c.m;
  const cell = document.createElement('div');
  cell.className = 'fk-cell fk-' + type + ' fk-type-' + String(c.ft || '').toLowerCase() + (c.pair ? ' fk-high2' : '');
  const delay = (slot % FK_VIEW_COLS) * 35 + Math.floor(slot / FK_VIEW_COLS) * 22 + (idx % 2) * 10;
  cell.style.setProperty('--in', delay + 'ms');
  cell.style.setProperty('--bob', (-(idx % 7) * 0.37).toFixed(2) + 's');
  cell.dataset.t = type;
  cell.dataset.ft = c.ft || '';
  cell.dataset.m = String(mult);
  cell.dataset.idx = String(idx);
  if (c.raw && c.raw.isTriggered) cell.dataset.triggered = '1';
  if (type === 'empty') {
    cell.innerHTML = '<i class="fk-empty-ripple"></i>';
    return cell;
  }
  const label = fkLabelFor(type, mult, fkCurrentBet());
  cell.innerHTML = '<i class="fk-cell-bubble"></i><div class="fk-sprite-wrap">' + fkSpriteSvg(type) + '</div>' +
    '<div class="fk-mult-wrap"><em class="fk-mult-cap" style="--k:' + fkLabelK(label) + '">' + label + '</em></div>';
  return cell;
}

function fkRenderGrid(grid) {
  if (!fkGridEl) return;
  fkGridEl.innerHTML = '';
  const norm = new Array(FK_CELL_COUNT);
  fkCellEls = new Array(FK_CELL_COUNT);
  for (let idx = 0; idx < FK_CELL_COUNT; idx++) {
    const c = fkNormalizeCell((grid && grid[idx]) || { type: 'Empty' }, idx);
    norm[idx] = c;
    const cell = fkBuildCell(c, idx, idx);
    fkCellEls[idx] = cell;
    fkGridEl.appendChild(cell);
  }
  fkGridData = norm;
  fkUpdateLabels();
}

// Стартовая витрина: 4 колонки × 5 строк, как в Fish Boom.
const FK_PREVIEW = [
  { type: 'Low1', amount: 0.75 }, { type: 'Empty' }, { type: 'Low2', amount: 1.5 }, { type: 'Empty' },
  { type: 'Med1', amount: 4 }, { type: 'High2', amount: 7 }, { type: 'High2', amount: 7 }, { type: 'Low1', amount: 0.5 },
  { type: 'Empty' }, { type: 'Low1', amount: 1 }, { type: 'Dynamite' }, { type: 'Med2', amount: 10 },
  { type: 'High1', amount: 25 }, { type: 'Empty' }, { type: 'Low2', amount: 0.75 }, { type: 'Empty' },
  { type: 'Empty' }, { type: 'Low2', amount: 1 }, { type: 'High1', amount: 100 }, { type: 'Empty' },
];

function fkInitGrid() {
  fkRenderGrid(FK_PREVIEW);
}

function fkUpdateLabels() {
  if (!fkGridEl) return;
  const bet = fkCurrentBet();
  fkGridEl.querySelectorAll('.fk-cell').forEach(cell => {
    const t = cell.dataset.t;
    const m = Number(cell.dataset.m);
    const em = cell.querySelector('.fk-mult-cap');
    if (!em) return;
    const label = fkLabelFor(t, m, bet);
    em.textContent = label;
    em.style.setProperty('--k', String(fkLabelK(label)));
  });
}

/* ---------- Подгонка сетки под сцену (квадратные карточки 4×5) ---------- */
function fkFitGrid() {
  if (!fkSeaEl || !fkGridEl) return;
  const w = fkSeaEl.clientWidth, h = fkSeaEl.clientHeight;
  if (w < 20 || h < 20) return;
  const gap = Math.max(3, Math.round(Math.min(w, h) * 0.008));
  const maxW = w - 28, maxH = h - 10;
  const gridH = Math.min(maxH, maxW * (FK_VIEW_ROWS / FK_VIEW_COLS));
  const gridW = gridH * (FK_VIEW_COLS / FK_VIEW_ROWS);
  fkGridEl.style.width = gridW.toFixed(1) + 'px';
  fkGridEl.style.height = gridH.toFixed(1) + 'px';
  fkGridEl.style.setProperty('--fk-gap', gap + 'px');
  const cellW = (gridW - gap * (FK_VIEW_COLS - 1)) / FK_VIEW_COLS;
  fkGridEl.style.setProperty('--fk-cell', cellW.toFixed(1) + 'px');
}

function fkSync() {
  if (!fishBusy) fkUpdateLabels();
  const fs = Number(fkState.fishFreeSpins) || 0;
  const pending = Array.isArray(fkState.fishFsGrid) && fkState.fishFsGrid.length === 9;
  const miniEl = fkEl('fkMini');
  const miniOpen = !!(miniEl && !miniEl.hidden);
  const bet = Number(fkEl('fkBet').value) || 1;
  const bars = (fkState.fishBars && typeof fkState.fishBars === 'object') ? fkState.fishBars : {};
  const barNow = Math.max(0, Math.min(FK_MAX_BAR, Number(bars[String(bet)] || 0)));
  const tntBet = +(bet * 2).toFixed(2);
  if (pending) fkBonusTextEl.textContent = '🎣 FREE SPIN MINI-GAME';
  else if (fs > 0) fkBonusTextEl.textContent = '🎣 FREE SPINS: ' + fs + ' · WIN ' + fkFormatMoney(fkState.fishFreeTotal || 0);
  else fkBonusTextEl.textContent = '🎣 Bet Bar: ' + barNow + ' / ' + FK_MAX_BAR;
  fkBarEl.style.transform = 'scaleX(' + ((fs > 0 || pending) ? 1 : Math.min(1, barNow / FK_MAX_BAR)) + ')';

  // Кнопка PLAY: во время спина «занята», в серии бонуса показывает бейдж FREE / MINI
  fkCastBtnEl.disabled = fishBusy || pending || miniOpen;
  fkCastBtnEl.classList.toggle('fk-free', fs > 0 || pending || miniOpen);
  fkCastBtnEl.setAttribute('aria-label', (pending ? 'Мини-игра. ' : fs ? 'Бесплатные вращения (' + fs + '). ' : 'Играть. ') + 'Удерживайте для турбо');
  const freeBadge = fkEl('fkFreeBadge');
  if (freeBadge) {
    freeBadge.hidden = !(fs > 0 || pending);
    if (pending) freeBadge.textContent = 'MINI';
    else if (fs > 0) freeBadge.textContent = 'FREE ' + fs;
  }

  // BALANCE — текущий баланс игрока в звёздах
  const balEl = fkEl('fkBalanceVal');
  if (balEl) balEl.textContent = formatStars(balance);

  // TNT BET — режим за 2× ставки: гарантирует Dynamite на поле, Bet Bar не заполняет
  if (fkBuyBtnEl) {
    fkBuyBtnEl.disabled = fishBusy || fs > 0 || pending || miniOpen;
    fkBuyBtnEl.classList.toggle('fk-tnt-on', fishTnt);
    fkBuyBtnEl.setAttribute('aria-pressed', fishTnt ? 'true' : 'false');
    const tntValEl = fkEl('fkTntBetVal');
    if (tntValEl) tntValEl.textContent = formatStars(tntBet);
    fkBuyBtnEl.setAttribute('aria-label', 'TNT BET — спин с Dynamite за ' + formatStars(tntBet) + ' ⭐ (2× ставки)');
    fkBuyBtnEl.title = (fishTnt ? 'TNT BET включён: ' : 'TNT BET: ') + formatStars(tntBet) + ' ⭐ за спин (2× ставки)';
  }
  fkFitBalance();

  // BET: блокируем ввод и быстрые чипы во время спина, мини-игры и free spins
  const fkLockBet = fishBusy || fs > 0 || pending || miniOpen;
  const fkBetInput = fkEl('fkBet');
  if (fkBetInput) fkBetInput.disabled = fkLockBet;
  fkFitBetInput();
  const fkFishingView = fkEl('fishingView');
  if (fkFishingView) {
    fkFishingView.querySelectorAll('.fk-bet-btn, .fk-chip').forEach(function(btn) {
      btn.disabled = fkLockBet;
    });
  }
  if (fkLockBet) fkCloseQuickBet();

  // Авто-игра и звук
  const autoBtn = fkEl('fkAutoBtn');
  if (autoBtn) {
    autoBtn.setAttribute('aria-pressed', fishAuto ? 'true' : 'false');
    autoBtn.setAttribute('aria-label', fishAuto ? 'Остановить авто-игру' : 'Авто-игра');
    autoBtn.title = fishAuto ? 'Остановить авто-игру' : 'Авто-игра';
  }
  fkEl('fkSoundBtn').style.opacity = soundOn ? 1 : 0.4;
}

function fkSetBet(v) {
  fkEl('fkBet').value = Math.min(150, Math.max(1, Math.floor(Number(v) || 1)));
  fkFitBetInput();
}

/* Ширина поля ставки подстраивается под число, чтобы звёздочка стояла сразу после значения.
   Пока поле в фокусе на устройствах с мышью — оставляем запас под ввод нескольких цифр. */
let fkCoarsePointer = false;
let fkBetMeasureCtx = null;
function fkBetTextWidth(txt, font) {
  if (!fkBetMeasureCtx) fkBetMeasureCtx = document.createElement('canvas').getContext('2d');
  fkBetMeasureCtx.font = font;
  return fkBetMeasureCtx.measureText(txt).width;
}
function fkFitBetInput() {
  const inp = fkEl('fkBet');
  if (!inp) return;
  const val = String(inp.value == null ? '' : inp.value);
  const cs = getComputedStyle(inp);
  const font = (cs.fontStyle || 'normal') + ' ' + (cs.fontWeight || '700') + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  const ls = parseFloat(cs.letterSpacing) || 0;
  const need = fkBetTextWidth(val, font) + ls * val.length;
  const editing = document.activeElement === inp && !fkCoarsePointer;
  // В режиме редактирования (мышь/клавиатура) оставляем запас ещё на пару цифр
  const extra = editing ? fkBetTextWidth('00', font) + 2 : 1.5;
  inp.style.width = Math.ceil(need + extra) + 'px';
}

/* BALANCE / TNT BET: если сумма не помещается в плитку (узкие экраны), пропорционально уменьшаем шрифт */
function fkFitStatVal(val) {
  const box = val && val.parentElement;
  if (!box) return;
  val.style.fontSize = '';
  if (!box.clientWidth) return; // вид скрыт — подгоним при следующем fkSync
  const star = box.querySelector('.fk-star');
  const cs = getComputedStyle(box);
  const gap = parseFloat(cs.columnGap || cs.gap) || 0;
  const avail = box.clientWidth - (star ? star.getBoundingClientRect().width : 0) - gap;
  const need = val.scrollWidth;
  if (avail > 0 && need > avail) {
    const base = parseFloat(getComputedStyle(val).fontSize) || 14;
    val.style.fontSize = Math.max(8.5, base * avail / need - 0.15).toFixed(2) + 'px';
  }
}
function fkFitBalance() {
  fkFitStatVal(fkEl('fkBalanceVal'));
  fkFitStatVal(fkEl('fkTntBetVal'));
}

/* ---------- Быстрый выбор ставки (поповер над плиткой BET) ---------- */
let fkQuickBetEl = null;
let fkBetPointerDown = false;
let fkHoldTimer = 0, fkTurboHeld = false;

function fkBetTile() {
  const inp = fkEl('fkBet');
  return inp && inp.closest ? inp.closest('.fk-bet') : null;
}
function fkOpenQuickBet() {
  const pending = Array.isArray(fkState.fishFsGrid) && fkState.fishFsGrid.length === 9;
  if (!fkQuickBetEl || fishBusy || fkState.fishFreeSpins > 0 || pending) return;
  fkQuickBetEl.classList.add('open');
  const tile = fkBetTile();
  if (tile) tile.classList.add('fk-bet-open');
}
function fkCloseQuickBet() {
  if (fkQuickBetEl) fkQuickBetEl.classList.remove('open');
  const tile = fkBetTile();
  if (tile) tile.classList.remove('fk-bet-open');
}

/* ---------- «HOLD FOR TURBO»: удержание круглой кнопки PLAY включает турбо ---------- */
function fkTurboHoldStart() {
  fkHoldTimer = 0;
  if (!fkCastBtnEl || fkTurboHeld) return;
  fkTurboHeld = true;
  fishTurbo = true;
  fkCastBtnEl.classList.add('fk-turbo-on');
  haptic('medium');
  if (soundOn) tone(520, 0.08, 'triangle', 0.05, 0, 760);
  if (!fishBusy) fkPlay();
}
function fkTurboHoldEnd() {
  if (fkHoldTimer) { clearTimeout(fkHoldTimer); fkHoldTimer = 0; }
  if (!fkTurboHeld) return;
  fkTurboHeld = false;
  fishTurbo = false;
  if (fkCastBtnEl) fkCastBtnEl.classList.remove('fk-turbo-on');
}

function fkInit() {
  fkSeaEl = fkEl('fkSea');
  fkRigsEl = fkEl('fkRigs');
  fkGridEl = fkEl('fkGrid');
  fkFloatsEl = fkEl('fkFloats');
  fkFxEl = fkEl('fkFx');
  fkWinEl = fkEl('fkWin');
  fkBarEl = fkEl('fkBar');
  fkBonusTextEl = fkEl('fkBonusText');
  fkCastBtnEl = fkEl('fkCast');
  fkBuyBtnEl = fkEl('fkBuy');
  fkQuickBetEl = fkEl('fkQuickBet');

  if (!fishBusy) fkInitGrid();

  if (!fkReady) {
    fkReady = true;
    fkEl('fishingView').addEventListener('click', function(e) {
      const b = e.target.closest('button');
      if (!b) return;
      const v = Number(fkEl('fkBet').value) || 1;
      if (b.dataset.bet) {
        if (b.dataset.bet === 'max') fkSetBet(balance);
        else fkSetBet(b.dataset.bet);
        fkCloseQuickBet();
      }
      if (b.dataset.op) fkSetBet(v + (b.dataset.op === 'plus' ? 1 : -1));
      if (b.id === 'fkRulesBtn') fkEl('fkRules').hidden = !fkEl('fkRules').hidden;
      if (b.id === 'fkSoundBtn') { soundOn = !soundOn; saveSetting('soundOn', soundOn); fkSync(); }
      if (b.id === 'fkAutoBtn') { fishAuto = !fishAuto; b.setAttribute('aria-pressed', fishAuto); if (fishAuto) fkPlay(); }
      if (b.id === 'fkCast') { fkCloseQuickBet(); fkPlay(); }
      if (b.id === 'fkBuy') {
        if (fishBusy || fkState.fishFreeSpins > 0 || (Array.isArray(fkState.fishFsGrid) && fkState.fishFsGrid.length === 9)) return;
        fishTnt = !fishTnt;
        fkCloseQuickBet();
        if (soundOn) tone(fishTnt ? 520 : 340, 0.08, 'triangle', 0.05);
      }
      fkSync();
    });
    const miniBtn = fkEl('fkMiniBtn');
    if (miniBtn) miniBtn.addEventListener('click', fkMiniButtonClick);

    const betInput = fkEl('fkBet');
    if (betInput) {
      // На тач-устройствах не поднимаем цифровую клавиатуру: ставка меняется стрелками и быстрыми чипами
      fkCoarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      if (fkCoarsePointer) betInput.setAttribute('inputmode', 'none');
      betInput.addEventListener('input', fkFitBetInput);
      betInput.addEventListener('change', function(e) { fkSetBet(e.target.value); fkSync(); });
      betInput.addEventListener('pointerdown', function() { fkBetPointerDown = true; });
      betInput.addEventListener('focus', function() { fkFitBetInput(); if (!fkBetPointerDown) fkOpenQuickBet(); });
      betInput.addEventListener('click', function() { fkBetPointerDown = false; });
      betInput.addEventListener('blur', function() { fkBetPointerDown = false; fkFitBetInput(); });
      // Клик по любой точке плитки BET (не по стрелкам) открывает/закрывает быстрый выбор ставки
      const betTileEl = fkBetTile();
      if (betTileEl) {
        betTileEl.addEventListener('click', function(e) {
          if (e.target.closest && e.target.closest('.fk-bet-btn')) return;
          if (fkQuickBetEl && fkQuickBetEl.classList.contains('open')) fkCloseQuickBet();
          else fkOpenQuickBet();
        });
      }
    }
    document.addEventListener('pointerdown', function(e) {
      if (!fkQuickBetEl || !fkQuickBetEl.classList.contains('open')) return;
      if (e.target.closest && e.target.closest('.fk-bet')) return;
      fkCloseQuickBet();
    });
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && fkQuickBetEl && fkQuickBetEl.classList.contains('open')) {
        fkCloseQuickBet();
        if (fkEl('fkBet')) fkEl('fkBet').blur();
      }
    });

    // HOLD FOR TURBO: короткое нажатие — обычный заброс, удержание ~0.3 с — турбо-заброс
    if (fkCastBtnEl) {
      fkCastBtnEl.addEventListener('pointerdown', function(e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (fkHoldTimer) clearTimeout(fkHoldTimer);
        fkHoldTimer = setTimeout(fkTurboHoldStart, 300);
      });
      fkCastBtnEl.addEventListener('pointerleave', fkTurboHoldEnd);
      fkCastBtnEl.addEventListener('pointercancel', fkTurboHoldEnd);
      fkCastBtnEl.addEventListener('contextmenu', function(e) { e.preventDefault(); });
    }
    window.addEventListener('pointerup', fkTurboHoldEnd);
    window.addEventListener('pointercancel', fkTurboHoldEnd);
    window.addEventListener('blur', fkTurboHoldEnd);

    if (typeof ResizeObserver !== 'undefined' && fkSeaEl) {
      fkFitObs = new ResizeObserver(function() { fkFitGrid(); });
      fkFitObs.observe(fkSeaEl);
    }
    window.addEventListener('resize', function() { fkFitGrid(); fkFitBalance(); });
    // После загрузки веб-шрифтов пересчитываем ширину поля ставки и размер BALANCE
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function() { if (fkReady) { fkFitBetInput(); fkFitBalance(); } });
    }
  }
  fkSync();
  fkFitGrid();
  fkDecor();
  // Восстановление после перезагрузки: показываем мини-игру или продолжаем free spins.
  if (Array.isArray(fkState.fishFsGrid) && fkState.fishFsGrid.length === 9) {
    setTimeout(function() { if (!fishBusy) fkShowMiniPrepare(fkState.fishFsGrid); }, 120);
  } else if (fkState.fishFreeSpins > 0 && currentView === 'fishing') {
    setTimeout(function() { if (!fishBusy && currentView === 'fishing') fkRunFreeSpins(); }, 500);
  }
}

function fkCellPos(cell) {
  // Считаем от offset-геометрии сетки: анимации появления/тряски меняют transform клетки,
  // а координаты для крючков и эффектов должны оставаться стабильными.
  const grect = fkGridEl.getBoundingClientRect();
  const srect = fkSeaEl.getBoundingClientRect();
  const w = cell.offsetWidth || 64;
  const h = cell.offsetHeight || 64;
  const left = grect.left + cell.offsetLeft;
  const top = grect.top + cell.offsetTop;
  return {
    x: left + w / 2 - srect.left,
    y: top + h * 0.42 - srect.top,
    cy: top + h / 2 - srect.top,
    w: w,
  };
}

/* ---------- Декор: лучи света, пузырьки, дальние рыбки ---------- */
function fkDecor() {
  if (!fkSeaEl || fkSeaEl.dataset.decorReady) return;
  fkSeaEl.dataset.decorReady = '1';
  const rays = fkSeaEl.querySelector('.fk-rays');
  if (rays) {
    const cfg = [
      { l: 6,  w: 74, r: -15, d: 0,   o: .85, t: 6.4 },
      { l: 18, w: 46, r: -10, d: 1.2, o: .6,  t: 7.6 },
      { l: 31, w: 92, r: -5,  d: .4,  o: .78, t: 6.0 },
      { l: 46, w: 54, r: 1,   d: 2.1, o: .55, t: 8.2 },
      { l: 59, w: 98, r: 6,   d: .9,  o: .8,  t: 6.8 },
      { l: 73, w: 50, r: 11,  d: 1.7, o: .6,  t: 7.2 },
      { l: 86, w: 82, r: 16,  d: .2,  o: .85, t: 6.2 },
    ];
    cfg.forEach(function(c) {
      const ray = document.createElement('i');
      ray.className = 'fk-ray';
      ray.style.left = c.l + '%';
      ray.style.width = c.w + 'px';
      ray.style.setProperty('--r', c.r + 'deg');
      ray.style.setProperty('--d', c.d + 's');
      ray.style.setProperty('--o', String(c.o));
      ray.style.setProperty('--t', c.t + 's');
      rays.appendChild(ray);
    });
  }
  const bubbles = fkSeaEl.querySelector('.fk-bubbles');
  if (bubbles) {
    const seaH = fkSeaEl.clientHeight || 420;
    for (let i = 0; i < 14; i++) {
      const b = document.createElement('i');
      b.className = 'fk-bubble';
      const s = 4 + Math.random() * 9;
      b.style.width = s.toFixed(1) + 'px';
      b.style.height = s.toFixed(1) + 'px';
      b.style.left = (4 + Math.random() * 92).toFixed(1) + '%';
      b.style.bottom = (-4 - Math.random() * 10).toFixed(1) + '%';
      b.style.setProperty('--bx', (Math.random() * 44 - 22).toFixed(0) + 'px');
      b.style.setProperty('--rise', Math.round(seaH * (0.75 + Math.random() * 0.5)) + 'px');
      b.style.animationDuration = (6 + Math.random() * 7).toFixed(2) + 's';
      b.style.animationDelay = (-Math.random() * 12).toFixed(2) + 's';
      bubbles.appendChild(b);
    }
  }
  const drift = fkSeaEl.querySelector('.fk-far-fish');
  if (drift) {
    const fishPath = '<svg viewBox="0 0 100 50" aria-hidden="true"><path d="M6 25 C18 9 46 6 66 20 L92 6 C86 17 84 22 84 25 C84 28 86 33 92 44 L66 30 C46 44 18 41 6 25 Z"/></svg>';
    const fleet = [
      { top: 16, w: 44, t: 30, d: -4,  rev: false },
      { top: 34, w: 30, t: 42, d: -21, rev: false },
      { top: 58, w: 50, t: 36, d: -12, rev: true },
      { top: 78, w: 34, t: 48, d: -30, rev: true },
    ];
    fleet.forEach(function(f) {
      const el = document.createElement('i');
      if (f.rev) el.className = 'fk-rev';
      el.style.top = f.top + '%';
      el.style.width = f.w + 'px';
      el.style.height = (f.w * 0.5).toFixed(1) + 'px';
      el.style.setProperty('--t', f.t + 's');
      el.style.setProperty('--d', f.d + 's');
      el.innerHTML = fishPath;
      drift.appendChild(el);
    });
  }
}

/* ---------- Всплывающие суммы, пузырьки и подъём рыбы на крючке ---------- */
function fkFxLayer() {
  return fkFxEl || fkFloatsEl;
}

// Золотые искорки вокруг всплывающей суммы
function fkFloatSparkles(x, y, big) {
  if (fkReduced()) return;
  const layer = fkFxLayer();
  if (!layer) return;
  const n = big ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i');
    s.className = 'fk-fx-spark';
    const sz = 4 + Math.random() * 5 + (big ? 3 : 0);
    s.style.width = sz.toFixed(1) + 'px';
    s.style.height = sz.toFixed(1) + 'px';
    s.style.left = x + 'px';
    s.style.top = (y - 10) + 'px';
    layer.appendChild(s);
    const ang = Math.random() * Math.PI * 2;
    const d = 18 + Math.random() * 36 + (big ? 20 : 0);
    const dx = Math.cos(ang) * d, dy = Math.sin(ang) * d - 24;
    const a = s.animate([
      { transform: 'translate(-50%,-50%) scale(0) rotate(0deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) translate(' + (dx * .5).toFixed(1) + 'px,' + (dy * .5).toFixed(1) + 'px) scale(1.2) rotate(90deg)', opacity: 1, offset: .35 },
      { transform: 'translate(-50%,-50%) translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(.2) rotate(180deg)', opacity: 0 }
    ], { duration: fkMs(620 + Math.random() * 300), delay: fkMs(50 + Math.random() * 140), easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' });
    a.finished.then(() => s.remove()).catch(() => s.remove());
  }
}

// Всплывающая сумма выигрыша: «выпрыгивает» с отскоком, поднимается и растворяется
function fkFloat(text, color, x, y, opts) {
  opts = opts || {};
  if (!fkFloatsEl) return;
  const tone = opts.tone || 'gold';
  const el = document.createElement('div');
  el.className = 'fk-float ' + (tone === 'boot' ? 'fk-float-boot' : 'fk-float-gold');
  el.dataset.text = String(text);
  if (tone === 'boot') {
    el.textContent = text;
    el.style.color = color || '#c7d9ea';
  } else {
    const span = document.createElement('span');
    span.className = 'fk-float-txt';
    span.textContent = text;
    el.appendChild(span);
    fkFloatSparkles(x, y, text.length > 7 || opts.big === true);
  }
  const len = String(text).length;
  const fs = opts.size || Math.max(17, Math.min(32, 33 - Math.max(0, len - 4) * 1.65));
  el.style.fontSize = fs.toFixed(1) + 'px';
  el.style.left = x + 'px';
  el.style.top = (y - 10) + 'px';
  fkFloatsEl.appendChild(el);
  if (fkReduced() || typeof el.animate !== 'function') {
    // Без анимации сумма всё равно должна быть видна игроку
    el.style.opacity = '1';
    setTimeout(function() { el.remove(); }, fkMs(1000));
    return;
  }
  el.animate([
    { transform: 'translate3d(0, 16px, 0) scale(.32) rotate(-9deg)', opacity: 0, filter: 'blur(1.5px) brightness(1.5)', offset: 0 },
    { transform: 'translate3d(0, -7px, 0) scale(1.28) rotate(4deg)', opacity: 1, filter: 'blur(0) brightness(1.35)', offset: .16 },
    { transform: 'translate3d(0, 3px, 0) scale(.93) rotate(-2deg)', opacity: 1, filter: 'blur(0) brightness(1.1)', offset: .29 },
    { transform: 'translate3d(0, -5px, 0) scale(1.09) rotate(1deg)', opacity: 1, filter: 'blur(0) brightness(1)', offset: .41 },
    { transform: 'translate3d(0, -18px, 0) scale(1) rotate(0deg)', opacity: 1, filter: 'blur(0) brightness(1)', offset: .58 },
    { transform: 'translate3d(0, -46px, 0) scale(.94) rotate(0deg)', opacity: .85, filter: 'blur(0) brightness(1)', offset: .82 },
    { transform: 'translate3d(0, -76px, 0) scale(.78) rotate(0deg)', opacity: 0, filter: 'blur(2.5px) brightness(1.1)', offset: 1 }
  ], { duration: fkMs(opts.duration || 1180), easing: 'linear', fill: 'forwards' }).finished
    .then(() => el.remove()).catch(() => el.remove());
}

// Одиночный пузырёк, поднимающийся вверх (для появления карточек и поимки)
function fkSpawnBubbleRise(x, y, size, rise, drift, delay, dur) {
  if (fkReduced()) return;
  const layer = fkFxLayer();
  if (!layer) return;
  const b = document.createElement('i');
  b.className = 'fk-fx-bubble';
  b.style.width = size.toFixed(1) + 'px';
  b.style.height = size.toFixed(1) + 'px';
  b.style.left = x.toFixed(1) + 'px';
  b.style.top = y.toFixed(1) + 'px';
  layer.appendChild(b);
  const a = b.animate([
    { transform: 'translate(-50%,-50%) translate(0,0) scale(.2)', opacity: 0 },
    { transform: 'translate(-50%,-50%) translate(' + (drift * .5).toFixed(1) + 'px,' + (-rise * .45).toFixed(1) + 'px) scale(1)', opacity: .95, offset: .35 },
    { transform: 'translate(-50%,-50%) translate(' + (-drift * .35).toFixed(1) + 'px,' + (-rise * .8).toFixed(1) + 'px) scale(.92)', opacity: .8, offset: .72 },
    { transform: 'translate(-50%,-50%) translate(' + (drift * .4).toFixed(1) + 'px,' + (-rise).toFixed(1) + 'px) scale(.65)', opacity: 0 }
  ], { duration: fkMs(dur || 720), delay: fkMs(delay || 0), easing: 'cubic-bezier(.25,.55,.35,1)', fill: 'backwards' });
  a.finished.then(() => b.remove()).catch(() => b.remove());
}

// Появление поля: из каждой карточки выпрыгивают пузырьки (в такт её materialize-анимации)
function fkSpawnEntryFx(cells) {
  if (fkReduced() || !cells) return;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    if (!cell) continue;
    const p = fkCellPos(cell);
    const delay = parseFloat(cell.style.getPropertyValue('--in')) || 0;
    const count = cell.dataset.t === 'gold' ? 3 : 2;
    for (let k = 0; k < count; k++) {
      fkSpawnBubbleRise(
        p.x + (Math.random() * 2 - 1) * p.w * 0.3,
        p.cy + (Math.random() * 0.5 - 0.15) * p.w,
        4.5 + Math.random() * 8,
        34 + Math.random() * 46,
        (Math.random() * 2 - 1) * 16,
        delay + 50 + k * 90 + Math.random() * 110,
        600 + Math.random() * 300
      );
    }
  }
}

// Всплеск на поверхности воды в точке выхода лески
function fkSpawnSplash(x, delay) {
  if (fkReduced()) return;
  const layer = fkFxLayer();
  if (!layer) return;
  for (let i = 0; i < 2; i++) {
    const ring = document.createElement('i');
    ring.className = 'fk-fx-ripple';
    ring.style.left = x.toFixed(1) + 'px';
    ring.style.top = '0px';
    layer.appendChild(ring);
    const a = ring.animate([
      { transform: 'scale(.2,.25)', opacity: .95 },
      { transform: 'scale(1.2,.85)', opacity: .55, offset: .45 },
      { transform: 'scale(2.5,1.4)', opacity: 0 }
    ], { duration: fkMs(620), delay: fkMs((delay || 0) + i * 110), easing: 'cubic-bezier(.15,.65,.3,1)', fill: 'backwards' });
    a.finished.then(() => ring.remove()).catch(() => ring.remove());
  }
  for (let i = 0; i < 5; i++) {
    const d = document.createElement('i');
    d.className = 'fk-fx-drop';
    const sz = 3 + Math.random() * 4;
    d.style.width = sz.toFixed(1) + 'px';
    d.style.height = sz.toFixed(1) + 'px';
    d.style.left = (x + (Math.random() * 2 - 1) * 8).toFixed(1) + 'px';
    d.style.top = '0px';
    layer.appendChild(d);
    const dx = (Math.random() * 2 - 1) * 36;
    const up = 14 + Math.random() * 24;
    const a = d.animate([
      { transform: 'translate(-50%,-50%) translate(0,0) scale(.4)', opacity: 1 },
      { transform: 'translate(-50%,-50%) translate(' + (dx * .6).toFixed(1) + 'px,' + (-up).toFixed(1) + 'px) scale(1)', opacity: 1, offset: .45 },
      { transform: 'translate(-50%,-50%) translate(' + dx.toFixed(1) + 'px,' + (up * .35).toFixed(1) + 'px) scale(.5)', opacity: 0 }
    ], { duration: fkMs(540), delay: fkMs((delay || 0) + 30 + Math.random() * 40), easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'backwards' });
    a.finished.then(() => d.remove()).catch(() => d.remove());
  }
}

// Прицел-колечко на клетке, куда опускается крючок
function fkShowTarget(x, y, size) {
  const layer = fkFxLayer();
  if (!layer || fkReduced()) return { el: null, remove: function() {} };
  const t = document.createElement('i');
  t.className = 'fk-fx-target';
  const s = Math.max(30, (size || 64) * 0.86);
  t.style.left = x.toFixed(1) + 'px';
  t.style.top = y.toFixed(1) + 'px';
  t.style.width = s.toFixed(1) + 'px';
  t.style.height = s.toFixed(1) + 'px';
  layer.appendChild(t);
  return {
    el: t,
    remove: function() {
      if (!t.isConnected) return;
      t.style.transition = 'opacity .16s ease';
      t.style.opacity = '0';
      setTimeout(function() { t.remove(); }, fkMs(180));
    }
  };
}

// Всплеск-колечко и пузырьки в момент поимки рыбы
function fkCatchBurst(pos, gold) {
  if (fkReduced()) return;
  const layer = fkFxLayer();
  if (!layer) return;
  const d = Math.max(36, (pos.w || 64) * 0.92);
  const ring = document.createElement('i');
  ring.className = 'fk-fx-ring' + (gold ? ' fk-fx-ring-gold' : '');
  ring.style.width = d.toFixed(1) + 'px';
  ring.style.height = d.toFixed(1) + 'px';
  ring.style.left = pos.x.toFixed(1) + 'px';
  ring.style.top = pos.cy.toFixed(1) + 'px';
  layer.appendChild(ring);
  const a = ring.animate([
    { transform: 'translate(-50%,-50%) scale(.35)', opacity: .95 },
    { transform: 'translate(-50%,-50%) scale(1.05)', opacity: .7, offset: .45 },
    { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }
  ], { duration: fkMs(560), easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
  a.finished.then(() => ring.remove()).catch(() => ring.remove());
  const n = gold ? 8 : 5;
  for (let i = 0; i < n; i++) {
    fkSpawnBubbleRise(
      pos.x + (Math.random() * 2 - 1) * (pos.w || 64) * 0.24,
      pos.cy + (Math.random() * 2 - 1) * 8,
      4 + Math.random() * 7,
      26 + Math.random() * 40,
      (Math.random() * 2 - 1) * 20,
      20 + Math.random() * 130,
      540 + Math.random() * 300
    );
  }
}

// Взрыв TNT: ядро-вспышка, ударные волны, разлетающиеся пузыри и золотые искры
function fkSpawnTntFx(cell) {
  const p = fkCellPos(cell);
  const sr = fkSeaEl ? fkSeaEl.getBoundingClientRect() : null;
  const flash = fkEl('fkFlash');
  if (flash && sr && sr.width && sr.height) {
    flash.style.setProperty('--fx', ((p.x / sr.width) * 100).toFixed(1) + '%');
    flash.style.setProperty('--fy', ((p.cy / sr.height) * 100).toFixed(1) + '%');
  }
  if (fkReduced()) return;
  const layer = fkFxLayer();
  if (!layer) return;
  const size = Math.max(54, p.w || 64);

  // Яркое ядро взрыва
  const core = document.createElement('i');
  core.className = 'fk-fx-core';
  core.style.left = p.x.toFixed(1) + 'px';
  core.style.top = p.cy.toFixed(1) + 'px';
  core.style.width = (size * 2.35).toFixed(1) + 'px';
  core.style.height = (size * 2.35).toFixed(1) + 'px';
  layer.appendChild(core);
  const ac = core.animate([
    { transform: 'translate(-50%,-50%) scale(.15) rotate(0deg)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(.9) rotate(8deg)', opacity: 1, offset: .22 },
    { transform: 'translate(-50%,-50%) scale(1.25) rotate(16deg)', opacity: 1, offset: .48 },
    { transform: 'translate(-50%,-50%) scale(1.8) rotate(24deg)', opacity: 0 }
  ], { duration: fkMs(600), easing: 'cubic-bezier(.12,.72,.28,1)', fill: 'forwards' });
  ac.finished.then(() => core.remove()).catch(() => core.remove());

  // Ударные волны
  for (let i = 0; i < 3; i++) {
    const r = document.createElement('i');
    r.className = 'fk-fx-shock' + (i === 0 ? ' fk-fx-shock-hot' : '');
    const s = size * (1.1 + i * 0.55);
    r.style.width = s.toFixed(1) + 'px';
    r.style.height = s.toFixed(1) + 'px';
    r.style.left = p.x.toFixed(1) + 'px';
    r.style.top = p.cy.toFixed(1) + 'px';
    layer.appendChild(r);
    const ar = r.animate([
      { transform: 'translate(-50%,-50%) scale(.22)', opacity: .95 },
      { transform: 'translate(-50%,-50%) scale(1.2)', opacity: .6, offset: .5 },
      { transform: 'translate(-50%,-50%) scale(2.15)', opacity: 0 }
    ], { duration: fkMs(600 + i * 90), delay: fkMs(i * 70), easing: 'cubic-bezier(.1,.72,.25,1)', fill: 'backwards' });
    ar.finished.then(() => r.remove()).catch(() => r.remove());
  }

  // Разлетающиеся пузыри (обычные и золотые)
  const count = 30;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (Math.random() - .5) * .5;
    const dist = size * (0.95 + Math.random() * 2.5);
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist * 0.9 - size * 0.18;
    const gold = i % 4 === 0;
    const b = document.createElement('i');
    b.className = 'fk-fx-bubble' + (gold ? ' fk-fx-bubble-gold' : '');
    const sz = 4 + Math.random() * size * (gold ? 0.16 : 0.2);
    b.style.width = sz.toFixed(1) + 'px';
    b.style.height = sz.toFixed(1) + 'px';
    b.style.left = p.x.toFixed(1) + 'px';
    b.style.top = p.cy.toFixed(1) + 'px';
    layer.appendChild(b);
    const ab = b.animate([
      { transform: 'translate(-50%,-50%) translate(0,0) scale(.2)', opacity: 0 },
      { transform: 'translate(-50%,-50%) translate(' + (dx * .45).toFixed(1) + 'px,' + (dy * .42 - 10).toFixed(1) + 'px) scale(1.15)', opacity: 1, offset: .28 },
      { transform: 'translate(-50%,-50%) translate(' + (dx * .82).toFixed(1) + 'px,' + (dy * .82 - 12).toFixed(1) + 'px) scale(.95)', opacity: .92, offset: .66 },
      { transform: 'translate(-50%,-50%) translate(' + dx.toFixed(1) + 'px,' + (dy - 26).toFixed(1) + 'px) scale(.4)', opacity: 0 }
    ], { duration: fkMs(540 + Math.random() * 460), delay: fkMs(Math.random() * 80), easing: 'cubic-bezier(.14,.68,.3,1)', fill: 'backwards' });
    ab.finished.then(() => b.remove()).catch(() => b.remove());
  }

  // Золотые звёздочки-искры
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + Math.random() * .5;
    const dist = size * (0.9 + Math.random() * 2.2);
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist * 0.9;
    const s = document.createElement('i');
    s.className = 'fk-fx-spark';
    const sz = 6 + Math.random() * 7;
    s.style.width = sz.toFixed(1) + 'px';
    s.style.height = sz.toFixed(1) + 'px';
    s.style.left = p.x.toFixed(1) + 'px';
    s.style.top = p.cy.toFixed(1) + 'px';
    layer.appendChild(s);
    const as = s.animate([
      { transform: 'translate(-50%,-50%) translate(0,0) scale(.2) rotate(0deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) translate(' + (dx * .5).toFixed(1) + 'px,' + (dy * .5).toFixed(1) + 'px) scale(1.3) rotate(120deg)', opacity: 1, offset: .3 },
      { transform: 'translate(-50%,-50%) translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(.1) rotate(260deg)', opacity: 0 }
    ], { duration: fkMs(520 + Math.random() * 260), delay: fkMs(Math.random() * 90), easing: 'cubic-bezier(.18,.72,.3,1)', fill: 'backwards' });
    as.finished.then(() => s.remove()).catch(() => s.remove());
  }
}

async function fkLiftSprite(cell, x, y) {
  const sprite = cell.querySelector('.fk-sprite');
  if (!sprite || sprite.dataset.lifted === '1') return;
  sprite.dataset.lifted = '1';
  const clone = sprite.cloneNode(true);
  clone.classList.remove('fk-sprite');
  clone.classList.add('fk-lift');
  clone.removeAttribute('style');
  const cw = cell.offsetWidth || 70;
  const w = cw * 1.02, h = cw * 0.82;
  clone.style.width = w.toFixed(1) + 'px';
  clone.style.height = h.toFixed(1) + 'px';
  clone.style.left = (x - w / 2).toFixed(1) + 'px';
  clone.style.top = (y - h / 2).toFixed(1) + 'px';
  fkFloatsEl.appendChild(clone);
  void clone.offsetWidth;
  // Прячем оригинал сразу, чтобы рыба не «двоилась» под летящей копией
  sprite.style.visibility = 'hidden';
  cell.classList.add('fk-emptied');
  const rise = y + h + 30;
  const sway = (Math.round(x) % 2 ? 1 : -1) * 12;
  try {
    await clone.animate([
      { transform: 'translate3d(0,0,0) scale(1.06) rotate(0deg)', opacity: 1, offset: 0 },
      { transform: 'translate3d(' + (sway * .25).toFixed(1) + 'px,' + (-rise * .18).toFixed(1) + 'px,0) scale(1.12) rotate(-4deg)', opacity: 1, offset: .22 },
      { transform: 'translate3d(' + (sway * .6).toFixed(1) + 'px,' + (-rise * .72).toFixed(1) + 'px,0) scale(.74) rotate(-6deg)', opacity: .95, offset: .72 },
      { transform: 'translate3d(' + sway + 'px,' + (-rise).toFixed(1) + 'px,0) scale(.46) rotate(-11deg)', opacity: 0 }
    ], { duration: fkMs(620), easing: 'cubic-bezier(.3,0,.55,1)', fill: 'forwards' }).finished;
  } catch (e) {}
  clone.remove();
}

// Рыба, выброшенная взрывом TNT: разлетается от центра взрыва с вращением
async function fkBlastSprite(cell, x, y, origin) {
  const sprite = cell.querySelector('.fk-sprite');
  if (!sprite || sprite.dataset.lifted === '1') return;
  sprite.dataset.lifted = '1';
  const clone = sprite.cloneNode(true);
  clone.classList.remove('fk-sprite');
  clone.classList.add('fk-lift');
  clone.removeAttribute('style');
  const cw = cell.offsetWidth || 70;
  const w = cw * 1.02, h = cw * 0.82;
  clone.style.width = w.toFixed(1) + 'px';
  clone.style.height = h.toFixed(3) + 'px';
  clone.style.left = (x - w / 2).toFixed(1) + 'px';
  clone.style.top = (y - h / 2).toFixed(1) + 'px';
  fkFloatsEl.appendChild(clone);
  void clone.offsetWidth;
  sprite.style.visibility = 'hidden';
  cell.classList.add('fk-emptied');
  const baseAng = Math.atan2(y - origin.cy, x - origin.x);
  const ang = baseAng + (Math.random() - .5) * .55;
  const dist = Math.hypot(x - origin.x, y - origin.cy) + cw * (1.25 + Math.random() * .5);
  const dx = Math.cos(ang) * dist;
  const dy = Math.sin(ang) * dist - cw * .18;
  const rot = (dx >= 0 ? 1 : -1) * (70 + Math.random() * 150);
  try {
    await clone.animate([
      { transform: 'translate3d(0,0,0) scale(1.08) rotate(0deg)', opacity: 1, filter: 'brightness(1)', offset: 0 },
      { transform: 'translate3d(' + (dx * .42).toFixed(1) + 'px,' + (dy * .42 - cw * .32).toFixed(1) + 'px,0) scale(1.22) rotate(' + (rot * .55).toFixed(0) + 'deg)', opacity: 1, filter: 'brightness(1.7)', offset: .32 },
      { transform: 'translate3d(' + (dx * .8).toFixed(1) + 'px,' + (dy * .8 - cw * .22).toFixed(1) + 'px,0) scale(.85) rotate(' + (rot * .85).toFixed(0) + 'deg)', opacity: .9, filter: 'brightness(1.4)', offset: .68 },
      { transform: 'translate3d(' + dx.toFixed(1) + 'px,' + (dy - cw * .1).toFixed(1) + 'px,0) scale(.32) rotate(' + rot.toFixed(0) + 'deg)', opacity: 0, filter: 'brightness(2.3)', offset: 1 }
    ], { duration: fkMs(640 + Math.random() * 160), easing: 'cubic-bezier(.12,.7,.3,1)', fill: 'forwards' }).finished;
  } catch (e) {}
  clone.remove();
}

/* ---------- Крючки и удочки: спуск с поверхности, подъём, TNT ---------- */
async function fkDropHook(rig, dist) {
  const dur = fkMs(510);
  rig.line.style.transformOrigin = '50% 0%';
  // Удочка делает взмах, на поверхности воды расходится всплеск
  if (rig.rod) {
    rig.rod.classList.remove('fk-whip');
    void rig.rod.offsetWidth;
    rig.rod.classList.add('fk-whip');
  }
  fkSpawnSplash(rig.x || 0, 0);
  if (soundOn) tone(420, 0.13, 'sine', 0.035, 0, 190);
  const topY = FK_ROD_TIP_Y;
  const lineLen = Math.max(8, dist - topY);
  const over = lineLen + Math.min(16, Math.max(4, lineLen * 0.05));
  const hookStart = topY - 8;
  const lineAnim = rig.line.animate([
    { transform: 'translateX(-50%) scaleY(0)' },
    { transform: 'translateX(-50%) scaleY(' + over.toFixed(1) + ')', offset: .68 },
    { transform: 'translateX(-50%) scaleY(' + lineLen.toFixed(1) + ')' }
  ], { duration: dur, easing: 'cubic-bezier(.26,.9,.36,1.04)', fill: 'forwards' });
  const hookAnim = rig.hookEl.animate([
    { transform: 'translate(-50%, ' + hookStart.toFixed(1) + 'px) scale(.5) rotate(-32deg)', offset: 0 },
    { transform: 'translate(-50%, ' + Math.max(hookStart, dist * .68 - 10).toFixed(1) + 'px) scale(1.08) rotate(10deg)', offset: .68 },
    { transform: 'translate(-50%, ' + (dist - 6).toFixed(1) + 'px) scale(1) rotate(0deg)' }
  ], { duration: dur, easing: 'cubic-bezier(.26,.9,.36,1.04)', fill: 'forwards' });
  await Promise.all([lineAnim.finished, hookAnim.finished]);
}

async function fkRetractRig(rig, dist) {
  const dur = fkMs(370);
  const topY = FK_ROD_TIP_Y;
  const lineLen = Math.max(8, dist - topY);
  const sway = (Math.round(dist) % 2 ? 1 : -1) * 14;
  const lineAnim = rig.line.animate([
    { transform: 'translateX(-50%) scaleY(' + lineLen.toFixed(1) + ')' },
    { transform: 'translateX(-50%) scaleY(0)' }
  ], { duration: dur, easing: 'cubic-bezier(.45,.05,.75,.45)', fill: 'forwards' });
  const hookAnim = rig.hookEl.animate([
    { transform: 'translate(-50%, ' + (dist - 6).toFixed(1) + 'px) rotate(0deg)', offset: 0 },
    { transform: 'translate(-50%, ' + Math.max(topY - 8, dist * .42).toFixed(1) + 'px) rotate(' + sway + 'deg)', offset: .45 },
    { transform: 'translate(-50%, ' + (topY - 8).toFixed(1) + 'px) rotate(0deg)' }
  ], { duration: dur, easing: 'cubic-bezier(.45,.05,.75,.45)', fill: 'forwards' });
  await Promise.all([lineAnim.finished, hookAnim.finished]);
}

async function fkTntBoom(tntCell, tntCells, cells) {
  tntCell.classList.add('fk-fuse');
  if (soundOn) {
    tone(180, 0.06, 'square', 0.05);
    setTimeout(function() { if (soundOn) tone(230, 0.05, 'square', 0.06); }, fkMs(110));
    setTimeout(function() { if (soundOn) tone(290, 0.05, 'square', 0.07); }, fkMs(200));
  }
  await fkWait(260);
  tntCell.classList.remove('fk-fuse');
  tntCell.classList.add('fk-boomed');
  // Ядро взрыва, ударные волны и разлетающиеся пузыри
  fkSpawnTntFx(tntCell);
  await fkWait(60);

  fkSeaEl.classList.add('boom');
  const flash = fkEl('fkFlash');
  if (flash) { flash.classList.remove('active'); void flash.offsetWidth; flash.classList.add('active'); }
  tone(45, 0.55, 'sawtooth', 0.17, 0, 20);
  tone(80, 0.4, 'square', 0.12);
  tone(140, 0.22, 'triangle', 0.08, 0.02, 40);
  haptic('heavy');

  const bet = fkCurrentBet();
  const origin = fkCellPos(tntCell);
  const lifts = [];
  let k = 0;
  for (const ci of tntCells) {
    const c = cells[ci];
    if (!c) continue;
    const p = fkCellPos(c);
    c.classList.add('hit');
    const m = Number(c.dataset.m) || 0;
    if (m > 0) {
      const text = '+' + fkFormatMoney(m * bet);
      const delay = k * 55;
      k++;
      setTimeout(function() {
        fkFloat(text, '#ffe36e', p.x, p.cy, { tone: 'gold', big: m >= 20 });
      }, fkMs(delay));
    }
    const sprite = c.querySelector('.fk-sprite');
    if (sprite && sprite.style.visibility !== 'hidden' && c.dataset.t !== 'tnt') {
      lifts.push(fkBlastSprite(c, p.x, p.cy, origin));
    }
  }
  await Promise.all(lifts);
  await fkWait(280);
  fkSeaEl.classList.remove('boom');
  if (flash) flash.classList.remove('active');
  // Соседние TNT-клетки, попавшие под взрыв, тоже «сгорают»
  for (const ci of tntCells) {
    const c = cells[ci];
    if (c && c.dataset.t === 'tnt') { c.classList.add('fk-boomed'); }
  }
}

async function fkDropAndCatch(rig, hook, dist, tntCells, cells, res) {
  const t = fkGridData[hook.idx] || { t: 'empty', ft: 'Empty', m: 0 };
  const cell = hook.cell;
  const pos = hook.pos;
  const target = fkShowTarget(pos.x, pos.cy, pos.w || 64);
  await fkDropHook(rig, dist);
  target.remove();
  await fkWait(80);
  const bet = fkCurrentBet();
  const winMult = Number(res && res.coeff) || 0;

  if (t.t === 'tnt') {
    await fkTntBoom(cell, tntCells, cells);
    await fkRetractRig(rig, dist);
    return;
  }

  const retract = fkRetractRig(rig, dist);
  if (t.t === 'empty' || t.t === 'boot') {
    cell.classList.add('fk-dim');
    fkCatchBurst(pos, false);
    if (soundOn) tone(180, 0.14, 'sine', 0.06, 0, 110);
    await fkWait(fkMs(130));
    await retract;
  } else {
    cell.classList.add('caught');
    const partnerIdx = (res && res.partnerIndex !== null && res.partnerIndex !== undefined) ? Number(res.partnerIndex) : -1;
    const partner = (t.pair && Number.isInteger(partnerIdx) && cells[partnerIdx]) ? cells[partnerIdx] : null;
    if (partner) partner.classList.add('caught');
    const big = t.t === 'gold' || t.t === 'shark' || !!partner || winMult >= 15;
    fkCatchBurst(pos, big);
    fkFloat('+' + fkFormatMoney(winMult * bet), '#ffe36e', pos.x, pos.cy, { tone: 'gold', big: big });
    if (soundOn) tone(620 + Math.min(6, Math.round(winMult)) * 65, 0.09, 'triangle', 0.06);
    haptic('light');
    await fkWait(fkMs(170));
    const lifts = [fkLiftSprite(cell, pos.x, pos.y)];
    if (partner) {
      const pp = fkCellPos(partner);
      lifts.push(fkLiftSprite(partner, pp.x, pp.y));
    }
    await Promise.all(lifts);
    cell.classList.remove('caught');
    if (partner) partner.classList.remove('caught');
    await retract;
  }
}

async function fkAnimateCast(res) {
  const grid = res.grid || [];
  fkRenderGrid(grid);
  // Пузырьки выпрыгивают из карточек в такт их появлению
  fkSpawnEntryFx(fkCellEls);
  await fkWait(30);

  const cells = fkCellEls;
  const seaW = fkSeaEl ? fkSeaEl.clientWidth : 360;
  const hooks = (res.prizePosition === null || res.prizePosition === undefined ? [] : [res.prizePosition]).map(function(idx) {
    const cell = cells[idx];
    if (!cell) return null;
    const p = fkCellPos(cell);
    return { idx: idx, cell: cell, pos: p, x: p.x, y: p.y };
  }).filter(Boolean);

  const rigs = hooks.map(function(hook) {
    const rig = document.createElement('div');
    rig.className = 'fk-rig';
    rig.style.left = hook.x.toFixed(1) + 'px';
    rig.style.top = '0px';
    rig.innerHTML = '<div class="fk-line"></div><div class="fk-hook">' + FK_HOOK_SVG + '</div>';
    // Удочка входит в кадр сверху; у правого края зеркалим её, чтобы не обрезалась
    const rod = document.createElement('div');
    rod.className = 'fk-rod' + (hook.x > seaW * 0.62 ? ' fk-flip' : '');
    rod.innerHTML = FK_ROD_SVG;
    rig.insertBefore(rod, rig.firstChild);
    fkRigsEl.appendChild(rig);
    return { rig: rig, line: rig.querySelector('.fk-line'), hookEl: rig.querySelector('.fk-hook'), rod: rod, x: hook.x };
  });

  await fkWait(110);
  const tntCells = (res.grid || [])
    .filter(function(c) { return c && c.isTriggered && c.index !== res.prizePosition; })
    .map(function(c) { return c.index; });

  const jobs = [];
  for (let i = 0; i < rigs.length; i++) {
    if (i > 0) await fkWait(130);
    const dist = Math.max(24, hooks[i].y - 6);
    jobs.push(fkDropAndCatch(rigs[i], hooks[i], dist, tntCells, cells, res));
  }
  await Promise.all(jobs);

  rigs.forEach(function(r) { r.rig.remove(); });
  await fkWait(140);
  fkGridEl.querySelectorAll('.fk-cell.hit').forEach(function(c) { c.classList.remove('hit'); });
}

/* ---------- Free Spin Mini-Game (3×3) и серия free spins ---------- */
let fkMiniRevealing = false, fkMiniReady = false, fkMiniCount = 0;

function fkShowMiniPrepare(gridVals) {
  const el = fkEl('fkMini');
  if (!el || !Array.isArray(gridVals) || gridVals.length !== 9) return;
  fkMiniReady = false;
  fkMiniRevealing = false;
  fkMiniCount = 0;
  const sub = fkEl('fkMiniSub');
  if (sub) sub.textContent = 'Поймайте летающую рыбу';
  const grid = fkEl('fkMiniGrid');
  if (grid) {
    grid.innerHTML = '';
    gridVals.forEach(function(v, i) {
      const cell = document.createElement('div');
      cell.className = 'fk-mini-cell';
      cell.dataset.i = String(i);
      cell.innerHTML = '<span class="fk-mini-fish">' + fkFishSvg('gold') + '</span><b class="fk-mini-num">' + v + '</b>';
      grid.appendChild(cell);
    });
  }
  const btn = fkEl('fkMiniBtn');
  if (btn) { btn.disabled = false; btn.textContent = 'КРУТИТЬ'; }
  el.hidden = false;
  if (fkReady) fkSync();
}

async function fkMiniReveal() {
  if (fishBusy || fkMiniRevealing || fkMiniReady) return;
  fkMiniRevealing = true;
  fishBusy = true;
  const btn = fkEl('fkMiniBtn');
  if (btn) { btn.disabled = true; btn.textContent = '...'; }
  const grid = fkEl('fkMiniGrid');
  if (grid) grid.querySelectorAll('.fk-mini-cell').forEach(function(c) { c.classList.remove('win'); c.classList.add('spinning'); });
  fkSync();
  let res = null;
  try {
    res = await api('/api/fishing/cast', { action: 'step' });
    if (!res?.ok) {
      showAppToast(res?.error || 'Не удалось запустить мини-игру');
      if (res) fkApplyState(res);
      return;
    }
    fkApplyState(res);
    await fkWait(650);
    if (grid) {
      grid.querySelectorAll('.fk-mini-cell').forEach(function(c) { c.classList.remove('spinning'); });
      const winCell = grid.querySelector('.fk-mini-cell[data-i="' + Number(res.freeSpinsGridPosition) + '"]');
      if (winCell) winCell.classList.add('win');
    }
    fkMiniCount = Number(res.freeSpinCount) || 0;
    fkMiniReady = true;
    const sub = fkEl('fkMiniSub');
    if (sub) sub.textContent = 'Поймано ' + fkMiniCount + ' бесплатных вращений!';
    if (btn) { btn.disabled = false; btn.textContent = 'ЗАБРАТЬ ' + fkMiniCount + ' FS'; }
    if (soundOn) tone(760, 0.16, 'triangle', 0.06, 0, 980);
    hapticNotify('success');
  } catch (e) {
    console.error('fishing mini-game:', e);
    showAppToast('Ошибка мини-игры');
  } finally {
    fkMiniRevealing = false;
    fishBusy = false;
    fkSync();
  }
}

function fkMiniButtonClick() {
  if (fkMiniRevealing || fishBusy) return;
  if (!fkMiniReady) { fkMiniReveal(); return; }
  const el = fkEl('fkMini');
  if (el) el.hidden = true;
  fkMiniReady = false;
  fkRunFreeSpins();
}

async function fkRunFreeSpins() {
  if (fishBusy) return;
  if (fkState.fishFreeSpins <= 0) return;
  const miniEl = fkEl('fkMini');
  if (miniEl) miniEl.hidden = true;
  fkMiniReady = false;
  const baseBet = Number(fkState.fishFreeBet) || Number(fkEl('fkBet').value) || 1;
  const initial = Number(fkState.fishFsCount) || Number(fkState.fishFreeSpins) || 0;
  let total = 0;
  while (fkState.fishFreeSpins > 0) {
    fishBusy = true;
    fkSync();
    try {
      const res = await api('/api/fishing/cast', { action: 'step' });
      if (!res?.ok) {
        showAppToast(res?.error || 'Ошибка бесплатного вращения');
        if (res) fkApplyState(res);
        break;
      }
      fkWinEl.textContent = '';
      await fkAnimateCast(res);
      sgApplyUserData(res, true);
      fkApplyState(res);
      total = Number(res.freeSpinWinAmount) || total;
      const left = Number(res.freeSpinRoundLeft) || 0;
      const shownCount = Number(res.freeSpinCount) || initial;
      fkWinEl.innerHTML = withGoldStars('FREE ' + left + ' / ' + shownCount + (res.roundWin > 0 ? ' · +' + formatStars(res.roundWin) + ' ⭐' : ''));
      if (res.roundWin > 0) {
        if (soundOn) tone(720, 0.08, 'triangle', 0.055, 0, 940);
        if (Number(res.coeff) >= 5) hapticNotify('success');
      }
      await fkWait(res.isFinished ? 260 : 420);
    } catch (e) {
      console.error('fishing free spin:', e);
      break;
    } finally {
      fishBusy = false;
      fkSync();
    }
  }
  fishBusy = false;
  fkSync();
  if (total > 0) {
    fkWinEl.innerHTML = withGoldStars('FREE SPINS: + ' + formatStars(total) + ' ⭐');
    sfxWin();
    hapticNotify('success');
    await fkWait(520);
    openBonusResultModal({ game: 'fishing', win: total, cost: 0, bet: baseBet });
  } else {
    await fkWait(300);
  }
  if (fishAuto && currentView === 'fishing') {
    setTimeout(function fkAfterBonus() {
      if (currentView !== 'fishing' || fishBusy) return;
      if (document.getElementById('bonusResultModal')?.classList.contains('open')) {
        setTimeout(fkAfterBonus, 300);
        return;
      }
      if (fishAuto && fkState.fishFreeSpins <= 0 && !(Array.isArray(fkState.fishFsGrid) && fkState.fishFsGrid.length === 9)) fkPlay();
    }, 900);
  }
}

async function fkPlay(forced) {
  if (fishBusy) return;
  const miniOverlay = fkEl('fkMini');
  if (miniOverlay && !miniOverlay.hidden) return;
  if (fkState.fishFreeSpins > 0) { fkRunFreeSpins(); return; }
  if (Array.isArray(fkState.fishFsGrid) && fkState.fishFsGrid.length === 9) { fkShowMiniPrepare(fkState.fishFsGrid); return; }
  fkSetBet(fkEl('fkBet').value);
  const bet = Number(fkEl('fkBet').value);
  const useTnt = !!fishTnt;
  const cost = +(bet * (useTnt ? 2 : 1)).toFixed(2);
  if (balance < cost) {
    fishAuto = false;
    fkSync();
    showAppToast('Недостаточно звёзд');
    return;
  }
  fishBusy = true;
  fkSync();
  fkWinEl.textContent = '';
  let debited = false, failed = true;
  try {
    updateBalanceUI(balance - cost, true);
    debited = true;
    const res = await api('/api/fishing/cast', { action: 'bet', bet, isUseDynamite: useTnt });
    if (!res?.ok) {
      updateBalanceUI(balance + cost, true);
      if (res) fkApplyState(res);
      showAppToast(res?.error || 'Не удалось сделать спин');
      return;
    }
    debited = false;
    try {
      await fkAnimateCast(res);
    } finally {
      sgApplyUserData(res, true);
      fkApplyState(res);
    }
    failed = false;
    if (res.win > 0) {
      fkWinEl.innerHTML = withGoldStars('+ ' + formatStars(res.win) + ' ⭐');
      if (Number(res.coeff) >= 1) { sfxWin(); hapticNotify('success'); }
    }
    if (res.isFreeSpinRoundPrepare && Array.isArray(res.freeSpinsGrid)) {
      fkShowMiniPrepare(res.freeSpinsGrid);
    }
  } catch (e) {
    console.error('fishing:', e);
    if (debited) updateBalanceUI(balance + cost, true);
  } finally {
    if (failed) fishAuto = false;
    fishBusy = false;
    fkSync();
    const hasBonus = fkState.fishFreeSpins > 0 || (Array.isArray(fkState.fishFsGrid) && fkState.fishFsGrid.length === 9);
    if (!failed && !hasBonus && fishAuto && currentView === 'fishing') {
      setTimeout(function fkAutoTick() {
        if (currentView !== 'fishing') return;
        if (fishBusy || document.getElementById('bonusBuyModal')?.classList.contains('open') || document.getElementById('bonusResultModal')?.classList.contains('open')) {
          setTimeout(fkAutoTick, 250);
          return;
        }
        if (fishAuto && fkState.fishFreeSpins <= 0) fkPlay();
      }, 600);
    }
  }
}

function fkApplyState(data) {
  if (!data) return;
  if (data.fishBars && typeof data.fishBars === 'object' && !Array.isArray(data.fishBars)) fkState.fishBars = Object.assign({}, data.fishBars);
  for (const k of ['fishFreeSpins', 'fishFreeBet', 'fishFreeTotal', 'fishFsCount']) {
    if (data[k] !== undefined) fkState[k] = Number(data[k]) || 0;
  }
  if (data.fishFsGrid !== undefined) {
    fkState.fishFsGrid = (Array.isArray(data.fishFsGrid) && data.fishFsGrid.length === 9)
      ? data.fishFsGrid.map(function(v) { return Number(v) || 1; })
      : null;
  }
  if (fkReady) fkSync();
}
window.initFishing = fkInit;
/* ============================================================
   КИРКА (Falling Pickaxe) — движок на HTML5 Canvas
   Сервер отдаёт JSON с grid + timeline; клиент только воспроизводит.
   ============================================================ */

/* ============================================================
   KИРКА (Falling Pickaxe) — новая чистая реализация
   Взаимодействует с backend: POST /api/pickaxe/play
   ============================================================ */

/* ---------- Константы ---------- */
/* PK_FP_CLIENT_V1: поле 10×400 блоков по 32 юнита (1:1 Falling Pickaxe / Pixmove) */
const PK_GRID_W = 10;
const PK_GRID_H = 400;
const PK_FP_BS = 32;
const PK_FP_FPS = 69;
const PK_FP_TIERS = ['wood', 'stone', 'iron', 'diamond'];
const PK_BLOCK_BY_CODE = { g: 'grass', d: 'dirt', s: 'stone', c: 'cobblestone', w: 'crafting_table', t: 'tnt', l: 'slime', a: 'stretch' };
const PK_ORE_BY_CODE = { c: 'copper', r: 'redstone', o: 'gold', d: 'diamond', e: 'emerald' };
const PK_ORE_HP = { copper: 5, redstone: 10, gold: 15, diamond: 20, emerald: 30 };
const PK_SPRITE_FOR_TYPE = {
  grass: 'block_grass', dirt: 'block_dirt', stone: 'block_stone', copper: 'block_copper', redstone: 'block_redstone',
  gold: 'block_gold', diamond: 'block_diamond', emerald: 'block_emerald', tnt: 'block_tnt',
  stretch: 'block_arrow', crafting_table: 'block_workbench'
};
const PK_TEX_FOR_TYPE = {
  grass: 'dirt_grass', dirt: 'dirt', stone: 'stone', cobblestone: 'cobblestone', crafting_table: 'workbench', tnt: 'tnt',
  slime: 'slime', stretch: 'arrow', copper: 'copper', redstone: 'redstone', gold: 'gold', diamond: 'diamond', emerald: 'emerald'
};
const PK_TIER_COLORS = { wood: '#9c6635', stone: '#94a3b8', iron: '#e2e8f0', diamond: '#2dd4bf' };
const PK_TIER_NAMES = { wood: 'Дерево', stone: 'Камень', iron: 'Железо', diamond: 'Алмаз' };
const PK_TIER_HP = { wood: 100, stone: 150, iron: 200, diamond: 400 };
const PK_REEL_SYMBOLS = [
  { key: 'empty',   label: 'Пусто',  color: '#ef4444' },
  { key: 'wood',    label: 'Дерево', color: '#9c6635' },
  { key: 'stone',   label: 'Камень', color: '#94a3b8' },
  { key: 'iron',    label: 'Железо', color: '#e2e8f0' },
  { key: 'diamond', label: 'Алмаз',  color: '#2dd4bf' },
];
const PK_BLOCK_COLORS = {
  empty:     'transparent',
  grass:     '#5aa93a',
  dirt:      '#7c4d25',
  stone:     '#64748b',
  cobblestone: '#6b7280',
  crafting_table: '#b45309',
  slime:     '#84cc16',
  stretch:   '#38bdf8',
  tnt:       '#ef4444',
  arrow:     '#3b82f6',
  workbench: '#b45309',
  copper:    '#d97706',
  redstone:  '#dc2626',
  gold:      '#eab308',
  diamond:   '#06b6d4',
  emerald:   '#10b981'
};
const PK_BLOCK_PAYOUTS = {
  copper: 0.01, redstone: 0.05, gold: 0.2, diamond: 1.0, emerald: 5.0
};

const pkEl = id => document.getElementById(id);

let pkCanvas, pkCtx, pkAnimId, pkReelOverlay, pkReelCanvas, pkReelCtx, pkReelRaf;
let pkSlotRaf = 0, pkTimelineRaf = 0;
let _pickaxeClickHandler = null, _pkResizeListener = null, _pkBetChangeHandler = null;
let pkBusy = false, pkSkip = false, pkTurbo = false;
let pkCameraY = 0, pkTargetCameraY = 0, pkShakeX = 0, pkShakeY = 0;
let pkTimeline = [], pkTimelineIdx = 0, pkTimelinePlaying = false;
let pkGrid = [], pkCellSize = 0, pkGridOriginX = 0, pkGridOriginY = 0;
let pkCurrentRound = null;
let pkSpinResult = { tier: 'wood', hp: 100 };
let pkFreeSpins = 0;
let pkFreeBet = 0;
let pkBonusActive = false, pkBonusTotalWin = 0, pkBonusCost = 0;
let pkParticles = [], pkFloatTexts = [];
const PK_MAX_PARTICLES = 60;
const PK_VALUABLE_COLORS = {
  gold:    { spark: '#fde047', spark2: '#f59e0b' },
  diamond: { spark: '#67e8f9', spark2: '#22d3ee' },
  emerald: { spark: '#6ee7b7', spark2: '#2dd4bf' }
};
let pkPosEvents = [], pkPosCursor = 0;
let pkSkyGrad = null, pkCssW = 0, pkCssH = 0;
let pkBgTile = null, pkWheelTex = null;
let pkTntFlash = 0, pkTntShake = 0;
let pkWinShown = 0;
let pkConsecutiveLosses = 0;
let pkLastFrameTime = 0;
let pkNearMissDone = false;
let _pkOnRoundComplete = null;
let pkCameraX = 0, pkZoom = 2, pkAnchorY = 0.42, pkCameraSnap = true;
let pkDrawShakeX = 0, pkDrawShakeY = 0;
let pkWinScale = 0, pkRawWinShown = 0;
let pkEndFinishAt = 0;

let pkPickaxe = {
  tier: 'wood',
  hp: 100,
  maxHp: 100,
  x: 0,
  y: -96,
  vx: 0,
  vy: 0,
  angle: 0,
  angularVel: 0,
  scale: 1,
  scaleTimer: 0,
  hitScale: 1,
  trail: [],
  trailAccum: 0,
  hitCooldowns: new Map()
};


/* ---------- Аудио ---------- */
function pkTone(...args) {
  if (pkSkip) return;
  tone(...args);
}

/* ---------- Canvas ---------- */
// Контекст может не создаться на слабом/старом WebView или при нехватке памяти.
// Никогда не бросаем исключение: возвращаем false и пробуем ещё раз при следующем вызове.
function pkEnsureCtx() {
  if (pkCtx) return true;
  if (!pkCanvas) return false;
  try { pkCtx = pkCanvas.getContext('2d', { alpha: false }); } catch (e) { pkCtx = null; }
  if (!pkCtx) { try { pkCtx = pkCanvas.getContext('2d'); } catch (e) { pkCtx = null; } }
  return !!pkCtx;
}

function pkInitCanvas() {
  const view = pkEl('pickaxeView');
  if (!view) return;
  try {
    let canvas = view.querySelector('#pkCanvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'pkCanvas';
      canvas.className = 'pk-mine-canvas';
      const wrap = view.querySelector('.pk-mine-wrap');
      (wrap || view).appendChild(canvas);
    }
    canvas.style.cssText = 'position:absolute !important; top:0 !important; left:0 !important; width:100% !important; height:100% !important; max-height:none !important; display:block !important; z-index:5 !important; pointer-events:none !important;';
    if (pkCanvas !== canvas) pkCtx = null;
    pkCanvas = canvas;
    pkEnsureCtx();
    if (!canvas._pkCtxHooked) {
      canvas._pkCtxHooked = true;
      canvas.addEventListener('contextlost', (e) => {
        try { e.preventDefault(); } catch (err) {}
        pkCtx = null;
        if (pkAnimId) { cancelAnimationFrame(pkAnimId); pkAnimId = 0; }
      });
      canvas.addEventListener('contextrestored', () => {
        pkCtx = null;
        try {
          if (pkEnsureCtx()) { pkResizeCanvas(); pkEnsureLoop(); }
        } catch (e) { console.error('pickaxe context restore:', e); }
      });
    }
    pkResizeCanvas();
    if (!_pkResizeListener) {
      _pkResizeListener = () => pkResizeCanvas();
      window.addEventListener('resize', _pkResizeListener);
    }
  } catch (e) {
    console.error('pickaxe init canvas:', e);
  }
}

function pkResizeCanvas() {
  if (!pkCanvas || !pkEnsureCtx()) return false;
  const view = pkEl('pickaxeView');
  if (!view) return false;
  const wrap = view.querySelector('.pk-mine-wrap');
  if (!wrap) return false;
  try {
    let dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    const rect = wrap.getBoundingClientRect();
    let cssW = Math.floor(rect.width);
    let cssH = Math.floor(rect.height);
    // Страховка от нулевых/скрытых размеров контейнера: иначе canvas получает 0x0
    // (или 1x1) и игра визуально «пропадает» на части устройств.
    if (!(cssW > 0)) cssW = Math.max(300, Math.floor(wrap.clientWidth || 0), Math.floor(window.innerWidth || 0));
    if (!(cssH > 0)) cssH = Math.max(300, Math.floor(wrap.clientHeight || 0), Math.floor(window.innerHeight || 0));
    cssW = Math.max(1, Math.min(4096, cssW));
    cssH = Math.max(1, Math.min(4096, cssH));
    // Не даём canvas разрастись до размеров, которые не может выделить слабое устройство.
    dpr = Math.max(0.5, Math.min(dpr, 4096 / cssW, 4096 / cssH));
    const pxW = Math.max(1, Math.floor(cssW * dpr));
    const pxH = Math.max(1, Math.floor(cssH * dpr));
    // Меняем размер только когда он реально изменился, чтобы не очищать canvas в чёрный без нужды.
    if (pkCanvas.width !== pxW) pkCanvas.width = pxW;
    if (pkCanvas.height !== pxH) pkCanvas.height = pxH;
    pkCanvas.style.setProperty('width', cssW + 'px', 'important');
    pkCanvas.style.setProperty('height', cssH + 'px', 'important');
    pkCanvas.style.setProperty('max-height', 'none', 'important');
    pkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Плавное сглаживание WebP-спрайтов (кирка/блоки не «рваные»)
    pkCtx.imageSmoothingEnabled = true;
    try { pkCtx.imageSmoothingQuality = 'medium'; } catch (e) {}
    pkCssW = cssW;
    pkCssH = cssH;
    // Кэшируем градиент неба: пересоздаём только при изменении размера canvas
    pkSkyGrad = pkCtx.createLinearGradient(0, 0, 0, cssH);
    pkSkyGrad.addColorStop(0, '#60a5fa');
    pkSkyGrad.addColorStop(0.65, '#93c5fd');
    pkSkyGrad.addColorStop(1, '#bfdbfe');
    pkCalcGridLayout(cssW, cssH);
    return true;
  } catch (e) {
    console.error('pickaxe resize canvas:', e);
    return false;
  }
}

function pkCalcGridLayout(cssW, cssH) {
  const view = pkEl('pickaxeView');
  if (!view) return;
  const w = cssW || view.clientWidth || 390;
  const h = cssH || view.clientHeight || 600;
  // Размер блока на экране: ~5.6 блоков по ширине (как в оригинале на портрете), 44..96 px.
  const blockPx = Math.max(44, Math.min(Math.min(w, h * 1.15) / 5.6, 96));
  pkCellSize = blockPx;
  pkZoom = blockPx / PK_FP_BS;
  pkAnchorY = 0.42;
}

/* ---------- Пиксель-арт текстуры и рисование (1-в-1 Falling Pickaxe) ---------- */
const PK_TEX = {};
function pkMakeTex(size, drawFn) {
  try {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    drawFn(g, size);
    return c;
  } catch (e) {
    console.error('pickaxe texture:', e);
    return null;
  }
}

function pkInitTextures() {
  if (PK_TEX.ready) return true;
  // Если контексты сейчас недоступны — не долбим память каждый кадр, пробуем раз в 2 секунды.
  if (PK_TEX._failAt && Date.now() - PK_TEX._failAt < 2000) return false;

  try {
    const noiseBlock = (base, dark, light, specks = []) => pkMakeTex(16, (g) => {
      g.fillStyle = base; g.fillRect(0, 0, 16, 16);
      for (let y = 0; y < 16; y += 2) {
        for (let x = 0; x < 16; x += 2) {
          const h = ((x * 7 + y * 13) % 11);
          if (h < 3) { g.fillStyle = dark; g.fillRect(x, y, 2, 2); }
          else if (h > 8) { g.fillStyle = light; g.fillRect(x, y, 2, 2); }
        }
      }
      for (const [sx, sy, sc] of specks) {
        g.fillStyle = sc; g.fillRect(sx, sy, 2, 2);
      }
    });

    // Пиксель-арт кирок (16×16) для отрисовки в игре и в меню Buy Bonus.
    const makePickTex = (main, light, dark) => pkMakeTex(16, (g) => {
      // Рукоятка: диагональ снизу-слева вверх-направо
      for (let k = 0; k < 10; k++) {
        const x = 1 + k, y = 13 - k;
        g.fillStyle = '#c58a5a'; g.fillRect(x, y, 2, 2);
        g.fillStyle = '#dcae82'; g.fillRect(x + 1, y, 1, 1);
        g.fillStyle = '#8a5a36'; g.fillRect(x, y + 1, 1, 1);
      }
      // Голова кирки: дуга сверху-слева → угол → вниз-направо
      const arc = [[2,4],[3,4],[4,3],[5,3],[6,3],[7,3],[8,3],[9,3],[10,4],[11,5],[11,6],[11,7],[12,8],[12,9],[12,10],[12,11],[12,12]];
      for (const [x, y] of arc) {
        g.fillStyle = main; g.fillRect(x, y, 2, 2);
        g.fillStyle = light; g.fillRect(x, y, 1, 1);
        g.fillStyle = dark; g.fillRect(x + 1, y + 1, 1, 1);
      }
      // Тёмный контур угла и кончика
      g.fillStyle = dark; g.fillRect(13, 13, 1, 1); g.fillRect(12, 13, 1, 1); g.fillRect(2, 5, 1, 1);
    });

    const T = {};
    T.dirt = noiseBlock('#8a5630', '#66391c', '#a46a3c');
    T.dirt_grass = pkMakeTex(16, (g) => {
      if (T.dirt) {
        try { g.drawImage(T.dirt, 0, 0); } catch (e) { g.fillStyle = '#865532'; g.fillRect(0, 0, 16, 16); }
      } else {
        g.fillStyle = '#865532'; g.fillRect(0, 0, 16, 16);
      }
      g.fillStyle = '#4ea832'; g.fillRect(0, 0, 16, 4);
      g.fillStyle = '#6ad145'; g.fillRect(0, 0, 16, 2);
      g.fillStyle = '#3b8524';
      g.fillRect(2, 4, 2, 2); g.fillRect(8, 4, 3, 2); g.fillRect(13, 4, 2, 2);
    });
    T.stone = noiseBlock('#7d858d', '#626970', '#969fa8');
    T.copper = noiseBlock('#7e8894', '#586170', '#a2adba', [[3,3,'#d97736'],[4,4,'#f59e0b'],[10,5,'#d97736'],[6,11,'#d97736'],[11,11,'#f59e0b']]);
    T.redstone = noiseBlock('#7e8894', '#586170', '#a2adba', [[2,4,'#ef4444'],[5,3,'#ff7b7b'],[10,6,'#ef4444'],[4,11,'#ef4444'],[11,12,'#ff7b7b']]);
    T.gold = noiseBlock('#7e8894', '#586170', '#a2adba', [[3,3,'#facc15'],[5,4,'#fef08a'],[10,5,'#eab308'],[5,10,'#facc15'],[11,11,'#fef08a']]);
    T.diamond = noiseBlock('#7e8894', '#586170', '#a2adba', [[3,3,'#2dd4bf'],[5,4,'#99f6e4'],[10,6,'#14b8a6'],[4,11,'#2dd4bf'],[11,11,'#99f6e4']]);
    T.emerald = noiseBlock('#7e8894', '#586170', '#a2adba', [[3,4,'#22c55e'],[5,3,'#86efac'],[10,5,'#16a34a'],[5,11,'#22c55e'],[11,10,'#86efac']]);

    T.tnt = pkMakeTex(16, (g) => {
      g.fillStyle = '#dc2626'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#991b1b'; g.fillRect(4, 0, 1, 16); g.fillRect(11, 0, 1, 16);
      g.fillStyle = '#f8fafc'; g.fillRect(0, 5, 16, 6);
      g.fillStyle = '#111827'; g.font = 'bold 6px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('TNT', 8, 8.5);
    });
    T.arrow = pkMakeTex(16, (g) => {
      // Оранжевый блок со стрелкой вверх (как в оригинале: «Upgrade Arrow»)
      g.fillStyle = '#8a4b12'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#d98a2b'; g.fillRect(1, 1, 14, 14);
      g.fillStyle = '#f0a84a'; g.fillRect(1, 1, 14, 2); g.fillRect(1, 1, 2, 14);
      g.fillStyle = '#b06a1a'; g.fillRect(1, 13, 14, 2); g.fillRect(13, 1, 2, 14);
      g.fillStyle = '#2f8f2a';
      g.fillRect(7, 3, 2, 11); g.fillRect(6, 4, 4, 1); g.fillRect(5, 5, 6, 1); g.fillRect(4, 6, 8, 1); g.fillRect(3, 7, 10, 1);
      g.fillStyle = '#5fd44a';
      g.fillRect(7, 4, 2, 9); g.fillRect(6, 5, 4, 1); g.fillRect(5, 6, 6, 1);
      g.fillStyle = '#a8f08a'; g.fillRect(7, 4, 1, 6);
    });
    T.workbench = pkMakeTex(16, (g) => {
      g.fillStyle = '#8d5a2c'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#b97a45'; g.fillRect(2, 2, 12, 12);
      g.fillStyle = '#4a2c11';
      g.fillRect(2, 6, 12, 1); g.fillRect(2, 10, 12, 1);
      g.fillRect(6, 2, 1, 12); g.fillRect(10, 2, 1, 12);
    });

    T.cobblestone = pkMakeTex(16, (g) => {
      g.fillStyle = '#6b7280'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = '#4b5563';
      g.fillRect(0, 0, 16, 1); g.fillRect(0, 5, 16, 1); g.fillRect(0, 11, 16, 1);
      g.fillRect(4, 1, 1, 4); g.fillRect(11, 1, 1, 4); g.fillRect(0, 6, 1, 5); g.fillRect(7, 6, 1, 5); g.fillRect(13, 6, 1, 5); g.fillRect(3, 12, 1, 4); g.fillRect(10, 12, 1, 4);
      g.fillStyle = '#9ca3af';
      g.fillRect(1, 2, 2, 1); g.fillRect(6, 2, 3, 1); g.fillRect(12, 2, 2, 1); g.fillRect(2, 8, 3, 1); g.fillRect(9, 8, 2, 1); g.fillRect(14, 8, 1, 1); g.fillRect(5, 13, 3, 1); g.fillRect(12, 13, 2, 1);
    });
    T.slime = pkMakeTex(16, (g) => {
      g.fillStyle = 'rgba(132, 204, 22, 0.82)'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(190, 242, 100, 0.85)'; g.fillRect(2, 2, 6, 3); g.fillRect(3, 12, 4, 2);
      g.fillStyle = 'rgba(63, 98, 18, 0.65)'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16);
      g.fillStyle = 'rgba(236, 252, 203, 0.9)'; g.fillRect(10, 5, 2, 2); g.fillRect(11, 9, 2, 2);
    });
    const pickTex = {
      wood:    makePickTex('#b5723a', '#d99a5b', '#7d4a22'),
      stone:   makePickTex('#8d949e', '#b9c0c9', '#5f6670'),
      iron:    makePickTex('#c7ced8', '#eef2f7', '#8b94a1'),
      diamond: makePickTex('#39c7c0', '#9af2ec', '#1b8f8b')
    };
    T.stone = noiseBlock('#7e8894', '#586170', '#a2adba');
    const keys = ['dirt', 'dirt_grass', 'stone', 'cobblestone', 'slime', 'copper', 'redstone', 'gold', 'diamond', 'emerald', 'tnt', 'arrow', 'workbench'];
    const complete = keys.every(k => T[k] && T[k].width > 0 && T[k].height > 0)
      && Object.values(pickTex).every(c => c && c.width > 0 && c.height > 0);
    if (!complete) {
      PK_TEX._failAt = Date.now();
      return false;
    }
    keys.forEach(k => { PK_TEX[k] = T[k]; });
    PK_TEX.picks = pickTex;
    PK_TEX._failAt = 0;
    // ready ставим только после успешного создания ВСЕХ текстур.
    PK_TEX.ready = true;
    return true;
  } catch (e) {
    console.error('pickaxe init textures:', e);
    PK_TEX._failAt = Date.now();
    return false;
  }
}

/* ---------- Загрузка и отрисовка WebP-спрайтов ---------- */
const PK_SPRITES = {};
const PK_SPRITE_FILES = {
  wood: 'wood_pick.webp?v=3',
  stone: 'stone_pick.webp?v=3',
  iron: 'iron_pick.webp?v=3',
  diamond: 'diamond_pick.webp?v=3',
  cross: 'cross.webp?v=3',
  block_dirt: 'dirt.webp?v=3',
  block_grass: 'grass.webp?v=3',
  block_stone: 'stone.webp?v=3',
  block_copper: 'copper.webp?v=3',
  block_redstone: 'redstone.webp?v=3',
  block_gold: 'gold.webp?v=3',
  block_diamond: 'diamond.webp?v=3',
  block_emerald: 'emerald.webp?v=3',
  block_tnt: 'tnt.webp?v=3',
  block_arrow: 'arrow.webp?v=3',
  block_workbench: 'workbench.webp?v=3',
  wall: 'wall.webp?v=3'
};

function pkMakeTransparent(img) {
  try {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const id = g.getImageData(0, 0, c.width, c.height);
    const d = id.data;
    // Убираем тёмный/серый фон (R, G, B меньше 65)
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] < 65 && d[i + 1] < 65 && d[i + 2] < 65) {
        d[i + 3] = 0;
      }
    }
    g.putImageData(id, 0, 0);
    return c;
  } catch (e) {
    return img;
  }
}

function pkLoadSprites() {
  if (PK_SPRITES._started) return;
  PK_SPRITES._started = true;
  for (const [key, src] of Object.entries(PK_SPRITE_FILES)) {
    try {
      const img = new Image();
      img.src = src;
      PK_SPRITES[key] = img;
    } catch (e) {
      PK_SPRITES[key] = null;
    }
  }
}

// Безопасная отрисовка картинки/текстуры: не бросает исключение и не роняет цикл кадров.
function pkImageReady(src) {
  if (!src) return false;
  if (typeof src.naturalWidth === 'number') return src.complete && src.naturalWidth > 0;
  return src.width > 0 && src.height > 0;
}

function pkSafeDrawImage(ctx, src, dx, dy, dw, dh) {
  if (!pkImageReady(src)) return false;
  try {
    ctx.drawImage(src, dx, dy, dw, dh);
    return true;
  } catch (e) {
    return false;
  }
}

function pkCreatePreviewGrid() {
  // Демонстрационное поле, пока нет раунда (детерминированное, без запросов к серверу).
  const H = PK_GRID_H, W = PK_GRID_W;
  const grid = new Array(H);
  let s = 0x5eed1234;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const table = [['dirt', 0.001], ['stone', 100], ['cobblestone', 100], ['crafting_table', 6], ['tnt', 3], ['slime', 1], ['stretch', 2]];
  for (let y = 0; y < H; y++) {
    const row = new Array(W);
    for (let x = 0; x < W; x++) {
      let type = 'dirt';
      if (y === 0) type = 'grass';
      else if (y < 11) {
        const pr = (y < 10 ? y : 10) / 10;
        type = rnd() < pr ? (rnd() < 0.5 ? 'stone' : 'cobblestone') : 'dirt';
      } else {
        const e = y - 11;
        const ct = 6 * Math.exp(-e / 20);
        const sum = 100 + 100 + ct + 3 + 1 + 2;
        let r = rnd() * sum, acc = 0;
        type = 'stretch';
        const arr = [['dirt', 0.001], ['stone', 100], ['cobblestone', 100], ['crafting_table', ct], ['tnt', 3], ['slime', 1], ['stretch', 2]];
        for (const [k, w] of arr) { acc += w; if (r < acc) { type = k; break; } }
      }
      let ore = null;
      if (y >= 11 && (type === 'stone' || type === 'cobblestone' || type === 'dirt')) {
        const r = rnd();
        if (y >= 40 && r < 0.012) ore = 'emerald';
        else if (y >= 30 && r < 0.03) ore = 'diamond';
        else if (y >= 20 && r < 0.06) ore = 'gold';
        else if (y >= 10 && r < 0.10) ore = 'redstone';
        else if (r < 0.16) ore = 'copper';
      }
      const shown = ore || type;
      const maxHp = ore ? (PK_ORE_HP[ore] || 1) : (type === 'stretch' ? 10 : 1);
      row[x] = { type: shown, base: type, ore, hp: maxHp, maxHp, dead: false, hitFlash: 0, hitShake: 0 };
    }
    grid[y] = row;
  }
  return grid;
}

function pkBuildFieldGrid(field) {
  const W = Math.max(1, Number(field && field.w) || PK_GRID_W);
  const H = Math.max(1, Number(field && field.h) || PK_GRID_H);
  const rows = Array.isArray(field && field.rows) ? field.rows : [];
  const ores = Array.isArray(field && field.ores) ? field.ores : [];
  const grid = new Array(H);
  for (let y = 0; y < H; y++) {
    const rs = String(rows[y] || 'ssssssssss');
    const os = String(ores[y] || '..........');
    const row = new Array(W);
    for (let x = 0; x < W; x++) {
      const b = rs[x] || 's';
      const o = os[x] || '.';
      const ore = PK_ORE_BY_CODE[o] || null;
      const base = PK_BLOCK_BY_CODE[b] || 'stone';
      const type = ore || base;
      const maxHp = ore ? (PK_ORE_HP[ore] || 1) : (base === 'stretch' ? 10 : 1);
      row[x] = { type, base, ore, hp: maxHp, maxHp, dead: false, hitFlash: 0, hitShake: 0 };
    }
    grid[y] = row;
  }
  return grid;
}

function pkDrawBlock(ctx, bx, by, cs, cell, rowIdx, colIdx) {
  if (!cell || cell.dead) return;
  const type = cell.type;
  if (!type || type === 'empty') return;
  // Трава сверху на земле, если над блоком воздух (поверхность и открытые уступы — как в оригинале).
  const isDirtBlock = !cell.ore && (type === 'dirt' || type === 'grass' || type === 'dirt_grass' || cell.base === 'dirt' || cell.base === 'grass');
  let grassTop = false;
  if (isDirtBlock) {
    if (type === 'grass' || rowIdx === 0) grassTop = true;
    else {
      const aboveRow = pkGrid[rowIdx - 1];
      const above = aboveRow ? aboveRow[colIdx] : null;
      grassTop = !above || above.dead;
    }
  }
  pkLoadSprites();
  pkInitTextures();

  const flash = Math.max(0, Math.min(1, cell.hitFlash || 0));
  const shake = Math.max(0, Math.min(1, cell.hitShake || 0));
  const img = PK_SPRITES[PK_SPRITE_FOR_TYPE[type] || ''];
  const texKey = PK_TEX_FOR_TYPE[type] || 'stone';
  const tex = PK_TEX[texKey] || PK_TEX.stone;

  ctx.save();
  if (shake > 0) {
    const sc = 1 - 0.08 * shake;
    const jx = (Math.random() - 0.5) * cs * 0.07 * shake;
    const jy = (Math.random() - 0.5) * cs * 0.07 * shake;
    ctx.translate(bx + cs * 0.5 + jx, by + cs * 0.5 + jy);
    ctx.rotate((Math.random() - 0.5) * 0.05 * shake);
    ctx.scale(sc, sc);
    ctx.translate(-cs * 0.5, -cs * 0.5);
  } else {
    ctx.translate(bx, by);
  }

  let blockDrawn = false;
  if (pkImageReady(img)) blockDrawn = pkSafeDrawImage(ctx, img, 0, 0, cs + 0.5, cs + 0.5);
  if (!blockDrawn && pkImageReady(tex)) blockDrawn = pkSafeDrawImage(ctx, tex, 0, 0, cs + 0.5, cs + 0.5);
  if (!blockDrawn) {
    ctx.fillStyle = PK_BLOCK_COLORS[type] || '#7c4d25';
    ctx.fillRect(0, 0, cs + 0.5, cs + 0.5);
  }

  // Травяная кромка поверх земли
  if (grassTop && blockDrawn) {
    const u = cs / 16;
    ctx.fillStyle = '#57b838'; ctx.fillRect(0, 0, cs + 0.5, u * 4);
    ctx.fillStyle = '#79dd50'; ctx.fillRect(0, 0, cs + 0.5, u * 1.7);
    ctx.fillStyle = '#3f8f28';
    ctx.fillRect(u * 1, u * 4, u * 2, u * 1.6);
    ctx.fillRect(u * 6, u * 4, u * 3, u * 1.6);
    ctx.fillRect(u * 12, u * 4, u * 2, u * 1.6);
  }

  // Трещины при получении урона (руды/стрелка)
  if (cell.maxHp > 1 && cell.hp < cell.maxHp) {
    const stage = Math.min(4, Math.max(1, Math.ceil((1 - cell.hp / cell.maxHp) * 4)));
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = Math.max(2, cs * 0.05);
    ctx.beginPath();
    ctx.moveTo(cs * 0.5, cs * 0.5);
    ctx.lineTo(cs * 0.25, cs * 0.25);
    if (stage >= 2) { ctx.moveTo(cs * 0.5, cs * 0.5); ctx.lineTo(cs * 0.78, cs * 0.3); }
    if (stage >= 3) { ctx.moveTo(cs * 0.5, cs * 0.5); ctx.lineTo(cs * 0.3, cs * 0.8); }
    if (stage >= 4) { ctx.moveTo(cs * 0.5, cs * 0.5); ctx.lineTo(cs * 0.75, cs * 0.75); }
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0, 0, cs, cs);

  if (flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + (flash * 0.45).toFixed(3) + ')';
    ctx.fillRect(0, 0, cs, cs);
  }
  ctx.restore();
}

function pkDrawPickaxe(ctx, centerX, centerY, cs, tier, scale, rotation, hp, maxHp, showHp = true, alpha = 1) {
  pkLoadSprites();
  pkInitTextures();
  const s = cs * 1.55 * scale;
  const img = PK_SPRITES[tier];
  const ptex = PK_TEX.picks && PK_TEX.picks[tier];

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(centerX, centerY);
  ctx.rotate(rotation);

  if (!pkSafeDrawImage(ctx, img, -s / 2, -s / 2, s, s)) {
    if (!pkSafeDrawImage(ctx, ptex, -s / 2, -s / 2, s, s)) {
      const headColor = PK_TIER_COLORS[tier] || '#9c6635';
      const p = s / 16;
      ctx.fillStyle = '#8a5a36';
      for (let i = 0; i < 10; i++) ctx.fillRect((-8 + i) * p, (5 - i) * p, p * 2, p * 2);
      ctx.fillStyle = headColor;
      ctx.fillRect(-6 * p, -5 * p, 12 * p, p * 2.5);
    }
  }
  ctx.restore();

  if (showHp && maxHp > 1) {
    const label = '❤️ ' + Math.max(0, Math.ceil(hp)) + '/' + maxHp;
    const by = centerY - s * 0.62 - 8;
    ctx.font = '900 13px monospace, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(label, centerX, by);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, centerX, by);
  }
}

function pkWorldToScreen(wx, wy) {
  const zoom = pkZoom || ((pkCellSize || 64) / PK_FP_BS);
  const w = pkCssW || 390, h = pkCssH || 600;
  return {
    x: w / 2 + (wx - pkCameraX) * zoom + pkDrawShakeX,
    y: h * pkAnchorY + (wy - pkCameraY) * zoom + pkDrawShakeY
  };
}

function pkDrawParticles(ctx, dt = 0.016) {
  const zoom = pkZoom || ((pkCellSize || 64) / PK_FP_BS);
  const step = Math.min(0.05, Math.max(0.001, dt));
  for (let i = pkParticles.length - 1; i >= 0; i--) {
    const p = pkParticles[i];
    p.x += (p.vx || 0) * step;
    p.y += (p.vy || 0) * step;
    p.vy += (p.gravity !== undefined ? p.gravity : 700) * step;
    if (p.vr) p.rot = (p.rot || 0) + p.vr * step;
    p.life -= (p.decay !== undefined ? p.decay : 1.6) * step;
    if (p.life <= 0) { pkParticles.splice(i, 1); continue; }
    const sp = pkWorldToScreen(p.x, p.y);
    const a = Math.max(0, Math.min(1, p.life));
    if (p.kind === 'ring') {
      const prog = 1 - a;
      const r = (p.size + p.grow * (1 - Math.pow(1 - prog, 2))) * zoom;
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, (p.lineWidth || 3) * a);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    if (p.kind === 'shard') {
      const s = p.size * zoom;
      const hgt = s * (p.aspect || 0.7);
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(p.rot || 0);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(-s / 2, -hgt / 2, s, hgt);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(-s / 2, -hgt / 2, s, Math.max(1, hgt * 0.2));
      ctx.restore();
      continue;
    }
    if (p.kind === 'spark') {
      const r = p.size * (0.45 + 0.55 * a) * zoom;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = a * 0.3;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      continue;
    }
    const sq = Math.max(1, (p.size || 3) * zoom);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sq, sq);
    ctx.globalAlpha = 1;
  }
}

function pkDrawFloatText(ctx, dt = 0.016) {
  const step = Math.min(0.05, Math.max(0.001, dt));
  for (let i = pkFloatTexts.length - 1; i >= 0; i--) {
    const t = pkFloatTexts[i];
    t.y -= (t.vy || 40) * step; t.life -= 1.4 * step;
    if (t.life <= 0) { pkFloatTexts.splice(i, 1); continue; }
    const sp = pkWorldToScreen(t.x, t.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, t.life));
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.font = '900 15px monospace, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(t.text, Math.floor(sp.x), Math.floor(sp.y));
    ctx.fillStyle = t.color || '#ffd700';
    ctx.fillText(t.text, Math.floor(sp.x), Math.floor(sp.y));
    ctx.globalAlpha = 1;
  }
}

function pkPushParticle(p) {
  pkParticles.push(p);
  if (pkParticles.length > PK_MAX_PARTICLES) {
    pkParticles.splice(0, pkParticles.length - PK_MAX_PARTICLES);
  }
}

function pkSpawnParticles(x, y, color, count) {
  const maxParticles = PERF.lite ? Math.ceil(count / 2) : count;
  for (let i = 0; i < maxParticles; i++) {
    pkPushParticle({
      kind: 'square',
      x, y,
      vx: (Math.random() - 0.5) * 150,
      vy: (Math.random() - 0.5) * 150 - 40,
      gravity: 700,
      decay: 2.4,
      life: 1,
      size: 1.5 + Math.random() * 2,
      color
    });
  }
}

function pkSpawnShards(x, y, color, count, opts = {}) {
  const spread = opts.spread || 1;
  const jitter = opts.jitter !== undefined ? opts.jitter : 8;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const speed = (55 + Math.random() * 140) * spread;
    const size = 2.6 + Math.random() * 3.6;
    const shadeRoll = Math.random();
    const shardColor = shadeRoll < 0.18 ? '#ffffff' : color;
    pkPushParticle({
      kind: 'shard',
      x: x + (Math.random() - 0.5) * jitter,
      y: y + (Math.random() - 0.5) * jitter,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 55,
      gravity: 720 + Math.random() * 260,
      decay: 0.9 + Math.random() * 0.5,
      life: 1,
      size,
      aspect: 0.5 + Math.random() * 0.65,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 14,
      color: shardColor
    });
  }
}

function pkSpawnValuableBurst(x, y, type) {
  const pal = PK_VALUABLE_COLORS[type] || PK_VALUABLE_COLORS.gold;
  pkPushParticle({
    kind: 'ring',
    x, y, vx: 0, vy: 0, gravity: 0, decay: 2.0,
    life: 1,
    size: 9,
    grow: 44,
    lineWidth: 3.2,
    color: pal.spark
  });
  const sparks = PERF.lite ? 6 : 10;
  for (let i = 0; i < sparks; i++) {
    const ang = Math.random() * Math.PI * 2;
    const speed = 65 + Math.random() * 140;
    pkPushParticle({
      kind: 'spark',
      x, y,
      vx: Math.cos(ang) * speed,
      vy: Math.sin(ang) * speed - 55,
      gravity: 280,
      decay: 1.5 + Math.random() * 0.8,
      life: 1,
      size: 1.6 + Math.random() * 1.8,
      color: (i % 3 === 0) ? '#ffffff' : ((i % 2) ? pal.spark : pal.spark2)
    });
  }
}

function pkSpawnFloatText(x, y, text, color) {
  pkFloatTexts.push({ x, y, vy: 42, life: 1, text, color });
}

/* ---------- Портал-рулетка прямо поверх шахты ---------- */
let pkPortalState = { spinning: false, angle: 0, resultKey: 'wood', litSegments: 0, visible: false };

function pkDrawReelSymbol(ctx, cx, cy, r, key) {
  pkLoadSprites();
  if (key === 'empty') {
    const img = PK_SPRITES.cross;
    const sz = r * 1.35;
    if (!pkSafeDrawImage(ctx, img, cx - sz / 2, cy - sz / 2, sz, sz)) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = Math.max(5, r * 0.24);
      ctx.lineCap = 'square';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.42, cy - r * 0.42); ctx.lineTo(cx + r * 0.42, cy + r * 0.42);
      ctx.moveTo(cx + r * 0.42, cy - r * 0.42); ctx.lineTo(cx - r * 0.42, cy + r * 0.42);
      ctx.stroke();
    }
  } else {
    pkDrawPickaxe(ctx, cx, cy, r * 1.5, key, 1, -0.45, 1, 1, false);
  }
}

// Пиксель-арт «колесо-портал» (как в оригинале): тёмно-синий барабан со стальной окантовкой,
// мхом по внешнему ободу, зелёными стрелками внутрь и красными шевронами сверху/снизу.
// Рисуем на маленьком offscreen-канвасе 84×84 и растягиваем без сглаживания — получается честный пиксель-арт.
function pkBuildWheelTex() {
  try {
    const S = 84, c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d'); if (!g) return null;
    g.imageSmoothingEnabled = false;
    const cx = S / 2, cy = S / 2, R = 39;
    const navy = '#1b2749', navyDark = '#131d3a', rim = '#2f3d68', rimLight = '#93a7c4', steel = '#3d4d7c';

    // Внешний обод: тёмная основа + светлая стальная кромка (сверху-слева ярче).
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fillStyle = rimLight; g.fill();
    g.beginPath(); g.arc(cx + 1.2, cy + 1.4, R - 1.6, 0, Math.PI * 2); g.fillStyle = rim; g.fill();
    // блик по верхней-левой дуге
    g.beginPath(); g.arc(cx, cy, R - 0.8, Math.PI * 0.78, Math.PI * 1.72); g.strokeStyle = '#c3d2e6'; g.lineWidth = 2.2; g.stroke();
    // затемнение нижней-правой дуги
    g.beginPath(); g.arc(cx, cy, R - 0.8, -0.38, Math.PI * 0.3); g.strokeStyle = '#1f2a4c'; g.lineWidth = 2.2; g.stroke();

    // Тёмно-синее тело барабана
    g.beginPath(); g.arc(cx, cy, R - 4, 0, Math.PI * 2); g.fillStyle = navy; g.fill();

    // 8 сегментов: радиальные перемычки и внутреннее кольцо
    const innerR = R * 0.56;
    g.strokeStyle = steel; g.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / 8) + Math.PI / 8;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (innerR + 2), cy + Math.sin(a) * (innerR + 2));
      g.lineTo(cx + Math.cos(a) * (R - 4.5), cy + Math.sin(a) * (R - 4.5));
      g.stroke();
    }
    g.beginPath(); g.arc(cx, cy, innerR, 0, Math.PI * 2); g.strokeStyle = steel; g.lineWidth = 3.4; g.stroke();
    g.beginPath(); g.arc(cx, cy, innerR + 1.7, Math.PI * 0.8, Math.PI * 1.7); g.strokeStyle = '#55679a'; g.lineWidth = 1; g.stroke();

    // Внутренний тёмный круг
    g.beginPath(); g.arc(cx, cy, innerR - 2, 0, Math.PI * 2); g.fillStyle = '#1e2c52'; g.fill();
    g.beginPath(); g.arc(cx + 1, cy + 1.5, innerR - 3, 0, Math.PI * 0.5); g.strokeStyle = navyDark; g.lineWidth = 2; g.stroke();

    // Мох на внешнем ободе: верх-лево, низ-право, немного сверху-справа
    const moss = (a0, a1, rOff, col, col2) => {
      for (let a = a0; a <= a1; a += 0.035) {
        const rr = R - 2.5 + Math.sin(a * 37) * 1.2 + rOff;
        const x = Math.round(cx + Math.cos(a) * rr), y = Math.round(cy + Math.sin(a) * rr);
        g.fillStyle = (Math.sin(a * 61) > 0.2) ? col2 : col;
        g.fillRect(x, y, 2, 2);
        if (Math.sin(a * 23) > 0.55) { g.fillStyle = col; g.fillRect(x, y + 2, 2, 2); }
      }
    };
    moss(Math.PI * 1.12, Math.PI * 1.62, 0, '#2f9a33', '#6fe04a');
    moss(Math.PI * 0.08, Math.PI * 0.42, 0, '#2f9a33', '#6fe04a');
    moss(Math.PI * 1.78, Math.PI * 1.92, 0, '#2f9a33', '#6fe04a');

    // Зелёные треугольники-стрелки внутрь (слева и справа)
    const tri = (sign) => {
      const x0 = cx + sign * (innerR - 7);
      const tipX = cx + sign * (innerR - 17);
      for (let i = 0; i < 10; i++) {
        const h = 9 - i; // высота уменьшается к острию
        for (let yy = -h; yy <= h; yy++) {
          if (Math.abs(yy) > h - 0.5) continue;
          const t = (yy + h) / (2 * h); // 0 верх .. 1 низ
          g.fillStyle = t < 0.35 ? '#8df07a' : (t < 0.7 ? '#3fc94a' : '#1f9a3a');
          g.fillRect(Math.round(x0 + (tipX - x0) * (i / 9)), cy + yy, 1, 1);
        }
      }
      // тёмная обводка основания
      g.fillStyle = '#136b2c';
      g.fillRect(Math.round(x0), cy - 9, 1, 19);
    };
    tri(-1); tri(1);

    // Красные шевроны сверху (∧) и снизу (∨)
    const chevron = (up) => {
      for (let i = -9; i <= 9; i++) {
        const yy = (9 - Math.abs(i)) * (up ? -1 : 1);
        const by = cy + yy + (up ? -innerR + 13 : innerR - 13);
        g.fillStyle = '#ff5a3c'; g.fillRect(Math.round(cx + i) - 1, Math.round(by) - 2, 3, 4);
        g.fillStyle = '#e01b1b'; g.fillRect(Math.round(cx + i) - 2, Math.round(by), 1, 2); g.fillRect(Math.round(cx + i) + 1, Math.round(by), 1, 2);
      }
    };
    chevron(true); chevron(false);

    return c;
  } catch (e) {
    console.error('pickaxe wheel tex:', e);
    return null;
  }
}

function pkDrawPortalWheel(ctx, cx, cy, radius) {
  if (cy < -radius - 20) return;
  if (!pkWheelTex) pkWheelTex = pkBuildWheelTex();
  const outerR = radius;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (pkWheelTex) {
    const sz = outerR * 2.08;
    ctx.drawImage(pkWheelTex, cx - sz / 2, cy - sz / 2, sz, sz);
  } else {
    ctx.beginPath(); ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = '#2f3d68'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, outerR * 0.82, 0, Math.PI * 2);
    ctx.fillStyle = '#1b2749'; ctx.fill();
  }

  // Полоса «серии пустых»: сколько сегментов накоплено до гарантированной кирки (0..7)
  const lit = Math.max(0, Math.min(7, pkPortalState.litSegments | 0));
  if (lit > 0) {
    const a0 = -Math.PI / 2 + 0.06;
    const a1 = -Math.PI / 2 + (Math.PI * 2 / 8) * lit - 0.06;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 0.79, a0, a1);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = outerR * 0.075;
    ctx.lineCap = 'butt';
    ctx.stroke();
  }

  // Внутри колеса крутится символ рулетки (кирка / крест). В покое (до первой игры) центр пустой, как в оригинале.
  const innerR = outerR * 0.56;
  if (pkPortalState.visible || pkPortalState.spinning) {
    const isGuaranteed8th = pkPortalState.litSegments >= 7;
    const symbols = isGuaranteed8th ? PK_REEL_SYMBOLS.filter(s => s.key !== 'empty') : PK_REEL_SYMBOLS;
    const n = symbols.length;
    const idx = pkPortalState.spinning
      ? (((Math.floor(pkPortalState.angle / (Math.PI * 2 / n)) % n) + n) % n)
      : Math.max(0, symbols.findIndex(s => s.key === pkPortalState.resultKey));

    const symKey = pkPortalState.spinning ? symbols[idx].key : pkPortalState.resultKey;
    pkDrawReelSymbol(ctx, cx, cy, innerR * 0.55, symKey);
  }
  ctx.restore();
}

/* ---------- Фон: яркий пиксель-арт пейзаж (небо, облака, горы, холмы, парящий остров) ---------- */
function pkBuildBgTile() {
  try {
    const W = 195, H = 280;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); if (!g) return null;
    g.imageSmoothingEnabled = false;

    // Небо: к низу светлеет; низ тайла растворяется обратно в верхний цвет (#4f93ea) — шов незаметен.
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#4f93ea');
    sky.addColorStop(0.5, '#63a7ef');
    sky.addColorStop(0.82, '#8cc6f6');
    sky.addColorStop(1, '#a6d6f9');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);

    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };

    // Блочные облака
    const cloud = (x, y, s) => {
      const b = (dx, dy, w, h, col) => R(x + dx * s, y + dy * s, w * s, h * s, col);
      b(1, 3, 22, 3, '#c3ddf9'); b(4, 5, 16, 2, '#b3d4f6');
      b(2, 2, 20, 3, '#ffffff'); b(5, 0, 8, 3, '#ffffff'); b(10, -2, 7, 3, '#ffffff'); b(15, 0, 6, 3, '#ffffff');
      b(3, 1, 18, 1, '#f3f9ff');
    };
    cloud(9, 24, 1.0);
    cloud(140, 16, 0.78);
    cloud(90, 60, 0.55);
    cloud(25, 88, 0.6);
    cloud(150, 112, 0.62);

    // Парящий остров с ёлками и свисающей лозой
    const pine = (tx, ty, tw, th) => {
      R(tx + Math.floor(tw / 2) - 1, ty + th - 3, 3, 4, '#6b4123');
      for (let r = 0; r < th - 3; r++) {
        const half = Math.min(Math.floor(tw / 2), 1 + Math.floor(r * (tw / 2) / Math.max(1, th - 4)));
        R(tx + Math.floor(tw / 2) - half, ty + r, half * 2 + 1, 1, (r % 5 < 2) ? '#3aa834' : '#2c8a2c');
      }
      R(tx + Math.floor(tw / 2) - 1, ty + 1, 2, 4, '#6fe04a');
    };
    const island = (x, y, w) => {
      for (let r = 0; r < 11; r++) {
        const rw = Math.max(2, w - r * 3.2), rx = x + (w - rw) / 2;
        R(rx, y + 4 + r, rw, 1, (r % 3 === 0) ? '#7a4a27' : '#8a5630');
        if (r > 2) R(rx + 2, y + 4 + r, 3, 1, '#66391c');
        if (r > 5) R(rx + rw - 5, y + 4 + r, 3, 1, '#66391c');
      }
      R(x, y, w, 4, '#4faa36'); R(x, y, w, 1.5, '#7ee055');
      R(x + 2, y + 4, 4, 1.5, '#3a8a2a'); R(x + w - 8, y + 4, 3, 1.5, '#3a8a2a');
      pine(x + 3, y - 15, 10, 18);
      pine(x + 14, y - 21, 12, 24);
      pine(x + 27, y - 13, 9, 16);
      // лоза справа
      R(x + w - 4, y + 2, 2, 13, '#3f9a35'); R(x + w - 4, y + 8, 1, 9, '#6fe04a');
    };
    island(24, 112, 46);

    const poly = (pts, col) => {
      g.fillStyle = col; g.beginPath();
      g.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
      g.closePath(); g.fill();
    };

    // Дальние горы (сине-бирюзовые) со снежными шапками
    const far = [[-10, 226], [8, 178], [24, 154], [36, 168], [54, 138], [72, 166], [92, 148], [112, 176], [134, 150], [152, 170], [170, 144], [188, 164], [205, 176], [205, 230], [-10, 230]];
    poly(far, '#7aa7cf');
    poly([[24, 154], [29, 161], [24, 164], [19, 160]], '#d7e8f7');
    poly([[54, 138], [61, 149], [54, 152], [48, 148]], '#e6f1fb');
    poly([[134, 150], [141, 160], [134, 163], [128, 158]], '#d7e8f7');
    poly([[170, 144], [177, 154], [170, 157], [164, 152]], '#e6f1fb');
    // Тени на дальних горах
    poly([[54, 138], [72, 166], [62, 180], [54, 152]], '#6b98c2');
    poly([[134, 150], [152, 170], [142, 182], [134, 163]], '#6b98c2');
    poly([[170, 144], [188, 164], [180, 178], [170, 157]], '#6b98c2');

    // Средние холмы (зелёные, мягкие)
    const mid = [[-10, 232], [-10, 204], [10, 196], [28, 190], [46, 196], [64, 206], [82, 198], [100, 186], [118, 192], [136, 204], [152, 196], [170, 186], [186, 192], [205, 186], [205, 236]];
    poly(mid.map(([x, y]) => [x, y - 2]), '#86d39c');
    poly(mid, '#5ab07c');
    // блики на средних холмах
    poly([[100, 186], [110, 190], [104, 200], [96, 194]], '#8fdcaa');
    poly([[28, 190], [40, 192], [34, 202], [24, 197]], '#8fdcaa');
    poly([[170, 186], [182, 190], [176, 200], [166, 194]], '#8fdcaa');

    // Ближние холмы (ярко-зелёные)
    const near = [[-10, 252], [-10, 226], [12, 216], [32, 208], [52, 214], [72, 224], [90, 218], [110, 206], [130, 210], [150, 222], [170, 214], [190, 206], [205, 208], [205, 262]];
    poly(near.map(([x, y]) => [x, y - 2]), '#8ee060');
    poly(near, '#4fae3f');
    // тёмные кусты и ёлочки на ближних холмах
    pine(6, 196, 9, 14);
    pine(118, 196, 10, 15);
    pine(180, 197, 9, 13);
    R(44, 212, 6, 3, '#3a8f30'); R(86, 216, 7, 3, '#3a8f30'); R(158, 213, 6, 3, '#3a8f30');

    // Растворяем низ тайла в цвете неба — бесшовная вертикальная склейка
    const fade = g.createLinearGradient(0, 226, 0, H);
    fade.addColorStop(0, 'rgba(79,147,234,0)');
    fade.addColorStop(0.5, 'rgba(79,147,234,0.62)');
    fade.addColorStop(1, 'rgba(79,147,234,1)');
    g.fillStyle = fade; g.fillRect(0, 226, W, H - 226);

    return c;
  } catch (e) {
    console.error('pickaxe bg tile:', e);
    return null;
  }
}

let pkSpinFinish = null;
let pkRoundSeq = 0;

function pkSpinSlot(callback, forcedLosses) {
  const curLosses = forcedLosses !== undefined && forcedLosses !== null
    ? (Number(forcedLosses) || 0)
    : (Number(pkConsecutiveLosses) || 0);
  const isGuaranteed8th = curLosses >= 7;
  const symbols = isGuaranteed8th ? PK_REEL_SYMBOLS.filter(s => s.key !== 'empty') : PK_REEL_SYMBOLS;
  const n = symbols.length;

  const tier = (pkCurrentRound && pkCurrentRound.slotResult && pkCurrentRound.slotResult.id) || 'empty';
  const resultKey = symbols.some(s => s.key === tier) ? tier : symbols[0].key;
  const resultIdx = symbols.findIndex(s => s.key === resultKey);

  pkPortalState.spinning = true;
  pkPortalState.visible = true;
  pkPortalState.litSegments = curLosses;
  const spinStart = performance.now();
  const spinDur = pkTurbo ? 550 : 1100;
  pkSlotRaf = 1;

  let finished = false;
  let fallbackTimer = 0;
  if (pkSpinFinish) { try { pkSpinFinish(); } catch (e) {} }
  const finish = () => {
    if (finished) return;
    finished = true;
    pkSlotRaf = 0;
    pkReelRaf = 0;
    clearTimeout(fallbackTimer);
    if (pkSpinFinish === finish) pkSpinFinish = null;
    try { callback(resultKey); } catch (e) { console.error('pickaxe spin callback:', e); }
  };
  pkSpinFinish = finish;
  const scheduleFinish = (delay) => { clearTimeout(fallbackTimer); fallbackTimer = setTimeout(finish, delay); };

  function tick(now) {
    if (finished) return;
    if (!pkSlotRaf) {
      pkPortalState.spinning = false;
      pkPortalState.resultKey = resultKey;
      finish();
      return;
    }
    const rawProgress = (now - spinStart) / spinDur;
    const progress = Math.max(0, Math.min(rawProgress, 1));
    const targetAngle = (resultIdx / n) * (Math.PI * 2);
    pkPortalState.angle = (Math.PI * 8 * (1 - Math.pow(progress, 0.6))) + targetAngle;

    if (progress < 1) {
      pkReelRaf = requestAnimationFrame(tick);
    } else {
      pkPortalState.spinning = false;
      pkPortalState.resultKey = resultKey;
      pkPortalState.litSegments = resultKey === 'empty' ? Math.min(7, curLosses + 1) : 0;
      pkSlotRaf = 0;
      pkReelRaf = 0;
      if (!pkSkip && soundOn) pkTone(resultKey === 'empty' ? 190 : 580, 0.16, 'triangle', 0.08);
      scheduleFinish(pkTurbo ? 300 : 650);
    }
  }
  try { pkReelRaf = requestAnimationFrame(tick); } catch (e) { scheduleFinish(spinDur + 400); }
  // Страховка: если requestAnimationFrame не сработал (фон, баг WebView), спин всё равно завершится.
  if (!fallbackTimer) scheduleFinish(spinDur + 2500);
}


/* ---------- Рендер игрового поля (небо, острова, стены, блоки, кирка) ---------- */
function pkBlockCenter(gx, gy) {
  return { x: (gx - (PK_GRID_W - 1) / 2) * PK_FP_BS, y: gy * PK_FP_BS };
}

// Вспышка/тряска/разрушение блоков от TNT. blast: [[x, y, blockCode, oreCode|0, win], ...]
function pkExplodeTNT(gx, gy, blast) {
  pkShakeX = 8;
  pkShakeY = 6;
  pkTntFlash = 1;
  pkTntShake = 1;
  if (!pkSkip && soundOn) pkTone(65, 0.35, 'sawtooth', 0.16, 0, 35);
  haptic('heavy');

  const c0 = pkBlockCenter(gx, gy);
  pkSpawnFloatText(c0.x, c0.y, 'TNT!', '#ef4444');
  pkPickaxe.hitScale = 1.18;

  let rawAdded = 0;
  const list = Array.isArray(blast) ? blast : [];
  for (const b of list) {
    if (!Array.isArray(b)) continue;
    const bxg = Number(b[0]), byg = Number(b[1]);
    const ore = PK_ORE_BY_CODE[b[3]] || null;
    const bType = ore || PK_BLOCK_BY_CODE[b[2]] || 'stone';
    const win = Number(b[4]) || 0;
    rawAdded += win;
    const cell = pkGrid[byg] && pkGrid[byg][bxg];
    if (cell) { cell.dead = true; cell.hp = 0; cell.hitFlash = 0; cell.hitShake = 0; }
    const bc = pkBlockCenter(bxg, byg);
    const col = PK_BLOCK_COLORS[bType] || '#f97316';
    if (bType === 'tnt') pkSpawnParticles(bc.x, bc.y, col, 6);
    else pkSpawnShards(bc.x, bc.y, col, 4, { spread: 1.35 });
    if (PK_VALUABLE_COLORS[bType]) pkSpawnValuableBurst(bc.x, bc.y, bType);
  }
  if (rawAdded > 0) pkAddRawWin(rawAdded);
}

function pkAddRawWin(rawWin) {
  if (!(rawWin > 0)) return 0;
  const prev = +(pkRawWinShown * pkWinScale).toFixed(2);
  pkRawWinShown += rawWin;
  const nowShown = +(pkRawWinShown * pkWinScale).toFixed(2);
  pkWinShown = nowShown;
  const bet = Number(pkEl('pkBet')?.value) || 0;
  const multEl = pkEl('pkMult');
  if (multEl) {
    multEl.innerHTML = withGoldStars(nowShown > 0
      ? '+' + formatStars(bet * nowShown) + ' ⭐ · x' + nowShown.toFixed(2)
      : 'x0.00');
  }
  return +(nowShown - prev).toFixed(2);
}

function pkClearCell(gx, gy) {
  const cell = pkGrid[gy] && pkGrid[gy][gx];
  if (cell) { cell.dead = true; cell.hp = 0; cell.hitFlash = 0; cell.hitShake = 0; }
  return cell;
}

let pkSimElapsed = 0;
let pkSimHoldUntil = 0;
let pkEventCursor = 0;

// Позиция кирки: линейная интерполяция между соседними pos-событиями (в мировых координатах)
function pkSamplePickaxePos(t) {
  const arr = pkPosEvents;
  if (!arr.length) return null;
  while (pkPosCursor < arr.length - 1 && arr[pkPosCursor + 1].t <= t) pkPosCursor++;
  const p0 = arr[pkPosCursor];
  const p1 = arr[pkPosCursor + 1];
  if (p1) {
    const span = p1.t - p0.t;
    if (span > 0) {
      const a = Math.max(0, Math.min(1, (t - p0.t) / span));
      return { x: p0.x + (p1.x - p0.x) * a, y: p0.y + (p1.y - p0.y) * a, angle: p0.angle + (p1.angle - p0.angle) * a };
    }
  }
  return { x: p0.x, y: p0.y, angle: p0.angle };
}

function pkStepPhysics(dt) {
  if (!pkTimelinePlaying) return;
  const now = performance.now();
  if (pkSimHoldUntil && now < pkSimHoldUntil) return;

  // 1:1 реальное время оригинала (69 тиков/с); турбо — ускоренное воспроизведение.
  const speedMult = pkTurbo ? 2 : 1;
  pkSimElapsed += dt * speedMult;
  const dtTick = 1 / PK_FP_FPS;
  const tl = pkTimeline;
  const BS = PK_FP_BS;
  const tierAt = (i) => PK_FP_TIERS[Math.max(0, Math.min(3, Number(i) | 0))] || pkPickaxe.tier;

  while (pkEventCursor < tl.length) {
    const ev = tl[pkEventCursor];
    if (!Array.isArray(ev)) { pkEventCursor++; continue; }
    const evT = (Number(ev[0]) || 0) * dtTick;
    if (evT > pkSimElapsed) break;
    pkEventCursor++;
    const type = ev[1];

    if (type === 0) continue; // позиция сэмплируется отдельно

    if (type === 9) { // spawn
      pkPickaxe.x = Number(ev[2]) || 0;
      pkPickaxe.y = Number(ev[3]) !== undefined ? Number(ev[3]) : -96;
      pkPickaxe.angle = Number(ev[4]) || 0;
      continue;
    }
    if (type === 1 || type === 2) { // удар / разрушение блока
      const gx = ev[2], gy = ev[3];
      const ore = PK_ORE_BY_CODE[ev[5]] || null;
      const bType = ore || PK_BLOCK_BY_CODE[ev[4]] || 'stone';
      const cell = pkGrid[gy] && pkGrid[gy][gx];
      pkPickaxe.hp = Number(ev[7]); pkPickaxe.maxHp = Number(ev[8]); pkPickaxe.tier = tierAt(ev[9]);
      const c = pkBlockCenter(gx, gy);
      const col = PK_BLOCK_COLORS[bType] || '#94a3b8';
      pkShakeX = (Math.random() - 0.5) * 4;
      pkShakeY = 3;
      pkPickaxe.hitScale = 1.18;
      if (type === 1) {
        if (cell) {
          cell.hp = Number(ev[6]) || 1;
          cell.hitFlash = 1; cell.hitShake = 1;
        }
        pkSpawnParticles(c.x, c.y, col, 4);
        if (!pkSkip && soundOn) pkTone(180 + (gy % 12) * 14, 0.04, 'square', 0.04);
      } else {
        if (cell) { cell.dead = true; cell.hp = 0; cell.hitFlash = 0; cell.hitShake = 0; }
        const shardCount = PERF.lite ? 6 : (7 + Math.floor(Math.random() * 5));
        pkSpawnShards(c.x, c.y, col, shardCount, { jitter: 12 });
        if (PK_VALUABLE_COLORS[bType]) pkSpawnValuableBurst(c.x, c.y, bType);
        const win = Number(ev[6]) || 0;
        if (win > 0) {
          const delta = pkAddRawWin(win);
          if (delta > 0) {
            pkSpawnFloatText(c.x, c.y, '+' + delta + 'x', PK_VALUABLE_COLORS[bType] ? (PK_VALUABLE_COLORS[bType].spark) : '#ffd700');
            if (!pkSkip && soundOn) pkTone(880, 0.08, 'triangle', 0.06);
          }
        } else if (!pkSkip && soundOn) {
          pkTone(150 + (gy % 10) * 12, 0.035, 'square', 0.03);
        }
      }
      continue;
    }
    if (type === 3) { // TNT
      pkPickaxe.hp = Number(ev[5]); pkPickaxe.maxHp = Number(ev[6]); pkPickaxe.tier = tierAt(ev[7]);
      pkExplodeTNT(ev[2], ev[3], ev[4]);
      continue;
    }
    if (type === 4) { // верстак — апгрейд кирки
      const gx = ev[2], gy = ev[3];
      pkPickaxe.tier = tierAt(ev[4]);
      pkPickaxe.hp = Number(ev[5]); pkPickaxe.maxHp = Number(ev[6]);
      const cell = pkClearCell(gx, gy);
      const c = pkBlockCenter(gx, gy);
      pkSpawnShards(c.x, c.y, '#b45309', 8, { jitter: 12 });
      pkSpawnFloatText(c.x, c.y, 'UPGRADE! ' + (PK_TIER_NAMES[pkPickaxe.tier] || ''), '#10F296');
      pkSpawnParticles(c.x, c.y, '#10F296', 14);
      pkPickaxe.hitScale = 1.18;
      if (!pkSkip && soundOn) pkTone(1047, 0.18, 'triangle', 0.08);
      haptic('heavy');
      continue;
    }
    if (type === 5) { // стрелка (растяжение)
      const gx = ev[2], gy = ev[3];
      pkPickaxe.scale = Number(ev[4]) || 1;
      pkClearCell(gx, gy);
      const c = pkBlockCenter(gx, gy);
      pkSpawnShards(c.x, c.y, '#38bdf8', 6, { jitter: 12 });
      pkSpawnFloatText(c.x, c.y, 'SIZE UP!', '#38bdf8');
      pkSpawnParticles(c.x, c.y, '#38bdf8', 10);
      pkPickaxe.hitScale = 1.18;
      if (!pkSkip && soundOn) pkTone(780, 0.12, 'sine', 0.07);
      haptic('medium');
      continue;
    }
    if (type === 6) { // конец растяжения
      pkPickaxe.scale = 1;
      continue;
    }
    if (type === 7) { // слизь — отскок
      const gx = ev[2], gy = ev[3];
      const c = pkBlockCenter(gx, gy);
      pkSpawnParticles(c.x, c.y, '#86efac', 6);
      if (!pkSkip && soundOn) pkTone(320, 0.08, 'sine', 0.05);
      continue;
    }
    if (type === 8) { // конец падения
      if (!pkEndFinishAt) pkEndFinishAt = now + 200;
      continue;
    }
  }

  // Позиция кирки: плавная интерполяция между pos-событиями
  const prevX = pkPickaxe.x;
  const prevY = pkPickaxe.y;
  const sample = pkSamplePickaxePos(pkSimElapsed);
  if (sample) {
    pkPickaxe.x = sample.x;
    pkPickaxe.y = sample.y;
    pkPickaxe.angle = sample.angle;
    const invDt = 1 / Math.max(dt, 0.001);
    const instVx = (pkPickaxe.x - prevX) * invDt * speedMult;
    const instVy = (pkPickaxe.y - prevY) * invDt * speedMult;
    const kV = Math.min(1, dt * 14);
    pkPickaxe.vx += (instVx - pkPickaxe.vx) * kV;
    pkPickaxe.vy += (instVy - pkPickaxe.vy) * kV;
  }

  pkPickaxe.hitScale += (1 - pkPickaxe.hitScale) * Math.min(1, dt * 15);

  // Шлейф из 3–4 полупрозрачных следов во время быстрого падения (мировые координаты)
  pkPickaxe.trailAccum += dt;
  if (Math.abs(pkPickaxe.vy) > 260 && pkPickaxe.trailAccum >= 0.016) {
    pkPickaxe.trailAccum = 0;
    pkPickaxe.trail.push({
      x: pkPickaxe.x,
      y: pkPickaxe.y,
      angle: pkPickaxe.angle,
      scale: pkPickaxe.scale * pkPickaxe.hitScale,
      life: 1
    });
    if (pkPickaxe.trail.length > 4) pkPickaxe.trail.shift();
  }

  // Завершение раунда: все события обработаны и прошла короткая пауза
  const allDone = pkEventCursor >= tl.length;
  if (allDone) {
    if (!pkEndFinishAt) pkEndFinishAt = now + 150;
    if (now >= pkEndFinishAt) pkFinishRound();
  }
}

function pkFinishRound() {
  if (!pkTimelinePlaying) return;
  pkTimelinePlaying = false;
  pkSkip = false;
  clearTimeout(window.pkEmptyFinishTimer);
  clearTimeout(window.pkRoundWatchdog);
  pkSpawnParticles(pkPickaxe.x, pkPickaxe.y, PK_TIER_COLORS[pkPickaxe.tier] || '#fff', 18);
  if (_pkOnRoundComplete) {
    const cb = _pkOnRoundComplete;
    _pkOnRoundComplete = null;
    cb();
  }
}

function pkEnsureLoop() {
  if (!pkCtx || !pkCanvas || !pkCanvas.isConnected) return;
  if (!pkAnimId) {
    try { pkAnimId = requestAnimationFrame(pkRender); } catch (e) { pkAnimId = 0; }
  }
}

function pkRender(now) {
  pkAnimId = 0;
  if (!pkCtx || !pkCanvas || !pkCanvas.isConnected) return;
  try {
    if (document.hidden) {
      pkLastFrameTime = now;
      return;
    }

    const rawDt = pkLastFrameTime ? (now - pkLastFrameTime) / 1000 : 0.016;
    pkLastFrameTime = now;
    const dt = Math.min(0.1, Math.max(0.001, rawDt));

    if (pkTimelinePlaying) {
      try {
        pkStepPhysics(dt);
      } catch (err) {
        console.error('pickaxe physics:', err);
        try { pkFinishRound(); } catch (e2) { console.error('pickaxe finish round:', e2); }
      }
    }

    const dpr = window.devicePixelRatio || 1;
    const w = pkCssW || (pkCanvas.width / dpr) || 390;
    const h = pkCssH || (pkCanvas.height / dpr) || 600;
    const BS = PK_FP_BS;
    const zoom = pkZoom || ((pkCellSize || 64) / BS);
    const bsPx = BS * zoom;

    // Камера (мировые координаты): следит за киркой, ограничена стенами шахты [-256..256]
    const halfW = (w / 2) / zoom;
    const maxCamX = Math.max(0, 256 - halfW);
    const camTX = Math.max(-maxCamX, Math.min(maxCamX, pkPickaxe.x || 0));
    // После раунда камера остаётся на месте остановки кирки; до первого раунда — над полем.
    const camTY = (pkTimelinePlaying || pkCurrentRound) ? (pkPickaxe.y || 0) : -96;
    const camK = 1 - Math.pow(1 - 0.16, dt * 60);
    if (pkCameraSnap) {
      pkCameraX = camTX; pkCameraY = camTY; pkCameraSnap = false;
    } else {
      pkCameraX += (camTX - pkCameraX) * camK;
      pkCameraY += (camTY - pkCameraY) * camK;
    }

    if (pkShakeX !== 0 || pkShakeY !== 0) {
      const shakeDecay = Math.pow(0.82, dt * 60);
      pkShakeX *= shakeDecay;
      pkShakeY *= shakeDecay;
      if (Math.abs(pkShakeX) < 0.2) pkShakeX = 0;
      if (Math.abs(pkShakeY) < 0.2) pkShakeY = 0;
    }

    if (pkTntFlash > 0) pkTntFlash = Math.max(0, pkTntFlash - dt / 0.18);
    if (pkTntShake > 0) pkTntShake = Math.max(0, pkTntShake - dt / 0.42);
    let softX = 0, softY = 0;
    if (pkTntShake > 0) {
      const amp = pkTntShake * pkTntShake * 9;
      const ts = now * 0.001;
      softX = (Math.sin(ts * 71) * 0.65 + Math.sin(ts * 113) * 0.35) * amp;
      softY = (Math.cos(ts * 83) * 0.65 + Math.sin(ts * 127) * 0.35) * amp;
    }
    pkDrawShakeX = pkShakeX + softX;
    pkDrawShakeY = pkShakeY + softY;

    const anchorPx = h * pkAnchorY;
    const sxOf = (wx) => w / 2 + (wx - pkCameraX) * zoom + pkDrawShakeX;
    const syOf = (wy) => anchorPx + (wy - pkCameraY) * zoom + pkDrawShakeY;

    const fieldTopY = syOf(-BS / 2); // верхняя кромка поля (линия поверхности)

    // Яркий пиксель-арт пейзаж на фоне (виден над землёй и во всех пробитых отверстиях).
    // Тайл 195×280 логических пикселей, бесшовно склеен по вертикали, движется с параллаксом.
    if (!pkBgTile) pkBgTile = pkBuildBgTile();
    if (pkBgTile) {
      const tileH = w * 280 / 195;
      const par = 0.25;
      let off = (-(pkCameraY + 96) * zoom * par) % tileH;
      if (off < 0) off += tileH;
      pkCtx.save();
      pkCtx.imageSmoothingEnabled = false;
      for (let ty = off - tileH; ty < h; ty += tileH) {
        pkCtx.drawImage(pkBgTile, 0, Math.floor(ty), w, Math.ceil(tileH) + 1);
      }
      pkCtx.restore();
    } else {
      pkCtx.fillStyle = '#4f93ea';
      pkCtx.fillRect(0, 0, w, h);
    }

    pkInitTextures();
    pkLoadSprites();
    if (!pkGrid || !pkGrid.length) pkGrid = pkCreatePreviewGrid();

    // Видимые строки мира
    const worldTop = pkCameraY - anchorPx / zoom;
    const worldBottom = pkCameraY + (h - anchorPx) / zoom;
    const startRow = Math.max(-2, Math.floor(worldTop / BS) - 1);
    const endRow = Math.min(PK_GRID_H, Math.ceil(worldBottom / BS) + 1);

    // Блоки
    for (let y = Math.max(0, startRow); y < Math.min(PK_GRID_H, endRow); y++) {
      const row = pkGrid[y];
      if (!row) continue;
      const by = syOf(y * BS - BS / 2);
      if (by + bsPx < 0 || by > h) continue;
      for (let x = 0; x < PK_GRID_W; x++) {
        const cell = row[x];
        if (!cell || cell.dead) continue;
        if (cell.hitFlash > 0) cell.hitFlash = Math.max(0, cell.hitFlash - dt / 0.12);
        if (cell.hitShake > 0) cell.hitShake = Math.max(0, cell.hitShake - dt / 0.12);
        const bx = sxOf((x - (PK_GRID_W - 1) / 2) * BS - BS / 2);
        if (bx + bsPx < 0 || bx > w) continue;
        pkDrawBlock(pkCtx, bx, by, bsPx, cell, y, x);
      }
    }

    // Неразрушимое дно шахты под последним рядом
    const floorY = syOf(PK_GRID_H * BS);
    if (floorY < h) {
      pkCtx.fillStyle = '#04070d';
      pkCtx.fillRect(0, floorY, w, h - floorY + 2);
    }

    // Затухание шлейфа кирки
    for (let i = pkPickaxe.trail.length - 1; i >= 0; i--) {
      const tr = pkPickaxe.trail[i];
      tr.life -= dt * 6.0;
      if (tr.life <= 0) pkPickaxe.trail.splice(i, 1);
    }

    if (pkPickaxe.hp > 0 && pkTimelinePlaying) {
      const trailLen = pkPickaxe.trail.length;
      for (let i = 0; i < trailLen; i++) {
        const tr = pkPickaxe.trail[i];
        const a = Math.max(0, tr.life) * (0.10 + 0.14 * ((i + 1) / (trailLen + 1)));
        pkDrawPickaxe(pkCtx, sxOf(tr.x), syOf(tr.y), bsPx, pkPickaxe.tier, tr.scale, tr.angle - Math.PI / 4, pkPickaxe.hp, pkPickaxe.maxHp, false, a);
      }
      pkDrawPickaxe(
        pkCtx,
        sxOf(pkPickaxe.x),
        syOf(pkPickaxe.y),
        bsPx,
        pkPickaxe.tier,
        pkPickaxe.scale * pkPickaxe.hitScale,
        pkPickaxe.angle - Math.PI / 4,
        pkPickaxe.hp,
        pkPickaxe.maxHp,
        true
      );
    }

    // Портал-рулетка парит над полем (большое колесо, как в оригинале; исчезает при спуске камеры).
    // Рисуем поверх кирки: на старте кирка «выходит» из колеса, а не перекрывает его.
    const portalY = syOf(-2.6 * BS);
    const portalR = bsPx * 1.65;
    pkDrawPortalWheel(pkCtx, sxOf(0), portalY, portalR);

    pkDrawParticles(pkCtx, dt);
    pkDrawFloatText(pkCtx, dt);

    if (pkTntFlash > 0) {
      pkCtx.fillStyle = 'rgba(255,255,255,' + (pkTntFlash * 0.25).toFixed(3) + ')';
      pkCtx.fillRect(0, 0, w, h);
    }
  } catch (err) {
    console.error('pickaxe render:', err);
  } finally {
    if (pkCtx && pkCanvas && pkCanvas.isConnected) {
      try { pkAnimId = requestAnimationFrame(pkRender); } catch (e) { pkAnimId = 0; }
    }
  }
}

function pkStartSimulation(onComplete) {
  _pkOnRoundComplete = onComplete;
  const rawTl = Array.isArray(pkCurrentRound?.timeline) ? pkCurrentRound.timeline : [];
  // Компактные события: [tick, type, ...]. Позиции (type 0) — для интерполяции кирки.
  pkTimeline = rawTl;
  pkPosEvents = [];
  for (let i = 0; i < rawTl.length; i++) {
    const ev = rawTl[i];
    if (Array.isArray(ev) && ev[1] === 0) {
      pkPosEvents.push({ t: (Number(ev[0]) || 0) / PK_FP_FPS, x: Number(ev[2]) || 0, y: Number(ev[3]) || 0, angle: Number(ev[4]) || 0 });
    }
  }
  pkPosCursor = 0;
  pkSimElapsed = 0;
  pkSimHoldUntil = performance.now() + 350; // кирка зависает в воздухе перед падением
  pkEventCursor = 0;
  pkEndFinishAt = 0;
  pkTimelinePlaying = true;
  pkRawWinShown = 0;
  pkWinShown = 0;
  pkSync();
  pkLastFrameTime = performance.now();

  pkPickaxe.x = 0;
  pkPickaxe.y = -(3 * PK_FP_BS);
  pkPickaxe.vx = 0;
  pkPickaxe.vy = 0;
  pkPickaxe.angle = 0;
  pkPickaxe.angularVel = 0;
  pkPickaxe.scale = 1;
  pkPickaxe.hitScale = 1;
  pkPickaxe.trail.length = 0;
  pkPickaxe.trailAccum = 0;
  pkTntFlash = 0;
  pkTntShake = 0;
  pkNearMissDone = false;
  pkCameraSnap = true;

  pkEnsureLoop();

  // Страховка от «пустого» раунда
  clearTimeout(window.pkEmptyFinishTimer);
  if (!pkTimeline.length) {
    window.pkEmptyFinishTimer = setTimeout(() => {
      if (pkTimelinePlaying) pkFinishRound();
    }, 80);
  }
}

/* ---------- Buy Bonus: покупка кирки (как в оригинале Falling Pickaxe) ---------- */
// Цены (множители ставки) совпадают с PICKAXE_BUY_MULT в worker.js и подобраны по Монте-Карло
// так, чтобы RTP покупки оставался ≈ 94% (см. комментарий в worker.js).
const PK_BUY_TIERS = [
  { key: 'wood',    name: 'Деревянная кирка', hp: 100, mult: 1.43 },
  { key: 'stone',   name: 'Каменная кирка',   hp: 150, mult: 2.55 },
  { key: 'iron',    name: 'Железная кирка',   hp: 200, mult: 3.83 },
  { key: 'diamond', name: 'Алмазная кирка',   hp: 400, mult: 4.72 }
];
const PK_BUY_ACCUSATIVE = { wood: 'Деревянную', stone: 'Каменную', iron: 'Железную', diamond: 'Алмазную' };
let pkBuyIndex = 0;

function pkBuyCfg(tier) {
  for (let i = 0; i < PK_BUY_TIERS.length; i++) if (PK_BUY_TIERS[i].key === tier) return PK_BUY_TIERS[i];
  return null;
}

function pkBuyCurrentBet() {
  const el = pkEl('pkBuyBet');
  const raw = el && el.value !== '' ? Number(el.value) : Number(pkEl('pkBet')?.value);
  return Math.min(150, Math.max(1, Math.floor(Number(raw) || 1)));
}

function pkPositionBuyTrack() {
  const track = pkEl('pkBuyTrack');
  const vp = track && track.parentElement;
  if (!track || !vp) return;
  const vw = vp.clientWidth || 360;
  const cardW = vw * 0.76, gap = 10;
  const x = vw * 0.12 - pkBuyIndex * (cardW + gap);
  track.style.transform = 'translateX(' + x.toFixed(1) + 'px)';
}

function pkRenderBuyModal() {
  const track = pkEl('pkBuyTrack');
  const dots = pkEl('pkBuyDots');
  if (!track) return;
  try { pkInitTextures(); } catch (e) {}
  const bet = pkBuyCurrentBet();
  const picks = PK_TEX.picks || {};
  track.innerHTML = '';
  if (dots) dots.innerHTML = '';
  PK_BUY_TIERS.forEach((t, i) => {
    const card = document.createElement('div');
    card.className = 'pk-buy-card' + (i === pkBuyIndex ? ' active' : '');
    card.dataset.pkBuyTier = t.key;

    const name = document.createElement('div');
    name.className = 'pk-buy-card-name';
    name.textContent = t.name;

    const desc = document.createElement('div');
    desc.className = 'pk-buy-card-desc';
    desc.textContent = 'Рулетка гарантированно выдаст ' + (PK_BUY_ACCUSATIVE[t.key] || '') + ' кирку (' + t.hp + ' HP).';

    const art = document.createElement('canvas');
    art.className = 'pk-buy-card-art';
    art.width = 128; art.height = 128;
    try {
      const g = art.getContext('2d');
      if (g) {
        g.imageSmoothingEnabled = false;
        g.clearRect(0, 0, 128, 128);
        const tex = picks[t.key];
        if (tex) g.drawImage(tex, 0, 0, 128, 128);
      }
    } catch (e) {}

    const act = document.createElement('button');
    act.type = 'button';
    act.className = 'pk-buy-activate';
    act.dataset.pkBuyActivate = t.key;
    act.textContent = 'АКТИВИРОВАТЬ';
    act.disabled = !!pkBusy;

    const price = document.createElement('div');
    price.className = 'pk-buy-card-price';
    const costTxt = formatStars(+(bet * t.mult).toFixed(2)) + ' ⭐';
    price.innerHTML = 'ставка будет <b>' + costTxt + '</b>';

    card.appendChild(name);
    card.appendChild(desc);
    card.appendChild(art);
    card.appendChild(act);
    card.appendChild(price);
    track.appendChild(card);

    if (dots) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'pk-buy-dot' + (i === pkBuyIndex ? ' active' : '');
      dot.dataset.pkBuyDot = String(i);
      dot.setAttribute('aria-label', 'Кирка ' + (i + 1));
      dots.appendChild(dot);
    }
  });
  pkPositionBuyTrack();
}

function pkBuySelect(idx) {
  const n = PK_BUY_TIERS.length;
  pkBuyIndex = (((Number(idx) || 0) % n) + n) % n;
  pkRenderBuyModal();
}

function pkOpenBuyModal() {
  if (pkBusy || pkFreeSpins > 0) return;
  const modal = pkEl('pkBuyModal');
  if (!modal) return;
  const mainBet = Math.min(150, Math.max(1, Math.floor(Number(pkEl('pkBet')?.value) || 1)));
  pkSetBet(mainBet);
  const bb = pkEl('pkBuyBet');
  if (bb) bb.value = String(mainBet);
  // Открываем на той кирке, что выпала в предыдущем раунде (иначе — Деревянная)
  const lastTier = pkBuyCfg(pkCurrentRound?.pickaxe?.tier) ? pkCurrentRound.pickaxe.tier : 'wood';
  pkBuyIndex = Math.max(0, PK_BUY_TIERS.findIndex(t => t.key === lastTier));
  modal.hidden = false;
  try { pkRenderBuyModal(); } catch (e) { console.error('pickaxe buy modal:', e); }
  try { requestAnimationFrame(() => pkPositionBuyTrack()); } catch (e) {}
  if (!window.__pkBuyResizeHooked) {
    window.__pkBuyResizeHooked = true;
    window.addEventListener('resize', () => {
      const m = pkEl('pkBuyModal');
      if (m && !m.hidden) pkPositionBuyTrack();
    });
  }
}

function pkCloseBuyModal() {
  const modal = pkEl('pkBuyModal');
  if (modal) modal.hidden = true;
}

function pkBuyActivate(tier) {
  const cfg = pkBuyCfg(tier);
  if (!cfg || pkBusy || pkFreeSpins > 0) return;
  const bet = pkBuyCurrentBet();
  const cost = +(bet * cfg.mult).toFixed(2);
  if ((Number(balance) || 0) < cost) {
    pkCloseBuyModal();
    try { if (typeof openCashierTab === 'function') openCashierTab('deposit'); } catch (e) {}
    showAppToast('Недостаточно звёзд');
    return;
  }
  pkCloseBuyModal();
  pkPlay('bonus_buy', cfg.key);
}

/* ---------- API и игра ---------- */
// Планирует следующий авто-спин кирки: бесплатные спины из серии (pkFreeSpins > 0)
// крутятся сами с паузой ~650 мс; когда они закончились — продолжает только pkAutoPlaying.
function pkScheduleNextSpin(delay) {
  clearTimeout(window.pkNextTimer);
  window.pkNextTimer = setTimeout(function pkAutoTick() {
    if (currentView !== 'pickaxe') return;
    if (pkBusy || !pkEl('pkBuyModal')?.hidden || document.getElementById('bonusBuyModal')?.classList.contains('open') || document.getElementById('bonusResultModal')?.classList.contains('open')) {
      window.pkNextTimer = setTimeout(pkAutoTick, 300);
      return;
    }
    if (pkFreeSpins > 0 || pkAutoPlaying) pkPlay();
  }, delay || 650);
}

// Завершение серии бонус-раунда кирки: когда все спины отыграны (pkFreeSpins === 0),
// показываем итоговое окно с суммой выигрыша и стоимостью бонуса.
function pkFinishBonusIfDone() {
  if (!pkBonusActive || pkFreeSpins > 0) return false;
  const total = Number(pkBonusTotalWin) || 0;
  const cost = Number(pkBonusCost) || 0;
  pkBonusActive = false;
  pkBonusTotalWin = 0;
  pkBonusCost = 0;
  openBonusResultModal({ game: 'pickaxe', win: total, cost: cost, bet: cost > 0 ? cost / 15 : 0 });
  return true;
}

async function pkPlay(forcedMode, buyTier) {
  if (pkBusy) return;
  clearTimeout(window.pkNextTimer);
  pkSetBet(pkEl('pkBet').value);
  const bet = Number(pkEl('pkBet').value);
  const balanceNum = Number(balance) || 0;
  // Buy Bonus: покупка конкретной кирки (wood/stone/iron/diamond). Старый режим с 15× и 4 спинами удалён.
  const buyCfg = forcedMode === 'bonus_buy' ? pkBuyCfg(buyTier) : null;
  const isBuy = !!buyCfg;
  const mode = pkFreeSpins > 0 ? 'freespin' : (isBuy ? 'bonus_buy' : 'normal');
  const cost = mode === 'freespin' ? 0 : (isBuy ? +(bet * buyCfg.mult).toFixed(2) : bet);
  if (cost > 0 && balanceNum < cost) {
    showAppToast('Недостаточно звёзд');
    pkAutoPlaying = false;
    pkSync();
    return;
  }
  // Без рабочего canvas игра не должна «молча» уходить в чёрный экран и блокировку.
  if ((!pkCanvas || !pkCtx) && pkEl('pickaxeView')) {
    try { pkInitCanvas(); } catch (e) {}
  }
  if (!pkEnsureCtx() || !pkResizeCanvas()) {
    pkAutoPlaying = false;
    showAppToast('Не удалось запустить графику. Перезайдите во вкладку «Кирка».');
    pkSync();
    return;
  }
  // Номер раунда: после выхода с экрана/сброса старые await-ответы больше не могут
  // менять состояние игры (и не могут оставить её в вечной загрузке).
  const seq = ++pkRoundSeq;
  pkBusy = true;
  pickaxeBusy = true;
  // Watchdog: крайняя страховка, если что-то всё же пошло не так.
  clearTimeout(window.pkRoundWatchdog);
  window.pkRoundWatchdog = setTimeout(() => {
    if (!pkBusy || seq !== pkRoundSeq) return;
    pkRoundSeq++;
    pkBusy = false;
    pickaxeBusy = false;
    pkTimelinePlaying = false;
    pkSlotRaf = 0;
    pkAutoPlaying = false;
    if (pkSpinFinish) { try { pkSpinFinish(); } catch (e) {} }
    pkEnsureLoop();
    pkSync();
    showAppToast('Раунд прерван, попробуйте ещё раз');
  }, 150000);
  pkSkip = false;
  pkTimelinePlaying = false;
  pkSlotRaf = 0;
  pkShakeX = 0; pkShakeY = 0;
  pkNearMissDone = false;
  const pwEl = pkEl('pkWin'), prwEl = pkEl('pkRunWin');
  if (pwEl) pwEl.textContent = '';
  if (prwEl) prwEl.textContent = '';
  pkSync();

  if (cost > 0) updateBalanceUI(balanceNum - cost, true);

  try {
    const playBody = { bet, mode };
    if (mode === 'bonus_buy' && buyCfg) playBody.tier = buyCfg.key;
    const res = await api('/api/pickaxe/play', playBody);
    if (seq !== pkRoundSeq) return;
    if (!res?.ok) {
      if (pkAutoPlaying) {
        pkAutoPlaying = false;
        const ab = pkEl('pkAutoBtn');
        if (ab) ab.setAttribute('aria-pressed', 'false');
      }
      updateBalanceUI(balanceNum, true);
      showAppToast(res?.error || 'Не удалось сыграть');
      if (mode === 'bonus_buy') { pkBonusActive = false; pkBonusTotalWin = 0; pkBonusCost = 0; }
      pkBusy = false;
      pickaxeBusy = false;
      clearTimeout(window.pkRoundWatchdog);
      pkSync();
      return;
    }

    const prevConsecutiveLosses = Number(pkConsecutiveLosses) || 0;
    if (res.pickaxeConsecutiveLosses !== undefined) {
      pkConsecutiveLosses = Number(res.pickaxeConsecutiveLosses) || 0;
    }
    if (res.pickaxeFreeSpins !== undefined) {
      pkFreeSpins = Number(res.pickaxeFreeSpins) || 0;
    }
    if (res.pickaxeFreeBet !== undefined) {
      pkFreeBet = Number(res.pickaxeFreeBet) || 0;
    }

    const data = res.result;
    pkCurrentRound = data;

    pkGrid = data.field ? pkBuildFieldGrid(data.field) : [];
    pkWinScale = (data.pickaxe && Number(data.pickaxe.rawWin) > 0) ? (Number(data.totalMultiplier) || 0) / Number(data.pickaxe.rawWin) : 0;
    pkRawWinShown = 0;

    pkPickaxe.tier = data.pickaxe.tier;
    pkPickaxe.hp = data.pickaxe.startHp;
    pkPickaxe.maxHp = data.pickaxe.startHp;
    pkCameraY = 0;
    pkTargetCameraY = 0;
    pkWinShown = 0;

    const multEl = pkEl('pkMult');
    if (multEl) multEl.textContent = 'x0.00';


    pkSpinResult = { tier: data.pickaxe.tier, hp: data.pickaxe.startHp };
    pkSlotRaf = 1;
    pkResizeCanvas();

    await new Promise(resolve => pkSpinSlot((tier) => {
      pkSpinResult.tier = tier;
      pkSlotRaf = 0;
      resolve();
    }, prevConsecutiveLosses));
    if (seq !== pkRoundSeq) return;

    // Решение «пусто / не пусто» берём из ответа сервера, а не из визуального
    // колеса: при гарантии 8-го спина клиент мог нарисовать кирку, а сервер вернуть empty.
    const serverMiss = data?.slotResult?.isMiss === true || data?.slotResult?.id === 'empty';
    if (serverMiss) {
      pkBusy = false;
      pickaxeBusy = false;
      clearTimeout(window.pkRoundWatchdog);
      pkSlotRaf = 0;
      applyServerBalance(Number(res.balance) || 0, true);
      if (multEl) multEl.textContent = 'Пусто';
      if (pkFreeSpins <= 0 && pkAutoPlaying && (Number(balance) || 0) < bet) {
        pkAutoPlaying = false;
      }
      pkSync();
      updateDailyQuestUI();
      updateWithdrawWagerBox();
      // Пустой спин в бонус-серии добавляет 0 и может быть последним — проверяем завершение
      if (pkBonusActive) {
        pkBonusTotalWin += 0;
        pkFinishBonusIfDone();
      }
      if ((pkFreeSpins > 0 || pkAutoPlaying) && currentView === 'pickaxe') pkScheduleNextSpin(650);
      return;
    }

    pkStartSimulation(() => {
      if (seq !== pkRoundSeq) return;
      pkBusy = false;
      pickaxeBusy = false;
      clearTimeout(window.pkRoundWatchdog);
      pkSlotRaf = 0;

            const win = Number(data.totalWin) || 0;
      const finalMult = Number(data.totalMultiplier) || 0;
      const newBal = Number(res.balance) || 0;
      applyServerBalance(newBal, true);
      if (pkFreeSpins <= 0 && pkAutoPlaying && newBal < bet) {
        pkAutoPlaying = false;
      }


      if (win > 0) {
        sfxWin();
        hapticNotify('success');
        if (multEl) multEl.innerHTML = withGoldStars(`+${formatStars(win)} ⭐ · x${finalMult.toFixed(2)}`);
      } else {
        // Если серия бонуса заканчивается с общим плюсом — не играем звук проигрыша,
        // его сменит победный звук итогового окна
        const bonusEndsWithWin = pkBonusActive && pkFreeSpins <= 0 && (pkBonusTotalWin + win) > 0;
        if (!bonusEndsWithWin) sfxLoss();
        if (multEl) multEl.textContent = 'Пусто';
      }

      pkSync();
      updateDailyQuestUI();
      updateWithdrawWagerBox();

      // Копим выигрыш бонус-серии; если это был последний спин — показываем итоговое окно
      if (pkBonusActive) {
        pkBonusTotalWin += win;
        pkFinishBonusIfDone();
      }

      // Автопродолжение серии: бесплатные спины после бонус-раунда идут сами (пауза ~650 мс),
      // а когда pkFreeSpins === 0 — серия останавливается, если не включена обычная автоигра.
      if ((pkFreeSpins > 0 || pkAutoPlaying) && currentView === 'pickaxe') pkScheduleNextSpin(650);
    });
  } catch (e) {
    console.error('pickaxe:', e);
    if (seq !== pkRoundSeq) return;
    updateBalanceUI(balanceNum, true);
    showAppToast('Ошибка сети, попробуйте ещё раз');
    if (mode === 'bonus_buy') { pkBonusActive = false; pkBonusTotalWin = 0; pkBonusCost = 0; }
    pkBusy = false;
    pickaxeBusy = false;
    pkTimelinePlaying = false;
    pkSlotRaf = 0;
    clearTimeout(window.pkRoundWatchdog);
    clearTimeout(window.pkEmptyFinishTimer);
    pkEnsureLoop();
    pkSync();
  }
}

function pkSetBet(v) {
  const el = pkEl('pkBet');
  if (!el) return;
  el.value = Math.min(150, Math.max(1, Math.floor(Number(v) || 1)));
}

function pkSync() {
  const bet = Number(pkEl('pkBet')?.value) || 10;
  const balanceNum = Number(balance) || 0;
  const busy = pkBusy;
  const controlsLocked = busy || pkFreeSpins > 0;
  const playBtn = pkEl('pkPlay');
  if (playBtn) {
    playBtn.disabled = busy;
    playBtn.innerHTML = withGoldStars(busy
      ? 'КИРКА ПАДАЕТ…'
      : (pkFreeSpins > 0 ? `БЕСПЛАТНЫЙ СПИН (${pkFreeSpins})` : `ИГРАТЬ · ${formatStars(bet)} ⭐`));
  }
  const buyBtn = pkEl('pkBuyBtn');
  if (buyBtn) {
    buyBtn.disabled = busy || pkFreeSpins > 0;
    buyBtn.title = 'Купить бонус · кирка на выбор';
  }
  const skipBtn = pkEl('pkSkip');
  if (skipBtn) { skipBtn.hidden = !(busy && pkTimelinePlaying); skipBtn.disabled = !(busy && pkTimelinePlaying); }
  const viewEl = pkEl('pickaxeView');
  const wasBusy = viewEl ? viewEl.classList.contains('is-busy') : false;
  if (viewEl) viewEl.classList.toggle('is-busy', busy);
  if (viewEl && wasBusy !== busy) {
    requestAnimationFrame(() => pkResizeCanvas());
  }
  const autoBtn = pkEl('pkAutoBtn');
  if (autoBtn) {
    autoBtn.setAttribute('aria-pressed', pkAutoPlaying ? 'true' : 'false');
    autoBtn.textContent = pkAutoPlaying ? 'Стоп' : 'Авто';
    autoBtn.disabled = controlsLocked;
  }
  const soundBtn = pkEl('pkSoundBtn');
  if (soundBtn) soundBtn.classList.toggle('off', !soundOn);
  const betInput = pkEl('pkBet');
  if (betInput) betInput.disabled = controlsLocked;
  viewEl?.querySelectorAll('.pk-bet button, .pk-chips button').forEach(b => { b.disabled = controlsLocked; });
}

function initPickaxe() {
  // Всегда гасим старый цикл анимации до повторной инициализации,
  // иначе при возврате на вкладку могут крутиться два цикла или зависнуть canvas.
  if (pkAnimId) { cancelAnimationFrame(pkAnimId); pkAnimId = 0; }
  pkLastFrameTime = 0;

  // Инициализация canvas не должна мешать привязке кнопок: даже если графика
  // недоступна, нажатие «Играть» обязано дать внятный ответ, а не «ничего».
  try { pkInitCanvas(); } catch (e) { console.error('pickaxe init canvas:', e); }
  try { pkResizeCanvas(); } catch (e) { console.error('pickaxe init resize:', e); }
  try { pkSync(); } catch (e) { console.error('pickaxe init sync:', e); }

  pkSlotRaf = 0;
  pkTimelinePlaying = false;
  pkSkip = false;

  const pickaxeViewEl = pkEl('pickaxeView');
  if (!pickaxeViewEl) return;

  if (!_pickaxeClickHandler) {
    _pickaxeClickHandler = (e) => {
      const b = e.target.closest('button');
      if (!b) return;

      if (b.id === 'pkSkip' && pkTimelinePlaying) { pkSkip = true; pkFinishRound(); return; }

      const v = Number(pkEl('pkBet').value) || 10;
      // --- Buy Bonus: выбор кирки, стрелки, точки, ставка, активация ---
      if (b.id === 'pkBuyClose') { pkCloseBuyModal(); return; }
      if (b.id === 'pkBuyPrev') { pkBuySelect(pkBuyIndex - 1); return; }
      if (b.id === 'pkBuyNext') { pkBuySelect(pkBuyIndex + 1); return; }
      if (b.dataset.pkBuyDot !== undefined) { pkBuySelect(Number(b.dataset.pkBuyDot)); return; }
      if (b.dataset.pkBuyActivate) { pkBuyActivate(b.dataset.pkBuyActivate); return; }
      if (b.dataset.pkBuyOp) {
        const cur = pkBuyCurrentBet();
        const step = cur < 10 ? 1 : (cur < 50 ? 5 : 10);
        const next = Math.min(150, Math.max(1, b.dataset.pkBuyOp === 'plus' ? cur + step : cur - step));
        const bb = pkEl('pkBuyBet'); if (bb) bb.value = String(next);
        pkSetBet(next);
        pkRenderBuyModal();
        return;
      }
      if (b.dataset.bet) pkSetBet(b.dataset.bet === 'max' ? Math.min(150, Math.max(1, Math.floor(balance))) : b.dataset.bet);
      if (b.dataset.op) pkSetBet({ minus: v - 5, plus: v + 5, half: v / 2, dbl: v * 2 }[b.dataset.op]);
      if (b.id === 'pkRulesBtn') {
        const rules = pkEl('pkRules');
        if (rules) {
          rules.hidden = !rules.hidden;
          if (!rules.hidden) {
            const body = rules.querySelector('.pk-rules-body'); if (body) body.scrollTop = 0;
            try { localStorage.setItem('pk_rules_seen', '1'); } catch (e) {}
          }
        }
      }
      if (b.id === 'pkRulesClose') { const r = pkEl('pkRules'); if (r) r.hidden = true; try { localStorage.setItem('pk_rules_seen', '1'); } catch (e) {} }
      if (b.id === 'pkBuyBtn' && !pkBusy && pkFreeSpins <= 0) pkOpenBuyModal();
      if (b.id === 'pkSoundBtn') { soundOn = !soundOn; saveSetting('soundOn', soundOn); }
      if (b.id === 'pkTurbo') { pkTurbo = !pkTurbo; b.setAttribute('aria-pressed', pkTurbo); }
      if (b.id === 'pkAutoBtn') { pkAutoPlaying = !pkAutoPlaying; b.setAttribute('aria-pressed', pkAutoPlaying); if (pkAutoPlaying && !pkBusy) pkPlay(); else if (!pkAutoPlaying) clearTimeout(window.pkNextTimer); }
      if (b.id === 'pkPlay') pkPlay();
      pkSync();
    };
  }

  pickaxeViewEl.removeEventListener('click', _pickaxeClickHandler);
  pickaxeViewEl.addEventListener('click', _pickaxeClickHandler);

   pkEl('pkBet')?.removeEventListener('change', _pkBetChangeHandler);
  pkEl('pkBuyBet')?.removeEventListener('change', _pkBetChangeHandler);
  if (!_pkBetChangeHandler) {
    _pkBetChangeHandler = e => {
      if (e.target && e.target.id === 'pkBuyBet') {
        const v = Math.min(150, Math.max(1, Math.floor(Number(e.target.value) || 1)));
        e.target.value = String(v);
        pkSetBet(v);
        const bm = pkEl('pkBuyModal');
        if (bm && !bm.hidden) { try { pkRenderBuyModal(); } catch (err) {} }
        pkSync();
        return;
      }
      pkSetBet(e.target.value); pkSync();
    };
  }
  pkEl('pkBet')?.addEventListener('change', _pkBetChangeHandler);
  pkEl('pkBuyBet')?.addEventListener('change', _pkBetChangeHandler);

  pkEnsureLoop();
  // При возврате в мини-апп из фона цикл и размер canvas гарантированно восстанавливаются.
  if (!window.__pkVisibilityHooked) {
    window.__pkVisibilityHooked = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || currentView !== 'pickaxe') return;
      try {
        if (pkEnsureCtx()) {
          pkResizeCanvas();
          pkEnsureLoop();
        }
      } catch (e) { console.error('pickaxe visibility:', e); }
    });
  }
}

function pkDestroyPickaxe() {
  // Инвалидируем незавершённые await-ветки прошлого раунда.
  pkRoundSeq++;
  pkTimelinePlaying = false;
  pkSlotRaf = 0;
  pkBusy = false;
  pickaxeBusy = false;
  if (pkSpinFinish) { try { pkSpinFinish(); } catch (e) {} }
  if (pkAnimId) { cancelAnimationFrame(pkAnimId); pkAnimId = 0; }
  pkLastFrameTime = 0;
  if (pkReelRaf) { cancelAnimationFrame(pkReelRaf); pkReelRaf = 0; }
  if (pkTimelineRaf) { cancelAnimationFrame(pkTimelineRaf); pkTimelineRaf = 0; }
  clearTimeout(window.pkNextTimer);
  window.pkNextTimer = null;
  clearTimeout(window.pkRoundWatchdog);
  clearTimeout(window.pkEmptyFinishTimer);
  pkAutoPlaying = false;
  pkParticles = [];
  pkFloatTexts = [];
  pkGrid = [];
  pkTimeline = [];
  pkPosEvents = [];
  pkEventCursor = 0;
  pkPosCursor = 0;
  pkEndFinishAt = 0;
  pkCurrentRound = null;
  pkPortalState.visible = false;
  if (pkPickaxe) { pkPickaxe.x = 0; pkPickaxe.y = -96; pkPickaxe.trail = []; }
  pkCameraSnap = true;
  if (pkPickaxe) pkPickaxe.trail = [];
  if (pkPortalState) pkPortalState.spinning = false;
  pkTntFlash = 0;
  if (pkReelOverlay) { pkReelOverlay.style.display = 'none'; pkReelOverlay.style.opacity = '1'; }
  const pickaxeViewEl = pkEl('pickaxeView');
  if (pickaxeViewEl && _pickaxeClickHandler) {
    pickaxeViewEl.removeEventListener('click', _pickaxeClickHandler);
  }
  if (_pkResizeListener) {
    window.removeEventListener('resize', _pkResizeListener);
    _pkResizeListener = null;
  }
  const pkBetEl = pkEl('pkBet');
  if (pkBetEl && _pkBetChangeHandler) {
    pkBetEl.removeEventListener('change', _pkBetChangeHandler);
  }
}

/* ============================================================ */


async function loadAdminAccess() {
    if (!isAdminUser) return;
    try {
        const res = await api('/api/auth');
        if (!res || res.ok === false) return;
        const navLocks = res.navLocks || { cashier: false, home: false, bonuses: false, profile: false };
        const sectionMap = {
            cashier: { label: 'Касса', icon: '💰' },
            home: { label: 'Главная', icon: '🏠' },
            bonuses: { label: 'Бонусы', icon: '🎁' },
            profile: { label: 'Профиль', icon: '👤' }
        };
        Object.entries(sectionMap).forEach(([key, info]) => {
            const row = document.querySelector(`.access-row[data-section="${key}"]`);
            if (!row) return;
            const btn = row.querySelector('.access-toggle');
            const locked = navLocks[key] === true;
            btn.textContent = locked ? 'Закрыт' : 'Открыт';
            btn.style.background = '';
            btn.style.color = '';
            btn.style.borderColor = '';
            btn.dataset.locked = locked ? 'true' : 'false';
            btn.setAttribute('aria-pressed', locked ? 'false' : 'true');
        });
    } catch (e) {}
}
async function toggleAdminAccess(section) {
    if (!isAdminUser) return;
    const row = document.querySelector(`.access-row[data-section="${section}"]`);
    if (!row) return;
    const btn = row.querySelector('.access-toggle');
    const currentlyLocked = btn.dataset.locked === 'true';
    const newLocks = { cashier: false, home: false, bonuses: false, profile: false };
    document.querySelectorAll('.access-row').forEach(r => {
        const b = r.querySelector('.access-toggle');
        const sec = r.dataset.section;
        newLocks[sec] = (sec === section) ? !currentlyLocked : (b.dataset.locked === 'true');
    });
    try {
        const res = await api('/api/admin/nav-locks', { navLocks: newLocks });
        if (res && res.ok) {
            showBanner(`${currentlyLocked ? 'Открыт' : 'Закрыт'} доступ к разделу`, 'win');
            loadAdminAccess();
        } else {
            showBanner(res?.error || 'Ошибка обновления', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка соединения', 'lose');
    }
}
document.querySelectorAll('.access-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
        const row = btn.closest('.access-row');
        if (row) toggleAdminAccess(row.dataset.section);
    });
});

/* ============================================================
   TOWER / БАШНЯ (клиент) — механика Tower Dash
   Строительство башни блоками, 3 сложности, Buy Bonus, автоигра
   ============================================================ */
const TW_MIN_BET = 1;
const TW_MAX_BET = 150;
const TW_MAX_WIN = 15000;
const TW_RTP = 0.94; // запасной расчёт таблиц, если сервер не прислал множители
const TW_DIFFS = {
    EASY:   { label: 'Лёгкая',  N: 40, p: 0.925 },
    MEDIUM: { label: 'Средняя', N: 38, p: 0.82 },
    HARD:   { label: 'Сложная', N: 35, p: 0.76 }
};
const TW_BONUS = {
    threeLives:    { priceMult: 50,  name: 'Touch the skies!',  icon: '☁️' },
    buildYourCity: { priceMult: 100, name: 'Build your city!', icon: '🏙️' }
};
function twFallbackTable(key) {
    const d = TW_DIFFS[key] || TW_DIFFS.MEDIUM;
    const list = [];
    for (let i = 1; i <= d.N; i++) {
        list.push(Math.max(1.01, Math.floor((TW_RTP / Math.pow(d.p, i)) * 100) / 100));
    }
    return list;
}
// Архитектура башни: 3 спрайта вместо 40 разных картинок.
// 1-й этаж — фундамент, средние — типовые этажи, последний — крыша.
const TW_SPRITES = {
    base: 'images/tower_base.webp',
    middle: 'images/tower_middle.webp',
    roof: 'images/tower_roof.webp'
};
const TW_PEND_AMP = 0.22;        // амплитуда раскачки маятника, рад (~12.6°)
const TW_PEND_PERIOD = 1900;     // период полного качания, мс
const TW_GRAVITY = 5200;         // «вес» блока, px/с²
let twLastBet = 0;

const tw = {
    ready: false,
    gameId: '',
    active: false,
    busy: false,
    step: 0,
    bet: 10,
    difficulty: 'MEDIUM',
    multipliers: twFallbackTable('MEDIUM'),
    winPreview: 0,
    pendingAuth: null,
    hasPendingAuth: false,
    bonusPlaying: false,
    bonusToken: 0,
    auto: { on: false, cashStep: 3, roundsLeft: 0, total: 0 }
};

function twEl(id) { return document.getElementById(id); }
function twWait(ms) { return new Promise(resolve => setTimeout(resolve, Math.max(0, ms))); }
function twFmtMult(m) {
    const n = Number(m);
    if (!Number.isFinite(n) || n <= 0) return 'x0.00';
    if (n >= 1000) return 'x' + Math.round(n);
    return 'x' + n.toFixed(2);
}
function twClampBet(v) {
    let n = Math.floor(Number(v));
    if (!Number.isFinite(n)) n = tw.bet || 10;
    return Math.max(TW_MIN_BET, Math.min(TW_MAX_BET, n));
}
function twParseList(raw, difficultyKey) {
    const arr = Array.isArray(raw) ? raw.map(Number).filter(n => Number.isFinite(n) && n > 0) : [];
    return arr.length ? arr : twFallbackTable(difficultyKey || tw.difficulty);
}
function twMultList() {
    const arr = Array.isArray(tw.multipliers)
        ? tw.multipliers.map(Number).filter(n => Number.isFinite(n) && n > 0)
        : [];
    return arr.length ? arr : twFallbackTable(tw.difficulty);
}
function twTotalFloors() {
    return Math.max(1, twMultList().length);
}
function twCurrentMult() {
    const list = twMultList();
    if (tw.step <= 0) return 1;
    return Number(list[Math.min(tw.step, list.length) - 1]) || 1;
}
function twWinPreview() {
    if (tw.step <= 0) return 0;
    return Math.min((Number(tw.bet) || 0) * twCurrentMult(), TW_MAX_WIN);
}
function twSetStatus(text) {
    const el = twEl('twStatus');
    if (el) el.textContent = text;
}
function twSyncBalance() {
    const el = twEl('twBalance');
    if (el) el.textContent = formatStars(balance);
}
function twClearAnimations(el) {
    if (!el) return;
    try { if (typeof el.getAnimations === 'function') el.getAnimations().forEach(a => a.cancel()); } catch (e) {}
}
function twBurstAt(el) {
    if (!el) return;
    try {
        if (typeof SGFx !== 'undefined' && SGFx.burstAt) {
            SGFx.burstAt(el, {
                count: 28,
                spread: 118,
                colors: ['#ffe066', '#fff3b0', '#ffb020', '#7dffc0', '#ffffff'],
                shape: 'star',
                gravity: 360,
                lift: 40,
                duration: 820,
                ring: { from: 18, to: 142, duration: 600, color: '#ffe066' }
            });
        }
    } catch (e) {}
}

/* ---------- Спрайты этажей ---------- */
// Какой спрайт нужен для этажа step (1..total): base -> middle -> roof.
function twSpriteForStep(step, total) {
    const n = Math.max(1, Math.floor(Number(step) || 1));
    const last = Math.max(2, Math.floor(Number(total) || twTotalFloors()));
    if (n <= 1) return TW_SPRITES.base;
    if (n >= last) return TW_SPRITES.roof;
    return TW_SPRITES.middle;
}
// Подставляет нужную картинку в .tw-block и запоминает её в data-атрибутах.
function twSetSprite(blockEl, step, total) {
    if (!blockEl) return;
    const src = twSpriteForStep(step, total);
    blockEl.dataset.sprite = src;
    const floor = blockEl.closest ? blockEl.closest('.tw-floor') : null;
    if (floor) floor.dataset.sprite = src;
    let img = blockEl.querySelector('.tw-block-sprite');
    if (!img) {
        img = document.createElement('img');
        img.className = 'tw-block-sprite';
        img.alt = '';
        img.draggable = false;
        blockEl.insertBefore(img, blockEl.firstChild);
    }
    if (img.dataset.src !== src) {
        img.dataset.src = src;
        img.onerror = () => blockEl.classList.add('no-sprite');
        img.onload = () => blockEl.classList.remove('no-sprite');
        img.src = src;
    }
}
// Блок на крюке всегда выглядит как следующий этаж башни.
function twSyncHangingBlock() {
    const block = twEl('twBlock');
    if (!block) return;
    const total = twTotalFloors();
    const nextStep = Math.min(total, Math.max(0, tw.step) + 1);
    twSetSprite(block, nextStep, total);
}

/* ---------- Шкала прогресса ---------- */
function twRenderProgress() {
    const nodes = twEl('twProgressNodes');
    const prog = twEl('twProgress');
    const list = twMultList();
    const len = list.length;
    const dense = len > 12;
    if (prog) prog.classList.toggle('dense', dense);
    if (nodes) {
        nodes.innerHTML = list.map((m, i) => {
            const n = i + 1;
            let cls = '';
            if (n <= tw.step) cls += ' passed';
            if ((tw.active || tw.bonusPlaying) && n === tw.step) cls += ' current';
            else if ((tw.active || tw.bonusPlaying) && n === tw.step + 1) cls += ' next';
            if (dense) {
                const major = n === 1 || n === len || (n % 5 === 0) || n === tw.step || n === tw.step + 1;
                if (major) cls += ' major';
            }
            return `<div class="tw-progress-node${cls}" data-step="${n}"><span class="tw-node-dot"></span><span class="tw-node-val">${twFmtMult(m)}</span></div>`;
        }).join('');
    }
    twUpdateProgressFill();
}
function twUpdateProgressFill() {
    const fill = twEl('twProgressFill');
    if (!fill) return;
    const track = fill.parentElement;
    const nodes = twEl('twProgressNodes');
    const list = twMultList();
    if (tw.step <= 0 || !track || !nodes) { fill.style.height = '0%'; return; }
    const nodeEls = nodes.querySelectorAll('.tw-progress-node');
    const target = nodeEls[Math.min(tw.step, nodeEls.length) - 1];
    const trackRect = track.getBoundingClientRect();
    if (!target || trackRect.height <= 0) {
        fill.style.height = `${Math.max(0, Math.min(100, (tw.step / list.length) * 100))}%`;
        return;
    }
    const dot = target.querySelector('.tw-node-dot') || target;
    const r = dot.getBoundingClientRect();
    const center = (r.top + r.bottom) / 2;
    if (!Number.isFinite(center) || r.height <= 0) {
        fill.style.height = `${Math.max(0, Math.min(100, (tw.step / list.length) * 100))}%`;
        return;
    }
    const pct = ((trackRect.bottom - center) / trackRect.height) * 100;
    fill.style.height = `${Math.max(0, Math.min(100, pct))}%`;
}

/* ---------- UI ---------- */
function twUpdateUI() {
    const list = twMultList();
    const len = list.length;
    const active = tw.active;
    const busy = tw.busy;
    const bonusPlaying = tw.bonusPlaying;
    const top = active && tw.step >= len;

    const goBtn = twEl('twGoBtn');
    const goTxt = twEl('twGoTxt');
    if (goBtn) {
        goBtn.disabled = busy || top || bonusPlaying;
        goBtn.setAttribute('aria-busy', busy ? 'true' : 'false');
    }
    if (goTxt) goTxt.textContent = bonusPlaying ? '🎁' : (busy ? '...' : (top ? 'MAX' : 'GO'));

    const cashBtn = twEl('twCashoutBtn');
    const cashVal = twEl('twCashoutVal');
    const canCash = active && tw.step > 0 && !busy && !bonusPlaying;
    if (cashBtn) cashBtn.disabled = !canCash;
    if (cashVal) {
        cashVal.textContent = (active && tw.step > 0)
            ? `${formatStars(twWinPreview())} ⭐`
            : '0 ⭐';
    }

    const betLocked = active || busy || bonusPlaying;
    const betInput = twEl('twBetInput');
    if (betInput) {
        betInput.disabled = betLocked;
        if (document.activeElement !== betInput) betInput.value = String(tw.bet);
    }
    const minusBtn = twEl('twBetMinus');
    const plusBtn = twEl('twBetPlus');
    if (minusBtn) minusBtn.disabled = betLocked || tw.bet <= TW_MIN_BET;
    if (plusBtn) plusBtn.disabled = betLocked || tw.bet >= TW_MAX_BET;
    const qb = twEl('twQuickBets');
    if (qb) {
        qb.querySelectorAll('button').forEach(b => {
            b.disabled = betLocked;
            b.classList.toggle('active', Number(b.dataset.bet) === tw.bet);
        });
    }
    const resetBtn = twEl('twResetBtn');
    if (resetBtn) resetBtn.disabled = betLocked;

    const diffWrap = twEl('twDifficulty');
    if (diffWrap) {
        diffWrap.querySelectorAll('button[data-diff]').forEach(b => {
            const on = b.dataset.diff === tw.difficulty;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
            b.disabled = betLocked;
        });
    }
    const bonusBtn = twEl('twBonusBtn');
    if (bonusBtn) bonusBtn.disabled = betLocked;
    const autoBtn = twEl('twAutoBtn');
    if (autoBtn) {
        autoBtn.classList.toggle('active', !!tw.auto.on);
        autoBtn.disabled = bonusPlaying || (busy && !tw.auto.on);
        autoBtn.textContent = tw.auto.on ? `АВТО·${tw.auto.roundsLeft}` : 'АВТО';
    }
    const p3 = twEl('twPrice3');
    if (p3) p3.textContent = `${formatStars(tw.bet * TW_BONUS.threeLives.priceMult)} ⭐`;
    const pB = twEl('twPriceB');
    if (pB) pB.textContent = `${formatStars(tw.bet * TW_BONUS.buildYourCity.priceMult)} ⭐`;
    const buy3 = twEl('twBuyThreeLives');
    if (buy3) buy3.disabled = bonusPlaying || busy || balance < tw.bet * TW_BONUS.threeLives.priceMult;
    const buyB = twEl('twBuyBuildCity');
    if (buyB) buyB.disabled = bonusPlaying || busy || balance < tw.bet * TW_BONUS.buildYourCity.priceMult;

    const stepVal = twEl('twStepVal');
    if (stepVal) stepVal.textContent = `${tw.step}/${len}`;

    const soundBtn = twEl('twSoundBtn');
    if (soundBtn) {
        soundBtn.textContent = soundOn ? '🔊' : '🔇';
        soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    }
    twSyncBalance();
}

/* ---------- Камера и геометрия башни ---------- */
function twSetCamShift(px, animate) {
    const tower = twEl('twTower');
    if (!tower) return;
    if (!animate) {
        const prev = tower.style.transition;
        tower.style.transition = 'none';
        tower.style.setProperty('--tw-cam-shift', `${px}px`);
        void tower.offsetHeight;
        tower.style.transition = prev || '';
    } else {
        tower.style.setProperty('--tw-cam-shift', `${px}px`);
    }
}
function twFloorHeight() {
    const floor = document.querySelector('#twTower .tw-floor');
    if (floor) {
        const h = floor.getBoundingClientRect().height;
        if (h > 0) return h;
    }
    const block = twEl('twBlock');
    if (!block) return 60;
    const h = block.getBoundingClientRect().height || block.offsetHeight;
    return h > 0 ? h : 60;
}
// Доля высоты сцены, выше которой не поднимается верх башни (точка подвеса крана):
// --tw-top-target задаёт отступ снизу, например 40% => верх башни «прилипает» к 60% сверху.
function twTopTargetFraction() {
    const view = twEl('towerView');
    if (!view) return 0.6;
    try {
        const raw = getComputedStyle(view).getPropertyValue('--tw-top-target');
        const n = parseFloat(raw);
        if (Number.isFinite(n) && n > 0 && n < 100) return 1 - n / 100;
    } catch (e) {}
    return 0.6;
}
// Сдвиг камеры (вниз, px) для башни из step этажей высотой bh:
// пока башня помещается между землёй и точкой подвеса — камера стоит на месте.
function twCamShiftFor(step, bh) {
    if (step <= 0) return 0;
    const scene = twEl('twScene');
    const ground = scene ? scene.querySelector('.tw-ground') : null;
    const sceneRect = scene ? scene.getBoundingClientRect() : null;
    const H = sceneRect && sceneRect.height > 0 ? sceneRect.height : 500;
    const groundH = ground ? (ground.getBoundingClientRect().height || 0) : 44;
    const pinY = H * twTopTargetFraction();      // y верха башни, когда камера уже поехала
    const baseY = H - groundH;                    // y низа башни без сдвига камеры (на земле)
    const visibleSpan = Math.max(0, baseY - pinY);
    // Этажи разной высоты (спрайты с разными пропорциями), поэтому берём
    // фактическую высоту стопки из DOM, а bh — только запасной вариант.
    const tower = twEl('twTower');
    const stackH = tower && tower.offsetHeight > 0 ? tower.offsetHeight : step * (bh || 60);
    return Math.max(0, stackH - visibleSpan);
}
function twMakeFloor(index, total) {
    const floor = document.createElement('div');
    floor.className = 'tw-floor';
    floor.dataset.step = String(index);
    floor.innerHTML = '<div class="tw-block"><img class="tw-block-sprite" alt="" draggable="false"><span class="tw-block-shine"></span></div>';
    twSetSprite(floor.querySelector('.tw-block'), index, total == null ? twTotalFloors() : total);
    return floor;
}

/* ---------- Маятник (крюк с блоком) ---------- */
const twPend = { raf: 0, running: false, last: 0, phase: 0, angle: 0, omega: 0, amp: TW_PEND_AMP };

function twPendulumAmp() {
    if (reduceMotion) return 0;
    // Чем выше башня, тем чуть шире раскачка — как в оригинале
    return TW_PEND_AMP + Math.min(5, Math.max(0, tw.step)) * 0.012;
}
function twPendulumTick(now) {
    if (!twPend.running) return;
    if (!twPend.last) twPend.last = now;
    const dt = Math.min(0.05, Math.max(0, (now - twPend.last) / 1000));
    twPend.last = now;
    twPend.phase += dt;
    twPend.amp = twPendulumAmp();
    const w = (Math.PI * 2) / (TW_PEND_PERIOD / 1000);
    twPend.angle = twPend.amp * Math.sin(w * twPend.phase);
    twPend.omega = twPend.amp * w * Math.cos(w * twPend.phase);
    const hookWrap = twEl('twHookWrap');
    if (hookWrap) hookWrap.style.transform = `rotate(${twPend.angle}rad)`;
}
function twPendulumStart(resetPhase) {
    const hookWrap = twEl('twHookWrap');
    if (!hookWrap) return;
    if (twPend.running) return;
    if (resetPhase !== false) {
        twPend.phase = 0;
        twPend.last = 0;
        twPend.angle = 0;
        twPend.omega = twPendulumAmp() * ((Math.PI * 2) / (TW_PEND_PERIOD / 1000));
    }
    twPend.amp = twPendulumAmp();
    twPend.running = true;
    hookWrap.style.transform = `rotate(${twPend.angle}rad)`;
    // setInterval, а не requestAnimationFrame: маятник не замирает в фоновой вкладке
    twPend.raf = setInterval(() => { if (twPend.running) twPendulumTick(performance.now()); }, 16);
}
function twPendulumStop(resetVisual) {
    if (twPend.raf) clearInterval(twPend.raf);
    twPend.raf = 0;
    twPend.running = false;
    twPend.last = 0;
    if (resetVisual) {
        twPend.angle = 0;
        twPend.omega = 0;
        twPend.phase = 0;
        const hookWrap = twEl('twHookWrap');
        if (hookWrap) hookWrap.style.transform = '';
    }
}

/* ---------- Блок: крюк <-> полёт ---------- */
function twRestoreBlockToHook() {
    const block = twEl('twBlock');
    const hookWrap = twEl('twHookWrap');
    if (!block || !hookWrap) return;
    twClearAnimations(block);
    block.classList.remove('is-flying', 'is-missed');
    block.style.position = '';
    block.style.left = '';
    block.style.top = '';
    block.style.width = '';
    block.style.height = '';
    block.style.transform = '';
    block.style.opacity = '';
    block.style.zIndex = '';
    block.style.transformOrigin = '';
    if (block.parentElement !== hookWrap) hookWrap.appendChild(block);
}
function twResetBlockVisual() {
    twCancelFlight();
    twPendulumStop(false);
    twRestoreBlockToHook();
    const hookWrap = twEl('twHookWrap');
    if (hookWrap) hookWrap.style.transform = '';
    const block = twEl('twBlock');
    if (block) { block.style.opacity = ''; block.style.transform = ''; }
}
function twShowPop(text, isWin) {
    const el = twEl('twMultPop');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('is-win', !!isWin);
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
}
function twShowBadge(text, kind) {
    const el = twEl('twResultBadge');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('win', 'lose', 'show');
    el.classList.add(kind === 'win' ? 'win' : 'lose');
    void el.offsetWidth;
    el.classList.add('show');
}

/* ---------- Эффекты: пыль, искры, тряска, пружина ---------- */
function twSpawnDust(cx, y, width) {
    const world = twEl('twWorld');
    if (!world) return;
    const n = reduceMotion ? 4 : 14;
    const half = Math.max(20, (Number(width) || 120) * 0.5);
    for (let i = 0; i < n; i++) {
        const d = document.createElement('span');
        d.className = 'tw-dust';
        const size = 6 + Math.random() * 13;
        const dir = (i % 2 === 0) ? -1 : 1;
        const sx = cx + dir * (half * (0.35 + Math.random() * 0.45));
        d.style.left = `${sx}px`;
        d.style.top = `${y}px`;
        d.style.width = `${size}px`;
        d.style.height = `${size}px`;
        d.style.marginLeft = `${-size / 2}px`;
        d.style.marginTop = `${-size / 2}px`;
        world.appendChild(d);
        if (!d.animate) { d.remove(); continue; }
        const vx = dir * (26 + Math.random() * 78);
        const vy = -(14 + Math.random() * 56);
        const rot = (Math.random() - 0.5) * 160;
        const dur = 460 + Math.random() * 380;
        const anim = d.animate([
            { transform: 'translate3d(0, 0, 0) scale(0.45) rotate(0deg)', opacity: 0 },
            { transform: `translate3d(${vx * 0.4}px, ${vy}px, 0) scale(1.12) rotate(${rot * 0.4}deg)`, opacity: 0.9, offset: 0.28 },
            { transform: `translate3d(${vx}px, ${vy * 0.4 + 28}px, 0) scale(1.65) rotate(${rot}deg)`, opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'forwards' });
        const cleanup = () => d.remove();
        anim.onfinish = cleanup;
        anim.oncancel = cleanup;
    }
}
// Пыль + искры + кольцо в точке удара блока о башню/фундамент.
function twImpactFx(floorEl) {
    if (!floorEl) return;
    const world = twEl('twWorld');
    try {
        if (world) {
            const r = floorEl.getBoundingClientRect();
            const wr = world.getBoundingClientRect();
            twSpawnDust(r.left - wr.left + r.width / 2, r.bottom - wr.top, r.width);
        }
    } catch (e) {}
    try {
        if (typeof SGFx !== 'undefined' && SGFx.burstAt) {
            SGFx.burstAt(floorEl, {
                count: 18,
                spread: 84,
                colors: ['#ffe066', '#fff3b0', '#ffb020', '#7dffc0', '#ffffff'],
                shape: 'star',
                gravity: 420,
                duration: 720,
                ring: { from: 16, to: 104, duration: 470, color: '#ffe066' }
            });
        }
    } catch (e) {}
}
// Пружинящее сжатие этажа по высоте (scaleY) в момент приземления.
function twBounceFloor(floorEl) {
    const b = floorEl && floorEl.querySelector('.tw-block');
    if (!b || typeof b.animate !== 'function') return;
    b.style.transformOrigin = '50% 100%';
    const frames = reduceMotion
        ? [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.94)' }, { transform: 'scaleY(1)' }]
        : [
            { transform: 'scaleY(1) scaleX(1)' },
            { transform: 'scaleY(0.72) scaleX(1.07)', offset: 0.18 },
            { transform: 'scaleY(1.09) scaleX(0.96)', offset: 0.46 },
            { transform: 'scaleY(0.95) scaleX(1.015)', offset: 0.68 },
            { transform: 'scaleY(1) scaleX(1)' }
        ];
    try {
        const anim = b.animate(frames, { duration: reduceMotion ? 120 : 460, easing: 'cubic-bezier(.3,.7,.4,1)' });
        const cleanup = () => { b.style.transformOrigin = ''; };
        anim.onfinish = cleanup;
        anim.oncancel = cleanup;
    } catch (e) {}
}
function twShakeWorld(strength) {
    const world = twEl('twWorld');
    try { if (typeof SGFx !== 'undefined' && SGFx.shake) SGFx.shake(world, 'tw-shake'); } catch (e) {}
}

/* ---------- Полёт блока (rAF-физика) ---------- */
const twFlight = { raf: 0, active: false, cancel: false, resolve: null };

function twCancelFlight() {
    if (!twFlight.active) return;
    twFlight.cancel = true;
    if (twFlight.raf) clearInterval(twFlight.raf);
    twFlight.raf = 0;
    twFlight.active = false;
    const r = twFlight.resolve;
    twFlight.resolve = null;
    if (r) r({ aborted: true });
}
// f: { x, y, vx, vy, rot, vrot, startX, startY, targetX, targetY, bw, bh, towerHalf, worldH, result, dir, t }
// Интеграция идёт фиксированными под-шагами (1/60 c), поэтому полёт не зависит
// от частоты кадров: даже если вкладка была свёрнута, блок долетит за пару тиков.
function twRunFlight(f, el) {
    return new Promise(resolve => {
        twFlight.active = true;
        twFlight.cancel = false;
        twFlight.resolve = resolve;
        let last = 0;
        let done = false;
        const g = TW_GRAVITY;
        const finish = (outcome) => {
            if (done) return;
            done = true;
            if (twFlight.raf) clearInterval(twFlight.raf);
            twFlight.raf = 0;
            twFlight.active = false;
            twFlight.resolve = null;
            resolve(outcome);
        };
        const render = () => {
            el.style.transform = `translate3d(${f.x - f.startX}px, ${f.y - f.startY}px, 0) rotate(${f.rot}rad)`;
        };
        // Один под-шаг симуляции. Возвращает исход, если полёт завершён, иначе null.
        const simulate = (dt) => {
            const res = f.result;
            if (res && !res.ok) return { aborted: true };
            const lost = !!(res && res.ok && res.lost);
            const win = !!(res && res.ok && !res.lost);

            if (win) {
                // «Магнит» к центру башни: блок мягко доводится до этажа
                const k = Math.min(1, dt * (10 + Math.max(0, 22 - f.t * 24)));
                f.x += (f.targetX - f.x) * k;
                f.vx *= Math.exp(-dt * 12);
                f.rot += (0 - f.rot) * Math.min(1, dt * 10);
                f.vrot *= Math.exp(-dt * 12);
            } else if (lost) {
                if (!f.dir) {
                    const offNow = f.x - f.targetX;
                    f.dir = Math.abs(offNow) > 2 ? (offNow > 0 ? 1 : -1) : (Math.random() < 0.5 ? -1 : 1);
                }
                // Уводим блок мимо башни: к моменту касания он уже вне её контура
                const need = f.towerHalf + f.bw * 0.42;
                const off = (f.x - f.targetX) * f.dir;
                if (off < need) {
                    const remainY = Math.max(0, f.targetY + f.bh * 0.25 - f.y);
                    const tRemain = Math.max(0.03, (-f.vy + Math.sqrt(f.vy * f.vy + 2 * g * remainY)) / g);
                    const required = (need - off) / tRemain;
                    f.vx = f.dir * Math.max(f.vx * f.dir, required, 170);
                    if (f.y >= f.targetY - 0.5) f.x += f.dir * Math.min(need - off, dt * 760);
                }
                f.vrot += f.dir * 9 * dt;
            } else {
                // Ответ сервера ещё в пути — блок падает строго вниз
                f.vx *= Math.exp(-dt * 2.5);
            }

            f.vy = Math.min(f.vy + g * dt, 4200);
            const nextY = f.y + f.vy * dt;
            const nextX = f.x + f.vx * dt;

            if (!lost && nextY >= f.targetY) {
                // Коснулись плоскости башни
                if (win && Math.abs(nextX - f.targetX) <= Math.max(8, f.bw * 0.05)) {
                    f.x = f.targetX;
                    f.y = f.targetY;
                    f.vy = 0;
                    render();
                    return { landed: true };
                }
                // Иначе (ждём ответ или магнит ещё не довёл до центра) держим блок на плоскости
                f.y = f.targetY;
                f.x = nextX;
                f.vy = 0;
            } else {
                f.x = nextX;
                f.y = nextY;
            }
            f.rot += f.vrot * dt;
            f.t += dt;

            if (lost) {
                // Промах: блок уходит вниз за пределы сцены и тает
                const fadeStart = f.worldH - f.bh * 0.2;
                if (f.y > fadeStart) {
                    el.style.opacity = String(Math.max(0, 1 - (f.y - fadeStart) / (f.bh * 1.8)));
                }
                if (f.y > f.worldH + f.bh * 1.1) { el.style.opacity = '0'; return { missed: true }; }
            }
            return null;
        };
        const tick = (now) => {
            if (!twFlight.active || twFlight.cancel) { finish({ aborted: true }); return; }
            if (!last) last = now;
            // Сколько реального времени прошло с прошлого кадра (не больше 0.6 c за тик)
            let elapsed = Math.min(0.6, Math.max(0, (now - last) / 1000));
            last = now;
            if (elapsed <= 0) return;
            while (elapsed > 0) {
                const h = Math.min(elapsed, 1 / 60);
                elapsed -= h;
                const outcome = simulate(h);
                if (outcome) { finish(outcome); return; }
            }
            render();
        };
        // Интервальный планировщик: полёт идёт даже если rAF вкладки «спит»
        twFlight.raf = setInterval(() => { if (twFlight.active) tick(performance.now()); }, 16);
    });
}

/* ---------- Сброс в ожидание ---------- */
function twResetToIdle() {
    const tower = twEl('twTower');
    twCancelFlight();
    twPendulumStop(false);
    tw.active = false;
    tw.busy = false;
    tw.gameId = '';
    tw.step = 0;
    tw.winPreview = 0;
    tw.multipliers = twFallbackTable(tw.difficulty);
    tw.pendingAuth = null;
    tw.hasPendingAuth = false;
    tw.bonusPlaying = false;
    towerBusy = false;
    if (tower) tower.innerHTML = '';
    twSetCamShift(0, false);
    twRestoreBlockToHook();
    twSyncHangingBlock();
    const block = twEl('twBlock');
    if (block) block.style.opacity = '';
    twPendulumStart(true);
    twRenderProgress();
    twUpdateUI();
}

/* ---------- Восстановление активной игры с сервера ---------- */
function twRestoreActive(active) {
    const tower = twEl('twTower');
    twCancelFlight();
    twPendulumStop(false);
    tw.bonusPlaying = false;
    const diffKey = String(active.difficulty || '').toUpperCase();
    if (TW_DIFFS[diffKey]) tw.difficulty = diffKey;
    const list = twParseList(active.multipliers, tw.difficulty);
    tw.multipliers = list;
    const len = tw.multipliers.length;
    const step = Math.max(0, Math.min(len, Math.floor(Number(active.step) || 0)));
    tw.gameId = String(active.gameId || '');
    tw.bet = twClampBet(active.bet || tw.bet || 10);
    tw.step = step;
    tw.active = true;
    tw.busy = false;
    towerBusy = false;
    twLastBet = tw.bet;

    const staleBadge = twEl('twResultBadge');
    if (staleBadge) { staleBadge.classList.remove('show', 'win', 'lose'); staleBadge.textContent = ''; }
    const stalePop = twEl('twMultPop');
    if (stalePop) stalePop.classList.remove('show', 'is-win');
    if (tower) {
        tower.innerHTML = '';
        for (let i = 1; i <= step; i++) tower.appendChild(twMakeFloor(i, len));
    }
    twRestoreBlockToHook();
    twSyncHangingBlock();
    const bh = twFloorHeight();
    twSetCamShift(twCamShiftFor(step, bh), false);
    const block = twEl('twBlock');
    const complete = step >= len;
    if (block) block.style.opacity = complete ? '0' : '';
    if (complete) twPendulumStop(true);
    else twPendulumStart(true);
    const betInput = twEl('twBetInput');
    if (betInput) betInput.value = String(tw.bet);
    if (step > 0) tw.winPreview = twWinPreview();

    twRenderProgress();
    twUpdateUI();
    const diffLabel = (TW_DIFFS[tw.difficulty] || TW_DIFFS.MEDIUM).label;
    twSetStatus(complete
        ? `Верх башни! Заберите ${formatStars(twWinning())} ⭐`
        : (step > 0
            ? `Игра восстановлена (${diffLabel}) · ${step}/${len} · заберите ${formatStars(twWinning())} ⭐`
            : `Игра восстановлена (${diffLabel}) · нажмите GO, чтобы продолжить`));
}
function twWinning() {
    return tw.step > 0 ? Math.min((Number(tw.bet) || 0) * twCurrentMult(), TW_MAX_WIN) : 0;
}

/* ---------- Авторизация / вход на экран ---------- */
function twHandleAuth(activeTower) {
    // Во время броска/старта/кэшаута/бонуса не затираем состояние устаревшим ответом /api/auth
    if (currentView === 'tower' && (tw.busy || tw.bonusPlaying)) return;
    tw.hasPendingAuth = true;
    tw.pendingAuth = activeTower || null;
    if (currentView === 'tower') twApplyAuth(tw.pendingAuth);
}
function twApplyAuth(active) {
    if (currentView !== 'tower') return;
    if (tw.busy || tw.bonusPlaying) return;
    if (active && active.gameId) {
        // Если локально уже идёт та же игра и шаг не меньше серверного,
        // не откатываем визуал назад (ответ /api/auth мог устареть).
        if (tw.active && String(active.gameId) === String(tw.gameId)) {
            const srvStep = Math.max(0, Math.floor(Number(active.step) || 0));
            if (srvStep <= tw.step) {
                twSyncBalance();
                twUpdateUI();
                return;
            }
        }
        twRestoreActive(active);
    } else if (tw.active) {
        twResetToIdle();
        twResetBlockVisual();
        twPendulumStart(true);
        twSetStatus('Игра завершена. Выберите ставку и нажмите GO');
    } else {
        twSyncHangingBlock();
        if (tw.step < twMultList().length) twPendulumStart(false);
        else twPendulumStop(true);
        twSyncBalance();
        twRenderProgress();
        twUpdateUI();
    }
}
function twOnEnter() {
    twInit();
    twSyncBalance();
    if (tw.hasPendingAuth) twApplyAuth(tw.pendingAuth);
    else {
        twSyncHangingBlock();
        if (!tw.bonusPlaying && (!tw.active || tw.step < twMultList().length)) twPendulumStart(false);
        twRenderProgress();
        twUpdateUI();
    }
    authUser();
}

/* ---------- АВТОИГРА ---------- */
function twShowAutoModal(open) {
    const m = twEl('twAutoModal');
    if (!m) return;
    m.hidden = !open;
    m.classList.toggle('open', !!open);
    if (open) {
        const maxH = twMultList().length;
        const s = twEl('twAutoStep'), r = twEl('twAutoRounds');
        if (s) {
            s.max = String(maxH);
            const v = Math.floor(Number(s.value) || 0);
            s.value = String(Math.max(1, Math.min(maxH, v || Math.min(3, maxH))));
        }
        if (r && !(Math.floor(Number(r.value) || 0) >= 1)) r.value = '10';
    }
}
function twAutoStop() {
    tw.auto.on = false;
    tw.auto.roundsLeft = 0;
    twUpdateUI();
}
function twAutoContinue() {
    if (!tw.auto.on) return;
    setTimeout(() => { twAutoTick(); }, reduceMotion ? 120 : 560);
}
async function twAutoTick() {
    if (!tw.auto.on || tw.busy || tw.bonusPlaying) return;
    if (tw.active) {
        const len = twMultList().length;
        if (tw.step >= tw.auto.cashStep || tw.step >= len) { twCashout(); return; }
        twDoStep();
        return;
    }
    if (tw.auto.roundsLeft <= 0) {
        twAutoStop();
        twSetStatus('Автоигра завершена. Выберите ставку и нажмите GO');
        return;
    }
    tw.auto.roundsLeft--;
    twUpdateUI();
    twSetStatus(`Автоигра · осталось раундов: ${tw.auto.roundsLeft}`);
    await twStart();
}
function twAutoStartFromModal() {
    const s = twEl('twAutoStep'), r = twEl('twAutoRounds');
    const len = twMultList().length;
    const cashStep = Math.max(1, Math.min(len, Math.floor(Number(s && s.value) || 3)));
    const rounds = Math.max(1, Math.min(100, Math.floor(Number(r && r.value) || 10)));
    if (tw.busy || tw.bonusPlaying) return;
    if (tw.active) { showAppToast('Сначала завершите текущий раунд'); return; }
    if (balance < tw.bet) { showAppToast('Недостаточно звёзд'); hapticNotify('error'); return; }
    tw.auto.on = true;
    tw.auto.cashStep = cashStep;
    tw.auto.roundsLeft = rounds;
    tw.auto.total = rounds;
    if (s) s.value = String(cashStep);
    if (r) r.value = String(rounds);
    twShowAutoModal(false);
    haptic('medium');
    twUpdateUI();
    twAutoTick();
}

/* ---------- BUY BONUS: модалка и проигрывание результата ---------- */
function twShowBonusModal(open) {
    const m = twEl('twBonusModal');
    if (!m) return;
    m.hidden = !open;
    m.classList.toggle('open', !!open);
    if (open) { twUpdateUI(); haptic('light'); }
}

async function twBonusAddFloor(step, quiet, token) {
    if (token != null && token !== tw.bonusToken) return;
    const tower = twEl('twTower');
    if (!tower) return;
    const len = twMultList().length;
    const floorEl = twMakeFloor(step, len);
    tower.appendChild(floorEl);
    tw.step = step;
    twBounceFloor(floorEl);
    if (!quiet) {
        twImpactFx(floorEl);
        try { if (typeof sfxStep === 'function') sfxStep(step); } catch (e) {}
    }
    const bh = twFloorHeight();
    void tower.offsetHeight;
    twSetCamShift(twCamShiftFor(step, bh), true);
    twRenderProgress();
    if (!quiet) twShowPop(twFmtMult(twMultList()[step - 1] || 1));
    haptic('light');
    await twWait(reduceMotion ? 16 : (quiet ? 70 : 130));
}

async function twBonusDropFail(token) {
    const world = twEl('twWorld');
    const tower = twEl('twTower');
    twShakeWorld();
    try { if (typeof sfxLoss === 'function') sfxLoss(); } catch (e) {}
    hapticNotify('error');
    if (!world || !tower) { await twWait(180); return; }
    const wr = world.getBoundingClientRect();
    const tr = tower.getBoundingClientRect();
    const bh = twFloorHeight();
    const bw = tower.offsetWidth || 120;
    const el = document.createElement('div');
    el.className = 'tw-block tw-bonus-fall';
    el.style.width = `${bw}px`;
    el.style.height = `${bh}px`;
    const cx = tr.left - wr.left + tr.width / 2;
    const topY = Math.max(0, tr.top - wr.top - bh - 18);
    el.style.left = `${cx - bw / 2}px`;
    el.style.top = `${topY}px`;
    twSpawnDust(cx, topY + bh, bw * 0.7);
    el.innerHTML = '<span class="tw-block-shine"></span>';
    twSetSprite(el, Math.max(1, tw.step + 1), twMultList().length);
    world.appendChild(el);
    const dir = Math.random() < 0.5 ? -1 : 1;
    try {
        if (el.animate) {
            const anim = el.animate([
                { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1 },
                { transform: `translate3d(${dir * bw * 1.0}px, ${Math.max(140, bh * 1.4)}px, 0) rotate(${dir * 120}deg)`, opacity: 1, offset: 0.4 },
                { transform: `translate3d(${dir * bw * 2.1}px, ${Math.max(300, (wr.height || 420) + bh)}px, 0) rotate(${dir * 280}deg)`, opacity: 0 }
            ], { duration: reduceMotion ? 150 : 640, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'forwards' });
            await new Promise(resolve => {
                let done = false;
                const fin = () => { if (!done) { done = true; resolve(); } };
                anim.onfinish = fin;
                anim.oncancel = fin;
                setTimeout(fin, 900);
            });
        } else {
            await twWait(reduceMotion ? 60 : 200);
        }
    } catch (e) { await twWait(160); }
    if (token != null && token !== tw.bonusToken) { try { el.remove(); } catch (e) {} return; }
    el.remove();
    twSetCamShift(twCamShiftFor(tw.step, bh), true);
}

async function twPlayThreeLives(res, token) {
    const attempts = Array.isArray(res.result && res.result.attempts) ? res.result.attempts : [];
    const totalLives = 3;
    let livesLeft = totalLives;
    let step = 0;
    const len = twMultList().length;
    for (let a = 0; a < attempts.length; a++) {
        if (token !== tw.bonusToken) return step;
        twSetStatus(`${TW_BONUS.threeLives.icon} Touch the skies! · попытка ${Math.min(totalLives, a + 1)}/${totalLives} · жизней: ${livesLeft}`);
        const seq = Array.isArray(attempts[a]) ? attempts[a] : [];
        for (let i = 0; i < seq.length; i++) {
            if (token !== tw.bonusToken) return step;
            if (seq[i]) {
                step = Math.min(len, step + 1);
                await twBonusAddFloor(step, false, token);
            } else {
                livesLeft--;
                twShowBadge(livesLeft > 0 ? '−1 ЖИЗНЬ' : 'ПОПЫТКИ КОНЧИЛИСЬ', 'lose');
                twSetStatus(livesLeft > 0
                    ? `Блок сорвался! Жизней осталось: ${livesLeft}. Прогресс сохранён.`
                    : 'Блок сорвался! Попытки закончились.');
                await twBonusDropFail(token);
                await twWait(reduceMotion ? 60 : 380);
            }
        }
        if (step >= len) break;
        if (seq.length > 0 && seq[seq.length - 1] === true) break;
        if (livesLeft > 0) await twWait(reduceMotion ? 60 : 320);
    }
    return step;
}

async function twPlayBuildCity(res, token) {
    const towers = Array.isArray(res.result && res.result.towers) ? res.result.towers : [];
    const count = towers.length;
    const list = twMultList();
    const towerEl = twEl('twTower');
    let acc = 0;
    for (let t = 0; t < count; t++) {
        if (token !== tw.bonusToken) return;
        const reached = Math.max(0, Math.min(list.length, Math.floor(Number(towers[t] && towers[t].reachedStep) || 0)));
        if (towerEl) towerEl.innerHTML = '';
        twSetCamShift(0, false);
        tw.step = 0;
        twRenderProgress();
        twSetStatus(`${TW_BONUS.buildYourCity.icon} Build your city! · башня ${t + 1}/${count} · сумма ${twFmtMult(acc)}`);
        await twWait(reduceMotion ? 20 : 190);
        for (let s = 1; s <= reached; s++) {
            if (token !== tw.bonusToken) return;
            await twBonusAddFloor(s, true, token);
        }
        const tm = Number(towers[t] && towers[t].multiplier) || 0;
        acc += tm;
        twShowPop(tm > 0 ? `+${twFmtMult(tm)}` : 'мимо');
        if (tm > 0) { try { if (typeof sfxStep === 'function') sfxStep(reached); } catch (e) {} }
        haptic('medium');
        await twWait(reduceMotion ? 40 : 320);
    }
    tw.step = 0;
    twRenderProgress();
}

async function twRunBonus(res) {
    const bonusType = res.bonusType === 'buildYourCity' ? 'buildYourCity' : 'threeLives';
    const token = ++tw.bonusToken;
    tw.bonusPlaying = true;
    tw.active = false;
    tw.busy = true;
    towerBusy = true;
    tw.gameId = '';
    tw.step = 0;
    tw.winPreview = 0;
    tw.difficulty = TW_DIFFS[String(res.difficulty || '').toUpperCase()] ? String(res.difficulty).toUpperCase() : 'MEDIUM';
    tw.multipliers = twParseList(res.multipliers, tw.difficulty);

    const tower = twEl('twTower');
    if (tower) tower.innerHTML = '';
    twCancelFlight();
    twPendulumStop(true);
    twRestoreBlockToHook();
    const block = twEl('twBlock');
    if (block) block.style.opacity = '0';
    twSetCamShift(0, false);
    const badge = twEl('twResultBadge');
    if (badge) { badge.classList.remove('show', 'win', 'lose'); badge.textContent = ''; }
    const pop = twEl('twMultPop');
    if (pop) pop.classList.remove('show');
    thr: {
        twRenderProgress();
        twUpdateUI();
        if (bonusType === 'threeLives') tw.step = await twPlayThreeLives(res, token);
        else await twPlayBuildCity(res, token);
        if (token !== tw.bonusToken) break thr;
        const win = Number(res.win) || 0;
        const mult = Number(res.mult) || 0;
        tw.winPreview = 0;
        if (win > 0) {
            try { if (typeof sfxWin === 'function') sfxWin(); } catch (e) {}
            hapticNotify('success');
            twShakeWorld();
            twShowBadge(`+${formatStars(win)} ⭐`, 'win');
            twShowPop(`+${formatStars(win)} ⭐`, true);
            twBurstAt((tower && tower.lastElementChild) || tower);
            try { if (tower && tower.lastElementChild) twBounceFloor(tower.lastElementChild); } catch (e) {}
        } else {
            twShowBadge('БЕЗ ВЫИГРЫША', 'lose');
        }
        const bmeta = TW_BONUS[bonusType] || { name: 'Бонус' };
        twSetStatus(win > 0
            ? `${bmeta.name}: выигрыш +${formatStars(win)} ⭐ (${twFmtMult(mult)})`
            : `${bmeta.name}: бонус не принёс выигрыша`);
        twRenderProgress();
        twUpdateUI();
        await twWait(reduceMotion ? 250 : 1400);
        if (token !== tw.bonusToken) break thr;
        tw.bonusPlaying = false;
        tw.busy = false;
        towerBusy = false;
        twResetToIdle();
        twSetStatus(win > 0 ? 'Бонус выплачен! Выберите ставку и нажмите GO' : 'Повезёт в следующий раз! Нажмите GO');
    }
}

/* ---------- GO: старт и шаг ---------- */
async function twStart(bonusType) {
    if (tw.busy || tw.bonusPlaying) return;
    if (tw.active) { twDoStep(); return; }
    twInit();
    const betInput = twEl('twBetInput');
    const bet = twClampBet(betInput ? betInput.value : tw.bet);
    tw.bet = bet;
    if (betInput) betInput.value = String(bet);
    const bonusMeta = bonusType ? TW_BONUS[bonusType] : null;
    if (bonusMeta && tw.auto.on) twAutoStop();
    const cost = bonusMeta ? bet * bonusMeta.priceMult : bet;
    if (balance < cost) {
        showAppToast(bonusMeta ? `Недостаточно звёзд: бонус стоит ${formatStars(cost)} ⭐` : 'Недостаточно звёзд');
        hapticNotify('error');
        if (tw.auto.on) twAutoStop();
        twUpdateUI();
        return;
    }
    tw.busy = true;
    towerBusy = true;
    twUpdateUI();
    twSetStatus(bonusMeta ? `Покупка бонуса «${bonusMeta.name}»...` : 'Запуск башни...');
    if (typeof sfxStart === 'function') sfxStart();
    haptic('medium');
    twLastBet = bet;

    const payload = { bet, difficulty: tw.difficulty };
    if (bonusType) payload.bonusType = bonusType;
    const res = await api('/api/tower/start', payload);
    if (!res || !res.ok) {
        tw.busy = false;
        towerBusy = false;
        if (tw.auto.on) twAutoStop();
        twUpdateUI();
        twSetStatus('Выберите ставку и нажмите GO');
        showAppToast((res && res.error) || 'Не удалось начать игру');
        hapticNotify('error');
        return;
    }

    applyServerBalance(res.balance, false);
    twSyncBalance();

    /* ---------- Бонус: результат уже разыгран на сервере, проигрываем анимацию ---------- */
    if (res.bonus) {
        tw.busy = false;
        towerBusy = false;
        tw.multipliers = twParseList(res.multipliers, res.difficulty || 'MEDIUM');
        twRenderProgress();
        twUpdateUI();
        await twRunBonus(res);
        return;
    }

    tw.gameId = String(res.gameId || '');
    tw.difficulty = TW_DIFFS[String(res.difficulty || tw.difficulty).toUpperCase()] ? String(res.difficulty).toUpperCase() : tw.difficulty;
    tw.multipliers = twParseList(res.multipliers, tw.difficulty);
    tw.active = true;
    tw.step = 0;
    tw.winPreview = 0;
    tw.busy = false;

    // Чистим поле перед первым броском
    const tower = twEl('twTower');
    if (tower) tower.innerHTML = '';
    twSetCamShift(0, false);
    twRestoreBlockToHook();
    twSyncHangingBlock();
    const block = twEl('twBlock');
    if (block) block.style.opacity = '';
    twPendulumStop(true);
    const badge = twEl('twResultBadge');
    if (badge) { badge.classList.remove('show', 'win', 'lose'); badge.textContent = ''; }
    const pop = twEl('twMultPop');
    if (pop) pop.classList.remove('show');
    twRenderProgress();
    twUpdateUI();

    // Первый GO одновременно стартует игру и роняет первый блок
    await twDoStep();
}

async function twDoStep() {
    if (!tw.active || tw.busy) return;
    const list = twMultList();
    const len = list.length;
    if (tw.step >= len) return;

    tw.busy = true;
    towerBusy = true;
    twUpdateUI();
    twSetStatus('Блок падает...');

    const block = twEl('twBlock');
    const hookWrap = twEl('twHookWrap');
    const tower = twEl('twTower');
    const world = twEl('twWorld');
    if (!block || !tower || !world || !hookWrap) {
        tw.busy = false;
        towerBusy = false;
        twUpdateUI();
        return;
    }

    twClearAnimations(block);
    // 1. Замораживаем маятник в текущей фазе — блок отрывается от крюка здесь и сейчас
    twPendulumStop(true);
    const theta = twPend.angle;
    const omega = twPend.omega;
    hookWrap.style.transform = `rotate(${theta}rad)`;

    const wRect = world.getBoundingClientRect();
    const bRect = block.getBoundingClientRect();
    const tRect = tower.getBoundingClientRect();
    const bh = bRect.height || twFloorHeight();
    const bw = bRect.width || 120;
    const L = Math.max(36, (hookWrap.offsetHeight || (bh + 28)) - bh / 2); // длина маятника до центра блока
    const worldH = world.clientHeight || wRect.height || 480;

    const startX = bRect.left - wRect.left;
    const startY = bRect.top - wRect.top;
    const towerCx = tRect.left + tRect.width / 2 - wRect.left;
    const targetX = towerCx - bw / 2;
    const targetY = tRect.top - wRect.top - bh;

    // 2. Переносим блок из крана в мир и запускаем свободное падение
    world.appendChild(block);
    block.classList.add('is-flying');
    block.style.left = `${startX}px`;
    block.style.top = `${startY}px`;
    block.style.width = `${bw}px`;
    block.style.height = `${bh}px`;
    block.style.opacity = '1';
    block.style.transform = 'translate3d(0, 0, 0) rotate(0rad)';

    const flight = {
        x: startX, y: startY,
        vx: L * omega, vy: 0,
        rot: theta * 0.62, vrot: omega * 0.45,
        startX, startY, targetX, targetY,
        bw, bh, worldH,
        towerHalf: (tRect.width || bw) / 2,
        result: null, dir: 0, t: 0
    };

    const apiPromise = api('/api/tower/step', { gameId: tw.gameId }).then(r => {
        flight.result = r || { ok: false, error: 'Ошибка соединения' };
        return flight.result;
    }).catch(() => {
        flight.result = { ok: false, error: 'Ошибка соединения' };
        return flight.result;
    });

    const outcome = await twRunFlight(flight, block);
    const res = flight.result || (outcome.aborted ? { ok: false, error: 'Игра завершена' } : await apiPromise) || { ok: false, error: 'Ошибка соединения' };

    /* ---------- ОШИБКА / ОБРЫВ СВЯЗИ: возвращаем блок на крюк ---------- */
    if (!res || !res.ok || outcome.aborted) {
        twRestoreBlockToHook();
        if (tw.active && tw.step < len) twPendulumStart(false);
        tw.busy = false;
        towerBusy = false;
        twUpdateUI();
        const err = (res && res.error) || 'Ошибка соединения';
        showAppToast(err);
        hapticNotify('error');
        if (/завершен|не найден/i.test(err)) {
            if (tw.auto.on) twAutoStop();
            twResetToIdle();
            twSetStatus('Игра завершена. Выберите ставку и нажмите GO');
        } else {
            if (tw.auto.on) twAutoStop();
            twSetStatus(`Этаж ${tw.step}/${len} · ${twFmtMult(twCurrentMult())} · нажмите GO`);
        }
        return;
    }

    /* ---------- ПРОИГРЫШ: блок промахнулся и сорвался вниз ---------- */
    if (res.lost) {
        if (typeof sfxLoss === 'function') sfxLoss();
        hapticNotify('error');
        twShakeWorld();
        twShowBadge('ПРОМАХ', 'lose');
        twSetStatus('Блок сорвался! Попробуйте снова');
        twSpawnDust(flight.targetX + bw / 2 + (flight.dir || 1) * bw * 0.35, flight.targetY, bw * 0.6);
        await twWait(reduceMotion ? 60 : 260);
        twResetToIdle();
        twSetStatus('Блок сорвался! Выберите ставку и нажмите GO');
        twAutoContinue();
        return;
    }

    /* ---------- УСПЕХ: блок встаёт этажом, камера едет вверх ---------- */
    const newStep = Math.max(1, Math.min(len, Math.floor(Number(res.step) || (tw.step + 1))));
    const mult = Number(res.multiplier) || Number(list[newStep - 1]) || 1;
    tw.step = newStep;
    tw.winPreview = Number(res.winPreview) || twWinPreview();

    // Возвращаем «летающий» блок на крюк (до следующего броска он будет скрыт)
    twRestoreBlockToHook();
    if (hookWrap) hookWrap.style.transform = '';
    twSyncHangingBlock();
    const blockAfter = twEl('twBlock');
    if (blockAfter) blockAfter.style.opacity = '0';

    const floorEl = twMakeFloor(newStep, len);
    tower.appendChild(floorEl);

    // Сочность: пружина (scaleY), пыль, искры, тряска экрана, звук
    twBounceFloor(floorEl);
    twImpactFx(floorEl);
    twShakeWorld();
    try { if (typeof sfxStep === 'function') sfxStep(newStep); } catch (e) {}
    haptic('medium');

    // Сдвигаем камеру вверх: как только стопка дорастает до точки подвеса крана,
    // башня уезжает вниз ровно настолько, чтобы её верх остался на месте.
    void tower.offsetHeight;
    twSetCamShift(twCamShiftFor(newStep, bh), true);

    twRenderProgress();
    twShowPop(twFmtMult(mult));
    twUpdateUI();
    twSetStatus(`Этаж ${newStep}/${len} · ${twFmtMult(mult)} · ${formatStars(tw.winPreview)} ⭐`);

    await twWait(reduceMotion ? 40 : 430);

    if (newStep < len) {
        // Готовим крюк к следующему блоку: показываем спрайт следующего этажа
        const blockNow = twEl('twBlock');
        twSyncHangingBlock();
        if (blockNow) blockNow.style.opacity = '';
        twPendulumStart(true);
        tw.busy = false;
        towerBusy = false;
        twUpdateUI();
        twSetStatus(`Дальше ${twFmtMult(list[newStep])} · заберите ${formatStars(tw.winPreview)} ⭐`);
        twAutoContinue();
    } else {
        const blockNow = twEl('twBlock');
        if (blockNow) blockNow.style.opacity = '0';
        twPendulumStop(true);
        tw.busy = false;
        towerBusy = false;
        twUpdateUI();
        twSetStatus(`Верх башни! Заберите ${formatStars(tw.winPreview)} ⭐`);
        twAutoContinue();
    }
}

/* ---------- CASHOUT ---------- */
async function twCashout() {
    if (!tw.active || tw.busy || tw.bonusPlaying || tw.step <= 0) return;
    tw.busy = true;
    towerBusy = true;
    twPendulumStop(true);
    twUpdateUI();
    twSetStatus('Забираем выигрыш...');

    const res = await api('/api/tower/cashout', { gameId: tw.gameId });
    if (!res || !res.ok) {
        if (tw.active) twPendulumStart(false);
        tw.busy = false;
        towerBusy = false;
        if (tw.auto.on) twAutoStop();
        twUpdateUI();
        const err = (res && res.error) || 'Не удалось забрать выигрыш';
        showAppToast(err);
        hapticNotify('error');
        if (/завершен|не найден|Пройдите хотя бы/i.test(err)) {
            twResetToIdle();
            twSetStatus('Игра завершена. Выберите ставку и нажмите GO');
        } else {
            twSetStatus(`Этаж ${tw.step}/${twMultList().length} · ${twFmtMult(twCurrentMult())} · заберите ${formatStars(twWinPreview())} ⭐`);
        }
        return;
    }

    const win = Number(res.win) || 0;
    const mult = Number(res.mult) || twCurrentMult();
    if (res.balance !== undefined && res.balance !== null) applyServerBalance(res.balance, true);
    try { handleLiveWinsPayload(res); } catch (e) {}
    twSyncBalance();
    try { if (typeof sfxWin === 'function') sfxWin(); } catch (e) {}
    hapticNotify('success');
    twShakeWorld();

    twShowBadge(`+${formatStars(win)} ⭐`, 'win');
    twShowPop(`+${formatStars(win)} ⭐`, true);

    const tower = twEl('twTower');
    const topFloor = tower && tower.lastElementChild;
    twBurstAt(topFloor || tower);
    if (topFloor) twBounceFloor(topFloor);
    twSetStatus(`Выигрыш +${formatStars(win)} ⭐ за ${twFmtMult(mult)} · этаж ${tw.step}`);

    await twWait(reduceMotion ? 120 : 850);
    twResetToIdle();
    twSetStatus('Выигрыш зачислен! Выберите ставку и нажмите GO');
    twAutoContinue();
}

/* ---------- Сброс ставки ---------- */
function twHandleReset() {
    if (tw.active || tw.busy || tw.bonusPlaying) return;
    if (tw.auto.on) twAutoStop();
    tw.bet = 10;
    tw.step = 0;
    tw.winPreview = 0;
    tw.multipliers = twFallbackTable(tw.difficulty);
    twCancelFlight();
    twPendulumStop(false);
    const tower = twEl('twTower');
    if (tower) tower.innerHTML = '';
    twSetCamShift(0, false);
    twRestoreBlockToHook();
    twSyncHangingBlock();
    const block = twEl('twBlock');
    if (block) block.style.opacity = '';
    const betInput = twEl('twBetInput');
    if (betInput) betInput.value = String(tw.bet);
    const badge = twEl('twResultBadge');
    if (badge) { badge.classList.remove('show', 'win', 'lose'); badge.textContent = ''; }
    const pop = twEl('twMultPop');
    if (pop) pop.classList.remove('show');
    twPendulumStart(true);
    twRenderProgress();
    twUpdateUI();
    twSetStatus('Ставка сброшена. Нажмите GO');
    haptic('light');
}

/* ---------- Выбор сложности ---------- */
function twSetDifficulty(key) {
    if (tw.active || tw.busy || tw.bonusPlaying) return;
    const k = String(key || '').toUpperCase();
    if (!TW_DIFFS[k] || tw.difficulty === k) return;
    tw.difficulty = k;
    tw.step = 0;
    tw.winPreview = 0;
    tw.multipliers = twFallbackTable(k);
    const tower = twEl('twTower');
    if (tower) tower.innerHTML = '';
    twSetCamShift(0, false);
    twSyncHangingBlock();
    const blockEl = twEl('twBlock');
    if (blockEl) blockEl.style.opacity = '';
    twPendulumStop(false);
    twPendulumStart(true);
    const badge = twEl('twResultBadge');
    if (badge) { badge.classList.remove('show', 'win', 'lose'); badge.textContent = ''; }
    twRenderProgress();
    twUpdateUI();
    const d = TW_DIFFS[k];
    twSetStatus(`${d.label} · ${d.N} блоков · шанс ${Math.round(d.p * 100)}% · топ ${twFmtMult(twMultList()[d.N - 1])}`);
    haptic('light');
}

/* ---------- Инициализация и обработчики ---------- */
function twInit() {
    if (tw.ready) return;
    tw.ready = true;
    const view = twEl('towerView');
    if (!view) return;

    twEl('twGoBtn')?.addEventListener('click', () => { twStart(); });
    twEl('twCashoutBtn')?.addEventListener('click', () => { twCashout(); });
    twEl('twResetBtn')?.addEventListener('click', () => { twHandleReset(); });

    twEl('twBetMinus')?.addEventListener('click', () => {
        if (tw.active || tw.busy || tw.bonusPlaying) return;
        tw.bet = twClampBet(tw.bet - 1);
        twUpdateUI();
    });
    twEl('twBetPlus')?.addEventListener('click', () => {
        if (tw.active || tw.busy || tw.bonusPlaying) return;
        tw.bet = twClampBet(tw.bet + 1);
        twUpdateUI();
    });

    const betInput = twEl('twBetInput');
    betInput?.addEventListener('change', () => {
        if (tw.active || tw.busy || tw.bonusPlaying) { betInput.value = String(tw.bet); return; }
        tw.bet = twClampBet(betInput.value);
        betInput.value = String(tw.bet);
        twUpdateUI();
    });
    betInput?.addEventListener('blur', () => {
        if (!tw.active && !tw.busy && !tw.bonusPlaying) tw.bet = twClampBet(betInput.value);
        betInput.value = String(tw.bet);
        twUpdateUI();
    });
    betInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); betInput.blur(); }
    });

    twEl('twQuickBets')?.addEventListener('click', (e) => {
        const btn = e.target.closest?.('button[data-bet]');
        if (!btn || btn.disabled || tw.active || tw.busy || tw.bonusPlaying) return;
        tw.bet = twClampBet(btn.dataset.bet);
        twUpdateUI();
        haptic('light');
    });

    // Сложность
    twEl('twDifficulty')?.addEventListener('click', (e) => {
        const btn = e.target.closest?.('button[data-diff]');
        if (!btn || btn.disabled) return;
        twSetDifficulty(btn.dataset.diff);
    });

    // Buy Bonus
    twEl('twBonusBtn')?.addEventListener('click', () => {
        if (tw.busy || tw.bonusPlaying) return;
        if (tw.active) { showAppToast('Сначала завершите текущий раунд'); return; }
        twShowBonusModal(true);
    });
    twEl('twBonusClose')?.addEventListener('click', () => twShowBonusModal(false));
    twEl('twBonusModal')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) twShowBonusModal(false);
    });
    twEl('twBuyThreeLives')?.addEventListener('click', () => {
        twShowBonusModal(false);
        twStart('threeLives');
    });
    twEl('twBuyBuildCity')?.addEventListener('click', () => {
        twShowBonusModal(false);
        twStart('buildYourCity');
    });

    // Автоигра
    twEl('twAutoBtn')?.addEventListener('click', () => {
        if (tw.bonusPlaying) return;
        if (tw.auto.on) { twAutoStop(); twSetStatus('Автоигра остановлена'); return; }
        if (tw.busy) return;
        twShowAutoModal(true);
    });
    twEl('twAutoClose')?.addEventListener('click', () => twShowAutoModal(false));
    twEl('twAutoModal')?.addEventListener('click', (e) => {
        if (e.target === e.currentTarget) twShowAutoModal(false);
    });
    twEl('twAutoStart')?.addEventListener('click', () => twAutoStartFromModal());
    twEl('twAutoCancel')?.addEventListener('click', () => {
        twAutoStop();
        twShowAutoModal(false);
        twSetStatus('Автоигра остановлена');
    });

    twEl('twSoundBtn')?.addEventListener('click', () => {
        soundOn = !soundOn;
        saveSetting('soundOn', soundOn);
        twUpdateUI();
        if (soundOn) { try { tone(660, 0.08, 'sine', 0.05); } catch (e) {} }
    });
    twEl('twRulesBtn')?.addEventListener('click', () => {
        try { if (typeof rpOpenInfo === 'function') rpOpenInfo('tower'); } catch (e) {}
    });

    window.addEventListener('resize', () => {
        if (currentView === 'tower') {
            twUpdateProgressFill();
            if (!tw.active) {
                const tower = twEl('twTower');
                const bh = twFloorHeight();
                if (tower) twSetCamShift(twCamShiftFor(tw.step, bh), false);
            }
        }
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden || currentView !== 'tower') return;
        if (!tw.active || (!tw.busy && tw.step < twMultList().length)) {
            if (!tw.bonusPlaying && (tw.active || !tw.busy)) twPendulumStart(false);
        }
    });

    if (betInput) tw.bet = twClampBet(betInput.value || tw.bet);
    twSyncHangingBlock();
    twRenderProgress();
    twUpdateUI();
    if (view.style.display !== 'none') twPendulumStart(false);
}

/* ============================================================
   TOWERDASH HOST BRIDGE (towerdash.js читает window.__tdHost)
   ============================================================ */
window.__tdHost = {
    api, formatStars, applyServerBalance, showAppToast, haptic, hapticNotify, saveSetting,
    handleLiveWinsPayload, authUser, rpOpenInfo,
    tw, TW_DIFFS, TW_BONUS, twClampBet, twFallbackTable, twParseList, twMultList,
    twCurrentMult, twWinPreview, twFmtMult,
    get balance() { return balance; },
    set balance(v) { balance = v; },
    get soundOn() { return soundOn; },
    set soundOn(v) { soundOn = !!v; },
    get towerBusy() { return towerBusy; },
    set towerBusy(v) { towerBusy = !!v; },
    get twLastBet() { return twLastBet; },
    set twLastBet(v) { twLastBet = v; },
    get currentView() { return currentView; },
    get reduceMotion() { return reduceMotion; }
};

/* ============================================================
   LOBBY WIRING
   ============================================================ */
document.getElementById('lobbyHeroBtn')?.addEventListener('click', (e) => {
    const action = e.currentTarget.dataset.action;
    if (action === 'deposit') openCashierTab('deposit');
    else {
        closeModals();
        updateDailyQuestUI();
        document.getElementById('bonusQuestModal')?.classList.add('open');
    }
});

document.getElementById('lobbyGameSlots')?.addEventListener('click', () => showView('slots'));
document.getElementById('lobbyGameRocket')?.addEventListener('click', () => showView('rocket'));
document.getElementById('lobbyGamePickaxe')?.addEventListener('click', () => showView('pickaxe'));
document.getElementById('lobbyGameFishing')?.addEventListener('click', () => showView('fishing'));
document.getElementById('lobbyGameTower')?.addEventListener('click', () => showView('tower'));
hdrBackBtn?.addEventListener('click', handleBackNavigation);
{
    const hdrLogoBtn = document.getElementById('hdrLogoBtn');
    const goHomeByLogo = () => {
        haptic('light');
        if (currentView === 'cases') { closeModals(); syncNavChrome(); return; }
        goCases();
    };
    hdrLogoBtn?.addEventListener('click', goHomeByLogo);
    hdrLogoBtn?.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        goHomeByLogo();
    });
}
window.addEventListener('resize', () => {
    if (currentView === 'rocket') resizeRocketCanvas();
    if (currentView === 'cases') casesRecenterWheel();
});
if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
        if (currentView === 'rocket') resizeRocketCanvas();
        if (currentView === 'cases') casesRecenterWheel();
    });
}

document.getElementById('navShopBtn').onclick = () => {
    if (pickaxeBusy || rocketStarting || rocketCashing || towerBusy) { showAppToast('Сначала завершите активный раунд'); return; }
    if (!checkNavLock('home')) return;
    closeModals();
    showView('lobby');
};
document.getElementById('navGameBtn').onclick = () => {
    if (pickaxeBusy || rocketStarting || rocketCashing || towerBusy) { showAppToast('Сначала завершите активный раунд'); return; }
    if (!checkNavLock('home')) return;
    closeModals();
    casesAbortAllAnimations();
    showView('cases');
};
document.getElementById('navWheelBtn').onclick = () => {
    if (pickaxeBusy) { showAppToast('Сначала завершите активный раунд'); return; }
    if (!checkNavLock('bonuses')) return; openBonusWheel();
};
document.getElementById('navBonusBtn').onclick = () => {
    if (pickaxeBusy) { showAppToast('Сначала завершите активный раунд'); return; }
    if (!checkNavLock('bonuses')) return; closeModals(); openBonusesHub();
};
document.getElementById('menuBtn').onclick = () => {
    if (pickaxeBusy) { showAppToast('Сначала завершите активный раунд'); return; }
    if (!checkNavLock('profile')) return; closeModals(); setActiveNav('menuBtn'); document.getElementById('menuModal').classList.add('open'); updateProfileStats(); updateCashbackTimer(); rpRenderProfile();
};

document.getElementById('claimDailyQuestBtn').onclick = async () => {
    if (dailyQuestClaimed) return;
    if (dailyWagered < dailyQuestTarget) { updateDailyQuestUI(); return; }
    const btn = document.getElementById('claimDailyQuestBtn');
    if (btn) btn.disabled = true;
    try {
        const res = await api('/api/bonus/daily-quest');
        if (res.ok) {
            if (res.balance !== undefined) applyServerBalance(res.balance, true);
            userRequiredWager = Number(res.requiredWager ?? userRequiredWager);
            if (res.bonusTargetBalance !== undefined) bonusTargetBalance = Number(res.bonusTargetBalance) || 0;
            dailyQuestClaimed = true;
            updateDailyQuestUI();
            applyBonusServerState(res);
            showBanner(`+${formatStars(res.reward ?? dailyQuestReward)} ⭐ на отложенный бонус за квест!`, 'win', 2600);
            hapticNotify('success');
        } else {
            showBanner(res.error || 'Квест пока не выполнен', 'lose');
            updateDailyQuestUI();
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
        updateDailyQuestUI();
    }
};

document.getElementById('admTabOverview')?.addEventListener('click', () => switchAdminTab('overview'));
document.getElementById('admTabWithdraws')?.addEventListener('click', () => switchAdminTab('withdraws'));
document.getElementById('admTabPlayers')?.addEventListener('click', () => switchAdminTab('players'));
document.getElementById('admTabPromo')?.addEventListener('click', () => switchAdminTab('promo'));
document.getElementById('admTabAccess')?.addEventListener('click', () => switchAdminTab('access'));
        document.getElementById('admTabGifts')?.addEventListener('click', () => switchAdminTab('gifts'));
document.getElementById('adminCreatePromoBtn').onclick = createAdminPromo;
document.getElementById('admPromoType').addEventListener('change', (e) => {
    const wager = document.getElementById('admPromoWager');
    if (wager) wager.value = e.target.value === 'deposit_pct' ? '4' : '6';
});
const admPromoCodeInput = document.getElementById('admPromoCode');
admPromoCodeInput.addEventListener('input', () => {
    const pos = admPromoCodeInput.selectionStart;
    admPromoCodeInput.value = admPromoCodeInput.value.toUpperCase();
    try { admPromoCodeInput.setSelectionRange(pos, pos); } catch (e) {}
});
document.getElementById('admSaveHappyHourBtn').onclick = saveAdminPromoConfig;
document.getElementById('admSavePromoConfigBtn').onclick = saveAdminPromoConfig;

// Admin redesign: promo type segmented control, random code generator, happy hour toggle
function syncAdminPromoTypeUI() {
    const sel = document.getElementById('admPromoType');
    const val = sel?.value === 'deposit_pct' ? 'deposit_pct' : 'stars';
    document.querySelectorAll('#admPromoTypeSeg .adm-seg-btn').forEach(b => b.classList.toggle('active', b.dataset.promoType === val));
    const label = document.getElementById('admPromoValueLabel');
    if (label) label.innerHTML = val === 'deposit_pct' ? 'Значение (% к депозиту)' : 'Значение (звёзды <img class="inline-star" src="goldstar.webp" alt="⭐">)';
}
document.querySelectorAll('#admPromoTypeSeg .adm-seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const sel = document.getElementById('admPromoType');
        if (sel) {
            sel.value = btn.dataset.promoType || 'stars';
            sel.dispatchEvent(new Event('change'));
        }
        syncAdminPromoTypeUI();
    });
});
document.getElementById('admPromoGenBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('admPromoGenBtn');
    if (btn && btn.disabled) return;
    if (btn) btn.disabled = true;
    try {
        const data = await api('/api/admin/promo/generate', {}, 15000);
        if (!data || data.ok === false || !data.code) {
            showAppToast((data && data.error) || 'Не удалось сгенерировать промокод');
            return;
        }
        const input = document.getElementById('admPromoCode');
        if (input) {
            input.value = data.code;
            input.dispatchEvent(new Event('input'));
        }
        showAppToast(`Промокод ${data.code} готов`);
        try { haptic('light'); } catch (e) {}
    } catch (e) {
        showAppToast('Ошибка сети при генерации промокода');
    } finally {
        if (btn) btn.disabled = false;
    }
});
const admHappyHourToggle = document.getElementById('admHappyHourToggle');
const admHappyHourPct = document.getElementById('admHappyHourPct');
admHappyHourToggle?.addEventListener('change', () => {
    if (!admHappyHourPct) return;
    if (admHappyHourToggle.checked) {
        if ((Number(admHappyHourPct.value) || 0) <= 0) {
            const prev = Number(admHappyHourPct.dataset.lastPct || 0);
            admHappyHourPct.value = prev > 0 ? prev : 20;
        }
    } else {
        if ((Number(admHappyHourPct.value) || 0) > 0) admHappyHourPct.dataset.lastPct = admHappyHourPct.value;
        admHappyHourPct.value = '0';
    }
    syncBroadcastTemplate(false);
});
admHappyHourPct?.addEventListener('input', () => {
    if (admHappyHourToggle) admHappyHourToggle.checked = (Number(admHappyHourPct.value) || 0) > 0;
    syncBroadcastTemplate(false);
});
document.getElementById('customDepositInput')?.addEventListener('input', updateFirstDepositPreview);
    document.getElementById('customDepositInput')?.addEventListener('input', updateDepositSubmitBtn);

    // Deposit chips

    // Withdraw chips
    document.querySelectorAll('#withdrawChips .cashier-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const amount = parseInt(chip.dataset.amount, 10);
            document.getElementById('withdrawInput').value = amount;
            document.querySelectorAll('#withdrawChips .cashier-chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            updateWithdrawSubmitBtn();
            setWithdrawError('');
        });
    });

    // Withdraw input
    document.getElementById('withdrawInput')?.addEventListener('input', () => {
        updateWithdrawSubmitBtn();
        setWithdrawError('');
    });

    function updateDepositSubmitBtn() {
        const input = document.getElementById('customDepositInput');
        const btn = document.getElementById('depositSubmitBtn');
        if (input && btn) {
            const amount = Math.floor(Number(input.value) || 0);
            btn.textContent = amount > 0 ? `Оплатить ${amount} звёздами` : 'Оплатить звёздами';
        }
    }

    function updateWithdrawSubmitBtn() {
        const input = document.getElementById('withdrawInput');
        const btn = document.getElementById('withdrawSubmitBtn');
        if (input && btn) {
            const amount = Math.floor(Number(input.value) || 0);
            btn.innerHTML = withGoldStars(amount > 0 ? `Вывести ${amount} ⭐ →` : `Вывести ⭐ →`);
        }
    }
let admSearchTimer = null, admSearchSeq = 0;
document.getElementById('admPlayersSearch')?.addEventListener('input', () => {
    clearTimeout(admSearchTimer);
    admSearchTimer = setTimeout(async () => {
        const input = document.getElementById('admPlayersSearch');
        if (!input) return;
        adminPlayersSearch = (input.value || '').trim();
        adminPlayersOffset = 0;
        adminPlayersHasMore = true;
        await loadAdminPlayers();
    }, 350);
});
document.getElementById('admBackToListBtn').onclick = () => {
    closeModals();
    renderAdminUsersList();
    document.getElementById('adminModal').classList.add('open');
};
// Чипы фильтра игроков
document.getElementById('admPanelPlayers')?.addEventListener('click', (e) => {
    const chip = e.target.closest('.adm-chip');
    if (!chip) return;
    document.getElementById('admPanelPlayers')?.querySelectorAll('.adm-chip').forEach(b => b.classList.remove('active'));
    chip.classList.add('active');
    adminPlayersFilter = chip.dataset.filter || 'all';
    adminPlayersOffset = 0;
    adminPlayersHasMore = true;
    loadAdminPlayers();
});
// Показать ещё
document.getElementById('admPlayersMoreBtn')?.addEventListener('click', () => {
    if (!adminPlayersHasMore || adminPlayersLoading) return;
    adminPlayersOffset += adminPlayersLimit;
    loadAdminPlayers();
});
// Выводы: фильтр и подтверждение
document.getElementById('admPanelWithdraws')?.addEventListener('click', (e) => {
    const seg = e.target.closest('.adm-seg-btn');
    if (seg) {
        document.getElementById('admPanelWithdraws')?.querySelectorAll('.adm-seg-btn').forEach(b => b.classList.remove('active'));
        seg.classList.add('active');
        adminWithdrawsStatus = seg.dataset.wdStatus || 'pending';
        adminWithdrawsOffset = 0;
        adminWithdrawsHasMore = true;
        loadAdminWithdraws();
        return;
    }
    const btn = e.target.closest('[data-wd-id]');
    if (btn) {
        e.stopPropagation();
        const withdrawId = btn.getAttribute('data-wd-id');
        const tgId = btn.getAttribute('data-wd-tgid');
        confirmWithdrawDone(withdrawId, tgId);
    }
});
document.getElementById('admOverviewRefreshBtn')?.addEventListener('click', () => loadAdminOverview(true));
chickenRoot.querySelectorAll('.adm-q').forEach(btn => {
    btn.onclick = () => { document.getElementById('admPlayerAmount').value = btn.dataset.admAmt; };
});
document.getElementById('admPlayerGiveBtn').onclick = () => adminChangePlayerBalance(1);
document.getElementById('admPlayerTakeBtn').onclick = () => adminChangePlayerBalance(-1);
document.getElementById('admGiveGiftBtn')?.addEventListener('click', () => {
    const id = document.getElementById('admGiftSelectedId')?.value || '';
    if (id) adminGiveGift(id);
});
document.getElementById('admPlayerResetBtn').onclick = adminResetPlayerCycle;
document.getElementById('admPlayerResetWagerBtn').onclick = adminResetPlayerWager;

async function confirmWithdrawDone(withdrawId, tgId) {
    if (!withdrawId) return;
    if (!(await tgConfirm(`Подтвердить выплату заявки ${withdrawId}?`))) return;
    try {
        const res = await api('/api/admin/withdraw-done', { withdrawId }, 20000);
        if (res && res.ok) {
            showBanner('Заявка отмечена как выплаченная', 'win', 2000);
            loadAdminWithdraws();
            // Обновить карточку игрока, если открыта
            if (selectedAdminPlayer && String(selectedAdminPlayer.tgId || selectedAdminPlayer.id) === String(tgId)) {
                loadAdminPlayerDetails(adminSelectedUserId());
            }
        } else {
            showBanner(res.error || 'Ошибка', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    }
}

let adminGiftBusy = false;
async function adminGiveGift(giftId) {
    if (!selectedAdminPlayer || adminGiftBusy) return;
    const userId = adminSelectedUserId();
    if (!/^\d+$/.test(userId)) { showBanner('Не удалось определить ID игрока — откройте карточку заново', 'lose'); return; }
    const gift = CASE_GIFTS.find(g => g.id === giftId);
    if (!gift || gift.type === 'stars') { showBanner('Некорректный подарок', 'lose'); return; }
    const giveBtn = document.getElementById('admGiveGiftBtn');
    adminGiftBusy = true;
    if (giveBtn) giveBtn.disabled = true;
    try {
        const res = await api('/api/admin/give-gift', {
            userId,
            username: selectedAdminPlayer.username || '',
            action: 'add',
            giftId
        }, 20000);
        if (res && res.ok) {
            if (Array.isArray(res.casesInventory)) {
                selectedAdminPlayer.casesInventory = res.casesInventory;
                adminRenderPlayerInventory({ casesInventory: res.casesInventory });
            }
            showBanner(`Подарок «${gift.name}» выдан игроку ID ${userId}`, 'win', 2200);
            await loadAdminPlayerDetails(userId);
        } else {
            showBanner((res && res.error) || 'Ошибка выдачи подарка', 'lose');
        }
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    } finally {
        adminGiftBusy = false;
        if (giveBtn) giveBtn.disabled = false;
    }
}

function closeBonusModals() {
    document.getElementById('bonusWheelModal')?.classList.remove('open');
    document.getElementById('bonusCashbackModal')?.classList.remove('open');
    document.getElementById('bonusQuestModal')?.classList.remove('open');
    document.getElementById('bonusPromoModal')?.classList.remove('open');
    document.getElementById('bonusRefModal')?.classList.remove('open');
}

function openBonusesHub() {
    closeBonusModals();
    updateCashbackTimer();
    updateDailyQuestUI();
    updateFirstDepositUI();
    updateReferralCard();
    document.getElementById('topUpModal').classList.add('open');
    setActiveNav('navBonusBtn');
}

const promoRedeemBtn = document.getElementById('promoRedeemBtn');
promoRedeemBtn.onclick = async () => {
    const input = document.getElementById('promoCodeInput');
    const code = String(input?.value || '').trim().toUpperCase();
    if (!code) { showBanner('Введите промокод', 'lose'); return; }
    promoRedeemBtn.disabled = true;
    try {
        const res = await api('/api/promo/redeem', { code });
        if (!res.ok) { showBanner(res.error || 'Промокод не активирован', 'lose'); return; }
        if (res.type === 'stars') {
            applyServerBalance(res.balance, true);
            userRequiredWager = Number(res.requiredWager ?? userRequiredWager);
            if (res.bonusTargetBalance !== undefined) bonusTargetBalance = Number(res.bonusTargetBalance) || 0;
            applyBonusServerState(res);
            showBanner(`+${formatStars(res.amount)} ⭐ на отложенный бонус (отыгрыш x${res.wagerMult})`, 'win', 2600);
        } else if (res.type === 'deposit_pct') {
            pendingDepositPromoPct = Number(res.pct) || 0;
            pendingDepositPromoCode = String(res.code || code);
            updateFirstDepositUI();
            showBanner(`Активирован +${res.pct}% к следующему депозиту!`, 'win', 2600);
        } else if (res.type === 'referral') {
            showBanner('Реферальный код активирован!', 'win', 2600);
        } else {
            showBanner('Промокод активирован!', 'win');
        }
        if (input) input.value = '';
    } catch (e) {
        showBanner('Ошибка сети', 'lose');
    } finally {
        promoRedeemBtn.disabled = false;
    }
};

// Promo code input in bonusPromoModal
const promoCodeInput2 = document.getElementById('promoCodeInput');
if (promoCodeInput2) {
    promoCodeInput2.addEventListener('input', () => {
        const pos = promoCodeInput2.selectionStart;
        promoCodeInput2.value = promoCodeInput2.value.toUpperCase();
        try { promoCodeInput2.setSelectionRange(pos, pos); } catch (e) {}
    });
    promoCodeInput2.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') document.getElementById('promoRedeemBtn')?.click();
    });
}

const soundSwitchEl = document.getElementById('soundSwitch');
if (soundSwitchEl) soundSwitchEl.onclick = () => { soundOn = !soundOn; saveSetting('soundOn', soundOn); document.querySelectorAll('.switch, .settings-switch').forEach(s => s.classList.toggle('on', soundOn)); };
document.querySelectorAll('.switch, .settings-switch').forEach(s => s.classList.toggle('on', soundOn));

// Bottom nav active state management
function setActiveNav(id) {
    document.querySelectorAll('.cr-nav-item').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
}

function closeModals() { 
    chickenRoot.querySelectorAll('.modal-bg').forEach(m => m.classList.remove('open')); 
    const wgs = document.getElementById('withdrawGiftSelection');
    if (wgs) { wgs.style.display = 'none'; wgs.setAttribute('aria-hidden', 'true'); }
    closeSettingsPanel();
}
chickenRoot.querySelectorAll('.modal-bg').forEach(m => m.addEventListener('click', (e) => { if (e.target === m) handleBackNavigation(); }));
document.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    // Если открыто окно TON Connect — Esc закрывает только его, касса остаётся на месте.
    try { if (tonConnUI && tonConnUI.modalState && tonConnUI.modalState.status === 'opened') return; } catch (err) {}
    handleBackNavigation();
});

/* Запоминаем состояние до клика и отслеживаем открытие модалок для истории «Назад» */
document.addEventListener('click', () => {
    navPointerState = { state: captureNavSnapshot(), ts: Date.now() };
}, true);
const navModalObserver = new MutationObserver((records) => {
    records.forEach(record => {
        const el = record.target;
        if (!el.classList || !el.classList.contains('modal-bg')) return;
        if (el.classList.contains('open')) {
            if (!el.dataset.navTracked) {
                el.dataset.navTracked = '1';
                if (!navRestoreInProgress) {
                    const fresh = navPointerState && (Date.now() - navPointerState.ts < 1500);
                    const prev = fresh
                        ? navPointerState.state
                        : { view: currentView || 'lobby', modals: getOpenModalIds().filter(id => id !== el.id) };
                    pushNavState(prev);
                }
            }
        } else {
            delete el.dataset.navTracked;
        }
    });
    syncNavChrome();
});
document.querySelectorAll('#chickenScreen .modal-bg').forEach(m => {
    navModalObserver.observe(m, { attributes: true, attributeFilter: ['class'] });
});
syncNavChrome();

setInterval(() => { if (!document.hidden && currentView === 'lobby') fetchLiveWins(); }, 20000);

/* ---- Локальная статистика за 30 дней (хранится на устройстве) ---- */
const RP_DAYS = 30;
let rpMem = [];
const rpPending = {};

/* ===== FX-хелперы (используются кейсами, апгрейдом и рыбалкой) ===== */

const SGFx = (() => {
    let layer = null;
    function getLayer() {
        if (layer && layer.isConnected) return layer;
        layer = document.getElementById('sgFxLayer');
        if (!layer) {
            layer = document.createElement('div');
            layer.id = 'sgFxLayer';
            layer.setAttribute('aria-hidden', 'true');
            document.body.appendChild(layer);
        }
        return layer;
    }
    function burst(x, y, opts = {}) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        const l = getLayer();
        const colors = opts.colors || ['#ffd166', '#ffe9a6', '#ffb020', '#7dffc0', '#ffffff'];
        // В облегчённом режиме меньше DOM-частиц, визуально тот же праздник.
        const count = Math.max(1, Math.round((opts.count || 16) * (PERF.lite ? 0.55 : 1)));
        const spread = opts.spread == null ? 70 : opts.spread;
        const gravity = opts.gravity == null ? 110 : opts.gravity;
        const dur = opts.duration || 720;
        for (let i = 0; i < count; i++) {
            const p = document.createElement('span');
            p.className = 'sg-fx-p';
            const size = (opts.minSize || 4) + Math.random() * (opts.sizeVar == null ? 5 : opts.sizeVar);
            const shape = opts.shape || (Math.random() < .35 ? 'star' : 'dot');
            p.style.left = `${x}px`;
            p.style.top = `${y}px`;
            p.style.width = `${size}px`;
            p.style.height = `${size}px`;
            p.style.marginLeft = `${-size / 2}px`;
            p.style.marginTop = `${-size / 2}px`;
            p.style.background = colors[(Math.random() * colors.length) | 0];
            p.style.color = p.style.background;
            p.style.boxShadow = `0 0 ${6 + size}px currentColor`;
            if (shape === 'star') {
                p.style.clipPath = 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)';
                p.style.borderRadius = '1px';
            } else if (shape === 'diamond') {
                p.style.borderRadius = '1px';
                p.style.transform = 'rotate(45deg)';
            } else {
                p.style.borderRadius = '50%';
            }
            const up = opts.up != null && Math.random() < opts.up;
            const a = up ? (-Math.PI / 2 + (Math.random() - .5) * 1.5) : Math.random() * Math.PI * 2;
            const dist = spread * (0.35 + Math.random() * 0.85);
            const dx = Math.cos(a) * dist;
            const dy = Math.sin(a) * dist - (opts.lift || 0);
            const rot = (Math.random() - .5) * 420;
            const d = dur * (0.7 + Math.random() * 0.45);
            l.appendChild(p);
            if (!p.animate) { p.remove(); continue; }
            const anim = p.animate([
                { transform: `translate3d(0, 0, 0) scale(1) rotate(0deg)`, opacity: 1 },
                { transform: `translate3d(${dx * .72}px, ${dy * .72 + gravity * .1}px, 0) scale(1.06) rotate(${rot * .65}deg)`, opacity: 1, offset: .55 },
                { transform: `translate3d(${dx}px, ${dy + gravity}px, 0) scale(.32) rotate(${rot}deg)`, opacity: 0 }
            ], { duration: d, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
            const cleanup = () => p.remove();
            anim.onfinish = cleanup;
            anim.oncancel = cleanup;
        }
    }
    function ring(x, y, opts = {}) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        const l = getLayer();
        const r0 = opts.from || 12;
        const r1 = opts.to || 150;
        const dur = opts.duration || 560;
        const op = opts.opacity == null ? .9 : opts.opacity;
        const el = document.createElement('span');
        el.className = 'sg-fx-ring';
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        el.style.width = `${r1 * 2}px`;
        el.style.height = `${r1 * 2}px`;
        el.style.marginLeft = `${-r1}px`;
        el.style.marginTop = `${-r1}px`;
        el.style.border = `${opts.width || 3}px solid ${opts.color || '#ffd166'}`;
        if (!PERF.lite) el.style.boxShadow = `0 0 18px ${opts.color || '#ffd166'}, inset 0 0 12px ${opts.color || '#ffd166'}`;
        el.style.transform = `scale(${r0 / r1})`;
        el.style.opacity = String(op);
        l.appendChild(el);
        if (!el.animate) { el.remove(); return; }
        const anim = el.animate([
            { transform: `scale(${r0 / r1})`, opacity: op },
            { transform: 'scale(1)', opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(.12,.72,.25,1)', fill: 'forwards' });
        const cleanup = () => el.remove();
        anim.onfinish = cleanup;
        anim.oncancel = cleanup;
    }
    function burstAt(el, opts = {}) {
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (!r.width && !r.height) return;
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (opts.ring) ring(x, y, opts.ring === true ? {} : opts.ring);
        burst(x, y, opts);
    }
    function flash(el, kind) {
        if (!el) return;
        el.classList.remove('is-win', 'is-lose');
        void el.offsetWidth;
        el.classList.add(kind === 'lose' ? 'is-lose' : 'is-win');
    }
    function pulse(el, scale = 1.22) {
        if (!el || !el.animate) return;
        el.animate([
            { transform: 'scale(1)' },
            { transform: `scale(${scale})` },
            { transform: 'scale(1)' }
        ], { duration: 360, easing: 'cubic-bezier(.2,.8,.25,1)' });
    }
    function shake(el, cls = 'sg-shake') {
        if (!el || !el.classList) return;
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
        setTimeout(() => el.classList.remove(cls), 560);
    }
    return { burst, burstAt, ring, flash, pulse, shake };
})();

function sgApplyUserData(data, animate = true) {
    if (!data) return;
    if (data.balance !== undefined && data.balance !== null) applyServerBalance(data.balance, animate);
    if (data.totalWagered !== undefined) userWagered = Number(data.totalWagered) || userWagered;
    if (data.dailyWagered !== undefined) { dailyWagered = Number(data.dailyWagered) || 0; updateDailyQuestUI(); }
    if (data.requiredWager !== undefined) userRequiredWager = Number(data.requiredWager) || 0;
    if (data.bonusTargetBalance !== undefined) bonusTargetBalance = Number(data.bonusTargetBalance) || 0;
    try { updateWithdrawWagerBox(); } catch (e) {}
    try { handleLiveWinsPayload(data); } catch (e) {}
}

/* ============================================================
   ИГРЫ: SLOTS 3x3 (клиент)
   ============================================================ */
const SG = {
    slots: { bet: 10, grid: [], winningLines: [], totalMult: 0, win: 0, active: false, busy: false, history: [] }
};
const SG_GAMES = ['slots'];
let slotsSpinning = false;
let slotsAuto = false, slotsTurbo = false, slotsTimer = 0;

/* ===== Общие хелперы игр ===== */
function sgStar() { return '<img class="inline-star" src="goldstar.webp" alt="⭐">'; }
function sgFmtNum(n) { return Number(n || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 }); }
function sgTier(mult) { return mult >= 10 ? 'tier-high' : (mult >= 2 ? 'tier-mid' : 'tier-low'); }
function sgRequireAuth() {
    if (!tg?.initData) { showAppToast('Откройте игру в Telegram'); return false; }
    return true;
}
function sgCheckBet(bet) {
    if (!Number.isFinite(bet) || bet < 1) { showAppToast('Минимальная ставка — 1 ⭐'); return false; }
    if (bet > 150) { showAppToast('Максимальная ставка — 150 ⭐'); return false; }
    if (bet > balance) { openCashierTab('deposit'); showAppToast('Пополните баланс для игры'); return false; }
    return true;
}
function sgRenderHistory(game) {
    const el = document.getElementById(game + 'HistoryStrip');
    if (!el) return;
    const list = SG[game].history || [];
    if (!list.length) { el.innerHTML = '<span class="sg-hist-empty">Пока нет результатов</span>'; return; }
    el.innerHTML = list.slice(0, 14).map(it => `<span class="rocket-hist-chip ${it.cls || sgTier(it.mult || 0)}">${it.label}</span>`).join('');
}
function sgPushHistory(game, item) {
    SG[game].history.unshift(item);
    SG[game].history = SG[game].history.slice(0, 14);
    sgRenderHistory(game);
}

function sgSyncAll(game, forceInput) {
    const st = SG[game];
    if (!st) return;
    const inp = document.getElementById(game + 'BetInput');
    if (inp && (forceInput || document.activeElement !== inp)) inp.value = String(Math.floor(st.bet));
    document.querySelectorAll(`.sg-bet-chip[data-game="${game}"]`).forEach(b => {
        const raw = b.dataset.sgBet;
        b.classList.toggle('on', raw !== 'all' && Number(raw) === Math.floor(st.bet));
    });
    if (game === 'slots') slSyncBtn();
}

/* ===== Общие обработчики ===== */
document.querySelectorAll('.sg-bet-chip').forEach(btn => {
    btn.addEventListener('click', () => {
        const game = btn.dataset.game;
        if (!game || !SG[game] || SG[game].active || SG[game].busy) return;
        const raw = btn.dataset.sgBet;
        let val = raw === 'all' ? Math.min(150, Math.floor(Number(balance) || 0)) : Number(raw);
        val = Math.min(150, Math.max(1, Math.floor(val || 1)));
        SG[game].bet = val;
        sgSyncAll(game, true);
        haptic('light');
    });
});
SG_GAMES.forEach(game => {
    const inp = document.getElementById(game + 'BetInput');
    inp?.addEventListener('input', () => {
        const st = SG[game];
        if (st.active || st.busy) return;
        const v = Math.floor(Number(inp.value) || 0);
        if (v >= 1 && v <= 150) st.bet = v;
        sgSyncAll(game, false);
    });
    inp?.addEventListener('blur', () => sgSyncAll(game, true));
});
document.querySelectorAll('.sg-sound-btn').forEach(btn => btn.addEventListener('click', () => {
    soundOn = !soundOn;
    saveSetting('soundOn', soundOn);
    document.querySelectorAll('.switch, .settings-switch').forEach(s => s.classList.toggle('on', soundOn));
    document.getElementById('rocketSoundBtn')?.classList.toggle('active', soundOn);
    document.querySelectorAll('.sg-sound-btn').forEach(b => b.classList.toggle('active', soundOn));
    try { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light'); } catch (e) {}
}));
document.querySelectorAll('.sg-info-btn').forEach(btn => btn.addEventListener('click', () => {
    try {
        if (btn.dataset.sgInfo === 'slots') openSlotsPaytable();
        else rpOpenInfo(btn.dataset.sgInfo);
    } catch (e) {}
}));

/* ===== Star Slots 3?3 ===== */
const SL_IMG = { wild: 'goldstar.webp', pepe: 'gift_pepe.webp', diamond: 'gift_diamond.webp', trophy: 'gift_trophy.webp', cake: 'gift_cake.webp', rose: 'gift_rose.webp', bear: 'gift_bear.webp' };
// Предзагрузка символов, чтобы барабаны не крутились пустыми при медленной сети.
const slPreload = Object.values(SL_IMG).map(src => { const img = new Image(); img.src = src; return img; });
const SL_LINES = [[0,1,2], [3,4,5], [6,7,8], [0,4,8], [2,4,6]];
const SL_LINE_COLORS = [
    { hex: '#3DF5A0', rgb: '61,245,160' },
    { hex: '#5EEAD4', rgb: '94,234,212' },
    { hex: '#7DD3FC', rgb: '125,211,252' },
    { hex: '#A3E635', rgb: '163,230,53' },
    { hex: '#C4B5FD', rgb: '196,181,253' }
];
const SL_MIN_BET = 1, SL_MAX_BET = 150, SL_BET_STEP = 1;
const slReels = [...document.querySelectorAll('.sl-reel')];
let slGrid = ['bear','rose','cake','trophy','wild','diamond','cake','pepe','bear'];
const slRandom = () => { const k = Object.keys(SL_IMG); return k[Math.random() * k.length | 0]; };
const slCells = list => list.map(id => `<div class="sl-cell"><img src="${SL_IMG[id] || SL_IMG.bear}" alt="${id}"></div>`).join('');
const slColumn = (grid, c) => [grid[c], grid[c + 3], grid[c + 6]];
slReels.forEach((r, c) => r.firstElementChild.innerHTML = slCells(slColumn(slGrid, c)));

function slBetLocked() { return slotsSpinning || slotsAuto || !!SG.slots.busy; }
function slSyncBetControls() {
    const locked = slBetLocked();
    ['slotsBetMinus', 'slotsBetPlus', 'slotsBetMax', 'slotsBetInput'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = locked;
    });
    document.querySelector('#slotsView .sl-bet-panel')?.classList.toggle('is-locked', locked);
}
function slApplyBet(value) {
    const v = Math.min(SL_MAX_BET, Math.max(SL_MIN_BET, Math.floor(Number(value) || 0)));
    SG.slots.bet = v;
    const inp = document.getElementById('slotsBetInput');
    if (inp) inp.value = String(v);
    slSyncBtn();
    return v;
}
function slCurrentBet() {
    const inp = document.getElementById('slotsBetInput');
    const raw = inp ? Math.floor(Number(inp.value)) : NaN;
    return Number.isFinite(raw) && raw >= SL_MIN_BET && raw <= SL_MAX_BET ? raw : Math.floor(Number(SG.slots.bet) || SL_MIN_BET);
}
function slSyncBtn() {
    const b = document.getElementById('slotsSpinBtn');
    if (!b) return;
    b.disabled = SG.slots.busy && !slotsAuto;
    b.classList.toggle('is-stop', slotsAuto);
    b.innerHTML = slotsAuto ? 'СТОП' : SG.slots.busy ? 'Вращение…' : `КРУТИТЬ • ${formatStars(SG.slots.bet)} ${sgStar()}`;
    document.getElementById('slotsAutoBtn').setAttribute('aria-pressed', slotsAuto);
    slSyncBetControls();
}
function slStopAuto() { slotsAuto = false; clearTimeout(slotsTimer); slSyncBtn(); }
function slStatus(text, win) {
    const el = document.getElementById('slotsStatus');
    el.innerHTML = text;
    el.classList.toggle('win', !!win);
    el.classList.toggle('lose', !win && /^Мимо/.test(String(text || '')));
}
let slLastWinLines = null, slWinResizeTimer = 0;
function slClearWin() {
    const winEl = document.querySelector('#slotsView .sl-window');
    if (winEl) winEl.classList.remove('has-win');
    document.querySelectorAll('#slotsView .sl-cell.hit').forEach(e => e.classList.remove('hit'));
    const svg = document.getElementById('slotsLinesSvg');
    if (svg) svg.innerHTML = '';
    slLastWinLines = null;
}
function slDrawWinLines(list, animate = true) {
    const winEl = document.querySelector('#slotsView .sl-window');
    const svg = document.getElementById('slotsLinesSvg');
    if (!svg || !winEl) return;
    slLastWinLines = Array.isArray(list) ? list.slice() : [];
    svg.innerHTML = '';
    const seen = new Set();
    const lines = [];
    (list || []).map(slLine).filter(Boolean).forEach((line, k) => {
        if (!Array.isArray(line) || line.length !== 3) return;
        const key = line.join('-');
        if (seen.has(key)) return;
        seen.add(key);
        const idx = SL_LINES.findIndex(l => l.join(',') === line.join(','));
        lines.push({ line, color: SL_LINE_COLORS[(idx >= 0 ? idx : k) % SL_LINE_COLORS.length] });
    });
    if (!lines.length) return;
    if (animate) winEl.classList.add('has-win');
    lines.forEach(({ line }) => line.forEach(i => {
        const cell = slReels[i % 3]?.querySelectorAll('.sl-cell')[Math.floor(i / 3)];
        if (cell) cell.classList.add('hit');
    }));
    const base = winEl.getBoundingClientRect();
    const W = Math.round(base.width) || 300, H = Math.round(base.height) || 300;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    const centerOf = i => {
        const cell = slReels[i % 3]?.querySelectorAll('.sl-cell')[Math.floor(i / 3)];
        if (!cell) return null;
        const r = cell.getBoundingClientRect();
        return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2, w: r.width };
    };
    const GOLD = { hex: '#3DF5A0', core: '#EAFFF5' };
    let defs = '<defs>';
    lines.forEach((_, k) => {
        defs += `<filter id="slGlow${k}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    });
    defs += '</defs>';
    const body = lines.map(({ line }, k) => {
        const pts = [...line].sort((a, b) => (a % 3) - (b % 3) || Math.floor(a / 3) - Math.floor(b / 3)).map(centerOf).filter(Boolean);
        if (!pts.length) return '';
        let len = 0;
        for (let j = 1; j < pts.length; j++) len += Math.hypot(pts[j].x - pts[j - 1].x, pts[j].y - pts[j - 1].y);
        const cw = pts[0].w || 60;
        const points = pts.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');
        const dots = pts.map((p, j) => {
            const dr = (cw * 0.19).toFixed(2), cr = Math.max(3, cw * 0.052).toFixed(2);
            return `<g class="sl-ln-dot" style="--d:${140 + k * 60 + j * 150}ms"><circle class="sl-dot-ring" cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${dr}"/><circle class="sl-dot-core" cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="${cr}"/></g>`;
        }).join('');
        return `<g class="sl-ln-group" style="--lc:${GOLD.hex};--lc2:${GOLD.core};--ln:${len.toFixed(1)}">` +
            `<polyline class="sl-ln-glow" points="${points}" stroke-dasharray="${len.toFixed(1)}" stroke-dashoffset="${len.toFixed(1)}" filter="url(#slGlow${k})"/>` +
            `<polyline class="sl-ln-core" points="${points}" stroke-dasharray="${len.toFixed(1)}" stroke-dashoffset="${len.toFixed(1)}"/>` +
            dots + `</g>`;
    }).join('');
    svg.innerHTML = defs + body;
    if (!animate) {
        svg.querySelectorAll('.sl-ln-glow, .sl-ln-core').forEach(el => { el.style.transition = 'none'; el.style.strokeDashoffset = '0'; });
        svg.querySelectorAll('.sl-ln-dot circle').forEach(el => { el.style.animation = 'none'; el.style.opacity = '1'; });
        return;
    }
    void svg.getBoundingClientRect();
    requestAnimationFrame(() => {
        svg.querySelectorAll('.sl-ln-glow, .sl-ln-core').forEach(el => {
            el.style.strokeDashoffset = '0';
        });
    });
}
window.addEventListener('resize', () => {
    if (!slLastWinLines || !slLastWinLines.length) return;
    clearTimeout(slWinResizeTimer);
    slWinResizeTimer = setTimeout(() => {
        if (document.getElementById('slotsView')?.style.display === 'none') return;
        slDrawWinLines(slLastWinLines, false);
    }, 120);
});
const slReelAnims = [null, null, null];
const SL_RARE = ['wild', 'pepe', 'diamond', 'trophy'];
document.head.insertAdjacentHTML('beforeend', `<style>
.sl-window.is-tease{animation:slTease .42s ease-in-out infinite alternate}
.sl-window.is-tease .sl-reel:nth-child(3){background:rgba(255,206,84,.12)}
@keyframes slTease{from{box-shadow:0 0 0 2px #ffce54,0 0 10px 1px rgba(255,206,84,.35)}to{box-shadow:0 0 0 3px #ffe29a,0 0 28px 8px rgba(255,206,84,.75)}}
</style>`);
// Интрига: на 1-м и 2-м барабанах одной линии выпали совпадающие редкие символы (с учётом WILD).
function slIsTease(grid) {
    return SL_LINES.some(line => {
        const [a, b] = [...line].sort((x, y) => (x % 3) - (y % 3)).map(i => grid[i]);
        return SL_RARE.includes(a) && SL_RARE.includes(b) && (a === b || a === 'wild' || b === 'wild');
    });
}

// Бесконечное вращение барабана: стартует мгновенно по нажатию кнопки, без ожидания сервера.
// Возвращает { stop(target, durationMs) } — плавно тормозит и останавливает на нужной колонке.
function slStartReelLoop(c, turbo = false, startDelay = 0) {
    const reel = slReels[c];
    const strip = reel.firstElementChild;
    const cellH = Math.max(1, reel.clientHeight / 3);
    const LOOP = 24;

    const base = [...slColumn(slGrid, c), ...Array.from({ length: LOOP - 3 }, slRandom)];
    const list = [...base, ...base, ...base];
    const loopH = LOOP * cellH;

    const render = ids => {
        strip.style.height = (ids.length * cellH) + 'px';
        strip.innerHTML = slCells(ids);
        strip.querySelectorAll('.sl-cell').forEach(cell => { cell.style.height = cellH + 'px'; });
    };
    const move = pos => { strip.style.transform = `translate3d(0,${pos.toFixed(2)}px,0)`; };

    let y = -loopH; // видна текущая колонка: старт без смены картинки
    render(list);
    move(y);
    reel.classList.add('is-spinning');

    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speedCells = reduce ? 10 : (turbo ? 38 : 24);
    const speed = cellH * speedCells / 1000; // px/ms

    let mode = 'delay';
    let raf = 0;
    let lastTs = 0;
    let stopCfg = null;
    let resolveStop = null;
    let settled = false;
    let startTimer = 0;
    let watchdog = 0;

    const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(startTimer);
        clearTimeout(watchdog);
        cancelAnimationFrame(raf);
        raf = 0;
        mode = 'done';
        strip.getAnimations?.().forEach(an => an.cancel());
        strip.style.height = '';
        strip.style.transform = '';
        strip.style.filter = '';
        strip.innerHTML = slCells(stopCfg.target);
        reel.classList.remove('is-spinning');
        slReelAnims[c] = null;
        try {
            tone(160 + c * 35, 0.08, 'sine', 0.06);
            haptic('light');
        } finally {
            if (resolveStop) resolveStop();
        }
    };

    const frame = now => {
        if (!lastTs) lastTs = now;
        const dt = Math.min(48, Math.max(0, now - lastTs));
        lastTs = now;
        let speedNow = speed;

        if (mode === 'delay') { raf = requestAnimationFrame(frame); return; }

        if (mode === 'loop') {
            y += speed * dt; // сверху вниз
            if (y >= 0) y -= loopH;
        } else {
            const elapsed = Math.max(0, now - stopCfg.t0time);
            const { T, tc, td, y0, yEnd } = stopCfg;
            if (elapsed >= T) {
                y = yEnd;
                move(y);
                strip.style.filter = '';
                mode = 'settle';
                raf = 0;
                if (typeof strip.animate !== 'function') { finish(); return; }
                const hop = Math.min(14, Math.max(5, cellH * 0.1));
                const settle = strip.animate(
                    [0, 1, -0.4, 0.15, 0].map(f => ({ transform: `translate3d(0,${yEnd + hop * f}px,0)` })),
                    { duration: 300, easing: 'ease-out' }
                );
                if (settle?.finished) settle.finished.catch(() => {}).then(finish);
                else setTimeout(finish, 300);
                return;
            }
            if (elapsed < tc) {
                y = y0 + speed * elapsed;
            } else {
                const yBrake = y0 + speed * tc;
                const u = Math.min(1, (elapsed - tc) / td);
                y = yBrake + (yEnd - yBrake) * (1 - Math.pow(1 - u, 3));
                speedNow = 3 * (yEnd - yBrake) / td * Math.pow(1 - u, 2);
            }
        }

        move(y);
        const blur = Math.min(3, speedNow * 0.85);
        strip.style.filter = blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : '';
        raf = requestAnimationFrame(frame);
    };

    const start = () => {
        if (mode !== 'delay') return;
        mode = 'loop';
        if (!raf) raf = requestAnimationFrame(frame);
    };

    if (startDelay > 0) {
        startTimer = setTimeout(start, startDelay);
        raf = requestAnimationFrame(frame);
    } else {
        start();
    }

    const anim = {
        stop(target, durationMs) {
            return new Promise(resolve => {
                if (mode === 'delay') { clearTimeout(startTimer); start(); }
                if (mode !== 'loop') { resolve(); return; }

                const T = Math.max(250, Number(durationMs) || 900);
                // 4 видимые сейчас ячейки переносятся в конец новой ленты с тем же смещением.
                const pos = -y / cellH;
                const top = Math.floor(pos);
                const frac = pos - top;
                const visible = list.slice(top, top + 4);
                const pads = Math.max(1, Math.round(speed / cellH * T * 0.5 - 3 - frac));
                // [запас под отскок, результат, промежуточные, видимые сейчас]
                render([slRandom(), ...target, ...Array.from({ length: pads }, slRandom), ...visible]);
                const yEnd = -cellH;
                const y0 = -(4 + pads + frac) * cellH;
                y = y0;
                move(y);

                const D = yEnd - y0;
                let tc = 0, td = T;
                if (D > speed * T / 3 && D < speed * T) {
                    td = 1.5 * (T - D / speed);
                    tc = T - td;
                }
                stopCfg = { target, T, tc, td, y0, yEnd, t0time: performance.now() };
                mode = 'stop';
                resolveStop = resolve;
                watchdog = setTimeout(finish, T + 1000);
            });
        }
    };
    slReelAnims[c] = anim;
    return anim;
}
function slLine(w) {
    if (Array.isArray(w)) return w.length === 3 ? w : undefined;
    if (typeof w === 'number') return SL_LINES[w];
    if (!w) return undefined;
    for (const key of ['cells', 'positions', 'line']) {
        if (Array.isArray(w[key]) && w[key].length === 3) return w[key];
    }
    const idx = w.lineIndex ?? (typeof w.line === 'number' ? w.line : w.index);
    return Number.isInteger(idx) ? SL_LINES[idx] : undefined;
}
async function slotsSpin() {
    if (slotsSpinning) return;
    clearTimeout(slotsTimer);
    if (document.getElementById('slotsView').style.display === 'none') return slStopAuto();
    const bet = Math.floor(Number(document.getElementById('slotsBetInput').value));
    if (!sgRequireAuth() || !sgCheckBet(bet)) return slStopAuto();
    slotsSpinning = SG.slots.busy = true;

    const winEl = document.querySelector('#slotsView .sl-window');
    const runners = [];
    let debited = false;   // ставка визуально списана
    let confirmed = false; // сервер подтвердил спин
    const stopReels = (grid, durations) =>
        Promise.all(runners.map((r, c) => r.stop(slColumn(grid, c), durations[c])));
    const rollback = () => {
        if (debited && !confirmed) { debited = false; updateBalanceUI(balance + bet, true); }
    };

    try {
        SG.slots.bet = bet;
        sgSyncAll('slots', true);
        slClearWin();
        winEl?.classList.add('is-spinning');
        slStatus('Крутите барабаны');

        // Барабаны стартуют сразу по клику, не дожидаясь сервера.
        const spinStart = performance.now();
        for (let c = 0; c < 3; c++) runners.push(slStartReelLoop(c, slotsTurbo, c * 100));
        updateBalanceUI(balance - bet, true);
        debited = true;

        const res = await api('/api/slots/spin', { bet });
        if (!res?.ok || !Array.isArray(res.grid) || res.grid.length !== 9) {
            rollback();
            showAppToast(res?.error || 'Не удалось сделать спин');
            slotsAuto = false;
            const kErr = slotsTurbo ? 0.6 : 1;
            await stopReels(slGrid, [340, 410, 480].map(d => d * kErr));
            return;
        }
        confirmed = true;

        const grid = res.grid.map(x => String(x?.id ?? x));
        const tease = slIsTease(grid);
        const k = slotsTurbo ? 0.45 : 1;
        // Минимальное время вращения, чтобы мгновенный ответ сервера не «съедал» анимацию.
        const minSpin = slotsTurbo ? 300 : 650;
        const waitSpin = Math.max(0, minSpin - (performance.now() - spinStart));
        if (waitSpin > 0) await new Promise(r => setTimeout(r, waitSpin));
        const stops = [800, 1120, 1480].map(d => d * k);
        if (tease) stops[2] = stops[1] + (slotsTurbo ? 700 : 1600);
        const runs = runners.map((r, c) => r.stop(slColumn(grid, c), stops[c]));
        if (tease) {
            // Рамка загорается, когда два первых барабана уже встали.
            Promise.all(runs.slice(0, 2)).then(() => {
                if (!slotsSpinning) return;
                winEl?.classList.add('is-tease');
                slReels[2].classList.add('tease');
                [440, 554, 659, 880].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, i * 0.11));
                haptic('medium');
            });
        }
        await Promise.all(runs);
        winEl?.classList.remove('is-tease');
        slReels[2].classList.remove('tease');
        slGrid = grid;
        sgApplyUserData(res, true);
        updateDailyQuestUI();
        const win = Number(res.win) || 0;
        const mult = Number(res.totalMult) || 0;
        if (win > 0) {
            slDrawWinLines(res.winningLines || []);
            SGFx.burstAt(winEl);
            sfxWin();
            hapticNotify('success');
            slStatus(`+${formatStars(win)} ${sgStar()} (x${mult})`, true);
        } else slStatus('Мимо!');
        sgPushHistory('slots', { mult, label: win > 0 ? `x${mult}` : 'x0', cls: win > 0 ? sgTier(mult) : 'sg-loss' });
    } catch (e) {
        console.error('slotsSpin:', e);
        slotsAuto = false;
        rollback();
        showAppToast('Ошибка при вращении');
        slStatus('Крутите барабаны');
        try { await stopReels(slGrid, [300, 360, 420]); } catch (stopErr) { console.error(stopErr); }
    } finally {
        slotsSpinning = SG.slots.busy = false;
        slReels[2].classList.remove('tease');
        winEl?.classList.remove('is-spinning', 'is-tease');
        sgSyncAll('slots', false);
        if (slotsAuto) slotsTimer = setTimeout(slotsSpin, 650);
    }
}
function openSlotsPaytable() {
    const modal = document.getElementById('infoModal');
    const titleEl = document.getElementById('infoModalTitle');
    const bodyEl = document.getElementById('infoModalBody');
    if (!modal || !titleEl || !bodyEl) return;
    const lineNames = ['Верхняя', 'Средняя', 'Нижняя', 'Диаг. 1', 'Диаг. 2'];
    const linesHtml = SL_LINES.map((line, idx) => {
        const col = SL_LINE_COLORS[idx % SL_LINE_COLORS.length];
        const cells = Array.from({ length: 9 }, (_, i) => {
            const hit = line.includes(i);
            return `<span${hit ? ` class="hit" style="--lc:${col.hex};--lcr:${col.rgb}"` : ''}></span>`;
        }).join('');
        const pts = [...line].sort((a, b) => (a % 3) - (b % 3) || Math.floor(a / 3) - Math.floor(b / 3));
        const points = pts.map(i => `${(i % 3) * 10 + 5},${Math.floor(i / 3) * 10 + 5}`).join(' ');
        const dots = pts.map(i => `<circle cx="${(i % 3) * 10 + 5}" cy="${Math.floor(i / 3) * 10 + 5}" r="1.15" fill="${col.hex}"/>`).join('');
        return `<div class="sl-pt-lineitem"><div class="sl-pt-grid">${cells}<svg viewBox="0 0 30 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" fill="none" stroke="${col.hex}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="filter:drop-shadow(0 0 1.4px ${col.hex})"/>${dots}</svg></div><span class="sl-pt-linename">${lineNames[idx]}</span></div>`;
    }).join('');
    const payRows = [
        { img: SL_IMG.wild, name: 'WILD', mult: 'x60', note: 'заменяет любой символ', featured: true },
        { img: SL_IMG.pepe, name: 'Пепе', mult: 'x75' },
        { img: SL_IMG.diamond, name: 'Алмаз', mult: 'x15' },
        { img: SL_IMG.trophy, name: 'Трофей', mult: 'x6' },
        { img: SL_IMG.cake, name: 'Торт', mult: 'x3' },
        { img: SL_IMG.rose, name: 'Роза', mult: 'x1.8' },
        { img: SL_IMG.bear, name: 'Медвежонок', mult: 'x1.4' }
    ];
    const rowsHtml = payRows.map(r => `<div class="sl-pt-row${r.featured ? ' featured' : ''}"><span class="sl-pt-sym"><span class="sl-pt-ico"><img src="${r.img}" alt="${r.name}" loading="lazy"></span><span class="sl-pt-name">${r.name}${r.note ? `<small>${r.note}</small>` : ''}</span></span><b class="sl-pt-mult">${r.mult}</b></div>`).join('');
    titleEl.textContent = 'Линии и выплаты';
    bodyEl.innerHTML = `<div class="sl-pt"><div class="sl-pt-sec">5 выигрышных линий</div><div class="sl-pt-lines">${linesHtml}</div><div class="sl-pt-sec">Выплаты за 3 в ряд</div><div class="sl-pt-table"><div class="sl-pt-row sl-pt-head"><span>Символ</span><span>3 в ряд</span></div>${rowsHtml}</div><div class="sl-pt-note">WILD заменяет любой символ. Множитель умножается на ставку.</div></div>`;
    modal.classList.add('open');
}
document.getElementById('slotsSpinBtn').addEventListener('click', () => slotsAuto ? slStopAuto() : slotsSpin());
document.getElementById('slotsAutoBtn').addEventListener('click', () => {
    if (slotsAuto) return slStopAuto();
    slotsAuto = true;
    slSyncBtn();
    slotsSpin();
});
document.getElementById('slotsTurbo').addEventListener('click', e => {
    slotsTurbo = !slotsTurbo;
    e.currentTarget.setAttribute('aria-pressed', slotsTurbo);
});
document.getElementById('slotsPaytableBtn')?.addEventListener('click', () => {
    openSlotsPaytable();
    try { haptic('light'); } catch (e) {}
});
document.getElementById('slotsBetMinus')?.addEventListener('click', () => {
    if (slBetLocked()) return;
    slApplyBet(Math.max(SL_MIN_BET, slCurrentBet() - SL_BET_STEP));
    haptic('light');
});
document.getElementById('slotsBetPlus')?.addEventListener('click', () => {
    if (slBetLocked()) return;
    slApplyBet(Math.min(SL_MAX_BET, slCurrentBet() + SL_BET_STEP));
    haptic('light');
});
document.getElementById('slotsBetMax')?.addEventListener('click', () => {
    if (slBetLocked()) return;
    slApplyBet(SL_MAX_BET);
    haptic('light');
});
document.getElementById('slotsBetInput')?.addEventListener('input', () => {
    if (slBetLocked()) return;
    const inp = document.getElementById('slotsBetInput');
    const v = Math.floor(Number(inp.value));
    if (Number.isFinite(v) && v >= SL_MIN_BET && v <= SL_MAX_BET) {
        SG.slots.bet = v;
        slSyncBtn();
    }
});
document.getElementById('slotsBetInput')?.addEventListener('change', () => {
    if (slBetLocked()) return;
    slApplyBet(document.getElementById('slotsBetInput').value);
});


function sgOnLeaveView(view) {
    if (view === 'slots') slStopAuto();
}
function sgOnEnterView(view) {
    sgSyncAll(view, true);
    sgRenderHistory(view);
}

/* ================= КЕЙСЫ / ПОДАРКИ ТЕЛЕГРАМ (клиент) ================= */
const CASE_GIFTS = [
  { id: 'gift_bear', name: 'Медвежонок', img: 'gift_bear.webp', value: 15, tgPrice: 15 },
  { id: 'gift_heart', name: 'Сердце', img: 'gift_heart.webp', value: 15, tgPrice: 15 },
  { id: 'gift_rose', name: 'Роза', img: 'gift_rose.webp', value: 26, tgPrice: 25 },
  { id: 'gift_box', name: 'Коробка', img: 'gift_box.webp', value: 26, tgPrice: 25 },
  { id: 'gift_cake', name: 'Торт', img: 'gift_cake.webp', value: 51, tgPrice: 50 },
  { id: 'gift_rocket', name: 'Ракета', img: 'gift_rocket.webp', value: 51, tgPrice: 50 },
  { id: 'gift_bouquet', name: 'Букет', img: 'gift_bouquet.webp', value: 51, tgPrice: 50 },
  { id: 'gift_trophy', name: 'Трофей', img: 'gift_trophy.webp', value: 102, tgPrice: 100 },
  { id: 'gift_diamond', name: 'Алмаз', img: 'gift_diamond.webp', value: 102, tgPrice: 100 },
  { id: 'gift_ring', name: 'Кольцо', img: 'gift_ring.webp', value: 102, tgPrice: 100 },
  { id: 'gift_champagne', name: 'Шампанское', img: 'gift_champagne.webp', value: 51, tgPrice: 50 },
  { id: 'gift_candy', name: 'Candy Cane', img: 'gift_candy.webp', value: 735, tgPrice: 700, nft: true },
  { id: 'gift_liberty', name: 'Liberty Figure', img: 'liberty_gift.webp', value: 814, tgPrice: 775, nft: true },
  { id: 'gift_lolpop', name: 'Lollipop', img: 'gift_lolpop.webp', value: 630, tgPrice: 600, nft: true },
  { id: 'gift_cupcake', name: 'Whip Cupcake', img: 'gift_cupcake.webp', value: 609, tgPrice: 580, nft: true },
  { id: 'gift_socks', name: 'Fresh Socks', img: 'noski_gift.webp', value: 683, tgPrice: 650, nft: true },
  { id: 'gift_calendar', name: 'Календарь', img: 'gift_calendar.webp', value: 662, tgPrice: 630, nft: true },
  { id: 'gift_sword', name: 'Light Sword', img: 'lightsword_gift.webp', value: 956, tgPrice: 910, nft: true },
  { id: 'gift_bells', name: 'Jingle Bells', img: 'gift_bells.webp', value: 1260, tgPrice: 1200, nft: true },
  { id: 'gift_signet', name: 'Печать', img: 'gift_signet.webp', value: 1260, tgPrice: 1200, nft: true },
  { id: 'gift_crystal', name: 'Кристалл', img: 'gift_crystal.webp', value: 1680, tgPrice: 1600, nft: true },
  { id: 'gift_voodoo', name: 'Voodoo Doll', img: 'gift_voodoo.webp', value: 5880, tgPrice: 5600, nft: true },
  { id: 'gift_cigar', name: 'Vintage Cigar', img: 'gift_cigar.webp', value: 4967, tgPrice: 4730, nft: true },
  { id: 'gift_watch', name: 'Swiss Watch', img: 'gift_watch.webp', value: 6500, tgPrice: 6190, nft: true },
  { id: 'gift_shard', name: 'Astral Shard', img: 'gift_shard.webp', value: 12915, tgPrice: 12300, nft: true },
  { id: 'gift_peach', name: 'Precious Peach', img: 'gift_peach.webp', value: 19881, tgPrice: 19491, nft: true },
  { id: 'gift_cap', name: 'Кепка', img: 'gift_cap.webp', value: 29797, tgPrice: 29213, nft: true },
  { id: 'gift_pepe', name: 'Pepe', img: 'gift_pepe.webp', value: 747414, tgPrice: 732759, nft: true },
  { id: 'stars_5', name: '5 звёзд', img: 'goldstar.webp', value: 5, tgPrice: 5, type: 'stars' },
  { id: 'stars_10', name: '10 звёзд', img: 'goldstar.webp', value: 10, tgPrice: 10, type: 'stars' },
  { id: 'stars_20', name: '20 звёзд', img: 'goldstar.webp', value: 20, tgPrice: 20, type: 'stars' },
  { id: 'stars_35', name: '35 звёзд', img: 'goldstar.webp', value: 36, tgPrice: 35, type: 'stars' },
  { id: 'stars_75', name: '75 звёзд', img: 'goldstar.webp', value: 77, tgPrice: 75, type: 'stars' },
  { id: 'stars_150', name: '150 звёзд', img: 'goldstar.webp', value: 153, tgPrice: 150, type: 'stars' },
  { id: 'stars_250', name: '250 звёзд', img: 'goldstar.webp', value: 255, tgPrice: 250, type: 'stars' },
  { id: 'stars_300', name: '300 звёзд', img: 'goldstar.webp', value: 306, tgPrice: 300, type: 'stars' },
  { id: 'stars_400', name: '400 звёзд', img: 'goldstar.webp', value: 408, tgPrice: 400, type: 'stars' },
  { id: 'stars_1000', name: '1000 звёзд', img: 'goldstar.webp', value: 1020, tgPrice: 1000, type: 'stars' },
  { id: 'stars_1200', name: '1200 звёзд', img: 'goldstar.webp', value: 1224, tgPrice: 1200, type: 'stars' },
  { id: 'stars_1500', name: '1500 звёзд', img: 'goldstar.webp', value: 1530, tgPrice: 1500, type: 'stars' },
  { id: 'stars_1600', name: '1600 звёзд', img: 'goldstar.webp', value: 1632, tgPrice: 1600, type: 'stars' },
  { id: 'gift_icecream', name: 'Мороженое', img: 'gift_icecream.webp', value: 630, tgPrice: 600, nft: true },
  { id: 'gift_bday', name: 'Happy B-Day', img: 'gift_bday.webp', value: 650, tgPrice: 619, nft: true },
  { id: 'gift_stellar_rocket', name: 'Stellar Rocket', img: 'gift_stellar_rocket.webp', value: 672, tgPrice: 640, nft: true },
  { id: 'gift_cocoa', name: 'Hot Cocoa', img: 'gift_cocoa.webp', value: 735, tgPrice: 700, nft: true },
  { id: 'gift_snoop', name: 'Snoop Dogg', img: 'gift_snoop.webp', value: 929, tgPrice: 885, nft: true },
  { id: 'gift_lemon_bouquet', name: 'Lemon Bouquet', img: 'gift_lemon_bouquet.webp', value: 735, tgPrice: 700, nft: true },
  { id: 'gift_input_key', name: 'Input Key', img: 'gift_input_key.webp', value: 819, tgPrice: 780, nft: true },
  { id: 'gift_mask', name: 'Маска', img: 'gift_mask.webp', value: 1155, tgPrice: 1100, nft: true },
  { id: 'gift_moon', name: 'Moon Pendant', img: 'gift_moon.webp', value: 893, tgPrice: 850, nft: true },
  { id: 'gift_peonies', name: 'Lush Bouquet', img: 'gift_peonies.webp', value: 819, tgPrice: 780, nft: true },
  { id: 'gift_mittens', name: 'Варежки', img: 'gift_mittens.webp', value: 1050, tgPrice: 1000, nft: true },
  { id: 'gift_mochi', name: 'Mochi', img: 'gift_mochi.webp', value: 1292, tgPrice: 1230, nft: true },
  { id: 'gift_chimp', name: 'Jolly Chimp', img: 'gift_chimp.webp', value: 1101, tgPrice: 1049, nft: true },
  { id: 'gift_eye', name: 'Evil Eye', img: 'gift_eye.webp', value: 1155, tgPrice: 1100, nft: true },
  { id: 'gift_bell', name: 'Sleigh Bell', img: 'gift_bell.webp', value: 1785, tgPrice: 1700, nft: true },
  { id: 'gift_sakura', name: 'Sakura', img: 'gift_sakura.webp', value: 1229, tgPrice: 1170, nft: true },
  { id: 'gift_ufc', name: 'UFC Box', img: 'gift_ufc.webp', value: 2520, tgPrice: 2400, nft: true },
  { id: 'gift_pumpkin', name: 'Тыква', img: 'gift_pumpkin.webp', value: 1323, tgPrice: 1260, nft: true },
  { id: 'gift_broom', name: 'Метла', img: 'gift_broom.webp', value: 1229, tgPrice: 1170, nft: true },
  { id: 'gift_cigar_snoop', name: 'Snoop Cigar', img: 'gift_cigar_snoop.webp', value: 1995, tgPrice: 1900, nft: true },
  { id: 'gift_dryer', name: 'Фен', img: 'gift_dryer.webp', value: 1838, tgPrice: 1750, nft: true },
  { id: 'gift_web_heart', name: 'Spider Heart', img: 'gift_web_heart.webp', value: 2310, tgPrice: 2200, nft: true },
  { id: 'gift_heels', name: 'Туфельки', img: 'gift_heels.webp', value: 2825, tgPrice: 2690, nft: true },
  { id: 'gift_pacifier', name: 'Соска', img: 'gift_pacifier.webp', value: 2935, tgPrice: 2795, nft: true },
  { id: 'gift_locket', name: 'Медальон', img: 'gift_locket.webp', value: 2814, tgPrice: 2680, nft: true },
  { id: 'gift_eagle', name: 'Crystal Eagle', img: 'gift_eagle.webp', value: 3623, tgPrice: 3450, nft: true },
  { id: 'gift_eternal_rose', name: 'Eternal Rose', img: 'gift_eternal_rose.webp', value: 3570, tgPrice: 3400, nft: true },
  { id: 'gift_pink_bear', name: 'Plush Bear', img: 'gift_pink_bear.webp', value: 3885, tgPrice: 3700, nft: true },
  { id: 'gift_diamond_ring', name: 'Diamond Ring', img: 'gift_diamond_ring.webp', value: 4552, tgPrice: 4335, nft: true },
  { id: 'gift_skull', name: 'Electric Skull', img: 'gift_skull.webp', value: 3360, tgPrice: 3200, nft: true },
  { id: 'gift_helmet', name: 'Neko Helmet', img: 'gift_helmet.webp', value: 4568, tgPrice: 4350, nft: true },
  { id: 'gift_genie_lamp', name: 'Genie Lamp', img: 'gift_genie_lamp.webp', value: 4095, tgPrice: 3900, nft: true },
  { id: 'gift_frog', name: 'Kiss the Frog', img: 'gift_frog.webp', value: 5408, tgPrice: 5150, nft: true },
  { id: 'gift_potion', name: 'Love Potion', img: 'gift_potion.webp', value: 1943, tgPrice: 1850, nft: true },
  { id: 'gift_lowrider', name: 'Lowrider', img: 'gift_lowrider.webp', value: 8715, tgPrice: 8300, nft: true },
  { id: 'gift_perfume', name: 'Парфюм №5', img: 'gift_perfume.webp', value: 8400, tgPrice: 8000, nft: true },
  { id: 'gift_oscar', name: 'Оскар', img: 'gift_oscar.webp', value: 8064, tgPrice: 7680, nft: true },
  { id: 'gift_brick', name: '1 APR Brick', img: 'gift_brick.webp', value: 7980, tgPrice: 7600, nft: true },
  { id: 'gift_bag', name: 'Loot Bag', img: 'Bag.webp', value: 15750, tgPrice: 15000, nft: true },
  { id: 'gift_westside', name: 'Westside Sign', img: 'gift_westside.webp', value: 14448, tgPrice: 13760, nft: true },
  { id: 'gift_cat', name: 'Scared Cat', img: 'gift_cat.webp', value: 17689, tgPrice: 17342, nft: true }
];
const GIFT_BY_ID = Object.fromEntries(CASE_GIFTS.map(g => [g.id, g]));

function getGiftSellPrice(item) {
  if (!item || item.type === 'stars') return 0;
  const gift = GIFT_BY_ID[item.giftId];
  // Новые предметы хранят целую value по наценке 5%; старые дробные значения округляем до целого.
  const stored = Number(item.value);
  if (Number.isFinite(stored) && stored > 0) return Math.round(stored);
  return Math.round(Number(gift?.value ?? 0));
}

/* Главный подарок и 4 угловых — строго из подарков этого же кейса */
const CASES_LIST = [
  { id: 'case_9', name: 'Искрящийся', price: 25, accent: '#22D3EE', accentRgb: '34,211,238', img: 'case_9.webp', main: 'gift_rose', corners: ['gift_bear', 'gift_heart', 'gift_box', 'stars_35'] },
  { id: 'case_1', name: 'Стартовый', price: 60, accent: '#00E68A', accentRgb: '0,230,138', img: 'case_1.webp', main: 'gift_rose', corners: ['gift_bear', 'gift_heart', 'gift_box', 'gift_cake'] },
  { id: 'case_2', name: 'Удачный', price: 110, accent: '#10F296', accentRgb: '16,242,150', img: 'case_2.webp', main: 'gift_cake', corners: ['gift_rocket', 'gift_ring', 'gift_trophy', 'gift_liberty'] },
  { id: 'case_10', name: 'Ночной', price: 130, accent: '#818CF8', accentRgb: '129,140,248', img: 'case_10.webp', main: 'gift_champagne', corners: ['gift_bouquet', 'gift_cake', 'gift_rocket', 'gift_sword'] },
  { id: 'case_3', name: 'Золотой', price: 210, accent: '#F59E0B', accentRgb: '245,158,11', img: 'case_3.webp', main: 'gift_diamond', corners: ['gift_lolpop', 'gift_sword', 'gift_cupcake', 'gift_eternal_rose'] },
  { id: 'case_11', name: 'Кибер', price: 290, accent: '#00E5FF', accentRgb: '0,229,255', img: 'case_11.webp', main: 'gift_sword', corners: ['gift_bells', 'gift_mask', 'gift_calendar', 'gift_input_key'] },
  { id: 'case_4', name: 'Коллекционный', price: 360, accent: '#C084FC', accentRgb: '192,132,252', img: 'case_4.webp', main: 'gift_genie_lamp', corners: ['gift_trophy', 'gift_crystal', 'gift_bells', 'gift_sakura'] },
  { id: 'case_6', name: 'Ресейл', price: 460, accent: '#22D3EE', accentRgb: '34,211,238', img: 'case_6.webp', main: 'gift_trophy', corners: ['gift_trophy', 'gift_ufc', 'gift_sakura', 'gift_mittens'] },
  { id: 'case_5', name: 'Легендарный', price: 510, accent: '#F59E0B', accentRgb: '245,158,11', img: 'case_5.webp', main: 'gift_trophy', corners: ['gift_ring', 'gift_mittens', 'gift_diamond', 'gift_trophy'] },
  { id: 'case_12', name: 'Королевский', price: 650, accent: '#F59E0B', accentRgb: '245,158,11', img: 'case_12.webp', main: 'gift_watch', corners: ['gift_voodoo', 'gift_crystal', 'gift_eternal_rose', 'gift_signet'] },
  { id: 'case_7', name: 'Премиум', price: 810, accent: '#F59E0B', accentRgb: '245,158,11', img: 'case_7.webp', main: 'gift_pumpkin', corners: ['gift_trophy', 'gift_locket', 'gift_pink_bear', 'gift_pumpkin'] },
  { id: 'case_13', name: 'Бриллиантовый', price: 1200, accent: '#67E8F9', accentRgb: '103,232,249', img: 'case_13.webp', main: 'gift_eagle', corners: ['gift_pink_bear', 'gift_diamond_ring', 'gift_helmet', 'gift_eternal_rose'] },
  { id: 'case_8', name: 'Элитный', price: 1510, accent: '#C084FC', accentRgb: '192,132,252', img: 'case_8.webp', main: 'gift_cat', corners: ['gift_lowrider', 'gift_bag', 'gift_westside', 'gift_brick'] },
  { id: 'case_14', name: 'Олимп', price: 2500, accent: '#FBBF24', accentRgb: '251,191,36', img: 'case_14.webp', main: 'gift_peach', corners: ['gift_bag', 'gift_cat', 'gift_westside', 'gift_cap'] },
  { id: 'case_15', name: 'Золотой', price: 35, accent: '#F59E0B', accentRgb: '245,158,11', img: 'case_15.webp', main: 'gift_rose', corners: ['gift_heart', 'gift_bear', 'gift_rose', 'gift_lolpop'] }
];
const CASE_BY_ID = Object.fromEntries(CASES_LIST.map(c => [c.id, c]));
const CASE_LIVE_NICKS = ['Алексей', 'Мария', 'Дмитрий', 'Анна', 'Иван', 'Ольга', 'Сергей', 'Елена', 'Максим', 'Виктория', 'Денис', 'Наталья', 'Кирилл', 'Полина'];
const CASE_LIVE_AVA = [
  'linear-gradient(135deg,#10F296,#059669)',
  'linear-gradient(135deg,#FBBF24,#D97706)',
  'linear-gradient(135deg,#C084FC,#7C3AED)',
  'linear-gradient(135deg,#34D399,#0EA5E9)'
];
const CASE_SLOTS = {
  case_1: ['gift_bear', 'gift_heart', 'stars_20', 'gift_rose', 'gift_box', 'stars_35', 'gift_cake', 'gift_rocket', 'gift_bouquet', 'gift_champagne', 'stars_75', 'gift_trophy', 'gift_diamond', 'gift_ring', 'stars_150', 'gift_lolpop'],
  case_2: ['stars_35', 'gift_cake', 'gift_rocket', 'gift_bouquet', 'gift_champagne', 'gift_trophy', 'gift_diamond', 'gift_ring', 'stars_150', 'stars_250', 'gift_candy', 'gift_lolpop', 'gift_socks', 'gift_liberty', 'gift_calendar', 'gift_input_key', 'gift_sword', 'gift_mittens', 'gift_mochi', 'gift_bells', 'gift_mask', 'gift_eye', 'gift_bell', 'gift_bday'],
  case_3: ['gift_trophy', 'gift_diamond', 'gift_ring', 'stars_150', 'stars_250', 'gift_icecream', 'gift_bday', 'gift_liberty', 'gift_calendar', 'gift_sword', 'gift_bells', 'gift_cupcake', 'gift_crystal', 'gift_eternal_rose', 'stars_300'],
  case_4: ['gift_trophy', 'gift_diamond', 'gift_ring', 'stars_150', 'stars_250', 'stars_300', 'gift_icecream', 'gift_bday', 'gift_lolpop', 'gift_candy', 'gift_socks', 'gift_liberty', 'gift_calendar', 'gift_snoop', 'gift_lemon_bouquet', 'gift_input_key', 'gift_bells', 'gift_sakura', 'gift_pumpkin', 'gift_crystal', 'gift_genie_lamp'],
  case_5: ['gift_trophy', 'gift_diamond', 'gift_ring', 'stars_250', 'stars_300', 'stars_400', 'gift_candy', 'gift_lolpop', 'gift_socks', 'gift_icecream', 'gift_bday', 'gift_liberty', 'gift_calendar', 'gift_snoop', 'gift_lemon_bouquet', 'gift_sword', 'gift_moon', 'gift_peonies', 'gift_mittens', 'gift_mochi', 'gift_bells', 'stars_1000', 'gift_pumpkin', 'gift_crystal', 'gift_ufc', 'gift_pacifier', 'gift_eagle', 'gift_diamond_ring'],
  case_6: ['gift_trophy', 'gift_diamond', 'gift_ring', 'stars_250', 'stars_300', 'gift_icecream', 'gift_bday', 'gift_stellar_rocket', 'gift_cocoa', 'gift_sword', 'gift_moon', 'gift_mittens', 'gift_sakura', 'stars_1000', 'gift_crystal', 'gift_ufc', 'stars_1500', 'gift_locket', 'gift_pink_bear', 'gift_skull'],
  case_7: ['stars_400', 'gift_sword', 'gift_moon', 'gift_peonies', 'gift_mittens', 'gift_mochi', 'gift_chimp', 'gift_bell', 'gift_sakura', 'gift_pumpkin', 'stars_1200', 'gift_crystal', 'stars_1600', 'gift_pacifier', 'gift_locket', 'gift_eagle', 'gift_pink_bear', 'gift_genie_lamp', 'gift_watch'],
  case_8: ['gift_broom', 'gift_pumpkin', 'gift_cigar_snoop', 'gift_dryer', 'gift_crystal', 'gift_potion', 'gift_ufc', 'gift_web_heart', 'gift_heels', 'gift_pacifier', 'gift_locket', 'gift_eagle', 'gift_pink_bear', 'gift_eternal_rose', 'gift_skull', 'gift_helmet', 'gift_signet', 'gift_genie_lamp', 'gift_voodoo', 'gift_watch', 'gift_frog', 'gift_lowrider', 'gift_oscar', 'gift_perfume', 'gift_brick', 'gift_shard', 'gift_bag', 'gift_westside', 'gift_cat', 'gift_peach', 'gift_pepe'],
  case_9: ['stars_5', 'stars_10', 'gift_bear', 'gift_heart', 'stars_20', 'gift_rose', 'gift_box', 'stars_35'],
  case_10: ['stars_75', 'stars_150', 'gift_champagne', 'gift_bouquet', 'gift_cake', 'gift_rocket', 'gift_icecream', 'gift_bday', 'gift_stellar_rocket', 'gift_socks', 'gift_candy', 'gift_lolpop', 'gift_cupcake', 'gift_liberty', 'gift_calendar', 'gift_input_key', 'gift_moon', 'gift_peonies', 'gift_snoop', 'gift_sword', 'gift_mittens', 'gift_mask', 'gift_sakura', 'gift_bells', 'gift_pumpkin', 'gift_crystal', 'gift_bell', 'gift_potion', 'gift_cigar_snoop'],
  case_11: ['stars_150', 'stars_250', 'stars_300', 'stars_400', 'gift_calendar', 'gift_input_key', 'gift_sword', 'gift_mask', 'gift_bells'],
  case_12: ['stars_150', 'stars_250', 'stars_300', 'stars_400', 'stars_1000', 'gift_ufc', 'gift_signet', 'gift_crystal', 'gift_eternal_rose', 'gift_voodoo', 'gift_watch'],
  case_13: ['stars_400', 'stars_1000', 'stars_1200', 'stars_1500', 'gift_crystal', 'gift_ufc', 'gift_skull', 'gift_eternal_rose', 'gift_eagle', 'gift_pink_bear', 'gift_genie_lamp', 'gift_diamond_ring', 'gift_helmet'],
  case_14: ['stars_1000', 'stars_1200', 'stars_1500', 'stars_1600', 'gift_diamond_ring', 'gift_helmet', 'gift_voodoo', 'gift_watch', 'gift_lowrider', 'gift_oscar', 'gift_brick', 'gift_perfume', 'gift_shard', 'gift_westside', 'gift_bag', 'gift_cat', 'gift_peach', 'gift_cap'],
  case_15: ['stars_5', 'stars_10', 'gift_rose', 'gift_lolpop']
};

/* Редкость подарка: серый > зелёный > золотой > фиолетовый */
const RARITY_TIERS = [
  { min: 1000, c: '#C084FC', rgb: '192,132,252' },
  { min: 250, c: '#F59E0B', rgb: '245,158,11' },
  { min: 100, c: '#00E68A', rgb: '0,230,138' },
  { min: 0, c: '#8B94A5', rgb: '139,148,165' }
];
function casesRarity(value) {
  const v = Number(value) || 0;
  return RARITY_TIERS.find(t => v >= t.min) || RARITY_TIERS[RARITY_TIERS.length - 1];
}

let casesSelectedId = 'case_9';
let casesTab = 'cases';
let casesInventory = [];
let casesSpinning = false;
let casesSpinGen = 0;
let casesTx = 0;
let casesPendingItem = null;
let casesSeeded = false;
let casesLastCaseId = '';
let casesLastBal = 0;
let casesListScroll = 0;
let casesLiveTimer = null;

const casesViewEl = document.getElementById('casesView');
const casesScrollEl = document.getElementById('casesScroll');
const casesCaseGrid = document.getElementById('casesCaseGrid');
const casesMoreGrid = document.getElementById('casesMoreGrid');
const casesContentGrid = document.getElementById('casesContentGrid');
const casesDetailTitle = document.getElementById('casesDetailTitle');
const casesDetailSub = document.getElementById('casesDetailSub');
const casesDetailThumb = document.getElementById('casesDetailThumb');
const casesCasesPanel = document.getElementById('casesCasesPanel');
const casesCaseDetailPanel = document.getElementById('casesCaseDetailPanel');
const casesInventoryPanel = document.getElementById('casesInventoryPanel');
const casesInvGrid = document.getElementById('casesInvGrid');
const casesInvHint = document.getElementById('casesInvHint');
const casesOpenBtn = document.getElementById('casesOpenBtn');
const casesOpenPrice = document.getElementById('casesOpenPrice');
const casesWheelWrap = document.getElementById('casesWheelWrap');
const casesWheel = document.getElementById('casesWheel');
const casesWheelSection = document.getElementById('casesWheelSection');
const casesWheelStageSingle = document.getElementById('casesWheelStageSingle');
const casesWheelMultiEl = document.getElementById('casesWheelMulti');
const casesWinPopup = document.getElementById('casesWinPopup');
const casesWinCard = document.getElementById('casesWinCard');
const casesWinImg = document.getElementById('casesWinImg');
const casesWinName = document.getElementById('casesWinName');
const casesWinValue = document.getElementById('casesWinValue');
const casesWinSell = document.getElementById('casesWinSell');
const casesWinSellPrice = document.getElementById('casesWinSellPrice');
const casesWinKeep = document.getElementById('casesWinKeep');
const casesWinClose = document.getElementById('casesWinClose');
const casesWinTake = document.getElementById('casesWinTake');
const casesWinKicker = document.getElementById('casesWinKicker');
const casesLiveTape = document.getElementById('casesLiveTape');
const casesSoundBtn = document.getElementById('casesSoundBtn');
const casesFairBtn = document.getElementById('casesFairBtn');
const casesOpenLabel = document.getElementById('casesOpenLabel');
const casesCountRow = document.getElementById('casesCountRow');
const casesMultiPopup = document.getElementById('casesMultiPopup');
const casesMultiCard = document.getElementById('casesMultiCard');
const casesMultiGrid = document.getElementById('casesMultiGrid');
const casesMultiTotal = document.getElementById('casesMultiTotal');
const casesMultiSellAll = document.getElementById('casesMultiSellAll');
const casesMultiSellSum = document.getElementById('casesMultiSellSum');
const casesMultiClose = document.getElementById('casesMultiClose');
const casesMultiKeep = document.getElementById('casesMultiKeep');
let casesOpenCount = 1;
let casesPendingItems = [];
let casesSellLockUntil = 0;
let rpSellAllBusy = false;

function casesSellCooldownActive() {
  if (Date.now() < casesSellLockUntil) {
    showAppToast('Подождите 1 секунду');
    try { hapticNotify('warning'); } catch (e) {}
    return true;
  }
  return false;
}
function casesSellCooldownTouch() {
  casesSellLockUntil = Math.max(casesSellLockUntil, Date.now() + 1000);
}
function casesSellTotalValue(list) {
  return (list || []).reduce((sum, it) => sum + getGiftSellPrice(it), 0);
}

/* Ширина карточки и шаг ленты теперь адаптивные (clamp в CSS) — в анимации они измеряются из DOM */
const CARD_W = 92, CARD_GAP = 14, CARD_STEP = 106; // запасные значения
const WHEEL_PERIODS = 6;
const ROTATIONS_NORMAL = 4;
const WHEEL_DUR_NORMAL = 8000;

/* ================== РУЛЕТКА ================== */
function casesWheelCardHtml(g, i) {
  const r = casesRarity(g.value);
  return `<div class="cases-wheel-card" data-gift="${g.id}" data-idx="${i}" style="--rarity:${r.c};--rarity-rgb:${r.rgb}">
      <div class="cases-wheel-card-img" style="background-image:url('${g.img}')"></div>
      <div class="cases-wheel-card-value">${formatStars(g.value)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
    </div>`;
}

/* Последнее вхождение подарка во второй половине ленты (чтобы справа осталось 3 карточки).
   Использует слоты выбранного кейса (CASE_SLOTS), а не все подарки подряд. */
function casesPickTargetIndex(giftId, slotList, totalCards) {
  const n = slotList.length;
  const half = Math.floor(totalCards / 2);
  for (let i = totalCards - 4; i >= half; i--) {
    if (slotList[i % n] === giftId) return i;
  }
  return half;
}

const WHEEL_TOTAL = 58;        // всего карточек в ленте
const WHEEL_START_IDX = 5;     // карточка под лучом на старте
function casesRandInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

const CASE_SHOWCASE_IDS = new Set(['gift_bag', 'gift_westside', 'gift_cat', 'gift_peach', 'gift_cap']);

/* ================== NEAR MISS (ближний промах / байт) ==================
   10% открытий кейса рулетка останавливается у самой грани дорогой карточки:
   справа от победителя — «чуть-чуть не долетел», слева — «чуть-чуть перелетел». */
const NEAR_MISS_CHANCE = 0.10;
const NEAR_MISS_MIN_CASE_PRICE = 0;
function casesIsUltraGift(g) {
  return !!g && (Number(g.value) >= 2000 || g.nft === true);
}
function casesPickNearMissGiftId(caseId, excludeId) {
  const slotList = (CASE_SLOTS[caseId] || CASE_SLOTS[casesSelectedId] || []).filter(id => GIFT_BY_ID[id]);
  const seen = new Set();
  let ultra = [];
  for (const id of slotList) {
    if (seen.has(id)) continue;
    seen.add(id);
    const g = GIFT_BY_ID[id];
    if (casesIsUltraGift(g)) ultra.push(g);
  }
  if (!ultra.length) return '';
  if (excludeId) {
    const withoutWinner = ultra.filter(g => g.id !== excludeId);
    if (withoutWinner.length) ultra = withoutWinner;
  }
  const expensive = ultra.filter(g => Number(g.value) >= 2000).sort((a, b) => Number(b.value) - Number(a.value));
  if (expensive.length) {
    // среди реально дорогих (2000+) берём один из двух самых дорогих
    return expensive[Math.floor(Math.random() * Math.min(2, expensive.length))].id;
  }
  const nfts = ultra.slice().sort((a, b) => Number(b.value) - Number(a.value));
  return nfts[Math.floor(Math.random() * Math.min(3, nfts.length))].id;
}
function casesRollNearMissGiftId(caseId, excludeId) {
  const c = CASE_BY_ID[caseId];
  if (!c || Number(c.price || 0) < NEAR_MISS_MIN_CASE_PRICE) return '';
  if (Math.random() >= NEAR_MISS_CHANCE) return '';
  return casesPickNearMissGiftId(caseId, excludeId);
}

function casesBuildWheelInto(wrapEl, stripEl, winnerGiftId, opts) {
  if (!wrapEl || !stripEl) return;
  const o = opts || {};
  const totalCards = Math.max(24, Math.min(WHEEL_TOTAL, Math.floor(Number(o.total) || WHEEL_TOTAL)));
  const slotList = (CASE_SLOTS[casesSelectedId] || CASE_GIFTS.map(g => g.id)).filter(id => GIFT_BY_ID[id]);
  const normalIds = slotList.filter(id => !CASE_SHOWCASE_IDS.has(id));
  const basePool = normalIds.length ? normalIds : slotList;
  const showcaseIds = slotList.filter(id => CASE_SHOWCASE_IDS.has(id));

  const byValueDesc = basePool.slice().sort((a, b) => GIFT_BY_ID[b].value - GIFT_BY_ID[a].value);
  const topIds = byValueDesc.slice(0, Math.min(4, byValueDesc.length));
  const topSet = new Set([...topIds, ...showcaseIds]);
  const cheapIds = basePool.filter(id => !topSet.has(id));
  const pickFrom = (arr, avoid) => {
    let id = arr[Math.floor(Math.random() * arr.length)];
    for (let t = 0; t < 8 && avoid && avoid.includes(id) && arr.length > 1; t++) id = arr[Math.floor(Math.random() * arr.length)];
    return id;
  };
  const ids = [];
  for (let i = 0; i < totalCards; i++) {
    ids.push(pickFrom(basePool, [ids[i - 1], ids[i - 2]]));
  }
  const putTop = (pos) => {
    if (pos < 0 || pos >= totalCards) return;
    ids[pos] = pickFrom(topIds, [ids[pos - 1], ids[pos + 1]]);
  };
  putTop(WHEEL_START_IDX - 2);
  putTop(WHEEL_START_IDX + 2);
  for (let p = WHEEL_START_IDX + 2 + casesRandInt(5, 7); p < totalCards - 3; p += casesRandInt(5, 7)) putTop(p);

  // 2–3 раза мелькают 9000+ подарки по пути ленты
  if (showcaseIds.length) {
    const startPeek = Math.random() < 0.5 ? WHEEL_START_IDX + 3 : WHEEL_START_IDX - 3;
    if (startPeek >= 0 && startPeek < totalCards) {
      ids[startPeek] = pickFrom(showcaseIds, [ids[startPeek - 1], ids[startPeek + 1]]);
    }
    const midMin1 = Math.min(12, totalCards - 10);
    const midMax1 = Math.min(24, totalCards - 6);
    const midPos1 = casesRandInt(midMin1, Math.max(midMin1, midMax1));
    const midMin2 = Math.min(22, totalCards - 8);
    const midMax2 = Math.min(37, totalCards - 4);
    const midPos2 = casesRandInt(midMin2, Math.max(midMin2, midMax2));
    ids[midPos1] = pickFrom(showcaseIds, [ids[midPos1 - 1], ids[midPos1 + 1]]);
    if (Math.random() < 0.65) {
      ids[midPos2] = pickFrom(showcaseIds, [ids[midPos2 - 1], ids[midPos2 + 1]]);
    }
  }

  // победитель и редкий байт (10%): дорогой подарок вплотную к лучу
  let winIdx = -1, nearMissIdx = -1;
  const wg = winnerGiftId ? GIFT_BY_ID[winnerGiftId] : null;
  if (wg) {
    winIdx = casesRandInt(totalCards - 16, totalCards - 10);
    if (winIdx < WHEEL_START_IDX + 2) winIdx = Math.min(totalCards - 4, WHEEL_START_IDX + 2);
    const nb = [winIdx - 1, winIdx + 1];
    // Соседи победителя по умолчанию без топа, чтобы дорогая карточка рядом появлялась только при байте
    nb.forEach(bi => {
      if (topSet.has(ids[bi]) && cheapIds.length) ids[bi] = pickFrom(cheapIds, [winnerGiftId, ids[bi - 1], ids[bi + 1]]);
    });
    ids[winIdx] = winnerGiftId;

    // Near Miss: ультра-дорогой подарок ровно в соседней с победителем ячейке
    const nmId = o.nearMissGiftId && GIFT_BY_ID[o.nearMissGiftId] ? o.nearMissGiftId : '';
    if (nmId && nmId !== winnerGiftId) {
      const side = Math.random() < 0.5 ? -1 : 1;
      let ni = winIdx + side;
      if (ni < 0 || ni >= totalCards) ni = winIdx - side;
      if (ni >= 0 && ni < totalCards) {
        ids[ni] = nmId;
        nearMissIdx = ni;
      }
    }
  }
  stripEl.innerHTML = ids.map((id, i) => casesWheelCardHtml(GIFT_BY_ID[id], i)).join('');
  stripEl.dataset.bait = nearMissIdx >= 0 ? '1' : '0';
  if (nearMissIdx >= 0) stripEl.dataset.nearMiss = String(nearMissIdx);
  else delete stripEl.dataset.nearMiss;
  if (winIdx >= 0 && stripEl.children[winIdx]) stripEl.children[winIdx].dataset.target = '1';
  if (!o.skipCenter) casesCenterWheelEl(wrapEl, stripEl);
}

function casesBuildWheel(winnerGiftId, opts) {
  if (casesWheelMultiEl) {
    casesWheelMultiEl.innerHTML = '';
    casesWheelMultiEl.classList.remove('active');
    casesWheelMultiEl.setAttribute('aria-hidden', 'true');
  }
  if (casesWheelStageSingle) casesWheelStageSingle.style.display = '';
  casesBuildWheelInto(casesWheelWrap, casesWheel, winnerGiftId, opts);
}

function casesSetWheelCenterEl(stripEl, index) {
  if (!stripEl) return;
  const cards = stripEl.children;
  for (let i = 0; i < cards.length; i++) {
    cards[i].classList.toggle('center', i === index);
    cards[i].classList.toggle('near', Math.abs(i - index) === 1);
  }
}
function casesSetWheelCenter(index) {
  casesSetWheelCenterEl(casesWheel, index);
}

function casesMarkWinnerEl(stripEl, winnerIdx, winnerCard) {
  if (!stripEl) return;
  const cards = Array.from(stripEl.children);
  // Подсвечиваем ТОЛЬКО выпавший подарок: с соседних карточек снимаем все эффекты.
  cards.forEach((c, i) => {
    c.classList.remove('winner');
    c.classList.remove('near');
    c.classList.remove('near-miss');
    c.classList.remove('center');
    if (i === winnerIdx) c.classList.add('center');
  });
  const card = winnerCard || cards[winnerIdx];
  if (card) { card.classList.add('center'); card.classList.add('winner'); }
}
function casesMarkWinner(winnerIdx, winnerCard) {
  casesMarkWinnerEl(casesWheel, winnerIdx, winnerCard);
}

/* Базовая центровка ленты (карточка в середине DOM) */
function casesCenterWheelEl(wrapEl, stripEl) {
  if (!wrapEl || !stripEl) return;
  const cards = stripEl.children;
  if (!cards.length) return;
  const centerIdx = Math.min(WHEEL_START_IDX, cards.length - 1);
  const centerCard = cards[centerIdx];
  if (!wrapEl.clientWidth) { casesSetWheelCenterEl(stripEl, centerIdx); return; }
  const targetTx = wrapEl.clientWidth / 2 - (centerCard.offsetLeft + centerCard.offsetWidth / 2);
  stripEl.style.transition = 'none';
  stripEl.style.transform = `translate3d(${targetTx}px, 0, 0)`;
  if (stripEl === casesWheel) casesTx = targetTx;
  casesSetWheelCenterEl(stripEl, centerIdx);
}
function casesCenterWheel() {
  casesCenterWheelEl(casesWheelWrap, casesWheel);
}

function casesRecenterOne(wrapEl, stripEl) {
  if (!wrapEl || !stripEl || !wrapEl.clientWidth) return;
  const winner = stripEl.querySelector('.cases-wheel-card.winner');
  const anchor = winner || stripEl.querySelector('.cases-wheel-card.center') || stripEl.children[Math.min(WHEEL_START_IDX, stripEl.children.length - 1)];
  if (!anchor) return;
  const tx = wrapEl.clientWidth / 2 - (anchor.offsetLeft + anchor.offsetWidth / 2);
  stripEl.style.transition = 'none';
  stripEl.style.transform = `translate3d(${tx}px, 0, 0)`;
  if (stripEl === casesWheel) casesTx = tx;
}

/* Перецентровка после resize (если лента стоит на победителе — держим его под стрелками) */
function casesRecenterWheel() {
  if (!casesCaseDetailPanel || casesCaseDetailPanel.style.display === 'none') return;
  if (casesWheelMultiEl && casesWheelMultiEl.classList.contains('active')) {
    if (casesSpinning) return;
    casesWheelMultiEl.querySelectorAll('.cases-wheel-stage').forEach(stage => {
      casesRecenterOne(stage.querySelector('.cases-wheel-wrap'), stage.querySelector('.cases-wheel'));
    });
    return;
  }
  if (casesSpinning || !casesWheelWrap.clientWidth) return;
  casesRecenterOne(casesWheelWrap, casesWheel);
}

function casesCbY(x, p1x, p1y, p2x, p2y) {
  const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
  const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
  let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 14; i++) {
    t = (lo + hi) / 2;
    const xt = ((ax * t + bx) * t + cx) * t;
    if (xt < x) lo = t; else hi = t;
  }
  return ((ay * t + by) * t + cy) * t;
}

let casesTickVibLastAt = 0;
function casesTick(progress = 0, delayMs = 0) {
  if (!soundOn) return;
  const now = performance.now();
  const p = Math.max(0, Math.min(1, Number(progress) || 0));

  // Мягкий «клик-тик»: короткий щелчок + низкое тело. На высокой скорости — тише, на замедлении — отчётливее
  const ctx = ensureAudio();
  if (ctx) {
    try {
      const t = ctx.currentTime + Math.max(0, Number(delayMs) || 0) / 1000;
      const f1 = 1120 + p * 460;
      const o1 = ctx.createOscillator(), g1 = ctx.createGain();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(f1, t);
      o1.frequency.exponentialRampToValueAtTime(Math.max(180, f1 * 0.45), t + 0.022);
      g1.gain.setValueAtTime(0.0001, t);
      g1.gain.exponentialRampToValueAtTime(0.016 + p * 0.022, t + 0.003);
      g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      o1.connect(g1); g1.connect(masterGain);
      o1.start(t); o1.stop(t + 0.05);

      const o2 = ctx.createOscillator(), g2 = ctx.createGain();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(175 + p * 55, t);
      g2.gain.setValueAtTime(0.0001, t);
      g2.gain.exponentialRampToValueAtTime(0.018 + p * 0.018, t + 0.004);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
      o2.connect(g2); g2.connect(masterGain);
      o2.start(t); o2.stop(t + 0.065);
    } catch (e) {}
  }

  // Очень мягкая вибрация в такт, с ограничением частоты (не чаще ~14 раз/с)
  if (p >= 0.2 && now - casesTickVibLastAt >= 70) {
    casesTickVibLastAt = now;
    try {
      const tgHaptic = window.Telegram?.WebApp?.HapticFeedback;
      if (tgHaptic?.impactOccurred) {
        _lastHaptic = now;
        tgHaptic.impactOccurred('soft');
      } else if (navigator.vibrate) {
        navigator.vibrate(3);
      }
    } catch (e) {}
  }
}

/* Один общий requestAnimationFrame-цикл на все рулетки — меньше нагрузки на Android */
const casesAnimTasks = new Set();
let casesAnimRaf = 0;
function casesAnimLoop(ts) {
  casesAnimRaf = 0;
  const tasks = Array.from(casesAnimTasks);
  for (const task of tasks) {
    if (!casesAnimTasks.has(task)) continue;
    try { task.tick(ts); } catch (e) { casesAnimTasks.delete(task); }
  }
  if (casesAnimTasks.size && !casesAnimRaf) casesAnimRaf = requestAnimationFrame(casesAnimLoop);
}
function casesAddAnimTask(task) {
  casesAnimTasks.add(task);
  if (!casesAnimRaf) casesAnimRaf = requestAnimationFrame(casesAnimLoop);
}

/* Принудительная остановка всех активных прокруток кейсов (уход с экрана / закрытие деталей) */
function casesAbortAllAnimations() {
  const hadActive = casesSpinning || casesAnimTasks.size > 0;
  casesSpinGen++;
  const tasks = Array.from(casesAnimTasks);
  casesAnimTasks.clear();
  if (casesAnimRaf) {
    cancelAnimationFrame(casesAnimRaf);
    casesAnimRaf = 0;
  }
  for (const task of tasks) {
    try { task.cancel?.(); } catch (e) {}
  }
  casesSpinning = false;
  casesPendingItem = null;
  casesPendingItems = [];
  casesSetSpinningVisual(false);
  if (casesWinPopup) {
    casesWinPopup.setAttribute('aria-hidden', 'true');
    casesWinPopup.style.display = 'none';
  }
  if (casesMultiPopup) {
    casesMultiPopup.setAttribute('aria-hidden', 'true');
    casesMultiPopup.style.display = 'none';
  }
  if (casesWinSell) casesWinSell.disabled = false;
  if (casesOpenBtn) casesOpenBtn.disabled = false;
  if (hadActive) {
    try { casesBuildWheel(); } catch (e) {}
  }
}

function casesAnimateToEl(wrap, strip, winnerGiftId, customDuration, opts) {
  return new Promise(resolve => {
    if (!wrap || !strip) { resolve(null); return; }
    const cards = Array.from(strip.children);
    if (!cards.length) { resolve(null); return; }
    const useTick = !opts || opts.tick !== false;
    const useFx = !opts || opts.effects !== false;
    const half = Math.min(WHEEL_START_IDX, cards.length - 1);

    // winnerCard — карточка, помеченная при построении ленты (data-target); запасной вариант — поиск по data-gift
    let winnerCard = strip.querySelector('.cases-wheel-card[data-target="1"]');
    if (!winnerCard) {
      const matches = cards.filter((c, i) => i >= half && i <= cards.length - 4 && c.dataset.gift === winnerGiftId);
      winnerCard = matches[matches.length - 1] || cards[Math.min(cards.length - 1, 45)];
    }
    const winnerIdx = cards.indexOf(winnerCard);
    const V = wrap.clientWidth;

    // Старт — с базовой центровки ленты
    const startCard = cards[half];
    const startTx = V / 2 - (startCard.offsetLeft + startCard.offsetWidth / 2);
    strip.style.transition = 'none';
    strip.style.transform = `translate3d(${startTx}px, 0, 0)`;
    if (strip === casesWheel) casesTx = startTx;

    // Цель — строго по реальному offsetLeft карточки-победителя + случайное смещение
    const cardW = cards[0].offsetWidth || CARD_W;
    const cardStep = (cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : 0) || CARD_STEP;
    // Останавливаем ленту ровно на выпавшем подарке (без «near miss»-смещения
    // и без подсветки соседних карточек — под стрелкой только приз).
    const jitter = (Math.random() * 2 - 1) * cardW * 0.06;
    const targetTx = V / 2 - (winnerCard.offsetLeft + winnerCard.offsetWidth / 2) + jitter;

    const dur = Number(customDuration) > 0 ? Number(customDuration) : (5000 + Math.random() * 1500); // 5–6.5 сек, каждый раз разное
    const t0 = performance.now();
    let lastIdx = half;
    let centerIdx = half;

    // Точечная подсветка: трогаем только затронутые карточки, а не все 30–58 на каждом кадре
    const setCenter = (idx) => {
      const prev = centerIdx;
      if (idx === prev) return;
      cards[prev]?.classList.remove('center');
      cards[prev - 1]?.classList.remove('near');
      cards[prev + 1]?.classList.remove('near');
      cards[idx]?.classList.add('center');
      cards[idx - 1]?.classList.add('near');
      cards[idx + 1]?.classList.add('near');
      centerIdx = idx;
    };
    casesSetWheelCenterEl(strip, half);

    let finished = false;
    const task = {
      cancel() {
        if (finished) return;
        finished = true;
        casesAnimTasks.delete(task);
        resolve(null);
      },
      tick(ts) {
        if (finished) return;
        const k = Math.max(0, Math.min(1, (ts - t0) / dur));
        // Кривая с быстрым, но контролируемым стартом: лента не проскакивает больше ~1 карточки за кадр,
        // поэтому каждый тик/вибрация попадают ровно в пересечение грани
        const ease = casesCbY(k, 0.12, 0.86, 0.18, 1);
        const tx = startTx + (targetTx - startTx) * ease;

        strip.style.transform = `translate3d(${tx}px, 0, 0)`;
        if (strip === casesWheel) casesTx = tx;

        const idx = Math.max(0, Math.min(cards.length - 1, Math.round((V / 2 - tx - cardW / 2) / cardStep)));
        if (idx !== lastIdx) {
          setCenter(idx);
          if (useTick) {
            // Тик на каждую пересечённую грань (без пропусков из-за троттлинга)
            const crossed = Math.min(3, Math.abs(idx - lastIdx));
            for (let ci = 0; ci < crossed; ci++) casesTick(k, ci * 4);
          }
          lastIdx = idx;
        }

        if (k < 1) return;
        finished = true;
        casesAnimTasks.delete(task);
        strip.style.transform = `translate3d(${targetTx}px, 0, 0)`;
        if (strip === casesWheel) casesTx = targetTx;
        casesMarkWinnerEl(strip, winnerIdx, winnerCard);
        // Взрыв частиц и кольцо в центре при остановке на победителе
        if (useFx) {
          try {
            const r = wrap.getBoundingClientRect();
            const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
            const g = GIFT_BY_ID[winnerCard ? winnerCard.dataset.gift : ''];
            const rcol = casesRarity(g ? g.value : 0);
            const colors = [rcol.c, '#F59E0B', '#ffffff', '#10F296'];
            SGFx.burst(cx, cy, { count: 34, spread: 150, colors, shape: 'star', minSize: 4, sizeVar: 6, duration: 900, gravity: 140 });
            SGFx.ring(cx, cy, { color: rcol.c, from: 16, to: 140, duration: 700, width: 3 });
          } catch (e) {}
        }
        resolve(winnerCard);
      }
    };
    casesAddAnimTask(task);
  });
}

function casesAnimateTo(winnerGiftId, customDuration) {
  return casesAnimateToEl(casesWheelWrap, casesWheel, winnerGiftId, customDuration);
}

/* ================== КАРТОЧКИ КЕЙСОВ ================== */
function casesCaseCardHtml(c) {
  const main = GIFT_BY_ID[c.main] || { img: '' };
  const cornerPos = ['tl', 'tr', 'bl', 'br'];
  const cornerHtml = c.corners.map((id, i) => {
    const g = GIFT_BY_ID[id];
    if (!g) return '';
    return `<img class="cases-case-corner ${cornerPos[i] || ''}" src="${g.img}" alt="" loading="lazy" draggable="false">`;
  }).join('');
  return `<button type="button" class="cases-case-card" data-id="${c.id}" style="--case:${c.accent};--case-rgb:${c.accentRgb}" aria-label="${escapeHtml(c.name)} — открыть за ${c.price} ⭐">
      <span class="cases-case-glow" aria-hidden="true"></span>
      <span class="cases-case-art" aria-hidden="true"><img class="cases-case-photo" src="${c.img}" alt="" loading="lazy" draggable="false" onerror="this.style.display='none';var fb=this.nextElementSibling;if(fb)fb.style.display='block'"><span class="cases-case-fallback" style="display:none"><img class="cases-case-main" src="${main.img || ''}" alt="" loading="lazy" draggable="false">${cornerHtml}</span></span>
      <span class="cases-case-body">
        <span class="cases-case-name">${escapeHtml(c.name)}</span>
        <span class="cases-case-price">${c.price} <img class="case-star" src="goldstar.webp" alt="⭐" draggable="false"></span>
      </span>
    </button>`;
}

function casesRenderCaseCards() {
  if (casesCaseGrid) casesCaseGrid.innerHTML = CASES_LIST.map(casesCaseCardHtml).join('');
  if (casesMoreGrid) casesMoreGrid.innerHTML = CASES_LIST.filter(c => c.id !== casesSelectedId).map(casesCaseCardHtml).join('');
  casesSyncOpenPrice();
}

function casesMultiSellPrice(item) {
  return getGiftSellPrice(item);
}

function casesSyncOpenPrice() {
  const c = CASE_BY_ID[casesSelectedId];
  const price = c ? Number(c.price || 0) : 0;
  const cnt = Math.max(1, Math.min(5, Number(casesOpenCount) || 1));
  if (casesOpenPrice) casesOpenPrice.textContent = price * cnt;
  if (casesOpenLabel) casesOpenLabel.textContent = cnt > 1 ? `Открыть ${cnt} за` : 'Открыть за';
  document.querySelectorAll('#casesCountRow .cases-count-btn').forEach(b => {
    const on = Number(b.dataset.count) === cnt;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function casesRenderContent() {
  const c = CASE_BY_ID[casesSelectedId];
  if (!c || !casesContentGrid) return;
  if (casesDetailTitle) casesDetailTitle.textContent = c.name;
  if (casesDetailSub) casesDetailSub.innerHTML = `${(CASE_SLOTS[c.id] || []).length} подарков · ${c.price} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
  if (casesDetailThumb) casesDetailThumb.style.backgroundImage = `url('${c.img}'), url('${(GIFT_BY_ID[c.main] || {}).img || ''}')`;
  if (casesCaseDetailPanel) casesCaseDetailPanel.style.setProperty('--case-rgb', c.accentRgb);
  const slots = CASE_SLOTS[c.id] || [];
  const sortedSlots = slots.slice().sort((a, b) => ((GIFT_BY_ID[b] || {}).value || 0) - ((GIFT_BY_ID[a] || {}).value || 0));
  casesContentGrid.innerHTML = sortedSlots.map(giftId => {
    const g = GIFT_BY_ID[giftId];
    if (!g) return '';
    const r = casesRarity(g.value);
    return `<div class="cases-content-item" style="--rarity:${r.c};--rarity-rgb:${r.rgb}">
      ${g.nft === true ? '<span class="cases-content-nft">NFT</span>' : ''}
      <div class="cases-content-img" style="background-image:url('${g.img}')"></div>
      <div class="cases-content-value">${formatStars(g.value)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
    </div>`;
  }).join('');
  casesSyncOpenPrice();
}

/* ================== ВКЛАДКИ / ЭКРАНЫ ================== */
function casesSyncInvCount() {
  const invCount = document.querySelector('.cases-inv-count');
  if (invCount) invCount.textContent = `(${casesInventory.length})`;
}

function casesSetTab(tab) {
  if (upgSpinning) return;
  if (tab === 'upgrade') { showView('upgrade'); return; }
  casesTab = tab;
  casesCloseDetail();
  document.querySelectorAll('.cases-tab').forEach(b => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (casesCasesPanel) casesCasesPanel.style.display = tab === 'cases' ? 'block' : 'none';
  if (casesInventoryPanel) casesInventoryPanel.style.display = tab === 'inventory' ? 'block' : 'none';
  if (casesUpgradePanel) casesUpgradePanel.style.display = tab === 'upgrade' ? 'flex' : 'none';
  casesSyncInvCount();
  if (tab === 'inventory') casesRenderInventory();
  if (tab === 'upgrade') upgSyncUI();
  if (casesScrollEl) casesScrollEl.scrollTop = 0;
}

function casesShowDetail(id) {
  const c = CASE_BY_ID[id];
  if (!c) return;
  if (casesScrollEl && casesCaseDetailPanel && casesCaseDetailPanel.style.display === 'none') {
    casesListScroll = casesScrollEl.scrollTop;
  }
  casesSelectedId = id;
  if (casesCasesPanel) casesCasesPanel.style.display = 'none';
  if (casesInventoryPanel) casesInventoryPanel.style.display = 'none';
  if (casesUpgradePanel) casesUpgradePanel.style.display = 'none';
  if (casesCaseDetailPanel) casesCaseDetailPanel.style.display = 'flex';
  casesRenderCaseCards();
  casesRenderContent();
  casesBuildWheel();
  if (casesScrollEl) casesScrollEl.scrollTop = 0;
}

function casesCloseDetail() {
  casesAbortAllAnimations();
  const wasOpen = !!casesCaseDetailPanel && casesCaseDetailPanel.style.display !== 'none';
  if (casesCaseDetailPanel) casesCaseDetailPanel.style.display = 'none';
  if (casesCasesPanel) casesCasesPanel.style.display = casesTab === 'cases' ? 'block' : 'none';
  if (casesInventoryPanel) casesInventoryPanel.style.display = casesTab === 'inventory' ? 'block' : 'none';
  if (casesUpgradePanel) casesUpgradePanel.style.display = casesTab === 'upgrade' ? 'flex' : 'none';
  casesRenderCaseCards();
  if (wasOpen && casesScrollEl) casesScrollEl.scrollTop = casesListScroll;
}

/* ================== ИНВЕНТАРЬ ================== */
function casesRenderInventory() {
  if (typeof rpRenderInventory === 'function') rpRenderInventory();
  if (!casesInvGrid) return;
  const sumEl = document.getElementById('casesInvSummary');
  const sellAllBtn = document.getElementById('casesInvSellAllBtn');
  const sellAllSumEl = document.getElementById('casesInvSellAllSum');
  if (casesInvHint) casesInvHint.textContent = casesInventory.length ? `${casesInventory.length} шт.` : '';
  if (!casesInventory || casesInventory.length === 0) {
    if (sumEl) sumEl.style.display = 'none';
    if (sellAllBtn) sellAllBtn.style.display = 'none';
    casesInvGrid.innerHTML = `<div class="cases-inv-empty">
      <div class="cases-inv-empty-ico">🎁</div>
      <div class="cases-inv-empty-title">Инвентарь пока пуст</div>
      <div class="cases-inv-empty-sub">Откройте кейс — выпавшие подарки появятся здесь</div>
      <button type="button" class="cases-inv-empty-btn" onclick="casesSetTab('cases')">К кейсам</button>
    </div>`;
    return;
  }
  const total = casesInventory.reduce((sum, it) => sum + (Number(it && it.value) || 0), 0);
  if (sumEl) {
    sumEl.style.display = 'flex';
    sumEl.innerHTML = `<div class="cases-inv-sum-item"><span>Предметов</span><b>${casesInventory.length}</b></div>
      <div class="cases-inv-sum-item"><span>Общая стоимость</span><b class="gold">${formatStars(total)} <img class="inline-star" src="goldstar.webp" alt="⭐"></b></div>`;
  }
  if (sellAllBtn) {
    sellAllBtn.style.display = 'flex';
    sellAllBtn.disabled = false;
    if (sellAllSumEl) sellAllSumEl.textContent = formatStars(casesSellTotalValue(casesInventory));
  }
  casesInvGrid.innerHTML = casesInventory.map(item => {
    const g = GIFT_BY_ID[item.giftId] || { name: item.name || 'Подарок', value: item.value || 0, img: item.img || '' };
    const r = casesRarity(item.value ?? g.value);
    const img = g.img || item.img || '';
    const id = escapeHtml(String(item.id || ''));
    const val = Number(item.value || 0);
    const sellPrice = getGiftSellPrice(item);
    return `<div class="cases-inv-card" data-id="${id}" style="--rarity:${r.c};--rarity-rgb:${r.rgb}">
      ${g.nft === true ? '<span class="cases-inv-nft">NFT</span>' : ''}
      <div class="cases-inv-art"><div class="cases-inv-img" style="background-image:url('${img}')"></div></div>
      <div class="cases-inv-value">${formatStars(val)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
      <div class="cases-inv-actions">
        <button type="button" class="cases-inv-btn sell" data-id="${id}">Продать за ${sellPrice} <img class="inline-star" src="goldstar.webp" alt="⭐"></button>
        <div class="cases-inv-row">
          <button type="button" class="cases-inv-btn wd" data-id="${id}">Вывести</button>
          <button type="button" class="cases-inv-btn upg" data-id="${id}">Улучшить</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

/* ================== LIVE-ЛЕНТА ================== */
function casesAddDrop(giftId, value, nick) {
  if (!casesLiveTape) return;
  const g = GIFT_BY_ID[giftId] || Object.values(GIFT_BY_ID).find(x => x.name === giftId) || { img: '', name: '' };
  const name = nick || CASE_LIVE_NICKS[Math.floor(Math.random() * CASE_LIVE_NICKS.length)];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  const ava = CASE_LIVE_AVA[h % CASE_LIVE_AVA.length];
  const el = document.createElement('div');
  el.className = 'cases-live-card';
  el.innerHTML = `<div class="cases-live-img" style="background-image:url('${g.img}')"></div>
    <div class="cases-live-body">
      <div class="cases-live-user"><span class="cases-live-ava" style="background:${ava}">${escapeHtml(name.charAt(0).toUpperCase())}</span><span class="cases-live-nick">${escapeHtml(name)}</span></div>
      <div class="cases-live-val">${Number(value)} <img class="live-star" src="goldstar.webp" alt="⭐"></div>
    </div>`;
  casesLiveTape.insertBefore(el, casesLiveTape.firstChild);
  while (casesLiveTape.children.length > 10) casesLiveTape.lastChild.remove();
}

function casesPushRandomDrop() {
  const pool = ['gift_rose', 'gift_box', 'gift_cake', 'gift_rocket', 'gift_bouquet', 'gift_trophy', 'gift_diamond', 'gift_ring', 'gift_champagne', 'gift_lolpop', 'gift_calendar', 'gift_crystal', 'gift_candy', 'gift_liberty', 'gift_cupcake', 'gift_socks', 'gift_sword', 'gift_bells', 'gift_voodoo', 'gift_cigar', 'gift_watch', 'gift_icecream', 'gift_bday', 'gift_stellar_rocket', 'gift_cocoa', 'gift_snoop', 'gift_lemon_bouquet', 'gift_input_key', 'gift_mask', 'gift_moon', 'gift_peonies', 'gift_mittens', 'gift_mochi', 'gift_chimp', 'gift_eye', 'gift_bell', 'gift_sakura', 'gift_ufc', 'gift_pumpkin', 'gift_broom', 'gift_cigar_snoop', 'gift_dryer', 'gift_web_heart', 'gift_heels', 'gift_pacifier', 'gift_locket', 'gift_eagle', 'gift_eternal_rose', 'gift_pink_bear', 'gift_diamond_ring', 'gift_skull', 'gift_helmet', 'gift_genie_lamp'];
  const g = GIFT_BY_ID[pool[Math.floor(Math.random() * pool.length)]];
  if (g) casesAddDrop(g.id, g.value);
}

/* ================== УПРАВЛЕНИЕ / СОБЫТИЯ ================== */
function casesSyncControls() {
  if (casesSoundBtn) {
    casesSoundBtn.classList.toggle('active', soundOn);
    casesSoundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    const ico = casesSoundBtn.querySelector('.cases-ctrl-ico');
    if (ico) ico.textContent = soundOn ? '🔊' : '🔇';
  }
}

let casesWired = false;
function casesWireOnce() {
  if (casesWired) return;
  casesWired = true;
  const openFromCard = e => {
    const btn = e.target.closest('.cases-case-card');
    if (btn && btn.dataset.id) {
      haptic('light');
      casesShowDetail(btn.dataset.id);
    }
  };
  casesCaseGrid?.addEventListener('click', openFromCard);
  casesMoreGrid?.addEventListener('click', openFromCard);
  document.getElementById('casesDetailBack')?.addEventListener('click', casesCloseDetail);
  document.querySelectorAll('.cases-tab').forEach(b => {
    b.addEventListener('click', () => casesSetTab(b.dataset.tab));
  });
  document.getElementById('casesUpgradeBanner')?.addEventListener('click', () => {
    haptic('light');
    showView('upgrade');
  });
  document.getElementById('casesInvShortcut')?.addEventListener('click', () => {
    haptic('light');
    casesSetTab('inventory');
  });
  casesOpenBtn?.addEventListener('click', casesOpen);
  casesSoundBtn?.addEventListener('click', () => {
    soundOn = !soundOn;
    saveSetting('soundOn', soundOn);
    document.querySelectorAll('.switch, .settings-switch').forEach(s => s.classList.toggle('on', soundOn));
    document.getElementById('rocketSoundBtn')?.classList.toggle('active', soundOn);
    document.querySelectorAll('.sg-sound-btn, #casesSoundBtn').forEach(b => b.classList.toggle('active', soundOn));
    casesSyncControls();
  });
  casesFairBtn?.addEventListener('click', () => {
    showAppToast('🛡️ Честная игра: каждый подарок определяется на сервере случайно, по весам кейса');
  });
  casesCountRow?.addEventListener('click', e => {
    const btn = e.target.closest('.cases-count-btn');
    if (!btn || casesSpinning) return;
    const n = Math.max(1, Math.min(5, Number(btn.dataset.count) || 1));
    if (n === casesOpenCount) return;
    casesOpenCount = n;
    haptic('light');
    casesSyncOpenPrice();
  });
  casesMultiClose?.addEventListener('click', casesCloseMultiPopup);
  casesMultiKeep?.addEventListener('click', casesCloseMultiPopup);
  casesMultiSellAll?.addEventListener('click', casesMultiSellAllItems);
  document.getElementById('casesInvSellAllBtn')?.addEventListener('click', function () { casesSellAllInventory(this); });
  casesMultiPopup?.addEventListener('click', e => {
    if (e.target === casesMultiPopup) casesCloseMultiPopup();
  });
  casesWinClose?.addEventListener('click', casesCloseWinPopup);
  casesWinTake?.addEventListener('click', casesCloseWinPopup);
  casesWinKeep?.addEventListener('click', () => {
    casesCloseWinPopup();
  });
  casesWinPopup?.addEventListener('click', e => {
    if (e.target === casesWinPopup) casesCloseWinPopup();
  });
  casesWinSell?.addEventListener('click', async () => {
    if (!casesPendingItem || casesWinSell.disabled) return;
    if (casesSellCooldownActive()) return;
    const item = casesPendingItem;
    casesWinSell.disabled = true;
    casesSellCooldownTouch();
    rpSellLastSend = Date.now();
    let res = null;
    try { res = await api('/api/cases/sell', { itemId: item.id }); } catch (e) { res = null; }
    if (res && res.ok) {
      casesSellCooldownTouch();
      rpSellLastSend = Date.now();
      applyServerBalance(res.balance, true);
      casesInventory = res.casesInventory || [];
      casesSyncInvCount();
      casesLastCaseId = '';
      casesLastBal = Number(res.balance || 0);
      casesRenderInventory();
      casesPendingItem = null;
      casesCloseWinPopup();
      showAppToast(`Продано за ${Number(res.soldValue ?? item.value ?? 0)} ⭐`);
    } else {
      casesWinSell.disabled = false;
      showAppToast((res && res.error) || 'Ошибка продажи');
    }
  });
  casesInvGrid?.addEventListener('click', async e => {
    const btn = e.target.closest('.cases-inv-btn');
    if (!btn || btn.disabled) return;
    const id = btn.dataset.id;
    if (btn.classList.contains('upg')) { upgSourceIds = [id]; upgAddedStars = 0; upgBonusStars = 0; upgTargetGiftId = null; showView('upgrade'); return; }
    if (btn.classList.contains('sell')) await casesSellItem(id, btn);
    else await casesWithdrawItem(id, btn);
  });
}

function casesSetSpinningVisual(on) {
  if (casesWheelSection) casesWheelSection.classList.toggle('cases-spinning', !!on);
}

function casesCloseWinPopup() {
  if (!casesWinPopup) return;
  const wasOpen = casesWinPopup.getAttribute('aria-hidden') === 'false' || casesWinPopup.style.display === 'flex';
  casesWinPopup.setAttribute('aria-hidden', 'true');
  casesWinPopup.style.display = 'none';
  casesSetSpinningVisual(false);
  if (casesWinSell) casesWinSell.disabled = false;
  casesWinSell.style.display = 'block';
  casesWinKeep.style.display = 'block';
  casesWinTake.style.display = 'none';
  casesWinKicker.textContent = '🎉 Поздравляем!';
  casesPendingItem = null;
  casesSpinning = false;
  if (casesOpenBtn) casesOpenBtn.disabled = false;
  if (wasOpen) casesBuildWheel(); // возвращаем ленту в исходную позицию под закрытым попапом
}

/* ================== ОТКРЫТИЕ КЕЙСА / ВЫИГРЫШ ================== */
function casesWinFx() {
  const r = casesWinImg.getBoundingClientRect();
  const cx = r.width ? r.left + r.width / 2 : window.innerWidth / 2;
  const cy = r.height ? r.top + r.height / 2 : window.innerHeight / 2;
  const colors = ['#00E68A', '#10F296', '#F59E0B', '#FFD166', '#ffffff', '#C084FC'];
  SGFx.ring(cx, cy, { color: '#00E68A', from: 24, to: 250, duration: 820, width: 4 });
  SGFx.ring(cx, cy, { color: '#F59E0B', from: 12, to: 200, duration: 680, width: 2, opacity: 0.85 });
  SGFx.burst(cx, cy, { count: 52, spread: 185, colors, shape: 'star', minSize: 4, sizeVar: 7, duration: 1050, gravity: 160 });
  SGFx.burst(cx, cy, { count: 26, spread: 130, colors, shape: 'dot', minSize: 4, sizeVar: 5, duration: 900, gravity: 210 });
  const isOpen = () => casesWinPopup && casesWinPopup.getAttribute('aria-hidden') === 'false';
  setTimeout(() => {
    if (isOpen()) SGFx.burst(window.innerWidth * 0.12, window.innerHeight * 0.3, { count: 22, spread: 120, colors, shape: 'star', minSize: 4, sizeVar: 5, duration: 950, gravity: 150, up: 0.6 });
  }, 240);
  setTimeout(() => {
    if (isOpen()) SGFx.burst(window.innerWidth * 0.88, window.innerHeight * 0.28, { count: 22, spread: 120, colors, shape: 'star', minSize: 4, sizeVar: 5, duration: 950, gravity: 150, up: 0.6 });
  }, 430);
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => { if (isOpen()) tone(f, 0.16, 'triangle', 0.06); }, i * 90));
}

function casesOpenWinPopup(item) {
  const isStars = item.type === 'stars';
  const g = GIFT_BY_ID[item.giftId] || { name: item.name || 'Подарок', value: item.value || 0, img: item.img || '' };
  const r = casesRarity(item.value ?? g.value);
  if (casesWinCard) casesWinCard.style.setProperty('--win-rgb', r.rgb);
  casesWinImg.style.backgroundImage = `url('${g.img || item.img || ''}')`;
  casesWinName.textContent = g.name || item.name || 'Подарок';
  casesWinValue.innerHTML = `${formatStars(Number(item.value || 0))} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
  casesWinSellPrice.textContent = formatStars(getGiftSellPrice(item));
  if (isStars) {
    casesWinKicker.textContent = 'Зачислено на баланс!';
    casesWinSell.style.display = 'none';
    casesWinKeep.style.display = 'none';
    casesWinTake.style.display = 'block';
  } else {
    casesWinKicker.textContent = '🎁 Поздравляем!';
    casesWinSell.style.display = 'block';
    casesWinKeep.style.display = 'block';
    casesWinTake.style.display = 'none';
  }
  casesWinSell.disabled = false;
  casesWinPopup.setAttribute('aria-hidden', 'false');
  casesWinPopup.style.display = 'flex';
  requestAnimationFrame(() => casesWinFx());
}

function casesRenderMultiPopup(items) {
  if (!casesMultiGrid) return;
  const list = Array.isArray(items) ? items : [];
  casesMultiGrid.innerHTML = list.map(it => {
    const isStars = it.type === 'stars';
    const g = GIFT_BY_ID[it.giftId] || { img: it.img || '', name: it.name || 'Подарок' };
    const r = casesRarity(it.value ?? g.value);
    const img = g.img || it.img || '';
    if (isStars) {
      return `<div class="cases-multi-item is-stars" style="--rarity:${r.c};--rarity-rgb:${r.rgb}">
        <div class="cases-multi-img"><img class="inline-star" src="goldstar.webp" alt="⭐"></div>
        <div class="cases-multi-name">Звёзды на баланс</div>
        <div class="cases-multi-val">+${formatStars(Number(it.value || 0))} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
      </div>`;
    }
    return `<div class="cases-multi-item" style="--rarity:${r.c};--rarity-rgb:${r.rgb}">
      <div class="cases-multi-img" style="background-image:url('${img}')"></div>
      <div class="cases-multi-name">${escapeHtml(g.name || it.name || 'Подарок')}</div>
      <div class="cases-multi-val">${formatStars(Number(it.value || 0))} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
    </div>`;
  }).join('');
  const total = list.reduce((s, it) => s + (Number(it && it.value) || 0), 0);
  if (casesMultiTotal) casesMultiTotal.innerHTML = `Итого: ${formatStars(total)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
  const sellable = list.filter(it => it && it.type !== 'stars');
  const sellSum = sellable.reduce((s, it) => s + casesMultiSellPrice(it), 0);
  if (casesMultiSellSum) casesMultiSellSum.textContent = formatStars(sellSum);
  if (casesMultiSellAll) {
    casesMultiSellAll.style.display = sellable.length ? 'flex' : 'none';
    casesMultiSellAll.disabled = false;
  }
}

function casesOpenMultiPopup(items) {
  casesPendingItems = Array.isArray(items) ? items.slice() : [];
  if (!casesMultiPopup) return;
  casesRenderMultiPopup(casesPendingItems);
  casesMultiPopup.setAttribute('aria-hidden', 'false');
  casesMultiPopup.style.display = 'flex';
  try { hapticNotify('success'); } catch (e) {}
}

function casesCloseMultiPopup() {
  if (!casesMultiPopup) return;
  const wasOpen = casesMultiPopup.getAttribute('aria-hidden') === 'false' || casesMultiPopup.style.display === 'flex';
  casesMultiPopup.setAttribute('aria-hidden', 'true');
  casesMultiPopup.style.display = 'none';
  casesPendingItems = [];
  casesSpinning = false;
  casesSetSpinningVisual(false);
  if (casesOpenBtn) casesOpenBtn.disabled = false;
  if (wasOpen) casesBuildWheel();
}

async function casesMultiSellAllItems() {
  const btn = casesMultiSellAll;
  if (!btn || btn.disabled) return;
  const targets = (casesPendingItems || []).filter(it => it && it.type !== 'stars');
  if (!targets.length) { casesCloseMultiPopup(); return; }
  btn.disabled = true;
  const ids = targets.map(it => it.id).filter(Boolean);
  let res = null;
  try { res = await api('/api/cases/sell-all', { itemIds: ids }); } catch (e) { res = null; }
  if (res && res.ok) {
    const soldSum = Number(res.soldValue ?? casesSellTotalValue(targets));
    const soldCount = Number(res.soldCount ?? targets.length);
    casesPendingItems = (casesPendingItems || []).filter(it => !it || it.type === 'stars' || !ids.includes(it.id));
    casesInventory = Array.isArray(res.casesInventory) ? res.casesInventory : casesInventory.filter(x => !x || !ids.includes(x.id));
    casesSyncInvCount();
    casesRenderInventory();
    applyServerBalance(res.balance, true);
    casesLastBal = Number(res.balance || 0);
    casesSellLockUntil = Math.max(casesSellLockUntil, Date.now() + 1000);
    showAppToast(`Продано ${soldCount} шт. за +${formatStars(soldSum)} ⭐`);
    try { hapticNotify('success'); } catch (e) {}
    const left = (casesPendingItems || []).filter(it => it && it.type !== 'stars');
    if (!left.length) { casesCloseMultiPopup(); return; }
    casesRenderMultiPopup(casesPendingItems);
  } else {
    btn.disabled = false;
    showAppToast((res && res.error) || 'Не удалось продать подарки');
  }
}

async function casesOpen() {
  if (casesSpinning) return;
  const c = CASE_BY_ID[casesSelectedId];
  if (!c) return;
  const count = Math.max(1, Math.min(5, Number(casesOpenCount) || 1));
  const totalCost = Number(c.price || 0) * count;
  if (balance < totalCost) { openCashierTab('deposit'); return; }
  haptic('light');
  casesWinPopup.style.display = 'none';
  casesWinPopup.setAttribute('aria-hidden', 'true');
  if (casesMultiPopup) {
    casesMultiPopup.style.display = 'none';
    casesMultiPopup.setAttribute('aria-hidden', 'true');
  }
  casesPendingItem = null;
  casesPendingItems = [];
  casesSpinning = true;
  const spinGen = ++casesSpinGen;
  casesSetSpinningVisual(true);
  casesOpenBtn.disabled = true;
  try {
    const res = await api('/api/cases/open', { caseId: c.id, count });
    if (spinGen !== casesSpinGen || currentView !== 'cases') {
      // Игрок ушёл с экрана во время запроса — сразу зачисляем выигрыш без анимации
      if (res && res.ok) {
        casesInventory = res.casesInventory || casesInventory;
        casesSyncInvCount();
        casesRenderInventory();
        applyServerBalance(res.balance, true);
      }
      return;
    }
    if (!res.ok) {
      casesLastCaseId = '';
      casesLastBal = 0;
      showAppToast(res.error || 'Ошибка кейса');
      casesSpinning = false;
      casesSetSpinningVisual(false);
      casesOpenBtn.disabled = false;
      return;
    }
    updateBalanceUI(Math.max(0, balance - totalCost), true);
    casesLastCaseId = c.id;
    casesLastBal = Number(res.balance || 0);
    const items = Array.isArray(res.items) && res.items.length ? res.items : (res.item ? [res.item] : []);
    if (!items.length) {
      showAppToast('Ошибка кейса');
      casesSpinning = false;
      casesSetSpinningVisual(false);
      casesOpenBtn.disabled = false;
      return;
    }
    if (count > 1 && items.length > 1) {
      casesPendingItems = items.slice();
      // Показываем отдельную рулетку для каждого открываемого кейса
      if (casesWheelMultiEl) {
        casesWheelMultiEl.innerHTML = '';
        casesWheelMultiEl.classList.add('active');
        casesWheelMultiEl.setAttribute('aria-hidden', 'false');
      }
      if (casesWheelStageSingle) casesWheelStageSingle.style.display = 'none';
      const wheels = items.map(it => {
        const stage = document.createElement('div');
        stage.className = 'cases-wheel-stage cases-wheel-mini';
        stage.dataset.giftId = it.giftId || '';
        stage.innerHTML = `
          <div class="cases-wheel-pointer top" aria-hidden="true"></div>
          <div class="cases-wheel-beam" aria-hidden="true"></div>
          <div class="cases-wheel-wrap"><div class="cases-wheel"></div></div>
          <div class="cases-wheel-pointer bottom" aria-hidden="true"></div>`;
        casesWheelMultiEl.appendChild(stage);
        return { stage, wrap: stage.querySelector('.cases-wheel-wrap'), strip: stage.querySelector('.cases-wheel') };
      });
      // Строим ленты без промежуточных layout-чтений, затем центрируем все за один проход
      const nearIds = items.map(it => casesRollNearMissGiftId(c.id, it.giftId));
      wheels.forEach((w, i) => casesBuildWheelInto(w.wrap, w.strip, items[i].giftId, { total: 30, skipCenter: true, nearMissGiftId: nearIds[i] }));
      void casesWheelMultiEl.offsetWidth;
      wheels.forEach(w => casesCenterWheelEl(w.wrap, w.strip));
      await Promise.all(wheels.map((w, i) => casesAnimateToEl(
        w.wrap, w.strip, items[i].giftId,
        2300 + Math.random() * 900,
        { tick: i === 0, effects: false }
      )));
      if (spinGen !== casesSpinGen || currentView !== 'cases') {
        // Анимация прервана уходом с экрана — выигрыши уже на сервере, просто обновляем инвентарь
        casesInventory = res.casesInventory || casesInventory;
        casesSyncInvCount();
        casesRenderInventory();
        applyServerBalance(res.balance, true);
        return;
      }
      casesSetSpinningVisual(false);
      // Один общий эффект на всю пачку вместо пяти тяжёлых взрывов
      try {
        const sec = casesWheelSection || casesWheelWrap;
        const r = sec.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + Math.min(r.height / 2, window.innerHeight * 0.45);
        SGFx.ring(cx, cy, { color: '#10F296', from: 20, to: 190, duration: 720, width: 3 });
        SGFx.burst(cx, cy, { count: 34, spread: 150, colors: ['#10F296', '#F59E0B', '#FFD166', '#ffffff'], shape: 'star', minSize: 4, sizeVar: 6, duration: 900, gravity: 140 });
      } catch (e) {}
      // Drops в live-ленту добавляем после анимации, чтобы не трогать DOM во время спина
      for (const it of items) casesAddDrop(it.giftId, it.value);
      casesInventory = res.casesInventory || [];
      casesSyncInvCount();
      casesRenderInventory();
      applyServerBalance(res.balance, true);
      const batch = items.slice();
      setTimeout(() => {
        if (spinGen === casesSpinGen && casesSpinning && casesPendingItems.length) casesOpenMultiPopup(batch);
      }, 280);
      return;
    }
    const item = items[0];
    casesPendingItem = item;
    casesAddDrop(item.giftId, item.value);
    // лента с «почти докрутом» рядом с победителем + шанс Near Miss (10% — байт у грани дорогой карточки)
    casesBuildWheel(item.giftId, { nearMissGiftId: casesRollNearMissGiftId(c.id, item.giftId) });
    const winnerCard = await casesAnimateTo(item.giftId);
    if (spinGen !== casesSpinGen || currentView !== 'cases') {
      // Прокрутка прервана уходом с экрана — выигрыш автоматически падает в инвентарь
      casesInventory = res.casesInventory || casesInventory;
      casesSyncInvCount();
      casesRenderInventory();
      applyServerBalance(res.balance, true);
      return;
    }
    casesSetSpinningVisual(false);
    casesInventory = res.casesInventory || [];
    casesSyncInvCount();
    casesRenderInventory();
    applyServerBalance(res.balance, true);
    // подсветка именно winnerCard под стрелками
    const cards = Array.from(casesWheel.children);
    casesMarkWinner(cards.indexOf(winnerCard), winnerCard);
    setTimeout(() => {
      if (spinGen === casesSpinGen && casesSpinning && casesPendingItem === item) casesOpenWinPopup(item);
    }, 280);
  } catch (e) {
    if (spinGen !== casesSpinGen) return;
    casesLastCaseId = '';
    casesLastBal = 0;
    casesSetSpinningVisual(false);
    showAppToast('Ошибка сети');
    casesSpinning = false;
    casesOpenBtn.disabled = false;
  }
}

async function casesSellAllInventory(btn) {
  if (!casesInventory || !casesInventory.length) return;
  if (btn) btn.disabled = true;
  try {
    const res = await api('/api/cases/sell-all', {});
    if (res && res.ok) {
      applyServerBalance(res.balance, true);
      casesInventory = res.casesInventory || [];
      casesSyncInvCount();
      casesRenderInventory();
      showAppToast(`Продано ${res.soldCount ?? ''} шт. за +${formatStars(Number(res.soldValue || 0))} ⭐`);
      try { hapticNotify('success'); } catch (e) {}
    } else {
      if (btn) btn.disabled = false;
      showAppToast((res && res.error) || 'Ошибка продажи');
    }
  } catch (e) {
    if (btn) btn.disabled = false;
    showAppToast('Ошибка сети');
  }
}

async function casesSellItem(itemId, btn) {
  if (casesSellCooldownActive()) return;
  if (btn) btn.disabled = true;
  casesSellCooldownTouch();
  rpSellLastSend = Date.now();
  const res = await api('/api/cases/sell', { itemId });
  if (res.ok) {
    casesSellCooldownTouch();
    rpSellLastSend = Date.now();
    applyServerBalance(res.balance, true);
    casesInventory = res.casesInventory || [];
    casesSyncInvCount();
    casesRenderInventory();
    showAppToast(`Продано за ${Number(res.soldValue ?? 0)} ⭐`);
  } else {
    if (btn) btn.disabled = false;
    showAppToast(res.error || 'Ошибка продажи');
  }
}

async function casesWithdrawItem(itemId, btn) {
  if (btn) btn.disabled = true;
  const res = await api('/api/cases/withdraw', { itemId });
  if (res.ok) {
    casesInventory = res.casesInventory || [];
    casesSyncInvCount();
    casesRenderInventory();
    showAppToast('Заявка на вывод подарка отправлена');
  } else {
    if (btn) btn.disabled = false;
    showAppToast(res.error || 'Ошибка');
  }
}

function casesInit() {
  if (!casesViewEl) return;
  casesWireOnce();
  if (!casesWheel.children.length) casesBuildWheel();
  casesRenderCaseCards();
  casesRenderContent();
  casesSetTab(casesTab);
  casesSyncControls();
  casesRenderInventory();
  if (!casesSeeded) {
    casesSeeded = true;
    [['gift_rocket', 50], ['gift_lolpop', 380], ['gift_sword', 520], ['gift_diamond', 100], ['gift_candy', 370]].forEach(([id, v]) => casesAddDrop(id, v));
  }
  if (!casesLiveTimer) {
    casesLiveTimer = setInterval(() => {
      if (document.hidden || currentView !== 'cases' || casesSpinning) return;
      if (Math.random() < 0.75) casesPushRandomDrop();
    }, 3800);
  }
}

/* ================= АПГРЕЙДЕР ПОДАРКОВ ================= */
let upgSourceIds = [], upgTargetGiftId = null, upgAddedStars = 0, upgBonusStars = 0, upgSort = 'asc', upgSearch = '', upgSpinning = false, upgJustSpun = false, upgPointerDeg = 0, upgMaxAdd = 0;
let upgVisualProb = 0;

const casesUpgradePanel = document.getElementById('casesUpgradePanel');
const upgSourceSlot = document.getElementById('upgSourceSlot');
const upgTargetSlot = document.getElementById('upgTargetSlot');
const upgSourceImg = document.getElementById('upgSourceImg');
const upgTargetImg = document.getElementById('upgTargetImg');
const upgSourceName = document.getElementById('upgSourceName');
const upgTargetName = document.getElementById('upgTargetName');
const upgSourceVal = document.getElementById('upgSourceVal');
const upgTargetVal = document.getElementById('upgTargetVal');
const upgWheelArcFill = document.getElementById('upgWheelArcFill');
const upgPointerWrap = document.getElementById('upgPointerWrap');
const upgChanceView = document.getElementById('upgChanceView');
const upgMultView = document.getElementById('upgMultView');
const upgAddedLabel = document.getElementById('upgAddedLabel');
const upgAddedRange = document.getElementById('upgAddedRange');
const upgAddedChips = document.getElementById('upgAddedChips');
const upgQuickFilters = document.getElementById('upgQuickFilters');
const upgPlayBtn = document.getElementById('upgPlayBtn');
const upgMyGiftsGrid = document.getElementById('upgMyGiftsGrid');
const upgTargetsGrid = document.getElementById('upgTargetsGrid');
const upgSheetBackdrop = document.getElementById('upgSheetBackdrop');
const upgMySheet = document.getElementById('upgMySheet');
const upgTargetSheet = document.getElementById('upgTargetSheet');
const upgSortBtn = document.getElementById('upgSortBtn');
const upgSearchInput = document.getElementById('upgSearchInput');
const upgMyConfirmBtn = document.getElementById('upgMyConfirmBtn');
    const upgMyCount = document.getElementById('upgMyCount');

 function upgValidTargets(sourceVal) {
  if (!(sourceVal > 0)) return [];
  const min = Math.ceil((sourceVal * 4) / 3);
  const max = sourceVal * 35;
  return CASE_GIFTS.filter(g => g.type !== 'stars' && g.id !== 'gift_pepe' && g.value >= min && g.value <= max);
}

function upgGetSelectedItems() {
  const ids = upgSourceIds.slice(0, 3);
  const items = [];
  for (const id of ids) {
    const it = casesInventory.find(i => i && i.id === id && i.type !== 'stars');
    if (it) items.push(it);
  }
  upgSourceIds = items.map(i => i.id);
  const totalValue = items.reduce((sum, it) => sum + Number(it.value || 0), 0);
  return { items, totalValue };
}

function upgQuickPick(q) {
  const { items: srcItems, totalValue: srcVal } = upgGetSelectedItems();
  if (!srcItems.length) return;
  const stake = +(srcVal + upgAddedStars).toFixed(2);
  let desiredMult;
  if (String(q).startsWith('x')) {
    desiredMult = Math.max(4 / 3, Math.min(35, Number(String(q).slice(1)) || 2));
  } else if (String(q).startsWith('p')) {
    const pct = Math.max(1, Math.min(75, Number(String(q).slice(1)) || 50));
    desiredMult = 100 / pct;
  } else return;
  const minTotal = Math.ceil((stake * 4) / 3);
  const maxTotal = Math.floor(stake * 35);
  const targetTotal = Math.max(minTotal, Math.min(maxTotal, Math.ceil(stake * desiredMult)));
  const pool = CASE_GIFTS.filter(g => g.type !== 'stars' && g.id !== 'gift_pepe');
  let best = null;
  for (const g of pool) {
    if (g.value <= targetTotal && (!best || g.value > best.value)) best = g;
  }
  if (!best) {
    best = pool.slice().sort((a, b) => a.value - b.value)[0];
    if (!best) return;
    upgBonusStars = 0;
  } else {
    upgBonusStars = Math.max(0, targetTotal - best.value);
  }
  upgTargetGiftId = best.id;
  upgSyncUI();
}

function upgClearQuickActive() {
  upgQuickFilters?.querySelectorAll('.upg-quick-chip').forEach(b => b.classList.remove('active'));
}

/* ---- шторки ---- */
function upgPositionSheets() {
  const nav = document.querySelector('.cr-bottom-nav');
  let bottom = 0;
  if (nav) { const r = nav.getBoundingClientRect(); if (r.height > 0) bottom = Math.max(0, window.innerHeight - r.top); }
  [upgMySheet, upgTargetSheet, upgSheetBackdrop].forEach(el => { if (el) el.style.bottom = bottom + 'px'; });
}
function upgCloseSheets() {
  upgMySheet?.classList.remove('open');
  upgTargetSheet?.classList.remove('open');
    document.getElementById('upgPresetsSheet')?.classList.remove('open');
  upgSheetBackdrop?.classList.remove('open');
  upgSyncUI();
}
function upgOpenSheet(which) {
  if (upgSpinning) return;
  upgCloseSheets();
  upgPositionSheets();
  const sheet = which === 'target' ? upgTargetSheet : upgMySheet;
  if (which === 'target') { upgRenderTargets(); } else { upgRenderMyGifts(); }
  sheet?.classList.add('open');
  upgSheetBackdrop?.classList.add('open');
  haptic('light');
}

function upgEmptyHtml(ico, title, sub, btnId, btnText) {
  return `<div class="upg-empty">${ico ? `<div class="e-ico">${ico}</div>` : ''}<div class="e-title">${title}</div>${sub ? `<div class="e-sub">${sub}</div>` : ''}${btnId ? `<button type="button" class="upg-empty-btn" id="${btnId}">${btnText}</button>` : ''}</div>`;
}

function upgRenderMyGifts() {
  if (!upgMyGiftsGrid) return;
  if (!casesInventory.length) {
    upgMyGiftsGrid.innerHTML = upgEmptyHtml('🎁', 'Подарков пока нет', '', 'upgOpenCasesBtn', 'Открыть кейсы');
    return;
  }
  upgMyGiftsGrid.innerHTML = casesInventory.map(item => {
    const g = GIFT_BY_ID[item.giftId] || { name: item.name || 'Подарок', value: item.value || 0, img: 'goldstar.webp' };
    const active = upgSourceIds.includes(item.id) ? ' active' : '';
    return `<div class="upg-pick-card${active}" data-id="${escapeHtml(String(item.id))}">
      <div class="upg-pick-img" style="background-image:url('${g.img || ''}')"></div>
      <div class="upg-pick-value">${formatStars(Number(item.value || 0))} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
      <div class="upg-pick-check">✓</div>
    </div>`;
  }).join('');
}

function upgRenderTargets() {
  if (!upgTargetsGrid) return;
  const { items: srcItems, totalValue: srcVal } = upgGetSelectedItems();
  if (!srcItems.length) {
    upgTargetsGrid.innerHTML = upgEmptyHtml('👆', 'Сначала выберите подарок', 'Цели подбираются под стоимость вашего подарка', 'upgPickSourceBtn', 'Выбрать подарок');
    return;
  }
  let list = upgValidTargets(srcVal);
  const q = upgSearch.trim().toLowerCase();
  if (q) list = list.filter(g => String(g.name || '').toLowerCase().includes(q));
  list = list.slice().sort((a, b) => upgSort === 'asc' ? a.value - b.value : b.value - a.value);
  if (!list.length) {
    upgTargetsGrid.innerHTML = upgEmptyHtml('', 'Ничего не нашлось', q ? '' : 'Выберите другой подарок');
    return;
  }
  upgTargetsGrid.innerHTML = list.map(g => {
    const active = g.id === upgTargetGiftId ? ' active' : '';
    const cls = 'upg-pick-card' + active;
    return `<div class="${cls}" data-id="${escapeHtml(g.id)}">
      <div class="upg-pick-img" style="background-image:url('${g.img || ''}')"></div>
      <div class="upg-pick-value">${formatStars(g.value)} <img class="inline-star" src="goldstar.webp" alt="⭐"></div>
      <div class="upg-pick-check">?</div>
    </div>`;
  }).join('');
}

function upgSyncUI() {
  const { items: srcItems, totalValue: srcVal } = upgGetSelectedItems();
  const src = srcItems[0] || null;
  const gSrc = src ? (GIFT_BY_ID[src.giftId] || { name: src.name || 'Подарок', value: src.value || 0, img: src.img || '' }) : null;

  const pool = CASE_GIFTS.filter(g => g.type !== 'stars' && g.id !== 'gift_pepe');
  const pickedGift = pool.find(g => g.id === upgTargetGiftId) || null;
  upgTargetGiftId = pickedGift ? pickedGift.id : null;
  const tgt = pickedGift;

  if (tgt && srcVal > 0) {
    const stakeLimit = (srcVal + upgAddedStars) * 35;
    const minTarget = Math.ceil((srcVal * 4) / 3);
    if (tgt.value > stakeLimit || (tgt.value + upgBonusStars) < minTarget) {
      upgTargetGiftId = null;
      upgBonusStars = 0;
    } else if (tgt.value + upgBonusStars > stakeLimit) {
      upgBonusStars = Math.max(0, Math.floor(stakeLimit) - tgt.value);
    }
  }

  const tgt2 = CASE_GIFTS.find(g => g.id === upgTargetGiftId) || null;

  let maxAdd = 0;
  if (tgt2) {
    const totalGiftVal = tgt2.value + upgBonusStars;
    maxAdd = Math.max(0, Math.min(500, Math.floor(balance), Math.floor((totalGiftVal * 3) / 4) - srcVal));
    while (maxAdd > 0 && Math.ceil(((srcVal + maxAdd) * 4) / 3) > totalGiftVal) maxAdd--;
  }
  upgAddedStars = Math.max(0, Math.min(upgAddedStars, maxAdd));
  upgMaxAdd = maxAdd;

  const stake = +(srcVal + upgAddedStars).toFixed(2);
  let mult = 0, chance = 0, prob = 0;
  if (tgt2) {
    const totalVal = +(tgt2.value + upgBonusStars).toFixed(2);
    mult = totalVal / Math.max(1, stake);
    const rawPct = 100 / mult;
    chance = Math.min(75, Math.max(1, Math.ceil(rawPct - 1e-9)));
    prob = chance / 100;
  }

  if (srcItems.length === 0) {
    if (upgSourceImg) upgSourceImg.style.backgroundImage = 'none';
    if (upgSourceImg) upgSourceImg.innerHTML = '';
    if (upgSourceName) upgSourceName.textContent = '';
    if (upgSourceVal) upgSourceVal.textContent = '';
  } else if (srcItems.length === 1) {
    if (upgSourceImg) upgSourceImg.style.backgroundImage = gSrc.img ? `url('${gSrc.img}')` : 'none';
    if (upgSourceImg) upgSourceImg.innerHTML = '';
    if (upgSourceName) upgSourceName.textContent = gSrc.name || src.name || 'Подарок';
    if (upgSourceVal) upgSourceVal.innerHTML = `${formatStars(srcVal)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
  } else {
    if (upgSourceImg) {
      upgSourceImg.style.backgroundImage = 'none';
      upgSourceImg.innerHTML = `<div class="upg-source-stack">${srcItems.map(it => {
        const g = GIFT_BY_ID[it.giftId] || {};
        return `<div class="upg-stack-icon" style="background-image:url('${g.img || ''}')"></div>`;
      }).join('')}</div>`;
    }
    if (upgSourceName) upgSourceName.textContent = `${srcItems.length} подарка`;
    if (upgSourceVal) upgSourceVal.innerHTML = `${formatStars(srcVal)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
  }
  upgSourceSlot?.classList.toggle('selected', srcItems.length > 0);

  if (tgt2) {
    if (upgTargetImg) upgTargetImg.style.backgroundImage = `url('${tgt2.img}')`;
    if (upgTargetName) upgTargetName.textContent = tgt2.name || 'Цель';
    if (upgTargetVal) upgTargetVal.innerHTML = upgBonusStars > 0 ? `${formatStars(tgt2.value)}+${formatStars(upgBonusStars)} <img class="inline-star" src="goldstar.webp" alt="⭐">` : `${formatStars(tgt2.value)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
  } else {
    if (upgTargetImg) upgTargetImg.style.backgroundImage = 'none';
    if (upgTargetName) upgTargetName.textContent = '';
    if (upgTargetVal) upgTargetVal.textContent = '';
  }
  upgTargetSlot?.classList.toggle('selected', !!tgt2);

  if (!upgSpinning && !upgJustSpun) {
    upgVisualProb = prob;
    if (upgWheelArcFill) upgWheelArcFill.style.strokeDashoffset = 314.16 * (1 - prob);
  }
  if (upgChanceView) upgChanceView.textContent = `${chance}%`;
  if (upgMultView) upgMultView.textContent = tgt2 ? `x${mult.toFixed(2)}` : 'x0.00';

  if (upgAddedRange) {
    upgAddedRange.max = String(Math.max(1, maxAdd));
    upgAddedRange.disabled = upgSpinning || !tgt2 || maxAdd <= 0;
    upgAddedRange.value = upgAddedStars;
    const pct = maxAdd > 0 ? Math.round(upgAddedStars / maxAdd * 100) : 0;
    upgAddedRange.style.background = `linear-gradient(90deg, #10F296 ${pct}%, #101B16 ${pct}%)`;
  }
  if (upgAddedLabel) upgAddedLabel.innerHTML = `+${formatStars(upgAddedStars)} <img class="inline-star" src="goldstar.webp" alt="⭐">`;

  const bal = Math.floor(balance);
  if (upgAddedChips) {
    upgAddedChips.querySelectorAll('.upg-added-chip').forEach(btn => {
      const add = btn.dataset.upgAdd === 'max' ? maxAdd : (Number(btn.dataset.upgAdd) || 0);
      const disabled = upgSpinning || !tgt2 || maxAdd <= 0 || add > maxAdd || add > bal;
      btn.disabled = disabled;
      btn.classList.toggle('active', !disabled && add === upgAddedStars);
    });
  }
  upgQuickFilters?.querySelectorAll('.upg-quick-chip').forEach(b => { b.disabled = upgSpinning || srcItems.length === 0; });

  const ready = !upgSpinning && srcItems.length > 0 && !!tgt2 && upgAddedStars <= bal;
  if (upgPlayBtn) {
    upgPlayBtn.disabled = !ready;
    upgPlayBtn.textContent = upgSpinning ? 'Улучшаем…' : (srcItems.length > 0 && tgt2 ? 'Улучшить' : 'Выберите подарок и цель');
  }
  if (upgSortBtn) upgSortBtn.textContent = upgSort === 'asc' ? '↑ Дешевые' : '↓ Дорогие';

  upgRenderMyGifts();
  upgRenderTargets();
  if (upgMyCount) upgMyCount.textContent = `(${srcItems.length}/3)`;
  if (upgMyConfirmBtn) {
    if (srcItems.length === 0) upgMyConfirmBtn.textContent = 'Закрыть';
    else upgMyConfirmBtn.innerHTML = withGoldStars(`Выбрать (${srcItems.length} · ${formatStars(srcVal)} ⭐)`);
  }
}

function upgSpin(res) {
  return new Promise(resolve => {
    const ray = upgPointerWrap;
    const box = document.getElementById('upgWheelBox');
      try { ray.getAnimations?.().forEach(a => a.cancel()); } catch (e) {}
    const cur = ((upgPointerDeg % 360) + 360) % 360;
    const serverRollDeg = (((Number(res.rollDeg) || 0) % 360) + 360) % 360;
    const won = res.ok && res.newItem;
    let land;
    const greenEdge = Math.min(355, Math.max(0, upgVisualProb * 360));
    if (!won) {
        if (Math.random() < 0.25) {
            land = greenEdge + 1.5 + Math.random() * 4;
        } else {
            land = greenEdge + 2 + Math.random() * (358 - greenEdge - 2);
        }
    } else {
        land = Math.min(serverRollDeg, Math.max(1, greenEdge - 1.5));
    }
    const startDeg = upgPointerDeg;
    const dur = 6200;
    const delta = (land - cur + 360) % 360;
    const total = 5 * 360 + delta + (delta < 40 ? 360 : 0);
    const endDeg = startDeg + total;
    const easeOut = k => 1 - Math.pow(1 - k, 3);
    const t0 = performance.now();
    let lastTickAt = 0, nextTickDeg = startDeg, raf = 0, done = false, tense = false;
    const tickSound = (slow) => { try { tone(slow ? 1400 : 950, 0.03, 'square', slow ? 0.05 : 0.03); } catch (e) {} };
    const finish = () => {
      if (done) return; done = true;
      cancelAnimationFrame(raf);
      ray.style.transform = `rotate(${endDeg}deg)`;
      ray.classList.remove('tense');
      box?.classList.remove('upg-tense');
      upgPointerDeg = endDeg;
      try {
        ray.animate([
          { transform: `rotate(${endDeg}deg)` },
          { transform: `rotate(${endDeg + 4}deg)` },
          { transform: `rotate(${endDeg - 3}deg)` },
          { transform: `rotate(${endDeg + 2}deg)` },
          { transform: `rotate(${endDeg}deg)` }
        ], { duration: 520, easing: 'cubic-bezier(.2, 0, 0, 1)' });
      } catch (e) {}
      resolve();
    };
    function frame(ts) {
      if (done) return;
      const k = Math.max(0, Math.min(1, (ts - t0) / dur));
      const rel = total * easeOut(k);
      const deg = startDeg + rel;
      ray.style.transform = `rotate(${deg}deg)`;
      const remain = total - rel;
      if (!tense && remain < 60) { tense = true; ray.classList.add('tense'); box?.classList.add('upg-tense'); }
      const spacing = 5 + 24 * (remain / total);
      if (deg >= nextTickDeg) {
        const slow = remain < 80;
        if (ts - lastTickAt >= 45) {
          lastTickAt = ts;
          haptic(slow ? 'medium' : 'light');
          tickSound(slow);
        }
        nextTickDeg = deg + spacing;
      }
      if (k < 1) raf = requestAnimationFrame(frame); else finish();
    }
    ray.style.transition = 'none';
    ray.style.transform = `rotate(${startDeg}deg)`;
    raf = requestAnimationFrame(frame);
    setTimeout(finish, dur + 400);
  });
}

async function upgPlay() {
  if (upgSpinning || casesSpinning) return;
  const { items: srcItems, totalValue: srcVal } = upgGetSelectedItems();
  const tgt = GIFT_BY_ID[upgTargetGiftId];
  if (!srcItems.length || !tgt) return;
  if (upgAddedStars > balance) { openCashierTab('deposit'); return; }
  upgCloseSheets();
  upgSpinning = true;
  upgSyncUI();
  try {
    const res = await api('/api/upgrade/play', { itemIds: srcItems.map(i => i.id), targetGiftId: upgTargetGiftId, addedStars: upgAddedStars, bonusStars: upgBonusStars });
    if (!res || !res.ok) {
      showAppToast(res?.error || 'Не удалось улучшить подарок');
      return;
    }
    await upgSpin(res);
    {
      const wb = document.getElementById('upgWheelBox');
      if (wb) {
        wb.classList.remove('upg-tense');
        const ok = !!(res.ok && res.newItem);
        wb.classList.remove('upg-win', 'upg-lose');
        void wb.offsetWidth;
        wb.classList.add(ok ? 'upg-win' : 'upg-lose');
        setTimeout(() => wb.classList.remove('upg-win', 'upg-lose'), 2200);
      }
    }
    applyServerBalance(res.balance, true);
    if (res.bonusBalance !== undefined) {
      window.currentBonusBalance = Number(res.bonusBalance || 0);
      const bonusEl = document.getElementById('rpBonusBalanceVal');
      if (bonusEl) bonusEl.textContent = formatStars(window.currentBonusBalance);
    }
    casesInventory = res.casesInventory || casesInventory;
    casesSyncInvCount();
    casesRenderInventory();
    if (res.totalWagered !== undefined) { userWagered = Number(res.totalWagered); updateWithdrawWagerBox(); }
    if (res.dailyWagered !== undefined) { dailyWagered = Number(res.dailyWagered); updateDailyQuestUI(); }
    handleLiveWinsPayload(res);
    const won = res.ok && res.newItem;
      upgAddedStars = 0;
      upgBonusStars = 0;
      upgTargetGiftId = null;
      if (won) {
        upgSourceIds = res.newItem ? [res.newItem.id] : [];
        casesAddDrop(res.newItem.giftId, res.newItem.value);
        sfxWin(); hapticNotify('success');
        const wbEl = document.getElementById('upgWheelBox');
        if (wbEl) {
          const r = wbEl.getBoundingClientRect();
          SGFx.burst(r.left + r.width / 2, r.top + r.height / 2, {
            count: 64, spread: 240,
            colors: ['#FFD60A', '#F59E0B', '#10F296', '#ffffff', '#FFE27A'],
            shape: 'star', minSize: 5, sizeVar: 9, duration: 1150, gravity: 140
          });
          SGFx.ring(r.left + r.width / 2, r.top + r.height / 2, {
            color: '#FFD60A', from: 10, to: 220, duration: 750, width: 5
          });
        }
      } else {
        upgSourceIds = [];
        sfxLoss(); hapticNotify('error');
        SGFx.shake(document.getElementById('upgWheelBox'));
      }
  } catch (e) {
    upgAddedStars = 0;
    showAppToast('Ошибка сети');
  } finally {
    upgSpinning = false;
    upgClearQuickActive();
    upgJustSpun = true;
    upgSyncUI();
    upgJustSpun = false;
  }
}
let upgWired = false;
function upgWire() {
  if (upgWired) return;
  upgWired = true;
    const ALL_UPG_PRESETS = [
    { id: 'p1', label: '1%' }, { id: 'p5', label: '5%' }, { id: 'p10', label: '10%' },
    { id: 'p15', label: '15%' }, { id: 'p25', label: '25%' }, { id: 'p30', label: '30%' },
    { id: 'p35', label: '35%' }, { id: 'p50', label: '50%' }, { id: 'p65', label: '65%' },
    { id: 'p75', label: '75%' }, { id: 'x2', label: 'x2' }, { id: 'x3', label: 'x3' },
    { id: 'x5', label: 'x5' }, { id: 'x10', label: 'x10' }
  ];
 let activePresets = null;
  try {
    activePresets = safeJsonParse(localStorage.getItem('upg_presets_v1') || 'null', null);
  } catch (e) {}
  if (!Array.isArray(activePresets) || !activePresets.length) activePresets = ['x2', 'x5', 'p25', 'p50', 'p75'];

  function renderUpgQuickBar() {
    if (!upgQuickFilters) return;
    upgQuickFilters.innerHTML = activePresets.map(id => {
      const p = ALL_UPG_PRESETS.find(x => x.id === id);
      return p ? `<button type="button" class="upg-quick-chip" data-upg-q="${p.id}">${p.label}</button>` : '';
    }).join('');
  }
  function renderUpgPresetsGrid() {
    const grid = document.getElementById('upgPresetsGrid');
    const cnt = document.getElementById('upgPresetsCount');
    if (cnt) cnt.textContent = `(${activePresets.length}/5)`;
    if (!grid) return;
    grid.innerHTML = ALL_UPG_PRESETS.map(p =>
      `<button type="button" class="upg-preset-opt${activePresets.includes(p.id) ? ' active' : ''}" data-pid="${p.id}">${p.label}</button>`
    ).join('');
  }
  renderUpgQuickBar();

  document.getElementById('upgPresetsBtn')?.addEventListener('click', () => {
    if (upgSpinning) return;
    upgCloseSheets();
    upgPositionSheets();
    renderUpgPresetsGrid();
    const ps = document.getElementById('upgPresetsSheet');
    if (ps) { ps.style.bottom = (upgMySheet?.style.bottom || '0px'); ps.classList.add('open'); }
    upgSheetBackdrop?.classList.add('open');
  });
  document.getElementById('upgPresetsClose')?.addEventListener('click', upgCloseSheets);
  document.getElementById('upgPresetsSave')?.addEventListener('click', () => {
    try { localStorage.setItem('upg_presets_v1', JSON.stringify(activePresets)); } catch {}
    renderUpgQuickBar();
    upgSyncUI();
    upgCloseSheets();
  });
  document.getElementById('upgPresetsGrid')?.addEventListener('click', e => {
    const btn = e.target.closest('.upg-preset-opt');
    if (!btn) return;
    const id = btn.dataset.pid;
    if (activePresets.includes(id)) {
      if (activePresets.length <= 1) return;
      activePresets = activePresets.filter(x => x !== id);
    } else {
      if (activePresets.length >= 5) { showAppToast('Можно выбрать максимум 5 кнопок'); return; }
      activePresets.push(id);
    }
    renderUpgPresetsGrid();
  });
  upgPlayBtn?.addEventListener('click', () => { if (upgSpinning) return; upgPlay(); });
  document.getElementById('upgRulesBtn')?.addEventListener('click', () => rpOpenInfo('upgrade'));
  document.getElementById('upgFairBtn')?.addEventListener('click', () => rpOpenInfo('fair'));
  upgSourceSlot?.addEventListener('click', () => upgOpenSheet('my'));
  upgTargetSlot?.addEventListener('click', () => upgOpenSheet('target'));
  upgSheetBackdrop?.addEventListener('click', upgCloseSheets);
  document.getElementById('upgMyClose')?.addEventListener('click', upgCloseSheets);
  document.getElementById('upgTargetClose')?.addEventListener('click', upgCloseSheets);
  window.addEventListener('resize', () => { if (upgMySheet?.classList.contains('open') || upgTargetSheet?.classList.contains('open')) upgPositionSheets(); });
  upgSortBtn?.addEventListener('click', () => { upgSort = upgSort === 'asc' ? 'desc' : 'asc'; upgSyncUI(); });
  upgSearchInput?.addEventListener('input', () => { upgSearch = upgSearchInput.value || ''; upgRenderTargets(); });
  upgAddedRange?.addEventListener('input', () => {
    if (upgSpinning) return;
    upgAddedStars = Math.floor(Number(upgAddedRange.value) || 0);
    upgClearQuickActive();
    upgSyncUI();
  });
  upgAddedChips?.addEventListener('click', e => {
    if (upgSpinning) return;
    const btn = e.target.closest('.upg-added-chip');
    if (!btn || btn.disabled) return;
    upgAddedStars = btn.dataset.upgAdd === 'max' ? upgMaxAdd : (Number(btn.dataset.upgAdd) || 0);
    upgClearQuickActive();
    upgSyncUI();
  });
  upgMyGiftsGrid?.addEventListener('click', e => {
    if (upgSpinning) return;
    if (e.target.closest('#upgOpenCasesBtn')) { upgCloseSheets(); showView('cases'); return; }
    const card = e.target.closest('.upg-pick-card[data-id]');
    if (!card) return;
    const id = card.dataset.id;
    if (upgSourceIds.includes(id)) {
      upgSourceIds = upgSourceIds.filter(x => x !== id);
    } else if (upgSourceIds.length < 3) {
      upgSourceIds.push(id);
    } else {
      showAppToast('Максимум 3 подарка за один апгрейд');
      hapticNotify('warning');
      return;
    }
    upgAddedStars = 0;
    upgBonusStars = 0;
    upgClearQuickActive();
    const { totalValue: srcVal } = upgGetSelectedItems();
    if (upgTargetGiftId) {
      const tgt = CASE_GIFTS.find(g => g.id === upgTargetGiftId);
      const minTarget = Math.ceil((srcVal * 4) / 3);
      const maxTotal = srcVal * 35;
      if (!tgt || tgt.value < minTarget || tgt.value > maxTotal) {
        upgTargetGiftId = null;
      }
    }
    upgSyncUI();
  });
  upgTargetsGrid?.addEventListener('click', e => {
    if (upgSpinning) return;
    if (e.target.closest('#upgPickSourceBtn')) { upgOpenSheet('my'); return; }
    const card = e.target.closest('.upg-pick-card[data-id]');
    if (!card) return;
    upgTargetGiftId = card.dataset.id;
    upgBonusStars = 0;
    upgClearQuickActive();
    upgCloseSheets();
    upgSyncUI();
  });
  upgQuickFilters?.addEventListener('click', e => {
    if (upgSpinning) return;
    const btn = e.target.closest('.upg-quick-chip[data-upg-q]');
    if (!btn || btn.disabled) return;
    upgQuickPick(btn.dataset.upgQ);
    upgQuickFilters.querySelectorAll('.upg-quick-chip').forEach(b => b.classList.toggle('active', b === btn));
  });
  upgMyConfirmBtn?.addEventListener('click', () => upgCloseSheets());
}

upgWire();


updateDailyQuestUI(); updateLobbyUI(); showView('cases'); renderRocketHistory(); syncRocketBetUI(); renderRocketParticipants(); authUser(); sgSyncAll('slots', true); sgRenderHistory('slots');
buildBannerSlides();

/* ============================================================
   Подтверждение покупки бонус-раунда 15× (Кирка)
   ============================================================ */
const BONUS_BUY_CONFIG = {
    pickaxe: {
        title: '⚡ Бонус-раунд · Кирка',
        desc: '4 спина подряд: первый по вашей ставке и ещё 3 по ставке 4,67× (в сумме 15× ставки). Шансы и RTP те же, что в обычной игре. Все 4 спина прокрутятся автоматически!',
        icon: '⛏',
        tag: 'Бонус 15× · Кирка',
        img: 'bonus_pickaxe.webp'
    }
};
let bonusBuyGame = null;

function bonusBuyBet(game) {
    const inputId = game === 'fishing' ? 'fkBet' : 'pkBet';
    const raw = Number(document.getElementById(inputId)?.value) || 1;
    return Math.min(150, Math.max(1, Math.floor(raw)));
}

function closeBonusBuyModal() {
    document.getElementById('bonusBuyModal')?.classList.remove('open');
    bonusBuyGame = null;
}

function openBonusBuyModal(game) {
    // Кирка: современное меню выбора кирки (как в оригинале Falling Pickaxe)
    if (game === 'pickaxe') {
        if (typeof pkOpenBuyModal === 'function') { pkOpenBuyModal(); return; }
        return;
    }
    const cfg = BONUS_BUY_CONFIG[game];
    if (!cfg) return;
    // Не открываем во время активного раунда или серии бесплатных спинов
    if (game === 'pickaxe' && (pkBusy || pkFreeSpins > 0)) return;

    const bet = bonusBuyBet(game);
    const cost = +(bet * 15).toFixed(2);
    // Недостаточно звёзд — сразу открываем кассу и показываем тост
    if ((Number(balance) || 0) < cost) {
        closeBonusBuyModal();
        openCashierTab('deposit');
        showAppToast('Недостаточно звёзд');
        return;
    }

    bonusBuyGame = game;
    const modal = document.getElementById('bonusBuyModal');
    const art = document.getElementById('bonusBuyArt');
    const title = document.getElementById('bonusBuyTitle');
    const desc = document.getElementById('bonusBuyDesc');
    const amount = document.getElementById('bonusBuyAmount');
    const confirmBtn = document.getElementById('bonusBuyConfirmBtn');
    const img = document.getElementById('bonusBuyImg');
    const fallback = document.getElementById('bonusBuyArtFallback');
    const icon = document.getElementById('bonusBuyArtIco');
    const tag = document.getElementById('bonusBuyArtTag');

    if (title) title.textContent = cfg.title;
    if (desc) desc.textContent = cfg.desc;
    if (amount) amount.textContent = formatStars(cost);
    if (confirmBtn) confirmBtn.innerHTML = withGoldStars('Купить и крутить · ' + formatStars(cost) + ' ⭐');
    if (icon) icon.textContent = cfg.icon;
    if (tag) tag.textContent = cfg.tag;
    if (art) art.dataset.game = game;

    // Баннер: путь берём из data-src-* (легко заменить на свою картинку).
    // Пока файла нет / он не загрузился — показываем красивую заглушку.
    if (img) {
        const showFallback = () => {
            img.style.display = 'none';
            if (fallback) fallback.style.display = '';
        };
        const showImage = () => {
            img.style.display = 'block';
            if (fallback) fallback.style.display = 'none';
        };
        img.onload = showImage;
        img.onerror = showFallback;
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.objectFit = 'cover';
        img.style.display = 'none';
        if (fallback) fallback.style.display = 'none';
        if (game === 'pickaxe') {
            img.alt = 'Бонус-раунд 4 спина';
            img.src = 'bonus_pickaxe.webp';
        } else {
            img.alt = cfg.title;
            const src = img.dataset.srcFishing || cfg.img;
            img.src = src + (src.includes('?') ? '&' : '?') + 'v=1';
        }
        if (img.complete && img.naturalWidth > 0) showImage();
        else if (img.complete && img.currentSrc && img.naturalWidth === 0) showFallback();
    }

    if (modal) modal.classList.add('open');
}

function confirmBonusBuy() {
    const game = bonusBuyGame;
    closeBonusBuyModal();
    if (!game) return;
    const bet = bonusBuyBet(game);
    const cost = +(bet * 15).toFixed(2);
    // Баланс мог измениться, пока окно было открыто
    if ((Number(balance) || 0) < cost) {
        openCashierTab('deposit');
        showAppToast('Недостаточно звёзд');
        return;
    }
    if (game === 'pickaxe') {
        if (pkBusy || pkFreeSpins > 0) return;
        pkPlay('bonus_buy');
    }
}

(function initBonusBuyModal() {
    const modal = document.getElementById('bonusBuyModal');
    if (!modal) return;
    document.getElementById('bonusBuyConfirmBtn')?.addEventListener('click', confirmBonusBuy);
    document.getElementById('bonusBuyCancelBtn')?.addEventListener('click', closeBonusBuyModal);
    document.getElementById('bonusBuyCloseBtn')?.addEventListener('click', closeBonusBuyModal);
})();
window.openBonusBuyModal = openBonusBuyModal;
window.closeBonusBuyModal = closeBonusBuyModal;

/* ============================================================
   Итоговое окно бонус-раунда (Кирка / Рыбалка)
   ============================================================ */
const BONUS_RESULT_CONFIG = {
    pickaxe: { kicker: '⛏ Бонус-раунд · Кирка', icon: '🎉' },
    fishing: { kicker: '🎣 Бонус-раунд · Рыбалка', icon: '🎉' }
};

function closeBonusResultModal() {
    document.getElementById('bonusResultModal')?.classList.remove('open');
}

function openBonusResultModal(opts) {
    const o = opts || {};
    const game = o.game === 'fishing' ? 'fishing' : 'pickaxe';
    const cfg = BONUS_RESULT_CONFIG[game];
    const win = Math.max(0, Number(o.win) || 0);
    const cost = Math.max(0, Number(o.cost) || 0);
    const bet = Math.max(0, Number(o.bet) || 0);
    const base = cost > 0 ? cost : bet;

    const modal = document.getElementById('bonusResultModal');
    const card = document.getElementById('bonusResultCard');
    const kicker = document.getElementById('bonusResultKicker');
    const art = document.getElementById('bonusResultArt');
    const sum = document.getElementById('bonusResultSum');
    const sub = document.getElementById('bonusResultSub');
    if (!modal) return;

    if (card) card.dataset.game = game;
    if (kicker) kicker.textContent = cfg.kicker;
    if (art) art.textContent = cfg.icon;
    if (sum) sum.innerHTML = '+' + formatStars(win) + ' <img class="bonus-result-star" src="goldstar.webp" alt="⭐">';
    if (sub) {
        const mult = base > 0 ? 'x' + (win / base).toFixed(2) : '';
        if (cost > 0) sub.innerHTML = withGoldStars('Куплено за ' + formatStars(cost) + ' ⭐' + (mult ? ' · Итог ' + mult : ''));
        else if (mult) sub.textContent = 'Бонусная серия · Итог ' + mult;
        else sub.textContent = 'Бонусная серия завершена';
    }

    modal.classList.add('open');
    if (win > 0) {
        sfxWin();
        hapticNotify('success');
    }
}

(function initBonusResultModal() {
    const modal = document.getElementById('bonusResultModal');
    if (!modal) return;
    document.getElementById('bonusResultOkBtn')?.addEventListener('click', closeBonusResultModal);
    document.getElementById('bonusResultCloseBtn')?.addEventListener('click', closeBonusResultModal);
})();
window.openBonusResultModal = openBonusResultModal;
window.closeBonusResultModal = closeBonusResultModal;

/* ============================================================
   TON / GRAM: некастодиальное пополнение через TON Connect
   ============================================================ */
const TON_POLL_MS = 4000;
const TON_ORDER_STORAGE_PREFIX = 'sp_ton_pending_order_v1_';
let tonRate = null;
let tonRatePromise = null;
let tonAmountTouched = false;
let tonActiveOrder = null;
let tonPollTimer = null;
let tonCountdownTimer = null;
let tonCheckBusy = false;
let tonPayBusy = false;
let tonBuyBusy = false;
let tonWalletAutoSend = false;
let tonConnUI = null;

function tonFmt(v) {
    const n = Number(v) || 0;
    const s = n.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
    return s === '-0' ? '0' : s;
}

function tonSetError(msg) {
    const el = document.getElementById('tonError');
    if (el) el.textContent = msg ? String(msg) : '';
}

function tonReadAmount() {
    const inp = document.getElementById('tonAmountInput');
    if (!inp) return 0;
    const n = Number(String(inp.value || '').replace(',', '.').trim());
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.round(n * 100) / 100;
}

// Точная копия расчёта с сервера (tonStarsFor в worker.js): звёзды округляются ВНИЗ.
function tonStarsPreview(amountTon, rate) {
    const r = rate || tonRate;
    if (!r || r._error) return 0;
    const raw = (Number(amountTon) || 0) * (Number(r.usdPrice) || 0) / (Number(r.starPriceUsd) || 0.015);
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Math.floor(Number(raw.toFixed(6)));
}

// Бонус к пополнению (только промокод или Счастливый час — что больше). Автобонус первого депозита убран.
function tonEffectiveBonus() {
    const promoPct = Math.max(0, Number(pendingDepositPromoPct) || 0);
    const hhPct = Math.max(0, Number(happyHourPct) || 0);
    if (hhPct > promoPct) return { pct: hhPct, source: 'hh' };
    return { pct: promoPct, source: 'promo' };
}

function tonAmountError(amount, rate) {
    const r = rate || tonRate;
    if (!r) return 'Курс TON ещё загружается';
    if (r._error) return r._error;
    if (!r.receiverConfigured) return 'TON-пополнение временно недоступно';
    const minStars = Number(r.minStars) || 15;
    const minTon = Number(r.minTon) || 0.1;
    const maxTon = Number(r.maxTon) || 500;
    if (!Number.isFinite(amount) || amount <= 0) return 'Введите сумму в TON';
    if (amount < minTon - 1e-9) return `Минимальная сумма — ${tonFmt(minTon)} TON (${minStars} ⭐)`;
    if (amount > maxTon + 1e-9) return `Максимум — ${tonFmt(maxTon)} TON за заявку`;
    if (tonStarsPreview(amount, r) < minStars) return `Минимальная сумма — ${tonFmt(minTon)} TON (${minStars} ⭐)`;
    return '';
}

/* ---- TON Connect UI ---- */
function tonManifestUrl() {
    try { return new URL('tonconnect-manifest.json', location.href).href; } catch (e) { return ''; }
}

function tonGetUI() {
    if (tonConnUI) return tonConnUI;
    const lib = window.TON_CONNECT_UI;
    if (!lib || !lib.TonConnectUI) {
        throw new Error('TON Connect не загрузился. Проверьте интернет и обновите страницу.');
    }
    const manifestUrl = tonManifestUrl();
    if (!/^https:\/\//i.test(manifestUrl)) {
        throw new Error('Откройте игру по HTTPS, чтобы подключить TON-кошелёк.');
    }
    const ui = new lib.TonConnectUI({ manifestUrl });
    ui.onStatusChange((wallet) => {
        if (wallet && tonWalletAutoSend) {
            tonWalletAutoSend = false;
            try {
                if (!ui.modalState || ui.modalState.status === 'opened') ui.closeModal();
            } catch (e) {}
            const o = tonActiveOrder;
            if (o && o.status === 'pending') {
                setTimeout(() => { tonSendActiveOrder(); }, 200);
            }
        }
        setTimeout(() => { try { tonRefreshUI(); } catch (e) {} }, 0);
    });
    // Если пользователь закрыл окно подключения, не подключив кошелёк, — снимаем флаг автоотправки.
    if (typeof ui.onModalStateChange === 'function') {
        ui.onModalStateChange((state) => {
            const status = state && state.status ? String(state.status) : '';
            if (status && status !== 'opened' && !ui.connected && tonWalletAutoSend) {
                tonWalletAutoSend = false;
                const o = tonActiveOrder;
                if (o) { o._autoSend = false; tonSaveOrder(); }
                setTimeout(() => { try { tonRefreshUI(); } catch (e) {} }, 0);
            }
        });
    }
    tonConnUI = ui;
    return ui;
}

// Собирает BOC одной ячейки с текстовым комментарием: op=0 (32 бита) + UTF-8 строка (как storeStringTail в @ton/core).
// Формат проверен сравнением с beginCell().storeUint(0,32).storeStringTail(text).endCell().toBoc({idx:false,crc32:false}).
function tonBuildCommentPayload(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    const dataLen = 4 + bytes.length;
    // Одна ячейка BOC без индексов и CRC: d2 = dataLen*2 должен помещаться в 1 байт => dataLen <= 63.
    if (!bytes.length || dataLen > 63) throw new Error('Некорректный комментарий к платежу');
    const total = 2 + dataLen;
    const out = new Uint8Array(13 + dataLen);
    out.set([0xb5, 0xee, 0x9c, 0x72], 0); // magic
    out[4] = 0x01; // flags: has_idx=0, has_crc32c=0, has_cache_bits=0, size_bytes=1
    out[5] = 0x01; // off_bytes = 1
    out[6] = 0x01; // cells = 1
    out[7] = 0x01; // roots = 1
    out[8] = 0x00; // absent = 0
    out[9] = total & 0xff;
    out[10] = 0x00; // root index
    out[11] = 0x00; // d1: ordinary cell, 0 refs, no special bits
    out[12] = dataLen * 2; // d2: 4 op-байта + текст
    out[13] = 0; out[14] = 0; out[15] = 0; out[16] = 0; // op = 0
    out.set(bytes, 17);
    let bin = '';
    for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
    return btoa(bin);
}

/* ---- Курс TON ---- */
function tonRefreshRateUI() {
    const line = document.getElementById('tonRateLine');
    const note = document.getElementById('tonRateNote');
    const minLabel = document.getElementById('tonMinLabel');
    const minHint = document.getElementById('tonMinHint');
    const rate = tonRate;
    if (line) {
        if (!rate) line.textContent = 'Загрузка…';
        else if (rate._error) line.textContent = 'Недоступен';
        else {
            const perTon = Number(rate.starsPerTon) || 0;
            line.textContent = `1 TON ≈ $${Number(rate.usdPrice).toFixed(2)} · ${(+(perTon.toFixed(2))).toLocaleString('ru-RU')} ⭐`;
        }
    }
    if (note) {
        note.style.color = '';
        note.style.borderColor = '';
        if (rate && rate._error) {
            note.textContent = rate._error;
            note.style.display = 'block';
            note.style.color = '#ff8b84';
            note.style.borderColor = 'rgba(255, 107, 107, 0.3)';
        } else if (rate && rate.stale) {
            note.textContent = 'Курс временно из кэша — обновим автоматически.';
            note.style.display = 'block';
        } else {
            note.style.display = 'none';
        }
    }
    const minTonText = rate && !rate._error && rate.minTon ? tonFmt(rate.minTon) : '';
    if (minLabel) minLabel.textContent = minTonText ? `(мин. ${minTonText} TON)` : '';
    if (minHint) minHint.textContent = minTonText || '0.1';
}

function tonEnsureRate(force) {
    if (!force && tonRate && !tonRate._error) return Promise.resolve(tonRate);
    if (tonRatePromise) return tonRatePromise;
    tonRatePromise = (async () => {
        try {
            let data = null;
            try { data = await api('/api/ton/rate', {}, 15000); } catch (e) { data = null; }
            if (data && data.ok) {
                tonRate = { ...data, _at: Date.now() };
                const inp = document.getElementById('tonAmountInput');
                if (inp && !tonAmountTouched) {
                    const def = Math.max(1, Number(data.minTon) || 0.1);
                    inp.value = tonFmt(def);
                    try { rcFit(inp); } catch (e) {}
                }
            } else {
                tonRate = { _error: (data && data.error) || 'Курс TON временно недоступен', _at: Date.now() };
            }
        } catch (e) {
            tonRate = { _error: 'Ошибка сети при загрузке курса TON', _at: Date.now() };
        } finally {
            tonRatePromise = null;
        }
        tonRefreshUI();
        return tonRate;
    })();
    return tonRatePromise;
}

function tonEnsureRateIfNeeded() {
    if (!tonRate) { tonEnsureRate(true); return; }
    const age = Date.now() - Number(tonRate._at || 0);
    if (tonRate._error) {
        if (age > 10000) tonEnsureRate(true);
        return;
    }
    if (age > 5 * 60 * 1000) tonEnsureRate(true);
}

/* ---- Сохранение активной заявки между перезаходами ---- */
function tonStorageKey() {
    const uid = tg?.initDataUnsafe?.user?.id ?? window.Telegram?.WebApp?.initDataUnsafe?.user?.id ?? 'guest';
    return `${TON_ORDER_STORAGE_PREFIX}${uid}`;
}

function tonClearSavedOrder() {
    try { localStorage.removeItem(tonStorageKey()); } catch (e) {}
}

function tonSaveOrder() {
    const o = tonActiveOrder;
    if (!o || !o.orderId || !/^dep_/i.test(String(o.orderId))) return;
    if (o.status === 'paid' || o.status === 'credit_failed' || o.status === 'unrecognized') { tonClearSavedOrder(); return; }
    try {
        localStorage.setItem(tonStorageKey(), JSON.stringify({
            orderId: o.orderId, status: o.status, amountTon: o.amountTon, amountNanotons: o.amountNanotons,
            expectedStars: o.expectedStars, creditedStars: o.creditedStars ?? null, bonusStars: o.bonusStars || 0,
            paidTon: o.paidTon ?? null, rateUsd: o.rateUsd, comment: o.comment || o.orderId,
            createdAt: o.createdAt, expiresAt: o.expiresAt, receiver: o.receiver || '',
            paidAt: o.paidAt || null, txHash: o.txHash || '', note: o.note || '',
            _walletSentAt: o._walletSentAt || 0, _lastCheckAt: o._lastCheckAt || 0,
            _autoSend: !!o._autoSend, _savedAt: Date.now()
        }));
    } catch (e) {}
}

function tonRestoreOrder() {
    if (tonActiveOrder) return;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(tonStorageKey()) || 'null'); } catch (e) { saved = null; }
    if (!saved || !/^dep_[a-z0-9_]+$/i.test(String(saved.orderId || ''))) { tonClearSavedOrder(); return; }
    if (saved._savedAt && Date.now() - Number(saved._savedAt) > 24 * 60 * 60 * 1000) { tonClearSavedOrder(); return; }
    tonActiveOrder = {
        orderId: String(saved.orderId),
        status: String(saved.status || 'pending'),
        amountTon: Number(saved.amountTon || 0),
        amountNanotons: String(saved.amountNanotons || ''),
        expectedStars: Number(saved.expectedStars || 0),
        creditedStars: saved.creditedStars ?? null,
        bonusStars: Number(saved.bonusStars || 0),
        paidTon: saved.paidTon ?? null,
        rateUsd: Number(saved.rateUsd || 0),
        comment: String(saved.comment || saved.orderId),
        createdAt: Number(saved.createdAt || 0),
        expiresAt: Number(saved.expiresAt || 0),
        receiver: String(saved.receiver || ''),
        paidAt: saved.paidAt || null,
        txHash: String(saved.txHash || ''),
        note: String(saved.note || ''),
        _walletSentAt: Number(saved._walletSentAt || 0),
        _lastCheckAt: Number(saved._lastCheckAt || 0),
        _autoSend: !!saved._autoSend
    };
    const wantAutoSend = tonActiveOrder._autoSend && tonActiveOrder.status === 'pending';
    if (wantAutoSend) {
        // Пользователь уже нажал «Пополнить» и подключал кошелёк: после возврата в мини-апп
        // отправка произойдёт автоматически, как только TON Connect восстановит подключение.
        tonWalletAutoSend = true;
        try { tonGetUI(); } catch (e) { tonWalletAutoSend = false; }
    }
    if (tonActiveOrder.status === 'pending' || tonActiveOrder.status === 'processing') tonStartPolling();
    // Сразу сверяемся с сервером, чтобы не показывать устаревший статус.
    tonFetchOrderStatus(false);
    tonRefreshUI();
}

/* ---- Отрисовка ---- */
function tonOrderStatusText(o) {
    const st = o.status;
    if (st === 'processing') return 'Платёж найден, зачисляем ⭐...';
    if (st === 'paid') {
        const stars = Number(o.creditedStars !== null && o.creditedStars !== undefined ? o.creditedStars : o.expectedStars) || 0;
        const bonus = Number(o.bonusStars || 0);
        return `✅ Готово! Зачислено ${formatStars(stars)} ⭐` + (bonus > 0 ? ` + ${formatStars(bonus)} ⭐ бонус` : '');
    }
    if (st === 'expired') return 'Срок заявки истёк. Если вы уже отправили TON, нажмите «Проверить платёж».';
    if (st === 'credit_failed') return 'Платёж получен, но зачисление задержалось. Мы уже разбираемся — напишите в поддержку.';
    if (st === 'unrecognized') return 'Платёж не распознан. Напишите в поддержку.';
    return o._walletSentAt
        ? 'Транзакция отправлена. Ожидаем подтверждение сети...'
        : 'Ожидаем подтверждение сети...';
}

function tonUpdateCountdown() {
    const o = tonActiveOrder;
    const timerEl = document.getElementById('tonOrderTimer');
    if (!timerEl) return;
    if (!o) { timerEl.textContent = '—'; return; }
    const st = o.status;
    if (st === 'paid') { timerEl.textContent = 'Оплачено'; return; }
    if (st === 'expired') { timerEl.textContent = 'Истекла'; return; }
    if (st === 'processing') { timerEl.textContent = 'Проверка…'; return; }
    if (st === 'credit_failed' || st === 'unrecognized') { timerEl.textContent = 'Ошибка'; return; }
    const left = Math.max(0, Number(o.expiresAt || 0) - Date.now());
    const totalSec = Math.floor(left / 1000);
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    timerEl.textContent = `${mm}:${ss}`;
    if (left <= 0 && !o._expireRequested) {
        o._expireRequested = true;
        tonFetchOrderStatus(false);
    }
}

function tonRefreshUI() {
    const pane = document.getElementById('depositTonPane');
    if (!pane) return;
    tonRefreshRateUI();
    const o = tonActiveOrder;
    const box = document.getElementById('tonOrderBox');
    try { pane.classList.toggle('is-order', !!o); } catch (e) {}
    if (box) box.style.display = o ? 'flex' : 'none';

    if (o) {
        if (box) box.dataset.status = o.status || 'pending';
        const idEl = document.getElementById('tonOrderId');
        if (idEl) idEl.textContent = o.orderId || '—';
        const tonEl = document.getElementById('tonOrderTon');
        if (tonEl) tonEl.textContent = `${tonFmt(o.paidTon !== null && o.paidTon !== undefined && Number(o.paidTon) > 0 ? o.paidTon : o.amountTon)} TON`;
        const starsEl = document.getElementById('tonOrderStars');
        if (starsEl) {
            const s = (o.creditedStars !== null && o.creditedStars !== undefined) ? o.creditedStars : o.expectedStars;
            starsEl.textContent = `${formatStars(Number(s) || 0)} ⭐`;
        }
        const statusEl = document.getElementById('tonOrderStatus');
        if (statusEl) statusEl.textContent = tonOrderStatusText(o);
        const addrEl = document.getElementById('tonManualAddress');
        if (addrEl) addrEl.textContent = o.receiver || '—';
        const comEl = document.getElementById('tonManualComment');
        if (comEl) comEl.textContent = o.comment || o.orderId || '—';
        const manual = document.getElementById('tonManualDetails');
        if (manual) manual.style.display = o.status === 'paid' ? 'none' : '';

        const payBtn = document.getElementById('tonPayBtn');
        if (payBtn) {
            payBtn.style.display = o.status === 'pending' ? '' : 'none';
            payBtn.disabled = !!tonPayBusy || !!tonWalletAutoSend;
            payBtn.textContent = tonWalletAutoSend
                ? 'Подключите кошелёк…'
                : (tonPayBusy ? 'Открываем кошелёк…' : ((tonConnUI && tonConnUI.connected) ? 'Оплатить в кошельке TON' : 'Открыть кошелёк TON'));
        }
        const checkBtn = document.getElementById('tonCheckBtn');
        if (checkBtn) {
            const canCheck = o.status === 'pending' || o.status === 'expired' || o.status === 'credit_failed';
            checkBtn.style.display = canCheck ? '' : 'none';
            checkBtn.disabled = !!tonCheckBusy;
            checkBtn.textContent = tonCheckBusy ? 'Проверяем…' : 'Я оплатил / Проверить платёж';
        }
        const newBtn = document.getElementById('tonNewOrderBtn');
        if (newBtn) {
            newBtn.style.display = o.status === 'processing' ? 'none' : '';
            newBtn.textContent = o.status === 'paid' ? 'Пополнить ещё' : 'Создать новую заявку';
        }
        tonUpdateCountdown();
        return;
    }

    // Режим ввода суммы (активной заявки нет)
    const rate = tonRate;
    const amount = tonReadAmount();
    const submit = document.getElementById('tonSubmitBtn');
    if (submit) {
        submit.disabled = !!tonBuyBusy || !rate || !!rate._error || !rate.receiverConfigured;
        submit.textContent = tonBuyBusy
            ? 'Создаём заявку…'
            : (amount > 0 ? `Пополнить на ${tonFmt(amount)} TON` : 'Пополнить TON');
    }
    let starsP = 0;
    let previewText = '';
    let previewErr = '';
    if (!rate) {
        previewText = 'Загрузка курса…';
    } else if (rate._error) {
        previewText = 'Курс TON временно недоступен';
        previewErr = rate._error;
    } else {
        const aerr = tonAmountError(amount, rate);
        if (!aerr) {
            starsP = tonStarsPreview(amount, rate);
            previewText = `${tonFmt(amount)} TON ≈ ${formatStars(starsP)} ⭐`;
        } else {
            previewErr = aerr;
            previewText = amount > 0 ? aerr : 'Введите сумму в TON';
        }
    }
    const preview = document.getElementById('tonPreview');
    if (preview) {
        preview.textContent = previewText;
        preview.classList.toggle('is-error', !!previewErr && amount > 0);
    }
    const bonusEl = document.getElementById('tonBonusPreview');
    if (bonusEl) {
        const bp = tonEffectiveBonus();
        if (starsP > 0 && bp.pct > 0) {
            const bonus = +(starsP * bp.pct / 100).toFixed(2);
            const src = bp.source === 'hh' ? `счастливый час ${bp.pct}%` : `бонус ${bp.pct}%`;
            bonusEl.textContent = `🎁 +${formatStars(bonus)} ⭐ ${src} — на отложенный бонус с отыгрышем`;
            bonusEl.style.display = 'block';
        } else {
            bonusEl.style.display = 'none';
        }
    }
    document.querySelectorAll('#tonChips .rc-add').forEach(ch => {
        ch.classList.toggle('active', amount > 0 && Number(ch.dataset.ton) === amount);
    });
    tonUpdateCountdown();
}

/* ---- Поллинг статуса и проверка платежа ---- */
function tonStartPolling() {
    if (tonPollTimer) return;
    tonPollTimer = setInterval(tonPollTick, TON_POLL_MS);
    if (!tonCountdownTimer) tonCountdownTimer = setInterval(() => { if (tonActiveOrder) tonUpdateCountdown(); }, 1000);
}

function tonStopPolling() {
    if (tonPollTimer) { clearInterval(tonPollTimer); tonPollTimer = null; }
    if (tonCountdownTimer) { clearInterval(tonCountdownTimer); tonCountdownTimer = null; }
}

function tonPollTick() {
    const o = tonActiveOrder;
    if (!o) { tonStopPolling(); return; }
    const st = o.status;
    if (st !== 'pending' && st !== 'processing') {
        if (tonPollTimer) { clearInterval(tonPollTimer); tonPollTimer = null; }
        return;
    }
    if (document.hidden) return;
    const sentAt = Number(o._walletSentAt || 0);
    // Если кошелёк недавно отправил транзакцию, раз в ~12 секунд сами дёргаем проверку через TON API.
    const autoCheck = sentAt > 0 && Date.now() - sentAt < 120000 && Date.now() - Number(o._lastCheckAt || 0) > 12000 && !tonCheckBusy;
    if (autoCheck) tonFetchOrderStatus(true);
    else tonFetchOrderStatus(false);
}

async function tonFetchOrderStatus(forceCheck) {
    const o = tonActiveOrder;
    if (!o || !o.orderId) return null;
    if (forceCheck) o._lastCheckAt = Date.now();
    const data = await api(forceCheck ? '/api/ton/deposit/check' : '/api/ton/deposit/status', { orderId: o.orderId }, 20000);
    if (!tonActiveOrder || tonActiveOrder.orderId !== o.orderId) return data;
    if (!data || !data.ok) {
        if (data && data._status === 404) {
            tonResetOrderState();
            showBanner('Заявка не найдена', 'lose');
        } else if (forceCheck && data && data._status !== 429) {
            tonSetError((data && data.error) || 'Не удалось проверить платёж');
        }
        return data;
    }
    tonSetError('');
    tonApplyServerOrder(data.order, data.balance);
    return data;
}

function tonApplyServerOrder(so, serverBalance) {
    if (!so || !tonActiveOrder || so.orderId !== tonActiveOrder.orderId) return;
    const prev = tonActiveOrder;
    const next = {
        ...prev,
        ...so,
        receiver: so.receiver || prev.receiver || '',
        comment: so.comment || prev.comment || so.orderId,
        _walletSentAt: prev._walletSentAt || 0,
        _lastCheckAt: prev._lastCheckAt || 0,
        _paidHandled: prev._paidHandled || false,
        _autoSend: prev._autoSend || false
    };
    tonActiveOrder = next;
    if (next.status === 'paid') {
        if (!next._paidHandled) {
            next._paidHandled = true;
            tonHandlePaid(next, serverBalance);
        }
        tonRefreshUI();
        return;
    }
    if (next.status === 'pending' || next.status === 'processing') {
        tonStartPolling();
    } else {
        tonStopPolling();
        if (next._autoSend || tonWalletAutoSend) {
            next._autoSend = false;
            tonWalletAutoSend = false;
        }
    }
    tonSaveOrder();
    tonRefreshUI();
}

function tonHandlePaid(order, serverBalance) {
    tonStopPolling();
    tonClearSavedOrder();
    const stars = Number(order.creditedStars !== null && order.creditedStars !== undefined ? order.creditedStars : order.expectedStars) || 0;
    const bonus = Number(order.bonusStars || 0);
    if (serverBalance !== undefined && serverBalance !== null && Number.isFinite(Number(serverBalance))) {
        try { applyServerBalance(Number(serverBalance)); } catch (e) {}
    }
    let msg = `+${formatStars(stars)} ⭐ зачислено!`;
    if (bonus > 0) msg += ` (+${formatStars(bonus)} ⭐ бонус)`;
    showBanner(msg, 'win', 3000);
    try { hapticNotify('success'); } catch (e) {}
    try { authUser(); } catch (e) {}
}

async function tonCheckPayment() {
    const o = tonActiveOrder;
    if (!o || tonCheckBusy) return;
    if (o.status === 'paid') return;
    tonCheckBusy = true;
    tonSetError('');
    tonRefreshUI();
    try {
        const data = await tonFetchOrderStatus(true);
        if (!tonActiveOrder || tonActiveOrder.orderId !== o.orderId) return;
        if (!data) { showBanner('Ошибка сети', 'lose'); return; }
        if (!data.ok) {
            if (data._status === 429) showBanner('Подождите пару секунд перед повторной проверкой', 'lose', 1600);
            else showBanner(data.error || 'Не удалось проверить платёж', 'lose');
            return;
        }
        const st = tonActiveOrder.status;
        if (st === 'paid') return;
        if (data.pollError) { showBanner(data.pollError, 'lose', 2600); return; }
        if (data.polled === false) { showBanner('TON API временно недоступен. Попробуйте через несколько секунд.', 'lose', 2400); return; }
        if (st === 'processing') showBanner('Платёж найден, зачисляем ⭐...', 'win', 2200);
        else if (st === 'pending' || st === 'expired') {
            showBanner('Платёж пока не подтверждён сетью. Если TON отправлен, подождите 10–30 секунд и проверьте снова.', 'win', 2800);
        }
    } finally {
        tonCheckBusy = false;
        tonRefreshUI();
    }
}

/* ---- Действия пользователя ---- */
function tonResetOrderState() {
    tonStopPolling();
    tonWalletAutoSend = false;
    tonActiveOrder = null;
    tonClearSavedOrder();
}

function tonNewOrder() {
    tonResetOrderState();
    tonSetError('');
    tonRefreshUI();
    try { rcFit(document.getElementById('tonAmountInput')); } catch (e) {}
}

function tonIsUserReject(e) {
    const name = String(e?.name || '');
    const msg = String(e?.message || e || '');
    return /reject|declin|cancel|abort/i.test(name + ' ' + msg);
}

function tonMarkWalletSent() {
    const o = tonActiveOrder;
    if (!o) return;
    o._walletSentAt = Date.now();
    o._autoSend = false;
    tonWalletAutoSend = false;
    tonSetError('');
    tonSaveOrder();
    tonRefreshUI();
    showBanner('Транзакция отправлена. Ожидаем подтверждение сети...', 'win', 2400);
    setTimeout(() => {
        if (!tonActiveOrder || tonActiveOrder.orderId !== o.orderId) return;
        if (tonActiveOrder.status !== 'pending' && tonActiveOrder.status !== 'processing') return;
        tonFetchOrderStatus(true);
    }, 7000);
}

async function tonSendActiveOrder() {
    const order = tonActiveOrder;
    if (!order || tonPayBusy) return;
    if (order.status !== 'pending') {
        if (order.status === 'expired') showBanner('Срок заявки истёк. Создайте новую заявку.', 'lose');
        return;
    }
    let ui;
    try {
        ui = tonGetUI();
    } catch (e) {
        tonWalletAutoSend = false;
        tonSetError(e?.message || 'TON Connect недоступен');
        return;
    }
    if (typeof ui.openModal !== 'function' || typeof ui.sendTransaction !== 'function') {
        tonWalletAutoSend = false;
        tonSetError('TON Connect не поддерживается в этом браузере');
        return;
    }
    tonPayBusy = true;
    tonSetError('');
    tonRefreshUI();
    try {
        if (!ui.connected) {
            // Сначала подключаем кошелёк; отправка произойдёт автоматически в onStatusChange
            // (в том числе если мини-апп перезагрузится при возврате из кошелька).
            tonWalletAutoSend = true;
            order._autoSend = true;
            tonSaveOrder();
            tonRefreshUI();
            await ui.openModal();
            return;
        }
        tonWalletAutoSend = false;
        order._autoSend = false;
        const chain = (ui.account && ui.account.chain !== undefined && ui.account.chain !== null) ? String(ui.account.chain) : '';
        if (chain && chain !== '-239') {
            tonSetError('Переключите кошелёк на основную сеть TON (Mainnet) и попробуйте снова.');
            return;
        }
        const payload = tonBuildCommentPayload(order.comment || order.orderId);
        const tx = {
            validUntil: Math.floor(Date.now() / 1000) + 600,
            messages: [{
                address: order.receiver || '',
                amount: String(order.amountNanotons || ''),
                payload
            }]
        };
        await ui.sendTransaction(tx);
        tonMarkWalletSent();
    } catch (e) {
        tonWalletAutoSend = false;
        if (tonActiveOrder && tonActiveOrder.orderId === order.orderId) {
            tonActiveOrder._autoSend = false;
            tonSaveOrder();
        }
        if (tonIsUserReject(e)) {
            tonSetError('Вы отменили отправку в кошельке. Нажмите кнопку оплаты, чтобы попробовать снова.');
        } else if (/not\s*connected|connect/i.test(String(e?.message || ''))) {
            // Кошелёк отключился — пробуем ещё раз через модалку подключения.
            tonWalletAutoSend = true;
            if (tonActiveOrder && tonActiveOrder.orderId === order.orderId) {
                tonActiveOrder._autoSend = true;
                tonSaveOrder();
            }
            try { await ui.openModal(); } catch (e2) { tonSetError(String(e?.message || 'Не удалось открыть кошелёк')); }
        } else {
            tonSetError('Не удалось отправить транзакцию: ' + String(e?.message || 'неизвестная ошибка'));
        }
    } finally {
        tonPayBusy = false;
        tonRefreshUI();
    }
}

async function tonBuy() {
    if (tonBuyBusy) return;
    if (!tg?.initData) {
        tonSetError('Откройте игру в Telegram');
        showBanner('Откройте игру в Telegram', 'lose');
        return;
    }
    const cur = tonActiveOrder;
    if (cur && cur.status === 'pending') { tonSendActiveOrder(); return; }
    if (cur && cur.status === 'processing') return;

    let rate = tonRate;
    if (!rate || rate._error) rate = await tonEnsureRate(true);
    if (!rate || rate._error) { tonSetError((rate && rate._error) || 'Курс TON ещё загружается'); return; }
    if (!rate.receiverConfigured) { tonSetError('TON-пополнение временно недоступно'); return; }

    const amount = tonReadAmount();
    const aerr = tonAmountError(amount, rate);
    if (aerr) { tonSetError(aerr); return; }

    tonBuyBusy = true;
    tonSetError('');
    tonRefreshUI();
    try {
        const data = await api('/api/ton/deposit/create', { amountTon: amount }, 20000);
        if (!data || !data.ok) {
            tonSetError((data && data.error) || 'Не удалось создать заявку. Попробуйте ещё раз.');
            return;
        }
        tonActiveOrder = {
            orderId: String(data.orderId),
            status: 'pending',
            amountTon: Number(data.amountTon) || amount,
            amountNanotons: String(data.amountNanotons || ''),
            expectedStars: Number(data.expectedStars) || 0,
            creditedStars: null,
            bonusStars: 0,
            paidTon: null,
            rateUsd: Number(data.rateUsd) || Number(rate.usdPrice) || 0,
            comment: String(data.comment || data.orderId),
            createdAt: Number(data.createdAt) || Date.now(),
            expiresAt: Number(data.expiresAt) || (Date.now() + 30 * 60 * 1000),
            receiver: String(data.receiver || ''),
            paidAt: null,
            txHash: '',
            note: '',
            _walletSentAt: 0,
            _lastCheckAt: 0,
            _paidHandled: false,
            _expireRequested: false
        };
        tonAmountTouched = false;
        tonSaveOrder();
        tonStartPolling();
        tonRefreshUI();
        try { haptic('light'); } catch (e) {}
        // Открываем кошелёк (если не подключён — сначала подключение, затем автоотправка).
        tonSendActiveOrder();
    } catch (e) {
        tonSetError('Ошибка сети. Попробуйте ещё раз.');
    } finally {
        tonBuyBusy = false;
        tonRefreshUI();
    }
}

function tonCopyField(field) {
    const o = tonActiveOrder;
    const val = field === 'address' ? (o && o.receiver ? o.receiver : '') : (o ? (o.comment || o.orderId || '') : '');
    if (!val) return;
    const done = () => {
        try { haptic('light'); } catch (e) {}
        showBanner(field === 'address' ? 'Адрес скопирован' : 'Комментарий скопирован', 'win', 1500);
    };
    const fallback = () => {
        try {
            const ta = document.createElement('textarea');
            ta.value = val;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.top = '-1000px';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            ta.setSelectionRange(0, val.length);
            const ok = document.execCommand('copy');
            document.body.removeChild(ta);
            if (ok) done(); else showBanner('Не удалось скопировать', 'lose');
        } catch (e) { showBanner('Не удалось скопировать', 'lose'); }
    };
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(val).then(done).catch(fallback);
    } else {
        fallback();
    }
}

function switchDepositMethod(method) {
    const m = method === 'ton' ? 'ton' : 'stars';
    document.querySelectorAll('.rc-paytab').forEach(b => {
        const on = b.dataset.pay === m;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const sp = document.getElementById('depositStarsPane');
    const tp = document.getElementById('depositTonPane');
    if (sp) sp.style.display = m === 'stars' ? 'flex' : 'none';
    if (tp) tp.style.display = m === 'ton' ? 'flex' : 'none';
    if (m === 'ton') {
        tonEnsureRateIfNeeded();
        tonRestoreOrder();
        try { rcFit(document.getElementById('tonAmountInput')); } catch (e) {}
        tonRefreshUI();
    } else {
        updateFirstDepositUI();
    }
}

/* ---- Привязка обработчиков TON-панели ---- */
const tonInputEl = document.getElementById('tonAmountInput');
if (tonInputEl) {
    tonInputEl.addEventListener('input', () => {
        tonAmountTouched = true;
        if (tonActiveOrder && tonActiveOrder.status === 'pending') { tonInputEl.value = String(tonActiveOrder.amountTon || ''); return; }
        const n = Number(String(tonInputEl.value || '').replace(',', '.'));
        // Не даём ввести больше 2 знаков после запятой (точность 0.01 TON).
        if (Number.isFinite(n) && !Number.isInteger(n * 100)) {
            tonInputEl.value = String(Math.round(n * 100) / 100);
        }
        tonSetError('');
        rcFit(tonInputEl);
        tonRefreshUI();
    });
    tonInputEl.addEventListener('blur', () => {
        const v = tonReadAmount();
        if (v > 0) {
            const cur = Number(String(tonInputEl.value || '').replace(',', '.'));
            if (cur !== v) { tonInputEl.value = String(v); rcFit(tonInputEl); tonRefreshUI(); }
        }
    });
    tonInputEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            try { tonInputEl.blur(); } catch (err) {}
            tonBuy();
        }
    });
}
document.querySelectorAll('#tonChips .rc-add').forEach(chip => {
    chip.addEventListener('click', () => {
        const cur = tonActiveOrder;
        if (cur && (cur.status === 'pending' || cur.status === 'processing')) return;
        tonAmountTouched = true;
        const val = String(chip.dataset.ton || '');
        if (tonInputEl && val) { tonInputEl.value = val; try { rcFit(tonInputEl); } catch (e) {} }
        tonSetError('');
        tonRefreshUI();
    });
});
document.getElementById('tonSubmitBtn')?.addEventListener('click', () => {
    try { tonInputEl?.blur(); } catch (e) {}
    tonBuy();
});
document.getElementById('tonPayBtn')?.addEventListener('click', () => { tonSendActiveOrder(); });
document.getElementById('tonCheckBtn')?.addEventListener('click', () => { tonCheckPayment(); });
document.getElementById('tonNewOrderBtn')?.addEventListener('click', () => { tonNewOrder(); });

window.closeModals = closeModals; window.buyStars = buyStars; window.showView = showView;
window.switchDepositMethod = switchDepositMethod; window.tonCopyField = tonCopyField;
window.pkResizeCanvas = pkResizeCanvas; window.pkEnsureLoop = pkEnsureLoop;
window.closeBonusModals = closeBonusModals; window.openBonusesHub = openBonusesHub;
window.chickenAuth = authUser;
window.copyReferralLink = copyReferralLink; window.shareReferral = shareReferral;
window.switchCashierTab = switchCashierTab; window.openCashierTab = openCashierTab;
window.openSettingsPanel = openSettingsPanel; window.closeSettingsPanel = closeSettingsPanel; window.openCashbackInfo = openCashbackInfo; window.claimCashback = claimCashback;
window.copyReferralCode = copyReferralCode;
window.openCashbackBanner = openCashbackBanner;
window.openQuestBanner = openQuestBanner;
window.openPromoBanner = openPromoBanner;
window.openRefBonusFromCard = openRefBonusFromCard;
window.openBonusWheel = openBonusWheel;
window.closeBonusWheel = closeBonusWheel;

window.openRefBanner = openRefBanner;
window.updateReferralCard = updateReferralCard;
window.renderRefList = renderRefList;

/* ============================================================
   NEW UI: профиль (rp-*) и касса (rc-*)
   ============================================================ */

/* ---- Тексты разделов «Честная игра / Конфиденциальность / Документы» ----
   Замени текст на свой. html — обычный HTML. */
const INFO_PAGES = {
    upgrade: {
        title: 'Апгрейдер',
        html: '<div>Выберите свой подарок и цель дороже него. На колесе показан шанс 100% / множитель (например, 50% для x2).</div>' +
              '<div>Реальный шанс выигрыша на сервере — 94% / множитель (например, 47% для x2): RTP апгрейдера всегда 94%. Если белая полоска остановится на зелёной дуге, вы победили.</div>' +
              '<div>Можно докинуть звёзды с баланса — множитель и шанс пересчитаются. При проигрыше исходный подарок сгорает. Результат определяется на сервере.</div>'
    },
    fair: {
        title: 'Честная игра',
        html: '<div>Каждый раунд рассчитывается на сервере, а не в приложении. RTP всех игр — 94% (одинаков для всех игроков, без сессий и персональных корректировок).</div>' +
              '<div>В апгрейдере реальный шанс победы равен 94% / множитель. В колесе x50 вероятности исходов: x2 — 46,73%, x4 — 23,36%, x5 — 18,69%, x10 — 9,35%, x50 — 1,87% (RTP 93,46%).</div>' +
              '<div>Цены подарков включают наценку 2% к цене в Telegram Stars. Выигрыш считается по коэффициенту на момент нажатия <b>«Забрать»</b>.</div>' +
              '<div>Если вы заметили ошибку в начислении, напишите в поддержку — мы проверим историю раунда.</div>'
    },
    privacy: {
        title: 'Конфиденциальность',
        html: '<div>Для работы игры используются данные вашего Telegram-аккаунта: ID, имя, username и фото профиля.</div>' +
              '<div>Эти данные нужны для авторизации, баланса и истории операций.</div>' +
              '<div>По вопросам данных обращайтесь в поддержку.</div>'
    },
    slots: {
        title: 'Слоты 3×3',
        html: '<div>Классический слот 3×3 с 5 линиями выплат.</div>' +
              '<div>Соберите три одинаковых символа на любой линии для выигрыша.</div>' +
              '<div>Три Wild на линии дают x60.</div>' +
              '<div>Результат определяется на сервере.</div>'
    },
    tower: {
        title: 'Башня — Tower Town',
        html: '<div><b>Цель:</b> постройте башню из блоков. Нажимайте GO — кран роняет очередной блок, и каждый успешный этаж увеличивает множитель выигрыша. Нажмите CASHOUT в любой момент, чтобы забрать выигрыш. Если блок сорвётся до Cash Out — раунд проигран.</div>' +
              '<div><b>Сложности:</b> Лёгкая — до 40 блоков, шанс 92.5%, топ x21.25. Средняя — до 38 блоков, шанс 82%, топ x1770.93. Сложная — до 35 блоков, шанс 76%, топ x13952.5.</div>' +
              '<div><b>Touch the skies!</b> (50× ставки): 3 попытки. Упавший блок отнимает жизнь, но построенные этажи сохраняются. Выплата — по множителю последнего успешного этажа.</div>' +
              '<div><b>Build your city!</b> (100× ставки): автоматически строится 13 башен в сложности «Средняя». Множители всех башен суммируются и умножаются на ставку.</div>' +
              '<div><b>Автоигра:</b> задайте этаж для автоматического Cash Out и количество раундов.</div>' +
              '<div>RTP всех режимов — 94%. Максимальный выигрыш за раунд — 15 000 ⭐. Результат определяется на сервере.</div>'
    },
};

/* ---- Локальная статистика за 30 дней (хранится на устройстве) ---- */
function rpKey() { const u = tg?.initDataUnsafe?.user; return 'rp_stats_v1_' + (u && u.id ? u.id : 'guest'); }
function rpLoad() {
    try {
        const raw = localStorage.getItem(rpKey());
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
    } catch (e) { return rpMem; }
}
function rpSave(arr) { rpMem = arr; try { localStorage.setItem(rpKey(), JSON.stringify(arr)); } catch (e) {} }
function rpPush(ev) {
    const cut = Date.now() - RP_DAYS * 86400000;
    let arr = rpLoad().filter(e => e && e.t >= cut);
    arr.push(ev);
    if (arr.length > 800) arr = arr.slice(-800);
    rpSave(arr);
}
function rpTrack(path, payload, data) {
    if (!data || data.ok === false) return;
    if (path === '/api/rocket/start') {
        const bet = Number(payload && payload.bet) || 0;
        rpPush({ t: Date.now(), k: 's', g: 'rocket', b: bet });
    } else if (path === '/api/rocket/cashout' && data.ok) {
        const sb = data.myBet && typeof data.myBet === 'object' ? data.myBet : null;
        const win = Number(data.win ?? data.amount ?? data.payout ?? (sb && (sb.win ?? sb.payout))) || 0;
        let bet = Number(sb && (sb.bet ?? sb.amount)) || 0;
        if (!bet && typeof rocketBetAmount !== 'undefined') bet = Number(rocketBetAmount) || 0;
        if (win > 0) rpPush({ t: Date.now(), k: 'w', g: 'rocket', b: bet, w: win });
    } else if (path === '/api/fishing/cast' && data.ok) {
        const win = Number(data.win) || 0;
        const isStep = !!(payload && payload.action === 'step');
        if (isStep) {
            // Шаги мини-игры и free spins — не новая ставка, только выигрыш.
            if (win > 0) rpPush({ t: Date.now(), k: 'w', g: 'fishing', b: Number(data.betAmount) || 0, w: win });
        } else {
            const cost = Number(data.cost) || 0;
            rpPush({ t: Date.now(), k: 's', g: 'fishing', b: cost });
            if (win > 0) rpPush({ t: Date.now(), k: 'w', g: 'fishing', b: cost, w: win });
        }
    } else if (path === '/api/pickaxe/play' && data.ok) {
        const bet = Number(payload && payload.bet) || 0;
        const win = Number(data.result?.totalWin ?? data.win) || 0;
        rpPush({ t: Date.now(), k: 's', g: 'pickaxe', b: Number(data.cost) || 0 });
        if (win > 0) rpPush({ t: Date.now(), k: 'w', g: 'pickaxe', b: bet, w: win });
    } else if (path === '/api/cases/open' && data.ok) {
        const c = CASE_BY_ID[payload && payload.caseId];
        const casePrice = (c && c.price) || 0;
        const count = data.count || payload.count || 1;
        const bet = casePrice * count;
        rpPush({ t: Date.now(), k: 's', g: 'cases', b: bet });
        const items = Array.isArray(data.items) ? data.items : (data.item ? [data.item] : []);
        let win = 0;
        for (const it of items) {
            if (!it) continue;
            win += Number(it.value) || 0;
        }
        if (win > 0) rpPush({ t: Date.now(), k: 'w', g: 'cases', b: bet, w: win });
    } else if (path === '/api/upgrade/play' && data.ok) {
        const stake = Number(payload && payload.addedStars) || 0;
        rpPush({ t: Date.now(), k: 's', g: 'upgrade', b: stake });
        const win = Number(data.newItem && data.newItem.value) || 0;
        if (win > 0) rpPush({ t: Date.now(), k: 'w', g: 'upgrade', b: stake, w: win });
    } else if (path === '/api/tower/start' && data.ok) {
        const bet = Number(payload && payload.bet) || 0;
        rpPush({ t: Date.now(), k: 's', g: 'tower', b: bet });
    } else if (path === '/api/tower/cashout' && data.ok) {
        const win = Number(data.win) || 0;
        if (win > 0) rpPush({ t: Date.now(), k: 'w', g: 'tower', b: Number(twLastBet) || 0, w: win });
    } else {
        return;
    }
    rpRenderStats();
}
const RP_GAME_NAMES = { rocket: 'Ракетка', pickaxe: 'Кирка', fishing: 'Рыбалка', wheel50: 'Колесо x50', slots: 'Слоты 3×3', upgrade: 'Апгрейд', cases: 'Кейсы', mines: 'Сапёр', coinflip: 'Орёл / Решка', tower: 'Башня' };
function rpStar(px) { return `<img src="goldstar.webp" alt="⭐" style="width:${px}px;height:${px}px;object-fit:contain;">`; }
function rpRenderStats() {
    const cut = Date.now() - RP_DAYS * 86400000;
    const ev = rpLoad().filter(e => e && e.t >= cut);
    let turnover = 0, games = 0, wins = 0, best = null;
    const byGame = {};
    ev.forEach(e => {
        if (e.k === 's') { turnover += Number(e.b) || 0; games++; byGame[e.g] = (byGame[e.g] || 0) + 1; }
        else if (e.k === 'w') { wins++; if (!best || e.w > best.w) best = e; }
    });
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    set('rpTurnover', `${formatStars(turnover)} ${rpStar(22)}`);
    set('rpGames', formatStars(games));
    set('rpWins', formatStars(wins));
    let fav = null, favN = 0;
    Object.keys(byGame).forEach(g => { if (byGame[g] > favN) { fav = g; favN = byGame[g]; } });
    set('rpFav', fav ? (RP_GAME_NAMES[fav] || fav) : 'нет');
    const bestEl = document.getElementById('rpBestWin');
    const bestSub = document.getElementById('rpBestSub');
    if (best) {
        if (bestEl) bestEl.innerHTML = `+${formatStars(best.w)} ${rpStar(22)}`;
        const mult = best.b > 0 ? ` • x${(best.w / best.b).toFixed(2)}` : '';
        if (bestSub) bestSub.textContent = (RP_GAME_NAMES[best.g] || '') + mult;
    } else {
        if (bestEl) bestEl.textContent = 'пока нет';
        if (bestSub) bestSub.textContent = 'выигрыши за 30 дней появятся здесь';
    }
}

/* ---- Профиль: инвентарь с мгновенной продажей по нажатию ---- */
const rpPendingSells = new Map();
let rpSellQueue = Promise.resolve();
let rpSellLastSend = 0;
function rpSellWaitForCooldown() {
    const now = Date.now();
    const wait1 = 1050 - (now - rpSellLastSend);
    const wait2 = casesSellLockUntil - now;
    const wait = Math.max(wait1, wait2);
    if (wait > 0) return new Promise(resolve => setTimeout(resolve, wait));
    return Promise.resolve();
}

function rpSellPrice(item) {
    return getGiftSellPrice(item);
}
function rpPendingSellSum() {
    let sum = 0;
    rpPendingSells.forEach(p => { sum += Number(p.price || 0); });
    return sum;
}
function rpRenderInventory() {
    const grid = document.getElementById('rpInvGrid');
    if (!grid) return;
    const inv = casesInventory || [];
    const cnt = document.getElementById('rpInvCount');
    if (cnt) cnt.textContent = `(${inv.length})`;
    const totalEl = document.getElementById('rpInvTotal');
    const total = inv.reduce((s, it) => s + (Number(it && it.value) || 0), 0);
    if (totalEl) totalEl.innerHTML = `${formatStars(total)} <img src="goldstar.webp" alt="⭐">`;
    const sellAllBtn = document.getElementById('rpInvSellAllBtn');
    const sellAllSumEl = document.getElementById('rpInvSellAllSum');
    const sellable = inv.filter(it => it && it.type !== 'stars');
    if (sellAllBtn) {
        if (sellable.length) {
            sellAllBtn.style.display = 'flex';
            sellAllBtn.disabled = !!rpSellAllBusy;
            if (sellAllSumEl) sellAllSumEl.textContent = formatStars(casesSellTotalValue(sellable));
        } else {
            sellAllBtn.style.display = 'none';
        }
    }
    if (!inv.length) {
        grid.innerHTML = `<div class="rp-inv-empty">
            <div class="rp-inv-empty-ico">🎁</div>
            <div>Подарков пока нет</div>
            <button type="button" class="rp-inv-empty-btn" id="rpInvOpenCasesBtn">Открыть кейсы</button>
        </div>`;
        return;
    }
    grid.innerHTML = inv.map(item => {
        const g = GIFT_BY_ID[item.giftId] || { name: item.name || 'Подарок', value: item.value || 0, img: item.img || '' };
        const r = casesRarity(item.value ?? g.value);
        const img = g.img || item.img || '';
        const id = escapeHtml(String(item.id || ''));
        const val = Number(item.value || 0);
        const price = rpSellPrice(item);
        return `<div class="rp-inv-card" role="button" tabindex="0" data-id="${id}" title="Продать за ${formatStars(price)} ⭐" style="--rarity:${r.c};--rarity-rgb:${r.rgb}">
            <div class="rp-inv-img" style="background-image:url('${img}')"></div>
            <div class="rp-inv-value">${formatStars(val)} <img src="goldstar.webp" alt="⭐"></div>
            <div class="rp-inv-sell">+${formatStars(price)} <img src="goldstar.webp" alt="⭐"></div>
        </div>`;
    }).join('');
}
function rpSellGiftNow(id) {
    if (rpSellAllBusy) return;
    const itemId = String(id || '').trim();
    if (!itemId || rpPendingSells.has(itemId)) return;
    const idx = casesInventory.findIndex(it => it && String(it.id) === itemId);
    if (idx === -1) return;
    const item = casesInventory[idx];
    const price = rpSellPrice(item);
    rpPendingSells.set(itemId, { item, price });
    casesSellCooldownTouch();
    // Мгновенно убираем подарок из инвентаря и начисляем звёзды (оптимистично)
    casesInventory = casesInventory.filter(it => !(it && String(it.id) === itemId));
    casesSyncInvCount();
    casesRenderInventory();
    const rpSellBalStart = Number(balance || 0);
    updateBalanceUI(Number(balance || 0) + price, true);
    hapticNotify('success');
    // Запросы к серверу идут строго по очереди, чтобы не конфликтовать друг с другом
    // inter-request pause 1050ms so the server-side 1s cooldown on /api/cases/sell is never hit
    rpSellQueue = rpSellQueue.then(async () => {
        await rpSellWaitForCooldown();
        const pending = rpPendingSells.get(itemId);
        if (!pending) return;
        try {
            rpSellLastSend = Date.now();
            casesSellCooldownTouch();
            const res = await api('/api/cases/sell', { itemId });
            if (res && res.ok) {
                casesSellCooldownTouch();
                rpPendingSells.delete(itemId);
                const serverInv = Array.isArray(res.casesInventory) ? res.casesInventory : [];
                casesInventory = serverInv.filter(it => it && !rpPendingSells.has(String(it.id)));
                casesSyncInvCount();
                casesRenderInventory();
                applyServerBalance(Number(res.balance || 0) + rpPendingSellSum(), false);
                showAppToast(`+${formatStars(Number(res.soldValue ?? pending.price))} ⭐ — подарок продан`);
            } else {
                rpPendingSells.delete(itemId);
                if (!casesInventory.some(it => it && String(it.id) === itemId)) {
                    casesInventory = [pending.item, ...casesInventory];
                }
                casesSyncInvCount();
                casesRenderInventory();
                updateBalanceUI(Math.max(0, rpSellBalStart), false);
                showAppToast(res?.error || 'Не удалось продать подарок');
                hapticNotify('error');
            }
        } catch (e) {
            rpPendingSells.delete(itemId);
            if (!casesInventory.some(it => it && String(it.id) === itemId)) {
                casesInventory = [pending.item, ...casesInventory];
            }
            casesSyncInvCount();
            casesRenderInventory();
            updateBalanceUI(Math.max(0, Number(balance || 0) - pending.price), false);
            showAppToast('Ошибка сети');
        }
    }).catch(() => {});
}
async function rpSellAllInventory(btn) {
    if (rpSellAllBusy) return;
    rpSellAllBusy = true;
    if (btn) btn.disabled = true;
    try {
        // Сначала дожидаемся уже отправленных одиночных продаж
        await rpSellQueue.catch(() => {});
        const hasGifts = (casesInventory || []).some(it => it && it.type !== 'stars');
        if (!hasGifts) {
            rpSellAllBusy = false;
            rpRenderInventory();
            return;
        }
        let res = null;
        try { res = await api('/api/cases/sell-all', {}); } catch (e) { res = null; }
        if (res && res.ok) {
            applyServerBalance(res.balance, true);
            casesInventory = Array.isArray(res.casesInventory) ? res.casesInventory : [];
            casesSyncInvCount();
            casesRenderInventory();
            showAppToast(`Продано ${res.soldCount ?? ''} шт. за +${formatStars(Number(res.soldValue || 0))} ⭐`);
            try { hapticNotify('success'); } catch (e) {}
        } else {
            showAppToast((res && res.error) || 'Не удалось продать подарки');
        }
    } catch (e) {
        showAppToast('Ошибка сети');
    }
    rpSellAllBusy = false;
    rpRenderInventory();
}
let rpSelectedGiftId = null;
function rpCloseGiftModal() {
    document.getElementById('rpGiftModal')?.classList.remove('open');
    rpSelectedGiftId = null;
    syncNavChrome();
}
function rpOpenGiftModal(id) {
    const item = (casesInventory || []).find(it => it && String(it.id) === String(id));
    if (!item) return;
    rpSelectedGiftId = String(item.id);
    const g = GIFT_BY_ID[item.giftId] || { name: item.name || 'Подарок', value: item.value || 0, img: item.img || '' };
    const r = casesRarity(item.value ?? g.value);
    const card = document.getElementById('rpGiftCard');
    if (card) card.style.setProperty('--win-rgb', r.rgb);
    const imgEl = document.getElementById('rpGiftImg');
    if (imgEl) imgEl.style.backgroundImage = `url('${g.img || item.img || ''}')`;
    const nameEl = document.getElementById('rpGiftName');
    if (nameEl) nameEl.textContent = g.name || item.name || 'Подарок';
    const valEl = document.getElementById('rpGiftVal');
    if (valEl) valEl.innerHTML = `${formatStars(Number(item.value || 0))} <img class="inline-star" src="goldstar.webp" alt="⭐">`;
    const priceEl = document.getElementById('rpGiftSellPrice');
    if (priceEl) priceEl.textContent = formatStars(rpSellPrice(item));
    ['rpGiftSellBtn', 'rpGiftWdBtn', 'rpGiftUpgBtn'].forEach(bid => {
        const b = document.getElementById(bid);
        if (b) b.disabled = false;
    });
    document.getElementById('rpGiftModal')?.classList.add('open');
    haptic('light');
}
(function () {
    const sellAllBtn = document.getElementById('rpInvSellAllBtn');
    if (sellAllBtn) sellAllBtn.addEventListener('click', () => rpSellAllInventory(sellAllBtn));
    const grid = document.getElementById('rpInvGrid');
    if (grid) {
        grid.addEventListener('click', (e) => {
            if (e.target.closest('#rpInvOpenCasesBtn')) { closeModals(); showView('cases'); return; }
            const card = e.target.closest('.rp-inv-card[data-id]');
            if (!card) return;
            rpOpenGiftModal(card.dataset.id);
        });
        grid.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            const card = e.target.closest('.rp-inv-card[data-id]');
            if (!card) return;
            e.preventDefault();
            rpOpenGiftModal(card.dataset.id);
        });
    }
    document.getElementById('rpGiftCloseBtn')?.addEventListener('click', rpCloseGiftModal);
    document.getElementById('rpGiftSellBtn')?.addEventListener('click', async function () {
        if (!rpSelectedGiftId || this.disabled) return;
        const id = rpSelectedGiftId;
        await casesSellItem(id, this);
        if (!casesInventory.some(it => it && String(it.id) === String(id))) rpCloseGiftModal();
    });
    document.getElementById('rpGiftWdBtn')?.addEventListener('click', async function () {
        if (!rpSelectedGiftId || this.disabled) return;
        const id = rpSelectedGiftId;
        await casesWithdrawItem(id, this);
        if (!casesInventory.some(it => it && String(it.id) === String(id))) rpCloseGiftModal();
    });
    document.getElementById('rpGiftUpgBtn')?.addEventListener('click', () => {
        if (!rpSelectedGiftId) return;
        const id = rpSelectedGiftId;
        rpCloseGiftModal();
        upgSourceIds = [id];
        upgAddedStars = 0;
        upgBonusStars = 0;
        upgTargetGiftId = null;
        closeModals();
        showView('upgrade');
    });
})();

/* ---- Профиль: имя, аватар, баланс ---- */
function rpAvatarInto(el, user) {
    if (!el) return;
    if (user && user.photo_url) el.innerHTML = `<img src="${escapeHtml(user.photo_url)}" alt="">`;
    else el.textContent = ((user && user.first_name) || 'W')[0].toUpperCase();
}
function rpRenderProfile() {
    const u = tg?.initDataUnsafe?.user;
    const nameEl = document.getElementById('menuFirstName');
    if (nameEl) nameEl.textContent = (u && (u.first_name || u.username)) || 'Игрок';
    const unEl = document.getElementById('menuUserName');
    if (unEl) unEl.style.display = (u && u.username) ? '' : 'none';
    rpAvatarInto(document.getElementById('menuAvatar'), u);
    rpAvatarInto(document.getElementById('rpHeaderAvatar'), u);
    const big = document.getElementById('rpBalanceBig');
    if (big) big.textContent = formatStars(balance);
    const cp = document.getElementById('rpCopy');
    if (cp) cp.textContent = `© ${new Date().getFullYear()} SermatPlay`;
    rpRenderStats();
    rpRenderInventory();
}
rpRenderProfile();

/* ---- Промокод из профиля ---- */
(function () {
    const input = document.getElementById('rpPromoInput');
    const btn = document.getElementById('rpPromoBtn');
    if (!input || !btn) return;
    input.addEventListener('input', () => {
        const pos = input.selectionStart;
        input.value = input.value.toUpperCase();
        try { input.setSelectionRange(pos, pos); } catch (e) {}
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
    btn.addEventListener('click', async () => {
        const code = String(input.value || '').trim().toUpperCase();
        if (!code) { showAppToast('Введите промокод'); return; }
        btn.disabled = true;
        try {
            const res = await api('/api/promo/redeem', { code });
            if (!res.ok) { showAppToast(res.error || 'Промокод не активирован'); hapticNotify('error'); return; }
            if (res.type === 'stars') {
                applyServerBalance(res.balance, true);
                userRequiredWager = Number(res.requiredWager ?? userRequiredWager);
                if (res.bonusTargetBalance !== undefined) bonusTargetBalance = Number(res.bonusTargetBalance) || 0;
                applyBonusServerState(res);
                showAppToast(`+${formatStars(res.amount)} ⭐ на отложенный бонус (отыгрыш x${res.wagerMult})`);
            } else if (res.type === 'deposit_pct') {
                pendingDepositPromoPct = Number(res.pct) || 0;
                pendingDepositPromoCode = String(res.code || code);
                updateFirstDepositUI();
                showAppToast(`Активирован +${res.pct}% к следующему депозиту!`);
            } else if (res.type === 'referral') {
                showAppToast('Реферальный код активирован!');
            } else {
                showAppToast('Промокод активирован!');
            }
            hapticNotify('success');
            input.value = '';
        } catch (e) {
            showAppToast('Ошибка сети');
        } finally {
            btn.disabled = false;
        }
    });
})();

/* ---- Поддержка / информационные страницы ---- */
document.querySelectorAll('#menuModal [data-rp-support]').forEach(b => b.addEventListener('click', openSupportChat));
const rpInfoModal = document.getElementById('infoModal');
function rpOpenInfo(key) {
    const p = INFO_PAGES[key];
    if (!p || !rpInfoModal) return;
    document.getElementById('infoModalTitle').textContent = p.title;
    document.getElementById('infoModalBody').innerHTML = p.html;
    rpInfoModal.classList.add('open');
}
function rpCloseInfo() { rpInfoModal?.classList.remove('open'); }
document.querySelectorAll('#menuModal [data-rp-info]').forEach(b => b.addEventListener('click', () => rpOpenInfo(b.dataset.rpInfo)));
document.getElementById('infoBackBtn')?.addEventListener('click', rpCloseInfo);
document.getElementById('infoCloseBtn')?.addEventListener('click', rpCloseInfo);

/* ================= МАГАЗИН ПОДАРКОВ ================= */
const SHOP_TIERS = [
    { id: 'accessible', label: 'Доступные', hint: 'до 150 ⭐', max: 150 },
    { id: 'medium', label: 'Средние', hint: '150 – 3 000 ⭐', min: 150, max: 3000 },
    { id: 'expensive', label: 'Дорогие', hint: 'от 3 000 ⭐', min: 3000 }
];
let shopCategory = 'all';
const shopBusyIds = new Set();
function shopGiftTier(g) {
    const v = Number(g?.value) || 0;
    return v <= 150 ? 'accessible' : (v <= 3000 ? 'medium' : 'expensive');
}
function shopAllGifts() {
    return CASE_GIFTS.filter(g => g && g.type !== 'stars');
}
function shopCountOwned(giftId) {
    const inv = Array.isArray(casesInventory) ? casesInventory : [];
    let n = 0;
    for (const it of inv) if (it && it.giftId === giftId) n++;
    return n;
}
function shopCardHtml(g) {
    const tier = shopGiftTier(g);
    const owned = shopCountOwned(g.id);
    const price = Number(g.value) || 0;
    const canBuy = balance >= price;
    const busy = shopBusyIds.has(g.id);
    return `<article class="shop-card shop-card-${tier}${canBuy ? '' : ' is-locked'}" data-shop-card="${escapeHtml(g.id)}">
        <div class="shop-card-glow" aria-hidden="true"></div>
        ${g.nft ? '<span class="shop-nft">NFT</span>' : ''}
        ${owned ? `<span class="shop-owned">×${owned}</span>` : ''}
        <div class="shop-card-art"><img src="${escapeHtml(g.img)}" alt="${escapeHtml(g.name)}" loading="lazy" draggable="false"></div>
        <div class="shop-card-name">${escapeHtml(g.name)}</div>
        <button type="button" class="shop-buy-btn${canBuy ? '' : ' is-short'}" data-shop-buy="${escapeHtml(g.id)}"${busy ? ' disabled' : ''}>
            ${busy ? '<span class="shop-btn-spin"></span>' : `${formatStars(price)} <img class="inline-star" src="goldstar.webp" alt="⭐">`}
        </button>
    </article>`;
}
function shopRenderSection(tier, list) {
    if (!list.length) return '';
    return `<section class="shop-section shop-section-${tier.id}">
        <div class="shop-section-head">
            <div class="shop-section-title"><span class="shop-section-dot"></span>${tier.label}<span class="shop-section-hint">${tier.hint}</span></div>
            <span class="shop-section-count">${list.length}</span>
        </div>
        <div class="shop-grid">${list.map(shopCardHtml).join('')}</div>
    </section>`;
}
function renderShop() {
    const root = document.getElementById('shopGrid');
    if (!root) return;
    const all = shopAllGifts();
    const counts = { accessible: 0, medium: 0, expensive: 0 };
    all.forEach(g => { counts[shopGiftTier(g)]++; });
    const cntAll = document.getElementById('shopCountAll');
    if (cntAll) cntAll.textContent = String(all.length);
    document.querySelectorAll('#shopTabs .shop-tab').forEach(t => {
        const active = t.dataset.shopCat === shopCategory;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const sorted = [...all].sort((a, b) => Number(a.value) - Number(b.value));
    if (shopCategory === 'all') {
        root.innerHTML = SHOP_TIERS.map(t => shopRenderSection(t, sorted.filter(g => shopGiftTier(g) === t.id))).join('');
    } else {
        const t = SHOP_TIERS.find(x => x.id === shopCategory) || SHOP_TIERS[0];
        root.innerHTML = shopRenderSection(t, sorted.filter(g => shopGiftTier(g) === t.id));
    }
    const balEl = document.getElementById('shopBalanceVal');
    if (balEl) balEl.textContent = formatStars(balance);
}
function openShop(cat) {
    if (typeof cat === 'string' && ['all', 'accessible', 'medium', 'expensive'].includes(cat)) shopCategory = cat;
    closeModals();
    const modal = document.getElementById('shopModal');
    if (!modal) return;
    modal.classList.add('open');
    renderShop();
    setActiveNav('navShopBtn');
    const sc = document.getElementById('shopScroll');
    if (sc) sc.scrollTop = 0;
    try { tg?.HapticFeedback?.impactOccurred?.('light'); } catch (e) {}
}
document.getElementById('shopTabs')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop-cat]');
    if (!b) return;
    shopCategory = b.dataset.shopCat || 'all';
    renderShop();
    const sc = document.getElementById('shopScroll');
    if (sc) sc.scrollTop = 0;
    try { tg?.HapticFeedback?.impactOccurred?.('light'); } catch (e) {}
});
document.getElementById('shopBalancePill')?.addEventListener('click', () => { openCashierTab('deposit'); });
document.getElementById('shopGrid')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-shop-buy]');
    if (!btn || btn.disabled) return;
    const giftId = btn.dataset.shopBuy;
    const gift = GIFT_BY_ID[giftId];
    if (!gift || shopBusyIds.has(giftId)) return;
    const price = Number(gift.value) || 0;
    if (balance < price) {
        showAppToast(`Не хватает ${formatStars(price - balance)} ⭐ — пополните баланс`);
        hapticNotify('warning');
        return;
    }
    shopBusyIds.add(giftId);
    renderShop();
    let bought = false;
    try {
        const res = await api('/api/gifts/buy', { giftId });
        if (res && res.ok) {
            applyServerBalance(res.balance, true);
            if (res.bonusBalance !== undefined) {
                window.currentBonusBalance = Number(res.bonusBalance || 0);
                const bonusEl = document.getElementById('rpBonusBalanceVal');
                if (bonusEl) bonusEl.textContent = formatStars(window.currentBonusBalance);
            }
            casesInventory = Array.isArray(res.casesInventory) ? res.casesInventory : casesInventory;
            casesSyncInvCount();
            try { casesRenderInventory(); } catch (err) {}
            try { rpRenderProfile(); } catch (err) {}
            hapticNotify('success');
            bought = true;
        } else {
            showAppToast(res?.error || 'Ошибка покупки');
            hapticNotify('error');
        }
    } catch (err) {
        showAppToast('Ошибка сети');
    } finally {
        shopBusyIds.delete(giftId);
        renderShop();
        if (bought) {
            requestAnimationFrame(() => {
                const card = document.querySelector(`[data-shop-card="${giftId}"]`);
                if (card) {
                    card.classList.add('shop-bought');
                    setTimeout(() => card.classList.remove('shop-bought'), 1100);
                }
            });
            showAppToast(`🎁 ${gift.name} — добавлен в инвентарь`);
        }
    }
});

/* ================= ЧАТ ПОДДЕРЖКИ ================= */
let supportPollTimer = null, supportLastKey = '', supportPolling = false, supportSending = false;
function supportEsc(s) { return escapeHtml(String(s === undefined || s === null ? '' : s)); }
function supportTime(ts) {
    try {
        const d = new Date(Number(ts) || Date.now());
        return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return ''; }
}
function supportRenderMessages(container, messages, viewer) {
    if (!container) return;
    const list = Array.isArray(messages) ? messages : [];
    if (!list.length) {
        container.innerHTML = `<div class="chat-empty">
            <div class="chat-empty-ico">💬</div>
            <div class="chat-empty-title">Напишите нам</div>
            <div class="chat-empty-sub">Опишите вопрос — администратор ответит вам прямо здесь, в приложении</div>
        </div>`;
        container.dataset.ready = '';
        return;
    }
    const nearBottom = (container.scrollHeight - container.scrollTop - container.clientHeight) < 140;
    container.innerHTML = list.map(m => {
        const isAdminMsg = m && m.from === 'admin';
        const mine = viewer === 'admin' ? isAdminMsg : !isAdminMsg;
        const sender = isAdminMsg ? 'Поддержка' : 'Игрок';
        const text = supportEsc(m?.text).replace(/\n/g, '<br>');
        return `<div class="chat-row ${mine ? 'mine' : 'theirs'}">
            <div class="chat-bubble">
                ${!mine && viewer === 'admin' ? `<div class="chat-sender">${sender}</div>` : ''}
                <div class="chat-text">${text}</div>
                <div class="chat-meta">${supportTime(m?.ts)}</div>
            </div>
        </div>`;
    }).join('');
    if (nearBottom || !container.dataset.ready) {
        container.scrollTop = container.scrollHeight;
        container.dataset.ready = '1';
    }
}
function updateSupportUnreadUI(n) {
    const show = Number(n) > 0;
    ['supportUnreadDot', 'supportUnreadDotSettings'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = show ? 'inline-flex' : 'none';
    });
}
function bindChatInput(input, sendFn) {
    if (!input) return;
    input.addEventListener('input', () => {
        input.style.height = 'auto';
        input.style.height = Math.min(120, Math.max(24, input.scrollHeight)) + 'px';
    });
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendFn();
        }
    });
}
async function loadSupportThread(force) {
    if (supportPolling) return;
    supportPolling = true;
    try {
        const res = await api('/api/support/thread');
        if (!res || res.ok === false) {
            if (force) {
                const box = document.getElementById('supportMessages');
                if (box) box.innerHTML = `<div class="chat-empty"><div class="chat-empty-ico">⚠️</div><div class="chat-empty-title">Не удалось загрузить чат</div><div class="chat-empty-sub">${supportEsc(res?.error || 'Проверьте соединение')}</div></div>`;
            }
            return;
        }
        const msgs = Array.isArray(res.messages) ? res.messages : (Array.isArray(res.thread?.messages) ? res.thread.messages : []);
        const key = JSON.stringify(msgs.map(m => [m.id, m.from, m.text, m.ts]));
        if (!force && key === supportLastKey) return;
        supportLastKey = key;
        supportRenderMessages(document.getElementById('supportMessages'), msgs, 'user');
    } finally {
        supportPolling = false;
    }
}
function openSupportChat() {
    closeSettingsPanel();
    closeModals();
    const modal = document.getElementById('supportModal');
    if (!modal) return;
    modal.classList.add('open');
    supportLastKey = '';
    updateSupportUnreadUI(0);
    const box = document.getElementById('supportMessages');
    if (box) {
        box.dataset.ready = '';
        box.innerHTML = '<div class="chat-loading"><span class="shop-btn-spin"></span> Загрузка чата...</div>';
    }
    loadSupportThread(true);
    if (supportPollTimer) clearInterval(supportPollTimer);
    supportPollTimer = setInterval(() => {
        const m = document.getElementById('supportModal');
        if (!m || !m.classList.contains('open')) {
            clearInterval(supportPollTimer);
            supportPollTimer = null;
            return;
        }
        loadSupportThread(false);
    }, 2500);
    setTimeout(() => { try { document.getElementById('supportInput')?.focus(); } catch (e) {} }, 260);
}
async function sendSupportMessage() {
    if (supportSending) return;
    const input = document.getElementById('supportInput');
    const btn = document.getElementById('supportSendBtn');
    const text = String(input?.value || '').trim();
    if (!text) { showAppToast('Введите сообщение'); return; }
    if (text.length > 1000) { showAppToast('Сообщение слишком длинное'); return; }
    supportSending = true;
    if (btn) btn.disabled = true;
    try {
        const res = await api('/api/support/send', { text });
        if (res && res.ok) {
            if (input) { input.value = ''; input.style.height = 'auto'; }
            const msgs = Array.isArray(res.messages) ? res.messages : (Array.isArray(res.thread?.messages) ? res.thread.messages : []);
            supportLastKey = JSON.stringify(msgs.map(m => [m.id, m.from, m.text, m.ts]));
            const box = document.getElementById('supportMessages');
            if (box) box.dataset.ready = '';
            supportRenderMessages(box, msgs, 'user');
            try { tg?.HapticFeedback?.impactOccurred?.('light'); } catch (e) {}
        } else {
            showAppToast(res?.error || 'Не удалось отправить сообщение');
        }
    } finally {
        supportSending = false;
        if (btn) btn.disabled = false;
        try { input?.focus(); } catch (e) {}
    }
}
bindChatInput(document.getElementById('supportInput'), sendSupportMessage);
document.getElementById('supportSendBtn')?.addEventListener('click', sendSupportMessage);
document.getElementById('supportCloseBtn')?.addEventListener('click', () => {
    if (supportPollTimer) { clearInterval(supportPollTimer); supportPollTimer = null; }
    document.getElementById('supportModal')?.classList.remove('open');
});

/* ================= ЧАТ ПОДДЕРЖКИ (АДМИН) ================= */
let adminSupportThreads = [], adminSupportActiveId = '', adminSupportPollTimer = null, adminSupportBadgeTimer = null;
let adminSupportLoading = false, adminSupportThreadLoading = false, adminSupportSending = false;
let adminSupportLastKey = '', adminSupportPeerName = 'Игрок';
function startAdminSupportBadgePolling() {
    if (!isAdminUser || adminSupportBadgeTimer) return;
    refreshAdminSupportBadge();
    adminSupportBadgeTimer = setInterval(() => {
        if (document.visibilityState === 'hidden') return;
        refreshAdminSupportBadge();
    }, 15000);
}
function updateAdminSupportBadge(n) {
    const b = document.getElementById('adminSupportUnreadBadge');
    if (b) {
        b.textContent = String(n);
        b.style.display = n > 0 ? 'inline-flex' : 'none';
    }
}
async function refreshAdminSupportBadge() {
    if (!isAdminUser) return;
    try {
        const res = await api('/api/admin/support/threads');
        if (res && res.ok) {
            adminSupportThreads = Array.isArray(res.threads) ? res.threads : [];
            if (!adminSupportActiveId) renderAdminSupportList();
            updateAdminSupportBadge(Number(res.totalUnread) || 0);
        }
    } catch (e) {}
}
function renderAdminSupportList() {
    const listEl = document.getElementById('adminSupportList');
    if (!listEl) return;
    if (!adminSupportThreads.length) {
        listEl.innerHTML = `<div class="chat-empty">
            <div class="chat-empty-ico">📭</div>
            <div class="chat-empty-title">Пока нет сообщений</div>
            <div class="chat-empty-sub">Когда игрок напишет в поддержку, его сообщение появится здесь</div>
        </div>`;
        return;
    }
    listEl.innerHTML = adminSupportThreads.map(t => {
        const name = [t.firstName, t.lastName].filter(Boolean).join(' ') || (t.username ? '@' + t.username : 'Игрок');
        const initial = String(name).trim().charAt(0).toUpperCase() || 'И';
        const unread = Number(t.unreadAdmin || 0);
        return `<button type="button" class="admin-thread-item${unread > 0 ? ' has-unread' : ''}" data-admin-thread="${supportEsc(t.userId)}">
            <span class="admin-thread-ava">${supportEsc(initial)}</span>
            <span class="admin-thread-main">
                <span class="admin-thread-top"><span class="admin-thread-name">${supportEsc(name)}</span><span class="admin-thread-time">${supportTime(t.lastAt)}</span></span>
                <span class="admin-thread-bottom"><span class="admin-thread-preview">${t.lastFrom === 'admin' ? 'Вы: ' : ''}${supportEsc(t.lastText || 'Нет сообщений')}</span>${unread > 0 ? `<span class="admin-thread-badge">${unread}</span>` : ''}</span>
            </span>
        </button>`;
    }).join('');
}
async function loadAdminSupportThreads(force) {
    if (adminSupportLoading) return;
    adminSupportLoading = true;
    try {
        const res = await api('/api/admin/support/threads');
        if (!res || !res.ok) return;
        adminSupportThreads = Array.isArray(res.threads) ? res.threads : [];
        updateAdminSupportBadge(Number(res.totalUnread) || 0);
        if (adminSupportActiveId) return;
        if (force) renderAdminSupportList();
        else {
            const listEl = document.getElementById('adminSupportList');
            // Обновляем список только если он открыт; при новых сообщениях перерисовываем
            const sig = JSON.stringify(adminSupportThreads.map(t => [t.userId, t.lastAt, t.unreadAdmin, t.lastText]));
            if (listEl && listEl.dataset.sig !== sig) {
                listEl.dataset.sig = sig;
                renderAdminSupportList();
            }
        }
    } finally {
        adminSupportLoading = false;
    }
}
function adminSupportShowList() {
    adminSupportActiveId = '';
    const listEl = document.getElementById('adminSupportList');
    const chatEl = document.getElementById('adminSupportChat');
    if (listEl) listEl.style.display = 'flex';
    if (chatEl) chatEl.style.display = 'none';
    const titleEl = document.getElementById('adminSupportTitle');
    const subEl = document.getElementById('adminSupportSub');
    if (titleEl) titleEl.textContent = 'Сообщения поддержки';
    if (subEl) subEl.textContent = 'Диалоги игроков';
    loadAdminSupportThreads(true);
}
async function loadAdminSupportThread(userId, force) {
    if (String(adminSupportActiveId) !== String(userId) || adminSupportThreadLoading) return;
    adminSupportThreadLoading = true;
    try {
        const res = await api('/api/admin/support/thread', { userId: String(userId) });
        if (String(adminSupportActiveId) !== String(userId)) return;
        if (!res || !res.ok) {
            if (force) {
                const box = document.getElementById('adminSupportMessages');
                if (box) box.innerHTML = `<div class="chat-empty"><div class="chat-empty-ico">⚠️</div><div class="chat-empty-title">Не удалось открыть диалог</div><div class="chat-empty-sub">${supportEsc(res?.error || 'Попробуйте позже')}</div></div>`;
            }
            return;
        }
        const msgs = Array.isArray(res.messages) ? res.messages : (Array.isArray(res.thread?.messages) ? res.thread.messages : []);
        const key = JSON.stringify(msgs.map(m => [m.id, m.from, m.text, m.ts]));
        if (!force && key === adminSupportLastKey) return;
        adminSupportLastKey = key;
        if (res.thread) {
            const name = [res.thread.firstName, res.thread.lastName].filter(Boolean).join(' ') || (res.thread.username ? '@' + res.thread.username : 'Игрок');
            adminSupportPeerName = name;
            const titleEl = document.getElementById('adminSupportTitle');
            const subEl = document.getElementById('adminSupportSub');
            if (titleEl) titleEl.textContent = name;
            if (subEl) subEl.textContent = (res.thread.username ? '@' + res.thread.username + ' · ' : '') + 'ID ' + String(userId);
            const t = adminSupportThreads.find(x => String(x.userId) === String(userId));
            if (t) {
                t.unreadAdmin = 0;
                t.firstName = res.thread.firstName || t.firstName;
                t.lastName = res.thread.lastName || t.lastName;
                t.username = res.thread.username || t.username;
                updateAdminSupportBadge(adminSupportThreads.reduce((s, x) => s + Number(x.unreadAdmin || 0), 0));
            }
        }
        const box = document.getElementById('adminSupportMessages');
        if (box) box.dataset.ready = force ? '' : box.dataset.ready;
        supportRenderMessages(box, msgs, 'admin');
    } finally {
        adminSupportThreadLoading = false;
    }
}
function openAdminSupportThread(userId) {
    adminSupportActiveId = String(userId);
    adminSupportLastKey = '';
    const listEl = document.getElementById('adminSupportList');
    const chatEl = document.getElementById('adminSupportChat');
    if (listEl) listEl.style.display = 'none';
    if (chatEl) chatEl.style.display = 'flex';
    const t = adminSupportThreads.find(x => String(x.userId) === adminSupportActiveId);
    const name = [t?.firstName, t?.lastName].filter(Boolean).join(' ') || (t?.username ? '@' + t.username : 'Игрок');
    adminSupportPeerName = name;
    const titleEl = document.getElementById('adminSupportTitle');
    const subEl = document.getElementById('adminSupportSub');
    if (titleEl) titleEl.textContent = name;
    if (subEl) subEl.textContent = (t?.username ? '@' + t.username + ' · ' : '') + 'ID ' + adminSupportActiveId;
    const box = document.getElementById('adminSupportMessages');
    if (box) {
        box.dataset.ready = '';
        box.innerHTML = '<div class="chat-loading"><span class="shop-btn-spin"></span> Загрузка диалога...</div>';
    }
    loadAdminSupportThread(adminSupportActiveId, true);
    setTimeout(() => { try { document.getElementById('adminSupportInput')?.focus(); } catch (e) {} }, 220);
}
function openAdminSupportChat() {
    if (!isAdminUser) { showAppToast('Доступ запрещён'); return; }
    closeSettingsPanel();
    closeModals();
    const modal = document.getElementById('adminSupportModal');
    if (!modal) return;
    modal.classList.add('open');
    adminSupportShowList();
    if (adminSupportPollTimer) clearInterval(adminSupportPollTimer);
    adminSupportPollTimer = setInterval(() => {
        const m = document.getElementById('adminSupportModal');
        if (!m || !m.classList.contains('open')) {
            clearInterval(adminSupportPollTimer);
            adminSupportPollTimer = null;
            return;
        }
        if (adminSupportActiveId) loadAdminSupportThread(adminSupportActiveId, false);
        else loadAdminSupportThreads(false);
    }, 2500);
}
async function sendAdminSupportMessage() {
    if (adminSupportSending || !adminSupportActiveId) return;
    const input = document.getElementById('adminSupportInput');
    const btn = document.getElementById('adminSupportSendBtn');
    const text = String(input?.value || '').trim();
    if (!text) { showAppToast('Введите сообщение'); return; }
    adminSupportSending = true;
    if (btn) btn.disabled = true;
    try {
        const res = await api('/api/admin/support/reply', { userId: adminSupportActiveId, text });
        if (res && res.ok) {
            if (input) { input.value = ''; input.style.height = 'auto'; }
            const msgs = Array.isArray(res.messages) ? res.messages : (Array.isArray(res.thread?.messages) ? res.thread.messages : []);
            adminSupportLastKey = JSON.stringify(msgs.map(m => [m.id, m.from, m.text, m.ts]));
            const box = document.getElementById('adminSupportMessages');
            if (box) box.dataset.ready = '';
            supportRenderMessages(box, msgs, 'admin');
            const t = adminSupportThreads.find(x => String(x.userId) === String(adminSupportActiveId));
            if (t) { t.lastAt = Date.now(); t.lastText = text.slice(0, 160); t.lastFrom = 'admin'; }
            try { tg?.HapticFeedback?.impactOccurred?.('light'); } catch (e) {}
        } else {
            showAppToast(res?.error || 'Не удалось отправить ответ');
        }
    } finally {
        adminSupportSending = false;
        if (btn) btn.disabled = false;
        try { input?.focus(); } catch (e) {}
    }
}
bindChatInput(document.getElementById('adminSupportInput'), sendAdminSupportMessage);
document.getElementById('adminSupportSendBtn')?.addEventListener('click', sendAdminSupportMessage);
document.getElementById('adminSupportList')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-admin-thread]');
    if (!b) return;
    openAdminSupportThread(b.dataset.adminThread);
});
document.getElementById('adminSupportBackBtn')?.addEventListener('click', () => {
    if (adminSupportActiveId) {
        adminSupportShowList();
    } else {
        if (adminSupportPollTimer) { clearInterval(adminSupportPollTimer); adminSupportPollTimer = null; }
        document.getElementById('adminSupportModal')?.classList.remove('open');
        refreshAdminSupportBadge();
    }
});
window.openShop = openShop;
window.openSupportChat = openSupportChat;
window.openAdminSupportChat = openAdminSupportChat;
window.refreshAdminSupportBadge = refreshAdminSupportBadge;

/* ---- Касса: суммы, подгонка ширины поля, заголовок ---- */
function rcFit(inp) {
    if (!inp) return;
    const v = String(inp.value || '');
    inp.style.width = v ? `${v.length + 0.6}ch` : '100%';
    const star = inp.parentElement && inp.parentElement.querySelector('.rc-amount-star');
    if (star) star.style.display = v ? '' : 'none';
}
window.rcFit = rcFit;
(function () {
    const dep = document.getElementById('customDepositInput');
    const wd = document.getElementById('withdrawInput');
    const later = (fn) => setTimeout(fn, 0);
    dep?.addEventListener('input', () => rcFit(dep));
    wd?.addEventListener('input', () => rcFit(wd));
    document.querySelectorAll('#depositChips .rc-add').forEach(btn => {
        btn.addEventListener('click', () => {
            const add = parseInt(btn.dataset.add, 10) || 0;
            dep.value = add;
            document.querySelectorAll('#depositChips .rc-add').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            rcFit(dep);
            updateDepositSubmitBtn();
            updateFirstDepositPreview();
            try { tg?.HapticFeedback?.impactOccurred?.('light'); } catch (e) {}
        });
    });
    document.querySelectorAll('#withdrawChips .cashier-chip').forEach(c => c.addEventListener('click', () => later(() => rcFit(wd))));
    document.getElementById('withdrawMaxBtn')?.addEventListener('click', () => later(() => rcFit(wd)));
    rcFit(dep); rcFit(wd);
})();

/* ================= ФОНОВАЯ ДОГРУЗКА КАРТИНОК СКРЫТЫХ ЭКРАНОВ =================
   Первый экран (лобби) ничего не ждёт: картинки других сцен помечены loading="lazy"
   или создаются по требованию. После полной загрузки страницы этот блок в фоне
   складывает их в кэш браузера, чтобы при открытии сцены фото уже были на месте.
   Ничего не удаляет и не меняет файлы; при экономии трафика и на медленной сети
   тяжёлые группы пропускаются. */
(function () {
    if (typeof Image === 'undefined') return;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
    if (conn.saveData) return;
    const slow = /^(slow-2g|2g|3g)$/.test(String(conn.effectiveType || ''));
    const groups = [
        { urls: ['rocket_spin_1.webp', 'rocket_spin_2.webp', 'rocket_spin_3.webp', 'rocket_spin_4.webp', 'rocket_spin_5.webp', 'rocket_spin_6.webp', 'rocket_spin_7.webp', 'kyricasamolet.webp'], skipOnSlow: true },
        { urls: ['playzel.webp'] },
        { urls: ['bon_wheel_new.webp', 'bon_cashback_new.webp', 'bon_quest_new.webp', 'bon_promo_new.webp'] }
    ];
    function warm(urls) {
        return new Promise((resolve) => {
            if (!urls.length) { resolve(); return; }
            let idx = 0, active = 0, done = 0;
            const next = () => {
                while (active < 2 && idx < urls.length) {
                    const im = new Image();
                    active++;
                    const finish = () => {
                        active--; done++;
                        if (done === urls.length) resolve(); else next();
                    };
                    im.onload = () => { try { im.decode?.().catch(() => {}); } catch (e) {} finish(); };
                    im.onerror = finish;
                    im.src = urls[idx++];
                }
            };
            next();
        });
    }
    async function runWarm() {
        for (const g of groups) {
            if (g.skipOnSlow && slow) continue;
            try { await warm(g.urls); } catch (e) {}
        }
    }
    let warmScheduled = false;
    const schedule = () => {
        if (warmScheduled) return;
        warmScheduled = true;
        setTimeout(runWarm, 1000);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
})();

/* ================= АВТООБНОВЛЕНИЕ БАЛАНСА БЕЗ ПЕРЕЗАХОДА =================
   Раз в 1.5 сек сверяем баланс с сервером. Так звёзды, выданные через
   админку (или пришедшие после оплаты), появляются сами, без перезахода. */
(function () {
    let busy = false;
    let lastServerBalance = null;
    function updateBonusUIFromSync(data) {
        try {
            const nb = Number(data.bonusBalance || 0);
            if (nb !== Number(window.currentBonusBalance || 0)) {
                window.currentBonusBalance = nb;
                const bonusEl = document.getElementById('rpBonusBalanceVal');
                if (bonusEl) bonusEl.textContent = formatStars(nb);
            }
            pendingBonusWagerRequired = Number(data.bonusWagerRequired || 0);
            pendingBonusWagerProgress = Number(data.bonusWagerProgress || 0);
            if (typeof renderPendingBonusInfo === 'function') renderPendingBonusInfo();
            if (typeof updateWithdrawWagerBox === 'function') updateWithdrawWagerBox();
        } catch (e) {}
    }
    async function syncBalanceOnce() {
        if (busy || document.hidden || !tg?.initData) return;
        if (pendingBalanceApi > 0) return;
        // Не синхронизируем баланс во время прокрутки кейса и открытого окна выигрыша,
        // чтобы тост «+N ⭐ на баланс» не спойлерил результат раньше времени.
        if (typeof casesSpinning !== 'undefined' && casesSpinning) return;
        if (typeof casesWinPopup !== 'undefined' && casesWinPopup && casesWinPopup.getAttribute('aria-hidden') === 'false') return;
        busy = true;
        try {
            const res = await api('/api/balance', {}, 8000);
            if (!res || !res.ok || typeof res.balance !== 'number') return;
            if (pendingBalanceApi > 0) return;
            const srv = Number(res.balance) || 0;
            lastServerBalance = srv;
            const cur = Number(balance) || 0;
            const diff = +(srv - cur).toFixed(2);
            if (Math.abs(diff) >= 0.001) {
                applyServerBalance(srv, true);
                if (diff > 0) {
                    try { showAppToast(`+${formatStars(diff)} ⭐ на баланс`); } catch (e) {}
                }
            }
            updateBonusUIFromSync(res);
        } catch (e) {
        } finally {
            busy = false;
        }
    }
    setInterval(syncBalanceOnce, 1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) syncBalanceOnce(); });
    setTimeout(syncBalanceOnce, 800);
})();

/* ================= APP LOADER HIDE ================= */
(function () {
    const loader = document.getElementById('appLoader');
    if (!loader) return;
    let loaderHidden = false;
    const hideLoader = () => {
        if (loaderHidden) return;
        loaderHidden = true;
        loader.classList.add('hide');
        setTimeout(() => loader.remove(), 400);
    };
    document.addEventListener('DOMContentLoaded', () => {
        setTimeout(() => hideLoader(), 300);
    }, { once: true });
    setTimeout(() => hideLoader(), 2500);
})();

function rcSyncTabs(tab) {
    document.querySelectorAll('#cashierModal .rc-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    const t = document.getElementById('rcTitle');
    if (t) t.textContent = tab === 'withdraw' ? 'Вывод средств' : (tab === 'history' ? 'История операций' : 'Пополнить баланс');
    rcFit(document.getElementById('customDepositInput'));
    rcFit(document.getElementById('withdrawInput'));
    rcFit(document.getElementById('tonAmountInput'));
}
window.rcSyncTabs = rcSyncTabs;
    window.casesSetTab = casesSetTab;

/* ==== Клавиатура в шторках и модалках (rkSheet, cashierModal, admin модали) ==== */
function kbBindModal(modalId, scrollSel) {
    const modal = document.getElementById(modalId);
    if (!modal || modal._kbBound) return;
    modal._kbBound = true;
    const getScroll = () => modal.querySelector(scrollSel || '.rc-sheet, .modal-body, .cashier-body, .rc-body, .adm-panels, .adm-player-body') || modal;
    const vv = window.visualViewport;
    const apply = () => {
        const active = document.activeElement;
        if (!active || (active.tagName !== 'INPUT' && active.tagName !== 'TEXTAREA')) return;
        if (!modal.contains(active)) return;
        const scroll = getScroll();
        if (!scroll) return;
        const vh = vv ? vv.height : window.innerHeight;
        scroll.style.paddingBottom = Math.max(24, window.innerHeight - vh + 16) + 'px';
        try { active.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    };
    const reset = () => { const s = getScroll(); if (s) s.style.paddingBottom = ''; };
    modal.addEventListener('focusin', apply, true);
    modal.addEventListener('focusout', reset, true);
    if (vv) vv.addEventListener('resize', apply);
    window.addEventListener('resize', apply);
}
const kbBlurActive = () => { const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) a.blur(); };
kbBindModal('rkSheet');
kbBindModal('cashierModal');
kbBindModal('adminModal');
kbBindModal('adminPlayerModal');
['rkPlaceBtn','depositSubmitBtn','withdrawSubmitBtn'].forEach(id => { const b = document.getElementById(id); if (b) b.addEventListener('click', kbBlurActive); });
document.querySelectorAll('#adminPlayerModal .adm-preset,#adminPlayerModal .adm-chip,#adminPlayerModal .adm-history-tab,#adminPlayerModal .adm-btn.green,#adminPlayerModal .adm-btn.red').forEach(b => b.addEventListener('click', kbBlurActive));

})();
