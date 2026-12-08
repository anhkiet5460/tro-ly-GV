// ============================================================================
// APP 03: THIẾT KẾ KẾ HOẠCH BÀI DẠY THEO CÔNG VĂN 5512
// ============================================================================

import { getConfig, saveConfig } from '../../core/config.js';
import { callAI } from '../../core/aiClient.js';
import { saveLessonPlan } from '../../core/storage.js';
import { parseDocumentFile } from '../../core/fileParser.js';
import { uid, escapeHtml, showToast, setAlert } from '../../core/ui.js';
import { LESSON_PALETTES, getPaletteById } from './palettes.js';
import { buildLessonPlanPreviewHtml, exportLessonPlanToDocx, printLessonPlanToPdf } from './exporter.js';

const SCHEMA_KHBD_5512 = {
  type: 'OBJECT',
  properties: {
    lessonTitle: { type: 'STRING' },
    duration: { type: 'STRING' },
    objectives: {
      type: 'OBJECT',
      properties: {
        knowledge: { type: 'STRING' },
        competencies: { type: 'STRING' },
        digitalCompetency: { type: 'STRING' },
        aiCompetency: { type: 'STRING' },
        qualities: { type: 'STRING' }
      },
      required: ['knowledge', 'competencies', 'digitalCompetency', 'aiCompetency', 'qualities']
    },
    materials: { type: 'STRING' },
    activities: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          objective: { type: 'STRING' },
          content: { type: 'STRING' },
          product: { type: 'STRING' },
          organization: { type: 'STRING' },
          digitalOrAiNote: { type: 'STRING' },
          diffHigh: { type: 'STRING' },
          diffSupport: { type: 'STRING' }
        },
        required: ['name', 'objective', 'content', 'product', 'organization', 'digitalOrAiNote', 'diffHigh', 'diffSupport']
      }
    },
    differentiationSummary: {
      type: 'OBJECT',
      properties: {
        highAchievers: { type: 'STRING' },
        supportNeeded: { type: 'STRING' }
      },
      required: ['highAchievers', 'supportNeeded']
    },
    homework: { type: 'STRING' }
  },
  required: ['lessonTitle', 'duration', 'objectives', 'materials', 'activities', 'differentiationSummary', 'homework']
};

