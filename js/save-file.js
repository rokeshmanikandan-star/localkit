window.LKSaveFile = (function () {
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 3500);
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result.split(',')[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  async function save(blob, filename) {
    // 1. Inside Capacitor Android app
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
      const plugins = window.Capacitor.Plugins || {};
      if (plugins.Filesystem) {
        try {
          const base64Data = await blobToBase64(blob);
          const result = await plugins.Filesystem.writeFile({
            path: 'Download/' + filename,
            data: base64Data,
            directory: 'EXTERNAL_STORAGE',
            recursive: true
          });
          showToast('Saved to Downloads/' + filename);
          if (plugins.Share && result.uri) {
            // Optional share sheet if user wants to move/open it
          }
          return 'Downloads/' + filename;
        } catch (err) {
          if (plugins.Share) {
            const base64Data = await blobToBase64(blob);
            const cacheRes = await plugins.Filesystem.writeFile({
              path: filename,
              data: base64Data,
              directory: 'CACHE'
            });
            await plugins.Share.share({
              title: filename,
              url: cacheRes.uri
            });
            showToast('Saved / Shared: ' + filename);
            return filename;
          }
        }
      }
    }

    // 2. Standard Chrome / Mobile Browser download
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    showToast('Saved to Downloads: ' + filename);
    return 'Downloads/' + filename;
  }

  return { save, showToast };
})();

