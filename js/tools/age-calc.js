window.LKTools = window.LKTools || {};

window.LKTools.ageCalc = {
  id: 'age-calc',
  tab: 'exam',
  icon: '🎂',
  name: 'Cutoff Age Calculator',
  desc: 'Exact years, months, days & category relaxation.',

  render(container) {
    const today = new Date().toISOString().slice(0, 10);
    let lastSummary = '';

    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="form-group">
            <label for="acDob">Date of Birth</label>
            <input id="acDob" type="date" value="2000-01-31" />
          </div>
          <div class="form-group">
            <label for="acCutoff">Cutoff Date</label>
            <input id="acCutoff" type="date" value="${today}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="acMaxAge">Max Age Limit (Years)</label>
            <input id="acMaxAge" type="number" min="0" max="100" value="30" />
          </div>
          <div class="form-group">
            <label for="acRelax">Category Relaxation (Years)</label>
            <input id="acRelax" type="number" min="0" max="50" value="0" />
          </div>
        </div>
        <button id="acRunBtn" class="btn-primary full-width" type="button">Calculate Age &amp; Eligibility</button>
      </div>

      <div id="acResult" class="hidden">
        <div id="acCard" class="checker-card"></div>
        <button id="acCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>
      </div>
    `;

    function daysInMonth(year, month1To12) {
      return new Date(Date.UTC(year, month1To12, 0)).getUTCDate();
    }

    function parseYmd(str) {
      if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
      const [y, m, d] = str.split('-').map(Number);
      return { y, m, d };
    }

    function pad2(n) {
      return String(n).padStart(2, '0');
    }

    function formatYmd(obj) {
      return `${obj.y}-${pad2(obj.m)}-${pad2(obj.d)}`;
    }

    function compareYmd(a, b) {
      if (a.y !== b.y) return a.y - b.y;
      if (a.m !== b.m) return a.m - b.m;
      return a.d - b.d;
    }

    function calcExactAge(dob, cutoff) {
      let y = cutoff.y - dob.y;
      let m = cutoff.m - dob.m;
      let d = cutoff.d - dob.d;

      let refY = cutoff.y;
      let refM = cutoff.m;

      while (d < 0) {
        refM -= 1;
        if (refM === 0) {
          refM = 12;
          refY -= 1;
        }
        d += daysInMonth(refY, refM);
        m -= 1;
      }

      if (m < 0) {
        m += 12;
        y -= 1;
      }
      return { years: y, months: m, days: d };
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

    document.getElementById('acRunBtn').onclick = function () {
      const dob = parseYmd(document.getElementById('acDob').value);
      const cutoff = parseYmd(document.getElementById('acCutoff').value);

      if (!dob || !cutoff) {
        LKSaveFile.showToast('Please select valid DOB and Cutoff dates.');
        return;
      }
      if (compareYmd(dob, cutoff) > 0) {
        LKSaveFile.showToast('Date of birth cannot be after cutoff date.');
        return;
      }

      const maxAge = Math.max(0, Number(document.getElementById('acMaxAge').value) || 0);
      const relax = Math.max(0, Number(document.getElementById('acRelax').value) || 0);
      const age = calcExactAge(dob, cutoff);

      const ageText = `${age.years} years, ${age.months} months, ${age.days} days`;
      let eligHtml = '';
      let eligLine = '';

      if (maxAge > 0) {
        const effMax = Math.floor(maxAge + relax);
        const lastY = cutoff.y - effMax;
        const lastD = Math.min(cutoff.d, daysInMonth(lastY, cutoff.m));
        const lastEligible = { y: lastY, m: cutoff.m, d: lastD };
        const lastStr = formatYmd(lastEligible);
        const isEligible = compareYmd(dob, lastEligible) >= 0;

        eligHtml = `
          <div class="checker-row">
            <span>Effective Max Limit: <b>${effMax} yrs</b> (${maxAge} + ${relax})</span>
            <span></span>
          </div>
          <div class="checker-row">
            <span>Last Eligible DOB: <b>${lastStr}</b></span>
            <span></span>
          </div>
          <div class="checker-row">
            <span>Eligibility Status</span>
            <span class="${isEligible ? 'status-ok' : 'status-bad'}">${isEligible ? '✅ Eligible' : '❌ Over Age'}</span>
          </div>
        `;
        eligLine = `\nEffective Limit: ${effMax} yrs\nLast Eligible DOB: ${lastStr}\nStatus: ${isEligible ? 'Eligible' : 'Over Age'}`;
      }

      document.getElementById('acCard').innerHTML = `
        <h3 class="checker-title">Age Result</h3>
        <div class="checker-row">
          <span>Age on ${formatYmd(cutoff)}</span>
          <b>${ageText}</b>
        </div>
        ${eligHtml}
      `;
      document.getElementById('acResult').classList.remove('hidden');

      lastSummary = `DOB: ${formatYmd(dob)}\nCutoff: ${formatYmd(cutoff)}\nAge: ${ageText}${eligLine}`;
    };

    document.getElementById('acCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};

