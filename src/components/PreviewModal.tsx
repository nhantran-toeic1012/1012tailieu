import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Maximize2,
  Minimize2,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import { MaterialItem } from '../types/portal';
import { canDownloadMaterial, formatDateVi, isChunkedManifestUrl } from '../utils/portalLogic';
import { resolveMaterialBlob } from '../services/supabaseMaterialsService';
import { FormatIcon, getExtensionLabel } from './FormatIcon';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface PreviewModalProps {
  material: MaterialItem | null;
  isAdmin: boolean;
  downloadsLocked: boolean;
  unlockedMaterialIds: Set<string>;
  onUnlockMaterial: (materialId: string) => void;
  onOpenFileKeyModal: (material: MaterialItem) => void;
  onClose: () => void;
  onDownload: (material: MaterialItem) => void;
}

const PLAYBACK_RATES = [0.75, 1.0, 1.25, 1.5] as const;

export function PreviewModal({
  material,
  isAdmin,
  downloadsLocked,
  unlockedMaterialIds,
  onUnlockMaterial,
  onOpenFileKeyModal,
  onClose,
  onDownload,
}: PreviewModalProps) {
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [resolvedMediaUrl, setResolvedMediaUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchFailed, setFetchFailed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [copiedSource, setCopiedSource] = useState(false);
  const [previewThumbFailed, setPreviewThumbFailed] = useState(false);

  // Per-file key unlock prompt state
  const [keyInput, setKeyInput] = useState('');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [keyError, setKeyError] = useState('');

  const audioRef = useRef<HTMLAudioElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const materialKeyId = material ? String(material.id) : '';
  const isLocked = Boolean(
    material?.fileKey && !isAdmin && !unlockedMaterialIds.has(materialKeyId),
  );
  const canDownload = material
    ? canDownloadMaterial({
        isAdmin,
        lockDownloads: downloadsLocked,
        allowDownload: material.allowDownload,
      })
    : false;

  useEffect(() => {
    if (!material) return;
    setPlaybackRate(1.0);
    setIsFullscreen(material.format === 'html' || material.format === 'pdf');
    setPdfBlob(null);
    setHtmlContent(null);
    setTextContent(null);
    setResolvedMediaUrl(null);
    setFetchFailed(false);
    setPreviewThumbFailed(false);
    setKeyInput('');
    setShowKeyInput(false);
    setKeyError('');

    if (isLocked) {
      setLoading(false);
      return;
    }

    let active = true;
    let createdObjectUrl: string | null = null;
    const isChunked = isChunkedManifestUrl(material.file_url);
    const needsFetch =
      isChunked ||
      material.format === 'pdf' ||
      material.format === 'html' ||
      material.extension === 'tex';

    if (needsFetch && material.file_url) {
      setLoading(true);
      resolveMaterialBlob(material.file_url)
        .then(async (blob) => {
          if (!active) return;
          if (material.format === 'pdf') {
            setPdfBlob(blob);
          } else if (material.format === 'html') {
            setHtmlContent(await blob.text());
          } else if (material.extension === 'tex') {
            setTextContent(await blob.text());
          } else if (
            material.format === 'audio' ||
            material.format === 'video' ||
            material.format === 'image'
          ) {
            createdObjectUrl = URL.createObjectURL(blob);
            setResolvedMediaUrl(createdObjectUrl);
          }
        })
        .catch(() => {
          if (active) setFetchFailed(true);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      setLoading(false);
    }

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
      if (audioRef.current) audioRef.current.pause();
      if (videoRef.current) videoRef.current.pause();
    };
  }, [material?.id, material?.file_url, isLocked]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
    if (videoRef.current) videoRef.current.playbackRate = playbackRate;
  }, [playbackRate, material?.id]);

  if (!material) return null;

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!material.fileKey) return;
    if (keyInput.trim() === material.fileKey.trim()) {
      setKeyError('');
      onUnlockMaterial(String(material.id));
    } else {
      setKeyError('Mã Key mở khóa tài liệu chưa chính xác.');
    }
  };

  const seekMedia = (deltaSeconds: number) => {
    const el = audioRef.current ?? videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.duration || 0, el.currentTime + deltaSeconds));
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSource(true);
      setTimeout(() => setCopiedSource(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#1A1A1A]/60 backdrop-blur-[2px]"
    >
      <div
        className={`bg-white border border-[#F2C6C6] shadow-2xl flex flex-col overflow-hidden transition-all ${
          isFullscreen
            ? 'w-full h-full rounded-[12px]'
            : 'w-full max-w-5xl h-[86vh] rounded-[20px]'
        }`}
      >
        {/* Top Bar */}
        <div className="px-5 py-3.5 bg-[#FCE4E4] border-b-[3px] border-[#6B1D26] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-white text-[#C93B4B] border border-[#F28482] shrink-0">
              {material.code}
            </span>
            <div className="min-w-0">
              <h2
                id="preview-modal-title"
                className="font-display text-sm sm:text-base font-bold text-[#1A1A1A] truncate"
              >
                {material.title}
              </h2>
              <p className="text-xs text-[#6E3B41] truncate">
                {material.folder} · {getExtensionLabel(material.extension)} ·{' '}
                {material.accessCategory}
                {material.fileKey
                  ? isLocked
                    ? ' · Đang khóa bằng Key'
                    : ' · Đã mở khóa'
                  : ''}{' '}
                · {formatDateVi(material.created_at)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onOpenFileKeyModal(material)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#F28482] hover:bg-[#FFF7F7] text-[#6B1D26] font-semibold text-xs cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Đặt Key</span>
              </button>
            )}

            {!isLocked && material.format !== 'link' && (
              canDownload ? (
                <button
                  type="button"
                  onClick={() => onDownload(material)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#F28482] hover:bg-[#C93B4B] hover:border-[#C93B4B] text-[#6B1D26] hover:text-white font-semibold text-xs cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Tải file gốc</span>
                </button>
              ) : (
                <span
                  title="Chưa được giáo viên cấp phép tải xuống"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/75 border border-[#F2C6C6] text-[#6E3B41] font-semibold text-xs whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Khóa tải xuống</span>
                </span>
              )
            )}

            {!isLocked && material.format === 'link' && (
              <a
                href={material.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-[#F28482] hover:bg-[#FFF7F7] text-[#6B1D26] font-semibold text-xs whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Mở trang gốc</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              aria-label={isFullscreen ? 'Thu nhỏ khung xem trước' : 'Phóng to toàn màn hình'}
              className="p-2 rounded-full text-[#6B1D26] hover:bg-white/70 transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem trước"
              className="p-2 rounded-full text-[#6B1D26] hover:bg-white/70 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Preview Stage */}
        <div
          onContextMenu={(e) => {
            if (!canDownload) e.preventDefault();
          }}
          className="flex-1 overflow-auto bg-[#FFF7F7] flex flex-col"
        >
          {isLocked ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <form
                onSubmit={handleUnlockSubmit}
                className="w-full max-w-md bg-white rounded-[20px] border border-[#F2D2D2] shadow-soft-red p-7 space-y-5"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-[#FCE4E4] text-[#C93B4B] flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[#1A1A1A]">
                      Tài liệu được khóa bằng Key
                    </h3>
                    <p className="text-xs text-[#6E3B41] mt-0.5">
                      Nhập mã Key riêng của tệp{' '}
                      <span className="font-mono font-bold">{material.code}</span> để mở xem
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#1A1A1A] mb-1.5">
                    Mã Key mở khóa tài liệu {material.code}
                  </label>
                  <div className="relative">
                    <input
                      type={showKeyInput ? 'text' : 'password'}
                      value={keyInput}
                      onChange={(e) => {
                        setKeyInput(e.target.value);
                        if (keyError) setKeyError('');
                      }}
                      placeholder="Nhập mã Key do giáo viên cấp..."
                      autoFocus
                      className="w-full rounded-[14px] border border-[#F28482] bg-[#FFF7F7] focus:bg-white px-4 py-2.5 pr-10 text-sm font-mono text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#C93B4B]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKeyInput((v) => !v)}
                      aria-label="Hiện hoặc ẩn mã Key"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E3B41] hover:text-[#C93B4B] cursor-pointer"
                    >
                      {showKeyInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {keyError && (
                    <p role="alert" className="mt-2 text-xs font-semibold text-[#B81D24]">
                      {keyError}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  <span>Mở khóa &amp; Xem tài liệu</span>
                </button>

                {isAdmin && (
                  <div className="pt-3 border-t border-[#FCE4E4] flex items-center justify-between text-xs">
                    <span className="text-[#6E3B41]">Giáo viên quên hoặc cần đổi mã key?</span>
                    <button
                      type="button"
                      onClick={() => onOpenFileKeyModal(material)}
                      className="font-semibold text-[#C93B4B] hover:underline cursor-pointer"
                    >
                      Mở hộp thoại Đặt Key
                    </button>
                  </div>
                )}
              </form>
            </div>
          ) : loading ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#6E3B41]">
              Đang tải nội dung tài liệu...
            </div>
          ) : material.format === 'html' ? (
            htmlContent ? (
              <iframe
                srcDoc={htmlContent}
                title={material.title}
                sandbox="allow-scripts allow-forms allow-modals"
                className="w-full h-full flex-1 bg-white border-0"
              />
            ) : (
              <iframe
                src={material.file_url}
                title={material.title}
                sandbox="allow-scripts allow-forms allow-modals"
                className="w-full h-full flex-1 bg-white border-0"
              />
            )
          ) : material.format === 'pdf' ? (
            pdfBlob && !fetchFailed ? (
              <PdfCanvasViewer
                blob={pdfBlob}
                title={material.title}
                downloadsLocked={!canDownload}
              />
            ) : (
              <iframe
                src={
                  canDownload
                    ? material.file_url
                    : `${material.file_url}#toolbar=0&navpanes=0`
                }
                title={material.title}
                className="w-full h-full flex-1 bg-white border-0"
              />
            )
          ) : material.format === 'image' ? (
            <div className="flex-1 flex items-center justify-center p-6 select-none">
              <img
                src={resolvedMediaUrl || material.file_url}
                alt={material.title}
                referrerPolicy="no-referrer"
                draggable={canDownload}
                className="max-w-full max-h-full rounded-[16px] border border-[#F2D2D2] shadow-soft-red bg-white object-contain"
              />
            </div>
          ) : material.format === 'audio' ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <div className="w-full max-w-xl bg-white rounded-[20px] border border-[#F2D2D2] shadow-soft-red p-7 space-y-6">
                {material.thumbnailUrl && !previewThumbFailed && (
                  <div className="rounded-2xl overflow-hidden border border-[#F2C6C6] bg-[#FFF7F7] aspect-[16/9]">
                    <img
                      src={material.thumbnailUrl}
                      alt={`Ảnh minh họa ${material.title}`}
                      referrerPolicy="no-referrer"
                      onError={() => setPreviewThumbFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#FCE4E4] text-[#C93B4B] flex items-center justify-center shrink-0">
                    <FormatIcon
                      format="audio"
                      extension={material.extension}
                      className="w-7 h-7"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#C93B4B]">
                      {material.code} · {material.folder}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#1A1A1A] truncate">
                      {material.title}
                    </h3>
                    <p className="text-xs text-[#6E3B41] mt-0.5 truncate">{material.file_name}</p>
                  </div>
                </div>

                <audio
                  ref={audioRef}
                  controls
                  controlsList={canDownload ? undefined : 'nodownload'}
                  src={resolvedMediaUrl || material.file_url}
                  className="w-full"
                />

                <div className="pt-4 border-t border-[#FCE4E4] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5" role="group" aria-label="Tốc độ phát Audio">
                    <span className="text-xs font-semibold text-[#6E3B41] mr-1">Tốc độ:</span>
                    {PLAYBACK_RATES.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => setPlaybackRate(rate)}
                        aria-pressed={playbackRate === rate}
                        className={`px-3 py-1.5 rounded-full font-mono text-xs font-semibold transition-colors cursor-pointer ${
                          playbackRate === rate
                            ? 'bg-[#C93B4B] text-white'
                            : 'bg-[#FFF7F7] text-[#6B1D26] border border-[#F2C6C6] hover:border-[#F28482]'
                        }`}
                      >
                        {rate.toFixed(2).replace(/0$/, '')}x
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => seekMedia(-5)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] hover:border-[#F28482] text-xs font-semibold text-[#6B1D26] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>-5s</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => seekMedia(5)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] hover:border-[#F28482] text-xs font-semibold text-[#6B1D26] cursor-pointer"
                    >
                      <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>+5s</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : material.format === 'video' ? (
            <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 gap-4">
              <video
                ref={videoRef}
                controls
                controlsList={canDownload ? undefined : 'nodownload'}
                src={resolvedMediaUrl || material.file_url}
                className="w-full max-w-4xl max-h-[64vh] rounded-[16px] bg-black shadow-lg"
              />
              <div className="flex flex-wrap items-center justify-center gap-2 bg-white px-4 py-2.5 rounded-full border border-[#F2D2D2]">
                <span className="text-xs font-semibold text-[#6E3B41] mr-1">Tốc độ phát:</span>
                {PLAYBACK_RATES.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setPlaybackRate(rate)}
                    aria-pressed={playbackRate === rate}
                    className={`px-3 py-1 rounded-full font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      playbackRate === rate
                        ? 'bg-[#C93B4B] text-white'
                        : 'bg-[#FFF7F7] text-[#6B1D26] border border-[#F2C6C6]'
                    }`}
                  >
                    {rate.toFixed(2).replace(/0$/, '')}x
                  </button>
                ))}
              </div>
            </div>
          ) : material.format === 'link' ? (
            <div className="flex-1 p-6 max-w-4xl w-full mx-auto space-y-4">
              <div className="bg-white rounded-[20px] border border-[#F2D2D2] shadow-soft-red p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-mono text-xs font-bold text-[#C93B4B]">
                    {material.code} · {material.folder}
                  </p>
                  <h3 className="font-display text-base font-bold text-[#1A1A1A] mt-0.5 truncate">
                    {material.title}
                  </h3>
                  <p className="text-xs font-mono text-[#6E3B41] mt-1 truncate">
                    {material.file_url}
                  </p>
                </div>
                <a
                  href={material.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs transition-colors shrink-0"
                >
                  <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  <span>Mở liên kết trong tab mới</span>
                </a>
              </div>

              <iframe
                src={material.file_url}
                title={material.title}
                className="w-full h-[55vh] rounded-[16px] border border-[#F2D2D2] bg-white"
              />
            </div>
          ) : (
            <div className="flex-1 p-6 max-w-4xl w-full mx-auto space-y-5">
              {material.thumbnailUrl && !previewThumbFailed && (
                <div className="bg-white rounded-[20px] border border-[#F2D2D2] p-3">
                  <img
                    src={material.thumbnailUrl}
                    alt={`Ảnh minh họa ${material.title}`}
                    referrerPolicy="no-referrer"
                    onError={() => setPreviewThumbFailed(true)}
                    className="w-full max-h-72 rounded-2xl object-contain bg-[#FFF7F7]"
                  />
                </div>
              )}

              <div className="bg-white rounded-[20px] border border-[#F2D2D2] shadow-soft-red p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-[#FCE4E4] text-[#6B1D26] flex items-center justify-center shrink-0">
                    <FormatIcon
                      format={material.format}
                      extension={material.extension}
                      className="w-6 h-6"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[#C93B4B]">
                      {material.code} · {material.folder} ·{' '}
                      {getExtensionLabel(material.extension)}
                    </p>
                    <h3 className="font-display text-base font-bold text-[#1A1A1A] mt-0.5 truncate">
                      {material.file_name || material.title}
                    </h3>
                    <p className="text-xs text-[#6E3B41] mt-0.5">
                      Đăng ngày {formatDateVi(material.created_at)}
                    </p>
                  </div>
                </div>
                {canDownload ? (
                  <button
                    type="button"
                    onClick={() => onDownload(material)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#C93B4B] hover:bg-[#B32E3D] text-white font-display font-semibold text-xs transition-colors cursor-pointer shrink-0"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Tải file gốc</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#FFF7F7] border border-[#F2C6C6] text-xs font-semibold text-[#6E3B41] shrink-0">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Chưa được GV cấp phép tải</span>
                  </span>
                )}
              </div>

              {textContent !== null ? (
                <div className="bg-white rounded-[20px] border border-[#F2D2D2] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FFF7F7] border-b border-[#FCE4E4] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#6B1D26]">
                      Nội dung nguồn ({material.file_name})
                    </span>
                    {canDownload && (
                      <button
                        type="button"
                        onClick={() => void handleCopyText(textContent)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#F2C6C6] text-xs font-semibold text-[#6B1D26] hover:bg-[#FCE4E4] cursor-pointer"
                      >
                        {copiedSource ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedSource ? 'Đã sao chép' : 'Sao chép mã'}</span>
                      </button>
                    )}
                  </div>
                  <pre className="p-4 text-xs font-mono text-[#1A1A1A] overflow-x-auto leading-relaxed whitespace-pre-wrap select-none">
                    {textContent}
                  </pre>
                </div>
              ) : (
                <div className="bg-white rounded-[20px] border border-[#F2D2D2] p-6 text-sm text-[#6E3B41]">
                  Định dạng{' '}
                  <strong className="font-mono text-[#1A1A1A]">
                    {getExtensionLabel(material.extension)}
                  </strong>{' '}
                  không hỗ trợ hiển thị trực tiếp trên trình duyệt.{' '}
                  {canDownload
                    ? 'Hãy nhấn nút Tải file gốc để mở bằng ứng dụng tương ứng.'
                    : 'Chức năng tải tệp về máy chỉ hoạt động khi được giáo viên cấp phép.'}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
