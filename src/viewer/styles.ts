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
/* focus token 统一键盘焦点的可见轮廓。 */
/* surface token 只作用于组件内部表面。 */
/* subtle surface token 区分文件导航与代码区。 */
/* selected token 同时服务选中文件和 hunk 标题。 */
/* added token 是新增行的辅助背景。 */
/* deleted token 是删除行的辅助背景。 */
/* marker token 让文本符号拥有独立可覆盖颜色。 */
/* 显式模式提供低优先级默认值，宿主自定义 token 可以覆盖它们。 */
:where(dinghai-diff-viewer[data-theme='light']) {
  --dinghai-diff-viewer-text: #172033;
  --dinghai-diff-viewer-text-muted: #667085;
  --dinghai-diff-viewer-border: #d7dce3;
  --dinghai-diff-viewer-focus: #2563eb;
  --dinghai-diff-viewer-surface: #ffffff;
  --dinghai-diff-viewer-surface-subtle: #f8fafc;
  --dinghai-diff-viewer-selected: #eef4ff;
  --dinghai-diff-viewer-added: #e8f7ed;
  --dinghai-diff-viewer-deleted: #fff0f0;
  --dinghai-diff-viewer-added-marker: #087f3e;
  --dinghai-diff-viewer-deleted-marker: #b42318;
}

/* dark 模式保持相同 token 语义，调用方不必改 CSS 选择器。 */
/* 暗色前景保持足够亮度，避免代码阅读依赖背景对比。 */
/* 暗色边框避免与深色表面融为一体。 */
/* 暗色新增和删除使用不同语义色，但仍保留 marker。 */
/* 暗色模式仍只提供语义 token，不修改宿主页面背景。 */
:where(dinghai-diff-viewer[data-theme='dark']) {
  --dinghai-diff-viewer-text: #e6edf7;
  --dinghai-diff-viewer-text-muted: #aab7c8;
  --dinghai-diff-viewer-border: #3b4658;
  --dinghai-diff-viewer-focus: #79b8ff;
  --dinghai-diff-viewer-surface: #111827;
  --dinghai-diff-viewer-surface-subtle: #182235;
  --dinghai-diff-viewer-selected: #243b5a;
  --dinghai-diff-viewer-added: #143b2a;
  --dinghai-diff-viewer-deleted: #4a2226;
  --dinghai-diff-viewer-added-marker: #7ee2a8;
  --dinghai-diff-viewer-deleted-marker: #ff9b9b;
}

/* system 模式的浅色值是媒体查询未命中时的稳定回退。 */
/* system 模式不调用 matchMedia，浏览器 CSS 媒体规则负责同步。 */
/* system 的 token 名称与显式模式一致，便于宿主覆盖。 */
/* system 的浅色表面不会改变 inherited 模式的行为。 */
/* system 的深色表面只在媒体查询命中时覆盖浅色回退。 */
/* system 默认跟随 prefers-color-scheme，避免 JS 监听造成额外重绘。 */
:where(dinghai-diff-viewer[data-theme='system']) {
  --dinghai-diff-viewer-text: #172033;
  --dinghai-diff-viewer-text-muted: #667085;
  --dinghai-diff-viewer-border: #d7dce3;
  --dinghai-diff-viewer-focus: #2563eb;
  --dinghai-diff-viewer-surface: #ffffff;
  --dinghai-diff-viewer-surface-subtle: #f8fafc;
  --dinghai-diff-viewer-selected: #eef4ff;
  --dinghai-diff-viewer-added: #e8f7ed;
  --dinghai-diff-viewer-deleted: #fff0f0;
  --dinghai-diff-viewer-added-marker: #087f3e;
  --dinghai-diff-viewer-deleted-marker: #b42318;
}

/* 媒体查询只改变 token，不改变 DOM、焦点或当前文件。 */
/* system 暗色表面保持代码区域的层次感。 */
/* system 暗色 marker 仍然可由宿主覆盖。 */
@media (prefers-color-scheme: dark) {
  :where(dinghai-diff-viewer[data-theme='system']) {
    --dinghai-diff-viewer-text: #e6edf7;
    --dinghai-diff-viewer-text-muted: #aab7c8;
    --dinghai-diff-viewer-border: #3b4658;
    --dinghai-diff-viewer-focus: #79b8ff;
    --dinghai-diff-viewer-surface: #111827;
    --dinghai-diff-viewer-surface-subtle: #182235;
    --dinghai-diff-viewer-selected: #243b5a;
    --dinghai-diff-viewer-added: #143b2a;
    --dinghai-diff-viewer-deleted: #4a2226;
    --dinghai-diff-viewer-added-marker: #7ee2a8;
    --dinghai-diff-viewer-deleted-marker: #ff9b9b;
  }
}

/* grid 的第二列允许收缩，防止长路径撑破宿主容器。 */
/* overflow hidden 只约束组件边框，代码滚动交给内部节点。 */
/* border-radius 保持组件作为嵌入式卡片时的边界感。 */
/* 宽布局的导航宽度使用 minmax，避免路径列无限扩张。 */
/* 宽布局的内容列使用 1fr，保证差异区获得剩余空间。 */
/* A+C 宽容器保持文件导航与单文件 diff 并列。 */
dinghai-diff-viewer > .dinghai-diff-viewer {
  display: grid;
  grid-template-columns: minmax(12rem, 18rem) minmax(0, 1fr);
  min-block-size: 12rem;
  overflow: hidden;
  border: 1px solid var(--dinghai-diff-viewer-border);
  border-radius: 0.5rem;
  color: var(--dinghai-diff-viewer-text, inherit);
  background: var(--dinghai-diff-viewer-surface, transparent);
}

