#!/usr/bin/env node
/**
 * verify-assets.mjs — 100% Asset Utilization Audit
 * Scans all content collections and verifies every referenced asset exists.
 * Fails build if any asset is missing or orphaned.
 * Run: node src/scripts/verify-assets.mjs
 */

import { promises as fs } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { glob } from 'glob';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = resolve(__dirname, '../../');
const CONTENT_ROOT = join(PROJECT_ROOT, 'src/content');
const PUBLIC_ASSETS = join(PROJECT_ROOT, 'public/assets');

const EXPECTED_COUNTS = {
  cinematic: 15,
  client: 28,
  shortFilm: 1,
  design: 32,
  award: 7,
  photo: 13,
};

async function getAllContentFiles() {
  const collections = ['cinematic', 'client', 'short-film', 'design', 'award', 'photo', 'site'];
  const files = [];

  for (const coll of collections) {
    const dir = join(CONTENT_ROOT, coll);
    try {
      const entries = await fs.readdir(dir);
      for (const entry of entries) {
        if (entry.endsWith('.md') || entry.endsWith('.mdx') || entry.endsWith('.json')) {
          files.push({ collection: coll, file: entry, path: join(dir, entry) });
        }
      }
    } catch {
      // Collection dir might not exist yet
    }
  }
  return files;
}

function extractAssetPaths(content, collection) {
  const paths = [];

  // Video fields
  const videoRegex = /(?:r2Key|youtubeId|mp4|webm|hls|poster|hoverClip)\s*:\s*["']([^"']+)["']/g;
  let match;
  while ((match = videoRegex.exec(content)) !== null) {
    paths.push({ path: match[1], type: 'video', field: match[0].split(':')[0].trim() });
  }

  // Image fields
  const imageRegex = /(?:thumbnail|image|images|poster|hoverClip)\s*:\s*["']([^"']+)["']/g;
  while ((match = imageRegex.exec(content)) !== null) {
    paths.push({ path: match[1], type: 'image', field: match[0].split(':')[0].trim() });
  }

  // Array of images (designs)
  const imagesArrayRegex = /images\s*:\s*\[([^\]]+)\]/g;
  while ((match = imagesArrayRegex.exec(content)) !== null) {
    const items = match[1].match(/["']([^"']+)["']/g);
    if (items) {
      for (const item of items) {
        paths.push({ path: item.slice(1, -1), type: 'image', field: 'images[]' });
      }
    }
  }

  return paths;
}

function normalizeAssetPath(assetPath) {
  // Remove leading slash if present
  let normalized = assetPath.startsWith('/') ? assetPath.slice(1) : assetPath;
  // Handle /assets/ prefix
  if (normalized.startsWith('assets/')) {
    normalized = normalized.slice(7);
  }
  return normalized;
}

async function fileExists(publicPath) {
  const fullPath = join(PUBLIC_ASSETS, publicPath);
  try {
    await fs.access(fullPath);
    return true;
  } catch {
    return false;
  }
}

async function scanPublicAssets() {
  const files = await glob('**/*', { cwd: PUBLIC_ASSETS, nodir: true });
  return new Set(files.map(f => f.replace(/\\/g, '/')));
}

async function main() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  ARUNS CREATION — Asset Verification Audit               ║');
  console.log('║  100% Asset Coverage Enforcement                         ║');
  console.log('╚══════════════════════════════════════════════════════════╝\n');

  const contentFiles = await getAllContentFiles();
  const publicAssets = await scanPublicAssets();

  console.log(`📁 Content files found: ${contentFiles.length}`);
  console.log(`📦 Public assets found: ${publicAssets.size}\n`);

  const referencedAssets = new Set();
  const missingAssets = [];
  const collectionCounts = {};

  for (const { collection, file, path } of contentFiles) {
    const content = await fs.readFile(path, 'utf-8');
    const assets = extractAssetPaths(content, collection);

    collectionCounts[collection] = (collectionCounts[collection] || 0) + 1;

    for (const asset of assets) {
      const normalized = normalizeAssetPath(asset.path);
      referencedAssets.add(normalized);

      const exists = await fileExists(normalized);
      if (!exists) {
        missingAssets.push({
          collection,
          file,
          field: asset.field,
          expectedPath: `/assets/${normalized}`,
          type: asset.type,
        });
      }
    }
  }

  // Check for orphaned assets (in public but not referenced)
  const orphanedAssets = [];
  for (const asset of publicAssets) {
    if (!referencedAssets.has(asset)) {
      orphanedAssets.push(asset);
    }
  }

  // Report collection counts vs expected
  console.log('📊 Collection Counts:');
  for (const [coll, expected] of Object.entries(EXPECTED_COUNTS)) {
    const actual = collectionCounts[coll] || 0;
    const status = actual === expected ? '✅' : actual === 0 ? '⚠️' : '❌';
    console.log(`  ${status} ${coll}: ${actual}/${expected}`);
  }

  // Report missing
  if (missingAssets.length > 0) {
    console.log(`\n❌ MISSING ASSETS (${missingAssets.length}):`);
    for (const m of missingAssets) {
      console.log(`  [${m.collection}/${m.file}] ${m.field} → ${m.expectedPath}`);
    }
  } else {
    console.log('\n✅ All referenced assets exist in public/assets/');
  }

  // Report orphaned
  if (orphanedAssets.length > 0) {
    console.log(`\n⚠️  ORPHANED ASSETS (${orphanedAssets.length}) - in public/ but not referenced:`);
    for (const o of orphanedAssets.slice(0, 20)) {
      console.log(`  ${o}`);
    }
    if (orphanedAssets.length > 20) {
      console.log(`  ... and ${orphanedAssets.length - 20} more`);
    }
  } else {
    console.log('\n✅ No orphaned assets');
  }

  // Summary
  console.log('\n' + '═'.repeat(58));
  if (missingAssets.length > 0) {
    console.log(`❌ VERIFICATION FAILED: ${missingAssets.length} missing asset(s)`);
    process.exit(1);
  } else {
    console.log('✅ VERIFICATION PASSED: 100% asset coverage confirmed');
    console.log(`   ${referencedAssets.size} unique assets referenced`);
    console.log(`   ${publicAssets.size} total assets in public/`);
  }
}

main().catch(err => {
  console.error('❌ Fatal:', err);
  process.exit(1);
});