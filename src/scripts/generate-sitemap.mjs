#!/usr/bin/env node
/**
 * generate-sitemap.mjs — Generate sitemap.xml and robots.txt
 * Run after build: node src/scripts/generate-sitemap.mjs
 */

import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = new URL('.', import.meta.url).pathname;
const PROJECT_ROOT = join(__dirname, '../..');
const DIST_DIR = join(PROJECT_ROOT, 'dist');
const SITE_URL = 'https://arunscreation.com';

async function getAllRoutes() {
  const routes = ['/'];
  
  async function walk(dir, prefix = '') {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath, join(prefix, entry.name));
      } else if (entry.name === 'index.html') {
        const route = prefix || '/';
        if (!routes.includes(route)) {
          routes.push(route);
        }
      }
    }
  }
  
  await walk(DIST_DIR);
  return routes;
}

async function generateSitemap() {
  const routes = await getAllRoutes();
  
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${routes.map(route => `  <url>
    <loc>${SITE_URL}${route.startsWith('/') ? route : '/' + route}</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`).join('\n')}
</urlset>`;
  
  await fs.writeFile(join(DIST_DIR, 'sitemap.xml'), sitemap);
  console.log(`✅ sitemap.xml generated with ${routes.length} URLs`);
}

async function generateRobotsTxt() {
  const robots = `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml

# Disallow private/admin paths
Disallow: /admin/
Disallow: /api/
Disallow: /_astro/
Disallow: /node_modules/
`;
  
  await fs.writeFile(join(DIST_DIR, 'robots.txt'), robots);
  console.log('✅ robots.txt generated');
}

async function main() {
  console.log('🔧 Generating SEO files...');
  await generateSitemap();
  await generateRobotsTxt();
  console.log('✅ SEO files generated!');
}

main().catch(console.error);