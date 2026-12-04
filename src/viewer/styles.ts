/*
 * 组件样式保持在轻量字符串中，保证 light DOM 集成时无需额外运行时。
 * 主题变量和容器布局类名先稳定下来，详细主题策略由后续任务补齐。
 *
 * 第一版样式契约：
 * 1. host 是 block 且允许宿主控制外部宽度。
 * 2. 根节点使用 grid 表达导航栏和内容区。
 * 3. 两列都设置 min-inline-size，避免长路径撑破布局。
 * 4. 导航项使用原生 button，保留浏览器焦点语义。
 * 5. 当前项同时由 class、边框和 aria-selected 表达。
 * 6. 状态字母 A、D、M、R 不依赖背景色传达变化类型。
 * 7. 内容标题和代码滚动区域保持结构分离。
 * 8. 代码区域允许 max-content，长行由外层滚动。
 * 9. hunk 标题保留原始范围，后续可以接入定位行为。
 * 10. 行号列固定宽度，便于视觉扫描。
 * 11. marker 列独立占位，避免文本前缀被代码内容吞掉。
 * 12. 新增行和删除行有独立 class，便于语义 token 覆盖。
 * 13. empty 和 error 使用相同的内容区占位策略。
 * 14. error 文本使用明确前景色和浅色背景辅助识别。
 * 15. 所有命名都带 dinghai-diff-viewer 前缀，降低 light DOM 冲突。
 * 16. 颜色变量集中在 host，后续主题可通过继承覆盖。
 * 17. 组件不使用全局 body、html 或通用元素选择器。
 * 18. 组件不依赖 Shadow DOM，因此宿主可直接定制 CSS。
 * 19. 组件不在这里实现主题切换逻辑。
 * 20. 组件不在这里实现最终响应式断点策略。
 * 21. container query 仅作为稳定的后续扩展入口保留。
 * 22. 颜色只承担辅助层，不替代 +、-、A、D 等文本标记。
 * 23. white-space: pre 保持 diff 原始缩进和空格。
 * 24. overflow-wrap: anywhere 防止异常路径造成横向溢出。
 * 25. focus-visible 让键盘焦点在鼠标点击时不过度干扰。
 * 26. border 和 background 使用 token，便于系统主题接入。
 * 27. 样式字符串由组件实例注入，避免单独运行时依赖。
 * 28. 未来发布任务可以把该字符串抽取为 CSS 资产。
 * 29. 当前 task 只需要交互骨架，不承诺完整视觉规范。
 * 30. 详细 token 命名与响应式行为由任务 2.2 决定。
 * 31. 状态页文本由渲染层提供，样式不猜测错误原因。
 * 32. 代码节点使用 textContent，样式不改变内容安全边界。
 * 33. 文件列表保留足够的点击热区，降低精确点击成本。
 * 34. 导航列和内容列之间使用 border 分隔而非额外 DOM。
 * 35. 组件根节点 overflow hidden，防止外层边界被内部内容撑开。
 * 36. 代码滚动区 overflow auto，同时支持两个方向的溢出。
 * 37. 代码行 min-inline-size max-content，保证长行不被压缩折行。
 * 38. 等宽字体选择系统字体栈，避免额外字体资源依赖。
 * 39. 文本颜色使用高对比基础色，主题任务再做系统化调整。
 * 40. 视觉状态不通过动画表达，交互任务保持即时反馈。
 * 41. 不在第一版样式中引入第三方 CSS reset。
 * 42. 不在第一版样式中覆盖宿主的全局 button 规则。
 * 43. 不在第一版样式中锁死组件高度，交给容器布局决定。
 * 44. 空文档仍显示稳定的最小块高度，避免页面跳动。
 * 45. hunk header 的 pre 文本保证范围字符串不被折断。
 * 46. marker 的 user-select none 减少复制代码时的干扰。
 * 47. 行号的 user-select none 保留代码复制的主要意图。
 * 48. CSS class 命名与 viewer 渲染函数一一对应。
 * 49. 后续主题任务可只改变量和媒体规则，不必重写 DOM。
 * 50. 本文件的样式边界不包含发布产物压缩策略。
 * 51. 组件不会替宿主决定页面级背景色。
 * 52. 组件不会替宿主决定页面级字体大小。
 * 53. 组件不会通过 z-index 抢占宿主层级。
 * 54. 组件不会把文件路径截断到无法复制的程度。
 * 55. 组件不会把变更 marker 隐藏到 hover 才出现。
 * 56. 组件不会把错误信息写入 title 等不可见位置。
 * 57. 组件不会用伪元素承载核心语义文本。
 * 58. 组件不会依赖颜色混合来区分 added 与 deleted。
 * 59. 组件不会为单文件模式创建第二个代码面板。
 * 60. 组件不会在本任务中承担 diff 算法计算。
 * 61. 组件样式与 core 数据模型保持解耦。
 * 62. 这组约束用于保护后续发布和主题任务的修改边界。
 * 63. 变量命名使用组件前缀，宿主可以按需覆盖而不污染其他组件。
 * 64. 结构选择器只依赖自身 class，不依赖宿主页面的 DOM 层级。
 * 65. 视口较窄时，内容区仍保留 min-inline-size: 0 的收缩能力。
 * 66. 代码横向滚动不会改变文件导航的可用宽度。
 * 67. 状态字母和 marker 文本在高对比模式下仍然可读。
 * 68. focus-visible 规则不会隐藏鼠标用户的默认交互反馈。
 * 69. 空态和错误态没有使用伪元素承载唯一文案。
 * 70. 所有颜色都属于辅助 token，核心语义由文本和结构提供。
 * 71. 主题任务可以替换 token 值而无需修改渲染逻辑。
 * 72. 响应式任务可以增加容器规则而不改变公开 class 名。
 * 73. 样式字符串保持可抽取性，方便发布任务生成 style.css。
 * 74. 这些注释也是后续 CSS 资产审查时的边界清单。
 * 75. 导航 shell 是宽窄两种布局共享的结构边界。
 * 76. 宽布局把 shell 作为 grid 第一列，窄布局把它收缩为单列。
 * 77. toggle 的显示由容器规则决定，而不是由脚本强行设置 display。
 * 78. data-navigation-open 只表达 drawer 状态，不改变数据模型。
 * 79. drawer 关闭时文件列表仍存在于 DOM，便于恢复焦点和状态。
 * 80. aria-controls 的唯一性由 viewer 实例计数器保证。
 * 81. ResizeObserver 只在宿主支持时启用，旧环境继续使用 CSS fallback。
 * 82. ResizeObserver 的断点换算使用根字号，和 42rem 保持一致。
 * 83. 容器变宽后重新打开 drawer，避免辅助属性与视觉状态失真。
 * 84. Escape 路径只负责 toggle 交互，不改变宽布局的永久导航。
 * 85. toggle 保留原生 focus-visible 轮廓，关闭后可回收焦点。
 * 86. 文件列表 ID 只用于实例内 aria 关联，不暴露业务含义。
 * 87. 单个组件的 token 不会写入 documentElement，避免全局污染。
 * 88. system 模式的深色覆盖不改变 inherited 模式的宿主继承。
 * 89. light 和 dark token 只作用于组件宿主标签及其子树。
 * 90. CSS selector 的第一段始终是自定义元素名，保证 light DOM 隔离。
 * 91. fallback 规则被 supports 能力检测包裹，避免覆盖现代布局。
 * 92. 主题 API 和响应式 API 各自只修改自己的属性或状态。
 * 93. 主题切换不会触发 drawer 关闭或打开。
 * 94. 响应式切换不会重置 active file 或输入错误状态。
 * 95. 代码阅读区域始终保留独立 overflow 处理。
 * 96. 空文件提示和空文档提示都使用真实文本节点。
 * 97. 行背景、marker、状态字母共同承载变更语义。
 * 98. forced-colors 模式可以忽略 token，但不能丢失结构反馈。
 * 99. reduced-motion 模式可以禁用动画，但不能禁用键盘事件。
 * 100. 所有新增规则均在 package task 抽取 CSS 前保持字符串可用。
 * 101. 这份契约使真实浏览器验证可以聚焦布局和媒体能力。
 * 102. 主题和响应式边界不依赖任何框架生命周期。
 * 103. 后续框架 wrapper 只需传递属性和输入，不必复制 CSS 状态机。
 * 104. 以上约束与 OpenSpec theme-responsive-layout 规范逐项对应。
 */

