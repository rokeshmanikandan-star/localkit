(function () {
  const PLANNED_TOOLS = [
    // Photo Tab (1-12)
    window.LKTools.targetKbCompressor,
    window.LKTools.kbIncreaser,
    window.LKTools.dimDpiResizer,
    window.LKTools.nameDateStrip,
    window.LKTools.signatureCleaner,
    window.LKTools.photoSigMerger,
    window.LKTools.thumbDeclaration,
    window.LKTools.formatConverter,
    window.LKTools.passportSheet,
    window.LKTools.aadhaarMask,
    window.LKTools.kycWatermark,
    window.LKTools.selfAttested,

    // PDF Tab (13-17)
    { id: 'img-to-pdf-kb', tab: 'pdf', icon: '📑', name: 'Image to PDF (KB)', desc: 'Multiple images under KB limit.', stage: 3 },
    { id: 'merge-split-pdf', tab: 'pdf', icon: '✂️', name: 'Merge & Split PDF', desc: 'Combine or extract pages.', stage: 3 },
    { id: 'pdf-reorder', tab: 'pdf', icon: '🔀', name: 'Reorder / Rotate / Delete', desc: 'Fix scanned PDF pages.', stage: 3 },
    { id: 'pdf-to-jpg', tab: 'pdf', icon: '🖼️', name: 'PDF to JPG', desc: 'Export PDF pages as JPG.', stage: 3 },
    { id: 'id-a4-maker', tab: 'pdf', icon: '🆔', name: 'ID Front + Back A4', desc: 'Both sides on one A4 page.', stage: 3 },

    // Exam Tab (18-21)
    { id: 'age-calc', tab: 'exam', icon: '🎂', name: 'Cutoff Age Calculator', desc: 'Years, months, days + relaxation.', stage: 4 },
    { id: 'cgpa-calc', tab: 'exam', icon: '📊', name: 'CGPA / SGPA to %', desc: 'Custom multiplier converter.', stage: 4 },
    { id: 'marks-calc', tab: 'exam', icon: '📝', name: 'Marks & Aggregate %', desc: 'Total & subject percentage.', stage: 4 },
    { id: 'neg-marking', tab: 'exam', icon: '🎯', name: 'Negative Marking Calc', desc: 'Net score (1/3, 1/4, custom).', stage: 4 },

    // Money & Daily Tab (22-26)
    { id: 'emi-calc', tab: 'money', icon: '🏦', name: 'EMI Calculator', desc: 'Monthly EMI + schedule.', stage: 5 },
    { id: 'gst-calc', tab: 'money', icon: '🧾', name: 'GST Calculator', desc: 'Add/remove + CGST/SGST.', stage: 5 },
    { id: 'sip-lumpsum', tab: 'money', icon: '📈', name: 'SIP & Lumpsum', desc: 'Future value estimator.', stage: 5 },
    { id: 'num-to-words', tab: 'money', icon: '🔢', name: 'Number to Words', desc: 'Lakh/Crore + cheque "Only".', stage: 5 },
    { id: 'land-area', tab: 'money', icon: '🌾', name: 'Land Area Converter', desc: 'Bigha, Katha, Guntha, Cent.', stage: 5 }
  ];

  let currentTab = 'photo';
  let favOnly = false;
  let activeTool = null;

  function applyDarkMode() {
    document.body.classList.toggle('dark', LKStorage.isDark());
    document.getElementById('darkToggleBtn').textContent = LKStorage.isDark() ? '☀️' : '🌙';
  }

  function renderGrid() {
    const grid = document.getElementById('toolGridView');
    const query = document.getElementById('searchInput').value.trim().toLowerCase();
    const favs = LKStorage.getFavorites();

    const filtered = PLANNED_TOOLS.filter((t) => {
      if (!t) return false;
      if (!query && !favOnly && t.tab !== currentTab) return false;
      if (favOnly && !favs.includes(t.id)) return false;
      if (query && !(t.name.toLowerCase().includes(query) || t.desc.toLowerCase().includes(query))) return false;
      return true;
    });

    grid.innerHTML = '';
    if (filtered.length === 0) {
      grid.innerHTML = '<p style="grid-column:1/-1;color:var(--muted);">No matching tools found.</p>';
      return;
    }

    filtered.forEach((tool) => {
      const isFav = favs.includes(tool.id);
      const isReady = typeof tool.render === 'function';
      const card = document.createElement('div');
      card.className = 'tool-card' + (isReady ? '' : ' locked');
      card.innerHTML = `
        <button class="star-btn ${isFav ? 'starred' : ''}" type="button" aria-label="Favorite">${isFav ? '★' : '☆'}</button>
        <div class="tool-card-icon">${tool.icon}</div>
        <div class="tool-card-name">${tool.name}</div>
        <div class="tool-card-desc">${isReady ? tool.desc : 'Coming in Stage ' + tool.stage}</div>
      `;

      card.querySelector('.star-btn').onclick = function (e) {
        e.stopPropagation();
        LKStorage.toggleFavorite(tool.id);
        renderGrid();
      };

      card.onclick = function () {
        if (!isReady) {
          LKSaveFile.showToast(tool.name + ' will be added in Stage ' + tool.stage);
          return;
        }
        openTool(tool);
      };

      grid.appendChild(card);
    });
  }

  function openTool(tool) {
    activeTool = tool;
    document.getElementById('searchSection').classList.add('hidden');
    document.getElementById('toolGridView').classList.add('hidden');
    document.getElementById('toolWorkspace').classList.remove('hidden');
    document.getElementById('activeToolTitle').textContent = tool.name;
    tool.render(document.getElementById('toolBody'));
  }

  function closeTool() {
    activeTool = null;
    document.getElementById('toolWorkspace').classList.add('hidden');
    document.getElementById('searchSection').classList.remove('hidden');
    document.getElementById('toolGridView').classList.remove('hidden');
    document.getElementById('toolBody').innerHTML = '';
  }

  async function init() {
    applyDarkMode();
    await LKPresets.init();

    document.getElementById('darkToggleBtn').onclick = function () {
      LKStorage.setDark(!LKStorage.isDark());
      applyDarkMode();
    };

    document.getElementById('infoBtn').onclick = function () {
      document.getElementById('infoModal').classList.remove('hidden');
    };
    document.getElementById('closeInfoBtn').onclick = function () {
      document.getElementById('infoModal').classList.add('hidden');
    };

    document.getElementById('searchInput').oninput = renderGrid;
    document.getElementById('favFilterBtn').onclick = function () {
      favOnly = !favOnly;
      this.classList.toggle('active', favOnly);
      renderGrid();
    };

    document.getElementById('backToGridBtn').onclick = closeTool;

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.onclick = function () {
        currentTab = btn.dataset.tab;
        document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('presetBar').classList.toggle('hidden', currentTab === 'exam' || currentTab === 'money');
        closeTool();
        renderGrid();
      };
    });

    LKPresets.onChange(() => {
      if (activeTool && typeof activeTool.render === 'function') {
        activeTool.render(document.getElementById('toolBody'));
      }
    });

    renderGrid();
  }

  document.addEventListener('DOMContentLoaded', init);
})();