const DEMO_PLAN = {
  id: 'lp_demo_5512',
  lessonTitle: 'Cấu trúc lặp for và while trong Python',
  subjectName: 'Tin học',
  classNames: '10A1, 10A2',
  duration: '2 tiết',
  objectives: {
    knowledge:
      '- Hiểu được cú pháp và cơ chế hoạt động của câu lệnh lặp với số lần biết trước (for) và lặp với số lần chưa biết trước (while).\n- Nhận biết được các tình huống tránh vòng lặp vô hạn.',
    competencies:
      'Tự chủ và tự học, giải quyết vấn đề và sáng tạo; năng lực giải quyết vấn đề với sự hỗ trợ của công nghệ thông tin.',
    digitalCompetency:
      'Sử dụng thành thạo môi trường lập trình trực tuyến / IDE để kiểm thử, gỡ lỗi từng bước (debug) và chia sẻ mã nguồn qua nền tảng học tập số.',
    aiCompetency:
      'Biết đặt câu lệnh (prompt) yêu cầu trợ lý AI giải thích lỗi vòng lặp vô hạn, đồng thời biết tự kiểm chứng lại kết quả AI gợi ý bằng test case thực tế.',
    qualities:
      '- Chăm chỉ, cẩn thận khi kiểm tra điều kiện dừng vòng lặp.\n- Trung thực trong tự đánh giá và báo cáo sản phẩm thực hành.'
  },
  materials:
    '- Giáo viên: Máy chiếu, bài trình chiếu, phiếu học tập số hóa, bộ test mẫu.\n- Học sinh: Máy tính có cài Python 3 hoặc trình biên dịch trực tuyến, sách giáo khoa Tin học 10.',
  activities: [
    {
      name: 'Hoạt động 1: Mở đầu — Xác định vấn đề',
      objective: 'Tạo hứng thú và giúp HS nhận ra nhu cầu dùng cấu trúc lặp thay vì viết lặp lại nhiều lệnh giống nhau.',
      content: 'Quan sát bài toán in 100 dòng thông báo hoặc tính tổng các số từ 1 đến N.',
      product: 'Câu trả lời của HS về sự bất tiện khi sao chép lệnh thủ công và đề xuất giải pháp lặp.',
      organization:
        '- Bước 1 (Chuyển giao nhiệm vụ): GV chiếu bài toán tính tổng S = 1 + 2 + ... + 1000.\n- Bước 2 (Thực hiện nhiệm vụ): HS thảo luận cặp đôi trong 2 phút.\n- Bước 3 (Báo cáo, thảo luận): Đại diện 2 nhóm nêu ý tưởng.\n- Bước 4 (Kết luận, nhận định): GV chốt vấn đề và dẫn vào bài học cấu trúc lặp.',
      digitalOrAiNote: 'HS trả lời nhanh qua bảng tương tác / Mentimeter hoặc Padlet lớp học.',
      diffHigh: 'Đặt câu hỏi mở: Nếu điều kiện dừng không biết trước số lần thì dùng cách nào?',
      diffSupport: 'Gợi ý HS quan sát quy luật tăng dần của biến đếm i từ 1 đến 1000.'
    },
    {
      name: 'Hoạt động 2: Hình thành kiến thức mới',
      objective: 'HS nắm vững cú pháp, ý nghĩa của hàm range(), câu lệnh for và câu lệnh while.',
      content: 'Tìm hiểu cú pháp for i in range(...) và while <điều kiện>.',
      product: 'Sơ đồ so sánh for và while trong vở ghi và 2 đoạn code chạy thử nghiệm đúng.',
      organization:
        '- Bước 1 (Chuyển giao nhiệm vụ): GV chia lớp theo nhóm, giao Phiếu học tập số 1.\n- Bước 2 (Thực hiện nhiệm vụ): HS đọc SGK, chạy thử ví dụ trên máy tính.\n- Bước 3 (Báo cáo, thảo luận): Các nhóm trình bày kết quả, nhóm khác phản biện.\n- Bước 4 (Kết luận, nhận định): GV chuẩn hóa cú pháp, nhấn mạnh thụt lề và điều kiện dừng.',
      digitalOrAiNote: 'HS dùng công cụ Python Tutor hoặc AI để trực quan hóa giá trị biến qua từng vòng lặp.',
      diffHigh: 'Tìm hiểu thêm tham số step âm trong range(10, 0, -1) và lệnh break/continue.',
      diffSupport: 'Cung cấp khung code mẫu có sẵn chỗ trống để HS điền điều kiện dừng.'
    },
    {
      name: 'Hoạt động 3: Luyện tập',
      objective: 'Củng cố kỹ năng viết chương trình sử dụng for và while giải bài toán cơ bản.',
      content: 'Giải bài tập tính tổng các số chẵn từ 1 đến N và tìm ước chung lớn nhất bằng thuật toán Euclid.',
      product: 'Chương trình Python chạy đúng trên ít nhất 3 bộ test mẫu.',
      organization:
        '- Bước 1 (Chuyển giao nhiệm vụ): GV giao 2 bài tập thực hành trên hệ thống chấm bài.\n- Bước 2 (Thực hiện nhiệm vụ): HS lập trình cá nhân trên máy.\n- Bước 3 (Báo cáo, thảo luận): GV chiếu 2 bài làm tiêu biểu (1 bài đúng, 1 bài lỗi lặp vô hạn) để cả lớp phân tích.\n- Bước 4 (Kết luận, nhận định): GV nhận xét và sửa lỗi phổ biến.',
      digitalOrAiNote: 'Khuyến khích HS tự kiểm tra lỗi cú pháp trước, sau đó dùng AI gợi ý tối ưu nếu cần nhưng phải giải thích được từng dòng lệnh.',
      diffHigh: 'Yêu cầu tối ưu vòng lặp O(N) xuống O(1) cho bài toán tính tổng số chẵn.',
      diffSupport: 'GV cung cấp sơ đồ khối gợi ý từng bước và kiểm tra trực tiếp tại máy.'
    },
    {
      name: 'Hoạt động 4: Vận dụng',
      objective: 'Vận dụng cấu trúc lặp giải quyết bài toán thực tiễn.',
      content: 'Viết chương trình mô phỏng bài toán lãi suất kép tiết kiệm ngân hàng hoặc đếm ngược thời gian.',
      product: 'Tệp chương trình Python nộp lên Google Classroom / Padlet.',
      organization:
        '- Bước 1 (Chuyển giao nhiệm vụ): GV giao nhiệm vụ dự án nhỏ thực hiện tại nhà.\n- Bước 2 (Thực hiện nhiệm vụ): HS thiết kế thuật toán và viết code.\n- Bước 3 (Báo cáo, thảo luận): Nộp sản phẩm kèm ảnh chụp kết quả chạy.\n- Bước 4 (Kết luận, nhận định): GV đánh giá và phản hồi ở tiết sau.',
      digitalOrAiNote: 'HS sử dụng AI để sinh thêm 3 test case kiểm thử cho chương trình của mình.',
      diffHigh: 'Mở rộng thêm tính năng in bảng chi tiết số dư từng tháng.',
      diffSupport: 'Hoàn thành bài toán đếm ngược đơn giản theo khung hướng dẫn.'
    }
  ],
  differentiationSummary: {
    highAchievers:
      '- Bổ sung bài toán tối ưu độ phức tạp và xử lý lặp lồng nhau.\n- Giao nhiệm vụ kiểm thử chéo và giải thích thuật toán cho bạn.',
    supportNeeded:
      '- Cung cấp phiếu gợi ý cấu trúc lệnh (syntax cheat-sheet) và sơ đồ khối.\n- Chia nhỏ bài tập thành các bước kiểm tra biến trung gian bằng lệnh print().'
  },
  homework: '- Hoàn thành bài tập vận dụng và xem trước bài Hàm trong Python.'
};

