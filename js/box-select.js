window.LKBoxSelect = (function () {
  function attach(canvas, onChange) {
    if (!canvas) return null;

    var startPt = null;
    var activeRect = null;
    var dragging = false;

    canvas.style.touchAction = 'none';

    function toCanvasPoint(evt) {
      var rect = canvas.getBoundingClientRect();
      var pt = (evt.touches && evt.touches[0]) ? evt.touches[0] : (evt.changedTouches && evt.changedTouches[0]) ? evt.changedTouches[0] : evt;
      var scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
      var scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
      var x = (pt.clientX - rect.left) * scaleX;
      var y = (pt.clientY - rect.top) * scaleY;
      x = Math.max(0, Math.min(canvas.width, x));
      y = Math.max(0, Math.min(canvas.height, y));
      return { x: x, y: y };
    }

    function buildRect(a, b) {
      var x = Math.round(Math.min(a.x, b.x));
      var y = Math.round(Math.min(a.y, b.y));
      var w = Math.round(Math.abs(b.x - a.x));
      var h = Math.round(Math.abs(b.y - a.y));
      return { x: x, y: y, w: w, h: h };
    }

    function emit(rect, isFinal) {
      if (typeof onChange === 'function') {
        onChange(rect ? { x: rect.x, y: rect.y, w: rect.w, h: rect.h } : null, !!isFinal);
      }
    }

    function onStart(evt) {
      if (evt.type === 'mousedown' && evt.button !== 0) return;
      evt.preventDefault();
      dragging = true;
      startPt = toCanvasPoint(evt);
      activeRect = { x: Math.round(startPt.x), y: Math.round(startPt.y), w: 0, h: 0 };
      emit(activeRect, false);
    }

    function onMove(evt) {
      if (!dragging || !startPt) return;
      evt.preventDefault();
      var curPt = toCanvasPoint(evt);
      activeRect = buildRect(startPt, curPt);
      emit(activeRect, false);
    }

    function onEnd(evt) {
      if (!dragging) return;
      if (evt && evt.cancelable) evt.preventDefault();
      dragging = false;
      if (startPt && activeRect && activeRect.w >= 4 && activeRect.h >= 4) {
        emit(activeRect, true);
      } else {
        activeRect = null;
        emit(null, true);
      }
      startPt = null;
    }

    canvas.addEventListener('touchstart', onStart, { passive: false });
    canvas.addEventListener('touchmove', onMove, { passive: false });
    canvas.addEventListener('touchend', onEnd, { passive: false });
    canvas.addEventListener('touchcancel', onEnd, { passive: false });
    canvas.addEventListener('mousedown', onStart);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);

    function clear() {
      startPt = null;
      activeRect = null;
      dragging = false;
      emit(null, true);
    }

    function getRect() {
      return activeRect ? { x: activeRect.x, y: activeRect.y, w: activeRect.w, h: activeRect.h } : null;
    }

    function destroy() {
      canvas.removeEventListener('touchstart', onStart);
      canvas.removeEventListener('touchmove', onMove);
      canvas.removeEventListener('touchend', onEnd);
      canvas.removeEventListener('touchcancel', onEnd);
      canvas.removeEventListener('mousedown', onStart);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
    }

    return { clear: clear, getRect: getRect, destroy: destroy };
  }

  return { attach: attach };
})();
