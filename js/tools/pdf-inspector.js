window.LKTools = window.LKTools || {};

window.LKTools.pdfInspector = {
  id: 'pdf-inspector',
  tab: 'pdf',
  icon: '🔍',
  name: 'PDF Inspector',
  desc: 'Check pages, mm sizes, rotation, metadata & lock.',

  render(container) {
    var MAX_MB = 30;
    var MAX_BYTES = MAX_MB * 1024 * 1024;
    var lastReport = '';

    function esc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function isPdfFile(f) {
      if (!f) return false;
      return f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
    }

    function ptToMm(pt) {
      return pt * 25.4 / 72;
    }

    function detectPaperName(wMm, hMm) {
      var shortSide = Math.min(wMm, hMm);
      var longSide = Math.max(wMm, hMm);
      var specs = [
        { name: 'A4', w: 210, h: 297 },
        { name: 'A3', w: 297, h: 420 },
        { name: 'A5', w: 148, h: 210 },
        { name: 'Letter', w: 215.9, h: 279.4 },
        { name: 'Legal', w: 215.9, h: 355.6 }
      ];
      for (var i = 0; i < specs.length; i++) {
        if (Math.abs(shortSide - specs[i].w) <= 3.5 && Math.abs(longSide - specs[i].h) <= 3.5) {
          return specs[i].name;
        }
      }
      return 'Custom';
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { LKSaveFile.showToast('Report copied!'); });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        LKSaveFile.showToast('Report copied!');
      }
    }

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <label class="file-drop">'
      + '    <input id="piFile" type="file" accept="application/pdf,.pdf" />'
      + '    <span id="piFileLbl">Tap to Choose PDF (Max ' + MAX_MB + ' MB)</span>'
      + '  </label>'
      + '</div>'
      + '<div id="piErr" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="piResult" class="hidden">'
      + '  <div id="piSummaryCard" class="checker-card"></div>'
      + '  <div id="piMetaCard" class="checker-card"></div>'
      + '  <div id="piPagesCard" class="checker-card"></div>'
      + '  <button id="piCopyBtn" class="btn-secondary full-width" type="button">Copy Report</button>'
      + '</div>';

    var fileInput = document.getElementById('piFile');
    var fileLbl = document.getElementById('piFileLbl');
    var errBox = document.getElementById('piErr');
    var resWrap = document.getElementById('piResult');

    function showErr(text) {
      errBox.textContent = text;
      errBox.classList.remove('hidden');
      resWrap.classList.add('hidden');
    }

    fileInput.onchange = async function () {
      errBox.classList.add('hidden');
      resWrap.classList.add('hidden');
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

      fileLbl.textContent = esc(f.name);
      try {
        var buf = await f.arrayBuffer();
        var doc = null;
        var encrypted = false;

        try {
          doc = await PDFLib.PDFDocument.load(buf, { updateMetadata: false });
        } catch (loadErr) {
          if (/encrypt|password/i.test((loadErr && loadErr.message) || '')) {
            encrypted = true;
            doc = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false });
          } else {
            throw loadErr;
          }
        }

        var count = doc.getPageCount();
        var sizeKb = (f.size / 1024).toFixed(1);
        var sizeMb = (f.size / (1024 * 1024)).toFixed(2);

        document.getElementById('piSummaryCard').innerHTML = ''
          + '<h3 class="checker-title">File Summary</h3>'
          + '<div class="checker-row"><span>File Name</span><b>' + esc(f.name) + '</b></div>'
          + '<div class="checker-row"><span>File Size</span><b>' + sizeKb + ' KB (' + sizeMb + ' MB)</b></div>'
          + '<div class="checker-row"><span>Page Count</span><b>' + count + '</b></div>'
          + '<div class="checker-row"><span>Encrypted</span><b class="' + (encrypted ? 'status-bad' : 'status-ok') + '">' + (encrypted ? 'Yes (Password Protected)' : 'No') + '</b></div>';

        var meta = {
          Title: doc.getTitle() || '',
          Author: doc.getAuthor() || '',
          Subject: doc.getSubject() || '',
          Creator: doc.getCreator() || '',
          Producer: doc.getProducer() || '',
          Keywords: doc.getKeywords() || ''
        };
        var metaRows = '';
        var metaLines = [];
        Object.keys(meta).forEach(function (k) {
          var v = meta[k];
          metaRows += '<div class="checker-row"><span>' + k + '</span><b>' + (v ? esc(v) : '<span style="color:var(--muted);">(empty)</span>') + '</b></div>';
          metaLines.push(k + ': ' + (v || '(empty)'));
        });
        document.getElementById('piMetaCard').innerHTML = '<h3 class="checker-title">Metadata</h3>' + metaRows;

        var pageRows = '';
        var pageLines = [];
        var maxShow = Math.min(count, 100);
        for (var i = 0; i < maxShow; i++) {
          var pg = doc.getPage(i);
          var sz = pg.getSize();
          var wMm = ptToMm(sz.width);
          var hMm = ptToMm(sz.height);
          var name = detectPaperName(wMm, hMm);
          var rot = pg.getRotation().angle || 0;
          var line = 'Page ' + (i + 1) + ': ' + wMm.toFixed(1) + ' x ' + hMm.toFixed(1) + ' mm (' + name + '), rot ' + rot + ' deg';
          pageRows += '<div class="checker-row"><span>Page ' + (i + 1) + ' (' + name + ')</span><b>' + wMm.toFixed(1) + ' × ' + hMm.toFixed(1) + ' mm · ' + rot + '°</b></div>';
          pageLines.push(line);
        }
        if (count > maxShow) {
          pageRows += '<div class="checker-row"><span style="color:var(--muted);">Showing first ' + maxShow + ' of ' + count + ' pages</span><span></span></div>';
        }
        document.getElementById('piPagesCard').innerHTML = '<h3 class="checker-title">Page Details</h3>' + pageRows;

        lastReport = 'File: ' + f.name + '\nSize: ' + sizeKb + ' KB\nPages: ' + count + '\nEncrypted: ' + (encrypted ? 'Yes' : 'No') + '\n\nMetadata:\n' + metaLines.join('\n') + '\n\nPages:\n' + pageLines.join('\n');
        resWrap.classList.remove('hidden');
      } catch (err) {
        showErr('Could not inspect this PDF. It may be corrupted or unsupported.');
      }
    };

    document.getElementById('piCopyBtn').onclick = function () {
      if (lastReport) copyText(lastReport);
    };
  }
};
