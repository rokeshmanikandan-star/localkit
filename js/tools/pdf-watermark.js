window.LKTools = window.LKTools || {};

window.LKTools.pdfWatermark = {
  id: 'pdf-watermark',
  tab: 'pdf',
  icon: '💧',
  name: 'PDF Watermark',
  desc: 'Stamp diagonal KYC text & date on every page.',

  render(container) {
    var MAX_MB = 30;
    var MAX_BYTES = MAX_MB * 1024 * 1024;
    var srcFile = null;
    var totalPages = 0;
    var outputBlob = null;

    function esc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function isPdfFile(f) {
      if (!f) return false;
      return f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
    }

    function isAsciiSafe(str) {
      return /^[\x20-\x7E]*$/.test(str);
    }

    function explainPdfError(err) {
      var msg = (err && err.message) ? err.message : String(err || '');
      if (/encrypt|password/i.test(msg)) return 'This PDF is password-protected or encrypted. Unlock it first.';
      return 'Could not read this PDF. It may be corrupted or unsupported.';
    }

    function getRgb(name) {
      if (name === 'red') return PDFLib.rgb(0.82, 0.14, 0.14);
      if (name === 'blue') return PDFLib.rgb(0.11, 0.34, 0.85);
      return PDFLib.rgb(0.45, 0.45, 0.45);
    }

    function drawCenteredRotatedLine(page, text, cx, cy, size, font, color, opacity, angleDeg) {
      var tw = font.widthOfTextAtSize(text, size);
      var th = size * 0.72;
      var rad = (angleDeg * Math.PI) / 180;
      var x = cx - (tw / 2) * Math.cos(rad) + (th / 2) * Math.sin(rad);
      var y = cy - (tw / 2) * Math.sin(rad) - (th / 2) * Math.cos(rad);
      page.drawText(text, {
        x: x,
        y: y,
        size: size,
        font: font,
        color: color,
        opacity: opacity,
        rotate: PDFLib.degrees(angleDeg)
      });
    }

    var todayStr = new Date().toISOString().slice(0, 10);

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <label class="file-drop">'
      + '    <input id="pwmFile" type="file" accept="application/pdf,.pdf" />'
      + '    <span id="pwmFileLbl">Tap to Choose PDF (Max ' + MAX_MB + ' MB)</span>'
      + '  </label>'
      + '  <div class="form-group" style="margin-top:12px;">'
      + '    <label for="pwmText">Watermark Text (English/Latin only)</label>'
      + '    <input id="pwmText" type="text" value="FOR BANK KYC ONLY" />'
      + '  </div>'
      + '  <div class="form-row">'
      + '    <div class="form-group">'
      + '      <label for="pwmSize">Font Size (16–72)</label>'
      + '      <input id="pwmSize" type="number" min="16" max="72" value="36" />'
      + '    </div>'
      + '    <div class="form-group">'
      + '      <label for="pwmColor">Color</label>'
      + '      <select id="pwmColor">'
      + '        <option value="grey">Grey</option>'
      + '        <option value="red" selected>Red</option>'
      + '        <option value="blue">Blue</option>'
      + '      </select>'
      + '    </div>'
      + '  </div>'
      + '  <div class="form-group">'
      + '    <label for="pwmOpacity">Opacity: <b id="pwmOpVal">25%</b></label>'
      + '    <input id="pwmOpacity" type="range" min="10" max="80" value="25" />'
      + '  </div>'
      + '  <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;">'
      + '    <input id="pwmDateChk" type="checkbox" checked /> Add today\'s date (' + todayStr + ') as second line'
      + '  </label>'
      + '  <button id="pwmRunBtn" class="btn-primary full-width" type="button" disabled>Stamp Watermark</button>'
      + '</div>'
      + '<div id="pwmErr" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="pwmResult" class="hidden">'
      + '  <div id="pwmCard" class="checker-card"></div>'
      + '  <button id="pwmSaveBtn" class="btn-primary full-width" type="button">Save Watermarked PDF</button>'
      + '</div>';

    var fileInput = document.getElementById('pwmFile');
    var fileLbl = document.getElementById('pwmFileLbl');
    var opInput = document.getElementById('pwmOpacity');
    var opVal = document.getElementById('pwmOpVal');
    var runBtn = document.getElementById('pwmRunBtn');
    var errBox = document.getElementById('pwmErr');
    var resWrap = document.getElementById('pwmResult');

    opInput.oninput = function () {
      opVal.textContent = opInput.value + '%';
    };

    function showErr(text) {
      errBox.textContent = text;
      errBox.classList.remove('hidden');
      resWrap.classList.add('hidden');
    }

    function clearErr() {
      errBox.classList.add('hidden');
      errBox.textContent = '';
    }

    fileInput.onchange = async function () {
      clearErr();
      srcFile = null;
      outputBlob = null;
      totalPages = 0;
      runBtn.disabled = true;
      resWrap.classList.add('hidden');

      var f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (!isPdfFile(f)) {
        fileLbl.textContent = 'Tap to Choose PDF (Max ' + MAX_MB + ' MB)';
        showErr('Wrong file type. Please choose a valid .pdf file.');
        return;
      }
      if (f.size > MAX_BYTES) {
        fileLbl.textContent = 'Tap to Choose PDF (Max ' + MAX_MB + ' MB)';
        showErr('File is too large (' + (f.size / (1024 * 1024)).toFixed(1) + ' MB). Max allowed is ' + MAX_MB + ' MB.');
        return;
      }

      try {
        var buf = await f.arrayBuffer();
        var doc = await PDFLib.PDFDocument.load(buf, { updateMetadata: false });
        totalPages = doc.getPageCount();
        srcFile = f;
        fileLbl.textContent = esc(f.name) + ' (' + totalPages + ' pages)';
        runBtn.disabled = false;
      } catch (err) {
        fileLbl.textContent = 'Tap to Choose PDF (Max ' + MAX_MB + ' MB)';
        showErr(explainPdfError(err));
      }
    };

    runBtn.onclick = async function () {
      if (!srcFile) return;
      clearErr();

      var wmText = (document.getElementById('pwmText').value || '').trim();
      if (!wmText) {
        showErr('Please enter watermark text.');
        return;
      }
      if (!isAsciiSafe(wmText)) {
        showErr('PDF built-in Helvetica font supports only English (Latin) letters, digits and common punctuation. Please remove Hindi, Tamil, or other special characters.');
        return;
      }

      var sizeRaw = Number(document.getElementById('pwmSize').value) || 36;
      var fontSize = Math.max(16, Math.min(72, sizeRaw));
      var opRaw = Number(opInput.value) || 25;
      var opacity = Math.max(10, Math.min(80, opRaw)) / 100;
      var color = getRgb(document.getElementById('pwmColor').value);
      var addDate = document.getElementById('pwmDateChk').checked;

      runBtn.disabled = true;
      runBtn.textContent = 'Watermarking...';

      try {
        var buf = await srcFile.arrayBuffer();
        var doc = await PDFLib.PDFDocument.load(buf, { updateMetadata: false });
        var font = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
        var count = doc.getPageCount();

        for (var i = 0; i < count; i++) {
          var page = doc.getPage(i);
          var sz = page.getSize();
          var rotDeg = ((page.getRotation().angle || 0) % 360 + 360) % 360;
          var angleDeg = (rotDeg + 45) % 360;
          var cx = sz.width / 2;
          var cy = sz.height / 2;

          if (addDate) {
            var lineGap = fontSize * 0.65;
            var perpRad = ((angleDeg - 90) * Math.PI) / 180;
            var offX = lineGap * Math.cos(perpRad);
            var offY = lineGap * Math.sin(perpRad);
            drawCenteredRotatedLine(page, wmText, cx - offX * 0.5, cy - offY * 0.5, fontSize, font, color, opacity, angleDeg);
            drawCenteredRotatedLine(page, todayStr, cx + offX * 0.85, cy + offY * 0.85, Math.max(12, Math.round(fontSize * 0.62)), font, color, opacity, angleDeg);
          } else {
            drawCenteredRotatedLine(page, wmText, cx, cy, fontSize, font, color, opacity, angleDeg);
          }
        }

        var outBytes = await doc.save({ updateMetadata: false });
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });

        document.getElementById('pwmCard').innerHTML = ''
          + '<h3 class="checker-title">PDF Watermarked</h3>'
          + '<div class="checker-row"><span>Pages Stamped</span><b>' + count + '</b></div>'
          + '<div class="checker-row"><span>Output Size</span><b>' + (outputBlob.size / 1024).toFixed(1) + ' KB</b></div>';
        resWrap.classList.remove('hidden');
      } catch (err) {
        showErr(explainPdfError(err));
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = 'Stamp Watermark';
      }
    };

    document.getElementById('pwmSaveBtn').onclick = function () {
      if (!outputBlob) return;
      LKSaveFile.save(outputBlob, 'localkit_watermarked_' + Date.now() + '.pdf');
    };
  }
};
