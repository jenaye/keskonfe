import { safeUrl, safeTel, formatPhone, str, isValidCoord, safeColor } from './sanitize.js';
import {
  DAY_KEYS,
  DAY_LABELS_FR,
  DAY_SHORT_FR,
  dayKeyFromDate,
  formatDay,
  isOpenAt,
  openStatusAt,
  isByAppointment,
  matchesDays,
  rangesForDay,
  bookingSlotsForDay,
  isReservationDay,
} from './hours.js';

const DOM = {};
const STATE = {
  places: [],
  categories: [],
  ageRanges: [],
  priceRanges: [],
  categoriesById: {},
  filters: {
    search: '',
    ages: new Set(),
    categories: new Set(),
    prices: new Set(),
    days: new Set(),
    openNow: false,
    temporary: false,
    noReservation: false,
  },
  map: null,
  cluster: null,
  markers: new Map(), // placeId -> marker
  defaultView: { center: [50.6292, 3.0573], zoom: 11 }, // Lille
  highlightedId: null,
};

const THEME_KEY = 'keskonfe:theme';

// ---------- Boot ----------
init().catch((err) => {
  console.error(err);
  alert('Erreur au chargement : ' + err.message);
});

async function init() {
  cacheDom();
  initThemeToggle();
  await loadData();
  initMap();
  renderFilters();
  renderMarkers();
  bindEvents();
  updateResultsCount();
}

function cacheDom() {
  DOM.search = document.getElementById('search');
  DOM.ages = document.getElementById('filter-ages');
  DOM.categories = document.getElementById('filter-categories');
  DOM.prices = document.getElementById('filter-prices');
  DOM.days = document.getElementById('filter-days');
  DOM.openNow = document.getElementById('filter-open-now');
  DOM.temp = document.getElementById('filter-temporary');
  DOM.noRes = document.getElementById('filter-no-reservation');
  DOM.reset = document.getElementById('reset-filters');
  DOM.count = document.getElementById('results-count');
  DOM.burger = document.getElementById('burger');
  DOM.sidebarClose = document.getElementById('sidebar-close');
  DOM.sidebar = document.getElementById('sidebar');
  DOM.themeToggle = document.getElementById('theme-toggle');
  DOM.themeIcon = DOM.themeToggle?.querySelector('.theme-icon') ?? null;
  DOM.list = document.getElementById('places-list');
}

async function loadData() {
  const [placesRes, catsRes] = await Promise.all([
    fetch('./data/places.json', { cache: 'no-cache' }),
    fetch('./data/categories.json', { cache: 'no-cache' }),
  ]);
  if (!placesRes.ok) throw new Error('places.json introuvable');
  if (!catsRes.ok) throw new Error('categories.json introuvable');
  const placesJson = await placesRes.json();
  const catsJson = await catsRes.json();
  STATE.places = Array.isArray(placesJson.places) ? placesJson.places : [];
  STATE.categories = Array.isArray(catsJson.categories) ? catsJson.categories : [];
  STATE.ageRanges = Array.isArray(catsJson.ageRanges) ? catsJson.ageRanges : [];
  STATE.priceRanges = Array.isArray(catsJson.priceRanges) ? catsJson.priceRanges : [];
  STATE.categoriesById = Object.fromEntries(STATE.categories.map((c) => [c.id, c]));
}

// ---------- Map ----------
function initMap() {
  STATE.map = L.map('map', { zoomControl: true }).setView(
    STATE.defaultView.center,
    STATE.defaultView.zoom
  );

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(STATE.map);

  STATE.cluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 50 });
  STATE.map.addLayer(STATE.cluster);
}

