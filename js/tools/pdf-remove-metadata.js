window.LKTools = window.LKTools || {};

window.LKTools.pdfRemoveMetadata = {
  id: 'pdf-remove-metadata',
  tab: 'pdf',
  icon: '🧹',
  name: 'Remove PDF Metadata',
  desc: 'View & strip hidden PDF author/info fields.',

  render(container) {
    var MAX_MB = 30;
    var MAX_BYTES = MAX_MB * 1024 * 1024;
    var srcFile = null;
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

    function readMeta(doc) {
      return {
        title: doc.getTitle() || '',
        author: doc.getAuthor() || '',
        subject: doc.getSubject() || '',
        creator: doc.getCreator() || '',
        producer: doc.getProducer() || '',
        keywords: doc.getKeywords() || ''
      };
    }

    function renderMetaRows(m) {
      var dash = '<span style="color:var(--muted);">(empty)</span>';
      return ''
        + '<div class="checker-row"><span>Title</span><b>' + (m.title ? esc(m.title) : dash) + '</b></div>'
        + '<div class="checker-row"><span>Author</span><b>' + (m.author ? esc(m.author) : dash) + '</b></div>'
        + '<div class="checker-row"><span>Subject</span><b>' + (m.subject ? esc(m.subject) : dash) + '</b></div>'
        + '<div class="checker-row"><span>Creator</span><b>' + (m.creator ? esc(m.creator) : dash) + '</b></div>'
        + '<div class="checker-row"><span>Producer</span><b>' + (m.producer ? esc(m.producer) : dash) + '</b></div>'
        + '<div class="checker-row"><span>Keywords</span><b>' + (m.keywords ? esc(m.keywords) : dash) + '</b></div>';
    }

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <label class="file-drop">'
      + '    <input id="prmFile" type="file" accept="application/pdf,.pdf" />'
      + '    <span id="prmFileLbl">Tap to Choose PDF (Max ' + MAX_MB + ' MB)</span>'
      + '  </label>'
      + '</div>'
      + '<div id="prmErr" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="prmCurrent" class="hidden">'
      + '  <div id="prmCurrentCard" class="checker-card"></div>'
      + '  <button id="prmStripBtn" class="btn-primary full-width" style="margin-bottom:12px;" type="button">Strip Metadata &amp; Create Clean Copy</button>'
      + '</div>'
      + '<div id="prmAfter" class="hidden">'
      + '  <div id="prmAfterCard" class="checker-card"></div>'
      + '  <button id="prmSaveBtn" class="btn-primary full-width" type="button">Save Clean PDF</button>'
      + '</div>';

    var fileInput = document.getElementById('prmFile');
    var fileLbl = document.getElementById('prmFileLbl');
    var errBox = document.getElementById('prmErr');
    var curWrap = document.getElementById('prmCurrent');
    var afterWrap = document.getElementById('prmAfter');
    var stripBtn = document.getElementById('prmStripBtn');

    function showErr(text) {
      errBox.textContent = text;
      errBox.classList.remove('hidden');
      curWrap.classList.add('hidden');
      afterWrap.classList.add('hidden');
    }

    function clearErr() {
      errBox.classList.add('hidden');
      errBox.textContent = '';
    }

    fileInput.onchange = async function () {
      clearErr();
      srcFile = null;
      outputBlob = null;
      curWrap.classList.add('hidden');
      afterWrap.classList.add('hidden');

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
        var meta = readMeta(doc);
        srcFile = f;
        fileLbl.textContent = esc(f.name) + ' (' + (f.size / 1024).toFixed(1) + ' KB)';
        document.getElementById('prmCurrentCard').innerHTML = '<h3 class="checker-title">Current Metadata</h3>' + renderMetaRows(meta);
        curWrap.classList.remove('hidden');
      } catch (err) {
        fileLbl.textContent = 'Tap to Choose PDF (Max ' + MAX_MB + ' MB)';
        showErr(explainPdfError(err));
      }
    };

    stripBtn.onclick = async function () {
      if (!srcFile) return;
      clearErr();
      stripBtn.disabled = true;
      stripBtn.textContent = 'Stripping...';

      try {
        var buf = await srcFile.arrayBuffer();
        var doc = await PDFLib.PDFDocument.load(buf, { updateMetadata: false });

        // Remove every key of the Info dictionary (dates, custom fields) and the hidden XMP metadata stream
        try {
          var infoRef = doc.context.trailerInfo && doc.context.trailerInfo.Info;
          var infoDict = infoRef ? doc.context.lookup(infoRef) : null;
          if (infoDict && infoDict.keys) {
            infoDict.keys().forEach(function (k) { infoDict.delete(k); });
          }
          var xmpRef = doc.catalog.get(PDFLib.PDFName.of('Metadata'));
          doc.catalog.delete(PDFLib.PDFName.of('Metadata'));
          if (xmpRef instanceof PDFLib.PDFRef) doc.context.delete(xmpRef);
        } catch (metaErr) { /* fall back to the setters below */ }

        doc.setTitle('');
        doc.setAuthor('');
        doc.setSubject('');
        doc.setKeywords([]);
        doc.setCreator('');
        doc.setProducer('');

        // updateMetadata: false prevents pdf-lib from writing its own default Producer/Creator
        var cleanBytes = await doc.save({ updateMetadata: false });
        var verifyDoc = await PDFLib.PDFDocument.load(cleanBytes, { updateMetadata: false });
        var verifyMeta = readMeta(verifyDoc);

        outputBlob = new Blob([cleanBytes], { type: 'application/pdf' });
        document.getElementById('prmAfterCard').innerHTML = ''
          + '<h3 class="checker-title">Cleaned Metadata (Verified)</h3>'
          + renderMetaRows(verifyMeta)
          + '<div class="checker-row"><span>Clean File Size</span><b>' + (outputBlob.size / 1024).toFixed(1) + ' KB</b></div>';
        afterWrap.classList.remove('hidden');
      } catch (err) {
        showErr(explainPdfError(err));
      } finally {
        stripBtn.disabled = false;
        stripBtn.textContent = 'Strip Metadata & Create Clean Copy';
      }
    };

    document.getElementById('prmSaveBtn').onclick = function () {
      if (!outputBlob) return;
      LKSaveFile.save(outputBlob, 'localkit_clean_metadata_' + Date.now() + '.pdf');
    };
  }
};
