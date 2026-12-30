import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwind from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://arunscreation.com',
  integrations: [react()],
  vite: {
    plugins: [tailwind()],
    optimizeDeps: {
      include: ['three', '@react-three/fiber', '@react-three/drei', 'gsap', 'lenis'],
    },
  },
  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp',
    },
  },
  compressHTML: true,
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },
});