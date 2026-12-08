// ============================================================================
// 5512 LESSON PLAN PREVIEW, WORD (.DOCX) & PDF EXPORTER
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

export function buildLessonPlanPreviewHtml(plan, palette) {
  const pHex = `#${palette.primary}`;
  const sHex = `#${palette.secondary}`;
  const aHex = `#${palette.accent}`;
  const softHex = `#${palette.softBg}`;
  const calloutHex = `#${palette.calloutBg}`;

  const signDateText = formatVietnameseSignDate(plan.signDate);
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
          act.digitalOrAiNote
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>💡 Tích hợp Năng lực số / AI:</strong> ${escapeHtml(act.digitalOrAiNote)}</div>`
            : ''
        }
        ${
          act.diffHigh || act.diffSupport
            ? `<div class="khbd-diff-grid">
                ${
                  act.diffHigh
                    ? `<div class="khbd-diff-box"><strong>🌟 Phân hóa HS Giỏi/Khá:</strong><br/>${escapeHtml(act.diffHigh)}</div>`
                    : ''
                }
                ${
                  act.diffSupport
                    ? `<div class="khbd-diff-box"><strong>🤝 Hỗ trợ HS Yếu/Trung bình:</strong><br/>${escapeHtml(act.diffSupport)}</div>`
                    : ''
                }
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
        <strong>Lớp:</strong> ${escapeHtml(plan.classNames || '—')} &nbsp;|&nbsp;
        <strong>Thời lượng:</strong> ${escapeHtml(plan.duration || '2 tiết')}
      </div>

      <div class="khbd-sec-h">I. MỤC TIÊU</div>
      <p style="margin:4px 0;"><strong>1. Về kiến thức:</strong></p>
      <div style="padding-left:14px;">${renderLinesHtml(plan.objectives?.knowledge)}</div>

      <p style="margin:6px 0 4px;"><strong>2. Về năng lực:</strong></p>
      <div style="padding-left:14px;">
        <p style="margin:3px 0;"><em>- Năng lực chung &amp; đặc thù:</em> ${escapeHtml(plan.objectives?.competencies || '')}</p>
        ${
          plan.options?.integrateDigital && plan.objectives?.digitalCompetency
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>💻 Năng lực số:</strong> ${escapeHtml(plan.objectives.digitalCompetency)}</div>`
            : ''
        }
        ${
          plan.options?.integrateAI && plan.objectives?.aiCompetency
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
        plan.differentiationSummary && (plan.options?.diffHigh || plan.options?.diffSupport)
          ? `<div class="khbd-sec-h">IV. KẾ HOẠCH PHÂN HÓA HỌC SINH</div>
             <div class="khbd-diff-grid">
               ${
                 plan.options?.diffHigh && plan.differentiationSummary.highAchievers
                   ? `<div class="khbd-diff-box"><strong>🌟 Bồi dưỡng Học sinh Giỏi / Khá:</strong><br/>${renderLinesHtml(plan.differentiationSummary.highAchievers)}</div>`
                   : ''
               }
               ${
                 plan.options?.diffSupport && plan.differentiationSummary.supportNeeded
                   ? `<div class="khbd-diff-box"><strong>🤝 Phụ đạo / Hỗ trợ Học sinh Yếu:</strong><br/>${renderLinesHtml(plan.differentiationSummary.supportNeeded)}</div>`
                   : ''
               }
             </div>`
          : ''
      }

      ${
        plan.homework
          ? `<div class="khbd-sec-h">V. HƯỚNG DẪN VỀ NHÀ</div><div style="padding-left:14px;">${renderLinesHtml(plan.homework)}</div>`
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
  // Remove outer border/padding for clean A4 print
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

    const pText = (text, opts = {}) =>
      new Paragraph({
        spacing: { after: opts.after ?? 80, before: opts.before ?? 0, line: 276 },
        alignment: opts.align || AlignmentType.LEFT,
        indent: opts.indent ? { left: opts.indent } : undefined,
        children: [
          new TextRun({
            text: String(text || ''),
            font: FONT,
            size: opts.size || 26, // 13pt
            bold: Boolean(opts.bold),
            italics: Boolean(opts.italics),
            color: opts.color || '111827'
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
        children: [
          new TextRun({ text: ` ${title}`, font: FONT, size: 28, bold: true, color: palette.primary })
        ]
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

    // Administrative Header Table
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

    // Document Title
    children.push(
      pText('KẾ HOẠCH BÀI DẠY', { align: AlignmentType.CENTER, bold: true, size: 34, color: palette.primary, before: 180, after: 60 }),
      pText(`Bài dạy: ${plan.lessonTitle || ''}  |  Môn: ${plan.subjectName || 'Tin học'}  |  Lớp: ${plan.classNames || ''}  |  Thời lượng: ${plan.duration || ''}`, {
        align: AlignmentType.CENTER,
        italics: true,
        size: 24,
        after: 160
      })
    );

    // I. MỤC TIÊU
    children.push(sectionHeading('I. MỤC TIÊU'));
    children.push(pText('1. Về kiến thức:', { bold: true, after: 40 }));
    String(plan.objectives?.knowledge || '')
      .split('\n')
      .filter(Boolean)
      .forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));

    children.push(pText('2. Về năng lực:', { bold: true, before: 80, after: 40 }));
    children.push(pLabeled('- Năng lực chung & đặc thù: ', plan.objectives?.competencies || '', 240));
    if (plan.options?.integrateDigital && plan.objectives?.digitalCompetency) {
      children.push(calloutBox('💻 Năng lực số tích hợp: ', plan.objectives.digitalCompetency));
      children.push(pText('', { after: 40 }));
    }
    if (plan.options?.integrateAI && plan.objectives?.aiCompetency) {
      children.push(calloutBox('🤖 Năng lực AI tích hợp: ', plan.objectives.aiCompetency));
      children.push(pText('', { after: 40 }));
    }

    children.push(pText('3. Về phẩm chất:', { bold: true, before: 80, after: 40 }));
    String(plan.objectives?.qualities || '')
      .split('\n')
      .filter(Boolean)
      .forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));

    // II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU
    children.push(sectionHeading('II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU'));
    String(plan.materials || '')
      .split('\n')
      .filter(Boolean)
      .forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));

    // III. TIẾN TRÌNH DẠY HỌC
    children.push(sectionHeading('III. TIẾN TRÌNH DẠY HỌC'));
    (plan.activities || []).forEach((act, idx) => {
      children.push(
        pText(`${idx + 1}. ${act.name || `Hoạt động ${idx + 1}`}`, {
          bold: true,
          color: palette.secondary,
          size: 27,
          before: 140,
          after: 60
        })
      );
      children.push(pLabeled('a) Mục tiêu: ', act.objective || ''));
      children.push(pLabeled('b) Nội dung: ', act.content || ''));
      children.push(pLabeled('c) Sản phẩm: ', act.product || ''));
      children.push(pText('d) Tổ chức thực hiện:', { bold: true, after: 40 }));
      String(act.organization || '')
        .split('\n')
        .filter(Boolean)
        .forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));

      if (act.digitalOrAiNote) {
        children.push(calloutBox('💡 Tích hợp Năng lực số / AI: ', act.digitalOrAiNote));
        children.push(pText('', { after: 40 }));
      }
      if (act.diffHigh) children.push(pLabeled('🌟 Phân hóa HS Giỏi/Khá: ', act.diffHigh, 200));
      if (act.diffSupport) children.push(pLabeled('🤝 Hỗ trợ HS Yếu: ', act.diffSupport, 200));
    });

    // IV. PHÂN HÓA HỌC SINH
    if (plan.differentiationSummary && (plan.options?.diffHigh || plan.options?.diffSupport)) {
      children.push(sectionHeading('IV. KẾ HOẠCH PHÂN HÓA HỌC SINH'));
      if (plan.options?.diffHigh && plan.differentiationSummary.highAchievers) {
        children.push(pLabeled('🌟 Bồi dưỡng Học sinh Giỏi / Khá: ', plan.differentiationSummary.highAchievers, 180));
      }
      if (plan.options?.diffSupport && plan.differentiationSummary.supportNeeded) {
        children.push(pLabeled('🤝 Hỗ trợ Học sinh Yếu: ', plan.differentiationSummary.supportNeeded, 180));
      }
    }

    // V. HƯỚNG DẪN VỀ NHÀ
    if (plan.homework) {
      children.push(sectionHeading('V. HƯỚNG DẪN VỀ NHÀ'));
      String(plan.homework)
        .split('\n')
        .filter(Boolean)
        .forEach((l) => children.push(pText(l, { indent: 240, after: 40 })));
    }

    // Signature Table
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
                  ? [
                      pText('DUYỆT CỦA TỔ CHUYÊN MÔN', { align: AlignmentType.CENTER, bold: true, after: 500 }),
                      pText(plan.approverName, { align: AlignmentType.CENTER, bold: true })
                    ]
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
      sections: [
        {
          properties: {
            page: { margin: { top: 1134, bottom: 1134, left: 1417, right: 1134 } }
          },
          children
        }
      ]
    });

    const filename = `KHBD_5512_${slugifyFilename(plan.lessonTitle || 'GiaoAn')}.docx`;
    downloadBlob(await Packer.toBlob(doc), filename);
    showToast(`Đã xuất file Word: ${filename}`);
  } catch (err) {
    showToast(`Lỗi xuất Word: ${err.message}`);
  }
}
