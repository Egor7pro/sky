'use strict';

const CATEGORIES = {
  transport: { name: 'Авто', icon: '🚗' },
  realty:    { name: 'Недвижимость', icon: '🏠' },
  tech:      { name: 'Электроника', icon: '📱' },
  home:      { name: 'Для дома', icon: '🛋️' },
  clothes:   { name: 'Одежда', icon: '👕' },
  hobby:     { name: 'Хобби', icon: '🎸' },
  pets:      { name: 'Животные', icon: '🐶' },
  services:  { name: 'Услуги', icon: '🛠️' },
  work:      { name: 'Работа и подработка', icon: '👷' },
  travel:    { name: 'Жильё для путешествий', icon: '🧳' },
};

const DAY = 24 * 60 * 60 * 1000;

function demo(id, title, category, price, city, daysAgo, description) {
  return {
    id, title, category, price, city, description,
    phone: '+7 900 000-00-00',
    photo: '',
    created: Date.now() - (daysAgo + 1) * DAY,
    own: false,
  };
}

const DEMO_ADS = [
  demo('d1', 'Lada Vesta, 2021', 'transport', 1150000, 'Казань', 1, 'Один владелец, обслуживалась вовремя.'),
  demo('d2', '1-комнатная квартира, 38 м²', 'realty', 6400000, 'Москва', 3, 'Светлая квартира рядом с метро.'),
  demo('d3', 'Смартфон, 128 ГБ', 'tech', 18500, 'Санкт-Петербург', 0, 'Состояние отличное, полный комплект.'),
  demo('d4', 'Диван-кровать', 'home', 12000, 'Москва', 5, 'Самовывоз.'),
  demo('d5', 'Зимняя куртка, размер L', 'clothes', 3500, 'Новосибирск', 2, 'Надевали один сезон.'),
  demo('d6', 'Акустическая гитара', 'hobby', 7000, 'Казань', 4, 'В комплекте чехол.'),
  demo('d7', 'Котята в добрые руки', 'pets', 0, 'Екатеринбург', 0, 'Два месяца, приучены к лотку.'),
  demo('d8', 'Ремонт компьютеров', 'services', 1000, 'Москва', 6, 'Выезд на дом.'),
  demo('d9', 'Курьер на выходные', 'work', 3000, 'Казань', 2, 'Свободный график, оплата за смену.'),
  demo('d10', 'Домик у озера посуточно', 'travel', 4500, 'Казань', 1, 'До четырёх гостей.'),
];

// ---------- Хранилище ----------
function load(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // хранилище переполнено или недоступно
  }
}

let userAds = load('zhykshop_ads', []);
let favorites = new Set(load('zhykshop_favs', []));

const state = { query: '', category: '', city: '', from: null, to: null, sort: 'new', onlyFav: false };
let openedId = null;
let currentTab = 'search';
let chats = load('zhykshop_chats', []);
let profile = load('zhykshop_profile', [{}])[0] ?? {};
let openedChat = null;
let hidden = new Set(load('zhykshop_hidden', []));

// ---------- Элементы ----------
const $ = (selector) => document.querySelector(selector);
const grid = $('#grid');
const addModal = $('#addModal');
const addForm = $('#addForm');
const viewModal = $('#viewModal');

const allAds = () => [...userAds, ...DEMO_ADS];

const formatPrice = (price) =>
  price === 0 ? 'Бесплатно' : price.toLocaleString('ru-RU') + ' ₽';

const formatDate = (time) =>
  new Date(time).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

// Создаём элементы через textContent: текст пользователя не выполнится как HTML
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function fillPhoto(container, ad) {
  container.replaceChildren();
  if (ad.photo) {
    const img = el('img');
    img.src = ad.photo;
    img.alt = ad.title;
    container.append(img);
  } else {
    container.textContent = CATEGORIES[ad.category]?.icon ?? '📦';
  }
}

// ---------- Отрисовка ----------
function renderCategories() {
  const rows = [
    ['', 'realty', 'work', 'home', 'clothes'],
    ['transport', 'tech', 'services', 'travel', 'hobby', 'pets'],
  ];
  $('#categories').replaceChildren(...rows.map((keys) => {
    const row = el('div', 'categories__row');
    row.append(...keys.map((key) => {
      const category = CATEGORIES[key] ?? { name: 'Все', icon: '🟩' };
      const tile = el('button', 'tile');
      tile.type = 'button';
      tile.classList.toggle('is-active', state.category === key);
      tile.append(el('span', 'tile__name', category.name), el('span', 'tile__icon', category.icon));
      tile.addEventListener('click', () => {
        state.category = key;
        // переключаем подсветку без перерисовки, чтобы ряд не прыгал в начало
        document.querySelectorAll('.tile').forEach((t) => t.classList.toggle('is-active', t === tile));
        render();
      });
      return tile;
    }));
    return row;
  }));
}

