window.LKTools = window.LKTools || {};

window.LKTools.sipLumpsum = {
  id: 'sip-lumpsum',
  tab: 'money',
  icon: '📈',
  name: 'SIP & Lumpsum',
  desc: 'Estimated future value of SIP & lumpsum.',

  render(container) {
    let lastSummary = '';

    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="form-group">
            <label for="slSip">Monthly SIP (₹)</label>
            <input id="slSip" type="number" min="0" step="any" value="5000" />
          </div>
          <div class="form-group">
            <label for="slLump">Lumpsum Amount (₹)</label>
            <input id="slLump" type="number" min="0" step="any" value="100000" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="slRate">Expected Yearly Return (%)</label>
            <input id="slRate" type="number" min="0" max="100" step="any" value="12" />
          </div>
          <div class="form-group">
            <label for="slYears">Time Period (Years)</label>
            <input id="slYears" type="number" min="0" max="60" step="any" value="10" />
          </div>
        </div>
        <p style="font-size:12px;color:var(--muted);margin:0 0 12px 0;">
          These figures are estimates, not guaranteed returns. Actual market returns vary.
        </p>
        <button id="slRunBtn" class="btn-primary full-width" type="button">Calculate Estimate</button>
      </div>

      <div id="slResult" class="hidden">
        <div id="slCard" class="checker-card"></div>
        <button id="slCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>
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

    document.getElementById('slRunBtn').onclick = function () {
      const sip = Math.max(0, Number(document.getElementById('slSip').value) || 0);
      const lump = Math.max(0, Number(document.getElementById('slLump').value) || 0);
      const rate = Math.max(0, Number(document.getElementById('slRate').value) || 0);
      const years = Math.max(0, Number(document.getElementById('slYears').value) || 0);

      const months = years * 12;
      const monthlyRate = rate / 12 / 100;

      const sipInvested = sip * months;
      let sipFinal = sipInvested;
      if (sip > 0 && months > 0 && monthlyRate > 0) {
        sipFinal = sip * ((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate);
      }
      const sipGains = Math.max(0, sipFinal - sipInvested);

      const lumpInvested = lump;
      const lumpFinal = lump * Math.pow(1 + rate / 100, years);
      const lumpGains = Math.max(0, lumpFinal - lumpInvested);

      const totalInvested = sipInvested + lumpInvested;
      const totalGains = sipGains + lumpGains;
      const totalFinal = sipFinal + lumpFinal;

      document.getElementById('slCard').innerHTML = `
        <h3 class="checker-title">Estimated Returns (Not Guaranteed)</h3>
        <div class="checker-row"><span><b>SIP</b> (${years} yrs @ ${rate}%)</span><span></span></div>
        <div class="checker-row"><span>SIP Invested</span><b>₹ ${fmt(sipInvested)}</b></div>
        <div class="checker-row"><span>SIP Estimated Gains</span><b>₹ ${fmt(sipGains)}</b></div>
        <div class="checker-row"><span>SIP Estimated Final Value</span><b class="status-ok">₹ ${fmt(sipFinal)}</b></div>
        <div class="checker-row"><span><b>Lumpsum</b> (${years} yrs @ ${rate}%)</span><span></span></div>
        <div class="checker-row"><span>Lumpsum Invested</span><b>₹ ${fmt(lumpInvested)}</b></div>
        <div class="checker-row"><span>Lumpsum Estimated Gains</span><b>₹ ${fmt(lumpGains)}</b></div>
        <div class="checker-row"><span>Lumpsum Estimated Final Value</span><b class="status-ok">₹ ${fmt(lumpFinal)}</b></div>
        <div class="checker-row"><span><b>Combined Estimated Value</b></span><b class="status-ok">₹ ${fmt(totalFinal)}</b></div>
      `;
      document.getElementById('slResult').classList.remove('hidden');

      lastSummary = `Estimates only (not guaranteed returns)\nRate: ${rate}% p.a., Period: ${years} yrs\nSIP: Invested Rs ${fmt(sipInvested)}, Gains Rs ${fmt(sipGains)}, Final Rs ${fmt(sipFinal)}\nLumpsum: Invested Rs ${fmt(lumpInvested)}, Gains Rs ${fmt(lumpGains)}, Final Rs ${fmt(lumpFinal)}\nCombined: Invested Rs ${fmt(totalInvested)}, Gains Rs ${fmt(totalGains)}, Final Rs ${fmt(totalFinal)}`;
    };

    document.getElementById('slCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};
