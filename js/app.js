(function () {
  // Every tool file registers itself in window.LKTools; cards appear in the order the scripts load in index.html.
  const PLANNED_TOOLS = Object.keys(window.LKTools || {})
    .map((k) => window.LKTools[k])
    .filter((t) => t && t.id && t.tab && typeof t.render === 'function');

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
