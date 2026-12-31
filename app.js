'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'film-lut-lab.language';
const PRESETS_KEY = 'film-lut-lab.presets';

const languageSelect = el('language');
const helpDialog = el('helpDialog');
const exportDialog = el('exportDialog');
const toast = el('toast');
const toastText = el('toastText');
const toastUndo = el('toastUndo');

let toastTimer = 0;
let toastUndoAction = null;
let currentLang = 'en';
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

function showToast(message, durationMs = 1900, undoFn = null) {
  if (!toast || !toastText) return;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  toastUndoAction = typeof undoFn === 'function' ? undoFn : null;
  if (toastUndo) toastUndo.hidden = !toastUndoAction;
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    toastUndoAction = null;
    if (toastUndo) toastUndo.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

if (toastUndo) {
  toastUndo.addEventListener('click', () => {
    const fn = toastUndoAction;
    toastUndoAction = null;
    toastUndo.hidden = true;
    clearTimeout(toastTimer);
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
    if (fn) fn();
  });
}

// Global error escape hatch (prevents silent white screen)
function showErrorBanner() {
  const banner = el('errorBanner');
  if (banner) banner.hidden = false;
}
window.addEventListener('error', showErrorBanner);
window.addEventListener('unhandledrejection', showErrorBanner);
el('reloadBtn')?.addEventListener('click', () => {
  const banner = el('errorBanner');
  if (banner) banner.hidden = true;
  if (typeof location.assign === 'function') location.assign(location.href);
});

// Version display (RELEASE is always 'v001', Beta suffix rendered cleanly beside it)
el('version').textContent = RELEASE;

// Language selector (18 locales in messages; Beta app copy fully localized in en & zh-TW)
languageSelect.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  languageSelect.add(new Option(text.name, code));
}

function t(key) {
  return getAppText(currentLang, key);
}

// Safe DOM bold formatting for R034 sectioned quick guide
function setGuideParagraph(node, text, boldTerms) {
  if (!node) return;
  node.replaceChildren();
  const terms = boldTerms.filter(Boolean).sort((a, b) => b.length - a.length);
  if (!terms.length) {
    node.textContent = text;
    return;
  }
  const escaped = terms.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp('(' + escaped.join('|') + ')', 'g');
  const parts = text.split(re);
  for (const part of parts) {
    if (!part) continue;
    if (terms.includes(part)) {
      const strong = document.createElement('strong');
      strong.textContent = part;
      node.append(strong);
    } else {
      node.append(document.createTextNode(part));
    }
  }
}

// State
const isTouchDevice = () => matchMedia('(pointer: coarse)').matches;
let grade = clampGrade({ ...DEFAULT_GRADE });
let undoStack = [];
let customPresets = [];
let hasCustomPhoto = false;
let sampleIndex = 0;
let currentPhotoName = 'sample-harbor';
let fullSource = null;
let fullWidth = 1200;
let fullHeight = 800;
let previewSource = null;
let previewWidth = 1200;
let previewHeight = 800;
let compareHold = false;
let splitEnabled = false;
let splitPos = 0.5;
let activeTab = 'stock';
let renderQueued = false;
let dragDepth = 0;
let deferredInstallPrompt = null;
let exportFormat = 'image/jpeg';
let exportQuality = 0.92;
let exportMaxSize = 4096;

function isSessionDirty() {
  return hasCustomPhoto || undoStack.length > 0;
}

// URL hash recipe serialization (zero photo data ever leaves the device)
const HASH_KEYS = [
  'stock', 'strength', 'exposure', 'contrast', 'warmth', 'tint',
  'fade', 'highlights', 'shadows', 'saturation', 'grain', 'grainSize',
  'vignette', 'leak', 'leakMode', 'halation', 'dateStamp'
];