function buildMarkerIcon(category) {
  const cat = STATE.categoriesById[category];
  const color = safeColor(cat?.color);
  const icon = str(cat?.icon, 4) || '📍';
  const html = `
    <div class="pin">
      <div class="pin-body" style="background:${color}">
        <span>${escapeHtml(icon)}</span>
      </div>
    </div>`;
  return L.divIcon({
    html,
    className: '',
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    popupAnchor: [0, -38],
  });
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function primaryCategory(place) {
  if (!Array.isArray(place.activities) || place.activities.length === 0) return null;
  return place.activities[0].category;
}

// ---------- Filters UI ----------
function renderFilters() {
  // Ages
  DOM.ages.innerHTML = '';
  for (const range of STATE.ageRanges) {
    const chip = createChip(range.label, () => toggle(STATE.filters.ages, range.id, chip));
    DOM.ages.appendChild(chip);
  }
  // Categories
  DOM.categories.innerHTML = '';
  for (const cat of STATE.categories) {
    const chip = createChip(
      cat.label,
      () => toggle(STATE.filters.categories, cat.id, chip),
      safeColor(cat.color)
    );
    DOM.categories.appendChild(chip);
  }
  // Prices
  DOM.prices.innerHTML = '';
  for (const p of STATE.priceRanges) {
    const chip = createChip(p.label, () => toggle(STATE.filters.prices, p.id, chip));
    DOM.prices.appendChild(chip);
  }
  // Days
  DOM.days.innerHTML = '';
  for (const key of DAY_KEYS) {
    const chip = createChip(
      DAY_SHORT_FR[key],
      () => toggle(STATE.filters.days, key, chip)
    );
    DOM.days.appendChild(chip);
  }
}

function createChip(label, onClick, color) {
  const el = document.createElement('span');
  el.className = 'chip';
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  if (color) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = color;
    el.appendChild(dot);
  }
  const txt = document.createElement('span');
  txt.textContent = label; // XSS-safe
  el.appendChild(txt);
  const handler = () => {
    onClick();
    // Filter chips should re-render but NOT change the map view, otherwise
    // every click would jerk the camera around.
    renderMarkers({ adjustView: false });
    updateResultsCount();
  };
  el.addEventListener('click', handler);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); }
  });
  return el;
}

function toggle(set, value, chipEl) {
  if (set.has(value)) {
    set.delete(value);
    chipEl.classList.remove('is-active');
  } else {
    set.add(value);
    chipEl.classList.add('is-active');
  }
}

// ---------- Events ----------
function bindEvents() {
  const onSearch = debounce((value) => {
    STATE.filters.search = value.trim().toLowerCase();
    renderMarkers({ adjustView: true });
    updateResultsCount();
  }, 220);
  DOM.search.addEventListener('input', (e) => onSearch(e.target.value));

  DOM.temp.addEventListener('change', (e) => {
    STATE.filters.temporary = e.target.checked;
    renderMarkers({ adjustView: false });
    updateResultsCount();
  });
  DOM.noRes.addEventListener('change', (e) => {
    STATE.filters.noReservation = e.target.checked;
    renderMarkers({ adjustView: false });
    updateResultsCount();
  });
  DOM.openNow.addEventListener('change', (e) => {
    STATE.filters.openNow = e.target.checked;
    renderMarkers({ adjustView: false });
    updateResultsCount();
  });
  DOM.reset.addEventListener('click', resetFilters);
  if (DOM.burger) {
    DOM.burger.addEventListener('click', () => {
      DOM.sidebar.classList.toggle('is-open');
      const open = DOM.sidebar.classList.contains('is-open');
      DOM.burger.setAttribute('aria-expanded', String(open));
    });
  }
  if (DOM.sidebarClose) {
    DOM.sidebarClose.addEventListener('click', () => {
      DOM.sidebar.classList.remove('is-open');
      DOM.burger?.setAttribute('aria-expanded', 'false');
    });
  }
  if (DOM.themeToggle) {
    DOM.themeToggle.addEventListener('click', toggleTheme);
  }
}

function debounce(fn, delay) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
}

function resetFilters() {
  STATE.filters.search = '';
  STATE.filters.ages.clear();
  STATE.filters.categories.clear();
  STATE.filters.prices.clear();
  STATE.filters.days.clear();
  STATE.filters.openNow = false;
  STATE.filters.temporary = false;
  STATE.filters.noReservation = false;
  DOM.search.value = '';
  DOM.openNow.checked = false;
  DOM.temp.checked = false;
  DOM.noRes.checked = false;
  document.querySelectorAll('.chip.is-active').forEach((c) => c.classList.remove('is-active'));
  renderMarkers({ adjustView: true });
  updateResultsCount();
}

