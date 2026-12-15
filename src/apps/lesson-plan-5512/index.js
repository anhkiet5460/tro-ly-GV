// ============================================================================
// APP 03: THIẾT KẾ KẾ HOẠCH BÀI DẠY THEO CÔNG VĂN 5512
// - Cấu hình & chuẩn hóa Khung năng lực ATM theo từng Khối / từng Bài
// - Xem trước mẫu giáo án chuẩn theo cấu hình của giáo viên từ đầu
// - Giữ nguyên nội dung KHBD gốc, chỉ tích hợp thêm các nội dung GV tích chọn
// ============================================================================

import { getConfig, saveConfig } from '../../core/config.js';
import { callAI } from '../../core/aiClient.js';
import { getPrompt } from '../../core/prompts.js';
import { saveLessonPlan, getAllOlmSets } from '../../core/storage.js';
import { parseDocumentFile, fileToDataUrl } from '../../core/fileParser.js';
import { uid, escapeHtml, showToast, setAlert, openModal, closeModal } from '../../core/ui.js';
import { buildOlmPlainText } from '../olm-normalizer/exporter.js';
import { LESSON_PALETTES, getPaletteById } from './palettes.js';
import { OFFICIAL_ATM_FRAMEWORK_BY_GRADE, SAMPLE_TEACHER_KHBD_11 } from './atmData.js';
import {
  buildStandardTemplatePlan,
  buildLessonPlanPreviewHtml,
  exportLessonPlanToDocx,
  printLessonPlanToPdf
} from './exporter.js';

const SCHEMA_ATM_NORMALIZE = {
  type: 'OBJECT',
  properties: {
    'Khối 10': {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          lessonTopic: { type: 'STRING' },
          indicators: { type: 'STRING' }
        },
        required: ['lessonTopic', 'indicators']
      }
    },
    'Khối 11': {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          lessonTopic: { type: 'STRING' },
          indicators: { type: 'STRING' }
        },
        required: ['lessonTopic', 'indicators']
      }
    },
    'Khối 12': {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          lessonTopic: { type: 'STRING' },
          indicators: { type: 'STRING' }
        },
        required: ['lessonTopic', 'indicators']
      }
    }
  },
  required: ['Khối 10', 'Khối 11', 'Khối 12']
};

const SCHEMA_STEP1_ANALYSIS = {
  type: 'OBJECT',
  properties: {
    lessonTitle: { type: 'STRING' },
    duration: { type: 'STRING' },
    mainTopics: { type: 'STRING' },
    detectedFormat: { type: 'STRING' },
    existingActivities: { type: 'ARRAY', items: { type: 'STRING' } },
    integrationNotes: { type: 'STRING' }
  },
  required: ['lessonTitle', 'duration', 'mainTopics', 'detectedFormat', 'existingActivities', 'integrationNotes']
};

const SCHEMA_STEP2_ATM = {
  type: 'OBJECT',
  properties: {
    hasMatch: { type: 'BOOLEAN' },
    matchedTopic: { type: 'STRING' },
    atmCode: { type: 'STRING' },
    nlsCode: { type: 'STRING' },
    reasoning: { type: 'STRING' },
    integrationPlan: { type: 'STRING' }
  },
  required: ['hasMatch', 'matchedTopic', 'atmCode', 'nlsCode', 'reasoning', 'integrationPlan']
};

const SCHEMA_WOVEN_5512 = {
  type: 'OBJECT',
  properties: {
    topicTitle: { type: 'STRING' },
    lessonTitle: { type: 'STRING' },
    duration: { type: 'STRING' },
    objectives: {
      type: 'OBJECT',
      properties: {
        knowledge: { type: 'STRING' },
        competencies: { type: 'STRING' },
        atmCompetency: { type: 'STRING' },
        digitalCompetency: { type: 'STRING' },
        aiCompetency: { type: 'STRING' },
        qualities: { type: 'STRING' }
      },
      required: ['knowledge', 'competencies', 'atmCompetency', 'digitalCompetency', 'aiCompetency', 'qualities']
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
          organizationStyle: { type: 'STRING' },
          tableHeaders: { type: 'ARRAY', items: { type: 'STRING' } },
          organizationRows: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                col1: { type: 'STRING' },
                col2: { type: 'STRING' },
                col3: { type: 'STRING' }
              },
              required: ['col1', 'col2', 'col3']
            }
          },
          organization: { type: 'STRING' }
        },
        required: [
          'name',
          'objective',
          'content',
          'product',
          'organizationStyle',
          'tableHeaders',
          'organizationRows',
          'organization'
        ]
      }
    },
    homework: { type: 'STRING' },
    extraSections: { type: 'STRING' }
  },
  required: [
    'topicTitle',
    'lessonTitle',
    'duration',
    'objectives',
    'materials',
    'activities',
    'homework',
    'extraSections'
  ]
};

const DEMO_ATM_BY_GRADE = {
  'Khối 10': [
    {
      lessonTopic: 'Bài: Thông tin và xử lý thông tin / Dữ liệu số',
      indicators: 'Nhận biết rủi ro rò rỉ thông tin cá nhân khi chia sẻ dữ liệu; biết đặt mật khẩu mạnh.'
    },
    {
      lessonTopic: 'Bài: Mạng máy tính và Internet / An toàn trên không gian mạng',
      indicators: 'Phân biệt được tin giả, liên kết lừa đảo (phishing); thực hiện quy tắc ứng xử an toàn khi tham gia mạng xã hội.'
    },
    {
      lessonTopic: 'Bài: Cấu trúc lặp / Lập trình Python cơ bản',
      indicators: 'Kiểm soát dữ liệu đầu vào hợp lệ để tránh lỗi treo/tràn chương trình; không sao chép mã nguồn không rõ nguồn gốc.'
    }
  ],
  'Khối 11': [
    {
      lessonTopic: 'Bài: Hệ quản trị CSDL & Bảo mật dữ liệu',
      indicators: 'Hiểu nguyên tắc phân quyền truy cập, sao lưu dữ liệu và bảo vệ dữ liệu người dùng.'
    },
    {
      lessonTopic: 'Bài: Lưu trữ và chia sẻ tệp trực tuyến',
      indicators: 'Thiết lập đúng quyền xem/chỉnh sửa khi chia sẻ tài liệu đám mây; bật xác thực 2 yếu tố (2FA).'
    }
  ],
  'Khối 12': [
    {
      lessonTopic: 'Bài: Kết nối mạng & Thiết bị thông minh',
      indicators: 'Cấu hình an toàn kết nối Wi-Fi, nhận diện nguy cơ khi dùng mạng công cộng và thiết bị IoT.'
    },
    {
      lessonTopic: 'Bài: Trí tuệ nhân tạo và Đạo đức số',
      indicators: 'Sử dụng AI có trách nhiệm, bảo mật thông tin nhạy cảm khi nhập prompt, kiểm chứng tính chính xác.'
    }
  ]
};

