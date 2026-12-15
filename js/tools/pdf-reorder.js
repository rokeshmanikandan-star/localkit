window.LKTools = window.LKTools || {};

window.LKTools.pdfReorder = {
  id: 'pdf-reorder',
  tab: 'pdf',
  icon: '🔀',
  name: 'Reorder / Rotate / Delete',
  desc: 'Move, rotate 90°, or delete PDF pages.',

  render(container) {
    if (window.pdfjsLib) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
    }

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="prFileInput" type="file" accept="application/pdf" />
          <span>📄 Tap to Choose PDF</span>
        </label>
        <div id="prStatus" style="margin-top:8px;font-size:13px;color:var(--muted);"></div>
      </div>

      <div id="prGridPanel" class="panel hidden">
        <div id="prPageGrid" style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;"></div>
        <button id="prBuildBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Updated PDF</button>
      </div>

      <div id="prChecker"></div>
    `;

    let srcFile = null;
    let pages = []; // { origIndex, rot, thumbUrl }

    function revokeThumbs() {
      pages.forEach((p) => {
        if (p.thumbUrl) URL.revokeObjectURL(p.thumbUrl);
      });
    }

    function renderPages() {
      const grid = document.getElementById('prPageGrid');
      grid.innerHTML = '';
      pages.forEach((p, idx) => {
        const card = document.createElement('div');
        card.style.cssText = 'border:1px solid var(--border);border-radius:10px;padding:8px;background:var(--bg);text-align:center;';
        card.innerHTML = `
          <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Page ${p.origIndex + 1} (${p.rot}°)</div>
          <img src="${p.thumbUrl}" style="max-width:100%;max-height:130px;border-radius:4px;transform:rotate(${p.rot}deg);transition:transform 0.2s;" alt="Page" />
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:8px;">
            <button type="button" class="btn-small" data-act="left">◀</button>
            <button type="button" class="btn-small" data-act="right">▶</button>
            <button type="button" class="btn-small" data-act="rot">↻</button>
            <button type="button" class="btn-small" data-act="del">✕</button>
          </div>
        `;
        card.querySelector('[data-act="left"]').onclick = () => {
          if (idx === 0) return;
          [pages[idx - 1], pages[idx]] = [pages[idx], pages[idx - 1]];
          renderPages();
        };
        card.querySelector('[data-act="right"]').onclick = () => {
          if (idx >= pages.length - 1) return;
          [pages[idx + 1], pages[idx]] = [pages[idx], pages[idx + 1]];
          renderPages();
        };
        card.querySelector('[data-act="rot"]').onclick = () => {
          p.rot = (p.rot + 90) % 360;
          renderPages();
        };
        card.querySelector('[data-act="del"]').onclick = () => {
          if (pages.length <= 1) {
            LKSaveFile.showToast('At least 1 page must remain.');
            return;
          }
          if (p.thumbUrl) URL.revokeObjectURL(p.thumbUrl);
          pages.splice(idx, 1);
          renderPages();
        };
        grid.appendChild(card);
      });
    }

    document.getElementById('prFileInput').onchange = async function (e) {
      if (!e.target.files || !e.target.files[0]) return;
      srcFile = e.target.files[0];
      revokeThumbs();
      pages = [];
      const status = document.getElementById('prStatus');
      status.textContent = 'Rendering page thumbnails...';

      let pdfJsDoc = null;
      try {
        const data = new Uint8Array(await srcFile.arrayBuffer());
        pdfJsDoc = await pdfjsLib.getDocument({ data }).promise;
        const total = pdfJsDoc.numPages;

        for (let i = 1; i <= total; i++) {
          status.textContent = `Rendering page ${i} of ${total}...`;
          const page = await pdfJsDoc.getPage(i);
          const vp = page.getViewport({ scale: 0.4 });
          const c = document.createElement('canvas');
          c.width = Math.round(vp.width);
          c.height = Math.round(vp.height);
          await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
          const blob = await LKImageUtils.canvasToBlob(c, 'image/jpeg', 0.7);
          c.width = 0;
          c.height = 0;
          if (page.cleanup) page.cleanup();

          pages.push({ origIndex: i - 1, rot: 0, thumbUrl: URL.createObjectURL(blob) });
        }
        status.textContent = `Loaded ${total} pages. Use buttons to reorder, rotate, or delete.`;
        document.getElementById('prGridPanel').classList.remove('hidden');
        renderPages();
      } catch (err) {
        status.textContent = 'Error: ' + err.message;
      } finally {
        if (pdfJsDoc && pdfJsDoc.destroy) pdfJsDoc.destroy();
      }
    };

    document.getElementById('prBuildBtn').onclick = async function () {
      if (!srcFile || !pages.length) return;
      const btn = this;
      btn.disabled = true;
      btn.textContent = 'Saving PDF...';
      try {
        const buf = await srcFile.arrayBuffer();
        const src = await PDFLib.PDFDocument.load(buf);
        const out = await PDFLib.PDFDocument.create();
        const indices = pages.map((p) => p.origIndex);
        const copied = await out.copyPages(src, indices);

        copied.forEach((p, idx) => {
          const addRot = pages[idx].rot;
          if (addRot) {
            const cur = p.getRotation().angle || 0;
            p.setRotation(PDFLib.degrees((cur + addRot) % 360));
          }
          out.addPage(p);
        });

        const outBytes = await out.save();
        const blob = new Blob([outBytes], { type: 'application/pdf' });

        document.getElementById('prChecker').innerHTML = `
          <div class="checker-card">
            <h3 class="checker-title">Result Checker (PDF)</h3>
            <div class="checker-row">
              <span>Before: <b>${(srcFile.size / 1024).toFixed(1)} KB</b> → After: <b>${(blob.size / 1024).toFixed(1)} KB</b></span>
              <span class="status-ok">✅ Ready</span>
            </div>
            <div class="checker-row">
              <span>Final Pages: <b>${pages.length}</b> · Format: <b>PDF</b></span>
              <span class="status-ok">✅ Pass</span>
            </div>
          </div>
        `;
        LKSaveFile.save(blob, `localkit_edited_${Date.now()}.pdf`);
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Save Updated PDF';
      }
    };
  }
};
