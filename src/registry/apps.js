// ============================================================================
// EXTENSIBLE APP REGISTRY
// Để bổ sung tính năng mới trong tương lai:
// 1. Tạo thư mục src/apps/<ten-app>/index.js xuất đối tượng { mount(container, ctx), unmount?() }
// 2. Đăng ký thêm 1 mục vào mảng APP_REGISTRY bên dưới.
// ============================================================================

import { problemNormalizerApp } from '../apps/problem-normalizer/index.js';
import { codeAnalyzerApp } from '../apps/code-analyzer/index.js';
import { lessonPlan5512App } from '../apps/lesson-plan-5512/index.js';
import { vaultApp } from '../apps/vault/index.js';
import { settingsApp } from '../apps/settings/index.js';
import { atmDataApp } from '../apps/atm-data/index.js';
import { olmNormalizerApp } from '../apps/olm-normalizer/index.js';

export const APP_REGISTRY = [
  {
    id: 'problem-normalizer',
    code: '01',
    title: 'Chuẩn hóa bài tập lập trình',
    shortDesc: 'Chuẩn hóa đề bài VNOJ (thptdd_), xem trước công thức LaTeX, lập bảng test và xuất gói Themis / VNOJ (.zip).',
    icon: '📐',
    accent: '#1D4ED8',
    softBg: '#EFF6FF',
    badge: 'Kế thừa · VNOJ',
    isNew: false,
    ctaText: 'Mở công cụ chuẩn hóa →',
    module: problemNormalizerApp
  },
  {
    id: 'code-analyzer',
    code: '02',
    title: 'Phân tích & Chấm bài tập lập trình',
    shortDesc: 'Nạp nhiều bài nộp (.cpp, .py, .pas, .zip Themis), kiểm tra tương đồng, chấm & nhận xét chi tiết, xuất Word / PDF / Excel.',
    icon: '🧪',
    accent: '#047857',
    softBg: '#ECFDF5',
    badge: 'Kế thừa · Chấm bài',
    isNew: false,
    ctaText: 'Mở trình phân tích →',
    module: codeAnalyzerApp
  },
  {
    id: 'lesson-plan-5512',
    code: '03',
    title: 'Thiết kế KHBD Công văn 5512',
    shortDesc: 'Tải lên KHBD sẵn có, chọn bộ màu sắc, tự động lưu thông tin GV, tích hợp Năng lực số, AI & Phân hóa HS, xuất .docx / PDF.',
    icon: '📘',
    accent: '#0F766E',
    softBg: '#F0FDFA',
    badge: 'Mới · 5512',
    isNew: true,
    ctaText: 'Thiết kế giáo án →',
    module: lessonPlan5512App
  },
  {
    id: 'vault',
    code: '04',
    title: 'Kho lưu trữ cá nhân',
    shortDesc: 'Quản lý tập trung bài tập VNOJ đã chuẩn hóa, lịch sử các đợt chấm bài và các Kế hoạch bài dạy 5512 đã thiết kế.',
    icon: '🗄️',
    accent: '#475569',
    softBg: '#F1F5F9',
    badge: 'Dữ liệu cục bộ',
    isNew: false,
    ctaText: 'Mở kho lưu trữ →',
    module: vaultApp
  },
  {
    id: 'atm-data',
    code: '05',
    title: 'Dữ liệu Khung ATM & Mẫu',
    shortDesc: 'Kho dữ liệu chuẩn hóa Khung năng lực An toàn mạng (ATM) & Năng lực số (NLS) Khối 10, 11, 12 và giáo án mẫu.',
    icon: '🛡️',
    accent: '#0F766E',
    softBg: '#F0FDFA',
    badge: 'Dữ liệu chuẩn',
    isNew: true,
    ctaText: 'Xem & chỉnh dữ liệu →',
    module: atmDataApp
  },
  {
    id: 'olm-normalizer',
    code: '06',
    title: 'Chuẩn hóa câu hỏi OLM',
    shortDesc: 'Nhận câu hỏi từ .docx, .pdf, ảnh, văn bản; chuẩn hóa Trắc nghiệm [NB/TH/VD] & Đúng/Sai [TF], xuất .docx chuẩn OLM.',
    icon: '✅',
    accent: '#0284C7',
    softBg: '#F0F9FF',
    badge: 'Mới · OLM',
    isNew: true,
    ctaText: 'Chuẩn hóa câu hỏi →',
    module: olmNormalizerApp
  },
  {
    id: 'settings',
    code: '99',
    title: 'Cấu hình API & Hồ sơ GV',
    shortDesc: 'Thiết lập 1 API Key dùng chung cho toàn bộ ứng dụng, thông tin giáo viên mặc định và sao lưu dữ liệu (.json).',
    icon: '⚙️',
    accent: '#B45309',
    softBg: '#FFFBEB',
    badge: 'Dùng chung',
    isNew: false,
    showInGrid: false,
    ctaText: 'Mở cài đặt →',
    module: settingsApp
  }
];

export function getAppById(id) {
  return APP_REGISTRY.find((a) => a.id === id) || null;
}