function serializeRecipeHash(g) {
  const params = new URLSearchParams();
  for (const k of HASH_KEYS) {
    if (k === 'dateStamp') {
      if (g[k]) params.set(k, '1');
    } else {
      params.set(k, String(g[k]));
    }
  }
  return '#' + params.toString();
}

function parseRecipeHash(hashStr) {
  if (!hashStr || hashStr.length < 2) return null;
  const raw = hashStr.startsWith('#') ? hashStr.slice(1) : hashStr;
  if (!raw.includes('stock=') && !raw.includes('exposure=') && !raw.includes('grain=')) return null;
  const params = new URLSearchParams(raw);
  const candidate = { ...DEFAULT_GRADE };
  let matched = false;
  for (const k of HASH_KEYS) {
    if (!params.has(k)) continue;
    matched = true;
    const val = params.get(k);
    if (k === 'stock') candidate.stock = val;
    else if (k === 'dateStamp') candidate.dateStamp = val === '1' || val === 'true';
    else candidate[k] = Number(val);
  }
  return matched ? clampGrade(candidate) : null;
}

// Preset storage (strictly getItem/setItem/removeItem for archive isolation compatibility)
function sanitizePresetItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name || '').trim().slice(0, 40);
  if (!name) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 32) : ('p-' + Math.random().toString(36).slice(2, 10)),
    name,
    grade: clampGrade(raw.grade)
  };
}

function loadPresets() {
  try {
    const raw = localStorage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.presets) ? parsed.presets : []);
    return list.map(sanitizePresetItem).filter(Boolean).slice(0, 80);
  } catch {
    return [];
  }
}

function savePresets() {
  try {
    const payload = { schemaVersion: FILM_SCHEMA_VERSION, presets: customPresets };
    localStorage.setItem(PRESETS_KEY, JSON.stringify(payload));
  } catch {}
}

customPresets = loadPresets();

// Engine initialization with context-loss fallback
const canvas = el('previewCanvas');
const engine = new FilmEngine(canvas);

function updateEngineBadge() {
  const badge = el('engineBadge');
  if (badge) badge.textContent = engine.mode === 'webgl' && !engine.contextLost ? 'WebGL' : '2D';
}
updateEngineBadge();

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  engine.contextLost = true;
  engine.mode = '2d';
  updateEngineBadge();
  scheduleRender();
});

function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    engine.render(grade, {
      compare: compareHold,
      split: splitEnabled ? splitPos : -1
    });
    const stampEl = el('dateStampOverlay');
    if (stampEl) {
      const showStamp = grade.dateStamp && !compareHold;
      stampEl.hidden = !showStamp;
      if (showStamp) stampEl.textContent = getQuartzDateString();
    }
  });
}

function snapshotGrade() {
  undoStack.push({ ...grade });
  if (undoStack.length > 30) undoStack.shift();
  el('undoBtn').disabled = undoStack.length === 0;
}

function restoreSnapshot(snap) {
  if (!snap) return;
  grade = clampGrade(snap);
  syncControlsFromGrade();
  scheduleRender();
}

function undoLast() {
  if (!undoStack.length) {
    showToast(t('toastNoUndo'));
    return;
  }
  const prev = undoStack.pop();
  el('undoBtn').disabled = undoStack.length === 0;
  restoreSnapshot(prev);
  showToast(t('toastUndone'));
}

// Control synchronization
const SLIDER_IDS = {
  strength: ['sliderStrength', 'valStrength', v => v + '%'],
  exposure: ['sliderExposure', 'valExposure', v => (v > 0 ? '+' : '') + v.toFixed(2)],
  contrast: ['sliderContrast', 'valContrast', v => (v > 0 ? '+' : '') + v],
  warmth: ['sliderWarmth', 'valWarmth', v => (v > 0 ? '+' : '') + v],
  tint: ['sliderTint', 'valTint', v => (v > 0 ? '+' : '') + v],
  fade: ['sliderFade', 'valFade', v => String(v)],
  highlights: ['sliderHighlights', 'valHighlights', v => (v > 0 ? '+' : '') + v],
  shadows: ['sliderShadows', 'valShadows', v => (v > 0 ? '+' : '') + v],
  saturation: ['sliderSaturation', 'valSaturation', v => (v > 0 ? '+' : '') + v],
  grain: ['sliderGrain', 'valGrain', v => String(v)],
  vignette: ['sliderVignette', 'valVignette', v => String(v)],
  halation: ['sliderHalation', 'valHalation', v => String(v)],
  leak: ['sliderLeak', 'valLeak', v => String(v)]
};

