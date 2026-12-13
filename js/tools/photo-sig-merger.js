window.LKTools = window.LKTools || {};

window.LKTools.photoSigMerger = {
  id: 'photo-sig-merger',
  tab: 'photo',
  icon: '🧩',
  name: 'Photo + Sign Merger',
  desc: 'Join photo and signature vertically or horizontally.',

  render(container) {
    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <label class="file-drop">
            <input id="psmPhotoInput" type="file" accept="image/*" />
            <span id="psmPhotoLbl">📷 1. Choose Photo</span>
          </label>
          <label class="file-drop">
            <input id="psmSigInput" type="file" accept="image/*" />
            <span id="psmSigLbl">✍️ 2. Choose Sign</span>
          </label>
        </div>
        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="psmLayout">Layout</label>
            <select id="psmLayout">
              <option value="vertical">Vertical (Photo on top)</option>
              <option value="horizontal">Horizontal (Side by side)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="psmMaxKb">Max KB</label>
            <input id="psmMaxKb" type="number" min="10" max="500" value="100" />
          </div>
        </div>
        <button id="psmRunBtn" class="btn-primary full-width" type="button" disabled>Merge Photo + Signature</button>
      </div>

      <div id="psmPreview" class="panel hidden">
        <div class="preview-box">
          <img id="psmImg" alt="Merged" />
          <div id="psmInfo" class="preview-stats"></div>
        </div>
        <button id="psmSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save Merged JPG</button>
      </div>
      <div id="psmChecker"></div>
    `;

    let photoFile = null, sigFile = null, outputBlob = null, lastUrl = null;
    const runBtn = document.getElementById('psmRunBtn');
    const checkReady = () => { runBtn.disabled = !(photoFile && sigFile); };

    document.getElementById('psmPhotoInput').onchange = function (e) {
      if (e.target.files[0]) { photoFile = e.target.files[0]; document.getElementById('psmPhotoLbl').textContent = '✅ Photo Ready'; checkReady(); }
    };
    document.getElementById('psmSigInput').onchange = function (e) {
      if (e.target.files[0]) { sigFile = e.target.files[0]; document.getElementById('psmSigLbl').textContent = '✅ Sign Ready'; checkReady(); }
    };

    runBtn.onclick = async function () {
      runBtn.disabled = true;
      try {
        const layout = document.getElementById('psmLayout').value;
        const maxKb = Math.max(10, Number(document.getElementById('psmMaxKb').value) || 100);
        const pDec = await LKImageUtils.decodeSafe(photoFile, 900);
        const sDec = await LKImageUtils.decodeSafe(sigFile, 900);

        const c = document.createElement('canvas');
        const ctx = c.getContext('2d');

        if (layout === 'vertical') {
          const w = pDec.w;
          const sigH = Math.round(w * (sDec.h / sDec.w));
          c.width = w;
          c.height = pDec.h + sigH;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(pDec.source, 0, 0, w, pDec.h);
          ctx.drawImage(sDec.source, 0, pDec.h, w, sigH);
        } else {
          const h = pDec.h;
          const sigW = Math.round(h * (sDec.w / sDec.h));
          c.width = pDec.w + sigW;
          c.height = h;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(pDec.source, 0, 0, pDec.w, h);
          ctx.drawImage(sDec.source, pDec.w, 0, sigW, h);
        }

        LKImageUtils.closeDecoded(pDec);
        LKImageUtils.closeDecoded(sDec);

        const res = await LKImageUtils.compressCanvasToKb(c, maxKb, 200);
        outputBlob = res.blob;

        if (lastUrl) URL.revokeObjectURL(lastUrl);
        lastUrl = URL.createObjectURL(outputBlob);
        document.getElementById('psmImg').src = lastUrl;
        document.getElementById('psmInfo').textContent = `${(outputBlob.size / 1024).toFixed(1)} KB · ${res.width}×${res.height}px`;
        document.getElementById('psmPreview').classList.remove('hidden');

        const bytes = new Uint8Array(await outputBlob.arrayBuffer());
        LKResultChecker.render(document.getElementById('psmChecker'), {
          bytes: outputBlob.size,
          width: res.width,
          height: res.height,
          dpi: LKResultChecker.getJpegDpi(bytes),
          format: 'JPEG'
        }, 'photo');
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        runBtn.disabled = false;
      }
    };

    document.getElementById('psmSaveBtn').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_photo_sign_${Date.now()}.jpg`);
    };
  }
};

