import React from 'react';
import { Camera, Film, Loader2, Play, Upload } from 'lucide-react';
import { TEXT_COPY } from '../data/presets';
import type { Lang } from '../types/editor';

interface WelcomeStageProps {
  lang: Lang;
  isGeneratingDemo: boolean;
  onImportFiles: (files: FileList | File[]) => void;
  onOpenCamera: () => void;
  onLaunchDemo: () => void;
}

export const WelcomeStage: React.FC<WelcomeStageProps> = ({
  lang,
  isGeneratingDemo,
  onImportFiles,
  onOpenCamera,
  onLaunchDemo,
}) => {
  const t = TEXT_COPY[lang];

  return (
    <div className="w-full h-full flex items-center justify-center p-6">
      <div className="w-full max-w-xl rounded-2xl bg-[#131319] border border-white/[0.08] p-7 sm:p-10 text-center space-y-6">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#ff3b6b] flex items-center justify-center shadow-lg shadow-[#ff3b6b]/25">
          <Film className="w-7 h-7 text-white" />
        </div>

        <div className="space-y-2.5">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
            {t.dropHeadline}
          </h2>
          <p className="text-sm text-[#a1a1b0] max-w-md mx-auto leading-relaxed">
            {t.dropSub}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
          <label className="min-h-[48px] px-6 py-3 rounded-xl bg-[#ff3b6b] hover:bg-[#ff527d] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]">
            <Upload className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{t.newProject}</span>
            <input
              type="file"
              accept="video/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) onImportFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            onClick={onLaunchDemo}
            disabled={isGeneratingDemo}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-white text-[#0b0b0f] hover:bg-white/90 disabled:opacity-60 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
          >
            {isGeneratingDemo ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <Play className="w-4 h-4 fill-current shrink-0" />
            )}
            <span className="whitespace-nowrap">
              {isGeneratingDemo
                ? lang === 'bn'
                  ? 'ডেমো ক্লিপ তৈরি হচ্ছে…'
                  : 'Building Demo Reel…'
                : t.demoProject}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCamera}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#1c1c24] hover:bg-[#262632] border border-white/[0.08] text-white font-medium text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
          >
            <Camera className="w-4 h-4 text-[#ff3b6b] shrink-0" />
            <span className="whitespace-nowrap">{t.camera}</span>
          </button>
        </div>

        <div className="pt-2 text-xs text-[#6c6c7c] flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>{lang === 'bn' ? '২৬টি ফিল্ম ফিল্টার' : '26 WebGL Film Stocks'}</span>
          <span aria-hidden="true">·</span>
          <span>{lang === 'bn' ? '২০টি GPU ইফেক্ট' : '20 GPU Shaders'}</span>
          <span aria-hidden="true">·</span>
          <span>{lang === 'bn' ? 'বিট সিঙ্ক অটো এডিট' : 'Beat-Sync Auto-Edit'}</span>
          <span aria-hidden="true">·</span>
          <span>{lang === 'bn' ? 'HD এক্সপোর্ট' : '1080p HD Export'}</span>
        </div>
      </div>
    </div>
  );
};
