// ============================================================================
// 5512 LESSON PLAN PREVIEW, WORD (.DOCX) & PDF EXPORTER
// Renders ONE unified, cohesive Công văn 5512 lesson plan where ATM, NLS, AI,
// and Student Differentiation are naturally woven into the original structure.
// ============================================================================

import { escapeHtml, formatVietnameseSignDate, slugifyFilename, downloadBlob, showToast } from '../../core/ui.js';

function renderLinesHtml(text) {
  const lines = String(text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return '<p style="margin:4px 0;">—</p>';

  let html = '';
  let inList = false;
  for (const line of lines) {
    const bulletMatch = line.match(/^(?:[-*•+]|\d+[.)])\s+(.+)$/);
    if (bulletMatch) {
      if (!inList) {
        html += '<ul style="margin:4px 0 6px;padding-left:20px;">';
        inList = true;
      }
      html += `<li style="margin:2px 0;">${escapeHtml(bulletMatch[1])}</li>`;
    } else {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += `<p style="margin:4px 0;">${escapeHtml(line)}</p>`;
    }
  }
  if (inList) html += '</ul>';
  return html;
}

export function buildStandardTemplatePlan(plan) {
  const opts = plan.options || {};
  return {
    ...plan,
    mode: 'template',
    lessonTitle: plan.lessonTitle || '[Tên bài dạy — Mẫu giáo án chuẩn Công văn 5512]',
    objectives: {
      knowledge: '- [Kiến thức trọng tâm của bài học giữ nguyên theo giáo án gốc]',
      competencies:
        '- Năng lực chung: Tự chủ và tự học, giao tiếp và hợp tác, giải quyết vấn đề và sáng tạo.\n- Năng lực đặc thù: [Năng lực chuyên biệt môn học theo giáo án gốc]',
      atmCompetency: opts.integrateATM ? '[Lồng ghép chỉ báo Năng lực An toàn mạng (ATM) theo Khối & Bài]' : '',
      digitalCompetency: opts.integrateDigital ? '[Lồng ghép chỉ báo Năng lực số (NLS) phù hợp với bài học]' : '',
      aiCompetency: opts.integrateAI ? '[Lồng ghép Năng lực AI: ứng dụng & kiểm chứng AI có trách nhiệm]' : '',
      qualities: '- Chăm chỉ, cẩn thận, trung thực, trách nhiệm trong học tập và thực hành.'
    },
    materials:
      '- Giáo viên: Kế hoạch bài dạy, máy chiếu, phiếu học tập, học liệu số.\n- Học sinh: SGK, vở ghi, máy tính / thiết bị thực hành.',
    activities: [
      {
        name: 'A. Hoạt động khởi động (Mở đầu)',
        objective: '[Mục tiêu khởi động theo giáo án gốc]',
        content: '[Nội dung câu hỏi / tình huống khởi động]',
        product: '[Câu trả lời dự kiến của HS]',
        organization:
          '- Bước 1 (Chuyển giao nhiệm vụ): ...\n- Bước 2 (Thực hiện nhiệm vụ): ...\n- Bước 3 (Báo cáo, thảo luận): ...\n- Bước 4 (Kết luận, nhận định): ...',
        atmNote: opts.integrateATM ? '[Gắn tình huống / lưu ý ATM vào khởi động nếu phù hợp]' : '',
        digitalOrAiNote: opts.integrateDigital || opts.integrateAI ? '[Hoạt động số / AI minh họa]' : '',
        diffHigh: opts.diffHigh ? '[Câu hỏi mở rộng cho HS Giỏi/Khá]' : '',
        diffSupport: opts.diffSupport ? '[Gợi ý trực quan cho HS Yếu]' : ''
      },
      {
        name: 'B. Hoạt động hình thành kiến thức / Thực hành 1',
        objective: '[Mục tiêu hoạt động theo giáo án gốc]',
        content: '[Nội dung kiến thức / bài tập thực hành gốc]',
        product: '[Sản phẩm học tập của HS]',
        organization:
          '- Bước 1 (Chuyển giao nhiệm vụ): ...\n- Bước 2 (Thực hiện nhiệm vụ): ...\n- Bước 3 (Báo cáo, thảo luận): ...\n- Bước 4 (Kết luận, nhận định): ...',
        atmNote: opts.integrateATM ? '[Lồng ghép yêu cầu An toàn mạng trực tiếp vào thao tác thực hành]' : '',
        digitalOrAiNote: opts.integrateDigital || opts.integrateAI ? '[Lồng ghép công cụ số / AI hỗ trợ]' : '',
        diffHigh: opts.diffHigh ? '[Nhiệm vụ nâng cao / tối ưu cho HS Giỏi]' : '',
        diffSupport: opts.diffSupport ? '[Khung hướng dẫn từng bước cho HS Yếu]' : ''
      },
      {
        name: 'C. Hoạt động luyện tập / Thực hành 2',
        objective: '[Mục tiêu luyện tập theo giáo án gốc]',
        content: '[Hệ thống bài tập / yêu cầu thực hành gốc]',
        product: '[Bài làm / kết quả thực hành của HS]',
        organization:
          '- Bước 1 (Chuyển giao nhiệm vụ): ...\n- Bước 2 (Thực hiện nhiệm vụ): ...\n- Bước 3 (Báo cáo, thảo luận): ...\n- Bước 4 (Kết luận, nhận định): ...',
        atmNote: opts.integrateATM ? '[Yêu cầu bảo mật / kiểm soát an toàn dữ liệu trong bài làm]' : '',
        digitalOrAiNote: opts.integrateDigital || opts.integrateAI ? '[Kiểm thử / tự đánh giá qua công cụ số]' : '',
        diffHigh: opts.diffHigh ? '[Bài tập mở rộng cho HS Giỏi]' : '',
        diffSupport: opts.diffSupport ? '[Bài tập nền tảng có gợi ý cho HS Yếu]' : ''
      },
      {
        name: 'D. Hoạt động tổng kết / Vận dụng',
        objective: '[Củng cố kiến thức và vận dụng thực tế]',
        content: '[Nhiệm vụ tổng kết, đánh giá và vận dụng]',
        product: '[Sản phẩm vận dụng / tự đánh giá của HS]',
        organization:
          '- Bước 1 (Chuyển giao nhiệm vụ): ...\n- Bước 2 (Thực hiện nhiệm vụ): ...\n- Bước 3 (Báo cáo, thảo luận): ...\n- Bước 4 (Kết luận, nhận định): ...',
        atmNote: opts.integrateATM ? '[Vận dụng quy tắc ATM vào thực tiễn]' : '',
        digitalOrAiNote: opts.integrateDigital || opts.integrateAI ? '[Nộp sản phẩm số / kiểm chứng AI]' : '',
        diffHigh: opts.diffHigh ? '[Mở rộng dự án cho HS Giỏi]' : '',
        diffSupport: opts.diffSupport ? '[Hướng dẫn hoàn thành mức cơ bản cho HS Yếu]' : ''
      }
    ],
    differentiationSummary: {
      highAchievers: opts.diffHigh ? '[Tổng hợp nhiệm vụ nâng cao dành cho HS Giỏi / Khá]' : '',
      supportNeeded: opts.diffSupport ? '[Tổng hợp biện pháp hỗ trợ dành cho HS Yếu]' : ''
    },
    extraSections: '',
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
  const acts = Array.isArray(plan.activities) ? plan.activities : [];

  const activitiesHtml = acts
    .map(
      (act, idx) => `
      <div style="margin-top:12px;">
        <div class="khbd-act-h" style="color:${sHex};">${escapeHtml(act.name || `Hoạt động ${idx + 1}`)}</div>
        ${act.objective ? `<p style="margin:4px 0;"><strong>a) Mục tiêu:</strong> ${escapeHtml(act.objective)}</p>` : ''}
        ${act.content ? `<p style="margin:4px 0;"><strong>b) Nội dung:</strong></p><div style="padding-left:14px;">${renderLinesHtml(act.content)}</div>` : ''}
        ${act.product ? `<p style="margin:4px 0;"><strong>c) Sản phẩm:</strong> ${escapeHtml(act.product)}</p>` : ''}
        ${act.organization ? `<p style="margin:4px 0;"><strong>d) Tổ chức thực hiện:</strong></p><div style="padding-left:14px;">${renderLinesHtml(act.organization)}</div>` : ''}
        ${
          opts.integrateATM && act.atmNote
            ? `<div class="khbd-callout" style="border-color:${pHex};background:${softHex};"><strong>🛡️ Lồng ghép Năng lực ATM:</strong> ${escapeHtml(act.atmNote)}</div>`
            : ''
        }
        ${
          (opts.integrateDigital || opts.integrateAI) && act.digitalOrAiNote
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>💡 Lồng ghép Năng lực số / AI:</strong> ${escapeHtml(act.digitalOrAiNote)}</div>`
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
        <strong>Thời lượng:</strong> ${escapeHtml(plan.duration || '1 tiết')}
      </div>

      <div class="khbd-sec-h">I. MỤC TIÊU</div>
      <p style="margin:4px 0;"><strong>1. Về kiến thức:</strong></p>
      <div style="padding-left:14px;">${renderLinesHtml(plan.objectives?.knowledge)}</div>

      <p style="margin:6px 0 4px;"><strong>2. Về năng lực:</strong></p>
      <div style="padding-left:14px;">
        ${renderLinesHtml(plan.objectives?.competencies)}
        ${
          opts.integrateATM && plan.objectives?.atmCompetency
            ? `<div class="khbd-callout" style="border-color:${pHex};background:${softHex};"><strong>🛡️ Năng lực An toàn mạng (ATM):</strong> ${escapeHtml(plan.objectives.atmCompetency)}</div>`
            : ''
        }
        ${
          opts.integrateDigital && plan.objectives?.digitalCompetency
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>💻 Năng lực số (NLS):</strong> ${escapeHtml(plan.objectives.digitalCompetency)}</div>`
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
        plan.differentiationSummary &&
        ((opts.diffHigh && plan.differentiationSummary.highAchievers) ||
          (opts.diffSupport && plan.differentiationSummary.supportNeeded))
          ? `<div class="khbd-sec-h">IV. PHÂN HÓA THEO ĐỐI TƯỢNG HỌC SINH</div>
             <div class="khbd-diff-grid">
               ${opts.diffHigh && plan.differentiationSummary.highAchievers ? `<div class="khbd-diff-box"><strong>🌟 Học sinh Giỏi / Khá:</strong><br/>${renderLinesHtml(plan.differentiationSummary.highAchievers)}</div>` : ''}
               ${opts.diffSupport && plan.differentiationSummary.supportNeeded ? `<div class="khbd-diff-box"><strong>🤝 Học sinh Yếu / Cần hỗ trợ:</strong><br/>${renderLinesHtml(plan.differentiationSummary.supportNeeded)}</div>` : ''}
             </div>`
          : ''
      }

      ${
        plan.homework
          ? `<div class="khbd-sec-h">DẶN DÒ &amp; HƯỚNG DẪN VỀ NHÀ</div><div style="padding-left:14px;">${renderLinesHtml(plan.homework)}</div>`
          : ''
      }

      ${
        plan.extraSections
          ? `<div class="khbd-sec-h">PHỤ LỤC / KIỂM TRA ĐÁNH GIÁ KÈM THEO (GIỮ NGUYÊN TỪ GIÁO ÁN GỐC)</div><div style="padding-left:14px;">${renderLinesHtml(plan.extraSections)}</div>`
          : ''
      }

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

    const pListLine = (line, indent = 240) => {
      const clean = String(line || '').trim();
      const m = clean.match(/^[-*•+]\s+(.+)$/);
      return pText(m ? `• ${m[1]}` : clean, { indent, after: 40 });
    };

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

    children.push(sectionHeading('I. MỤC TIÊU'));
    children.push(pText('1. Về kiến thức:', { bold: true, after: 40 }));
    String(plan.objectives?.knowledge || '').split('\n').filter(Boolean).forEach((l) => children.push(pListLine(l, 240)));

    children.push(pText('2. Về năng lực:', { bold: true, before: 80, after: 40 }));
    String(plan.objectives?.competencies || '').split('\n').filter(Boolean).forEach((l) => children.push(pListLine(l, 240)));
    if (opts.integrateATM && plan.objectives?.atmCompetency) {
      children.push(calloutBox('🛡️ Năng lực An toàn mạng (ATM): ', plan.objectives.atmCompetency), pText('', { after: 40 }));
    }
    if (opts.integrateDigital && plan.objectives?.digitalCompetency) {
      children.push(calloutBox('💻 Năng lực số (NLS): ', plan.objectives.digitalCompetency), pText('', { after: 40 }));
    }
    if (opts.integrateAI && plan.objectives?.aiCompetency) {
      children.push(calloutBox('🤖 Năng lực AI: ', plan.objectives.aiCompetency), pText('', { after: 40 }));
    }

    children.push(pText('3. Về phẩm chất:', { bold: true, before: 80, after: 40 }));
    String(plan.objectives?.qualities || '').split('\n').filter(Boolean).forEach((l) => children.push(pListLine(l, 240)));

    children.push(sectionHeading('II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU'));
    String(plan.materials || '').split('\n').filter(Boolean).forEach((l) => children.push(pListLine(l, 240)));

    children.push(sectionHeading('III. TIẾN TRÌNH DẠY HỌC'));
    (plan.activities || []).forEach((act, idx) => {
      children.push(pText(act.name || `Hoạt động ${idx + 1}`, { bold: true, color: palette.secondary, size: 27, before: 140, after: 60 }));
      if (act.objective) children.push(pLabeled('a) Mục tiêu: ', act.objective));
      if (act.content) {
        children.push(pText('b) Nội dung:', { bold: true, after: 40 }));
        String(act.content).split('\n').filter(Boolean).forEach((l) => children.push(pListLine(l, 240)));
      }
      if (act.product) children.push(pLabeled('c) Sản phẩm: ', act.product));
      if (act.organization) {
        children.push(pText('d) Tổ chức thực hiện:', { bold: true, after: 40 }));
        String(act.organization).split('\n').filter(Boolean).forEach((l) => children.push(pListLine(l, 240)));
      }
      if (opts.integrateATM && act.atmNote) children.push(calloutBox('🛡️ Lồng ghép ATM: ', act.atmNote), pText('', { after: 40 }));
      if ((opts.integrateDigital || opts.integrateAI) && act.digitalOrAiNote) {
        children.push(calloutBox('💡 Lồng ghép Năng lực số / AI: ', act.digitalOrAiNote), pText('', { after: 40 }));
      }
      if (opts.diffHigh && act.diffHigh) children.push(pLabeled('🌟 Phân hóa HS Giỏi/Khá: ', act.diffHigh, 200));
      if (opts.diffSupport && act.diffSupport) children.push(pLabeled('🤝 Hỗ trợ HS Yếu: ', act.diffSupport, 200));
    });

    if (
      plan.differentiationSummary &&
      ((opts.diffHigh && plan.differentiationSummary.highAchievers) ||
        (opts.diffSupport && plan.differentiationSummary.supportNeeded))
    ) {
      children.push(sectionHeading('IV. PHÂN HÓA THEO ĐỐI TƯỢNG HỌC SINH'));
      if (opts.diffHigh && plan.differentiationSummary.highAchievers) {
        children.push(pLabeled('🌟 Học sinh Giỏi / Khá: ', plan.differentiationSummary.highAchievers, 180));
      }
      if (opts.diffSupport && plan.differentiationSummary.supportNeeded) {
        children.push(pLabeled('🤝 Học sinh Yếu / Cần hỗ trợ: ', plan.differentiationSummary.supportNeeded, 180));
      }
    }

    if (plan.homework) {
      children.push(sectionHeading('DẶN DÒ & HƯỚNG DẪN VỀ NHÀ'));
      String(plan.homework).split('\n').filter(Boolean).forEach((l) => children.push(pListLine(l, 240)));
    }

    if (plan.extraSections) {
      children.push(sectionHeading('PHỤ LỤC / KIỂM TRA ĐÁNH GIÁ KÈM THEO'));
      String(plan.extraSections).split('\n').filter(Boolean).forEach((l) => children.push(pText(l, { indent: 120, after: 40 })));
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
