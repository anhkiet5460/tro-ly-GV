// ============================================================================
// SHARED UI & FORMAT UTILITIES
// ============================================================================

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatVietnameseSignDate(dateStr) {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
  }
  return `ngày ${String(d.getDate()).padStart(2, '0')} tháng ${String(d.getMonth() + 1).padStart(2, '0')} năm ${d.getFullYear()}`;
}

export function slugifyFilename(str) {
  return (
    String(str || 'export')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'export'
  );
}

export function markdownToSafeHtml(markdownText) {
  const src = String(markdownText || '');
  if (!src.trim()) return '';

  const codeBlocks = [];
  const mathTokens = [];

  const step1 = src
    .replace(/```[\s\S]*?```/g, (m) => {
      const idx = codeBlocks.push(m) - 1;
      return `@@CODEBLOCK_${idx}@@`;
    })
    .replace(/`[^`\n]+`/g, (m) => {
      const idx = codeBlocks.push(m) - 1;
      return `@@CODEBLOCK_${idx}@@`;
    });

  const step2 = step1
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, inner) => {
      const idx = mathTokens.push(`$$${inner}$$`) - 1;
      return `@@MATHTOKEN_${idx}@@`;
    })
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, inner) => {
      const idx = mathTokens.push(`\\[${inner}\\]`) - 1;
      return `@@MATHTOKEN_${idx}@@`;
    })
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, inner) => {
      const idx = mathTokens.push(`\\(${inner}\\)`) - 1;
      return `@@MATHTOKEN_${idx}@@`;
    })
    .replace(/(^|[^~\\])~(?!~)([^\n~]+?)~(?!~)/g, (_, pre, inner) => {
      const idx = mathTokens.push(`$${inner}$`) - 1;
      return `${pre}@@MATHTOKEN_${idx}@@`;
    })
    .replace(/(^|[^\\])\$(?!\$)([^\n$]+?)\$(?!\$)/g, (_, pre, inner) => {
      const idx = mathTokens.push(`$${inner}$`) - 1;
      return `${pre}@@MATHTOKEN_${idx}@@`;
    });

  const readyForMd = step2.replace(/@@CODEBLOCK_(\d+)@@/g, (_, idx) => codeBlocks[Number(idx)] || '');

  let html;
  if (window.marked && typeof window.marked.parse === 'function') {
    html = window.marked.parse(readyForMd, { breaks: true, gfm: true });
  } else {
    html = `<p>${escapeHtml(readyForMd).replace(/\n/g, '<br>')}</p>`;
  }

  html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  html = html.replace(/@@MATHTOKEN_(\d+)@@/g, (_, idx) => {
    const raw = mathTokens[Number(idx)] || '';
    return raw.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  });

  return html;
}

export function renderMathAndCode(containerEl) {
  if (!containerEl) return;
  if (typeof window.renderMathInElement === 'function') {
    try {
      window.renderMathInElement(containerEl, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\[', right: '\\]', display: true },
          { left: '\\(', right: '\\)', display: false }
        ],
        throwOnError: false,
        ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code']
      });
    } catch (_) {}
  }
  if (window.hljs && typeof window.hljs.highlightElement === 'function') {
    containerEl.querySelectorAll('pre code').forEach((block) => {
      try {
        window.hljs.highlightElement(block);
      } catch (_) {}
    });
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 180);
}

export function downloadText(content, filename, mime = 'text/plain;charset=utf-8') {
  downloadBlob(new Blob([content], { type: mime }), filename);
}

export async function copyToClipboard(text, label = '') {
  const str = String(text ?? '');
  try {
    await navigator.clipboard.writeText(str);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = str;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
  showToast(label ? `Đã sao chép ${label}` : 'Đã sao chép!');
}

export function showToast(message, duration = 2600) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s';
    setTimeout(() => el.remove(), 200);
  }, duration);
}

export function openModal({ title, bodyHtml, footerHtml = '', wide = false }) {
  const backdrop = document.getElementById('modalBackdrop');
  const dialog = document.getElementById('modalDialog');
  document.getElementById('modalTitle').textContent = title || 'Chi tiết';
  const bodyEl = document.getElementById('modalBody');
  const footerEl = document.getElementById('modalFooter');
  dialog.classList.toggle('modal-wide', Boolean(wide));
  bodyEl.innerHTML = bodyHtml || '';
  footerEl.innerHTML =
    footerHtml || '<button type="button" class="btn btn-secondary btn-sm" data-close-modal>Đóng</button>';
  backdrop.hidden = false;
  renderMathAndCode(bodyEl);
}

export function closeModal() {
  const backdrop = document.getElementById('modalBackdrop');
  if (backdrop) backdrop.hidden = true;
}

export function setAlert(el, msg, type = 'info') {
  if (!el) return;
  if (!msg) {
    el.hidden = true;
    el.textContent = '';
    el.className = 'alert';
    return;
  }
  el.hidden = false;
  el.className = `alert alert-${type}`;
  el.textContent = msg;
}
