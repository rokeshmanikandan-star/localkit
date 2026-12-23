window.LKTools = window.LKTools || {};

window.LKTools.wordCounter = {
  id: 'word-counter',
  tab: 'money',
  icon: '📝',
  name: 'Word Counter',
  desc: 'Live words, characters, sentences & reading time.',

  render(container) {
    var lastSummary = '';

    function formatReadTime(words) {
      if (words <= 0) return '0 sec';
      var totalSec = Math.ceil((words / 200) * 60);
      if (totalSec < 60) return totalSec + ' sec';
      var min = Math.floor(totalSec / 60);
      var sec = totalSec % 60;
      return sec > 0 ? (min + ' min ' + sec + ' sec') : (min + ' min');
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          LKSaveFile.showToast('Summary copied!');
        });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        LKSaveFile.showToast('Summary copied!');
      }
    }

    container.innerHTML = ''
      + '<div class="panel">'
      + '  <div class="form-group">'
      + '    <label for="wcText">Paste or type your text below</label>'
      + '    <textarea id="wcText" rows="8" placeholder="Start typing or paste text here..." style="width:100%;border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--bg);color:var(--text);font-size:14px;resize:vertical;"></textarea>'
      + '  </div>'
      + '  <div class="form-row">'
      + '    <button id="wcClearBtn" class="btn-secondary" type="button">Clear</button>'
      + '    <button id="wcCopyBtn" class="btn-primary" type="button">Copy Summary</button>'
      + '  </div>'
      + '</div>'
      + '<div id="wcCard" class="checker-card"></div>';

    var textEl = document.getElementById('wcText');
    var cardEl = document.getElementById('wcCard');

    function update() {
      var raw = textEl.value || '';
      var trimmed = raw.trim();
      var words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
      var charsWithSpaces = raw.length;
      var charsNoSpaces = raw.replace(/\s+/g, '').length;
      var sentences = trimmed ? trimmed.split(/[.!?]+/).filter(function (s) { return s.trim().length > 0; }).length : 0;
      var paragraphs = trimmed ? raw.split(/\n\s*\n/).filter(function (p) { return p.trim().length > 0; }).length : 0;
      var readTime = formatReadTime(words);

      cardEl.innerHTML = ''
        + '<h3 class="checker-title">Text Statistics</h3>'
        + '<div class="checker-row"><span>Words</span><b>' + words + '</b></div>'
        + '<div class="checker-row"><span>Characters (with spaces)</span><b>' + charsWithSpaces + '</b></div>'
        + '<div class="checker-row"><span>Characters (no spaces)</span><b>' + charsNoSpaces + '</b></div>'
        + '<div class="checker-row"><span>Sentences</span><b>' + sentences + '</b></div>'
        + '<div class="checker-row"><span>Paragraphs</span><b>' + paragraphs + '</b></div>'
        + '<div class="checker-row"><span>Reading Time (200 WPM)</span><b class="status-ok">' + readTime + '</b></div>';

      lastSummary = 'Words: ' + words
        + '\nCharacters (with spaces): ' + charsWithSpaces
        + '\nCharacters (no spaces): ' + charsNoSpaces
        + '\nSentences: ' + sentences
        + '\nParagraphs: ' + paragraphs
        + '\nReading Time (200 WPM): ' + readTime;
    }

    textEl.oninput = update;
    document.getElementById('wcClearBtn').onclick = function () {
      textEl.value = '';
      update();
    };
    document.getElementById('wcCopyBtn').onclick = function () {
      copyText(lastSummary);
    };

    update();
  }
};
