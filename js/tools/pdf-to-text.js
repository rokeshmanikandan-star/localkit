window.LKTools = window.LKTools || {};

window.LKTools.pdfToText = {
  id: 'pdf-to-text',
  tab: 'pdf',
  icon: '📝',
  name: 'PDF to Text',
  desc: 'Extract selectable text to copy or save as .txt.',

  render(container) {
    var MAX_MB = 25;
    var MAX_BYTES = MAX_MB * 1024 * 1024;
    var MAX_PAGES = 150;
    var extractedText = '';
    var srcName = 'document';

    if (window.pdfjsLib && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
    }

    function esc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function isPdfFile(f) {
      if (!f) return false;
      return f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
    }

    function explainPdfError(err) {
      var msg = (err && err.message) ? err.message : String(err || '');
      if (err && err.name === 'PasswordException') return 'This PDF is password-protected or encrypted. Unlock it first.';
      if (/encrypt|password/i.test(msg)) return 'This PDF is password-protected or encrypted. Unlock it first.';
      return 'Could not read this PDF. It may be corrupted or unsupported.';
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { LKSaveFile.showToast('Text copied!'); });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        LKSaveFile.showToast('Text copied!');
      }
    }

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <label class="file-drop">'
      + '    <input id="pttFile" type="file" accept="application/pdf,.pdf" />'
      + '    <span id="pttFileLbl">Tap to Choose PDF (Max ' + MAX_MB + ' MB)</span>'
      + '  </label>'
      + '  <div id="pttStatus" style="margin-top:8px;font-size:13px;color:var(--muted);"></div>'
      + '</div>'
      + '<div id="pttErr" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="pttResult" class="hidden">'
      + '  <div id="pttWarn" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '  <div class="panel">'
      + '    <div class="form-row" style="margin-bottom:10px;">'
      + '      <button id="pttCopyBtn" class="btn-secondary" type="button">Copy Text</button>'
      + '      <button id="pttSaveBtn" class="btn-primary" type="button">Save .txt</button>'
      + '    </div>'
      + '    <textarea id="pttOut" readonly style="width:100%;height:260px;border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--bg);color:var(--text);font-size:13px;font-family:monospace;"></textarea>'
      + '  </div>'
      + '</div>';

    var fileInput = document.getElementById('pttFile');
    var fileLbl = document.getElementById('pttFileLbl');
    var status = document.getElementById('pttStatus');
    var errBox = document.getElementById('pttErr');
    var warnBox = document.getElementById('pttWarn');
    var resWrap = document.getElementById('pttResult');
    var outArea = document.getElementById('pttOut');

    function showErr(text) {
      errBox.textContent = text;
      errBox.classList.remove('hidden');
      resWrap.classList.add('hidden');
      status.textContent = '';
    }

    fileInput.onchange = async function () {
      errBox.classList.add('hidden');
      warnBox.classList.add('hidden');
      resWrap.classList.add('hidden');
      status.textContent = '';
      extractedText = '';
      outArea.value = '';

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
      if (!window.pdfjsLib) {
        showErr('PDF reader library (pdf.js) is not loaded.');
        return;
      }

      srcName = String(f.name || 'document').replace(/\.pdf$/i, '');
      fileLbl.textContent = esc(f.name);
      var doc = null;
      try {
        var data = new Uint8Array(await f.arrayBuffer());
        doc = await pdfjsLib.getDocument({ data: data }).promise;
        var count = doc.numPages;
        var scanPages = Math.min(count, MAX_PAGES);
        var chunks = [];
        var hasAnyText = false;

        for (var i = 1; i <= scanPages; i++) {
          status.textContent = 'Extracting page ' + i + ' of ' + scanPages + '...';
          var page = await doc.getPage(i);
          var tc = await page.getTextContent();
          var text = tc.items.map(function (it) { return it.str || ''; }).join(' ').replace(/\s+/g, ' ').trim();
          if (page.cleanup) page.cleanup();

          if (text) hasAnyText = true;
          chunks.push('--- Page ' + i + ' ---\n' + (text || '[No text on this page]'));
        }

        extractedText = chunks.join('\n\n');
        outArea.value = extractedText;
        status.textContent = 'Done (' + scanPages + ' page(s)).';

        if (!hasAnyText) {
          warnBox.textContent = 'This PDF looks scanned (no selectable text found). There is no OCR in this offline tool.';
          warnBox.classList.remove('hidden');
        } else if (count > scanPages) {
          warnBox.textContent = 'Stopped at ' + MAX_PAGES + ' pages (out of ' + count + ') to save phone memory.';
          warnBox.classList.remove('hidden');
        }
        resWrap.classList.remove('hidden');
      } catch (err) {
        showErr(explainPdfError(err));
      } finally {
        if (doc && doc.destroy) doc.destroy();
      }
    };

    document.getElementById('pttCopyBtn').onclick = function () {
      if (extractedText) copyText(extractedText);
    };

    document.getElementById('pttSaveBtn').onclick = function () {
      if (!extractedText) return;
      var blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
      LKSaveFile.save(blob, srcName + '_text.txt');
    };
  }
};
