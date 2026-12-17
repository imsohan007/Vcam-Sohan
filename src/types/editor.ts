export type Lang = 'bn' | 'en';

export type TabId = 'templates' | 'filters' | 'effects' | 'adjust' | 'text' | 'audio' | 'pro';

export type EffectKey =
  | 'glitch'
  | 'crt'
  | 'stat'
  | 'lines'
  | 'rgb'
  | 'roll'
  | 'flick'
  | 'shake'
  | 'dust'
  | 'burn'
  | 'pix'
  | 'mirror'
  | 'neg'
  | 'frame'
  | 'box'
  | 'zoom'
  | 'wave'
  | 'kal'
  | 'glow'
  | 'duo';

export type TextStyleType = 'plain' | 'retro' | 'neon' | 'box' | 'type' | 'cinema';

export type BackgroundMode = 'fill' | 'blur' | '#000' | '#fff' | '#181410';

export type TransitionType = '0,0,0' | '255,255,255' | '';

export interface FilterPreset {
  id: number;
  nameBn: string;
  nameEn: string;
  category: 'vintage' | 'cinema' | 'vivid' | 'mono';
  sat: number;
  con: number;
  bri: number;
  r: number;
  g: number;
  b: number;
  fade: number;
  isVhs?: boolean;
}

export interface EffectDef {
  key: EffectKey;
  nameBn: string;
  nameEn: string;
  category: 'retro' | 'glitch' | 'lens' | 'frame';
  swatch: string;
}

export interface Adjustments {
  strength: number; // 0..100
  light: number; // 0..100 (50 neutral)
  contrast: number; // 0..100 (50 neutral)
  saturation: number; // 0..100 (50 neutral)
  warmth: number; // 0..100 (50 neutral)
  grain: number; // 0..100
  vignette: number; // 0..100
  scratch: number; // 0..100
  leak: number; // 0..100
  wipe: number; // 0..100 (before/after split)
}

export interface ClipItem {
  id: string;
  file: File;
  url: string;
  name: string;
  duration: number;
  start: number;
  end: number;
  rate: number;
  thumb?: string;
  filmstrip?: string[];
}

export interface StickerItem {
  id: string;
  emoji: string;
  x: number; // 0..1
  y: number; // 0..1
  scale: number; // 0.6..2.2
}

export interface TextOverlayConfig {
  introTitle: string;
  caption: string;
  style: TextStyleType;
  color: string;
  size: number; // 40..140
  x: number; // 0..1
  y: number; // 0..1
}

export interface TemplateDef {
  id: string;
  nameBn: string;
  nameEn: string;
  gradient: [string, string];
  badgeBn: string;
  badgeEn: string;
  filterIndex: number;
  effects: EffectKey[];
  recOverlay: boolean;
  ratio: number;
  bg: BackgroundMode;
  introTitleBn: string;
  introTitleEn: string;
  stickers: string[];
  transition: TransitionType;
  grain: number;
  vignette: number;
  scratch: number;
  leak: number;
}

export interface QuickStyleDef {
  id: string;
  nameBn: string;
  nameEn: string;
  filterIndex: number;
  effects: EffectKey[];
  recOverlay: boolean;
}

export interface SavedLook {
  id: string;
  name: string;
  filterIndex: number;
  effects: EffectKey[];
  adjustments: Adjustments;
  createdAt: number;
}

export interface AudioTrackState {
  musicFile: File | null;
  musicName: string;
  musicUrl: string | null;
  musicVolume: number; // 0..100
  videoVolume: number; // 0..100
  voiceVolume: number; // 0..100
  voiceUrl: string | null;
  waveform: number[];
  beatTimes: number[];
}

export interface ProSettings {
  ratio: number; // 0 = original, 0.5625 = 9:16, 1 = 1:1, 0.8 = 4:5, 1.7778 = 16:9
  bg: BackgroundMode;
  quality: 720 | 1280 | 1920;
  fps: 30 | 60;
  transition: TransitionType;
  recOverlay: boolean;
}