function renderCities() {
  const select = $('#cityFilter');
  const cities = [...new Set(allAds().map((ad) => ad.city))].sort((a, b) => a.localeCompare(b, 'ru'));
  if (!cities.includes(state.city)) state.city = '';
  select.replaceChildren(new Option('Все города', ''), ...cities.map((city) => new Option(city, city)));
  select.value = state.city;
}

function getFiltered() {
  const query = state.query.toLowerCase();
  const list = allAds().filter((ad) =>
    !(currentTab === 'search' && hidden.has(ad.id)) &&
    (!query || `${ad.title} ${ad.description}`.toLowerCase().includes(query)) &&
    (!state.category || ad.category === state.category) &&
    (!state.city || ad.city === state.city) &&
    (state.from === null || ad.price >= state.from) &&
    (state.to === null || ad.price <= state.to) &&
    (!state.onlyFav || favorites.has(ad.id))
  );

  const sorters = {
    new: (a, b) => b.created - a.created,
    cheap: (a, b) => a.price - b.price,
    expensive: (a, b) => b.price - a.price,
  };
  return list.sort(sorters[state.sort]);
}

function createCard(ad) {
  const card = el('article', 'card');

  const open = el('button', 'card__open');
  open.type = 'button';
  const photo = el('span', 'card__photo');
  fillPhoto(photo, ad);
  const body = el('span', 'card__body');
  body.append(
    el('span', 'card__title', ad.title),
    el('span', 'card__price', formatPrice(ad.price)),
    el('span', 'card__meta', `${ad.city} · ${formatDate(ad.created)}`)
  );
  open.append(photo, body);
  open.addEventListener('click', () => openAd(ad));

  const isFav = favorites.has(ad.id);
  const fav = el('button', 'card__fav', isFav ? '♥' : '♡');
  fav.type = 'button';
  fav.classList.toggle('is-active', isFav);
  fav.setAttribute('aria-label', isFav ? 'Убрать из избранного' : 'В избранное');
  fav.addEventListener('click', () => toggleFavorite(ad.id));

  const more = el('button', 'card__more', '•••');
  more.type = 'button';
  more.setAttribute('aria-label', 'Скрыть из поиска');
  more.addEventListener('click', () => {
    if (!confirm('Скрыть это объявление из поиска?')) return;
    hidden.add(ad.id);
    save('zhykshop_hidden', [...hidden]);
    render();
  });

  card.append(open, fav);
  if (!ad.own) card.append(more);
  return card;
}

function render() {
  const list = getFiltered();
  grid.replaceChildren(...list.map(createCard));
  $('#resultsTitle').hidden = currentTab !== 'favorites';
  $('#emptyState').hidden = list.length > 0;
  $('#resultsTitle').textContent = `${state.onlyFav ? 'Избранное' : 'Объявления'}: ${list.length}`;
  $('#favCount').textContent = favorites.size;
  $('#favCount').hidden = favorites.size === 0;

  $('#myGrid').replaceChildren(...userAds.map(createCard));
  $('#noMyAds').hidden = userAds.length > 0;
  if (currentTab === 'profile') renderProfileMore();
}

// ---------- Действия ----------
function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  save('zhykshop_favs', [...favorites]);
  render();
}

function openAd(ad) {
  openedId = ad.id;
  fillPhoto($('#viewPhoto'), ad);
  $('#viewPrice').textContent = formatPrice(ad.price);
  $('#viewTitle').textContent = ad.title;
  $('#viewMeta').textContent =
    `${CATEGORIES[ad.category]?.name ?? ''} · ${ad.city} · ${formatDate(ad.created)}`;
  $('#viewDesc').textContent = ad.description || 'Без описания';
  $('#phoneBtn').textContent = 'Показать телефон';
  $('#phoneBtn').onclick = () => { $('#phoneBtn').textContent = ad.phone; };
  $('#deleteBtn').hidden = !ad.own;
  $('#writeBtn').hidden = ad.own;
  $('#writeBtn').onclick = () => {
    viewModal.close();
    openChat(ad.id, ad.title);
  };
  viewModal.showModal();
}

