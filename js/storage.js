window.LKStorage = (function () {
  const PREFIX = 'localkit_v1_';

  function get(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      // Ignore storage quota errors safely
    }
  }

  function getFavorites() {
    return get('favorites', []);
  }

  function toggleFavorite(toolId) {
    const favs = getFavorites();
    const idx = favs.indexOf(toolId);
    if (idx >= 0) favs.splice(idx, 1);
    else favs.push(toolId);
    set('favorites', favs);
    return favs;
  }

  function isDark() {
    return get('dark_mode', false);
  }

  function setDark(val) {
    set('dark_mode', !!val);
  }

  function getCustomPreset() {
    return get('custom_preset', null);
  }

  function saveCustomPreset(preset) {
    set('custom_preset', preset);
  }

  function getSelectedPresetId() {
    return get('selected_preset_id', 'ssc');
  }

  function setSelectedPresetId(id) {
    set('selected_preset_id', id);
  }

  return {
    get,
    set,
    getFavorites,
    toggleFavorite,
    isDark,
    setDark,
    getCustomPreset,
    saveCustomPreset,
    getSelectedPresetId,
    setSelectedPresetId
  };
})();

