'use strict';

const CATEGORIES = {
  transport: { name: 'Транспорт', icon: '🚗' },
  realty:    { name: 'Недвижимость', icon: '🏠' },
  tech:      { name: 'Электроника', icon: '📱' },
  home:      { name: 'Для дома', icon: '🛋️' },
  clothes:   { name: 'Одежда', icon: '👕' },
  hobby:     { name: 'Хобби', icon: '🎸' },
  pets:      { name: 'Животные', icon: '🐶' },
  services:  { name: 'Услуги', icon: '🛠️' },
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
  const items = [['', { name: 'Все', icon: '✨' }], ...Object.entries(CATEGORIES)];
  $('#categories').replaceChildren(...items.map(([key, category]) => {
    const chip = el('button', 'chip', `${category.icon} ${category.name}`);
    chip.type = 'button';
    chip.classList.toggle('is-active', state.category === key);
    chip.addEventListener('click', () => {
      state.category = key;
      renderCategories();
      render();
    });
    return chip;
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

  card.append(open, fav);
  return card;
}

function render() {
  const list = getFiltered();
  grid.replaceChildren(...list.map(createCard));
  $('#emptyState').hidden = list.length > 0;
  $('#resultsTitle').textContent = `${state.onlyFav ? 'Избранное' : 'Объявления'}: ${list.length}`;
  $('#favCount').textContent = favorites.size;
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
    resetFilters(); // чтобы новое объявление было видно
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
  Object.assign(state, { query: '', category: '', city: '', from: null, to: null, sort: 'new', onlyFav: false });
  $('#searchInput').value = '';
  $('#priceFrom').value = '';
  $('#priceTo').value = '';
  $('#sortSelect').value = 'new';
  $('#favToggle').setAttribute('aria-pressed', 'false');
  renderCategories();
  renderCities();
  render();
}

const toNumber = (value) => (value === '' ? null : Number(value));

$('#searchForm').addEventListener('submit', (e) => e.preventDefault());
$('#searchInput').addEventListener('input', (e) => { state.query = e.target.value.trim(); render(); });
$('#cityFilter').addEventListener('change', (e) => { state.city = e.target.value; render(); });
$('#priceFrom').addEventListener('input', (e) => { state.from = toNumber(e.target.value); render(); });
$('#priceTo').addEventListener('input', (e) => { state.to = toNumber(e.target.value); render(); });
$('#sortSelect').addEventListener('change', (e) => { state.sort = e.target.value; render(); });
$('#resetBtn').addEventListener('click', resetFilters);
$('#logo').addEventListener('click', (e) => { e.preventDefault(); resetFilters(); });
$('#favToggle').addEventListener('click', (e) => {
  state.onlyFav = !state.onlyFav;
  e.currentTarget.setAttribute('aria-pressed', String(state.onlyFav));
  render();
});

// ---------- Модальные окна ----------
$('#addBtn').addEventListener('click', () => addModal.showModal());
document.querySelectorAll('[data-close]').forEach((button) =>
  button.addEventListener('click', () => button.closest('dialog').close())
);

// ---------- Старт ----------
addForm.elements.category.replaceChildren(
  ...Object.entries(CATEGORIES).map(([key, c]) => new Option(c.name, key))
);
resetFilters();