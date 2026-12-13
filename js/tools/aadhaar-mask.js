window.LKTools = window.LKTools || {};

window.LKTools.aadhaarMask = {
  id: 'aadhaar-mask',
  tab: 'photo',
  icon: '🕶️',
  name: 'Aadhaar Mask',
  desc: 'Drag a box to black out digits safely.',

  render(container) {
    container.innerHTML = `
      <div class="panel" style="background:var(--ok-bg);color:var(--ok);font-weight:600;text-align:center;">
        🔒 Nothing leaves your phone. Drag your finger over the first 8 digits to black them out.
      </div>
      <div class="panel">
        <label class="file-drop">
          <input id="amFileInput" type="file" accept="image/*" />
          <span>🪪 Tap to Choose Aadhaar Image</span>
        </label>
        <div id="amCanvasWrap" class="hidden" style="margin-top:12px;">
          <canvas id="amCanvas" style="width:100%;border:1px solid var(--border);border-radius:8px;touch-action:none;"></canvas>
          <div class="form-row" style="margin-top:10px;">
            <button id="amUndoBtn" class="btn-secondary" type="button">Undo Last Box</button>
            <button id="amClearBtn" class="btn-secondary" type="button">Clear Boxes</button>
          </div>
          <button id="amSaveBtn" class="btn-primary full-width" style="margin-top:10px;" type="button">Save Masked JPG</button>
        </div>
      </div>
      <div id="amChecker"></div>
    `;

    const fileInput = document.getElementById('amFileInput');
    const canvas = document.getElementById('amCanvas');
    const ctx = canvas.getContext('2d');
    let baseImgCanvas = null;
    let boxes = [];
    let dragStart = null;
    let currentBox = null;

    function redraw() {
      if (!baseImgCanvas) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(baseImgCanvas, 0, 0);
      ctx.fillStyle = '#000000';
      boxes.forEach((b) => ctx.fillRect(b.x, b.y, b.w, b.h));
      if (currentBox) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(currentBox.x, currentBox.y, currentBox.w, currentBox.h);
      }
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return {
        x: ((pt.clientX - rect.left) / rect.width) * canvas.width,
        y: ((pt.clientY - rect.top) / rect.height) * canvas.height
      };
    }

    const startDraw = (e) => { e.preventDefault(); dragStart = getPos(e); };
    const moveDraw = (e) => {
      if (!dragStart) return;
      e.preventDefault();
      const p = getPos(e);
      currentBox = {
        x: Math.min(dragStart.x, p.x),
        y: Math.min(dragStart.y, p.y),
        w: Math.abs(p.x - dragStart.x),
        h: Math.abs(p.y - dragStart.y)
      };
      redraw();
    };
    const endDraw = () => {
      if (currentBox && currentBox.w > 5 && currentBox.h > 5) boxes.push(currentBox);
      dragStart = null;
      currentBox = null;
      redraw();
    };

    canvas.addEventListener('touchstart', startDraw, { passive: false });
    canvas.addEventListener('touchmove', moveDraw, { passive: false });
    canvas.addEventListener('touchend', endDraw);
    canvas.addEventListener('mousedown', startDraw);
    canvas.addEventListener('mousemove', moveDraw);
    canvas.addEventListener('mouseup', endDraw);

    fileInput.onchange = async function () {
      if (!fileInput.files || !fileInput.files[0]) return;
      const decoded = await LKImageUtils.decodeSafe(fileInput.files[0], 1400);
      baseImgCanvas = document.createElement('canvas');
      baseImgCanvas.width = decoded.w;
      baseImgCanvas.height = decoded.h;
      baseImgCanvas.getContext('2d').drawImage(decoded.source, 0, 0);
      LKImageUtils.closeDecoded(decoded);

      canvas.width = baseImgCanvas.width;
      canvas.height = baseImgCanvas.height;
      boxes = [];
      document.getElementById('amCanvasWrap').classList.remove('hidden');
      redraw();
    };

    document.getElementById('amUndoBtn').onclick = () => { boxes.pop(); redraw(); };
    document.getElementById('amClearBtn').onclick = () => { boxes = []; redraw(); };

    document.getElementById('amSaveBtn').onclick = async function () {
      if (!baseImgCanvas) return;
      redraw();
      const blob = await LKImageUtils.canvasToBlob(canvas, 'image/jpeg', 0.92);
      LKResultChecker.render(document.getElementById('amChecker'), {
        bytes: blob.size,
        width: canvas.width,
        height: canvas.height,
        dpi: 0,
        format: 'JPEG'
      }, 'photo');
      LKSaveFile.save(blob, `localkit_masked_id_${Date.now()}.jpg`);
    };
  }
};

