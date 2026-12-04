import { defineConfig } from 'vite';
import { viewerCssAssetPlugin } from './build/viewer-css-asset.ts';

/**
 * 现代入口只负责 ESM/CJS 模块，不改变源码 target。
 * CSS 独立资产由插件从 VIEWER_STYLES 生成，避免运行时和发布文件漂移。
 * legacy IIFE 使用独立配置，保证现代模块仍可保留现代语法。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
export default defineConfig({
  // modern 和 legacy 共用发布目录，但现代构建拥有唯一清理权。
  plugins: [viewerCssAssetPlugin()],
  build: {
    // 每次正式构建先清掉历史发行物，保证结果可重复。
    emptyOutDir: true,
    lib: {
      // root entry 不自动注册 custom element，保持模块导入无副作用。
      entry: 'src/index.ts',
      name: 'DinghaiDiffViewer',
      formats: ['es', 'cjs'],
      // package exports 只暴露稳定的 modern 路径。
      fileName: (format) =>
        format === 'es' ? 'modern/index.js' : 'modern/index.cjs',
    },
  },
});
