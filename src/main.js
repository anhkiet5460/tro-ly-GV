// ============================================================================
// MAIN WORKSPACE SHELL & SQUARE-GRID LAUNCHER
// ============================================================================

import { APP_REGISTRY, getAppById } from './registry/apps.js';
import { getConfig, hasApiKey, subscribeConfig } from './core/config.js';
import { getAllProblems, getAllSessions, getAllLessonPlans } from './core/storage.js';
import { escapeHtml, closeModal } from './core/ui.js';

let activeAppInstance = null;
let activeAppId = null;

const elHomeView = document.getElementById('wsHomeView');
const elAppStage = document.getElementById('wsAppStage');
const elMountPoint = document.getElementById('appMountPoint');
const elSquareGrid = document.getElementById('appSquareGrid');
const elActiveTitle = document.getElementById('activeAppTitle');
const elApiDot = document.getElementById('apiStatusDot');
const elApiLabel = document.getElementById('apiStatusLabel');
const elStageApiDot = document.getElementById('stageApiDot');
const elStageApiLabel = document.getElementById('stageApiLabel');
const elGreeting = document.getElementById('homeTeacherGreeting');

function updateApiIndicator(cfg = getConfig()) {
  const ok = hasApiKey(cfg);
  const teacherShort = cfg.defaultTeacher ? cfg.defaultTeacher : 'Cấu hình GV';
  const labelText = ok ? `${teacherShort} · API ✓` : `${teacherShort} · Chưa có API`;
  [elApiDot, elStageApiDot].forEach((d) => d && d.classList.toggle('connected', ok));
  [elApiLabel, elStageApiLabel].forEach((l) => l && (l.textContent = labelText));

  if (cfg.defaultTeacher) {
    elGreeting.textContent = `Xin chào ${cfg.defaultTeacher}${cfg.defaultSchool ? ` (${cfg.defaultSchool})` : ''} — Chọn một mô-đun trên lưới để làm việc. Tất cả công cụ dùng chung 1 API Key.`;
  } else {
    elGreeting.textContent = 'Chọn một mô-đun trên lưới để bắt đầu làm việc. Tất cả công cụ dùng chung một API Key.';
  }
}

async function renderSquareGrid() {
  let counts = { problems: 0, sessions: 0, lessonPlans: 0 };
  try {
    const [p, s, l] = await Promise.all([getAllProblems(), getAllSessions(), getAllLessonPlans()]);
    counts = { problems: p.length, sessions: s.length, lessonPlans: l.length };
  } catch (_) {}

  const visibleApps = APP_REGISTRY.filter((app) => app.showInGrid !== false);
  const tilesHtml = visibleApps.map((app) => {
    let badgeText = app.badge;
    if (app.id === 'vault') {
      const total = counts.problems + counts.sessions + counts.lessonPlans;
      badgeText = `${total} mục đã lưu`;
    }
    return `
      <button
        type="button"
        class="sq-tile"
        data-open-app="${escapeHtml(app.id)}"
        style="--tile-accent: ${escapeHtml(app.accent)}; --tile-soft: ${escapeHtml(app.softBg)};"
      >
        <div class="sq-tile-top">
          <div class="sq-tile-icon" aria-hidden="true">${escapeHtml(app.icon)}</div>
          <span class="sq-tile-badge ${app.isNew ? 'is-new' : ''}">${escapeHtml(badgeText)}</span>
        </div>
        <div class="sq-tile-body">
          <h2 class="sq-tile-title">${escapeHtml(app.code)}. ${escapeHtml(app.title)}</h2>
          <p class="sq-tile-desc">${escapeHtml(app.shortDesc)}</p>
        </div>
        <div class="sq-tile-footer">
          <span>${escapeHtml(app.ctaText)}</span>
        </div>
      </button>
    `;
  }).join('');

  const extensibleSlotHtml = `
    <div class="sq-tile sq-tile-placeholder" aria-label="Ô mở rộng tính năng trong tương lai">
      <div class="sq-tile-top">
        <div class="sq-tile-icon" style="background:#F8FAFC;color:#64748B;">＋</div>
        <span class="sq-tile-badge">Mở rộng</span>
      </div>
      <div class="sq-tile-body">
        <h2 class="sq-tile-title">Ô tính năng bổ sung</h2>
        <p class="sq-tile-desc">Kiến trúc mô-đun sẵn sàng để gắn thêm công cụ mới (tạo đề trắc nghiệm, quản lý thi đua, sổ điểm...) vào lưới.</p>
      </div>
      <div class="sq-tile-footer" style="color:var(--ink-muted);">
        <span>Đăng ký qua src/registry/apps.js</span>
      </div>
    </div>
  `;

  elSquareGrid.innerHTML = tilesHtml + extensibleSlotHtml;
}

export function goHome() {
  if (activeAppInstance && typeof activeAppInstance.unmount === 'function') {
    try {
      activeAppInstance.unmount();
    } catch (_) {}
  }
  activeAppInstance = null;
  activeAppId = null;
  elMountPoint.innerHTML = '';
  elAppStage.hidden = true;
  elHomeView.hidden = false;
  elActiveTitle.textContent = '';
  renderSquareGrid();
  window.location.hash = '';
}

export function openApp(appId, params = {}) {
  const entry = getAppById(appId);
  if (!entry) return goHome();

  if (activeAppInstance && typeof activeAppInstance.unmount === 'function') {
    try {
      activeAppInstance.unmount();
    } catch (_) {}
  }

  activeAppId = entry.id;
  activeAppInstance = entry.module;

  elHomeView.hidden = true;
  elAppStage.hidden = false;
  elActiveTitle.textContent = `${entry.icon} ${entry.title}`;
  elMountPoint.innerHTML = '';

  window.location.hash = entry.id;

  const ctx = {
    navigate: (targetId, targetParams) => openApp(targetId, targetParams),
    goHome,
    params: params || {}
  };

  entry.module.mount(elMountPoint, ctx);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function bindGlobalEvents() {
  document.addEventListener('click', (e) => {
    const appTrigger = e.target.closest('[data-open-app]');
    if (appTrigger) {
      openApp(appTrigger.dataset.openApp);
      return;
    }

    if (e.target.closest('[data-close-modal]') || e.target.id === 'btnCloseModal' || e.target.id === 'modalBackdrop') {
      closeModal();
      return;
    }

    // Close open dropdowns when clicking outside
    if (!e.target.closest('.dropdown')) {
      document.querySelectorAll('.dropdown-menu.open').forEach((m) => m.classList.remove('open'));
    }
  });

  document.getElementById('btnBackToGrid').addEventListener('click', goHome);
  document.getElementById('btnHomeApiPill').addEventListener('click', () => openApp('settings'));
  document.getElementById('btnStageApiPill').addEventListener('click', () => openApp('settings'));

  window.addEventListener('hashchange', () => {
    const hashId = window.location.hash.replace(/^#/, '');
    if (!hashId && activeAppId) {
      goHome();
    } else if (hashId && hashId !== activeAppId && getAppById(hashId)) {
      openApp(hashId);
    }
  });
}

function init() {
  updateApiIndicator();
  subscribeConfig((cfg) => updateApiIndicator(cfg));
  bindGlobalEvents();

  const initialHash = window.location.hash.replace(/^#/, '');
  if (initialHash && getAppById(initialHash)) {
    openApp(initialHash);
  } else {
    goHome();
  }
}

init();
