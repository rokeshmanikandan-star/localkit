window.LKTools = window.LKTools || {};

window.LKTools.passportSheet = {
  id: 'passport-sheet',
  tab: 'photo',
  icon: '🪪',
  name: 'Passport Print Sheet',
  desc: 'Tile 6–12 photos on A4 or 4×6 with cut lines.',

  render(container) {
    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="psFileInput" type="file" accept="image/*" />
          <span>🪪 Tap to Choose Passport Photo</span>
        </label>
        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="psPaper">Paper Size</label>
            <select id="psPaper">
              <option value="4x6">4 × 6 inch (Lab Print)</option>
              <option value="a4">A4 Sheet</option>
            </select>
          </div>
          <div class="form-group">
            <label for="psCount">Copies</label>
            <select id="psCount">
              <option value="6">6 Copies</option>
              <option value="8" selected>8 Copies</option>
              <option value="12">12 Copies</option>
            </select>
          </div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;">
          <input id="psCutLines" type="checkbox" checked /> Draw dashed cut lines
        </label>
        <button id="psRunBtn" class="btn-primary full-width" type="button" disabled>Generate Print Sheet</button>
      </div>

      <div id="psPreview" class="panel hidden">
        <div class="preview-box">
          <img id="psImg" alt="Print Sheet" />
          <div id="psInfo" class="preview-stats"></div>
        </div>
        <div class="form-row" style="margin-top:12px;">
          <button id="psSaveJpg" class="btn-primary" type="button">Save JPG</button>
          <button id="psSavePdf" class="btn-secondary" type="button">Save PDF</button>
        </div>
      </div>
      <div id="psChecker"></div>
    `;

    let selectedFile = null, outputBlob = null, sheetW = 0, sheetH = 0, paperType = '4x6', lastUrl = null;
    const fileInput = document.getElementById('psFileInput');
    const runBtn = document.getElementById('psRunBtn');

    fileInput.onchange = function () {
      if (fileInput.files && fileInput.files[0]) { selectedFile = fileInput.files[0]; runBtn.disabled = false; }
    };

    runBtn.onclick = async function () {
      if (!selectedFile) return;
      runBtn.disabled = true;
      try {
        paperType = document.getElementById('psPaper').value;
        const count = Number(document.getElementById('psCount').value) || 8;
        const drawLines = document.getElementById('psCutLines').checked;

        // 200 DPI sheet for fast mobile memory & sharp lab printing
        const DPI = 200;
        sheetW = paperType === 'a4' ? Math.round(8.27 * DPI) : Math.round(6 * DPI);
        sheetH = paperType === 'a4' ? Math.round(11.69 * DPI) : Math.round(4 * DPI);
        const photoW = Math.round((3.5 / 2.54) * DPI); // 3.5 cm
        const photoH = Math.round((4.5 / 2.54) * DPI); // 4.5 cm
        const gap = 16;

        const cols = Math.max(1, Math.floor((sheetW - gap) / (photoW + gap)));
        const decoded = await LKImageUtils.decodeSafe(selectedFile, 800);

        const c = document.createElement('canvas');
        c.width = sheetW;
        c.height = sheetH;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sheetW, sheetH);

        for (let i = 0; i < count; i++) {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = gap + col * (photoW + gap);
          const y = gap + row * (photoH + gap);
          if (y + photoH > sheetH) break;

          ctx.drawImage(decoded.source, x, y, photoW, photoH);
          if (drawLines) {
            ctx.save();
            ctx.strokeStyle = '#9ca3af';
            ctx.setLineDash([6, 4]);
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x, y, photoW, photoH);
            ctx.restore();
          }
        }
        LKImageUtils.closeDecoded(decoded);

        const raw = await LKImageUtils.canvasToBlob(c, 'image/jpeg', 0.92);
        outputBlob = LKResultChecker.setJpegDpi(await raw.arrayBuffer(), DPI);
        c.width = 0; c.height = 0;

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('psImg').src = lastUrl;
        document.getElementById('psInfo').textContent =
          `${(outputBlob.size / 1024).toFixed(1)} KB · ${sheetW}×${sheetH}px · ${DPI} DPI`;
        document.getElementById('psPreview').classList.remove('hidden');

        LKResultChecker.render(document.getElementById('psChecker'), {
          bytes: outputBlob.size,
          width: sheetW,
          height: sheetH,
          dpi: DPI,
          format: 'JPEG'
        }, 'photo');
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
      }
    };

    document.getElementById('psSaveJpg').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_sheet_${paperType}.jpg`);
    };

    document.getElementById('psSavePdf').onclick = async function () {
      if (!outputBlob) return;
      const jpegBytes = new Uint8Array(await outputBlob.arrayBuffer());
      const pageWpt = paperType === 'a4' ? 595 : 432;
      const pageHpt = paperType === 'a4' ? 842 : 288;
      const pdfBlob = LKImageUtils.wrapJpegAsPdf(jpegBytes, sheetW, sheetH, pageWpt, pageHpt);
      LKSaveFile.save(pdfBlob, `localkit_sheet_${paperType}.pdf`);
    };
  }
};

