window.LKTools = window.LKTools || {};

window.LKTools.pdfWordCounter = {
  id: 'pdf-word-counter',
  tab: 'pdf',
  icon: '🔢',
  name: 'PDF Word Counter',
  desc: 'Words, characters & reading time per page.',

  render(container) {
    var MAX_MB = 25;
    var MAX_BYTES = MAX_MB * 1024 * 1024;
    var MAX_PAGES = 150;
    var lastReport = '';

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

    function formatReadTime(words) {
      if (words <= 0) return '0 sec';
      var totalSec = Math.ceil((words / 200) * 60);
      if (totalSec < 60) return totalSec + ' sec';
      var min = Math.floor(totalSec / 60);
      var sec = totalSec % 60;
      return sec > 0 ? (min + ' min ' + sec + ' sec') : (min + ' min');
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { LKSaveFile.showToast('Summary copied!'); });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        LKSaveFile.showToast('Summary copied!');
      }
    }

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <label class="file-drop">'
      + '    <input id="pwcFile" type="file" accept="application/pdf,.pdf" />'
      + '    <span id="pwcFileLbl">Tap to Choose PDF (Max ' + MAX_MB + ' MB)</span>'
      + '  </label>'
      + '  <div id="pwcStatus" style="margin-top:8px;font-size:13px;color:var(--muted);"></div>'
      + '</div>'
      + '<div id="pwcErr" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="pwcResult" class="hidden">'
      + '  <div id="pwcTotalCard" class="checker-card"></div>'
      + '  <div id="pwcPageCard" class="checker-card"></div>'
      + '  <button id="pwcCopyBtn" class="btn-secondary full-width" type="button">Copy Summary</button>'
      + '</div>';

    var fileInput = document.getElementById('pwcFile');
    var fileLbl = document.getElementById('pwcFileLbl');
    var status = document.getElementById('pwcStatus');
    var errBox = document.getElementById('pwcErr');
    var resWrap = document.getElementById('pwcResult');

    function showErr(text) {
      errBox.textContent = text;
      errBox.classList.remove('hidden');
      resWrap.classList.add('hidden');
      status.textContent = '';
    }

    fileInput.onchange = async function () {
      errBox.classList.add('hidden');
      resWrap.classList.add('hidden');
      status.textContent = '';
      lastReport = '';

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

      fileLbl.textContent = esc(f.name);
      var doc = null;
      try {
        var data = new Uint8Array(await f.arrayBuffer());
        doc = await pdfjsLib.getDocument({ data: data }).promise;
        var count = doc.numPages;
        var scanPages = Math.min(count, MAX_PAGES);

        var totalWords = 0;
        var totalChars = 0;
        var pageRows = '';
        var lines = [];

        for (var i = 1; i <= scanPages; i++) {
          status.textContent = 'Counting page ' + i + ' of ' + scanPages + '...';
          var page = await doc.getPage(i);
          var tc = await page.getTextContent();
          var text = tc.items.map(function (it) { return it.str || ''; }).join(' ').replace(/\s+/g, ' ').trim();
          if (page.cleanup) page.cleanup();

          if (!text) {
            pageRows += '<div class="checker-row"><span>Page ' + i + '</span><span style="color:var(--muted);">no text, may be scanned</span></div>';
            lines.push('Page ' + i + ': no text, may be scanned');
          } else {
            var words = text.split(' ').filter(Boolean).length;
            var chars = text.length;
            totalWords += words;
            totalChars += chars;
            var rt = formatReadTime(words);
            pageRows += '<div class="checker-row"><span>Page ' + i + '</span><b>' + words + ' words · ' + chars + ' chars · ' + rt + '</b></div>';
            lines.push('Page ' + i + ': ' + words + ' words, ' + chars + ' chars, ' + rt);
          }
        }

        if (count > scanPages) {
          pageRows += '<div class="checker-row"><span style="color:var(--muted);">Stopped at ' + MAX_PAGES + ' pages (total ' + count + ') to save RAM</span><span></span></div>';
        }

        var totalRt = formatReadTime(totalWords);
        document.getElementById('pwcTotalCard').innerHTML = ''
          + '<h3 class="checker-title">Total (200 WPM Reading Time)</h3>'
          + '<div class="checker-row"><span>Pages Counted</span><b>' + scanPages + (count > scanPages ? ' / ' + count : '') + '</b></div>'
          + '<div class="checker-row"><span>Total Words</span><b>' + totalWords + '</b></div>'
          + '<div class="checker-row"><span>Total Characters</span><b>' + totalChars + '</b></div>'
          + '<div class="checker-row"><span>Reading Time</span><b class="status-ok">' + totalRt + '</b></div>'
          + (totalWords === 0 ? '<div class="checker-row"><span class="status-bad">No selectable text found. This PDF may be scanned (no OCR).</span><span></span></div>' : '');

        document.getElementById('pwcPageCard').innerHTML = '<h3 class="checker-title">Per Page Breakdown</h3>' + pageRows;
        status.textContent = 'Done!';
        lastReport = 'File: ' + f.name + '\nTotal Words: ' + totalWords + '\nTotal Characters: ' + totalChars + '\nReading Time (200 WPM): ' + totalRt + '\n\n' + lines.join('\n');
        resWrap.classList.remove('hidden');
      } catch (err) {
        showErr(explainPdfError(err));
      } finally {
        if (doc && doc.destroy) doc.destroy();
      }
    };

    document.getElementById('pwcCopyBtn').onclick = function () {
      if (lastReport) copyText(lastReport);
    };
  }
};
