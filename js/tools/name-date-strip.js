window.LKTools = window.LKTools || {};

window.LKTools.nameDateStrip = {
  id: 'name-date-strip',
  tab: 'photo',
  icon: '🏷️',
  name: 'Name & Date Strip',
  desc: 'Add candidate name & date of photo below.',

  render(container) {
    const today = new Date();
    const dStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
    const rule = LKPresets.getActive().photo || {};

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="ndsFileInput" type="file" accept="image/*" />
          <span>📷 Tap to Choose Passport Photo</span>
        </label>
        <div class="form-group" style="margin-top:12px;">
          <label for="ndsName">Candidate Name (Optional)</label>
          <input id="ndsName" type="text" placeholder="e.g. RAHUL KUMAR" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="ndsDate">Date of Photo</label>
            <input id="ndsDate" type="text" value="${dStr}" />
          </div>
          <div class="form-group">
            <label for="ndsMaxKb">Max KB (0 = no limit)</label>
            <input id="ndsMaxKb" type="number" min="0" max="500" value="${rule.maxKb || 50}" />
          </div>
        </div>
        <button id="ndsRunBtn" class="btn-primary full-width" type="button" disabled>Add Strip</button>
      </div>

      <div id="ndsPreview" class="panel hidden">
        <div class="preview-box">
          <img id="ndsImg" alt="With Strip" />
          <div id="ndsInfo" class="preview-stats"></div>
        </div>
        <button id="ndsSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Photo JPG</button>
      </div>
      <div id="ndsChecker"></div>
    `;

    let selectedFile = null;
    let outputBlob = null;
    let lastUrl = null;
    const fileInput = document.getElementById('ndsFileInput');
    const runBtn = document.getElementById('ndsRunBtn');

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
        const name = document.getElementById('ndsName').value.trim().toUpperCase();
        const dateVal = document.getElementById('ndsDate').value.trim();
        const maxKb = Number(document.getElementById('ndsMaxKb').value) || 0;

        const decoded = await LKImageUtils.decodeSafe(selectedFile, 1200);
        const w = decoded.w;
        const imgH = decoded.h;
        const lines = [];
        if (name) lines.push(name);
        if (dateVal) lines.push('DOP: ' + dateVal);
        if (lines.length === 0) lines.push(dStr);

        const fontSize = Math.max(12, Math.round(w * 0.065));
        const stripH = Math.round(lines.length * fontSize * 1.35 + fontSize * 0.6);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = imgH + stripH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, canvas.height);
        ctx.drawImage(decoded.source, 0, 0, w, imgH);
        LKImageUtils.closeDecoded(decoded);

        ctx.strokeStyle = '#d1d5db';
        ctx.beginPath();
        ctx.moveTo(0, imgH);
        ctx.lineTo(w, imgH);
        ctx.stroke();

        ctx.fillStyle = '#000000';
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        lines.forEach((line, idx) => {
          const y = imgH + (stripH / (lines.length + 1)) * (idx + 1);
          ctx.fillText(line, w / 2, y, w - 12);
        });

        let finalW = w;
        let finalH = canvas.height;
        if (maxKb > 0) {
          const res = await LKImageUtils.compressCanvasToKb(canvas, maxKb, rule.dpi || 200);
          outputBlob = res.blob;
          finalW = res.width;
          finalH = res.height;
        } else {
          outputBlob = await LKImageUtils.canvasToBlob(canvas, 'image/jpeg', 0.92);
          canvas.width = 0;
          canvas.height = 0;
        }

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('ndsImg').src = lastUrl;
        document.getElementById('ndsInfo').textContent = `${(outputBlob.size / 1024).toFixed(1)} KB · ${finalW}×${finalH}px`;
        document.getElementById('ndsPreview').classList.remove('hidden');

        const bytes = new Uint8Array(await outputBlob.arrayBuffer());
        LKResultChecker.render(document.getElementById('ndsChecker'), {
          bytes: outputBlob.size,
          width: finalW,
          height: finalH,
          dpi: LKResultChecker.getJpegDpi(bytes),
          format: 'JPEG'
        }, 'photo');
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
      }
    };

    document.getElementById('ndsSaveBtn').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_name_date_${Date.now()}.jpg`);
    };
  }
};

