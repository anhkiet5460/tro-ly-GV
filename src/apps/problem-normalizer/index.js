// ============================================================================
// APP 01: CHUẨN HÓA BÀI TẬP LẬP TRÌNH (VNOJ FORMAT + PYODIDE TEST GENERATOR)
// ============================================================================

import { getConfig } from '../../core/config.js';
import { callAI, extractCodeFromText } from '../../core/aiClient.js';
import { getPrompt } from '../../core/prompts.js';
import { saveProblem, getAllProblems } from '../../core/storage.js';
import { parseDocumentFile } from '../../core/fileParser.js';
import {
  normalizeVnojCode,
  toThemisCode,
  detectIOFromProblemText,
  normalizePythonSource,
  generateTestSuiteInBrowser,
  verifySolutionAgainstCases,
  validateCasesInBrowser,
  rebuildTestZipBlobs
} from '../../core/pyodide.js';
import {
  uid,
  escapeHtml,
  slugifyFilename,
  markdownToSafeHtml,
  renderMathAndCode,
  downloadBlob,
  downloadText,
  copyToClipboard,
  showToast,
  openModal,
  setAlert
} from '../../core/ui.js';

const SCHEMA_NORMALIZE_PROBLEM = {
  type: 'OBJECT',
  properties: {
    code: { type: 'STRING' },
    title: { type: 'STRING' },
    categories: { type: 'STRING' },
    content: { type: 'STRING' },
    solutionCodePy: { type: 'STRING' },
    solutionCodeCpp: { type: 'STRING' }
  },
  required: ['code', 'title', 'categories', 'content', 'solutionCodePy', 'solutionCodeCpp']
};

const SCHEMA_TEST_PLAN = {
  type: 'OBJECT',
  properties: {
    notes: { type: 'STRING' },
    testPlan: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          group: { type: 'STRING' },
          points: { type: 'NUMBER' },
          type: { type: 'STRING' },
          count: { type: 'INTEGER' },
          description: { type: 'STRING' }
        },
        required: ['group', 'points', 'type', 'count', 'description']
      }
    }
  },
  required: ['notes', 'testPlan']
};

function latexToReadableText(text) {
  if (!text) return '';
  return String(text)
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/(^|[^~\\])~(?!~)([^\n~]+?)~(?!~)/g, '$1$2')
    .replace(/\$([^$\n]+?)\$/g, '$1')
    .replace(/\\%/g, '%')
    .replace(/\\le\b|\\leq\b/g, '≤')
    .replace(/\\ge\b|\\geq\b/g, '≥')
    .replace(/\\ne\b|\\neq\b/g, '≠')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\times\b/g, '×')
    .replace(/\\sum\b/g, '∑')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\dots\b|\\ldots\b/g, '…')
    .replace(/\\to\b|\\rightarrow\b/g, '→')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\{([^{}]+)\}/g, '$1')
    .trim();
}

const DEMO_PROBLEM = {
  id: 'prob_demo_chuvi',
  code: 'thptdd_chuvitamgiac',
  title: 'Tính chu vi tam giác',
  categories: 'Cơ bản | Hình học',
  content: `Cho ~3~ số thực dương ~a, b, c~ là độ dài ~3~ đoạn thẳng. Hãy kiểm tra xem ~3~ đoạn thẳng này có tạo thành một tam giác hợp lệ hay không; nếu có, hãy tính chu vi của tam giác đó.

## Input

Gồm ~1~ dòng chứa ~3~ số nguyên ~a, b, c~ ~(1 \\le a, b, c \\le 10^9)~, cách nhau bởi ~1~ dấu cách.

## Output

Nếu ~3~ cạnh tạo thành tam giác hợp lệ, in ra chu vi ~a + b + c~. Ngược lại, in ra ~-1~.

## Sample Input
\`\`\`
3 4 5
\`\`\`

## Sample Output
\`\`\`
12
\`\`\`

## Subtask
- ~40\\%~ số test có ~a, b, c \\le 100~
- ~60\\%~ số test còn lại không có điều kiện gì thêm

## Note

Điều kiện tạo thành tam giác: ~a + b > c~, ~a + c > b~ và ~b + c > a~. Chú ý tràn số ~32\\text{-bit}~ khi tính tổng.`,
  solutionCodePy: `import sys\na, b, c = map(int, sys.stdin.read().split())\nif a + b > c and a + c > b and b + c > a:\n    print(a + b + c)\nelse:\n    print(-1)`,
  solutionCodeCpp: `#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n    long long a, b, c;\n    if (cin >> a >> b >> c) {\n        if (a + b > c && a + c > b && b + c > a) cout << a + b + c;\n        else cout << -1;\n    }\n    return 0;\n}`,
  testPlan: [
    { group: 'Subtask 1', points: 40, type: 'sample', count: 1, description: 'Test mẫu 3 4 5', params: '3 4 5' },
    { group: 'Subtask 1', points: 40, type: 'edge_special', count: 3, description: 'Tam giác suy biến (a+b=c) và không hợp lệ, a,b,c <= 100', params: 'max 100' },
    { group: 'Subtask 2', points: 60, type: 'random', count: 4, description: 'Tam giác hợp lệ ngẫu nhiên 1 <= a,b,c <= 10^9', params: 'max 10^9' },
    { group: 'Subtask 2', points: 60, type: 'max_constraint', count: 2, description: 'Biên lớn gần 10^9 kiểm tra tràn số int32', params: 'near 10^9' }
  ],
  generatorScript: `def generate_input(case_type, params, index_in_row, rng):
    if case_type == "edge_special":
        if index_in_row == 0:
            return "3 4 7\\n"
        if index_in_row == 1:
            return "1 1 1\\n"
        return "10 20 35\\n"
    if case_type == "max_constraint":
        a = rng.randint(900_000_000, 1_000_000_000)
        b = rng.randint(900_000_000, 1_000_000_000)
        c = rng.randint(abs(a - b) + 1, min(1_000_000_000, a + b - 1))
        return f"{a} {b} {c}\\n"
    a = rng.randint(1, 500_000_000)
    b = rng.randint(1, 500_000_000)
    c = rng.randint(abs(a - b) + 1, min(1_000_000_000, a + b - 1))
    return f"{a} {b} {c}\\n"`
};