function syncControlsFromGrade() {
  for (const [param, [inputId, outId, fmt]] of Object.entries(SLIDER_IDS)) {
    const input = el(inputId);
    const out = el(outId);
    if (input) input.value = String(grade[param]);
    if (out) out.textContent = fmt(grade[param]);
  }
  for (const btn of document.querySelectorAll('[data-grain-size]')) {
    const active = Number(btn.dataset.grainSize) === grade.grainSize;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  for (const btn of document.querySelectorAll('[data-leak-mode]')) {
    const active = Number(btn.dataset.leakMode) === grade.leakMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  const dateToggle = el('dateStampToggle');
  if (dateToggle) dateToggle.checked = Boolean(grade.dateStamp);

  for (const card of document.querySelectorAll('.stock-card')) {
    const selected = card.dataset.stockId === grade.stock;
    card.classList.toggle('is-selected', selected);
    card.setAttribute('aria-pressed', String(selected));
  }
  updateStockInfo();
  updateExportDimPreview();
}

function updateStockInfo() {
  const s = FILM_STOCK_MAP[grade.stock] || FILM_STOCKS[0];
  el('stockInfoCode').textContent = s.code;
  el('stockInfoName').textContent = t('stock_' + s.id + '_name');
  el('stockInfoDesc').textContent = t('stock_' + s.id + '_desc');
}

function renderStockStrip() {
  const strip = el('stockStrip');
  if (!strip) return;
  strip.replaceChildren();
  for (const s of FILM_STOCKS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stock-card' + (grade.stock === s.id ? ' is-selected' : '');
    btn.dataset.stockId = s.id;
    btn.setAttribute('aria-pressed', String(grade.stock === s.id));
    btn.setAttribute('aria-label', t('stock_' + s.id + '_name'));

    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    if (previewSource) {
      img.setAttribute('src', engine.renderThumbnail(previewSource, s.id, 84));
    }

    const meta = document.createElement('span');
    meta.className = 'stock-card-meta';
    const dot = document.createElement('span');
    dot.className = 'stock-dot';
    dot.style.background = s.badge;
    const label = document.createElement('span');
    label.dir = 'ltr';
    label.textContent = s.code;
    meta.append(dot, label);

    btn.append(img, meta);
    btn.addEventListener('click', () => {
      if (grade.stock === s.id) return;
      snapshotGrade();
      grade = clampGrade({
        ...grade,
        stock: s.id,
        strength: s.defaults.strength,
        grain: s.defaults.grain,
        vignette: s.defaults.vignette,
        halation: s.defaults.halation,
        fade: s.defaults.fade
      });
      syncControlsFromGrade();
      scheduleRender();
    });
    strip.append(btn);
  }
}

function renderPresetsList() {
  const list = el('presetList');
  const emptyMsg = el('noPresetsMsg');
  if (!list) return;
  list.replaceChildren();
  emptyMsg.hidden = customPresets.length > 0;

  for (const preset of customPresets) {
    const li = document.createElement('li');
    li.className = 'preset-item';

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'preset-apply-btn';
    const nameEl = document.createElement('strong');
    nameEl.textContent = preset.name;
    const metaEl = document.createElement('small');
    const st = FILM_STOCK_MAP[preset.grade.stock] || FILM_STOCKS[0];
    metaEl.dir = 'ltr';
    metaEl.textContent = `${st.code} · ${preset.grade.strength}%`;
    applyBtn.append(nameEl, metaEl);
    applyBtn.addEventListener('click', () => {
      snapshotGrade();
      grade = clampGrade(preset.grade);
      syncControlsFromGrade();
      scheduleRender();
      showToast(`${t('toastPresetApplied')}: ${preset.name}`);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'preset-del-btn';
    delBtn.textContent = t('delete');
    delBtn.setAttribute('aria-label', `${t('delete')} ${preset.name}`);
    delBtn.addEventListener('click', () => {
      const idx = customPresets.findIndex(p => p.id === preset.id);
      if (idx === -1) return;
      const removed = customPresets.splice(idx, 1)[0];
      savePresets();
      renderPresetsList();
      showToast(t('toastPresetDeleted'), 4200, () => {
        customPresets.splice(Math.min(idx, customPresets.length), 0, removed);
        savePresets();
        renderPresetsList();
      });
    });

    li.append(applyBtn, delBtn);
    list.append(li);
  }
}

function loadSampleScene(index = 0) {
  sampleIndex = ((index % SAMPLE_SCENES.length) + SAMPLE_SCENES.length) % SAMPLE_SCENES.length;
  const sceneId = SAMPLE_SCENES[sampleIndex];
  const sampleCanvas = createSampleCanvas(sceneId, 1200, 800);
  hasCustomPhoto = false;
  currentPhotoName = 'sample-' + sceneId;
  fullSource = sampleCanvas;
  fullWidth = 1200;
  fullHeight = 800;
  previewSource = sampleCanvas;
  previewWidth = 1200;
  previewHeight = 800;
  engine.setSource(previewSource, previewWidth, previewHeight);
  updateSampleLabel();
  renderStockStrip();
  updateExportDimPreview();
  scheduleRender();
}

function updateSampleLabel() {
  const sceneId = SAMPLE_SCENES[sampleIndex];
  const key = sceneId === 'studio' ? 'sampleStudio' : (sceneId === 'night' ? 'sampleNight' : 'sampleHarbor');
  const node = el('sampleName');
  if (node) node.textContent = '· ' + t(key);
}

async function handleImageFile(file) {
  try {
    const maxPreview = isTouchDevice() ? 1200 : 1440;
    const decoded = await decodePhotoFile(file, maxPreview);
    hasCustomPhoto = true;
    currentPhotoName = (file.name || 'photo').replace(/\.[^.]+$/, '').slice(0, 48) || 'photo';
    fullSource = decoded.full.canvas;
    fullWidth = decoded.full.width;
    fullHeight = decoded.full.height;
    previewSource = decoded.preview.canvas;
    previewWidth = decoded.preview.width;
    previewHeight = decoded.preview.height;
    engine.seed = 17.3 + Math.random() * 80;
    engine.setSource(previewSource, previewWidth, previewHeight);
    renderStockStrip();
    updateExportDimPreview();
    scheduleRender();
  } catch {
    showToast(t('errLoadImage'), 3200);
  }
}

function translate() {
  currentLang = choice || detectLanguage(navigator.languages, navigator.language);
  const chrome = messages[currentLang];
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';
  document.title = t('title');
  languageSelect.options[0].textContent = chrome.auto;
  languageSelect.value = choice || 'auto';

  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', chrome[id]);
  }
  el('closeExportBtn')?.setAttribute('aria-label', chrome.close);

  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = chrome[node.dataset.text];
  }
  for (const node of document.querySelectorAll('[data-i18n]')) {
    node.textContent = t(node.dataset.i18n);
  }
  for (const node of document.querySelectorAll('[data-i18n-aria]')) {
    node.setAttribute('aria-label', t(node.dataset.i18nAria));
  }
  for (const node of document.querySelectorAll('[data-i18n-ph]')) {
    node.setAttribute('placeholder', t(node.dataset.i18nPh));
  }

  // R034 bold emphasis in Help quick guide
  if (currentLang === 'zh-TW') {
    setGuideParagraph(el('helpDialog').querySelector('[data-i18n="guideP1"]'), t('guideP1'), ['開啟照片', '100% 在本機瀏覽器']);
    setGuideParagraph(el('helpDialog').querySelector('[data-i18n="guideP2"]'), t('guideP2'), ['底片', '色調', '質感', '按住原圖', '分割對比']);
    setGuideParagraph(el('helpDialog').querySelector('[data-i18n="guideP3"]'), t('guideP3'), ['預設', '匯出 JSON / 匯入 JSON', '.cube 3D LUT']);
    setGuideParagraph(el('helpDialog').querySelector('[data-i18n="guideP4"]'), t('guideP4'), ['Ctrl+S／⌘S', 'Ctrl+Z', '?']);
  } else {
    setGuideParagraph(el('helpDialog').querySelector('[data-i18n="guideP1"]'), t('guideP1'), ['Open photo', '100% locally']);
    setGuideParagraph(el('helpDialog').querySelector('[data-i18n="guideP2"]'), t('guideP2'), ['Stock', 'Tone', 'Film', 'Compare', 'Space', 'Split']);
    setGuideParagraph(el('helpDialog').querySelector('[data-i18n="guideP3"]'), t('guideP3'), ['Presets', 'Export JSON / Import JSON', '.cube 3D LUT']);
    setGuideParagraph(el('helpDialog').querySelector('[data-i18n="guideP4"]'), t('guideP4'), ['Ctrl+S / ⌘S', 'Ctrl+Z', '?']);
  }

  const fb = el('feedback');
  if (fb) {
    const params = new URLSearchParams({ app: 'film-lut-lab', v: RELEASE, lang: currentLang });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }

  updateSampleLabel();
  updateStockInfo();
  renderPresetsList();
}

languageSelect.onchange = () => {
  choice = matchLanguage(languageSelect.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};
window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

// Tabs
const TAB_BUTTON_IDS = {
  stock: 'tabStockBtn',
  tone: 'tabToneBtn',
  film: 'tabFilmBtn',
  presets: 'tabPresetsBtn'
};
function switchTab(tab) {
  activeTab = tab;
  for (const [key, id] of Object.entries(TAB_BUTTON_IDS)) {
    const btn = el(id);
    if (!btn) continue;
    const on = key === tab;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', String(on));
  }
  el('panelStock').hidden = tab !== 'stock';
  el('panelTone').hidden = tab !== 'tone';
  el('panelFilm').hidden = tab !== 'film';
  el('panelPresets').hidden = tab !== 'presets';
}
for (const [key, id] of Object.entries(TAB_BUTTON_IDS)) {
  el(id)?.addEventListener('click', () => switchTab(key));
}

// Sliders with undo snapshot at pointerdown
for (const [param, [inputId, outId, fmt]] of Object.entries(SLIDER_IDS)) {
  const input = el(inputId);
  if (!input) continue;
  let capturedForDrag = false;
  input.addEventListener('pointerdown', () => { capturedForDrag = false; });
  input.addEventListener('input', () => {
    if (!capturedForDrag) {
      snapshotGrade();
      capturedForDrag = true;
    }
    const rawVal = Number(input.value);
    grade[param] = param === 'exposure' ? Math.round(rawVal * 100) / 100 : Math.round(rawVal);
    el(outId).textContent = fmt(grade[param]);
    scheduleRender();
  });
}

// Double-click slider label to reset single parameter
for (const label of document.querySelectorAll('[data-reset-param]')) {
  label.addEventListener('dblclick', () => {
    const p = label.dataset.resetParam;
    if (!(p in DEFAULT_GRADE)) return;
    snapshotGrade();
    grade[p] = DEFAULT_GRADE[p];
    syncControlsFromGrade();
    scheduleRender();
  });
}

// Grain size segmented buttons
for (const btn of document.querySelectorAll('[data-grain-size]')) {
  btn.addEventListener('click', () => {
    const val = Number(btn.dataset.grainSize);
    if (grade.grainSize === val) return;
    snapshotGrade();
    grade.grainSize = val;
    syncControlsFromGrade();
    scheduleRender();
  });
}

// Light leak mode segmented buttons
for (const btn of document.querySelectorAll('[data-leak-mode]')) {
  btn.addEventListener('click', () => {
    const val = Number(btn.dataset.leakMode);
    snapshotGrade();
    grade.leakMode = val;
    if (val > 0 && grade.leak === 0) grade.leak = 46;
    if (val === 0) grade.leak = 0;
    syncControlsFromGrade();
    scheduleRender();
  });
}

// Date stamp toggle
el('dateStampToggle')?.addEventListener('change', event => {
  snapshotGrade();
  grade.dateStamp = Boolean(event.target.checked);
  scheduleRender();
});

// Stage utility buttons
el('openPhotoBtn')?.addEventListener('click', () => el('fileInput').click());
el('fileInput')?.addEventListener('change', event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (file) handleImageFile(file);
});

el('sampleBtn')?.addEventListener('click', () => loadSampleScene(sampleIndex + 1));

function setSplitEnabled(on) {
  splitEnabled = on;
  el('splitBtn').setAttribute('aria-pressed', String(on));
  el('splitLine').hidden = !on;
  el('splitRange').hidden = !on;
  if (on) {
    el('splitLine').style.left = (splitPos * 100) + '%';
    el('splitRange').value = String(Math.round(splitPos * 100));
  }
  scheduleRender();
}
el('splitBtn')?.addEventListener('click', () => setSplitEnabled(!splitEnabled));
el('splitRange')?.addEventListener('input', event => {
  splitPos = Math.min(0.95, Math.max(0.05, Number(event.target.value) / 100));
  el('splitLine').style.left = (splitPos * 100) + '%';
  scheduleRender();
});

// Press-and-hold Original compare
const compareBtn = el('compareBtn');
if (compareBtn) {
  const endHold = () => {
    if (!compareHold) return;
    compareHold = false;
    compareBtn.setAttribute('aria-pressed', 'false');
    scheduleRender();
  };
  compareBtn.addEventListener('pointerdown', event => {
    event.preventDefault();
    compareHold = true;
    compareBtn.setAttribute('aria-pressed', 'true');
    scheduleRender();
  });
  compareBtn.addEventListener('pointerup', endHold);
  compareBtn.addEventListener('pointercancel', endHold);
  compareBtn.addEventListener('pointerleave', endHold);
  compareBtn.addEventListener('click', () => {
    // Allow keyboard Enter/Space click toggle when not mouse-held
    if (!compareHold && document.activeElement === compareBtn) {
      compareHold = true;
      compareBtn.setAttribute('aria-pressed', 'true');
      scheduleRender();
      setTimeout(endHold, 900);
    }
  });
}

el('undoBtn')?.addEventListener('click', undoLast);

// Reset with non-destructive Top Layer Undo Toast (R099)
el('resetBtn')?.addEventListener('click', () => {
  const previous = { ...grade };
  snapshotGrade();
  grade = clampGrade({ ...DEFAULT_GRADE, stock: 'neutral', strength: 100, grain: 0, vignette: 0, fade: 0, halation: 0 });
  syncControlsFromGrade();
  scheduleRender();
  showToast(t('toastReset'), 4200, () => {
    grade = clampGrade(previous);
    syncControlsFromGrade();
    scheduleRender();
  });
});

// Drag & Drop onto stage
const stage = el('stage');
if (stage) {
  stage.addEventListener('dragenter', event => {
    event.preventDefault();
    dragDepth++;
    el('dropOverlay').hidden = false;
  });
  stage.addEventListener('dragover', event => {
    event.preventDefault();
  });
  stage.addEventListener('dragleave', event => {
    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) el('dropOverlay').hidden = true;
  });
  stage.addEventListener('drop', event => {
    event.preventDefault();
    dragDepth = 0;
    el('dropOverlay').hidden = true;
    const file = event.dataTransfer?.files?.[0];
    if (file) handleImageFile(file);
  });
}

// Presets CRUD & JSON backup
el('savePresetForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const input = el('presetName');
  const rawName = (input.value || '').trim();
  const stockName = t('stock_' + grade.stock + '_name');
  const name = (rawName || `${t('presetDefaultName')} (${stockName})`).slice(0, 40);
  const item = {
    id: 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 5),
    name,
    grade: clampGrade(grade)
  };
  customPresets.unshift(item);
  savePresets();
  input.value = '';
  renderPresetsList();
  showToast(t('toastPresetSaved'));
});

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

