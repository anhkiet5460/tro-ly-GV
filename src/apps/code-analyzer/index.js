// ============================================================================
// APP 02: PHÂN TÍCH & CHẤM BÀI TẬP LẬP TRÌNH (BATCH GRADING & SIMILARITY)
// ============================================================================

import { getConfig } from '../../core/config.js';
import { callAI } from '../../core/aiClient.js';
import { getPrompt } from '../../core/prompts.js';
import { getAllProblems, saveSession } from '../../core/storage.js';
import { parseDocumentFile } from '../../core/fileParser.js';
import { extractSamplesFromVnojMarkdown, verifySolutionAgainstCases } from '../../core/pyodide.js';
import {
  uid,
  escapeHtml,
  formatDate,
  slugifyFilename,
  markdownToSafeHtml,
  renderMathAndCode,
  downloadBlob,
  showToast,
  openModal
} from '../../core/ui.js';

const SCHEMA_SUBMISSION_REVIEW = {
  type: 'OBJECT',
  properties: {
    score: { type: 'NUMBER' },
    level: { type: 'STRING' },
    approach: { type: 'STRING' },
    estimatedSubtasks: { type: 'STRING' },
    timeComplexity: { type: 'STRING' },
    spaceComplexity: { type: 'STRING' },
    errors: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: { type: 'STRING' },
          detail: { type: 'STRING' }
        },
        required: ['type', 'detail']
      }
    },
    codeQuality: { type: 'STRING' },
    studentFeedback: { type: 'STRING' }
  },
  required: [
    'score',
    'level',
    'approach',
    'estimatedSubtasks',
    'timeComplexity',
    'spaceComplexity',
    'errors',
    'codeQuality',
    'studentFeedback'
  ]
};

function detectLanguage(filename) {
  const ext = (filename || '').split('.').pop().toLowerCase();
  const map = {
    cpp: 'C++', cc: 'C++', cxx: 'C++', c: 'C', h: 'C/C++',
    py: 'Python', pas: 'Pascal', pp: 'Pascal', java: 'Java', txt: 'Text'
  };
  return map[ext] || ext.toUpperCase() || 'Code';
}

const KEYWORDS = new Set([
  'int', 'long', 'short', 'char', 'bool', 'void', 'double', 'float', 'auto', 'const', 'unsigned',
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'return',
  'struct', 'class', 'namespace', 'using', 'vector', 'string', 'pair', 'map', 'set', 'queue', 'stack',
  'cin', 'cout', 'scanf', 'printf', 'freopen', 'sort', 'max', 'min', 'true', 'false',
  'def', 'elif', 'in', 'not', 'and', 'or', 'import', 'from', 'range', 'len', 'sum', 'list', 'print', 'input', 'open',
  'program', 'var', 'begin', 'end', 'then', 'to', 'downto', 'of', 'array', 'div', 'mod', 'read', 'readln', 'write', 'writeln'
]);

function stripBoilerplate(code, language = '') {
  let src = String(code || '');
  if (/py/i.test(language)) {
    src = src.replace(/'''[\s\S]*?'''|"""[\s\S]*?"""/g, ' ').replace(/#[^\n]*/g, '').replace(/^\s*(import|from)\s+[^\n]+$/gm, '');
  } else if (/pas/i.test(language)) {
    src = src.replace(/\{[\s\S]*?\}|\(\*[\s\S]*?\*\)/g, ' ').replace(/\/\/[^\n]*/g, '');
  } else {
    src = src
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/\/\/[^\n]*/g, '')
      .replace(/^\s*#\s*include\s*[<"][^>"]+[>"]/gm, '')
      .replace(/^\s*using\s+namespace\s+std\s*;/gm, '')
      .replace(/ios(?:_base)?::sync_with_stdio\s*\([^)]*\)\s*;/g, '')
      .replace(/cin\.tie\s*\([^)]*\)\s*;/g, '')
      .replace(/freopen\s*\([^)]*\)\s*;/g, '');
  }
  return src;
}

function tokenizeStructural(code, language = '') {
  const cleaned = stripBoilerplate(code, language);
  const regex = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b\d+(?:\.\d+)?\b|[A-Za-z_][A-Za-z0-9_]*|<=|>=|==|!=|\+=|-=|&&|\|\||<<|>>|[+\-*/%<>=!&|^~?:;,.()[\]{}]/g;
  return (cleaned.match(regex) || []).map((tok) => {
    if (tok[0] === '"' || tok[0] === "'") return 'STR';
    if (/^\d/.test(tok)) return 'NUM';
    if (/^[A-Za-z_]/.test(tok)) return KEYWORDS.has(tok.toLowerCase()) ? tok.toLowerCase() : 'ID';
    return tok;
  });
}

