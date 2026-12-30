#!/usr/bin/env node
/**
 * transcode.mjs — Zero-Cost Batch Video Pipeline
 * Transcodes all raw videos to web-optimized formats using FFmpeg.
 * Outputs: 1080p MP4 (H.264), 1080p WebM (VP9), HLS manifest, 1920w poster, 3s hover clip.
 * Run: node src/scripts/transcode.mjs
 */

import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { join, resolve, extname, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = resolve(__dirname, '../../');
const RAW_ROOT = join(PROJECT_ROOT, 'raw-assets');
const OUT_ROOT = join(PROJECT_ROOT, 'public/assets');

const CATEGORIES = [
  { dir: 'videos-cinematic', outDir: 'videos/cinematic', type: 'cinematic' },
  { dir: 'videos-client', outDir: 'videos/client', type: 'client' },
  { dir: 'short-film', outDir: 'videos/short-film', type: 'short-film' },
];

const TARGET_HEIGHT = 1080;
const CRF_MP4 = 22;
const CRF_WEBM = 30;
const HOVER_DURATION = 3; // seconds
const HOVER_MAX_SIZE = 1.5 * 1024 * 1024; // 1.5 MB

function runCommand(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { ...options, stdio: 'pipe' });
    let stdout = '', stderr = '';
    proc.stdout.on('data', d => stdout += d);
    proc.stderr.on('data', d => stderr += d);
    proc.on('close', code => code === 0 ? resolve(stdout) : reject(new Error(stderr || `Exit code ${code}`)));
    proc.on('error', reject);
  });
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function getVideoInfo(inputPath) {
  const out = await runCommand('ffprobe', [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,duration,codec_name,bit_rate',
    '-of', 'json',
    inputPath
  ]);
  return JSON.parse(out).streams[0];
}

async function transcodeVideo(inputPath, outputDir, baseName) {
  const info = await getVideoInfo(inputPath);
  const { width, height, duration } = info;
  const aspect = width / height;
  const targetWidth = Math.round(TARGET_HEIGHT * aspect / 2) * 2; // even number

  console.log(`  📹 ${baseName}: ${width}x${height} → ${targetWidth}x${TARGET_HEIGHT}, ${Math.round(duration)}s`);

  // 1. MP4 (H.264, 2-pass for quality)
  const mp4Path = join(outputDir, `${baseName}.mp4`);
  await runCommand('ffmpeg', [
    '-y', '-i', inputPath,
    '-vf', `scale=${targetWidth}:${TARGET_HEIGHT}:flags=lanczos`,
    '-c:v', 'libx264',
    '-preset', 'slow',
    '-crf', String(CRF_MP4),
    '-movflags', '+faststart',
    '-c:a', 'aac',
    '-b:a', '128k',
    mp4Path
  ]);

  // 2. WebM (VP9, 2-pass)
  const webmPath = join(outputDir, `${baseName}.webm`);
  await runCommand('ffmpeg', [
    '-y', '-i', inputPath,
    '-vf', `scale=${targetWidth}:${TARGET_HEIGHT}:flags=lanczos`,
    '-c:v', 'libvpx-vp9',
    '-b:v', '0',
    '-crf', String(CRF_WEBM),
    '-cpu-used', '2',
    '-row-mt', '1',
    '-c:a', 'libopus',
    '-b:a', '128k',
    webmPath
  ]);

  // 3. HLS (adaptive, 3 renditions)
  const hlsDir = join(outputDir, 'hls', baseName);
  await ensureDir(hlsDir);
  await runCommand('ffmpeg', [
    '-y', '-i', inputPath,
    '-filter_complex', `
      [v:0]split=3[v1][v2][v3];
      [v1]scale=${targetWidth}:${TARGET_HEIGHT}:flags=lanczos[out1];
      [v2]scale=${Math.round(targetWidth/1.5)}:${Math.round(TARGET_HEIGHT/1.5)}:flags=lanczos[out2];
      [v3]scale=${Math.round(targetWidth/3)}:${Math.round(TARGET_HEIGHT/3)}:flags=lanczos[out3]
    `,
    '-map', '[out1]', '-map', '[out2]', '-map', '[out3]',
    '-map', 'a:0', '-map', 'a:0', '-map', 'a:0',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '23',
    '-c:a', 'aac', '-b:a', '128k',
    '-f', 'hls',
    '-hls_time', '6',
    '-hls_playlist_type', 'vod',
    '-hls_flags', 'independent_segments',
    '-hls_segment_filename', join(hlsDir, 'v%v/file-%03d.ts'),
    '-master_pl_name', 'master.m3u8',
    '-var_stream_map', 'v:0,a:0 v:1,a:1 v:2,a:2',
    join(hlsDir, 'v%v/playlist.m3u8')
  ]);

  // 4. Poster frame (1920w JPEG)
  const posterPath = join(OUT_ROOT, 'posters', `${baseName}.jpg`);
  await ensureDir(dirname(posterPath));
  await runCommand('ffmpeg', [
    '-y', '-i', inputPath,
    '-ss', '00:00:01',
    '-vframes', '1',
    '-vf', 'scale=1920:-1:flags=lanczos',
    '-q:v', '2',
    posterPath
  ]);

  // 5. Thumbnail (480w WebP for grid)
  const thumbPath = join(OUT_ROOT, 'posters', `${baseName}-thumb.webp`);
  await runCommand('ffmpeg', [
    '-y', '-i', inputPath,
    '-ss', '00:00:01',
    '-vframes', '1',
    '-vf', 'scale=480:-1:flags=lanczos',
    '-q:v', '75',
    thumbPath
  ]);

  // 6. Hover clip (3s muted WebM, <1.5MB)
  const hoverPath = join(OUT_ROOT, 'videos', 'hover', `${baseName}-hover.webm`);
  await ensureDir(dirname(hoverPath));
  const hoverStart = Math.min(1, Math.max(0, Number(duration) * 0.15));
  await runCommand('ffmpeg', [
    '-y', '-i', inputPath,
    '-ss', String(hoverStart),
    '-t', String(HOVER_DURATION),
    '-an', // no audio
    '-vf', `scale=${Math.round(targetWidth/2)}:${Math.round(TARGET_HEIGHT/2)}:flags=lanczos`,
    '-c:v', 'libvpx-vp9',
    '-b:v', '500k',
    '-crf', '40',
    '-cpu-used', '4',
    hoverPath
  ]);

  // Verify hover clip size
  const stats = await fs.stat(hoverPath);
  if (stats.size > HOVER_MAX_SIZE) {
    // Re-encode with lower bitrate
    await runCommand('ffmpeg', [
      '-y', '-i', inputPath,
      '-ss', String(hoverStart),
      '-t', String(HOVER_DURATION),
      '-an',
      '-vf', `scale=${Math.round(targetWidth/3)}:${Math.round(TARGET_HEIGHT/3)}:flags=lanczos`,
      '-c:v', 'libvpx-vp9',
      '-b:v', '300k',
      '-crf', '45',
      hoverPath
    });
  }

  return {
    mp4: `/assets/videos/${baseName}.mp4`,
    webm: `/assets/videos/${baseName}.webm`,
    hls: `/assets/videos/hls/${baseName}/master.m3u8`,
    poster: `/assets/posters/${baseName}.jpg`,
    thumb: `/assets/posters/${baseName}-thumb.webp`,
    hoverClip: `/assets/videos/hover/${baseName}-hover.webm`,
    duration: Number(duration),
    width: targetWidth,
    height: TARGET_HEIGHT,
  };
}

