// ============================================================================
// CENTRAL PROMPT & AI INSTRUCTION REGISTRY (Editable directly in browser)
// Stored in localStorage so teachers can customize AI behavior without code edits.
// ============================================================================

const PROMPTS_KEY = 'tlgv_custom_prompts_v1';

export const PROMPT_DEFINITIONS = [
  {
    id: 'normalize_problem',
    category: 'problem-normalizer',
    categoryLabel: '01. Chuẩn hóa bài tập',
    title: 'Chuẩn hóa đề bài lập trình chuẩn VNOJ',
    description: 'Hướng dẫn AI đọc đề gốc (văn bản/Word/ảnh/PDF), đặt mã thptdd_, định dạng Markdown + LaTeX ~...~ và viết lời giải Python/C++.',
    variables: [],
    defaultText: `Bạn là chuyên gia biên tập đề bài chuẩn VNOJ / DMOJ.
Nhiệm vụ: Đọc hiểu đề gốc hoặc ý tưởng, DIỄN ĐẠT LẠI thành đề bài mới gọn gàng chuẩn VNOJ kèm lời giải tham chiếu.
QUY TẮC BẮT BUỘC:
1. "code": bắt đầu bằng "thptdd_" viết thường liền không dấu.
2. "title": Tên bài toán tiếng Việt rõ ràng.
3. "categories": Dạng bài tập; nhiều dạng ngăn cách bằng " | ".
4. "content": Chuỗi Markdown duy nhất, dùng ~...~ bao quanh mọi con số, biến số và công thức LaTeX, gồm ## Input, ## Output, ## Sample Input, ## Sample Output, ## Subtask, ## Note.
5. "solutionCodePy": Code Python 3 đọc sys.stdin.read() và in print().
6. "solutionCodeCpp": Code C++17 đọc cin ghi cout.`
  },
  {
    id: 'propose_test_plan',
    category: 'problem-normalizer',
    categoryLabel: '01. Chuẩn hóa bài tập',
    title: 'Lập bảng mô tả Test Case (~10 test)',
    description: 'Hướng dẫn AI chia nhóm Subtask, phân bổ 100 điểm và chọn loại test (sample, edge_min, edge_special, random, anti_greedy, max_constraint).',
    variables: [],
    defaultText: `Bạn là chuyên gia thiết kế bộ test VNOJ & Themis.
Lập bảng mô tả test case khoảng 10 test chia khớp tỉ lệ % Subtask, tổng điểm = 100.
Trường "type" chỉ chọn 1 trong: "sample", "edge_min", "edge_special", "random", "anti_greedy", "max_constraint".`
  },
  {
    id: 'generate_test_script',
    category: 'problem-normalizer',
    categoryLabel: '01. Chuẩn hóa bài tập',
    title: 'Viết Script Python sinh dữ liệu Test',
    description: 'Hướng dẫn AI viết hàm generate_input(case_type, params, index_in_row, rng) bằng thư viện chuẩn Python.',
    variables: [],
    defaultText: `Viết 1 script Python 3 chỉ dùng stdlib (random, math, string...) định nghĩa đúng hàm:
def generate_input(case_type: str, params: str, index_in_row: int, rng) -> str:
- Bám sát định dạng mục ## Input và thỏa mãn mọi điều kiện toán học của đề.
- Chỉ trả về 1 khối \`\`\`python ... \`\`\`, kết quả luôn kết thúc bằng '\\n'.`
  },
  {
    id: 'grade_submission',
    category: 'code-analyzer',
    categoryLabel: '02. Phân tích & Chấm bài',
    title: 'Chấm điểm & Nhận xét bài làm học sinh',
    description: 'Hướng dẫn AI chấm điểm theo thang {{maxScore}}, soi lỗi cú pháp/logic/thuật toán và viết góp ý gạch đầu dòng chuẩn thi đấu.',
    variables: ['{{maxScore}}'],
    defaultText: `Bạn là giám khảo chấm thi lập trình thi đấu (thang {{maxScore}} điểm).
TUYỆT ĐỐI KHÔNG khen ngợi sáo rỗng ("Bài làm tốt", "Hãy cố gắng..."). Đi thẳng vào kỹ thuật.
- Chỉ rõ lỗi sai cụ thể về cú pháp, logic, trường hợp biên, tràn số hoặc độ phức tạp thuật toán.
- Viết nhận xét trong "studentFeedback" bằng các gạch đầu dòng "- " ngắn gọn, chỉ rõ cách sửa và cách tối ưu chuẩn thi đấu.`
  },
  {
    id: 'class_summary',
    category: 'code-analyzer',
    categoryLabel: '02. Phân tích & Chấm bài',
    title: 'Tổng hợp nhận xét chung cả lớp',
    description: 'Hướng dẫn AI tổng kết các lỗi phổ biến nhất và hướng khắc phục cho cả lớp sau đợt chấm.',
    variables: [],
    defaultText: `Bạn là giám khảo Tin học. Hãy tổng hợp ngắn gọn bằng gạch đầu dòng 2 mục:
1. Các lỗi cú pháp, logic & thuật toán phổ biến nhất của lớp.
2. Hướng khắc phục & chuẩn hóa code thi đấu cần lưu ý.`
  },
  {
    id: 'normalize_atm',
    category: 'lesson-plan-5512',
    categoryLabel: '03. KHBD Công văn 5512',
    title: 'Phân tích & Chuẩn hóa Khung năng lực ATM',
    description: 'Hướng dẫn AI bóc tách tài liệu ATM thành các chỉ báo cụ thể theo từng bài cho Khối 10, Khối 11, Khối 12.',
    variables: [],
    defaultText: `Bạn là chuyên gia giáo dục Tin học & An toàn mạng.
Hãy phân tích nội dung năng lực ATM do giáo viên cung cấp và chuẩn hóa thành các chỉ báo cụ thể theo từng bài học/chủ đề cho 3 khối: Khối 10, Khối 11, Khối 12.`
  },
  {
    id: 'analyze_khbd_step1',
    category: 'lesson-plan-5512',
    categoryLabel: '03. KHBD Công văn 5512',
    title: 'Bước 1 (KHBD 5512): Phân tích giáo án gốc',
    description: 'Phân tích cấu trúc, bảng biểu (bảng GV-HS, ma trận) và các hoạt động hiện có trong giáo án gốc.',
    variables: [],
    defaultText: `Bạn là chuyên gia phân tích Kế hoạch bài dạy (Công văn 5512).
Hãy đọc kỹ giáo án gốc giáo viên cung cấp và trích xuất:
- Tên bài dạy, thời lượng, chủ đề kiến thức trọng tâm.
- Cấu trúc trình bày của giáo án gốc: có sử dụng bảng 2 cột ("Hoạt động của GV & HS" | "Sản phẩm" hoặc "Hoạt động của GV" | "Hoạt động của HS") không? Có bảng ma trận/đáp án/phiếu học tập kèm theo không?
- Danh sách các hoạt động dạy học hiện có trong giáo án gốc và các điểm phù hợp để lồng ghép tự nhiên.`
  },
  {
    id: 'think_atm_step2',
    category: 'lesson-plan-5512',
    categoryLabel: '03. KHBD Công văn 5512',
    title: 'Bước 2 (KHBD 5512): Suy nghĩ tích hợp Năng lực ATM',
    description: 'Hướng dẫn AI đối chiếu bài hiện tại với Khung năng lực ATM theo Khối; chỉ tích hợp nếu khung có quy định cho bài này.',
    variables: ['{{gradeLevel}}'],
    defaultText: `Bạn là chuyên gia tích hợp Năng lực An toàn mạng (ATM) cho {{gradeLevel}}.
Dựa trên kết quả phân tích bài học ở Bước 1 và bảng Khung năng lực ATM của {{gradeLevel}}:
1. Kiểm tra xem bài học hiện tại có khớp hoặc liên quan trực tiếp với bài nào trong Khung năng lực ATM hay không.
2. Nếu CÓ trong khung: đặt hasMatch = true, trích đúng mã ATM/NLS, và suy nghĩ phương án lồng ghép tự nhiên vào Mục tiêu và Hoạt động phù hợp nhất.
3. Nếu KHÔNG có trong khung (VD: bài Ôn tập thuần túy không có địa chỉ tích hợp ATM): đặt hasMatch = false và giải thích ngắn gọn lý do không gượng ép thêm ATM.`
  },
  {
    id: 'weave_lesson_plan_5512',
    category: 'lesson-plan-5512',
    categoryLabel: '03. KHBD Công văn 5512',
    title: 'Bước 3 (KHBD 5512): Lồng ghép & Định dạng toàn bộ giáo án',
    description: 'Hướng dẫn AI bổ sung các nội dung lồng ghép, giữ nguyên nội dung gốc và trình bày dạng liệt kê danh sách (- ).',
    variables: [
      '{{gradeLevel}}',
      '{{step1Analysis}}',
      '{{step2AtmPlan}}',
      '{{atmRule}}',
      '{{digitalRule}}',
      '{{aiRule}}',
      '{{diffHighRule}}',
      '{{diffSupportRule}}'
    ],
    defaultText: `Bạn là chuyên gia sư phạm Tin học chuẩn Công văn 5512/BGDĐT-GDTrH.
NHIỆM VỤ BƯỚC 3: Dựa trên kết quả phân tích Bước 1 và phương án ATM Bước 2, hãy hoàn thiện Kế hoạch bài dạy 5512 ĐÚNG - ĐẸP - PHÙ HỢP VỚI NỘI DUNG TỪNG BÀI:
1. GIỮ NGUYÊN CẤU TRÚC & NỘI DUNG GIÁO ÁN GỐC:
   - Giữ nguyên toàn bộ kiến thức, tên các hoạt động gốc, câu hỏi, bài tập thực hành và phần kiểm tra/ma trận/bảng biểu kèm theo (giữ nguyên bảng Markdown | ... | trong extraSections nếu có).
   - BẢNG HOẠT ĐỘNG GV & HS: Với mỗi hoạt động trong mục III, giữ bảng 2 cột trong "organizationRows" (mỗi dòng gồm "colLeft" và "colRight") nếu giáo án gốc dùng bảng hoặc hoạt động có sự tương tác rõ giữa GV-HS / GV&HS-Sản phẩm. Đặt "organizationStyle" là "two_column_gv_hs" (cột: Hoạt động của GV | Hoạt động của HS) hoặc "two_column_gvhs_product" (cột: Hoạt động của GV và HS | Sản phẩm dự kiến), hoặc "four_steps" nếu là đoạn văn 4 bước.
2. KHÔNG LẠM DỤNG DANH SÁCH GẠCH ĐẦU DÒNG:
   - Chỉ dùng gạch đầu dòng "- " cho các mục liệt kê song song ngắn gọn (Kiến thức, Phẩm chất, Thiết bị, Dặn dò).
   - Không biến mọi câu văn thành gạch đầu dòng; phần Mục tiêu hoạt động, Tình huống, hoặc lời dẫn trong bảng GV-HS viết thành câu văn mạch lạc, tự nhiên.
3. LỒNG GHÉP TỰ NHIÊN ĐÚNG CÁC MỤC ĐÃ CHỌN:
   - Kết quả Bước 1: {{step1Analysis}}
   - Phương án ATM Bước 2: {{step2AtmPlan}}
   - Năng lực ATM ({{gradeLevel}}): {{atmRule}}
   - Năng lực số (NLS): {{digitalRule}}
   - Năng lực AI: {{aiRule}}
   - Phân hóa HS Giỏi/Khá: {{diffHighRule}}
   - Phân hóa HS Yếu/Cần hỗ trợ: {{diffSupportRule}}`
  }
];

