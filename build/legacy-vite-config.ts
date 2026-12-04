import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type UserConfig } from 'vite';
import { viewerCssAssetPlugin } from './viewer-css-asset.ts';

// 所有路径都从配置文件位置推导，确保 build-legacy 可从任意 cwd 执行。
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIRECTORY = resolve(PACKAGE_ROOT, 'dist');
const LEGACY_ENTRY = resolve(PACKAGE_ROOT, 'src/legacy.ts');

// 临时构建保留目录，避免覆盖现代模块输出。
const LEGACY_OUTPUT_DIRECTORY = 'legacy';

// 临时文件名会在 Babel 后处理成功后被删除。
const LEGACY_SOURCE_FILE =
  `${LEGACY_OUTPUT_DIRECTORY}/dinghai-diff-viewer.es5.source.js`;

// 这里不声明最终文件名，避免 Vite 在后处理前产生错误的公开入口。
// 最终路径由 package exports 和 build-legacy 脚本共同约束。

/**
 * 为 ES5 浏览器临时 IIFE 统一创建 Vite/Rollup 配置。
 * Babel 和 Terser 在最终 bundle 文件上执行，确保兼容性边界可验证。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
const LEGACY_CONFIG = defineConfig({
  // root 和 outDir 使用绝对路径，避免 npm script 依赖调用者当前目录。
  root: PACKAGE_ROOT,
  // CSS 资产与组件运行时共享同一份 VIEWER_STYLES。
  plugins: [viewerCssAssetPlugin()],
  build: {
    outDir: DIST_DIRECTORY,
    // 现代构建先清目录，legacy 构建只追加自身文件。
    emptyOutDir: false,
    // 临时文件必须保留原始语法，交给后处理阶段转换。
    minify: false,
    lib: {
      // IIFE 入口显式注册 custom element，适配 script 标签。
      entry: LEGACY_ENTRY,
      name: 'DinghaiDiffViewer',
      formats: ['iife'],
      fileName: () => LEGACY_SOURCE_FILE,
    },
    rollupOptions: {
      output: {
        // 允许脚本模式下的全局对象被扩展。
        extend: true,
      },
    },
    // 语法目标先保持现代，避免 Vite 预转换干扰 Babel 验证。
    target: 'esnext',
  },
});

/**
 * 返回只读意义上的 legacy 配置对象，保持入口文件足够简单。
 * @returns Vite legacy 临时构建配置。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
export function createLegacyConfig(): UserConfig {
  return LEGACY_CONFIG;
}
