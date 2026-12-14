// ============================================================================
// 5512 LESSON PLAN PREVIEW, WORD (.DOCX) & PDF EXPORTER
// Supports:
//  - Flexible Header: 'dam-doi' (Trường/Tổ/GV) or 'quoc-hieu' (Cộng hòa XHCN VN)
//  - Custom Approver Title, Location, Date & Embedded Teacher Signature Image
//  - Activity Column Preservation: 'four_steps', 'two_column', 'three_column'
//  - Embedded .docx Images via [[IMG_1]] placeholders in HTML, PDF & DOCX
//  - Inline [HS Giỏi] / [HS Yếu] differentiation (no separate Section IV)
// ============================================================================

import { escapeHtml, formatVietnameseSignDate, slugifyFilename, downloadBlob, showToast } from '../../core/ui.js';

function dataUrlToUint8Array(dataUrl) {
  const comma = String(dataUrl || '').indexOf(',');
  if (comma < 0) return null;
  const b64 = dataUrl.slice(comma + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function fitImageDims(w, h, maxW = 360, maxH = 220) {
  const nw = Number(w) || 320;
  const nh = Number(h) || 180;
  const scale = Math.min(1, maxW / nw, maxH / nh);
  return { width: Math.max(40, Math.round(nw * scale)), height: Math.max(24, Math.round(nh * scale)) };
}

function parseMarkdownTableBlock(lines, startIdx) {
  const rows = [];
  let i = startIdx;
  while (i < lines.length && lines[i].trim().startsWith('|')) {
    const raw = lines[i].trim();
    const cells = raw
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim());
    const isSep = cells.every((c) => /^:?-{2,}:?$/.test(c));
    if (!isSep && cells.some(Boolean)) rows.push(cells);
    i++;
  }
  return { rows, nextIdx: i };
}

function formatInlineTokensHtml(text, extractedImages = {}) {
  let safe = escapeHtml(text);
  // Highlight [HS Giỏi] and [HS Yếu] inline tags subtly
  safe = safe
    .replace(/\[HS Giỏi\]/gi, '<strong style="color:#047857;">[HS Giỏi]</strong>')
    .replace(/\[HS Yếu\]/gi, '<strong style="color:#B45309;">[HS Yếu]</strong>');
  // Replace [[IMG_x]] with actual extracted images
  safe = safe.replace(/\[\[(IMG_\d+)\]\]/g, (_, imgId) => {
    const img = extractedImages?.[imgId];
    if (!img?.dataUrl) return `<em style="color:#64748B;">[${imgId}]</em>`;
    return `<img src="${img.dataUrl}" alt="${imgId}" style="max-width:100%;max-height:240px;display:block;margin:6px auto;border:1px solid #E2E8F0;" />`;
  });
  return safe;
}

function renderLinesHtml(text, primaryHex = '#1E3A8A', softHex = '#EFF6FF', extractedImages = {}) {
  const lines = String(text || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trimEnd());
  if (!lines.some((l) => l.trim())) return '<p style="margin:4px 0;">—</p>';

  let html = '';
  let inList = false;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      i++;
      continue;
    }

    if (line.startsWith('|')) {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      const { rows, nextIdx } = parseMarkdownTableBlock(lines, i);
      if (rows.length) {
        const [head, ...body] = rows;
        html += `<table style="width:100%;border-collapse:collapse;margin:8px 0;font-size:13px;">
          <thead><tr>${head
            .map(
              (c) =>
                `<th style="border:1px solid #94A3B8;padding:6px 8px;background:${softHex};color:${primaryHex};text-align:left;">${formatInlineTokensHtml(c, extractedImages)}</th>`
            )
            .join('')}</tr></thead>
          <tbody>${body
            .map(
              (r) =>
                `<tr>${r
                  .map(
                    (c) =>
                      `<td style="border:1px solid #CBD5E1;padding:6px 8px;vertical-align:top;">${formatInlineTokensHtml(c, extractedImages)}</td>`
                  )
                  .join('')}</tr>`
            )
            .join('')}</tbody>
        </table>`;
      }
      i = nextIdx;
      continue;
    }

    const bulletMatch = line.match(/^(?:[-*•+])\s+(.+)$/);
    if (bulletMatch) {
      if (!inList) {
        html += '<ul style="margin:4px 0 6px;padding-left:20px;">';
        inList = true;
      }
      html += `<li style="margin:2px 0;">${formatInlineTokensHtml(bulletMatch[1], extractedImages)}</li>`;
    } else {
      if (inList) {
        html += '</ul>';
        inList = false;
      }
      html += `<p style="margin:4px 0;">${formatInlineTokensHtml(line, extractedImages)}</p>`;
    }
    i++;
  }

  if (inList) html += '</ul>';
  return html;
}

