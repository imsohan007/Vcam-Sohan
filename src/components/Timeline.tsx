import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Copy,
  Gauge,
  Music,
  Plus,
  Redo2,
  Scissors,
  Trash2,
  Type,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TEXT_COPY } from '../data/presets';
import type {
  AudioTrackState,
  ClipItem,
  Lang,
  StickerItem,
  TabId,
  TextOverlayConfig,
} from '../types/editor';

interface TimelineProps {
  lang: Lang;
  clips: ClipItem[];
  activeClipIdx: number;
  currentTimeInClip: number;
  audioState: AudioTrackState;
  textConfig: TextOverlayConfig;
  stickers: StickerItem[];
  canUndo: boolean;
  canRedo: boolean;
  onSelectClip: (idx: number) => void;
  onScrubTimeline: (clipIdx: number, timeInClip: number) => void;
  onTrimClip: (idx: number, start: number, end: number) => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onMoveLeft: () => void;
  onMoveRight: () => void;
  onDelete: () => void;
  onChangeRate: (rate: number) => void;
  onBeatSync: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAddFiles: (files: FileList | File[]) => void;
  onOpenCamera: () => void;
  onJumpTab: (tab: TabId) => void;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function formatShortTime(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

export const Timeline: React.FC<TimelineProps> = ({
  lang,
  clips,
  activeClipIdx,
  currentTimeInClip,
  audioState,
  textConfig,
  stickers,
  canUndo,
  canRedo,
  onSelectClip,
  onScrubTimeline,
  onTrimClip,
  onSplit,
  onDuplicate,
  onMoveLeft,
  onMoveRight,
  onDelete,
  onChangeRate,
  onBeatSync,
  onUndo,
  onRedo,
  onAddFiles,
  onOpenCamera,
  onJumpTab,
}) => {
  const t = TEXT_COPY[lang];
  const [pxPerSec, setPxPerSec] = useState(52);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const trackAreaRef = useRef<HTMLDivElement>(null);

  const activeClip = clips[activeClipIdx];

  // Compute timeline layout positions for every clip
  const layout = useMemo(() => {
    let cursor = 0;
    const segments = clips.map((c) => {
      const effectiveDur = Math.max(0.4, (c.end - c.start) / (c.rate || 1));
      const seg = {
        clip: c,
        timelineStart: cursor,
        timelineEnd: cursor + effectiveDur,
        effectiveDur,
      };
      cursor += effectiveDur;
      return seg;
    });
    return { segments, totalDuration: Math.max(cursor, 0.1) };
  }, [clips]);

  // Global playhead time across the sequence
  const globalPlayheadSec = useMemo(() => {
    const seg = layout.segments[activeClipIdx];
    if (!seg || !activeClip) return 0;
    const localOffset = Math.max(0, currentTimeInClip - activeClip.start) / (activeClip.rate || 1);
    return Math.min(seg.timelineEnd, seg.timelineStart + localOffset);
  }, [layout.segments, activeClipIdx, activeClip, currentTimeInClip]);

  const totalWidthPx = Math.max(420, Math.ceil(layout.totalDuration * pxPerSec) + 120);

  const seekFromClientX = (clientX: number) => {
    const el = trackAreaRef.current;
    if (!el || !layout.segments.length) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, clientX - rect.left + el.scrollLeft - 12);
    const targetSec = Math.max(0, Math.min(layout.totalDuration, x / pxPerSec));

    for (let i = 0; i < layout.segments.length; i++) {
      const seg = layout.segments[i];
      if (targetSec <= seg.timelineEnd || i === layout.segments.length - 1) {
        const offsetSec = Math.max(0, targetSec - seg.timelineStart);
        const clipTime = Math.min(
          seg.clip.end,
          Math.max(seg.clip.start, seg.clip.start + offsetSec * (seg.clip.rate || 1))
        );
        onScrubTimeline(i, clipTime);
        break;
      }
    }
  };

  // Dragging amber trim handles directly on the active clip
  const startTrimDrag = (
    e: React.PointerEvent<HTMLDivElement>,
    clipIndex: number,
    edge: 'left' | 'right'
  ) => {
    e.stopPropagation();
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const clip = clips[clipIndex];
    if (!clip) return;

    const startX = e.clientX;
    const origStart = clip.start;
    const origEnd = clip.end;
    const rate = clip.rate || 1;

    const onMove = (ev: PointerEvent) => {
      const deltaSec = ((ev.clientX - startX) / pxPerSec) * rate;
      if (edge === 'left') {
        const nextStart = Math.max(0, Math.min(origEnd - 0.5, Number((origStart + deltaSec).toFixed(2))));
        onTrimClip(clipIndex, nextStart, origEnd);
      } else {
        const nextEnd = Math.min(clip.duration, Math.max(origStart + 0.5, Number((origEnd + deltaSec).toFixed(2))));
        onTrimClip(clipIndex, origStart, nextEnd);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Generate tick marks for the timecode ruler
  const tickStep = pxPerSec >= 75 ? 1 : pxPerSec >= 38 ? 2 : 5;
  const ticks: number[] = [];
  for (let s = 0; s <= Math.ceil(layout.totalDuration) + tickStep; s += tickStep) {
    ticks.push(s);
  }

  const hasOverlays = Boolean(textConfig.introTitle.trim() || textConfig.caption.trim() || stickers.length > 0);

  return (
    <div className="flex flex-col bg-[#111116] border-t border-white/[0.08] select-none">
      {/* Cut & Edit Toolbar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-white/[0.06] overflow-x-auto studio-scroll">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title={t.undo}
            className="min-h-[34px] min-w-[34px] px-2 rounded-lg text-[#d4d4dc] hover:bg-white/[0.07] disabled:opacity-30 flex items-center justify-center cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title={t.redo}
            className="min-h-[34px] min-w-[34px] px-2 rounded-lg text-[#d4d4dc] hover:bg-white/[0.07] disabled:opacity-30 flex items-center justify-center cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-white/10 mx-1" />

          <button
            type="button"
            onClick={onSplit}
            disabled={!activeClip}
            className="min-h-[34px] px-2.5 rounded-lg bg-[#1c1c24] hover:bg-[#272733] disabled:opacity-35 text-xs font-medium text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 text-[#ff3b6b]" />
            <span>{t.split}</span>
          </button>

          <button
            type="button"
            onClick={onDuplicate}
            disabled={!activeClip}
            className="min-h-[34px] px-2.5 rounded-lg hover:bg-white/[0.07] disabled:opacity-35 text-xs font-medium text-[#d4d4dc] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.copy}</span>
          </button>

          <button
            type="button"
            onClick={onMoveLeft}
            disabled={activeClipIdx <= 0}
            title={t.moveLeft}
            className="min-h-[34px] min-w-[34px] px-2 rounded-lg hover:bg-white/[0.07] disabled:opacity-30 text-[#d4d4dc] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onMoveRight}
            disabled={activeClipIdx >= clips.length - 1}
            title={t.moveRight}
            className="min-h-[34px] min-w-[34px] px-2 rounded-lg hover:bg-white/[0.07] disabled:opacity-30 text-[#d4d4dc] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Speed selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSpeedMenu((v) => !v)}
              disabled={!activeClip}
              className="min-h-[34px] px-2.5 rounded-lg hover:bg-white/[0.07] disabled:opacity-35 text-xs font-mono-num font-medium text-[#d4d4dc] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Gauge className="w-3.5 h-3.5 text-[#ffb020]" />
              <span>{activeClip ? `${activeClip.rate}x` : '1x'}</span>
            </button>
            {showSpeedMenu && activeClip && (
              <div className="absolute bottom-full left-0 mb-1.5 p-1 rounded-xl bg-[#1c1c24] border border-white/15 shadow-xl flex items-center gap-1 z-30">
                {SPEED_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => {
                      onChangeRate(sp);
                      setShowSpeedMenu(false);
                    }}
                    className={`px-2 py-1 rounded-lg text-xs font-mono-num cursor-pointer ${
                      activeClip.rate === sp
                        ? 'bg-[#ff3b6b] text-white'
                        : 'text-[#d4d4dc] hover:bg-white/10'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onBeatSync}
            disabled={!clips.length}
            className="min-h-[34px] px-2.5 rounded-lg hover:bg-white/[0.07] disabled:opacity-35 text-xs font-medium text-[#d4d4dc] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#ff3b6b]" />
            <span className="hidden md:inline">{t.beatSync}</span>
          </button>

          <button
            type="button"
            onClick={onDelete}
            disabled={clips.length <= 1}
            title={t.delete}
            className="min-h-[34px] min-w-[34px] px-2 rounded-lg hover:bg-rose-500/15 disabled:opacity-30 text-rose-400 flex items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Right side: Sequence metadata + Zoom */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-[11px] text-[#a1a1b0] font-mono-num hidden sm:inline">
            {formatShortTime(globalPlayheadSec)} / {formatShortTime(layout.totalDuration)}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPxPerSec((z) => Math.max(24, z - 12))}
              aria-label="Zoom out timeline"
              className="min-h-[30px] min-w-[30px] rounded-lg hover:bg-white/[0.07] text-[#a1a1b0] flex items-center justify-center cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPxPerSec((z) => Math.min(130, z + 12))}
              aria-label="Zoom in timeline"
              className="min-h-[30px] min-w-[30px] rounded-lg hover:bg-white/[0.07] text-[#a1a1b0] flex items-center justify-center cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Track Scrollable Timeline Canvas */}
      <div className="flex min-h-0">
        {/* Track Labels Rail (Desktop) */}
        <div className="hidden sm:flex flex-col w-24 shrink-0 border-r border-white/[0.06] bg-[#0e0e13] text-[11px] text-[#8a8a9a]">
          <div className="h-7 px-2.5 flex items-center border-b border-white/[0.05] font-mono-num text-[10px]">
            TC
          </div>
          <div className="h-14 px-2.5 flex items-center gap-1.5 border-b border-white/[0.05] text-[#d4d4dc]">
            <span className="truncate font-medium">{t.videoTrack}</span>
          </div>
          <div className="h-8 px-2.5 flex items-center gap-1.5 border-b border-white/[0.05]">
            <Type className="w-3 h-3 shrink-0" />
            <span className="truncate">{t.overlayTrack}</span>
          </div>
          <div className="h-9 px-2.5 flex items-center gap-1.5">
            <Music className="w-3 h-3 shrink-0" />
            <span className="truncate">{t.audioTrack}</span>
          </div>
        </div>

        {/* Scrollable Tracks */}
        <div
          ref={trackAreaRef}
          className="relative flex-1 overflow-x-auto overflow-y-hidden studio-scroll"
        >
          <div className="relative px-3" style={{ width: `${totalWidthPx}px` }}>
            {/* Timecode Ruler */}
            <div
              role="slider"
              aria-label="Timeline scrubber"
              aria-valuemin={0}
              aria-valuemax={Math.round(layout.totalDuration * 10)}
              aria-valuenow={Math.round(globalPlayheadSec * 10)}
              tabIndex={0}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                seekFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 1) seekFromClientX(e.clientX);
              }}
              className="relative h-7 border-b border-white/[0.06] cursor-ew-resize"
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
                  style={{ left: `${sec * pxPerSec}px` }}
                >
                  <span className="text-[10px] font-mono-num text-[#717182] pl-1 leading-none mb-1">
                    {formatShortTime(sec)}
                  </span>
                  <div className="w-px h-2 bg-white/20" />
                </div>
              ))}
            </div>