// ---------- Theme ----------
function initThemeToggle() {
  // theme-init.js already applied data-theme before paint. Just sync the icon.
  updateThemeIcon();
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch (_) { /* storage disabled, ignore */ }
  updateThemeIcon();
}

function updateThemeIcon() {
  if (!DOM.themeIcon) return;
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  DOM.themeIcon.textContent = isDark ? '☀️' : '🌙';
  DOM.themeToggle?.setAttribute(
    'aria-label',
    isDark ? 'Passer au thème clair' : 'Passer au thème sombre'
  );
}

// ---------- Filtering ----------
function matchesSearch(place, q) {
  if (!q) return true;
  const hay = [place.name, place.description, place.address]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
}

function activityMatchesAge(activity, selectedAges) {
  if (selectedAges.size === 0) return true;
  for (const id of selectedAges) {
    const range = STATE.ageRanges.find((r) => r.id === id);
    if (!range) continue;
    // overlap check
    if (activity.ageMin <= range.max && activity.ageMax >= range.min) return true;
  }
  return false;
}

function activityMatchesPrice(activity, selectedPrices) {
  if (selectedPrices.size === 0) return true;
  const price = typeof activity.price === 'number' ? activity.price : 0;
  for (const id of selectedPrices) {
    const range = STATE.priceRanges.find((r) => r.id === id);
    if (!range) continue;
    if (price >= range.min && price <= range.max) return true;
  }
  return false;
}

function placeMatchesFilters(place) {
  const f = STATE.filters;
  if (!matchesSearch(place, f.search)) return false;
  if (f.temporary && !place.temporary) return false;
  if (f.noReservation && place.reservation === true) return false;
  if (!matchesDays(place, f.days)) return false;
  if (f.openNow && !isOpenAt(place, new Date())) return false;
  if (!Array.isArray(place.activities) || place.activities.length === 0) return false;
  // At least one activity must satisfy all active filters
  return place.activities.some((a) => {
    if (f.categories.size > 0 && !f.categories.has(a.category)) return false;
    if (!activityMatchesAge(a, f.ages)) return false;
    if (!activityMatchesPrice(a, f.prices)) return false;
    return true;
  });
}

// ---------- Rendering markers ----------
function renderMarkers(opts = {}) {
  STATE.cluster.clearLayers();
  STATE.markers.clear();

  const matched = [];
  for (const place of STATE.places) {
    if (!isValidCoord(place.lat, place.lng)) continue;
    if (!placeMatchesFilters(place)) continue;
    const marker = L.marker([place.lat, place.lng], {
      icon: buildMarkerIcon(primaryCategory(place)),
      title: str(place.name, 100),
    });
    marker.bindPopup(() => buildPopup(place), { minWidth: 280, maxWidth: 300 });
    marker.placeId = place.id;
    marker.placeRef = place;
    STATE.cluster.addLayer(marker);
    STATE.markers.set(place.id, marker);
    matched.push({ place, marker });
  }

  renderList(matched);

  if (opts.adjustView !== false) {
    applyViewAfterRender(matched);
  }
}

/** Decide where to center/zoom the map based on current search state. */
function applyViewAfterRender(matched) {
  const hasSearch = STATE.filters.search.length > 0;

  // Clear previous highlight
  if (STATE.highlightedId) {
    const prev = STATE.markers.get(STATE.highlightedId);
    if (prev) {
      const el = prev.getElement();
      if (el) el.querySelector('.pin')?.classList.remove('is-highlight');
    }
    STATE.highlightedId = null;
  }

  if (!hasSearch) {
    // No search: return to the default view smoothly.
    STATE.map.flyTo(STATE.defaultView.center, STATE.defaultView.zoom, { duration: 0.6 });
    return;
  }

  if (matched.length === 0) return;

  if (matched.length === 1) {
    const { place, marker } = matched[0];
    STATE.map.flyTo([place.lat, place.lng], 15, { duration: 0.6 });
    // Open popup & highlight once the fly animation ends
    STATE.map.once('moveend', () => {
      STATE.cluster.zoomToShowLayer(marker, () => {
        marker.openPopup();
        const el = marker.getElement();
        if (el) el.querySelector('.pin')?.classList.add('is-highlight');
        STATE.highlightedId = place.id;
      });
    });
    return;
  }

  // Many matches: fit bounds around all of them
  const bounds = L.latLngBounds(matched.map((m) => [m.place.lat, m.place.lng]));
  STATE.map.flyToBounds(bounds, { padding: [60, 60], maxZoom: 14, duration: 0.6 });
}

