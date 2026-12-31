/* ==========================================================================
   SermatPlay — слой нового интерфейса (подключается после app.js и desktop.js).
   Не переписывает логику: меняет разметку лобби/навигации/профиля, подставляет
   заглушки art/*.svg, добавляет модалку билетов и синхронизацию счётчиков.
   app.js обёрнут в IIFE, поэтому наружу торчат только window.* экспорты
   (openCashierTab, showView, closeModals, openRefBanner, openBonusesHub и т.д.).
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var doc = document;
  var API_URL = 'https://chicken-api.reghot21.workers.dev';

  /* ------------------------------ АРТ КАРТОЧЕК ИГР ------------------------------ */
  // Оригинальные фото карточек (как в разметке лобби до редизайна).
  var GAME_ART = {
    lobbyGameCases:   { src: 'cases_card.webp',          alt: 'Кейсы',       players: '138 играют' },
    lobbyGameUpgrade: { src: 'Upgredenenwglavnaya.webp', alt: 'Апгрейд',     players: '84 играют' },
    lobbyGameChicken: { src: 'Chicknenwglavnaya.webp',   alt: 'Chicken Road', players: '155 играют' },
    lobbyGameRocket:  { src: 'Rocketnenwglavnaya.webp',  alt: 'Rocket',      players: '94 играют' },
    lobbyGameFishing: { src: 'Fishingnewglavnaya.webp',  alt: 'Рыбалка',     players: '71 играют' },
    lobbyGamePickaxe: { src: 'Pickaxenewglavnaya.webp',  alt: 'Кирка',       players: '63 играют' },
    lobbyGameSlots:   { src: 'Slotnenwglavnaya.webp',    alt: 'SLOTS 3×3',   players: '128 играют' },
    lobbyGameMines:   { src: 'Mininwglavnaya.webp',      alt: 'Сапёр',       players: '217 играют' }
  };

  // Если оригинальное фото не найдётся — подставляем SVG-заглушку, чтобы карточка не была битой.
  var GAME_FALLBACK = {
    lobbyGameCases:   'art/game-cases.svg',
    lobbyGameUpgrade: 'art/game-upgrade.svg',
    lobbyGameChicken: 'art/game-chicken.svg',
    lobbyGameRocket:  'art/game-rocket.svg',
    lobbyGameFishing: 'art/game-fishing.svg',
    lobbyGamePickaxe: 'art/game-pickaxe.svg',
    lobbyGameSlots:   'art/game-slots.svg',
    lobbyGameMines:   'art/game-mines.svg'
  };

  var BANNER_ART = {
    bannerSlideHappyHour: { src: 'art/hero-happy.svg',  alt: 'Счастливый час' },
    bannerSlideQuest:     { src: 'art/hero-quest.svg',  alt: 'Задания дня' },
    bannerSlideRef:       { src: 'art/hero-ref.svg',    alt: 'Друзья' },
    bannerSlideWheel:     { src: 'art/hero-wheel.svg',  alt: 'Колесо фортуны' }
  };

  var ICON_TROPHY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 5H4.5v1.8A3.2 3.2 0 0 0 7.7 10"/><path d="M17 5h2.5v1.8A3.2 3.2 0 0 1 16.3 10"/><path d="M12 14v4"/><path d="M8.5 21h7"/><path d="M9.5 18h5l.8 3h-6.6z"/></svg>';
  var ICON_STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1L3.2 9.6l6.1-.8z"/></svg>';
  var ICON_SHOP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5L5.6 4h12.8L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.2V20h13v-7.8"/><path d="M10 20v-4.6h4V20"/></svg>';
  var CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>';
  var CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg>';
  var BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';

  /* ------------------------------ МЕЛОЧИ ------------------------------ */
  function fmtNum(n) {
    var num = Number(n) || 0;
    return Number.isInteger(num) ? num.toLocaleString('ru-RU') : (+num.toFixed(2)).toLocaleString('ru-RU');
  }

  function markNav(id) {
    Array.prototype.forEach.call(document.querySelectorAll('.cr-nav-item'), function (el) {
      el.classList.toggle('active', el.id === id);
    });
  }

  function toast(text) {
    var el = $('appToast');
    if (el) {
      el.textContent = text;
      el.classList.add('show');
      clearTimeout(toast._t);
      toast._t = setTimeout(function () { el.classList.remove('show'); }, 2200);
      return;
    }
    try { window.Telegram.WebApp.showAlert(text); } catch (e) {}
  }

  function haptic(type) {
    try { window.Telegram.WebApp.HapticFeedback.notificationOccurred(type === 'success' ? 'success' : 'warning'); } catch (e) {}
  }

  // Свой мини-клиент к API (в app.js функция api() спрятана в IIFE).
  function skinApi(path, payload, timeoutMs) {
    var initData = '';
    try { initData = window.Telegram.WebApp.initData || ''; } catch (e) {}
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, timeoutMs || 25000);
    var body = { initData: initData };
    if (payload) { Object.keys(payload).forEach(function (k) { body[k] = payload[k]; }); }
    return fetch(API_URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal
    }).then(function (res) {
      return res.json().catch(function () { return { ok: false, error: 'Ошибка сервера' }; });
    }).catch(function () {
      return { ok: false, error: 'Ошибка сети' };
    }).then(function (data) {
      clearTimeout(timeout);
      return data;
    });
  }

  /* ------------------------------ БИЛЕТЫ / ЛОТЕРЕЯ ------------------------------ */
  window.sermatTickets = Number(window.sermatTickets || 0);

  function syncTickets(n) {
    if (n !== undefined && n !== null) window.sermatTickets = Math.max(0, Number(n) || 0);
    syncProfile();
  }
  window.sermatSyncTickets = syncTickets;

  /* ------------------------------ ЛОББИ ------------------------------ */
  var slideActions = {
    bannerSlideHappyHour: function () { if (typeof window.openCashierTab === 'function') window.openCashierTab('deposit'); },
    bannerSlideQuest: function () { if (typeof window.openQuestBanner === 'function') window.openQuestBanner(); },
    bannerSlideRef: function () { if (typeof window.openRefBanner === 'function') window.openRefBanner(); else openReferral(); },
    bannerSlideWheel: function () { if (typeof window.closeModals === 'function') window.closeModals(); if (typeof window.openBonusWheel === 'function') window.openBonusWheel(); }
  };

  function setImg(img, info) {
    if (!img || !info) return;
    img.onerror = null;
    img.removeAttribute('onerror');
    img.src = info.src;
    img.alt = info.alt || '';
    img.setAttribute('fetchpriority', 'high');
    img.removeAttribute('loading');
  }

  function setupLobby() {
    var lobby = $('lobbyView');
    if (!lobby) return;

    // 1. Прячем лишние блоки: баннер счастливого часа (app.js управляет его display), виджеты,
    //    «Последние заносы» и карточки игр, у которых нет обработчиков.
    Array.prototype.forEach.call(lobby.querySelectorAll('.hh-img-banner, .lobby-top-widgets'), function (el) {
      el.classList.add('gs-hidden');
    });
    ['lobbyGameWheel50', 'lobbyGameCoinflip', 'lobbyGameSport'].forEach(function (id) {
      var el = $(id); if (el) el.classList.add('gs-hidden');
    });
    var wins = $('lobbyWinsList');
    if (wins) {
      wins.classList.add('gs-hidden');
      if (wins.previousElementSibling) wins.previousElementSibling.classList.add('gs-hidden');
    }

    // 2. Заглушки баннеров + клик по всему слайду
    Object.keys(BANNER_ART).forEach(function (id) {
      var slide = $(id);
      if (!slide) return;
      setImg(slide.querySelector('img'), BANNER_ART[id]);
      if (!slide.dataset.gsBound) {
        slide.dataset.gsBound = '1';
        slide.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('button')) return;
          var fn = slideActions[id];
          if (typeof fn === 'function') { try { fn(); } catch (err) {} }
        });
      }
    });

    // 3. Карточки игр: арт + бейдж «N играют»
    Object.keys(GAME_ART).forEach(function (id) {
      var card = $(id);
      if (!card) return;
      var info = GAME_ART[id];
      var artImg = card.querySelector('img');
      setImg(artImg, info);
      if (artImg) {
        artImg.onerror = function () {
          this.onerror = null;
          this.src = GAME_FALLBACK[id] || 'art/game-cases.svg';
        };
      }
      var copy = card.querySelector('.lobby-game-copy');
      if (copy) copy.style.display = 'none';
      Array.prototype.forEach.call(card.querySelectorAll('.lobby-game-badge'), function (b) { b.remove(); });
      if (!card.querySelector('.gs-game-badge')) {
        var badge = doc.createElement('span');
        badge.className = 'gs-game-badge';
        badge.textContent = info.players;
        card.appendChild(badge);
      }
    });

    // 4. Три быстрые плитки под баннером
    if (!$('gsTiles')) {
      var carousel = $('bannerCarousel');
      if (carousel) {
        var tiles = doc.createElement('div');
        tiles.className = 'gs-tiles';
        tiles.id = 'gsTiles';
        tiles.innerHTML =
          '<button class="gs-tile" type="button" data-gs-tile="wheel" aria-label="Колесо фортуны"><img src="art/tile-snow.svg" alt="Колесо" loading="lazy"></button>' +
          '<button class="gs-tile" type="button" data-gs-tile="lottery" aria-label="Лотерея"><img src="art/tile-lottery.svg" alt="Лотерея" loading="lazy"></button>' +
          '<button class="gs-tile" type="button" data-gs-tile="quest" aria-label="Задания"><img src="art/tile-quest.svg" alt="Задания" loading="lazy"></button>';
        tiles.addEventListener('click', function (e) {
          var btn = e.target && e.target.closest ? e.target.closest('.gs-tile') : null;
          if (!btn) return;
          var kind = btn.getAttribute('data-gs-tile');
          if (kind === 'wheel') {
            if (typeof window.closeModals === 'function') window.closeModals();
            if (typeof window.openBonusWheel === 'function') window.openBonusWheel();
          } else if (kind === 'lottery') {
            openTicketsModal();
          } else if (kind === 'quest') {
            if (typeof window.openQuestBanner === 'function') window.openQuestBanner();
          }
        });
        carousel.insertAdjacentElement('afterend', tiles);
      }
    }
  }

  /* ------------------------------ НАВИГАЦИЯ ------------------------------ */
  // Возврат в лобби через родной обработчик «Игры» — он сам проверяет незавершённый раунд.
  // Если раунд активен, app.js покажет тост и view останется прежним — тогда выходим.
  function leaveGameToLobby() {
    var appEl = $('chickenApp');
    if (!appEl || appEl.dataset.view === 'lobby') return true;
    var home = $('navGameBtn');
    if (home) home.click();
    return appEl.dataset.view === 'lobby';
  }

  function setupNav() {
    var game = $('navGameBtn');
    if (game) {
      var gl = game.querySelector(':scope > span:last-child');
      if (gl) gl.textContent = 'Игры';
    }

    // Маркет (бывшая Касса): ведёт в раздел кейсов
    var cashier = $('navCashierBtn');
    if (cashier) {
      var cIco = cashier.querySelector('.cr-nav-ico');
      if (cIco) cIco.innerHTML = ICON_SHOP;
      var cLbl = cashier.querySelector(':scope > span:last-child');
      if (cLbl) cLbl.textContent = 'Маркет';
      cashier.onclick = function () {
        if (!leaveGameToLobby()) return;
        if (typeof window.closeModals === 'function') window.closeModals();
        if (typeof window.showView === 'function') window.showView('cases');
        markNav('navCashierBtn');
      };
    }

    // Турнир (бывшее Колесо): открывает таблицу лидеров
    var wheel = $('navWheelBtn');
    if (wheel) {
      var wIco = wheel.querySelector('.wheel-orb');
      if (wIco) {
        var span = doc.createElement('span');
        span.className = 'cr-nav-ico';
        span.innerHTML = ICON_TROPHY;
        wIco.replaceWith(span);
      }
      var wLbl = wheel.querySelector(':scope > span:last-child');
      if (wLbl) wLbl.textContent = 'Турнир';
      wheel.onclick = function () {
        if (!leaveGameToLobby()) return;
        if (typeof window.openLeaderboardModal === 'function') window.openLeaderboardModal();
        markNav('navWheelBtn');
      };
    }

    // ST★RS PRIORITY (бывшие Бонусы) — обработчик остаётся из app.js (openBonusesHub)
    var bonus = $('navBonusBtn');
    if (bonus) {
      var bIco = bonus.querySelector('.cr-nav-ico');
      if (bIco) bIco.innerHTML = ICON_STAR + '<span class="cr-nav-dot" id="bonusNavDot" style="display:none;"></span>';
      var bLbl = bonus.querySelector(':scope > span:last-child');
      if (bLbl) {
        bLbl.className = 'cr-nav-label-priority';
        bLbl.innerHTML = 'ST★RS<br>PRIORITY';
      }
    }

    // Профиль: аватар-буква вместо иконки, обработчик остаётся из app.js
    var menu = $('menuBtn');
    if (menu) {
      var mIco = menu.querySelector('.cr-nav-ico');
      if (mIco) mIco.innerHTML = '<span class="gs-avatar-ico" id="gsNavAvatar">S</span>';
      var mLbl = menu.querySelector(':scope > span:last-child');
      if (mLbl) mLbl.textContent = 'Профиль';
    }

    // ПК-сайдбар (desktop.js): приводим подписи к новым разделам
    var sideCashier = doc.querySelector('.pc-side [data-nav="srv:cashier"] span:last-child');
    if (sideCashier) sideCashier.textContent = 'Маркет';
    var sideWheel = doc.querySelector('.pc-side [data-nav="srv:wheel"] span:last-child');
    if (sideWheel) sideWheel.textContent = 'Турнир';
  }

  /* ------------------------------ ПРОФИЛЬ ------------------------------ */
  function playerName() {
    var first = ($('menuFirstName') && $('menuFirstName').textContent || '').trim();
    if (first && first !== 'Игрок') return first;
    var tgFirst = '';
    try { tgFirst = window.Telegram.WebApp.initDataUnsafe.user.first_name || ''; } catch (e) {}
    return tgFirst || 'Игрок';
  }

  function playerUserName() {
    var un = ($('menuUserName') && $('menuUserName').textContent || '').trim();
    return un && un !== '@username' ? un : '@player';
  }

  function setText(id, val) {
    var el = $(id);
    if (el && el.textContent !== String(val)) el.textContent = String(val);
  }

  // Числа рефералки берём из DOM: app.js обновляет #refCountValue/#refEarnedValue (старая карточка)
  // и #refCount/#refEarned (модалка «Друзья»). Оба блока остаются в разметке.
  function readRefNumbers() {
    var count = 0, earned = 0;
    var c = $('refCountValue') || $('refCount');
    if (c) count = parseInt(String(c.textContent || '').replace(/[^\d]/g, ''), 10) || 0;
    var e = $('refEarnedValue');
    if (e && e.firstChild) {
      var raw = String(e.firstChild.textContent || '').replace(/\s|\u00a0/g, '').replace(',', '.');
      earned = parseFloat(raw) || 0;
    } else if ($('refEarned')) {
      var raw2 = String($('refEarned').textContent || '').replace(/\s|\u00a0/g, '').replace(',', '.');
      earned = parseFloat(raw2) || 0;
    }
    return { count: count, earned: earned };
  }

  function syncProfile() {
    var name = playerName();
    var initial = (name.charAt(0) || 'S').toUpperCase();
    setText('gsProfName', name);
    setText('gsProfUn', playerUserName());
    setText('gsProfAvatar', initial);
    setText('gsNavAvatar', initial);
    var nums = readRefNumbers();
    setText('gsRefFriends', nums.count);
    setText('gsRefEarned', fmtNum(nums.earned));
    setText('gsRefTickets', window.sermatTickets);
    setText('gsTicketCount', window.sermatTickets);
    setText('gsTicketCountBig', window.sermatTickets);
  }

  function openReferral() {
    if (typeof window.closeModals === 'function') window.closeModals();
    var m = $('bonusRefModal');
    if (m) m.classList.add('open');
    if (typeof window.updateReferralCard === 'function') window.updateReferralCard();
    if (typeof window.renderRefList === 'function') window.renderRefList();
    markNav('menuBtn');
    syncProfile();
  }

  function ensureProfileBlocks() {
    var scroll = doc.querySelector('#menuModal .rp-scroll');
    if (!scroll || $('gsProfHead')) return;

    var head = doc.createElement('section');
    head.className = 'gs-prof-head';
    head.id = 'gsProfHead';
    head.innerHTML =
      '<div class="gs-prof-user">' +
        '<div class="gs-prof-avatar" id="gsProfAvatar">S</div>' +
        '<div><div class="gs-prof-name" id="gsProfName">Игрок</div><div class="gs-prof-un" id="gsProfUn">@player</div></div>' +
      '</div>' +
      '<div class="gs-prof-btns">' +
        '<button class="gs-btn white" type="button" id="gsProfTopUp">Пополнить</button>' +
        '<button class="gs-btn dark" type="button" id="gsProfWithdraw">Вывести</button>' +
      '</div>' +
      '<div class="gs-tickets-row">' +
        '<span class="gs-ticket-ico">🎟️</span> Билеты: <b id="gsTicketCount">0</b>' +
        '<button class="gs-mini-btn" type="button" id="gsOpenTicketsBtn">Разыграть</button>' +
      '</div>';

    var ref = doc.createElement('section');
    ref.className = 'gs-ref-card';
    ref.id = 'gsRefCard';
    ref.setAttribute('role', 'button');
    ref.setAttribute('tabindex', '0');
    ref.innerHTML =
      '<div class="gs-ref-title">Зови друзей —<br><span>10%</span> с пополнений и билеты</div>' +
      '<div class="gs-ref-sub">Каждый друг приносит доход и билеты в лотерею</div>' +
      '<div class="gs-ref-stats">' +
        '<div class="gs-ref-stat"><b id="gsRefFriends">0</b><span>Друзей</span></div>' +
        '<div class="gs-ref-stat"><b id="gsRefEarned">0</b><span>⭐ Доход</span></div>' +
        '<div class="gs-ref-stat"><b id="gsRefTickets">0</b><span>🎟️ Билетов</span></div>' +
      '</div>' +
      '<div class="gs-ref-actions">' +
        '<button class="gs-btn green" type="button" id="gsRefInviteBtn">Пригласить друга</button>' +
        '<button class="gs-btn dark" type="button" id="gsRefOpenBtn">Подробнее</button>' +
      '</div>';

    scroll.insertBefore(ref, scroll.firstChild);
    scroll.insertBefore(head, ref);

    // Прячем старые карточки профиля, оставляя инвентарь, промокод, кэшбэк, админку и мини-список ссылок
    Array.prototype.forEach.call(scroll.children, function (el) {
      if (el === head || el === ref) return;
      if (el.id === 'profileInventoryCard' || el.id === 'profileCashbackCard' || el.id === 'adminOpenBtn') return;
      if (el.classList.contains('rp-promo') || el.classList.contains('rp-list') || el.classList.contains('rp-links')) return;
      el.classList.add('gs-hidden');
    });
    var dupFair = scroll.querySelector('.rp-links [data-rp-info="fair"]');
    if (dupFair) dupFair.classList.add('gs-hidden');

    // В компактный список добавляем стрик входа (раньше он был виджетом в лобби)
    var list = scroll.querySelector('.rp-list');
    if (list && !$('gsStreakRow')) {
      var streakBtn = doc.createElement('button');
      streakBtn.className = 'rp-row';
      streakBtn.id = 'gsStreakRow';
      streakBtn.type = 'button';
      streakBtn.innerHTML = '<span class="ic">🔥</span><span class="grow">Стрик входа</span>' + CHEV;
      streakBtn.addEventListener('click', function () {
        if (typeof window.openStreakModal === 'function') window.openStreakModal();
        markNav('menuBtn');
      });
      list.insertBefore(streakBtn, list.firstChild);
    }

    $('gsProfTopUp').addEventListener('click', function () { if (typeof window.openCashierTab === 'function') window.openCashierTab('deposit'); });
    $('gsProfWithdraw').addEventListener('click', function () { if (typeof window.openCashierTab === 'function') window.openCashierTab('withdraw'); });
    $('gsOpenTicketsBtn').addEventListener('click', openTicketsModal);
    $('gsRefInviteBtn').addEventListener('click', function (e) { e.stopPropagation(); openReferral(); });
    $('gsRefOpenBtn').addEventListener('click', function (e) { e.stopPropagation(); openReferral(); });
    ref.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      openReferral();
    });

    var menuModal = $('menuModal');
    if (menuModal) {
      try {
        new MutationObserver(function () {
          if (menuModal.classList.contains('open')) syncProfile();
        }).observe(menuModal, { attributes: true, attributeFilter: ['class'] });
      } catch (e) {}
    }
    syncProfile();
  }

  /* ------------------------------ МОДАЛКА БИЛЕТОВ ------------------------------ */
  function openTicketsModal() {
    if (typeof window.closeModals === 'function') window.closeModals();
    syncProfile();
    var m = $('gsTicketsModal');
    if (m) m.classList.add('open');
  }

  function ensureTicketsModal() {
    if ($('gsTicketsModal')) return;
    var root = $('chickenScreen') || document.body;
    var modal = doc.createElement('div');
    modal.className = 'modal-bg';
    modal.id = 'gsTicketsModal';
    modal.innerHTML =
      '<div class="rc-sheet">' +
        '<div class="rc-head">' +
          '<button class="rc-circle" type="button" id="gsTicketsBack" aria-label="Назад">' + BACK + '</button>' +
          '<h2 class="rc-title">Лотерея</h2>' +
          '<button class="rc-circle" type="button" id="gsTicketsClose" aria-label="Закрыть">' + CLOSE + '</button>' +
        '</div>' +
        '<div class="rc-body">' +
          '<div class="gs-lot-card">' +
            '<div class="gs-lot-emoji">🎟️</div>' +
            '<div class="gs-lot-title">Билеты SermatPlay</div>' +
            '<div class="gs-lot-sub">Один билет — один розыгрыш. Призы падают на бонусный баланс, отыгрыш x4 реальными ставками.</div>' +
            '<div class="gs-lot-balance">У тебя билетов: <b id="gsTicketCountBig">0</b></div>' +
            '<button class="gs-btn green" id="gsLotteryDrawBtn" type="button" style="width:100%;">Разыграть билет</button>' +
            '<div class="gs-lot-result" id="gsLotteryResult">Призы: 0.5, 1, 3 или 10 ⭐</div>' +
          '</div>' +
          '<div class="gs-friends-card">' +
            '<div class="gs-friends-h">Как получить билеты</div>' +
            '<div class="gs-perks">' +
              '<div class="gs-perk"><span style="font-size:20px;">👥</span><div><b>+7 билетов</b> за друга<small>Друг за 7 дней пополнил от 100 ⭐ и наиграл оборот 300 ⭐</small></div></div>' +
              '<div class="gs-perk"><span style="font-size:20px;">🎯</span><div><b>+1 билет</b> за задание дня<small>Выполни задания в разделе ST★RS PRIORITY</small></div></div>' +
              '<div class="gs-perk"><span style="font-size:20px;">🎁</span><div><b>Промокоды</b><small>Билеты приходят за промокоды и активность</small></div></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    root.appendChild(modal);

    modal.addEventListener('click', function (e) {
      if (e.target === modal && typeof window.closeModals === 'function') window.closeModals();
    });
    $('gsTicketsClose').addEventListener('click', function () { if (typeof window.closeModals === 'function') window.closeModals(); });
    $('gsTicketsBack').addEventListener('click', function () {
      if (typeof window.closeModals === 'function') window.closeModals();
      if (typeof window.openBonusesHub === 'function') window.openBonusesHub();
    });
    $('gsLotteryDrawBtn').addEventListener('click', drawTicket);
  }

  var drawBusy = false;
  function drawTicket() {
    if (drawBusy) return;
    var btn = $('gsLotteryDrawBtn');
    var out = $('gsLotteryResult');
    if (!btn || !out) return;
    if (Number(window.sermatTickets || 0) < 1) {
      out.className = 'gs-lot-result';
      out.textContent = 'Билетов нет. Выполни задание дня или позови друга.';
      return;
    }
    drawBusy = true;
    btn.disabled = true;
    btn.style.opacity = '0.6';
    out.className = 'gs-lot-result';
    out.textContent = 'Крутим барабан…';
    Promise.resolve()
      .then(function () { return skinApi('/api/lottery/draw', {}); })
      .then(function (res) {
        if (!res || !res.ok) {
          out.className = 'gs-lot-result';
          out.textContent = (res && res.error) || 'Не получилось разыграть билет';
          if (res && res.tickets !== undefined) syncTickets(res.tickets);
          return;
        }
        if (res.tickets !== undefined) syncTickets(res.tickets);
        var prize = Number(res.prize) || 0;
        if (prize > 0) {
          out.className = 'gs-lot-result win';
          out.innerHTML = 'Выигрыш: +' + fmtNum(prize) + ' ⭐ на бонусный баланс<small>Отыгрыш x' + (Number(res.wagerMult) || 4) + ' реальными ставками</small>';
          haptic('success');
        } else {
          out.className = 'gs-lot-result';
          out.textContent = 'Пусто. В следующий раз повезёт!';
        }
        // Полная синхронизация баланса/бонусов/билетов через родной auth приложения
        try { if (typeof window.chickenAuth === 'function') window.chickenAuth(); } catch (e) {}
      })
      .catch(function () {
        out.className = 'gs-lot-result';
        out.textContent = 'Ошибка сети. Попробуй ещё раз.';
      })
      .then(function () {
        drawBusy = false;
        btn.disabled = false;
        btn.style.opacity = '';
      });
  }

  /* ------------------------------ ХУКИ В app.js ------------------------------ */
  function hookApp() {
    // 1. После получения награды за ежедневный квест app.js не знает про билеты —
    //    перечитываем профиль через родной auth (он подтянет tickets через наш хук в authUserRequest).
    var claimBtn = $('claimDailyQuestBtn');
    if (claimBtn && typeof claimBtn.onclick === 'function' && !claimBtn.onclick.__sermatWrapped) {
      var origClaim = claimBtn.onclick;
      var wrappedClaim = async function () {
        var res = await origClaim.apply(this, arguments);
        try { if (typeof window.chickenAuth === 'function') await window.chickenAuth(); } catch (e) {}
        return res;
      };
      wrappedClaim.__sermatWrapped = true;
      claimBtn.onclick = wrappedClaim;
    }

    // 2. Любое обновление реф-карточки подтягивает цифры в новый профиль.
    //    updateReferralCard экспортирована в window (app.js, конец файла).
    var origRef = window.updateReferralCard;
    if (typeof origRef === 'function' && !origRef.__sermatWrapped) {
      var wrappedRef = function () {
        var res = origRef.apply(this, arguments);
        try { syncProfile(); } catch (e) {}
        return res;
      };
      wrappedRef.__sermatWrapped = true;
      window.updateReferralCard = wrappedRef;
    }
  }

  /* ------------------------------ СТАРТ ------------------------------ */
  function init() {
    try { setupNav(); } catch (e) { console.warn('[skin] nav', e); }
    try { setupLobby(); } catch (e) { console.warn('[skin] lobby', e); }
    try { ensureProfileBlocks(); } catch (e) { console.warn('[skin] profile', e); }
    try { ensureTicketsModal(); } catch (e) { console.warn('[skin] tickets', e); }
    try { hookApp(); } catch (e) { console.warn('[skin] hooks', e); }
    try { syncProfile(); } catch (e) {}
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
