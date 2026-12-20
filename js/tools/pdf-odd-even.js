window.LKTools = window.LKTools || {};

window.LKTools.pdfOddEven = {
  id: 'pdf-odd-even',
  tab: 'pdf',
  icon: '🧾',
  name: 'Odd / Even Pages',
  desc: 'Extract only odd or even pages from a PDF.',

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
      if (/encrypt|password/i.test(msg)) return 'This PDF is password-protected or encrypted. Unlock it first before using this tool.';
      return 'Could not read this PDF. It may be corrupted or unsupported.';
    }

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <label class="file-drop">'
      + '    <input id="poeFile" type="file" accept="application/pdf,.pdf" />'
      + '    <span id="poeFileLbl">Tap to Choose PDF (Max ' + MAX_MB + ' MB)</span>'
      + '  </label>'
      + '  <div class="form-group" style="margin-top:12px;">'
      + '    <label for="poeMode">Pages to Extract</label>'
      + '    <select id="poeMode">'
      + '      <option value="odd">Odd Pages (1, 3, 5, ...)</option>'
      + '      <option value="even">Even Pages (2, 4, 6, ...)</option>'
      + '    </select>'
      + '  </div>'
      + '  <button id="poeRunBtn" class="btn-primary full-width" type="button" disabled>Extract Pages</button>'
      + '</div>'
      + '<div id="poeErr" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="poeResult" class="hidden">'
      + '  <div id="poeCard" class="checker-card"></div>'
      + '  <button id="poeSaveBtn" class="btn-primary full-width" type="button">Save Extracted PDF</button>'
      + '</div>';

    var fileInput = document.getElementById('poeFile');
    var fileLbl = document.getElementById('poeFileLbl');
    var runBtn = document.getElementById('poeRunBtn');
    var errBox = document.getElementById('poeErr');
    var resWrap = document.getElementById('poeResult');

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
      outputBlob = null;
      srcFile = null;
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
        showErr('File is too large for mobile memory (' + (f.size / (1024 * 1024)).toFixed(1) + ' MB). Max allowed is ' + MAX_MB + ' MB.');
        return;
      }

      try {
        var buf = await f.arrayBuffer();
        var doc = await PDFLib.PDFDocument.load(buf);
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
      runBtn.disabled = true;
      runBtn.textContent = 'Extracting...';

      try {
        var mode = document.getElementById('poeMode').value;
        var indices = [];
        for (var i = 0; i < totalPages; i++) {
          var pageNum = i + 1;
          if (mode === 'odd' && pageNum % 2 === 1) indices.push(i);
          if (mode === 'even' && pageNum % 2 === 0) indices.push(i);
        }

        if (indices.length === 0) {
          showErr('This PDF has only ' + totalPages + ' page(s), so there are no ' + mode + ' pages to extract.');
          return;
        }

        var buf = await srcFile.arrayBuffer();
        var srcDoc = await PDFLib.PDFDocument.load(buf);
        var outDoc = await PDFLib.PDFDocument.create();
        var copied = await outDoc.copyPages(srcDoc, indices);
        for (var k = 0; k < copied.length; k++) {
          outDoc.addPage(copied[k]);
        }
        var outBytes = await outDoc.save();
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });

        var label = mode === 'odd' ? 'Odd' : 'Even';
        document.getElementById('poeCard').innerHTML = ''
          + '<h3 class="checker-title">Result (' + label + ' Pages)</h3>'
          + '<div class="checker-row"><span>Original Pages</span><b>' + totalPages + '</b></div>'
          + '<div class="checker-row"><span>Extracted Pages</span><b>' + indices.length + ' (' + indices.map(function (x) { return x + 1; }).join(', ') + ')</b></div>'
          + '<div class="checker-row"><span>Before / After Size</span><b>' + (srcFile.size / 1024).toFixed(1) + ' KB -> ' + (outputBlob.size / 1024).toFixed(1) + ' KB</b></div>';
        resWrap.classList.remove('hidden');
      } catch (err) {
        showErr(explainPdfError(err));
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = 'Extract Pages';
      }
    };

    document.getElementById('poeSaveBtn').onclick = function () {
      if (!outputBlob) return;
      var mode = document.getElementById('poeMode').value;
      LKSaveFile.save(outputBlob, 'localkit_' + mode + '_pages_' + Date.now() + '.pdf');
    };
  }
};
