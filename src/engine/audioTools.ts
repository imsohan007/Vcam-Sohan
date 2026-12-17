export interface AudioAnalysisResult {
  waveform: number[];
  beatTimes: number[];
  duration: number;
}

export async function analyzeAudioFile(file: File, barCount = 96): Promise<AudioAnalysisResult> {
  const ctx = new AudioContext();
  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channel = audioBuffer.getChannelData(0);

    // 1. Downsample waveform into normalized amplitude bars
    const blockSize = Math.max(1, Math.floor(channel.length / barCount));
    const rawBars: number[] = [];
    let peakMax = 0.001;
    for (let i = 0; i < barCount; i++) {
      const start = i * blockSize;
      let sum = 0;
      const step = Math.max(1, Math.floor(blockSize / 64));
      let count = 0;
      for (let j = 0; j < blockSize && start + j < channel.length; j += step) {
        sum += Math.abs(channel[start + j]);
        count++;
      }
      const avg = count ? sum / count : 0;
      rawBars.push(avg);
      if (avg > peakMax) peakMax = avg;
    }
    const waveform = rawBars.map((v) => Math.max(0.1, Math.min(1, v / peakMax)));

    // 2. Energy-onset beat detector for Beat-Sync Auto-Edit
    const hop = Math.floor(audioBuffer.sampleRate * 0.05);
    const beatTimes: number[] = [0];
    const past: number[] = [];
    for (let i = 0; i + hop < channel.length && beatTimes.length < 24; i += hop) {
      let energy = 0;
      for (let j = i; j < i + hop; j++) {
        energy += channel[j] * channel[j];
      }
      const t = i / audioBuffer.sampleRate;
      const avg = past.reduce((a, b) => a + b, 0) / (past.length || 1);
      const gap = t - beatTimes[beatTimes.length - 1];
      if ((gap > 1.15 && energy > avg * 1.32) || gap > 2.9) {
        beatTimes.push(Number(t.toFixed(2)));
      }
      past.push(energy);
      if (past.length > 20) past.shift();
    }

    return {
      waveform,
      beatTimes,
      duration: audioBuffer.duration,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 4;
      URL.revokeObjectURL(url);
      resolve(dur);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read video duration'));
    };
    v.src = url;
  });
}

export async function generateClipFilmstrip(file: File, frames = 5): Promise<{ thumb: string; filmstrip: string[] }> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(file);
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';

    const cleanup = (result: { thumb: string; filmstrip: string[] }) => {
      URL.revokeObjectURL(url);
      resolve(result);
    };

    const timeout = window.setTimeout(() => cleanup({ thumb: '', filmstrip: [] }), 6000);

    v.onloadedmetadata = async () => {
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 3;
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 54;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        clearTimeout(timeout);
        cleanup({ thumb: '', filmstrip: [] });
        return;
      }

      const filmstrip: string[] = [];
      for (let i = 0; i < frames; i++) {
        const target = Math.min(dur - 0.05, Math.max(0.05, (dur * (i + 0.5)) / frames));
        await new Promise<void>((res) => {
          const onSeeked = () => {
            v.removeEventListener('seeked', onSeeked);
            res();
          };
          v.addEventListener('seeked', onSeeked, { once: true });
          v.currentTime = target;
        });
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        filmstrip.push(canvas.toDataURL('image/jpeg', 0.6));
      }
      clearTimeout(timeout);
      cleanup({ thumb: filmstrip[0] || '', filmstrip });
    };

    v.onerror = () => {
      clearTimeout(timeout);
      cleanup({ thumb: '', filmstrip: [] });
    };

    v.src = url;
  });
}