function detectSimilarSubmissions(submissions, threshold = 75) {
  const valid = (submissions || []).filter((s) => (s.code || '').trim().length > 20);
  const prep = valid.map((sub) => {
    const tokens = tokenizeStructural(sub.code, sub.language);
    const shingles = new Map();
    for (let i = 0; i <= tokens.length - 5; i++) {
      const g = tokens.slice(i, i + 5).join(' ');
      shingles.set(g, (shingles.get(g) || 0) + 1);
    }
    return { sub, tokens, shingles };
  });

  const pairs = [];
  for (let i = 0; i < prep.length; i++) {
    if (prep[i].tokens.length < 10) continue;
    for (let j = i + 1; j < prep.length; j++) {
      if (prep[j].tokens.length < 10) continue;
      let totA = 0, totB = 0, inter = 0;
      for (const v of prep[i].shingles.values()) totA += v;
      for (const v of prep[j].shingles.values()) totB += v;
      if (!totA || !totB) continue;
      for (const [k, ca] of prep[i].shingles.entries()) {
        const cb = prep[j].shingles.get(k);
        if (cb) inter += Math.min(ca, cb);
      }
      const sim = Math.round(((2 * inter) / (totA + totB)) * 100);
      if (sim >= threshold) {
        pairs.push({
          idA: prep[i].sub.id,
          idB: prep[j].sub.id,
          studentA: prep[i].sub.studentName,
          studentB: prep[j].sub.studentName,
          fileA: prep[i].sub.fileName,
          fileB: prep[j].sub.fileName,
          similarity: sim
        });
      }
    }
  }
  return pairs.sort((a, b) => b.similarity - a.similarity);
}

function toFeedbackBullets(rawText) {
  const src = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!src) return [];
  const lines = src.split(/\n+/).map((l) => l.replace(/^\s*(?:[-*•+]|\d+[.)])\s*/, '').trim()).filter(Boolean);
  return lines.length ? lines : [src];
}

function renderBulletsHtml(rawText) {
  const b = toFeedbackBullets(rawText);
  if (!b.length) return '<span class="hint">—</span>';
  return `<ul style="margin:0;padding-left:18px;">${b.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>`;
}

