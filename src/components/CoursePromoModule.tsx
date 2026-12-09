import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Calendar,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileJson,
  FileSpreadsheet,
  ImagePlus,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import defaultBannerImg from '../assets/images/course_writing_banner_1796784968117.jpg';
import {
  CoursePromoConfig,
  CoursePromoHighlight,
  CourseRegistrationRecord,
} from '../types/portal';
import { formatDateVi } from '../utils/portalLogic';
import {
  createDefaultCoursePromoConfig,
  generateRegistrationsCsv,
  sanitizeImportedPromoConfig,
  validateCourseRegistrationInput,
} from '../utils/coursePromoLogic';
import { SyncBackendMode } from '../services/supabaseStudentCodesService';

type PromoAdminTab = 'preview' | 'edit' | 'registrations';

interface CoursePromoModuleProps {
  config: CoursePromoConfig;
  registrations: CourseRegistrationRecord[];
  isAdmin: boolean;
  isSyncing: boolean;
  syncBackend: SyncBackendMode;
  onSaveConfig: (nextConfig: CoursePromoConfig) => Promise<void>;
  onUploadBannerImage: (file: File) => Promise<string>;
  onSubmitRegistration: (record: CourseRegistrationRecord) => Promise<void>;
  onDeleteRegistration: (id: string) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const DEFAULT_ZALO_QR_SRC = `${import.meta.env.BASE_URL}assets/aistudio/image_d929e269.png`;

export function CoursePromoModule({
  config,
  registrations,
  isAdmin,
  isSyncing,
  syncBackend,
  onSaveConfig,
  onUploadBannerImage,
  onSubmitRegistration,
  onDeleteRegistration,
  onRefreshData,
  onNotify,
}: CoursePromoModuleProps) {
  const [adminTab, setAdminTab] = useState<PromoAdminTab>('preview');
  const [draftConfig, setDraftConfig] = useState<CoursePromoConfig>(config);
  const [savingConfig, setSavingConfig] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const [qrError, setQrError] = useState(false);
  const [jsonError, setJsonError] = useState('');

  // Guest registration form state
  const [fullName, setFullName] = useState('');
  const [phoneZalo, setPhoneZalo] = useState('');
  const [email, setEmail] = useState('');
  const [writingGoals, setWritingGoals] = useState<string[]>([]);
  const [currentDifficulty, setCurrentDifficulty] = useState(
    () => config.difficultiesOptions[0] ?? '',
  );
  const [registrationType, setRegistrationType] = useState(
    () => config.registrationTypesOptions[0] ?? 'Đăng ký giữ chỗ',
  );
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [submittingForm, setSubmittingForm] = useState(false);
  const [submittedRecord, setSubmittedRecord] =
    useState<CourseRegistrationRecord | null>(null);

  const bannerInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);
  const jsonImportRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftConfig(config);
    setBannerError(false);
    setQrError(false);
  }, [config]);

  useEffect(() => {
    if (!isAdmin && adminTab !== 'preview') {
      setAdminTab('preview');
    }
  }, [isAdmin, adminTab]);

  // Keep selected options valid when teacher updates option lists
  useEffect(() => {
    if (
      config.difficultiesOptions.length > 0 &&
      !config.difficultiesOptions.includes(currentDifficulty)
    ) {
      setCurrentDifficulty(config.difficultiesOptions[0]);
    }
  }, [config.difficultiesOptions, currentDifficulty]);

  useEffect(() => {
    if (
      config.registrationTypesOptions.length > 0 &&
      !config.registrationTypesOptions.includes(registrationType)
    ) {
      setRegistrationType(config.registrationTypesOptions[0]);
    }
  }, [config.registrationTypesOptions, registrationType]);

  // Completely hide from regular guests/students if campaign is disabled
  if (!config.isVisible && !isAdmin) {
    return null;
  }

  const activeConfig = isAdmin && adminTab === 'edit' ? draftConfig : config;
  const resolvedBannerSrc = activeConfig.bannerUrl.trim() || defaultBannerImg;
  const resolvedQrSrc = activeConfig.zaloQrUrl?.trim() || DEFAULT_ZALO_QR_SRC;

  const toggleGoalOption = (goal: string) => {
    setWritingGoals((prev) =>
      prev.includes(goal) ? prev.filter((item) => item !== goal) : [...prev, goal],
    );
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCourseRegistrationInput({
      fullName,
      phoneZalo,
      email,
      currentDifficulty,
      registrationType,
    });
    if (!validation.valid) {
      setFormError(validation.error ?? 'Vui lòng kiểm tra lại thông tin đăng ký.');
      return;
    }

    setFormError('');
    setSubmittingForm(true);
    try {
      const record: CourseRegistrationRecord = {
        id: `reg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        fullName: fullName.trim(),
        phoneZalo: phoneZalo.trim(),
        email: email.trim(),
        writingGoals,
        currentDifficulty,
        registrationType,
        notes: notes.trim(),
        createdAt: new Date().toISOString(),
      };
      await onSubmitRegistration(record);
      setSubmittedRecord(record);
      setFullName('');
      setPhoneZalo('');
      setEmail('');
      setWritingGoals([]);
      setNotes('');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Không thể gửi đăng ký. Vui lòng thử lại.',
      );
    } finally {
      setSubmittingForm(false);
    }
  };

  const handleToggleVisibilityQuick = async () => {
    if (!isAdmin || savingConfig) return;
    setSavingConfig(true);
    try {
      const next = { ...config, isVisible: !config.isVisible };
      await onSaveConfig(next);
      onNotify?.(
        next.isVisible
          ? 'Đã bật hiển thị Khối Quảng Cáo Khóa Học'
          : 'Đã tạm ẩn Khối Quảng Cáo với khách xem',
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || savingConfig) return;
    setSavingConfig(true);
    try {
      const cleanedHighlights = draftConfig.highlights.filter(
        (item) => item.label.trim() || item.value.trim(),
      );
      const cleanedGoals = draftConfig.writingGoalsOptions
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanedDifficulties = draftConfig.difficultiesOptions
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanedTypes = draftConfig.registrationTypesOptions
        .map((s) => s.trim())
        .filter(Boolean);

      const finalConfig: CoursePromoConfig = {
        ...draftConfig,
        title: draftConfig.title.trim() || createDefaultCoursePromoConfig().title,
        highlights: cleanedHighlights,
        writingGoalsOptions:
          cleanedGoals.length > 0
            ? cleanedGoals
            : createDefaultCoursePromoConfig().writingGoalsOptions,
        difficultiesOptions:
          cleanedDifficulties.length > 0
            ? cleanedDifficulties
            : createDefaultCoursePromoConfig().difficultiesOptions,
        registrationTypesOptions:
          cleanedTypes.length > 0
            ? cleanedTypes
            : createDefaultCoursePromoConfig().registrationTypesOptions,
        updatedAt: new Date().toISOString(),
      };
      await onSaveConfig(finalConfig);
      onNotify?.('Đã lưu thay đổi Khối Quảng Cáo Khóa Học');
      setAdminTab('preview');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetDefault = async () => {
    if (!isAdmin || savingConfig) return;
    const defaults = createDefaultCoursePromoConfig();
    setDraftConfig(defaults);
    setSavingConfig(true);
    try {
      await onSaveConfig(defaults);
      onNotify?.('Đã khôi phục nội dung quảng cáo mặc định');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleBannerFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingBanner(true);
    setJsonError('');
    try {
      const url = await onUploadBannerImage(file);
      setDraftConfig((prev) => ({ ...prev, bannerUrl: url }));
      setBannerError(false);
      onNotify?.('Đã tải ảnh banner lên thành công');
    } catch (err) {
      setJsonError(
        err instanceof Error ? err.message : 'Không thể tải ảnh banner lên.',
      );
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleQrFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingQr(true);
    setJsonError('');
    try {
      const url = await onUploadBannerImage(file);
      setDraftConfig((prev) => ({ ...prev, zaloQrUrl: url }));
      setQrError(false);
      onNotify?.('Đã tải ảnh mã QR Zalo lên thành công');
    } catch (err) {
      setJsonError(
        err instanceof Error ? err.message : 'Không thể tải ảnh mã QR lên.',
      );
    } finally {
      setUploadingQr(false);
    }
  };

  const handleExportConfigJson = () => {
    const blob = new Blob([JSON.stringify(draftConfig, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'toeic1012-course-promo-config.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify?.('Đã xuất tệp cấu hình JSON');
  };

  const handleImportConfigJson = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setJsonError('');
    try {
      const text = await file.text();
      const parsed = sanitizeImportedPromoConfig(JSON.parse(text));
      if (!parsed) {
        setJsonError('Tệp JSON không đúng định dạng cấu hình quảng cáo.');
        return;
      }
      setDraftConfig(parsed);
      await onSaveConfig(parsed);
      onNotify?.('Đã nhập cấu hình quảng cáo từ JSON');
    } catch {
      setJsonError('Không thể đọc tệp JSON. Vui lòng kiểm tra lại.');
    }
  };

  const handleExportRegistrationsCsv = () => {
    const csv = generateRegistrationsCsv(registrations);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `danh-sach-dang-ky-toeic1012-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify?.(`Đã xuất ${registrations.length} hồ sơ ra tệp CSV/Excel`);
  };

  const updateHighlight = (
    id: string,
    patch: Partial<CoursePromoHighlight>,
  ) => {
    setDraftConfig((prev) => ({
      ...prev,
      highlights: prev.highlights.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    }));
  };

  const addHighlight = () => {
    setDraftConfig((prev) => ({
      ...prev,
      highlights: [
        ...prev.highlights,
        {
          id: `hl_${Date.now()}`,
          label: 'Điểm nổi bật mới',
          value: '',
        },
      ],
    }));
  };

  const removeHighlight = (id: string) => {
    setDraftConfig((prev) => ({
      ...prev,
      highlights: prev.highlights.filter((h) => h.id !== id),
    }));
  };

  const updateOptionList = (
    field: 'writingGoalsOptions' | 'difficultiesOptions' | 'registrationTypesOptions',
    index: number,
    value: string,
  ) => {
    setDraftConfig((prev) => ({
      ...prev,
      [field]: prev[field].map((opt, idx) => (idx === index ? value : opt)),
    }));
  };

  const addOptionToList = (
    field: 'writingGoalsOptions' | 'difficultiesOptions' | 'registrationTypesOptions',
    defaultText: string,
  ) => {
    setDraftConfig((prev) => ({
      ...prev,
      [field]: [...prev[field], defaultText],
    }));
  };

  const removeOptionFromList = (
    field: 'writingGoalsOptions' | 'difficultiesOptions' | 'registrationTypesOptions',
    index: number,
  ) => {
    setDraftConfig((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, idx) => idx !== index),
    }));
  };

  return (
    <section
      aria-label="Khối Quảng Cáo và Đăng Ký Khóa Học"
      className="rounded-[24px] bg-[#FDF2EB] border border-[#7596BD]/45 p-5 sm:p-8 space-y-6"
    >
      {/* Admin Control Strip — Completely hidden in Guest View */}
      {isAdmin && (
        <div className="bg-white rounded-[18px] border border-[#7596BD]/40 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAdminTab('preview')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                adminTab === 'preview'
                  ? 'bg-[#234F82] text-white'
                  : 'text-[#234F82] hover:bg-[#FDF2EB]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xem quảng cáo</span>
            </button>

            <button
              type="button"
              onClick={() => setAdminTab('edit')}
              data-testid="edit-promo-button"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                adminTab === 'edit'
                  ? 'bg-[#234F82] text-white'
                  : 'bg-[#FDF2EB] text-[#234F82] hover:bg-[#7596BD]/20'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chỉnh sửa quảng cáo</span>
            </button>

            <button
              type="button"
              onClick={() => setAdminTab('registrations')}
              data-testid="promo-registrations-tab"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                adminTab === 'registrations'
                  ? 'bg-[#234F82] text-white'
                  : 'text-[#234F82] hover:bg-[#FDF2EB]'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Danh sách đăng ký</span>
              <span className="font-mono tabular-nums opacity-90">
                ({registrations.length})
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[11px] font-medium text-[#7596BD]">
              {syncBackend === 'bucket'
                ? 'Đồng bộ Supabase Storage'
                : 'Lưu trên trình duyệt'}
            </span>

            <button
              type="button"
              onClick={() => void handleToggleVisibilityQuick()}
              disabled={savingConfig}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                config.isVisible
                  ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534]'
                  : 'bg-[#FFF1F2] border-[#DD5A52] text-[#DD5A52]'
              }`}
            >
              {config.isVisible ? (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{config.isVisible ? 'Đang hiện với khách' : 'Đang ẩn khối'}</span>
            </button>
          </div>
        </div>
      )}

      {isAdmin && !config.isVisible && (
        <div
          role="status"
          className="rounded-2xl border border-[#DD5A52]/40 bg-white px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#234F82]"
        >
          <span>
            Khối quảng cáo khóa học hiện đang <strong>tạm ẩn</strong> đối với khách xem &amp;
            học viên. Bạn vẫn có thể xem trước, chỉnh sửa hoặc quản lý danh sách đăng ký.
          </span>
        </div>
      )}

      {/* TAB 1: GUEST VIEW (Balanced 2-Column Responsive Layout) */}
      {(!isAdmin || adminTab === 'preview') && (
        <div className="space-y-6">
          {/* Full-width Balanced Header Strip */}
          <div className="space-y-2.5 pb-5 border-b border-[#7596BD]/25">
            {config.badgeText.trim() && (
              <div>
                <span className="inline-block px-3.5 py-1 rounded-full bg-[#DD5A52] text-white font-display text-xs font-bold tracking-wide">
                  {config.badgeText}
                </span>
              </div>
            )}

            <h2 className="font-display text-2xl sm:text-[28px] font-extrabold text-[#234F82] tracking-tight leading-snug text-balance">
              {config.title}
            </h2>

            {config.description.trim() && (
              <p className="text-sm sm:text-[15px] text-[#234F82]/85 leading-relaxed max-w-4xl">
                {config.description}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
            {/* Left Column (6 cols): Banner + Tuition/Schedule + Highlights */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              {/* Banner Visual */}
              <div className="rounded-2xl overflow-hidden border border-[#7596BD]/40 bg-white aspect-[16/9] shrink-0">
                {!bannerError ? (
                  <img
                    src={resolvedBannerSrc}
                    alt={config.title}
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#234F82] to-[#7596BD] flex flex-col items-center justify-center p-6 text-center text-white space-y-2">
                    <BookOpenCheck className="w-10 h-10 opacity-90" aria-hidden="true" />
                    <p className="font-display font-bold text-base max-w-md">{config.title}</p>
                  </div>
                )}
              </div>

              {/* Tuition & Start Date Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0">
                <div className="rounded-2xl bg-white border border-[#7596BD]/35 px-4 py-3.5 flex items-start gap-3">
                  <Wallet className="w-4 h-4 text-[#DD5A52] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#7596BD]">Học phí khóa học</p>
                    <p className="text-sm font-bold text-[#234F82] tabular-nums mt-0.5">
                      {config.tuition}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#7596BD]/35 px-4 py-3.5 flex items-start gap-3">
                  <Calendar className="w-4 h-4 text-[#234F82] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#7596BD]">Lịch khai giảng</p>
                    <p className="text-sm font-bold text-[#234F82] tabular-nums mt-0.5">
                      {config.startDate}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bullet Highlights */}
              {config.highlights.length > 0 && (
                <div className="flex-1 rounded-2xl bg-white border border-[#7596BD]/35 divide-y divide-[#7596BD]/20 flex flex-col justify-center">
                  {config.highlights.map((item) => (
                    <div key={item.id} className="px-4 py-3.5 flex items-start gap-3">
                      <CheckCircle2
                        className="w-4 h-4 text-[#234F82] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="text-sm leading-relaxed text-[#1A1A1A]">
                        <span className="font-bold text-[#234F82]">{item.label}: </span>
                        <span>{item.value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column (6 cols): Quick Registration Form + Zalo QR Consultation Card */}
            <div className="lg:col-span-6 flex flex-col gap-4">
              <div className="flex-1 bg-white rounded-[20px] border border-[#7596BD]/45 p-5 sm:p-6 shadow-sm flex flex-col justify-between">
                {submittedRecord ? (
                  <div className="py-2 space-y-4 flex-1 flex flex-col justify-center">
                    <div className="w-12 h-12 rounded-2xl bg-[#FDF2EB] text-[#234F82] flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6 text-[#DD5A52]" aria-hidden="true" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-display text-lg font-bold text-[#234F82]">
                        Đăng ký thành công!
                      </h3>
                      <p className="text-sm text-[#1A1A1A] leading-relaxed">
                        {config.successMessage}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-[#FDF2EB] border border-[#7596BD]/35 p-4 space-y-1 text-xs text-[#234F82]">
                      <p>
                        <span className="font-bold">Học viên:</span> {submittedRecord.fullName}
                      </p>
                      <p>
                        <span className="font-bold">Số điện thoại / Zalo:</span>{' '}
                        <span className="font-mono tabular-nums">{submittedRecord.phoneZalo}</span>
                      </p>
                      <p>
                        <span className="font-bold">Hình thức:</span>{' '}
                        {submittedRecord.registrationType}
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                      {config.zaloLink.trim() && (
                        <a
                          href={config.zaloLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#234F82] hover:bg-[#1B3D66] text-white font-display font-semibold text-xs transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{config.zaloButtonText}</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setSubmittedRecord(null)}
                        className="inline-flex items-center justify-center px-4 py-2.5 rounded-full border border-[#7596BD] text-[#234F82] hover:bg-[#FDF2EB] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Đăng ký thêm
                      </button>
                    </div>
                  </div>
                ) : (
                <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-bold text-[#234F82]">
                      Đăng ký khóa học nhanh
                    </h3>
                    <p className="text-xs text-[#7596BD]">
                      Điền thông tin để giữ suất ưu đãi và nhận tư vấn lộ trình học phù hợp.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="promo-fullname"
                        className="block text-xs font-bold text-[#234F82] mb-1"
                      >
                        Họ và tên <span className="text-[#DD5A52]">*</span>
                      </label>
                      <input
                        id="promo-fullname"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ví dụ: Nguyễn Minh Anh"
                        className="w-full rounded-xl border border-[#7596BD]/55 bg-[#FDF2EB]/45 focus:bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="promo-phone"
                          className="block text-xs font-bold text-[#234F82] mb-1"
                        >
                          Số điện thoại / Zalo <span className="text-[#DD5A52]">*</span>
                        </label>
                        <input
                          id="promo-phone"
                          type="tel"
                          required
                          value={phoneZalo}
                          onChange={(e) => setPhoneZalo(e.target.value)}
                          placeholder="09xx xxx xxx"
                          className="w-full rounded-xl border border-[#7596BD]/55 bg-[#FDF2EB]/45 focus:bg-white px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="promo-email"
                          className="block text-xs font-bold text-[#234F82] mb-1"
                        >
                          Email
                        </label>
                        <input
                          id="promo-email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="email@gmail.com"
                          className="w-full rounded-xl border border-[#7596BD]/55 bg-[#FDF2EB]/45 focus:bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                        />
                      </div>
                    </div>

                    {/* Multi-select Writing Goals */}
                    {config.writingGoalsOptions.length > 0 && (
                      <div>
                        <span className="block text-xs font-bold text-[#234F82] mb-1.5">
                          Mục tiêu học viết (chọn nhiều)
                        </span>
                        <div className="space-y-1.5">
                          {config.writingGoalsOptions.map((goal) => {
                            const checked = writingGoals.includes(goal);
                            return (
                              <label
                                key={goal}
                                className={`flex items-start gap-2.5 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-[#FDF2EB] border-[#234F82] text-[#234F82] font-semibold'
                                    : 'bg-white border-[#7596BD]/35 text-[#1A1A1A] hover:border-[#7596BD]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleGoalOption(goal)}
                                  className="mt-0.5 accent-[#234F82] shrink-0"
                                />
                                <span className="leading-snug">{goal}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Single-select Current Difficulty */}
                    {config.difficultiesOptions.length > 0 && (
                      <div>
                        <label
                          htmlFor="promo-difficulty"
                          className="block text-xs font-bold text-[#234F82] mb-1.5"
                        >
                          Khó khăn hiện tại (chọn 1)
                        </label>
                        <select
                          id="promo-difficulty"
                          value={currentDifficulty}
                          onChange={(e) => setCurrentDifficulty(e.target.value)}
                          className="w-full rounded-xl border border-[#7596BD]/55 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                        >
                          {config.difficultiesOptions.map((diff) => (
                            <option key={diff} value={diff}>
                              {diff}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Registration Type */}
                    {config.registrationTypesOptions.length > 0 && (
                      <div>
                        <span className="block text-xs font-bold text-[#234F82] mb-1.5">
                          Hình thức mong muốn
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {config.registrationTypesOptions.map((typeOption) => {
                            const selected = registrationType === typeOption;
                            return (
                              <label
                                key={typeOption}
                                className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                                  selected
                                    ? 'bg-[#234F82] border-[#234F82] text-white'
                                    : 'bg-white border-[#7596BD]/45 text-[#234F82] hover:bg-[#FDF2EB]'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="registrationType"
                                  value={typeOption}
                                  checked={selected}
                                  onChange={() => setRegistrationType(typeOption)}
                                  className="sr-only"
                                />
                                <span className="w-3.5 h-3.5 rounded-full border border-current flex items-center justify-center shrink-0">
                                  {selected && <Check className="w-2.5 h-2.5" />}
                                </span>
                                <span className="truncate">{typeOption}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="promo-notes"
                        className="block text-xs font-bold text-[#234F82] mb-1"
                      >
                        Ghi chú thêm
                      </label>
                      <textarea
                        id="promo-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Trình độ hiện tại, khung giờ rảnh hoặc câu hỏi cho giáo viên..."
                        className="w-full rounded-xl border border-[#7596BD]/55 bg-[#FDF2EB]/45 focus:bg-white px-3.5 py-2 text-sm text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                      />
                    </div>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#DD5A52]"
                    >
                      {formError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submittingForm}
                    data-testid="submit-promo-registration"
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-[#DD5A52] hover:bg-[#C74840] text-white font-display font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submittingForm ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{config.submitButtonText}</span>
                  </button>
                </form>
              )}
              </div>

              {/* Balanced Zalo QR & Consultation Box */}
              <div className="bg-white rounded-[20px] border border-[#7596BD]/45 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 shrink-0">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border border-[#7596BD]/35 bg-white p-1.5 shrink-0 flex items-center justify-center overflow-hidden">
                  {!qrError ? (
                    <img
                      src={resolvedQrSrc}
                      alt="Mã QR Zalo tư vấn TOEIC 1012"
                      referrerPolicy="no-referrer"
                      onError={() => setQrError(true)}
                      className="w-full h-full object-contain rounded-xl"
                    />
                  ) : (
                    <MessageCircle className="w-8 h-8 text-[#234F82]" aria-hidden="true" />
                  )}
                </div>

                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                  <div>
                    <p className="font-display text-sm font-bold text-[#234F82]">
                      Quét mã QR Zalo tư vấn trực tiếp
                    </p>
                    <p className="text-xs text-[#7596BD] mt-0.5 leading-relaxed">
                      Kết nối trực tiếp giáo viên TOEIC 1012 để được kiểm tra trình độ &amp; xếp
                      lớp phù hợp.
                    </p>
                  </div>

                  {config.zaloLink.trim() && (
                    <div>
                      <a
                        href={config.zaloLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#234F82] hover:bg-[#1B3D66] text-white font-display font-semibold text-xs transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{config.zaloButtonText}</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DIRECT EDIT MODE (Admin only) */}
      {isAdmin && adminTab === 'edit' && (
        <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-6">
          {/* Edit Action Bar */}
          <div className="bg-white rounded-[20px] border border-[#7596BD]/45 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2.5 text-xs font-bold text-[#234F82] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftConfig.isVisible}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      isVisible: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#234F82]"
                />
                <span>Hiển thị Khối Quảng Cáo với khách xem</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportConfigJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#7596BD] hover:bg-[#FDF2EB] text-xs font-semibold text-[#234F82] cursor-pointer whitespace-nowrap"
              >
                <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Xuất cấu hình (JSON)</span>
              </button>

              <button
                type="button"
                onClick={() => jsonImportRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#7596BD] hover:bg-[#FDF2EB] text-xs font-semibold text-[#234F82] cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Nhập cấu hình (JSON)</span>
              </button>
              <input
                ref={jsonImportRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportConfigJson(e)}
                className="sr-only"
              />

              <button
                type="button"
                onClick={() => void handleResetDefault()}
                disabled={savingConfig}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#DD5A52]/60 hover:bg-[#FFF1F2] text-xs font-semibold text-[#DD5A52] cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Khôi phục mặc định</span>
              </button>

              <button
                type="submit"
                disabled={savingConfig}
                data-testid="save-promo-config"
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#234F82] hover:bg-[#1B3D66] text-white font-display font-semibold text-xs cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {savingConfig ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Lưu thay đổi</span>
              </button>
            </div>
          </div>

          {jsonError && (
            <p role="alert" className="text-xs font-semibold text-[#DD5A52]">
              {jsonError}
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Edit Left: Main Copy & Banner */}
            <div className="lg:col-span-6 bg-white rounded-[20px] border border-[#7596BD]/45 p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-[#234F82]">
                1. Nội dung chính &amp; Ảnh Banner
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#234F82] mb-1">
                    Nhãn nổi bật (Badge)
                  </label>
                  <input
                    type="text"
                    value={draftConfig.badgeText}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, badgeText: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs font-semibold text-[#DD5A52] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#234F82] mb-1">
                    Học phí
                  </label>
                  <input
                    type="text"
                    value={draftConfig.tuition}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, tuition: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs font-semibold text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#234F82] mb-1">
                  Tiêu đề chính khóa học
                </label>
                <input
                  type="text"
                  value={draftConfig.title}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-sm font-bold text-[#234F82] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#234F82] mb-1">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={3}
                  value={draftConfig.description}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#234F82] mb-1">
                  Lịch khai giảng
                </label>
                <input
                  type="text"
                  value={draftConfig.startDate}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, startDate: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                />
              </div>

              {/* Banner Image URL & Upload */}
              <div className="space-y-2 pt-1">
                <label className="block text-xs font-bold text-[#234F82]">
                  Ảnh Banner khóa học (Link ảnh hoặc Tải ảnh từ máy)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draftConfig.bannerUrl}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, bannerUrl: e.target.value }))
                    }
                    placeholder="Để trống để dùng ảnh mặc định hoặc dán URL ảnh..."
                    className="flex-1 min-w-0 rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                  />
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    disabled={uploadingBanner}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FDF2EB] border border-[#7596BD]/55 hover:border-[#234F82] text-xs font-semibold text-[#234F82] cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {uploadingBanner ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Tải ảnh từ máy</span>
                  </button>
                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleBannerFileUpload(e)}
                    className="sr-only"
                  />
                </div>
                {draftConfig.bannerUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig((prev) => ({ ...prev, bannerUrl: '' }))
                    }
                    className="text-[11px] font-semibold text-[#DD5A52] hover:underline cursor-pointer"
                  >
                    Dùng lại ảnh banner mặc định
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-[#234F82] mb-1">
                    Tên nút gửi form
                  </label>
                  <input
                    type="text"
                    value={draftConfig.submitButtonText}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        submitButtonText: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs font-semibold text-[#DD5A52] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#234F82] mb-1">
                    Tên nút Zalo phụ
                  </label>
                  <input
                    type="text"
                    value={draftConfig.zaloButtonText}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        zaloButtonText: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs text-[#234F82] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#234F82] mb-1">
                  Đường link Zalo tư vấn
                </label>
                <input
                  type="url"
                  value={draftConfig.zaloLink}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, zaloLink: e.target.value }))
                  }
                  placeholder="https://zalo.me/09xxxxxxxx"
                  className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                />
              </div>

              {/* Zalo QR Code URL & Upload */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#234F82]">
                  Ảnh mã QR Zalo (Link ảnh hoặc Tải ảnh từ máy)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draftConfig.zaloQrUrl ?? ''}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, zaloQrUrl: e.target.value }))
                    }
                    placeholder="Để trống để dùng mã QR Zalo mặc định hoặc dán URL..."
                    className="flex-1 min-w-0 rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                  />
                  <button
                    type="button"
                    onClick={() => qrInputRef.current?.click()}
                    disabled={uploadingQr}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FDF2EB] border border-[#7596BD]/55 hover:border-[#234F82] text-xs font-semibold text-[#234F82] cursor-pointer whitespace-nowrap disabled:opacity-60"
                  >
                    {uploadingQr ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>Tải QR từ máy</span>
                  </button>
                  <input
                    ref={qrInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleQrFileUpload(e)}
                    className="sr-only"
                  />
                </div>
                {draftConfig.zaloQrUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig((prev) => ({ ...prev, zaloQrUrl: '' }))
                    }
                    className="text-[11px] font-semibold text-[#DD5A52] hover:underline cursor-pointer"
                  >
                    Dùng lại mã QR Zalo mặc định
                  </button>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#234F82] mb-1">
                  Lời nhắn sau khi học viên gửi đăng ký
                </label>
                <textarea
                  rows={2}
                  value={draftConfig.successMessage}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      successMessage: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-[#7596BD]/55 px-3 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#234F82]"
                />
              </div>
            </div>

            {/* Edit Right: Bullet Highlights & Form Choices */}
            <div className="lg:col-span-6 space-y-5">
              {/* Bullet Highlights Editor */}
              <div className="bg-white rounded-[20px] border border-[#7596BD]/45 p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#234F82]">
                    2. Danh sách điểm nổi bật ({draftConfig.highlights.length})
                  </h3>
                  <button
                    type="button"
                    onClick={addHighlight}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FDF2EB] border border-[#7596BD]/55 hover:border-[#234F82] text-xs font-semibold text-[#234F82] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Thêm dòng</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {draftConfig.highlights.map((hl) => (
                    <div
                      key={hl.id}
                      className="rounded-xl border border-[#7596BD]/35 bg-[#FDF2EB]/45 p-3 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={hl.label}
                          onChange={(e) =>
                            updateHighlight(hl.id, { label: e.target.value })
                          }
                          placeholder="Nhãn mục (vd: Nhận được gì)"
                          className="flex-1 rounded-lg border border-[#7596BD]/50 bg-white px-2.5 py-1.5 text-xs font-bold text-[#234F82]"
                        />
                        <button
                          type="button"
                          onClick={() => removeHighlight(hl.id)}
                          aria-label={`Xóa dòng ${hl.label}`}
                          className="p-1.5 rounded-full text-[#DD5A52] hover:bg-white cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={hl.value}
                        onChange={(e) =>
                          updateHighlight(hl.id, { value: e.target.value })
                        }
                        placeholder="Nội dung chi tiết..."
                        className="w-full rounded-lg border border-[#7596BD]/50 bg-white px-2.5 py-1.5 text-xs text-[#1A1A1A]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Form Options Editor */}
              <div className="bg-white rounded-[20px] border border-[#7596BD]/45 p-5 space-y-4">
                <h3 className="font-display text-base font-bold text-[#234F82]">
                  3. Tùy chỉnh các lựa chọn trong Form đăng ký
                </h3>

                {/* Writing Goals */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#234F82]">
                      Mục tiêu học viết (chọn nhiều)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        addOptionToList('writingGoalsOptions', 'Mục tiêu mới')
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#234F82] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Thêm lựa chọn</span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {draftConfig.writingGoalsOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            updateOptionList('writingGoalsOptions', idx, e.target.value)
                          }
                          className="flex-1 rounded-lg border border-[#7596BD]/50 px-2.5 py-1.5 text-xs text-[#1A1A1A]"
                        />
                        <button
                          type="button"
                          onClick={() => removeOptionFromList('writingGoalsOptions', idx)}
                          aria-label="Xóa lựa chọn mục tiêu"
                          className="p-1.5 text-[#DD5A52] hover:bg-[#FFF1F2] rounded-full cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Current Difficulties */}
                <div className="space-y-2 pt-2 border-t border-[#7596BD]/20">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#234F82]">
                      Khó khăn hiện tại (chọn 1)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        addOptionToList('difficultiesOptions', 'Khó khăn mới')
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#234F82] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Thêm lựa chọn</span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {draftConfig.difficultiesOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            updateOptionList('difficultiesOptions', idx, e.target.value)
                          }
                          className="flex-1 rounded-lg border border-[#7596BD]/50 px-2.5 py-1.5 text-xs text-[#1A1A1A]"
                        />
                        <button
                          type="button"
                          onClick={() => removeOptionFromList('difficultiesOptions', idx)}
                          aria-label="Xóa lựa chọn khó khăn"
                          className="p-1.5 text-[#DD5A52] hover:bg-[#FFF1F2] rounded-full cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Registration Types */}
                <div className="space-y-2 pt-2 border-t border-[#7596BD]/20">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#234F82]">
                      Hình thức mong muốn
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        addOptionToList('registrationTypesOptions', 'Hình thức mới')
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#234F82] hover:underline cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Thêm lựa chọn</span>
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {draftConfig.registrationTypesOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            updateOptionList('registrationTypesOptions', idx, e.target.value)
                          }
                          className="flex-1 rounded-lg border border-[#7596BD]/50 px-2.5 py-1.5 text-xs text-[#1A1A1A]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            removeOptionFromList('registrationTypesOptions', idx)
                          }
                          aria-label="Xóa lựa chọn hình thức"
                          className="p-1.5 text-[#DD5A52] hover:bg-[#FFF1F2] rounded-full cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: REGISTRATIONS MANAGEMENT (Admin only) */}
      {isAdmin && adminTab === 'registrations' && (
        <div className="bg-white rounded-[20px] border border-[#7596BD]/45 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#7596BD]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#234F82]">
                Danh sách học viên đã đăng ký ({registrations.length})
              </h3>
              <p className="text-xs text-[#7596BD] mt-0.5">
                Dữ liệu đăng ký từ form khóa học, sẵn sàng xuất tệp CSV / Excel.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void onRefreshData()}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#7596BD] hover:bg-[#FDF2EB] text-xs font-semibold text-[#234F82] cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Đồng bộ mới nhất</span>
              </button>

              <button
                type="button"
                onClick={handleExportRegistrationsCsv}
                disabled={registrations.length === 0}
                data-testid="export-registrations-csv"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#234F82] hover:bg-[#1B3D66] text-white font-display font-semibold text-xs cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Xuất file CSV/Excel</span>
              </button>
            </div>
          </div>

          {registrations.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-[#7596BD]">
              Chưa có học viên nào gửi đăng ký qua form khóa học.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FDF2EB] border-b border-[#7596BD]/25 text-xs font-bold text-[#234F82]">
                    <th className="py-3 px-4">Họ và tên</th>
                    <th className="py-3 px-4">SĐT / Zalo &amp; Email</th>
                    <th className="py-3 px-4">Mục tiêu học viết</th>
                    <th className="py-3 px-4">Khó khăn &amp; Ghi chú</th>
                    <th className="py-3 px-4">Hình thức</th>
                    <th className="py-3 px-4">Ngày gửi</th>
                    <th className="py-3 px-4 text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#7596BD]/20 text-xs">
                  {registrations.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#FDF2EB]/45 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-[#234F82] whitespace-nowrap">
                        {rec.fullName}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-mono tabular-nums font-semibold text-[#1A1A1A]">
                          {rec.phoneZalo}
                        </p>
                        {rec.email && (
                          <p className="text-[11px] text-[#7596BD] mt-0.5">{rec.email}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-[220px]">
                        {rec.writingGoals.length > 0 ? (
                          <ul className="space-y-0.5 text-[#1A1A1A]">
                            {rec.writingGoals.map((g, i) => (
                              <li key={i}>· {g}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-[#7596BD]">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-[240px] space-y-1">
                        <p className="font-medium text-[#1A1A1A]">
                          {rec.currentDifficulty}
                        </p>
                        {rec.notes && (
                          <p className="text-[11px] text-[#7596BD]">
                            Ghi chú: {rec.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-[#DD5A52]">
                        {rec.registrationType}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono tabular-nums text-[#7596BD]">
                        {formatDateVi(rec.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void onDeleteRegistration(rec.id)}
                          aria-label={`Xóa đăng ký của ${rec.fullName}`}
                          className="p-1.5 rounded-full text-[#DD5A52] hover:bg-[#FFF1F2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
