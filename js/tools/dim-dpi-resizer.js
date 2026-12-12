window.LKTools = window.LKTools || {};

window.LKTools.dimDpiResizer = {
  id: 'dim-dpi-resizer',
  tab: 'photo',
  icon: '📐',
  name: 'Dimension & DPI Resizer',
  desc: 'Resize px, cm, mm & write DPI to JPEG.',

  render(container) {
    const rule = LKPresets.getActive().photo || {};
    const initW = rule.minWidth || 200;
    const initH = rule.minHeight || 230;
    const initDpi = rule.dpi || 200;

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="ddrFileInput" type="file" accept="image/*" />
          <span>📷 Tap to Choose Photo from Phone</span>
        </label>

        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="ddrUnit">Unit</label>
            <select id="ddrUnit">
              <option value="px">Pixels (px)</option>
              <option value="cm">Centimeters (cm)</option>
              <option value="mm">Millimeters (mm)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="ddrDpi">DPI</label>
            <select id="ddrDpi">
              <option value="100" ${initDpi === 100 ? 'selected' : ''}>100 DPI</option>
              <option value="200" ${initDpi === 200 || !initDpi ? 'selected' : ''}>200 DPI</option>
              <option value="300" ${initDpi === 300 ? 'selected' : ''}>300 DPI</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="ddrW">Width</label>
            <input id="ddrW" type="number" step="any" min="1" value="${initW}" />
          </div>
          <div class="form-group">
            <label for="ddrH">Height</label>
            <input id="ddrH" type="number" step="any" min="1" value="${initH}" />
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:13px;">
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input id="ddrLock" type="checkbox" /> Keep original aspect ratio
          </label>
          <span id="ddrPxPreview" style="color:var(--muted);"></span>
        </div>

        <button id="ddrApplyBtn" class="btn-primary full-width" type="button" disabled>
          Resize &amp; Set DPI
        </button>
      </div>

      <div id="ddrPreviewArea" class="panel hidden">
        <div class="preview-grid">
          <div class="preview-box">
            <div><b>Before</b></div>
            <img id="ddrBeforeImg" alt="Original" />
            <div id="ddrBeforeInfo" class="preview-stats"></div>
          </div>
          <div class="preview-box">
            <div><b>After</b></div>
            <img id="ddrAfterImg" alt="Resized" />
            <div id="ddrAfterInfo" class="preview-stats"></div>
          </div>
        </div>
        <button id="ddrSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">
          Save Resized JPG
        </button>
      </div>

      <div id="ddrChecker"></div>
    `;

    let selectedFile = null;
    let outputBlob = null;
    let origAspect = 1;
    let lastBeforeUrl = null;
    let lastAfterUrl = null;

    const fileInput = document.getElementById('ddrFileInput');
    const unitSel = document.getElementById('ddrUnit');
    const dpiSel = document.getElementById('ddrDpi');
    const wInput = document.getElementById('ddrW');
    const hInput = document.getElementById('ddrH');
    const lockChk = document.getElementById('ddrLock');
    const pxPreview = document.getElementById('ddrPxPreview');
    const applyBtn = document.getElementById('ddrApplyBtn');
    const saveBtn = document.getElementById('ddrSaveBtn');

    function revokeUrls() {
      if (lastBeforeUrl) {
        URL.revokeObjectURL(lastBeforeUrl);
        lastBeforeUrl = null;
      }
      if (lastAfterUrl) {
        URL.revokeObjectURL(lastAfterUrl);
        lastAfterUrl = null;
      }
    }

    function toPixels(val, unit, dpi) {
      if (unit === 'cm') return Math.max(1, Math.round((val / 2.54) * dpi));
      if (unit === 'mm') return Math.max(1, Math.round((val / 25.4) * dpi));
      return Math.max(1, Math.round(val));
    }

    function updatePxLabel() {
      const unit = unitSel.value;
      const dpi = Number(dpiSel.value) || 200;
      const pw = toPixels(Number(wInput.value) || 1, unit, dpi);
      const ph = toPixels(Number(hInput.value) || 1, unit, dpi);
      pxPreview.textContent = `Output: ${pw} × ${ph} px`;
    }

    async function decodeSafe(file) {
      if (typeof createImageBitmap === 'function') {
        try {
          const opts = file.size > 1500000 ? { resizeWidth: 1600, resizeQuality: 'high' } : undefined;
          const bmp = await createImageBitmap(file, opts);
          return { source: bmp, w: bmp.width, h: bmp.height, isBitmap: true };
        } catch (e) {
          // Fallback below
        }
      }
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          resolve({ source: img, w: img.naturalWidth, h: img.naturalHeight, isBitmap: false });
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          reject(new Error('Could not read image'));
        };
        img.src = url;
      });
    }

    fileInput.onchange = async function () {
      if (fileInput.files && fileInput.files[0]) {
        selectedFile = fileInput.files[0];
        applyBtn.disabled = false;
        try {
          const d = await decodeSafe(selectedFile);
          origAspect = d.w / d.h;
          if (d.isBitmap && d.source.close) d.source.close();
        } catch (e) {
          origAspect = 1;
        }
      }
    };

    unitSel.onchange = function () {
      if (unitSel.value === 'cm') {
        wInput.value = '3.5';
        hInput.value = '4.5';
      } else if (unitSel.value === 'mm') {
        wInput.value = '35';
        hInput.value = '45';
      } else {
        wInput.value = rule.minWidth || 200;
        hInput.value = rule.minHeight || 230;
      }
      updatePxLabel();
    };

    dpiSel.onchange = updatePxLabel;

    wInput.oninput = function () {
      if (lockChk.checked && origAspect > 0) {
        hInput.value = Number(((Number(wInput.value) || 1) / origAspect).toFixed(2));
      }
      updatePxLabel();
    };

    hInput.oninput = function () {
      if (lockChk.checked && origAspect > 0) {
        wInput.value = Number(((Number(hInput.value) || 1) * origAspect).toFixed(2));
      }
      updatePxLabel();
    };

    updatePxLabel();

    applyBtn.onclick = async function () {
      if (!selectedFile) return;
      applyBtn.disabled = true;
      applyBtn.textContent = 'Resizing...';

      try {
        const unit = unitSel.value;
        const dpi = Number(dpiSel.value) || 200;
        const targetW = Math.min(4000, toPixels(Number(wInput.value) || 200, unit, dpi));
        const targetH = Math.min(4000, toPixels(Number(hInput.value) || 230, unit, dpi));

        const decoded = await decodeSafe(selectedFile);
        const origW = decoded.w;
        const origH = decoded.h;

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(decoded.source, 0, 0, targetW, targetH);
        if (decoded.isBitmap && decoded.source.close) decoded.source.close();

        const rawBlob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
        canvas.width = 0;
        canvas.height = 0;

        outputBlob = LKResultChecker.setJpegDpi(await rawBlob.arrayBuffer(), dpi);

        revokeUrls();
        lastBeforeUrl = URL.createObjectURL(selectedFile);
        lastAfterUrl = URL.createObjectURL(outputBlob);

        document.getElementById('ddrBeforeImg').src = lastBeforeUrl;
        document.getElementById('ddrAfterImg').src = lastAfterUrl;
        document.getElementById('ddrBeforeInfo').textContent =
          `${(selectedFile.size / 1024).toFixed(1)} KB · ${origW}×${origH}px`;
        document.getElementById('ddrAfterInfo').textContent =
          `${(outputBlob.size / 1024).toFixed(1)} KB · ${targetW}×${targetH}px · ${dpi} DPI`;

        document.getElementById('ddrPreviewArea').classList.remove('hidden');

        const outBytes = new Uint8Array(await outputBlob.arrayBuffer());
        LKResultChecker.render(
          document.getElementById('ddrChecker'),
          {
            bytes: outputBlob.size,
            width: targetW,
            height: targetH,
            dpi: LKResultChecker.getJpegDpi(outBytes),
            format: 'JPEG'
          },
          'photo'
        );
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        applyBtn.disabled = false;
        applyBtn.textContent = 'Resize & Set DPI';
      }
    };

    saveBtn.onclick = function () {
      if (!outputBlob) return;
      LKSaveFile.save(outputBlob, `localkit_resized_${Date.now()}.jpg`);
    };
  }
};

