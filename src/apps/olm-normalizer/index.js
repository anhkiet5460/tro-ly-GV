// ============================================================================
// APP 06: CHUẨN HÓA CÂU HỎI OLM (.DOCX / .PDF / ẢNH / VĂN BẢN → .DOCX OLM)
// Hỗ trợ Trắc nghiệm nhiều lựa chọn [NB|TH|VD|VDC] & Đúng/Sai [TF][NB|TH|VD|VDC]
// ============================================================================

import { callAI } from '../../core/aiClient.js';
import { saveOlmSet } from '../../core/storage.js';
import { parseDocumentFile } from '../../core/fileParser.js';
import { uid, escapeHtml, copyToClipboard, showToast, setAlert } from '../../core/ui.js';
import {
  buildOlmHeaderTag,
  computeQuestionDisplayNumbers,
  buildOlmPlainText,
  exportOlmQuestionsToDocx
} from './exporter.js';

const SCHEMA_OLM_QUESTIONS = {
  type: 'OBJECT',
  properties: {
    setTitle: { type: 'STRING' },
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: { type: 'STRING' }, // 'mcq' | 'tf'
          level: { type: 'STRING' }, // 'NB' | 'TH' | 'VD' | 'VDC'
          stem: { type: 'STRING' },
          options: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                label: { type: 'STRING' },
                text: { type: 'STRING' },
                isCorrect: { type: 'BOOLEAN' }
              },
              required: ['label', 'text', 'isCorrect']
            }
          },
          explanation: { type: 'STRING' }
        },
        required: ['type', 'level', 'stem', 'options', 'explanation']
      }
    }
  },
  required: ['setTitle', 'questions']
};

