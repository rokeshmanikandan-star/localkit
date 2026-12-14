window.LKPresets = (function () {
  let presets = [];
  let activeId = LKStorage.getSelectedPresetId();
  let onChangeCallbacks = [];
  let draftPreset = null;

  const DEFAULT_RULE = {
    minKb: 10,
    maxKb: 100,
    minWidth: 0,
    maxWidth: 0,
    minHeight: 0,
    maxHeight: 0,
    dpi: 0,
    format: 'JPEG'
  };

  const FALLBACK_DATA = {
    presets: [
      {
        id: 'ssc',
        name: 'SSC (CGL / CHSL / MTS)',
        lastChecked: 'To be verified',
        note: 'Typical SSC upload range — verify with the official notification.',
        photo: { minKb: 20, maxKb: 50, minWidth: 0, maxWidth: 0, minHeight: 0, maxHeight: 0, dpi: 0, format: 'JPEG' },
        signature: { minKb: 10, maxKb: 20, minWidth: 0, maxWidth: 0, minHeight: 0, maxHeight: 0, dpi: 0, format: 'JPEG' },
        thumb: { minKb: 10, maxKb: 50, minWidth: 0, maxWidth: 0, minHeight: 0, maxHeight: 0, dpi: 0, format: 'JPEG' }
      }
    ]
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeRule(r) {
    return Object.assign({}, DEFAULT_RULE, r || {});
  }

  function formatDimRange(rule) {
    const wText =
      rule.minWidth && rule.maxWidth
        ? rule.minWidth === rule.maxWidth
          ? `${rule.minWidth}`
          : `${rule.minWidth}–${rule.maxWidth}`
        : rule.minWidth
        ? `≥${rule.minWidth}`
        : rule.maxWidth
        ? `≤${rule.maxWidth}`
        : 'Any';

    const hText =
      rule.minHeight && rule.maxHeight
        ? rule.minHeight === rule.maxHeight
          ? `${rule.minHeight}`
          : `${rule.minHeight}–${rule.maxHeight}`
        : rule.minHeight
        ? `≥${rule.minHeight}`
        : rule.maxHeight
        ? `≤${rule.maxHeight}`
        : 'Any';

    if (wText === 'Any' && hText === 'Any') return 'Any px';
    return `${wText} × ${hText} px`;
  }

  const REMOTE_URL = 'https://rokeshmanikandan-star.github.io/localkit/data/presets.json';

  function isValidPresetData(data) {
    return !!(
      data &&
      Array.isArray(data.presets) &&
      data.presets.length > 0 &&
      data.presets.every(
        (p) =>
          p &&
          typeof p.id === 'string' &&
          typeof p.name === 'string' &&
          p.photo &&
          typeof p.photo.minKb === 'number' &&
          typeof p.photo.maxKb === 'number'
      )
    );
  }

  function withCustom(list) {
    const base = list.filter((p) => p.id !== 'custom');
    const custom = LKStorage.getCustomPreset();
    if (custom) {
      base.push({
        id: 'custom',
        name: custom.name || 'Custom Preset',
        lastChecked: custom.lastChecked || 'User defined',
        note: custom.note || 'User custom preset.',
        photo: normalizeRule(custom.photo),
        signature: normalizeRule(custom.signature),
        thumb: normalizeRule(custom.thumb)
      });
    } else {
      base.push({
        id: 'custom',
        name: 'Custom Preset',
        lastChecked: 'User defined',
        note: 'Tap Edit to set your own KB, pixel, and DPI values.',
        photo: normalizeRule({ minKb: 10, maxKb: 100 }),
        signature: normalizeRule({ minKb: 10, maxKb: 50 }),
        thumb: normalizeRule({ minKb: 10, maxKb: 50 })
      });
    }
    return base;
  }

  // Background update: fetch the latest exam rules from the website.
  // Never blocks the app; if offline or invalid, the saved/built-in rules stay.
  async function refreshFromWeb() {
    try {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      const res = await fetch(REMOTE_URL + '?t=' + Date.now(), {
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) return;
      const data = await res.json();
      if (!isValidPresetData(data)) return;

      const newJson = JSON.stringify(data.presets);
      const cached = LKStorage.get('presets_cache', null);
      if (cached && JSON.stringify(cached.presets) === newJson) return;
      const current = presets.filter((p) => p.id !== 'custom');
      if (!cached && JSON.stringify(current) === newJson) return;

      LKStorage.set('presets_cache', { presets: data.presets, savedAt: Date.now() });
      presets = withCustom(data.presets);
      if (!presets.find((p) => p.id === activeId)) {
        activeId = presets[0].id;
        LKStorage.setSelectedPresetId(activeId);
      }
      renderSelect();
      if (window.LKSaveFile && LKSaveFile.showToast) {
        LKSaveFile.showToast('Exam rules updated');
      }
    } catch (e) {
      // Offline or blocked: keep current rules
    }
  }

  async function init() {
    let base = null;

    // 1. Last rules downloaded from the web (works offline)
    const cached = LKStorage.get('presets_cache', null);
    if (cached && isValidPresetData(cached)) base = cached.presets;

    // 2. Rules bundled inside the app
    if (!base) {
      try {
        const res = await fetch('data/presets.json');
        if (!res.ok) throw new Error('Load failed');
        const data = await res.json();
        if (isValidPresetData(data)) base = data.presets;
      } catch (e) {
        // fall through
      }
    }

    // 3. Tiny built-in fallback
    if (!base) base = FALLBACK_DATA.presets;

    presets = withCustom(base);

    if (!presets.find((p) => p.id === activeId)) {
      activeId = presets[0].id;
    }

    renderSelect();
    wireModal();
    refreshFromWeb();
  }

  function getActive() {
    return presets.find((p) => p.id === activeId) || presets[0];
  }

  function onChange(fn) {
    onChangeCallbacks.push(fn);
  }

  function notify() {
    const current = getActive();
    onChangeCallbacks.forEach((fn) => fn(current));
  }

  function renderSelect() {
    const sel = document.getElementById('presetSelect');
    const meta = document.getElementById('presetMeta');
    if (!sel || !meta) return;

    sel.innerHTML = '';
    presets.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      if (p.id === activeId) opt.selected = true;
      sel.appendChild(opt);
    });

    const cur = getActive();
    const p = normalizeRule(cur.photo);
    const dim = formatDimRange(p);
    const dpi = p.dpi ? `${p.dpi} DPI` : 'Any DPI';
    meta.textContent = `Photo: ${p.minKb}–${p.maxKb} KB · ${dim} · ${dpi} · Last checked: ${cur.lastChecked}. Verify with the official notification.`;

    sel.onchange = function () {
      activeId = sel.value;
      LKStorage.setSelectedPresetId(activeId);
      renderSelect();
      notify();
    };
  }

  function loadSectionIntoForm(sectionKey) {
    const r = normalizeRule(draftPreset[sectionKey]);
    document.getElementById('cpMinKb').value = r.minKb;
    document.getElementById('cpMaxKb').value = r.maxKb;
    document.getElementById('cpMinW').value = r.minWidth;
    document.getElementById('cpMaxW').value = r.maxWidth;
    document.getElementById('cpMinH').value = r.minHeight;
    document.getElementById('cpMaxH').value = r.maxHeight;
    document.getElementById('cpDpi').value = r.dpi;
    document.getElementById('cpFormat').value = r.format;
  }

  function saveFormIntoSection(sectionKey) {
    draftPreset[sectionKey] = {
      minKb: Math.max(1, Number(document.getElementById('cpMinKb').value) || 10),
      maxKb: Math.max(5, Number(document.getElementById('cpMaxKb').value) || 100),
      minWidth: Math.max(0, Number(document.getElementById('cpMinW').value) || 0),
      maxWidth: Math.max(0, Number(document.getElementById('cpMaxW').value) || 0),
      minHeight: Math.max(0, Number(document.getElementById('cpMinH').value) || 0),
      maxHeight: Math.max(0, Number(document.getElementById('cpMaxH').value) || 0),
      dpi: Math.max(0, Number(document.getElementById('cpDpi').value) || 0),
      format: document.getElementById('cpFormat').value || 'JPEG'
    };
  }

  function wireModal() {
    const modal = document.getElementById('presetModal');
    const editBtn = document.getElementById('editPresetBtn');
    const cancelBtn = document.getElementById('cancelPresetBtn');
    const saveBtn = document.getElementById('savePresetBtn');
    const sectionSel = document.getElementById('cpSection');
    let lastSection = 'photo';

    editBtn.onclick = function () {
      const cur = getActive();
      draftPreset = {
        id: 'custom',
        name: cur.id === 'custom' ? cur.name : cur.name + ' (Custom)',
        lastChecked: new Date().toISOString().slice(0, 10),
        note: 'User custom preset.',
        photo: normalizeRule(cur.photo),
        signature: normalizeRule(cur.signature),
        thumb: normalizeRule(cur.thumb)
      };
      lastSection = 'photo';
      sectionSel.value = 'photo';
      document.getElementById('cpName').value = draftPreset.name;
      loadSectionIntoForm('photo');
      modal.classList.remove('hidden');
    };

    sectionSel.onchange = function () {
      saveFormIntoSection(lastSection);
      lastSection = sectionSel.value;
      loadSectionIntoForm(lastSection);
    };

    cancelBtn.onclick = function () {
      modal.classList.add('hidden');
    };

    saveBtn.onclick = function () {
      saveFormIntoSection(lastSection);
      draftPreset.name = document.getElementById('cpName').value.trim() || 'Custom Preset';
      draftPreset.lastChecked = new Date().toISOString().slice(0, 10);

      LKStorage.saveCustomPreset(draftPreset);
      const idx = presets.findIndex((p) => p.id === 'custom');
      if (idx >= 0) presets[idx] = draftPreset;
      else presets.push(draftPreset);

      activeId = 'custom';
      LKStorage.setSelectedPresetId('custom');
      modal.classList.add('hidden');
      renderSelect();
      notify();
    };
  }

  return { init, getActive, onChange, escapeHtml, formatDimRange };
})();

