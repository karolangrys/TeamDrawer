import { defineConfig } from 'vite';

export default defineConfig({
  // Ścieżki względne — dzięki temu build działa z dowolnego katalogu
  // (GitHub Pages w podkatalogu, otwarcie z pliku, dowolny hosting statyczny).
  base: './',
  css: {
    preprocessorOptions: {
      scss: { api: 'modern-compiler' },
    },
  },
});
