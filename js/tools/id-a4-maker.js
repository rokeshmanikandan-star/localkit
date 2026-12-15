window.LKTools = window.LKTools || {};

window.LKTools.idA4Maker = {
  id: 'id-a4-maker',
  tab: 'pdf',
  icon: '🆔',
  name: 'ID Front + Back A4',
  desc: 'Place front & back ID card on one A4 page.',

  render(container) {
    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <label class="file-drop">
            <input id="idFrontInput" type="file" accept="image/*" />
            <span id="idFrontLbl">🪪 1. Front Side</span>
          </label>
          <label class="file-drop">
            <input id="idBackInput" type="file" accept="image/*" />
            <span id="idBackLbl">🪪 2. Back Side</span>
          </label>
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin:12px 0;">
          <input id="idBorder" type="checkbox" checked /> Draw light border around card
        </label>
        <button id="idRunBtn" class="btn-primary full-width" type="button" disabled>Create A4 Sheet</button>
      </div>

      <div id="idPreview" class="panel hidden">
        <div class="preview-box">
          <img id="idImg" alt="A4 ID Sheet" />
          <div id="idInfo" class="preview-stats"></div>
        </div>
        <div class="form-row" style="margin-top:12px;">
          <button id="idSavePdf" class="btn-primary" type="button">Save PDF</button>
          <button id="idSaveJpg" class="btn-secondary" type="button">Save JPG</button>
        </div>
      </div>
      <div id="idChecker"></div>
    `;

    let frontFile = null, backFile = null, jpgBlob = null, pdfBlob = null, lastUrl = null;
    const runBtn = document.getElementById('idRunBtn');
    const checkReady = () => { runBtn.disabled = !(frontFile && backFile); };

    document.getElementById('idFrontInput').onchange = (e) => {
      if (e.target.files[0]) { frontFile = e.target.files[0]; document.getElementById('idFrontLbl').textContent = '✅ Front Ready'; checkReady(); }
    };
    document.getElementById('idBackInput').onchange = (e) => {
      if (e.target.files[0]) { backFile = e.target.files[0]; document.getElementById('idBackLbl').textContent = '✅ Back Ready'; checkReady(); }
    };

    runBtn.onclick = async function () {
      runBtn.disabled = true;
      runBtn.textContent = 'Creating A4...';
      try {
        const drawBorder = document.getElementById('idBorder').checked;
        // 200 DPI A4 canvas (1654 x 2339 px)
        const DPI = 200;
        const a4W = Math.round(8.27 * DPI);
        const a4H = Math.round(11.69 * DPI);
        // Standard ID card size: 85.6mm x 53.98mm
        const cardW = Math.round((85.6 / 25.4) * DPI);
        const cardH = Math.round((53.98 / 25.4) * DPI);

        const fDec = await LKImageUtils.decodeSafe(frontFile, 1200);
        const bDec = await LKImageUtils.decodeSafe(backFile, 1200);

        const c = document.createElement('canvas');
        c.width = a4W;
        c.height = a4H;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, a4W, a4H);

        const x = Math.round((a4W - cardW) / 2);
        const y1 = Math.round(a4H * 0.18);
        const y2 = y1 + cardH + Math.round(DPI * 0.6);

        // Crop to fit (no stretching) when the photo is not card-shaped
        function drawCover(dec, dx, dy, dw, dh) {
          const targetRatio = dw / dh;
          const srcRatio = dec.w / dec.h;
          let sx = 0, sy = 0, sw = dec.w, sh = dec.h;
          if (srcRatio > targetRatio) {
            sw = Math.round(dec.h * targetRatio);
            sx = Math.round((dec.w - sw) / 2);
          } else if (srcRatio < targetRatio) {
            sh = Math.round(dec.w / targetRatio);
            sy = Math.round((dec.h - sh) / 2);
          }
          ctx.drawImage(dec.source, sx, sy, sw, sh, dx, dy, dw, dh);
        }
        drawCover(fDec, x, y1, cardW, cardH);
        drawCover(bDec, x, y2, cardW, cardH);
        LKImageUtils.closeDecoded(fDec);
        LKImageUtils.closeDecoded(bDec);

        if (drawBorder) {
          ctx.strokeStyle = '#9ca3af';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y1, cardW, cardH);
          ctx.strokeRect(x, y2, cardW, cardH);
        }

        const rawJpg = await LKImageUtils.canvasToBlob(c, 'image/jpeg', 0.9);
        jpgBlob = LKResultChecker.setJpegDpi(await rawJpg.arrayBuffer(), DPI);
        c.width = 0;
        c.height = 0;

        // Build A4 PDF via PDFLib
        const pdfDoc = await PDFLib.PDFDocument.create();
        const page = pdfDoc.addPage([595.28, 841.89]);
        const embedded = await pdfDoc.embedJpg(await jpgBlob.arrayBuffer());
        page.drawImage(embedded, { x: 0, y: 0, width: 595.28, height: 841.89 });
        pdfBlob = new Blob([await pdfDoc.save()], { type: 'application/pdf' });

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(jpgBlob);
        document.getElementById('idImg').src = lastUrl;
        document.getElementById('idInfo').textContent =
          `JPG: ${(jpgBlob.size / 1024).toFixed(1)} KB · PDF: ${(pdfBlob.size / 1024).toFixed(1)} KB · A4 (${a4W}×${a4H}px)`;
        document.getElementById('idPreview').classList.remove('hidden');

        LKResultChecker.render(document.getElementById('idChecker'), {
          bytes: jpgBlob.size,
          width: a4W,
          height: a4H,
          dpi: DPI,
          format: 'JPEG'
        }, 'photo');
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = 'Create A4 Sheet';
      }
    };

    document.getElementById('idSavePdf').onclick = () => {
      if (pdfBlob) LKSaveFile.save(pdfBlob, `localkit_id_a4_${Date.now()}.pdf`);
    };
    document.getElementById('idSaveJpg').onclick = () => {
      if (jpgBlob) LKSaveFile.save(jpgBlob, `localkit_id_a4_${Date.now()}.jpg`);
    };
  }
};