export const lessonPlan5512App = {
  id: 'lesson-plan-5512',

  mount(container, ctx) {
    const cfg = getConfig();
    const todayIso = new Date().toISOString().slice(0, 10);

    const incoming = ctx?.params?.lessonPlan;
    let plan = incoming
      ? structuredClone(incoming)
      : {
          id: uid('lp5512'),
          schoolName: cfg.defaultSchool || '',
          departmentName: cfg.defaultDepartment || '',
          teacherName: cfg.defaultTeacher || '',
          classNames: cfg.defaultClasses || '',
          subjectName: cfg.defaultSubject || 'Tin học',
          duration: '2 tiết',
          signDate: cfg.lessonSignDate || todayIso,
          approverName: cfg.defaultApprover || '',
          paletteId: cfg.lessonPaletteId || 'navy-academic',
          options: {
            integrateDigital: cfg.lessonIntegrateDigital ?? true,
            integrateAI: cfg.lessonIntegrateAI ?? true,
            diffHigh: cfg.lessonDiffHigh ?? true,
            diffSupport: cfg.lessonDiffSupport ?? true
          },
          lessonTitle: '',
          objectives: {
            knowledge: '',
            competencies: '',
            digitalCompetency: '',
            aiCompetency: '',
            qualities: ''
          },
          materials: '',
          activities: [],
          differentiationSummary: { highAchievers: '', supportNeeded: '' },
          homework: ''
        };

    let mediaAttachment = null;
    let hasGenerated = Boolean(incoming && incoming.activities?.length);

    container.innerHTML = `
      <div class="row-between" style="margin-bottom:14px;">
        <div>
          <span class="hint">Tải lên KHBD sẵn có (.docx / .pdf / văn bản), cấu hình thông số &amp; bộ màu, AI sẽ tái thiết kế chuẩn Công văn 5512.</span>
        </div>
        <div class="inline-actions">
          <button type="button" class="btn btn-amber btn-sm" id="lpBtnDemo">★ Nạp KHBD mẫu</button>
          <button type="button" class="btn btn-secondary btn-sm" id="lpBtnNew">+ Giáo án mới</button>
        </div>
      </div>

      <!-- STEP A: UPLOAD + SETTINGS -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">1. Tải lên Kế hoạch bài dạy gốc &amp; Thông tin giáo án</h2>
          <span class="panel-meta">TỰ ĐỘNG LƯU THÔNG TIN GV</span>
        </div>
        <div class="panel-body form-stack">
          <div class="media-bar" id="lpMediaBar" hidden></div>
          <div class="field">
            <div class="field-head">
              <label for="lpRawSource">Nội dung KHBD gốc <span class="hint">(tải tệp .docx, .pdf, .txt hoặc dán trực tiếp)</span></label>
              <label class="btn btn-primary btn-sm" style="cursor:pointer;">
                📎 Tải KHBD (.docx / .pdf / .txt)
                <input type="file" id="lpFileInput" accept=".docx,.pdf,.txt,.md" hidden />
              </label>
            </div>
            <textarea id="lpRawSource" rows="5" placeholder="Tải lên tệp KHBD .docx / .pdf có sẵn hoặc dán nội dung bài dạy vào đây..."></textarea>
          </div>

          <hr class="hr-line" />

          <div class="form-grid-3">
            <div class="field">
              <label for="lpTeacher">Họ và tên giáo viên</label>
              <input type="text" id="lpTeacher" value="${escapeHtml(plan.teacherName)}" placeholder="Nguyễn Văn A" />
            </div>
            <div class="field">
              <label for="lpSchool">Trường / Đơn vị</label>
              <input type="text" id="lpSchool" value="${escapeHtml(plan.schoolName)}" placeholder="THPT Đầm Dơi" />
            </div>
            <div class="field">
              <label for="lpDept">Tổ chuyên môn</label>
              <input type="text" id="lpDept" value="${escapeHtml(plan.departmentName)}" placeholder="Tổ Tin học" />
            </div>
          </div>

          <div class="form-grid-4" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;">
            <div class="field">
              <label for="lpClasses">Lớp dạy</label>
              <input type="text" id="lpClasses" value="${escapeHtml(plan.classNames)}" placeholder="11A1, 11A2" />
            </div>
            <div class="field">
              <label for="lpSubject">Môn học</label>
              <input type="text" id="lpSubject" value="${escapeHtml(plan.subjectName)}" placeholder="Tin học" />
            </div>
            <div class="field">
              <label for="lpSignDate">Ngày ký tên</label>
              <input type="date" id="lpSignDate" value="${escapeHtml(plan.signDate || todayIso)}" />
            </div>
            <div class="field">
              <label for="lpApprover">Tổ trưởng duyệt (tùy chọn)</label>
              <input type="text" id="lpApprover" value="${escapeHtml(plan.approverName)}" placeholder="Để trống nếu không cần" />
            </div>
          </div>

          <hr class="hr-line" />

          <div class="field">
            <label>2. Bộ màu sắc thiết kế giáo án (áp dụng cho Xem trước, .docx &amp; PDF)</label>
            <div class="palette-grid" id="lpPaletteGrid"></div>
          </div>

          <div class="field">
            <label>3. Tùy chọn tích hợp &amp; Phân hóa học sinh</label>
            <div class="toggle-grid">
              <label class="toggle-card">
                <input type="checkbox" id="lpOptDigital" ${plan.options.integrateDigital ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">💻 Tích hợp Năng lực số</div>
                  <div class="toggle-card-desc">Bổ sung mục tiêu &amp; hoạt động rèn luyện năng lực số cho học sinh theo bài học.</div>
                </div>
              </label>
              <label class="toggle-card">
                <input type="checkbox" id="lpOptAI" ${plan.options.integrateAI ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">🤖 Tích hợp Năng lực AI</div>
                  <div class="toggle-card-desc">Thiết kế tình huống ứng dụng AI có trách nhiệm, kiểm chứng kết quả AI trong giờ học.</div>
                </div>
              </label>
              <label class="toggle-card">
                <input type="checkbox" id="lpOptHigh" ${plan.options.diffHigh ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">🌟 Phân hóa Học sinh Giỏi / Khá</div>
                  <div class="toggle-card-desc">Nhiệm vụ mở rộng, câu hỏi vận dụng cao, tối ưu hóa giải pháp trong từng hoạt động.</div>
                </div>
              </label>
              <label class="toggle-card">
                <input type="checkbox" id="lpOptSupport" ${plan.options.diffSupport ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">🤝 Phân hóa Học sinh Yếu / Cần hỗ trợ</div>
                  <div class="toggle-card-desc">Phiếu gợi ý từng bước, khung mẫu và bài tập nền tảng giúp HS theo kịp lớp.</div>
                </div>
              </label>
            </div>
          </div>

          <div class="field">
            <label for="lpExtraPrompt">Yêu cầu bổ sung cho AI (tùy chọn)</label>
            <input type="text" id="lpExtraPrompt" placeholder="VD: Thiết kế theo 2 tiết, có phiếu học tập nhóm ở Hoạt động 2..." />
          </div>

          <div class="row-between">
            <span class="hint">Mọi thông tin giáo viên, lớp dạy, ngày ký, bộ màu sẽ tự động lưu cho lần sau.</span>
            <button type="button" class="btn btn-emerald" id="lpBtnGenerate">⚡ Thiết kế KHBD chuẩn 5512 bằng AI</button>
          </div>
          <div class="alert" id="lpAlert" hidden></div>
        </div>
      </div>

      <!-- STEP B: PREVIEW & EXPORT -->
      <div class="panel" id="lpResultPanel" ${hasGenerated ? '' : 'hidden'}>
        <div class="panel-header">
          <h2 class="panel-title">Bản xem trước Kế hoạch bài dạy (Công văn 5512)</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="lpBtnSaveVault">💾 Lưu vào Kho</button>
            <button type="button" class="btn btn-primary btn-sm" id="lpBtnExportDocx">📄 Xuất Word (.docx)</button>
            <button type="button" class="btn btn-emerald btn-sm" id="lpBtnExportPdf">🖨️ Xuất PDF (A4)</button>
          </div>
        </div>
        <div class="panel-body" style="background:#F1F5F9;">
          <div id="lpPreviewWrap"></div>
        </div>
      </div>
    `;

    const elAlert = container.querySelector('#lpAlert');
    const elResultPanel = container.querySelector('#lpResultPanel');
    const elPreviewWrap = container.querySelector('#lpPreviewWrap');

    const syncAdminToPlanAndSave = () => {
      plan.teacherName = container.querySelector('#lpTeacher').value.trim();
      plan.schoolName = container.querySelector('#lpSchool').value.trim();
      plan.departmentName = container.querySelector('#lpDept').value.trim();
      plan.classNames = container.querySelector('#lpClasses').value.trim();
      plan.subjectName = container.querySelector('#lpSubject').value.trim();
      plan.signDate = container.querySelector('#lpSignDate').value;
      plan.approverName = container.querySelector('#lpApprover').value.trim();
      plan.options = {
        integrateDigital: container.querySelector('#lpOptDigital').checked,
        integrateAI: container.querySelector('#lpOptAI').checked,
        diffHigh: container.querySelector('#lpOptHigh').checked,
        diffSupport: container.querySelector('#lpOptSupport').checked
      };

      saveConfig({
        defaultTeacher: plan.teacherName,
        defaultSchool: plan.schoolName,
        defaultDepartment: plan.departmentName,
        defaultClasses: plan.classNames,
        defaultSubject: plan.subjectName,
        defaultApprover: plan.approverName,
        lessonPaletteId: plan.paletteId,
        lessonSignDate: plan.signDate,
        lessonIntegrateDigital: plan.options.integrateDigital,
        lessonIntegrateAI: plan.options.integrateAI,
        lessonDiffHigh: plan.options.diffHigh,
        lessonDiffSupport: plan.options.diffSupport
      });
    };

    const renderPreview = () => {
      if (!hasGenerated) return;
      elResultPanel.hidden = false;
      const pal = getPaletteById(plan.paletteId);
      elPreviewWrap.innerHTML = buildLessonPlanPreviewHtml(plan, pal);
    };

    const renderPalettes = () => {
      const grid = container.querySelector('#lpPaletteGrid');
      grid.innerHTML = LESSON_PALETTES.map(
        (pal) => `
        <button type="button" class="palette-option ${plan.paletteId === pal.id ? 'selected' : ''}" data-pal-id="${pal.id}">
          <div class="palette-swatches">
            <span style="background:#${pal.primary};"></span>
            <span style="background:#${pal.secondary};"></span>
            <span style="background:#${pal.accent};"></span>
            <span style="background:#${pal.softBg};"></span>
          </div>
          <span class="palette-name">${escapeHtml(pal.name)}</span>
        </button>`
      ).join('');

      grid.querySelectorAll('[data-pal-id]').forEach((btn) =>
        btn.addEventListener('click', () => {
          plan.paletteId = btn.dataset.palId;
          syncAdminToPlanAndSave();
          renderPalettes();
          renderPreview();
        })
      );
    };

    const renderMediaBar = () => {
      const bar = container.querySelector('#lpMediaBar');
      if (!mediaAttachment) {
        bar.hidden = true;
        bar.innerHTML = '';
        return;
      }
      bar.hidden = false;
      bar.innerHTML = `
        <span class="media-chip">
          📎 ${escapeHtml(mediaAttachment.filename)}
          <button type="button" id="lpRemoveMedia">✕</button>
        </span>`;
      bar.querySelector('#lpRemoveMedia').addEventListener('click', () => {
        mediaAttachment = null;
        renderMediaBar();
      });
    };

    // Auto-save & live update preview when admin fields or toggles change
    ['#lpTeacher', '#lpSchool', '#lpDept', '#lpClasses', '#lpSubject', '#lpSignDate', '#lpApprover', '#lpOptDigital', '#lpOptAI', '#lpOptHigh', '#lpOptSupport'].forEach(
      (sel) => {
        container.querySelector(sel).addEventListener('change', () => {
          syncAdminToPlanAndSave();
          renderPreview();
        });
      }
    );

    container.querySelector('#lpFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = await parseDocumentFile(file);
        if (parsed.kind === 'text') {
          container.querySelector('#lpRawSource').value = parsed.extractedText;
          showToast(`Đã trích xuất nội dung từ ${parsed.filename}`);
        } else {
          mediaAttachment = parsed;
          renderMediaBar();
          showToast(`Đã đính kèm tệp ${parsed.filename}`);
        }
      } catch (err) {
        setAlert(elAlert, err.message, 'error');
      } finally {
        e.target.value = '';
      }
    });

    container.querySelector('#lpBtnDemo').addEventListener('click', () => {
      syncAdminToPlanAndSave();
      const demoTeacher = plan.teacherName || 'Nguyễn Văn A';
      const demoSchool = plan.schoolName || 'TRƯỜNG THPT ĐẦM DƠI';
      const demoDept = plan.departmentName || 'TỔ TIN HỌC';
      container.querySelector('#lpTeacher').value = demoTeacher;
      container.querySelector('#lpSchool').value = demoSchool;
      container.querySelector('#lpDept').value = demoDept;
      plan = {
        ...plan,
        ...structuredClone(DEMO_PLAN),
        id: plan.id,
        schoolName: demoSchool,
        departmentName: demoDept,
        teacherName: demoTeacher
      };
      hasGenerated = true;
      renderPreview();
      showToast('Đã nạp Kế hoạch bài dạy mẫu chuẩn 5512!');
    });

    container.querySelector('#lpBtnNew').addEventListener('click', () => {
      container.querySelector('#lpRawSource').value = '';
      container.querySelector('#lpExtraPrompt').value = '';
      mediaAttachment = null;
      hasGenerated = false;
      elResultPanel.hidden = true;
      renderMediaBar();
      setAlert(elAlert, '');
    });

    container.querySelector('#lpBtnGenerate').addEventListener('click', async () => {
      syncAdminToPlanAndSave();
      const rawSource = container.querySelector('#lpRawSource').value.trim();
      const extraPrompt = container.querySelector('#lpExtraPrompt').value.trim();

      if (!rawSource && !mediaAttachment) {
        return setAlert(elAlert, 'Vui lòng tải lên tệp KHBD (.docx / .pdf) hoặc dán nội dung giáo án gốc.', 'warn');
      }

      setAlert(elAlert, 'AI đang thiết kế lại Kế hoạch bài dạy chuẩn Công văn 5512...', 'info');
      try {
        const systemPrompt = `Bạn là chuyên gia sư phạm Việt Nam, am hiểu sâu sắc Công văn 5512/BGDĐT-GDTrH.
Nhiệm vụ: Dựa trên Kế hoạch bài dạy (KHBD) gốc được cung cấp, thiết kế lại thành một KHBD hoàn chỉnh, mạch lạc, đúng cấu trúc 5512:
- Mục I. Mục tiêu (Kiến thức, Năng lực chung & đặc thù, Phẩm chất).
- Mục II. Thiết bị dạy học và học liệu.
- Mục III. Tiến trình dạy học gồm đủ 4 hoạt động: (1) Hoạt động 1: Mở đầu / Xác định vấn đề, (2) Hoạt động 2: Hình thành kiến thức mới, (3) Hoạt động 3: Luyện tập, (4) Hoạt động 4: Vận dụng. Mỗi hoạt động rõ a) Mục tiêu, b) Nội dung, c) Sản phẩm, d) Tổ chức thực hiện (đủ 4 bước: Chuyển giao nhiệm vụ, Thực hiện nhiệm vụ, Báo cáo thảo luận, Kết luận nhận định).
- Tích hợp theo lựa chọn của giáo viên:
  + Tích hợp Năng lực số: ${plan.options.integrateDigital ? 'CÓ — viết rõ năng lực số trong Mục tiêu (digitalCompetency) và lồng ghép cụ thể vào digitalOrAiNote của các hoạt động.' : 'KHÔNG — để trống digitalCompetency.'}
  + Tích hợp Năng lực AI: ${plan.options.integrateAI ? 'CÓ — viết rõ năng lực sử dụng/đánh giá AI an toàn, có trách nhiệm trong Mục tiêu (aiCompetency) và lồng ghép vào digitalOrAiNote.' : 'KHÔNG — để trống aiCompetency.'}
  + Phân hóa Học sinh Giỏi/Khá: ${plan.options.diffHigh ? 'CÓ — ghi rõ nhiệm vụ nâng cao/mở rộng trong diffHigh của từng hoạt động và differentiationSummary.highAchievers.' : 'KHÔNG — để trống diffHigh và highAchievers.'}
  + Phân hóa Học sinh Yếu: ${plan.options.diffSupport ? 'CÓ — ghi rõ hướng dẫn từng bước/phiếu hỗ trợ trong diffSupport của từng hoạt động và differentiationSummary.supportNeeded.' : 'KHÔNG — để trống diffSupport và supportNeeded.'}`;

        const userPrompt = `Môn: ${plan.subjectName} | Lớp: ${plan.classNames}
${extraPrompt ? `Yêu cầu bổ sung của GV: ${extraPrompt}\n` : ''}
Nội dung KHBD gốc:
${rawSource || '(Đọc từ tệp PDF đính kèm)'}`;

        const res = await callAI({
          systemPrompt,
          userPrompt,
          mediaAttachment,
          expectJson: true,
          responseSchema: SCHEMA_KHBD_5512,
          temperature: 0.3,
          thinkingBudget: 512,
          maxOutputTokens: 8192
        });

        plan = {
          ...plan,
          lessonTitle: res.lessonTitle || 'Kế hoạch bài dạy',
          duration: res.duration || '2 tiết',
          objectives: res.objectives || plan.objectives,
          materials: res.materials || '',
          activities: Array.isArray(res.activities) ? res.activities : [],
          differentiationSummary: res.differentiationSummary || { highAchievers: '', supportNeeded: '' },
          homework: res.homework || ''
        };
        hasGenerated = true;
        renderPreview();
        await saveLessonPlan(plan);
        setAlert(elAlert, 'Đã thiết kế xong KHBD chuẩn Công văn 5512 và tự động lưu vào Kho!', 'success');
      } catch (err) {
        setAlert(elAlert, err.message, 'error');
      }
    });

    container.querySelector('#lpBtnSaveVault').addEventListener('click', async () => {
      syncAdminToPlanAndSave();
      await saveLessonPlan(plan);
      showToast('Đã lưu KHBD vào Kho lưu trữ!');
    });

    container.querySelector('#lpBtnExportDocx').addEventListener('click', () => {
      syncAdminToPlanAndSave();
      exportLessonPlanToDocx(plan, getPaletteById(plan.paletteId));
    });

    container.querySelector('#lpBtnExportPdf').addEventListener('click', () => {
      syncAdminToPlanAndSave();
      printLessonPlanToPdf(plan, getPaletteById(plan.paletteId));
    });

    renderPalettes();
    renderMediaBar();
    if (hasGenerated) renderPreview();
  }
};
