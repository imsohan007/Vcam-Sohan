import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, X } from 'lucide-react';
import { CAMERA_FILTERS } from '../data/presets';
import type { Lang } from '../types/editor';

interface CameraModalProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
  onCaptureVideo: (file: File) => void;
}

const CAM_VS = `
attribute vec2 p;
varying vec2 u;
void main() {
  u = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const CAM_FS = `
precision mediump float;
varying vec2 u;
uniform sampler2D t;
uniform float sat, con, bri, fade, time, vhs, mir;
uniform vec3 tint;

float rnd(vec2 c) {
  return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 q = u;
  if (mir > 0.5) q.x = 1.0 - q.x;
  q.x += vhs * sin(q.y * 90.0 + time * 8.0) * 0.0012;
  vec3 c = texture2D(t, q).rgb;
  c.r = mix(c.r, texture2D(t, q + vec2(0.004, 0.0)).r, vhs);
  c.b = mix(c.b, texture2D(t, q - vec2(0.004, 0.0)).b, vhs);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, sat);
  c = (c - 0.5) * con + 0.5 + bri;
  c *= tint;
  c = c * (1.0 - fade) + fade;
  c += (rnd(u + fract(floor(time * 18.0) * 0.137)) - 0.5) * 0.09;
  c *= 1.0 - 0.38 * smoothstep(0.32, 0.82, distance(u, vec2(0.5)));
  c *= 1.0 - vhs * 0.08 * step(0.5, fract(u.y * 240.0));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

