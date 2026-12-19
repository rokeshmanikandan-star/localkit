window.LKTools = window.LKTools || {};

window.LKTools.gstCalc = {
  id: 'gst-calc',
  tab: 'money',
  icon: '🧾',
  name: 'GST Calculator',
  desc: 'Add or remove GST with CGST/SGST split.',

  render(container) {
    let lastSummary = '';

    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="form-group">
            <label for="gstAmount">Amount (₹)</label>
            <input id="gstAmount" type="number" min="0" step="any" value="1000" />
          </div>
          <div class="form-group">
            <label for="gstMode">Mode</label>
            <select id="gstMode">
              <option value="add">Add GST (Exclusive)</option>
              <option value="remove">Remove GST (Inclusive)</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="gstRateSel">GST Rate (%)</label>
            <select id="gstRateSel">
              <option value="5">5%</option>
              <option value="12">12%</option>
              <option value="18" selected>18%</option>
              <option value="28">28%</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div class="form-group hidden" id="gstCustomWrap">
            <label for="gstCustomRate">Custom Rate (%)</label>
            <input id="gstCustomRate" type="number" min="0" max="100" step="any" value="3" />
          </div>
        </div>
        <button id="gstRunBtn" class="btn-primary full-width" type="button">Calculate GST</button>
      </div>

      <div id="gstResult" class="hidden">
        <div id="gstCard" class="checker-card"></div>
        <button id="gstCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>
      </div>
    `;

    const rateSel = document.getElementById('gstRateSel');
    const customWrap = document.getElementById('gstCustomWrap');
    rateSel.onchange = function () {
      customWrap.classList.toggle('hidden', rateSel.value !== 'custom');
    };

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

    document.getElementById('gstRunBtn').onclick = function () {
      const amount = Math.max(0, Number(document.getElementById('gstAmount').value) || 0);
      const mode = document.getElementById('gstMode').value;
      const rate = rateSel.value === 'custom'
        ? Math.max(0, Number(document.getElementById('gstCustomRate').value) || 0)
        : Math.max(0, Number(rateSel.value) || 0);

      let base = 0;
      let gst = 0;
      let total = 0;

      if (mode === 'add') {
        base = amount;
        gst = (base * rate) / 100;
        total = base + gst;
      } else {
        total = amount;
        base = rate === 0 ? total : total / (1 + rate / 100);
        gst = total - base;
      }

      const halfGst = gst / 2;
      const halfRate = rate / 2;

      document.getElementById('gstCard').innerHTML = `
        <h3 class="checker-title">GST Breakdown (${mode === 'add' ? 'Add' : 'Remove'} ${rate}%)</h3>
        <div class="checker-row"><span>Base Amount</span><b>₹ ${fmt(base)}</b></div>
        <div class="checker-row"><span>Total GST (${rate}%)</span><b>₹ ${fmt(gst)}</b></div>
        <div class="checker-row"><span>CGST (${halfRate}%) / SGST (${halfRate}%)</span><b>₹ ${fmt(halfGst)} each</b></div>
        <div class="checker-row"><span>Total Amount</span><b class="status-ok">₹ ${fmt(total)}</b></div>
      `;
      document.getElementById('gstResult').classList.remove('hidden');

      lastSummary = `Mode: ${mode === 'add' ? 'Add GST' : 'Remove GST'} (${rate}%)\nBase: Rs ${fmt(base)}\nGST: Rs ${fmt(gst)} (CGST ${halfRate}%: Rs ${fmt(halfGst)}, SGST ${halfRate}%: Rs ${fmt(halfGst)})\nTotal: Rs ${fmt(total)}`;
    };

    document.getElementById('gstCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};
