window.LKTools = window.LKTools || {};

window.LKTools.formatConverter = {
  id: 'format-converter',
  tab: 'photo',
  icon: '🔄',
  name: 'Format Converter',
  desc: 'Convert PNG / WebP / HEIC to JPG or PNG.',

  render(container) {
    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="fcFileInput" type="file" accept="image/*" />
          <span>🔄 Tap to Choose Image (PNG, WebP, HEIC, JPG)</span>
        </label>
        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="fcTarget">Convert To</label>
            <select id="fcTarget">
              <option value="image/jpeg">JPG / JPEG</option>
              <option value="image/png">PNG</option>
            </select>
          </div>
          <div class="form-group">
            <label for="fcQual">JPG Quality (10–100)</label>
            <input id="fcQual" type="number" min="10" max="100" value="92" />
          </div>
        </div>
        <button id="fcRunBtn" class="btn-primary full-width" type="button" disabled>Convert Image</button>
      </div>

      <div id="fcPreview" class="panel hidden">
        <div class="preview-box">
          <img id="fcImg" alt="Converted" />
          <div id="fcInfo" class="preview-stats"></div>
        </div>
        <button id="fcSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Converted File</button>
      </div>
      <div id="fcChecker"></div>
    `;

    let selectedFile = null, outputBlob = null, outExt = 'jpg', lastUrl = null;
    const fileInput = document.getElementById('fcFileInput');
    const runBtn = document.getElementById('fcRunBtn');

    fileInput.onchange = function () {
      if (fileInput.files && fileInput.files[0]) { selectedFile = fileInput.files[0]; runBtn.disabled = false; }
    };

    runBtn.onclick = async function () {
      if (!selectedFile) return;
      runBtn.disabled = true;
      try {
        const mime = document.getElementById('fcTarget').value;
        const qual = Math.min(1, Math.max(0.1, (Number(document.getElementById('fcQual').value) || 92) / 100));
        outExt = mime === 'image/png' ? 'png' : 'jpg';

        const decoded = await LKImageUtils.decodeSafe(selectedFile, 2000);
        const c = document.createElement('canvas');
        c.width = decoded.w;
        c.height = decoded.h;
        const ctx = c.getContext('2d');
        if (mime === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.drawImage(decoded.source, 0, 0);
        LKImageUtils.closeDecoded(decoded);

        outputBlob = await LKImageUtils.canvasToBlob(c, mime, qual);
        const w = c.width, h = c.height;
        c.width = 0; c.height = 0;

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('fcImg').src = lastUrl;
        document.getElementById('fcInfo').textContent =
          `${(outputBlob.size / 1024).toFixed(1)} KB · ${w}×${h}px · ${outExt.toUpperCase()}`;
        document.getElementById('fcPreview').classList.remove('hidden');

        LKResultChecker.render(document.getElementById('fcChecker'), {
          bytes: outputBlob.size,
          width: w,
          height: h,
          dpi: 0,
          format: outExt === 'jpg' ? 'JPEG' : 'PNG'
        }, 'photo');
      } catch (err) {
        LKSaveFile.showToast('Could not convert this file on your phone browser: ' + err.message);
      } finally {
        runBtn.disabled = false;
      }
    };

    document.getElementById('fcSaveBtn').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_converted_${Date.now()}.${outExt}`);
    };
  }
};

