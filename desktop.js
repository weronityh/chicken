/* ПК-раскладка: включается только в Telegram на компьютере при широком окне. */
(function () {
  const platform = window.Telegram?.WebApp?.platform || '';
  const isPc = ['tdesktop', 'macos', 'web', 'weba', 'webk'].includes(platform) || /[?&]pc=1/.test(location.search);
  if (!isPc) return;
  const root = document.documentElement;
  const app = document.getElementById('chickenApp');
  if (!app) return;
  const side = document.createElement('aside');
  side.className = 'pc-side';
  const add = (label, targetId) => {
    const target = document.getElementById(targetId);
    if (!target) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.target = targetId;
    b.onclick = () => {
      if (targetId.startsWith('lobbyGame')) document.getElementById('navGameBtn')?.click();
      target.click();
      side.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
    };
    side.appendChild(b);
    return b;
  };
  const title = text => { const t = document.createElement('div'); t.className = 'pc-side-title'; t.textContent = text; side.appendChild(t); };
  const logo = document.createElement('div'); logo.className = 'pc-logo'; logo.textContent = 'SermatPlay'; side.appendChild(logo);
  add('Главная', 'navGameBtn')?.classList.add('active');
  add('Касса', 'navCashierBtn');
  add('Бонусы', 'navBonusBtn');
  add('Колесо призов', 'navWheelBtn');
  add('Профиль и меню', 'menuBtn');
  title('Игры');
  document.querySelectorAll('[id^="lobbyGame"]').forEach(card => {
    const names = { Cases: 'Кейсы', Upgrade: 'Апгрейд', Chicken: 'Chicken Road', Rocket: 'Ракетка', Wheel50: 'Колесо x50', Fishing: 'Рыбалка', Pickaxe: 'Кирка', Slots: 'Слоты 3×3', Mines: 'Сапёр', Coinflip: 'Орёл и Решка', Sport: 'Спорт' };
    const name = names[card.id.replace('lobbyGame', '')];
    if (name) add(name, card.id);
  });
  app.parentElement.appendChild(side);
  const sync = () => root.classList.toggle('pc', window.innerWidth >= 1000);
  window.addEventListener('resize', sync);
  // игры с canvas пересчитывают размер поля по событию resize
  document.addEventListener('click', e => {
    if (root.classList.contains('pc') && e.target.closest('[id^="lobbyGame"], .pc-side button')) setTimeout(() => window.dispatchEvent(new Event('resize')), 150);
  });
  sync();
})();
