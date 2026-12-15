window.LKTools = window.LKTools || {};

window.LKTools.mergeSplitPdf = {
  id: 'merge-split-pdf',
  tab: 'pdf',
  icon: '✂️',
  name: 'Merge & Split PDF',
  desc: 'Combine PDFs or extract page ranges.',

  render(container) {
    container.innerHTML = `
      <div class="panel">
        <div class="form-group">
          <label for="mspMode">Mode</label>
          <select id="mspMode">
            <option value="merge">Merge Multiple PDFs</option>
            <option value="split">Split PDF by Page Range</option>
          </select>
        </div>

        <div id="mspMergeBox">
          <label class="file-drop">
            <input id="mspMergeInput" type="file" accept="application/pdf" multiple />
            <span>📄 Tap to Add PDFs to Merge</span>
          </label>
          <div id="mspMergeList" style="margin-top:10px;display:flex;flex-direction:column;gap:8px;"></div>
          <button id="mspMergeBtn" class="btn-primary full-width" style="margin-top:12px;" type="button" disabled>Merge PDFs</button>
        </div>

        <div id="mspSplitBox" class="hidden">
          <label class="file-drop">
            <input id="mspSplitInput" type="file" accept="application/pdf" />
            <span id="mspSplitLabel">📄 Tap to Choose 1 PDF to Split</span>
          </label>
          <div class="form-group" style="margin-top:12px;">
            <label for="mspRange">Page Ranges (e.g. 1-3,5,8-10)</label>
            <input id="mspRange" type="text" placeholder="1-3,5" />
          </div>
          <button id="mspSplitBtn" class="btn-primary full-width" type="button" disabled>Extract Pages as PDF</button>
        </div>
      </div>

      <div id="mspPreview" class="panel hidden">
        <div class="preview-box">
          <div><b>PDF Ready</b></div>
          <div id="mspInfo" class="preview-stats"></div>
        </div>
        <button id="mspSaveBtn" class="btn-primary full-width" style="margin-top:12px;" type="button">Save PDF</button>
      </div>
      <div id="mspChecker"></div>
    `;

    let mergeFiles = [];
    let splitFile = null;
    let splitTotalPages = 0;
    let outputBlob = null;

    const modeSel = document.getElementById('mspMode');
    const mergeBox = document.getElementById('mspMergeBox');
    const splitBox = document.getElementById('mspSplitBox');
    const mergeList = document.getElementById('mspMergeList');
    const mergeBtn = document.getElementById('mspMergeBtn');
    const splitBtn = document.getElementById('mspSplitBtn');

    modeSel.onchange = function () {
      const isMerge = modeSel.value === 'merge';
      mergeBox.classList.toggle('hidden', !isMerge);
      splitBox.classList.toggle('hidden', isMerge);
      document.getElementById('mspPreview').classList.add('hidden');
      document.getElementById('mspChecker').innerHTML = '';
    };

    function renderMergeList() {
      mergeList.innerHTML = '';
      mergeBtn.disabled = mergeFiles.length < 2;
      mergeFiles.forEach((f, idx) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;padding:8px;border:1px solid var(--border);border-radius:10px;background:var(--bg);font-size:13px;';
        row.innerHTML = `
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">${idx + 1}. ${LKPresets.escapeHtml(f.name)} (${(f.size / 1024).toFixed(0)} KB)</span>
          <div style="display:flex;gap:4px;">
            <button type="button" class="btn-small" data-act="up">▲</button>
            <button type="button" class="btn-small" data-act="dn">▼</button>
            <button type="button" class="btn-small" data-act="rm">✕</button>
          </div>
        `;
        row.querySelector('[data-act="up"]').onclick = () => {
          if (idx === 0) return;
          [mergeFiles[idx - 1], mergeFiles[idx]] = [mergeFiles[idx], mergeFiles[idx - 1]];
          renderMergeList();
        };
        row.querySelector('[data-act="dn"]').onclick = () => {
          if (idx >= mergeFiles.length - 1) return;
          [mergeFiles[idx + 1], mergeFiles[idx]] = [mergeFiles[idx], mergeFiles[idx + 1]];
          renderMergeList();
        };
        row.querySelector('[data-act="rm"]').onclick = () => {
          mergeFiles.splice(idx, 1);
          renderMergeList();
        };
        mergeList.appendChild(row);
      });
    }

    document.getElementById('mspMergeInput').onchange = function (e) {
      if (e.target.files && e.target.files.length) {
        mergeFiles = mergeFiles.concat(Array.from(e.target.files));
        e.target.value = '';
        renderMergeList();
      }
    };

    mergeBtn.onclick = async function () {
      mergeBtn.disabled = true;
      mergeBtn.textContent = 'Merging...';
      try {
        const merged = await PDFLib.PDFDocument.create();
        let origTotal = 0;
        for (let i = 0; i < mergeFiles.length; i++) {
          origTotal += mergeFiles[i].size;
          const buf = await mergeFiles[i].arrayBuffer();
          const src = await PDFLib.PDFDocument.load(buf);
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const outBytes = await merged.save();
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });
        showResult(origTotal, outputBlob.size, merged.getPageCount());
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        mergeBtn.disabled = mergeFiles.length < 2;
        mergeBtn.textContent = 'Merge PDFs';
      }
    };

    document.getElementById('mspSplitInput').onchange = async function (e) {
      if (!e.target.files || !e.target.files[0]) return;
      splitFile = e.target.files[0];
      try {
        const buf = await splitFile.arrayBuffer();
        const doc = await PDFLib.PDFDocument.load(buf);
        splitTotalPages = doc.getPageCount();
        document.getElementById('mspSplitLabel').textContent =
          `✅ ${splitFile.name} (${splitTotalPages} pages)`;
        splitBtn.disabled = false;
      } catch (err) {
        LKSaveFile.showToast('Could not read PDF: ' + err.message);
      }
    };

    function parseRanges(str, maxPage) {
      const set = [];
      const parts = str.split(',');
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i].trim();
        if (!p) continue;
        if (p.includes('-')) {
          const [aStr, bStr] = p.split('-');
          const a = Math.max(1, parseInt(aStr, 10));
          const b = Math.min(maxPage, parseInt(bStr, 10));
          if (!isNaN(a) && !isNaN(b)) {
            const step = a <= b ? 1 : -1;
            for (let n = a; step > 0 ? n <= b : n >= b; n += step) {
              set.push(n - 1);
            }
          }
        } else {
          const n = parseInt(p, 10);
          if (!isNaN(n) && n >= 1 && n <= maxPage) set.push(n - 1);
        }
      }
      return set;
    }

    splitBtn.onclick = async function () {
      if (!splitFile) return;
      const rangeStr = document.getElementById('mspRange').value.trim();
      const indices = parseRanges(rangeStr, splitTotalPages);
      if (!indices.length) {
        LKSaveFile.showToast('Enter valid page numbers (e.g. 1-3,5)');
        return;
      }
      splitBtn.disabled = true;
      splitBtn.textContent = 'Extracting...';
      try {
        const buf = await splitFile.arrayBuffer();
        const src = await PDFLib.PDFDocument.load(buf);
        const out = await PDFLib.PDFDocument.create();
        const copied = await out.copyPages(src, indices);
        copied.forEach((p) => out.addPage(p));
        const outBytes = await out.save();
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });
        showResult(splitFile.size, outputBlob.size, out.getPageCount());
      } catch (err) {
        LKSaveFile.showToast('Error: ' + err.message);
      } finally {
        splitBtn.disabled = false;
        splitBtn.textContent = 'Extract Pages as PDF';
      }
    };

    function showResult(beforeBytes, afterBytes, pageCount) {
      document.getElementById('mspInfo').textContent =
        `Before: ${(beforeBytes / 1024).toFixed(1)} KB → After: ${(afterBytes / 1024).toFixed(1)} KB · ${pageCount} pages`;
      document.getElementById('mspPreview').classList.remove('hidden');
      document.getElementById('mspChecker').innerHTML = `
        <div class="checker-card">
          <h3 class="checker-title">Result Checker (PDF)</h3>
          <div class="checker-row">
            <span>Output Size: <b>${(afterBytes / 1024).toFixed(1)} KB</b></span>
            <span class="status-ok">✅ Ready</span>
          </div>
          <div class="checker-row">
            <span>Pages: <b>${pageCount}</b> · Format: <b>PDF</b></span>
            <span class="status-ok">✅ Pass</span>
          </div>
        </div>
      `;
    }

    document.getElementById('mspSaveBtn').onclick = function () {
      if (outputBlob) LKSaveFile.save(outputBlob, `localkit_${modeSel.value}_${Date.now()}.pdf`);
    };
  }
};
