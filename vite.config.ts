import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    sourcemap: 'hidden',
    rollupOptions: {
      output: {
        manualChunks: { react: ['react', 'react-dom'] },
      },
      onwarn(warning, warn) {
        // lucide-react ships "use client" directives, which are meaningless in a SPA build.
        if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return;
        warn(warning);
      },
    },
  },
});