export const problemNormalizerApp = {
  id: 'problem-normalizer',

  mount(container, ctx) {
    let state = {
      step: 1,
      problem: ctx?.params?.problem
        ? structuredClone(ctx.params.problem)
        : {
            id: uid('prob'),
            code: 'thptdd_',
            title: '',
            categories: '',
            content: '',
            solutionCodePy: '',
            solutionCodeCpp: '',
            testPlan: [],
            generatorScript: ''
          },
      mediaAttachment: null,
      bundle: null
    };

    container.innerHTML = `
      <div class="row-between" style="margin-bottom:14px;">
        <div class="stepper" style="margin-bottom:0;" id="pnStepper">
          <button type="button" class="step-btn active" data-step="1"><span class="step-num">1</span> Chuẩn hóa đề VNOJ</button>
          <span class="step-sep">▶</span>
          <button type="button" class="step-btn" data-step="2"><span class="step-num">2</span> Bảng mô tả Test Case</button>
          <span class="step-sep">▶</span>
          <button type="button" class="step-btn" data-step="3"><span class="step-num">3</span> Sinh &amp; Xuất Test (.zip)</button>
        </div>
        <div class="inline-actions">
          <button type="button" class="btn btn-amber btn-sm" id="pnBtnDemo">★ Nạp bài mẫu</button>
          <button type="button" class="btn btn-secondary btn-sm" id="pnBtnNew">+ Bài mới</button>
        </div>
      </div>

      <!-- STEP 1 -->
      <div class="wizard-pane active" id="pnStep1">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Nhập đề gốc hoặc ý tưởng (Văn bản / .docx / Ảnh / PDF)</h2>
            <span class="panel-meta">DÙNG CHUNG API KEY</span>
          </div>
          <div class="panel-body form-stack" id="pnDropzone">
            <div class="media-bar" id="pnMediaBar" hidden></div>
            <textarea id="pnRawInput" rows="4" placeholder="Dán đề bài thô, ý tưởng bài toán vào đây — hoặc đính kèm tệp (.docx, ảnh chụp đề, PDF)..."></textarea>
            <div class="row-between">
              <div class="inline-actions">
                <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                  📎 Đính kèm (.docx / Ảnh / PDF)
                  <input type="file" id="pnFileInput" accept=".docx,.txt,.md,.pdf,.png,.jpg,.jpeg,.webp" hidden />
                </label>
                <input type="text" id="pnExtraNotes" style="width:260px;" placeholder="Ghi chú thêm cho AI (tùy chọn)..." />
              </div>
              <div class="inline-actions">
                <button type="button" class="btn btn-secondary btn-sm" id="pnBtnClear1">Xóa</button>
                <button type="button" class="btn btn-primary" id="pnBtnNormalize">⚡ Chuẩn hóa đề bằng AI</button>
              </div>
            </div>
            <div class="alert" id="pnAlert1" hidden></div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Nội dung đề đã chuẩn hóa (VNOJ Format)</h2>
            <span class="panel-meta">4 MỤC SAO CHÉP TRỰC TIẾP</span>
          </div>
          <div class="panel-body form-stack">
            <div class="form-grid-3">
              <div class="field">
                <div class="field-head">
                  <label for="pnCode">1. Mã bài (<code>thptdd_...</code>)</label>
                  <button type="button" class="btn btn-secondary btn-sm" data-copy="pnCode">📋 Chép</button>
                </div>
                <input type="text" id="pnCode" class="mono" placeholder="thptdd_tenbai" />
              </div>
              <div class="field">
                <div class="field-head">
                  <label for="pnTitle">2. Tên bài toán</label>
                  <button type="button" class="btn btn-secondary btn-sm" data-copy="pnTitle">📋 Chép</button>
                </div>
                <input type="text" id="pnTitle" placeholder="Ví dụ: Tính chu vi tam giác" />
              </div>
              <div class="field">
                <div class="field-head">
                  <label for="pnCategories">3. Dạng bài tập (<code>|</code>)</label>
                  <button type="button" class="btn btn-secondary btn-sm" data-copy="pnCategories">📋 Chép</button>
                </div>
                <input type="text" id="pnCategories" placeholder="Cơ bản | Hình học" />
              </div>
            </div>

            <!-- Input/Output Format & Test File Naming Check -->
            <div style="padding:12px;border:1px solid var(--border);border-radius:4px;background:var(--surface-subtle);" class="form-stack">
              <div class="row-between">
                <strong style="font-size:13px;">📂 Kiểm tra định dạng nộp bài (Input / Output) &amp; Tên bộ Test</strong>
                <button type="button" class="btn btn-secondary btn-sm" id="pnBtnDetectIO">🔍 Tự nhận diện từ đề bài</button>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;">
                <div class="field">
                  <label for="pnIoMode">Cấu trúc nộp bài</label>
                  <select id="pnIoMode">
                    <option value="stdio">Chuẩn VNOJ (stdin / stdout)</option>
                    <option value="file">Nộp tệp Themis (.INP / .OUT)</option>
                  </select>
                </div>
                <div class="field">
                  <label for="pnIoFolder">Thư mục bài (Themis)</label>
                  <input type="text" id="pnIoFolder" class="mono" placeholder="TENBAI" />
                </div>
                <div class="field">
                  <label for="pnIoInp">Tên tệp Input</label>
                  <input type="text" id="pnIoInp" class="mono" placeholder="TENBAI.INP" />
                </div>
                <div class="field">
                  <label for="pnIoOut">Tên tệp Output</label>
                  <input type="text" id="pnIoOut" class="mono" placeholder="TENBAI.OUT" />
                </div>
              </div>
              <div class="alert" id="pnIoAlert" hidden style="margin:0;"></div>
            </div>

            <div class="field">
              <div class="field-head">
                <label for="pnContent">4. Nội dung bài toán (Markdown + LaTeX <code>~...~</code>)</label>
                <div class="inline-actions">
                  <div class="mode-group" id="pnModeGroup">
                    <button type="button" class="mode-btn active" data-cmode="split">Song song</button>
                    <button type="button" class="mode-btn" data-cmode="edit">Soạn thảo</button>
                    <button type="button" class="mode-btn" data-cmode="preview">Xem trước</button>
                  </div>
                  <button type="button" class="btn btn-secondary btn-sm" data-copy="pnContent">📋 Chép nội dung</button>
                </div>
              </div>
              <div class="editor-workspace mode-split" id="pnWorkspace">
                <textarea id="pnContent" class="latex-textarea mono" rows="16" placeholder="Nội dung đề chuẩn VNOJ..."></textarea>
                <div id="pnPreview" class="vnoj-preview-pane"></div>
              </div>
            </div>

            <div class="alert alert-warn" id="pnDupAlert" hidden></div>

            <details class="details-box">
              <summary>▶ Lời giải tham chiếu (Python 3 chạy tạo Output Test &amp; C++17 lưu trữ)</summary>
              <div class="details-inner form-grid-2">
                <div class="field">
                  <div class="field-head">
                    <label for="pnSolPy">Code Python 3</label>
                    <button type="button" class="btn btn-secondary btn-sm" data-copy="pnSolPy">📋 Chép</button>
                  </div>
                  <textarea id="pnSolPy" class="mono" rows="8"></textarea>
                </div>
                <div class="field">
                  <div class="field-head">
                    <label for="pnSolCpp">Code C++17</label>
                    <button type="button" class="btn btn-secondary btn-sm" data-copy="pnSolCpp">📋 Chép</button>
                  </div>
                  <textarea id="pnSolCpp" class="mono" rows="8"></textarea>
                </div>
              </div>
            </details>

            <details class="details-box">
              <summary>💡 Gợi ý từng mức (Progressive Hints) &amp; Lời giải theo từng Subtask (giáo án chữa bài)</summary>
              <div class="details-inner form-stack">
                <div class="row-between">
                  <span class="hint">Tạo nhanh gợi ý 3 mức độ và chiến lược giải từng Subtask cho học sinh.</span>
                  <button type="button" class="btn btn-amber btn-sm" id="pnBtnGenHints">⚡ AI sinh Gợi ý &amp; Lời giải Subtask</button>
                </div>
                <textarea id="pnHintsText" rows="6" placeholder="Gợi ý mức 1 (tư duy), mức 2 (cấu trúc dữ liệu), mức 3 (tối ưu từng Subtask)..."></textarea>
              </div>
            </details>

            <div class="row-between">
              <div class="inline-actions">
                <button type="button" class="btn btn-secondary btn-sm" id="pnBtnSave">💾 Lưu vào Kho</button>
                <div class="dropdown">
                  <button type="button" class="btn btn-secondary btn-sm" id="pnBtnExportDrop">⬇ Xuất đề ▾</button>
                  <div class="dropdown-menu" id="pnExportMenu">
                    <button type="button" data-pexp="md">Tải Markdown (.md)</button>
                    <button type="button" data-pexp="docx-exam">Xuất Word (.docx) — Chỉ đề</button>
                    <button type="button" data-pexp="docx-full">Xuất Word (.docx) — Đề + Lời giải</button>
                    <button type="button" data-pexp="pdf-exam">In / Xuất PDF — Chỉ đề</button>
                  </div>
                </div>
              </div>
              <button type="button" class="btn btn-emerald" id="pnBtnGoStep2">Tiếp tục Bước 2: Tạo Test Case ▶</button>
            </div>
          </div>
        </div>
      </div>

      <!-- STEP 2 -->
      <div class="wizard-pane" id="pnStep2">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Bảng mô tả các Test Case</h2>
            <span class="panel-meta" id="pnTestTotal">TỔNG: 0 TEST</span>
          </div>
          <div class="panel-body form-stack">
            <div class="row-between">
              <span class="hint">Giáo viên có thể thêm, xóa hoặc chỉnh số lượng từng nhóm test (mặc định ~10 test).</span>
              <div class="inline-actions">
                <button type="button" class="btn btn-secondary btn-sm" id="pnBtnProposePlan">⚡ AI gợi ý lại (~10 test)</button>
                <button type="button" class="btn btn-amber btn-sm" id="pnBtnAddRow">+ Thêm dòng test</button>
              </div>
            </div>
            <div class="alert" id="pnAlert2" hidden></div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="width:140px;">Subtask / Nhóm</th>
                    <th style="width:80px;">Điểm</th>
                    <th style="width:155px;">Loại test</th>
                    <th>Mô tả điều kiện &amp; giới hạn</th>
                    <th style="width:90px;">Số lượng</th>
                    <th style="width:52px;">Xóa</th>
                  </tr>
                </thead>
                <tbody id="pnPlanTbody"></tbody>
              </table>
            </div>
            <div class="row-between">
              <button type="button" class="btn btn-secondary" data-goto="1">◀ Quay lại Bước 1</button>
              <button type="button" class="btn btn-emerald" id="pnBtnGoStep3">Tiếp tục Bước 3: Xuất Test (.zip) ▶</button>
            </div>
          </div>
        </div>
      </div>

      <!-- STEP 3 -->
      <div class="wizard-pane" id="pnStep3">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Sinh &amp; Xuất bộ Test Case (.zip)</h2>
            <span class="panel-meta">THEMIS &amp; VNOJ</span>
          </div>
          <div class="panel-body form-stack">
            <div class="row-between">
              <span class="hint">Chạy Python ngay trên trình duyệt (Pyodide WebAssembly) để tạo Input/Output và đóng gói .zip.</span>
              <div class="inline-actions">
                <button type="button" class="btn btn-secondary btn-sm" id="pnBtnAiScript">⚡ AI viết lại script sinh</button>
                <button type="button" class="btn btn-primary" id="pnBtnRunGen">▶ Chạy sinh bộ Test</button>
              </div>
            </div>
            <div class="alert" id="pnAlert3" hidden></div>

            <div id="pnBundleWrap" class="form-stack" hidden>
              <div class="export-grid">
                <div class="export-card">
                  <div>
                    <div class="export-card-title">📦 Chuẩn Themis (.zip)</div>
                    <div class="hint" id="pnThemisHint">Cấu trúc <code>TENBAI/Test01/TENBAI.INP &amp; .OUT</code></div>
                  </div>
                  <button type="button" class="btn btn-primary" id="pnBtnDlThemis">⬇ Tải gói Themis (.zip)</button>
                </div>
                <div class="export-card">
                  <div>
                    <div class="export-card-title">🌐 Chuẩn VNOJ (.zip)</div>
                    <div class="hint" id="pnVnojHint">Kèm <code>init.yml</code>, <code>statement.md</code> và <code>.in/.out</code></div>
                  </div>
                  <button type="button" class="btn btn-emerald" id="pnBtnDlVnoj">⬇ Tải gói VNOJ (.zip)</button>
                </div>
              </div>

              <!-- Test Suite Verification Panel -->
              <div class="panel" style="margin-bottom:0;border-color:var(--cobalt);">
                <div class="panel-header">
                  <h3 class="panel-title">🧪 Kiểm tra bộ Test với Code giải (Chấm thử trực tiếp)</h3>
                  <div class="mode-group" id="pnVerifyModeGroup">
                    <button type="button" class="mode-btn active" data-vmode="system">🤖 Code tự động của hệ thống</button>
                    <button type="button" class="mode-btn" data-vmode="teacher">👨‍🏫 Code giải chuẩn của GV</button>
                  </div>
                </div>
                <div class="panel-body form-stack">
                  <div class="row-between">
                    <span class="hint" id="pnVerifyModeHint">Chạy đối chiếu tất cả bộ test với lời giải Python 3 của hệ thống (hoặc cho AI sinh lời giải độc lập để kiểm chứng chéo).</span>
                    <div class="inline-actions">
                      <button type="button" class="btn btn-amber btn-sm" id="pnBtnAiAltSol">⚡ AI viết code kiểm chứng độc lập</button>
                      <label class="btn btn-secondary btn-sm" id="pnLblUploadSol" style="cursor:pointer;" hidden>
                        📎 Nạp tệp .py
                        <input type="file" id="pnVerifyFileInput" accept=".py,.txt" hidden />
                      </label>
                    </div>
                  </div>
                  <textarea id="pnVerifyCode" class="mono" rows="7" placeholder="Dán code giải chuẩn Python 3 vào đây (hỗ trợ stdin/stdout hoặc file .INP/.OUT)..."></textarea>
                  <div class="row-between">
                    <button type="button" class="btn btn-secondary btn-sm" id="pnBtnApplyVerifyOutputs" hidden>↻ Cập nhật Output bộ Test theo Code này (.zip)</button>
                    <button type="button" class="btn btn-emerald" id="pnBtnRunVerify" style="margin-left:auto;">▶ Chạy kiểm tra tất cả Test</button>
                  </div>
                  <div class="alert" id="pnVerifyAlert" hidden></div>
                </div>
              </div>

              <div class="table-wrap max-h-340">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th style="width:70px;">Test</th>
                      <th style="width:120px;">Nhóm</th>
                      <th>Mô tả</th>
                      <th style="width:100px;">Dung lượng</th>
                      <th style="width:85px;">Thời gian</th>
                      <th style="width:92px;">Kiểm tra</th>
                      <th style="width:68px;">Xem</th>
                    </tr>
                  </thead>
                  <tbody id="pnCasesTbody"></tbody>
                </table>
              </div>

              <details class="details-box">
                <summary>▶ Xem cấu hình VNOJ (<code>init.yml</code>)</summary>
                <div class="details-inner">
                  <pre class="clean-pre" id="pnInitYmlPre"></pre>
                </div>
              </details>
            </div>

            <details class="details-box">
              <summary>▶ Xem / Chỉnh sửa Script Python sinh Input (<code>generator.py</code>)</summary>
              <div class="details-inner form-stack">
                <div class="field-head">
                  <span class="hint">Hàm <code>generate_input(case_type, params, index_in_row, rng) -&gt; str</code></span>
                  <button type="button" class="btn btn-secondary btn-sm" data-copy="pnGenScript">📋 Chép script</button>
                </div>
                <textarea id="pnGenScript" class="mono" rows="10"></textarea>
              </div>
            </details>

            <details class="details-box">
              <summary>🛡️ Validator kiểm tra ràng buộc dữ liệu Input (<code>validator.py</code>)</summary>
              <div class="details-inner form-stack">
                <div class="row-between">
                  <span class="hint">Hàm <code>validate_input(inp_text: str) -&gt; tuple[bool, str]</code> kiểm tra 100% test sinh ra đúng giới hạn đề.</span>
                  <div class="inline-actions">
                    <button type="button" class="btn btn-amber btn-sm" id="pnBtnAiValidator">⚡ AI viết Validator</button>
                    <button type="button" class="btn btn-primary btn-sm" id="pnBtnRunValidator">🛡️ Kiểm tra ràng buộc tất cả Test</button>
                  </div>
                </div>
                <textarea id="pnValidatorScript" class="mono" rows="7" placeholder="def validate_input(inp_text: str):&#10;    # Kiểm tra định dạng và giới hạn dữ liệu&#10;    return True, 'OK'"></textarea>
                <div class="alert" id="pnValAlert" hidden></div>
              </div>
            </details>

            <div class="row-between">
              <button type="button" class="btn btn-secondary" data-goto="2">◀ Quay lại Bước 2</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Element refs
    const elCode = container.querySelector('#pnCode');
    const elTitle = container.querySelector('#pnTitle');
    const elCats = container.querySelector('#pnCategories');
    const elContent = container.querySelector('#pnContent');
    const elPreview = container.querySelector('#pnPreview');
    const elSolPy = container.querySelector('#pnSolPy');
    const elSolCpp = container.querySelector('#pnSolCpp');
    const elGenScript = container.querySelector('#pnGenScript');
    const elHintsText = container.querySelector('#pnHintsText');
    const elValScript = container.querySelector('#pnValidatorScript');
    const elValAlert = container.querySelector('#pnValAlert');
    const elDupAlert = container.querySelector('#pnDupAlert');
    const elIoMode = container.querySelector('#pnIoMode');
    const elIoFolder = container.querySelector('#pnIoFolder');
    const elIoInp = container.querySelector('#pnIoInp');
    const elIoOut = container.querySelector('#pnIoOut');
    const elIoAlert = container.querySelector('#pnIoAlert');
    const elAlert1 = container.querySelector('#pnAlert1');
    const elAlert2 = container.querySelector('#pnAlert2');
    const elAlert3 = container.querySelector('#pnAlert3');

    const applyDetectedIO = (showBanner = true) => {
      const combined = `${container.querySelector('#pnRawInput').value || ''}\n${elContent.value || ''}`;
      const det = detectIOFromProblemText(combined, elCode.value || state.problem.code || 'thptdd_bai1');
      state.problem.ioConfig = {
        ioMode: det.ioMode,
        folderName: det.folderName,
        inputFile: det.inputFile,
        outputFile: det.outputFile
      };
      elIoMode.value = det.ioMode;
      elIoFolder.value = det.folderName;
      elIoInp.value = det.inputFile;
      elIoOut.value = det.outputFile;
      if (showBanner) {
        setAlert(elIoAlert, det.summary, det.hasMismatch ? 'warn' : 'info');
      }
      return det;
    };

    const checkDuplicateInVault = async () => {
      try {
        const all = await getAllProblems();
        const curCode = normalizeVnojCode(elCode.value || '').toLowerCase();
        const curTitle = (elTitle.value || '').trim().toLowerCase();
        const dup = all.find(
          (p) =>
            p.id !== state.problem.id &&
            ((curCode && curCode !== 'thptdd_' && (p.code || '').toLowerCase() === curCode) ||
              (curTitle.length >= 6 && (p.title || '').trim().toLowerCase() === curTitle))
        );
        if (dup) {
          setAlert(
            elDupAlert,
            `⚠️ Phát hiện bài tập tương tự đã có trong Kho: "${dup.code} — ${dup.title}". Hãy kiểm tra tránh lưu trùng!`,
            'warn'
          );
        } else {
          setAlert(elDupAlert, '');
        }
      } catch (_) {}
    };

    const syncProblemToUI = () => {
      elCode.value = state.problem.code || 'thptdd_';
      elTitle.value = state.problem.title || '';
      elCats.value = state.problem.categories || '';
      elContent.value = state.problem.content || '';
      elSolPy.value = state.problem.solutionCodePy || '';
      elSolCpp.value = state.problem.solutionCodeCpp || '';
      elGenScript.value = state.problem.generatorScript || '';
      elHintsText.value = state.problem.hintsMarkdown || '';
      elValScript.value = state.problem.validatorScript || '';
      if (state.problem.ioConfig) {
        elIoMode.value = state.problem.ioConfig.ioMode || 'stdio';
        elIoFolder.value = state.problem.ioConfig.folderName || toThemisCode(state.problem.code);
        elIoInp.value = state.problem.ioConfig.inputFile || `${toThemisCode(state.problem.code)}.INP`;
        elIoOut.value = state.problem.ioConfig.outputFile || `${toThemisCode(state.problem.code)}.OUT`;
      } else {
        applyDetectedIO(false);
      }
      renderPreview();
      renderTestPlan();
      checkDuplicateInVault();
    };

    const syncUIToProblem = () => {
      state.problem.code = normalizeVnojCode(elCode.value || 'thptdd_');
      state.problem.title = elTitle.value.trim();
      state.problem.categories = elCats.value.trim();
      state.problem.content = elContent.value;
      state.problem.solutionCodePy = elSolPy.value;
      state.problem.solutionCodeCpp = elSolCpp.value;
      state.problem.generatorScript = elGenScript.value;
      state.problem.hintsMarkdown = elHintsText.value;
      state.problem.validatorScript = elValScript.value;
      const fallbackBase = toThemisCode(state.problem.code);
      state.problem.ioConfig = {
        ioMode: elIoMode.value || 'stdio',
        folderName: (elIoFolder.value.trim() || fallbackBase).toUpperCase(),
        inputFile: elIoInp.value.trim() || `${fallbackBase}.INP`,
        outputFile: elIoOut.value.trim() || `${fallbackBase}.OUT`
      };
    };

    const renderPreview = () => {
      elPreview.innerHTML = markdownToSafeHtml(elContent.value) || '<span class="hint">Xem trước đề bài...</span>';
      renderMathAndCode(elPreview);
    };

    const goStep = (s) => {
      state.step = s;
      container.querySelectorAll('#pnStepper .step-btn').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.step) === s);
      });
      container.querySelectorAll('.wizard-pane').forEach((p, idx) => {
        p.classList.toggle('active', idx + 1 === s);
      });
    };

    const renderMediaBar = () => {
      const bar = container.querySelector('#pnMediaBar');
      if (!state.mediaAttachment) {
        bar.hidden = true;
        bar.innerHTML = '';
        return;
      }
      bar.hidden = false;
      bar.innerHTML = `
        <span class="media-chip">
          📎 ${escapeHtml(state.mediaAttachment.filename)}
          <button type="button" id="pnRemoveMedia" title="Gỡ tệp">✕</button>
        </span>`;
      bar.querySelector('#pnRemoveMedia').addEventListener('click', () => {
        state.mediaAttachment = null;
        renderMediaBar();
      });
    };

    const renderTestPlan = () => {
      const tbody = container.querySelector('#pnPlanTbody');
      const plan = state.problem.testPlan || [];
      const total = plan.reduce((s, r) => s + (Number(r.count) || 0), 0);
      container.querySelector('#pnTestTotal').textContent = `TỔNG: ${total} TEST`;
      if (!plan.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="hint" style="text-align:center;">Chưa có test case. Bấm "AI gợi ý lại" hoặc "+ Thêm dòng test".</td></tr>';
        return;
      }
      tbody.innerHTML = plan
        .map(
          (row, idx) => `
        <tr data-row="${idx}">
          <td><input type="text" data-field="group" value="${escapeHtml(row.group)}" /></td>
          <td><input type="number" data-field="points" value="${Number(row.points) || 0}" min="0" max="100" /></td>
          <td>
            <select data-field="type">
              ${['sample', 'edge_min', 'edge_special', 'random', 'anti_greedy', 'max_constraint']
                .map((t) => `<option value="${t}" ${row.type === t ? 'selected' : ''}>${t}</option>`)
                .join('')}
            </select>
          </td>
          <td><input type="text" data-field="description" value="${escapeHtml(row.description)}" /></td>
          <td><input type="number" data-field="count" value="${Number(row.count) || 1}" min="1" max="50" /></td>
          <td><button type="button" class="btn btn-danger btn-sm" data-del-row="${idx}">✕</button></td>
        </tr>`
        )
        .join('');

      tbody.querySelectorAll('input, select').forEach((inp) => {
        inp.addEventListener('change', () => {
          const rIdx = Number(inp.closest('tr').dataset.row);
          const f = inp.dataset.field;
          state.problem.testPlan[rIdx][f] = f === 'points' || f === 'count' ? Number(inp.value) || 0 : inp.value;
          if (f === 'description') state.problem.testPlan[rIdx].params = inp.value;
          const t = state.problem.testPlan.reduce((s, r) => s + (Number(r.count) || 0), 0);
          container.querySelector('#pnTestTotal').textContent = `TỔNG: ${t} TEST`;
        });
      });

      tbody.querySelectorAll('[data-del-row]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.problem.testPlan.splice(Number(btn.dataset.delRow), 1);
          renderTestPlan();
        });
      });
    };

    // Event bindings
    elContent.addEventListener('input', renderPreview);
    elCode.addEventListener('change', checkDuplicateInVault);
    elTitle.addEventListener('change', checkDuplicateInVault);
    container.querySelector('#pnBtnDetectIO').addEventListener('click', () => {
      applyDetectedIO(true);
    });

    container.querySelector('#pnBtnGenHints').addEventListener('click', async () => {
      syncUIToProblem();
      if (!state.problem.content.trim()) return showToast('Cần có nội dung đề bài trước.');
      elHintsText.value = 'AI đang tạo Gợi ý 3 mức độ & chiến lược giải từng Subtask...';
      try {
        const md = await callAI({
          systemPrompt:
            'Bạn là giáo viên bồi dưỡng HSG Tin học. Hãy viết ngắn gọn bằng tiếng Việt: (1) Gợi ý mức 1 (tư duy ban đầu), (2) Gợi ý mức 2 (thuật toán/cấu trúc dữ liệu), (3) Phân tích cách giải và độ phức tạp cho từng Subtask.',
          userPrompt: `Bài: ${state.problem.title}\n\n${state.problem.content}`,
          expectJson: false,
          temperature: 0.25,
          maxOutputTokens: 2048
        });
        elHintsText.value = md.trim();
        state.problem.hintsMarkdown = md.trim();
        showToast('Đã tạo Gợi ý từng mức & Lời giải Subtask!');
      } catch (err) {
        elHintsText.value = '';
        showToast(err.message);
      }
    });

    container.querySelector('#pnBtnAiValidator').addEventListener('click', async () => {
      syncUIToProblem();
      if (!state.problem.content.trim()) return setAlert(elValAlert, 'Cần có nội dung đề bài trước.', 'warn');
      setAlert(elValAlert, 'AI đang viết script Python Validator kiểm tra giới hạn Input...', 'info');
      try {
        const raw = await callAI({
          systemPrompt:
            'Viết 1 script Python 3 định nghĩa đúng hàm def validate_input(inp_text: str) -> tuple[bool, str]: kiểm tra toàn bộ định dạng và giới hạn dữ liệu của mục ## Input. Trả về (True, "OK") nếu hợp lệ, hoặc (False, "Lý do lỗi"). Chỉ trả về 1 khối ```python ... ```.',
          userPrompt: `Bài: ${state.problem.title}\n\n${state.problem.content}`,
          expectJson: false,
          temperature: 0.2,
          maxOutputTokens: 3072
        });
        const code = normalizePythonSource(extractCodeFromText(raw));
        if (!code.includes('def validate_input')) throw new Error('Validator thiếu hàm validate_input.');
        elValScript.value = code;
        state.problem.validatorScript = code;
        setAlert(elValAlert, 'Đã sinh Validator! Bấm "Kiểm tra ràng buộc tất cả Test" để chạy.', 'success');
      } catch (err) {
        setAlert(elValAlert, err.message, 'error');
      }
    });

    container.querySelector('#pnBtnRunValidator').addEventListener('click', async () => {
      if (!state.bundle) return setAlert(elValAlert, 'Cần chạy sinh bộ Test trước khi chạy Validator.', 'warn');
      try {
        const res = await validateCasesInBrowser({
          validatorScript: elValScript.value,
          cases: state.bundle.cases,
          onStatus: (m) => setAlert(elValAlert, m, 'info')
        });
        const bad = res.results.filter((r) => !r.valid);
        if (!bad.length) {
          setAlert(elValAlert, `✅ 100% bộ test (${res.validCount}/${res.totalCount}) đạt chuẩn ràng buộc dữ liệu đề bài!`, 'success');
        } else {
          setAlert(
            elValAlert,
            `⚠️ Có ${bad.length}/${res.totalCount} test vi phạm ràng buộc: ` +
              bad.map((b) => `#${b.index} (${b.message})`).join('; '),
            'warn'
          );
        }
      } catch (err) {
        setAlert(elValAlert, err.message, 'error');
      }
    });
    container.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = container.querySelector(`#${btn.dataset.copy}`);
        if (target) copyToClipboard(target.value);
      });
    });

    container.querySelector('#pnModeGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cmode]');
      if (!btn) return;
      container.querySelectorAll('#pnModeGroup .mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const ws = container.querySelector('#pnWorkspace');
      ws.className = `editor-workspace mode-${btn.dataset.cmode}`;
    });

    container.querySelector('#pnStepper').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-step]');
      if (btn) {
        syncUIToProblem();
        goStep(Number(btn.dataset.step));
      }
    });
    container.querySelectorAll('[data-goto]').forEach((b) =>
      b.addEventListener('click', () => {
        syncUIToProblem();
        goStep(Number(b.dataset.goto));
      })
    );

    // File upload
    container.querySelector('#pnFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = await parseDocumentFile(file);
        if (parsed.kind === 'text') {
          const rawEl = container.querySelector('#pnRawInput');
          rawEl.value = rawEl.value ? `${rawEl.value}\n\n${parsed.extractedText}` : parsed.extractedText;
          showToast(`Đã đọc văn bản từ ${parsed.filename}`);
        } else {
          state.mediaAttachment = parsed;
          renderMediaBar();
          showToast(`Đã đính kèm ${parsed.filename}`);
        }
      } catch (err) {
        setAlert(elAlert1, err.message, 'error');
      } finally {
        e.target.value = '';
      }
    });

    container.querySelector('#pnBtnClear1').addEventListener('click', () => {
      container.querySelector('#pnRawInput').value = '';
      container.querySelector('#pnExtraNotes').value = '';
      state.mediaAttachment = null;
      renderMediaBar();
      setAlert(elAlert1, '');
    });

    container.querySelector('#pnBtnDemo').addEventListener('click', () => {
      state.problem = structuredClone(DEMO_PROBLEM);
      state.bundle = null;
      container.querySelector('#pnBundleWrap').hidden = true;
      syncProblemToUI();
      showToast('Đã nạp bài mẫu Tính chu vi tam giác!');
    });

    container.querySelector('#pnBtnNew').addEventListener('click', () => {
      state.problem = {
        id: uid('prob'),
        code: 'thptdd_',
        title: '',
        categories: '',
        content: '',
        solutionCodePy: '',
        solutionCodeCpp: '',
        testPlan: [],
        generatorScript: ''
      };
      state.mediaAttachment = null;
      state.bundle = null;
      container.querySelector('#pnBundleWrap').hidden = true;
      renderMediaBar();
      syncProblemToUI();
      goStep(1);
    });

    // AI Normalize
    container.querySelector('#pnBtnNormalize').addEventListener('click', async () => {
      const rawInput = container.querySelector('#pnRawInput').value.trim();
      const extraNotes = container.querySelector('#pnExtraNotes').value.trim();
      if (!rawInput && !state.mediaAttachment) {
        return setAlert(elAlert1, 'Vui lòng nhập đề bài hoặc đính kèm tệp (.docx / ảnh / PDF).', 'warn');
      }
      setAlert(elAlert1, 'AI đang chuẩn hóa đề bài theo chuẩn VNOJ...', 'info');
      try {
        const systemPrompt = getPrompt('normalize_problem');

        const res = await callAI({
          systemPrompt,
          userPrompt: `Nguồn đề bài / Ý tưởng:\n${rawInput || '(Đọc từ tệp đính kèm)'}${extraNotes ? `\nGhi chú: ${extraNotes}` : ''}`,
          mediaAttachment: state.mediaAttachment,
          expectJson: true,
          responseSchema: SCHEMA_NORMALIZE_PROBLEM,
          temperature: 0.25,
          thinkingBudget: 512,
          maxOutputTokens: 8192
        });

        let cleanContent = String(res.content || '').replace(/\r\n/g, '\n').trim();
        if (!cleanContent.includes('\n') && cleanContent.includes('\\n')) {
          cleanContent = cleanContent.replace(/\\n(?!(?:eq\b|e\b|otin\b|abla\b|u\b|ewline\b|eg\b))/g, '\n');
        }

        state.problem = {
          ...state.problem,
          code: normalizeVnojCode(res.code || 'thptdd_bai1'),
          title: String(res.title || 'Bài toán mới').trim(),
          categories: Array.isArray(res.categories) ? res.categories.join(' | ') : String(res.categories || 'Cơ bản').trim(),
          content: cleanContent,
          solutionCodePy: normalizePythonSource(res.solutionCodePy || ''),
          solutionCodeCpp: normalizePythonSource(res.solutionCodeCpp || '')
        };
        syncProblemToUI();
        setAlert(elAlert1, 'Đã chuẩn hóa đề bài thành công!', 'success');
      } catch (err) {
        setAlert(elAlert1, err.message, 'error');
      }
    });

    // Save & Exports
    container.querySelector('#pnBtnSave').addEventListener('click', async () => {
      syncUIToProblem();
      await saveProblem(state.problem);
      showToast('Đã lưu bài tập vào Kho lưu trữ!');
    });

    container.querySelector('#pnBtnExportDrop').addEventListener('click', (e) => {
      e.stopPropagation();
      container.querySelector('#pnExportMenu').classList.toggle('open');
    });

    container.querySelector('#pnExportMenu').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-pexp]');
      if (!btn) return;
      syncUIToProblem();
      const mode = btn.dataset.pexp;
      if (mode === 'md') {
        const header = `# ${state.problem.title || 'Bài toán'}\n- Mã bài: \`${state.problem.code}\`\n- Dạng bài: ${state.problem.categories}\n\n`;
        downloadText(header + (state.problem.content || '') + '\n', `${slugifyFilename(state.problem.code)}.md`, 'text/markdown;charset=utf-8');
        showToast('Đã tải tệp Markdown (.md)');
      } else if (mode === 'pdf-exam') {
        const printRoot = document.getElementById('printRoot');
        const cfg = getConfig();
        printRoot.innerHTML = `
          <div>
            <div style="text-align:center;font-weight:700;">${escapeHtml(cfg.defaultSchool || 'BÀI TẬP TIN HỌC')}</div>
            <h2 style="text-align:center;margin:6px 0;">${escapeHtml(state.problem.title || 'Bài toán')}</h2>
            <div style="text-align:center;font-size:10.5pt;color:#475569;margin-bottom:14px;">Mã bài: <code>${escapeHtml(state.problem.code)}</code></div>
            <div>${markdownToSafeHtml(state.problem.content || '')}</div>
          </div>`;
        renderMathAndCode(printRoot);
        setTimeout(() => window.print(), 180);
      } else if (mode === 'docx-exam' || mode === 'docx-full') {
        if (!window.docx) return showToast('Thư viện Word chưa sẵn sàng.');
        const includeSol = mode === 'docx-full';
        const cfg = getConfig();
        const { Document, Packer, Paragraph, TextRun, AlignmentType, PageBreak } = window.docx;
        const FONT = 'Times New Roman';
        const MONO = 'Consolas';
        const children = [
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: (cfg.defaultSchool || 'BÀI TẬP TIN HỌC').toUpperCase(), font: FONT, size: 22, bold: true })] }),
          new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 40 }, children: [new TextRun({ text: (state.problem.title || 'BÀI TOÁN').toUpperCase(), font: FONT, size: 30, bold: true })] }),
          new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 180 }, children: [new TextRun({ text: `Mã bài: ${state.problem.code} | Dạng: ${state.problem.categories}`, font: FONT, size: 21, italics: true })] })
        ];
        let inFence = false;
        for (const rawLine of String(state.problem.content || '').split('\n')) {
          if (rawLine.trim().startsWith('```')) { inFence = !inFence; continue; }
          if (inFence) {
            children.push(new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: rawLine || ' ', font: MONO, size: 20 })] }));
            continue;
          }
          if (/^##+\s+/.test(rawLine)) {
            children.push(new Paragraph({ spacing: { before: 160, after: 60 }, children: [new TextRun({ text: latexToReadableText(rawLine.replace(/^##+\s+/, '')), font: FONT, size: 25, bold: true })] }));
            continue;
          }
          if (!rawLine.trim()) continue;
          children.push(new Paragraph({ spacing: { after: 80, line: 276 }, children: [new TextRun({ text: latexToReadableText(rawLine).replace(/^[-*]\s+/, '• '), font: FONT, size: 24 })] }));
        }
        const solCode = state.problem.solutionCodeCpp || state.problem.solutionCodePy || '';
        if (includeSol && solCode) {
          children.push(new Paragraph({ children: [new PageBreak()] }), new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: 'LỜI GIẢI THAM CHIẾU', font: FONT, size: 26, bold: true })] }));
          solCode.split('\n').forEach((l) => children.push(new Paragraph({ spacing: { after: 12 }, children: [new TextRun({ text: l || ' ', font: MONO, size: 18 })] })));
        }
        const doc = new Document({ sections: [{ properties: {}, children }] });
        const fn = `${slugifyFilename(state.problem.code)}${includeSol ? '_KemLoiGiai' : ''}.docx`;
        downloadBlob(await Packer.toBlob(doc), fn);
        showToast(`Đã xuất Word: ${fn}`);
      }
    });

    // Step 2
    const proposeTestPlan = async () => {
      syncUIToProblem();
      setAlert(elAlert2, 'AI đang lập bảng mô tả ~10 test case...', 'info');
      try {
        const res = await callAI({
          systemPrompt: getPrompt('propose_test_plan'),
          userPrompt: `Bài: ${state.problem.code} — ${state.problem.title}\n\n${state.problem.content}`,
          expectJson: true,
          responseSchema: SCHEMA_TEST_PLAN,
          temperature: 0.25,
          maxOutputTokens: 3072
        });
        state.problem.testPlan = (res.testPlan || []).map((r) => ({
          group: String(r.group || 'Subtask 1').trim(),
          points: Number(r.points) || 0,
          type: String(r.type || 'random').trim(),
          count: Math.max(1, Math.min(50, Number(r.count) || 1)),
          params: String(r.description || '').trim(),
          description: String(r.description || '').trim()
        }));
        renderTestPlan();
        setAlert(elAlert2, 'Đã lập xong bảng mô tả test case!', 'success');
      } catch (err) {
        setAlert(elAlert2, err.message, 'error');
      }
    };

    container.querySelector('#pnBtnGoStep2').addEventListener('click', async () => {
      syncUIToProblem();
      if (!state.problem.content.trim()) return setAlert(elAlert1, 'Cần có nội dung đề bài trước khi sang Bước 2.', 'warn');
      goStep(2);
      if (!state.problem.testPlan.length) await proposeTestPlan();
    });

    container.querySelector('#pnBtnProposePlan').addEventListener('click', proposeTestPlan);
    container.querySelector('#pnBtnAddRow').addEventListener('click', () => {
      state.problem.testPlan.push({ group: 'Subtask 1', points: 20, type: 'random', count: 2, description: 'Test ngẫu nhiên', params: 'random' });
      renderTestPlan();
    });

    // Step 3
    const writeGenScript = async () => {
      syncUIToProblem();
      setAlert(elAlert3, 'AI đang viết script Python sinh Input...', 'info');
      try {
        const raw = await callAI({
          systemPrompt: getPrompt('generate_test_script'),
          userPrompt: `Bài: ${state.problem.code}\nĐề:\n${state.problem.content}\n\nBảng Test:\n${JSON.stringify(state.problem.testPlan, null, 2)}`,
          expectJson: false,
          temperature: 0.2,
          thinkingBudget: 512,
          maxOutputTokens: 6144
        });
        const code = normalizePythonSource(extractCodeFromText(raw));
        if (!code.includes('def generate_input')) throw new Error('Script thiếu hàm generate_input.');
        state.problem.generatorScript = code;
        elGenScript.value = code;
        setAlert(elAlert3, 'Đã sinh script Python thành công!', 'success');
      } catch (err) {
        setAlert(elAlert3, err.message, 'error');
      }
    };

    container.querySelector('#pnBtnGoStep3').addEventListener('click', async () => {
      syncUIToProblem();
      goStep(3);
      if (!elGenScript.value.trim()) await writeGenScript();
    });

    container.querySelector('#pnBtnAiScript').addEventListener('click', writeGenScript);

    let verifyMode = 'system';
    let lastVerifyMap = new Map();
    const elVerifyCode = container.querySelector('#pnVerifyCode');
    const elVerifyAlert = container.querySelector('#pnVerifyAlert');
    const elVerifyModeHint = container.querySelector('#pnVerifyModeHint');
    const elBtnAiAltSol = container.querySelector('#pnBtnAiAltSol');
    const elLblUploadSol = container.querySelector('#pnLblUploadSol');
    const elBtnApplyOutputs = container.querySelector('#pnBtnApplyVerifyOutputs');

    const renderCasesTable = () => {
      if (!state.bundle) return;
      const tbody = container.querySelector('#pnCasesTbody');
      tbody.innerHTML = state.bundle.cases
        .map((c) => {
          const vr = lastVerifyMap.get(c.index);
          const badgeHtml = !vr
            ? '<span class="hint">—</span>'
            : vr.verdict === 'AC'
            ? `<span class="score-pill score-high">AC (${vr.timeMs}ms)</span>`
            : `<span class="score-pill score-low">${escapeHtml(vr.verdict)}</span>`;
          return `
          <tr>
            <td><strong>#${c.index}</strong></td>
            <td>${escapeHtml(c.group)}</td>
            <td>${escapeHtml(c.description)}</td>
            <td>${c.bytes} bytes</td>
            <td>${c.timeMs} ms</td>
            <td>${badgeHtml}</td>
            <td><button type="button" class="btn btn-secondary btn-sm" data-view-case="${c.index}">Xem</button></td>
          </tr>`;
        })
        .join('');

      tbody.querySelectorAll('[data-view-case]').forEach((b) => {
        b.addEventListener('click', () => {
          const c = state.bundle.cases.find((x) => x.index === Number(b.dataset.viewCase));
          if (!c) return;
          const vr = lastVerifyMap.get(c.index);
          const verifyBlock = vr
            ? `<div style="margin-top:12px;">
                <strong>Kết quả Code kiểm tra (${escapeHtml(vr.verdict)} — ${vr.timeMs} ms)</strong>
                <pre class="clean-pre">${escapeHtml((vr.errorMsg || vr.actualOutput || '').slice(0, 4000))}</pre>
              </div>`
            : '';
          openModal({
            title: `Test #${c.index} — ${c.group}${vr ? ` [${vr.verdict}]` : ''}`,
            wide: true,
            bodyHtml: `
              <div class="form-grid-2">
                <div><strong>Input</strong><pre class="clean-pre">${escapeHtml(c.inputText.slice(0, 4000))}</pre></div>
                <div><strong>Output bộ Test (Expected)</strong><pre class="clean-pre">${escapeHtml(c.outputText.slice(0, 4000))}</pre></div>
              </div>
              ${verifyBlock}`
          });
        });
      });
    };

    const setVerifyMode = (mode) => {
      verifyMode = mode;
      container.querySelectorAll('#pnVerifyModeGroup .mode-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.vmode === mode);
      });
      if (mode === 'system') {
        elVerifyModeHint.textContent =
          'Chạy đối chiếu tất cả bộ test với lời giải Python 3 của hệ thống (hoặc cho AI sinh lời giải độc lập để kiểm chứng chéo).';
        elBtnAiAltSol.hidden = false;
        elLblUploadSol.hidden = true;
        elVerifyCode.value = state.problem.solutionCodePy || elSolPy.value || '';
      } else {
        elVerifyModeHint.textContent =
          'Dán code giải chuẩn Python 3 của giáo viên (hoặc nạp tệp .py) để chấm thử trên toàn bộ test vừa sinh.';
        elBtnAiAltSol.hidden = true;
        elLblUploadSol.hidden = false;
        if (elVerifyCode.value.trim() === (state.problem.solutionCodePy || '').trim()) {
          elVerifyCode.value = '';
        }
      }
    };

    container.querySelector('#pnVerifyModeGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vmode]');
      if (btn) setVerifyMode(btn.dataset.vmode);
    });

    container.querySelector('#pnVerifyFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      elVerifyCode.value = await file.text();
      showToast(`Đã nạp mã nguồn từ ${file.name}`);
      e.target.value = '';
    });

    elBtnAiAltSol.addEventListener('click', async () => {
      syncUIToProblem();
      setAlert(elVerifyAlert, 'AI đang viết lời giải Python 3 độc lập (cách giải khác / vét cạn) để đối chiếu chéo...', 'info');
      try {
        const raw = await callAI({
          systemPrompt:
            'Viết 1 lời giải Python 3 độc lập (dùng cách tiếp cận khác hoặc đơn giản/chắc chắn nhất) đọc sys.stdin.read() và in print() để kiểm chứng chéo bộ test. Chỉ trả về 1 khối ```python ... ```.',
          userPrompt: `Bài: ${state.problem.title}\n\nĐề bài:\n${state.problem.content}`,
          expectJson: false,
          temperature: 0.3,
          maxOutputTokens: 4096
        });
        elVerifyCode.value = normalizePythonSource(extractCodeFromText(raw));
        setAlert(elVerifyAlert, 'Đã sinh lời giải kiểm chứng độc lập! Bấm "Chạy kiểm tra tất cả Test" để đối chiếu.', 'success');
      } catch (err) {
        setAlert(elVerifyAlert, err.message, 'error');
      }
    });

    container.querySelector('#pnBtnRunVerify').addEventListener('click', async () => {
      if (!state.bundle) return setAlert(elVerifyAlert, 'Cần chạy sinh bộ Test trước khi kiểm tra.', 'warn');
      const codeToRun = elVerifyCode.value.trim();
      if (!codeToRun) return setAlert(elVerifyAlert, 'Vui lòng nhập hoặc nạp mã nguồn Python 3 để kiểm tra.', 'warn');

      elBtnApplyOutputs.hidden = true;
      try {
        const summary = await verifySolutionAgainstCases({
          solutionCodePy: codeToRun,
          themisCode: state.bundle.themisCode,
          cases: state.bundle.cases,
          onStatus: (msg) => setAlert(elVerifyAlert, msg, 'info')
        });
        lastVerifyMap = new Map(summary.results.map((r) => [r.index, r]));
        renderCasesTable();

        const failCount = summary.totalCount - summary.passedCount;
        if (failCount === 0) {
          setAlert(
            elVerifyAlert,
            `✅ Đạt ${summary.passedCount}/${summary.totalCount} Test (AC 100% — max ${summary.maxTimeMs} ms). Bộ test hoàn toàn khớp với code giải!`,
            'success'
          );
        } else {
          const badList = summary.results
            .filter((r) => r.verdict !== 'AC')
            .map((r) => `#${r.index} (${r.verdict})`)
            .join(', ');
          setAlert(
            elVerifyAlert,
            `⚠️ Đạt ${summary.passedCount}/${summary.totalCount} Test — Lệch ở ${failCount} test: ${badList}. Bấm "Xem" ở từng test để so sánh Input / Expected / Actual.`,
            'warn'
          );
          const hasAnyRunnable = summary.results.some((r) => r.verdict !== 'RTE');
          if (verifyMode === 'teacher' && hasAnyRunnable) {
            elBtnApplyOutputs.hidden = false;
          }
        }
      } catch (err) {
        setAlert(elVerifyAlert, err.message, 'error');
      }
    });

    elBtnApplyOutputs.addEventListener('click', async () => {
      if (!state.bundle || !lastVerifyMap.size) return;
      state.bundle.cases.forEach((c) => {
        const vr = lastVerifyMap.get(c.index);
        if (vr && vr.verdict !== 'RTE') {
          c.outputText = vr.actualOutput;
          c.bytes = c.inputText.length + c.outputText.length;
          vr.expectedOutput = vr.actualOutput;
          vr.verdict = 'AC';
        }
      });
      const rebuilt = await rebuildTestZipBlobs({
        vnojCode: state.bundle.vnojCode,
        themisCode: state.bundle.themisCode,
        inputFileName: state.bundle.inputFileName,
        outputFileName: state.bundle.outputFileName,
        problemContent: state.problem.content || '',
        cases: state.bundle.cases
      });
      state.bundle.initYml = rebuilt.initYml;
      state.bundle.themisBlob = rebuilt.themisBlob;
      state.bundle.vnojBlob = rebuilt.vnojBlob;
      elBtnApplyOutputs.hidden = true;
      renderCasesTable();
      setAlert(elVerifyAlert, '✅ Đã cập nhật Output bộ Test theo Code giải chuẩn của GV và đóng gói lại .zip Themis / VNOJ!', 'success');
      showToast('Đã cập nhật lại gói .zip theo Code giải chuẩn của GV!');
    });

    container.querySelector('#pnBtnRunGen').addEventListener('click', async () => {
      syncUIToProblem();
      try {
        const bundle = await generateTestSuiteInBrowser({
          problem: state.problem,
          testPlan: state.problem.testPlan,
          generatorScript: elGenScript.value,
          onStatus: (msg) => setAlert(elAlert3, msg, 'info')
        });
        state.bundle = bundle;
        lastVerifyMap = new Map();
        elBtnApplyOutputs.hidden = true;
        setAlert(elVerifyAlert, '');
        container.querySelector('#pnBundleWrap').hidden = false;
        container.querySelector('#pnThemisHint').innerHTML = `Cấu trúc <code>${escapeHtml(bundle.themisCode)}/Test01/${escapeHtml(bundle.inputFileName)} &amp; ${escapeHtml(bundle.outputFileName)}</code>`;
        container.querySelector('#pnVnojHint').innerHTML = `Mã <code>${escapeHtml(bundle.vnojCode)}</code>, kèm <code>init.yml</code>, <code>statement.md</code>`;
        container.querySelector('#pnInitYmlPre').textContent = bundle.initYml;
        if (verifyMode === 'system') {
          elVerifyCode.value = state.problem.solutionCodePy || elSolPy.value || '';
        }
        renderCasesTable();

        setAlert(elAlert3, `Hoàn tất! Đã sinh ${bundle.cases.length} test case (max ${bundle.maxTimeMs} ms).`, 'success');
      } catch (err) {
        setAlert(elAlert3, err.message, 'error');
      }
    });

    container.querySelector('#pnBtnDlThemis').addEventListener('click', () => {
      if (!state.bundle) return;
      downloadBlob(state.bundle.themisBlob, `${state.bundle.themisCode}_Themis.zip`);
    });
    container.querySelector('#pnBtnDlVnoj').addEventListener('click', () => {
      if (!state.bundle) return;
      downloadBlob(state.bundle.vnojBlob, `${state.bundle.vnojCode}_VNOJ.zip`);
    });

    syncProblemToUI();
  }
};