export const codeAnalyzerApp = {
  id: 'code-analyzer',

  async mount(container, ctx) {
    const cfg = getConfig();
    let session = ctx?.params?.session
      ? structuredClone(ctx.params.session)
      : {
          id: uid('sess'),
          name: '',
          problemText: '',
          problemMedia: [],
          referenceSolution: '',
          maxScore: cfg.defaultScore || 20,
          simThreshold: 75,
          feedbackStyle: 'balanced',
          submissions: [],
          similarityPairs: [],
          classSummaryMarkdown: ''
        };

    let abortCtrl = null;

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Phân tích &amp; Chấm bài tập lập trình hàng loạt</h2>
          <button type="button" class="btn btn-secondary btn-sm" id="caBtnReset">↻ Đợt chấm mới</button>
        </div>
        <div class="panel-body form-stack">
          <div class="form-grid-2">
            <div class="form-stack">
              <div class="field">
                <label for="caSessName">Tên lớp / Đợt chấm</label>
                <input type="text" id="caSessName" value="${escapeHtml(session.name)}" placeholder="VD: Lớp 11 Tin — Kiểm tra 3 bài" />
              </div>

              <details class="details-box" id="caLibDetails">
                <summary>📚 Chọn bài tập từ Kho lưu trữ</summary>
                <div class="details-inner form-stack">
                  <div id="caLibList" class="lib-checklist"></div>
                  <button type="button" class="btn btn-primary btn-sm" id="caBtnInsertLib">⬇ Đưa bài đã chọn vào đề chấm</button>
                </div>
              </details>

              <div class="field">
                <div class="field-head">
                  <label for="caProbText">Đề bài / Đề thi <span class="hint">(văn bản, .docx, ảnh, PDF)</span></label>
                  <label class="btn btn-amber btn-sm" style="cursor:pointer;">
                    📎 Tải đề (.docx / Ảnh / PDF)
                    <input type="file" id="caProbFiles" multiple accept=".docx,.txt,.md,.pdf,.png,.jpg,.jpeg,.webp" hidden />
                  </label>
                </div>
                <div class="media-bar" id="caMediaBar" hidden></div>
                <textarea id="caProbText" rows="5" placeholder="Dán đề bài hoặc tải tệp đề thi...">${escapeHtml(session.problemText)}</textarea>
              </div>
            </div>

            <div class="dropzone" id="caDropzone">
              <div class="dropzone-title">📦 Thả file code hoặc gói .zip Themis vào đây</div>
              <div class="hint" style="margin:8px 0 14px;">Hỗ trợ <code>.cpp</code>, <code>.py</code>, <code>.pas</code>, <code>.c</code>, <code>.java</code>, hoặc gói <code>.zip</code> (<code>TenHS/BAI1.cpp</code>)</div>
              <div class="inline-actions" style="justify-content:center;">
                <label class="btn btn-primary btn-sm" style="cursor:pointer;">
                  Chọn file / .zip
                  <input type="file" id="caSubFiles" multiple accept=".zip,.cpp,.c,.cc,.cxx,.h,.py,.pas,.pp,.java,.txt" hidden />
                </label>
                <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                  Chọn thư mục
                  <input type="file" id="caSubFolder" webkitdirectory directory multiple hidden />
                </label>
              </div>
            </div>
          </div>

          <details class="details-box">
            <summary>▶ Tùy chọn chấm nâng cao (Thang điểm, Ngưỡng trùng lặp, Số luồng)</summary>
            <div class="details-inner form-stack">
              <div class="form-grid-3">
                <div class="field">
                  <label for="caMaxScore">Thang điểm</label>
                  <input type="number" id="caMaxScore" value="${session.maxScore}" min="1" max="100" />
                </div>
                <div class="field">
                  <label for="caSimThresh">Ngưỡng giống nhau (%)</label>
                  <input type="number" id="caSimThresh" value="${session.simThreshold}" min="40" max="100" />
                </div>
                <div class="field">
                  <label for="caConcurrency">Số bài chấm song song</label>
                  <select id="caConcurrency">
                    <option value="1">1 bài / lượt</option>
                    <option value="2">2 bài / lượt</option>
                    <option value="3" selected>3 bài / lượt</option>
                    <option value="4">4 bài / lượt</option>
                  </select>
                </div>
              </div>
              <div class="form-grid-2">
                <div class="field">
                  <label for="caStyle">Mức độ soi lỗi</label>
                  <select id="caStyle">
                    <option value="balanced" ${session.feedbackStyle === 'balanced' ? 'selected' : ''}>Chuẩn thi đấu: Chỉ rõ lỗi &amp; tối ưu</option>
                    <option value="strict" ${session.feedbackStyle === 'strict' ? 'selected' : ''}>Khắt khe HSG: Soi kỹ biên, tràn số, TLE</option>
                    <option value="concise" ${session.feedbackStyle === 'concise' ? 'selected' : ''}>Tối giản (2–3 gạch đầu dòng)</option>
                  </select>
                </div>
                <div class="field">
                  <label for="caRefSol">Lưu ý chấm / Lời giải tham chiếu (tùy chọn)</label>
                  <input type="text" id="caRefSol" value="${escapeHtml(session.referenceSolution)}" placeholder="Ghi chú thêm cho giám khảo AI..." />
                </div>
              </div>
            </div>
          </details>

          <div id="caLoadedWrap" hidden class="form-stack">
            <div class="row-between">
              <strong id="caLoadedSummary">0 bài nộp</strong>
              <div class="inline-actions">
                <button type="button" class="btn btn-amber btn-sm" id="caBtnPyodideSample">🐍 Chấm thử Python (Sample)</button>
                <button type="button" class="btn btn-secondary btn-sm" id="caBtnSim">🔍 So trùng lặp</button>
                <button type="button" class="btn btn-danger btn-sm" id="caBtnClearSubs">Xóa DS</button>
              </div>
            </div>
            <div class="table-wrap max-h-260">
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="width:36px;"><input type="checkbox" id="caChkAll" checked /></th>
                    <th>Học sinh</th>
                    <th>Tệp / Mã bài</th>
                    <th>Ngôn ngữ</th>
                    <th>Dòng</th>
                    <th style="width:90px;">Xem</th>
                  </tr>
                </thead>
                <tbody id="caLoadedTbody"></tbody>
              </table>
            </div>
            <div class="row-between">
              <div class="progress-wrap" id="caProgWrap" hidden>
                <div class="row-between" style="font-size:12.5px;margin-bottom:4px;">
                  <span id="caProgLabel">Đang phân tích...</span>
                  <span id="caProgCount">0/0</span>
                </div>
                <div class="progress-track"><div class="progress-fill" id="caProgFill" style="width:0%"></div></div>
              </div>
              <div class="inline-actions" style="margin-left:auto;">
                <button type="button" class="btn btn-danger btn-sm" id="caBtnStop" hidden>■ Dừng</button>
                <button type="button" class="btn btn-emerald" id="caBtnStart">▶ Phân tích &amp; Chấm bằng AI</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Results Panel -->
      <div class="panel" id="caResultsPanel" hidden>
        <div class="panel-header">
          <h2 class="panel-title" id="caResTitle">Kết quả nhận xét học sinh</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="caBtnSaveSess">💾 Lưu đợt chấm</button>
            <button type="button" class="btn btn-secondary btn-sm" id="caBtnClassSum">⚡ Tổng hợp lớp</button>
            <div class="dropdown">
              <button type="button" class="btn btn-primary btn-sm" id="caBtnExportDrop">📄 Xuất PDF / Word / Excel ▾</button>
              <div class="dropdown-menu" id="caExportMenu">
                <button type="button" data-cexp="pdf-cards">🖨️ PDF — Phiếu từng học sinh</button>
                <button type="button" data-cexp="docx-cards">📄 Word (.docx) — Phiếu từng học sinh</button>
                <div class="dropdown-divider"></div>
                <button type="button" data-cexp="pdf-class">🖨️ PDF — Báo cáo tổng hợp cả lớp</button>
                <button type="button" data-cexp="xlsx">📊 Bảng điểm Excel (.xlsx)</button>
              </div>
            </div>
          </div>
        </div>
        <div class="panel-body form-stack">
          <div class="stats-strip" id="caStatsRow"></div>
          <div id="caScoreChart" hidden></div>
          <div class="alert alert-info" id="caClassSumBox" hidden></div>

          <div class="row-between">
            <div class="mode-group" id="caResTabs">
              <button type="button" class="mode-btn active" data-rtab="students">Học sinh (<span id="caTabStuCount">0</span>)</button>
              <button type="button" class="mode-btn" data-rtab="sim">Trùng lặp (<span id="caTabSimCount">0</span>)</button>
            </div>
            <input type="text" id="caSearch" style="width:220px;" placeholder="Tìm học sinh..." />
          </div>

          <div id="caPaneStudents">
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="width:180px;">Học sinh / Bài</th>
                    <th style="width:80px;">Điểm</th>
                    <th style="width:120px;">Độ phức tạp</th>
                    <th>Lỗi sai sót &amp; Góp ý chuẩn thi đấu</th>
                    <th style="width:110px;">Thao tác</th>
                  </tr>
                </thead>
                <tbody id="caResTbody"></tbody>
              </table>
            </div>
          </div>

          <div id="caPaneSim" hidden>
            <div id="caSimList" class="form-stack"></div>
          </div>
        </div>
      </div>
    `;

    // Load saved problems into checklist
    const problems = await getAllProblems();
    const libList = container.querySelector('#caLibList');
    libList.innerHTML = problems.length
      ? problems
          .map(
            (p) => `
          <label class="lib-check-item">
            <input type="checkbox" value="${escapeHtml(p.id)}" />
            <span><strong>${escapeHtml(p.code)}</strong> — ${escapeHtml(p.title)}</span>
          </label>`
          )
          .join('')
      : '<span class="hint">Chưa có bài tập nào trong Kho.</span>';

    container.querySelector('#caBtnInsertLib').addEventListener('click', () => {
      const checked = [...libList.querySelectorAll('input:checked')].map((i) => i.value);
      const selected = problems.filter((p) => checked.includes(p.id));
      if (!selected.length) return showToast('Hãy chọn ít nhất 1 bài tập.');
      const text = selected.map((p) => `### ${p.code}: ${p.title}\n${p.content}`).join('\n\n---\n\n');
      const ta = container.querySelector('#caProbText');
      ta.value = ta.value ? `${ta.value}\n\n${text}` : text;
      session.problemText = ta.value;
      showToast(`Đã đưa ${selected.length} bài vào đề chấm.`);
    });

    const renderMediaBar = () => {
      const bar = container.querySelector('#caMediaBar');
      if (!session.problemMedia?.length) {
        bar.hidden = true;
        bar.innerHTML = '';
        return;
      }
      bar.hidden = false;
      bar.innerHTML = session.problemMedia
        .map(
          (m, idx) => `
        <span class="media-chip">
          📎 ${escapeHtml(m.filename)}
          <button type="button" data-rm-media="${idx}">✕</button>
        </span>`
        )
        .join('');
      bar.querySelectorAll('[data-rm-media]').forEach((b) =>
        b.addEventListener('click', () => {
          session.problemMedia.splice(Number(b.dataset.rmMedia), 1);
          renderMediaBar();
        })
      );
    };

    container.querySelector('#caProbFiles').addEventListener('change', async (e) => {
      for (const file of e.target.files || []) {
        try {
          const parsed = await parseDocumentFile(file);
          if (parsed.kind === 'text') {
            const ta = container.querySelector('#caProbText');
            ta.value = ta.value ? `${ta.value}\n\n${parsed.extractedText}` : parsed.extractedText;
            session.problemText = ta.value;
          } else {
            session.problemMedia.push(parsed);
            renderMediaBar();
          }
        } catch (err) {
          showToast(err.message);
        }
      }
      e.target.value = '';
    });

    const renderLoadedSubs = () => {
      const wrap = container.querySelector('#caLoadedWrap');
      const tbody = container.querySelector('#caLoadedTbody');
      const subs = session.submissions;
      wrap.hidden = subs.length === 0;
      container.querySelector('#caLoadedSummary').textContent = `${subs.length} bài nộp đã nạp`;
      tbody.innerHTML = subs
        .map(
          (s) => `
        <tr>
          <td><input type="checkbox" data-sub-chk="${s.id}" ${s.selected !== false ? 'checked' : ''} /></td>
          <td><strong>${escapeHtml(s.studentName)}</strong></td>
          <td><code>${escapeHtml(s.fileName)}</code></td>
          <td>${escapeHtml(s.language)}</td>
          <td>${String(s.code || '').split('\n').length}</td>
          <td><button type="button" class="btn btn-secondary btn-sm" data-view-code="${s.id}">Xem code</button></td>
        </tr>`
        )
        .join('');

      tbody.querySelectorAll('[data-sub-chk]').forEach((chk) =>
        chk.addEventListener('change', () => {
          const item = subs.find((x) => x.id === chk.dataset.subChk);
          if (item) item.selected = chk.checked;
        })
      );
      tbody.querySelectorAll('[data-view-code]').forEach((b) =>
        b.addEventListener('click', () => {
          const item = subs.find((x) => x.id === b.dataset.viewCode);
          if (item) {
            openModal({
              title: `${item.studentName} — ${item.fileName}`,
              wide: true,
              bodyHtml: `<pre class="clean-pre">${escapeHtml(item.code)}</pre>`
            });
          }
        })
      );
    };

    const ingestFiles = async (fileList) => {
      const allowed = new Set(['cpp', 'c', 'cc', 'cxx', 'h', 'py', 'pas', 'pp', 'java', 'txt']);
      let added = 0;
      for (const file of fileList) {
        const ext = (file.name || '').split('.').pop().toLowerCase();
        if (ext === 'zip') {
          if (!window.JSZip) continue;
          const zip = await window.JSZip.loadAsync(file);
          for (const [relPath, entry] of Object.entries(zip.files)) {
            if (entry.dir) continue;
            const eExt = relPath.split('.').pop().toLowerCase();
            if (!allowed.has(eExt)) continue;
            const parts = relPath.split('/').filter(Boolean);
            const fileName = parts[parts.length - 1];
            const studentName = parts.length >= 2 ? parts[parts.length - 2] : fileName.replace(/\.[^.]+$/, '');
            const code = await entry.async('string');
            session.submissions.push({
              id: uid('sub'),
              studentName,
              fileName,
              problemKey: fileName.replace(/\.[^.]+$/, '').toUpperCase(),
              language: detectLanguage(fileName),
              code,
              selected: true,
              status: 'pending',
              analysis: null
            });
            added++;
          }
        } else if (allowed.has(ext)) {
          const rel = file.webkitRelativePath || '';
          const parts = rel.split('/').filter(Boolean);
          const studentName = parts.length >= 2 ? parts[parts.length - 2] : file.name.replace(/\.[^.]+$/, '');
          const code = await file.text();
          session.submissions.push({
            id: uid('sub'),
            studentName,
            fileName: file.name,
            problemKey: file.name.replace(/\.[^.]+$/, '').toUpperCase(),
            language: detectLanguage(file.name),
            code,
            selected: true,
            status: 'pending',
            analysis: null
          });
          added++;
        }
      }
      renderLoadedSubs();
      if (added) showToast(`Đã nạp ${added} bài làm!`);
    };

    container.querySelector('#caSubFiles').addEventListener('change', (e) => {
      ingestFiles([...e.target.files]);
      e.target.value = '';
    });
    container.querySelector('#caSubFolder').addEventListener('change', (e) => {
      ingestFiles([...e.target.files]);
      e.target.value = '';
    });

    const dz = container.querySelector('#caDropzone');
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag-over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('drag-over');
      if (e.dataTransfer?.files?.length) ingestFiles([...e.dataTransfer.files]);
    });

    container.querySelector('#caChkAll').addEventListener('change', (e) => {
      session.submissions.forEach((s) => (s.selected = e.target.checked));
      renderLoadedSubs();
    });
    container.querySelector('#caBtnClearSubs').addEventListener('click', () => {
      session.submissions = [];
      renderLoadedSubs();
    });

    const renderResults = () => {
      const panel = container.querySelector('#caResultsPanel');
      const doneSubs = session.submissions.filter((s) => s.status === 'done' && s.analysis);
      if (!doneSubs.length && !session.similarityPairs.length) {
        panel.hidden = true;
        return;
      }
      panel.hidden = false;
      const maxScore = Number(container.querySelector('#caMaxScore').value) || 20;
      const scores = doneSubs.map((s) => Number(s.analysis.score) || 0);
      const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '—';
      const maxGot = scores.length ? Math.max(...scores) : '—';

      container.querySelector('#caStatsRow').innerHTML = `
        <div class="stat-box"><div class="stat-label">Đã chấm</div><div class="stat-val">${doneSubs.length}/${session.submissions.length}</div></div>
        <div class="stat-box"><div class="stat-label">Điểm TB</div><div class="stat-val">${avg}/${maxScore}</div></div>
        <div class="stat-box"><div class="stat-label">Cao nhất</div><div class="stat-val">${maxGot}</div></div>
        <div class="stat-box"><div class="stat-label">Cặp giống nhau</div><div class="stat-val">${session.similarityPairs.length}</div></div>
      `;

      // Render Score Distribution Bar Chart
      const chartEl = container.querySelector('#caScoreChart');
      if (scores.length) {
        const bHigh = scores.filter((x) => x / maxScore >= 0.85).length;
        const bGood = scores.filter((x) => x / maxScore >= 0.7 && x / maxScore < 0.85).length;
        const bMid = scores.filter((x) => x / maxScore >= 0.5 && x / maxScore < 0.7).length;
        const bLow = scores.filter((x) => x / maxScore < 0.5).length;
        const buckets = [
          { label: 'Giỏi (≥85%)', count: bHigh, color: '#047857' },
          { label: 'Khá (70–84%)', count: bGood, color: '#1D4ED8' },
          { label: 'TB (50–69%)', count: bMid, color: '#B45309' },
          { label: 'Yếu (<50%)', count: bLow, color: '#BE123C' }
        ];
        chartEl.hidden = false;
        chartEl.innerHTML = `
          <div style="border:1px solid var(--border);border-radius:4px;padding:10px 14px;background:var(--surface-subtle);">
            <div style="font-size:12.5px;font-weight:600;margin-bottom:8px;">📊 Biểu đồ phân bố điểm (${scores.length} bài)</div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
              ${buckets
                .map((b) => {
                  const pct = Math.round((b.count / scores.length) * 100);
                  return `
                  <div>
                    <div class="row-between" style="font-size:11.5px;margin-bottom:3px;">
                      <span>${b.label}</span><strong>${b.count} (${pct}%)</strong>
                    </div>
                    <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:${b.color};"></div></div>
                  </div>`;
                })
                .join('')}
            </div>
          </div>`;
      } else {
        chartEl.hidden = true;
      }

      container.querySelector('#caTabStuCount').textContent = session.submissions.length;
      container.querySelector('#caTabSimCount').textContent = session.similarityPairs.length;

      const q = container.querySelector('#caSearch').value.trim().toLowerCase();
      const filtered = session.submissions.filter(
        (s) => !q || s.studentName.toLowerCase().includes(q) || s.fileName.toLowerCase().includes(q)
      );

      container.querySelector('#caResTbody').innerHTML = filtered
        .map((s) => {
          const a = s.analysis;
          const tier = !a ? '' : a.score >= maxScore * 0.8 ? 'score-high' : a.score >= maxScore * 0.5 ? 'score-mid' : 'score-low';
          return `
          <tr>
            <td><strong>${escapeHtml(s.studentName)}</strong><div class="hint">${escapeHtml(s.fileName)}</div></td>
            <td>${a ? `<span class="score-pill ${tier}">${a.score}/${maxScore}</span>` : s.status === 'error' ? '<span class="score-pill score-low">Lỗi</span>' : '—'}</td>
            <td><code>${escapeHtml(a?.timeComplexity || '—')}</code></td>
            <td>${a ? renderBulletsHtml(a.studentFeedback) : escapeHtml(s.errorMsg || 'Chờ chấm')}</td>
            <td><button type="button" class="btn btn-secondary btn-sm" data-edit-sub="${s.id}">Chi tiết</button></td>
          </tr>`;
        })
        .join('');

      container.querySelectorAll('[data-edit-sub]').forEach((b) =>
        b.addEventListener('click', () => {
          const sub = session.submissions.find((x) => x.id === b.dataset.editSub);
          if (!sub) return;
          openModal({
            title: `${sub.studentName} — ${sub.fileName}`,
            wide: true,
            bodyHtml: `
              <div class="form-stack">
                <div class="form-grid-2">
                  <div class="field"><label>Điểm</label><input type="number" id="mSubScore" step="0.5" value="${sub.analysis?.score ?? 0}" /></div>
                  <div class="field"><label>Đánh giá</label><input type="text" id="mSubLevel" value="${escapeHtml(sub.analysis?.level || '')}" /></div>
                </div>
                <div class="field"><label>Nhận xét (gạch đầu dòng)</label><textarea id="mSubFb" rows="5">${escapeHtml(sub.analysis?.studentFeedback || '')}</textarea></div>
                <div class="field"><label>Mã nguồn</label><pre class="clean-pre max-h-260">${escapeHtml(sub.code)}</pre></div>
              </div>`,
            footerHtml: `
              <button type="button" class="btn btn-secondary btn-sm" data-close-modal>Đóng</button>
              <button type="button" class="btn btn-primary btn-sm" id="mSaveSub">Lưu chỉnh sửa</button>`
          });
          document.getElementById('mSaveSub')?.addEventListener('click', () => {
            if (!sub.analysis) sub.analysis = {};
            sub.analysis.score = Number(document.getElementById('mSubScore').value) || 0;
            sub.analysis.level = document.getElementById('mSubLevel').value.trim();
            sub.analysis.studentFeedback = document.getElementById('mSubFb').value;
            sub.status = 'done';
            renderResults();
            showToast('Đã cập nhật điểm & nhận xét.');
          });
        })
      );

      container.querySelector('#caSimList').innerHTML = session.similarityPairs.length
        ? session.similarityPairs
            .map(
              (p) => `
            <div class="alert alert-warn row-between">
              <span><strong>${escapeHtml(p.studentA)}</strong> (${escapeHtml(p.fileA)}) ↔ <strong>${escapeHtml(p.studentB)}</strong> (${escapeHtml(p.fileB)})</span>
              <strong>Giống ${p.similarity}%</strong>
            </div>`
            )
            .join('')
        : '<span class="hint">Không phát hiện cặp bài nộp trùng lặp vượt ngưỡng.</span>';
    };

    container.querySelector('#caBtnPyodideSample').addEventListener('click', async () => {
      const probText = container.querySelector('#caProbText').value;
      const samples = extractSamplesFromVnojMarkdown(probText);
      if (!samples.length) {
        return showToast('Không tìm thấy mục ## Sample Input / ## Sample Output chuẩn VNOJ trong đề bài.');
      }
      const pySubs = session.submissions.filter((s) => s.selected !== false && /python/i.test(s.language));
      if (!pySubs.length) {
        return showToast('Chưa có bài nộp Python (.py) nào được chọn để chạy Pyodide.');
      }
      const cases = samples.map((sp, idx) => ({
        index: idx + 1,
        inputText: sp.input + '\n',
        outputText: sp.output + '\n'
      }));
      showToast(`Đang chạy chấm thử ${pySubs.length} bài Python trên ${cases.length} Sample Test...`);
      for (const sub of pySubs) {
        try {
          const res = await verifySolutionAgainstCases({ solutionCodePy: sub.code, cases });
          sub.sampleVerdict = `Sample Pyodide: ${res.passedCount}/${res.totalCount} AC`;
          if (!sub.analysis) {
            sub.analysis = {
              score: Math.round(((res.passedCount / res.totalCount) * session.maxScore) * 10) / 10,
              level: res.passedCount === res.totalCount ? 'Qua Sample' : 'Sai Sample',
              approach: 'Chấm thử Pyodide',
              timeComplexity: `${res.maxTimeMs}ms`,
              studentFeedback: `- ${sub.sampleVerdict}`
            };
            sub.status = 'done';
          }
        } catch (err) {
          sub.sampleVerdict = `Lỗi chạy: ${err.message}`;
        }
      }
      renderResults();
      showToast(`Đã chấm thử xong ${pySubs.length} bài Python!`);
    });

    container.querySelector('#caBtnSim').addEventListener('click', () => {
      const thresh = Number(container.querySelector('#caSimThresh').value) || 75;
      session.similarityPairs = detectSimilarSubmissions(session.submissions, thresh);
      renderResults();
      showToast(`Tìm thấy ${session.similarityPairs.length} cặp trùng lặp >= ${thresh}%.`);
    });

    container.querySelector('#caBtnStart').addEventListener('click', async () => {
      session.name = container.querySelector('#caSessName').value.trim() || `Đợt chấm ${formatDate(new Date().toISOString())}`;
      session.problemText = container.querySelector('#caProbText').value.trim();
      session.maxScore = Number(container.querySelector('#caMaxScore').value) || 20;
      session.simThreshold = Number(container.querySelector('#caSimThresh').value) || 75;
      session.feedbackStyle = container.querySelector('#caStyle').value;
      session.referenceSolution = container.querySelector('#caRefSol').value.trim();

      if (!session.problemText && !session.problemMedia.length) {
        return showToast('Vui lòng nhập hoặc tải đề bài trước khi chấm.');
      }

      const targets = session.submissions.filter((s) => s.selected !== false);
      if (!targets.length) return showToast('Chưa chọn bài nộp nào.');

      session.similarityPairs = detectSimilarSubmissions(targets, session.simThreshold);

      const progWrap = container.querySelector('#caProgWrap');
      const progFill = container.querySelector('#caProgFill');
      const progCount = container.querySelector('#caProgCount');
      const stopBtn = container.querySelector('#caBtnStop');
      progWrap.hidden = false;
      stopBtn.hidden = false;
      abortCtrl = new AbortController();

      let doneCount = 0;
      const concurrency = Number(container.querySelector('#caConcurrency').value) || 3;
      const queue = [...targets];

      const worker = async () => {
        while (queue.length && !abortCtrl.signal.aborted) {
          const sub = queue.shift();
          try {
            const res = await callAI({
              systemPrompt: getPrompt('grade_submission', { maxScore: session.maxScore }),
              userPrompt: `Đề bài:\n${session.problemText.slice(0, 10000)}\n${session.referenceSolution ? `Ghi chú: ${session.referenceSolution}\n` : ''}Học sinh: ${sub.studentName} | File: ${sub.fileName} (${sub.language})\n\nMã nguồn:\n\`\`\`\n${sub.code.slice(0, 14000)}\n\`\`\``,
              mediaAttachments: session.problemMedia,
              expectJson: true,
              responseSchema: SCHEMA_SUBMISSION_REVIEW,
              temperature: 0.15,
              maxOutputTokens: 4096,
              signal: abortCtrl.signal
            });
            sub.analysis = {
              ...res,
              score: Math.round(Math.max(0, Math.min(session.maxScore, Number(res.score) || 0)) * 10) / 10
            };
            sub.status = 'done';
          } catch (err) {
            if (err.name === 'AbortError') break;
            sub.status = 'error';
            sub.errorMsg = err.message;
          }
          doneCount++;
          progCount.textContent = `${doneCount}/${targets.length}`;
          progFill.style.width = `${Math.round((doneCount / targets.length) * 100)}%`;
          renderResults();
        }
      };

      await Promise.all(Array.from({ length: concurrency }, worker));
      stopBtn.hidden = true;
      await saveSession(session);
      showToast('Đã hoàn tất chấm bài & tự động lưu vào Kho!');
    });

    container.querySelector('#caBtnStop').addEventListener('click', () => {
      if (abortCtrl) abortCtrl.abort();
      showToast('Đã dừng quá trình chấm.');
    });

    container.querySelector('#caResTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rtab]');
      if (!btn) return;
      container.querySelectorAll('#caResTabs .mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      container.querySelector('#caPaneStudents').hidden = btn.dataset.rtab !== 'students';
      container.querySelector('#caPaneSim').hidden = btn.dataset.rtab !== 'sim';
    });

    container.querySelector('#caSearch').addEventListener('input', renderResults);

    container.querySelector('#caBtnSaveSess').addEventListener('click', async () => {
      await saveSession(session);
      showToast('Đã lưu đợt chấm vào Kho lưu trữ!');
    });

    container.querySelector('#caBtnClassSum').addEventListener('click', async () => {
      const done = session.submissions.filter((s) => s.status === 'done' && s.analysis);
      if (!done.length) return showToast('Chưa có bài nào chấm xong.');
      const box = container.querySelector('#caClassSumBox');
      box.hidden = false;
      box.textContent = 'AI đang tổng hợp nhận xét chung cả lớp...';
      try {
        const md = await callAI({
          systemPrompt: getPrompt('class_summary'),
          userPrompt: JSON.stringify(done.map((d) => ({ hs: d.studentName, diem: d.analysis.score, fb: d.analysis.studentFeedback }))).slice(0, 12000),
          expectJson: false,
          maxOutputTokens: 2048
        });
        session.classSummaryMarkdown = md;
        box.innerHTML = markdownToSafeHtml(md);
      } catch (err) {
        box.textContent = err.message;
      }
    });

    container.querySelector('#caBtnExportDrop').addEventListener('click', (e) => {
      e.stopPropagation();
      container.querySelector('#caExportMenu').classList.toggle('open');
    });

    container.querySelector('#caExportMenu').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-cexp]');
      if (!btn) return;
      const mode = btn.dataset.cexp;
      const done = session.submissions.filter((s) => s.status === 'done' && s.analysis);
      if (!done.length) return showToast('Chưa có bài chấm xong để xuất.');

      if (mode === 'xlsx') {
        if (!window.XLSX) return showToast('Thư viện Excel chưa sẵn sàng.');
        const rows = session.submissions.map((s, idx) => ({
          STT: idx + 1,
          'Học sinh': s.studentName,
          'Tệp': s.fileName,
          'Điểm': s.analysis?.score ?? '',
          'Độ phức tạp': s.analysis?.timeComplexity ?? '',
          'Nhận xét': s.analysis?.studentFeedback ?? ''
        }));
        const ws = window.XLSX.utils.json_to_sheet(rows);
        const wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, ws, 'KetQua');
        window.XLSX.writeFile(wb, `BangDiem_${slugifyFilename(session.name)}.xlsx`);
      } else if (mode === 'pdf-cards' || mode === 'pdf-class') {
        const printRoot = document.getElementById('printRoot');
        const c = getConfig();
        if (mode === 'pdf-cards') {
          printRoot.innerHTML = done
            .map(
              (s) => `
            <div style="page-break-after:always;border:1px solid #cbd5e1;padding:18px;">
              <div style="font-weight:700;">${escapeHtml(c.defaultSchool)} — PHIẾU NHẬN XÉT BÀI LÀM</div>
              <h3>${escapeHtml(s.studentName)} (${escapeHtml(s.fileName)}) — Điểm: ${s.analysis.score}/${session.maxScore}</h3>
              <div><strong>Thuật toán:</strong> ${escapeHtml(s.analysis.approach)} | <strong>Độ phức tạp:</strong> ${escapeHtml(s.analysis.timeComplexity)}</div>
              <div style="margin-top:8px;"><strong>Nhận xét &amp; Khắc phục:</strong>${renderBulletsHtml(s.analysis.studentFeedback)}</div>
            </div>`
            )
            .join('');
        } else {
          printRoot.innerHTML = `
            <div>
              <h2 style="text-align:center;">BÁO CÁO TỔNG HỢP: ${escapeHtml(session.name)}</h2>
              <table style="width:100%;border-collapse:collapse;" border="1" cellpadding="6">
                <thead><tr><th>STT</th><th>Học sinh</th><th>Điểm</th><th>Nhận xét</th></tr></thead>
                <tbody>${done.map((s, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(s.studentName)}</td><td>${s.analysis.score}/${session.maxScore}</td><td>${renderBulletsHtml(s.analysis.studentFeedback)}</td></tr>`).join('')}</tbody>
              </table>
            </div>`;
        }
        setTimeout(() => window.print(), 180);
      } else if (mode === 'docx-cards') {
        if (!window.docx) return showToast('Thư viện Word chưa sẵn sàng.');
        const { Document, Packer, Paragraph, TextRun, PageBreak } = window.docx;
        const children = [];
        done.forEach((s, idx) => {
          if (idx > 0) children.push(new Paragraph({ children: [new PageBreak()] }));
          children.push(
            new Paragraph({ children: [new TextRun({ text: `PHIẾU NHẬN XÉT: ${s.studentName} (${s.fileName})`, bold: true, size: 26, font: 'Times New Roman' })] }),
            new Paragraph({ children: [new TextRun({ text: `Điểm: ${s.analysis.score}/${session.maxScore} | Độ phức tạp: ${s.analysis.timeComplexity}`, bold: true, size: 24, font: 'Times New Roman' })] })
          );
          toFeedbackBullets(s.analysis.studentFeedback).forEach((b) => {
            children.push(new Paragraph({ children: [new TextRun({ text: `• ${b}`, size: 24, font: 'Times New Roman' })] }));
          });
        });
        const doc = new Document({ sections: [{ children }] });
        downloadBlob(await Packer.toBlob(doc), `PhieuNhanXet_${slugifyFilename(session.name)}.docx`);
      }
    });

    container.querySelector('#caBtnReset').addEventListener('click', () => {
      ctx.navigate('code-analyzer');
    });

    renderMediaBar();
    renderLoadedSubs();
    renderResults();
  }
};