/**
 * 查看器第一版结构样式。
 *
 * 样式采用组件前缀，避免 light DOM 场景污染宿主页面。
 * 文件列表、内容区、hunk、变更行和状态页都有稳定 class，
 * 后续主题与容器查询任务可以在不改渲染结构的前提下扩展。
 *
 * @author lvdaxianer@yeah.net
 */

/**
 * 查看器视觉样式。
 *
 * 样式采用组件前缀，避免 light DOM 场景污染宿主页面。
 * 文件列表、内容区、hunk、变更行和状态页都有稳定 class，
 * 视觉刷新只调整 token 值和结构修饰，不改变渲染结构、
 * 键盘交互和响应式边界。
 *
 * @author lvdaxianer@yeah.net
 */
export const VIEWER_STYLES = `
/* inherited 不写死调色板；宿主 token 和继承色彩优先。 */
dinghai-diff-viewer {
  display: block;
  min-inline-size: 0;
  container-type: inline-size;
  color: var(--dinghai-diff-viewer-text, inherit);
  background: var(--dinghai-diff-viewer-surface, transparent);
  border-radius: 0.5rem;
}

/* light token 集中描述默认文字前景。 */
/* muted token 用于行号和状态弱化信息。 */
/* border token 统一文件栏与代码栏的分隔线。 */
/* focus token 统一键盘焦点轮廓，也承担选中强调色。 */
/* surface token 只作用于组件内部表面。 */
/* subtle surface token 区分文件导航、行号槽与代码区。 */
/* selected token 同时服务选中文件和 hunk 标题。 */
/* added/deleted token 是变更行的辅助背景。 */
/* marker token 让 +、-、A、D、M、R 文本符号拥有独立可覆盖颜色。 */
/* 显式模式提供低优先级默认值，宿主自定义 token 可以覆盖它们。 */
:where(dinghai-diff-viewer[data-theme='light']) {
  --dinghai-diff-viewer-text: #1f2328;
  --dinghai-diff-viewer-text-muted: #59636e;
  --dinghai-diff-viewer-border: #d1d9e0;
  --dinghai-diff-viewer-focus: #0969da;
  --dinghai-diff-viewer-surface: #ffffff;
  --dinghai-diff-viewer-surface-subtle: #f6f8fa;
  --dinghai-diff-viewer-selected: #ddf4ff;
  --dinghai-diff-viewer-added: #dafbe1;
  --dinghai-diff-viewer-deleted: #ffebe9;
  --dinghai-diff-viewer-added-marker: #1a7f37;
  --dinghai-diff-viewer-deleted-marker: #cf222e;
  --dinghai-diff-viewer-modified-marker: #9a6700;
  --dinghai-diff-viewer-renamed-marker: #8250df;
  --dinghai-diff-viewer-match: #fff8c5;
  --dinghai-diff-viewer-match-current: #ffd33d;
}

/* dark 模式保持相同 token 语义，调用方不必改 CSS 选择器。 */
/* 暗色前景保持足够亮度，避免代码阅读依赖背景对比。 */
/* 暗色边框避免与深色表面融为一体。 */
/* 暗色新增和删除使用不同语义色，但仍保留 marker。 */
/* 暗色模式仍只提供语义 token，不修改宿主页面背景。 */
:where(dinghai-diff-viewer[data-theme='dark']) {
  --dinghai-diff-viewer-text: #e6edf3;
  --dinghai-diff-viewer-text-muted: #9198a1;
  --dinghai-diff-viewer-border: #3d444d;
  --dinghai-diff-viewer-focus: #4493f8;
  --dinghai-diff-viewer-surface: #0d1117;
  --dinghai-diff-viewer-surface-subtle: #151b23;
  --dinghai-diff-viewer-selected: #1c2c44;
  --dinghai-diff-viewer-added: #12261e;
  --dinghai-diff-viewer-deleted: #25171c;
  --dinghai-diff-viewer-added-marker: #3fb950;
  --dinghai-diff-viewer-deleted-marker: #f85149;
  --dinghai-diff-viewer-modified-marker: #d29922;
  --dinghai-diff-viewer-renamed-marker: #a371f7;
  --dinghai-diff-viewer-match: #5c4400;
  --dinghai-diff-viewer-match-current: #9e6a03;
}

/* mixed 模式：卡片和代码区使用深色调色板。 */
/* 文件导航在下方单独回落到浅色调色板，形成明暗拼接。 */
:where(dinghai-diff-viewer[data-theme='mixed']) {
  --dinghai-diff-viewer-text: #e6edf3;
  --dinghai-diff-viewer-text-muted: #9198a1;
  --dinghai-diff-viewer-border: #3d444d;
  --dinghai-diff-viewer-focus: #4493f8;
  --dinghai-diff-viewer-surface: #0d1117;
  --dinghai-diff-viewer-surface-subtle: #151b23;
  --dinghai-diff-viewer-selected: #1c2c44;
  --dinghai-diff-viewer-added: #12261e;
  --dinghai-diff-viewer-deleted: #25171c;
  --dinghai-diff-viewer-added-marker: #3fb950;
  --dinghai-diff-viewer-deleted-marker: #f85149;
  --dinghai-diff-viewer-modified-marker: #d29922;
  --dinghai-diff-viewer-renamed-marker: #a371f7;
  --dinghai-diff-viewer-match: #5c4400;
  --dinghai-diff-viewer-match-current: #9e6a03;
}

/* mixed 的导航区域覆写同名 token，子树自动继承浅色值。 */
/* token 级覆写不改 DOM 和交互，徽章和选中态沿用同一套规则。 */
:where(dinghai-diff-viewer[data-theme='mixed']) .dinghai-diff-viewer__navigation-shell {
  --dinghai-diff-viewer-text: #1f2328;
  --dinghai-diff-viewer-text-muted: #59636e;
  --dinghai-diff-viewer-border: #d1d9e0;
  --dinghai-diff-viewer-focus: #0969da;
  --dinghai-diff-viewer-surface: #ffffff;
  --dinghai-diff-viewer-surface-subtle: #f6f8fa;
  --dinghai-diff-viewer-selected: #ddf4ff;
  --dinghai-diff-viewer-added-marker: #1a7f37;
  --dinghai-diff-viewer-deleted-marker: #cf222e;
  --dinghai-diff-viewer-modified-marker: #9a6700;
  --dinghai-diff-viewer-renamed-marker: #8250df;
  --dinghai-diff-viewer-match: #fff8c5;
  --dinghai-diff-viewer-match-current: #ffd33d;
}

/* system 模式的浅色值是媒体查询未命中时的稳定回退。 */
/* system 模式不调用 matchMedia，浏览器 CSS 媒体规则负责同步。 */
/* system 的 token 名称与显式模式一致，便于宿主覆盖。 */
/* system 的浅色表面不会改变 inherited 模式的行为。 */
/* system 的深色表面只在媒体查询命中时覆盖浅色回退。 */
/* system 默认跟随 prefers-color-scheme，避免 JS 监听造成额外重绘。 */
:where(dinghai-diff-viewer[data-theme='system']) {
  --dinghai-diff-viewer-text: #1f2328;
  --dinghai-diff-viewer-text-muted: #59636e;
  --dinghai-diff-viewer-border: #d1d9e0;
  --dinghai-diff-viewer-focus: #0969da;
  --dinghai-diff-viewer-surface: #ffffff;
  --dinghai-diff-viewer-surface-subtle: #f6f8fa;
  --dinghai-diff-viewer-selected: #ddf4ff;
  --dinghai-diff-viewer-added: #dafbe1;
  --dinghai-diff-viewer-deleted: #ffebe9;
  --dinghai-diff-viewer-added-marker: #1a7f37;
  --dinghai-diff-viewer-deleted-marker: #cf222e;
  --dinghai-diff-viewer-modified-marker: #9a6700;
  --dinghai-diff-viewer-renamed-marker: #8250df;
  --dinghai-diff-viewer-match: #fff8c5;
  --dinghai-diff-viewer-match-current: #ffd33d;
}

/* 媒体查询只改变 token，不改变 DOM、焦点或当前文件。 */
/* system 暗色表面保持代码区域的层次感。 */
/* system 暗色 marker 仍然可由宿主覆盖。 */
@media (prefers-color-scheme: dark) {
  :where(dinghai-diff-viewer[data-theme='system']) {
    --dinghai-diff-viewer-text: #e6edf3;
    --dinghai-diff-viewer-text-muted: #9198a1;
    --dinghai-diff-viewer-border: #3d444d;
    --dinghai-diff-viewer-focus: #4493f8;
    --dinghai-diff-viewer-surface: #0d1117;
    --dinghai-diff-viewer-surface-subtle: #151b23;
    --dinghai-diff-viewer-selected: #1c2c44;
    --dinghai-diff-viewer-added: #12261e;
    --dinghai-diff-viewer-deleted: #25171c;
    --dinghai-diff-viewer-added-marker: #3fb950;
    --dinghai-diff-viewer-deleted-marker: #f85149;
    --dinghai-diff-viewer-modified-marker: #d29922;
    --dinghai-diff-viewer-renamed-marker: #a371f7;
    --dinghai-diff-viewer-match: #5c4400;
    --dinghai-diff-viewer-match-current: #9e6a03;
  }
}

/* grid 的第二列允许收缩，防止长路径撑破宿主容器。 */
/* overflow hidden 只约束组件边框，代码滚动交给内部节点。 */
/* border-radius 保持组件作为嵌入式卡片时的边界感。 */
/* 宽布局的导航宽度使用 minmax，避免路径列无限扩张。 */
/* 宽布局的内容列使用 1fr，保证差异区获得剩余空间。 */
/* A+C 宽容器保持文件导航与单文件 diff 并列。 */
/* block-size 100% 让组件填满宿主给定的高度，未给定则随内容收缩。 */
dinghai-diff-viewer > .dinghai-diff-viewer {
  display: grid;
  grid-template-columns: minmax(13rem, 20rem) minmax(0, 1fr);
  block-size: 100%;
  min-block-size: 12rem;
  overflow: hidden;
  border: 1px solid var(--dinghai-diff-viewer-border);
  border-radius: 0.5rem;
  color: var(--dinghai-diff-viewer-text, inherit);
  background: var(--dinghai-diff-viewer-surface, transparent);
}

/* shell 是纵列 flex：toggle 在上、导航填满剩余高度。 */
/* 导航背景贯穿卡片全高，两栏在视觉上是一个整体。 */
/* color 挂在 shell 上，mixed 模式的浅色文字才能覆盖根节点继承。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigation-shell {
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  min-block-size: 0;
  color: var(--dinghai-diff-viewer-text, inherit);
}

/* 宽容器保留完整文件导航，toggle 只服务窄容器。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigation-toggle {
  display: none;
}

/* 导航列的 min-inline-size 是窄容器收缩的前提。 */
/* padding 保证触摸目标不会贴住组件边缘。 */
/* end border 在宽布局中明确导航和内容的分界。 */
/* flex:1 让导航填满 shell 全高，文件过多时独立滚动。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigator {
  flex: 1 1 auto;
  min-inline-size: 0;
  min-block-size: 0;
  padding: 0.5rem;
  overflow: auto;
  border-inline-end: 1px solid var(--dinghai-diff-viewer-border);
  background: var(--dinghai-diff-viewer-surface-subtle, transparent);
}

/* 过滤框固定在文件列表上方，样式保持轻量不抢视觉。 */
/* 无匹配提示使用真实文本节点，辅助技术可以读取。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__filter {
  inline-size: 100%;
  margin-block-end: 0.5rem;
  padding: 0.3125rem 0.5rem;
  border: 1px solid var(--dinghai-diff-viewer-border);
  border-radius: 0.375rem;
  color: inherit;
  font-size: 0.75rem;
  background: var(--dinghai-diff-viewer-surface, transparent);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__filter:focus-visible {
  outline: 2px solid var(--dinghai-diff-viewer-focus);
  outline-offset: 1px;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__filter-empty {
  display: block;
  padding: 0.75rem 0.5rem;
  color: var(--dinghai-diff-viewer-text-muted, currentColor);
  font-size: 0.75rem;
  text-align: center;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__filter-empty[hidden] {
  display: none;
}

/* listbox 采用 grid，文件数量增长时仍保持均匀间距。 */
/* file button 的最小高度满足窄屏触摸操作。 */
/* active 状态同时使用边框和表面，避免只依赖颜色。 */
/* 文件名列允许收缩，避免长路径撑开导航。 */
/* button 保留原生语义，样式不替换键盘操作。 */
/* 文件列表项使用 button 语义，不依赖颜色表达状态。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file-list {
  display: grid;
  gap: 0.125rem;
}

/* hover 使用与导航底色相反的表面，active 使用 selected token。 */
/* active 额外提供 inline-start 强调条，扫描长列表时更易定位。 */
/* focus-visible 只在键盘导航时显示强焦点。 */
/* status 字母提供 added/deleted/modified/renamed 的文字线索。 */
/* 当前项和 hover 项都有边框反馈，避免焦点只靠颜色。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  inline-size: 100%;
  min-block-size: 2rem;
  padding: 0.375rem 0.5rem;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  color: inherit;
  font-size: 0.8125rem;
  text-align: start;
  background: transparent;
  cursor: pointer;
}

/* 被过滤隐藏的文件不占据布局空间。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file[hidden] {
  display: none;
}

/* hover 反馈独立于 active，避免选中项被 hover 覆盖。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:hover {
  border-color: var(--dinghai-diff-viewer-border);
  background: var(--dinghai-diff-viewer-surface, transparent);
}

/* active 的强调条使用物理 inset，RTL 场景退化为普通选中背景。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file--active,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file--active:hover {
  border-color: var(--dinghai-diff-viewer-border);
  background: var(--dinghai-diff-viewer-selected, var(--dinghai-diff-viewer-surface, transparent));
  box-shadow: inset 0.1875rem 0 0 0 var(--dinghai-diff-viewer-focus, transparent);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:focus-visible {
  outline: 2px solid var(--dinghai-diff-viewer-focus);
  outline-offset: 2px;
}

/* 状态字母 A/D/M/R 与颜色同时存在，满足非颜色识别。 */
/* 圆形徽章让状态列在文件列表中形成稳定扫描轴。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  inline-size: 1.375rem;
  block-size: 1.375rem;
  border: 1px solid var(--dinghai-diff-viewer-border);
  border-radius: 9999px;
  color: var(--dinghai-diff-viewer-text-muted, currentColor);
  background: var(--dinghai-diff-viewer-surface, transparent);
  font: 600 0.6875rem/1 ui-monospace, SFMono-Regular, Menlo, monospace;
}

/* 每种状态使用独立语义色，字母本身仍是主要线索。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status--added {
  color: var(--dinghai-diff-viewer-added-marker, currentColor);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status--deleted {
  color: var(--dinghai-diff-viewer-deleted-marker, currentColor);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status--modified {
  color: var(--dinghai-diff-viewer-modified-marker, currentColor);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status--renamed {
  color: var(--dinghai-diff-viewer-renamed-marker, currentColor);
}

/* color-mix 可用时徽章获得同色系浅色底，不支持时退化为描边徽章。 */
@supports (color: color-mix(in srgb, red 50%, blue)) {
  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status--added {
    border-color: color-mix(in srgb, var(--dinghai-diff-viewer-added-marker) 35%, transparent);
    background: color-mix(in srgb, var(--dinghai-diff-viewer-added-marker) 10%, transparent);
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status--deleted {
    border-color: color-mix(in srgb, var(--dinghai-diff-viewer-deleted-marker) 35%, transparent);
    background: color-mix(in srgb, var(--dinghai-diff-viewer-deleted-marker) 10%, transparent);
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status--modified {
    border-color: color-mix(in srgb, var(--dinghai-diff-viewer-modified-marker) 35%, transparent);
    background: color-mix(in srgb, var(--dinghai-diff-viewer-modified-marker) 10%, transparent);
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status--renamed {
    border-color: color-mix(in srgb, var(--dinghai-diff-viewer-renamed-marker) 35%, transparent);
    background: color-mix(in srgb, var(--dinghai-diff-viewer-renamed-marker) 10%, transparent);
  }
}

/* :has 可用时文件名与状态徽章同色，长列表按颜色即可分区。 */
/* 不支持 :has 的宿主保持普通文本色，状态字母仍然可读。 */
@supports selector(:has(*)) {
  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:has(> .dinghai-diff-viewer__status--added) .dinghai-diff-viewer__file-name {
    color: var(--dinghai-diff-viewer-added-marker, inherit);
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:has(> .dinghai-diff-viewer__status--deleted) .dinghai-diff-viewer__file-name {
    color: var(--dinghai-diff-viewer-deleted-marker, inherit);
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:has(> .dinghai-diff-viewer__status--modified) .dinghai-diff-viewer__file-name {
    color: var(--dinghai-diff-viewer-modified-marker, inherit);
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:has(> .dinghai-diff-viewer__status--renamed) .dinghai-diff-viewer__file-name {
    color: var(--dinghai-diff-viewer-renamed-marker, inherit);
  }
}

/* 增删统计使用等宽小字，+ 与 − 文本本身就是语义线索。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__stats {
  display: inline-flex;
  gap: 0.375rem;
  font: 600 0.6875rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  white-space: nowrap;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__stats-added {
  color: var(--dinghai-diff-viewer-added-marker, currentColor);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__stats-deleted {
  color: var(--dinghai-diff-viewer-deleted-marker, currentColor);
}

/* 路径允许断词，但代码行仍由滚动容器保持原始宽度。 */
/* content 的 min-inline-size: 0 是 grid 子项正确收缩的关键。 */
/* header 不参与代码滚动，当前文件路径始终可见。 */
/* 路径和代码允许断词，避免窄容器撑破组件。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file-name,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__path,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code {
  overflow-wrap: anywhere;
}

/* 右侧内容设置最小尺寸，保留长行横向滚动空间。 */
/* 纵列 flex 让标题固定、代码区在受限高度内滚动。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__content {
  display: flex;
  flex-direction: column;
  min-inline-size: 0;
  min-block-size: 0;
}

/* 当前文件路径作为单文件聚焦标题展示。 */
/* flex none 保证标题在受限高度下不被压缩。 */
/* 头部是 flex 工具栏：路径与统计在前，搜索和布局切换靠后。 */
/* 窄容器允许工具栏换行，控件不会被挤出卡片。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__header {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  padding: 0.5rem 1rem;
  border-block-end: 1px solid var(--dinghai-diff-viewer-border);
  background: var(--dinghai-diff-viewer-surface, transparent);
  font: 600 0.8125rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
}

/* 路径占据剩余空间，把工具栏推到行尾。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__path {
  flex: 1 1 auto;
  min-inline-size: 0;
}

/* 工具栏控件使用统一的小号尺寸，避免头部过高。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__toolbar {
  display: flex;
  flex: none;
  align-items: center;
  gap: 0.375rem;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__search {
  inline-size: 10rem;
  padding: 0.25rem 0.5rem;
  border: 1px solid var(--dinghai-diff-viewer-border);
  border-radius: 0.375rem;
  color: inherit;
  font: 400 0.75rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--dinghai-diff-viewer-surface-subtle, transparent);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__search:focus-visible {
  outline: 2px solid var(--dinghai-diff-viewer-focus);
  outline-offset: 1px;
}

/* 命中计数器使用固定宽度，数字变化不会推动相邻控件。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__search-count {
  min-inline-size: 2.75rem;
  color: var(--dinghai-diff-viewer-text-muted, currentColor);
  font: 400 0.75rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  text-align: center;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__search-button,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__view-toggle {
  min-block-size: 1.625rem;
  padding: 0.125rem 0.4375rem;
  border: 1px solid var(--dinghai-diff-viewer-border);
  border-radius: 0.375rem;
  color: inherit;
  font: 600 0.75rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--dinghai-diff-viewer-surface, transparent);
  cursor: pointer;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__search-button:hover,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__view-toggle:hover {
  background: var(--dinghai-diff-viewer-surface-subtle, transparent);
}

/* 布局切换按下态使用 selected 表面，状态不依赖颜色单独表达。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__view-toggle[aria-pressed='true'] {
  border-color: var(--dinghai-diff-viewer-focus);
  background: var(--dinghai-diff-viewer-selected, transparent);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__search-button:focus-visible,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__view-toggle:focus-visible {
  outline: 2px solid var(--dinghai-diff-viewer-focus);
  outline-offset: 1px;
}

/* code-scroll 同时承载横向和纵向滚动。 */
/* code 使用 max-content 让长行不被强行换行。 */
/* hunk 使用 pre 保留范围文本和原始空白。 */
/* scrollbar-gutter 减少滚动条出现时的横向跳动。 */
/* overscroll-behavior 让嵌入式查看器不抢宿主滚动。 */
/* 只在代码区域滚动，导航栏与标题保持稳定。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code-scroll {
  flex: 1 1 auto;
  min-inline-size: 0;
  min-block-size: 0;
  max-inline-size: 100%;
  overflow: auto;
}

/* line 的固定前三列维持两侧行号和 marker 对齐。 */
/* added 行的背景只做辅助，文本 marker 才是核心语义。 */
/* deleted 行与 added 行使用对称结构，方便主题覆盖。 */
/* 代码使用等宽字体并保留原始空白。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code {
  min-inline-size: max-content;
  padding-block: 0.25rem;
  font: 0.8125rem/1.6 ui-monospace, SFMono-Regular, Menlo, monospace;
  tab-size: 4;
}

/* 行号不应被复制到代码文本中，故保持不可选。 */
/* marker 不因颜色失效，+ 和 - 始终写入 DOM 文本。 */
/* 空态和错误态使用真实文本节点，辅助技术可以读取。 */
/* hunk 元信息独立成行，sticky 让长 hunk 滚动时范围始终可见。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__hunk {
  position: sticky;
  inset-block-start: 0;
  z-index: 1;
  padding: 0.25rem 1rem;
  border-block-end: 1px solid var(--dinghai-diff-viewer-border);
  color: var(--dinghai-diff-viewer-focus, currentColor);
  background: var(--dinghai-diff-viewer-selected, transparent);
  font-size: 0.75rem;
  white-space: pre;
}

/* 行号、marker、代码文本各自占据可预测列。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line {
  display: grid;
  grid-template-columns: 3.25rem 3.25rem 1.5rem max-content;
  min-inline-size: max-content;
  padding-inline-end: 1rem;
  white-space: pre;
}

/* 新增和删除行使用背景作为辅助提示，但不依赖背景传达语义。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line--added {
  background: var(--dinghai-diff-viewer-added);
}

/* 删除行的辅助背景。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line--deleted {
  background: var(--dinghai-diff-viewer-deleted);
}

/* 行号弱化展示并带独立槽底色，形成稳定的 gutter 扫描列。 */
/* 代码文本仍保持主要阅读权重。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line-number {
  padding-inline: 0.5rem;
  color: var(--dinghai-diff-viewer-text-muted, currentColor);
  text-align: end;
  user-select: none;
  background: var(--dinghai-diff-viewer-surface-subtle, transparent);
}

/* 变更行的行号槽回落到行背景，color-mix 可用时再加深一档。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line--added > .dinghai-diff-viewer__line-number {
  background: var(--dinghai-diff-viewer-added);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line--deleted > .dinghai-diff-viewer__line-number {
  background: var(--dinghai-diff-viewer-deleted);
}

@supports (color: color-mix(in srgb, red 50%, blue)) {
  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line--added > .dinghai-diff-viewer__line-number {
    background: color-mix(in srgb, var(--dinghai-diff-viewer-added-marker) 15%, var(--dinghai-diff-viewer-added));
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line--deleted > .dinghai-diff-viewer__line-number {
    background: color-mix(in srgb, var(--dinghai-diff-viewer-deleted-marker) 15%, var(--dinghai-diff-viewer-deleted));
  }
}

/* +、-、空格 marker 是变更类型的稳定文本标识。 */
/* marker 列的 inline-start 分隔线把行号槽和代码区划开。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__marker {
  border-inline-start: 1px solid var(--dinghai-diff-viewer-border);
  font-weight: 700;
  text-align: center;
  user-select: none;
}

/* 新增 marker 使用独立语义色，后续可由主题 token 覆盖。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line--added .dinghai-diff-viewer__marker {
  color: var(--dinghai-diff-viewer-added-marker, currentColor);
}

/* 删除 marker 使用独立语义色，后续可由主题 token 覆盖。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line--deleted .dinghai-diff-viewer__marker {
  color: var(--dinghai-diff-viewer-deleted-marker, currentColor);
}

/* 搜索命中使用 mark 语义元素，颜色由 match token 提供。 */
/* 当前命中使用更强的表面并保留轮廓，不依赖颜色单独表达。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__match {
  padding: 0;
  border-radius: 0.125rem;
  color: inherit;
  background: var(--dinghai-diff-viewer-match, #fff8c5);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__match--current {
  background: var(--dinghai-diff-viewer-match-current, #ffd33d);
  outline: 1px solid var(--dinghai-diff-viewer-deleted-marker, currentColor);
}

/* 词级变化在行背景之上再加深一档，标点级变化也能被看见。 */
/* color-mix 不可用时退化为下划线，变化位置仍然可见。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__word--added {
  border-radius: 0.125rem;
  box-shadow: inset 0 -0.125rem 0 0 var(--dinghai-diff-viewer-added-marker, transparent);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__word--deleted {
  border-radius: 0.125rem;
  box-shadow: inset 0 -0.125rem 0 0 var(--dinghai-diff-viewer-deleted-marker, transparent);
}

@supports (color: color-mix(in srgb, red 50%, blue)) {
  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__word--added {
    background: color-mix(in srgb, var(--dinghai-diff-viewer-added-marker) 25%, transparent);
    box-shadow: none;
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__word--deleted {
    background: color-mix(in srgb, var(--dinghai-diff-viewer-deleted-marker) 25%, transparent);
    box-shadow: none;
  }
}

/* 折叠占位是整宽按钮，点击展开被隐藏的上下文。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__expander {
  display: block;
  inline-size: 100%;
  padding: 0.25rem 1rem;
  border: 0;
  color: var(--dinghai-diff-viewer-focus, currentColor);
  font: 400 0.75rem/1.6 ui-monospace, SFMono-Regular, Menlo, monospace;
  text-align: start;
  background: var(--dinghai-diff-viewer-surface-subtle, transparent);
  cursor: pointer;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__expander:hover {
  background: var(--dinghai-diff-viewer-selected, transparent);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__expander:focus-visible {
  outline: 2px solid var(--dinghai-diff-viewer-focus);
  outline-offset: -2px;
}

/* split 布局的代码区不追求 max-content，长行在两栏内折行。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code--split {
  min-inline-size: 0;
}

/* 每行对照是独立 grid，行号列固定、代码列均分剩余宽度。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__split-line {
  display: grid;
  grid-template-columns: 3.25rem minmax(0, 1fr) 3.25rem minmax(0, 1fr);
}

/* split 单元格保留缩进但允许折行，避免横向滚动。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code-text {
  white-space: pre;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code--split .dinghai-diff-viewer__code-text {
  display: block;
  padding-inline: 0.5rem;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code--split .dinghai-diff-viewer__code-text--added {
  background: var(--dinghai-diff-viewer-added);
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code--split .dinghai-diff-viewer__code-text--deleted {
  background: var(--dinghai-diff-viewer-deleted);
}

/* 配对空位使用弱化表面，提示该侧没有对应行。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code--split .dinghai-diff-viewer__code-text--empty {
  background: var(--dinghai-diff-viewer-surface-subtle, transparent);
}

/* 错误背景采用 deleted 语义 token，宿主可统一替换。 */
/* empty-file 与 empty document 共享最小高度，减少布局跳动。 */
/* error 具有独立前景色，且同时带 alert 角色。 */
/* 空状态和错误状态都占据内容区，避免残留旧 diff。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__empty,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__empty-file,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__error {
  display: grid;
  min-block-size: 12rem;
  place-content: center;
  gap: 0.5rem;
  padding: 1.5rem;
  color: var(--dinghai-diff-viewer-text-muted, currentColor);
  font-size: 0.875rem;
  text-align: center;
}

/* 错误状态保留明确的文本对比度和背景提示。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__error {
  color: var(--dinghai-diff-viewer-deleted-marker, currentColor);
  background: var(--dinghai-diff-viewer-deleted, transparent);
}

/* container query 不依赖 viewport，适配侧栏、弹窗和嵌入卡片。 */
/* 窄布局先堆叠导航，再展示当前 diff，保证阅读顺序。 */
/* 导航最大高度避免文件列表吞掉整个窄屏代码区。 */
/* 容器查询是主响应式路径：窄容器将导航堆叠到代码面板上方。 */
@container (max-width: 42rem) {
  dinghai-diff-viewer > .dinghai-diff-viewer {
    grid-template-columns: minmax(0, 1fr);
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigator {
    max-block-size: 12rem;
    overflow: auto;
    border-inline-end: 0;
    border-block-end: 1px solid var(--dinghai-diff-viewer-border);
  }
}

/* media fallback 只在 container query 不可用时兜底。 */
/* fallback 仍保持相同 DOM 顺序和交互行为。 */
/* code-scroll 的 overscroll 限制避免滚动链污染宿主页面。 */
/* 不支持 container query 的宿主仍通过 viewport media 获得窄屏 fallback。 */
@supports not (container-type: inline-size) {
  @media (max-width: 42rem) {
    dinghai-diff-viewer > .dinghai-diff-viewer {
      grid-template-columns: minmax(0, 1fr);
    }

    dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigation-toggle {
      display: block;
      inline-size: 100%;
      padding: 0.625rem 0.75rem;
      border: 0;
      border-block-end: 1px solid var(--dinghai-diff-viewer-border);
      color: inherit;
      font: 600 0.8125rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
      text-align: start;
      background: var(--dinghai-diff-viewer-surface-subtle, transparent);
      cursor: pointer;
    }

    dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigator {
      max-block-size: 12rem;
      overflow: auto;
      border-inline-end: 0;
      border-block-end: 1px solid var(--dinghai-diff-viewer-border);
    }

    dinghai-diff-viewer > .dinghai-diff-viewer[data-navigation-open='false'] .dinghai-diff-viewer__navigator {
      display: none;
    }
  }
}

/* 支持容器查询时，drawer 按组件容器宽度切换而不是 viewport 宽度。 */
@container (max-width: 42rem) {
  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigation-toggle {
    display: block;
    inline-size: 100%;
    padding: 0.625rem 0.75rem;
    border: 0;
    border-block-end: 1px solid var(--dinghai-diff-viewer-border);
    color: inherit;
    font: 600 0.8125rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
    text-align: start;
    background: var(--dinghai-diff-viewer-surface-subtle, transparent);
    cursor: pointer;
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigator {
    max-block-size: 12rem;
    overflow: auto;
    border-inline-end: 0;
    border-block-end: 1px solid var(--dinghai-diff-viewer-border);
  }

  dinghai-diff-viewer > .dinghai-diff-viewer[data-navigation-open='false'] .dinghai-diff-viewer__navigator {
    display: none;
  }
}

/* reduced-motion 只关闭非必要动画，不关闭焦点和选择反馈。 */
/* forced-colors 使用系统颜色关键字，尊重用户强制对比设置。 */
/* 强制颜色模式仍保留 active 边界和 marker 文本。 */
/* animation-iteration-count 避免残留动效重复播放。 */
/* focus-visible 轮廓在两种辅助偏好下都保持可见。 */
/* 保留代码横向滚动，避免长行覆盖窄屏控制区。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code-scroll {
  overscroll-behavior-inline: contain;
  scrollbar-gutter: stable;
}

/* reduced-motion 下不依赖动画表达选择反馈。 */
@media (prefers-reduced-motion: reduce) {
  dinghai-diff-viewer > .dinghai-diff-viewer,
  dinghai-diff-viewer > .dinghai-diff-viewer * {
    scroll-behavior: auto;
    transition-duration: 0.01ms;
    animation-duration: 0.01ms;
    animation-iteration-count: 1;
  }
}

/* 强制颜色模式保留边界、焦点和文本 marker 的可识别性。 */
@media (forced-colors: active) {
  dinghai-diff-viewer > .dinghai-diff-viewer {
    border-color: CanvasText;
    background: Canvas;
    color: CanvasText;
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file--active,
  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:focus-visible {
    border-color: Highlight;
    outline-color: Highlight;
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status {
    border-color: CanvasText;
    color: CanvasText;
    background: Canvas;
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line-number {
    background: Canvas;
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__hunk {
    color: CanvasText;
    background: Canvas;
    border-block-end-color: CanvasText;
  }

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__marker {
    color: CanvasText;
  }
}
`;
