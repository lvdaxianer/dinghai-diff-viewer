import presetEnv from '@babel/preset-env';
import { transformSync } from '@babel/core';
import CleanCSS from 'clean-css';
import { minify } from 'terser';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'vite';

// Vite 负责解析 TypeScript、打包依赖和生成 IIFE 临时文件。
// Babel 负责语法降级，Terser 负责压缩，三者职责不互相替代。
// 所有后处理都发生在 dist 内，便于审计最终发布文件。
// 该脚本不触碰 core/viewer 源码，只消费已经稳定的 legacy 入口。
/**
 * 先用 Vite/Rollup 生成 IIFE 临时文件，再处理最终 JavaScript 文本。
 * 后处理阶段明确覆盖完整 bundle，避免模块 transform hook 被后续压缩阶段绕过。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
// 计算项目根目录，避免从当前 shell 工作目录猜测相对位置。
const packageRoot = resolve(import.meta.dirname, '..');
// 这个临时入口只存在于一次 build 调用期间，结束后必须删除。
// 临时路径固定在 legacy 子目录，便于发布包内容检查。
// 所有路径都使用绝对路径，避免 CI 从子目录执行时写错位置。
const sourcePath = resolve(
  packageRoot,
  'dist/legacy/dinghai-diff-viewer.es5.source.js',
);
// readable 文件保留 Babel 输出，便于兼容性问题定位。
// readable 文件名与 package exports 的 legacy 子路径一致。
const readablePath = resolve(
  packageRoot,
  'dist/legacy/dinghai-diff-viewer.es5.js',
);
// minified 文件由同一份 Babel 输出交给 Terser，避免两次转换不一致。
// minified 文件名与 unpkg、jsdelivr 元数据保持一致。
const minifiedPath = resolve(
  packageRoot,
  'dist/legacy/dinghai-diff-viewer.es5.min.js',
);
// readable CSS 来自 modern build 的同一份 VIEWER_STYLES 资产。
const readableCssPath = resolve(packageRoot, 'dist/dinghai-diff-viewer.css');
// minified CSS 使用独立路径，保留 readable CSS 供调试和主题排查。
const minifiedCssPath = resolve(packageRoot, 'dist/dinghai-diff-viewer.min.css');
// CSS 先由 Vite 资产插件写出，再由 CleanCSS 生成压缩副本。

/**
 * Babel 只负责语法降级，useBuiltIns=false 保证不会偷偷注入运行时 polyfill。
 */
const babelOptions = {
  // 不读取宿主 Babel 配置，保证发布构建不会被机器环境改变。
  babelrc: false,
  // 语法目标只影响 JavaScript，不代表自动提供浏览器 API。
  configFile: false,
  // readable bundle 保留中文边界说明，便于审查 polyfill 责任。
  comments: true,
  presets: [
    // preset-env 只处理语言语法，不改变 custom element 的运行时语义。
    [
      presetEnv,
      {
        // bugfixes 只修复目标浏览器语法边界，不引入运行时依赖。
        bugfixes: true,
        // IIFE 不需要模块包装，交给 Vite 的单文件输出处理。
        modules: false,
        // IE11 作为 ES5 语法验收目标。
        targets: { ie: '11' },
        // 明确禁止 core-js 或 regenerator 等自动注入。
        useBuiltIns: false,
      },
    ],
  ],
  // IIFE 没有 import/export，script 模式可让 Acorn 用同一规则复核。
  sourceType: 'script',
};

// 先产出可以稳定读取的临时 IIFE，再进入文本后处理阶段。
await build({
  configFile: resolve(packageRoot, 'vite.legacy.config.ts'),
});

// 读取最终临时 chunk，确保 Babel 覆盖 Rollup 输出的完整文本。
const source = await readFile(sourcePath, 'utf8');
const readableCss = await readFile(readableCssPath, 'utf8');
// transformSync 失败时直接抛错，不能继续发布未转换的现代语法。
// JS 和 CSS 都从临时构建结果读取，避免重新解析源码字符串。
const transformed = transformSync(source, babelOptions);
if (!transformed?.code) {
  // 没有代码表示 Babel 无法证明 ES5 产物已经生成。
  throw new Error('[build] Babel did not return a readable ES5 bundle');
}

// 先写 readable JS，供 Acorn 和人工检查使用。
await writeFile(readablePath, `${transformed.code}\n`, 'utf8');
// Terser 只压缩已经完成 ES5 转换的文本，避免压缩器改变兼容性判断。
// 关闭 module 选项以保持浏览器 IIFE 的脚本语义。
const compressed = await minify(transformed.code, {
  compress: true,
  format: { comments: false },
  mangle: true,
  module: false,
});
if (!compressed.code) {
  // 空压缩结果通常意味着输入损坏或压缩器拒绝该 bundle。
  throw new Error('[build] Terser did not return a minified ES5 bundle');
}

await writeFile(minifiedPath, `${compressed.code}\n`, 'utf8');
// 压缩 CSS 与 readable CSS 来自同一资产，避免选择器集合分叉。
const compressedCss = new CleanCSS({ level: 2 }).minify(readableCss);
// CleanCSS 的错误数组是构建失败信号，警告不阻断但会随结果保留。
if (compressedCss.errors.length > 0 || !compressedCss.styles) {
  // CSS 错误必须阻断发布，避免把不完整样式交给消费者。
  throw new Error(`[build] CSS minification failed: ${compressedCss.errors.join('; ')}`);
}

// 最终只保留 package exports 声明的四类 JavaScript/CSS 文件。
await writeFile(minifiedCssPath, `${compressedCss.styles}\n`, 'utf8');
await rm(sourcePath, { force: true });
console.log(`[build] generated JS and CSS release assets`);
