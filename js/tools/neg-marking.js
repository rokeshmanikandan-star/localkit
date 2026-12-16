window.LKTools = window.LKTools || {};

window.LKTools.negMarking = {
  id: 'neg-marking',
  tab: 'exam',
  icon: '🎯',
  name: 'Negative Marking Calc',
  desc: 'Net score, accuracy & percentage.',

  render(container) {
    let lastSummary = '';

    container.innerHTML = `
      <div class="panel">
        <div class="form-row">
          <div class="form-group">
            <label for="nmRight">Correct Answers</label>
            <input id="nmRight" type="number" min="0" value="60" />
          </div>
          <div class="form-group">
            <label for="nmWrong">Wrong Answers</label>
            <input id="nmWrong" type="number" min="0" value="15" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="nmSkip">Unattempted</label>
            <input id="nmSkip" type="number" min="0" value="25" />
          </div>
          <div class="form-group">
            <label for="nmPerQ">Marks per Question</label>
            <input id="nmPerQ" type="number" step="any" min="0" value="2" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="nmRatio">Negative Ratio</label>
            <select id="nmRatio">
              <option value="0.25">1/4 (0.25)</option>
              <option value="0.3333333">1/3 (0.333)</option>
              <option value="0.5">1/2 (0.50)</option>
              <option value="custom">Custom</option>
            </select>
          </div>
          <div class="form-group hidden" id="nmCustomWrap">
            <label for="nmCustom">Custom Ratio (e.g. 0.2)</label>
            <input id="nmCustom" type="number" step="any" min="0" value="0.25" />
          </div>
        </div>
        <button id="nmRunBtn" class="btn-primary full-width" type="button">Calculate Net Score</button>
      </div>

      <div id="nmResult" class="hidden">
        <div id="nmCard" class="checker-card"></div>
        <button id="nmCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>
      </div>
    `;

    const ratioSel = document.getElementById('nmRatio');
    const customWrap = document.getElementById('nmCustomWrap');
    ratioSel.onchange = function () {
      customWrap.classList.toggle('hidden', ratioSel.value !== 'custom');
    };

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

    document.getElementById('nmRunBtn').onclick = function () {
      const right = Math.max(0, Number(document.getElementById('nmRight').value) || 0);
      const wrong = Math.max(0, Number(document.getElementById('nmWrong').value) || 0);
      const skip = Math.max(0, Number(document.getElementById('nmSkip').value) || 0);
      const perQ = Math.max(0, Number(document.getElementById('nmPerQ').value) || 0);
      const ratio =
        ratioSel.value === 'custom'
          ? Math.max(0, Number(document.getElementById('nmCustom').value) || 0)
          : Number(ratioSel.value);

      const totalQ = right + wrong + skip;
      const attempted = right + wrong;
      const totalMarks = totalQ * perQ;
      const posMarks = right * perQ;
      const negMarks = wrong * perQ * ratio;
      const netScore = posMarks - negMarks;
      const accuracy = attempted > 0 ? (right / attempted) * 100 : 0;
      const pct = totalMarks > 0 ? (netScore / totalMarks) * 100 : 0;

      document.getElementById('nmCard').innerHTML = `
        <h3 class="checker-title">Score Breakdown</h3>
        <div class="checker-row">
          <span>Net Score</span>
          <b>${netScore.toFixed(2)} / ${totalMarks.toFixed(2)}</b>
        </div>
        <div class="checker-row">
          <span>Positive: +${posMarks.toFixed(2)} | Negative: -${negMarks.toFixed(2)}</span>
          <span></span>
        </div>
        <div class="checker-row">
          <span>Accuracy (${right}/${attempted} attempted)</span>
          <b>${accuracy.toFixed(1)}%</b>
        </div>
        <div class="checker-row">
          <span>Percentage</span>
          <b>${pct.toFixed(2)}%</b>
        </div>
      `;
      document.getElementById('nmResult').classList.remove('hidden');

      lastSummary = `Right: ${right}, Wrong: ${wrong}, Unattempted: ${skip}\nNet Score: ${netScore.toFixed(2)} / ${totalMarks.toFixed(2)} (${pct.toFixed(2)}%)\nAccuracy: ${accuracy.toFixed(1)}%`;
    };

    document.getElementById('nmCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};