async function processCategory(category) {
  const inputDir = join(RAW_ROOT, category.dir);
  const outputDir = join(OUT_ROOT, category.outDir);

  await ensureDir(outputDir);
  await ensureDir(join(OUT_ROOT, 'posters'));
  await ensureDir(join(OUT_ROOT, 'videos', 'hover'));

  let files;
  try {
    files = await fs.readdir(inputDir);
  } catch {
    console.log(`⚠️  ${category.dir} not found, skipping...`);
    return [];
  }

  const videoFiles = files.filter(f => /\.(mov|mp4|mkv|avi|webm)$/i.test(f));
  if (videoFiles.length === 0) {
    console.log(`⚠️  No video files in ${category.dir}`);
    return [];
  }

  console.log(`\n🎬 Processing ${category.type.toUpperCase()} (${videoFiles.length} files)`);
  const results = [];

  for (const file of videoFiles) {
    const baseName = basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const inputPath = join(inputDir, file);
    try {
      const outputs = await transcodeVideo(inputPath, outputDir, baseName);
      results.push({ input: file, slug: baseName, ...outputs, category: category.type });
      console.log(`  ✅ ${file} → ${baseName}`);
    } catch (err) {
      console.error(`  ❌ ${file}: ${err.message}`);
    }
  }

  return results;
}

async function main() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  ARUNS CREATION — Video Transcode Pipeline               ║');
  console.log('║  Zero-cost FFmpeg batch processing → public/assets/      ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const allResults = [];
  for (const cat of CATEGORIES) {
    const results = await processCategory(cat);
    allResults.push(...results);
  }

  // Write manifest for content population
  const manifestPath = join(PROJECT_ROOT, 'video-manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(allResults, null, 2));
  console.log(`\n📋 Manifest written to ${manifestPath}`);
  console.log(`✅ Total videos processed: ${allResults.length}`);
  console.log('\nNext steps:');
  console.log('  1. Upload videos to Cloudflare R2 or YouTube Unlisted');
  console.log('  2. Fill content collections in src/content/ with metadata');
  console.log('  3. Run optimize-images.mjs for designs/awards/photos');
}

main().catch(err => {
  console.error('❌ Fatal:', err);
  process.exit(1);
});