function updateResultsCount() {
  DOM.count.textContent = String(STATE.markers.size);
}

// ---------- Places list (sidebar) ----------
function renderList(matched) {
  if (!DOM.list) return;
  DOM.list.innerHTML = '';

  if (matched.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'place-card-empty';
    empty.textContent = 'Aucun lieu ne correspond à ces filtres.';
    DOM.list.appendChild(empty);
    return;
  }

  // Sort alphabetically for stable UX
  const sorted = matched.slice().sort((a, b) =>
    (a.place.name || '').localeCompare(b.place.name || '', 'fr', { sensitivity: 'base' })
  );

  for (const { place, marker } of sorted) {
    const card = buildPlaceCard(place, marker);
    DOM.list.appendChild(card);
  }
}

function buildPlaceCard(place, marker) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'place-card';
  card.setAttribute('role', 'listitem');
  card.dataset.placeId = place.id;

  // Color dot based on primary category
  const primaryCat = STATE.categoriesById[primaryCategory(place)];
  const dot = document.createElement('span');
  dot.className = 'place-card-dot';
  dot.style.background = safeColor(primaryCat?.color, '#9ca3af');
  card.appendChild(dot);

  const body = document.createElement('div');
  body.className = 'place-card-body';
  card.appendChild(body);

  const name = document.createElement('div');
  name.className = 'place-card-name';
  name.textContent = str(place.name, 80) || 'Sans nom';
  body.appendChild(name);

  // Meta line: city (extracted from address) + lowest price
  const meta = document.createElement('div');
  meta.className = 'place-card-meta';
  meta.textContent = buildCardMeta(place);
  body.appendChild(meta);

  // Category chips (unique)
  const cats = uniqueCategories(place);
  if (cats.length > 0) {
    const tags = document.createElement('div');
    tags.className = 'place-card-tags';
    for (const catId of cats) {
      const cat = STATE.categoriesById[catId];
      if (!cat) continue;
      const tag = document.createElement('span');
      tag.className = 'place-card-tag';
      tag.style.background = safeColor(cat.color, '#9ca3af');
      tag.textContent = `${cat.icon || ''} ${cat.label}`.trim();
      tags.appendChild(tag);
    }
    body.appendChild(tags);
  }

  // Hover: highlight the pin on the map
  card.addEventListener('mouseenter', () => setMarkerHighlight(marker, true));
  card.addEventListener('mouseleave', () => setMarkerHighlight(marker, false));
  card.addEventListener('focus', () => setMarkerHighlight(marker, true));
  card.addEventListener('blur', () => setMarkerHighlight(marker, false));

  // Click: zoom + open popup
  card.addEventListener('click', () => focusMarker(marker, place));

  return card;
}

function buildCardMeta(place) {
  const parts = [];
  // Try to extract postal code + city
  if (place.address) {
    const match = /\b(\d{5})\s+([^,]+)$/.exec(place.address.trim());
    if (match) parts.push(match[2].trim());
  }
  if (Array.isArray(place.activities) && place.activities.length > 0) {
    const prices = place.activities
      .map((a) => (typeof a.price === 'number' ? a.price : null))
      .filter((p) => p !== null);
    if (prices.length > 0) {
      const min = Math.min(...prices);
      parts.push(min === 0 ? 'Gratuit' : `à partir de ${min}€`);
    }
  }
  if (place.temporary) parts.push('⏱️ Temporaire');
  return parts.join(' · ');
}

