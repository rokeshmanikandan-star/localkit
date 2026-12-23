window.LKTools = window.LKTools || {};

window.LKTools.atsResumeCheck = {
  id: 'ats-resume-check',
  tab: 'money',
  icon: '📋',
  name: 'Resume Checker',
  desc: 'Basic offline resume & keyword checker.',

  render(container) {
    var ACTION_VERBS = [
      'achieved', 'analyzed', 'built', 'created', 'delivered', 'designed', 'developed', 'directed',
      'drove', 'engineered', 'established', 'executed', 'expanded', 'generated', 'implemented', 'improved',
      'increased', 'initiated', 'launched', 'led', 'managed', 'mentored', 'negotiated', 'optimized',
      'organized', 'performed', 'planned', 'prepared', 'presented', 'produced', 'reduced', 'researched',
      'resolved', 'scaled', 'simplified', 'solved', 'streamlined', 'supervised', 'supported', 'trained'
    ];

    var STOP_WORDS = Object.create(null);
    [
      'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for', 'with',
      'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
      'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'once',
      'here', 'there', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other',
      'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can', 'will',
      'just', 'should', 'now', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
      'do', 'does', 'did', 'of', 'as', 'it', 'its', 'this', 'that', 'these', 'those', 'we', 'our', 'you',
      'your', 'they', 'their', 'he', 'she', 'his', 'her', 'who', 'whom', 'which', 'what', 'must', 'may',
      'also', 'able', 'using', 'used', 'work', 'working', 'role', 'job', 'team', 'years', 'year', 'experience',
      'strong', 'good', 'looking', 'seeking', 'join', 'within', 'across', 'including', 'required', 'preferred'
    ].forEach(function (w) { STOP_WORDS[w] = true; });

    function esc(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          LKSaveFile.showToast('Report copied!');
        });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        LKSaveFile.showToast('Report copied!');
      }
    }

    var lastSummary = '';

    container.innerHTML = ''
      + '<div class="panel" style="font-size:12px;color:var(--muted);">'
      + '  Note: This is <b>a basic checker, not a real ATS score</b>. Everything runs offline on your phone.'
      + '</div>'
      + '<div class="panel">'
      + '  <div class="form-group">'
      + '    <label for="arResume">Paste Resume Text</label>'
      + '    <textarea id="arResume" rows="7" placeholder="Paste your resume text here..." style="width:100%;border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--bg);color:var(--text);font-size:13px;resize:vertical;"></textarea>'
      + '  </div>'
      + '  <div class="form-group">'
      + '    <label for="arJd">Job Description (Optional — for keyword match)</label>'
      + '    <textarea id="arJd" rows="4" placeholder="Paste job description here..." style="width:100%;border:1px solid var(--border);border-radius:10px;padding:10px;background:var(--bg);color:var(--text);font-size:13px;resize:vertical;"></textarea>'
      + '  </div>'
      + '  <button id="arRunBtn" class="btn-primary full-width" type="button">Check Resume</button>'
      + '</div>'
      + '<div id="arResult" class="hidden">'
      + '  <div id="arCard" class="checker-card"></div>'
      + '  <div id="arKwCard" class="checker-card hidden"></div>'
      + '  <button id="arCopyBtn" class="btn-secondary full-width" type="button">Copy Report</button>'
      + '</div>';

    document.getElementById('arRunBtn').onclick = function () {
      var resumeRaw = (document.getElementById('arResume').value || '').trim();
      var jdRaw = (document.getElementById('arJd').value || '').trim();

      if (!resumeRaw) {
        LKSaveFile.showToast('Please paste your resume text first.');
        return;
      }

      var resumeLower = resumeRaw.toLowerCase();
      var wordCount = resumeRaw.split(/\s+/).filter(Boolean).length;

      var sections = [
        { label: 'Summary / Objective', ok: /\b(summary|objective|profile|about me)\b/i.test(resumeRaw) },
        { label: 'Experience', ok: /\b(experience|employment|work history|internship|internships)\b/i.test(resumeRaw) },
        { label: 'Education', ok: /\b(education|academic|qualification|qualifications)\b/i.test(resumeRaw) },
        { label: 'Skills', ok: /\b(skills|technical skills|core competencies)\b/i.test(resumeRaw) },
        { label: 'Projects', ok: /\b(projects|academic projects|personal projects)\b/i.test(resumeRaw) },
        { label: 'Certifications', ok: /\b(certifications|certificates|licenses|courses)\b/i.test(resumeRaw) }
      ];

      var hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(resumeRaw);
      var hasPhone = (resumeRaw.match(/\+?\d[\d\s\-()]{8,16}\d/g) || []).some(function (m) {
        var digits = m.replace(/\D/g, '').length;
        // 10-13 digits, and not just a run of years like "2019-2023 2024"
        return digits >= 10 && digits <= 13 && !/^(?:\s*(?:19|20)\d{2}\s*[-\u2013]?)+$/.test(m);
      });

      var foundVerbs = [];
      for (var i = 0; i < ACTION_VERBS.length; i++) {
        var re = new RegExp('\\b' + ACTION_VERBS[i] + '\\b', 'i');
        if (re.test(resumeLower)) foundVerbs.push(ACTION_VERBS[i]);
      }

      var tick = function (ok) {
        return ok ? '<span class="status-ok">✅ Found</span>' : '<span class="status-bad">❌ Missing</span>';
      };

      var html = ''
        + '<h3 class="checker-title">Basic Check (Not a Real ATS Score)</h3>'
        + '<div class="checker-row"><span>Word Count</span><b>' + wordCount + '</b></div>'
        + '<div class="checker-row"><span>Email Address</span>' + tick(hasEmail) + '</div>'
        + '<div class="checker-row"><span>Phone Number</span>' + tick(hasPhone) + '</div>'
        + '<div class="checker-row"><span>Action Verbs Used</span><b>' + foundVerbs.length + ' / ' + ACTION_VERBS.length + '</b></div>';

      sections.forEach(function (s) {
        html += '<div class="checker-row"><span>Section: ' + s.label + '</span>' + tick(s.ok) + '</div>';
      });

      document.getElementById('arCard').innerHTML = html;

      var lines = [
        'Basic Resume Check (Not a real ATS score)',
        'Word count: ' + wordCount,
        'Email: ' + (hasEmail ? 'Found' : 'Missing'),
        'Phone: ' + (hasPhone ? 'Found' : 'Missing'),
        'Action verbs used: ' + foundVerbs.length + ' (' + foundVerbs.join(', ') + ')',
        'Sections: ' + sections.map(function (s) { return s.label + '=' + (s.ok ? 'Yes' : 'No'); }).join(', ')
      ];

      var kwCard = document.getElementById('arKwCard');
      if (jdRaw) {
        var jdTokens = jdRaw.toLowerCase().replace(/[^a-z0-9+#.\s-]/g, ' ').split(/\s+/).filter(Boolean);
        var uniqueKw = [];
        var seen = Object.create(null);
        for (var j = 0; j < jdTokens.length; j++) {
          var tok = jdTokens[j].replace(/^[.-]+|[.-]+$/g, '');
          if (tok.length < 2) continue;
          if (STOP_WORDS[tok]) continue;
          if (/^\d+$/.test(tok)) continue;
          if (!seen[tok]) {
            seen[tok] = true;
            uniqueKw.push(tok);
          }
        }

        var matched = [];
        var missing = [];
        for (var k = 0; k < uniqueKw.length; k++) {
          var kw = uniqueKw[k];
          if (resumeLower.indexOf(kw) >= 0) matched.push(kw);
          else missing.push(kw);
        }

        var pct = uniqueKw.length > 0 ? Math.round((matched.length / uniqueKw.length) * 100) : 0;
        var missingShow = missing.slice(0, 40).map(esc).join(', ');
        if (missing.length > 40) missingShow += ' (+' + (missing.length - 40) + ' more)';

        kwCard.innerHTML = ''
          + '<h3 class="checker-title">Job Keyword Match</h3>'
          + '<div class="checker-row"><span>Keywords Matched</span><b class="' + (pct >= 60 ? 'status-ok' : 'status-bad') + '">' + matched.length + ' / ' + uniqueKw.length + ' (' + pct + '%)</b></div>'
          + '<div class="checker-row" style="flex-direction:column;align-items:flex-start;gap:4px;">'
          + '  <span style="color:var(--muted);font-size:12px;">Missing Keywords</span>'
          + '  <span style="font-size:12px;word-break:break-word;">' + (missingShow || 'None!') + '</span>'
          + '</div>';
        kwCard.classList.remove('hidden');

        lines.push('Keyword match: ' + matched.length + '/' + uniqueKw.length + ' (' + pct + '%)');
        lines.push('Missing keywords: ' + (missing.slice(0, 40).join(', ') || 'None'));
      } else {
        kwCard.classList.add('hidden');
      }

      lastSummary = lines.join('\n');
      document.getElementById('arResult').classList.remove('hidden');
    };

    document.getElementById('arCopyBtn').onclick = function () {
      if (lastSummary) copyText(lastSummary);
    };
  }
};
