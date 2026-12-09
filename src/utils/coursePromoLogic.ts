import {
  CoursePromoConfig,
  CoursePromoHighlight,
  CourseRegistrationRecord,
} from '../types/portal';

export function createDefaultCoursePromoConfig(): CoursePromoConfig {
  return {
    isVisible: true,
    badgeText: 'KHÓA HỌC MỚI · ƯU ĐÃI SỚM',
    title: 'TOEIC Writing Thực Chiến 1012 — Viết Email & Bài Luận Chuẩn Giám Khảo',
    description:
      'Lộ trình 8 tuần luyện viết câu, viết email thương mại và bài luận TOEIC Writing từ nền tảng ngữ pháp đến diễn đạt tự nhiên, chấm chữa bài chi tiết 1-1 hàng tuần.',
    bannerUrl: '',
    zaloQrUrl: '',
    tuition: '2.450.000đ (Ưu đãi sớm: 1.950.000đ)',
    startDate: 'Thứ 3 & Thứ 5 hàng tuần · Khai giảng 15/01',
    highlights: [
      {
        id: 'hl_1',
        label: 'Nhận được gì',
        value:
          'Bộ mẫu câu ăn điểm Part 1-3, chấm chữa bài 1-1 mỗi tuần & kho tài liệu thực hành TOEIC 1012',
      },
      {
        id: 'hl_2',
        label: 'Hình thức học',
        value:
          'Học trực tuyến tương tác trực tiếp qua Zoom + bài tập thực hành có video hướng dẫn chi tiết',
      },
      {
        id: 'hl_3',
        label: 'Thời lượng',
        value: '16 buổi chuyên sâu (8 tuần · 90 phút/buổi), giới hạn tối đa 15 học viên/lớp',
      },
      {
        id: 'hl_4',
        label: 'Ngày khai giảng',
        value: 'Dự kiến 15/01 — Học tối 19:30–21:00 (Thứ 3 & Thứ 5)',
      },
      {
        id: 'hl_5',
        label: 'Học phí',
        value: '2.450.000đ (Đăng ký sớm giảm 500.000đ chỉ còn 1.950.000đ)',
      },
    ],
    writingGoalsOptions: [
      'Viết câu đúng ngữ pháp, tránh lỗi mất điểm Part 1',
      'Viết Email thương mại tự nhiên, đúng cấu trúc Part 2',
      'Triển khai bài luận Opinion rõ ý, thuyết phục Part 3',
      'Đạt mục tiêu 140–180+ TOEIC Writing',
    ],
    difficultiesOptions: [
      'Bí ý tưởng, không biết triển khai đoạn văn',
      'Hay sai ngữ pháp cơ bản và chia thì',
      'Vốn từ vựng công sở / học thuật còn hạn chế',
      'Thiếu thời gian hoàn thành bài thi thật',
    ],
    registrationTypesOptions: ['Đăng ký giữ chỗ', 'Cần tư vấn thêm'],
    submitButtonText: 'Gửi đăng ký giữ chỗ ngay',
    zaloButtonText: 'Nhắn Zalo tư vấn trực tiếp',
    zaloLink: 'https://zalo.me/0900001012',
    successMessage:
      'Cảm ơn bạn đã đăng ký khóa học TOEIC 1012! Giáo viên đã tiếp nhận hồ sơ và sẽ nhắn tin Zalo tư vấn lộ trình học phù hợp nhất cho bạn trong vòng 24 giờ.',
    updatedAt: new Date().toISOString(),
  };
}

export interface RegistrationValidationResult {
  valid: boolean;
  error?: string;
}

export function validateCourseRegistrationInput(input: {
  fullName: string;
  phoneZalo: string;
  email: string;
  currentDifficulty: string;
  registrationType: string;
}): RegistrationValidationResult {
  const fullName = input.fullName.trim();
  const phone = input.phoneZalo.trim();
  const email = input.email.trim();

  if (fullName.length < 2) {
    return { valid: false, error: 'Vui lòng nhập Họ và tên (ít nhất 2 ký tự).' };
  }

  const phoneDigits = phone.replace(/[\s\-().+]/g, '');
  if (phoneDigits.length < 8 || !/^[0-9]+$/.test(phoneDigits)) {
    return {
      valid: false,
      error: 'Vui lòng nhập Số điện thoại / Zalo hợp lệ (tối thiểu 8 chữ số).',
    };
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      valid: false,
      error: 'Địa chỉ Email chưa đúng định dạng (ví dụ: ten@gmail.com).',
    };
  }

  if (!input.currentDifficulty.trim()) {
    return { valid: false, error: 'Vui lòng chọn khó khăn hiện tại của bạn.' };
  }

  if (!input.registrationType.trim()) {
    return { valid: false, error: 'Vui lòng chọn hình thức đăng ký mong muốn.' };
  }

  return { valid: true };
}

