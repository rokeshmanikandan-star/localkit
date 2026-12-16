window.LKTools = window.LKTools || {};

window.LKTools.cgpaCalc = {
  id: 'cgpa-calc',
  tab: 'exam',
  icon: '📊',
  name: 'CGPA / SGPA to %',
  desc: 'Convert CGPA to % and % to CGPA.',

  render(container) {
    let lastSummary = '';

    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="form-group">
            <label for="cgMode">Conversion</label>
            <select id="cgMode">
              <option value="toPct">CGPA / SGPA → Percentage</option>
              <option value="toCgpa">Percentage → CGPA</option>
            </select>
          </div>
          <div class="form-group">
            <label for="cgScalePreset">Grade Scale</label>
            <select id="cgScalePreset">
              <option value="10">10-Point Scale</option>
              <option value="4">4-Point Scale</option>
              <option value="custom">Custom Scale</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="cgInput" id="cgInputLbl">Enter CGPA / SGPA</label>
            <input id="cgInput" type="number" step="any" min="0" value="8.2" />
          </div>
          <div class="form-group">
            <label for="cgMaxScale">Max Scale</label>
            <input id="cgMaxScale" type="number" step="any" min="1" value="10" />
          </div>
        </div>

        <div class="form-group">
          <label for="cgMult">Multiplier (Default 9.5 for 10-pt)</label>
          <input id="cgMult" type="number" step="any" min="0.1" value="9.5" />
        </div>

        <p style="font-size:12px;color:var(--muted);margin:0 0 12px 0;">
          Note: Each university or board has its own conversion formula (e.g. CBSE uses 9.5, some universities use 10 or (CGPA - 0.75) × 10). Always check your marksheet.
        </p>

        <button id="cgRunBtn" class="btn-primary full-width" type="button">Convert</button>
      </div>

      <div id="cgResult" class="hidden">
        <div id="cgCard" class="checker-card"></div>
        <button id="cgCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>
      </div>
    `;

    const modeSel = document.getElementById('cgMode');
    const scaleSel = document.getElementById('cgScalePreset');
    const maxScaleInput = document.getElementById('cgMaxScale');
    const multInput = document.getElementById('cgMult');
    const inputLbl = document.getElementById('cgInputLbl');

    modeSel.onchange = function () {
      inputLbl.textContent = modeSel.value === 'toPct' ? 'Enter CGPA / SGPA' : 'Enter Percentage (%)';
    };

    scaleSel.onchange = function () {
      if (scaleSel.value === '10') {
        maxScaleInput.value = '10';
        multInput.value = '9.5';
      } else if (scaleSel.value === '4') {
        maxScaleInput.value = '4';
        multInput.value = '25';
      }
    };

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

    document.getElementById('cgRunBtn').onclick = function () {
      const val = Math.max(0, Number(document.getElementById('cgInput').value) || 0);
      const scale = Math.max(1, Number(maxScaleInput.value) || 10);
      const mult = Math.max(0.01, Number(multInput.value) || 9.5);
      const mode = modeSel.value;

      let mainLabel = '';
      let mainValue = '';

      if (mode === 'toPct') {
        const clamped = Math.min(val, scale);
        const pct = Math.min(100, clamped * mult);
        mainLabel = `${clamped.toFixed(2)} / ${scale} CGPA`;
        mainValue = `${pct.toFixed(2)}%`;
      } else {
        const clampedPct = Math.min(100, val);
        const cgpa = Math.min(scale, clampedPct / mult);
        mainLabel = `${clampedPct.toFixed(2)}%`;
        mainValue = `${cgpa.toFixed(2)} / ${scale}`;
      }

      document.getElementById('cgCard').innerHTML = `
        <h3 class="checker-title">Conversion Result</h3>
        <div class="checker-row">
          <span>Input: <b>${mainLabel}</b> (× ${mult})</span>
          <b class="status-ok">${mainValue}</b>
        </div>
      `;
      document.getElementById('cgResult').classList.remove('hidden');
      lastSummary = `Input: ${mainLabel} (Multiplier: ${mult})\nResult: ${mainValue}`;
    };

    document.getElementById('cgCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};

