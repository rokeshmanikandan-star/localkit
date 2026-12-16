window.LKTools = window.LKTools || {};

window.LKTools.marksCalc = {
  id: 'marks-calc',
  tab: 'exam',
  icon: '📝',
  name: 'Marks & Aggregate %',
  desc: 'Subject-wise total, percentage & pass/fail.',

  render(container) {
    let subjects = [
      { name: 'Subject 1', got: 75, max: 100 },
      { name: 'Subject 2', got: 68, max: 100 },
      { name: 'Subject 3', got: 82, max: 100 }
    ];
    let lastSummary = '';

    container.innerHTML = `
      <div class="panel">
        <div class="form-group">
          <label for="mcPassPct">Pass Percentage (%)</label>
          <input id="mcPassPct" type="number" min="0" max="100" value="33" />
        </div>
        <div id="mcRows" style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;"></div>
        <div class="form-row">
          <button id="mcAddBtn" class="btn-secondary" type="button">+ Add Subject</button>
          <button id="mcRunBtn" class="btn-primary" type="button">Calculate Total</button>
        </div>
      </div>

      <div id="mcResult" class="hidden">
        <div id="mcCard" class="checker-card"></div>
        <button id="mcCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>
      </div>
    `;

    const rowsEl = document.getElementById('mcRows');

    function renderRows() {
      rowsEl.innerHTML = '';
      subjects.forEach((s, idx) => {
        const row = document.createElement('div');
        row.style.cssText = 'display:grid;grid-template-columns:1.3fr 0.8fr 0.8fr auto;gap:6px;align-items:center;';
        row.innerHTML = `
          <input type="text" value="${LKPresets.escapeHtml(s.name)}" placeholder="Subject" data-f="name" style="height:38px;border:1px solid var(--border);border-radius:8px;padding:0 8px;background:var(--bg);color:var(--text);font-size:13px;" />
          <input type="number" min="0" value="${s.got}" placeholder="Got" data-f="got" style="height:38px;border:1px solid var(--border);border-radius:8px;padding:0 6px;background:var(--bg);color:var(--text);font-size:13px;" />
          <input type="number" min="0" value="${s.max}" placeholder="Max" data-f="max" style="height:38px;border:1px solid var(--border);border-radius:8px;padding:0 6px;background:var(--bg);color:var(--text);font-size:13px;" />
          <button type="button" class="btn-small" data-act="rm">✕</button>
        `;
        row.querySelector('[data-f="name"]').oninput = (e) => { s.name = e.target.value; };
        row.querySelector('[data-f="got"]').oninput = (e) => { s.got = Math.max(0, Number(e.target.value) || 0); };
        row.querySelector('[data-f="max"]').oninput = (e) => { s.max = Math.max(0, Number(e.target.value) || 0); };
        row.querySelector('[data-act="rm"]').onclick = () => {
          if (subjects.length <= 1) return;
          subjects.splice(idx, 1);
          renderRows();
        };
        rowsEl.appendChild(row);
      });
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => LKSaveFile.showToast('Result copied!'));
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        LKSaveFile.showToast('Result copied!');
      }
    }

    document.getElementById('mcAddBtn').onclick = function () {
      subjects.push({ name: `Subject ${subjects.length + 1}`, got: 0, max: 100 });
      renderRows();
    };

    document.getElementById('mcRunBtn').onclick = function () {
      const passPct = Math.min(100, Math.max(0, Number(document.getElementById('mcPassPct').value) || 0));
      let totalGot = 0;
      let totalMax = 0;
      const lines = [];

      subjects.forEach((s) => {
        const g = Math.max(0, Number(s.got) || 0);
        const m = Math.max(0, Number(s.max) || 0);
        totalGot += g;
        totalMax += m;
        lines.push(`${s.name || 'Subject'}: ${g}/${m}`);
      });

      const pct = totalMax > 0 ? (totalGot / totalMax) * 100 : 0;
      const passed = totalMax > 0 && pct >= passPct;

      document.getElementById('mcCard').innerHTML = `
        <h3 class="checker-title">Aggregate Result</h3>
        <div class="checker-row">
          <span>Total Marks</span>
          <b>${totalGot} / ${totalMax}</b>
        </div>
        <div class="checker-row">
          <span>Percentage</span>
          <b>${pct.toFixed(2)}%</b>
        </div>
        <div class="checker-row">
          <span>Status (Pass ≥ ${passPct}%)</span>
          <span class="${passed ? 'status-ok' : 'status-bad'}">${passed ? '✅ Pass' : '❌ Fail'}</span>
        </div>
      `;
      document.getElementById('mcResult').classList.remove('hidden');

      lastSummary = `${lines.join('\n')}\nTotal: ${totalGot}/${totalMax} (${pct.toFixed(2)}%)\nStatus: ${passed ? 'Pass' : 'Fail'} (Pass >= ${passPct}%)`;
    };

    document.getElementById('mcCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };

    renderRows();
  }
};