el('exportPresetsBtn')?.addEventListener('click', () => {
  const payload = {
    app: 'film-lut-lab',
    schemaVersion: FILM_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    presets: customPresets
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, 'film-lut-lab-presets.json');
  showToast(t('toastBackupDownloaded'));
});

el('importPresetsBtn')?.addEventListener('click', () => el('importPresetsInput').click());
el('importPresetsInput')?.addEventListener('change', async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.presets) ? parsed.presets : null);
    if (!arr) throw Error('Bad schema');
    const clean = arr.map(sanitizePresetItem).filter(Boolean);
    if (!clean.length) throw Error('Empty presets');
    const existingIds = new Set(customPresets.map(p => p.id));
    let added = 0;
    for (const p of clean) {
      if (existingIds.has(p.id)) {
        p.id = 'p-' + Math.random().toString(36).slice(2, 10);
      }
      customPresets.unshift(p);
      existingIds.add(p.id);
      added++;
    }
    customPresets = customPresets.slice(0, 80);
    savePresets();
    renderPresetsList();
    showToast(`${t('toastImported')} ${added}`);
  } catch {
    showToast(t('errInvalidJson'), 3200);
  }
});

el('exportCubeBtn')?.addEventListener('click', () => {
  const cubeText = buildCubeLUT(grade, 17);
  const st = FILM_STOCK_MAP[grade.stock] || FILM_STOCKS[0];
  const blob = new Blob([cubeText], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `film-lut-lab-${st.code.toLowerCase()}.cube`);
  showToast(t('toastCubeExported'));
});