const DEMO_OLM_QUESTIONS = [
  {
    id: 'olm_demo_1',
    type: 'mcq',
    level: 'NB',
    stem: 'Thiết bị nào dưới đây không được xem là một trợ thủ cá nhân?',
    options: [
      { label: 'A', text: 'Máy tính bảng.', isCorrect: false },
      { label: 'B', text: 'Đồng hồ thông minh.', isCorrect: false },
      { label: 'C', text: 'Đồng hồ cơ.', isCorrect: true },
      { label: 'D', text: 'Điện thoại thông minh.', isCorrect: false }
    ],
    explanation:
      'Đồng hồ cơ là một thiết bị cơ học, không phải thiết bị điện tử, không có hệ điều hành hay các chức năng thông minh như kết nối mạng, cài đặt ứng dụng.'
  },
  {
    id: 'olm_demo_2',
    type: 'mcq',
    level: 'TH',
    stem: 'Phát biểu nào dưới đây đúng?',
    options: [
      {
        label: 'A',
        text: 'Với điện thoại thông minh, chúng ta có thể xem thông tin chi tiết của một file ảnh (thời gian lưu, kích thước, độ lớn, vị trí lưu trữ).',
        isCorrect: true
      },
      {
        label: 'B',
        text: 'Chỉ có hai cửa hàng ứng dụng là CH Play cho hệ điều hành Android và App Store cho hệ điều hành iOS.',
        isCorrect: false
      },
      { label: 'C', text: 'Điện thoại Samsung có thể sử dụng hệ điều hành Android hoặc iOS.', isCorrect: false },
      { label: 'D', text: 'Hầu hết các thiết bị sử dụng hệ điều hành Android có trang bị nút Home vật lí.', isCorrect: false }
    ],
    explanation:
      'Các hệ điều hành di động hiện nay đều cho phép xem thông tin chi tiết (metadata) của tệp tin. Các phát biểu còn lại sai: có nhiều cửa hàng ứng dụng khác ngoài CH Play và App Store; điện thoại Samsung chỉ dùng Android; hầu hết điện thoại Android hiện nay dùng nút điều hướng ảo.'
  },
  {
    id: 'olm_demo_3',
    type: 'tf',
    level: 'NB',
    stem: 'Trợ thủ số cá nhân hay PDA là thiết bị số tích hợp nhiều chức năng và phần mềm ứng dụng hữu ích cho người dùng với đặc điểm quan trọng là nhỏ gọn, có khả năng kết nối mạng.\nCác nhận định sau đây đúng hay sai?',
    options: [
      { label: 'A', text: 'Điện thoại thông minh là một trợ thủ số cá nhân.', isCorrect: true },
      { label: 'B', text: 'Android và IOS là hai hệ điều hành phổ biến của trợ thủ số cá nhân.', isCorrect: true },
      { label: 'C', text: 'Kết nối hồng ngoại là kết nối chủ yếu của trợ thủ số cá nhân.', isCorrect: false },
      {
        label: 'D',
        text: 'Trợ thủ số cá nhân chỉ một số người làm nhiệm vụ quan trọng như bảo vệ Tổ quốc, truy bắt tội phạm… mới được dùng.',
        isCorrect: false
      }
    ],
    explanation:
      'A đúng, B đúng; C sai vì kết nối chủ yếu hiện nay là Wifi, Bluetooth, 4G/5G; D sai vì mọi người đều có thể sử dụng PDA.'
  },
  {
    id: 'olm_demo_4',
    type: 'tf',
    level: 'TH',
    stem: 'Bình vừa mua một chiếc đồng hồ thông minh và sử dụng nó để theo dõi bước chân hàng ngày, nhịp tim và giấc ngủ. Cô giáo yêu cầu bạn hiểu rõ các tính năng và cài đặt cơ bản.\nCác nhận định sau đây đúng hay sai?',
    options: [
      { label: 'A', text: 'Đồng hồ thông minh có thể theo dõi số bước chân và nhịp tim theo thời gian thực.', isCorrect: true },
      { label: 'B', text: 'Đồng hồ thông minh không thể kết nối với điện thoại di động.', isCorrect: false },
      {
        label: 'C',
        text: 'Sử dụng đồng hồ thông minh để theo dõi sức khỏe có thể giúp bạn điều chỉnh thói quen hàng ngày một cách hiệu quả hơn.',
        isCorrect: true
      },
      { label: 'D', text: 'Nếu đồng hồ thông minh hết pin, bạn vẫn có thể sử dụng tất cả các tính năng theo dõi.', isCorrect: false }
    ],
    explanation: 'A đúng, C đúng; B sai vì đồng hồ thông minh kết nối Bluetooth với điện thoại; D sai vì hết pin thiết bị sẽ tắt.'
  }
];

