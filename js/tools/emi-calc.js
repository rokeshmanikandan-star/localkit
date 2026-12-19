window.LKTools = window.LKTools || {};

window.LKTools.emiCalc = {
  id: 'emi-calc',
  tab: 'money',
  icon: '🏦',
  name: 'EMI Calculator',
  desc: 'Monthly EMI, total interest & payment schedule.',

  render(container) {
    let lastSummary = '';
    let schedule = [];
    let showAll = false;

    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="form-group">
            <label for="emAmount">Loan Amount (₹)</label>
            <input id="emAmount" type="number" min="0" step="any" value="100000" />
          </div>
          <div class="form-group">
            <label for="emRate">Yearly Interest Rate (%)</label>
            <input id="emRate" type="number" min="0" max="100" step="any" value="12" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="emTenure">Tenure</label>
            <input id="emTenure" type="number" min="1" max="600" value="12" />
          </div>
          <div class="form-group">
            <label for="emUnit">Tenure Unit</label>
            <select id="emUnit">
              <option value="months" selected>Months</option>
              <option value="years">Years</option>
            </select>
          </div>
        </div>
        <button id="emRunBtn" class="btn-primary full-width" type="button">Calculate EMI</button>
      </div>

      <div id="emResult" class="hidden">
        <div id="emCard" class="checker-card"></div>
        <button id="emCopyBtn" class="btn-secondary full-width" style="margin-bottom:12px;" type="button">Copy Result</button>
        <div class="panel">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <b>Month-by-Month Schedule</b>
            <button id="emToggleBtn" class="btn-small" type="button">Show All</button>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:right;">
              <thead>
                <tr style="border-bottom:1px solid var(--border);color:var(--muted);">
                  <th style="text-align:left;padding:6px 4px;">Mo</th>
                  <th style="padding:6px 4px;">Opening</th>
                  <th style="padding:6px 4px;">Interest</th>
                  <th style="padding:6px 4px;">Principal</th>
                  <th style="padding:6px 4px;">Closing</th>
                </tr>
              </thead>
              <tbody id="emTableBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    function fmt(n) {
      if (!isFinite(n)) return '0.00';
      return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

    function renderTable() {
      const tbody = document.getElementById('emTableBody');
      const toggleBtn = document.getElementById('emToggleBtn');
      const rows = showAll ? schedule : schedule.slice(0, 12);
      tbody.innerHTML = rows.map((r) => `
        <tr style="border-bottom:1px solid var(--border);">
          <td style="text-align:left;padding:5px 4px;">${r.m}</td>
          <td style="padding:5px 4px;">${fmt(r.open)}</td>
          <td style="padding:5px 4px;">${fmt(r.int)}</td>
          <td style="padding:5px 4px;">${fmt(r.prin)}</td>
          <td style="padding:5px 4px;">${fmt(r.close)}</td>
        </tr>
      `).join('');
      if (schedule.length <= 12) {
        toggleBtn.classList.add('hidden');
      } else {
        toggleBtn.classList.remove('hidden');
        toggleBtn.textContent = showAll ? 'Show First 12' : `Show All (${schedule.length})`;
      }
    }

    document.getElementById('emToggleBtn').onclick = function () {
      showAll = !showAll;
      renderTable();
    };

    document.getElementById('emRunBtn').onclick = function () {
      const P = Math.max(0, Number(document.getElementById('emAmount').value) || 0);
      const rate = Math.max(0, Number(document.getElementById('emRate').value) || 0);
      const rawTenure = Math.max(0, Math.floor(Number(document.getElementById('emTenure').value) || 0));
      const unit = document.getElementById('emUnit').value;
      const n = Math.min(600, unit === 'years' ? rawTenure * 12 : rawTenure);

      if (P <= 0 || n <= 0) {
        LKSaveFile.showToast('Enter a valid loan amount and tenure.');
        return;
      }

      const r = rate / 12 / 100;
      const emi = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      const totalPayment = emi * n;
      const totalInterest = Math.max(0, totalPayment - P);

      schedule = [];
      let bal = P;
      for (let m = 1; m <= n; m++) {
        const interest = r === 0 ? 0 : bal * r;
        let principal = emi - interest;
        if (m === n || principal > bal) principal = bal;
        const close = Math.max(0, bal - principal);
        schedule.push({ m, open: bal, int: interest, prin: principal, close });
        bal = close;
      }

      showAll = false;
      document.getElementById('emCard').innerHTML = `
        <h3 class="checker-title">EMI Summary</h3>
        <div class="checker-row"><span>Monthly EMI</span><b class="status-ok">₹ ${fmt(emi)}</b></div>
        <div class="checker-row"><span>Principal Amount</span><b>₹ ${fmt(P)}</b></div>
        <div class="checker-row"><span>Total Interest (${rate}% / yr)</span><b>₹ ${fmt(totalInterest)}</b></div>
        <div class="checker-row"><span>Total Payment (${n} months)</span><b>₹ ${fmt(totalPayment)}</b></div>
      `;
      renderTable();
      document.getElementById('emResult').classList.remove('hidden');

      lastSummary = `Loan: Rs ${fmt(P)}\nRate: ${rate}% p.a.\nTenure: ${n} months\nMonthly EMI: Rs ${fmt(emi)}\nTotal Interest: Rs ${fmt(totalInterest)}\nTotal Payment: Rs ${fmt(totalPayment)}`;
    };

    document.getElementById('emCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};
