window.LKTools = window.LKTools || {};

window.LKTools.signatureCleaner = {
  id: 'signature-cleaner',
  tab: 'photo',
  icon: '✍️',
  name: 'Signature Cleaner',
  desc: 'Whiten paper background & resize to preset.',

  render(container) {
    const sigRule = LKPresets.getActive().signature || { minKb: 10, maxKb: 20 };

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="sigFileInput" type="file" accept="image/*" />
          <span>✍️ Tap to Choose Signature Photo</span>
        </label>
        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="sigThresh">Paper Whiten Level (100–230)</label>
            <input id="sigThresh" type="range" min="100" max="230" value="165" />
          </div>
          <div class="form-group">
            <label for="sigMaxKb">Target Max KB</label>
            <input id="sigMaxKb" type="number" min="4" max="300" value="${sigRule.maxKb || 20}" />
          </div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;">
          <input id="sigSaveLocal" type="checkbox" checked /> Save for Self-Attested Stamp tool
        </label>
        <button id="sigRunBtn" class="btn-primary full-width" type="button" disabled>Clean &amp; Resize Signature</button>
      </div>

      <div id="sigPreview" class="panel hidden">
        <div class="preview-box">
          <img id="sigImg" alt="Cleaned Signature" />
          <div id="sigInfo" class="preview-stats"></div>
        </div>
        <button id="sigSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Signature JPG</button>
      </div>
      <div id="sigChecker"></div>
    `;

    let selectedFile = null;
    let outputBlob = null;
    let lastUrl = null;
    const fileInput = document.getElementById('sigFileInput');
    const runBtn = document.getElementById('sigRunBtn');

    fileInput.onchange = function () {
      if (fileInput.files && fileInput.files[0]) {
        selectedFile = fileInput.files[0];
        runBtn.disabled = false;
      }
    };

    runBtn.onclick = async function () {
      if (!selectedFile) return;
      runBtn.disabled = true;
      try {
        const thresh = Number(document.getElementById('sigThresh').value) || 165;
        const maxKb = Math.max(4, Number(document.getElementById('sigMaxKb').value) || 20);

        const decoded = await LKImageUtils.decodeSafe(selectedFile, 1000);
        const c = document.createElement('canvas');
        c.width = decoded.w;
        c.height = decoded.h;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(decoded.source, 0, 0);
        LKImageUtils.closeDecoded(decoded);

        // Whiten light paper pixels & find ink bounding box
        const imgData = ctx.getImageData(0, 0, c.width, c.height);
        const d = imgData.data;
        let minX = c.width, minY = c.height, maxX = 0, maxY = 0;

        for (let y = 0; y < c.height; y++) {
          for (let x = 0; x < c.width; x++) {
            const i = (y * c.width + x) * 4;
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (lum > thresh) {
              d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
            } else {
              // Darken ink slightly for crispness
              d[i] = Math.max(0, d[i] - 35);
              d[i + 1] = Math.max(0, d[i + 1] - 35);
              d[i + 2] = Math.max(0, d[i + 2] - 35);
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);

        // Auto-crop to signature with small padding
        let work = c;
        if (maxX > minX && maxY > minY) {
          const pad = 12;
          const sx = Math.max(0, minX - pad);
          const sy = Math.max(0, minY - pad);
          const sw = Math.min(c.width - sx, maxX - minX + pad * 2);
          const sh = Math.min(c.height - sy, maxY - minY + pad * 2);

          const dstW = sigRule.minWidth > 0 && sigRule.minWidth === sigRule.maxWidth ? sigRule.minWidth : sw;
          const dstH = sigRule.minHeight > 0 && sigRule.minHeight === sigRule.maxHeight ? sigRule.minHeight : sh;
          work = document.createElement('canvas');
          work.width = dstW;
          work.height = dstH;
          const wctx = work.getContext('2d');
          wctx.fillStyle = '#ffffff';
          wctx.fillRect(0, 0, dstW, dstH);
          wctx.drawImage(c, sx, sy, sw, sh, 0, 0, dstW, dstH);
          c.width = 0; c.height = 0;
        }

        if (document.getElementById('sigSaveLocal').checked) {
          LKStorage.set('saved_signature', work.toDataURL('image/png'));
        }

        const res = await LKImageUtils.compressCanvasToKb(work, maxKb, sigRule.dpi || 200);
        outputBlob = LKImageUtils.padToMinKb(res.blob, sigRule.minKb || 4);

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('sigImg').src = lastUrl;
        document.getElementById('sigInfo').textContent = `${(outputBlob.size / 1024).toFixed(1)} KB · ${res.width}×${res.height}px`;
        document.getElementById('sigPreview').classList.remove('hidden');

        const bytes = new Uint8Array(await outputBlob.arrayBuffer());
        LKResultChecker.render(document.getElementById('sigChecker'), {
          bytes: outputBlob.size,
          width: res.width,
          height: res.height,
          dpi: LKResultChecker.getJpegDpi(bytes),
          format: 'JPEG'
        }, 'signature');
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
      }
    };

    document.getElementById('sigSaveBtn').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_signature_${Date.now()}.jpg`);
    };
  }
};