// Уменьшаем фото, чтобы оно поместилось в localStorage
function resizeImage(file, maxSize = 800) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Не удалось прочитать фото'));
    };
    img.src = url;
  });
}

addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(addForm);
  const text = (name) => String(data.get(name)).trim();

  if (!text('title') || !text('city')) {
    alert('Заполните название и город');
    return;
  }

  const button = addForm.querySelector('[type="submit"]');
  button.disabled = true;

  try {
    const file = data.get('photo');
    const ad = {
      id: 'u' + Date.now(),
      title: text('title'),
      category: text('category'),
      price: Number(data.get('price')),
      city: text('city'),
      phone: text('phone'),
      description: text('description'),
      photo: file && file.size ? await resizeImage(file) : '',
      created: Date.now(),
      own: true,
    };

    if (!save('zhykshop_ads', [ad, ...userAds])) {
      alert('Не удалось сохранить: в браузере нет места. Попробуйте без фото.');
      return;
    }
    userAds = [ad, ...userAds];
    addForm.reset();
    addModal.close();
    resetFilters();
    showTab('search'); // чтобы новое объявление было видно
  } catch (error) {
    alert(error.message);
  } finally {
    button.disabled = false;
  }
});

$('#deleteBtn').addEventListener('click', () => {
  if (!confirm('Удалить объявление?')) return;
  userAds = userAds.filter((ad) => ad.id !== openedId);
  favorites.delete(openedId);
  save('zhykshop_ads', userAds);
  save('zhykshop_favs', [...favorites]);
  viewModal.close();
  renderCities();
  render();
});

// ---------- Фильтры ----------
function resetFilters() {
  Object.assign(state, { query: '', category: '', city: '', from: null, to: null, sort: 'new' });
  $('#searchInput').value = '';
  $('#priceFrom').value = '';
  $('#priceTo').value = '';
  $('#sortSelect').value = 'new';
  renderCategories();
  renderCities();
  render();
}

const toNumber = (value) => (value === '' ? null : Number(value));

$('#searchForm').addEventListener('submit', (e) => e.preventDefault());
$('#searchInput').addEventListener('input', (e) => {
  state.query = e.target.value.trim();
  if (currentTab !== 'search' && currentTab !== 'favorites') showTab('search');
  else render();
});
$('#cityFilter').addEventListener('change', (e) => { state.city = e.target.value; render(); });
$('#priceFrom').addEventListener('input', (e) => { state.from = toNumber(e.target.value); render(); });
$('#priceTo').addEventListener('input', (e) => { state.to = toNumber(e.target.value); render(); });
$('#sortSelect').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
$('#resetBtn').addEventListener('click', () => {
  hidden.clear();
  save('zhykshop_hidden', []);
  resetFilters();
});
$('#logo').addEventListener('click', (e) => {
  e.preventDefault();
  resetFilters();
  showTab('search');
});

// ---------- Модальные окна ----------
document.querySelectorAll('[data-close]').forEach((button) =>
  button.addEventListener('click', () => button.closest('dialog').close())
);