/* 宽容器中 shell 只是第一列的布局承载，不改变 A+C 两列结构。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigation-shell {
  min-inline-size: 0;
}

/* 宽容器保留完整文件导航，toggle 只服务窄容器。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigation-toggle {
  display: none;
}

/* 导航列的 min-inline-size 是窄容器收缩的前提。 */
/* padding 保证触摸目标不会贴住组件边缘。 */
/* end border 在宽布局中明确导航和内容的分界。 */
/* 左侧导航在窄容器中可独立滚动，不会挤压代码面板。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__navigator {
  min-inline-size: 0;
  padding: 0.75rem;
  border-inline-end: 1px solid var(--dinghai-diff-viewer-border);
  background: var(--dinghai-diff-viewer-surface-subtle, transparent);
}

/* listbox 采用 grid，文件数量增长时仍保持均匀间距。 */
/* file button 的最小高度满足窄屏触摸操作。 */
/* active 状态同时使用边框和表面，避免只依赖颜色。 */
/* 文件名列允许收缩，避免长路径撑开导航。 */
/* button 保留原生语义，样式不替换键盘操作。 */
/* 文件列表项使用 button 语义，不依赖颜色表达状态。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file-list {
  display: grid;
  gap: 0.25rem;
}

/* hover 反馈与 active 反馈共用 token，减少视觉状态分叉。 */
/* focus-visible 只在键盘导航时显示强焦点。 */
/* status 字母提供 added/deleted/modified/renamed 的文字线索。 */
/* 当前项和 hover 项共享边框反馈，避免焦点只靠颜色。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.5rem;
  inline-size: 100%;
  min-block-size: 2.25rem;
  padding: 0.5rem 0.625rem;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  color: inherit;
  text-align: start;
  background: transparent;
  cursor: pointer;
}

/* 键盘用户需要稳定的高对比可见焦点。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:hover,
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file--active {
  border-color: var(--dinghai-diff-viewer-border);
  background: var(--dinghai-diff-viewer-selected, var(--dinghai-diff-viewer-surface, transparent));
}

dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__file:focus-visible {
  outline: 2px solid var(--dinghai-diff-viewer-focus);
  outline-offset: 2px;
}

/* 状态字母 A/D/M/R 与颜色同时存在，满足非颜色识别。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__status {
  min-inline-size: 1.25rem;
  color: var(--dinghai-diff-viewer-text-muted, currentColor);
  font: 700 0.75rem/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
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
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__content {
  min-inline-size: 0;
  min-block-size: 0;
}

/* 当前文件路径作为单文件聚焦标题展示。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__header {
  padding: 0.875rem 1rem;
  border-block-end: 1px solid var(--dinghai-diff-viewer-border);
  font: 600 0.9375rem/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
}

/* code-scroll 同时承载横向和纵向滚动。 */
/* code 使用 max-content 让长行不被强行换行。 */
/* hunk 使用 pre 保留范围文本和原始空白。 */
/* scrollbar-gutter 减少滚动条出现时的横向跳动。 */
/* overscroll-behavior 让嵌入式查看器不抢宿主滚动。 */
/* 只在代码区域滚动，导航栏与标题保持稳定。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code-scroll {
  min-inline-size: 0;
  max-inline-size: 100%;
  overflow: auto;
}

/* line 的固定前三列维持两侧行号和 marker 对齐。 */
/* added 行的背景只做辅助，文本 marker 才是核心语义。 */
/* deleted 行与 added 行使用对称结构，方便主题覆盖。 */
/* 代码使用等宽字体并保留原始空白。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__code {
  min-inline-size: max-content;
  padding-block: 0.5rem;
  font: 0.8125rem/1.7 ui-monospace, SFMono-Regular, Menlo, monospace;
}

/* 行号不应被复制到代码文本中，故保持不可选。 */
/* marker 不因颜色失效，+ 和 - 始终写入 DOM 文本。 */
/* 空态和错误态使用真实文本节点，辅助技术可以读取。 */
/* hunk 元信息独立成行，便于后续定位和无障碍增强。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__hunk {
  padding: 0.375rem 1rem;
  color: var(--dinghai-diff-viewer-focus, currentColor);
  background: var(--dinghai-diff-viewer-selected, transparent);
  white-space: pre;
}

/* 行号、marker、代码文本各自占据可预测列。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line {
  display: grid;
  grid-template-columns: 4rem 4rem 1.5rem max-content;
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

/* 行号弱化展示，代码文本仍保持主要阅读权重。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__line-number {
  padding-inline: 0.5rem;
  color: var(--dinghai-diff-viewer-text-muted, currentColor);
  text-align: end;
  user-select: none;
}

/* +、-、空格 marker 是变更类型的稳定文本标识。 */
dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__marker {
  font-weight: 700;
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
      text-align: start;
      background: var(--dinghai-diff-viewer-surface-subtle, transparent);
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
    text-align: start;
    background: var(--dinghai-diff-viewer-surface-subtle, transparent);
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

  dinghai-diff-viewer > .dinghai-diff-viewer .dinghai-diff-viewer__marker {
    color: CanvasText;
  }
}
`;
