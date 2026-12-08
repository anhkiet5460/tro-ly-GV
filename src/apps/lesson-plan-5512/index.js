// ============================================================================
// APP 03: THIẾT KẾ KẾ HOẠCH BÀI DẠY THEO CÔNG VĂN 5512
// - Cấu hình & chuẩn hóa Khung năng lực ATM theo từng Khối / từng Bài
// - Xem trước mẫu giáo án chuẩn theo cấu hình của giáo viên từ đầu
// - Giữ nguyên nội dung KHBD gốc, chỉ tích hợp thêm các nội dung GV tích chọn
// ============================================================================

import { getConfig, saveConfig } from '../../core/config.js';
import { callAI } from '../../core/aiClient.js';
import { saveLessonPlan } from '../../core/storage.js';
import { parseDocumentFile } from '../../core/fileParser.js';
import { uid, escapeHtml, showToast, setAlert } from '../../core/ui.js';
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

const SCHEMA_PRESERVING_INTEGRATION = {
  type: 'OBJECT',
  properties: {
    lessonTitle: { type: 'STRING' },
    duration: { type: 'STRING' },
    atmObjective: { type: 'STRING' },
    digitalObjective: { type: 'STRING' },
    aiObjective: { type: 'STRING' },
    activityAdditions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          targetActivity: { type: 'STRING' },
          atmIntegration: { type: 'STRING' },
          digitalIntegration: { type: 'STRING' },
          aiIntegration: { type: 'STRING' },
          diffHigh: { type: 'STRING' },
          diffSupport: { type: 'STRING' }
        },
        required: [
          'targetActivity',
          'atmIntegration',
          'digitalIntegration',
          'aiIntegration',
          'diffHigh',
          'diffSupport'
        ]
      }
    },
    diffHighSummary: { type: 'STRING' },
    diffSupportSummary: { type: 'STRING' }
  },
  required: [
    'lessonTitle',
    'duration',
    'atmObjective',
    'digitalObjective',
    'aiObjective',
    'activityAdditions',
    'diffHighSummary',
    'diffSupportSummary'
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
          schoolName: cfg.defaultSchool || '',
          departmentName: cfg.defaultDepartment || '',
          teacherName: cfg.defaultTeacher || '',
          gradeLevel: cfg.lessonGrade || 'Khối 10',
          classNames: cfg.defaultClasses || '',
          subjectName: cfg.defaultSubject || 'Tin học',
          duration: '2 tiết',
          signDate: cfg.lessonSignDate || todayIso,
          approverName: cfg.defaultApprover || '',
          paletteId: cfg.lessonPaletteId || 'navy-academic',
          options: {
            integrateATM: cfg.lessonIntegrateATM ?? true,
            integrateDigital: cfg.lessonIntegrateDigital ?? true,
            integrateAI: cfg.lessonIntegrateAI ?? true,
            diffHigh: cfg.lessonDiffHigh ?? true,
            diffSupport: cfg.lessonDiffSupport ?? true
          },
          lessonTitle: '',
          originalContent: '',
          integrations: null
        };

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

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:14px;">
            <div class="field">
              <label for="lpGrade">Khối lớp (để đối chiếu ATM)</label>
              <select id="lpGrade">
                <option value="Khối 10" ${plan.gradeLevel === 'Khối 10' ? 'selected' : ''}>Khối 10</option>
                <option value="Khối 11" ${plan.gradeLevel === 'Khối 11' ? 'selected' : ''}>Khối 11</option>
                <option value="Khối 12" ${plan.gradeLevel === 'Khối 12' ? 'selected' : ''}>Khối 12</option>
              </select>
            </div>
            <div class="field">
              <label for="lpClasses">Lớp dạy</label>
              <input type="text" id="lpClasses" value="${escapeHtml(plan.classNames)}" placeholder="10A1, 10A2" />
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
              <input type="text" id="lpApprover" value="${escapeHtml(plan.approverName)}" placeholder="Không bắt buộc" />
            </div>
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
              <label for="lpRawSource">Kế hoạch bài dạy gốc <span class="hint">(Giữ nguyên nội dung gốc, chỉ tích hợp thêm các mục đã chọn ở trên)</span></label>
              <label class="btn btn-primary btn-sm" style="cursor:pointer;">
                📎 Đính kèm KHBD (.docx / .pdf / .txt)
                <input type="file" id="lpFileInput" accept=".docx,.pdf,.txt,.md" hidden />
              </label>
            </div>
            <textarea id="lpRawSource" rows="6" placeholder="Tải lên tệp KHBD .docx / .pdf có sẵn hoặc dán nội dung KHBD gốc vào đây...">${escapeHtml(plan.originalContent || '')}</textarea>
          </div>

          <div class="row-between">
            <span class="hint">Thông tin giáo viên, lớp, ngày ký, bộ màu và khung ATM được lưu tự động cho các lần sau.</span>
            <button type="button" class="btn btn-emerald" id="lpBtnGenerate">⚡ Tích hợp vào KHBD gốc bằng AI</button>
          </div>
          <div class="alert" id="lpAlert" hidden></div>
        </div>
      </div>

      <!-- PANEL 3: LIVE PREVIEW & EXPORT -->
      <div class="panel" id="lpResultPanel" ${showPreview ? '' : 'hidden'}>
        <div class="panel-header">
          <h2 class="panel-title" id="lpPreviewTitle">Xem trước Kế hoạch bài dạy (Công văn 5512)</h2>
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
    const elAtmAlert = container.querySelector('#lpAtmAlert');
    const elResultPanel = container.querySelector('#lpResultPanel');
    const elPreviewWrap = container.querySelector('#lpPreviewWrap');
    const elPreviewTitle = container.querySelector('#lpPreviewTitle');

    const syncAdminToPlanAndSave = () => {
      plan.teacherName = container.querySelector('#lpTeacher').value.trim();
      plan.schoolName = container.querySelector('#lpSchool').value.trim();
      plan.departmentName = container.querySelector('#lpDept').value.trim();
      plan.gradeLevel = container.querySelector('#lpGrade').value;
      plan.classNames = container.querySelector('#lpClasses').value.trim();
      plan.subjectName = container.querySelector('#lpSubject').value.trim();
      plan.signDate = container.querySelector('#lpSignDate').value;
      plan.approverName = container.querySelector('#lpApprover').value.trim();
      plan.options = {
        integrateATM: container.querySelector('#lpOptATM').checked,
        integrateDigital: container.querySelector('#lpOptDigital').checked,
        integrateAI: container.querySelector('#lpOptAI').checked,
        diffHigh: container.querySelector('#lpOptHigh').checked,
        diffSupport: container.querySelector('#lpOptSupport').checked
      };

      saveConfig({
        defaultTeacher: plan.teacherName,
        defaultSchool: plan.schoolName,
        defaultDepartment: plan.departmentName,
        lessonGrade: plan.gradeLevel,
        defaultClasses: plan.classNames,
        defaultSubject: plan.subjectName,
        defaultApprover: plan.approverName,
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
          : 'Xem trước KHBD đã tích hợp (Giữ nguyên nội dung gốc)';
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
          systemPrompt:
            'Bạn là chuyên gia giáo dục Tin học & An toàn mạng. Hãy phân tích nội dung năng lực ATM do giáo viên cung cấp và chuẩn hóa thành các chỉ báo cụ thể theo từng bài học/chủ đề cho 3 khối: Khối 10, Khối 11, Khối 12.',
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
      '#lpTeacher', '#lpSchool', '#lpDept', '#lpGrade', '#lpClasses', '#lpSubject', '#lpSignDate', '#lpApprover',
      '#lpOptATM', '#lpOptDigital', '#lpOptAI', '#lpOptHigh', '#lpOptSupport'
    ].forEach((sel) => {
      container.querySelector(sel).addEventListener('change', () => {
        syncAdminToPlanAndSave();
        renderPreview();
      });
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
          showToast(`Đã đọc KHBD gốc từ ${parsed.filename}`);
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

    // AI Integration preserving original KHBD
    container.querySelector('#lpBtnGenerate').addEventListener('click', async () => {
      syncAdminToPlanAndSave();
      const rawSource = container.querySelector('#lpRawSource').value.trim();
      if (!rawSource && !mediaAttachment) {
        return setAlert(elAlert, 'Vui lòng đính kèm tệp KHBD gốc hoặc dán nội dung giáo án vào ô bên trên.', 'warn');
      }

      const opts = plan.options;
      if (!opts.integrateATM && !opts.integrateDigital && !opts.integrateAI && !opts.diffHigh && !opts.diffSupport) {
        return setAlert(elAlert, 'Hãy tích chọn ít nhất 1 nội dung cần tích hợp thêm (ATM, Năng lực số, AI, hoặc Phân hóa HS).', 'warn');
      }

      setAlert(elAlert, 'AI đang phân tích KHBD gốc & đối chiếu khung năng lực để tích hợp (giữ nguyên nội dung gốc)...', 'info');
      try {
        const gradeAtmItems = atmFrameworkByGrade[plan.gradeLevel] || [];
        const atmContext = gradeAtmItems.length
          ? JSON.stringify(gradeAtmItems, null, 2)
          : '(Chưa cấu hình khung ATM chi tiết; nếu được chọn hãy đề xuất chỉ báo ATM phù hợp với khối lớp và bài học)';

        const systemPrompt = `Bạn là trợ lý sư phạm chuyên tích hợp nội dung vào Kế hoạch bài dạy (Công văn 5512).
NGUYÊN TẮC TUYỆT ĐỐI:
- KHÔNG viết lại hay sửa đổi nội dung KHBD gốc của giáo viên. Hệ thống sẽ giữ nguyên toàn bộ nội dung KHBD gốc.
- Bạn CHỈ phân tích KHBD gốc và tạo ra CÁC PHẦN BỔ SUNG TÍCH HỢP đúng với những mục giáo viên đã tích chọn:
  1. Tích hợp Năng lực ATM (${plan.gradeLevel}): ${opts.integrateATM ? 'CÓ — đối chiếu chặt chẽ với Khung năng lực ATM đã cấu hình cho ' + plan.gradeLevel + ' bên dưới để viết atmObjective và atmIntegration gắn vào từng hoạt động phù hợp.' : 'KHÔNG — để chuỗi rỗng "".'}
  2. Tích hợp Năng lực số: ${opts.integrateDigital ? 'CÓ — viết digitalObjective và digitalIntegration gắn vào hoạt động phù hợp.' : 'KHÔNG — để chuỗi rỗng "".'}
  3. Tích hợp Năng lực AI: ${opts.integrateAI ? 'CÓ — viết aiObjective và aiIntegration gắn vào hoạt động phù hợp.' : 'KHÔNG — để chuỗi rỗng "".'}
  4. Phân hóa Học sinh Giỏi/Khá: ${opts.diffHigh ? 'CÓ — viết diffHigh cho hoạt động và diffHighSummary.' : 'KHÔNG — để chuỗi rỗng "".'}
  5. Phân hóa Học sinh Yếu: ${opts.diffSupport ? 'CÓ — viết diffSupport cho hoạt động và diffSupportSummary.' : 'KHÔNG — để chuỗi rỗng "".'}`;

        const userPrompt = `Khối: ${plan.gradeLevel} | Môn: ${plan.subjectName} | Lớp: ${plan.classNames}
Khung năng lực ATM của ${plan.gradeLevel}:
${atmContext}

Nội dung KHBD gốc cần giữ nguyên:
${rawSource || '(Đọc từ tệp PDF đính kèm)'}`;

        const res = await callAI({
          systemPrompt,
          userPrompt,
          mediaAttachment,
          expectJson: true,
          responseSchema: SCHEMA_PRESERVING_INTEGRATION,
          temperature: 0.25,
          thinkingBudget: 512,
          maxOutputTokens: 6144
        });

        plan.mode = 'preserving';
        plan.originalContent = rawSource || '(KHBD đính kèm từ tệp PDF)';
        plan.lessonTitle = res.lessonTitle || plan.lessonTitle || 'Kế hoạch bài dạy';
        plan.duration = res.duration || plan.duration || '2 tiết';
        plan.integrations = {
          atmObjective: res.atmObjective || '',
          digitalObjective: res.digitalObjective || '',
          aiObjective: res.aiObjective || '',
          activityAdditions: Array.isArray(res.activityAdditions) ? res.activityAdditions : [],
          diffHighSummary: res.diffHighSummary || '',
          diffSupportSummary: res.diffSupportSummary || ''
        };

        showPreview = true;
        renderPreview();
        await saveLessonPlan(plan);
        setAlert(elAlert, 'Đã tích hợp xong các nội dung đã chọn (giữ nguyên KHBD gốc) và lưu vào Kho!', 'success');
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
      const targetPlan = plan.mode === 'template' ? buildStandardTemplatePlan(plan) : plan;
      exportLessonPlanToDocx(targetPlan, getPaletteById(plan.paletteId));
    });

    container.querySelector('#lpBtnExportPdf').addEventListener('click', () => {
      syncAdminToPlanAndSave();
      const targetPlan = plan.mode === 'template' ? buildStandardTemplatePlan(plan) : plan;
      printLessonPlanToPdf(targetPlan, getPaletteById(plan.paletteId));
    });

    renderAtmTable();
    renderPalettes();
    renderMediaBar();
    if (showPreview) renderPreview();
  }
};