// ---------- Нижняя навигация ----------
function showTab(tab) {
  currentTab = tab;
  state.onlyFav = tab === 'favorites';
  $('#catalogView').hidden = tab !== 'search' && tab !== 'favorites';
  $('.header').hidden = tab === 'messages' || tab === 'profile';
  $('#categories').hidden = tab !== 'search';
  $('#promo').hidden = tab !== 'search';
  $('#messagesView').hidden = tab !== 'messages';
  $('#profileView').hidden = tab !== 'profile';

  document.querySelectorAll('[data-tab]').forEach((button) => {
    const active = button.dataset.tab === tab;
    button.classList.toggle('is-active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });

  if (tab === 'messages') renderChats();
  render();
  window.scrollTo(0, 0);
}

$('#filtersBtn').addEventListener('click', () => {
  const panel = $('#filtersPanel');
  panel.hidden = !panel.hidden;
  $('#filtersBtn').setAttribute('aria-expanded', String(!panel.hidden));
  if (!panel.hidden) panel.scrollIntoView({ block: 'nearest' });
});
$('#cameraBtn').addEventListener('click', () => alert('Поиск по фото пока не работает: для него нужен сервер.'));
$('#promoBtn').addEventListener('click', () => openAddForm());

function openAddForm() {
  const { city, phone } = addForm.elements;
  if (!city.value) city.value = profile.city ?? '';
  if (!phone.value) phone.value = profile.phone ?? '';
  addModal.showModal();
}

document.querySelectorAll('[data-tab]').forEach((button) =>
  button.addEventListener('click', () => {
    const { tab } = button.dataset;
    if (tab === 'add') return openAddForm();
    if (tab === 'favorites') resetFilters(); // показываем всё избранное
    showTab(tab);
  })
);

// ---------- Сообщения ----------
function renderChats() {
  $('#noChats').hidden = chats.length > 0;
  $('#chatList').replaceChildren(...chats.map((chat) => {
    const item = el('button');
    item.type = 'button';
    item.append(el('strong', '', chat.title), el('span', '', chat.messages.at(-1).text));
    item.addEventListener('click', () => openChat(chat.adId, chat.title));
    return item;
  }));
}

function renderMessages() {
  const chat = chats.find((c) => c.adId === openedChat.adId);
  const box = $('#chatMessages');
  box.replaceChildren(...(chat?.messages ?? []).map((m) => el('p', '', m.text)));
  box.scrollTop = box.scrollHeight;
}

function openChat(adId, title) {
  openedChat = { adId, title };
  $('#chatTitle').textContent = title;
  $('#chatForm').reset();
  $('#chatModal').showModal();
  renderMessages();
}

$('#chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = e.target.elements.text;
  const text = input.value.trim();
  if (!text) return;

  const chat = chats.find((c) => c.adId === openedChat.adId) ?? { ...openedChat, messages: [] };
  chat.messages.push({ text, time: Date.now() });
  chats = [chat, ...chats.filter((c) => c !== chat)];
  save('zhykshop_chats', chats);
  input.value = '';
  renderMessages();
  renderChats();
});

// ---------- Профиль ----------
for (const key of ['name', 'city', 'address', 'email', 'phone']) {
  $('#profileForm').elements[key].value = profile[key] ?? '';
}

$('#profileForm').addEventListener('submit', (e) => {
  e.preventDefault();
  profile = Object.fromEntries(new FormData(e.target));
  const saved = save('zhykshop_profile', [profile]);
  showName();
  renderProfileMore();
  $('#saveProfileBtn').textContent = saved ? 'Сохранено ✓' : 'Не удалось сохранить';
});

$('#profileForm').addEventListener('input', () => {
  $('#saveProfileBtn').textContent = 'Сохранить';
});

const showName = () => { $('#profileName').textContent = profile.name?.trim() || 'zhykov'; };
showName();

const openSettings = () => $('#settingsModal').showModal();
$('#settingsBtn').addEventListener('click', openSettings);
$('#nameBtn').addEventListener('click', openSettings);
$('#storyBtn').addEventListener('click', () => openAddForm());
$('#bellBtn').addEventListener('click', () => alert('Уведомлений пока нет.'));
$('#prizeBtn').addEventListener('click', () => alert('Розыгрыши скоро появятся.'));
$('#topUpBtn').addEventListener('click', () => alert('Пополнение пока не работает: нужен сервер и платёжный сервис.'));
$('#yearBtn').addEventListener('click', () =>
  alert(`Ваши объявления: ${userAds.length}\nВ избранном: ${favorites.size}\nПереписок: ${chats.length}`)
);
$('#shareBtn').addEventListener('click', async () => {
  try {
    if (navigator.share) await navigator.share({ title: 'ZhykShop', url: location.href });
    else {
      await navigator.clipboard.writeText(location.href);
      alert('Ссылка скопирована');
    }
  } catch (error) {
    if (error.name !== 'AbortError') alert('Не удалось поделиться ссылкой');
  }
});

// ---------- Разделы профиля ----------
const ICONS = {
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  copy: 'M5 8h10v13H5zM9 8V3h10v13h-4',
  percent: 'M6 18L18 6M7 5a2 2 0 1 0 .01 0M17 15a2 2 0 1 0 .01 0',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  truck: 'M2 6h12v11H2zM14 10h4l3 3v4h-7M6 19.5h.01M17 19.5h.01',
  case: 'M3 8h18v12H3zM9 8V4h6v4M3 13h18',
  ruble: 'M12 3a9 9 0 1 0 .01 0M10 17V7h3a2.5 2.5 0 0 1 0 5H8.500M8.500 14.500h5',
  user: 'M12 4a4 4 0 1 0 .01 0M5 21v-3c0-2 2-4 4-4h6c2 0 4 2 4 4v3z',
  doc: 'M5 3h14v18H5zM9 8h6M9 12h6',
  chat: 'M12 4c5 0 9 3 9 7.500S17 19 12 19l-6 2 1-4c-2.500-1.500-4-3.500-4-5.500C3 7 7 4 12 4z',
  heart: 'M12 20S4 15 4 9.500A4 4 0 0 1 12 7a4 4 0 0 1 8 2.500C20 15 12 20 12 20z',
  phone: 'M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c-1 4-9 2-13-3S2 4 5 3z',
  like: 'M4 11h4v10H4zM8 11l4-8c3 0 3 3 2 6h6l-2 12H8',
  star: 'M12 3l2.500 6 6.500.500-5 4.500 1.500 7-5.500-4-5.500 4 1.500-7-5-4.500 6.500-.500z',
  help: 'M12 3a9 9 0 1 0 .01 0M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-1 .500-1 1-1 2M12 17h.01',
  book: 'M3 5h6l3 2 3-2h6v13h-6l-3 2-3-2H3zM12 7v13',
  edit: 'M4 20l1-5L16 4l4 4L9 19zM13 20h7',
  shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  device: 'M7 3h10v18H7zM11 6h2',
  company: 'M4 21V8l7-5v18zM11 9l9 4v8H4M7 11h1M7 15h1',
  exit: 'M10 4h9v16h-9M3 12h12M11 8l4 4-4 4',
  garage: 'M3 9l9-6 9 6M6 20v-6l2-4h8l2 4v6M6 16h12',
  car: 'M4 19v-7l3-6h10l3 6v7M4 12h16M7 15.500h2M15 15.500h2',
  people: 'M9 4a3.500 3.500 0 1 0 .01 0M3 20c0-8 12-8 12 0zM16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6h-3',
};

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const picture = document.createElementNS(ns, 'svg');
  picture.setAttribute('viewBox', '0 0 24 24');
  picture.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name]);
  picture.append(path);
  return picture;
}

