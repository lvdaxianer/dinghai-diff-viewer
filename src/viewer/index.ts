/*
 * viewer 公共入口只暴露组件、注册函数和事件 detail 类型。
 * core 类型和 normalize API 由上层 src/index.ts 统一转出。
 * light DOM 组件不会在模块导入时自动注册，避免污染宿主 registry。
 * @author lvdaxianer@yeah.net
 */
export {
  DIFF_VIEWER_TAG_NAME,
  DiffViewerElement,
  defineDiffViewer,
} from './viewer';
export type { ActiveFileChangeDetail, DiffErrorDetail, DiffViewerTheme } from './viewer';
