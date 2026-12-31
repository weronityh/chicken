/* ПК-раскладка: включается только в Telegram на компьютере (или десктопном браузере) при широком окне.
   Телефоны и планшеты этот скрипт не активирует, все ПК-стили — под html.pc в desktop.css. */
(function () {
  const tg = window.Telegram && window.Telegram.WebApp;
  const platform = (tg && tg.platform) || '';
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const isPc = ['tdesktop', 'macos', 'web', 'weba', 'webk'].includes(platform)
    || /[?&]pc=1/.test(location.search)
    || ((!platform || platform === 'unknown') && !coarse && window.innerWidth >= 1000);
  if (!isPc) return;

  const root = document.documentElement;
  const app = document.getElementById('chickenApp');
  const lobby = document.getElementById('lobbyView');
  if (!app || !lobby) return;

  const CATS = [
    { id: 'all', icon: '🎮', label: 'Все игры', short: 'Все' },
    { id: 'fast', icon: '⚡', label: 'Быстрые игры', short: 'Быстрые' },
    { id: 'crash', icon: '🚀', label: 'Краш-игры', short: 'Краш-игры' },
    { id: 'slots', icon: '🎰', label: 'Слоты', short: 'Слоты' },
    { id: 'cases', icon: '🎁', label: 'Кейсы', short: 'Кейсы' },
    { id: 'upgrade', icon: '📈', label: 'Апгрейд', short: 'Апгрейд' },
    { id: 'sport', icon: '🏆', label: 'Спорт', short: 'Спорт' },
  ];

  const CAT_CARDS = {
    fast: ['lobbyGamePickaxe', 'lobbyGameMines', 'lobbyGameCoinflip', 'lobbyGameWheel50', 'lobbyGameFishing'],
    crash: ['lobbyGameChicken', 'lobbyGameRocket'],
    slots: ['lobbyGameSlots'],
    cases: ['lobbyGameCases'],
    upgrade: ['lobbyGameUpgrade'],
    sport: ['lobbyGameSport'],
  };

  const GAME_VIEWS = {
    pickaxe: { name: 'Кирка', cat: 'fast' },
    mines: { name: 'Сапёр', cat: 'fast' },
    coinflip: { name: 'Орёл и Решка', cat: 'fast' },
    wheel50: { name: 'Колесо x50', cat: 'fast' },
    fishing: { name: 'Рыбалка', cat: 'fast' },
    slots: { name: 'Слоты 3×3', cat: 'slots' },
    cases: { name: 'Кейсы', cat: 'cases' },
    upgrade: { name: 'Апгрейд', cat: 'upgrade' },
    chicken: { name: 'Chicken Road', cat: 'crash' },
    rocket: { name: 'Ракетка', cat: 'crash' },
  };

  let currentCat = 'all';
  const cardCats = {};
  Object.keys(CAT_CARDS).forEach(cat => {
    CAT_CARDS[cat].forEach(id => { cardCats[id] = cat; });
  });

  /* ---------- Заголовок в верхней панели ---------- */
  let topTitle = null;
  const topBar = document.getElementById('topWalletBar');
  if (topBar) {
    topTitle = document.createElement('div');
    topTitle.className = 'pc-topbar-title pc-only';
    topTitle.textContent = 'Лобби';
    const balanceBtn = topBar.querySelector('.hdr-balance');
    if (balanceBtn) topBar.insertBefore(topTitle, balanceBtn);
    else topBar.appendChild(topTitle);
  }

  /* ---------- Боковое меню ---------- */
  const side = document.createElement('aside');
  side.className = 'pc-side';
  side.setAttribute('aria-label', 'Разделы');

  const brand = document.createElement('div');
  brand.className = 'pc-brand';
  const brandImg = document.createElement('img');
  brandImg.className = 'pc-brand-img';
  brandImg.src = 'sermatplay_logo.png?v=1';
  brandImg.alt = 'SermatPlay';
  const brandText = document.createElement('span');
  brandText.className = 'pc-brand-text';
  brandText.textContent = 'SermatPlay';
  brandImg.addEventListener('error', () => { brandImg.style.display = 'none'; brandText.style.display = 'block'; });
  brand.appendChild(brandImg);
  brand.appendChild(brandText);
  side.appendChild(brand);

  const sideBtns = [];
  const addTitle = (text) => {
    const t = document.createElement('div');
    t.className = 'pc-side-title';
    t.textContent = text;
    side.appendChild(t);
  };
  const addBtn = (icon, label, key, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.nav = key;
    const ico = document.createElement('span');
    ico.className = 'pc-nav-ico';
    ico.textContent = icon;
    const txt = document.createElement('span');
    txt.textContent = label;
    b.appendChild(ico);
    b.appendChild(txt);
    b.addEventListener('click', onClick);
    side.appendChild(b);
    sideBtns.push(b);
    return b;
  };
  const setActiveSide = (key) => {
    sideBtns.forEach(b => b.classList.toggle('active', b.dataset.nav === key));
  };
  const clickEl = (id) => { const el = document.getElementById(id); if (el) el.click(); };
  const goLobby = () => {
    if ((app.dataset.view || 'lobby') !== 'lobby') clickEl('navGameBtn');
  };
  const openCategory = (cat) => {
    currentCat = cat;
    goLobby();
    applyFilter();
    try { lobby.scrollTop = 0; } catch (e) {}
  };

  addTitle('Разделы');
  addBtn('🏠', 'Лобби', 'cat:all', () => openCategory('all'));
  ['fast', 'crash', 'slots', 'cases', 'upgrade', 'sport'].forEach(id => {
    const c = CATS.find(x => x.id === id);
    if (c) addBtn(c.icon, c.label, 'cat:' + id, () => openCategory(id));
  });

  addTitle('Сервисы');
  addBtn('💳', 'Касса', 'srv:cashier', () => { setActiveSide('srv:cashier'); clickEl('navCashierBtn'); });
  addBtn('🎁', 'Бонусы', 'srv:bonus', () => { setActiveSide('srv:bonus'); clickEl('navBonusBtn'); });
  addBtn('🎡', 'Колесо призов', 'srv:wheel', () => { setActiveSide('srv:wheel'); clickEl('navWheelBtn'); });
  addBtn('👤', 'Профиль', 'srv:profile', () => { setActiveSide('srv:profile'); clickEl('menuBtn'); });

  const sideFoot = document.createElement('div');
  sideFoot.className = 'pc-side-foot';
  sideFoot.innerHTML = 'SermatPlay · игры на Telegram Stars <img class="inline-star" src="goldstar.webp" alt="⭐">';
  side.appendChild(sideFoot);

  app.parentElement.appendChild(side);

  /* ---------- Категории в лобби ---------- */
  const grid = lobby.querySelector('.lobby-games-grid');
  const tabs = document.createElement('div');
  tabs.className = 'pc-cat-tabs pc-only';
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Категории игр');
  CATS.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.cat = c.id;
    b.setAttribute('role', 'tab');
    const ico = document.createElement('span');
    ico.textContent = c.icon;
    const txt = document.createElement('span');
    txt.textContent = c.short || c.label;
    b.appendChild(ico);
    b.appendChild(txt);
    b.addEventListener('click', () => {
      currentCat = c.id;
      applyFilter();
      try { lobby.scrollTop = 0; } catch (e) {}
    });
    tabs.appendChild(b);
  });
  if (grid && grid.parentElement === lobby) lobby.insertBefore(tabs, grid);
  else lobby.appendChild(tabs);

  lobby.querySelectorAll('.lobby-section-head').forEach(h => {
    const text = ((h.querySelector('h2') && h.querySelector('h2').textContent) || '').toLowerCase();
    h.classList.add(text.indexOf('игр') !== -1 ? 'pc-head-games' : 'pc-head-wins');
  });

  lobby.querySelectorAll('.lobby-game-card').forEach(card => {
    card.dataset.pcCat = cardCats[card.id] || 'all';
    const hint = document.createElement('span');
    hint.className = 'pc-card-play pc-only';
    hint.textContent = card.id === 'lobbyGameSport' ? 'Скоро' : 'Играть';
    card.appendChild(hint);
  });

  function applyFilter() {
    lobby.querySelectorAll('.lobby-game-card').forEach(card => {
      const c = card.dataset.pcCat || 'all';
      const show = currentCat === 'all' || c === currentCat;
      card.classList.toggle('pc-hidden', !show);
    });
    tabs.querySelectorAll('button').forEach(b => {
      const on = b.dataset.cat === currentCat;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    syncHeaderAndNav();
  }

  function syncHeaderAndNav() {
    const view = app.dataset.view || 'lobby';
    if (view === 'lobby') {
      const c = CATS.find(x => x.id === currentCat) || CATS[0];
      if (topTitle) topTitle.textContent = currentCat === 'all' ? 'Лобби' : (c.icon + ' ' + c.label);
      setActiveSide('cat:' + currentCat);
    } else {
      const g = GAME_VIEWS[view];
      if (topTitle) topTitle.textContent = g ? g.name : 'Игра';
      if (g) setActiveSide('cat:' + g.cat);
    }
  }

  // Реакция на переключение экранов (лобби ↔ игры).
  try {
    new MutationObserver(syncHeaderAndNav).observe(app, { attributes: true, attributeFilter: ['data-view'] });
  } catch (e) {}

  /* ---------- Включение ПК-режима по ширине окна ---------- */
  const syncPc = () => {
    const on = window.innerWidth >= 1000;
    root.classList.toggle('pc', on);
    if (on) syncHeaderAndNav();
  };
  window.addEventListener('resize', syncPc);
  syncPc();

  // Игры с canvas пересчитывают размер поля по событию resize.
  document.addEventListener('click', e => {
    if (root.classList.contains('pc') && e.target.closest('[id^="lobbyGame"], .pc-side button')) {
      setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
    }
  });

  applyFilter();
  syncHeaderAndNav();
})();