function showInfo(title, text) {
  $('#infoTitle').textContent = title;
  $('#infoText').textContent = text;
  $('#infoModal').showModal();
}

const soon = (title) => () => showInfo(title, 'Этот раздел скоро появится.');
const needServer = (title) => () => showInfo(title, 'Для этой функции нужен сервер. Пока она не работает.');

function openCategory(category) {
  resetFilters();
  state.category = category;
  renderCategories();
  showTab('search');
}

function group(...items) {
  const list = el('div', 'menu');
  list.append(...items.map(([iconName, text, action, isNew]) => {
    const row = el('button', 'menu__row');
    row.type = 'button';
    if (iconName) row.append(icon(iconName));
    row.append(el('span', '', text));
    if (isNew) row.append(el('em', 'tag', 'Новое'));
    row.addEventListener('click', action ?? soon(text));
    return row;
  }));
  return list;
}

function promoCard(title, text, art, action) {
  const card = el('button', 'menu__card');
  card.type = 'button';
  const body = el('span');
  body.append(el('strong', '', title), el('span', 'box__sub', text));
  card.append(body, el('span', 'menu__art', art));
  card.addEventListener('click', action);
  return card;
}

function interesting() {
  const list = el('div', 'menu');
  list.append(...DEMO_ADS.filter((ad) => !hidden.has(ad.id)).slice(0, 3).map((ad) => {
    const row = el('button', 'menu__ad');
    row.type = 'button';
    const photo = el('span', 'menu__photo');
    fillPhoto(photo, ad);
    const body = el('span', 'menu__text');
    body.append(el('span', 'menu__title', ad.title), el('strong', '', formatPrice(ad.price)), el('span', '', `📍 ${ad.city}`));
    row.append(photo, body);
    row.addEventListener('click', () => openAd(ad));
    return row;
  }));
  return list;
}

function addressCard() {
  const card = el('div', 'menu__address');
  const close = el('button', 'menu__close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', 'Скрыть');
  close.addEventListener('click', () => {
    save('zhykshop_noaddr', [true]);
    card.remove();
  });
  const add = el('button', 'btn menu__white', 'Указать');
  add.type = 'button';
  add.addEventListener('click', openSettings);
  card.append(close, el('strong', '', 'Укажите адрес 🏡'), el('p', '', 'Чтобы видеть быстрые и выгодные варианты доставки'), add);
  return card;
}

