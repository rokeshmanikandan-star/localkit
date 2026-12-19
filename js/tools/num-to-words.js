window.LKTools = window.LKTools || {};

window.LKTools.numToWords = {
  id: 'num-to-words',
  tab: 'money',
  icon: '🔢',
  name: 'Number to Words',
  desc: 'Lakh/Crore cheque format with paise.',

  render(container) {
    let lastSummary = '';

    container.innerHTML = `
      <div class="panel">
        <div class="form-group">
          <label for="nwInput">Enter Amount (0 to 99,99,99,999.99)</label>
          <input id="nwInput" type="number" min="0" max="999999999.99" step="0.01" value="1450000" />
        </div>
        <button id="nwRunBtn" class="btn-primary full-width" type="button">Convert to Words</button>
      </div>

      <div id="nwResult" class="hidden">
        <div id="nwCard" class="checker-card"></div>
        <button id="nwCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>
      </div>
    `;

    const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    function twoDigits(n) {
      if (n === 0) return '';
      if (n < 20) return ONES[n];
      const t = Math.floor(n / 10);
      const o = n % 10;
      return TENS[t] + (o ? ' ' + ONES[o] : '');
    }

    function intToIndianWords(num) {
      if (num === 0) return 'Zero';
      const crore = Math.floor(num / 10000000);
      num %= 10000000;
      const lakh = Math.floor(num / 100000);
      num %= 100000;
      const thousand = Math.floor(num / 1000);
      num %= 1000;
      const hundred = Math.floor(num / 100);
      const rest = num % 100;

      const parts = [];
      if (crore) parts.push(twoDigits(crore) + ' Crore');
      if (lakh) parts.push(twoDigits(lakh) + ' Lakh');
      if (thousand) parts.push(twoDigits(thousand) + ' Thousand');
      if (hundred) parts.push(ONES[hundred] + ' Hundred');
      if (rest) parts.push(twoDigits(rest));
      return parts.join(' ');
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

    document.getElementById('nwRunBtn').onclick = function () {
      const raw = Number(document.getElementById('nwInput').value);
      if (!isFinite(raw) || raw < 0) {
        LKSaveFile.showToast('Enter a valid non-negative amount.');
        return;
      }
      const clamped = Math.min(999999999.99, raw);
      const totalPaise = Math.round(clamped * 100);
      const rupees = Math.floor(totalPaise / 100);
      const paise = totalPaise % 100;

      const formatted = (totalPaise / 100).toLocaleString('en-IN', {
        minimumFractionDigits: paise > 0 ? 2 : 0,
        maximumFractionDigits: 2
      });

      let words = '';
      if (rupees === 0 && paise === 0) {
        words = 'Rupees Zero Only';
      } else if (rupees > 0 && paise === 0) {
        words = `Rupees ${intToIndianWords(rupees)} Only`;
      } else if (rupees === 0 && paise > 0) {
        words = `${twoDigits(paise)} Paise Only`;
      } else {
        words = `Rupees ${intToIndianWords(rupees)} and ${twoDigits(paise)} Paise Only`;
      }

      document.getElementById('nwCard').innerHTML = `
        <h3 class="checker-title">Indian Format Result</h3>
        <div class="checker-row"><span>Formatted Number</span><b>₹ ${formatted}</b></div>
        <div class="checker-row" style="flex-direction:column;align-items:flex-start;gap:4px;">
          <span style="color:var(--muted);font-size:12px;">In Words (Cheque Format)</span>
          <b class="status-ok">${words}</b>
        </div>
      `;
      document.getElementById('nwResult').classList.remove('hidden');
      lastSummary = `Rs ${formatted}\n${words}`;
    };

    document.getElementById('nwCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};
