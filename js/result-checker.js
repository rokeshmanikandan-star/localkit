window.LKResultChecker = (function () {
  function getJpegDpi(uint8) {
    if (uint8.length < 20 || uint8[0] !== 0xff || uint8[1] !== 0xd8) return 0;
    if (uint8[2] === 0xff && uint8[3] === 0xe0 && uint8[6] === 0x4a && uint8[7] === 0x46) {
      const units = uint8[13];
      const xDensity = (uint8[14] << 8) | uint8[15];
      if (units === 1) return xDensity;
      if (units === 2) return Math.round(xDensity * 2.54);
    }
    return 0;
  }

  function setJpegDpi(arrayBuffer, dpi) {
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.length > 20 && bytes[2] === 0xff && bytes[3] === 0xe0 && bytes[6] === 0x4a) {
      bytes[13] = 1;
      bytes[14] = (dpi >> 8) & 0xff;
      bytes[15] = dpi & 0xff;
      bytes[16] = (dpi >> 8) & 0xff;
      bytes[17] = dpi & 0xff;
    }
    return new Blob([bytes], { type: 'image/jpeg' });
  }

  function checkDim(val, min, max) {
    if (min && val < min) return false;
    if (max && val > max) return false;
    return true;
  }

  function render(container, info, presetSectionKey) {
    const preset = LKPresets.getActive();
    const rule = (preset && preset[presetSectionKey || 'photo']) || {
      minKb: 10,
      maxKb: 200,
      minWidth: 0,
      maxWidth: 0,
      minHeight: 0,
      maxHeight: 0,
      dpi: 0,
      format: 'JPEG'
    };

    const kb = info.bytes / 1024;
    const kbOk = kb >= rule.minKb && kb <= rule.maxKb;
    const dimOk =
      checkDim(info.width, rule.minWidth, rule.maxWidth) &&
      checkDim(info.height, rule.minHeight, rule.maxHeight);
    const dpiOk = !rule.dpi || info.dpi === rule.dpi;
    const fmtOk = !rule.format || info.format.toUpperCase() === rule.format.toUpperCase();

    const tick = (ok) =>
      ok ? '<span class="status-ok">✅ Pass</span>' : '<span class="status-bad">❌ Check</span>';

    const safeName = LKPresets.escapeHtml(preset.name);
    const dimNeed = LKPresets.formatDimRange(rule);

    container.innerHTML = `
      <div class="checker-card">
        <h3 class="checker-title">Result Checker (${safeName})</h3>
        <div class="checker-row">
          <span>File Size: <b>${kb.toFixed(1)} KB</b> (Need ${rule.minKb}–${rule.maxKb} KB)</span>
          ${tick(kbOk)}
        </div>
        <div class="checker-row">
          <span>Dimensions: <b>${info.width} × ${info.height} px</b> (Need ${dimNeed})</span>
          ${tick(dimOk)}
        </div>
        <div class="checker-row">
          <span>DPI: <b>${info.dpi ? info.dpi + ' DPI' : 'Not set'}</b> ${rule.dpi ? `(Need ${rule.dpi})` : ''}</span>
          ${tick(dpiOk)}
        </div>
        <div class="checker-row">
          <span>Format: <b>${LKPresets.escapeHtml(info.format)}</b> (Need ${LKPresets.escapeHtml(rule.format)})</span>
          ${tick(fmtOk)}
        </div>
      </div>
    `;
  }

  return { getJpegDpi, setJpegDpi, render };
})();

