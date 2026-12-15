// ============================================================================
// OLM QUESTION NORMALIZER — WORD (.DOCX) & PLAIN TEXT EXPORTER
// Exact OLM Import Format:
//  - MCQ: Câu X. [NB|TH|VD|VDC] <Nội dung>
//         A. ... / B. ... / C. ... / D. ... (đáp án đúng: gạch chân + đậm + đỏ chữ cái)
//         Lời giải
//         <Nội dung lời giải>
//  - True/False: Câu X. [TF][NB|TH|VD|VDC] <Nội dung dẫn>
//         A. ... / B. ... / C. ... / D. ... (các ý đúng: gạch chân + đậm + đỏ chữ cái)
//         Lời giải (nếu có)
// ============================================================================

import { slugifyFilename, downloadBlob, showToast } from '../../core/ui.js';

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

export function buildOlmHeaderTag(q) {
  const lvl = (q.level || 'NB').toUpperCase();
  return q.type === 'tf' ? `[TF][${lvl}]` : `[${lvl}]`;
}

export function computeQuestionDisplayNumbers(questions, renumberByType = true) {
  if (!renumberByType) {
    return questions.map((q, idx) => ({ ...q, displayNumber: q.number || idx + 1 }));
  }
  let mcqCount = 0;
  let tfCount = 0;
  return questions.map((q) => {
    if (q.type === 'tf') {
      tfCount++;
      return { ...q, displayNumber: tfCount };
    }
    mcqCount++;
    return { ...q, displayNumber: mcqCount };
  });
}

export function buildOlmPlainText(questions, { renumberByType = true, includeSolution = true } = {}) {
  const numbered = computeQuestionDisplayNumbers(questions, renumberByType);
  return numbered
    .map((q) => {
      const tag = buildOlmHeaderTag(q);
      const lines = [`Câu ${q.displayNumber}. ${tag} ${String(q.stem || '').trim()}`];
      (q.options || []).forEach((opt, i) => {
        const lbl = opt.label || ['A', 'B', 'C', 'D'][i] || String.fromCharCode(65 + i);
        const mark = opt.isCorrect ? '*' : '';
        lines.push(`${mark}${lbl}. ${String(opt.text || '').trim()}`);
      });
      if (includeSolution && String(q.explanation || '').trim()) {
        lines.push('Lời giải');
        lines.push(String(q.explanation || '').trim());
      }
      return lines.join('\n');
    })
    .join('\n');
}

export async function exportOlmQuestionsToDocx(
  questions,
  {
    title = 'Bo_Cau_Hoi_OLM',
    renumberByType = true,
    includeSolution = true,
    extractedImages = {}
  } = {}
) {
  if (!window.docx) return showToast('Thư viện Word (.docx) chưa sẵn sàng.');
  if (!questions?.length) return showToast('Chưa có câu hỏi nào để xuất.');

  try {
    const { Document, Packer, Paragraph, TextRun, ImageRun, UnderlineType, AlignmentType } = window.docx;
    const FONT = 'Times New Roman';
    const SIZE = 26; // 13pt
    const numbered = computeQuestionDisplayNumbers(questions, renumberByType);
    const children = [];

    const pushTextWithImages = (prefixRuns, rawText, afterSpacing = 60) => {
      const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
      lines.forEach((rawLine, lineIdx) => {
        const line = rawLine.trim();
        if (!line && lineIdx > 0) return;

        const segments = line.split(/(\[\[IMG_\d+\]\])/g);
        const inlineRuns = lineIdx === 0 ? [...prefixRuns] : [];
        let hasInline = inlineRuns.length > 0;

        for (const seg of segments) {
          const m = seg.match(/^\[\[(IMG_\d+)\]\]$/);
          if (m) {
            if (hasInline) {
              children.push(new Paragraph({ spacing: { after: 40, line: 276 }, children: inlineRuns.splice(0) }));
              hasInline = false;
            }
            const imgObj = extractedImages?.[m[1]];
            const bytes = imgObj?.dataUrl ? dataUrlToUint8Array(imgObj.dataUrl) : null;
            if (bytes) {
              children.push(
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 40, after: 60 },
                  children: [new ImageRun({ data: bytes, transformation: fitImageDims(imgObj.width, imgObj.height) })]
                })
              );
            }
          } else if (seg) {
            inlineRuns.push(new TextRun({ text: seg, font: FONT, size: SIZE, color: '111827' }));
            hasInline = true;
          }
        }

        if (hasInline) {
          children.push(
            new Paragraph({
              spacing: { after: lineIdx === lines.length - 1 ? afterSpacing : 40, line: 276 },
              children: inlineRuns
            })
          );
        }
      });
    };

    numbered.forEach((q) => {
      const tag = buildOlmHeaderTag(q);
      // Question Stem: Câu X. [NB] ...
      pushTextWithImages(
        [
          new TextRun({ text: `Câu ${q.displayNumber}. `, font: FONT, size: SIZE, bold: true, color: '111827' }),
          new TextRun({ text: `${tag} `, font: FONT, size: SIZE, bold: true, color: '1D4ED8' })
        ],
        q.stem || '',
        50
      );

      // Options A, B, C, D — OLM detects correct answer by Underlined (and/or Red) option label "A."
      (q.options || []).forEach((opt, i) => {
        const lbl = opt.label || ['A', 'B', 'C', 'D'][i] || String.fromCharCode(65 + i);
        const isCorrect = Boolean(opt.isCorrect);
        const labelRun = new TextRun({
          text: `${lbl}.`,
          font: FONT,
          size: SIZE,
          bold: isCorrect,
          color: isCorrect ? 'DC2626' : '111827',
          underline: isCorrect ? { type: UnderlineType.SINGLE, color: 'DC2626' } : undefined
        });
        const spaceRun = new TextRun({ text: ' ', font: FONT, size: SIZE });
        pushTextWithImages([labelRun, spaceRun], opt.text || '', 40);
      });

      // Explanation ("Lời giải")
      if (includeSolution && String(q.explanation || '').trim()) {
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 30, line: 276 },
            children: [new TextRun({ text: 'Lời giải', font: FONT, size: SIZE, bold: true, color: '111827' })]
          })
        );
        pushTextWithImages([], q.explanation, 100);
      } else {
        // Small gap before next question
        children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: '', size: 12 })] }));
      }
    });

    const doc = new Document({
      sections: [
        {
          properties: { page: { margin: { top: 1134, bottom: 1134, left: 1417, right: 1134 } } },
          children
        }
      ]
    });

    const filename = `OLM_${slugifyFilename(title)}.docx`;
    downloadBlob(await Packer.toBlob(doc), filename);
    showToast(`Đã xuất file Word chuẩn OLM: ${filename}`);
  } catch (err) {
    showToast(`Lỗi xuất Word OLM: ${err.message}`);
  }
}