// Share recipe link (R053 parameterized creator tool; R102 readable summary, never bare URL)
el('shareRecipeBtn')?.addEventListener('click', async () => {
  const st = FILM_STOCK_MAP[grade.stock] || FILM_STOCKS[0];
  const baseUrl = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/film-lut-lab/'
    : (location.origin + location.pathname);
  const shareUrl = baseUrl + serializeRecipeHash(grade);
  const summary = `${t('recipeSummary')} · ${st.code} (${grade.strength}%, grain ${grade.grain}, vig ${grade.vignette})`;
  const payloadText = `${summary}\n${shareUrl}`;

  if (navigator.share) {
    try {
      await navigator.share({ title: t('title'), text: summary, url: shareUrl });
      showToast(t('toastRecipeShared'));
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payloadText);
      showToast(t('toastRecipeCopied'));
      return;
    }
  } catch {}
  showToast(shareUrl, 4500);
});

// Export dialog
function updateExportDimPreview() {
  const node = el('exportDimText');
  if (!node) return;
  let tw = fullWidth, th = fullHeight;
  const largest = Math.max(tw, th);
  const cap = Math.min(4096, exportMaxSize);
  if (largest > cap) {
    const r = cap / largest;
    tw = Math.max(1, Math.round(tw * r));
    th = Math.max(1, Math.round(th * r));
  }
  node.textContent = `${tw} × ${th}`;
}

