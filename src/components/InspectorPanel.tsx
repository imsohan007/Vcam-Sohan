import React, { useState } from 'react';
import {
  Bookmark,
  Camera,
  Check,
  Mic,
  Music,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ASPECT_RATIOS,
  COLOR_SWATCHES,
  EFFECTS_LIST,
  FILTER_PRESETS,
  QUICK_STYLES,
  STICKER_PALETTE,
  TEMPLATES,
  TEXT_COPY,
} from '../data/presets';
import type {
  Adjustments,
  AudioTrackState,
  BackgroundMode,
  EffectKey,
  Lang,
  ProSettings,
  QuickStyleDef,
  SavedLook,
  StickerItem,
  TabId,
  TemplateDef,
  TextOverlayConfig,
  TextStyleType,
  TransitionType,
} from '../types/editor';

interface InspectorPanelProps {
  lang: Lang;
  activeTab: TabId;
  hasClips: boolean;
  currentFilter: number;
  filterThumbs: string[];
  activeEffects: Set<EffectKey>;
  adjustments: Adjustments;
  textConfig: TextOverlayConfig;
  stickers: StickerItem[];
  audioState: AudioTrackState;
  proSettings: ProSettings;
  savedLooks: SavedLook[];
  isRecordingVoice: boolean;
  onSelectFilter: (idx: number) => void;
  onToggleEffect: (key: EffectKey) => void;
  onClearEffects: () => void;
  onChangeAdjustment: (key: keyof Adjustments, val: number) => void;
  onResetAdjustments: () => void;
  onAutoEnhance: () => void;
  onApplyTemplate: (tpl: TemplateDef) => void;
  onAutoTemplate: () => void;
  onApplyQuickStyle: (style: QuickStyleDef) => void;
  onSaveLook: () => void;
  onApplySavedLook: (look: SavedLook) => void;
  onDeleteSavedLook: (id: string) => void;
  onChangeText: (patch: Partial<TextOverlayConfig>) => void;
  onAddSticker: (emoji: string) => void;
  onClearStickers: () => void;
  onImportMusic: (file: File) => void;
  onGenerateDemoBeat: () => void;
  onClearMusic: () => void;
  onToggleVoiceRec: () => void;
  onChangeAudioVol: (key: 'musicVolume' | 'videoVolume' | 'voiceVolume', val: number) => void;
  onBeatSync: () => void;
  onChangePro: (patch: Partial<ProSettings>) => void;
  onOpenCamera: () => void;
  onSnapshot: () => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  lang,
  activeTab,
  hasClips,
  currentFilter,
  filterThumbs,
  activeEffects,
  adjustments,
  textConfig,
  stickers,
  audioState,
  proSettings,
  savedLooks,
  isRecordingVoice,
  onSelectFilter,
  onToggleEffect,
  onClearEffects,
  onChangeAdjustment,
  onResetAdjustments,
  onAutoEnhance,
  onApplyTemplate,
  onAutoTemplate,
  onApplyQuickStyle,
  onSaveLook,
  onApplySavedLook,
  onDeleteSavedLook,
  onChangeText,
  onAddSticker,
  onClearStickers,
  onImportMusic,
  onGenerateDemoBeat,
  onClearMusic,
  onToggleVoiceRec,
  onChangeAudioVol,
  onBeatSync,
  onChangePro,
  onOpenCamera,
  onSnapshot,
}) => {
  const t = TEXT_COPY[lang];
  const [filterCat, setFilterCat] = useState<'all' | 'vintage' | 'cinema' | 'vivid' | 'mono'>('all');
  const [effectCat, setEffectCat] = useState<'all' | 'retro' | 'glitch' | 'lens' | 'frame'>('all');

  const visibleFilters =
    filterCat === 'all' ? FILTER_PRESETS : FILTER_PRESETS.filter((f) => f.category === filterCat);

  const visibleEffects =
    effectCat === 'all' ? EFFECTS_LIST : EFFECTS_LIST.filter((e) => e.category === effectCat);

  const sliderConfigs: Array<{ key: keyof Adjustments; labelBn: string; labelEn: string; neutral?: number }> = [
    { key: 'strength', labelBn: 'ফিল্টারের জোর', labelEn: 'Filter Intensity' },
    { key: 'light', labelBn: 'আলো (Exposure)', labelEn: 'Exposure', neutral: 50 },
    { key: 'contrast', labelBn: 'কনট্রাস্ট', labelEn: 'Contrast', neutral: 50 },
    { key: 'saturation', labelBn: 'রঙের গভীরতা', labelEn: 'Saturation', neutral: 50 },
    { key: 'warmth', labelBn: 'উষ্ণতা (Warmth)', labelEn: 'Warmth', neutral: 50 },
    { key: 'grain', labelBn: 'ফিল্ম দানা (Grain)', labelEn: 'Film Grain' },
    { key: 'vignette', labelBn: 'কোণার ছায়া', labelEn: 'Vignette' },
    { key: 'scratch', labelBn: 'রিলের আঁচড়', labelEn: 'Film Scratches' },
    { key: 'leak', labelBn: 'আলোর ছটা', labelEn: 'Light Leak' },
  ];

  return (
    <div className="h-full overflow-y-auto studio-scroll p-4 space-y-5">
      {/* TEMPLATES TAB */}
      {activeTab === 'templates' && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={onAutoTemplate}
            disabled={!hasClips}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#ff3b6b] hover:bg-[#ff527d] disabled:opacity-40 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
          >
            <Wand2 className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{t.autoTemplate}</span>
          </button>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onApplyTemplate(tpl)}
                className="group relative h-24 rounded-xl overflow-hidden text-left p-3 flex flex-col justify-between transition-transform active:scale-[0.97] border border-white/10 hover:border-white/30 cursor-pointer"
                style={{
                  background: `linear-gradient(135deg, ${tpl.gradient[0]}, ${tpl.gradient[1]})`,
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <span className="relative z-10 text-[11px] font-medium text-white/85 font-mono-num">
                  {lang === 'bn' ? tpl.badgeBn : tpl.badgeEn}
                </span>
                <div className="relative z-10">
                  <div className="text-sm font-semibold text-white leading-tight">
                    {lang === 'bn' ? tpl.nameBn : tpl.nameEn}
                  </div>
                  <div className="text-[11px] text-white/75 truncate">
                    {lang === 'bn'
                      ? FILTER_PRESETS[tpl.filterIndex].nameBn
                      : FILTER_PRESETS[tpl.filterIndex].nameEn}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* FILTERS TAB */}
      {activeTab === 'filters' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onAutoEnhance}
              disabled={!hasClips}
              className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#ff3b6b] hover:bg-[#ff527d] disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-transform active:scale-[0.98] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{t.autoEnhance}</span>
            </button>
          </div>

          {/* Quick 1-tap styles */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#a1a1b0]">
              {lang === 'bn' ? 'এক ট্যাপে স্টাইল' : 'One-Tap Looks'}
            </div>
            <div className="flex gap-1.5 overflow-x-auto studio-scroll pb-1">
              {QUICK_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onApplyQuickStyle(st)}
                  className="shrink-0 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#1c1c24] hover:bg-[#272733] border border-white/[0.08] text-xs font-medium text-[#f4f4f6] whitespace-nowrap transition-colors cursor-pointer"
                >
                  {lang === 'bn' ? st.nameBn : st.nameEn}
                </button>
              ))}
            </div>
          </div>

          {/* Filter category segmented control */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1c1c24] overflow-x-auto">
            {(
              [
                ['all', t.allFilters],
                ['vintage', t.vintage],
                ['cinema', t.cinema],
                ['vivid', t.vivid],
                ['mono', t.mono],
              ] as const
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`flex-1 min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  filterCat === cat
                    ? 'bg-white text-[#0b0b0f]'
                    : 'text-[#a1a1b0] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Filter thumbnail grid */}
          <div className="grid grid-cols-3 gap-2">
            {visibleFilters.map((preset) => {
              const isSelected = currentFilter === preset.id;
              const thumb = filterThumbs[preset.id];
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectFilter(preset.id)}
                  className={`relative h-[78px] rounded-xl overflow-hidden text-left p-2 flex items-end transition-transform active:scale-[0.96] cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-[#ff3b6b] ring-offset-2 ring-offset-[#131319]'
                      : 'border border-white/10 hover:border-white/25'
                  }`}
                  style={{
                    backgroundColor: '#1c1c24',
                    backgroundImage: thumb
                      ? `url(${thumb})`
                      : `linear-gradient(135deg, rgb(${Math.min(255, Math.round(preset.r * 90))}, ${Math.min(255, Math.round(preset.g * 82))}, ${Math.min(255, Math.round(preset.b * 88))}), #14141b)`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#ff3b6b] flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />
                    </span>
                  )}
                  <span className="relative z-10 text-[11px] font-medium text-white leading-tight line-clamp-2">
                    {lang === 'bn' ? preset.nameBn : preset.nameEn}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* EFFECTS TAB */}
      {activeTab === 'effects' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#a1a1b0] font-mono-num">
              {activeEffects.size} {lang === 'bn' ? 'টি সক্রিয়' : 'active'}
            </span>
            {activeEffects.size > 0 && (
              <button
                type="button"
                onClick={onClearEffects}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1c1c24] hover:bg-[#272733] text-xs text-[#f4f4f6] flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{lang === 'bn' ? 'সব বন্ধ' : 'Clear All'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#1c1c24]">
            {(
              [
                ['all', lang === 'bn' ? 'সব' : 'All'],
                ['retro', lang === 'bn' ? 'রেট্রো' : 'Retro'],
                ['glitch', lang === 'bn' ? 'গ্লিচ' : 'Glitch'],
                ['lens', lang === 'bn' ? 'লেন্স' : 'Lens'],
                ['frame', lang === 'bn' ? 'ফ্রেম' : 'Frame'],
              ] as const
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setEffectCat(cat)}
                className={`flex-1 min-h-[32px] px-2 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  effectCat === cat
                    ? 'bg-white text-[#0b0b0f]'
                    : 'text-[#a1a1b0] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
            {visibleEffects.map((ef) => {
              const on = activeEffects.has(ef.key);
              return (
                <button
                  key={ef.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggleEffect(ef.key)}
                  className={`relative min-h-[54px] px-3 py-2.5 rounded-xl text-left overflow-hidden flex items-center justify-between gap-2 transition-all active:scale-[0.97] cursor-pointer ${
                    on
                      ? 'ring-2 ring-[#ff3b6b] bg-[#251822]'
                      : 'bg-[#1c1c24] hover:bg-[#242430] border border-white/[0.06]'
                  }`}
                >
                  <div className={`w-2.5 h-8 rounded-full bg-gradient-to-b ${ef.swatch} shrink-0`} />
                  <span className="flex-1 text-xs font-medium text-[#f4f4f6] leading-tight">
                    {lang === 'bn' ? ef.nameBn : ef.nameEn}
                  </span>
                  {on && <Check className="w-3.5 h-3.5 text-[#ff3b6b] shrink-0" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ADJUST TAB */}
      {activeTab === 'adjust' && (
        <div className="space-y-4">
          {/* Before / After Wipe */}
          <div className="p-3 rounded-xl bg-[#1c1c24] border border-white/[0.06] space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#f4f4f6]">{t.wipeCompare}</span>
              <span className="font-mono-num text-[#a1a1b0]">{adjustments.wipe}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={adjustments.wipe}
              onChange={(e) => onChangeAdjustment('wipe', Number(e.target.value))}
              className="studio-slider"
              aria-label={t.wipeCompare}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSaveLook}
              className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#1c1c24] hover:bg-[#262632] border border-white/[0.08] text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#ff3b6b]" />
              <span className="whitespace-nowrap">{t.saveLook}</span>
            </button>
            <button
              type="button"
              onClick={onResetAdjustments}
              className="min-h-[40px] px-3 py-2 rounded-xl bg-[#1c1c24] hover:bg-[#262632] border border-white/[0.08] text-xs font-medium text-[#a1a1b0] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">{t.resetAdjust}</span>
            </button>
          </div>

          {/* Saved custom looks */}
          {savedLooks.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#a1a1b0]">{t.applyLook}</div>
              <div className="space-y-1.5">
                {savedLooks.map((look) => (
                  <div
                    key={look.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1c1c24] border border-white/[0.06]"
                  >
                    <button
                      type="button"
                      onClick={() => onApplySavedLook(look)}
                      className="flex-1 text-left text-xs font-medium text-white hover:text-[#ff3b6b] truncate cursor-pointer"
                    >
                      {look.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedLook(look.id)}
                      className="p-1.5 text-[#6c6c7c] hover:text-rose-400 cursor-pointer"
                      aria-label="Delete saved look"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grading Sliders */}
          <div className="space-y-3 pt-1">
            {sliderConfigs.map((item) => {
              const val = adjustments[item.key];
              const display = item.neutral != null ? `${val - item.neutral > 0 ? '+' : ''}${val - item.neutral}` : `${val}%`;
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#d4d4dc] font-medium">
                      {lang === 'bn' ? item.labelBn : item.labelEn}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeAdjustment(item.key, item.neutral != null ? item.neutral : item.key === 'strength' ? 100 : 0)
                      }
                      title={lang === 'bn' ? 'রিসেট করতে ক্লিক করুন' : 'Click to reset'}
                      className="font-mono-num text-[11px] text-[#a1a1b0] hover:text-white cursor-pointer"
                    >
                      {display}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={val}
                    onChange={(e) => onChangeAdjustment(item.key, Number(e.target.value))}
                    className="studio-slider"
                    aria-label={lang === 'bn' ? item.labelBn : item.labelEn}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TEXT & STICKERS TAB */}
      {activeTab === 'text' && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#a1a1b0]" htmlFor="intro-title-input">
              {t.introTitle}
            </label>
            <input
              id="intro-title-input"
              type="text"
              value={textConfig.introTitle}
              onChange={(e) => onChangeText({ introTitle: e.target.value })}
              placeholder={t.introPlaceholder}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#1c1c24] border border-white/[0.08] focus:border-[#ff3b6b] focus:outline-none text-sm text-white placeholder:text-[#6c6c7c]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#a1a1b0]" htmlFor="caption-input">
              {t.captionLabel}
            </label>
            <input
              id="caption-input"
              type="text"
              value={textConfig.caption}
              onChange={(e) => onChangeText({ caption: e.target.value })}
              placeholder={t.captionPlaceholder}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#1c1c24] border border-white/[0.08] focus:border-[#ff3b6b] focus:outline-none text-sm text-white placeholder:text-[#6c6c7c]"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#a1a1b0]">{t.textStyle}</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['plain', lang === 'bn' ? 'সাধারণ' : 'Clean'],
                  ['retro', lang === 'bn' ? 'রেট্রো' : 'Retro'],
                  ['neon', lang === 'bn' ? 'নিয়ন' : 'Neon'],
                  ['box', lang === 'bn' ? 'বক্স' : 'Boxed'],
                  ['type', lang === 'bn' ? 'টাইপ' : 'Typewriter'],
                  ['cinema', lang === 'bn' ? 'সিনেমা' : 'Cinema'],
                ] as [TextStyleType, string][]
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onChangeText({ style: st })}
                  className={`min-h-[38px] px-2 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    textConfig.style === st
                      ? 'bg-[#ff3b6b] text-white'
                      : 'bg-[#1c1c24] text-[#d4d4dc] hover:bg-[#262632]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#a1a1b0]">{t.textColor}</span>
              <input
                type="color"
                value={textConfig.color}
                onChange={(e) => onChangeText({ color: e.target.value })}
                className="w-7 h-7 rounded-lg bg-transparent border-0 cursor-pointer"
                aria-label={t.textColor}
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onChangeText({ color: hex })}
                  className={`w-7 h-7 rounded-full border transition-transform active:scale-90 cursor-pointer ${
                    textConfig.color.toLowerCase() === hex.toLowerCase()
                      ? 'ring-2 ring-[#ff3b6b] ring-offset-2 ring-offset-[#131319] border-white'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: hex }}
                  aria-label={`Color ${hex}`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#a1a1b0]">{t.textSize}</span>
              <span className="font-mono-num text-[#a1a1b0]">{textConfig.size}</span>
            </div>
            <input
              type="range"
              min={40}
              max={140}
              value={textConfig.size}
              onChange={(e) => onChangeText({ size: Number(e.target.value) })}
              className="studio-slider"
              aria-label={t.textSize}
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-white/[0.08]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#a1a1b0]">{t.stickers}</span>
              {stickers.length > 0 && (
                <button
                  type="button"
                  onClick={onClearStickers}
                  className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  {t.clearStickers}
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {STICKER_PALETTE.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onAddSticker(emoji)}
                  className="min-h-[44px] rounded-xl bg-[#1c1c24] hover:bg-[#282834] text-xl flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AUDIO TAB */}
      {activeTab === 'audio' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <label className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#ff3b6b] hover:bg-[#ff527d] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]">
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{t.addMusic}</span>
              <input
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportMusic(file);
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="button"
              onClick={onGenerateDemoBeat}
              className="min-h-[44px] px-3 py-2.5 rounded-xl bg-[#1c1c24] hover:bg-[#262632] border border-white/[0.08] text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Music className="w-3.5 h-3.5 text-[#ffb020] shrink-0" />
              <span className="whitespace-nowrap">{t.demoBeat}</span>
            </button>
          </div>

          {/* Loaded music info + waveform */}
          <div className="p-3 rounded-xl bg-[#1c1c24] border border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-medium text-white truncate">
                  {audioState.musicName || t.noMusic}
                </div>
                {audioState.beatTimes.length > 1 && (
                  <div className="text-[11px] text-[#a1a1b0] font-mono-num">
                    {audioState.beatTimes.length} {lang === 'bn' ? 'টি বিট চিহ্নিত' : 'beats detected'}
                  </div>
                )}
              </div>
              {audioState.musicFile && (
                <button
                  type="button"
                  onClick={onClearMusic}
                  className="p-1.5 text-[#6c6c7c] hover:text-rose-400 cursor-pointer"
                  aria-label="Remove music"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {audioState.waveform.length > 0 && (
              <div className="h-10 flex items-end gap-[2px] pt-1">
                {audioState.waveform.slice(0, 64).map((amp, idx) => (
                  <div
                    key={idx}
                    className="flex-1 rounded-full bg-[#ff3b6b]/75"
                    style={{ height: `${Math.max(12, Math.round(amp * 100))}%` }}
                  />
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onBeatSync}
              disabled={!hasClips || !audioState.musicFile}
              className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-white text-[#0b0b0f] hover:bg-white/90 disabled:opacity-35 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'গানের বিটে অটো কাট (Beat Sync)' : 'Auto-Cut Clips to Beats'}</span>
            </button>
          </div>

          {/* Voiceover Recorder */}
          <button
            type="button"
            onClick={onToggleVoiceRec}
            disabled={!hasClips}
            className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer ${
              isRecordingVoice
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-[#1c1c24] hover:bg-[#262632] border border-white/[0.08] text-white'
            }`}
          >
            {isRecordingVoice ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{t.stopVoice}</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4 text-[#ff3b6b]" />
                <span>{t.recordVoice}</span>
              </>
            )}
          </button>

          {/* Mixer Sliders */}
          <div className="space-y-3 pt-1">
            {(
              [
                ['videoVolume', t.videoVol],
                ['musicVolume', t.musicVol],
                ['voiceVolume', t.voiceVol],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#d4d4dc] font-medium">{label}</span>
                  <span className="font-mono-num text-[#a1a1b0]">{audioState[key]}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={audioState[key]}
                  onChange={(e) => onChangeAudioVol(key, Number(e.target.value))}
                  className="studio-slider"
                  aria-label={label}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PRO / CANVAS TAB */}
      {activeTab === 'pro' && (
        <div className="space-y-5">
          {/* Aspect Ratio */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#a1a1b0]">{t.canvasRatio}</div>
            <div className="grid grid-cols-3 gap-1.5">
              {ASPECT_RATIOS.map((ar) => {
                const active = Math.abs(proSettings.ratio - ar.value) < 0.001;
                return (
                  <button
                    key={ar.value}
                    type="button"
                    onClick={() => onChangePro({ ratio: ar.value })}
                    className={`min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#ff3b6b] text-white'
                        : 'bg-[#1c1c24] text-[#d4d4dc] hover:bg-[#262632]'
                    }`}
                  >
                    {lang === 'bn' ? ar.labelBn : ar.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Background Fill */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#a1a1b0]">{t.bgStyle}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['fill', lang === 'bn' ? 'ভরে কাটুন' : 'Crop Fill'],
                  ['blur', lang === 'bn' ? 'ঝাপসা ব্যাকগ্রাউন্ড' : 'Blur Backdrop'],
                  ['#000', lang === 'bn' ? 'কালো ফ্রেম' : 'Solid Black'],
                  ['#fff', lang === 'bn' ? 'পোলারয়েড সাদা' : 'Polaroid White'],
                ] as [BackgroundMode, string][]
              ).map(([bg, label]) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => onChangePro({ bg })}
                  className={`min-h-[38px] px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    proSettings.bg === bg
                      ? 'bg-white text-[#0b0b0f]'
                      : 'bg-[#1c1c24] text-[#d4d4dc] hover:bg-[#262632]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Transitions */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#a1a1b0]">{t.transition}</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['0,0,0', lang === 'bn' ? 'কালো ফেড' : 'Black Fade'],
                  ['255,255,255', lang === 'bn' ? 'সাদা ফ্ল্যাশ' : 'White Flash'],
                  ['', lang === 'bn' ? 'নেই' : 'Cut Only'],
                ] as [TransitionType, string][]
              ).map(([tr, label]) => (
                <button
                  key={tr || 'none'}
                  type="button"
                  onClick={() => onChangePro({ transition: tr })}
                  className={`min-h-[38px] px-2 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    proSettings.transition === tr
                      ? 'bg-white text-[#0b0b0f]'
                      : 'bg-[#1c1c24] text-[#d4d4dc] hover:bg-[#262632]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* REC Camcorder HUD toggle */}
          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#1c1c24] border border-white/[0.06] cursor-pointer">
            <span className="text-xs font-medium text-white">{t.recStamp}</span>
            <input
              type="checkbox"
              checked={proSettings.recOverlay}
              onChange={(e) => onChangePro({ recOverlay: e.target.checked })}
              className="w-4 h-4 accent-[#ff3b6b] cursor-pointer"
            />
          </label>

          {/* Export Resolution */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#a1a1b0]">{t.quality}</div>
            <div className="grid grid-cols-3 gap-1.5">
              {([720, 1280, 1920] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangePro({ quality: q })}
                  className={`min-h-[38px] px-2 py-2 rounded-xl text-xs font-mono-num font-medium transition-colors cursor-pointer ${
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

          {/* Quick studio tools */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onOpenCamera}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1c1c24] hover:bg-[#262632] text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#ff3b6b]" />
              <span>{t.camera}</span>
            </button>
            <button
              type="button"
              onClick={onSnapshot}
              disabled={!hasClips}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-[#1c1c24] hover:bg-[#262632] disabled:opacity-40 text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{t.snapshot}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