function services() {
  const list = el('div', 'services');
  const items = [
    ['garage', 'Гараж', () => openCategory('transport')],
    ['car', 'ZhykShop Аукцион'],
    ['box', 'Пункты выдачи'],
    ['people', 'ZhykShop Соседи'],
  ];
  list.append(...items.map(([iconName, text, action]) => {
    const item = el('button');
    item.type = 'button';
    const square = el('span');
    square.append(icon(iconName));
    item.append(square, el('span', '', text));
    item.addEventListener('click', action ?? soon(text));
    return item;
  }));
  return list;
}

function renderProfileMore() {
  const title = (text) => el('h2', '', text);
  const hideAddress = profile.address || load('zhykshop_noaddr', []).length;
  const showMyAds = () => $('#myAdsTitle').scrollIntoView({ behavior: 'smooth', block: 'center' });

  const parts = [
    title('Заказы и брони'),
    group(['box', 'Заказы', () => showInfo('Заказы', 'Заказов пока нет.')]),
    promoCard('Авиабилеты', 'Найдите рейс по России и миру', '🎫', soon('Авиабилеты')),

    title('Может быть интересно'),
    interesting(),

    title('Инструменты'),
    group(
      ['copy', 'Управлять объявлениями', showMyAds],
      ['percent', 'Спецпредложения'],
      ['mail', 'Рассылки'],
      ['truck', 'ZhykShop Доставка'],
      ['case', 'Портфолио', null, true],
      ['ruble', 'Счётчик продаж', () => showInfo('Счётчик продаж', 'Продаж пока нет.')],
    ),
    promoCard('Приглашайте друзей', 'Поделитесь ссылкой на ZhykShop', '🙋', () => $('#shareBtn').click()),

    title('Сервисы'),
    services(),

    title('Работа и подработка'),
    group(
      ['user', 'Профиль соискателя', openSettings],
      ['doc', 'Создать резюме', () => { addForm.elements.category.value = 'work'; openAddForm(); }],
      ['chat', 'Отклики', () => showTab('messages')],
      ['ruble', 'Подработка', () => openCategory('work')],
    ),

    title('Отзывы'),
    group(
      [null, 'Оставленные · 0 отзывов', () => showInfo('Отзывы', 'Вы пока не оставляли отзывов.')],
      [null, 'Ждут оценки · 0 пользователей', () => showInfo('Отзывы', 'Пока некого оценивать.')],
    ),

    title('Благотворительность'),
    group([null, '#яПомогаю'], ['heart', 'Добрые подписки']),

    title('Ваши данные'),
    group(
      ['phone', 'Номера и звонки', openSettings],
      ['mail', 'Электронная почта', openSettings],
      ['like', 'Соцсети'],
    ),
    hideAddress ? '' : addressCard(),

    title('ZhykShop Pro'),
    group(['star', 'Работайте как профи']),

    title('Если есть вопросы'),
    group(
      ['help', 'Помощь', () => showInfo('Помощь', 'Подать объявление: кнопка «Объявления» внизу.\nУдалить своё: откройте его и нажмите «Удалить».\nВернуть скрытые: фильтры → «Сбросить».')],
      ['book', 'Образовательный центр'],
    ),

    title('Дополнительно'),
    group(
      ['edit', 'Управление профилем', openSettings],
      ['book', 'ZhykShop ID', needServer('ZhykShop ID'), true],
      ['shield', 'Пароль', needServer('Пароль')],
      ['lock', 'Безопасный вход', needServer('Безопасный вход')],
      ['device', 'Устройства', needServer('Устройства')],
      ['company', 'Моя компания', null, true],
      ['exit', 'Выйти из профиля', logout],
    ),

    title('Что нового в ленте'),
    promoCard('Обновили ZhykShop', 'Новый поиск, профиль и нижняя панель', '✨', () => openCategory('')),
  ];
  $('#profileMore').replaceChildren(...parts);
}

function logout() {
  if (!confirm('Выйти из профиля? Имя и контакты будут удалены из этого браузера.')) return;
  profile = {};
  save('zhykshop_profile', [profile]);
  $('#profileForm').reset();
  // reset() возвращает значения по умолчанию, они пустые
  showName();
  renderProfileMore();
  window.scrollTo(0, 0);
}

// ---------- Старт ----------
addForm.elements.category.replaceChildren(
  ...Object.entries(CATEGORIES).map(([key, c]) => new Option(c.name, key))
);
resetFilters();
showTab('search');