el('exportBtn')?.addEventListener('click', () => {
  updateExportDimPreview();
  if (el('copyImageBtn')) {
    el('copyImageBtn').hidden = typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write;
  }
  exportDialog.showModal();
});

for (const btn of document.querySelectorAll('[data-fmt]')) {
  btn.addEventListener('click', () => {
    exportFormat = btn.dataset.fmt;
    for (const b of document.querySelectorAll('[data-fmt]')) {
      b.classList.toggle('is-active', b === btn);
    }
    el('qualityGroup').hidden = exportFormat === 'image/png';
  });
}

el('exportQuality')?.addEventListener('input', event => {
  const val = Number(event.target.value);
  exportQuality = val / 100;
  el('exportQualityVal').textContent = val + '%';
});

for (const btn of document.querySelectorAll('[data-size]')) {
  btn.addEventListener('click', () => {
    exportMaxSize = Number(btn.dataset.size);
    for (const b of document.querySelectorAll('[data-size]')) {
      b.classList.toggle('is-active', b === btn);
    }
    updateExportDimPreview();
  });
}

function buildExportBlob(fmt, quality) {
  const outCanvas = engine.exportToCanvas(fullSource, fullWidth, fullHeight, grade, exportMaxSize);
  return new Promise((resolve, reject) => {
    outCanvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(Error('Export failed'));
    }, fmt, fmt === 'image/png' ? undefined : quality);
  });
}

