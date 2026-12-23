window.LKTools = window.LKTools || {};

window.LKTools.pdfPageNumbers = {
  id: 'pdf-page-numbers',
  tab: 'pdf',
  icon: '🔢',
  name: 'PDF Page Numbers',
  desc: 'Add page numbers, header, footer & date.',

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

    // Map visual coordinates (origin bottom-left of displayed page) to raw unrotated page coordinates
    function mapVisualToRaw(vx, vy, rawW, rawH, rotDeg) {
      if (rotDeg === 90) {
        return { x: rawW - vy, y: vx, angle: 90 };
      }
      if (rotDeg === 180) {
        return { x: rawW - vx, y: rawH - vy, angle: 180 };
      }
      if (rotDeg === 270) {
        return { x: vy, y: rawH - vx, angle: 270 };
      }
      return { x: vx, y: vy, angle: 0 };
    }

    function drawVisualText(page, text, vx, vy, size, font, color, rawW, rawH, rotDeg) {
      if (!text) return;
      var pt = mapVisualToRaw(vx, vy, rawW, rawH, rotDeg);
      page.drawText(text, {
        x: pt.x,
        y: pt.y,
        size: size,
        font: font,
        color: color,
        rotate: PDFLib.degrees(pt.angle)
      });
    }

    var todayStr = new Date().toISOString().slice(0, 10);

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <label class="file-drop">'
      + '    <input id="ppnFile" type="file" accept="application/pdf,.pdf" />'
      + '    <span id="ppnFileLbl">Tap to Choose PDF (Max ' + MAX_MB + ' MB)</span>'
      + '  </label>'
      + '  <div class="form-row" style="margin-top:12px;">'
      + '    <div class="form-group">'
      + '      <label for="ppnFormat">Number Format</label>'
      + '      <select id="ppnFormat">'
      + '        <option value="1">1</option>'
      + '        <option value="page">Page 1</option>'
      + '        <option value="of">1 / N</option>'
      + '      </select>'
      + '    </div>'
      + '    <div class="form-group">'
      + '      <label for="ppnPos">Number Position</label>'
      + '      <select id="ppnPos">'
      + '        <option value="bc">Bottom Center</option>'
      + '        <option value="br">Bottom Right</option>'
      + '        <option value="bl">Bottom Left</option>'
      + '        <option value="tc">Top Center</option>'
      + '      </select>'
      + '    </div>'
      + '  </div>'
      + '  <div class="form-row">'
      + '    <div class="form-group">'
      + '      <label for="ppnStart">Start Number</label>'
      + '      <input id="ppnStart" type="number" min="1" max="99999" value="1" />'
      + '    </div>'
      + '    <div class="form-group">'
      + '      <label for="ppnSize">Font Size (8–16)</label>'
      + '      <input id="ppnSize" type="number" min="8" max="16" value="10" />'
      + '    </div>'
      + '  </div>'
      + '  <div class="form-group">'
      + '    <label for="ppnHeader">Header Text (Optional, English/Latin only)</label>'
      + '    <input id="ppnHeader" type="text" placeholder="e.g. Application Packet" />'
      + '  </div>'
      + '  <div class="form-group">'
      + '    <label for="ppnFooter">Footer Text (Optional, English/Latin only)</label>'
      + '    <input id="ppnFooter" type="text" placeholder="e.g. Candidate Copy" />'
      + '  </div>'
      + '  <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;">'
      + '    <input id="ppnDateChk" type="checkbox" /> Add date stamp (' + todayStr + ')'
      + '  </label>'
      + '  <button id="ppnRunBtn" class="btn-primary full-width" type="button" disabled>Add Page Numbers</button>'
      + '</div>'
      + '<div id="ppnErr" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="ppnResult" class="hidden">'
      + '  <div id="ppnCard" class="checker-card"></div>'
      + '  <button id="ppnSaveBtn" class="btn-primary full-width" type="button">Save Numbered PDF</button>'
      + '</div>';

    var fileInput = document.getElementById('ppnFile');
    var fileLbl = document.getElementById('ppnFileLbl');
    var runBtn = document.getElementById('ppnRunBtn');
    var errBox = document.getElementById('ppnErr');
    var resWrap = document.getElementById('ppnResult');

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

      var headerText = (document.getElementById('ppnHeader').value || '').trim();
      var footerText = (document.getElementById('ppnFooter').value || '').trim();
      var addDate = document.getElementById('ppnDateChk').checked;

      if (!isAsciiSafe(headerText) || !isAsciiSafe(footerText)) {
        showErr('PDF built-in Helvetica font supports only English (Latin) letters, digits and common punctuation. Please remove Hindi, Tamil, or other special characters.');
        return;
      }

      var fmt = document.getElementById('ppnFormat').value;
      var pos = document.getElementById('ppnPos').value;
      var startRaw = Math.floor(Number(document.getElementById('ppnStart').value) || 1);
      var startNum = Math.max(1, Math.min(99999, startRaw));
      var sizeRaw = Number(document.getElementById('ppnSize').value) || 10;
      var fontSize = Math.max(8, Math.min(16, sizeRaw));

      runBtn.disabled = true;
      runBtn.textContent = 'Applying...';

      try {
        var buf = await srcFile.arrayBuffer();
        var doc = await PDFLib.PDFDocument.load(buf, { updateMetadata: false });
        var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
        var color = PDFLib.rgb(0.2, 0.2, 0.2);
        var count = doc.getPageCount();
        var endTotal = startNum + count - 1;
        var margin = 22;

        for (var i = 0; i < count; i++) {
          var page = doc.getPage(i);
          var sz = page.getSize();
          var rawW = sz.width;
          var rawH = sz.height;
          var rotDeg = ((page.getRotation().angle || 0) % 360 + 360) % 360;
          var vw = (rotDeg === 90 || rotDeg === 270) ? rawH : rawW;
          var vh = (rotDeg === 90 || rotDeg === 270) ? rawW : rawH;

          var numVal = startNum + i;
          var numText = String(numVal);
          if (fmt === 'page') numText = 'Page ' + numVal;
          else if (fmt === 'of') numText = numVal + ' / ' + endTotal;

          var numW = font.widthOfTextAtSize(numText, fontSize);
          var nx = (vw - numW) / 2;
          var ny = margin;
          if (pos === 'br') { nx = Math.max(margin, vw - numW - margin); ny = margin; }
          else if (pos === 'bl') { nx = margin; ny = margin; }
          else if (pos === 'tc') { nx = (vw - numW) / 2; ny = vh - margin - fontSize; }

          drawVisualText(page, numText, nx, ny, fontSize, font, color, rawW, rawH, rotDeg);

          if (headerText) {
            var hw = font.widthOfTextAtSize(headerText, fontSize);
            var hx = (pos === 'tc') ? margin : (vw - hw) / 2;
            drawVisualText(page, headerText, hx, vh - margin - fontSize, fontSize, font, color, rawW, rawH, rotDeg);
          }

          if (footerText) {
            var fx = margin;
            if (pos === 'bl') fx = Math.max(margin, vw - font.widthOfTextAtSize(footerText, fontSize) - margin);
            drawVisualText(page, footerText, fx, margin, fontSize, font, color, rawW, rawH, rotDeg);
          }

          if (addDate) {
            var dw = font.widthOfTextAtSize(todayStr, fontSize);
            // keep the date clear of the page number and the footer
            var dx = (pos === 'br' || pos === 'bl') ? Math.max(margin, (vw - dw) / 2) : Math.max(margin, vw - dw - margin);
            drawVisualText(page, todayStr, dx, margin, fontSize, font, color, rawW, rawH, rotDeg);
          }
        }

        var outBytes = await doc.save({ updateMetadata: false });
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });

        document.getElementById('ppnCard').innerHTML = ''
          + '<h3 class="checker-title">PDF Ready</h3>'
          + '<div class="checker-row"><span>Pages Numbered</span><b>' + count + ' (' + startNum + ' to ' + endTotal + ')</b></div>'
          + '<div class="checker-row"><span>Output Size</span><b>' + (outputBlob.size / 1024).toFixed(1) + ' KB</b></div>';
        resWrap.classList.remove('hidden');
      } catch (err) {
        showErr(explainPdfError(err));
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = 'Add Page Numbers';
      }
    };

    document.getElementById('ppnSaveBtn').onclick = function () {
      if (!outputBlob) return;
      LKSaveFile.save(outputBlob, 'localkit_numbered_' + Date.now() + '.pdf');
    };
  }
};
