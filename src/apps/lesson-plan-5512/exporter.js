// ============================================================================
// 5512 LESSON PLAN PREVIEW, WORD (.DOCX) & PDF EXPORTER
// Supports:
//  1. Standard Configured Template Preview (from teacher's initial config)
//  2. Preserving Original KHBD + Targeted Integrations (ATM, Digital, AI, Diff)
// ============================================================================

import { escapeHtml, formatVietnameseSignDate, slugifyFilename, downloadBlob, showToast } from '../../core/ui.js';

function renderLinesHtml(text) {
  const lines = String(text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return '<p style="margin:4px 0;">—</p>';
  return lines.map((l) => `<p style="margin:4px 0;">${escapeHtml(l)}</p>`).join('');
}

export function buildStandardTemplatePlan(plan) {
  const opts = plan.options || {};
  return {
    ...plan,
    mode: 'template',
    lessonTitle: plan.lessonTitle || '[Tên bài dạy — Mẫu giáo án chuẩn Công văn 5512]',
    objectives: {
      knowledge: '- [Nội dung kiến thức trọng tâm của bài học theo chương trình GDPT 2018]',
      competencies: '- Năng lực chung: Tự chủ và tự học, giao tiếp và hợp tác, giải quyết vấn đề và sáng tạo.\n- Năng lực đặc thù: [Năng lực đặc thù môn học]',
      atmCompetency: opts.integrateATM ? '[Tự động trích xuất từ Khung năng lực ATM theo Khối & Bài học]' : '',
      digitalCompetency: opts.integrateDigital ? '[Tích hợp phát triển Năng lực số cho học sinh theo bài học]' : '',
      aiCompetency: opts.integrateAI ? '[Tích hợp Năng lực AI: sử dụng & kiểm chứng AI có trách nhiệm]' : '',
      qualities: '- Chăm chỉ, trung thực, trách nhiệm trong học tập và thực hành.'
    },
    materials: '- Giáo viên: Kế hoạch bài dạy, bài trình chiếu, phiếu học tập, thiết bị dạy học.\n- Học sinh: SGK, vở ghi, thiết bị thực hành.',
    activities: [
      {
        name: 'Hoạt động 1: Mở đầu (Xác định vấn đề)',
        objective: '[Mục tiêu khởi động, kết nối kiến thức]',
        content: '[Nội dung nhiệm vụ khởi động]',
        product: '[Câu trả lời / sản phẩm dự kiến của HS]',
        organization:
          '- Bước 1 (Chuyển giao nhiệm vụ): ...\n- Bước 2 (Thực hiện nhiệm vụ): ...\n- Bước 3 (Báo cáo, thảo luận): ...\n- Bước 4 (Kết luận, nhận định): ...',
        atmNote: opts.integrateATM ? '[Gắn chỉ báo năng lực ATM phù hợp nếu có]' : '',
        digitalOrAiNote: opts.integrateDigital || opts.integrateAI ? '[Hoạt động số / AI minh họa]' : '',
        diffHigh: opts.diffHigh ? '[Câu hỏi mở rộng cho HS Giỏi/Khá]' : '',
        diffSupport: opts.diffSupport ? '[Gợi ý trực quan cho HS Yếu]' : ''
      },
      {
        name: 'Hoạt động 2: Hình thành kiến thức mới',
        objective: '[Mục tiêu chiếm lĩnh kiến thức mới]',
        content: '[Nội dung tìm hiểu kiến thức trọng tâm]',
        product: '[Ghi chép / sơ đồ / kết quả thảo luận nhóm]',
        organization:
          '- Bước 1 (Chuyển giao nhiệm vụ): ...\n- Bước 2 (Thực hiện nhiệm vụ): ...\n- Bước 3 (Báo cáo, thảo luận): ...\n- Bước 4 (Kết luận, nhận định): ...',
        atmNote: opts.integrateATM ? '[Lồng ghép nội dung năng lực ATM vào kiến thức bài học]' : '',
        digitalOrAiNote: opts.integrateDigital || opts.integrateAI ? '[Công cụ số / AI hỗ trợ khám phá kiến thức]' : '',
        diffHigh: opts.diffHigh ? '[Nhiệm vụ đào sâu / phản biện cho HS Giỏi]' : '',
        diffSupport: opts.diffSupport ? '[Khung hướng dẫn từng bước cho HS Yếu]' : ''
      },
      {
        name: 'Hoạt động 3: Luyện tập',
        objective: '[Củng cố kiến thức vừa học]',
        content: '[Hệ thống câu hỏi / bài tập luyện tập]',
        product: '[Bài làm / kết quả thực hành của HS]',
        organization:
          '- Bước 1 (Chuyển giao nhiệm vụ): ...\n- Bước 2 (Thực hiện nhiệm vụ): ...\n- Bước 3 (Báo cáo, thảo luận): ...\n- Bước 4 (Kết luận, nhận định): ...',
        atmNote: opts.integrateATM ? '[Tình huống thực hành gắn với năng lực ATM]' : '',
        digitalOrAiNote: opts.integrateDigital || opts.integrateAI ? '[Kiểm thử / tự đánh giá bằng công cụ số hoặc AI]' : '',
        diffHigh: opts.diffHigh ? '[Bài tập nâng cao / tối ưu hóa cho HS Giỏi]' : '',
        diffSupport: opts.diffSupport ? '[Bài tập nền tảng có gợi ý cho HS Yếu]' : ''
      },
      {
        name: 'Hoạt động 4: Vận dụng',
        objective: '[Vận dụng kiến thức giải quyết tình huống thực tiễn]',
        content: '[Nhiệm vụ vận dụng thực tế / dự án nhỏ]',
        product: '[Sản phẩm nộp của HS]',
        organization:
          '- Bước 1 (Chuyển giao nhiệm vụ): ...\n- Bước 2 (Thực hiện nhiệm vụ): ...\n- Bước 3 (Báo cáo, thảo luận): ...\n- Bước 4 (Kết luận, nhận định): ...',
        atmNote: opts.integrateATM ? '[Ứng dụng năng lực ATM vào tình huống thực tế]' : '',
        digitalOrAiNote: opts.integrateDigital || opts.integrateAI ? '[Nộp sản phẩm số / kiểm chứng kết quả AI]' : '',
        diffHigh: opts.diffHigh ? '[Mở rộng dự án cho HS Giỏi]' : '',
        diffSupport: opts.diffSupport ? '[Hướng dẫn hoàn thành mức cơ bản cho HS Yếu]' : ''
      }
    ],
    differentiationSummary: {
      highAchievers: opts.diffHigh ? '[Tổng hợp nhiệm vụ nâng cao dành cho HS Giỏi / Khá]' : '',
      supportNeeded: opts.diffSupport ? '[Tổng hợp biện pháp hỗ trợ dành cho HS Yếu]' : ''
    },
    homework: '- Ôn tập kiến thức trọng tâm và chuẩn bị bài tiếp theo.'
  };
}

export function buildLessonPlanPreviewHtml(plan, palette) {
  const pHex = `#${palette.primary}`;
  const sHex = `#${palette.secondary}`;
  const aHex = `#${palette.accent}`;
  const softHex = `#${palette.softBg}`;
  const calloutHex = `#${palette.calloutBg}`;
  const signDateText = formatVietnameseSignDate(plan.signDate);
  const opts = plan.options || {};

  // Header & Title shared across modes
  const headerHtml = `
    <table class="khbd-header-table">
      <tr>
        <td>
          <div style="font-weight:700;text-transform:uppercase;">${escapeHtml(plan.schoolName || 'TRƯỜNG THPT')}</div>
          <div style="font-weight:700;">${escapeHtml(plan.departmentName || 'TỔ CHUYÊN MÔN')}</div>
        </td>
        <td>
          <div style="font-weight:700;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <div style="font-weight:700;text-decoration:underline;">Độc lập - Tự do - Hạnh phúc</div>
        </td>
      </tr>
    </table>
    <div class="khbd-doc-title" style="color:${pHex};">KẾ HOẠCH BÀI DẠY</div>
    <div class="khbd-doc-sub">
      <strong>Bài dạy:</strong> ${escapeHtml(plan.lessonTitle || 'Chưa đặt tên bài')} &nbsp;|&nbsp;
      <strong>Môn:</strong> ${escapeHtml(plan.subjectName || 'Tin học')} &nbsp;|&nbsp;
      <strong>Khối/Lớp:</strong> ${escapeHtml(plan.gradeLevel || '')}${plan.classNames ? ` (${escapeHtml(plan.classNames)})` : ''} &nbsp;|&nbsp;
      <strong>Thời lượng:</strong> ${escapeHtml(plan.duration || '2 tiết')}
    </div>
  `;

  const signHtml = `
    <table class="khbd-sign-table">
      <tr>
        <td>
          ${plan.approverName ? `<strong>DUYỆT CỦA TỔ CHUYÊN MÔN</strong><br/><br/><br/><br/><strong>${escapeHtml(plan.approverName)}</strong>` : ''}
        </td>
        <td>
          <em>${escapeHtml(signDateText)}</em><br/>
          <strong>GIÁO VIÊN SOẠN</strong><br/><br/><br/><br/>
          <strong>${escapeHtml(plan.teacherName || 'Giáo viên')}</strong>
        </td>
      </tr>
    </table>
  `;

  // MODE 1: PRESERVING ORIGINAL KHBD + TARGETED INTEGRATIONS
  if (plan.mode === 'preserving' && plan.originalContent) {
    const integ = plan.integrations || {};
    const actAdds = Array.isArray(integ.activityAdditions) ? integ.activityAdditions : [];

    return `
      <div class="khbd-preview-sheet" style="--lp-primary:${pHex};--lp-secondary:${sHex};--lp-accent:${aHex};--lp-soft:${softHex};--lp-callout-bg:${calloutHex};">
        ${headerHtml}

        <div class="khbd-sec-h">I. NỘI DUNG TÍCH HỢP BỔ SUNG VÀO MỤC TIÊU (THEO LỰA CHỌN CỦA GV)</div>
        ${
          opts.integrateATM && integ.atmObjective
            ? `<div class="khbd-callout" style="border-color:${pHex};background:${softHex};"><strong>🛡️ Năng lực ATM (${escapeHtml(plan.gradeLevel || '')}):</strong> ${escapeHtml(integ.atmObjective)}</div>`
            : ''
        }
        ${
          opts.integrateDigital && integ.digitalObjective
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>💻 Năng lực số:</strong> ${escapeHtml(integ.digitalObjective)}</div>`
            : ''
        }
        ${
          opts.integrateAI && integ.aiObjective
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>🤖 Năng lực AI:</strong> ${escapeHtml(integ.aiObjective)}</div>`
            : ''
        }

        <div class="khbd-sec-h">II. NỘI DUNG KẾ HOẠCH BÀI DẠY GỐC (GIỮ NGUYÊN)</div>
        <div style="padding:8px 12px;border:1px solid #CBD5E1;background:#FFFFFF;">
          ${renderLinesHtml(plan.originalContent)}
        </div>

        ${
          actAdds.length
            ? `<div class="khbd-sec-h">III. NỘI DUNG TÍCH HỢP &amp; PHÂN HÓA THEO TỪNG HOẠT ĐỘNG</div>
               ${actAdds
                 .map(
                   (item) => `
                  <div style="margin-top:10px;padding:10px 12px;border:1px solid #CBD5E1;background:#F8FAFC;">
                    <div class="khbd-act-h" style="margin-top:0;color:${sHex};">📌 Gắn vào: ${escapeHtml(item.targetActivity || 'Hoạt động dạy học')}</div>
                    ${opts.integrateATM && item.atmIntegration ? `<p style="margin:4px 0;"><strong>🛡️ Tích hợp ATM:</strong> ${escapeHtml(item.atmIntegration)}</p>` : ''}
                    ${opts.integrateDigital && item.digitalIntegration ? `<p style="margin:4px 0;"><strong>💻 Tích hợp Năng lực số:</strong> ${escapeHtml(item.digitalIntegration)}</p>` : ''}
                    ${opts.integrateAI && item.aiIntegration ? `<p style="margin:4px 0;"><strong>🤖 Tích hợp Năng lực AI:</strong> ${escapeHtml(item.aiIntegration)}</p>` : ''}
                    ${
                      (opts.diffHigh && item.diffHigh) || (opts.diffSupport && item.diffSupport)
                        ? `<div class="khbd-diff-grid">
                            ${opts.diffHigh && item.diffHigh ? `<div class="khbd-diff-box"><strong>🌟 Phân hóa HS Giỏi/Khá:</strong><br/>${escapeHtml(item.diffHigh)}</div>` : ''}
                            ${opts.diffSupport && item.diffSupport ? `<div class="khbd-diff-box"><strong>🤝 Hỗ trợ HS Yếu:</strong><br/>${escapeHtml(item.diffSupport)}</div>` : ''}
                          </div>`
                        : ''
                    }
                  </div>`
                 )
                 .join('')}`
            : ''
        }

        ${
          (opts.diffHigh && integ.diffHighSummary) || (opts.diffSupport && integ.diffSupportSummary)
            ? `<div class="khbd-sec-h">IV. TỔNG HỢP PHÂN HÓA HỌC SINH</div>
               <div class="khbd-diff-grid">
                 ${opts.diffHigh && integ.diffHighSummary ? `<div class="khbd-diff-box"><strong>🌟 Học sinh Giỏi / Khá:</strong><br/>${renderLinesHtml(integ.diffHighSummary)}</div>` : ''}
                 ${opts.diffSupport && integ.diffSupportSummary ? `<div class="khbd-diff-box"><strong>🤝 Học sinh Yếu / Cần hỗ trợ:</strong><br/>${renderLinesHtml(integ.diffSupportSummary)}</div>` : ''}
               </div>`
            : ''
        }

        ${signHtml}
      </div>
    `;
  }

  // MODE 2: TEMPLATE / STRUCTURED 5512
  const acts = Array.isArray(plan.activities) ? plan.activities : [];
  const activitiesHtml = acts
    .map(
      (act, idx) => `
      <div style="margin-top:12px;">
        <div class="khbd-act-h" style="color:${sHex};">${idx + 1}. ${escapeHtml(act.name || `Hoạt động ${idx + 1}`)}</div>
        <p style="margin:4px 0;"><strong>a) Mục tiêu:</strong> ${escapeHtml(act.objective || '')}</p>
        <p style="margin:4px 0;"><strong>b) Nội dung:</strong> ${escapeHtml(act.content || '')}</p>
        <p style="margin:4px 0;"><strong>c) Sản phẩm:</strong> ${escapeHtml(act.product || '')}</p>
        <p style="margin:4px 0;"><strong>d) Tổ chức thực hiện:</strong></p>
        <div style="padding-left:14px;">${renderLinesHtml(act.organization || '')}</div>
        ${
          opts.integrateATM && act.atmNote
            ? `<div class="khbd-callout" style="border-color:${pHex};background:${softHex};"><strong>🛡️ Tích hợp Năng lực ATM:</strong> ${escapeHtml(act.atmNote)}</div>`
            : ''
        }
        ${
          (opts.integrateDigital || opts.integrateAI) && act.digitalOrAiNote
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>💡 Tích hợp Năng lực số / AI:</strong> ${escapeHtml(act.digitalOrAiNote)}</div>`
            : ''
        }
        ${
          (opts.diffHigh && act.diffHigh) || (opts.diffSupport && act.diffSupport)
            ? `<div class="khbd-diff-grid">
                ${opts.diffHigh && act.diffHigh ? `<div class="khbd-diff-box"><strong>🌟 Phân hóa HS Giỏi/Khá:</strong><br/>${escapeHtml(act.diffHigh)}</div>` : ''}
                ${opts.diffSupport && act.diffSupport ? `<div class="khbd-diff-box"><strong>🤝 Hỗ trợ HS Yếu:</strong><br/>${escapeHtml(act.diffSupport)}</div>` : ''}
              </div>`
            : ''
        }
      </div>`
    )
    .join('');

  return `
    <div class="khbd-preview-sheet" style="--lp-primary:${pHex};--lp-secondary:${sHex};--lp-accent:${aHex};--lp-soft:${softHex};--lp-callout-bg:${calloutHex};">
      ${headerHtml}

      <div class="khbd-sec-h">I. MỤC TIÊU</div>
      <p style="margin:4px 0;"><strong>1. Về kiến thức:</strong></p>
      <div style="padding-left:14px;">${renderLinesHtml(plan.objectives?.knowledge)}</div>

      <p style="margin:6px 0 4px;"><strong>2. Về năng lực:</strong></p>
      <div style="padding-left:14px;">
        <p style="margin:3px 0;"><em>- Năng lực chung &amp; đặc thù:</em> ${escapeHtml(plan.objectives?.competencies || '')}</p>
        ${
          opts.integrateATM && plan.objectives?.atmCompetency
            ? `<div class="khbd-callout" style="border-color:${pHex};background:${softHex};"><strong>🛡️ Năng lực ATM:</strong> ${escapeHtml(plan.objectives.atmCompetency)}</div>`
            : ''
        }
        ${
          opts.integrateDigital && plan.objectives?.digitalCompetency
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>💻 Năng lực số:</strong> ${escapeHtml(plan.objectives.digitalCompetency)}</div>`
            : ''
        }
        ${
          opts.integrateAI && plan.objectives?.aiCompetency
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>🤖 Năng lực AI:</strong> ${escapeHtml(plan.objectives.aiCompetency)}</div>`
            : ''
        }
      </div>

      <p style="margin:6px 0 4px;"><strong>3. Về phẩm chất:</strong></p>
      <div style="padding-left:14px;">${renderLinesHtml(plan.objectives?.qualities)}</div>

      <div class="khbd-sec-h">II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU</div>
      <div style="padding-left:14px;">${renderLinesHtml(plan.materials)}</div>

      <div class="khbd-sec-h">III. TIẾN TRÌNH DẠY HỌC</div>
      ${activitiesHtml}

      ${
        plan.differentiationSummary && (opts.diffHigh || opts.diffSupport)
          ? `<div class="khbd-sec-h">IV. KẾ HOẠCH PHÂN HÓA HỌC SINH</div>
             <div class="khbd-diff-grid">
               ${opts.diffHigh && plan.differentiationSummary.highAchievers ? `<div class="khbd-diff-box"><strong>🌟 Bồi dưỡng Học sinh Giỏi / Khá:</strong><br/>${renderLinesHtml(plan.differentiationSummary.highAchievers)}</div>` : ''}
               ${opts.diffSupport && plan.differentiationSummary.supportNeeded ? `<div class="khbd-diff-box"><strong>🤝 Phụ đạo / Hỗ trợ Học sinh Yếu:</strong><br/>${renderLinesHtml(plan.differentiationSummary.supportNeeded)}</div>` : ''}
             </div>`
          : ''
      }

      ${
        plan.homework
          ? `<div class="khbd-sec-h">V. HƯỚNG DẪN VỀ NHÀ</div><div style="padding-left:14px;">${renderLinesHtml(plan.homework)}</div>`
          : ''
      }

      ${signHtml}
    </div>
  `;
}

export function printLessonPlanToPdf(plan, palette) {
  const printRoot = document.getElementById('printRoot');
  if (!printRoot) return;
  printRoot.innerHTML = buildLessonPlanPreviewHtml(plan, palette);
  const sheet = printRoot.querySelector('.khbd-preview-sheet');
  if (sheet) {
    sheet.style.border = 'none';
    sheet.style.padding = '0';
    sheet.style.maxWidth = '100%';
  }
  setTimeout(() => window.print(), 180);
}

export async function exportLessonPlanToDocx(plan, palette) {
  if (!window.docx) return showToast('Thư viện Word (.docx) chưa sẵn sàng.');
  try {
    const {
      Document,
      Packer,
      Paragraph,
      TextRun,
      Table,
      TableRow,
      TableCell,
      WidthType,
      AlignmentType,
      BorderStyle,
      ShadingType
    } = window.docx;

    const FONT = 'Times New Roman';
    const opts = plan.options || {};
    const noBorder = {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
    };
    const boxBorder = {
      top: { style: BorderStyle.SINGLE, size: 6, color: palette.accent },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: palette.accent },
      left: { style: BorderStyle.SINGLE, size: 18, color: palette.accent },
      right: { style: BorderStyle.SINGLE, size: 6, color: palette.accent }
    };

    const pText = (text, o = {}) =>
      new Paragraph({
        spacing: { after: o.after ?? 80, before: o.before ?? 0, line: 276 },
        alignment: o.align || AlignmentType.LEFT,
        indent: o.indent ? { left: o.indent } : undefined,
        children: [
          new TextRun({
            text: String(text || ''),
            font: FONT,
            size: o.size || 26,
            bold: Boolean(o.bold),
            italics: Boolean(o.italics),
            color: o.color || '111827'
          })
        ]
      });

    const pLabeled = (label, value, indent = 0) =>
      new Paragraph({
        spacing: { after: 80, line: 276 },
        indent: indent ? { left: indent } : undefined,
        children: [
          new TextRun({ text: label, font: FONT, size: 26, bold: true, color: '111827' }),
          new TextRun({ text: String(value || ''), font: FONT, size: 26, color: '111827' })
        ]
      });

    const sectionHeading = (title) =>
      new Paragraph({
        spacing: { before: 200, after: 100 },
        shading: { type: ShadingType.CLEAR, fill: palette.softBg },
        border: { left: { style: BorderStyle.SINGLE, size: 24, color: palette.primary } },
        indent: { left: 100 },
        children: [new TextRun({ text: ` ${title}`, font: FONT, size: 28, bold: true, color: palette.primary })]
      });

    const calloutBox = (label, text) =>
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                borders: boxBorder,
                shading: { type: ShadingType.CLEAR, fill: palette.calloutBg },
                margins: { top: 100, bottom: 100, left: 140, right: 140 },
                children: [pLabeled(label, text)]
              })
            ]
          })
        ]
      });

    const children = [];

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                borders: noBorder,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  pText((plan.schoolName || 'TRƯỜNG THPT').toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 24, after: 20 }),
                  pText((plan.departmentName || 'TỔ CHUYÊN MÔN').toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 24, after: 20 })
                ]
              }),
              new TableCell({
                borders: noBorder,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  pText('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { align: AlignmentType.CENTER, bold: true, size: 24, after: 20 }),
                  pText('Độc lập - Tự do - Hạnh phúc', { align: AlignmentType.CENTER, bold: true, size: 24, after: 20 })
                ]
              })
            ]
          })
        ]
      })
    );

    children.push(
      pText('KẾ HOẠCH BÀI DẠY', { align: AlignmentType.CENTER, bold: true, size: 34, color: palette.primary, before: 180, after: 60 }),
      pText(
        `Bài dạy: ${plan.lessonTitle || ''}  |  Môn: ${plan.subjectName || 'Tin học'}  |  ${plan.gradeLevel || ''} (${plan.classNames || ''})  |  Thời lượng: ${plan.duration || ''}`,
        { align: AlignmentType.CENTER, italics: true, size: 24, after: 160 }
      )
    );

    if (plan.mode === 'preserving' && plan.originalContent) {
      const integ = plan.integrations || {};
      children.push(sectionHeading('I. NỘI DUNG TÍCH HỢP BỔ SUNG VÀO MỤC TIÊU'));
      if (opts.integrateATM && integ.atmObjective) {
        children.push(calloutBox(`🛡️ Năng lực ATM (${plan.gradeLevel || ''}): `, integ.atmObjective), pText('', { after: 40 }));
      }
      if (opts.integrateDigital && integ.digitalObjective) {
        children.push(calloutBox('💻 Năng lực số: ', integ.digitalObjective), pText('', { after: 40 }));
      }
      if (opts.integrateAI && integ.aiObjective) {
        children.push(calloutBox('🤖 Năng lực AI: ', integ.aiObjective), pText('', { after: 40 }));
      }

      children.push(sectionHeading('II. NỘI DUNG KẾ HOẠCH BÀI DẠY GỐC (GIỮ NGUYÊN)'));
      String(plan.originalContent)
        .split('\n')
        .filter((l) => l.trim())
        .forEach((l) => children.push(pText(l, { after: 60 })));

      const actAdds = Array.isArray(integ.activityAdditions) ? integ.activityAdditions : [];
      if (actAdds.length) {
        children.push(sectionHeading('III. NỘI DUNG TÍCH HỢP & PHÂN HÓA THEO TỪNG HOẠT ĐỘNG'));
        actAdds.forEach((item) => {
          children.push(pText(`📌 Gắn vào: ${item.targetActivity || 'Hoạt động dạy học'}`, { bold: true, color: palette.secondary, before: 120, after: 40 }));
          if (opts.integrateATM && item.atmIntegration) children.push(pLabeled('🛡️ Tích hợp ATM: ', item.atmIntegration, 180));
          if (opts.integrateDigital && item.digitalIntegration) children.push(pLabeled('💻 Tích hợp Năng lực số: ', item.digitalIntegration, 180));
          if (opts.integrateAI && item.aiIntegration) children.push(pLabeled('🤖 Tích hợp Năng lực AI: ', item.aiIntegration, 180));
          if (opts.diffHigh && item.diffHigh) children.push(pLabeled('🌟 Phân hóa HS Giỏi/Khá: ', item.diffHigh, 180));
          if (opts.diffSupport && item.diffSupport) children.push(pLabeled('🤝 Hỗ trợ HS Yếu: ', item.diffSupport, 180));
        });
      }

      if ((opts.diffHigh && integ.diffHighSummary) || (opts.diffSupport && integ.diffSupportSummary)) {
        children.push(sectionHeading('IV. TỔNG HỢP PHÂN HÓA HỌC SINH'));
        if (opts.diffHigh && integ.diffHighSummary) children.push(pLabeled('🌟 Học sinh Giỏi / Khá: ', integ.diffHighSummary, 180));
        if (opts.diffSupport && integ.diffSupportSummary) children.push(pLabeled('🤝 Học sinh Yếu / Cần hỗ trợ: ', integ.diffSupportSummary, 180));
      }
    } else {
      children.push(sectionHeading('I. MỤC TIÊU'));
      children.push(pText('1. Về kiến thức:', { bold: true, after: 40 }));
      String(plan.objectives?.knowledge || '').split('\n').filter(Boolean).forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));

      children.push(pText('2. Về năng lực:', { bold: true, before: 80, after: 40 }));
      children.push(pLabeled('- Năng lực chung & đặc thù: ', plan.objectives?.competencies || '', 240));
      if (opts.integrateATM && plan.objectives?.atmCompetency) {
        children.push(calloutBox('🛡️ Năng lực ATM tích hợp: ', plan.objectives.atmCompetency), pText('', { after: 40 }));
      }
      if (opts.integrateDigital && plan.objectives?.digitalCompetency) {
        children.push(calloutBox('💻 Năng lực số tích hợp: ', plan.objectives.digitalCompetency), pText('', { after: 40 }));
      }
      if (opts.integrateAI && plan.objectives?.aiCompetency) {
        children.push(calloutBox('🤖 Năng lực AI tích hợp: ', plan.objectives.aiCompetency), pText('', { after: 40 }));
      }

      children.push(pText('3. Về phẩm chất:', { bold: true, before: 80, after: 40 }));
      String(plan.objectives?.qualities || '').split('\n').filter(Boolean).forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));

      children.push(sectionHeading('II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU'));
      String(plan.materials || '').split('\n').filter(Boolean).forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));

      children.push(sectionHeading('III. TIẾN TRÌNH DẠY HỌC'));
      (plan.activities || []).forEach((act, idx) => {
        children.push(pText(`${idx + 1}. ${act.name || `Hoạt động ${idx + 1}`}`, { bold: true, color: palette.secondary, size: 27, before: 140, after: 60 }));
        children.push(pLabeled('a) Mục tiêu: ', act.objective || ''));
        children.push(pLabeled('b) Nội dung: ', act.content || ''));
        children.push(pLabeled('c) Sản phẩm: ', act.product || ''));
        children.push(pText('d) Tổ chức thực hiện:', { bold: true, after: 40 }));
        String(act.organization || '').split('\n').filter(Boolean).forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));
        if (opts.integrateATM && act.atmNote) children.push(calloutBox('🛡️ Tích hợp ATM: ', act.atmNote), pText('', { after: 40 }));
        if ((opts.integrateDigital || opts.integrateAI) && act.digitalOrAiNote) children.push(calloutBox('💡 Tích hợp Năng lực số / AI: ', act.digitalOrAiNote), pText('', { after: 40 }));
        if (opts.diffHigh && act.diffHigh) children.push(pLabeled('🌟 Phân hóa HS Giỏi/Khá: ', act.diffHigh, 200));
        if (opts.diffSupport && act.diffSupport) children.push(pLabeled('🤝 Hỗ trợ HS Yếu: ', act.diffSupport, 200));
      });

      if (plan.differentiationSummary && (opts.diffHigh || opts.diffSupport)) {
        children.push(sectionHeading('IV. KẾ HOẠCH PHÂN HÓA HỌC SINH'));
        if (opts.diffHigh && plan.differentiationSummary.highAchievers) children.push(pLabeled('🌟 Bồi dưỡng Học sinh Giỏi / Khá: ', plan.differentiationSummary.highAchievers, 180));
        if (opts.diffSupport && plan.differentiationSummary.supportNeeded) children.push(pLabeled('🤝 Hỗ trợ Học sinh Yếu: ', plan.differentiationSummary.supportNeeded, 180));
      }

      if (plan.homework) {
        children.push(sectionHeading('V. HƯỚNG DẪN VỀ NHÀ'));
        String(plan.homework).split('\n').filter(Boolean).forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));
      }
    }

    children.push(pText('', { before: 160, after: 40 }));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                borders: noBorder,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: plan.approverName
                  ? [pText('DUYỆT CỦA TỔ CHUYÊN MÔN', { align: AlignmentType.CENTER, bold: true, after: 500 }), pText(plan.approverName, { align: AlignmentType.CENTER, bold: true })]
                  : [pText('')]
              }),
              new TableCell({
                borders: noBorder,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: [
                  pText(formatVietnameseSignDate(plan.signDate), { align: AlignmentType.CENTER, italics: true, after: 20 }),
                  pText('GIÁO VIÊN SOẠN', { align: AlignmentType.CENTER, bold: true, after: 500 }),
                  pText(plan.teacherName || 'Giáo viên', { align: AlignmentType.CENTER, bold: true })
                ]
              })
            ]
          })
        ]
      })
    );

    const doc = new Document({
      sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1417, right: 1134 } } }, children }]
    });

    const filename = `KHBD_5512_${slugifyFilename(plan.lessonTitle || 'GiaoAn')}.docx`;
    downloadBlob(await Packer.toBlob(doc), filename);
    showToast(`Đã xuất file Word: ${filename}`);
  } catch (err) {
    showToast(`Lỗi xuất Word: ${err.message}`);
  }
}
