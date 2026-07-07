import { defineConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';

export default defineConfig({
  plugins: [solidPlugin()],
  build: {
    lib: {
      entry: './src/index.ts',
      name: 'TacoUI',
      fileName: (format) => `taco-ui.${format}.js`,
      formats: ['es', 'cjs'],
    },
    rollupOptions: {
      external: ['solid-js', 'solid-js/web', '@solidjs/router', '@kobalte/core', '@shared/core'],
    },
  },
});
