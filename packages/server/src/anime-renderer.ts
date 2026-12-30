import { spawn } from 'node:child_process';
import { mkdir, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';

export type AnimeRenderOptions = { script: string; outputDir: string; projectRoot?: string; durationSeconds?: number; width?: number; height?: number; fps?: number };
export type AnimeRenderResult = { status: 'rendered'; outputPath: string; scenes: number; durationSeconds: number; width: number; height: number; fps: number; codec: 'h264'; audio: 'silent-track'; style: 'procedural-2d'; fileSizeBytes: number; verified: true };

function sceneColour(text: string): string {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  const hue = (hash >>> 0) % 360;
  const rgb = [0, 1, 2].map(offset => {
    const h = ((hue + offset * 34) % 360) / 60;
    const x = 0.18 + 0.13 * (1 - Math.abs((h % 2) - 1));
    const values = h < 1 ? [0.31, x, 0.18] : h < 2 ? [x, 0.31, 0.18] : h < 3 ? [0.18, 0.31, x] : h < 4 ? [0.18, x, 0.31] : h < 5 ? [x, 0.18, 0.31] : [0.31, 0.18, x];
    return Math.round(values[offset]! * 255).toString(16).padStart(2, '0');
  });
  return '0x' + rgb.join('');
}

export function splitAnimeScenes(script: string): string[] {
  const parts = script.split(/\n\s*\n|(?<=[.!?])\s+(?=[A-Z])/u).map(part => part.trim()).filter(Boolean);
  return (parts.length ? parts : [script.trim()]).slice(0, 24);
}

export function buildAnimeFilterGraph(sceneCount: number, _duration: number, width: number, height: number, _fps: number, _labels: string[]): string {
  const filters: string[] = [];
  const torsoW = Math.round(width * 0.10), torsoH = Math.round(height * 0.20);
  const headW = Math.round(width * 0.076), headH = Math.round(height * 0.095);
  const hairW = Math.round(width * 0.09), hairH = Math.round(height * 0.035);
  const eyeW = Math.max(3, Math.round(width * 0.014)), eyeH = Math.max(2, Math.round(height * 0.012));
  const swordW = Math.round(width * 0.22), swordH = Math.max(3, Math.round(height * 0.012));
  for (let index = 0; index < sceneCount; index++) {
    const x = "(" + (width - 150) / 2 + ")+sin(t*1.6)*" + width * 0.22;
    const y = height * 0.48 + "+sin(t*3)*" + height * 0.025;
    const parts = [
      "drawbox=x=0:y=" + Math.round(height * 0.72) + ":w=" + width + ":h=" + Math.round(height * 0.28) + ":color=0x080d1b@0.88:t=fill",
      "drawbox=x='" + x + "':y='" + y + "':w=" + torsoW + ":h=" + torsoH + ":color=0x111827:t=fill",
      "drawbox=x='" + x + "+" + Math.round(width * 0.012) + "':y='" + y + "-" + Math.round(height * 0.10) + "':w=" + headW + ":h=" + headH + ":color=0xf1c7ad:t=fill",
      "drawbox=x='" + x + "-" + Math.round(width * 0.006) + "':y='" + y + "-" + Math.round(height * 0.115) + "':w=" + hairW + ":h=" + hairH + ":color=0x101827:t=fill",
      "drawbox=x='" + x + "+" + Math.round(width * 0.018) + "':y='" + y + "-" + Math.round(height * 0.055) + "':w=" + eyeW + ":h=" + eyeH + ":color=0x111827:t=fill",
      "drawbox=x='" + x + "+" + Math.round(width * 0.065) + "':y='" + y + "-" + Math.round(height * 0.055) + "':w=" + eyeW + ":h=" + eyeH + ":color=0x111827:t=fill",
      "drawbox=x='" + x + "+" + Math.round(width * 0.08) + "':y='" + y + "+" + Math.round(height * 0.045) + "':w=" + swordW + ":h=" + swordH + ":color=0xb9d9ff@0.8:t=fill",
      "drawbox=x='abs(sin(t*2.7+" + index + "))*" + width + "':y='abs(sin(t*1.9+" + index + "))*" + Math.round(height * 0.7) + "':w=4:h=4:color=white@0.8:t=fill",
      "drawbox=x='abs(sin(t*1.7+" + (index + 3) + "))*" + width + "':y='abs(sin(t*2.3+" + (index + 5) + "))*" + Math.round(height * 0.7) + "':w=3:h=3:color=0x8bd5ff@0.8:t=fill"
    ];
    filters.push("[" + index + ":v]" + parts.join(",") + ",format=yuv420p[v" + index + "]");
  }
  filters.push(Array.from({ length: sceneCount }, (_, index) => "[v" + index + "]").join("") + "concat=n=" + sceneCount + ":v=1:a=0[outv]");
  return filters.join(";");
}

function runFfprobe(outputPath: string, widthExpected: number, heightExpected: number): Promise<{ duration: number; videoCodec: string; audioCodec: string; width: number; height: number }> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.env.NAAZ_FFPROBE_PATH || 'ffprobe', ['-v','error','-show_entries','format=duration:stream=codec_name,codec_type,width,height','-of','json',outputPath], { stdio: ['ignore','pipe','pipe'], windowsHide: true });
    let stdout = '', stderr = '';
    child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000); });
    child.once('error', error => reject(new Error('ffprobe could not start: ' + error.message + '. Install ffprobe and ensure it is on PATH, or set NAAZ_FFPROBE_PATH.')));
    child.once('close', code => {
      if (code !== 0) { reject(new Error('ffprobe failed: ' + stderr)); return; }
      try {
        const data = JSON.parse(stdout) as { format?: { duration?: string }; streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number }> };
        const video = data.streams?.find(stream => stream.codec_type === 'video');
        const audio = data.streams?.find(stream => stream.codec_type === 'audio');
        const duration = Number(data.format?.duration);
        if (!video || !audio || !Number.isFinite(duration) || duration <= 0 || video.codec_name !== 'h264' || video.width !== widthExpected || video.height !== heightExpected) throw new Error('MP4 verification failed: expected H.264 video, audio stream, duration and requested dimensions.');
        resolvePromise({ duration, videoCodec: video.codec_name ?? '', audioCodec: audio.codec_name ?? '', width: video.width ?? 0, height: video.height ?? 0 });
      } catch (error) { reject(error); }
    });
  });
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.env.NAAZ_FFMPEG_PATH || 'ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-12000); });
    child.once('error', error => reject(new Error('FFmpeg could not start: ' + error.message + '. Install FFmpeg and ensure it is on PATH, or set NAAZ_FFMPEG_PATH.')));
    child.once('close', code => code === 0 ? resolvePromise() : reject(new Error('FFmpeg exited with code ' + code + ': ' + stderr.slice(-4000))));
  });
}

