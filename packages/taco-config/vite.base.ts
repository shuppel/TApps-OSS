import { defineConfig, Plugin } from 'vite';
import solidPlugin from 'vite-plugin-solid';

/**
 * Strip console.log/debug/trace/info in production builds.
 * Keeps console.warn and console.error for error reporting.
 */
function stripConsoleLogs(): Plugin {
  return {
    name: 'strip-console-logs',
    apply: 'build',
    enforce: 'post',
    transform(code, id) {
      if (!/\.(js|ts|jsx|tsx)$/.test(id)) return null;
      if (id.includes('node_modules')) return null;

      const consoleLogPattern = /console\.(log|debug|trace|info)\s*\(/g;
      let transformed = code;
      let match;

      while ((match = consoleLogPattern.exec(code)) !== null) {
        const startIndex = match.index;
        let openParens = 1;
        let currentIndex = match.index + match[0].length;

        while (openParens > 0 && currentIndex < code.length) {
          const char = code[currentIndex];
          if (char === '(') openParens++;
          else if (char === ')') openParens--;
          else if (char === '`' || char === '"' || char === "'") {
            const quote = char;
            currentIndex++;
            while (currentIndex < code.length) {
              if (code[currentIndex] === quote && code[currentIndex - 1] !== '\\') {
                break;
              }
              currentIndex++;
            }
          }
          currentIndex++;
        }

        let endIndex = currentIndex;
        while (endIndex < code.length && /[;\s]/.test(code[endIndex])) {
          endIndex++;
        }

        const fullMatch = code.slice(startIndex, endIndex);
        transformed = transformed.replace(fullMatch, '/* stripped */');
      }

      if (transformed !== code) {
        return { code: transformed, map: null };
      }
      return null;
    },
  };
}

export const tacoBaseConfig = {
  esbuild: {
    target: 'esnext',
  },
  css: {
    modules: {
      generateScopedName: '[hash:base64:6]',
      localsConvention: 'camelCase',
    },
  },
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
  plugins: [solidPlugin(), stripConsoleLogs()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  build: {
    target: 'esnext',
    modulePreload: {
      polyfill: false,
    },
    cssCodeSplit: true,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 1000,
    sourcemap: 'hidden',
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-solid': ['solid-js', 'solid-js/web', '@solidjs/router'],
          'vendor-kobalte': ['@kobalte/core'],
          'vendor-docs': ['unpdf', 'mammoth'],
          'vendor-pdf': ['jspdf'],
          'vendor-d3': ['d3', 'd3-sankey', 'd3-shape'],
          'vendor-icons': ['phosphor-solid'],
          'vendor-utils': ['date-fns', 'nanoid'],
        },
      },
    },
  },
};

export { stripConsoleLogs };
