window.LKTools = window.LKTools || {};

window.LKTools.selfAttested = {
  id: 'self-attested',
  tab: 'photo',
  icon: '✅',
  name: 'Self-Attested Stamp',
  desc: 'Place "Self Attested", signature & date on document.',

  render(container) {
    const today = new Date();
    const dStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
    const savedSig = LKStorage.get('saved_signature', null);

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="saDocInput" type="file" accept="image/*" />
          <span>📄 1. Tap to Choose Document Image</span>
        </label>
        <div class="form-group" style="margin-top:12px;">
          <label>2. Signature (${savedSig ? 'Saved signature loaded ✅' : 'Optional: pick a signature'})</label>
          <input id="saSigInput" type="file" accept="image/*" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="saDate">Date</label>
            <input id="saDate" type="text" value="${dStr}" />
          </div>
          <div class="form-group">
            <label for="saCorner">Position</label>
            <select id="saCorner">
              <option value="br">Bottom Right</option>
              <option value="bl">Bottom Left</option>
              <option value="tr">Top Right</option>
            </select>
          </div>
        </div>
        <button id="saRunBtn" class="btn-primary full-width" type="button" disabled>Stamp Document</button>
      </div>

      <div id="saPreview" class="panel hidden">
        <div class="preview-box">
          <img id="saImg" alt="Self Attested" />
          <div id="saInfo" class="preview-stats"></div>
        </div>
        <button id="saSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Self-Attested JPG</button>
      </div>
      <div id="saChecker"></div>
    `;

    let docFile = null, sigDataUrl = savedSig, outputBlob = null, lastUrl = null;
    const runBtn = document.getElementById('saRunBtn');

    document.getElementById('saDocInput').onchange = (e) => {
      if (e.target.files[0]) { docFile = e.target.files[0]; runBtn.disabled = false; }
    };

    document.getElementById('saSigInput').onchange = (e) => {
      if (!e.target.files[0]) return;
      const r = new FileReader();
      r.onload = () => {
        sigDataUrl = r.result;
        LKStorage.set('saved_signature', sigDataUrl);
      };
      r.readAsDataURL(e.target.files[0]);
    };

    function loadImgUrl(url) {
      return new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = url;
      });
    }

    runBtn.onclick = async function () {
      if (!docFile) return;
      runBtn.disabled = true;
      try {
        const decoded = await LKImageUtils.decodeSafe(docFile, 1400);
        const c = document.createElement('canvas');
        c.width = decoded.w;
        c.height = decoded.h;
        const ctx = c.getContext('2d');
        ctx.drawImage(decoded.source, 0, 0);
        LKImageUtils.closeDecoded(decoded);

        const boxW = Math.max(160, Math.round(c.width * 0.28));
        const fontSize = Math.max(13, Math.round(boxW * 0.1));
        const boxH = Math.round(fontSize * 4.5);
        const margin = 20;
        const corner = document.getElementById('saCorner').value;

        const bx = corner === 'bl' ? margin : c.width - boxW - margin;
        const by = corner === 'tr' ? margin : c.height - boxH - margin;

        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 2;
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeRect(bx, by, boxW, boxH);

        ctx.fillStyle = '#1e3a8a';
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('SELF ATTESTED', bx + boxW / 2, by + fontSize * 1.15);

        if (sigDataUrl) {
          try {
            const sigImg = await loadImgUrl(sigDataUrl);
            const sigH = fontSize * 1.8;
            const sigW = Math.min(boxW - 16, sigH * (sigImg.width / sigImg.height));
            ctx.drawImage(sigImg, bx + (boxW - sigW) / 2, by + fontSize * 1.35, sigW, sigH);
          } catch (e) {}
        }

        ctx.font = `${Math.round(fontSize * 0.85)}px sans-serif`;
        ctx.fillText(document.getElementById('saDate').value.trim(), bx + boxW / 2, by + boxH - fontSize * 0.45);
        ctx.restore();

        outputBlob = await LKImageUtils.canvasToBlob(c, 'image/jpeg', 0.92);
        const w = c.width, h = c.height;
        c.width = 0; c.height = 0;

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('saImg').src = lastUrl;
        document.getElementById('saInfo').textContent = `${(outputBlob.size / 1024).toFixed(1)} KB · ${w}×${h}px`;
        document.getElementById('saPreview').classList.remove('hidden');

        LKResultChecker.render(document.getElementById('saChecker'), {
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

    document.getElementById('saSaveBtn').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_self_attested_${Date.now()}.jpg`);
    };
  }
};