export function buildStandardTemplatePlan(plan) {
  const opts = plan.options || {};
  return {
    ...plan,
    mode: 'template',
    topicTitle: plan.topicTitle || 'CHỦ ĐỀ 1. MÁY TÍNH VÀ XÃ HỘI TRI THỨC',
    lessonTitle: plan.lessonTitle || 'BÀI 1: THÔNG TIN VÀ XỬ LÍ THÔNG TIN',
    duration: plan.duration || '2 tiết',
    objectives: {
      knowledge:
        '- Phân biệt được thông tin và dữ liệu.\n- Trình bày được đơn vị lưu trữ dữ liệu.\n- Nêu được sự ưu việt của việc sử dụng lưu trữ, xử lí và truyền thông số.',
      competencies:
        'Năng lực chung: Tự chủ và tự học, giao tiếp và hợp tác, giải quyết vấn đề và sáng tạo.\nNăng lực riêng: Chuyển đổi giữa các đơn vị đo lượng thông tin.',
      atmCompetency: opts.integrateATM ? '[Lồng ghép chỉ báo Năng lực An toàn mạng (ATM) theo Khối & Bài nếu có trong khung]' : '',
      digitalCompetency: opts.integrateDigital
        ? '- 1.1.NC1a: Khai thác thông tin từ nguồn học liệu số dưới sự hướng dẫn của GV.\n- 5.2.NC1b: Áp dụng công cụ số phù hợp để giải quyết vấn đề.'
        : '',
      aiCompetency: opts.integrateAI
        ? '- 6.1.NC1a: Sử dụng công cụ AI hoặc học liệu do AI tạo ra để tiếp nhận thông tin và kiểm chứng kết quả.'
        : '',
      qualities: '- Chăm chỉ, cẩn thận, tích cực xây dựng bài và hợp tác nhóm.'
    },
    materials:
      '- GV: KHBD, SGK, bài trình chiếu, máy chiếu, học liệu số / bộ câu hỏi Quizizz.\n- HS: SGK, vở ghi, thiết bị thực hành.',
    activities: [
      {
        name: '1. HOẠT ĐỘNG KHỞI ĐỘNG',
        objective: `Gợi mở về Thông tin và dữ liệu${opts.integrateAI ? '; tiếp nhận thông tin từ video AI khởi động (6.1.NC1a)' : ''}.`,
        content: 'HS xem tình huống khởi động và trả lời câu hỏi về khái niệm thông tin, dữ liệu.',
        product: 'Câu trả lời của HS về sự khác nhau giữa thông tin và dữ liệu.',
        organizationStyle: 'four_steps',
        tableHeaders: [],
        organizationRows: [],
        organization:
          `Bước 1: GV chuyển giao nhiệm vụ: GV trình chiếu tình huống khởi động và yêu cầu HS nhắc lại khái niệm thông tin, dữ liệu.${
            opts.diffSupport ? '\n[HS Yếu]: GV gợi ý ví dụ gần gũi (thời khóa biểu, nhiệt kế) để HS phân biệt.' : ''
          }${opts.diffHigh ? '\n[HS Giỏi]: Đặt câu hỏi mở rộng về tính độc lập giữa thông tin và dữ liệu.' : ''}\n` +
          `Bước 2: HS thực hiện nhiệm vụ học tập: HS quan sát, suy nghĩ câu trả lời.\n` +
          `Bước 3: Báo cáo kết quả, thảo luận: GV gọi 1-2 HS trả lời, HS khác nhận xét.\n` +
          `Bước 4: Đánh giá kết quả thực hiện: GV nhận xét và dẫn dắt vào bài mới.${
            opts.integrateDigital ? '\n[1.1.NC1a: HS tiếp cận, khai thác thông tin từ nguồn học liệu số dưới sự hướng dẫn của GV.]' : ''
          }`
      },
      {
        name: '2. HÌNH THÀNH KIẾN THỨC MỚI — Hoạt động 1: Thông tin và dữ liệu (Bảng 2 cột)',
        objective: 'Trình bày được quá trình xử lí thông tin và phân biệt dữ liệu, thông tin.',
        content: 'HS đọc SGK, thảo luận nhóm xây dựng kiến thức và làm Thực hành 1, 2.',
        product: 'Sơ đồ quá trình xử lí thông tin và kết quả Thực hành 1, 2.',
        organizationStyle: 'two_column',
        tableHeaders: ['HOẠT ĐỘNG CỦA GV VÀ HS', 'SẢN PHẨM DỰ KIẾN'],
        organizationRows: [
          {
            col1:
              `Bước 1: GV chuyển giao nhiệm vụ: GV chia nhóm 4 tìm hiểu quá trình xử lí thông tin của máy tính và làm Thực hành 1, 2.${
                opts.diffHigh ? '\n[HS Giỏi]: Lấy thêm ví dụ thực tế về một dữ liệu mang nhiều thông tin khác nhau.' : ''
              }${opts.diffSupport ? '\n[HS Yếu]: GV hướng dẫn đọc khung kiến thức trọng tâm để điền 3 bước xử lí.' : ''}\n` +
              `Bước 2: HS thảo luận nhóm; GV quan sát, hỗ trợ.\nBước 3: Đại diện nhóm trình bày.\nBước 4: GV nhận xét, chuẩn hóa kiến thức.`,
            col2:
              '1. Thông tin và dữ liệu\n- Quá trình xử lí thông tin gồm 3 bước: Tiếp nhận dữ liệu → Xử lí dữ liệu → Đưa ra kết quả.\n- Dữ liệu là thông tin đã được đưa vào máy tính; thông tin là ý nghĩa của dữ liệu.',
            col3: ''
          }
        ],
        organization: ''
      },
      {
        name: '2. HÌNH THÀNH KIẾN THỨC MỚI — Hoạt động 2: Đơn vị lưu trữ dữ liệu (Bảng 3 cột có NLS)',
        objective: `Trình bày được đơn vị lưu trữ dữ liệu, quy đổi đơn vị${opts.integrateDigital ? ' và khai thác học liệu số (5.2.NC1b)' : ''}.`,
        content: 'HS tìm hiểu đơn vị bit, byte, KB, MB, GB, TB và thực hành quy đổi.',
        product: 'Kết quả quy đổi đơn vị Thực hành 1, 2 (SGK).',
        organizationStyle: 'three_column',
        tableHeaders: ['HOẠT ĐỘNG CỦA GV - HS', 'DỰ KIẾN SẢN PHẨM', 'NLS'],
        organizationRows: [
          {
            col1:
              `Bước 1: GV cho HS nhắc lại bit, byte, xem video minh họa và làm Thực hành 1, 2 theo nhóm đôi.${
                opts.diffHigh ? '\n[HS Giỏi]: Ước lượng dung lượng lưu trữ một bộ sưu tập ảnh/video thực tế.' : ''
              }${opts.diffSupport ? '\n[HS Yếu]: Cung cấp sơ đồ nhân/chia 1024 giữa các đơn vị liền kề.' : ''}\n` +
              `Bước 2-4: HS thực hiện, báo cáo và GV chuẩn hóa kiến thức.`,
            col2:
              '2. Đơn vị lưu trữ dữ liệu\n- 1 Byte = 8 bit.\n- Các đơn vị hơn kém nhau 1024 lần (KB, MB, GB, TB).\n- Thực hành 2: 3 MB = 3072 KB; 2048 B = 2 KB.',
            col3: opts.integrateDigital
              ? '- 5.2.NC1b: Sử dụng công cụ số tìm hiểu video và máy tính cầm tay trong tính toán.\n- 1.1.NC1a: Khai thác thông tin từ tư liệu số.'
              : '—'
          }
        ],
        organization: ''
      },
      {
        name: '3. HOẠT ĐỘNG LUYỆN TẬP & VẬN DỤNG',
        objective: 'Củng cố toàn bài và vận dụng kiến thức giải quyết bài tập thực tiễn.',
        content: 'HS trả lời trắc nghiệm củng cố và thực hiện bài tập Luyện tập, Vận dụng (giữ nguyên câu hỏi gốc).',
        product: 'Đáp án câu hỏi trắc nghiệm và bài giải của HS.',
        organizationStyle: 'four_steps',
        tableHeaders: [],
        organizationRows: [],
        organization:
          'Bước 1: GV tổ chức HS hoàn thành bài tập Luyện tập và Vận dụng.\nBước 2: HS làm bài cá nhân/nhóm; GV quan sát hỗ trợ.\nBước 3: Đại diện HS trình bày kết quả.\nBước 4: GV chữa bài, chốt đáp án và tuyên dương.'
      }
    ],
    homework: '- Ghi nhớ kiến thức trong bài.\n- Hoàn thành các bài tập trong SBT và chuẩn bị bài mới.',
    extraSections: ''
  };
}

