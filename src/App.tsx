import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  Dices,
  Download,
  Eye,
  Frame,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  SunMedium,
  Type,
  Upload,
} from 'lucide-react';
import { CameraModal } from './components/CameraModal';
import { ExportModal, type ExportState } from './components/ExportModal';
import { InspectorPanel } from './components/InspectorPanel';
import { Timeline } from './components/Timeline';
import { WelcomeStage } from './components/WelcomeStage';
import {
  DEFAULT_ADJUSTMENTS,
  EFFECTS_LIST,
  FILTER_PRESETS,
  TEMPLATES,
  TEXT_COPY,
} from './data/presets';
import { analyzeAudioFile, generateClipFilmstrip, getVideoDuration } from './engine/audioTools';
import { generateDemoBeatFile, generateDemoVideoFiles } from './engine/demoMedia';
import { PuronoWebGLEngine, drawStageOverlays } from './engine/webglEngine';
import type {
  Adjustments,
  AudioTrackState,
  ClipItem,
  EffectKey,
  Lang,
  ProSettings,
  QuickStyleDef,
  SavedLook,
  StickerItem,
  TabId,
  TemplateDef,
  TextOverlayConfig,
} from './types/editor';

const SAVED_LOOKS_KEY = 'purono_reel_saved_looks_v1';

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [lang, setLang] = useState<Lang>('bn');
  const [activeTab, setActiveTab] = useState<TabId>('templates');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Clips + Undo/Redo history
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [historyPast, setHistoryPast] = useState<ClipItem[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<ClipItem[][]>([]);

  // Visual grading & overlays
  const [currentFilter, setCurrentFilter] = useState(0);
  const [filterThumbs, setFilterThumbs] = useState<string[]>([]);
  const [activeEffects, setActiveEffects] = useState<Set<EffectKey>>(() => new Set());
  const [adjustments, setAdjustments] = useState<Adjustments>(DEFAULT_ADJUSTMENTS);
  const [textConfig, setTextConfig] = useState<TextOverlayConfig>({
    introTitle: '',
    caption: '',
    style: 'plain',
    color: '#ffd27a',
    size: 74,
    x: 0.5,
    y: 0.86,
  });
  const [stickers, setStickers] = useState<StickerItem[]>([]);
  const [proSettings, setProSettings] = useState<ProSettings>({
    ratio: 0,
    bg: 'fill',
    quality: 1280,
    fps: 30,
    transition: '0,0,0',
    recOverlay: false,
  });

  // Saved custom looks
  const [savedLooks, setSavedLooks] = useState<SavedLook[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_LOOKS_KEY);
      return raw ? (JSON.parse(raw) as SavedLook[]) : [];
    } catch {
      return [];
    }
  });

  // Audio state
  const [audioState, setAudioState] = useState<AudioTrackState>({
    musicFile: null,
    musicName: '',
    musicUrl: null,
    musicVolume: 70,
    videoVolume: 100,
    voiceVolume: 100,
    voiceUrl: null,
    waveform: [],
    beatTimes: [],
  });
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);

  // Playback & UI state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeInClip, setCurrentTimeInClip] = useState(0);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [isGeneratingDemo, setIsGeneratingDemo] = useState(false);
  const [toast, setToast] = useState('');
  const [exportState, setExportState] = useState<ExportState>({
    open: false,
    phase: 'config',
    progress: 0,
    statusText: '',
    resultUrl: null,
    resultFile: null,
  });

  // Refs for real-time 60fps loop (no React re-render overhead)
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PuronoWebGLEngine | null>(null);
  const flatCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tinyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const musicElRef = useRef<HTMLAudioElement | null>(null);
  const voiceElRef = useRef<HTMLAudioElement | null>(null);

  // AudioContext nodes
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const videoGainRef = useRef<GainNode | null>(null);
  const musicGainRef = useRef<GainNode | null>(null);
  const voiceGainRef = useRef<GainNode | null>(null);
  const voiceRecRef = useRef<MediaRecorder | null>(null);

  // Crop rectangle [sx, sy, sw, sh]
  const cropRef = useRef<[number, number, number, number]>([0, 0, 1280, 720]);
  const exportCancelRef = useRef(false);
  const exportClipResolveRef = useRef<(() => void) | null>(null);
  const isExportingRef = useRef(false);
  const exportClipIdxRef = useRef(0);
  const exportTotalClipsRef = useRef(1);
  const pendingSeekRef = useRef<number | null>(null);
  const autoAdvanceLockRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  // Direct canvas manipulation state (drag stickers/text + swipe filters)
  const dragTargetRef = useRef<{ type: 'caption' } | { type: 'sticker'; id: string } | null>(null);
  const snapGuidesRef = useRef<{ x: boolean; y: boolean }>({ x: false, y: false });
  const swipeStartXRef = useRef(0);
  const lastTapRef = useRef(0);

  // Live mirrors of React state for rAF
  const stateRef = useRef({
    clips,
    activeClipIdx,
    currentFilter,
    activeEffects,
    adjustments,
    textConfig,
    stickers,
    proSettings,
    showOriginal,
  });
  stateRef.current = {
    clips,
    activeClipIdx,
    currentFilter,
    activeEffects,
    adjustments,
    textConfig,
    stickers,
    proSettings,
    showOriginal,
  };

  const t = TEXT_COPY[lang];

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  // Total sequence duration
  const totalDuration = useMemo(
    () => clips.reduce((sum, c) => sum + Math.max(0.4, (c.end - c.start) / (c.rate || 1)), 0),
    [clips]
  );

  // Initialize hidden media elements & WebGL engine once
  useEffect(() => {
    const vid = document.createElement('video');
    vid.playsInline = true;
    vid.preload = 'auto';
    vid.crossOrigin = 'anonymous';
    videoElRef.current = vid;

    const mus = new Audio();
    mus.loop = true;
    musicElRef.current = mus;

    const voc = new Audio();
    voiceElRef.current = voc;

    const flat = document.createElement('canvas');
    flat.width = 720;
    flat.height = 480;
    flatCanvasRef.current = flat;

    const tiny = document.createElement('canvas');
    tiny.width = 24;
    tiny.height = 24;
    tinyCanvasRef.current = tiny;

    if (glCanvasRef.current && !engineRef.current) {
      try {
        engineRef.current = new PuronoWebGLEngine(glCanvasRef.current);
      } catch {
        // Fallback handled if WebGL fails
      }
    }

    const onPlay = () => {
      setIsPlaying(true);
      if (mus.src) mus.play().catch(() => {});
      if (voc.src && !voc.ended) voc.play().catch(() => {});
    };
    const onPause = () => {
      setIsPlaying(false);
      mus.pause();
      voc.pause();
    };

    vid.addEventListener('play', onPlay);
    vid.addEventListener('pause', onPause);

    return () => {
      vid.removeEventListener('play', onPlay);
      vid.removeEventListener('pause', onPause);
      vid.pause();
      mus.pause();
      voc.pause();
    };
  }, []);

  // Resize canvas buffers according to video dimensions, aspect ratio, bg mode, and quality
  const resizeBuffers = useCallback(() => {
    const vid = videoElRef.current;
    const flat = flatCanvasRef.current;
    const glCanvas = glCanvasRef.current;
    const engine = engineRef.current;
    if (!vid || !flat || !glCanvas || !engine || !vid.videoWidth) return;

    const { proSettings: ps } = stateRef.current;
    const vw = vid.videoWidth;
    const vh = vid.videoHeight;
    const ratio = isExportingRef.current ? glCanvas.width / glCanvas.height : ps.ratio;

    let sw = vw;
    let sh = vh;
    const fitMode = ratio > 0 && ps.bg !== 'fill';
    if (ratio > 0 && !fitMode) {
      if (vw / vh > ratio) sw = vh * ratio;
      else sh = vw / ratio;
    }
    cropRef.current = [(vw - sw) / 2, (vh - sh) / 2, sw, sh];
    if (fitMode) {
      if (vw / vh > ratio) sh = vw / ratio;
      else sw = vh * ratio;
    }

    if (isExportingRef.current) return;
    const scale = Math.min(1, ps.quality / Math.max(sw, sh));
    const outW = Math.max(2, Math.round((sw * scale) / 2) * 2);
    const outH = Math.max(2, Math.round((sh * scale) / 2) * 2);
    flat.width = outW;
    flat.height = outH;
    engine.resize(outW, outH);
  }, []);

  // Draw current video frame onto flat 2D canvas
  const drawVideoFrame = useCallback(() => {
    const vid = videoElRef.current;
    const flat = flatCanvasRef.current;
    const tiny = tinyCanvasRef.current;
    if (!vid || !flat || !tiny || vid.readyState < 2) return;
    const ctx = flat.getContext('2d');
    if (!ctx) return;

    const w = flat.width;
    const h = flat.height;
    const [sx, sy, sw, sh] = cropRef.current;
    const bg = stateRef.current.proSettings.bg;

    if (bg === 'blur') {
      const tctx = tiny.getContext('2d');
      if (tctx) {
        tctx.drawImage(vid, 0, 0, 24, 24);
        ctx.drawImage(tiny, 0, 0, w, h);
      }
    } else if (bg !== 'fill') {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }

    const k = (bg === 'fill' ? Math.max : Math.min)(w / sw, h / sh);
    ctx.drawImage(vid, sx, sy, sw, sh, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k);
  }, []);

  // Generate live filter preview thumbnails from current frame
  const refreshFilterThumbs = useCallback(() => {
    const vid = videoElRef.current;
    const flat = flatCanvasRef.current;
    const engine = engineRef.current;
    if (!vid || !flat || !engine || vid.readyState < 2 || isExportingRef.current) return;
    drawVideoFrame();
    const thumbs = engine.renderFilterThumbnails(flat, stateRef.current.adjustments);
    if (thumbs.length) setFilterThumbs(thumbs);
  }, [drawVideoFrame]);

  // Load a specific clip into the HTMLVideoElement
  const loadClipIntoPlayer = useCallback(
    (clip: ClipItem, seekTo?: number, autoplay?: boolean): Promise<void> => {
      return new Promise((resolve) => {
        const vid = videoElRef.current;
        if (!vid) {
          resolve();
          return;
        }
        const targetTime = seekTo != null ? seekTo : clip.start;
        pendingSeekRef.current = targetTime;

        const finishReady = () => {
          resizeBuffers();
          vid.playbackRate = clip.rate || 1;
          const clamped = Math.max(0, Math.min(vid.duration || clip.duration, targetTime));
          vid.currentTime = clamped;
          setCurrentTimeInClip(clamped);
          if (autoplay) {
            vid.play().catch(() => {});
          }
          window.setTimeout(() => refreshFilterThumbs(), 90);
          resolve();
        };

        if (vid.src === clip.url && vid.readyState >= 2) {
          finishReady();
          return;
        }

        const onLoaded = () => {
          vid.removeEventListener('loadeddata', onLoaded);
          finishReady();
        };
        vid.addEventListener('loadeddata', onLoaded, { once: true });
        vid.src = clip.url;
        vid.load();
      });
    },
    [resizeBuffers, refreshFilterThumbs]
  );

  // Sync buffers whenever aspect ratio / background / quality changes
  useEffect(() => {
    resizeBuffers();
    if (clips.length && videoElRef.current && videoElRef.current.paused) {
      refreshFilterThumbs();
    }
  }, [proSettings.ratio, proSettings.bg, proSettings.quality, resizeBuffers, refreshFilterThumbs, clips.length]);

  // Real-time 60fps WebGL rendering + multi-clip continuous playback loop
  useEffect(() => {
    let rafId = 0;
    let lastUiTick = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const vid = videoElRef.current;
      const flat = flatCanvasRef.current;
      const engine = engineRef.current;
      if (!vid || !flat || !engine || vid.readyState < 2) return;

      const s = stateRef.current;
      const clip = s.clips[s.activeClipIdx];
      if (!clip) return;

      drawVideoFrame();

      const ctx = flat.getContext('2d');
      if (ctx && !s.showOriginal) {
        drawStageOverlays({
          ctx,
          width: flat.width,
          height: flat.height,
          clipIndex: s.activeClipIdx,
          clipElapsed: vid.currentTime - clip.start,
          clipRemaining: clip.end - vid.currentTime,
          clipDuration: Math.max(0.2, clip.end - clip.start),
          isPlayingOrExporting: isExportingRef.current || !vid.paused,
          textConfig: s.textConfig,
          stickers: s.stickers,
          recOverlay: s.proSettings.recOverlay,
          transition: s.proSettings.transition,
          snapGuides: dragTargetRef.current ? snapGuidesRef.current : undefined,
        });
      }

      engine.paint(flat, {
        preset: FILTER_PRESETS[s.currentFilter] || FILTER_PRESETS[0],
        adjustments: s.adjustments,
        activeEffects: s.activeEffects,
        timeSec: now / 1000,
        showOriginal: s.showOriginal,
        hideWipe: isExportingRef.current,
      });

      // Handle export clip boundary
      if (isExportingRef.current) {
        const part = Math.max(
          0,
          Math.min(1, (vid.currentTime - clip.start) / Math.max(0.1, clip.end - clip.start))
        );
        const pct = Math.min(
          99,
          Math.round(((exportClipIdxRef.current + part) / Math.max(1, exportTotalClipsRef.current)) * 100)
        );
        setExportState((prev) => (prev.progress !== pct ? { ...prev, progress: pct } : prev));
        if (vid.currentTime >= clip.end - 0.03 || vid.ended) {
          exportClipResolveRef.current?.();
          exportClipResolveRef.current = null;
        }
        return;
      }

      // Continuous multi-clip playback advancement
      if (!vid.paused && !autoAdvanceLockRef.current) {
        if (vid.currentTime >= clip.end - 0.03 || vid.ended) {
          autoAdvanceLockRef.current = true;
          const nextIdx = (s.activeClipIdx + 1) % s.clips.length;
          const nextClip = s.clips[nextIdx];
          setActiveClipIdx(nextIdx);
          if (nextIdx === 0 && musicElRef.current?.src) {
            musicElRef.current.currentTime = 0;
          }
          loadClipIntoPlayer(nextClip, nextClip.start, true).finally(() => {
            window.setTimeout(() => {
              autoAdvanceLockRef.current = false;
            }, 80);
          });
        } else if (vid.currentTime < clip.start - 0.25) {
          vid.currentTime = clip.start;
        }
      }

      // Update React playhead UI at ~20fps to keep timeline needle buttery without jank
      if (now - lastUiTick > 45) {
        lastUiTick = now;
        setCurrentTimeInClip(vid.currentTime);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [drawVideoFrame, loadClipIntoPlayer]);

  // Initialize Web Audio routing graph on first user gesture
  const ensureAudioGraph = useCallback(async () => {
    const vid = videoElRef.current;
    const mus = musicElRef.current;
    const voc = voiceElRef.current;
    if (!vid || !mus || !voc) return;

    if (!audioCtxRef.current) {
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();

      const vGain = ctx.createGain();
      const mGain = ctx.createGain();
      const voGain = ctx.createGain();

      vGain.gain.value = audioState.videoVolume / 100;
      mGain.gain.value = audioState.musicVolume / 100;
      voGain.gain.value = audioState.voiceVolume / 100;

      ctx.createMediaElementSource(vid).connect(vGain);
      ctx.createMediaElementSource(mus).connect(mGain);
      ctx.createMediaElementSource(voc).connect(voGain);

      for (const g of [vGain, mGain, voGain]) {
        g.connect(ctx.destination);
        g.connect(dest);
      }

      audioCtxRef.current = ctx;
      audioDestRef.current = dest;
      videoGainRef.current = vGain;
      musicGainRef.current = mGain;
      voiceGainRef.current = voGain;
    }

    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
  }, [audioState.musicVolume, audioState.videoVolume, audioState.voiceVolume]);

  // History helper
  const commitClips = useCallback(
    (nextClips: ClipItem[], nextIdx?: number) => {
      setHistoryPast((prev) => [...prev.slice(-24), clips]);
      setHistoryFuture([]);
      setClips(nextClips);
      if (nextIdx != null) {
        const safe = Math.max(0, Math.min(nextClips.length - 1, nextIdx));
        setActiveClipIdx(safe);
        if (nextClips[safe]) {
          loadClipIntoPlayer(nextClips[safe], nextClips[safe].start, false);
        }
      }
    },
    [clips, loadClipIntoPlayer]
  );

  // Import video files (replace or append)
  const importVideoFiles = useCallback(
    async (fileList: FileList | File[], append = false) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('video/'));
      if (!files.length) {
        notify(lang === 'bn' ? 'দয়া করে MP4 বা WebM ভিডিও ফাইল দিন।' : 'Please select valid video files.');
        return;
      }

      const newItems: ClipItem[] = [];
      for (const file of files) {
        let dur = 4;
        try {
          dur = await getVideoDuration(file);
        } catch {
          dur = 4;
        }
        const safeDur = Math.max(0.6, Math.floor(dur * 10) / 10);
        newItems.push({
          id: makeId(),
          file,
          url: URL.createObjectURL(file),
          name: file.name,
          duration: safeDur,
          start: 0,
          end: safeDur,
          rate: 1,
        });
      }

      const targetIdx = append ? clips.length : 0;
      const merged = append ? [...clips, ...newItems] : newItems;
      commitClips(merged, targetIdx);
      notify(
        lang === 'bn'
          ? `${merged.length}টি ক্লিপ টাইমলাইনে প্রস্তুত।`
          : `${merged.length} clip${merged.length > 1 ? 's' : ''} ready on timeline.`
      );

      // Generate filmstrip thumbnails asynchronously
      for (const item of newItems) {
        generateClipFilmstrip(item.file, 5).then(({ thumb, filmstrip }) => {
          if (!thumb) return;
          setClips((prev) =>
            prev.map((c) => (c.id === item.id ? { ...c, thumb, filmstrip } : c))
          );
        });
      }
    },
    [clips, commitClips, lang, notify]
  );

  // Launch 1-click Demo Studio Reel (3 procedural clips + demo beat!)
  const handleLaunchDemo = useCallback(async () => {
    if (isGeneratingDemo) return;
    setIsGeneratingDemo(true);
    try {
      const demoFiles = await generateDemoVideoFiles();
      await importVideoFiles(demoFiles, false);

      // Also load the synthesized demo beat ready for Beat-Sync!
      const beatFile = generateDemoBeatFile();
      const beatUrl = URL.createObjectURL(beatFile);
      if (musicElRef.current) musicElRef.current.src = beatUrl;
      const analysis = await analyzeAudioFile(beatFile);
      setAudioState((prev) => ({
        ...prev,
        musicFile: beatFile,
        musicName: beatFile.name,
        musicUrl: beatUrl,
        waveform: analysis.waveform,
        beatTimes: analysis.beatTimes,
      }));
      notify(
        lang === 'bn'
          ? 'ডেমো প্রজেক্ট + লো-ফাই বিট লোড হয়েছে! প্লে চাপুন।'
          : 'Demo Studio Reel & Lo-Fi Beat loaded! Press Play.'
      );
    } catch {
      notify(lang === 'bn' ? 'ডেমো তৈরি হয়নি। নিজের ভিডিও আপলোড করুন।' : 'Could not build demo clips. Try importing a video.');
    } finally {
      setIsGeneratingDemo(false);
    }
  }, [importVideoFiles, isGeneratingDemo, lang, notify]);

  // Play / Pause toggle
  const togglePlay = useCallback(async () => {
    const vid = videoElRef.current;
    if (!vid || !clips.length) return;
    await ensureAudioGraph();
    if (vid.paused) {
      const clip = clips[activeClipIdx];
      if (clip && (vid.currentTime >= clip.end - 0.05 || vid.currentTime < clip.start)) {
        vid.currentTime = clip.start;
      }
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  }, [activeClipIdx, clips, ensureAudioGraph]);

  // Timeline operations
  const handleSelectClip = useCallback(
    (idx: number) => {
      if (idx === activeClipIdx || !clips[idx]) return;
      const wasPlaying = videoElRef.current ? !videoElRef.current.paused : false;
      setActiveClipIdx(idx);
      loadClipIntoPlayer(clips[idx], clips[idx].start, wasPlaying);
    },
    [activeClipIdx, clips, loadClipIntoPlayer]
  );

  const handleScrubTimeline = useCallback(
    (clipIdx: number, timeInClip: number) => {
      const clip = clips[clipIdx];
      if (!clip) return;
      const vid = videoElRef.current;
      if (clipIdx !== activeClipIdx) {
        setActiveClipIdx(clipIdx);
        loadClipIntoPlayer(clip, timeInClip, false);
      } else if (vid) {
        vid.pause();
        vid.currentTime = timeInClip;
        setCurrentTimeInClip(timeInClip);
      }
    },
    [activeClipIdx, clips, loadClipIntoPlayer]
  );

  const handleTrimClip = useCallback(
    (idx: number, start: number, end: number) => {
      setClips((prev) =>
        prev.map((c, i) => (i === idx ? { ...c, start, end } : c))
      );
      const vid = videoElRef.current;
      if (vid && idx === activeClipIdx) {
        vid.pause();
        vid.currentTime = start;
        setCurrentTimeInClip(start);
      }
    },
    [activeClipIdx]
  );

  const handleSplit = useCallback(() => {
    const clip = clips[activeClipIdx];
    const vid = videoElRef.current;
    if (!clip || !vid) return;
    const splitAt = Number(vid.currentTime.toFixed(2));
    if (splitAt <= clip.start + 0.35 || splitAt >= clip.end - 0.35) {
      notify(
        lang === 'bn'
          ? 'ক্লিপের মাঝখানে প্লেহেড রেখে তারপর ভাগ করুন।'
          : 'Move the playhead inside the clip before splitting.'
      );
      return;
    }
    const leftClip: ClipItem = { ...clip, end: splitAt };
    const rightClip: ClipItem = { ...clip, id: makeId(), start: splitAt };
    const next = [...clips];
    next.splice(activeClipIdx, 1, leftClip, rightClip);
    commitClips(next, activeClipIdx + 1);
    notify(lang === 'bn' ? 'ক্লিপ ভাগ করা হয়েছে।' : 'Clip split at playhead.');
  }, [activeClipIdx, clips, commitClips, lang, notify]);

  const handleDuplicate = useCallback(() => {
    const clip = clips[activeClipIdx];
    if (!clip) return;
    const copy: ClipItem = { ...clip, id: makeId() };
    const next = [...clips];
    next.splice(activeClipIdx + 1, 0, copy);
    commitClips(next, activeClipIdx + 1);
  }, [activeClipIdx, clips, commitClips]);

  const handleMove = useCallback(
    (dir: -1 | 1) => {
      const target = activeClipIdx + dir;
      if (target < 0 || target >= clips.length) return;
      const next = [...clips];
      [next[activeClipIdx], next[target]] = [next[target], next[activeClipIdx]];
      commitClips(next, target);
    },
    [activeClipIdx, clips, commitClips]
  );

  const handleDeleteClip = useCallback(() => {
    if (clips.length <= 1) return;
    const next = clips.filter((_, i) => i !== activeClipIdx);
    commitClips(next, Math.max(0, activeClipIdx - 1));
  }, [activeClipIdx, clips, commitClips]);

  const handleChangeRate = useCallback(
    (rate: number) => {
      const next = clips.map((c, i) => (i === activeClipIdx ? { ...c, rate } : c));
      commitClips(next);
      if (videoElRef.current) videoElRef.current.playbackRate = rate;
    },
    [activeClipIdx, clips, commitClips]
  );

  const handleUndo = useCallback(() => {
    if (!historyPast.length) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [clips, ...f.slice(0, 24)]);
    setClips(previous);
    const safeIdx = Math.min(activeClipIdx, previous.length - 1);
    setActiveClipIdx(safeIdx);
    if (previous[safeIdx]) loadClipIntoPlayer(previous[safeIdx], previous[safeIdx].start, false);
  }, [activeClipIdx, clips, historyPast, loadClipIntoPlayer]);

  const handleRedo = useCallback(() => {
    if (!historyFuture.length) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, clips]);
    setClips(next);
    const safeIdx = Math.min(activeClipIdx, next.length - 1);
    setActiveClipIdx(safeIdx);
    if (next[safeIdx]) loadClipIntoPlayer(next[safeIdx], next[safeIdx].start, false);
  }, [activeClipIdx, clips, historyFuture, loadClipIntoPlayer]);

  // Beat-Sync Auto-Edit
  const handleBeatSync = useCallback(async () => {
    if (!clips.length) return;
    let musicFile = audioState.musicFile;
    let beatTimes = audioState.beatTimes;

    if (!musicFile) {
      notify(
        lang === 'bn'
          ? 'অডিও ট্যাবে আগে গান যোগ করুন বা ডেমো বিট তৈরি করুন।'
          : 'Add music or generate a Demo Beat in the Audio tab first.'
      );
      setActiveTab('audio');
      setMobileSheetOpen(true);
      return;
    }

    if (beatTimes.length < 2) {
      const analysis = await analyzeAudioFile(musicFile);
      beatTimes = analysis.beatTimes;
      setAudioState((prev) => ({
        ...prev,
        waveform: analysis.waveform,
        beatTimes: analysis.beatTimes,
      }));
    }

    // Deduplicate source clip files
    const uniqueSources: ClipItem[] = [];
    const seen = new Set<File>();
    for (const c of clips) {
      if (!seen.has(c.file)) {
        seen.add(c.file);
        uniqueSources.push(c);
      }
    }

    const synced: ClipItem[] = beatTimes.slice(1, 17).map((beatTime, i) => {
      const src = uniqueSources[i % uniqueSources.length];
      const segDur = Math.max(0.5, Math.min(beatTime - beatTimes[i], src.duration));
      const maxStart = Math.max(0, src.duration - segDur);
      const start = Number((((i * 0.618) % 1) * maxStart).toFixed(2));
      return {
        ...src,
        id: makeId(),
        start,
        end: Number(Math.min(src.duration, start + segDur).toFixed(2)),
        rate: 1,
      };
    });

    if (synced.length) {
      commitClips(synced, 0);
      if (musicElRef.current) musicElRef.current.currentTime = 0;
      notify(
        lang === 'bn'
          ? `গানের বিটে ${synced.length}টি অটো কাট তৈরি হয়েছে!`
          : `Beat-Sync created ${synced.length} rhythmic cuts!`
      );
    }
  }, [audioState.beatTimes, audioState.musicFile, clips, commitClips, lang, notify]);

  // Audio controls
  const handleImportMusic = useCallback(
    async (file: File) => {
      const url = URL.createObjectURL(file);
      if (musicElRef.current) {
        musicElRef.current.src = url;
        if (videoElRef.current && !videoElRef.current.paused) {
          musicElRef.current.play().catch(() => {});
        }
      }
      setAudioState((prev) => ({ ...prev, musicFile: file, musicName: file.name, musicUrl: url }));
      try {
        const analysis = await analyzeAudioFile(file);
        setAudioState((prev) => ({
          ...prev,
          waveform: analysis.waveform,
          beatTimes: analysis.beatTimes,
        }));
      } catch {
        // Non-fatal if decode fails
      }
      notify(lang === 'bn' ? `গান যোগ হয়েছে: ${file.name}` : `Loaded audio: ${file.name}`);
    },
    [lang, notify]
  );

  const handleGenerateDemoBeat = useCallback(async () => {
    const beatFile = generateDemoBeatFile();
    await handleImportMusic(beatFile);
  }, [handleImportMusic]);

  const handleClearMusic = useCallback(() => {
    if (musicElRef.current) {
      musicElRef.current.pause();
      musicElRef.current.removeAttribute('src');
    }
    setAudioState((prev) => ({
      ...prev,
      musicFile: null,
      musicName: '',
      musicUrl: null,
      waveform: [],
      beatTimes: [],
    }));
  }, []);

  const handleToggleVoiceRec = useCallback(async () => {
    if (isRecordingVoice && voiceRecRef.current) {
      voiceRecRef.current.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        videoElRef.current?.pause();
        voiceRecRef.current = null;
        setIsRecordingVoice(false);
        const blob = new Blob(chunks, { type: chunks[0] instanceof Blob ? chunks[0].type : 'audio/webm' });
        const url = URL.createObjectURL(blob);
        if (voiceElRef.current) voiceElRef.current.src = url;
        setAudioState((prev) => ({ ...prev, voiceUrl: url }));
        notify(lang === 'bn' ? 'ভয়েসওভার যোগ হয়েছে! প্লে চেপে শুনুন।' : 'Voiceover recorded! Press Play to preview.');
      };
      voiceRecRef.current = rec;
      rec.start();
      setIsRecordingVoice(true);
      await ensureAudioGraph();
      const vid = videoElRef.current;
      const clip = clips[activeClipIdx];
      if (vid && clip) {
        vid.currentTime = clip.start;
        vid.play().catch(() => {});
      }
    } catch {
      notify(lang === 'bn' ? 'মাইক্রোফোনের অনুমতি পাওয়া যায়নি।' : 'Microphone permission denied.');
    }
  }, [activeClipIdx, clips, ensureAudioGraph, isRecordingVoice, lang, notify]);

  const handleChangeAudioVol = useCallback(
    (key: 'musicVolume' | 'videoVolume' | 'voiceVolume', val: number) => {
      setAudioState((prev) => ({ ...prev, [key]: val }));
      if (key === 'videoVolume' && videoGainRef.current) videoGainRef.current.gain.value = val / 100;
      if (key === 'musicVolume' && musicGainRef.current) musicGainRef.current.gain.value = val / 100;
      if (key === 'voiceVolume' && voiceGainRef.current) voiceGainRef.current.gain.value = val / 100;
    },
    []
  );

  // Templates, Auto-Template, Auto-Enhance, Random Look, Saved Looks
  const applyTemplate = useCallback(
    (tpl: TemplateDef) => {
      setCurrentFilter(tpl.filterIndex);
      setActiveEffects(new Set(tpl.effects));
      setProSettings((prev) => ({
        ...prev,
        recOverlay: tpl.recOverlay,
        ratio: tpl.ratio,
        bg: tpl.bg,
        transition: tpl.transition,
      }));
      setTextConfig((prev) => ({
        ...prev,
        introTitle: lang === 'bn' ? tpl.introTitleBn : tpl.introTitleEn,
      }));
      setAdjustments((prev) => ({
        ...prev,
        strength: 100,
        grain: tpl.grain,
        vignette: tpl.vignette,
        scratch: tpl.scratch,
        leak: tpl.leak,
      }));
      const spots: [number, number][] = [
        [0.16, 0.16],
        [0.84, 0.18],
        [0.5, 0.12],
      ];
      setStickers(
        tpl.stickers.map((emoji, i) => ({
          id: makeId(),
          emoji,
          x: spots[i % 3][0],
          y: spots[i % 3][1],
          scale: 1,
        }))
      );
      notify(
        `${lang === 'bn' ? 'টেমপ্লেট:' : 'Template:'} ${lang === 'bn' ? tpl.nameBn : tpl.nameEn}`
      );
    },
    [lang, notify]
  );

  const analyzeVideoFrameStats = () => {
    const vid = videoElRef.current;
    if (!vid || vid.readyState < 2) return null;
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(vid, 0, 0, 48, 48);
    const data = ctx.getImageData(0, 0, 48, 48).data;
    let lum = 0;
    let chroma = 0;
    for (let i = 0; i < data.length; i += 4) {
      lum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      chroma += Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
    }
    return { lum: lum / 2304, chroma: chroma / 2304, portrait: vid.videoHeight > vid.videoWidth };
  };

  const handleAutoTemplate = useCallback(() => {
    const stats = analyzeVideoFrameStats();
    if (!stats) {
      notify(lang === 'bn' ? 'আগে ভিডিও দিন।' : 'Import a video first.');
      return;
    }
    const hasMusic = Boolean(audioState.musicFile);
    let idx =
      stats.lum < 72
        ? 5
        : stats.chroma > 88
          ? 7
          : stats.chroma < 32
            ? 4
            : hasMusic || clips.length >= 4
              ? 3
              : totalDuration < 10
                ? 2
                : 0;
    if (stats.portrait && idx === 5) idx = 6;
    applyTemplate(TEMPLATES[idx]);
  }, [applyTemplate, audioState.musicFile, clips.length, lang, notify, totalDuration]);

  const handleAutoEnhance = useCallback(() => {
    const stats = analyzeVideoFrameStats();
    if (!stats) return;
    const pickIdx = stats.lum < 72 ? 2 : stats.chroma < 35 ? 1 : stats.chroma > 90 ? 3 : 0;
    setCurrentFilter(pickIdx);
    setAdjustments((prev) => ({
      ...prev,
      strength: 90,
      light: Math.round(Math.max(30, Math.min(78, 50 + (115 - stats.lum) * 0.35))),
      grain: stats.lum < 72 ? 20 : 28,
      vignette: stats.lum < 72 ? 25 : 42,
      scratch: 12,
      leak: stats.lum > 150 ? 10 : 28,
    }));
    const p = FILTER_PRESETS[pickIdx];
    notify(
      lang === 'bn'
        ? `অটো কালার গ্রেড: “${p.nameBn}”`
        : `Auto-Graded with "${p.nameEn}"`
    );
  }, [lang, notify]);

  const handleRandomLook = useCallback(() => {
    const fIdx = Math.floor(Math.random() * FILTER_PRESETS.length);
    const ef = EFFECTS_LIST[Math.floor(Math.random() * EFFECTS_LIST.length)];
    setCurrentFilter(fIdx);
    setActiveEffects(new Set([ef.key]));
    const p = FILTER_PRESETS[fIdx];
    notify(`${lang === 'bn' ? p.nameBn : p.nameEn} + ${lang === 'bn' ? ef.nameBn : ef.nameEn}`);
  }, [lang, notify]);

  const handleApplyQuickStyle = useCallback(
    (style: QuickStyleDef) => {
      setCurrentFilter(style.filterIndex);
      setActiveEffects(new Set(style.effects));
      setProSettings((prev) => ({ ...prev, recOverlay: style.recOverlay }));
      notify(lang === 'bn' ? style.nameBn : style.nameEn);
    },
    [lang, notify]
  );

  const handleSaveLook = useCallback(() => {
    const preset = FILTER_PRESETS[currentFilter];
    const entry: SavedLook = {
      id: makeId(),
      name: `${lang === 'bn' ? preset.nameBn : preset.nameEn} (${savedLooks.length + 1})`,
      filterIndex: currentFilter,
      effects: Array.from(activeEffects),
      adjustments: { ...adjustments, wipe: 0 },
      createdAt: Date.now(),
    };
    const next = [entry, ...savedLooks].slice(0, 8);
    setSavedLooks(next);
    try {
      localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    notify(lang === 'bn' ? 'আপনার কাস্টম লুক সেভ হয়েছে!' : 'Custom look saved!');
  }, [activeEffects, adjustments, currentFilter, lang, notify, savedLooks]);

  const handleApplySavedLook = useCallback(
    (look: SavedLook) => {
      setCurrentFilter(look.filterIndex);
      setActiveEffects(new Set(look.effects));
      setAdjustments(look.adjustments);
      notify(look.name);
    },
    [notify]
  );

  const handleDeleteSavedLook = useCallback(
    (id: string) => {
      const next = savedLooks.filter((l) => l.id !== id);
      setSavedLooks(next);
      try {
        localStorage.setItem(SAVED_LOOKS_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
    },
    [savedLooks]
  );

  // Snapshot PNG
  const handleSnapshot = useCallback(() => {
    const canvas = glCanvasRef.current;
    if (!canvas || !clips.length) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `purono-frame-${Date.now()}.png`;
      a.click();
      notify(lang === 'bn' ? 'ফ্রেম ছবি সেভ হয়েছে!' : 'Snapshot saved as PNG!');
    });
  }, [clips.length, lang, notify]);

  // Real-time Multi-Clip Export Studio Pipeline
  const handleStartExport = useCallback(async () => {
    const canvas = glCanvasRef.current;
    const vid = videoElRef.current;
    if (!canvas || !vid || !clips.length || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      notify(lang === 'bn' ? 'এই ব্রাউজারে এক্সপোর্ট সাপোর্ট নেই।' : 'Video export is unsupported in this browser.');
      return;
    }

    await ensureAudioGraph();
    vid.pause();
    exportCancelRef.current = false;
    isExportingRef.current = true;
    exportTotalClipsRef.current = clips.length;

    setExportState({
      open: true,
      phase: 'rendering',
      progress: 0,
      statusText: lang === 'bn' ? `ক্লিপ 1/${clips.length} তৈরি হচ্ছে…` : `Rendering clip 1 of ${clips.length}…`,
      resultUrl: null,
      resultFile: null,
    });

    const tracks = [
      ...canvas.captureStream(proSettings.fps).getTracks(),
      ...(audioDestRef.current ? audioDestRef.current.stream.getTracks() : []),
    ];
    const stream = new MediaStream(tracks);
    const mimeType =
      ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) =>
        MediaRecorder.isTypeSupported(t)
      ) || 'video/webm';

    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: proSettings.quality * 5200,
    });
    const parts: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) parts.push(ev.data);
    };

    const finishedPromise = new Promise<void>((res) => {
      recorder.onstop = () => {
        isExportingRef.current = false;
        vid.pause();
        if (exportCancelRef.current) {
          res();
          return;
        }
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
        const baseType = mimeType.split(';')[0];
        const blob = new Blob(parts, { type: baseType });
        const url = URL.createObjectURL(blob);
        const file = new File([blob], `purono-reel-${Date.now()}.${ext}`, { type: baseType });

        // Auto-trigger download
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        a.click();

        setExportState({
          open: true,
          phase: 'done',
          progress: 100,
          statusText: t.exportReady,
          resultUrl: url,
          resultFile: file,
        });
        res();
      };
    });

    if (musicElRef.current) musicElRef.current.currentTime = 0;
    if (voiceElRef.current) voiceElRef.current.currentTime = 0;

    for (let i = 0; i < clips.length; i++) {
      if (exportCancelRef.current) break;
      exportClipIdxRef.current = i;
      setActiveClipIdx(i);
      setExportState((prev) => ({
        ...prev,
        statusText:
          lang === 'bn'
            ? `ক্লিপ ${i + 1}/${clips.length} রেন্ডার হচ্ছে…`
            : `Rendering clip ${i + 1} of ${clips.length}…`,
      }));
      await loadClipIntoPlayer(clips[i], clips[i].start, false);
      if (exportCancelRef.current) break;

      if (recorder.state === 'inactive') recorder.start(250);
      else if (recorder.state === 'paused') recorder.resume();

      await vid.play().catch(() => {});
      await new Promise<void>((res) => {
        exportClipResolveRef.current = res;
      });

      if (recorder.state === 'recording') recorder.pause();
      vid.pause();
    }

    if (recorder.state !== 'inactive') recorder.stop();
    await finishedPromise;
  }, [clips, ensureAudioGraph, lang, loadClipIntoPlayer, notify, proSettings.fps, proSettings.quality, t.exportReady]);

  const handleCancelExport = useCallback(() => {
    exportCancelRef.current = true;
    isExportingRef.current = false;
    exportClipResolveRef.current?.();
    exportClipResolveRef.current = null;
    videoElRef.current?.pause();
    setExportState((prev) => ({ ...prev, open: false, phase: 'config', progress: 0 }));
  }, []);

  // Direct Canvas Pointer Interactions (Drag Stickers / Caption with Center Snap + Swipe Filter + Double-Tap Play)
  const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0.05, Math.min(0.95, (e.clientX - r.left) / r.width)),
      y: Math.max(0.05, Math.min(0.95, (e.clientY - r.top) / r.height)),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isExportingRef.current) return;
    swipeStartXRef.current = e.clientX;
    const p = getNormPoint(e);

    const candidates: Array<{ dist: number; target: { type: 'caption' } | { type: 'sticker'; id: string } }> = [];
    for (const st of stickers) {
      candidates.push({ dist: Math.hypot(st.x - p.x, st.y - p.y), target: { type: 'sticker', id: st.id } });
    }
    if (textConfig.caption.trim()) {
      candidates.push({
        dist: Math.hypot(textConfig.x - p.x, textConfig.y - p.y),
        target: { type: 'caption' },
      });
    }
    candidates.sort((a, b) => a.dist - b.dist);

    if (candidates[0] && candidates[0].dist < 0.2) {
      dragTargetRef.current = candidates[0].target;
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      dragTargetRef.current = null;
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragTargetRef.current || isExportingRef.current) return;
    const p = getNormPoint(e);
    const snapX = Math.abs(p.x - 0.5) < 0.03;
    const snapY = Math.abs(p.y - 0.5) < 0.03;
    snapGuidesRef.current = { x: snapX, y: snapY };
    const nx = snapX ? 0.5 : p.x;
    const ny = snapY ? 0.5 : p.y;

    const target = dragTargetRef.current;
    if (target.type === 'caption') {
      setTextConfig((prev) => ({ ...prev, x: nx, y: ny }));
    } else {
      setStickers((prev) => prev.map((s) => (s.id === target.id ? { ...s, x: nx, y: ny } : s)));
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasDragging = Boolean(dragTargetRef.current);
    dragTargetRef.current = null;
    snapGuidesRef.current = { x: false, y: false };
    if (wasDragging || isExportingRef.current) return;

    const dx = e.clientX - swipeStartXRef.current;
    if (Math.abs(dx) > 55) {
      const nextFilter = (currentFilter + (dx < 0 ? 1 : FILTER_PRESETS.length - 1)) % FILTER_PRESETS.length;
      setCurrentFilter(nextFilter);
      const p = FILTER_PRESETS[nextFilter];
      notify(lang === 'bn' ? p.nameBn : p.nameEn);
      return;
    }
    if (e.timeStamp - lastTapRef.current < 300) {
      togglePlay();
    }
    lastTapRef.current = e.timeStamp;
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        handleSplit();
      } else if (e.key === 'ArrowLeft' && videoElRef.current) {
        const clip = clips[activeClipIdx];
        if (clip) videoElRef.current.currentTime = Math.max(clip.start, videoElRef.current.currentTime - 0.25);
      } else if (e.key === 'ArrowRight' && videoElRef.current) {
        const clip = clips[activeClipIdx];
        if (clip) videoElRef.current.currentTime = Math.min(clip.end, videoElRef.current.currentTime + 0.25);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeClipIdx, clips, handleRedo, handleSplit, handleUndo, togglePlay]);

  // Global drag & drop video files
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files?.length) {
      importVideoFiles(e.dataTransfer.files, clips.length > 0);
    }
  };

  const navItems: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'templates', label: t.tabTemplates, icon: LayoutGrid },
    { id: 'filters', label: t.tabFilters, icon: SunMedium },
    { id: 'effects', label: t.tabEffects, icon: Sparkles },
    { id: 'adjust', label: t.tabAdjust, icon: SlidersHorizontal },
    { id: 'text', label: t.tabText, icon: Type },
    { id: 'audio', label: t.tabAudio, icon: Music },
    { id: 'pro', label: t.tabPro, icon: Frame },
  ];

  const activeClip = clips[activeClipIdx];

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className="h-[100dvh] w-full flex flex-col bg-[#0b0b0f] text-[#f4f4f6] overflow-hidden"
    >
      {/* Top Studio Bar (Clean 3-Zone Contract) */}
      {!isFullscreen && (
        <header className="h-[52px] shrink-0 px-4 flex items-center justify-between gap-4 bg-[#111116] border-b border-white/[0.08]">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center shrink-0">
            <h1
              className={`whitespace-nowrap shrink-0 select-none ${
                lang === 'bn'
                  ? 'font-brand-bn text-2xl text-white leading-none pt-1'
                  : 'text-lg font-bold tracking-tight text-white'
              }`}
            >
              {t.brand}
            </h1>
          </div>

          {/* Zone 2: Clean Workspace Controls */}
          <div className="flex items-center gap-2 sm:gap-4 text-xs font-medium text-[#d4d4dc]">
            <label className="min-h-[36px] px-2.5 rounded-lg hover:bg-white/[0.07] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5 text-[#a1a1b0]" />
              <span className="hidden sm:inline">{t.import}</span>
              <input
                type="file"
                accept="video/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) importVideoFiles(e.target.files, false);
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="min-h-[36px] px-2.5 rounded-lg hover:bg-white/[0.07] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5 text-[#a1a1b0]" />
              <span className="hidden sm:inline">{t.camera}</span>
            </button>

            <button
              type="button"
              onClick={() => setLang((l) => (l === 'bn' ? 'en' : 'bn'))}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#1c1c24] hover:bg-[#262632] text-[11px] font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>
          </div>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={!clips.length}
              onClick={() => setExportState({ open: true, phase: 'config', progress: 0, statusText: '', resultUrl: null, resultFile: null })}
              className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#ff3b6b] hover:bg-[#ff527d] disabled:opacity-35 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-transform active:scale-[0.97] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.export}</span>
            </button>
          </div>
        </header>
      )}

      {/* Main Studio Body */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Desktop Left Navigation Rail */}
        {!isFullscreen && (
          <nav
            aria-label="Studio tools"
            className="hidden lg:flex flex-col w-[72px] shrink-0 bg-[#111116] border-r border-white/[0.08] py-2 gap-1 items-center"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-[58px] min-h-[54px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#ff3b6b]/15 text-[#ff3b6b]'
                      : 'text-[#8e8e9e] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Desktop Inspector Panel */}
        {!isFullscreen && (
          <aside className="hidden lg:flex flex-col w-[336px] xl:w-[372px] shrink-0 bg-[#131319] border-r border-white/[0.08] min-h-0">
            <div className="h-11 px-4 flex items-center justify-between border-b border-white/[0.06] shrink-0">
              <span className="text-xs font-semibold text-white">
                {navItems.find((n) => n.id === activeTab)?.label}
              </span>
              <span className="text-[11px] text-[#78788a] truncate max-w-[160px]">
                {lang === 'bn' ? FILTER_PRESETS[currentFilter].nameBn : FILTER_PRESETS[currentFilter].nameEn}
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <InspectorPanel
                lang={lang}
                activeTab={activeTab}
                hasClips={clips.length > 0}
                currentFilter={currentFilter}
                filterThumbs={filterThumbs}
                activeEffects={activeEffects}
                adjustments={adjustments}
                textConfig={textConfig}
                stickers={stickers}
                audioState={audioState}
                proSettings={proSettings}
                savedLooks={savedLooks}
                isRecordingVoice={isRecordingVoice}
                onSelectFilter={(idx) => setCurrentFilter(idx)}
                onToggleEffect={(key) =>
                  setActiveEffects((prev) => {
                    const next = new Set(prev);
                    if (next.has(key)) next.delete(key);
                    else next.add(key);
                    return next;
                  })
                }
                onClearEffects={() => setActiveEffects(new Set())}
                onChangeAdjustment={(k, v) => setAdjustments((prev) => ({ ...prev, [k]: v }))}
                onResetAdjustments={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
                onAutoEnhance={handleAutoEnhance}
                onApplyTemplate={applyTemplate}
                onAutoTemplate={handleAutoTemplate}
                onApplyQuickStyle={handleApplyQuickStyle}
                onSaveLook={handleSaveLook}
                onApplySavedLook={handleApplySavedLook}
                onDeleteSavedLook={handleDeleteSavedLook}
                onChangeText={(patch) => setTextConfig((prev) => ({ ...prev, ...patch }))}
                onAddSticker={(emoji) =>
                  setStickers((prev) => [
                    ...prev,
                    {
                      id: makeId(),
                      emoji,
                      x: 0.25 + Math.random() * 0.5,
                      y: 0.22 + Math.random() * 0.4,
                      scale: 1,
                    },
                  ])
                }
                onClearStickers={() => setStickers([])}
                onImportMusic={handleImportMusic}
                onGenerateDemoBeat={handleGenerateDemoBeat}
                onClearMusic={handleClearMusic}
                onToggleVoiceRec={handleToggleVoiceRec}
                onChangeAudioVol={handleChangeAudioVol}
                onBeatSync={handleBeatSync}
                onChangePro={(patch) => setProSettings((prev) => ({ ...prev, ...patch }))}
                onOpenCamera={() => setCameraOpen(true)}
                onSnapshot={handleSnapshot}
              />
            </div>
          </aside>
        )}

        {/* Center Cinema Stage + Bottom Timeline */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* Preview Viewport */}
          <div className="relative flex-1 min-h-0 bg-[#08080b] flex items-center justify-center p-3 sm:p-5 overflow-hidden">
            {clips.length === 0 && (
              <WelcomeStage
                lang={lang}
                isGeneratingDemo={isGeneratingDemo}
                onImportFiles={(f) => importVideoFiles(f, false)}
                onOpenCamera={() => setCameraOpen(true)}
                onLaunchDemo={handleLaunchDemo}
              />
            )}

            {/* Always-mounted WebGL Stage Canvas */}
            <canvas
              ref={glCanvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`${
                clips.length > 0 ? 'block' : 'hidden'
              } max-w-full max-h-full rounded-xl shadow-[0_18px_55px_rgba(0,0,0,0.65)] ring-1 ring-white/10 touch-none cursor-grab active:cursor-grabbing`}
            />

            {/* Floating Notification Toast */}
            {toast && (
              <div
                role="status"
                className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-white/15 text-xs font-medium text-white shadow-lg pointer-events-none z-20 whitespace-nowrap"
              >
                {toast}
              </div>
            )}

            {/* Exit Fullscreen Floating Button */}
            {isFullscreen && (
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="absolute top-4 right-4 min-h-[40px] px-3.5 rounded-xl bg-black/70 backdrop-blur-md border border-white/15 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer z-30"
              >
                <Minimize2 className="w-4 h-4" />
                <span>{lang === 'bn' ? 'ফিরুন' : 'Exit'}</span>
              </button>
            )}
          </div>

          {/* Transport Bar */}
          {clips.length > 0 && (
            <div className="h-12 shrink-0 px-3 sm:px-5 bg-[#0f0f14] border-t border-white/[0.06] flex items-center justify-between gap-3">
              {/* Left: Timecode */}
              <div className="flex items-center gap-2 text-xs font-mono-num text-[#a1a1b0] min-w-[92px]">
                <span className="text-white">{formatTimecode(currentTimeInClip)}</span>
                <span>/</span>
                <span>{formatTimecode(activeClip?.end || 0)}</span>
              </div>

              {/* Center: Play/Pause */}
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? t.pause : t.play}
                className="w-9 h-9 rounded-full bg-white text-[#0b0b0f] hover:bg-white/90 flex items-center justify-center transition-transform active:scale-95 cursor-pointer shadow"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>

              {/* Right: Quick Preview Utilities */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onPointerDown={() => setShowOriginal(true)}
                  onPointerUp={() => setShowOriginal(false)}
                  onPointerLeave={() => setShowOriginal(false)}
                  onPointerCancel={() => setShowOriginal(false)}
                  onContextMenu={(e) => e.preventDefault()}
                  title={t.original}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 select-none cursor-pointer transition-colors ${
                    showOriginal
                      ? 'bg-[#ff3b6b] text-white'
                      : 'bg-[#1c1c24] text-[#d4d4dc] hover:bg-[#262632]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline whitespace-nowrap">{t.original}</span>
                </button>

                <button
                  type="button"
                  onClick={handleRandomLook}
                  title={t.randomLook}
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1c1c24] hover:bg-[#262632] text-[#d4d4dc] flex items-center justify-center cursor-pointer"
                >
                  <Dices className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullscreen((f) => !f)}
                  title={t.fullscreen}
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-[#1c1c24] hover:bg-[#262632] text-[#d4d4dc] flex items-center justify-center cursor-pointer"
                >
                  {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {/* Multi-Track Timeline */}
          {!isFullscreen && clips.length > 0 && (
            <Timeline
              lang={lang}
              clips={clips}
              activeClipIdx={activeClipIdx}
              currentTimeInClip={currentTimeInClip}
              audioState={audioState}
              textConfig={textConfig}
              stickers={stickers}
              canUndo={historyPast.length > 0}
              canRedo={historyFuture.length > 0}
              onSelectClip={handleSelectClip}
              onScrubTimeline={handleScrubTimeline}
              onTrimClip={handleTrimClip}
              onSplit={handleSplit}
              onDuplicate={handleDuplicate}
              onMoveLeft={() => handleMove(-1)}
              onMoveRight={() => handleMove(1)}
              onDelete={handleDeleteClip}
              onChangeRate={handleChangeRate}
              onBeatSync={handleBeatSync}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onAddFiles={(f) => importVideoFiles(f, true)}
              onOpenCamera={() => setCameraOpen(true)}
              onJumpTab={(tab) => {
                setActiveTab(tab);
                setMobileSheetOpen(true);
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Collapsible Tool Sheet */}
      {!isFullscreen && mobileSheetOpen && (
        <div className="lg:hidden fixed inset-x-0 bottom-[58px] z-30 h-[44dvh] bg-[#131319] border-t border-white/15 rounded-t-2xl shadow-2xl flex flex-col">
          <div className="h-10 px-4 flex items-center justify-between border-b border-white/[0.08] shrink-0">
            <span className="text-xs font-semibold text-white">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="min-h-[34px] px-2.5 rounded-lg text-xs text-[#a1a1b0] hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
              <span>{lang === 'bn' ? 'বন্ধ' : 'Done'}</span>
            </button>
          </div>
          <div className="flex-1 min-h-0">
            <InspectorPanel
              lang={lang}
              activeTab={activeTab}
              hasClips={clips.length > 0}
              currentFilter={currentFilter}
              filterThumbs={filterThumbs}
              activeEffects={activeEffects}
              adjustments={adjustments}
              textConfig={textConfig}
              stickers={stickers}
              audioState={audioState}
              proSettings={proSettings}
              savedLooks={savedLooks}
              isRecordingVoice={isRecordingVoice}
              onSelectFilter={(idx) => setCurrentFilter(idx)}
              onToggleEffect={(key) =>
                setActiveEffects((prev) => {
                  const next = new Set(prev);
                  if (next.has(key)) next.delete(key);
                  else next.add(key);
                  return next;
                })
              }
              onClearEffects={() => setActiveEffects(new Set())}
              onChangeAdjustment={(k, v) => setAdjustments((prev) => ({ ...prev, [k]: v }))}
              onResetAdjustments={() => setAdjustments(DEFAULT_ADJUSTMENTS)}
              onAutoEnhance={handleAutoEnhance}
              onApplyTemplate={applyTemplate}
              onAutoTemplate={handleAutoTemplate}
              onApplyQuickStyle={handleApplyQuickStyle}
              onSaveLook={handleSaveLook}
              onApplySavedLook={handleApplySavedLook}
              onDeleteSavedLook={handleDeleteSavedLook}
              onChangeText={(patch) => setTextConfig((prev) => ({ ...prev, ...patch }))}
              onAddSticker={(emoji) =>
                setStickers((prev) => [
                  ...prev,
                  {
                    id: makeId(),
                    emoji,
                    x: 0.25 + Math.random() * 0.5,
                    y: 0.22 + Math.random() * 0.4,
                    scale: 1,
                  },
                ])
              }
              onClearStickers={() => setStickers([])}
              onImportMusic={handleImportMusic}
              onGenerateDemoBeat={handleGenerateDemoBeat}
              onClearMusic={handleClearMusic}
              onToggleVoiceRec={handleToggleVoiceRec}
              onChangeAudioVol={handleChangeAudioVol}
              onBeatSync={handleBeatSync}
              onChangePro={(patch) => setProSettings((prev) => ({ ...prev, ...patch }))}
              onOpenCamera={() => setCameraOpen(true)}
              onSnapshot={handleSnapshot}
            />
          </div>
        </div>
      )}

      {/* Mobile Bottom Thumb-Zone Navigation */}
      {!isFullscreen && (
        <nav
          aria-label="Mobile studio tools"
          className="lg:hidden h-[58px] pb-safe shrink-0 bg-[#111116] border-t border-white/[0.08] grid grid-cols-7 items-center px-1 z-40"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && mobileSheetOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (activeTab === item.id && mobileSheetOpen) {
                    setMobileSheetOpen(false);
                  } else {
                    setActiveTab(item.id);
                    setMobileSheetOpen(true);
                  }
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-lg cursor-pointer ${
                  active ? 'text-[#ff3b6b]' : 'text-[#9c9cae]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span className="text-[10px] font-medium leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Full-Screen Live WebGL Film Camera Modal */}
      <CameraModal
        open={cameraOpen}
        lang={lang}
        onClose={() => setCameraOpen(false)}
        onCaptureVideo={(file) => importVideoFiles([file], clips.length > 0)}
      />

      {/* Pro Export Studio Modal */}
      <ExportModal
        lang={lang}
        state={exportState}
        proSettings={proSettings}
        clipCount={clips.length}
        totalDuration={totalDuration}
        onChangePro={(patch) => setProSettings((prev) => ({ ...prev, ...patch }))}
        onStartRender={handleStartExport}
        onClose={() => setExportState((prev) => ({ ...prev, open: false, phase: 'config' }))}
        onCancelRender={handleCancelExport}
      />
    </div>
  );
}
