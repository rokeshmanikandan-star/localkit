window.LKTools = window.LKTools || {};

window.LKTools.targetKbCompressor = {
  id: 'target-kb-compressor',
  tab: 'photo',
  icon: '🗜️',
  name: 'Target KB Compressor',
  desc: 'Shrink photo to 10–200 KB for exam portals.',

  render(container) {
    const presetRule = LKPresets.getActive().photo || {};
    const defaultTarget = Math.min(200, Math.max(10, presetRule.maxKb || 50));

    container.innerHTML = `
      <div class="panel">
        <label class="file-drop">
          <input id="tkcFileInput" type="file" accept="image/*" />
          <span>📷 Tap to Choose Photo from Phone</span>
        </label>

        <div class="form-row" style="margin-top:12px;">
          <div class="form-group">
            <label for="tkcTargetKb">Target Max KB (10–200)</label>
            <input id="tkcTargetKb" type="number" min="10" max="200" value="${defaultTarget}" />
          </div>
          <div class="form-group">
            <label for="tkcDpi">Set DPI in Header</label>
            <select id="tkcDpi">
              <option value="200" ${presetRule.dpi === 200 ? 'selected' : ''}>200 DPI</option>
              <option value="300" ${presetRule.dpi === 300 ? 'selected' : ''}>300 DPI</option>
              <option value="100" ${presetRule.dpi === 100 ? 'selected' : ''}>100 DPI</option>
              <option value="72">72 DPI</option>
            </select>
          </div>
        </div>

        <button id="tkcCompressBtn" class="btn-primary full-width" type="button" disabled>
          Compress Photo
        </button>
      </div>

      <div id="tkcPreviewArea" class="panel hidden">
        <div class="preview-grid">
          <div class="preview-box">
            <div><b>Before</b></div>
            <img id="tkcBeforeImg" alt="Original" />
            <div id="tkcBeforeInfo" class="preview-stats"></div>
          </div>
          <div class="preview-box">
            <div><b>After</b></div>
            <img id="tkcAfterImg" alt="Compressed" />
            <div id="tkcAfterInfo" class="preview-stats"></div>
          </div>
        </div>

        <div id="tkcMinWarn" class="hidden" style="margin-top:10px;padding:10px;border-radius:10px;background:var(--bad-bg);color:var(--bad);font-size:13px;">
          <div id="tkcMinWarnText"></div>
          <button id="tkcPadBtn" class="btn-secondary full-width" style="margin-top:8px;" type="button">
            Pad Automatically to Minimum KB
          </button>
        </div>

        <button id="tkcSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">
          Save Compressed JPG
        </button>
      </div>

      <div id="tkcChecker"></div>
    `;

    let selectedFile = null;
    let outputBlob = null;
    let finalW = 0;
    let finalH = 0;
    let lastBeforeUrl = null;
    let lastAfterUrl = null;

    const fileInput = document.getElementById('tkcFileInput');
    const compressBtn = document.getElementById('tkcCompressBtn');
    const saveBtn = document.getElementById('tkcSaveBtn');
    const padBtn = document.getElementById('tkcPadBtn');
    const minWarn = document.getElementById('tkcMinWarn');

    function revokeUrls() {
      if (lastBeforeUrl) {
        URL.revokeObjectURL(lastBeforeUrl);
        lastBeforeUrl = null;
      }
      if (lastAfterUrl) {
        URL.revokeObjectURL(lastAfterUrl);
        lastAfterUrl = null;
      }
    }

    fileInput.onchange = function () {
      if (fileInput.files && fileInput.files[0]) {
        selectedFile = fileInput.files[0];
        compressBtn.disabled = false;
        compressBtn.textContent = 'Compress Photo';
      }
    };

    // Memory-safe decoder using createImageBitmap with resize option for large phone photos
    async function decodeSafe(file) {
      if (typeof createImageBitmap === 'function') {
        try {
          const opts = file.size > 1500000 ? { resizeWidth: 1600, resizeQuality: 'high' } : undefined;
          const bmp = await createImageBitmap(file, opts);
          return { source: bmp, w: bmp.width, h: bmp.height, isBitmap: true };
        } catch (e) {
          // Fall back to Image element
        }
      }
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          resolve({ source: img, w: img.naturalWidth, h: img.naturalHeight, isBitmap: false });
        };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          reject(new Error('Could not read image'));
        };
        img.src = url;
      });
    }

    function buildWorkingCanvas(decoded, rule) {
      const srcW = decoded.w;
      const srcH = decoded.h;

      // Exact preset size (e.g. IBPS 200x230): center-crop to aspect ratio & scale to exact size
      const hasExactSize =
        rule.minWidth > 0 &&
        rule.maxWidth > 0 &&
        rule.minHeight > 0 &&
        rule.maxHeight > 0 &&
        rule.minWidth === rule.maxWidth &&
        rule.minHeight === rule.maxHeight;

      let sx = 0, sy = 0, sw = srcW, sh = srcH;
      let dstW = srcW, dstH = srcH;

      if (hasExactSize) {
        dstW = rule.minWidth;
        dstH = rule.minHeight;
        const targetRatio = dstW / dstH;
        const srcRatio = srcW / srcH;
        if (srcRatio > targetRatio) {
          sw = Math.round(srcH * targetRatio);
          sx = Math.round((srcW - sw) / 2);
        } else if (srcRatio < targetRatio) {
          sh = Math.round(srcW / targetRatio);
          sy = Math.round((srcH - sh) / 2);
        }
      } else {
        // Keep original aspect ratio, cap max side to protect RAM or match maxWidth/maxHeight
        const capW = rule.maxWidth > 0 ? rule.maxWidth : 1600;
        const capH = rule.maxHeight > 0 ? rule.maxHeight : 1600;
        const scale = Math.min(1, capW / srcW, capH / srcH);
        dstW = Math.max(1, Math.round(srcW * scale));
        dstH = Math.max(1, Math.round(srcH * scale));
      }

      const canvas = document.createElement('canvas');
      canvas.width = dstW;
      canvas.height = dstH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, dstW, dstH);
      ctx.drawImage(decoded.source, sx, sy, sw, sh, 0, 0, dstW, dstH);

      if (decoded.isBitmap && decoded.source.close) {
        decoded.source.close();
      }
      return canvas;
    }

    function canvasToJpegBlob(canvas, quality) {
      return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    }

    function shrinkCanvas(srcCanvas, factor) {
      const c = document.createElement('canvas');
      c.width = Math.max(80, Math.round(srcCanvas.width * factor));
      c.height = Math.max(80, Math.round(srcCanvas.height * factor));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(srcCanvas, 0, 0, c.width, c.height);
      srcCanvas.width = 0;
      srcCanvas.height = 0;
      return c;
    }

    async function refreshOutputUI(rule) {
      revokeUrls();
      lastBeforeUrl = URL.createObjectURL(selectedFile);
      lastAfterUrl = URL.createObjectURL(outputBlob);

      document.getElementById('tkcBeforeImg').src = lastBeforeUrl;
      document.getElementById('tkcAfterImg').src = lastAfterUrl;
      document.getElementById('tkcAfterInfo').textContent =
        `${(outputBlob.size / 1024).toFixed(1)} KB · ${finalW}×${finalH}px`;

      const minBytes = (rule.minKb || 0) * 1024;
      if (minBytes > 0 && outputBlob.size < minBytes) {
        document.getElementById('tkcMinWarnText').textContent =
          `File is ${(outputBlob.size / 1024).toFixed(1)} KB, which is below the ${rule.minKb} KB minimum.`;
        minWarn.classList.remove('hidden');
      } else {
        minWarn.classList.add('hidden');
      }

      const outBytes = new Uint8Array(await outputBlob.arrayBuffer());
      LKResultChecker.render(
        document.getElementById('tkcChecker'),
        {
          bytes: outputBlob.size,
          width: finalW,
          height: finalH,
          dpi: LKResultChecker.getJpegDpi(outBytes),
          format: 'JPEG'
        },
        'photo'
      );
    }

    compressBtn.onclick = async function () {
      if (!selectedFile) return;
      compressBtn.disabled = true;
      compressBtn.textContent = 'Compressing...';

      try {
        const rule = LKPresets.getActive().photo || {};
        const targetKb = Math.min(200, Math.max(10, Number(document.getElementById('tkcTargetKb').value) || 50));
        const targetBytes = targetKb * 1024;
        const desiredDpi = Number(document.getElementById('tkcDpi').value) || 200;

        const decoded = await decodeSafe(selectedFile);
        const origW = decoded.w;
        const origH = decoded.h;
        let canvas = buildWorkingCanvas(decoded, rule);
        let bestBlob = null;

        for (let dimTry = 0; dimTry < 6; dimTry++) {
          let low = 0.08;
          let high = 0.96;
          let candidate = null;

          for (let step = 0; step < 8; step++) {
            const mid = (low + high) / 2;
            const b = await canvasToJpegBlob(canvas, mid);
            if (b.size <= targetBytes) {
              candidate = b;
              low = mid;
              if (b.size >= targetBytes * 0.9) break;
            } else {
              high = mid;
            }
          }

          if (candidate) {
            bestBlob = candidate;
            break;
          }
          canvas = shrinkCanvas(canvas, 0.8);
        }

        if (!bestBlob) {
          bestBlob = await canvasToJpegBlob(canvas, 0.08);
        }

        const rawBuf = await bestBlob.arrayBuffer();
        outputBlob = LKResultChecker.setJpegDpi(rawBuf, desiredDpi);
        finalW = canvas.width;
        finalH = canvas.height;
        canvas.width = 0;
        canvas.height = 0;

        document.getElementById('tkcBeforeInfo').textContent =
          `${(selectedFile.size / 1024).toFixed(1)} KB · ${origW}×${origH}px`;
        document.getElementById('tkcPreviewArea').classList.remove('hidden');

        await refreshOutputUI(rule);
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        compressBtn.disabled = false;
        compressBtn.textContent = 'Compress Photo';
      }
    };

    padBtn.onclick = async function () {
      if (!outputBlob) return;
      const rule = LKPresets.getActive().photo || {};
      const targetMinBytes = Math.ceil((rule.minKb || 10) * 1024) + 512;
      if (outputBlob.size >= targetMinBytes) return;

      const padCount = targetMinBytes - outputBlob.size;
      const padBytes = new Uint8Array(padCount); // 0x00 bytes after JPEG EOI
      outputBlob = new Blob([outputBlob, padBytes], { type: 'image/jpeg' });
      await refreshOutputUI(rule);
      LKSaveFile.showToast(`Padded to ${(outputBlob.size / 1024).toFixed(1)} KB`);
    };

    saveBtn.onclick = function () {
      if (!outputBlob) return;
      const kb = Math.round(outputBlob.size / 1024);
      LKSaveFile.save(outputBlob, `localkit_photo_${kb}kb.jpg`);
    };
  }
};

