window.LKZip = (function () {
  var CRC_TABLE = null;

  function getCrcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    CRC_TABLE = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      CRC_TABLE[n] = c >>> 0;
    }
    return CRC_TABLE;
  }

  function crc32(bytes) {
    var table = getCrcTable();
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      c = table[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function sanitizeName(rawName) {
    var name = String(rawName || 'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
    return name || 'file';
  }

  function makeUniqueName(rawName, usedNames) {
    var clean = sanitizeName(rawName);
    var lower = clean.toLowerCase();
    if (!usedNames[lower]) {
      usedNames[lower] = 1;
      return clean;
    }
    var dot = clean.lastIndexOf('.');
    var base = dot > 0 ? clean.slice(0, dot) : clean;
    var ext = dot > 0 ? clean.slice(dot) : '';
    var count = usedNames[lower] + 1;
    var candidate = base + '_' + count + ext;
    while (usedNames[candidate.toLowerCase()]) {
      count += 1;
      candidate = base + '_' + count + ext;
    }
    usedNames[lower] = count;
    usedNames[candidate.toLowerCase()] = 1;
    return candidate;
  }

  async function buildZip(files) {
    if (!Array.isArray(files) || files.length === 0) {
      throw new Error('No files provided to build ZIP.');
    }

    var enc = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var usedNames = Object.create(null);
    var offset = 0;

    for (var i = 0; i < files.length; i++) {
      var item = files[i];
      if (!item || !item.blob) continue;

      var uniqueName = makeUniqueName(item.name || ('file_' + (i + 1)), usedNames);
      var nameBytes = enc.encode(uniqueName);
      var buf = await item.blob.arrayBuffer();
      var data = new Uint8Array(buf);
      var crc = crc32(data);
      var size = data.length;

      // Local file header (30 bytes)
      var lh = new ArrayBuffer(30);
      var lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true); // Local file header signature
      lv.setUint16(4, 20, true);         // Version needed (2.0)
      lv.setUint16(6, 0x0800, true);     // General purpose bit flag (UTF-8 filename)
      lv.setUint16(8, 0, true);          // Compression method: 0 = STORE
      lv.setUint16(10, 0, true);         // Mod time
      lv.setUint16(12, 0, true);         // Mod date
      lv.setUint32(14, crc, true);       // CRC-32
      lv.setUint32(18, size, true);      // Compressed size
      lv.setUint32(22, size, true);      // Uncompressed size
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);         // Extra field length

      localParts.push(new Uint8Array(lh));
      localParts.push(nameBytes);
      localParts.push(data);

      // Central directory header (46 bytes)
      var ch = new ArrayBuffer(46);
      var cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true); // Central directory signature
      cv.setUint16(4, 20, true);         // Version made by
      cv.setUint16(6, 20, true);         // Version needed
      cv.setUint16(8, 0x0800, true);     // UTF-8 filename flag
      cv.setUint16(10, 0, true);         // Compression method: STORE
      cv.setUint16(12, 0, true);         // Mod time
      cv.setUint16(14, 0, true);         // Mod date
      cv.setUint32(16, crc, true);       // CRC-32
      cv.setUint32(20, size, true);      // Compressed size
      cv.setUint32(24, size, true);      // Uncompressed size
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);         // Extra field length
      cv.setUint16(32, 0, true);         // File comment length
      cv.setUint16(34, 0, true);         // Disk number start
      cv.setUint16(36, 0, true);         // Internal file attributes
      cv.setUint32(38, 0, true);         // External file attributes
      cv.setUint32(42, offset, true);    // Relative offset of local header

      centralParts.push(new Uint8Array(ch));
      centralParts.push(nameBytes);

      offset += 30 + nameBytes.length + size;
    }

    var fileCount = centralParts.length / 2;
    if (fileCount === 0) {
      throw new Error('No valid files to zip.');
    }

    var cdSize = 0;
    for (var j = 0; j < centralParts.length; j++) {
      cdSize += centralParts[j].length;
    }

    // End of central directory record (22 bytes)
    var eocd = new ArrayBuffer(22);
    var ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, fileCount, true);
    ev.setUint16(10, fileCount, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    var allParts = localParts.concat(centralParts, [new Uint8Array(eocd)]);
    return new Blob(allParts, { type: 'application/zip' });
  }

  return { buildZip: buildZip };
})();
