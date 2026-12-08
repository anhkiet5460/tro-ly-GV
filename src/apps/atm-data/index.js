// ============================================================================
// APP 06: Ô DỮ LIỆU KHUNG NĂNG LỰC AN TOÀN MẠNG (ATM) & NĂNG LỰC SỐ (NLS)
// Chuẩn hóa từ Phụ lục 6 THPT (Khối 10, 11, 12) & Giáo án mẫu
// ============================================================================

import { getConfig, saveConfig } from '../../core/config.js';
import { OFFICIAL_ATM_FRAMEWORK_BY_GRADE, SAMPLE_TEACHER_KHBD_11 } from '../lesson-plan-5512/atmData.js';
import { escapeHtml, showToast, downloadText } from '../../core/ui.js';

export const atmDataApp = {
  id: 'atm-data',

  mount(container, ctx) {
    const cfg = getConfig();
    let framework = structuredClone(
      cfg.atmFrameworkByGrade &&
        (cfg.atmFrameworkByGrade['Khối 10']?.length ||
          cfg.atmFrameworkByGrade['Khối 11']?.length ||
          cfg.atmFrameworkByGrade['Khối 12']?.length)
        ? cfg.atmFrameworkByGrade
        : OFFICIAL_ATM_FRAMEWORK_BY_GRADE
    );
    let activeGrade = 'Khối 10';

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Dữ liệu Khung năng lực An toàn mạng (ATM) &amp; Năng lực số (NLS) — Cấp THPT</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-amber btn-sm" id="atmBtnRestore">↻ Khôi phục dữ liệu chuẩn Phụ lục 6</button>
            <button type="button" class="btn btn-secondary btn-sm" id="atmBtnExportJson">⬇ Xuất JSON</button>
          </div>
        </div>
        <div class="panel-body form-stack">
          <div class="row-between">
            <div class="mode-group" id="atmGradeTabs">
              <button type="button" class="mode-btn active" data-grade="Khối 10">Khối 10 (<span id="cnt10">0</span>)</button>
              <button type="button" class="mode-btn" data-grade="Khối 11">Khối 11 (<span id="cnt11">0</span>)</button>
              <button type="button" class="mode-btn" data-grade="Khối 12">Khối 12 (<span id="cnt12">0</span>)</button>
            </div>
            <div class="inline-actions">
              <input type="text" id="atmSearch" style="width:240px;" placeholder="Tìm bài học, mã ATM hoặc NLS..." />
              <button type="button" class="btn btn-primary btn-sm" id="atmBtnAddRow">+ Thêm dòng</button>
            </div>
          </div>

          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:24%;">Chủ đề / Bài học</th>
                  <th style="width:16%;">Mã ATM &amp; NLS</th>
                  <th>Yêu cầu An toàn mạng toàn diện</th>
                  <th style="width:70px;">Xóa</th>
                </tr>
              </thead>
              <tbody id="atmTableBody"></tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Giáo án mẫu đã chuẩn hóa (Ôn tập — Tin học 11)</h2>
          <button type="button" class="btn btn-emerald btn-sm" id="atmBtnUseSampleKhbd">📘 Đưa vào Thiết kế KHBD 5512 →</button>
        </div>
        <div class="panel-body">
          <pre class="clean-pre max-h-260" style="margin:0;">${escapeHtml(SAMPLE_TEACHER_KHBD_11)}</pre>
        </div>
      </div>
    `;

    const persist = () => {
      saveConfig({ atmFrameworkByGrade: framework });
    };

    const renderTable = () => {
      container.querySelector('#cnt10').textContent = (framework['Khối 10'] || []).length;
      container.querySelector('#cnt11').textContent = (framework['Khối 11'] || []).length;
      container.querySelector('#cnt12').textContent = (framework['Khối 12'] || []).length;

      const q = container.querySelector('#atmSearch').value.trim().toLowerCase();
      const rows = framework[activeGrade] || [];
      const filtered = rows
        .map((r, idx) => ({ ...r, _idx: idx }))
        .filter(
          (r) =>
            !q ||
            (r.lessonTopic || '').toLowerCase().includes(q) ||
            (r.atmCode || '').toLowerCase().includes(q) ||
            (r.nlsCode || '').toLowerCase().includes(q) ||
            (r.indicators || '').toLowerCase().includes(q)
        );

      const tbody = container.querySelector('#atmTableBody');
      tbody.innerHTML = filtered.length
        ? filtered
            .map(
              (r) => `
            <tr data-idx="${r._idx}">
              <td><input type="text" data-f="lessonTopic" value="${escapeHtml(r.lessonTopic)}" /></td>
              <td>
                <input type="text" class="mono" data-f="atmCode" value="${escapeHtml(r.atmCode || '')}" placeholder="ATM..." style="margin-bottom:4px;" />
                <input type="text" class="mono" data-f="nlsCode" value="${escapeHtml(r.nlsCode || '')}" placeholder="NLS..." />
              </td>
              <td><textarea rows="3" data-f="indicators">${escapeHtml(r.indicators)}</textarea></td>
              <td><button type="button" class="btn btn-danger btn-sm" data-del="${r._idx}">Xóa</button></td>
            </tr>`
            )
            .join('')
        : '<tr><td colspan="4" class="hint" style="text-align:center;">Không có dữ liệu phù hợp.</td></tr>';

      tbody.querySelectorAll('input, textarea').forEach((inp) => {
        inp.addEventListener('change', () => {
          const i = Number(inp.closest('tr').dataset.idx);
          framework[activeGrade][i][inp.dataset.f] = inp.value;
          persist();
          showToast('Đã lưu thay đổi vào Khung ATM.');
        });
      });

      tbody.querySelectorAll('[data-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          framework[activeGrade].splice(Number(btn.dataset.del), 1);
          persist();
          renderTable();
        });
      });
    };

    container.querySelector('#atmGradeTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-grade]');
      if (!btn) return;
      activeGrade = btn.dataset.grade;
      container.querySelectorAll('#atmGradeTabs .mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderTable();
    });

    container.querySelector('#atmSearch').addEventListener('input', renderTable);

    container.querySelector('#atmBtnAddRow').addEventListener('click', () => {
      if (!framework[activeGrade]) framework[activeGrade] = [];
      framework[activeGrade].unshift({
        lessonTopic: 'Bài mới...',
        atmCode: '[KK] ATM4',
        nlsCode: '',
        indicators: ''
      });
      persist();
      renderTable();
    });

    container.querySelector('#atmBtnRestore').addEventListener('click', () => {
      framework = structuredClone(OFFICIAL_ATM_FRAMEWORK_BY_GRADE);
      persist();
      renderTable();
      showToast('Đã khôi phục toàn bộ dữ liệu chuẩn Phụ lục 6 (Khối 10, 11, 12)!');
    });

    container.querySelector('#atmBtnExportJson').addEventListener('click', () => {
      downloadText(JSON.stringify(framework, null, 2), 'khung-nang-luc-atm-thpt.json', 'application/json');
    });

    container.querySelector('#atmBtnUseSampleKhbd').addEventListener('click', () => {
      ctx.navigate('lesson-plan-5512', {
        lessonPlan: {
          mode: 'preserving',
          gradeLevel: 'Khối 11',
          classNames: '11',
          subjectName: 'Tin học',
          lessonTitle: 'ÔN TẬP (CSDL)',
          duration: '01 tiết',
          originalContent: SAMPLE_TEACHER_KHBD_11,
          options: {
            integrateATM: true,
            integrateDigital: true,
            integrateAI: true,
            diffHigh: true,
            diffSupport: true
          }
        }
      });
    });

    renderTable();
  }
};