function uniqueCategories(place) {
  if (!Array.isArray(place.activities)) return [];
  const seen = new Set();
  const out = [];
  for (const a of place.activities) {
    if (!a.category || seen.has(a.category)) continue;
    seen.add(a.category);
    out.push(a.category);
  }
  return out;
}

/** Add/remove the highlight pulse on a marker (safe no-op if marker not visible). */
function setMarkerHighlight(marker, on) {
  if (!marker) return;
  const el = marker.getElement();
  if (!el) return; // marker clustered away, nothing to style
  const pin = el.querySelector('.pin');
  if (!pin) return;
  pin.classList.toggle('is-highlight', !!on);
}

/** Fly to a marker, de-cluster if needed, open popup. */
function focusMarker(marker, place) {
  if (!marker || !place) return;
  const latlng = [place.lat, place.lng];
  STATE.map.flyTo(latlng, Math.max(STATE.map.getZoom(), 15), { duration: 0.5 });
  STATE.map.once('moveend', () => {
    STATE.cluster.zoomToShowLayer(marker, () => {
      marker.openPopup();
      setMarkerHighlight(marker, true);
    });
  });
  // Close sidebar on mobile so the user sees the map
  if (window.matchMedia('(max-width: 1023px)').matches) {
    DOM.sidebar?.classList.remove('is-open');
    DOM.burger?.setAttribute('aria-expanded', 'false');
  }
}

