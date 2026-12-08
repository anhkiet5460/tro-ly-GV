// ============================================================================
// SHARED CLIENT-SIDE FILE PARSER (.DOCX / .TXT / .MD / .PDF / IMAGES)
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

function extractXmlParaText(pNode) {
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
    for (const c of node.childNodes || []) walk(c);
  };
  walk(pNode);
  return parts.join('').trim();
}

export async function parseDocumentFile(file) {
  const filename = file.name || 'file';
  const ext = filename.includes('.') ? filename.split('.').pop().toLowerCase() : '';

  if (ext === 'docx') {
    if (!window.JSZip) throw new Error('Thư viện JSZip chưa sẵn sàng để đọc tệp .docx.');
    const zip = await window.JSZip.loadAsync(file);
    const docEntry = zip.file('word/document.xml');
    if (!docEntry) throw new Error('Tệp .docx không hợp lệ hoặc bị hỏng.');
    const xmlText = await docEntry.async('string');
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const body = doc.getElementsByTagNameNS('*', 'body')[0] || doc.documentElement;
    const lines = [];
    for (const child of body.childNodes || []) {
      if (child.localName === 'p') {
        const t = extractXmlParaText(child);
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
                const pt = extractXmlParaText(p);
                if (pt) ps.push(pt);
              }
            }
            cells.push(ps.join(' / '));
          }
          if (cells.some(Boolean)) rows.push(cells.join(' | '));
        }
        if (rows.length) lines.push('[BẢNG]\n' + rows.join('\n'));
      }
    }
    return { kind: 'text', filename, extractedText: lines.join('\n\n').trim() };
  }

  if (['txt', 'md', 'tex', 'cpp', 'py', 'pas', 'json', 'csv'].includes(ext)) {
    return { kind: 'text', filename, extractedText: await file.text() };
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