function renderOrgSectionHtml(act, primaryHex, softHex, extractedImages) {
  const rows = Array.isArray(act.organizationRows) ? act.organizationRows : [];
  if (!rows.length || act.organizationStyle === 'four_steps') {
    return act.organization
      ? `<div style="padding-left:14px;">${renderLinesHtml(act.organization, primaryHex, softHex, extractedImages)}</div>`
      : '';
  }

  const isThree = act.organizationStyle === 'three_column';
  const defaultHeaders = isThree
    ? ['HOẠT ĐỘNG CỦA GV - HS', 'DỰ KIẾN SẢN PHẨM', 'NLS']
    : ['HOẠT ĐỘNG CỦA GV VÀ HS', 'SẢN PHẨM DỰ KIẾN'];
  const headers = Array.isArray(act.tableHeaders) && act.tableHeaders.length >= (isThree ? 3 : 2)
    ? act.tableHeaders
    : defaultHeaders;

  const colWidths = isThree ? ['44%', '36%', '20%'] : ['52%', '48%'];

  return `
    <table style="width:100%;border-collapse:collapse;margin:6px 0 8px;font-size:13.5px;">
      <thead>
        <tr>
          <th style="width:${colWidths[0]};border:1px solid #94A3B8;padding:6px 10px;background:${softHex};color:${primaryHex};text-align:left;">${escapeHtml(headers[0])}</th>
          <th style="width:${colWidths[1]};border:1px solid #94A3B8;padding:6px 10px;background:${softHex};color:${primaryHex};text-align:left;">${escapeHtml(headers[1])}</th>
          ${
            isThree
              ? `<th style="width:${colWidths[2]};border:1px solid #94A3B8;padding:6px 10px;background:${softHex};color:${primaryHex};text-align:left;">${escapeHtml(headers[2])}</th>`
              : ''
          }
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (r) => `
          <tr>
            <td style="border:1px solid #CBD5E1;padding:6px 10px;vertical-align:top;">${renderLinesHtml(r.col1 ?? r.colLeft ?? '', primaryHex, softHex, extractedImages)}</td>
            <td style="border:1px solid #CBD5E1;padding:6px 10px;vertical-align:top;">${renderLinesHtml(r.col2 ?? r.colRight ?? '', primaryHex, softHex, extractedImages)}</td>
            ${
              isThree
                ? `<td style="border:1px solid #CBD5E1;padding:6px 10px;vertical-align:top;">${renderLinesHtml(r.col3 ?? '', primaryHex, softHex, extractedImages)}</td>`
                : ''
            }
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;
}