const DEMO_ORIGINAL_KHBD = `I. MỤC TIÊU
1. Kiến thức: Hiểu cú pháp và hoạt động của câu lệnh lặp for và while trong Python.
2. Năng lực: Viết được chương trình sử dụng vòng lặp giải bài toán tính tổng, đếm số.
3. Phẩm chất: Chăm chỉ, cẩn thận khi kiểm tra điều kiện dừng.

II. THIẾT BỊ DẠY HỌC
- Máy chiếu, phòng máy thực hành Python 3, SGK Tin học 10.

III. TIẾN TRÌNH DẠY HỌC
Hoạt động 1: Mở đầu (5 phút)
- GV đặt câu hỏi: Làm thế nào để in ra 1000 dòng chữ mà không phải gõ 1000 lệnh print()?
- HS thảo luận cặp đôi và trả lời.

Hoạt động 2: Hình thành kiến thức mới (15 phút)
- GV giới thiệu cú pháp for i in range(...) và while <điều kiện>.
- HS chạy thử ví dụ trên máy tính và rút ra nhận xét.

Hoạt động 3: Luyện tập (15 phút)
- HS viết chương trình tính tổng các số chẵn từ 1 đến N.
- GV nhận xét và sửa lỗi cho HS.

Hoạt động 4: Vận dụng (10 phút)
- HS làm bài tập mô phỏng lãi suất kép tại nhà.`;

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
          mode: 'template',
          headerStyle: cfg.lessonHeaderStyle || 'dam-doi',
          schoolName: cfg.defaultSchool || 'TRƯỜNG THPT ĐẦM DƠI',
          departmentName: cfg.defaultDepartment || 'TỔ: TIN HỌC – NGOẠI NGỮ',
          teacherName: cfg.defaultTeacher || 'Tiêu Anh Kiệt',
          gradeLevel: cfg.lessonGrade || 'Khối 10',
          classNames: cfg.defaultClasses || '10A1, 10A9',
          subjectName: cfg.defaultSubject || 'Tin học',
          duration: '2 tiết',
          location: cfg.defaultLocation || 'Đầm Dơi',
          signDate: cfg.lessonSignDate || todayIso,
          approverTitle: cfg.defaultApproverTitle || 'Tổ phó ký duyệt',
          approverName: cfg.defaultApprover || 'Lê Quang Hoài',
          signatureDataUrl: cfg.teacherSignatureDataUrl || '',
          paletteId: cfg.lessonPaletteId || 'navy-academic',
          options: {
            integrateATM: cfg.lessonIntegrateATM ?? true,
            integrateDigital: cfg.lessonIntegrateDigital ?? true,
            integrateAI: cfg.lessonIntegrateAI ?? true,
            diffHigh: cfg.lessonDiffHigh ?? true,
            diffSupport: cfg.lessonDiffSupport ?? true
          },
          topicTitle: '',
          lessonTitle: '',
          originalContent: '',
          extractedImages: {}
        };
    if (!plan.extractedImages) plan.extractedImages = {};
    if (!plan.headerStyle) plan.headerStyle = cfg.lessonHeaderStyle || 'dam-doi';
    if (plan.signatureDataUrl === undefined) plan.signatureDataUrl = cfg.teacherSignatureDataUrl || '';
    if (!plan.location) plan.location = cfg.defaultLocation || 'Đầm Dơi';
    if (!plan.approverTitle) plan.approverTitle = cfg.defaultApproverTitle || 'Tổ phó ký duyệt';

    let atmFrameworkByGrade = structuredClone(
      cfg.atmFrameworkByGrade &&
        (cfg.atmFrameworkByGrade['Khối 10']?.length ||
          cfg.atmFrameworkByGrade['Khối 11']?.length ||
          cfg.atmFrameworkByGrade['Khối 12']?.length)
        ? cfg.atmFrameworkByGrade
        : OFFICIAL_ATM_FRAMEWORK_BY_GRADE
    );
    let activeAtmTab = plan.gradeLevel || 'Khối 10';
    let mediaAttachment = null;
    let showPreview = Boolean(incoming);

    container.innerHTML = `
      <!-- PANEL 1: ATM COMPETENCY FRAMEWORK CONFIGURATION & NORMALIZATION -->
      <details class="details-box" style="margin-bottom:16px;" id="lpAtmConfigBox">
        <summary>🛡️ Cấu hình &amp; Chuẩn hóa Khung năng lực ATM theo từng Khối / Bài học (Lưu dùng lâu dài)</summary>
        <div class="details-inner form-stack">
          <div class="row-between">
            <span class="hint">Đưa nội dung năng lực ATM vào đây (dán văn bản hoặc tải .docx / .pdf / .txt). AI sẽ phân tích và chuẩn hóa theo từng bài cho từng khối (10, 11, 12).</span>
            <div class="inline-actions">
              <button type="button" class="btn btn-amber btn-sm" id="lpBtnDemoAtm">★ Nạp khung ATM mẫu</button>
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                📎 Tải khung ATM
                <input type="file" id="lpAtmFile" accept=".docx,.pdf,.txt,.md" hidden />
              </label>
            </div>
          </div>
          <textarea id="lpAtmRaw" rows="3" placeholder="Dán nội dung khung năng lực ATM cần chuẩn hóa theo từng khối...">${escapeHtml(cfg.atmFrameworkRaw || '')}</textarea>
          <div class="row-between">
            <div class="mode-group" id="lpAtmGradeTabs">
              <button type="button" class="mode-btn ${activeAtmTab === 'Khối 10' ? 'active' : ''}" data-atm-grade="Khối 10">Khối 10</button>
              <button type="button" class="mode-btn ${activeAtmTab === 'Khối 11' ? 'active' : ''}" data-atm-grade="Khối 11">Khối 11</button>
              <button type="button" class="mode-btn ${activeAtmTab === 'Khối 12' ? 'active' : ''}" data-atm-grade="Khối 12">Khối 12</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="lpBtnNormalizeAtm">⚡ Phân tích &amp; Chuẩn hóa khung ATM</button>
          </div>
          <div class="alert" id="lpAtmAlert" hidden></div>
          <div class="table-wrap max-h-260">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:34%;">Bài học / Chủ đề</th>
                  <th>Nội dung năng lực ATM đã chuẩn hóa</th>
                </tr>
              </thead>
              <tbody id="lpAtmTbody"></tbody>
            </table>
          </div>
        </div>
      </details>

      <!-- PANEL 2: ADMIN INFO, PALETTE, OPTIONS & ORIGINAL KHBD -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Thiết kế &amp; Tích hợp Kế hoạch bài dạy (Công văn 5512)</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="lpBtnPreviewTemplate">👁 Xem trước mẫu giáo án chuẩn</button>
            <button type="button" class="btn btn-amber btn-sm" id="lpBtnDemoKhbd">★ Nạp KHBD gốc mẫu</button>
          </div>
        </div>
        <div class="panel-body form-stack">
          <div class="form-grid-3">
            <div class="field">
              <label for="lpHeaderStyle">Mẫu đầu trang giáo án</label>
              <select id="lpHeaderStyle">
                <option value="dam-doi" ${plan.headerStyle === 'dam-doi' ? 'selected' : ''}>Mẫu THPT Đầm Dơi (Trường / Tổ / GV)</option>
                <option value="quoc-hieu" ${plan.headerStyle === 'quoc-hieu' ? 'selected' : ''}>Mẫu có Quốc hiệu (Cộng hòa XHCN VN)</option>
              </select>
            </div>
            <div class="field">
              <label for="lpSchool">Trường / Đơn vị</label>
              <input type="text" id="lpSchool" value="${escapeHtml(plan.schoolName)}" placeholder="TRƯỜNG THPT ĐẦM DƠI" />
            </div>
            <div class="field">
              <label for="lpDept">Tổ chuyên môn</label>
              <input type="text" id="lpDept" value="${escapeHtml(plan.departmentName)}" placeholder="TỔ: TIN HỌC – NGOẠI NGỮ" />
            </div>
          </div>

          <div class="form-grid-3">
            <div class="field">
              <label for="lpTeacher">Họ và tên giáo viên</label>
              <input type="text" id="lpTeacher" value="${escapeHtml(plan.teacherName)}" placeholder="Tiêu Anh Kiệt" />
            </div>
            <div class="field">
              <label for="lpGrade">Khối lớp (để đối chiếu ATM)</label>
              <select id="lpGrade">
                <option value="Khối 10" ${plan.gradeLevel === 'Khối 10' ? 'selected' : ''}>Khối 10</option>
                <option value="Khối 11" ${plan.gradeLevel === 'Khối 11' ? 'selected' : ''}>Khối 11</option>
                <option value="Khối 12" ${plan.gradeLevel === 'Khối 12' ? 'selected' : ''}>Khối 12</option>
              </select>
            </div>
            <div class="field">
              <label for="lpClasses">Lớp dạy &amp; Môn học</label>
              <div class="inline-actions" style="flex-wrap:nowrap;">
                <input type="text" id="lpSubject" value="${escapeHtml(plan.subjectName)}" placeholder="Tin học" style="flex:1;" />
                <input type="text" id="lpClasses" value="${escapeHtml(plan.classNames)}" placeholder="10A1, 10A9" style="flex:1.2;" />
              </div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:14px;">
            <div class="field">
              <label for="lpLocation">Địa danh ký</label>
              <input type="text" id="lpLocation" value="${escapeHtml(plan.location)}" placeholder="Đầm Dơi" />
            </div>
            <div class="field">
              <label for="lpSignDate">Ngày ký tên</label>
              <input type="date" id="lpSignDate" value="${escapeHtml(plan.signDate || todayIso)}" />
            </div>
            <div class="field">
              <label for="lpApproverTitle">Chức danh người duyệt</label>
              <input type="text" id="lpApproverTitle" value="${escapeHtml(plan.approverTitle)}" placeholder="Tổ phó ký duyệt" />
            </div>
            <div class="field">
              <label for="lpApprover">Họ tên người duyệt</label>
              <input type="text" id="lpApprover" value="${escapeHtml(plan.approverName)}" placeholder="Lê Quang Hoài" />
            </div>
          </div>

          <div class="row-between" style="padding:10px 12px;border:1px dashed var(--border-strong);border-radius:4px;background:var(--surface-subtle);">
            <div class="inline-actions">
              <strong style="font-size:13px;">✍️ Ảnh chữ ký giáo viên (tự động chèn vào cuối giáo án):</strong>
              <span id="lpSigPreviewWrap"></span>
            </div>
            <div class="inline-actions">
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                📎 Tải ảnh chữ ký (.png / .jpg)
                <input type="file" id="lpSigFile" accept=".png,.jpg,.jpeg,.webp" hidden />
              </label>
              <button type="button" class="btn btn-danger btn-sm" id="lpBtnRemoveSig" ${plan.signatureDataUrl ? '' : 'hidden'}>Xóa chữ ký</button>
            </div>
          </div>

          <div class="row-between" style="padding:8px 12px;border:1px solid var(--grid-line);border-radius:4px;background:var(--surface-subtle);">
            <div class="inline-actions" id="lpClassProfilesBar">
              <strong style="font-size:12.5px;">📚 Phân công lớp đã lưu:</strong>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="lpBtnSaveClassProfile">+ Lưu phân công hiện tại</button>
          </div>

          <div class="field">
            <label>Bộ màu sắc thiết kế giáo án (Xem trước, .docx &amp; PDF)</label>
            <div class="palette-grid" id="lpPaletteGrid"></div>
          </div>

          <div class="field">
            <label>Các nội dung giáo viên tích chọn để tích hợp thêm vào KHBD</label>
            <div class="toggle-grid">
              <label class="toggle-card">
                <input type="checkbox" id="lpOptATM" ${plan.options.integrateATM ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">🛡️ Tích hợp Năng lực ATM</div>
                  <div class="toggle-card-desc">AI đối chiếu Khung năng lực ATM đã cấu hình theo đúng Khối &amp; Bài để tích hợp vào KHBD gốc.</div>
                </div>
              </label>
              <label class="toggle-card">
                <input type="checkbox" id="lpOptDigital" ${plan.options.integrateDigital ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">💻 Tích hợp Năng lực số</div>
                  <div class="toggle-card-desc">Bổ sung mục tiêu &amp; hoạt động rèn luyện năng lực số phù hợp với bài dạy.</div>
                </div>
              </label>
              <label class="toggle-card">
                <input type="checkbox" id="lpOptAI" ${plan.options.integrateAI ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">🤖 Tích hợp Năng lực AI</div>
                  <div class="toggle-card-desc">Thêm hoạt động ứng dụng và kiểm chứng AI an toàn, có trách nhiệm.</div>
                </div>
              </label>
              <label class="toggle-card">
                <input type="checkbox" id="lpOptHigh" ${plan.options.diffHigh ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">🌟 Phân hóa Học sinh Giỏi / Khá</div>
                  <div class="toggle-card-desc">Bổ sung nhiệm vụ mở rộng, nâng cao cho học sinh khá giỏi.</div>
                </div>
              </label>
              <label class="toggle-card">
                <input type="checkbox" id="lpOptSupport" ${plan.options.diffSupport ? 'checked' : ''} />
                <div>
                  <div class="toggle-card-title">🤝 Phân hóa Học sinh Yếu / Cần hỗ trợ</div>
                  <div class="toggle-card-desc">Bổ sung gợi ý từng bước, khung hỗ trợ cho học sinh yếu.</div>
                </div>
              </label>
            </div>
          </div>

          <hr class="hr-line" />

          <div class="media-bar" id="lpMediaBar" hidden></div>
          <div class="field">
            <div class="field-head">
              <label for="lpRawSource">Kế hoạch bài dạy gốc <span class="hint">(Hệ thống phân tích cấu trúc sẵn có, giữ nguyên nội dung cốt lõi và lồng ghép tự nhiên các mục đã chọn)</span></label>
              <div class="inline-actions">
                <button type="button" class="btn btn-secondary btn-sm" id="lpBtnImportOlm">📥 Chèn câu hỏi OLM từ Kho</button>
                <button type="button" class="btn btn-secondary btn-sm" id="lpBtnSendOlm">📤 Tách trắc nghiệm sang OLM →</button>
                <label class="btn btn-primary btn-sm" style="cursor:pointer;">
                  📎 Đính kèm KHBD (.docx / .pdf / .txt)
                  <input type="file" id="lpFileInput" accept=".docx,.pdf,.txt,.md" hidden />
                </label>
              </div>
            </div>
            <textarea id="lpRawSource" rows="6" placeholder="Tải lên tệp KHBD .docx / .pdf có sẵn hoặc dán nội dung KHBD gốc vào đây...">${escapeHtml(plan.originalContent || '')}</textarea>
          </div>

          <div class="row-between">
            <span class="hint">Quy trình 3 bước: (1) Phân tích giáo án gốc → (2) Suy nghĩ tích hợp ATM → (3) Lồng ghép &amp; định dạng danh sách.</span>
            <button type="button" class="btn btn-emerald" id="lpBtnGenerate">⚡ Thực hiện 3 bước soạn KHBD bằng AI</button>
          </div>
          <div class="alert" id="lpAlert" hidden></div>
          <div class="alert alert-info" id="lpPipelineSummary" hidden></div>
        </div>
      </div>

      <!-- PANEL 3: LIVE PREVIEW & EXPORT -->
      <div class="panel" id="lpResultPanel" ${showPreview ? '' : 'hidden'}>
        <div class="panel-header">
          <h2 class="panel-title" id="lpPreviewTitle">Xem trước Kế hoạch bài dạy (Công văn 5512)</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-amber btn-sm" id="lpBtnInlineEdit">✏️ Sửa trực tiếp trên bản xem trước</button>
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
    const elPipelineBox = container.querySelector('#lpPipelineSummary');
    const elAtmAlert = container.querySelector('#lpAtmAlert');
    const elResultPanel = container.querySelector('#lpResultPanel');
    const elPreviewWrap = container.querySelector('#lpPreviewWrap');
    const elPreviewTitle = container.querySelector('#lpPreviewTitle');

    const syncAdminToPlanAndSave = () => {
      plan.headerStyle = container.querySelector('#lpHeaderStyle').value;
      plan.teacherName = container.querySelector('#lpTeacher').value.trim();
      plan.schoolName = container.querySelector('#lpSchool').value.trim();
      plan.departmentName = container.querySelector('#lpDept').value.trim();
      plan.gradeLevel = container.querySelector('#lpGrade').value;
      plan.classNames = container.querySelector('#lpClasses').value.trim();
      plan.subjectName = container.querySelector('#lpSubject').value.trim();
      plan.location = container.querySelector('#lpLocation').value.trim();
      plan.signDate = container.querySelector('#lpSignDate').value;
      plan.approverTitle = container.querySelector('#lpApproverTitle').value.trim();
      plan.approverName = container.querySelector('#lpApprover').value.trim();
      plan.options = {
        integrateATM: container.querySelector('#lpOptATM').checked,
        integrateDigital: container.querySelector('#lpOptDigital').checked,
        integrateAI: container.querySelector('#lpOptAI').checked,
        diffHigh: container.querySelector('#lpOptHigh').checked,
        diffSupport: container.querySelector('#lpOptSupport').checked
      };

      saveConfig({
        lessonHeaderStyle: plan.headerStyle,
        defaultTeacher: plan.teacherName,
        defaultSchool: plan.schoolName,
        defaultDepartment: plan.departmentName,
        lessonGrade: plan.gradeLevel,
        defaultClasses: plan.classNames,
        defaultSubject: plan.subjectName,
        defaultLocation: plan.location,
        defaultApproverTitle: plan.approverTitle,
        defaultApprover: plan.approverName,
        teacherSignatureDataUrl: plan.signatureDataUrl || '',
        lessonPaletteId: plan.paletteId,
        lessonSignDate: plan.signDate,
        lessonIntegrateATM: plan.options.integrateATM,
        lessonIntegrateDigital: plan.options.integrateDigital,
        lessonIntegrateAI: plan.options.integrateAI,
        lessonDiffHigh: plan.options.diffHigh,
        lessonDiffSupport: plan.options.diffSupport,
        atmFrameworkRaw: container.querySelector('#lpAtmRaw').value,
        atmFrameworkByGrade
      });
    };

    const renderSigPreview = () => {
      const wrap = container.querySelector('#lpSigPreviewWrap');
      const rmBtn = container.querySelector('#lpBtnRemoveSig');
      if (plan.signatureDataUrl) {
        wrap.innerHTML = `<img src="${plan.signatureDataUrl}" alt="Chữ ký" style="height:34px;border:1px solid var(--border);background:#fff;padding:2px 6px;border-radius:3px;" />`;
        rmBtn.hidden = false;
      } else {
        wrap.innerHTML = '<span class="hint">Chưa tải ảnh chữ ký</span>';
        rmBtn.hidden = true;
      }
    };

    const renderAtmTable = () => {
      const rows = atmFrameworkByGrade[activeAtmTab] || [];
      const tbody = container.querySelector('#lpAtmTbody');
      tbody.innerHTML = rows.length
        ? rows
            .map(
              (r) => `
            <tr>
              <td>
                <strong>${escapeHtml(r.lessonTopic)}</strong>
                ${r.atmCode || r.nlsCode ? `<div class="hint" style="margin-top:3px;"><code>${escapeHtml(r.atmCode || '')}</code> ${r.nlsCode ? `• NLS: <code>${escapeHtml(r.nlsCode)}</code>` : ''}</div>` : ''}
              </td>
              <td>${escapeHtml(r.indicators)}</td>
            </tr>`
            )
            .join('')
        : `<tr><td colspan="2" class="hint" style="text-align:center;">Chưa có dữ liệu ATM cho ${escapeHtml(activeAtmTab)}. Hãy dán nội dung và bấm "Phân tích &amp; Chuẩn hóa khung ATM" hoặc "Nạp khung ATM mẫu".</td></tr>`;
    };

    const renderPreview = () => {
      if (!showPreview) return;
      elResultPanel.hidden = false;
      const pal = getPaletteById(plan.paletteId);
      const targetPlan = plan.mode === 'template' ? buildStandardTemplatePlan(plan) : plan;
      elPreviewTitle.textContent =
        plan.mode === 'template'
          ? 'Xem trước Mẫu giáo án chuẩn (Theo cấu hình hiện tại)'
          : 'Xem trước KHBD 5512 (Đã lồng ghép tự nhiên trên nền giáo án gốc)';
      elPreviewWrap.innerHTML = buildLessonPlanPreviewHtml(targetPlan, pal);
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

    // ATM Events
    container.querySelector('#lpAtmGradeTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-atm-grade]');
      if (!btn) return;
      activeAtmTab = btn.dataset.atmGrade;
      container.querySelectorAll('#lpAtmGradeTabs .mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderAtmTable();
    });

    container.querySelector('#lpBtnDemoAtm').addEventListener('click', () => {
      atmFrameworkByGrade = structuredClone(OFFICIAL_ATM_FRAMEWORK_BY_GRADE);
      container.querySelector('#lpAtmRaw').value =
        'Khung năng lực An toàn mạng (ATM) & Năng lực số (NLS) chuẩn Phụ lục 6 THPT (Khối 10, 11, 12).';
      syncAdminToPlanAndSave();
      renderAtmTable();
      showToast('Đã nạp Khung năng lực ATM chuẩn Phụ lục 6 cho Khối 10, 11, 12!');
    });

    container.querySelector('#lpAtmFile').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = await parseDocumentFile(file);
        if (parsed.kind === 'text') {
          container.querySelector('#lpAtmRaw').value = parsed.extractedText;
          showToast(`Đã đọc khung ATM từ ${parsed.filename}`);
        } else {
          setAlert(elAtmAlert, 'Vui lòng dùng tệp văn bản (.docx, .txt, .md) cho khung ATM hoặc dán nội dung trực tiếp.', 'warn');
        }
      } catch (err) {
        setAlert(elAtmAlert, err.message, 'error');
      } finally {
        e.target.value = '';
      }
    });

    container.querySelector('#lpBtnNormalizeAtm').addEventListener('click', async () => {
      const rawAtm = container.querySelector('#lpAtmRaw').value.trim();
      if (!rawAtm) return setAlert(elAtmAlert, 'Vui lòng nhập hoặc tải nội dung năng lực ATM trước.', 'warn');
      setAlert(elAtmAlert, 'AI đang phân tích và chuẩn hóa khung năng lực ATM theo từng bài cho từng khối...', 'info');
      try {
        const res = await callAI({
          systemPrompt: getPrompt('normalize_atm'),
          userPrompt: rawAtm,
          expectJson: true,
          responseSchema: SCHEMA_ATM_NORMALIZE,
          temperature: 0.2,
          maxOutputTokens: 4096
        });
        atmFrameworkByGrade = {
          'Khối 10': res['Khối 10'] || [],
          'Khối 11': res['Khối 11'] || [],
          'Khối 12': res['Khối 12'] || []
        };
        syncAdminToPlanAndSave();
        renderAtmTable();
        setAlert(elAtmAlert, 'Đã chuẩn hóa và lưu Khung năng lực ATM theo từng khối!', 'success');
      } catch (err) {
        setAlert(elAtmAlert, err.message, 'error');
      }
    });

    // Live sync when teacher edits metadata or toggles
    [
      '#lpHeaderStyle', '#lpTeacher', '#lpSchool', '#lpDept', '#lpGrade', '#lpClasses', '#lpSubject',
      '#lpLocation', '#lpSignDate', '#lpApproverTitle', '#lpApprover',
      '#lpOptATM', '#lpOptDigital', '#lpOptAI', '#lpOptHigh', '#lpOptSupport'
    ].forEach((sel) => {
      container.querySelector(sel).addEventListener('change', () => {
        syncAdminToPlanAndSave();
        renderPreview();
      });
    });

    container.querySelector('#lpSigFile').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        plan.signatureDataUrl = await fileToDataUrl(file);
        syncAdminToPlanAndSave();
        renderSigPreview();
        renderPreview();
        showToast('Đã lưu ảnh chữ ký giáo viên!');
      } catch (err) {
        showToast(err.message);
      } finally {
        e.target.value = '';
      }
    });

    container.querySelector('#lpBtnRemoveSig').addEventListener('click', () => {
      plan.signatureDataUrl = '';
      syncAdminToPlanAndSave();
      renderSigPreview();
      renderPreview();
      showToast('Đã xóa ảnh chữ ký.');
    });

    // Preview standard template configured from start
    container.querySelector('#lpBtnPreviewTemplate').addEventListener('click', () => {
      syncAdminToPlanAndSave();
      plan.mode = 'template';
      showPreview = true;
      renderPreview();
      elResultPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      showToast('Đang hiển thị mẫu giáo án chuẩn theo cấu hình của bạn.');
    });

    container.querySelector('#lpBtnDemoKhbd').addEventListener('click', () => {
      container.querySelector('#lpRawSource').value = SAMPLE_TEACHER_KHBD_11;
      plan.originalContent = SAMPLE_TEACHER_KHBD_11;
      container.querySelector('#lpGrade').value = 'Khối 11';
      plan.gradeLevel = 'Khối 11';
      showToast('Đã nạp giáo án mẫu Ôn tập Tin học 11!');
    });

    container.querySelector('#lpFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = await parseDocumentFile(file);
        if (parsed.kind === 'text') {
          container.querySelector('#lpRawSource').value = parsed.extractedText;
          plan.originalContent = parsed.extractedText;
          plan.extractedImages = parsed.extractedImages || {};
          const imgCount = Object.keys(plan.extractedImages).length;
          showToast(
            imgCount
              ? `Đã đọc KHBD gốc từ ${parsed.filename} và trích xuất ${imgCount} ảnh minh họa!`
              : `Đã đọc KHBD gốc từ ${parsed.filename}`
          );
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

    // 3-Step AI Pipeline: (1) Analyze original -> (2) Reason ATM -> (3) Weave & Format as lists
    container.querySelector('#lpBtnGenerate').addEventListener('click', async () => {
      syncAdminToPlanAndSave();
      const rawSource = container.querySelector('#lpRawSource').value.trim();
      if (!rawSource && !mediaAttachment) {
        return setAlert(elAlert, 'Vui lòng đính kèm tệp KHBD gốc hoặc dán nội dung giáo án vào ô bên trên.', 'warn');
      }

      const opts = plan.options;
      elPipelineBox.hidden = true;

      try {
        // BƯỚC 1: PHÂN TÍCH NỘI DUNG GIÁO ÁN GỐC
        setAlert(elAlert, 'Bước 1/3: AI đang phân tích nội dung và cấu trúc giáo án gốc...', 'info');
        const step1 = await callAI({
          systemPrompt: getPrompt('analyze_khbd_step1'),
          userPrompt: `Môn: ${plan.subjectName} | Khối: ${plan.gradeLevel}\nNội dung giáo án gốc:\n${rawSource || '(Đọc từ tệp PDF đính kèm)'}`,
          mediaAttachment,
          expectJson: true,
          responseSchema: SCHEMA_STEP1_ANALYSIS,
          temperature: 0.2,
          thinkingBudget: 256,
          maxOutputTokens: 2048
        });

        // BƯỚC 2: SUY NGHĨ TÍCH HỢP NỘI DUNG ATM (NẾU KHUNG NĂNG LỰC CÓ TÍCH HỢP CHO BÀI HIỆN TẠI)
        let step2 = {
          hasMatch: false,
          matchedTopic: '',
          atmCode: '',
          nlsCode: '',
          reasoning: 'Giáo viên không chọn tích hợp ATM.',
          integrationPlan: ''
        };
        const gradeAtmItems = atmFrameworkByGrade[plan.gradeLevel] || [];

        if (opts.integrateATM) {
          setAlert(elAlert, `Bước 2/3: AI đang đối chiếu bài học với Khung năng lực ATM (${plan.gradeLevel})...`, 'info');
          if (!gradeAtmItems.length) {
            step2.reasoning = `Chưa có dữ liệu Khung ATM cho ${plan.gradeLevel}.`;
          } else {
            step2 = await callAI({
              systemPrompt: getPrompt('think_atm_step2', { gradeLevel: plan.gradeLevel }),
              userPrompt: `Kết quả phân tích Bước 1:\n${JSON.stringify(step1, null, 2)}\n\nKhung năng lực ATM của ${plan.gradeLevel}:\n${JSON.stringify(gradeAtmItems, null, 2)}`,
              expectJson: true,
              responseSchema: SCHEMA_STEP2_ATM,
              temperature: 0.2,
              thinkingBudget: 512,
              maxOutputTokens: 2048
            });
          }
        }

        // Hiển thị tóm tắt Bước 1 & Bước 2 cho giáo viên
        elPipelineBox.hidden = false;
        elPipelineBox.innerHTML =
          `<strong>Kết quả Bước 1 (Phân tích giáo án):</strong> ${escapeHtml(step1.lessonTitle)} (${escapeHtml(step1.duration)}) — ${(step1.existingActivities || []).length} hoạt động gốc.\n` +
          `<strong>Kết quả Bước 2 (Suy nghĩ tích hợp ATM):</strong> ${
            step2.hasMatch
              ? `Khớp "${escapeHtml(step2.matchedTopic)}" (${escapeHtml(step2.atmCode)}). ${escapeHtml(step2.reasoning)}`
              : `Không có chỉ báo ATM bắt buộc/khuyến khích cho bài này (${escapeHtml(step2.reasoning)}).`
          }`;

        // BƯỚC 3: BỔ SUNG LỒNG GHÉP & ĐỊNH DẠNG TOÀN BỘ GIÁO ÁN DẠNG DANH SÁCH
        setAlert(elAlert, 'Bước 3/3: AI đang lồng ghép và định dạng lại toàn bộ giáo án (giữ nguyên nội dung gốc)...', 'info');
        const effectiveAtm = opts.integrateATM && step2.hasMatch;

        const systemPrompt = getPrompt('weave_lesson_plan_5512', {
          gradeLevel: plan.gradeLevel,
          step1Analysis: JSON.stringify(step1),
          step2AtmPlan: effectiveAtm ? JSON.stringify(step2) : 'Không tích hợp ATM cho bài này.',
          atmRule: effectiveAtm
            ? `CÓ — tích hợp theo phương án Bước 2 (${step2.atmCode}): ${step2.integrationPlan}`
            : 'KHÔNG — để chuỗi rỗng "".',
          digitalRule: opts.integrateDigital
            ? 'CÓ — viết mã & mô tả NLS trong Mục I.2, bổ sung vào Mục tiêu hoạt động và cụ thể hóa trong Tổ chức thực hiện (cột NLS hoặc khối [Mã: ...]).'
            : 'KHÔNG — để chuỗi rỗng "".',
          aiRule: opts.integrateAI
            ? 'CÓ — viết Năng lực AI trong Mục I.2, bổ sung vào Mục tiêu hoạt động và cụ thể hóa trong Tổ chức thực hiện.'
            : 'KHÔNG — để chuỗi rỗng "".',
          diffHighRule: opts.diffHigh
            ? 'CÓ — lồng ghép trực tiếp vào cột HOẠT ĐỘNG CỦA GV - HS (hoặc Bước 1/Bước 2) với nhãn [HS Giỏi]: ...'
            : 'KHÔNG — không thêm nhãn [HS Giỏi].',
          diffSupportRule: opts.diffSupport
            ? 'CÓ — lồng ghép trực tiếp vào cột HOẠT ĐỘNG CỦA GV - HS (hoặc Bước 1/Bước 2) với nhãn [HS Yếu]: ...'
            : 'KHÔNG — không thêm nhãn [HS Yếu].'
        });

        const userPrompt = `Thông tin hành chính: Trường ${plan.schoolName} | ${plan.departmentName} | GV: ${plan.teacherName} | Lớp: ${plan.classNames}\n\nNội dung KHBD gốc cần giữ nguyên 100% câu hỏi/bài tập và thẻ [[IMG_...]]:\n${rawSource || '(Đọc từ tệp PDF đính kèm)'}`;

        const res = await callAI({
          systemPrompt,
          userPrompt,
          mediaAttachment,
          expectJson: true,
          responseSchema: SCHEMA_WOVEN_5512,
          temperature: 0.25,
          thinkingBudget: 512,
          maxOutputTokens: 8192
        });

        plan.mode = 'woven';
        plan.originalContent = rawSource || '(KHBD đính kèm từ tệp PDF)';
        plan.topicTitle = res.topicTitle || plan.topicTitle || '';
        plan.lessonTitle = res.lessonTitle || step1.lessonTitle || plan.lessonTitle || 'Kế hoạch bài dạy';
        plan.duration = res.duration || step1.duration || plan.duration || '2 tiết';
        plan.objectives = res.objectives || { knowledge: '', competencies: '', atmCompetency: '', digitalCompetency: '', aiCompetency: '', qualities: '' };
        plan.materials = res.materials || '';
        plan.activities = Array.isArray(res.activities) ? res.activities : [];
        plan.homework = res.homework || '';
        plan.extraSections = res.extraSections || '';

        showPreview = true;
        renderPreview();
        await saveLessonPlan(plan);
        setAlert(elAlert, 'Hoàn tất 3 bước! Đã giữ nguyên số cột bảng, câu hỏi/ảnh gốc và lồng ghép các nội dung đã chọn.', 'success');
      } catch (err) {
        setAlert(elAlert, err.message, 'error');
      }
    });

    // Class Profiles (Semester Presets)
    let classProfiles = Array.isArray(cfg.classProfiles) ? structuredClone(cfg.classProfiles) : [];
    const renderClassProfiles = () => {
      const bar = container.querySelector('#lpClassProfilesBar');
      const chips = classProfiles
        .map(
          (cp, idx) => `
          <span class="media-chip" style="cursor:pointer;">
            <span data-apply-cp="${idx}">${escapeHtml(cp.label)}</span>
            <button type="button" data-del-cp="${idx}" title="Xóa">✕</button>
          </span>`
        )
        .join('');
      bar.innerHTML = `<strong style="font-size:12.5px;">📚 Phân công lớp đã lưu:</strong> ${
        chips || '<span class="hint">Chưa lưu phân công nào</span>'
      }`;

      bar.querySelectorAll('[data-apply-cp]').forEach((el) => {
        el.addEventListener('click', () => {
          const cp = classProfiles[Number(el.dataset.applyCp)];
          if (!cp) return;
          container.querySelector('#lpGrade').value = cp.gradeLevel || 'Khối 10';
          container.querySelector('#lpClasses').value = cp.classNames || '';
          container.querySelector('#lpSubject').value = cp.subjectName || 'Tin học';
          if (cp.approverName !== undefined) container.querySelector('#lpApprover').value = cp.approverName;
          syncAdminToPlanAndSave();
          renderPreview();
          showToast(`Đã chuyển sang phân công: ${cp.label}`);
        });
      });

      bar.querySelectorAll('[data-del-cp]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          classProfiles.splice(Number(btn.dataset.delCp), 1);
          saveConfig({ classProfiles });
          renderClassProfiles();
        });
      });
    };

    container.querySelector('#lpBtnSaveClassProfile').addEventListener('click', () => {
      syncAdminToPlanAndSave();
      const label = `${plan.gradeLevel} · ${plan.classNames || 'Chưa ghi lớp'} (${plan.subjectName})`;
      const existsIdx = classProfiles.findIndex((c) => c.label === label);
      const item = {
        label,
        gradeLevel: plan.gradeLevel,
        classNames: plan.classNames,
        subjectName: plan.subjectName,
        approverName: plan.approverName
      };
      if (existsIdx >= 0) classProfiles[existsIdx] = item;
      else classProfiles.unshift(item);
      saveConfig({ classProfiles });
      renderClassProfiles();
      showToast(`Đã lưu phân công lớp: ${label}`);
    });

    // Cross-link OLM <-> KHBD 5512
    container.querySelector('#lpBtnImportOlm').addEventListener('click', async () => {
      const sets = await getAllOlmSets();
      if (!sets.length) {
        return showToast('Chưa có bộ câu hỏi OLM nào trong Kho. Hãy tạo & lưu ở ô "06. Chuẩn hóa câu hỏi OLM" trước.');
      }
      openModal({
        title: 'Chọn bộ câu hỏi OLM để chèn vào Hoạt động Luyện tập',
        bodyHtml: `<div class="form-stack">${sets
          .map(
            (s) => `
          <div class="row-between" style="padding:8px 10px;border:1px solid var(--border);border-radius:4px;">
            <div><strong>${escapeHtml(s.setTitle)}</strong> <span class="hint">(${(s.questions || []).length} câu)</span></div>
            <button type="button" class="btn btn-primary btn-sm" data-pick-olm="${escapeHtml(s.id)}">Chèn vào giáo án</button>
          </div>`
          )
          .join('')}</div>`
      });
      document.querySelectorAll('[data-pick-olm]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = sets.find((x) => x.id === btn.dataset.pickOlm);
          if (!picked) return;
          const qText = buildOlmPlainText(picked.questions || [], { renumberByType: true, includeSolution: true });
          const rawEl = container.querySelector('#lpRawSource');
          const block = `\n\n--- CÂU HỎI LUYỆN TẬP TÍCH HỢP TỪ OLM (${picked.setTitle}) ---\n${qText}`;
          rawEl.value = (rawEl.value || '') + block;
          plan.originalContent = rawEl.value;
          closeModal();
          showToast(`Đã chèn ${(picked.questions || []).length} câu hỏi OLM vào giáo án!`);
        });
      });
    });

    container.querySelector('#lpBtnSendOlm').addEventListener('click', () => {
      const raw = container.querySelector('#lpRawSource').value.trim();
      if (!raw) return showToast('Chưa có nội dung KHBD để tách câu hỏi trắc nghiệm.');
      ctx?.navigate?.('olm-normalizer', { rawText: raw });
    });

    // Inline Direct Editing on Preview
    let isInlineEditing = false;
    const btnInlineEdit = container.querySelector('#lpBtnInlineEdit');
    btnInlineEdit.addEventListener('click', () => {
      const sheet = elPreviewWrap.querySelector('.khbd-preview-sheet');
      if (!sheet) return;
      isInlineEditing = !isInlineEditing;
      sheet.contentEditable = isInlineEditing ? 'true' : 'false';
      sheet.style.outline = isInlineEditing ? '2px dashed var(--cobalt)' : 'none';
      btnInlineEdit.textContent = isInlineEditing ? '✅ Xong chỉnh sửa trực tiếp' : '✏️ Sửa trực tiếp trên bản xem trước';
      if (isInlineEditing) {
        sheet.focus();
        showToast('Đang bật chế độ sửa trực tiếp: bạn có thể gõ sửa chữ ngay trên bản xem trước rồi in PDF!');
      } else {
        showToast('Đã áp dụng nội dung chỉnh sửa trực tiếp trên bản xem trước.');
      }
    });

    container.querySelector('#lpBtnSaveVault').addEventListener('click', async () => {
      syncAdminToPlanAndSave();
      await saveLessonPlan(plan);
      showToast('Đã lưu KHBD vào Kho lưu trữ!');
    });

    container.querySelector('#lpBtnExportDocx').addEventListener('click', () => {
      syncAdminToPlanAndSave();
      const targetPlan = plan.mode === 'template' ? buildStandardTemplatePlan(plan) : plan;
      exportLessonPlanToDocx(targetPlan, getPaletteById(plan.paletteId));
    });

    container.querySelector('#lpBtnExportPdf').addEventListener('click', () => {
      syncAdminToPlanAndSave();
      const sheet = elPreviewWrap.querySelector('.khbd-preview-sheet');
      if (sheet && isInlineEditing) {
        const printRoot = document.getElementById('printRoot');
        printRoot.innerHTML = sheet.outerHTML;
        const pSheet = printRoot.querySelector('.khbd-preview-sheet');
        if (pSheet) {
          pSheet.contentEditable = 'false';
          pSheet.style.outline = 'none';
          pSheet.style.border = 'none';
          pSheet.style.padding = '0';
          pSheet.style.maxWidth = '100%';
        }
        setTimeout(() => window.print(), 180);
        return;
      }
      const targetPlan = plan.mode === 'template' ? buildStandardTemplatePlan(plan) : plan;
      printLessonPlanToPdf(targetPlan, getPaletteById(plan.paletteId));
    });

    // Handle incoming OLM quiz from Module 06
    if (ctx?.params?.incomingOlmQuiz?.text) {
      const inc = ctx.params.incomingOlmQuiz;
      const rawEl = container.querySelector('#lpRawSource');
      const block = `\n\n--- CÂU HỎI LUYỆN TẬP TỪ OLM (${inc.title}) ---\n${inc.text}`;
      rawEl.value = (rawEl.value || '') + block;
      plan.originalContent = rawEl.value;
      showToast(`Đã nhận ${inc.count} câu hỏi từ OLM vào giáo án!`);
    }

    renderClassProfiles();
    renderAtmTable();
    renderPalettes();
    renderMediaBar();
    renderSigPreview();
    if (showPreview) renderPreview();
  }
};
