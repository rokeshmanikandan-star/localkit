window.LKTools = window.LKTools || {};

window.LKTools.landArea = {
  id: 'land-area',
  tab: 'money',
  icon: '🌾',
  name: 'Land Area Converter',
  desc: 'Sq ft, acre, cent, guntha, bigha, katha & more.',

  render(container) {
    let lastSummary = '';

    const UNITS = [
      { key: 'sqft', label: 'Square Feet (sq ft)', factor: 1, note: 'Base unit' },
      { key: 'sqm', label: 'Square Meter (sq m)', factor: 10.7639104167, note: 'Exact standard' },
      { key: 'sqyd', label: 'Square Yard (sq yd)', factor: 9, note: 'Exact standard' },
      { key: 'acre', label: 'Acre', factor: 43560, note: 'Exact standard' },
      { key: 'hectare', label: 'Hectare', factor: 107639.104167, note: 'Exact standard' },
      { key: 'cent', label: 'Cent', factor: 435.6, note: 'Exact (1/100 acre)' },
      { key: 'guntha', label: 'Guntha', factor: 1089, note: 'Common value — check your state' },
      { key: 'bigha', label: 'Bigha', factor: 27225, note: 'Check your state (varies widely)' },
      { key: 'katha', label: 'Katha', factor: 1361.25, note: 'Check your state (varies widely)' },
      { key: 'marla', label: 'Marla', factor: 272.25, note: 'Check your state (varies widely)' },
      { key: 'kanal', label: 'Kanal', factor: 5445, note: 'Check your state (commonly 20 marla)' }
    ];

    const customFactors = LKStorage.get('land_factors', {});
    UNITS.forEach((u) => {
      if (customFactors[u.key] && isFinite(Number(customFactors[u.key])) && Number(customFactors[u.key]) > 0) {
        u.factor = Number(customFactors[u.key]);
      }
    });

    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="form-group">
            <label for="laVal">Area Value</label>
            <input id="laVal" type="number" min="0" step="any" value="1" />
          </div>
          <div class="form-group">
            <label for="laUnit">From Unit</label>
            <select id="laUnit">
              ${UNITS.map((u) => `<option value="${u.key}" ${u.key === 'acre' ? 'selected' : ''}>${u.label}</option>`).join('')}
            </select>
          </div>
        </div>
        <button id="laRunBtn" class="btn-primary full-width" type="button">Convert Area</button>
      </div>

      <div id="laResult" class="hidden">
        <div id="laCard" class="checker-card"></div>
        <button id="laCopyBtn" class="btn-secondary full-width" style="margin-bottom:12px;" type="button">Copy Result</button>
      </div>

      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <b>Editable Factors (in sq ft)</b>
          <button id="laResetBtn" class="btn-small" type="button">Reset</button>
        </div>
        <p style="font-size:12px;color:var(--muted);margin:0 0 8px 0;">
          Bigha, Katha, Guntha, Marla, and Kanal differ by state. Edit any value below to match your local land record.
        </p>
        <div id="laFactorsBox" style="display:flex;flex-direction:column;gap:6px;"></div>
      </div>
    `;

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => LKSaveFile.showToast('Result copied!'));
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        LKSaveFile.showToast('Result copied!');
      }
    }

    function fmt(n) {
      if (!isFinite(n)) return '0';
      if (n >= 1000) return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
      return Number(n.toFixed(4)).toString();
    }

    function renderFactors() {
      const box = document.getElementById('laFactorsBox');
      box.innerHTML = '';
      UNITS.forEach((u) => {
        if (u.key === 'sqft') return;
        const row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:1.2fr 0.8fr;gap:6px;align-items:center;font-size:12px;';
        row.innerHTML = `
          <div><b>${u.label}</b><br><span style="color:var(--muted);">${u.note}</span></div>
          <input type="number" step="any" min="0.0001" value="${u.factor}" style="height:36px;border:1px solid var(--border);border-radius:8px;padding:0 8px;background:var(--bg);color:var(--text);font-size:13px;" />
        `;
        row.querySelector('input').onchange = function () {
          const v = Number(this.value);
          if (isFinite(v) && v > 0) {
            u.factor = v;
            const saved = LKStorage.get('land_factors', {});
            saved[u.key] = v;
            LKStorage.set('land_factors', saved);
            LKSaveFile.showToast(`${u.label} factor updated`);
          }
        };
        box.appendChild(row);
      });
    }

    document.getElementById('laResetBtn').onclick = function () {
      LKStorage.set('land_factors', {});
      LKTools.landArea.render(container);
      LKSaveFile.showToast('Factors reset to defaults');
    };

    document.getElementById('laRunBtn').onclick = function () {
      const val = Math.max(0, Number(document.getElementById('laVal').value) || 0);
      const fromKey = document.getElementById('laUnit').value;
      const fromUnit = UNITS.find((u) => u.key === fromKey) || UNITS[0];
      const sqftTotal = val * fromUnit.factor;

      const rowsHtml = [];
      const lines = [`${val} ${fromUnit.label} equals:`];
      UNITS.forEach((u) => {
        const conv = u.factor > 0 ? sqftTotal / u.factor : 0;
        const flag = u.note.toLowerCase().includes('check') ? ' (check state)' : '';
        rowsHtml.push(`<div class="checker-row"><span>${u.label}${flag}</span><b>${fmt(conv)}</b></div>`);
        lines.push(`${u.label}: ${fmt(conv)}${flag}`);
      });

      document.getElementById('laCard').innerHTML = `<h3 class="checker-title">Converted Values</h3>${rowsHtml.join('')}`;
      document.getElementById('laResult').classList.remove('hidden');
      lastSummary = lines.join('\n');
    };

    document.getElementById('laCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };

    renderFactors();
  }
};