el('confirmExportBtn')?.addEventListener('click', async () => {
  const btn = el('confirmExportBtn');
  btn.disabled = true;
  try {
    const ext = exportFormat === 'image/png' ? 'png' : (exportFormat === 'image/webp' ? 'webp' : 'jpg');
    const st = FILM_STOCK_MAP[grade.stock] || FILM_STOCKS[0];
    const blob = await buildExportBlob(exportFormat, exportQuality);
    triggerDownload(blob, `${currentPhotoName}-${st.code.toLowerCase()}.${ext}`);
    exportDialog.close();
    showToast(t('toastExported'));
  } catch {
    showToast(t('errLoadImage'));
  } finally {
    btn.disabled = false;
  }
});

el('copyImageBtn')?.addEventListener('click', async () => {
  try {
    const blob = await buildExportBlob('image/png', 1);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    exportDialog.close();
    showToast(t('toastCopied'));
  } catch {
    showToast(t('toastCopyFailed'), 3000);
  }
});

// Help dialog & keyboard shortcuts
el('help')?.addEventListener('click', () => helpDialog.showModal());

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  const installBtn = el('pwaInstallBtn');
  if (installBtn) installBtn.hidden = false;
});
el('pwaInstallBtn')?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  const promptEvent = deferredInstallPrompt;
  deferredInstallPrompt = null;
  el('pwaInstallBtn').hidden = true;
  try { await promptEvent.prompt(); } catch {}
});

document.addEventListener('keydown', event => {
  const tag = (event.target?.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
  if (event.key === '?' && !typing && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    if (helpDialog.open) helpDialog.close();
    else helpDialog.showModal();
  } else if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z' && !typing) {
    event.preventDefault();
    undoLast();
  } else if (event.code === 'Space' && !typing && !helpDialog.open && !exportDialog.open && !event.repeat) {
    event.preventDefault();
    compareHold = true;
    compareBtn?.setAttribute('aria-pressed', 'true');
    scheduleRender();
  }
});

document.addEventListener('keyup', event => {
  if (event.code === 'Space' && compareHold) {
    compareHold = false;
    compareBtn?.setAttribute('aria-pressed', 'false');
    scheduleRender();
  }
});

// Boot: load hash recipe if provided, render default sample scene immediately
const sharedRecipe = parseRecipeHash(location.hash);
if (sharedRecipe) {
  grade = sharedRecipe;
}
translate();
loadSampleScene(0);
syncControlsFromGrade();
if (sharedRecipe) {
  showToast(t('toastRecipeLoaded'), 2600);
}

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
