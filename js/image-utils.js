window.LKImageUtils = (function () {
  async function decodeSafe(file, maxSide) {
    const limit = maxSide || 1600;
    if (typeof createImageBitmap === 'function') {
      try {
        const opts = file.size > 1500000 ? { resizeWidth: limit, resizeQuality: 'high' } : undefined;
        const bmp = await createImageBitmap(file, opts);
        return { source: bmp, w: bmp.width, h: bmp.height, isBitmap: true };
      } catch (e) {
        // Fallback to Image element
      }
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve({ source: img, w: img.naturalWidth, h: img.naturalHeight, isBitmap: false });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read image'));
      };
      img.src = url;
    });
  }

  function closeDecoded(decoded) {
    if (decoded && decoded.isBitmap && decoded.source && decoded.source.close) {
      decoded.source.close();
    }
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise((resolve) => canvas.toBlob(resolve, type || 'image/jpeg', quality));
  }

  function shrinkCanvas(srcCanvas, factor) {
    const c = document.createElement('canvas');
    c.width = Math.max(60, Math.round(srcCanvas.width * factor));
    c.height = Math.max(60, Math.round(srcCanvas.height * factor));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(srcCanvas, 0, 0, c.width, c.height);
    srcCanvas.width = 0;
    srcCanvas.height = 0;
    return c;
  }

  async function compressCanvasToKb(workCanvas, targetMaxKb, dpi) {
    const targetBytes = Math.max(4, targetMaxKb) * 1024;
    let canvas = workCanvas;
    let bestBlob = null;

    for (let dimTry = 0; dimTry < 6; dimTry++) {
      let low = 0.08;
      let high = 0.96;
      let candidate = null;

      for (let step = 0; step < 8; step++) {
        const mid = (low + high) / 2;
        const b = await canvasToBlob(canvas, 'image/jpeg', mid);
        if (b.size <= targetBytes) {
          candidate = b;
          low = mid;
          if (b.size >= targetBytes * 0.9) break;
        } else {
          high = mid;
        }
      }
      if (candidate) {
        bestBlob = candidate;
        break;
      }
      canvas = shrinkCanvas(canvas, 0.8);
    }

    if (!bestBlob) {
      bestBlob = await canvasToBlob(canvas, 'image/jpeg', 0.08);
    }

    const finalW = canvas.width;
    const finalH = canvas.height;
    canvas.width = 0;
    canvas.height = 0;

    const rawBuf = await bestBlob.arrayBuffer();
    const finalBlob = dpi ? LKResultChecker.setJpegDpi(rawBuf, dpi) : bestBlob;
    return { blob: finalBlob, width: finalW, height: finalH };
  }

  function padToMinKb(blob, minKb) {
    const minBytes = Math.ceil(minKb * 1024) + 512;
    if (blob.size >= minBytes) return blob;
    const pad = new Uint8Array(minBytes - blob.size);
    return new Blob([blob, pad], { type: blob.type || 'image/jpeg' });
  }

  // Minimal offline single-page PDF wrapper for JPEG bytes (no external library needed)
  function wrapJpegAsPdf(jpegUint8, imgW, imgH, pageWpt, pageHpt) {
    const enc = (s) => new TextEncoder().encode(s);
    const objects = [];
    const addObj = (bodyParts) => {
      objects.push(bodyParts);
      return objects.length;
    };

    const imgObj = addObj([
      enc(`<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegUint8.length} >>\nstream\n`),
      jpegUint8,
      enc('\nendstream')
    ]);

    const streamStr = `q\n${pageWpt} 0 0 ${pageHpt} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentObj = addObj([enc(`<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream`)]);
    const pageObj = addObj([
      enc(`<< /Type /Page /Parent 4 0 R /MediaBox [0 0 ${pageWpt} ${pageHpt}] /Resources << /XObject << /Im0 ${imgObj} 0 R >> >> /Contents ${contentObj} 0 R >>`)
    ]);
    addObj([enc(`<< /Type /Pages /Kids [${pageObj} 0 R] /Count 1 >>`)]);
    const catalogObj = addObj([enc(`<< /Type /Catalog /Pages 4 0 R >>`)]);

    const chunks = [enc('%PDF-1.4\n')];
    let offset = chunks[0].length;
    const offsets = [0];

    objects.forEach((parts, idx) => {
      offsets.push(offset);
      const head = enc(`${idx + 1} 0 obj\n`);
      const tail = enc('\nendobj\n');
      chunks.push(head);
      offset += head.length;
      parts.forEach((p) => {
        chunks.push(p);
        offset += p.length;
      });
      chunks.push(tail);
      offset += tail.length;
    });

    const xrefStart = offset;
    let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    xref += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObj} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
    chunks.push(enc(xref));

    return new Blob(chunks, { type: 'application/pdf' });
  }

  return { decodeSafe, closeDecoded, canvasToBlob, compressCanvasToKb, padToMinKb, wrapJpegAsPdf };
})();

