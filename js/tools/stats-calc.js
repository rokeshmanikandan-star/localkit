window.LKTools = window.LKTools || {};

window.LKTools.statsCalc = {
  id: 'stats-calc',
  tab: 'exam',
  icon: '📈',
  name: 'Statistics Calculator',
  desc: 'Mean, median, mode, std dev & percentile.',

  render(container) {
    var lastSummary = '';

    function fmt(n) {
      if (!isFinite(n)) return '0';
      return Number(n.toFixed(4)).toString();
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          LKSaveFile.showToast('Result copied!');
        });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        LKSaveFile.showToast('Result copied!');
      }
    }

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <div class="form-group">'
      + '    <label for="stInput">Numbers (comma, space or new line separated)</label>'
      + '    <textarea id="stInput" rows="5" placeholder="e.g. 10, 20, 20, 30, 40" style="width:100%;border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--bg);color:var(--text);font-size:14px;resize:vertical;"></textarea>'
      + '  </div>'
      + '  <div class="form-row">'
      + '    <div class="form-group">'
      + '      <label for="stPct">Percentile (0 to 100)</label>'
      + '      <input id="stPct" type="number" min="0" max="100" step="any" value="50" />'
      + '    </div>'
      + '    <div class="form-group" style="display:flex;align-items:flex-end;">'
      + '      <button id="stRunBtn" class="btn-primary full-width" type="button">Calculate</button>'
      + '    </div>'
      + '  </div>'
      + '</div>'
      + '<div id="stWarn" class="panel hidden" style="background:var(--bad-bg);color:var(--bad);font-size:13px;"></div>'
      + '<div id="stResult" class="hidden">'
      + '  <div id="stCard" class="checker-card"></div>'
      + '  <button id="stCopyBtn" class="btn-secondary full-width" type="button">Copy Result</button>'
      + '</div>';

    var inputEl = document.getElementById('stInput');
    var pctEl = document.getElementById('stPct');
    var warnEl = document.getElementById('stWarn');
    var resWrap = document.getElementById('stResult');
    var cardEl = document.getElementById('stCard');

    document.getElementById('stRunBtn').onclick = function () {
      warnEl.classList.add('hidden');
      warnEl.textContent = '';

      var raw = (inputEl.value || '').trim();
      if (!raw) {
        warnEl.textContent = 'Please enter at least one number.';
        warnEl.classList.remove('hidden');
        resWrap.classList.add('hidden');
        return;
      }

      var tokens = raw.split(/[\s,]+/).filter(Boolean);
      var nums = [];
      var ignored = 0;

      for (var i = 0; i < tokens.length; i++) {
        var val = Number(tokens[i]);
        if (tokens[i] !== '' && isFinite(val)) {
          nums.push(val);
        } else {
          ignored += 1;
        }
      }

      if (ignored > 0) {
        warnEl.textContent = ignored + ' non-numeric item(s) ignored.';
        warnEl.classList.remove('hidden');
      }

      if (nums.length === 0) {
        warnEl.textContent = 'No valid numbers found. Please enter numeric values.';
        warnEl.classList.remove('hidden');
        resWrap.classList.add('hidden');
        return;
      }

      nums.sort(function (a, b) { return a - b; });
      var n = nums.length;
      var sum = 0;
      for (var j = 0; j < n; j++) sum += nums[j];
      var mean = sum / n;
      var minVal = nums[0];
      var maxVal = nums[n - 1];
      var range = maxVal - minVal;

      var median;
      if (n % 2 === 1) {
        median = nums[(n - 1) / 2];
      } else {
        median = (nums[n / 2 - 1] + nums[n / 2]) / 2;
      }

      // Mode calculation
      var freq = Object.create(null);
      var maxFreq = 0;
      for (var k = 0; k < n; k++) {
        var key = String(nums[k]);
        freq[key] = (freq[key] || 0) + 1;
        if (freq[key] > maxFreq) maxFreq = freq[key];
      }
      var modeText = 'no mode';
      if (maxFreq > 1) {
        var modes = [];
        Object.keys(freq).forEach(function (kStr) {
          if (freq[kStr] === maxFreq) modes.push(kStr);
        });
        modeText = modes.join(', ') + ' (×' + maxFreq + ')';
      }

      // Variance & Standard Deviation
      var sqSum = 0;
      for (var m = 0; m < n; m++) {
        var diff = nums[m] - mean;
        sqSum += diff * diff;
      }
      var popVar = sqSum / n;
      var popSd = Math.sqrt(popVar);
      var sampVar = n > 1 ? sqSum / (n - 1) : null;
      var sampSd = n > 1 ? Math.sqrt(sampVar) : null;

      // Percentile (linear interpolation)
      var rawP = Number(pctEl.value);
      if (!isFinite(rawP)) rawP = 50;
      var p = Math.max(0, Math.min(100, rawP));
      pctEl.value = p;
      var pctVal = nums[0];
      if (n > 1) {
        var idx = (p / 100) * (n - 1);
        var lo = Math.floor(idx);
        var hi = Math.ceil(idx);
        pctVal = nums[lo] + (nums[hi] - nums[lo]) * (idx - lo);
      }

      var sampVarStr = sampVar !== null ? fmt(sampVar) : 'N/A (need 2+)';
      var sampSdStr = sampSd !== null ? fmt(sampSd) : 'N/A (need 2+)';

      cardEl.innerHTML = ''
        + '<h3 class="checker-title">Statistics Summary</h3>'
        + '<div class="checker-row"><span>Count</span><b>' + n + '</b></div>'
        + '<div class="checker-row"><span>Sum</span><b>' + fmt(sum) + '</b></div>'
        + '<div class="checker-row"><span>Mean (Average)</span><b>' + fmt(mean) + '</b></div>'
        + '<div class="checker-row"><span>Median</span><b>' + fmt(median) + '</b></div>'
        + '<div class="checker-row"><span>Mode</span><b>' + modeText + '</b></div>'
        + '<div class="checker-row"><span>Min / Max</span><b>' + fmt(minVal) + ' / ' + fmt(maxVal) + '</b></div>'
        + '<div class="checker-row"><span>Range</span><b>' + fmt(range) + '</b></div>'
        + '<div class="checker-row"><span>Variance (Population)</span><b>' + fmt(popVar) + '</b></div>'
        + '<div class="checker-row"><span>Std Dev (Population)</span><b>' + fmt(popSd) + '</b></div>'
        + '<div class="checker-row"><span>Variance (Sample)</span><b>' + sampVarStr + '</b></div>'
        + '<div class="checker-row"><span>Std Dev (Sample)</span><b>' + sampSdStr + '</b></div>'
        + '<div class="checker-row"><span>' + fmt(p) + 'th Percentile</span><b class="status-ok">' + fmt(pctVal) + '</b></div>';

      resWrap.classList.remove('hidden');

      lastSummary = 'Count: ' + n
        + (ignored > 0 ? ' (Ignored: ' + ignored + ')' : '')
        + '\nSum: ' + fmt(sum)
        + '\nMean: ' + fmt(mean)
        + '\nMedian: ' + fmt(median)
        + '\nMode: ' + modeText
        + '\nMin: ' + fmt(minVal) + ', Max: ' + fmt(maxVal) + ', Range: ' + fmt(range)
        + '\nPopulation Var / SD: ' + fmt(popVar) + ' / ' + fmt(popSd)
        + '\nSample Var / SD: ' + sampVarStr + ' / ' + sampSdStr
        + '\n' + fmt(p) + 'th Percentile: ' + fmt(pctVal);
    };

    document.getElementById('stCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};