export const CameraModal: React.FC<CameraModalProps> = ({
  open,
  lang,
  onClose,
  onCaptureVideo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recStartRef = useRef(0);
  const swipeXRef = useRef(0);

  const [started, setStarted] = useState(false);
  const [error, setError] = useState('');
  const [filterIdx, setFilterIdx] = useState(0);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [mode, setMode] = useState<'photo' | 'video'>('video');
  const [isRecording, setIsRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [flash, setFlash] = useState(false);
  const [toast, setToast] = useState('');

  const filterIdxRef = useRef(filterIdx);
  const facingRef = useRef(facing);
  filterIdxRef.current = filterIdx;
  facingRef.current = facing;

  const stopStream = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setIsRecording(false);
    setRecSec(0);
  };

  useEffect(() => {
    if (!open) {
      stopStream();
      setStarted(false);
      setError('');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });
    if (!gl) {
      setError(lang === 'bn' ? 'WebGL চালু হয়নি।' : 'WebGL unavailable.');
      return;
    }

    const prog = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, CAM_VS],
      [gl.FRAGMENT_SHADER, CAM_FS],
    ] as const) {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(prog, sh);
    }
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    const vid = document.createElement('video');
    vid.playsInline = true;
    vid.muted = true;
    videoRef.current = vid;

    let rafId = 0;
    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      if (vid.readyState < 2 || !vid.videoWidth) return;
      if (canvas.width !== vid.videoWidth || canvas.height !== vid.videoHeight) {
        canvas.width = vid.videoWidth;
        canvas.height = vid.videoHeight;
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, vid);
      const preset = CAMERA_FILTERS[filterIdxRef.current];
      const set1f = (n: string, v: number) => gl.uniform1f(gl.getUniformLocation(prog, n), v);
      set1f('sat', preset.sat);
      set1f('con', preset.con);
      set1f('bri', preset.bri);
      set1f('fade', preset.fade);
      set1f('time', now / 1000);
      set1f('vhs', preset.isVhs ? 1 : 0);
      set1f('mir', facingRef.current === 'user' ? 1 : 0);
      gl.uniform3f(gl.getUniformLocation(prog, 'tint'), preset.r, preset.g, preset.b);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (recorderRef.current && recorderRef.current.state === 'recording') {
        setRecSec(Math.floor((performance.now() - recStartRef.current) / 1000));
      }
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      stopStream();
    };
  }, [open, lang]);

  const startCamera = async (targetFacing = facing) => {
    setError('');
    try {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      const videoConstraint: MediaTrackConstraints = {
        facingMode: targetFacing,
        width: { ideal: 1280 },
        height: { ideal: 1280 },
      };
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: true });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint });
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStarted(true);
    } catch {
      setError(
        lang === 'bn'
          ? 'ক্যামেরা চালু হয়নি। ব্রাউজারে ক্যামেরার অনুমতি দিন।'
          : 'Camera permission denied or unavailable on this device.'
      );
    }
  };

  const handleFlip = () => {
    if (isRecording) return;
    const next = facing === 'user' ? 'environment' : 'user';
    setFacing(next);
    startCamera(next);
  };

  const handleShutter = () => {
    const canvas = canvasRef.current;
    if (!canvas || !streamRef.current) return;

    if (mode === 'photo') {
      setFlash(true);
      window.setTimeout(() => setFlash(false), 160);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `purono-photo-${Date.now()}.png`;
        a.click();
        setToast(lang === 'bn' ? 'ছবি সেভ হয়েছে' : 'Photo saved');
        window.setTimeout(() => setToast(''), 2000);
      });
      return;
    }

    if (!isRecording) {
      const mimeType =
        ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((t) =>
          MediaRecorder.isTypeSupported(t)
        ) || 'video/webm';
      const chunks: BlobPart[] = [];
      const outStream = new MediaStream([
        ...canvas.captureStream(30).getTracks(),
        ...streamRef.current.getAudioTracks(),
      ]);
      const rec = new MediaRecorder(outStream, { mimeType, videoBitsPerSecond: 6_000_000 });
      recStartRef.current = performance.now();
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        setIsRecording(false);
        setRecSec(0);
        const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
        const baseType = mimeType.split(';')[0];
        const blob = new Blob(chunks, { type: baseType });
        const file = new File([blob], `camera-reel-${Date.now()}.${ext}`, { type: baseType });
        onCaptureVideo(file);
        onClose();
      };
      recorderRef.current = rec;
      rec.start(250);
      setIsRecording(true);
    } else {
      recorderRef.current?.stop();
    }
  };

  if (!open) return null;

  const activePreset = CAMERA_FILTERS[filterIdx];

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          swipeXRef.current = e.clientX;
        }}
        onPointerUp={(e) => {
          const dx = e.clientX - swipeXRef.current;
          if (Math.abs(dx) > 45) {
            setFilterIdx((prev) => (prev + (dx < 0 ? 1 : CAMERA_FILTERS.length - 1)) % CAMERA_FILTERS.length);
          }
        }}
        className="fixed inset-0 w-full h-full object-cover touch-none"
      />

      {/* Shutter flash */}
      <div
        className={`fixed inset-0 bg-white pointer-events-none transition-opacity duration-150 z-20 ${
          flash ? 'opacity-90' : 'opacity-0'
        }`}
      />

      {/* Pre-start permission gate */}
      {!started && (
        <div className="fixed inset-0 z-30 bg-[#0b0b0f]/95 flex flex-col items-center justify-center p-6 text-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-[#ff3b6b] flex items-center justify-center">
            <Camera className="w-8 h-8 text-white" />
          </div>
          <div className="space-y-2 max-w-sm">
            <h2 className="text-2xl font-bold text-white">
              {lang === 'bn' ? 'পুরনো লাইভ ক্যামেরা' : 'Live Film Camera'}
            </h2>
            <p className="text-sm text-[#a1a1b0]">
              {error ||
                (lang === 'bn'
                  ? '১৯টি রিয়েল-টাইম ফিল্ম ফিল্টারে ভিডিও রেকর্ড করে সরাসরি টাইমলাইনে আনুন।'
                  : 'Shoot video or photos through 19 real-time WebGL film stocks directly into your timeline.')}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1c1c24] text-white text-sm font-medium cursor-pointer"
            >
              {lang === 'bn' ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={() => startCamera()}
              className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#ff3b6b] hover:bg-[#ff527d] text-white text-sm font-semibold cursor-pointer"
            >
              {lang === 'bn' ? 'ক্যামেরা চালু করুন' : 'Enable Camera'}
            </button>
          </div>
        </div>
      )}

      {/* Top HUD */}
      <div className="relative z-10 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/75 to-transparent">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] px-3.5 rounded-full bg-black/50 backdrop-blur-md text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>{lang === 'bn' ? 'এডিটর' : 'Editor'}</span>
        </button>

        <div className="text-sm font-semibold text-white drop-shadow">
          {lang === 'bn' ? activePreset.nameBn : activePreset.nameEn}
        </div>

        <div className="min-w-[72px] text-right font-mono-num text-xs font-semibold text-white">
          {isRecording ? (
            <span className="text-red-400">REC {recSec}s</span>
          ) : toast ? (
            <span className="text-emerald-300">{toast}</span>
          ) : null}
        </div>
      </div>

      {/* Bottom Controls */}
      <div className="mt-auto relative z-10 px-4 pt-6 pb-6 pb-safe bg-gradient-to-t from-black/85 via-black/45 to-transparent space-y-4">
        {/* Live filter chips */}
        <div className="flex gap-2 overflow-x-auto studio-scroll pb-1">
          {CAMERA_FILTERS.map((f, idx) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterIdx(idx)}
              className={`shrink-0 min-h-[36px] px-3.5 rounded-full text-xs font-medium backdrop-blur-md transition-colors cursor-pointer ${
                idx === filterIdx
                  ? 'bg-white text-[#0b0b0f]'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              {lang === 'bn' ? f.nameBn : f.nameEn}
            </button>
          ))}
        </div>

        {/* Mode, Shutter, Flip */}
        <div className="flex items-center justify-around max-w-md mx-auto">
          <div className="flex items-center gap-1 p-1 rounded-full bg-white/15 backdrop-blur-md">
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setMode('photo')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                mode === 'photo' ? 'bg-white text-black' : 'text-white'
              }`}
            >
              {lang === 'bn' ? 'ছবি' : 'Photo'}
            </button>
            <button
              type="button"
              disabled={isRecording}
              onClick={() => setMode('video')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                mode === 'video' ? 'bg-white text-black' : 'text-white'
              }`}
            >
              {lang === 'bn' ? 'ভিডিও' : 'Video'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleShutter}
            aria-label="Capture"
            className={`w-[74px] h-[74px] rounded-full border-4 border-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
              isRecording ? 'bg-red-600' : 'bg-white/25'
            }`}
          >
            {mode === 'video' && (
              <div
                className={`transition-all ${
                  isRecording ? 'w-6 h-6 rounded-md bg-white' : 'w-12 h-12 rounded-full bg-[#ff3b6b]'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={handleFlip}
            disabled={isRecording}
            aria-label="Flip camera"
            className="w-12 h-12 rounded-full bg-white/15 backdrop-blur-md text-white flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