export function buildLessonPlanPreviewHtml(plan, palette) {
  const pHex = `#${palette.primary}`;
  const sHex = `#${palette.secondary}`;
  const aHex = `#${palette.accent}`;
  const softHex = `#${palette.softBg}`;
  const calloutHex = `#${palette.calloutBg}`;
  const signDateText = formatVietnameseSignDate(plan.signDate);
  const fullDateLine = plan.location ? `${plan.location}, ${signDateText}` : signDateText;
  const opts = plan.options || {};
  const acts = Array.isArray(plan.activities) ? plan.activities : [];
  const imgs = plan.extractedImages || {};

  const headerHtml =
    plan.headerStyle === 'quoc-hieu'
      ? `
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
        ${plan.topicTitle ? `<div style="text-align:center;font-weight:700;margin-top:2px;">${escapeHtml(plan.topicTitle)}</div>` : ''}
        <div style="text-align:center;font-weight:700;font-size:16px;color:${sHex};margin:4px 0;">${escapeHtml(plan.lessonTitle || 'Chưa đặt tên bài')}</div>
        <div class="khbd-doc-sub">
          <strong>Môn:</strong> ${escapeHtml(plan.subjectName || 'Tin học')} (${escapeHtml(plan.gradeLevel || '')}) ;
          <strong>Lớp:</strong> ${escapeHtml(plan.classNames || '—')} ;
          <strong>Thời gian thực hiện:</strong> ${escapeHtml(plan.duration || '2 tiết')}
        </div>
      `
      : `
        <div style="margin-bottom:10px;line-height:1.45;">
          <div style="font-weight:700;text-transform:uppercase;">${escapeHtml(plan.schoolName || 'TRƯỜNG THPT ĐẦM DƠI')}</div>
          <div style="font-weight:700;">${escapeHtml(plan.departmentName || 'TỔ: TIN HỌC – NGOẠI NGỮ')}</div>
          <div><strong>Giáo viên:</strong> ${escapeHtml(plan.teacherName || '—')}</div>
        </div>
        ${plan.topicTitle ? `<div style="text-align:center;font-weight:700;font-size:15px;color:${pHex};text-transform:uppercase;">${escapeHtml(plan.topicTitle)}</div>` : ''}
        <div class="khbd-doc-title" style="color:${pHex};margin-top:4px;">${escapeHtml(plan.lessonTitle || 'KẾ HOẠCH BÀI DẠY')}</div>
        <div class="khbd-doc-sub">
          Môn: ${escapeHtml(plan.subjectName || 'Tin học')} ${escapeHtml((plan.gradeLevel || '').replace(/^Khối\s*/i, ''))} ; Lớp: ${escapeHtml(plan.classNames || '—')}.<br/>
          Thời gian thực hiện: ${escapeHtml(plan.duration || '2 tiết')}.
        </div>
      `;

  const activitiesHtml = acts
    .map(
      (act, idx) => `
      <div style="margin-top:12px;">
        <div class="khbd-act-h" style="color:${sHex};">${escapeHtml(act.name || `Hoạt động ${idx + 1}`)}</div>
        ${act.objective ? `<p style="margin:4px 0;"><strong>a) Mục tiêu:</strong> ${formatInlineTokensHtml(act.objective, imgs)}</p>` : ''}
        ${act.content ? `<p style="margin:4px 0;"><strong>b) Nội dung:</strong></p><div style="padding-left:14px;">${renderLinesHtml(act.content, pHex, softHex, imgs)}</div>` : ''}
        ${act.product ? `<p style="margin:4px 0;"><strong>c) Sản phẩm:</strong> ${formatInlineTokensHtml(act.product, imgs)}</p>` : ''}
        ${
          (act.organizationRows && act.organizationRows.length && act.organizationStyle !== 'four_steps') ||
          act.organization
            ? `<p style="margin:4px 0;"><strong>d) Tổ chức thực hiện:</strong></p>${renderOrgSectionHtml(act, pHex, softHex, imgs)}`
            : ''
        }
      </div>`
    )
    .join('');

  return `
    <div class="khbd-preview-sheet" style="--lp-primary:${pHex};--lp-secondary:${sHex};--lp-accent:${aHex};--lp-soft:${softHex};--lp-callout-bg:${calloutHex};">
      ${headerHtml}

      <div class="khbd-sec-h">I. MỤC TIÊU</div>
      <p style="margin:4px 0;"><strong>1. Kiến thức</strong></p>
      <div style="padding-left:14px;">${renderLinesHtml(plan.objectives?.knowledge, pHex, softHex, imgs)}</div>

      <p style="margin:6px 0 4px;"><strong>2. Năng lực</strong></p>
      <div style="padding-left:14px;">
        ${renderLinesHtml(plan.objectives?.competencies, pHex, softHex, imgs)}
        ${
          opts.integrateATM && plan.objectives?.atmCompetency
            ? `<div class="khbd-callout" style="border-color:${pHex};background:${softHex};"><strong>Năng lực An toàn mạng (ATM):</strong>${renderLinesHtml(plan.objectives.atmCompetency, pHex, softHex, imgs)}</div>`
            : ''
        }
        ${
          opts.integrateDigital && plan.objectives?.digitalCompetency
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>Năng lực số (NLS):</strong>${renderLinesHtml(plan.objectives.digitalCompetency, pHex, softHex, imgs)}</div>`
            : ''
        }
        ${
          opts.integrateAI && plan.objectives?.aiCompetency
            ? `<div class="khbd-callout" style="border-color:${aHex};background:${calloutHex};"><strong>Năng lực AI:</strong>${renderLinesHtml(plan.objectives.aiCompetency, pHex, softHex, imgs)}</div>`
            : ''
        }
      </div>

      <p style="margin:6px 0 4px;"><strong>3. Phẩm chất</strong></p>
      <div style="padding-left:14px;">${renderLinesHtml(plan.objectives?.qualities, pHex, softHex, imgs)}</div>

      <div class="khbd-sec-h">II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU</div>
      <div style="padding-left:14px;">${renderLinesHtml(plan.materials, pHex, softHex, imgs)}</div>

      <div class="khbd-sec-h">III. TIẾN TRÌNH DẠY HỌC</div>
      ${activitiesHtml}

      ${
        plan.homework
          ? `<div class="khbd-sec-h">* HƯỚNG DẪN VỀ NHÀ</div><div style="padding-left:14px;">${renderLinesHtml(plan.homework, pHex, softHex, imgs)}</div>`
          : ''
      }

      ${
        plan.extraSections
          ? `<div class="khbd-sec-h">PHỤ LỤC / KIỂM TRA ĐÁNH GIÁ KÈM THEO</div><div style="padding-left:14px;">${renderLinesHtml(plan.extraSections, pHex, softHex, imgs)}</div>`
          : ''
      }

      <table class="khbd-sign-table">
        <tr>
          <td>
            ${
              plan.approverName
                ? `<strong>${escapeHtml(plan.approverTitle || 'Tổ phó ký duyệt')}</strong><br/><br/><br/><br/><strong>${escapeHtml(plan.approverName)}</strong>`
                : ''
            }
          </td>
          <td>
            <em>${escapeHtml(fullDateLine)}</em><br/>
            <strong>Giáo viên</strong><br/>
            ${
              plan.signatureDataUrl
                ? `<img src="${plan.signatureDataUrl}" alt="Chữ ký giáo viên" style="max-height:72px;max-width:180px;display:block;margin:6px auto;" />`
                : '<br/><br/><br/>'
            }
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
      ImageRun,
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
    const imgs = plan.extractedImages || {};
    const noBorder = {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }
    };
    const cellBorder = {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' }
    };
    const boxBorder = {
      top: { style: BorderStyle.SINGLE, size: 6, color: palette.accent },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: palette.accent },
      left: { style: BorderStyle.SINGLE, size: 18, color: palette.accent },
      right: { style: BorderStyle.SINGLE, size: 6, color: palette.accent }
    };

    const pText = (text, o = {}) =>
      new Paragraph({
        spacing: { after: o.after ?? 70, before: o.before ?? 0, line: 276 },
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

    const buildLineParagraphsWithImages = (rawLine, indent = 240, maxImgW = 340) => {
      const clean = String(rawLine || '').trim();
      if (!clean) return [];
      const bullet = clean.match(/^[-*•+]\s+(.+)$/);
      const bodyStr = bullet ? `• ${bullet[1]}` : clean;

      const tokenRegex = /\[\[(IMG_\d+)\]\]/g;
      if (!tokenRegex.test(bodyStr)) {
        return [pText(bodyStr, { indent, after: 40 })];
      }

      const out = [];
      const segments = bodyStr.split(/(\[\[IMG_\d+\]\])/g);
      for (const seg of segments) {
        const m = seg.match(/^\[\[(IMG_\d+)\]\]$/);
        if (m) {
          const imgObj = imgs[m[1]];
          const bytes = imgObj?.dataUrl ? dataUrlToUint8Array(imgObj.dataUrl) : null;
          if (bytes) {
            const dims = fitImageDims(imgObj.width, imgObj.height, maxImgW, 200);
            out.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 40, after: 60 },
                children: [new ImageRun({ data: bytes, transformation: dims })]
              })
            );
          }
        } else if (seg.trim()) {
          out.push(pText(seg.trim(), { indent, after: 40 }));
        }
      }
      return out;
    };

    const pLabeled = (label, value, indent = 0) =>
      new Paragraph({
        spacing: { after: 70, line: 276 },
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
                margins: { top: 90, bottom: 90, left: 140, right: 140 },
                children: [
                  pText(label, { bold: true, after: 40 }),
                  ...String(text || '')
                    .split('\n')
                    .filter(Boolean)
                    .flatMap((l) => buildLineParagraphsWithImages(l, 120, 320))
                ]
              })
            ]
          })
        ]
      });

    const appendRichTextToDocx = (targetArr, text, baseIndent = 180, maxImgW = 360) => {
      const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
      let i = 0;
      while (i < lines.length) {
        const line = lines[i].trim();
        if (!line) {
          i++;
          continue;
        }
        if (line.startsWith('|')) {
          const { rows, nextIdx } = parseMarkdownTableBlock(lines, i);
          if (rows.length) {
            targetArr.push(
              new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: rows.map(
                  (r, rIdx) =>
                    new TableRow({
                      children: r.map(
                        (c) =>
                          new TableCell({
                            borders: cellBorder,
                            shading: rIdx === 0 ? { type: ShadingType.CLEAR, fill: palette.softBg } : undefined,
                            margins: { top: 60, bottom: 60, left: 100, right: 100 },
                            children: [pText(c, { bold: rIdx === 0, color: rIdx === 0 ? palette.primary : '111827', size: 24, after: 20 })]
                          })
                      )
                    })
                )
              }),
              pText('', { after: 40 })
            );
          }
          i = nextIdx;
          continue;
        }
        buildLineParagraphsWithImages(line, baseIndent, maxImgW).forEach((p) => targetArr.push(p));
        i++;
      }
    };

    const children = [];

    // Header
    if (plan.headerStyle === 'quoc-hieu') {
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
        }),
        pText('KẾ HOẠCH BÀI DẠY', { align: AlignmentType.CENTER, bold: true, size: 34, color: palette.primary, before: 160, after: 40 })
      );
      if (plan.topicTitle) children.push(pText(plan.topicTitle, { align: AlignmentType.CENTER, bold: true, size: 26, after: 30 }));
      children.push(
        pText(plan.lessonTitle || '', { align: AlignmentType.CENTER, bold: true, size: 28, color: palette.secondary, after: 40 }),
        pText(
          `Môn: ${plan.subjectName || 'Tin học'} (${plan.gradeLevel || ''}) ; Lớp: ${plan.classNames || ''} ; Thời gian thực hiện: ${plan.duration || ''}`,
          { align: AlignmentType.CENTER, italics: true, size: 24, after: 140 }
        )
      );
    } else {
      children.push(
        pText((plan.schoolName || 'TRƯỜNG THPT ĐẦM DƠI').toUpperCase(), { bold: true, size: 26, after: 20 }),
        pText(plan.departmentName || 'TỔ: TIN HỌC – NGOẠI NGỮ', { bold: true, size: 26, after: 20 }),
        pText(`Giáo viên: ${plan.teacherName || ''}`, { size: 26, after: 120 })
      );
      if (plan.topicTitle) {
        children.push(pText(plan.topicTitle.toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 28, color: palette.primary, after: 40 }));
      }
      children.push(
        pText((plan.lessonTitle || '').toUpperCase(), { align: AlignmentType.CENTER, bold: true, size: 30, color: palette.primary, after: 40 }),
        pText(`Môn: ${plan.subjectName || 'Tin học'} ${(plan.gradeLevel || '').replace(/^Khối\s*/i, '')} ; Lớp: ${plan.classNames || ''}.`, {
          align: AlignmentType.CENTER,
          size: 26,
          after: 20
        }),
        pText(`Thời gian thực hiện: ${plan.duration || ''}.`, { align: AlignmentType.CENTER, italics: true, size: 26, after: 140 })
      );
    }

    // I. MỤC TIÊU
    children.push(sectionHeading('I. MỤC TIÊU'));
    children.push(pText('1. Kiến thức', { bold: true, after: 40 }));
    appendRichTextToDocx(children, plan.objectives?.knowledge, 240);

    children.push(pText('2. Năng lực', { bold: true, before: 80, after: 40 }));
    appendRichTextToDocx(children, plan.objectives?.competencies, 240);
    if (opts.integrateATM && plan.objectives?.atmCompetency) {
      children.push(calloutBox('Năng lực An toàn mạng (ATM):', plan.objectives.atmCompetency), pText('', { after: 40 }));
    }
    if (opts.integrateDigital && plan.objectives?.digitalCompetency) {
      children.push(calloutBox('Năng lực số (NLS):', plan.objectives.digitalCompetency), pText('', { after: 40 }));
    }
    if (opts.integrateAI && plan.objectives?.aiCompetency) {
      children.push(calloutBox('Năng lực AI:', plan.objectives.aiCompetency), pText('', { after: 40 }));
    }

    children.push(pText('3. Phẩm chất', { bold: true, before: 80, after: 40 }));
    appendRichTextToDocx(children, plan.objectives?.qualities, 240);

    // II. THIẾT BỊ
    children.push(sectionHeading('II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU'));
    appendRichTextToDocx(children, plan.materials, 240);

    // III. TIẾN TRÌNH DẠY HỌC
    children.push(sectionHeading('III. TIẾN TRÌNH DẠY HỌC'));
    (plan.activities || []).forEach((act, idx) => {
      children.push(pText(act.name || `Hoạt động ${idx + 1}`, { bold: true, color: palette.secondary, size: 27, before: 140, after: 60 }));
      if (act.objective) children.push(pLabeled('a) Mục tiêu: ', act.objective));
      if (act.content) {
        children.push(pText('b) Nội dung:', { bold: true, after: 40 }));
        appendRichTextToDocx(children, act.content, 240);
      }
      if (act.product) children.push(pLabeled('c) Sản phẩm: ', act.product));

      const orgRows = Array.isArray(act.organizationRows) ? act.organizationRows : [];
      if (orgRows.length && act.organizationStyle !== 'four_steps') {
        children.push(pText('d) Tổ chức thực hiện:', { bold: true, after: 40 }));
        const isThree = act.organizationStyle === 'three_column';
        const defHeads = isThree
          ? ['HOẠT ĐỘNG CỦA GV - HS', 'DỰ KIẾN SẢN PHẨM', 'NLS']
          : ['HOẠT ĐỘNG CỦA GV VÀ HS', 'SẢN PHẨM DỰ KIẾN'];
        const heads = Array.isArray(act.tableHeaders) && act.tableHeaders.length >= (isThree ? 3 : 2) ? act.tableHeaders : defHeads;
        const widths = isThree ? [44, 36, 20] : [52, 48];

        const makeCell = (text, widthPct, isHeader = false) => {
          const cellChildren = isHeader
            ? [pText(text, { bold: true, color: palette.primary, size: 24, after: 20 })]
            : [];
          if (!isHeader) {
            const lines = String(text || '').split('\n').filter(Boolean);
            if (!lines.length) cellChildren.push(pText(' ', { after: 20 }));
            else lines.forEach((l) => buildLineParagraphsWithImages(l, 0, isThree ? 180 : 220).forEach((p) => cellChildren.push(p)));
          }
          return new TableCell({
            borders: cellBorder,
            width: { size: widthPct, type: WidthType.PERCENTAGE },
            shading: isHeader ? { type: ShadingType.CLEAR, fill: palette.softBg } : undefined,
            margins: { top: 70, bottom: 70, left: 90, right: 90 },
            children: cellChildren
          });
        };

        const headerRow = new TableRow({
          children: isThree
            ? [makeCell(heads[0], widths[0], true), makeCell(heads[1], widths[1], true), makeCell(heads[2], widths[2], true)]
            : [makeCell(heads[0], widths[0], true), makeCell(heads[1], widths[1], true)]
        });

        const dataRows = orgRows.map(
          (r) =>
            new TableRow({
              children: isThree
                ? [
                    makeCell(r.col1 ?? r.colLeft ?? '', widths[0]),
                    makeCell(r.col2 ?? r.colRight ?? '', widths[1]),
                    makeCell(r.col3 ?? '', widths[2])
                  ]
                : [makeCell(r.col1 ?? r.colLeft ?? '', widths[0]), makeCell(r.col2 ?? r.colRight ?? '', widths[1])]
            })
        );

        children.push(
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [headerRow, ...dataRows] }),
          pText('', { after: 40 })
        );
      } else if (act.organization) {
        children.push(pText('d) Tổ chức thực hiện:', { bold: true, after: 40 }));
        appendRichTextToDocx(children, act.organization, 240);
      }
    });

    if (plan.homework) {
      children.push(sectionHeading('* HƯỚNG DẪN VỀ NHÀ'));
      appendRichTextToDocx(children, plan.homework, 240);
    }

    if (plan.extraSections) {
      children.push(sectionHeading('PHỤ LỤC / KIỂM TRA ĐÁNH GIÁ KÈM THEO'));
      appendRichTextToDocx(children, plan.extraSections, 120);
    }

    // Signature block with optional Teacher Signature Image
    const signDateText = formatVietnameseSignDate(plan.signDate);
    const fullDateLine = plan.location ? `${plan.location}, ${signDateText}` : signDateText;
    const rightSignChildren = [
      pText(fullDateLine, { align: AlignmentType.CENTER, italics: true, after: 20 }),
      pText('Giáo viên', { align: AlignmentType.CENTER, bold: true, after: plan.signatureDataUrl ? 40 : 500 })
    ];
    if (plan.signatureDataUrl) {
      const sigBytes = dataUrlToUint8Array(plan.signatureDataUrl);
      if (sigBytes) {
        rightSignChildren.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 20, after: 40 },
            children: [new ImageRun({ data: sigBytes, transformation: { width: 140, height: 64 } })]
          })
        );
      }
    }
    rightSignChildren.push(pText(plan.teacherName || 'Giáo viên', { align: AlignmentType.CENTER, bold: true }));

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
                      pText(plan.approverTitle || 'Tổ phó ký duyệt', { align: AlignmentType.CENTER, bold: true, after: 560 }),
                      pText(plan.approverName, { align: AlignmentType.CENTER, bold: true })
                    ]
                  : [pText('')]
              }),
              new TableCell({
                borders: noBorder,
                width: { size: 50, type: WidthType.PERCENTAGE },
                children: rightSignChildren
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
