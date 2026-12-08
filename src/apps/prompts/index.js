// ============================================================================
// APP 06: QUẢN LÝ PROMPT & HƯỚNG DẪN AI TRỰC TIẾP TRÊN TRÌNH DUYỆT
// Cho phép giáo viên tự chỉnh sửa hướng dẫn cho từng chức năng mà không cần sửa code.
// ============================================================================

import {
  getAllPrompts,
  saveCustomPrompt,
  resetCustomPrompt,
  resetAllCustomPrompts,
  exportCustomPromptsJson,
  importCustomPromptsJson
} from '../../core/prompts.js';
import { escapeHtml, showToast, downloadText } from '../../core/ui.js';

export const promptsApp = {
  id: 'prompts',

  mount(container) {
    let activeCat = 'all';

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Quản lý Prompt &amp; Hướng dẫn AI (Tùy chỉnh trực tiếp)</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="prBtnExport">⬇ Xuất Prompt (.json)</button>
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              ⬆ Nhập (.json)
              <input type="file" id="prFileImport" accept=".json" hidden />
            </label>
            <button type="button" class="btn btn-danger btn-sm" id="prBtnResetAll">↺ Khôi phục tất cả</button>
          </div>
        </div>
        <div class="panel-body form-stack">
          <div class="alert alert-info">
            Mọi chỉnh sửa tại đây được lưu ngay trên trình duyệt. Khi các ứng dụng (Chuẩn hóa bài tập, Chấm bài, Thiết kế KHBD 5512) chạy AI, hệ thống sẽ tự động đối chiếu theo hướng dẫn mới nhất bạn đã lưu.
          </div>

          <div class="row-between">
            <div class="mode-group" id="prCatTabs">
              <button type="button" class="mode-btn active" data-cat="all">Tất cả (<span id="prCntAll">0</span>)</button>
              <button type="button" class="mode-btn" data-cat="problem-normalizer">Chuẩn hóa bài tập</button>
              <button type="button" class="mode-btn" data-cat="code-analyzer">Chấm &amp; Nhận xét</button>
              <button type="button" class="mode-btn" data-cat="lesson-plan-5512">KHBD 5512</button>
            </div>
            <input type="text" id="prSearch" style="width:240px;" placeholder="Tìm kiếm hướng dẫn..." />
          </div>

          <div id="prList" class="form-stack"></div>
        </div>
      </div>
    `;

    const renderList = () => {
      const all = getAllPrompts();
      container.querySelector('#prCntAll').textContent = all.length;

      const q = container.querySelector('#prSearch').value.trim().toLowerCase();
      const filtered = all.filter(
        (p) =>
          (activeCat === 'all' || p.category === activeCat) &&
          (!q ||
            p.title.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.text.toLowerCase().includes(q))
      );

      const listEl = container.querySelector('#prList');
      listEl.innerHTML = filtered.length
        ? filtered
            .map(
              (p) => `
            <div class="panel" style="margin-bottom:0;" data-pid="${escapeHtml(p.id)}">
              <div class="panel-header">
                <div>
                  <h3 class="panel-title">${escapeHtml(p.title)}</h3>
                  <div class="hint">${escapeHtml(p.description)}</div>
                </div>
                <div class="inline-actions">
                  <span class="sq-tile-badge">${escapeHtml(p.categoryLabel)}</span>
                  <span class="sq-tile-badge ${p.isCustomized ? 'is-new' : ''}">
                    ${p.isCustomized ? 'Đã tùy chỉnh' : 'Mặc định'}
                  </span>
                </div>
              </div>
              <div class="panel-body form-stack">
                ${
                  p.variables.length
                    ? `<div class="hint">Biến động hệ thống tự điền: ${p.variables.map((v) => `<code>${escapeHtml(v)}</code>`).join(', ')}</div>`
                    : ''
                }
                <textarea class="mono" rows="6" data-pr-text="${escapeHtml(p.id)}">${escapeHtml(p.text)}</textarea>
                <div class="row-between">
                  <button type="button" class="btn btn-secondary btn-sm" data-pr-reset="${escapeHtml(p.id)}">↺ Khôi phục mặc định</button>
                  <button type="button" class="btn btn-primary btn-sm" data-pr-save="${escapeHtml(p.id)}">💾 Lưu hướng dẫn</button>
                </div>
              </div>
            </div>`
            )
            .join('')
        : '<span class="hint">Không tìm thấy hướng dẫn phù hợp.</span>';

      listEl.querySelectorAll('[data-pr-save]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.prSave;
          const ta = listEl.querySelector(`[data-pr-text="${id}"]`);
          saveCustomPrompt(id, ta.value);
          renderList();
          showToast('Đã lưu hướng dẫn AI mới!');
        });
      });

      listEl.querySelectorAll('[data-pr-reset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.prReset;
          resetCustomPrompt(id);
          renderList();
          showToast('Đã khôi phục hướng dẫn mặc định.');
        });
      });
    };

    container.querySelector('#prCatTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cat]');
      if (!btn) return;
      activeCat = btn.dataset.cat;
      container.querySelectorAll('#prCatTabs .mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderList();
    });

    container.querySelector('#prSearch').addEventListener('input', renderList);

    container.querySelector('#prBtnExport').addEventListener('click', () => {
      downloadText(exportCustomPromptsJson(), 'huong-dan-prompt-ai.json', 'application/json');
      showToast('Đã xuất bộ Prompt tùy chỉnh (.json)');
    });

    container.querySelector('#prFileImport').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const count = importCustomPromptsJson(await file.text());
        renderList();
        showToast(`Đã nhập ${count} hướng dẫn tùy chỉnh!`);
      } catch (err) {
        showToast('Lỗi nhập tệp: ' + err.message);
      } finally {
        e.target.value = '';
      }
    });

    container.querySelector('#prBtnResetAll').addEventListener('click', () => {
      if (!window.confirm('Khôi phục toàn bộ hướng dẫn Prompt về mặc định ban đầu?')) return;
      resetAllCustomPrompts();
      renderList();
      showToast('Đã khôi phục toàn bộ Prompt về mặc định.');
    });

    renderList();
  }
};
