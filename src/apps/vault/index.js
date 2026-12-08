// ============================================================================
// APP 04: KHO LƯU TRỮ CÁ NHÂN (Bài tập VNOJ, Lịch sử chấm, KHBD 5512)
// ============================================================================

import {
  getAllProblems,
  deleteProblem,
  getAllSessions,
  deleteSession,
  getAllLessonPlans,
  deleteLessonPlan
} from '../../core/storage.js';
import { escapeHtml, formatDate, showToast } from '../../core/ui.js';

export const vaultApp = {
  id: 'vault',

  async mount(container, ctx) {
    let activeTab = ctx?.params?.tab || 'problems';

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Kho lưu trữ cá nhân trên trình duyệt</h2>
          <span class="panel-meta">INDEXEDDB LOCAL</span>
        </div>
        <div class="panel-body form-stack">
          <div class="row-between">
            <div class="mode-group" id="vTabs">
              <button type="button" class="mode-btn ${activeTab === 'problems' ? 'active' : ''}" data-vtab="problems">Bài tập VNOJ (<span id="vProbCnt">0</span>)</button>
              <button type="button" class="mode-btn ${activeTab === 'sessions' ? 'active' : ''}" data-vtab="sessions">Lịch sử chấm (<span id="vSessCnt">0</span>)</button>
              <button type="button" class="mode-btn ${activeTab === 'lessons' ? 'active' : ''}" data-vtab="lessons">KHBD 5512 (<span id="vLessonCnt">0</span>)</button>
            </div>
            <input type="text" id="vSearch" style="width:240px;" placeholder="Tìm kiếm..." />
          </div>

          <div id="vList" class="archive-list"></div>
        </div>
      </div>
    `;

    const [problems, sessions, lessons] = await Promise.all([
      getAllProblems(),
      getAllSessions(),
      getAllLessonPlans()
    ]);

    const updateCounts = () => {
      container.querySelector('#vProbCnt').textContent = problems.length;
      container.querySelector('#vSessCnt').textContent = sessions.length;
      container.querySelector('#vLessonCnt').textContent = lessons.length;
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
                  <div class="archive-card-title">${escapeHtml(p.title || 'Chưa đặt tên')}</div>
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

        listEl.querySelectorAll('[data-open-prob]').forEach((b) =>
          b.addEventListener('click', () => {
            const p = problems.find((x) => x.id === b.dataset.openProb);
            if (p) ctx.navigate('problem-normalizer', { problem: p });
          })
        );
        listEl.querySelectorAll('[data-del-prob]').forEach((b) =>
          b.addEventListener('click', async () => {
            await deleteProblem(b.dataset.delProb);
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
      } else {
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
      }
    };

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
