#!/usr/bin/env node
/**
 * optimize-images.mjs — Zero-Cost Batch Image Pipeline
 * Converts HEIC → WebP, generates responsive WebP/AVIF variants,
 * creates blur placeholders (base64), and writes image manifest.
 * Run: node src/scripts/optimize-images.mjs
 */

import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { join, resolve, extname, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = resolve(__dirname, '../../');
const RAW_ROOT = join(PROJECT_ROOT, 'raw-assets');
const OUT_ROOT = join(PROJECT_ROOT, 'public/assets');

const CATEGORIES = [
  { dir: 'designs', outDir: 'designs', type: 'design', widths: [400, 800, 1200, 1920] },
  { dir: 'awards', outDir: 'awards', type: 'award', widths: [400, 800, 1200, 1920] },
  { dir: 'photos-bts', outDir: 'photos', type: 'photo', widths: [400, 800, 1200, 1920] },
];

const THUMB_WIDTH = 480;
const BLUR_WIDTH = 20;
const QUALITY_WEBP = 82;
const QUALITY_AVIF = 55;
const QUALITY_JPEG = 85;

async function runCommand(cmd, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: 'pipe' });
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

async function convertHeicToWebp(inputPath, outputPath) {
  // Try magick (ImageMagick) first, then libheif
  try {
    await runCommand('magick', [inputPath, '-quality', '85', outputPath]);
    return;
  } catch {}
  try {
    await runCommand('heif-convert', ['-q', '85', inputPath, outputPath]);
    return;
  } catch {}
  throw new Error('Neither ImageMagick (magick) nor libheif (heif-convert) found. Install one to process HEIC.');
}

async function processImage(inputPath, outputDir, baseName, widths) {
  const ext = extname(inputPath).toLowerCase();
  const isHeic = ext === '.heic' || ext === '.heif';

  let sourcePath = inputPath;
  let tempWebp = null;

  if (isHeic) {
    tempWebp = join(outputDir, `${baseName}-temp.webp`);
    await convertHeicToWebp(inputPath, tempWebp);
    sourcePath = tempWebp;
  }

  const metadata = await sharp(sourcePath).metadata();
  const { width: srcWidth, height: srcHeight, format } = metadata;
  const aspect = srcWidth / srcHeight;

  console.log(`  🖼️  ${baseName}: ${srcWidth}x${srcHeight} (${format})`);

  // Generate responsive variants
  const variants = { webp: {}, avif: {} };

  for (const w of widths) {
    if (w > srcWidth) continue; // Don't upscale

    const h = Math.round(w / aspect);
    const webpPath = join(outputDir, `${baseName}-${w}w.webp`);
    const avifPath = join(outputDir, `${baseName}-${w}w.avif`);

    await Promise.all([
      sharp(sourcePath).resize(w, h, { fit: 'cover', position: 'centre' }).webp({ quality: QUALITY_WEBP }).toFile(webpPath),
      sharp(sourcePath).resize(w, h, { fit: 'cover', position: 'centre' }).avif({ quality: QUALITY_AVIF }).toFile(avifPath),
    ]);

    variants.webp[w] = `/assets/${outputDir.split('assets/')[1]}/${baseName}-${w}w.webp`;
    variants.avif[w] = `/assets/${outputDir.split('assets/')[1]}/${baseName}-${w}w.avif`;
  }

  // Thumbnail (480w WebP)
  const thumbPath = join(outputDir, `${baseName}-thumb.webp`);
  await sharp(sourcePath).resize(THUMB_WIDTH).webp({ quality: 75 }).toFile(thumbPath);

  // Blur placeholder (20px → base64)
  const blurBuffer = await sharp(sourcePath)
    .resize(BLUR_WIDTH)
    .blur(15)
    .webp({ quality: 20 })
    .toBuffer();
  const blurDataUrl = `data:image/webp;base64,${blurBuffer.toString('base64')}`;

  // Dominant color (for skeleton loading)
  const { dominant } = await sharp(sourcePath).resize(1, 1).stats();
  const dominantHex = `#${dominant.r.toString(16).padStart(2, '0')}${dominant.g.toString(16).padStart(2, '0')}${dominant.b.toString(16).padStart(2, '0')}`;

  // Cleanup temp
  if (tempWebp) {
    await fs.unlink(tempWebp).catch(() => {});
  }

  return {
    slug: baseName,
    original: { width: srcWidth, height: srcHeight, format },
    variants,
    thumbnail: `/assets/${outputDir.split('assets/')[1]}/${baseName}-thumb.webp`,
    blurDataUrl,
    dominantColor: dominantHex,
  };
}

async function processCategory(category) {
  const inputDir = join(RAW_ROOT, category.dir);
  const outputDir = join(OUT_ROOT, category.outDir);

  await ensureDir(outputDir);

  let files;
  try {
    files = await fs.readdir(inputDir);
  } catch {
    console.log(`⚠️  ${category.dir} not found, skipping...`);
    return [];
  }

  const imageFiles = files.filter(f => /\.(jpg|jpeg|png|webp|heic|heif|tiff?)$/i.test(f));
  if (imageFiles.length === 0) {
    console.log(`⚠️  No image files in ${category.dir}`);
    return [];
  }

  console.log(`\n🖼️  Processing ${category.type.toUpperCase()} (${imageFiles.length} files)`);
  const results = [];

  for (const file of imageFiles) {
    const baseName = basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const inputPath = join(inputDir, file);
    try {
      const data = await processImage(inputPath, outputDir, baseName, category.widths);
      results.push({ input: file, ...data, category: category.type });
      console.log(`  ✅ ${file} → ${baseName}`);
    } catch (err) {
      console.error(`  ❌ ${file}: ${err.message}`);
    }
  }

  return results;
}

async function main() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  ARUNS CREATION — Image Optimization Pipeline            ║');
  console.log('║  HEIC→WebP + Responsive WebP/AVIF + Blur placeholders    ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const allResults = [];
  for (const cat of CATEGORIES) {
    const results = await processCategory(cat);
    allResults.push(...results);
  }

  // Write manifest
  const manifestPath = join(PROJECT_ROOT, 'image-manifest.json');
  await fs.writeFile(manifestPath, JSON.stringify(allResults, null, 2));
  console.log(`\n📋 Manifest written to ${manifestPath}`);
  console.log(`✅ Total images processed: ${allResults.length}`);
  console.log('\nNext: Fill content collections in src/content/ with metadata');
}

main().catch(err => {
  console.error('❌ Fatal:', err);
  process.exit(1);
});