            {/* Track 1: Main Video Filmstrip Track */}
            <div className="relative h-14 flex items-center gap-1 py-1.5 border-b border-white/[0.05]">
              {layout.segments.map((seg, i) => {
                const isSelected = i === activeClipIdx;
                const widthPx = Math.max(54, Math.round(seg.effectiveDur * pxPerSec));
                return (
                  <div
                    key={seg.clip.id}
                    onClick={() => onSelectClip(i)}
                    style={{ width: `${widthPx}px` }}
                    className={`relative h-11 shrink-0 rounded-lg overflow-visible cursor-pointer transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-[#ffb020] z-10'
                        : 'ring-1 ring-white/15 hover:ring-white/35 opacity-90'
                    }`}
                  >
                    {/* Filmstrip Background */}
                    <div className="absolute inset-0 rounded-lg overflow-hidden bg-[#1e1e28] flex">
                      {seg.clip.filmstrip && seg.clip.filmstrip.length > 0 ? (
                        seg.clip.filmstrip.map((src, fIdx) => (
                          <img
                            key={fIdx}
                            src={src}
                            alt=""
                            draggable={false}
                            className="h-full flex-1 object-cover pointer-events-none select-none"
                          />
                        ))
                      ) : seg.clip.thumb ? (
                        <img
                          src={seg.clip.thumb}
                          alt=""
                          draggable={false}
                          className="w-full h-full object-cover pointer-events-none select-none"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-r from-[#232330] to-[#1a1a24]" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35 pointer-events-none" />
                    </div>

                    {/* Clip Label & Duration */}
                    <div className="relative z-10 h-full px-2 py-1 flex flex-col justify-between pointer-events-none">
                      <div className="flex items-center justify-between gap-1 text-[10px] font-medium text-white/95">
                        <span className="truncate">
                          {t.clipLabel} {i + 1}
                        </span>
                        {seg.clip.rate !== 1 && (
                          <span className="font-mono-num text-[#ffb020]">{seg.clip.rate}x</span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono-num text-white/80">
                        {seg.effectiveDur.toFixed(1)}s
                      </span>
                    </div>

                    {/* Active Clip Draggable Trim Handles */}
                    {isSelected && (
                      <>
                        <div
                          onPointerDown={(e) => startTrimDrag(e, i, 'left')}
                          title={lang === 'bn' ? 'শুরু কাটুন' : 'Trim start'}
                          className="absolute -left-2 top-0 bottom-0 w-4 rounded-l-md bg-[#ffb020] text-black flex items-center justify-center cursor-ew-resize touch-none shadow-md z-20"
                        >
                          <div className="w-0.5 h-4 bg-black/70 rounded-full" />
                        </div>
                        <div
                          onPointerDown={(e) => startTrimDrag(e, i, 'right')}
                          title={lang === 'bn' ? 'শেষ কাটুন' : 'Trim end'}
                          className="absolute -right-2 top-0 bottom-0 w-4 rounded-r-md bg-[#ffb020] text-black flex items-center justify-center cursor-ew-resize touch-none shadow-md z-20"
                        >
                          <div className="w-0.5 h-4 bg-black/70 rounded-full" />
                        </div>
                      </>
                    )}
                  </div>
                );
              })}

              {/* Append Clip & Camera Buttons */}
              <div className="flex items-center gap-1.5 pl-2 shrink-0">
                <label
                  title={t.addClip}
                  className="h-11 w-11 rounded-lg bg-[#1c1c24] hover:bg-[#272734] border border-dashed border-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <input
                    type="file"
                    accept="video/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files?.length) onAddFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={onOpenCamera}
                  title={t.camera}
                  className="h-11 w-11 rounded-lg bg-[#1c1c24] hover:bg-[#272734] border border-white/10 flex items-center justify-center text-[#ff3b6b] cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Track 2: Text & Stickers Overlay Track */}
            <div
              onClick={() => onJumpTab('text')}
              className="relative h-8 flex items-center border-b border-white/[0.05] cursor-pointer group"
            >
              {hasOverlays ? (
                <div
                  className="h-5 rounded-md bg-violet-500/25 border border-violet-400/40 px-2 flex items-center gap-2 text-[10px] text-violet-100 truncate"
                  style={{ width: `${Math.max(120, layout.totalDuration * pxPerSec)}px` }}
                >
                  {textConfig.introTitle && <span className="truncate">{textConfig.introTitle}</span>}
                  {textConfig.caption && <span className="truncate">· {textConfig.caption}</span>}
                  {stickers.length > 0 && (
                    <span className="shrink-0">{stickers.map((s) => s.emoji).join('')}</span>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-[#5e5e6e] group-hover:text-[#9c9cae] transition-colors">
                  {lang === 'bn' ? '+ লেখা বা স্টিকার যোগ করুন' : '+ Add text title, caption, or stickers'}
                </span>
              )}
            </div>

            {/* Track 3: Audio Waveform & Beat Markers Track */}
            <div
              onClick={() => onJumpTab('audio')}
              className="relative h-9 flex items-center cursor-pointer group"
            >
              {audioState.musicFile ? (
                <div
                  className="relative h-6 rounded-md bg-[#ff3b6b]/15 border border-[#ff3b6b]/35 overflow-hidden flex items-end gap-[2px] px-1.5"
                  style={{ width: `${Math.max(180, layout.totalDuration * pxPerSec)}px` }}
                >
                  {(audioState.waveform.length ? audioState.waveform : Array(48).fill(0.4)).map(
                    (amp, idx) => (
                      <div
                        key={idx}
                        className="flex-1 bg-[#ff3b6b]/65 rounded-t-sm"
                        style={{ height: `${Math.max(18, Math.round(amp * 90))}%` }}
                      />
                    )
                  )}
                  {/* Beat sync markers */}
                  {audioState.beatTimes.map((bt, idx) => {
                    if (bt > layout.totalDuration) return null;
                    return (
                      <div
                        key={idx}
                        className="absolute top-0 bottom-0 w-px bg-[#ffb020]/70 pointer-events-none"
                        style={{ left: `${bt * pxPerSec}px` }}
                      />
                    );
                  })}
                  <span className="absolute left-2 top-0.5 text-[10px] font-medium text-white/90 drop-shadow truncate max-w-[200px]">
                    {audioState.musicName}
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-[#5e5e6e] group-hover:text-[#9c9cae] transition-colors">
                  {lang === 'bn' ? '+ মিউজিক বা ডেমো বিট যোগ করুন' : '+ Add music track or generate demo beat'}
                </span>
              )}
            </div>

            {/* Global Playhead Needle */}
            {clips.length > 0 && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#ff3b6b] pointer-events-none z-20"
                style={{ left: `${12 + globalPlayheadSec * pxPerSec}px` }}
              >
                <div className="w-3 h-3 -ml-[5px] bg-[#ff3b6b] rotate-45 -mt-1 rounded-[2px] shadow" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
