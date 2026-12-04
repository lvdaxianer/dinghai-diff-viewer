import type { Plugin } from 'vite';
import { VIEWER_STYLES } from '../src/viewer/styles.ts';

// 只从源码导入样式常量，不维护第二份 CSS 模板。
// 这样 light DOM 运行时与发布 CSS 的内容天然保持一致。
// CSS 文件名固定为 exports map 中公开的稳定路径。
const VIEWER_CSS_FILE = 'dinghai-diff-viewer.css';

// CSS 文本尾部统一换行，方便 diff 和包内容审计。
const CSS_TRAILING_NEWLINE = '\n';

// 插件只产生资产，不改写组件 JavaScript 入口。

/**
 * 将查看器运行时使用的同一份样式字符串发布成独立 CSS 资产。
 * 构建配置和组件运行时共享来源，避免手工复制后出现样式漂移。
 * @returns {Plugin} 写入稳定 CSS 资产的 Vite 插件。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
export function viewerCssAssetPlugin(): Plugin {
  return {
    name: 'dinghai-diff-viewer-css-asset',
    /**
     * 在每个构建输出中写入稳定的 readable CSS 资产。
     * @returns {void}
     * @author lvdaxianer@yeah.net
     * @date 2026-12-04
     */
    generateBundle() {
      // 资产类型明确为 CSS，避免被 Rollup 当成 JavaScript chunk。
      this.emitFile({
        type: 'asset',
        fileName: VIEWER_CSS_FILE,
        source: `${VIEWER_STYLES.trim()}${CSS_TRAILING_NEWLINE}`,
      });
    },
  };
}
