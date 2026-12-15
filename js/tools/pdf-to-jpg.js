window.LKTools = window.LKTools || {};

window.LKTools.pdfToJpg = {
  id: 'pdf-to-jpg',
  tab: 'pdf',
  icon: '🖼️',
  name: 'PDF to JPG',
  desc: 'Export PDF pages as JPG (or ZIP if >3 pages).',

  render(container) {
    if (window.pdfjsLib) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
    }

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="ptjFileInput" type="file" accept="application/pdf" />
          <span id="ptjLabel">📄 Tap to Choose PDF</span>
        </label>

        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="ptjPages">Pages (e.g. all or 1-3,5)</label>
            <input id="ptjPages" type="text" value="all" />
          </div>
          <div class="form-group">
            <label for="ptjQuality">Quality / Scale</label>
            <select id="ptjQuality">
              <option value="1.5|0.85">Standard (150 DPI, Fast)</option>
              <option value="2.0|0.92" selected>High (200 DPI, Clear)</option>
              <option value="1.0|0.75">Compact (Small KB)</option>
            </select>
          </div>
        </div>
        <button id="ptjRunBtn" class="btn-primary full-width" type="button" disabled>Convert to JPG</button>
        <div id="ptjStatus" style="margin-top:8px;font-size:13px;color:var(--muted);"></div>
      </div>

      <div id="ptjPreview" class="panel hidden">
        <div id="ptjSummary" class="preview-stats" style="margin-bottom:10px;"></div>
        <div id="ptjThumbs" style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;"></div>
        <button id="ptjSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Output</button>
      </div>
      <div id="ptjChecker"></div>
    `;

    let srcFile = null;
    let totalPages = 0;
    let results = []; // { name, blob, w, h }
    let thumbUrls = [];

    const runBtn = document.getElementById('ptjRunBtn');
    const saveBtn = document.getElementById('ptjSaveBtn');

    function revokeThumbs() {
      thumbUrls.forEach((u) => URL.revokeObjectURL(u));
      thumbUrls = [];
    }

    // Minimal uncompressed ZIP builder (no external library)
    function crc32(bytes) {
      let c = 0xffffffff;
      for (let i = 0; i < bytes.length; i++) {
        c ^= bytes[i];
        for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
      }
      return (c ^ 0xffffffff) >>> 0;
    }

    async function buildZip(items) {
      const enc = new TextEncoder();
      const parts = [];
      const cd = [];
      let offset = 0;

      for (let i = 0; i < items.length; i++) {
        const data = new Uint8Array(await items[i].blob.arrayBuffer());
        const nameBytes = enc.encode(items[i].name);
        const crc = crc32(data);

        const lh = new ArrayBuffer(30);
        const lv = new DataView(lh);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0, true);
        lv.setUint16(8, 0, true);
        lv.setUint16(10, 0, true);
        lv.setUint16(12, 0, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, data.length, true);
        lv.setUint32(22, data.length, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);

        parts.push(new Uint8Array(lh), nameBytes, data);

        const ch = new ArrayBuffer(46);
        const cv = new DataView(ch);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, 0, true);
        cv.setUint16(14, 0, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, data.length, true);
        cv.setUint32(24, data.length, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);

        cd.push(new Uint8Array(ch), nameBytes);
        offset += 30 + nameBytes.length + data.length;
      }

      const cdSize = cd.reduce((s, a) => s + a.length, 0);
      const eocd = new ArrayBuffer(22);
      const ev = new DataView(eocd);
      ev.setUint32(0, 0x06054b50, true);
      ev.setUint16(4, 0, true);
      ev.setUint16(6, 0, true);
      ev.setUint16(8, items.length, true);
      ev.setUint16(10, items.length, true);
      ev.setUint32(12, cdSize, true);
      ev.setUint32(16, offset, true);
      ev.setUint16(20, 0, true);

      return new Blob(parts.concat(cd, [new Uint8Array(eocd)]), { type: 'application/zip' });
    }

    function parsePages(str, max) {
      if (!str || str.toLowerCase() === 'all') {
        return Array.from({ length: max }, (_, i) => i + 1);
      }
      const out = [];
      str.split(',').forEach((part) => {
        const p = part.trim();
        if (p.includes('-')) {
          const [a, b] = p.split('-').map((n) => parseInt(n, 10));
          if (!isNaN(a) && !isNaN(b)) {
            for (let k = Math.max(1, a); k <= Math.min(max, b); k++) out.push(k);
          }
        } else {
          const n = parseInt(p, 10);
          if (!isNaN(n) && n >= 1 && n <= max) out.push(n);
        }
      });
      return Array.from(new Set(out));
    }

    document.getElementById('ptjFileInput').onchange = async function (e) {
      if (!e.target.files || !e.target.files[0]) return;
      srcFile = e.target.files[0];
      let doc = null;
      try {
        const data = new Uint8Array(await srcFile.arrayBuffer());
        doc = await pdfjsLib.getDocument({ data }).promise;
        totalPages = doc.numPages;
        document.getElementById('ptjLabel').textContent = `✅ ${srcFile.name} (${totalPages} pages)`;
        runBtn.disabled = false;
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        if (doc && doc.destroy) doc.destroy();
      }
    };

    runBtn.onclick = async function () {
      if (!srcFile) return;
      const list = parsePages(document.getElementById('ptjPages').value.trim(), totalPages);
      if (!list.length) {
        LKSaveFile.showToast('No valid pages selected.');
        return;
      }

      runBtn.disabled = true;
      revokeThumbs();
      results = [];
      const status = document.getElementById('ptjStatus');
      const [scaleStr, qualStr] = document.getElementById('ptjQuality').value.split('|');
      const scale = Number(scaleStr) || 1.5;
      const qual = Number(qualStr) || 0.85;

      let doc = null;
      try {
        const data = new Uint8Array(await srcFile.arrayBuffer());
        doc = await pdfjsLib.getDocument({ data }).promise;
        const thumbsEl = document.getElementById('ptjThumbs');
        thumbsEl.innerHTML = '';

        for (let i = 0; i < list.length; i++) {
          const pNum = list[i];
          status.textContent = `Converting page ${pNum} (${i + 1}/${list.length})...`;
          const page = await doc.getPage(pNum);
          const vp = page.getViewport({ scale });
          const c = document.createElement('canvas');
          c.width = Math.round(vp.width);
          c.height = Math.round(vp.height);
          const ctx = c.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport: vp }).promise;

          const blob = await LKImageUtils.canvasToBlob(c, 'image/jpeg', qual);
          const w = c.width, h = c.height;
          c.width = 0;
          c.height = 0;
          if (page.cleanup) page.cleanup();

          const name = `page_${pNum}.jpg`;
          results.push({ name, blob, w, h });
          const u = URL.createObjectURL(blob);
          thumbUrls.push(u);

          const box = document.createElement('div');
          box.className = 'preview-box';
          box.innerHTML = `<img src="${u}" alt="${name}" /><div class="preview-stats">${name} · ${(blob.size / 1024).toFixed(0)} KB</div>`;
          thumbsEl.appendChild(box);
        }

        const totalKb = results.reduce((s, r) => s + r.blob.size, 0) / 1024;
        document.getElementById('ptjSummary').textContent =
          `Converted ${results.length} page(s) · Total: ${totalKb.toFixed(1)} KB`;
        saveBtn.textContent = results.length > 3 ? `Save ZIP (${results.length} JPGs)` : `Save ${results.length} JPG File(s)`;
        document.getElementById('ptjPreview').classList.remove('hidden');
        status.textContent = 'Done!';

        LKResultChecker.render(document.getElementById('ptjChecker'), {
          bytes: results[0].blob.size,
          width: results[0].w,
          height: results[0].h,
          dpi: 0,
          format: 'JPEG'
        }, 'photo');
      } catch (err) {
        status.textContent = 'Error: ' + err.message;
      } finally {
        if (doc && doc.destroy) doc.destroy();
        runBtn.disabled = false;
      }
    };

    saveBtn.onclick = async function () {
      if (!results.length) return;
      if (results.length > 3) {
        const zipBlob = await buildZip(results);
        LKSaveFile.save(zipBlob, `localkit_pages_${Date.now()}.zip`);
      } else {
        for (let i = 0; i < results.length; i++) {
          await LKSaveFile.save(results[i].blob, `localkit_${results[i].name}`);
        }
      }
    };
  }
};
