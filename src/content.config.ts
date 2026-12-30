import { defineCollection, z } from 'astro:content';
import { glob, file } from 'astro/loaders';

// ============================================================================
// CINEMATIC EDITS (15 personal/artistic films)
// ============================================================================
const cinematic = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/cinematic' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    year: z.number().int().min(2015).max(2030),
    duration: z.string().regex(/^\d+:\d{2}$/), // "MM:SS"
    thumbnail: z.string(), // optimized path in public/assets/posters/
    video: z.object({
      r2Key: z.string().optional(), // Cloudflare R2 object key
      youtubeId: z.string().optional(), // YouTube Unlisted ID (11 chars)
      mp4: z.string().optional(), // fallback direct MP4
      webm: z.string().optional(), // fallback direct WebM
      hls: z.string().optional(), // HLS manifest .m3u8
      poster: z.string(), // 1920w poster frame
      hoverClip: z.string().optional(), // 3s muted WebM for desktop hover (<1.5MB)
    }),
    tags: z.array(z.string()).min(1).max(6),
    featured: z.boolean().default(false),
    description: z.string().max(300).optional(),
    cinematicCategory: z.enum(['travel', 'narrative', 'experimental', 'documentary', 'music', 'commercial']).optional(),
  }),
});

// ============================================================================
// CLIENT WORK (28 commercial projects)
// ============================================================================
const client = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/client' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    client: z.string(),
    year: z.number().int().min(2015).max(2030),
    role: z.array(z.enum(['Director', 'Editor', 'Cinematographer', 'Writer', 'Colorist', 'Producer', 'Creative Director', 'Motion Designer'])).min(1),
    category: z.enum(['commercial', 'reel', 'testimonial', 'event', 'social', 'brand-film', 'product']),
    thumbnail: z.string(),
    video: z.object({
      r2Key: z.string().optional(),
      youtubeId: z.string().optional(),
      mp4: z.string().optional(),
      webm: z.string().optional(),
      hls: z.string().optional(),
      poster: z.string(),
      hoverClip: z.string().optional(),
    }),
    tags: z.array(z.string()).min(1).max(6),
    featured: z.boolean().default(false),
    description: z.string().max(300).optional(),
    testimonial: z.string().max(500).optional(),
    confidential: z.boolean().default(false), // if true, show only thumbnail + client name
  }),
});

// ============================================================================
// SHORT FILM (1 flagship: Double Take)
// ============================================================================
const shortFilm = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/short-film' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    year: z.number().int(),
    duration: z.string().regex(/^\d+:\d{2}$/),
    thumbnail: z.string(),
    video: z.object({
      r2Key: z.string().optional(),
      youtubeId: z.string().optional(),
      mp4: z.string().optional(),
      webm: z.string().optional(),
      hls: z.string().optional(),
      poster: z.string(),
      hoverClip: z.string().optional(),
    }),
    tags: z.array(z.string()),
    featured: z.boolean().default(true),
    description: z.string(),
    award: z.object({
      title: z.string(),
      year: z.number().int(),
      category: z.string(),
    }).optional(),
    credits: z.object({
      director: z.string().optional(),
      writer: z.string().optional(),
      cinematographer: z.string().optional(),
      editor: z.string().optional(),
      cast: z.array(z.string()).optional(),
    }).optional(),
  }),
});

// ============================================================================
// DESIGNS / POSTERS (32 items)
// ============================================================================
const design = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/design' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    year: z.number().int().min(2015).max(2030),
    category: z.enum(['poster', 'presentation', 'social', 'branding', 'calendar', 'story', 'post']),
    thumbnail: z.string(), // main thumbnail
    images: z.array(z.string()).min(1).max(8), // all images for lightbox carousel
    client: z.string().optional(),
    description: z.string().max(300).optional(),
    featured: z.boolean().default(false),
    tags: z.array(z.string()).max(4).optional(),
  }),
});

// ============================================================================
// AWARDS (7 certificates)
// ============================================================================
const award = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/award' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    year: z.number().int().min(2015).max(2030),
    category: z.string(), // e.g., "Best Intern of the Year", "Short Film", "Branding"
    image: z.string(), // certificate image path
    description: z.string().max(500),
    issuer: z.string().optional(), // organization that gave the award
    featured: z.boolean().default(false),
    imageAlt: z.string().optional(),
  }),
});

// ============================================================================
// BTS PHOTOS (13 photos)
// ============================================================================
const photo = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/photo' }),
  schema: z.object({
    title: z.string(),
    slug: z.string(),
    year: z.number().int().min(2015).max(2030),
    image: z.string(), // optimized WebP path
    thumbnail: z.string(), // smaller thumbnail for grid
    category: z.enum(['behind-the-scenes', 'portrait', 'candid', 'location', 'gear']).optional(),
    description: z.string().max(200).optional(),
    featured: z.boolean().default(false),
  }),
});

// ============================================================================
// SITE CONFIG (global settings from PDFs)
// ============================================================================
const site = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/site' }),
  schema: z.object({
    name: z.string(), // "ARUNS CREATION"
    tagline: z.string(), // "Every frame has a story. How to tell it."
    fullName: z.string(), // "Arunnaraayanan R. Iyer"
    roles: z.array(z.string()), // ["Filmmaker", "Director", "Editor", "Cinematographer"]
    bio: z.string(),
    process: z.array(z.object({
      step: z.number().int().min(1).max(4),
      title: z.string(), // "LEARN", "ENGAGE", "ANALYSIS", "DELIVER"
      description: z.string(),
    })).length(4),
    aiPhilosophy: z.string(),
    tools: z.array(z.object({
      name: z.string(),
      icon: z.string().optional(), // lucide icon name
      category: z.enum(['editing', 'color', '3d', 'audio', 'ai', 'production', 'motion']),
    })).min(4),
    social: z.object({
      instagram: z.string().url(),
      youtube: z.string().url(),
      linkedin: z.string().url(),
    }),
    email: z.string().email(),
    availability: z.string(), // e.g., "Currently available for directing, editing, cinematography & creative direction projects."
    location: z.string().optional(),
  }),
});

export const collections = {
  cinematic,
  client,
  shortFilm,
  design,
  award,
  photo,
  site,
};