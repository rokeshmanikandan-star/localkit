window.LKTools = window.LKTools || {};

window.LKTools.kbIncreaser = {
  id: 'kb-increaser',
  tab: 'photo',
  icon: '📈',
  name: 'KB Size Increaser',
  desc: 'Pad photo to minimum KB without visible change.',

  render(container) {
    const rule = LKPresets.getActive().photo || {};
    const defMin = rule.minKb || 20;

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="kbiFileInput" type="file" accept="image/*" />
          <span>📷 Tap to Choose Photo</span>
        </label>
        <div class="form-group" style="margin-top:12px;">
          <label for="kbiTargetKb">Target Minimum KB</label>
          <input id="kbiTargetKb" type="number" min="5" max="2000" value="${defMin}" />
        </div>
        <button id="kbiRunBtn" class="btn-primary full-width" type="button" disabled>Increase KB Size</button>
      </div>

      <div id="kbiPreview" class="panel hidden">
        <div class="preview-box">
          <img id="kbiImg" alt="Padded" />
          <div id="kbiInfo" class="preview-stats"></div>
        </div>
        <button id="kbiSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Padded JPG</button>
      </div>
      <div id="kbiChecker"></div>
    `;

    let selectedFile = null;
    let outputBlob = null;
    let lastUrl = null;

    const fileInput = document.getElementById('kbiFileInput');
    const runBtn = document.getElementById('kbiRunBtn');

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
        const minKb = Math.max(5, Number(document.getElementById('kbiTargetKb').value) || 20);
        const decoded = await LKImageUtils.decodeSafe(selectedFile, 2000);
        const canvas = document.createElement('canvas');
        canvas.width = decoded.w;
        canvas.height = decoded.h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(decoded.source, 0, 0);
        LKImageUtils.closeDecoded(decoded);

        const rawBlob = await LKImageUtils.canvasToBlob(canvas, 'image/jpeg', 0.96);
        const w = canvas.width;
        const h = canvas.height;
        canvas.width = 0;
        canvas.height = 0;

        outputBlob = LKImageUtils.padToMinKb(rawBlob, minKb);

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('kbiImg').src = lastUrl;
        document.getElementById('kbiInfo').textContent =
          `Before: ${(selectedFile.size / 1024).toFixed(1)} KB → After: ${(outputBlob.size / 1024).toFixed(1)} KB · ${w}×${h}px`;
        document.getElementById('kbiPreview').classList.remove('hidden');

        const bytes = new Uint8Array(await outputBlob.arrayBuffer());
        LKResultChecker.render(document.getElementById('kbiChecker'), {
          bytes: outputBlob.size,
          width: w,
          height: h,
          dpi: LKResultChecker.getJpegDpi(bytes),
          format: 'JPEG'
        }, 'photo');
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
      }
    };

    document.getElementById('kbiSaveBtn').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_padded_${Math.round(outputBlob.size / 1024)}kb.jpg`);
    };
  }
};

