window.LKTools = window.LKTools || {};

window.LKTools.thumbDeclaration = {
  id: 'thumb-declaration',
  tab: 'photo',
  icon: '👍',
  name: 'Thumb & Declaration',
  desc: 'Resize thumb impression & handwritten declaration.',

  render(container) {
    const rule = LKPresets.getActive().thumb || { minKb: 10, maxKb: 50 };

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="tdFileInput" type="file" accept="image/*" />
          <span>👍 Tap to Choose Thumb / Declaration</span>
        </label>
        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="tdMode">Type</label>
            <select id="tdMode">
              <option value="thumb">Left Thumb Impression</option>
              <option value="decl">Handwritten Declaration</option>
            </select>
          </div>
          <div class="form-group">
            <label for="tdMaxKb">Max KB</label>
            <input id="tdMaxKb" type="number" min="5" max="300" value="${rule.maxKb || 50}" />
          </div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;">
          <input id="tdClean" type="checkbox" checked /> Clean &amp; whiten paper background
        </label>
        <button id="tdRunBtn" class="btn-primary full-width" type="button" disabled>Process &amp; Resize</button>
      </div>

      <div id="tdPreview" class="panel hidden">
        <div class="preview-box">
          <img id="tdImg" alt="Processed" />
          <div id="tdInfo" class="preview-stats"></div>
        </div>
        <button id="tdSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save JPG</button>
      </div>
      <div id="tdChecker"></div>
    `;

    let selectedFile = null, outputBlob = null, lastUrl = null;
    const fileInput = document.getElementById('tdFileInput');
    const runBtn = document.getElementById('tdRunBtn');

    fileInput.onchange = function () {
      if (fileInput.files && fileInput.files[0]) { selectedFile = fileInput.files[0]; runBtn.disabled = false; }
    };

    runBtn.onclick = async function () {
      if (!selectedFile) return;
      runBtn.disabled = true;
      try {
        const maxKb = Math.max(5, Number(document.getElementById('tdMaxKb').value) || 50);
        const clean = document.getElementById('tdClean').checked;
        const decoded = await LKImageUtils.decodeSafe(selectedFile, 1200);

        const dstW = rule.minWidth > 0 && rule.minWidth === rule.maxWidth ? rule.minWidth : decoded.w;
        const dstH = rule.minHeight > 0 && rule.minHeight === rule.maxHeight ? rule.minHeight : decoded.h;

        const c = document.createElement('canvas');
        c.width = dstW;
        c.height = dstH;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, dstW, dstH);
        ctx.drawImage(decoded.source, 0, 0, dstW, dstH);
        LKImageUtils.closeDecoded(decoded);

        if (clean) {
          const imgData = ctx.getImageData(0, 0, dstW, dstH);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (lum > 175) { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; }
          }
          ctx.putImageData(imgData, 0, 0);
        }

        const res = await LKImageUtils.compressCanvasToKb(c, maxKb, rule.dpi || 200);
        outputBlob = LKImageUtils.padToMinKb(res.blob, rule.minKb || 10);

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('tdImg').src = lastUrl;
        document.getElementById('tdInfo').textContent = `${(outputBlob.size / 1024).toFixed(1)} KB · ${res.width}×${res.height}px`;
        document.getElementById('tdPreview').classList.remove('hidden');

        const bytes = new Uint8Array(await outputBlob.arrayBuffer());
        LKResultChecker.render(document.getElementById('tdChecker'), {
          bytes: outputBlob.size,
          width: res.width,
          height: res.height,
          dpi: LKResultChecker.getJpegDpi(bytes),
          format: 'JPEG'
        }, 'thumb');
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
      }
    };

    document.getElementById('tdSaveBtn').onclick = function () {
      if (outputBlob) {
        const mode = document.getElementById('tdMode').value;
        LKSaveFile.save(outputBlob, `localkit_${mode}_${Date.now()}.jpg`);
      }
    };
  }
};