export function sanitizeImportedPromoConfig(raw: unknown): CoursePromoConfig | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const obj = raw as Record<string, unknown>;
  const defaults = createDefaultCoursePromoConfig();

  const asString = (value: unknown, fallback: string) =>
    typeof value === 'string' ? value : fallback;

  const asStringArray = (value: unknown, fallback: string[]) => {
    if (!Array.isArray(value)) return fallback;
    const cleaned = value
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());
    return cleaned.length > 0 ? cleaned : fallback;
  };

  let highlights: CoursePromoHighlight[] = defaults.highlights;
  if (Array.isArray(obj.highlights)) {
    const parsedHighlights = obj.highlights
      .map((item, idx): CoursePromoHighlight | null => {
        if (!item || typeof item !== 'object') return null;
        const h = item as Record<string, unknown>;
        const label = typeof h.label === 'string' ? h.label.trim() : '';
        const value = typeof h.value === 'string' ? h.value.trim() : '';
        if (!label && !value) return null;
        return {
          id: typeof h.id === 'string' && h.id ? h.id : `hl_import_${idx + 1}`,
          label: label || 'Điểm nổi bật',
          value,
        };
      })
      .filter((x): x is CoursePromoHighlight => x !== null);

    if (parsedHighlights.length > 0) {
      highlights = parsedHighlights;
    }
  }

  return {
    isVisible: typeof obj.isVisible === 'boolean' ? obj.isVisible : defaults.isVisible,
    badgeText: asString(obj.badgeText, defaults.badgeText),
    title: asString(obj.title, defaults.title) || defaults.title,
    description: asString(obj.description, defaults.description),
    bannerUrl: asString(obj.bannerUrl, defaults.bannerUrl),
    zaloQrUrl: asString(obj.zaloQrUrl, defaults.zaloQrUrl ?? ''),
    tuition: asString(obj.tuition, defaults.tuition),
    startDate: asString(obj.startDate, defaults.startDate),
    highlights,
    writingGoalsOptions: asStringArray(
      obj.writingGoalsOptions,
      defaults.writingGoalsOptions,
    ),
    difficultiesOptions: asStringArray(
      obj.difficultiesOptions,
      defaults.difficultiesOptions,
    ),
    registrationTypesOptions: asStringArray(
      obj.registrationTypesOptions,
      defaults.registrationTypesOptions,
    ),
    submitButtonText:
      asString(obj.submitButtonText, defaults.submitButtonText) || defaults.submitButtonText,
    zaloButtonText:
      asString(obj.zaloButtonText, defaults.zaloButtonText) || defaults.zaloButtonText,
    zaloLink: asString(obj.zaloLink, defaults.zaloLink),
    successMessage:
      asString(obj.successMessage, defaults.successMessage) || defaults.successMessage,
    updatedAt: new Date().toISOString(),
  };
}

function escapeCsvCell(value: string): string {
  const safeFormula = /^[=+\-@]/.test(value) ? `'${value}` : value;
  const escaped = safeFormula.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function generateRegistrationsCsv(records: CourseRegistrationRecord[]): string {
  const headers = [
    'Họ và tên',
    'Số điện thoại / Zalo',
    'Email',
    'Mục tiêu học viết',
    'Khó khăn hiện tại',
    'Hình thức mong muốn',
    'Ghi chú thêm',
    'Thời gian đăng ký',
  ];

  const rows = records.map((rec) => [
    escapeCsvCell(rec.fullName),
    escapeCsvCell(rec.phoneZalo),
    escapeCsvCell(rec.email || ''),
    escapeCsvCell(rec.writingGoals.join('; ')),
    escapeCsvCell(rec.currentDifficulty),
    escapeCsvCell(rec.registrationType),
    escapeCsvCell(rec.notes || ''),
    escapeCsvCell(rec.createdAt),
  ]);

  const lines = [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))];
  return `\uFEFF${lines.join('\r\n')}`;
}
