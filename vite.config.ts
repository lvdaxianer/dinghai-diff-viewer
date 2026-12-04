import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'DinghaiDiffViewer',
      formats: ['es', 'cjs'],
      fileName: 'dinghai-diff-viewer',
    },
  },
});
