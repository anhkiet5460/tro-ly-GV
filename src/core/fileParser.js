// ============================================================================
// SHARED CLIENT-SIDE FILE PARSER (.DOCX with embedded images / .TXT / .PDF / IMG)
// ============================================================================

export function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const s = String(reader.result || '');
      const comma = s.indexOf(',');
      resolve(comma >= 0 ? s.slice(comma + 1) : s);
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp đã chọn.'));
    reader.readAsDataURL(file);
  });
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh.'));
    reader.readAsDataURL(file);
  });
}

function getImageDimensions(dataUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 320, height: img.naturalHeight || 180 });
    img.onerror = () => resolve({ width: 320, height: 180 });
    img.src = dataUrl;
  });
}

function guessImageMime(path) {
  const ext = String(path || '').split('.').pop().toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  return 'image/png';
}

function getAttrByLocalName(el, localName) {
  if (!el || !el.attributes) return '';
  for (const attr of el.attributes) {
    if (attr.localName === localName || attr.name === localName || attr.name.endsWith(`:${localName}`)) {
      return attr.value || '';
    }
  }
  return '';
}

function extractXmlParaContent(pNode, onImageRelId) {
  const parts = [];
  const walk = (node) => {
    if (!node) return;
    if (node.localName === 't') {
      if (node.textContent) parts.push(node.textContent);
      return;
    }
    if (node.localName === 'tab') {
      parts.push('\t');
      return;
    }
    if (node.localName === 'br') {
      parts.push('\n');
      return;
    }
    if (node.localName === 'blip') {
      const rId = getAttrByLocalName(node, 'embed');
      if (rId && onImageRelId) {
        const token = onImageRelId(rId);
        if (token) parts.push(` ${token} `);
      }
      return;
    }
    if (node.localName === 'imagedata') {
      const rId = getAttrByLocalName(node, 'id');
      if (rId && onImageRelId) {
        const token = onImageRelId(rId);
        if (token) parts.push(` ${token} `);
      }
      return;
    }
    for (const c of node.childNodes || []) walk(c);
  };
  walk(pNode);
  return parts.join('').replace(/[ \t]{2,}/g, ' ').trim();
}

export async function parseDocumentFile(file) {
  const filename = file.name || 'file';
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';

  if (ext === 'docx') {
    if (!window.JSZip) throw new Error('Thư viện JSZip chưa sẵn sàng để đọc tệp .docx.');
    const zip = await window.JSZip.loadAsync(file);
    const docEntry = zip.file('word/document.xml');
    if (!docEntry) throw new Error('Tệp .docx không hợp lệ hoặc bị hỏng.');

    // 1. Parse relationships to map rId -> word/media/...
    const relsMap = new Map();
    const relsEntry = zip.file('word/_rels/document.xml.rels');
    if (relsEntry) {
      const relsXml = await relsEntry.async('string');
      const relsDoc = new DOMParser().parseFromString(relsXml, 'application/xml');
      const relNodes = relsDoc.getElementsByTagNameNS('*', 'Relationship');
      for (const rn of relNodes) {
        const id = rn.getAttribute('Id') || '';
        const target = rn.getAttribute('Target') || '';
        if (id && target) {
          const normalized = target.startsWith('/')
            ? target.slice(1)
            : target.startsWith('word/')
            ? target
            : `word/${target.replace(/^\.\//, '')}`;
          relsMap.set(id, normalized);
        }
      }
    }

    // Track referenced rIds in order of appearance
    const relIdToToken = new Map();
    const pendingImages = [];
    const registerRelId = (rId) => {
      const targetPath = relsMap.get(rId);
      if (!targetPath || !/\.(png|jpe?g|gif|webp|bmp)$/i.test(targetPath)) return '';
      if (relIdToToken.has(rId)) return relIdToToken.get(rId);
      const imgId = `IMG_${pendingImages.length + 1}`;
      const token = `[[${imgId}]]`;
      relIdToToken.set(rId, token);
      pendingImages.push({ id: imgId, targetPath });
      return token;
    };

    // 2. Walk document.xml body
    const xmlText = await docEntry.async('string');
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const body = doc.getElementsByTagNameNS('*', 'body')[0] || doc.documentElement;
    const lines = [];

    for (const child of body.childNodes || []) {
      if (child.localName === 'p') {
        const t = extractXmlParaContent(child, registerRelId);
        if (t) lines.push(t);
      } else if (child.localName === 'tbl') {
        const rows = [];
        for (const tr of child.childNodes || []) {
          if (tr.localName !== 'tr') continue;
          const cells = [];
          for (const tc of tr.childNodes || []) {
            if (tc.localName !== 'tc') continue;
            const ps = [];
            for (const p of tc.childNodes || []) {
              if (p.localName === 'p') {
                const pt = extractXmlParaContent(p, registerRelId);
                if (pt) ps.push(pt);
              }
            }
            cells.push(ps.join(' \n '));
          }
          if (cells.some(Boolean)) rows.push(`| ${cells.map((c) => c.replace(/\n/g, '  ')).join(' | ')} |`);
        }
        if (rows.length) lines.push(rows.join('\n'));
      }
    }

    // 3. Extract actual binary images as dataUrls with dimensions
    const extractedImages = {};
    for (const item of pendingImages) {
      const zFile = zip.file(item.targetPath);
      if (!zFile) continue;
      try {
        const b64 = await zFile.async('base64');
        const mimeType = guessImageMime(item.targetPath);
        const dataUrl = `data:${mimeType};base64,${b64}`;
        const dims = await getImageDimensions(dataUrl);
        extractedImages[item.id] = {
          id: item.id,
          dataUrl,
          mimeType,
          width: dims.width,
          height: dims.height
        };
      } catch (_) {}
    }

    return {
      kind: 'text',
      filename,
      extractedText: lines.join('\n\n').trim(),
      extractedImages
    };
  }

  if (['txt', 'md', 'tex', 'cpp', 'py', 'pas', 'json', 'csv'].includes(ext)) {
    return { kind: 'text', filename, extractedText: await file.text(), extractedImages: {} };
  }

  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) {
    const base64Data = await fileToBase64(file);
    const mimeType = file.type || (ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`);
    return { kind: 'media', filename, mimeType, base64Data, sizeBytes: file.size };
  }

  if (ext === 'pdf') {
    if (file.size > 15 * 1024 * 1024) {
      throw new Error('Tệp PDF vượt quá 15MB. Hãy tách nhỏ hoặc nén tệp trước khi tải lên.');
    }
    const base64Data = await fileToBase64(file);
    return { kind: 'media', filename, mimeType: 'application/pdf', base64Data, sizeBytes: file.size };
  }

  throw new Error(`Chưa hỗ trợ định dạng .${ext || '?'} — hỗ trợ .docx, .pdf, .txt, .md và ảnh (.png/.jpg).`);
}