function loadCustomMap() {
  try {
    const raw = localStorage.getItem(PROMPTS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveCustomMap(map) {
  localStorage.setItem(PROMPTS_KEY, JSON.stringify(map));
}

export function getAllPrompts() {
  const custom = loadCustomMap();
  return PROMPT_DEFINITIONS.map((def) => {
    const hasCustom = typeof custom[def.id] === 'string' && custom[def.id].trim() !== '';
    return {
      ...def,
      text: hasCustom ? custom[def.id] : def.defaultText,
      isCustomized: hasCustom
    };
  });
}

export function getPrompt(id, vars = {}) {
  const custom = loadCustomMap();
  const def = PROMPT_DEFINITIONS.find((d) => d.id === id);
  let text =
    typeof custom[id] === 'string' && custom[id].trim() !== ''
      ? custom[id]
      : def?.defaultText || '';

  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{{${k}}}`, String(v ?? ''));
  }
  return text;
}

export function saveCustomPrompt(id, text) {
  const custom = loadCustomMap();
  const def = PROMPT_DEFINITIONS.find((d) => d.id === id);
  const clean = String(text || '').trim();
  if (!clean || (def && clean === def.defaultText.trim())) {
    delete custom[id];
  } else {
    custom[id] = clean;
  }
  saveCustomMap(custom);
}

export function resetCustomPrompt(id) {
  const custom = loadCustomMap();
  delete custom[id];
  saveCustomMap(custom);
}

export function resetAllCustomPrompts() {
  localStorage.removeItem(PROMPTS_KEY);
}

export function exportCustomPromptsJson() {
  return JSON.stringify(loadCustomMap(), null, 2);
}

export function importCustomPromptsJson(jsonStr) {
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Tệp JSON không đúng định dạng.');
  }
  const next = {};
  for (const def of PROMPT_DEFINITIONS) {
    if (typeof parsed[def.id] === 'string' && parsed[def.id].trim()) {
      next[def.id] = parsed[def.id].trim();
    }
  }
  saveCustomMap(next);
  return Object.keys(next).length;
}