export const olmNormalizerApp = {
  id: 'olm-normalizer',

  mount(container, ctx) {
    const incomingSet = ctx?.params?.olmSet;
    const incomingRaw = ctx?.params?.rawText || '';

    let state = {
      id: incomingSet?.id || uid('olmset'),
      setTitle: incomingSet?.setTitle || 'Bo_Cau_Hoi_OLM',
      questions: incomingSet?.questions ? structuredClone(incomingSet.questions) : [],
      mediaAttachments: [],
      extractedImages: incomingSet?.extractedImages ? structuredClone(incomingSet.extractedImages) : {},
      filterType: 'all',
      renumberByType: true,
      includeSolution: true
    };

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Chuẩn hóa câu hỏi OLM (Trắc nghiệm &amp; Đúng/Sai [TF])</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-amber btn-sm" id="olmBtnDemo">★ Nạp câu mẫu OLM</button>
            <button type="button" class="btn btn-secondary btn-sm" id="olmBtnClear">Xóa làm mới</button>
          </div>
        </div>
        <div class="panel-body form-stack">
          <div class="media-bar" id="olmMediaBar" hidden></div>

          <div class="field">
            <div class="field-head">
              <label for="olmRawInput">Nguồn câu hỏi gốc <span class="hint">(Dán văn bản/ký tự, hoặc tải tệp .docx, .pdf, ảnh chụp đề)</span></label>
              <label class="btn btn-primary btn-sm" style="cursor:pointer;">
                📎 Đính kèm (.docx / .pdf / Ảnh / .txt)
                <input type="file" id="olmFileInput" multiple accept=".docx,.pdf,.png,.jpg,.jpeg,.webp,.txt,.md" hidden />
              </label>
            </div>
            <textarea id="olmRawInput" rows="6" placeholder="Dán danh sách câu hỏi thô vào đây — hoặc bấm Đính kèm tệp (.docx, .pdf, ảnh chụp đề)...">${escapeHtml(incomingRaw)}</textarea>
          </div>

          <div class="form-grid-3">
            <div class="field">
              <label for="olmSetTitle">Tên bộ câu hỏi (tên file .docx)</label>
              <input type="text" id="olmSetTitle" value="Bo_Cau_Hoi_OLM" placeholder="VD: Tin10_Bai7_PDA" />
            </div>
            <div class="field">
              <label for="olmExtraNote">Ghi chú thêm cho AI (tùy chọn)</label>
              <input type="text" id="olmExtraNote" placeholder="VD: Tự xác định đáp án đúng và viết lời giải ngắn gọn..." />
            </div>
            <div class="field">
              <label>Tùy chọn định dạng OLM</label>
              <div class="inline-actions" style="padding-top:4px;">
                <label style="display:inline-flex;align-items:center;gap:6px;font-weight:500;cursor:pointer;">
                  <input type="checkbox" id="olmOptRenumber" checked style="width:auto;" /> Đánh số từ Câu 1 theo dạng
                </label>
                <label style="display:inline-flex;align-items:center;gap:6px;font-weight:500;cursor:pointer;">
                  <input type="checkbox" id="olmOptSol" checked style="width:auto;" /> Kèm Lời giải
                </label>
              </div>
            </div>
          </div>

          <div class="row-between">
            <span class="hint">Đáp án đúng trong tệp <code>.docx</code> sẽ tự động được <strong>gạch chân + in đậm + tô đỏ chữ cái (A./B./C./D.)</strong> đúng chuẩn nhập lên OLM.</span>
            <button type="button" class="btn btn-emerald" id="olmBtnNormalize">⚡ Chuẩn hóa câu hỏi OLM bằng AI</button>
          </div>
          <div class="alert" id="olmAlert" hidden></div>
        </div>
      </div>

      <!-- NORMALIZED QUESTIONS PREVIEW & EDITOR -->
      <div class="panel" id="olmResultPanel" hidden>
        <div class="panel-header">
          <h2 class="panel-title">Danh sách câu hỏi đã chuẩn hóa OLM</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="olmBtnAddQ">+ Thêm câu</button>
            <button type="button" class="btn btn-secondary btn-sm" id="olmBtnSaveVault">💾 Lưu vào Kho</button>
            <button type="button" class="btn btn-amber btn-sm" id="olmBtnSendKhbd">📘 Đưa sang KHBD 5512 →</button>
            <button type="button" class="btn btn-secondary btn-sm" id="olmBtnCopyText">📋 Chép văn bản</button>
            <button type="button" class="btn btn-primary btn-sm" id="olmBtnExportDocx">📄 Xuất Word (.docx) chuẩn OLM</button>
          </div>
        </div>
        <div class="panel-body form-stack">
          <div class="row-between">
            <div class="stats-strip" id="olmStats"></div>
            <div class="mode-group" id="olmFilterGroup">
              <button type="button" class="mode-btn active" data-ftype="all">Tất cả</button>
              <button type="button" class="mode-btn" data-ftype="mcq">Trắc nghiệm</button>
              <button type="button" class="mode-btn" data-ftype="tf">Đúng/Sai [TF]</button>
            </div>
          </div>

          <div id="olmQuestionsList" class="form-stack"></div>
        </div>
      </div>
    `;

    const elAlert = container.querySelector('#olmAlert');
    const elMediaBar = container.querySelector('#olmMediaBar');
    const elRawInput = container.querySelector('#olmRawInput');
    const elResultPanel = container.querySelector('#olmResultPanel');
    const elList = container.querySelector('#olmQuestionsList');
    const elStats = container.querySelector('#olmStats');

    const renderMediaBar = () => {
      if (!state.mediaAttachments.length) {
        elMediaBar.hidden = true;
        elMediaBar.innerHTML = '';
        return;
      }
      elMediaBar.hidden = false;
      elMediaBar.innerHTML = state.mediaAttachments
        .map(
          (m, idx) => `
        <span class="media-chip">
          📎 ${escapeHtml(m.filename)}
          <button type="button" data-rm-media="${idx}">✕</button>
        </span>`
        )
        .join('');
      elMediaBar.querySelectorAll('[data-rm-media]').forEach((b) =>
        b.addEventListener('click', () => {
          state.mediaAttachments.splice(Number(b.dataset.rmMedia), 1);
          renderMediaBar();
        })
      );
    };

    const renderQuestions = () => {
      if (!state.questions.length) {
        elResultPanel.hidden = true;
        return;
      }
      elResultPanel.hidden = false;
      const renum = container.querySelector('#olmOptRenumber').checked;
      const showSol = container.querySelector('#olmOptSol').checked;
      state.renumberByType = renum;
      state.includeSolution = showSol;

      const numbered = computeQuestionDisplayNumbers(state.questions, renum);
      const mcqCount = state.questions.filter((q) => q.type !== 'tf').length;
      const tfCount = state.questions.filter((q) => q.type === 'tf').length;

      elStats.innerHTML = `
        <div class="stat-box"><div class="stat-label">Tổng số câu</div><div class="stat-val">${state.questions.length}</div></div>
        <div class="stat-box"><div class="stat-label">Trắc nghiệm</div><div class="stat-val">${mcqCount}</div></div>
        <div class="stat-box"><div class="stat-label">Đúng/Sai [TF]</div><div class="stat-val">${tfCount}</div></div>
      `;

      const filtered = numbered.filter((q) => state.filterType === 'all' || q.type === state.filterType);

      elList.innerHTML = filtered
        .map((q) => {
          const tag = buildOlmHeaderTag(q);
          const inputType = q.type === 'tf' ? 'checkbox' : 'radio';
          return `
          <div class="panel" style="margin-bottom:0;" data-qid="${escapeHtml(q.id)}">
            <div class="panel-header" style="padding:8px 14px;">
              <div class="inline-actions">
                <strong style="color:var(--cobalt);">Câu ${q.displayNumber}. ${escapeHtml(tag)}</strong>
                <select data-qfield="type" style="width:auto;padding:3px 8px;font-size:12px;">
                  <option value="mcq" ${q.type !== 'tf' ? 'selected' : ''}>Trắc nghiệm (1 đáp án)</option>
                  <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>Đúng/Sai [TF] (nhiều ý đúng)</option>
                </select>
                <select data-qfield="level" style="width:auto;padding:3px 8px;font-size:12px;">
                  ${['NB', 'TH', 'VD', 'VDC']
                    .map((lv) => `<option value="${lv}" ${q.level === lv ? 'selected' : ''}>[${lv}]</option>`)
                    .join('')}
                </select>
              </div>
              <button type="button" class="btn btn-danger btn-sm" data-del-q="${escapeHtml(q.id)}">Xóa</button>
            </div>
            <div class="panel-body form-stack" style="gap:10px;padding:12px 14px;">
              <textarea rows="2" data-qfield="stem" placeholder="Nội dung câu hỏi...">${escapeHtml(q.stem)}</textarea>
              <div class="form-stack" style="gap:6px;">
                ${(q.options || [])
                  .map(
                    (opt, oIdx) => `
                  <div style="display:flex;align-items:center;gap:8px;">
                    <label style="display:inline-flex;align-items:center;gap:5px;min-width:46px;cursor:pointer;${
                      opt.isCorrect ? 'color:#DC2626;font-weight:700;text-decoration:underline;' : ''
                    }" title="Tích chọn nếu đây là đáp án đúng">
                      <input type="${inputType}" name="corr_${escapeHtml(q.id)}" data-opt-corr="${oIdx}" ${opt.isCorrect ? 'checked' : ''} style="width:auto;" />
                      <span>${escapeHtml(opt.label || ['A', 'B', 'C', 'D'][oIdx])}.</span>
                    </label>
                    <input type="text" data-opt-text="${oIdx}" value="${escapeHtml(opt.text)}" />
                  </div>`
                  )
                  .join('')}
              </div>
              ${
                showSol
                  ? `<div class="field">
                      <label style="font-size:12px;">Lời giải</label>
                      <textarea rows="2" data-qfield="explanation" placeholder="Giải thích đáp án...">${escapeHtml(q.explanation || '')}</textarea>
                    </div>`
                  : ''
              }
            </div>
          </div>`;
        })
        .join('');

      // Bind inline edits
      elList.querySelectorAll('[data-qid]').forEach((card) => {
        const qid = card.dataset.qid;
        const item = state.questions.find((x) => x.id === qid);
        if (!item) return;

        card.querySelectorAll('[data-qfield]').forEach((el) => {
          el.addEventListener('change', () => {
            const f = el.dataset.qfield;
            item[f] = el.value;
            if (f === 'type' || f === 'level') renderQuestions();
          });
        });

        card.querySelectorAll('[data-opt-text]').forEach((inp) => {
          inp.addEventListener('change', () => {
            const idx = Number(inp.dataset.optText);
            if (item.options[idx]) item.options[idx].text = inp.value;
          });
        });

        card.querySelectorAll('[data-opt-corr]').forEach((chk) => {
          chk.addEventListener('change', () => {
            const idx = Number(chk.dataset.optCorr);
            if (item.type === 'tf') {
              item.options[idx].isCorrect = chk.checked;
            } else {
              item.options.forEach((o, i) => (o.isCorrect = i === idx));
            }
            renderQuestions();
          });
        });
      });

      elList.querySelectorAll('[data-del-q]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.questions = state.questions.filter((x) => x.id !== btn.dataset.delQ);
          renderQuestions();
        });
      });
    };

    // File upload
    container.querySelector('#olmFileInput').addEventListener('change', async (e) => {
      for (const file of e.target.files || []) {
        try {
          const parsed = await parseDocumentFile(file);
          if (parsed.kind === 'text') {
            elRawInput.value = elRawInput.value ? `${elRawInput.value}\n\n${parsed.extractedText}` : parsed.extractedText;
            if (parsed.extractedImages && Object.keys(parsed.extractedImages).length) {
              Object.assign(state.extractedImages, parsed.extractedImages);
            }
            showToast(`Đã đọc câu hỏi từ ${parsed.filename}`);
          } else {
            state.mediaAttachments.push(parsed);
            renderMediaBar();
            showToast(`Đã đính kèm ${parsed.filename}`);
          }
        } catch (err) {
          setAlert(elAlert, err.message, 'error');
        }
      }
      e.target.value = '';
    });

    container.querySelector('#olmBtnDemo').addEventListener('click', () => {
      state.questions = structuredClone(DEMO_OLM_QUESTIONS);
      state.setTitle = 'Tin10_TroThuCaNhan_PDA';
      container.querySelector('#olmSetTitle').value = state.setTitle;
      renderQuestions();
      showToast('Đã nạp 4 câu hỏi mẫu chuẩn OLM (MCQ + [TF])!');
    });

    container.querySelector('#olmBtnClear').addEventListener('click', () => {
      elRawInput.value = '';
      container.querySelector('#olmExtraNote').value = '';
      state.questions = [];
      state.mediaAttachments = [];
      state.extractedImages = {};
      renderMediaBar();
      renderQuestions();
      setAlert(elAlert, '');
    });

    ['#olmOptRenumber', '#olmOptSol'].forEach((sel) => {
      container.querySelector(sel).addEventListener('change', renderQuestions);
    });

    container.querySelector('#olmFilterGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ftype]');
      if (!btn) return;
      state.filterType = btn.dataset.ftype;
      container.querySelectorAll('#olmFilterGroup .mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderQuestions();
    });

    container.querySelector('#olmBtnAddQ').addEventListener('click', () => {
      state.questions.push({
        id: uid('olmq'),
        type: 'mcq',
        level: 'NB',
        stem: 'Nội dung câu hỏi mới...',
        options: [
          { label: 'A', text: 'Phương án A', isCorrect: true },
          { label: 'B', text: 'Phương án B', isCorrect: false },
          { label: 'C', text: 'Phương án C', isCorrect: false },
          { label: 'D', text: 'Phương án D', isCorrect: false }
        ],
        explanation: ''
      });
      renderQuestions();
    });

    // AI Normalize
    container.querySelector('#olmBtnNormalize').addEventListener('click', async () => {
      const rawText = elRawInput.value.trim();
      const extraNote = container.querySelector('#olmExtraNote').value.trim();
      const wantSol = container.querySelector('#olmOptSol').checked;
      if (!rawText && !state.mediaAttachments.length) {
        return setAlert(elAlert, 'Vui lòng dán câu hỏi gốc hoặc đính kèm tệp (.docx / .pdf / ảnh).', 'warn');
      }

      setAlert(elAlert, 'AI đang đọc hiểu và chuẩn hóa toàn bộ câu hỏi theo định dạng OLM...', 'info');
      try {
        const systemPrompt = `Bạn là chuyên gia chuẩn hóa ngân hàng câu hỏi trắc nghiệm chuẩn hệ thống OLM (Việt Nam).
NHIỆM VỤ: Đọc toàn bộ câu hỏi từ văn bản hoặc tệp đính kèm (Word/PDF/Ảnh) và chuẩn hóa thành JSON theo đúng quy tắc:
1. Phân loại chính xác "type":
   - "mcq": Câu trắc nghiệm nhiều lựa chọn (4 phương án A, B, C, D, có ĐÚNG 1 phương án isCorrect = true).
   - "tf": Câu trắc nghiệm Đúng/Sai 4 ý (dạng [TF], gồm đoạn dẫn + 4 nhận định A, B, C, D, mỗi ý đánh dấu isCorrect = true nếu Đúng, false nếu Sai).
2. Xác định mức độ nhận thức "level": chọn 1 trong "NB" (Nhận biết), "TH" (Thông hiểu), "VD" (Vận dụng), "VDC" (Vận dụng cao). Giữ nguyên mức độ nếu đề gốc đã ghi sẵn.
3. "stem": Nội dung câu hỏi sạch, không lặp lại chữ "Câu 1." hay "[NB]" ở đầu. Nếu có thẻ ảnh [[IMG_1]] từ file gốc thì giữ nguyên vị trí.
4. "options": Đủ 4 phần tử với label lần lượt là "A", "B", "C", "D" (không lặp chữ "A." trong text). Tự xác định chính xác đáp án đúng nếu đề gốc chưa đánh dấu.
5. "explanation": ${wantSol ? 'Viết lời giải ngắn gọn, chính xác (1-3 câu) giải thích vì sao chọn đáp án đó (giữ nguyên nếu đề gốc đã có lời giải).' : 'Giữ nguyên lời giải gốc nếu có, ngược lại để trống "".'}`;

        const res = await callAI({
          systemPrompt,
          userPrompt: `Nguồn câu hỏi cần chuẩn hóa OLM:\n${rawText || '(Đọc từ tệp ảnh / PDF đính kèm)'}${extraNote ? `\nGhi chú thêm: ${extraNote}` : ''}`,
          mediaAttachments: state.mediaAttachments,
          expectJson: true,
          responseSchema: SCHEMA_OLM_QUESTIONS,
          temperature: 0.2,
          thinkingBudget: 512,
          maxOutputTokens: 8192
        });

        const list = Array.isArray(res.questions) ? res.questions : [];
        if (!list.length) throw new Error('AI không nhận diện được câu hỏi nào từ nguồn đã cung cấp.');

        state.questions = list.map((q) => ({
          id: uid('olmq'),
          type: q.type === 'tf' ? 'tf' : 'mcq',
          level: ['NB', 'TH', 'VD', 'VDC'].includes(String(q.level || '').toUpperCase())
            ? String(q.level).toUpperCase()
            : 'NB',
          stem: String(q.stem || '').trim(),
          options: (q.options || []).map((o, idx) => ({
            label: o.label || ['A', 'B', 'C', 'D'][idx] || String.fromCharCode(65 + idx),
            text: String(o.text || '').trim(),
            isCorrect: Boolean(o.isCorrect)
          })),
          explanation: String(q.explanation || '').trim()
        }));

        if (res.setTitle && container.querySelector('#olmSetTitle').value === 'Bo_Cau_Hoi_OLM') {
          container.querySelector('#olmSetTitle').value = res.setTitle;
        }
        renderQuestions();
        setAlert(elAlert, `Đã chuẩn hóa thành công ${state.questions.length} câu hỏi chuẩn OLM! Bạn có thể kiểm tra nhanh rồi xuất .docx.`, 'success');
      } catch (err) {
        setAlert(elAlert, err.message, 'error');
      }
    });

    container.querySelector('#olmBtnSaveVault').addEventListener('click', async () => {
      if (!state.questions.length) return showToast('Chưa có câu hỏi nào để lưu.');
      state.setTitle = container.querySelector('#olmSetTitle').value.trim() || 'Bo_Cau_Hoi_OLM';
      await saveOlmSet({
        id: state.id,
        setTitle: state.setTitle,
        questions: state.questions,
        extractedImages: state.extractedImages
      });
      showToast('Đã lưu bộ câu hỏi OLM vào Kho lưu trữ!');
    });

    container.querySelector('#olmBtnSendKhbd').addEventListener('click', () => {
      if (!state.questions.length) return showToast('Chưa có câu hỏi nào để chuyển.');
      const quizText = buildOlmPlainText(state.questions, {
        renumberByType: container.querySelector('#olmOptRenumber').checked,
        includeSolution: container.querySelector('#olmOptSol').checked
      });
      ctx?.navigate?.('lesson-plan-5512', {
        incomingOlmQuiz: {
          title: container.querySelector('#olmSetTitle').value.trim() || 'Câu hỏi củng cố OLM',
          text: quizText,
          count: state.questions.length
        }
      });
    });

    container.querySelector('#olmBtnCopyText').addEventListener('click', () => {
      if (!state.questions.length) return showToast('Chưa có câu hỏi để sao chép.');
      const txt = buildOlmPlainText(state.questions, {
        renumberByType: container.querySelector('#olmOptRenumber').checked,
        includeSolution: container.querySelector('#olmOptSol').checked
      });
      copyToClipboard(txt, 'bộ câu hỏi OLM');
    });

    container.querySelector('#olmBtnExportDocx').addEventListener('click', () => {
      exportOlmQuestionsToDocx(state.questions, {
        title: container.querySelector('#olmSetTitle').value.trim() || 'Bo_Cau_Hoi_OLM',
        renumberByType: container.querySelector('#olmOptRenumber').checked,
        includeSolution: container.querySelector('#olmOptSol').checked,
        extractedImages: state.extractedImages
      });
    });

    if (state.questions.length) {
      container.querySelector('#olmSetTitle').value = state.setTitle;
      renderQuestions();
    }
  }
};
