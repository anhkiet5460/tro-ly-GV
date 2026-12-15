// ============================================================================
// APP 04: KHO LƯU TRỮ CÁ NHÂN (Bài tập VNOJ + Contest Builder, Lịch sử chấm, KHBD 5512, Câu hỏi OLM)
// ============================================================================

import { getConfig } from '../../core/config.js';
import {
  getAllProblems,
  deleteProblem,
  getAllSessions,
  deleteSession,
  getAllLessonPlans,
  deleteLessonPlan,
  getAllOlmSets,
  deleteOlmSet
} from '../../core/storage.js';
import { toThemisCode } from '../../core/pyodide.js';
import { escapeHtml, formatDate, downloadBlob, showToast } from '../../core/ui.js';

function cleanLatexText(text) {
  return String(text || '')
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/(^|[^~\\])~(?!~)([^\n~]+?)~(?!~)/g, '$1$2')
    .replace(/\$([^$\n]+?)\$/g, '$1')
    .replace(/\\%/g, '%')
    .replace(/\\le\b|\\leq\b/g, '≤')
    .replace(/\\ge\b|\\geq\b/g, '≥')
    .replace(/\\ne\b|\\neq\b/g, '≠')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\times\b/g, '×')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

async function exportContestDocx(selectedProblems) {
  if (!window.docx) return showToast('Thư viện Word (.docx) chưa sẵn sàng.');
  if (!selectedProblems.length) return showToast('Hãy tích chọn ít nhất 1 bài tập để tạo đề thi.');

  try {
    const cfg = getConfig();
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
      ShadingType,
      PageBreak
    } = window.docx;

    const FONT = 'Times New Roman';
    const MONO = 'Consolas';
    const border = {
      top: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
      left: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
      right: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' }
    };

    const children = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: (cfg.defaultSchool || 'TRƯỜNG THPT ĐẦM DƠI').toUpperCase(), font: FONT, size: 24, bold: true })]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 40 },
        children: [new TextRun({ text: 'ĐỀ THI / BÀI TẬP LẬP TRÌNH TỔNG HỢP', font: FONT, size: 32, bold: true, color: '1E3A8A' })]
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        children: [new TextRun({ text: `Môn: Tin học  •  Số lượng bài: ${selectedProblems.length} bài`, font: FONT, size: 24, italics: true })]
      }),
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: 'TỔNG QUAN CÁC BÀI TOÁN', font: FONT, size: 26, bold: true, color: '1E3A8A' })]
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: ['Bài', 'Tên bài toán', 'Tệp Input / Output', 'Mã VNOJ'].map(
              (h) =>
                new TableCell({
                  borders: border,
                  shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
                  margins: { top: 70, bottom: 70, left: 90, right: 90 },
                  children: [new Paragraph({ children: [new TextRun({ text: h, font: FONT, size: 24, bold: true, color: '1E3A8A' })] })]
                })
            )
          }),
          ...selectedProblems.map((p, idx) => {
            const folder = p.ioConfig?.folderName || toThemisCode(p.code);
            const ioStr =
              p.ioConfig?.ioMode === 'file'
                ? `${p.ioConfig.inputFile} / ${p.ioConfig.outputFile}`
                : `stdin / stdout (${folder}.INP/.OUT)`;
            return new TableRow({
              children: [`Bài ${idx + 1}`, p.title || '—', ioStr, p.code || '—'].map(
                (val) =>
                  new TableCell({
                    borders: border,
                    margins: { top: 60, bottom: 60, left: 90, right: 90 },
                    children: [new Paragraph({ children: [new TextRun({ text: val, font: FONT, size: 23 })] })]
                  })
              )
            });
          })
        ]
      })
    ];

    selectedProblems.forEach((p, idx) => {
      children.push(
        new Paragraph({ children: [new PageBreak()] }),
        new Paragraph({
          spacing: { after: 60 },
          children: [new TextRun({ text: `BÀI ${idx + 1}. ${(p.title || '').toUpperCase()}`, font: FONT, size: 28, bold: true, color: '1E3A8A' })]
        }),
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: `Mã bài: ${p.code || ''}  |  ${
                p.ioConfig?.ioMode === 'file'
                  ? `Tệp: ${p.ioConfig.inputFile} / ${p.ioConfig.outputFile}`
                  : 'Chuẩn VNOJ (stdin / stdout)'
              }`,
              font: FONT,
              size: 22,
              italics: true
            })
          ]
        })
      );

      let inFence = false;
      for (const rawLine of String(p.content || '').split('\n')) {
        if (rawLine.trim().startsWith('```')) {
          inFence = !inFence;
          continue;
        }
        if (inFence) {
          children.push(new Paragraph({ spacing: { after: 20 }, children: [new TextRun({ text: rawLine || ' ', font: MONO, size: 20 })] }));
          continue;
        }
        if (/^##+\s+/.test(rawLine)) {
          children.push(
            new Paragraph({
              spacing: { before: 140, after: 50 },
              children: [new TextRun({ text: cleanLatexText(rawLine.replace(/^##+\s+/, '')), font: FONT, size: 25, bold: true })]
            })
          );
          continue;
        }
        if (!rawLine.trim()) continue;
        children.push(
          new Paragraph({
            spacing: { after: 70, line: 276 },
            children: [new TextRun({ text: cleanLatexText(rawLine).replace(/^[-*]\s+/, '• '), font: FONT, size: 24 })]
          })
        );
      }
    });

    const doc = new Document({
      sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1417, right: 1134 } } }, children }]
    });
    const fn = `DeThi_TongHop_${selectedProblems.length}Bai_${new Date().toISOString().slice(0, 10)}.docx`;
    downloadBlob(await Packer.toBlob(doc), fn);
    showToast(`Đã xuất Đề thi tổng hợp (${selectedProblems.length} bài): ${fn}`);
  } catch (err) {
    showToast(`Lỗi xuất đề thi: ${err.message}`);
  }
}

