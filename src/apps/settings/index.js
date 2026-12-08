// ============================================================================
// APP 05: SHARED API CONFIGURATION, TEACHER PROFILE & BACKUP/RESTORE
// ============================================================================

import { getConfig, saveConfig, MODEL_PRESETS } from '../../core/config.js';
import { testApiConnection } from '../../core/aiClient.js';
import {
  getAllProblems,
  getAllSessions,
  getAllLessonPlans,
  saveProblem,
  saveSession,
  saveLessonPlan,
  clearAllStorage
} from '../../core/storage.js';
import { escapeHtml, showToast, setAlert, downloadText, formatDate } from '../../core/ui.js';

export const settingsApp = {
  id: 'settings',

  mount(container, ctx) {
    const cfg = getConfig();
    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">Cấu hình API AI dùng chung &amp; Hồ sơ giáo viên</h2>
          <div class="inline-actions">
            <button type="button" class="btn btn-secondary btn-sm" id="cfgOpenPrompts">📝 Quản lý Prompt &amp; Hướng dẫn AI</button>
            <span class="panel-meta">LƯU TRÊN TRÌNH DUYỆT</span>
          </div>
        </div>
        <div class="panel-body form-stack">
          <form id="sharedSettingsForm" class="form-stack">
            <div class="form-grid-2">
              <div class="field">
                <label for="cfgProvider">Nhà cung cấp AI</label>
                <select id="cfgProvider">
                  <option value="gemini" ${cfg.provider === 'gemini' ? 'selected' : ''}>Google Gemini (Khuyên dùng — đọc Ảnh &amp; PDF)</option>
                  <option value="openai" ${cfg.provider === 'openai' ? 'selected' : ''}>OpenAI (ChatGPT)</option>
                  <option value="custom" ${cfg.provider === 'custom' ? 'selected' : ''}>Tương thích OpenAI (DeepSeek / Qwen / Local)</option>
                </select>
              </div>
              <div class="field">
                <label for="cfgModel">Mô hình AI (Model)</label>
                <div class="inline-actions" style="flex-wrap:nowrap;">
                  <select id="cfgModelPreset" style="flex:1;"></select>
                  <input type="text" id="cfgModel" value="${escapeHtml(cfg.model)}" placeholder="Tên model..." style="flex:1;" />
                </div>
              </div>
            </div>

            <div class="field" id="cfgCustomUrlWrap" ${cfg.provider === 'custom' ? '' : 'hidden'}>
              <label for="cfgCustomBaseUrl">Endpoint Base URL</label>
              <input type="url" id="cfgCustomBaseUrl" value="${escapeHtml(cfg.customBaseUrl)}" placeholder="https://api.deepseek.com/v1" />
            </div>

            <div class="field">
              <label for="cfgApiKey">API Key dùng chung cho tất cả ứng dụng <span class="hint">(chỉ lưu cục bộ trên trình duyệt của bạn)</span></label>
              <div class="inline-actions" style="flex-wrap:nowrap;">
                <input type="password" id="cfgApiKey" value="${escapeHtml(cfg.apiKey)}" placeholder="Dán API Key vào đây..." autocomplete="off" style="flex:1;" />
                <button type="button" class="btn btn-secondary btn-sm" id="btnToggleKey">Hiện</button>
              </div>
              <span class="hint">
                Lấy miễn phí Gemini API Key tại <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.
              </span>
            </div>

            <hr class="hr-line" />

            <div class="form-grid-3">
              <div class="field">
                <label for="cfgSchool">Trường / Đơn vị</label>
                <input type="text" id="cfgSchool" value="${escapeHtml(cfg.defaultSchool)}" placeholder="THPT Đầm Dơi" />
              </div>
              <div class="field">
                <label for="cfgDept">Tổ chuyên môn</label>
                <input type="text" id="cfgDept" value="${escapeHtml(cfg.defaultDepartment)}" placeholder="Tổ Tin học" />
              </div>
              <div class="field">
                <label for="cfgTeacher">Họ và tên giáo viên</label>
                <input type="text" id="cfgTeacher" value="${escapeHtml(cfg.defaultTeacher)}" placeholder="Thầy/Cô..." />
              </div>
            </div>

            <div class="form-grid-3">
              <div class="field">
                <label for="cfgClasses">Các lớp giảng dạy mặc định</label>
                <input type="text" id="cfgClasses" value="${escapeHtml(cfg.defaultClasses)}" placeholder="11A1, 11A2" />
              </div>
              <div class="field">
                <label for="cfgSubject">Môn học mặc định</label>
                <input type="text" id="cfgSubject" value="${escapeHtml(cfg.defaultSubject)}" placeholder="Tin học" />
              </div>
              <div class="field">
                <label for="cfgScore">Thang điểm chấm bài mặc định</label>
                <input type="number" id="cfgScore" value="${Number(cfg.defaultScore) || 20}" min="1" max="100" />
              </div>
            </div>

            <div class="inline-actions">
              <button type="submit" class="btn btn-primary">💾 Lưu cấu hình dùng chung</button>
              <button type="button" class="btn btn-secondary" id="btnTestConn">🔌 Kiểm tra kết nối AI</button>
            </div>
            <div class="alert" id="cfgAlert" hidden></div>
          </form>

          <hr class="hr-line" />

          <div class="row-between">
            <div>
              <strong>Sao lưu &amp; Khôi phục toàn bộ dữ liệu (.json)</strong>
              <div class="hint">Bao gồm bài tập VNOJ, lịch sử chấm bài và Kế hoạch bài dạy 5512.</div>
            </div>
            <div class="inline-actions">
              <button type="button" class="btn btn-secondary btn-sm" id="btnBackupJson">⬇ Xuất sao lưu (.json)</button>
              <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
                ⬆ Khôi phục (.json)
                <input type="file" id="inpRestoreJson" accept=".json" hidden />
              </label>
              <button type="button" class="btn btn-danger btn-sm" id="btnWipeAll">Xóa toàn bộ dữ liệu</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const provSel = container.querySelector('#cfgProvider');
    container.querySelector('#cfgOpenPrompts')?.addEventListener('click', () => ctx?.navigate?.('prompts'));
    const presetSel = container.querySelector('#cfgModelPreset');
    const modelInp = container.querySelector('#cfgModel');
    const customWrap = container.querySelector('#cfgCustomUrlWrap');
    const alertEl = container.querySelector('#cfgAlert');

    const refreshPresets = () => {
      const prov = provSel.value;
      customWrap.hidden = prov !== 'custom';
      const list = MODEL_PRESETS[prov] || [];
      presetSel.innerHTML =
        list.map((m) => `<option value="${escapeHtml(m.value)}">${escapeHtml(m.label)}</option>`).join('') +
        '<option value="__custom__">-- Tự nhập tên model --</option>';
      const match = list.find((m) => m.value === modelInp.value);
      presetSel.value = match ? match.value : '__custom__';
    };

    refreshPresets();

    provSel.addEventListener('change', () => {
      const list = MODEL_PRESETS[provSel.value] || [];
      if (list.length) modelInp.value = list[0].value;
      refreshPresets();
    });

    presetSel.addEventListener('change', () => {
      if (presetSel.value !== '__custom__') {
        modelInp.value = presetSel.value;
      }
    });

    container.querySelector('#btnToggleKey').addEventListener('click', (e) => {
      const inp = container.querySelector('#cfgApiKey');
      const isPass = inp.type === 'password';
      inp.type = isPass ? 'text' : 'password';
      e.target.textContent = isPass ? 'Ẩn' : 'Hiện';
    });

    const readFormToConfig = () => ({
      provider: provSel.value,
      model: modelInp.value.trim(),
      customBaseUrl: container.querySelector('#cfgCustomBaseUrl').value.trim(),
      apiKey: container.querySelector('#cfgApiKey').value.trim(),
      defaultSchool: container.querySelector('#cfgSchool').value.trim(),
      defaultDepartment: container.querySelector('#cfgDept').value.trim(),
      defaultTeacher: container.querySelector('#cfgTeacher').value.trim(),
      defaultClasses: container.querySelector('#cfgClasses').value.trim(),
      defaultSubject: container.querySelector('#cfgSubject').value.trim(),
      defaultScore: Math.max(1, Number(container.querySelector('#cfgScore').value) || 20)
    });

    container.querySelector('#sharedSettingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      saveConfig(readFormToConfig());
      setAlert(alertEl, 'Đã lưu cấu hình API và Hồ sơ giáo viên. Tất cả ứng dụng đều sử dụng thông số này.', 'success');
      showToast('Đã lưu cấu hình dùng chung!');
    });

    container.querySelector('#btnTestConn').addEventListener('click', async () => {
      const tempCfg = saveConfig(readFormToConfig());
      setAlert(alertEl, 'Đang kiểm tra kết nối tới AI...', 'info');
      try {
        await testApiConnection(tempCfg);
        setAlert(alertEl, `Kết nối thành công! (${tempCfg.provider.toUpperCase()} — ${tempCfg.model})`, 'success');
      } catch (err) {
        setAlert(alertEl, err.message, 'error');
      }
    });

    container.querySelector('#btnBackupJson').addEventListener('click', async () => {
      const [problems, sessions, lessonPlans] = await Promise.all([
        getAllProblems(),
        getAllSessions(),
        getAllLessonPlans()
      ]);
      const payload = {
        exportedAt: new Date().toISOString(),
        version: 'tlgv_v1',
        problems,
        sessions,
        lessonPlans
      };
      downloadText(
        JSON.stringify(payload, null, 2),
        `sao-luu-giao-vien-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json'
      );
      showToast('Đã xuất tệp sao lưu .json');
    });

    container.querySelector('#inpRestoreJson').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        let count = 0;
        for (const p of data.problems || []) {
          await saveProblem(p);
          count++;
        }
        for (const s of data.sessions || []) {
          await saveSession(s);
          count++;
        }
        for (const lp of data.lessonPlans || []) {
          await saveLessonPlan(lp);
          count++;
        }
        showToast(`Đã khôi phục ${count} mục dữ liệu (${formatDate(data.exportedAt)})!`);
      } catch (err) {
        showToast('Tệp sao lưu không hợp lệ: ' + err.message);
      } finally {
        e.target.value = '';
      }
    });

    container.querySelector('#btnWipeAll').addEventListener('click', async () => {
      if (!window.confirm('Bạn có chắc muốn xóa toàn bộ Bài tập, Lịch sử chấm và KHBD đã lưu?')) return;
      await clearAllStorage();
      showToast('Đã xóa toàn bộ dữ liệu cục bộ.');
    });
  }
};
