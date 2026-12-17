import React from 'react';
import { CheckCircle2, Download, Film, Share2, X } from 'lucide-react';
import { TEXT_COPY } from '../data/presets';
import type { Lang, ProSettings } from '../types/editor';

export interface ExportState {
  open: boolean;
  phase: 'config' | 'rendering' | 'done';
  progress: number; // 0..100
  statusText: string;
  resultUrl: string | null;
  resultFile: File | null;
}

interface ExportModalProps {
  lang: Lang;
  state: ExportState;
  proSettings: ProSettings;
  clipCount: number;
  totalDuration: number;
  onChangePro: (patch: Partial<ProSettings>) => void;
  onStartRender: () => void;
  onClose: () => void;
  onCancelRender: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  lang,
  state,
  proSettings,
  clipCount,
  totalDuration,
  onChangePro,
  onStartRender,
  onClose,
  onCancelRender,
}) => {
  if (!state.open) return null;

  const t = TEXT_COPY[lang];
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (state.progress / 100) * circumference;

  const canShare =
    Boolean(state.resultFile) &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [state.resultFile!] });

  const handleDownload = () => {
    if (!state.resultUrl || !state.resultFile) return;
    const a = document.createElement('a');
    a.href = state.resultUrl;
    a.download = state.resultFile.name;
    a.click();
  };

  const handleShare = () => {
    if (!state.resultFile) return;
    navigator.share?.({ files: [state.resultFile], title: t.brand }).catch(() => {});
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.exportTitle}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#131319] border border-white/12 p-6 space-y-5 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-[#ff3b6b]" />
            <h2 className="text-base font-semibold text-white">{t.exportTitle}</h2>
          </div>
          {state.phase !== 'rendering' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close export studio"
              className="p-1.5 rounded-lg text-[#a1a1b0] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Phase 1: Configure */}
        {state.phase === 'config' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs text-[#a1a1b0] pb-3 border-b border-white/[0.08]">
              <span>
                {clipCount} {lang === 'bn' ? 'টি ক্লিপ' : 'clips'} ·{' '}
                <span className="font-mono-num text-white">{totalDuration.toFixed(1)}s</span>
              </span>
              <span className="font-mono-num">
                {proSettings.quality === 720
                  ? '720p'
                  : proSettings.quality === 1280
                    ? 'HD 1280'
                    : 'Full HD 1920'}{' '}
                · {proSettings.fps}fps
              </span>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[#a1a1b0]">{t.quality}</div>
              <div className="grid grid-cols-3 gap-2">
                {([720, 1280, 1920] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onChangePro({ quality: q })}
                    className={`min-h-[42px] rounded-xl text-xs font-mono-num font-semibold cursor-pointer ${
                      proSettings.quality === q
                        ? 'bg-[#ff3b6b] text-white'
                        : 'bg-[#1c1c24] text-[#d4d4dc] hover:bg-[#262632]'
                    }`}
                  >
                    {q === 720 ? '720p' : q === 1280 ? 'HD' : 'Full HD'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-[#a1a1b0]">
                {lang === 'bn' ? 'ফ্রেম রেট (FPS)' : 'Frame Rate'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([30, 60] as const).map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => onChangePro({ fps })}
                    className={`min-h-[40px] rounded-xl text-xs font-mono-num font-semibold cursor-pointer ${
                      proSettings.fps === fps
                        ? 'bg-white text-[#0b0b0f]'
                        : 'bg-[#1c1c24] text-[#d4d4dc] hover:bg-[#262632]'
                    }`}
                  >
                    {fps} FPS
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={onStartRender}
              className="w-full min-h-[48px] rounded-xl bg-[#ff3b6b] hover:bg-[#ff527d] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t.startExport}</span>
            </button>
          </div>
        )}

        {/* Phase 2: Rendering */}
        {state.phase === 'rendering' && (
          <div className="py-4 flex flex-col items-center text-center space-y-5">
            <div className="relative w-40 h-40 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 148 148">
                <circle
                  cx="74"
                  cy="74"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="8"
                />
                <circle
                  cx="74"
                  cy="74"
                  r={radius}
                  fill="none"
                  stroke="#ff3b6b"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-150"
                />
              </svg>
              <span className="absolute text-3xl font-bold font-mono-num text-white">
                {state.progress}%
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-white">{state.statusText || t.exporting}</p>
              <p className="text-xs text-[#a1a1b0]">
                {lang === 'bn'
                  ? 'রিয়েল-টাইম WebGL ও অডিও মিক্সিং চলছে'
                  : 'Real-time WebGL shader & audio mastering in progress'}
              </p>
            </div>
            <button
              type="button"
              onClick={onCancelRender}
              className="min-h-[40px] px-5 rounded-xl bg-[#1c1c24] hover:bg-[#272734] text-xs font-medium text-[#d4d4dc] cursor-pointer"
            >
              {t.cancelExport}
            </button>
          </div>
        )}

        {/* Phase 3: Done */}
        {state.phase === 'done' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-400 text-sm font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.exportReady}</span>
            </div>

            {state.resultUrl && (
              <video
                src={state.resultUrl}
                controls
                playsInline
                className="w-full max-h-64 rounded-xl bg-black border border-white/10"
              />
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#ff3b6b] hover:bg-[#ff527d] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t.downloadAgain}</span>
              </button>
              {canShare && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[44px] px-4 rounded-xl bg-white text-[#0b0b0f] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>{t.shareVideo}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[40px] rounded-xl bg-[#1c1c24] hover:bg-[#262632] text-xs font-medium text-[#d4d4dc] cursor-pointer"
            >
              {t.backToEdit}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