export const vaultApp = {
  id: 'vault',

  async mount(container, ctx) {
    let activeTab = ctx?.params?.tab || 'problems';
    const selectedContestIds = new Set();

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Kho lưu trữ cá nhân trên trình duyệt</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-primary btn-sm" id="vBtnExportContest" hidden>📑 Xuất Đề thi HSG tổng hợp (.docx)</button>
            <span class="panel-meta">INDEXEDDB LOCAL</span>
          </div>
        </div>
        <div class="panel-body form-stack">
          <div class="row-between">
            <div class="mode-group" id="vTabs">
              <button type="button" class="mode-btn ${activeTab === 'problems' ? 'active' : ''}" data-vtab="problems">Bài tập VNOJ (<span id="vProbCnt">0</span>)</button>
              <button type="button" class="mode-btn ${activeTab === 'sessions' ? 'active' : ''}" data-vtab="sessions">Lịch sử chấm (<span id="vSessCnt">0</span>)</button>
              <button type="button" class="mode-btn ${activeTab === 'lessons' ? 'active' : ''}" data-vtab="lessons">KHBD 5512 (<span id="vLessonCnt">0</span>)</button>
              <button type="button" class="mode-btn ${activeTab === 'olm' ? 'active' : ''}" data-vtab="olm">Câu hỏi OLM (<span id="vOlmCnt">0</span>)</button>
            </div>
            <input type="text" id="vSearch" style="width:240px;" placeholder="Tìm kiếm..." />
          </div>

          <div id="vList" class="archive-list"></div>
        </div>
      </div>
    `;

    const [problems, sessions, lessons, olmSets] = await Promise.all([
      getAllProblems(),
      getAllSessions(),
      getAllLessonPlans(),
      getAllOlmSets()
    ]);

    const btnContest = container.querySelector('#vBtnExportContest');

    const updateCounts = () => {
      container.querySelector('#vProbCnt').textContent = problems.length;
      container.querySelector('#vSessCnt').textContent = sessions.length;
      container.querySelector('#vLessonCnt').textContent = lessons.length;
      container.querySelector('#vOlmCnt').textContent = olmSets.length;
      btnContest.hidden = activeTab !== 'problems' || selectedContestIds.size === 0;
      if (!btnContest.hidden) {
        btnContest.textContent = `📑 Xuất Đề thi tổng hợp (${selectedContestIds.size} bài .docx)`;
      }
    };

    const renderList = () => {
      updateCounts();
      const q = container.querySelector('#vSearch').value.trim().toLowerCase();
      const listEl = container.querySelector('#vList');

      if (activeTab === 'problems') {
        const items = problems.filter(
          (p) => !q || (p.title || '').toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q)
        );
        listEl.innerHTML = items.length
          ? items
              .map(
                (p) => `
              <div class="archive-card">
                <div>
                  <div class="row-between" style="align-items:flex-start;">
                    <div class="archive-card-title">${escapeHtml(p.title || 'Chưa đặt tên')}</div>
                    <label title="Chọn để ghép Đề thi tổng hợp" style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;cursor:pointer;">
                      <input type="checkbox" data-contest-chk="${p.id}" ${selectedContestIds.has(p.id) ? 'checked' : ''} style="width:auto;" /> Ghép đề
                    </label>
                  </div>
                  <div class="archive-card-meta"><code>${escapeHtml(p.code)}</code> • ${escapeHtml(p.categories || 'Cơ bản')}</div>
                  <div class="archive-card-meta">Cập nhật: ${formatDate(p.updatedAt)}</div>
                </div>
                <div class="inline-actions">
                  <button type="button" class="btn btn-primary btn-sm" data-open-prob="${p.id}">Mở soạn thảo</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-prob="${p.id}">Xóa</button>
                </div>
              </div>`
              )
              .join('')
          : '<span class="hint">Chưa có bài tập nào được lưu.</span>';

        listEl.querySelectorAll('[data-contest-chk]').forEach((chk) =>
          chk.addEventListener('change', () => {
            if (chk.checked) selectedContestIds.add(chk.dataset.contestChk);
            else selectedContestIds.delete(chk.dataset.contestChk);
            updateCounts();
          })
        );
        listEl.querySelectorAll('[data-open-prob]').forEach((b) =>
          b.addEventListener('click', () => {
            const p = problems.find((x) => x.id === b.dataset.openProb);
            if (p) ctx.navigate('problem-normalizer', { problem: p });
          })
        );
        listEl.querySelectorAll('[data-del-prob]').forEach((b) =>
          b.addEventListener('click', async () => {
            await deleteProblem(b.dataset.delProb);
            selectedContestIds.delete(b.dataset.delProb);
            const idx = problems.findIndex((x) => x.id === b.dataset.delProb);
            if (idx >= 0) problems.splice(idx, 1);
            renderList();
            showToast('Đã xóa bài tập.');
          })
        );
      } else if (activeTab === 'sessions') {
        const items = sessions.filter((s) => !q || (s.name || '').toLowerCase().includes(q));
        listEl.innerHTML = items.length
          ? items
              .map(
                (s) => `
              <div class="archive-card">
                <div>
                  <div class="archive-card-title">${escapeHtml(s.name || 'Đợt chấm')}</div>
                  <div class="archive-card-meta">${(s.submissions || []).length} bài nộp • Thang ${s.maxScore || 20}</div>
                  <div class="archive-card-meta">Lưu lúc: ${formatDate(s.updatedAt)}</div>
                </div>
                <div class="inline-actions">
                  <button type="button" class="btn btn-primary btn-sm" data-open-sess="${s.id}">Mở lại</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-sess="${s.id}">Xóa</button>
                </div>
              </div>`
              )
              .join('')
          : '<span class="hint">Chưa có lịch sử chấm bài nào.</span>';

        listEl.querySelectorAll('[data-open-sess]').forEach((b) =>
          b.addEventListener('click', () => {
            const s = sessions.find((x) => x.id === b.dataset.openSess);
            if (s) ctx.navigate('code-analyzer', { session: s });
          })
        );
        listEl.querySelectorAll('[data-del-sess]').forEach((b) =>
          b.addEventListener('click', async () => {
            await deleteSession(b.dataset.delSess);
            const idx = sessions.findIndex((x) => x.id === b.dataset.delSess);
            if (idx >= 0) sessions.splice(idx, 1);
            renderList();
            showToast('Đã xóa đợt chấm.');
          })
        );
      } else if (activeTab === 'lessons') {
        const items = lessons.filter(
          (l) => !q || (l.lessonTitle || '').toLowerCase().includes(q) || (l.classNames || '').toLowerCase().includes(q)
        );
        listEl.innerHTML = items.length
          ? items
              .map(
                (l) => `
              <div class="archive-card">
                <div>
                  <div class="archive-card-title">${escapeHtml(l.lessonTitle || 'Kế hoạch bài dạy 5512')}</div>
                  <div class="archive-card-meta">Lớp: ${escapeHtml(l.classNames || '—')} • GV: ${escapeHtml(l.teacherName || '—')}</div>
                  <div class="archive-card-meta">Lưu lúc: ${formatDate(l.updatedAt)}</div>
                </div>
                <div class="inline-actions">
                  <button type="button" class="btn btn-primary btn-sm" data-open-lp="${l.id}">Mở giáo án</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-lp="${l.id}">Xóa</button>
                </div>
              </div>`
              )
              .join('')
          : '<span class="hint">Chưa có Kế hoạch bài dạy 5512 nào được lưu.</span>';

        listEl.querySelectorAll('[data-open-lp]').forEach((b) =>
          b.addEventListener('click', () => {
            const l = lessons.find((x) => x.id === b.dataset.openLp);
            if (l) ctx.navigate('lesson-plan-5512', { lessonPlan: l });
          })
        );
        listEl.querySelectorAll('[data-del-lp]').forEach((b) =>
          b.addEventListener('click', async () => {
            await deleteLessonPlan(b.dataset.delLp);
            const idx = lessons.findIndex((x) => x.id === b.dataset.delLp);
            if (idx >= 0) lessons.splice(idx, 1);
            renderList();
            showToast('Đã xóa KHBD.');
          })
        );
      } else {
        const items = olmSets.filter((o) => !q || (o.setTitle || '').toLowerCase().includes(q));
        listEl.innerHTML = items.length
          ? items
              .map(
                (o) => `
              <div class="archive-card">
                <div>
                  <div class="archive-card-title">${escapeHtml(o.setTitle || 'Bộ câu hỏi OLM')}</div>
                  <div class="archive-card-meta">${(o.questions || []).length} câu hỏi • Cập nhật: ${formatDate(o.updatedAt)}</div>
                </div>
                <div class="inline-actions">
                  <button type="button" class="btn btn-primary btn-sm" data-open-olm="${o.id}">Mở chỉnh sửa</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-olm="${o.id}">Xóa</button>
                </div>
              </div>`
              )
              .join('')
          : '<span class="hint">Chưa có bộ câu hỏi OLM nào được lưu.</span>';

        listEl.querySelectorAll('[data-open-olm]').forEach((b) =>
          b.addEventListener('click', () => {
            const o = olmSets.find((x) => x.id === b.dataset.openOlm);
            if (o) ctx.navigate('olm-normalizer', { olmSet: o });
          })
        );
        listEl.querySelectorAll('[data-del-olm]').forEach((b) =>
          b.addEventListener('click', async () => {
            await deleteOlmSet(b.dataset.delOlm);
            const idx = olmSets.findIndex((x) => x.id === b.dataset.delOlm);
            if (idx >= 0) olmSets.splice(idx, 1);
            renderList();
            showToast('Đã xóa bộ câu hỏi OLM.');
          })
        );
      }
    };

    btnContest.addEventListener('click', () => {
      const chosen = problems.filter((p) => selectedContestIds.has(p.id));
      exportContestDocx(chosen);
    });

    container.querySelector('#vTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vtab]');
      if (!btn) return;
      activeTab = btn.dataset.vtab;
      container.querySelectorAll('#vTabs .mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderList();
    });

    container.querySelector('#vSearch').addEventListener('input', renderList);
    renderList();
  }
};