export async function renderAnimeVideo(options: AnimeRenderOptions): Promise<AnimeRenderResult> {
  const script = options.script.trim();
  if (script.length < 20) throw new Error('Provide a script with at least 20 characters.');
  const duration = Math.max(5, Math.min(600, Math.round(options.durationSeconds ?? 30)));
  const width = options.width ?? 1280, height = options.height ?? 720, fps = options.fps ?? 24;
  if (![640, 854, 1280, 1920].includes(width) || ![360, 480, 720, 1080].includes(height)) throw new Error('Unsupported output dimensions.');
  if (fps !== 24 && fps !== 30) throw new Error('FPS must be 24 or 30.');
  const scenes = splitAnimeScenes(script);
  const outputDir = resolve(options.outputDir), projectRoot = resolve(options.projectRoot ?? process.cwd());
  if (outputDir !== projectRoot && !outputDir.startsWith(projectRoot + sep)) throw new Error('Video output must stay inside the current project directory.');
  await mkdir(outputDir, { recursive: true });
  const outputPath = resolve(outputDir, 'anime-' + randomUUID().slice(0, 8) + '.mp4');
  const args: string[] = [];
  const sceneDuration = duration / scenes.length;
  for (const scene of scenes) args.push('-f', 'lavfi', '-i', 'color=c=' + sceneColour(scene) + ':s=' + width + 'x' + height + ':r=' + fps + ':d=' + sceneDuration.toFixed(4));
  const graph = buildAnimeFilterGraph(scenes.length, duration, width, height, fps, scenes);
  args.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000', '-filter_complex', graph, '-map', '[outv]', '-map', scenes.length + ':a', '-t', String(duration), '-r', String(fps), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-y', outputPath);
  await runFfmpeg(args);
  const info = await runFfprobe(outputPath, width, height);
  const file = await stat(outputPath);
  if (!file.isFile() || file.size < 1024 || Math.abs(info.duration - duration) > 1) throw new Error('Rendered MP4 failed file-size or duration verification.');
  return { status: 'rendered', outputPath, scenes: scenes.length, durationSeconds: info.duration, width: info.width, height: info.height, fps, codec: 'h264', audio: 'silent-track', style: 'procedural-2d', fileSizeBytes: file.size, verified: true };
}
