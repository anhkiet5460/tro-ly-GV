// ============================================================================
// CURATED ACADEMIC COLOR PALETTES FOR 5512 LESSON PLANS (DOCX & PDF)
// ============================================================================

export const LESSON_PALETTES = [
  {
    id: 'navy-academic',
    name: 'Xanh Navy Học Thuật',
    primary: '1E3A8A',
    secondary: '1D4ED8',
    accent: '047857',
    softBg: 'EFF6FF',
    calloutBg: 'ECFDF5'
  },
  {
    id: 'emerald-stem',
    name: 'Xanh Ngọc STEM',
    primary: '065F46',
    secondary: '047857',
    accent: '0F766E',
    softBg: 'ECFDF5',
    calloutBg: 'F0FDFA'
  },
  {
    id: 'burgundy-formal',
    name: 'Đỏ Đô Trang Trọng',
    primary: '881337',
    secondary: 'BE123C',
    accent: 'B45309',
    softBg: 'FFF1F2',
    calloutBg: 'FFFBEB'
  },
  {
    id: 'teal-modern',
    name: 'Xanh Lam Hiện Đại',
    primary: '115E59',
    secondary: '0F766E',
    accent: '1D4ED8',
    softBg: 'F0FDFA',
    calloutBg: 'EFF6FF'
  },
  {
    id: 'amber-warm',
    name: 'Nâu Hổ Phách Ấm',
    primary: '78350F',
    secondary: 'B45309',
    accent: '047857',
    softBg: 'FFFBEB',
    calloutBg: 'ECFDF5'
  },
  {
    id: 'classic-mono',
    name: 'Tối Giản Đen Trắng',
    primary: '0F172A',
    secondary: '334155',
    accent: '475569',
    softBg: 'F1F5F9',
    calloutBg: 'F8FAFC'
  }
];

export function getPaletteById(id) {
  return LESSON_PALETTES.find((p) => p.id === id) || LESSON_PALETTES[0];
}
