window.LKTools = window.LKTools || {};

window.LKTools.kycWatermark = {
  id: 'kyc-watermark',
  tab: 'photo',
  icon: '💧',
  name: 'KYC Watermark',
  desc: 'Diagonal custom text + date over ID image.',

  render(container) {
    const today = new Date().toISOString().slice(0, 10);
    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="kwFileInput" type="file" accept="image/*" />
          <span>🪪 Tap to Choose ID Image</span>
        </label>
        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="kwText">Watermark Text</label>
            <input id="kwText" type="text" value="FOR BANK KYC ONLY" />
          </div>
          <div class="form-group">
            <label for="kwDate">Date</label>
            <input id="kwDate" type="text" value="${today}" />
          </div>
        </div>
        <div class="form-group">
          <label for="kwAlpha">Opacity (15%–60%)</label>
          <input id="kwAlpha" type="range" min="15" max="60" value="30" />
        </div>
        <button id="kwRunBtn" class="btn-primary full-width" type="button" disabled>Add Watermark</button>
      </div>

      <div id="kwPreview" class="panel hidden">
        <div class="preview-box">
          <img id="kwImg" alt="Watermarked" />
          <div id="kwInfo" class="preview-stats"></div>
        </div>
        <button id="kwSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Watermarked JPG</button>
      </div>
      <div id="kwChecker"></div>
    `;

    let selectedFile = null, outputBlob = null, lastUrl = null;
    const fileInput = document.getElementById('kwFileInput');
    const runBtn = document.getElementById('kwRunBtn');

    fileInput.onchange = function () {
      if (fileInput.files && fileInput.files[0]) { selectedFile = fileInput.files[0]; runBtn.disabled = false; }
    };

    runBtn.onclick = async function () {
      if (!selectedFile) return;
      runBtn.disabled = true;
      try {
        const text = (document.getElementById('kwText').value.trim() || 'FOR KYC ONLY') + ' · ' + document.getElementById('kwDate').value.trim();
        const alpha = (Number(document.getElementById('kwAlpha').value) || 30) / 100;

        const decoded = await LKImageUtils.decodeSafe(selectedFile, 1400);
        const c = document.createElement('canvas');
        c.width = decoded.w;
        c.height = decoded.h;
        const ctx = c.getContext('2d');
        ctx.drawImage(decoded.source, 0, 0);
        LKImageUtils.closeDecoded(decoded);

        ctx.save();
        ctx.fillStyle = `rgba(220, 38, 38, ${alpha})`;
        const fontSize = Math.max(18, Math.round(c.width * 0.045));
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.translate(c.width / 2, c.height / 2);
        ctx.rotate(-Math.PI / 6);

        const stepY = fontSize * 3.5;
        const stepX = ctx.measureText(text).width + 80;
        for (let y = -c.height; y < c.height; y += stepY) {
          for (let x = -c.width; x < c.width; x += stepX) {
            ctx.fillText(text, x, y);
          }
        }
        ctx.restore();

        outputBlob = await LKImageUtils.canvasToBlob(c, 'image/jpeg', 0.92);
        const w = c.width, h = c.height;
        c.width = 0; c.height = 0;

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('kwImg').src = lastUrl;
        document.getElementById('kwInfo').textContent = `${(outputBlob.size / 1024).toFixed(1)} KB · ${w}×${h}px`;
        document.getElementById('kwPreview').classList.remove('hidden');

        LKResultChecker.render(document.getElementById('kwChecker'), {
          bytes: outputBlob.size,
          width: w,
          height: h,
          dpi: 0,
          format: 'JPEG'
        }, 'photo');
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
      }
    };

    document.getElementById('kwSaveBtn').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_kyc_watermark_${Date.now()}.jpg`);
    };
  }
};

