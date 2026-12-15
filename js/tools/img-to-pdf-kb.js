window.LKTools = window.LKTools || {};

window.LKTools.imgToPdfKb = {
  id: 'img-to-pdf-kb',
  tab: 'pdf',
  icon: '📑',
  name: 'Image to PDF (KB)',
  desc: 'Combine images into one PDF under target KB.',

  render(container) {
    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="ipkFileInput" type="file" accept="image/*" multiple />
          <span>📷 Tap to Add Images (1 or more)</span>
        </label>
        <div id="ipkList" style="margin-top:10px;display:flex;flex-direction:column;gap:8px;"></div>

        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="ipkPageSize">Page Size</label>
            <select id="ipkPageSize">
              <option value="a4">A4 (Portrait)</option>
              <option value="fit">Fit to Image</option>
            </select>
          </div>
          <div class="form-group">
            <label for="ipkTargetKb">Target Max KB</label>
            <input id="ipkTargetKb" type="number" min="20" max="5000" value="300" />
          </div>
        </div>
        <button id="ipkRunBtn" class="btn-primary full-width" type="button" disabled>Build PDF Under Target KB</button>
      </div>

      <div id="ipkPreview" class="panel hidden">
        <div class="preview-box">
          <div><b>PDF Ready</b></div>
          <div id="ipkInfo" class="preview-stats"></div>
        </div>
        <button id="ipkSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save PDF</button>
      </div>
      <div id="ipkChecker"></div>
    `;

    let files = [];
    let outputBlob = null;
    let dragIdx = null;
    const listEl = document.getElementById('ipkList');
    const runBtn = document.getElementById('ipkRunBtn');

    function renderList() {
      listEl.innerHTML = '';
      runBtn.disabled = files.length === 0;
      files.forEach((f, idx) => {
        const row = document.createElement('div');
        row.draggable = true;
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px;border:1px solid var(--border);border-radius:10px;background:var(--bg);font-size:13px;';
        row.innerHTML = `
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">${idx + 1}. ${LKPresets.escapeHtml(f.name)} (${(f.size / 1024).toFixed(0)} KB)</span>
          <div style="display:flex;gap:4px;">
            <button type="button" class="btn-small" data-act="up">▲</button>
            <button type="button" class="btn-small" data-act="dn">▼</button>
            <button type="button" class="btn-small" data-act="rm">✕</button>
          </div>
        `;
        row.ondragstart = () => { dragIdx = idx; };
        row.ondragover = (e) => e.preventDefault();
        row.ondrop = (e) => {
          e.preventDefault();
          if (dragIdx === null || dragIdx === idx) return;
          const moved = files.splice(dragIdx, 1)[0];
          files.splice(idx, 0, moved);
          dragIdx = null;
          renderList();
        };
        row.querySelector('[data-act="up"]').onclick = () => {
          if (idx === 0) return;
          [files[idx - 1], files[idx]] = [files[idx], files[idx - 1]];
          renderList();
        };
        row.querySelector('[data-act="dn"]').onclick = () => {
          if (idx >= files.length - 1) return;
          [files[idx + 1], files[idx]] = [files[idx], files[idx + 1]];
          renderList();
        };
        row.querySelector('[data-act="rm"]').onclick = () => {
          files.splice(idx, 1);
          renderList();
        };
        listEl.appendChild(row);
      });
    }

    document.getElementById('ipkFileInput').onchange = function (e) {
      if (e.target.files && e.target.files.length) {
        files = files.concat(Array.from(e.target.files));
        e.target.value = '';
        renderList();
      }
    };

    async function buildPdfAt(quality, maxSide, pageMode) {
      const pdfDoc = await PDFLib.PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        const decoded = await LKImageUtils.decodeSafe(files[i], maxSide);
        const scale = Math.min(1, maxSide / Math.max(decoded.w, decoded.h));
        const w = Math.max(1, Math.round(decoded.w * scale));
        const h = Math.max(1, Math.round(decoded.h * scale));

        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(decoded.source, 0, 0, w, h);
        LKImageUtils.closeDecoded(decoded);

        const jpgBlob = await LKImageUtils.canvasToBlob(c, 'image/jpeg', quality);
        c.width = 0;
        c.height = 0;

        const jpgBytes = await jpgBlob.arrayBuffer();
        const img = await pdfDoc.embedJpg(jpgBytes);

        if (pageMode === 'a4') {
          const page = pdfDoc.addPage([595.28, 841.89]);
          const margin = 20;
          const maxW = 595.28 - margin * 2;
          const maxH = 841.89 - margin * 2;
          const r = Math.min(maxW / img.width, maxH / img.height);
          const dw = img.width * r;
          const dh = img.height * r;
          page.drawImage(img, {
            x: (595.28 - dw) / 2,
            y: (841.89 - dh) / 2,
            width: dw,
            height: dh
          });
        } else {
          const page = pdfDoc.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
      }
      const bytes = await pdfDoc.save();
      return new Blob([bytes], { type: 'application/pdf' });
    }

    runBtn.onclick = async function () {
      if (!files.length) return;
      runBtn.disabled = true;
      runBtn.textContent = 'Building PDF...';
      try {
        const targetKb = Math.max(20, Number(document.getElementById('ipkTargetKb').value) || 300);
        const targetBytes = targetKb * 1024;
        const pageMode = document.getElementById('ipkPageSize').value;
        const totalOrigKb = files.reduce((s, f) => s + f.size, 0) / 1024;

        const steps = [
          { q: 0.85, s: 1400 },
          { q: 0.65, s: 1200 },
          { q: 0.45, s: 1000 },
          { q: 0.30, s: 850 },
          { q: 0.20, s: 700 },
          { q: 0.12, s: 550 }
        ];

        let best = null;
        for (let i = 0; i < steps.length; i++) {
          const candidate = await buildPdfAt(steps[i].q, steps[i].s, pageMode);
          best = candidate;
          if (candidate.size <= targetBytes) break;
        }

        outputBlob = best;
        const finalKb = (outputBlob.size / 1024).toFixed(1);
        document.getElementById('ipkInfo').textContent =
          `Before: ${totalOrigKb.toFixed(1)} KB (${files.length} images) → After: ${finalKb} KB PDF`;
        document.getElementById('ipkPreview').classList.remove('hidden');

        const ok = outputBlob.size <= targetBytes;
        document.getElementById('ipkChecker').innerHTML = `
          <div class="checker-card">
            <h3 class="checker-title">Result Checker (PDF)</h3>
            <div class="checker-row">
              <span>File Size: <b>${finalKb} KB</b> (Target ≤ ${targetKb} KB)</span>
              <span class="${ok ? 'status-ok' : 'status-bad'}">${ok ? '✅ Pass' : '❌ Above Target'}</span>
            </div>
            <div class="checker-row">
              <span>Pages: <b>${files.length}</b> · Format: <b>PDF</b></span>
              <span class="status-ok">✅ Ready</span>
            </div>
          </div>
        `;
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = 'Build PDF Under Target KB';
      }
    };

    document.getElementById('ipkSaveBtn').onclick = function () {
      if (outputBlob) {
        const kb = Math.round(outputBlob.size / 1024);
        LKSaveFile.save(outputBlob, `localkit_images_${kb}kb.pdf`);
      }
    };
  }
};