// ---------- Popup (XSS-safe: textContent + validated URLs only) ----------
function buildPopup(place) {
  const root = document.createElement('div');
  root.className = 'popup';

  // Photo
  const photoUrl = Array.isArray(place.photos) ? place.photos.map(safeUrl).find(Boolean) : null;
  if (photoUrl) {
    const img = document.createElement('img');
    img.className = 'popup-photo';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.alt = str(place.name, 100);
    img.src = photoUrl;
    root.appendChild(img);
  }

  const body = document.createElement('div');
  body.className = 'popup-body';
  root.appendChild(body);

  // Title
  const h = document.createElement('h3');
  h.className = 'popup-title';
  h.textContent = str(place.name, 120) || 'Sans nom';
  body.appendChild(h);

  // Address
  if (place.address) {
    const addr = document.createElement('a');
    addr.className = 'popup-address';
    addr.href =
      'https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(str(place.address, 200));
    addr.target = '_blank';
    addr.rel = 'noopener noreferrer';
    addr.textContent = str(place.address, 200);
    body.appendChild(addr);
  }

  // Badges
  const badges = document.createElement('div');
  badges.className = 'popup-badges';
  if (place.temporary) {
    const b = document.createElement('span');
    b.className = 'badge is-temp';
    let txt = 'Temporaire';
    if (place.dateStart && place.dateEnd) {
      txt += ` · ${str(place.dateStart, 10)} → ${str(place.dateEnd, 10)}`;
    }
    b.textContent = txt;
    badges.appendChild(b);
  }
  if (place.reservation === true) {
    const b = document.createElement('span');
    b.className = 'badge is-info';
    b.textContent = 'Réservation requise';
    badges.appendChild(b);
  }
  // Open / Closed badge
  if (place.hours || place.bookingSlots || place.reservationDays) {
    const status = openStatusAt(place, new Date());
    const b = document.createElement('span');
    if (status === 'open') { b.className = 'badge is-open'; b.textContent = '🟢 Ouvert'; }
    else if (status === 'slots') { b.className = 'badge is-info'; b.textContent = '🎟️ Créneaux disponibles'; }
    else if (status === 'appointment') { b.className = 'badge is-info'; b.textContent = '📅 Sur réservation'; }
    else { b.className = 'badge is-closed'; b.textContent = '🔴 Fermé'; }
    badges.appendChild(b);
  }
  if (badges.childElementCount > 0) body.appendChild(badges);

  // Description
  if (place.description) {
    const p = document.createElement('p');
    p.className = 'popup-description';
    p.textContent = str(place.description, 400);
    body.appendChild(p);
  }

  // Activities
  if (Array.isArray(place.activities) && place.activities.length > 0) {
    const list = document.createElement('div');
    list.className = 'popup-activities';
    for (const a of place.activities) {
      const row = document.createElement('div');
      row.className = 'popup-activity';

      const tag = document.createElement('span');
      tag.className = 'popup-activity-tag';
      const cat = STATE.categoriesById[a.category];
      tag.style.background = safeColor(cat?.color, '#9ca3af');
      tag.textContent = `${cat?.icon || ''} ${cat?.label || a.category}`.trim();
      row.appendChild(tag);

      const meta = document.createElement('span');
      const ageTxt = `${a.ageMin ?? 0}-${a.ageMax ?? 99} ans`;
      const priceTxt =
        typeof a.price === 'number' && a.price > 0 ? `${a.price}€` : 'Gratuit';
      meta.textContent = `${ageTxt} · ${priceTxt}`;
      row.appendChild(meta);

      list.appendChild(row);

      if (a.priceNote) {
        const note = document.createElement('div');
        note.className = 'help has-text-grey';
        note.style.fontSize = '0.7rem';
        note.style.paddingLeft = '0.5rem';
        note.textContent = str(a.priceNote, 200);
        list.appendChild(note);
      }
    }
    body.appendChild(list);
  }

  // Hours (7 days) — also supports bookingSlots + reservationDays
  if (place.hours || place.bookingSlots || place.reservationDays) {
    const details = document.createElement('details');
    details.className = 'popup-hours';
    const summary = document.createElement('summary');
    const todayKey = dayKeyFromDate(new Date());
    summary.textContent = `🕒 Horaires · aujourd'hui : ${formatDay(place, todayKey)}`;
    details.appendChild(summary);

    const tbl = document.createElement('div');
    tbl.className = 'hours-grid';
    for (const key of DAY_KEYS) {
      const dayRow = document.createElement('div');
      dayRow.className = 'hours-row';
      if (key === todayKey) dayRow.classList.add('is-today');
      const lbl = document.createElement('span');
      lbl.className = 'hours-day';
      lbl.textContent = DAY_LABELS_FR[key];
      const val = document.createElement('span');
      val.className = 'hours-val';
      const txt = formatDay(place, key);
      val.textContent = txt;
      if (txt === 'Fermé') val.classList.add('is-closed');
      else if (txt === 'Sur réservation') val.classList.add('is-appointment');
      dayRow.appendChild(lbl);
      dayRow.appendChild(val);
      tbl.appendChild(dayRow);
    }
    details.appendChild(tbl);

    // Optional note for complex schedules
    if (typeof place.hoursNote === 'string' && place.hoursNote.trim()) {
      const note = document.createElement('div');
      note.className = 'hours-note';
      note.textContent = str(place.hoursNote, 300);
      details.appendChild(note);
    }

    body.appendChild(details);
  }

  // Actions
  const actions = document.createElement('div');
  actions.className = 'popup-actions';

  const site = safeUrl(place.website);
  if (site) {
    const a = document.createElement('a');
    a.href = site;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = '🌐 Site';
    actions.appendChild(a);
  }

  const tel = safeTel(place.phone);
  if (tel) {
    const a = document.createElement('a');
    a.href = tel;
    a.className = 'is-light';
    a.textContent = '📞 ' + formatPhone(place.phone);
    actions.appendChild(a);
  }

  if (place.social && typeof place.social === 'object') {
    const ig = safeUrl(place.social.instagram);
    if (ig) {
      const a = document.createElement('a');
      a.href = ig;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'is-light';
      a.textContent = '📷 Instagram';
      actions.appendChild(a);
    }
    const fb = safeUrl(place.social.facebook);
    if (fb) {
      const a = document.createElement('a');
      a.href = fb;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'is-light';
      a.textContent = '👥 Facebook';
      actions.appendChild(a);
    }
  }

  if (actions.childElementCount > 0) body.appendChild(actions);

  return root;
}
