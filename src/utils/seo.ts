// seo.ts — JSON-LD generators, site config, meta helpers

export const SITE = {
  title: 'ARUNS CREATION — Filmmaker • Director • Editor • Cinematographer',
  description: 'Arunnaraayanan R. Iyer — Award-winning filmmaker specializing in cinematic storytelling, commercial direction, editing, and cinematography. Every frame has a story. How to tell it.',
  url: 'https://arunscreation.com',
  ogImage: '/assets/og-default.jpg',
  twitterHandle: '@aruniyerr',
  name: 'Arunnaraayanan R. Iyer',
  brandName: 'ARUNS CREATION',
  tagline: 'Every frame has a story. How to tell it.',
};

export function generatePersonJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: SITE.name,
    alternateName: 'ARUNS CREATION',
    url: SITE.url,
    image: `${SITE.url}/assets/arun-portrait.jpg`,
    sameAs: [
      'https://www.instagram.com/aruniyerr',
      'https://www.youtube.com/@LightCameraActionArun',
      'https://www.linkedin.com/in/arun-iyer-598180418',
    ],
    jobTitle: ['Filmmaker', 'Director', 'Editor', 'Cinematographer'],
    worksFor: {
      '@type': 'Organization',
      name: 'ARUNS CREATION',
      url: SITE.url,
    },
    knowsAbout: ['Filmmaking', 'Direction', 'Video Editing', 'Cinematography', 'Color Grading', 'Storytelling', 'Commercial Production', 'Short Film'],
    award: [
      {
        '@type': 'Award',
        name: 'Best Intern of the Year',
        description: 'Recognition of Exceptional Creativity and Remarkable Contributions to Storytelling, Film Direction, Cinematography, Photography, and Visual Editing',
      },
      {
        '@type': 'Award',
        name: 'Award-Winning Short Film — Double Take',
        description: 'Outstanding Ability to Transform a Given Theme into a Compelling Cinematic Narrative',
      },
      {
        '@type': 'Award',
        name: 'Institutional Branding & Book Publishing',
        description: 'Crafting extraordinary stories, capturing breathtaking visuals through cinematography and photography, transforming every frame into a cinematic experience through editing',
      },
    ],
  };
}

export function generateWebSiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.brandName,
    url: SITE.url,
    description: SITE.description,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE.url}/work?category={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function generateVideoObjectJsonLd(video: {
  title: string;
  description: string;
  thumbnailUrl: string;
  contentUrl?: string;
  embedUrl?: string;
  uploadDate: string;
  duration: string; // ISO 8601 PT1M30S
  authorName: string;
  authorUrl: string;
  genre?: string;
  tags?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: video.title,
    description: video.description,
    thumbnailUrl: video.thumbnailUrl.startsWith('http') ? video.thumbnailUrl : `${SITE.url}${video.thumbnailUrl}`,
    contentUrl: video.contentUrl?.startsWith('http') ? video.contentUrl : video.contentUrl ? `${SITE.url}${video.contentUrl}` : undefined,
    embedUrl: video.embedUrl?.startsWith('http') ? video.embedUrl : video.embedUrl ? `${SITE.url}${video.embedUrl}` : undefined,
    uploadDate: video.uploadDate,
    duration: video.duration,
    author: {
      '@type': 'Person',
      name: video.authorName,
      url: video.authorUrl,
    },
    genre: video.genre,
    keywords: video.tags?.join(', '),
    publisher: {
      '@type': 'Organization',
      name: SITE.brandName,
      url: SITE.url,
    },
  };
}

export function generateCreativeWorkJsonLd(work: {
  title: string;
  description: string;
  image: string;
  authorName: string;
  authorUrl: string;
  datePublished: string;
  genre?: string;
  keywords?: string[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: work.title,
    description: work.description,
    image: work.image.startsWith('http') ? work.image : `${SITE.url}${work.image}`,
    author: {
      '@type': 'Person',
      name: work.authorName,
      url: work.authorUrl,
    },
    datePublished: work.datePublished,
    genre: work.genre,
    keywords: work.keywords?.join(', '),
    publisher: {
      '@type': 'Organization',
      name: SITE.brandName,
      url: SITE.url,
    },
  };
}

export function generateBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE.url}${item.url}`,
    })),
  };
}

export function secondsToISO8601Duration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s}S`;
}

export function formatDateForSchema(date: Date | string): string {
  const d = new Date(date);
  return d.toISOString().split('T')[0];
}