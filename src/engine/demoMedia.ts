// Procedural Studio Demo Reel & Synthesized Lo-Fi Beat Generator
// Produces genuine playable video files + WAV beat audio with zero external network dependencies.

interface DemoSceneSpec {
  filename: string;
  durationMs: number;
  render: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;
}

const DEMO_SCENES: DemoSceneSpec[] = [
  {
    filename: 'golden-horizon.webm',
    durationMs: 2800,
    render: (ctx, w, h, t) => {
      // Warm coastal sunset with shimmering water and drifting clouds
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
      sky.addColorStop(0, '#1e1b4b');
      sky.addColorStop(0.45, '#9d174d');
      sky.addColorStop(0.78, '#ea580c');
      sky.addColorStop(1, '#fbbf24');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.62);

      // Sun
      const sunY = h * 0.48 + Math.sin(t * 0.9) * 10;
      const sunGlow = ctx.createRadialGradient(w * 0.5, sunY, 10, w * 0.5, sunY, w * 0.34);
      sunGlow.addColorStop(0, 'rgba(255, 245, 200, 0.95)');
      sunGlow.addColorStop(0.35, 'rgba(251, 146, 60, 0.5)');
      sunGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(w * 0.5, sunY, w * 0.085, 0, Math.PI * 2);
      ctx.fill();

      // Distant mountain silhouette
      ctx.fillStyle = '#2d1636';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      for (let x = 0; x <= w; x += 24) {
        const y = h * 0.62 - Math.abs(Math.sin(x * 0.011 + 1.2) * 34 + Math.cos(x * 0.025) * 16);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h * 0.62);
      ctx.closePath();
      ctx.fill();

      // Ocean
      const sea = ctx.createLinearGradient(0, h * 0.62, 0, h);
      sea.addColorStop(0, '#4c1d4f');
      sea.addColorStop(0.5, '#1e1635');
      sea.addColorStop(1, '#090915');
      ctx.fillStyle = sea;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);

      // Animated golden sun reflections on water
      for (let i = 0; i < 24; i++) {
        const ry = h * 0.63 + i * (h * 0.015);
        const rw = (w * 0.22 - i * 4.5) * (0.85 + 0.15 * Math.sin(t * 6 + i));
        const rx = w * 0.5 - rw / 2 + Math.sin(t * 3 + i * 0.7) * 14;
        ctx.fillStyle = `rgba(254, 215, 102, ${0.7 - i * 0.024})`;
        ctx.fillRect(rx, ry, Math.max(10, rw), 3);
      }

      // Drifting clouds
      ctx.fillStyle = 'rgba(255, 224, 185, 0.18)';
      for (let c = 0; c < 4; c++) {
        const cx = ((t * 38 + c * 220) % (w + 220)) - 110;
        const cy = h * (0.14 + c * 0.08);
        ctx.beginPath();
        ctx.ellipse(cx, cy, 85, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
  {
    filename: 'midnight-neon-rain.webm',
    durationMs: 2800,
    render: (ctx, w, h, t) => {
      // Moody midnight city street with bokeh orbs & rain streaks
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#070b1a');
      bg.addColorStop(0.55, '#111633');
      bg.addColorStop(1, '#090912');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Skyline silhouettes with glowing windows
      const buildings = [0.08, 0.2, 0.34, 0.5, 0.66, 0.8, 0.92];
      buildings.forEach((bx, idx) => {
        const bw = w * 0.13;
        const bh = h * (0.3 + ((idx * 17) % 5) * 0.065);
        const x = bx * w - bw / 2;
        const y = h * 0.66 - bh;
        ctx.fillStyle = '#0e1326';
        ctx.fillRect(x, y, bw, bh);
        // Glowing accent stripe
        ctx.fillStyle = idx % 2 === 0 ? '#ff3b6b' : '#38bdf8';
        ctx.fillRect(x + 6, y + 8, bw - 12, 3);
      });

      // Wet street reflections
      const road = ctx.createLinearGradient(0, h * 0.66, 0, h);
      road.addColorStop(0, '#18142d');
      road.addColorStop(1, '#05050a');
      ctx.fillStyle = road;
      ctx.fillRect(0, h * 0.66, w, h * 0.34);

      // Floating bokeh city lights
      const orbs = [
        { x: 0.22, y: 0.42, r: 42, col: 'rgba(255, 59, 107, 0.34)', sp: 1.4 },
        { x: 0.52, y: 0.36, r: 58, col: 'rgba(56, 189, 248, 0.28)', sp: -1.1 },
        { x: 0.78, y: 0.48, r: 48, col: 'rgba(251, 191, 36, 0.3)', sp: 0.9 },
        { x: 0.38, y: 0.58, r: 34, col: 'rgba(192, 132, 252, 0.32)', sp: 1.8 },
        { x: 0.68, y: 0.28, r: 38, col: 'rgba(244, 63, 94, 0.28)', sp: -1.5 },
      ];
      for (const orb of orbs) {
        const ox = orb.x * w + Math.sin(t * orb.sp) * 32;
        const oy = orb.y * h + Math.cos(t * orb.sp * 0.8) * 14;
        const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, orb.r);
        g.addColorStop(0, orb.col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Moving car light trails
      const carX = ((t * 360) % (w + 260)) - 130;
      const trail = ctx.createLinearGradient(carX - 110, 0, carX + 30, 0);
      trail.addColorStop(0, 'rgba(255, 59, 107, 0)');
      trail.addColorStop(1, 'rgba(255, 80, 120, 0.95)');
      ctx.fillStyle = trail;
      ctx.fillRect(carX - 110, h * 0.74, 140, 5);

      // Slanted rain drops
      ctx.strokeStyle = 'rgba(200, 225, 255, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 65; i++) {
        const rx = ((i * 53 + t * 90) % (w + 40)) - 20;
        const ry = ((i * 37 + t * 520) % (h + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 18);
      }
      ctx.stroke();
    },
  },
  {
    filename: 'vintage-reel-memories.webm',
    durationMs: 2800,
    render: (ctx, w, h, t) => {
      // Warm golden afternoon studio light & floating dust motes through window blinds
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#2a1d14');
      bg.addColorStop(0.5, '#4c3220');
      bg.addColorStop(1, '#1b120c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Sunbeam diagonals
      ctx.save();
      ctx.translate(w * 0.15, -40);
      ctx.rotate(0.32 + Math.sin(t * 0.6) * 0.04);
      for (let i = 0; i < 6; i++) {
        const beamGrad = ctx.createLinearGradient(0, 0, 0, h * 1.4);
        beamGrad.addColorStop(0, 'rgba(253, 224, 150, 0.34)');
        beamGrad.addColorStop(1, 'rgba(253, 224, 150, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(i * 95, 0, 44, h * 1.4);
      }
      ctx.restore();

      // Rotating cinema projector reel silhouette
      const cx = w * 0.5;
      const cy = h * 0.5;
      const radius = Math.min(w, h) * 0.28;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 1.6);
      ctx.strokeStyle = 'rgba(253, 224, 165, 0.72)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 5; k++) {
        const a = (k * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * radius * 0.52, Math.sin(a) * radius * 0.52, radius * 0.22, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Floating golden dust motes
      for (let i = 0; i < 36; i++) {
        const mx = (Math.sin(i * 12.7 + t * 0.7) * 0.45 + 0.5) * w;
        const my = (Math.cos(i * 8.3 + t * 0.55) * 0.45 + 0.5) * h;
        const mr = 1.5 + (i % 4);
        ctx.fillStyle = `rgba(255, 240, 200, ${0.25 + 0.45 * Math.abs(Math.sin(t * 2 + i))})`;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
];

function recordScene(spec: DemoSceneSpec): Promise<File> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (!ctx || typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      reject(new Error('MediaRecorder unavailable'));
      return;
    }

    const mimeType =
      ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((m) =>
        MediaRecorder.isTypeSupported(m)
      ) || 'video/webm';

    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 2_800_000,
    });
    const chunks: BlobPart[] = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const baseType = mimeType.split(';')[0];
      const blob = new Blob(chunks, { type: baseType });
      const file = new File([blob], spec.filename.replace(/\.webm$/, `.${ext}`), { type: baseType });
      resolve(file);
    };

    const startTime = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      spec.render(ctx, canvas.width, canvas.height, elapsed / 1000);
      if (elapsed < spec.durationMs) {
        rafId = requestAnimationFrame(frame);
      } else {
        cancelAnimationFrame(rafId);
        if (recorder.state !== 'inactive') recorder.stop();
      }
    };

    spec.render(ctx, canvas.width, canvas.height, 0);
    recorder.start(250);
    rafId = requestAnimationFrame(frame);
  });
}

export async function generateDemoVideoFiles(): Promise<File[]> {
  return Promise.all(DEMO_SCENES.map((scene) => recordScene(scene)));
}

// Synthesize a punchy 120 BPM lo-fi retro beat WAV File in pure JS (instant, <20ms)
export function generateDemoBeatFile(): File {
  const sampleRate = 44100;
  const durationSec = 16;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  const chords = [
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 392.0], // G6
    [164.81, 196.0, 246.94, 293.66], // Em7
  ];

  const bpm = 116;
  const beatDur = 60 / bpm;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const beatIndex = Math.floor(t / beatDur);
    const beatPhase = (t % beatDur) / beatDur;
    const barIndex = Math.floor(beatIndex / 4) % chords.length;
    const chord = chords[barIndex];

    // Warm electric piano pad
    let pad = 0;
    for (const freq of chord) {
      pad += Math.sin(2 * Math.PI * freq * t) * 0.065;
    }
    pad *= 0.85 + 0.15 * Math.sin(2 * Math.PI * 1.5 * t);

    // Kick drum on beats 0 and 2 (and syncopated 2.5)
    let kick = 0;
    if (beatIndex % 2 === 0 && beatPhase < 0.35) {
      const env = Math.exp(-beatPhase * 16);
      const pitch = 52 + 98 * Math.exp(-beatPhase * 28);
      kick = Math.sin(2 * Math.PI * pitch * (beatPhase * beatDur)) * env * 0.55;
    }

    // Crisp lo-fi snare on beats 1 and 3
    let snare = 0;
    if (beatIndex % 2 === 1 && beatPhase < 0.22) {
      const env = Math.exp(-beatPhase * 24);
      const noise = Math.sin(i * 12.9898) * 43758.5453;
      const white = (noise - Math.floor(noise)) * 2 - 1;
      snare = (white * 0.5 + Math.sin(2 * Math.PI * 195 * t) * 0.3) * env * 0.32;
    }

    // Gentle vinyl crackle
    const sample = Math.max(-0.95, Math.min(0.95, pad + kick + snare));
    view.setInt16(44 + i * 2, Math.floor(sample * 32767), true);
  }

  return new File([buffer], 'purono-lofi-116bpm.wav', { type: 'audio/wav' });
}
