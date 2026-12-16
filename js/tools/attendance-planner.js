window.LKTools = window.LKTools || {};

window.LKTools.attendancePlanner = {
  id: 'attendance-planner',
  tab: 'exam',
  icon: '📅',
  name: 'Attendance 75% Planner',
  desc: 'Classes needed or safe to miss for target %.',

  render(container) {
    let lastSummary = '';

    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="form-group">
            <label for="atHeld">Classes Held</label>
            <input id="atHeld" type="number" min="0" value="40" />
          </div>
          <div class="form-group">
            <label for="atAtt">Classes Attended</label>
            <input id="atAtt" type="number" min="0" value="28" />
          </div>
        </div>
        <div class="form-group">
          <label for="atTarget">Target Attendance (%)</label>
          <input id="atTarget" type="number" min="1" max="100" value="75" />
        </div>
        <button id="atRunBtn" class="btn-primary full-width" type="button">Check Attendance Plan</button>
      </div>

      <div id="atResult" class="hidden">
        <div id="atCard" class="checker-card"></div>
        <button id="atCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>
      </div>
    `;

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

    document.getElementById('atRunBtn').onclick = function () {
      const held = Math.max(0, Math.floor(Number(document.getElementById('atHeld').value) || 0));
      let attended = Math.max(0, Math.floor(Number(document.getElementById('atAtt').value) || 0));
      if (attended > held) {
        attended = held;
        document.getElementById('atAtt').value = held;
      }
      const target = Math.min(100, Math.max(1, Number(document.getElementById('atTarget').value) || 75));

      const currentPct = held > 0 ? (attended / held) * 100 : 0;
      let planText = '';
      let isOk = currentPct >= target;

      if (held === 0) {
        planText = 'No classes held yet.';
        isOk = true;
      } else if (currentPct < target) {
        if (target >= 100) {
          planText = 'Cannot reach 100% after missing a class.';
        } else {
          const need = Math.ceil((target * held - 100 * attended) / (100 - target));
          const finalPct = ((attended + need) / (held + need)) * 100;
          planText = `Attend next ${need} class(es) in a row to reach ${finalPct.toFixed(1)}%.`;
        }
      } else {
        const canMiss = Math.floor((100 * attended - target * held) / target);
        planText = canMiss > 0
          ? `You can miss ${canMiss} class(es) and still stay ≥ ${target}%.`
          : `Right on target! Do not miss the next class.`;
      }

      document.getElementById('atCard').innerHTML = `
        <h3 class="checker-title">Attendance Status</h3>
        <div class="checker-row">
          <span>Current Attendance (${attended}/${held})</span>
          <b class="${isOk ? 'status-ok' : 'status-bad'}">${currentPct.toFixed(2)}%</b>
        </div>
        <div class="checker-row">
          <span>${planText}</span>
          <span></span>
        </div>
      `;
      document.getElementById('atResult').classList.remove('hidden');

      lastSummary = `Attendance: ${attended}/${held} (${currentPct.toFixed(2)}%)\nTarget: ${target}%\n${planText}`;
    };

    document.getElementById('atCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};

