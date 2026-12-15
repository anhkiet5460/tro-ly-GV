// ============================================================================
// SHARED CONFIGURATION: UNIFIED API KEY + TEACHER PROFILE + APP PREFERENCES
// ============================================================================

import { OFFICIAL_ATM_FRAMEWORK_BY_GRADE } from '../apps/lesson-plan-5512/atmData.js';

const CONFIG_KEY = 'tlgv_shared_config_v1';
const LEGACY_SETTINGS_KEY = 'chuyentin_ghp_settings_v2';

export const MODEL_PRESETS = {
  gemini: [
    { value: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Nhanh, chuẩn nhất, đọc Ảnh & PDF)' },
    { value: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (Siêu nhanh, tiết kiệm)' },
    { value: 'gemini-2.0-flash', label: 'gemini-2.0-flash (Ổn định)' },
    { value: 'gemini-2.5-pro', label: 'gemini-2.5-pro (Suy luận chuyên sâu)' }
  ],
  openai: [
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini (Nhanh, tiết kiệm)' },
    { value: 'gpt-4o', label: 'gpt-4o (Mạnh, đọc ảnh tốt)' },
    { value: 'gpt-4.1-mini', label: 'gpt-4.1-mini' }
  ],
  custom: [
    { value: 'deepseek-chat', label: 'deepseek-chat' },
    { value: 'qwen-plus', label: 'qwen-plus' }
  ]
};

export const DEFAULT_CONFIG = {
  // Unified AI API settings (shared across ALL apps)
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-2.5-flash',
  customBaseUrl: '',

  // Teacher profile (persisted for 5512 Lesson Plans, Reports, Exports)
  defaultSchool: 'TRƯỜNG THPT ĐẦM DƠI',
  defaultDepartment: 'TỔ: TIN HỌC – NGOẠI NGỮ',
  defaultTeacher: 'Tiêu Anh Kiệt',
  defaultClasses: '10A1, 10A9',
  defaultSubject: 'Tin học',
  defaultLocation: 'Đầm Dơi',
  defaultApproverTitle: 'Tổ phó ký duyệt',
  defaultApprover: 'Lê Quang Hoài',
  teacherSignatureDataUrl: '',
  defaultScore: 20,

  // 5512 Lesson Plan saved preferences
  lessonHeaderStyle: 'dam-doi', // 'dam-doi' | 'quoc-hieu'
  lessonPaletteId: 'navy-academic',
  lessonSignDate: '',
  lessonGrade: 'Khối 10',
  lessonIntegrateATM: true,
  lessonIntegrateDigital: true,
  lessonIntegrateAI: true,
  lessonDiffHigh: true,
  lessonDiffSupport: true,

  // Saved semester class presets & backup tracking
  classProfiles: [],
  lastBackupAt: '',

  // ATM Competency Framework (pre-populated with official Phụ lục 6 THPT)
  atmFrameworkRaw: '',
  atmFrameworkByGrade: OFFICIAL_ATM_FRAMEWORK_BY_GRADE
};

const listeners = new Set();

export function getConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
    // Migrate legacy API key & teacher info from v5 app if present on same origin
    const legacyRaw = localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const migrated = {
        ...DEFAULT_CONFIG,
        provider: legacy.provider || DEFAULT_CONFIG.provider,
        apiKey: legacy.apiKey || '',
        model: legacy.model || DEFAULT_CONFIG.model,
        customBaseUrl: legacy.customBaseUrl || '',
        defaultSchool: legacy.defaultSchool || DEFAULT_CONFIG.defaultSchool,
        defaultTeacher: legacy.defaultTeacher || '',
        defaultScore: legacy.defaultScore || 20
      };
      localStorage.setItem(CONFIG_KEY, JSON.stringify(migrated));
      return migrated;
    }
  } catch (_) {}
  return { ...DEFAULT_CONFIG };
}

export function saveConfig(partial) {
  const merged = { ...DEFAULT_CONFIG, ...getConfig(), ...partial };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(merged));
  listeners.forEach((fn) => {
    try { fn(merged); } catch (_) {}
  });
  return merged;
}

export function subscribeConfig(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function hasApiKey(cfg = getConfig()) {
  return Boolean((cfg.apiKey || '').trim());
}
