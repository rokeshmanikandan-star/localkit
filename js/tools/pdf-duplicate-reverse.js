window.LKTools = window.LKTools || {};

window.LKTools.pdfDuplicateReverse = {
  id: 'pdf-duplicate-reverse',
  tab: 'pdf',
  icon: '🔁',
  name: 'Duplicate & Reverse PDF',
  desc: 'Reverse order or duplicate selected pages.',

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

    function explainPdfError(err) {
      var msg = (err && err.message) ? err.message : String(err || 'Unknown error');
      if (/encrypt|password/i.test(msg)) return 'This PDF is password-protected or encrypted. Unlock it first.';
      return 'Could not read this PDF. It may be corrupted or unsupported.';
    }

    function parsePageList(raw, maxPage) {
      var list = [];
      var parts = String(raw || '').split(',');
      for (var i = 0; i < parts.length; i++) {
        var token = parts[i].trim();
        if (!token) continue;
        if (token.indexOf('-') >= 0) {
          var bounds = token.split('-');
          var a = parseInt(bounds[0], 10);
          var b = parseInt(bounds[1], 10);
          if (isNaN(a) || isNaN(b) || a < 1 || b < 1) continue;
          a = Math.min(a, maxPage);
          b = Math.min(b, maxPage);
          var step = a <= b ? 1 : -1;
          for (var n = a; step > 0 ? n <= b : n >= b; n += step) {
            list.push(n - 1);
          }
        } else {
          var p = parseInt(token, 10);
          if (!isNaN(p) && p >= 1 && p <= maxPage) list.push(p - 1);
        }
      }
      return list;
    }

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <label class="file-drop">'
      + '    <input id="pdrFile" type="file" accept="application/pdf,.pdf" />'
      + '    <span id="pdrFileLbl">Tap to Choose PDF (Max ' + MAX_MB + ' MB)</span>'
      + '  </label>'
      + '  <div id="pdrCountBox" class="hidden" style="margin-top:8px;font-size:13px;color:var(--muted);"></div>'
      + '  <div class="form-group" style="margin-top:12px;">'
      + '    <label for="pdrMode">Action</label>'
      + '    <select id="pdrMode">'
      + '      <option value="reverse">Reverse All Pages (Last to First)</option>'
      + '      <option value="duplicate">Duplicate Selected Pages</option>'
      + '    </select>'
      + '  </div>'
      + '  <div id="pdrDupOpts" class="hidden">'
      + '    <div class="form-row">'
      + '      <div class="form-group">'
      + '        <label for="pdrPages">Pages (e.g. 1,3-5)</label>'
      + '        <input id="pdrPages" type="text" placeholder="1,3-5" />'
      + '      </div>'
      + '      <div class="form-group">'
      + '        <label for="pdrCopies">Extra Copies Each</label>'
      + '        <input id="pdrCopies" type="number" min="1" max="10" value="1" />'
      + '      </div>'
      + '    </div>'
      + '  </div>'
      + '  <button id="pdrRunBtn" class="btn-primary full-width" type="button" disabled>Process PDF</button>'
      + '</div>'
      + '<div id="pdrErr" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="pdrResult" class="hidden">'
      + '  <div id="pdrCard" class="checker-card"></div>'
      + '  <button id="pdrSaveBtn" class="btn-primary full-width" type="button">Save Output PDF</button>'
      + '</div>';

    var fileInput = document.getElementById('pdrFile');
    var fileLbl = document.getElementById('pdrFileLbl');
    var countBox = document.getElementById('pdrCountBox');
    var modeSel = document.getElementById('pdrMode');
    var dupOpts = document.getElementById('pdrDupOpts');
    var runBtn = document.getElementById('pdrRunBtn');
    var errBox = document.getElementById('pdrErr');
    var resWrap = document.getElementById('pdrResult');

    function showErr(text) {
      errBox.textContent = text;
      errBox.classList.remove('hidden');
      resWrap.classList.add('hidden');
    }

    function clearErr() {
      errBox.classList.add('hidden');
      errBox.textContent = '';
    }

    modeSel.onchange = function () {
      dupOpts.classList.toggle('hidden', modeSel.value !== 'duplicate');
    };

    fileInput.onchange = async function () {
      clearErr();
      outputBlob = null;
      srcFile = null;
      totalPages = 0;
      runBtn.disabled = true;
      countBox.classList.add('hidden');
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
        var doc = await PDFLib.PDFDocument.load(buf);
        totalPages = doc.getPageCount();
        srcFile = f;
        fileLbl.textContent = esc(f.name);
        countBox.textContent = 'Page count: ' + totalPages + ' page(s) | Size: ' + (f.size / 1024).toFixed(1) + ' KB';
        countBox.classList.remove('hidden');
        runBtn.disabled = false;
      } catch (err) {
        fileLbl.textContent = 'Tap to Choose PDF (Max ' + MAX_MB + ' MB)';
        showErr(explainPdfError(err));
      }
    };

    runBtn.onclick = async function () {
      if (!srcFile) return;
      clearErr();
      runBtn.disabled = true;
      runBtn.textContent = 'Processing...';

      try {
        var mode = modeSel.value;
        var targetIndices = [];

        if (mode === 'reverse') {
          for (var i = totalPages - 1; i >= 0; i--) {
            targetIndices.push(i);
          }
        } else {
          var rawList = document.getElementById('pdrPages').value.trim();
          var dupSet = parsePageList(rawList, totalPages);
          if (dupSet.length === 0) {
            showErr('Enter valid page numbers between 1 and ' + totalPages + ' (for example: 1,3-5).');
            return;
          }
          var extra = Math.max(1, Math.min(10, Math.floor(Number(document.getElementById('pdrCopies').value) || 1)));
          var dupMap = Object.create(null);
          for (var d = 0; d < dupSet.length; d++) {
            dupMap[dupSet[d]] = true;
          }
          for (var p = 0; p < totalPages; p++) {
            targetIndices.push(p);
            if (dupMap[p]) {
              for (var c = 0; c < extra; c++) {
                targetIndices.push(p);
              }
            }
          }
        }

        if (targetIndices.length > 500) {
          showErr('Output exceeds 500 pages. Reduce extra copies to protect phone memory.');
          return;
        }

        var buf = await srcFile.arrayBuffer();
        var srcDoc = await PDFLib.PDFDocument.load(buf);
        var outDoc = await PDFLib.PDFDocument.create();
        var copied = await outDoc.copyPages(srcDoc, targetIndices);
        for (var k = 0; k < copied.length; k++) {
          outDoc.addPage(copied[k]);
        }
        var outBytes = await outDoc.save();
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });

        document.getElementById('pdrCard').innerHTML = ''
          + '<h3 class="checker-title">Result (' + (mode === 'reverse' ? 'Reversed' : 'Duplicated') + ')</h3>'
          + '<div class="checker-row"><span>Original Pages</span><b>' + totalPages + '</b></div>'
          + '<div class="checker-row"><span>New Page Count</span><b>' + targetIndices.length + '</b></div>'
          + '<div class="checker-row"><span>Output Size</span><b>' + (outputBlob.size / 1024).toFixed(1) + ' KB</b></div>';
        resWrap.classList.remove('hidden');
      } catch (err) {
        showErr(explainPdfError(err));
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = 'Process PDF';
      }
    };

    document.getElementById('pdrSaveBtn').onclick = function () {
      if (!outputBlob) return;
      LKSaveFile.save(outputBlob, 'localkit_' + modeSel.value + '_' + Date.now() + '.pdf');
    };
  }
};
