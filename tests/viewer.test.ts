// @vitest-environment jsdom

/*
 * 查看器第一版交互测试矩阵：
 *
 * 一、注册与公开入口。
 * 1. custom element 注册必须可以重复调用。
 * 2. 导出的类必须能被宿主直接引用。
 * 3. document 属性必须触发同步渲染。
 * 4. 文件列表和右侧聚焦内容必须同时出现。
 *
 * 二、文件选择与焦点。
 * 1. 点击文件按钮应切换当前文件。
 * 2. ArrowUp 和 ArrowDown 应移动列表选择。
 * 3. Home 和 End 应定位到首项和末项。
 * 4. Enter 和 Space 应确认当前按钮。
 * 5. 切换后原始按钮节点应保留，保证焦点可见且稳定。
 * 6. 当前项通过 tabindex、aria-selected 和 class 同步表达。
 *
 * 三、输入状态。
 * 1. 空文档进入 empty state。
 * 2. malformed input 进入 error state。
 * 3. 进入错误状态前的旧 diff 必须被清除。
 * 4. diff-error 事件必须暴露稳定的错误码。
 * 5. raw unified patch 必须继续走 core 标准化入口。
 *
 * 四、内容可读性。
 * 1. 新增和删除行必须有文本 marker。
 * 2. 长行必须位于独立横向滚动容器中。
 * 3. 路径和代码文本必须通过 textContent 写入。
 * 4. light DOM class 名必须稳定，供主题任务继续扩展。
 *
 * 五、范围边界。
 * 1. 本文件不测试主题颜色的最终方案。
 * 2. 本文件不测试容器查询的实际断点效果。
 * 3. 本文件不测试 ES5 打包产物。
 * 4. 本文件只验证任务 2.1 和 2.3 的第一版交互合同。
 * 5. 断言优先检查公开行为，不绑定实现细节。
 * 6. selector 使用组件前缀，避免误命中宿主页面节点。
 * 7. 测试保留事件顺序，方便定位重复派发问题。
 * 8. 测试保留按钮引用，专门验证焦点节点没有被重建。
 * 9. 测试使用同步属性赋值，符合当前轻量组件 API。
 * 10. 测试不要求框架适配器，保证 framework-neutral。
 * 11. 测试不依赖浏览器布局引擎计算实际 scrollWidth。
 * 12. 长行用 class 和文本同时验证滚动区域合同。
 * 13. 错误测试检查旧路径消失，而不是只检查错误节点存在。
 * 14. 空状态测试验证可继续承载宿主布局的根容器。
 * 15. 事件测试检查 detail.file.path，避免只验证事件名称。
 * 16. 注册测试验证重复调用返回相同构造器。
 * 17. raw patch 测试确保 public input 属性可用。
 * 18. 所有测试都在 afterEach 中移除挂载节点。
 * 19. 这些约束为后续主题与发布任务提供回归基线。
 * 20. 新增行为应优先补充本矩阵，再修改组件实现。
 * 21. 文件选择事件必须只在索引真实变化时派发。
 * 22. 事件 detail 使用规范化文件对象，不重新解析展示文本。
 * 23. 错误事件发生后，组件不得继续展示上一次成功的文件。
 * 24. document 属性和 input 属性共享同一个标准化路径。
 * 25. undefined 输入代表主动清空，不等同于 malformed input。
 * 26. 文件按钮采用原生 button，测试不模拟非标准点击控件。
 * 27. listbox 和 option 角色为后续无障碍审计保留语义基础。
 * 28. tabIndex 只让当前项进入自然 Tab 顺序。
 * 29. 方向键导航不会循环，首尾行为保持可预测。
 * 30. 长行测试使用足够长的文本，避免实现通过自动换行蒙混过关。
 * 31. 增删行断言 marker 文本，确保颜色不是唯一语义来源。
 * 32. 每个用例的 fixture 都通过公共 API 进入组件。
 * 33. 测试不直接调用组件私有方法或修改内部状态。
 * 34. 这些断言兼容未来从 light DOM 抽取 CSS 资产。
 * 35. 主题 token 的具体颜色留给任务 2.2，不在这里锁死。
 * 36. 事件名称作为 DOM API 的字符串契约保持英文稳定。
 * 37. 错误 code 作为分支契约保持与 core 一致。
 * 38. 组件注册测试避免重复 define 导致浏览器异常。
 * 39. DOM 清理保证 jsdom 中的 custom element 不跨用例残留。
 * 40. 测试矩阵与 OpenSpec 任务边界保持一一对应。
 *
 * T6 主题与响应式补充矩阵：
 * 41. 默认 inherited 必须反映为可观察的 host 状态。
 * 42. light、dark、system 必须共享同一 theme 属性入口。
 * 43. attribute 和 property 修改必须得到相同的规范化结果。
 * 44. 主题切换不得重建活动按钮或当前代码内容。
 * 45. 主题切换不得清除已经标准化的 document。
 * 46. 宿主 token 覆盖通过 CSS custom property 保持可见。
 * 47. surface、selected、added、deleted 都属于语义 token。
 * 48. marker token 与 +、- 文本标记必须同时存在。
 * 49. container-type 是组件根节点的布局契约。
 * 50. container query 是窄容器布局的主实现路径。
 * 51. viewport media query 是旧浏览器窄布局的 fallback。
 * 52. 窄布局必须使用收缩列而非固定 viewport 宽度。
 * 53. 代码滚动节点必须继续允许长行横向滚动。
 * 54. reduced-motion 规则不能删除键盘反馈。
 * 55. forced-colors 规则不能删除边框和文本 marker。
 * 56. light DOM 样式必须继续使用宿主标签限定范围。
 * 57. 主题测试只检查公开属性和稳定 CSS 契约。
 * 58. 测试不依赖 jsdom 的真实布局计算能力。
 * 59. system 模式由 CSS prefers-color-scheme 负责运行时同步。
 * 60. jsdom 不具备 matchMedia 时不应阻断主题 API 测试。
 * 61. 当前文件路径是主题切换后的内容保留信号。
 * 62. 原活动 button 引用是焦点和滚动保留信号。
 * 63. data-theme 是宿主调试和 CSS 选择的稳定桥接。
 * 64. 测试覆盖 inherited 的不强制调色板语义。
 * 65. 测试覆盖非颜色变更语义，避免无障碍回归。
 * 66. 本任务不测试 ES5 产物，避免越过 release 边界。
 * 67. light 模式测试验证属性反射而非计算样式。
 * 68. dark 模式测试验证直接 attribute 修改路径。
 * 69. system 模式测试验证媒体模式名称不会被降级。
 * 70. inherited 模式测试验证默认值稳定且可观察。
 * 71. token 测试验证宿主可以使用 var() 组合值。
 * 72. selected token 测试覆盖文件选择的视觉语义。
 * 73. added token 测试覆盖新增背景和新增 marker。
 * 74. deleted token 测试覆盖删除背景和删除 marker。
 * 75. 容器规则测试验证布局从组件根建立上下文。
 * 76. fallback 测试验证没有 container query 时仍有规则。
 * 77. 窄布局测试验证导航不会与 diff 使用同一列覆盖。
 * 78. 横向滚动测试验证代码区域而非页面承担长行。
 * 79. focus-visible 规则由样式契约保留给宿主浏览器绘制。
 * 80. reduced-motion 规则由样式契约禁用非必要动画。
 * 81. forced-colors 规则由样式契约使用系统颜色关键字。
 * 82. 测试 fixture 保留 added、deleted 和 context 三种行。
 * 83. 测试 fixture 保留空 hunk 文件，防止主题重绘丢失空态。
 * 84. 主题切换后 document 引用仍然指向规范化模型。
 * 85. 主题切换后 active file 路径仍然可读。
 * 86. 主题切换后 content 节点不被无意义重建。
 * 87. CSS 字符串断言避免依赖 jsdom 不实现的布局引擎。
 * 88. data-theme 断言保证运行时 CSS 选择器能同步命中。
 * 89. theme attribute 断言保证 HTML 宿主可声明初始模式。
 * 90. 主题测试与交互测试共享 mountViewer 生命周期。
 * 91. afterEach 继续清理 host，避免媒体状态跨测试污染。
 * 92. 失败状态测试仍确保主题改动不影响旧 diff 清理。
 * 93. 本文件不修改 core fixture，保持 task 2.2 边界。
 * 94. 本文件不引入真实浏览器依赖，保持 Vitest 可重复运行。
 * 95. 本文件为后续发布 CSS 抽取保留选择器契约。
 * 96. toggle 测试使用 aria-controls 的实际值与列表 ID 比较。
 * 97. drawer 测试通过 click 改变状态，再通过 Escape 验证关闭路径。
 * 98. Escape 测试检查焦点回收，避免只断言布尔属性。
 * 99. 多实例测试验证不同元素不会共享辅助技术目标。
 * 100. ResizeObserver 测试替身暴露手动 trigger，避免依赖真实布局。
 * 101. 根字号测试用 20px 证明断点不是固定 16px 魔法数。
 * 102. 800px 在 42rem/20px 下仍属于窄容器。
 * 103. 900px 在 42rem/20px 下属于宽容器并应恢复导航。
 * 104. 测试结束后移除根字号，避免影响后续用例。
 * 105. 测试结束后恢复原始 ResizeObserver 全局对象。
 * 106. 主题模式验证 attribute 和 property 两种宿主写法。
 * 107. inherited 作为默认值允许宿主自行决定颜色来源。
 * 108. system 作为显式值交给 CSS prefers-color-scheme 处理。
 * 109. token 测试只验证变量存在和可覆盖，不绑定品牌色值。
 * 110. 容器规则测试验证组件建立 inline-size 查询上下文。
 * 111. fallback 测试验证支持检测文本存在，不模拟浏览器能力。
 * 112. 代码滚动测试保持长行文本不丢失。
 * 113. marker 测试保证 added 和 deleted 仍有可复制的文本符号。
 * 114. 空 hunk 测试保证主题切换不会隐藏状态文案。
 * 115. 主题切换测试保留原 active button 引用。
 * 116. 主题切换测试保留原 content 节点引用。
 * 117. 主题切换测试保留规范化 document 的文件顺序。
 * 118. 所有响应式状态均通过宿主公共 API 或 DOM 属性观察。
 * 119. 测试不依赖私有字段名，便于后续实现重构。
 * 120. 这些用例同时为 style.css 抽取和浏览器 smoke test 提供基线。
 * 121. 本文件的 fixture 不承担 parser 边界，parser 由 core 测试覆盖。
 * 122. 本文件的断言重点是视觉结构、交互状态和可访问契约。
 * 123. 每一项响应式行为都有对应的 CSS 字符串或 DOM 状态证据。
 * 124. 测试矩阵完成后，task 2.2 才允许进入发布打包阶段。
 * 125. 新增布局模式时应继续更新该矩阵和 OpenSpec 证据。
 * 126. 根字号回归也保护嵌入式宿主的自定义 typography 设置。
 * 127. 唯一 ID 回归也保护多个 viewer 并列渲染时的读屏关系。
 * 128. drawer 关闭只隐藏导航，不删除当前 diff 的语义内容。
 * 129. 宽布局恢复只改变 aria 状态，不重新标准化输入。
 * 130. 主题和响应式测试共同保证状态机彼此独立。
 * 131. CSS 能力检测与脚本观察器必须使用相同的断点来源。
 * 132. 事件测试不因主题或容器变化而增加伪造事件。
 * 133. 这是发布前最后一层不依赖框架的交互回归。
 * 134. 失败时优先检查稳定属性和事件 detail，而不是截图文本。
 * 135. 所有回归都应能在 Node/jsdom 环境中快速反馈。
 */

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DiffDocument } from '../src/core';
import { DiffViewerElement, defineDiffViewer } from '../src';

/**
 * 创建包含多个文件和多种变更行的测试文档。
 *
 * 该夹具同时覆盖上下文、删除和新增行，
 * 让渲染测试可以验证文本标记而不是只看颜色。
 * 文件列表包含两个不同状态，方便测试选择变化。
 *
 * @returns 可供查看器消费的规范差异文档。
 * @author lvdaxianer@yeah.net
 */
function createDocument(): DiffDocument {
  return {
    files: [
      {
        path: 'src/first.ts',
        status: 'modified',
        hunks: [
          {
            oldStart: 1,
            oldCount: 2,
            newStart: 1,
            newCount: 2,
            lines: [
              { type: 'context', content: 'const before = true;', oldLineNumber: 1, newLineNumber: 1 },
              { type: 'deleted', content: 'const value = 1;', oldLineNumber: 2 },
              { type: 'added', content: 'const value = 2;', newLineNumber: 2 },
            ],
          },
        ],
      },
      {
        path: 'src/second.ts',
        status: 'added',
        hunks: [],
      },
    ],
  };
}

/**
 * 创建并挂载一个查看器实例。
 *
 * 每个测试都从真实 custom element 开始，
 * 从而覆盖注册、connectedCallback 和 light DOM 渲染路径。
 * 测试结束时会清空 body，避免实例状态跨用例泄漏。
 *
 * @returns 已挂载的查看器元素。
 * @author lvdaxianer@yeah.net
 */
function mountViewer(): DiffViewerElement {
  defineDiffViewer();
  const viewer = document.createElement('dinghai-diff-viewer') as DiffViewerElement;
  document.body.append(viewer);
  return viewer;
}

/**
 * 提供可控的 ResizeObserver 测试替身。
 *
 * @author lvdaxianer@yeah.net
 */
class TestResizeObserver {
  private readonly callback: ResizeObserverCallback;

  public constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    lastResizeObserver = this;
  }

  public observe(): void {}

  public disconnect(): void {}

  public trigger(width: number): void {
    this.callback([{ contentRect: { width } as DOMRectReadOnly } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}

let lastResizeObserver: TestResizeObserver | undefined;
const nativeResizeObserver = (globalThis as typeof globalThis & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;

beforeEach(() => {
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: TestResizeObserver,
  });
});

/* 每个用例独立清理宿主 DOM，保证焦点和自定义元素状态可重复。 */
afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.style.removeProperty('font-size');
  lastResizeObserver = undefined;
  Object.defineProperty(globalThis, 'ResizeObserver', {
    configurable: true,
    value: nativeResizeObserver,
  });
});

describe('DiffViewerElement', () => {
  /* 首先验证公共导出和首屏结构，锁定 A+C 的左右两栏骨架。 */
  it('幂等注册并通过 document 属性渲染文件列表和单文件 diff', () => {
    const first = defineDiffViewer();
    const second = defineDiffViewer();
    const viewer = mountViewer();

    viewer.document = createDocument();

    expect(first).toBe(DiffViewerElement);
    expect(second).toBe(DiffViewerElement);
    expect(viewer.querySelectorAll('.dinghai-diff-viewer__file')).toHaveLength(2);
    expect(viewer.querySelector('.dinghai-diff-viewer__path')?.textContent).toBe('src/first.ts');
    expect(viewer.querySelector('.dinghai-diff-viewer__line--added')?.textContent).toContain('+');
    expect(viewer.querySelector('.dinghai-diff-viewer__line--deleted')?.textContent).toContain('-');
  });

  /* 注册表被其他组件占用时必须显式失败，不能伪造查看器构造器类型。 */
  it('拒绝同名 custom element 冲突注册', () => {
    class OtherElement extends HTMLElement {}
    const registry = {
      get: () => OtherElement,
      define: () => undefined,
    } as unknown as CustomElementRegistry;

    expect(() => defineDiffViewer(registry)).toThrow(/already registered/);
  });

  /* 点击与方向键都必须选择同一个文件，并暴露稳定的 DOM 事件。 */
  it('点击和键盘导航选择文件并发出 active-file-change', () => {
    const viewer = mountViewer();
    const events: string[] = [];
    viewer.addEventListener('active-file-change', (event) => {
      events.push((event as CustomEvent<{ file: { path: string } }>).detail.file.path);
    });
    viewer.document = createDocument();

    const files = viewer.querySelectorAll<HTMLButtonElement>('.dinghai-diff-viewer__file');
    files[0].focus();
    files[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));

    expect(document.activeElement).toBe(files[1]);
    expect(viewer.querySelector('.dinghai-diff-viewer__path')?.textContent).toBe('src/second.ts');
    expect(events).toEqual(['src/second.ts']);

    files[0].click();
    expect(viewer.querySelector('.dinghai-diff-viewer__path')?.textContent).toBe('src/first.ts');
    expect(events).toEqual(['src/second.ts', 'src/first.ts']);

    files[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement).toBe(files[1]);
    files[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(document.activeElement).toBe(files[0]);
  });

  /* Home/End 用于快速定位，Enter/Space 用于显式确认当前按钮。 */
  it('支持 Home、End、Enter 和 Space，并保持可见焦点', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();
    const files = viewer.querySelectorAll<HTMLButtonElement>('.dinghai-diff-viewer__file');

    files[0].focus();
    files[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(files[1]);
    expect(files[1].tabIndex).toBe(0);
    expect(files[0].tabIndex).toBe(-1);

    files[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(files[0]);
    expect(files[0].tabIndex).toBe(0);

    files[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    files[1].dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    files[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(document.activeElement).toBe(files[0]);
    files[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(viewer.querySelector('.dinghai-diff-viewer__file--active')).toBe(files[0]);
  });

  /* 空文档和错误文档是互斥状态，错误切换不能泄露旧文件文本。 */
  it('渲染空文档和无效输入状态，并清除旧 diff', () => {
    const viewer = mountViewer();
    viewer.document = { files: [] };
    expect(viewer.querySelector('.dinghai-diff-viewer__empty')).not.toBeNull();
    expect(viewer.querySelector('.dinghai-diff-viewer__empty')?.getAttribute('role')).toBe('status');

    viewer.input = createDocument();
    expect(viewer.querySelector('.dinghai-diff-viewer__path')?.textContent).toBe('src/first.ts');
    viewer.querySelectorAll<HTMLButtonElement>('.dinghai-diff-viewer__file')[1].click();
    expect(viewer.querySelector('.dinghai-diff-viewer__empty-file')?.textContent).toContain('No changed content');
    viewer.input = 'not a unified patch';

    expect(viewer.querySelector('.dinghai-diff-viewer__error')).not.toBeNull();
    expect(viewer.querySelector('.dinghai-diff-viewer__error')?.getAttribute('role')).toBe('alert');
    expect(viewer.querySelector('.dinghai-diff-viewer__path')).toBeNull();
    expect(viewer.textContent).not.toContain('src/first.ts');
  });

  /* 原始 patch 走 core normalize，长行交给横向滚动容器承载。 */
  it('接受 raw input、显示错误事件和超长行滚动容器', () => {
    const viewer = mountViewer();
    const errors: string[] = [];
    viewer.addEventListener('diff-error', (event) => {
      errors.push((event as CustomEvent<{ error: { code: string } }>).detail.error.code);
    });
    viewer.input = `diff --git a/a.txt b/a.txt
--- a/a.txt
+++ b/a.txt
@@ -1 +1 @@
-old
+${'x'.repeat(300)}`;

    expect(viewer.querySelector('.dinghai-diff-viewer__code-scroll')).not.toBeNull();
    expect(viewer.querySelector('.dinghai-diff-viewer__line--added')?.textContent).toContain('x'.repeat(20));

    viewer.input = 'invalid';
    expect(errors).toEqual(['invalid-patch']);
  });

  /* 主题模式必须通过 host API 与 data 属性同步，且默认不强行覆盖宿主主题。 */
  it('支持 inherited、light、dark、system 和 mixed 主题模式', () => {
    const viewer = mountViewer();

    expect(viewer.theme).toBe('inherited');
    expect(viewer.getAttribute('theme')).toBe('inherited');
    expect(viewer.dataset.theme).toBe('inherited');

    viewer.theme = 'light';
    expect(viewer.theme).toBe('light');
    expect(viewer.dataset.theme).toBe('light');

    viewer.setAttribute('theme', 'dark');
    expect(viewer.theme).toBe('dark');
    expect(viewer.dataset.theme).toBe('dark');

    viewer.theme = 'system';
    expect(viewer.getAttribute('theme')).toBe('system');
    expect(viewer.dataset.theme).toBe('system');

    viewer.theme = 'mixed';
    expect(viewer.getAttribute('theme')).toBe('mixed');
    expect(viewer.dataset.theme).toBe('mixed');

    viewer.theme = 'inherited';
    expect(viewer.dataset.theme).toBe('inherited');
  });

  /* 主题切换只更新 host 状态，不重建已有内容或丢失当前文件。 */
  it('切换主题后保留 document、当前文件和 DOM 节点', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();
    const secondFile = viewer.querySelectorAll<HTMLButtonElement>('.dinghai-diff-viewer__file')[1];
    secondFile.click();
    const activeButton = viewer.querySelector('.dinghai-diff-viewer__file--active');
    const content = viewer.querySelector('.dinghai-diff-viewer__content');

    viewer.theme = 'dark';

    expect(viewer.document?.files[1].path).toBe('src/second.ts');
    expect(viewer.querySelector('.dinghai-diff-viewer__path')?.textContent).toBe('src/second.ts');
    expect(viewer.querySelector('.dinghai-diff-viewer__file--active')).toBe(activeButton);
    expect(viewer.querySelector('.dinghai-diff-viewer__content')).toBe(content);
  });

  /* 语义 token 必须可被宿主覆盖，颜色不能成为新增和删除的唯一信息。 */
  it('暴露语义 token、非颜色 marker 和窄容器样式契约', () => {
    const viewer = mountViewer();
    viewer.style.setProperty('--dinghai-diff-viewer-surface', 'var(--host-surface)');
    viewer.style.setProperty('--dinghai-diff-viewer-added', 'var(--host-added)');
    viewer.document = createDocument();
    const css = viewer.querySelector('style')?.textContent ?? '';

    expect(viewer.style.getPropertyValue('--dinghai-diff-viewer-surface')).toBe('var(--host-surface)');
    expect(viewer.style.getPropertyValue('--dinghai-diff-viewer-added')).toBe('var(--host-added)');
    expect(css).toContain('--dinghai-diff-viewer-selected');
    expect(css).toContain('--dinghai-diff-viewer-added-marker');
    expect(css).toContain('--dinghai-diff-viewer-deleted-marker');
    expect(css).toContain('container-type: inline-size');
    expect(css).toContain('@container');
    expect(css).toContain('grid-template-columns: minmax(0, 1fr)');
    expect(css).toContain('@media (max-width: 42rem)');
    expect(css).toContain('@supports not (container-type: inline-size)');
    expect(css).toContain("data-navigation-open='false'");
    const toggle = viewer.querySelector('.dinghai-diff-viewer__navigation-toggle');
    const list = viewer.querySelector('.dinghai-diff-viewer__file-list');
    expect(toggle?.getAttribute('aria-controls')).toBe(list?.id);
    expect(css).toContain('overflow: auto');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).toContain('forced-colors: active');
    expect(viewer.querySelector('.dinghai-diff-viewer__line--added .dinghai-diff-viewer__marker')?.textContent).toBe('+');
    expect(viewer.querySelector('.dinghai-diff-viewer__line--deleted .dinghai-diff-viewer__marker')?.textContent).toBe('-');
  });

  /* 窄容器导航可折叠，Escape 关闭后焦点回到切换按钮。 */
  it('提供可访问的窄容器文件导航 drawer 控制', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();
    const toggle = viewer.querySelector<HTMLButtonElement>('.dinghai-diff-viewer__navigation-toggle');

    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
    toggle?.click();
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(viewer.querySelector('.dinghai-diff-viewer')?.getAttribute('data-navigation-open')).toBe('false');

    toggle?.click();
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
    toggle?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
  });

  /* 多个查看器实例必须使用不同的 aria-controls 目标，避免 ID 关联串台。 */
  it('为多个查看器实例生成唯一文件列表 ID', () => {
    const first = mountViewer();
    const second = mountViewer();
    first.document = createDocument();
    second.document = createDocument();

    const firstList = first.querySelector('.dinghai-diff-viewer__file-list');
    const secondList = second.querySelector('.dinghai-diff-viewer__file-list');

    expect(firstList?.id).not.toBe(secondList?.id);
  });

  /* 宽容器恢复导航可见状态，避免 aria-expanded 与视觉状态脱节。 */
  it('在容器变宽后恢复已关闭的文件导航', () => {
    document.documentElement.style.fontSize = '20px';
    const viewer = mountViewer();
    viewer.document = createDocument();
    const toggle = viewer.querySelector<HTMLButtonElement>('.dinghai-diff-viewer__navigation-toggle');
    toggle?.click();

    lastResizeObserver?.trigger(800);
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    lastResizeObserver?.trigger(900);
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
  });

});

/**
 * 创建带长上下文段的文档，用于折叠行为测试。
 *
 * @returns 含两段 10 行连续上下文的规范差异文档。
 * @author lvdaxianer@yeah.net
 */
function createCollapsibleDocument(): DiffDocument {
  const lines = [];
  for (let index = 1; index <= 10; index += 1) {
    lines.push({ type: 'context' as const, content: `const line${index} = ${index};`, oldLineNumber: index, newLineNumber: index });
  }
  lines.push({ type: 'deleted' as const, content: 'const target = "old";', oldLineNumber: 11 });
  lines.push({ type: 'added' as const, content: 'const target = "new";', newLineNumber: 11 });
  for (let index = 12; index <= 21; index += 1) {
    lines.push({ type: 'context' as const, content: `const line${index} = ${index};`, oldLineNumber: index, newLineNumber: index });
  }
  return {
    files: [
      {
        path: 'src/long.ts',
        status: 'modified',
        hunks: [{ oldStart: 1, oldCount: 21, newStart: 1, newCount: 21, lines }],
      },
    ],
  };
}

/**
 * 向组件内部输入框写入值并触发 input 事件。
 *
 * @param viewer 目标查看器。
 * @param selector 输入框选择器。
 * @param value 新的输入值。
 * @author lvdaxianer@yeah.net
 */
function typeInto(viewer: DiffViewerElement, selector: string, value: string): void {
  const input = viewer.querySelector<HTMLInputElement>(selector);
  if (!input) throw new Error(`input not found: ${selector}`);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('DiffViewerElement 前端增强功能', () => {
  /* 过滤框按路径隐藏不匹配的文件，并给出无匹配提示。 */
  it('支持按路径过滤文件列表', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();

    typeInto(viewer, '.dinghai-diff-viewer__filter', 'second');

    const buttons = Array.from(viewer.querySelectorAll<HTMLButtonElement>('[data-file-index]'));
    expect(buttons.map((button) => button.hidden)).toEqual([true, false]);
    const empty = viewer.querySelector<HTMLElement>('.dinghai-diff-viewer__filter-empty');
    expect(empty?.hidden).toBe(true);

    typeInto(viewer, '.dinghai-diff-viewer__filter', 'zzz');
    expect(empty?.hidden).toBe(false);
  });

  /* 导航和头部都展示 +added −deleted 统计。 */
  it('渲染每个文件和内容头部的增删统计', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();

    const fileButton = viewer.querySelector('[data-file-index="0"]');
    expect(fileButton?.querySelector('.dinghai-diff-viewer__stats-added')?.textContent).toBe('+1');
    expect(fileButton?.querySelector('.dinghai-diff-viewer__stats-deleted')?.textContent).toBe('−1');
    const header = viewer.querySelector('.dinghai-diff-viewer__header');
    expect(header?.querySelector('.dinghai-diff-viewer__stats-added')?.textContent).toBe('+1');
  });

  /* 搜索高亮所有命中，Enter 与按钮在命中间循环移动。 */
  it('支持 diff 内容搜索与命中跳转', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();

    typeInto(viewer, '.dinghai-diff-viewer__search', 'value');

    const matches = viewer.querySelectorAll('.dinghai-diff-viewer__match');
    expect(matches.length).toBe(2);
    expect(viewer.querySelector('.dinghai-diff-viewer__search-count')?.textContent).toBe('1/2');
    expect(matches[0].classList.contains('dinghai-diff-viewer__match--current')).toBe(true);

    viewer.querySelector<HTMLButtonElement>('[data-search-next]')?.click();
    expect(viewer.querySelector('.dinghai-diff-viewer__search-count')?.textContent).toBe('2/2');
    expect(matches[1].classList.contains('dinghai-diff-viewer__match--current')).toBe(true);

    const search = viewer.querySelector<HTMLInputElement>('.dinghai-diff-viewer__search');
    search?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(viewer.querySelector('.dinghai-diff-viewer__search-count')?.textContent).toBe('1/2');
  });

  /* 长上下文段默认折叠，点击占位按钮后完整展开。 */
  it('折叠长上下文段并支持展开', () => {
    const viewer = mountViewer();
    viewer.document = createCollapsibleDocument();

    const expanders = viewer.querySelectorAll<HTMLButtonElement>('.dinghai-diff-viewer__expander');
    expect(expanders.length).toBe(2);
    expect(expanders[0].textContent).toBe('Show 4 hidden lines');
    expect(viewer.querySelectorAll('.dinghai-diff-viewer__line').length).toBe(14);

    expanders[0].click();
    expect(viewer.querySelectorAll('.dinghai-diff-viewer__expander').length).toBe(1);
    expect(viewer.querySelectorAll('.dinghai-diff-viewer__line').length).toBe(18);

    viewer.querySelector<HTMLButtonElement>('.dinghai-diff-viewer__expander')?.click();
    expect(viewer.querySelector('.dinghai-diff-viewer__expander')).toBeNull();
    expect(viewer.querySelectorAll('.dinghai-diff-viewer__line').length).toBe(22);
  });

  /* view 属性切换到 split 布局，删除行与新增行在同一对照行。 */
  it('支持 unified 与 split 布局切换', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();
    expect(viewer.view).toBe('unified');

    viewer.setAttribute('view', 'split');
    expect(viewer.view).toBe('split');
    const rows = viewer.querySelectorAll('.dinghai-diff-viewer__split-line');
    expect(rows.length).toBeGreaterThan(0);
    const toggle = viewer.querySelector('[data-view-toggle]');
    expect(toggle?.getAttribute('aria-pressed')).toBe('true');

    const changedRow = Array.from(rows).find((row) => row.querySelector('.dinghai-diff-viewer__code-text--deleted'));
    expect(changedRow?.querySelector('.dinghai-diff-viewer__code-text--added')).not.toBeNull();

    toggle?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(viewer.view).toBe('unified');
    expect(viewer.querySelector('.dinghai-diff-viewer__line')).not.toBeNull();
  });

  /* 配对行渲染词级差异片段，变化词拥有独立语义 class。 */
  it('渲染行内词级差异片段', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();

    const deletedWord = viewer.querySelector('.dinghai-diff-viewer__line--deleted .dinghai-diff-viewer__word--deleted');
    expect(deletedWord?.textContent).toBe('1');
    const addedWord = viewer.querySelector('.dinghai-diff-viewer__line--added .dinghai-diff-viewer__word--added');
    expect(addedWord?.textContent).toBe('2');
  });

  /* 新输入重置过滤、搜索与折叠状态，避免旧状态污染新文档。 */
  it('设置新输入时重置瞬态交互状态', () => {
    const viewer = mountViewer();
    viewer.document = createDocument();
    typeInto(viewer, '.dinghai-diff-viewer__search', 'value');
    expect(viewer.querySelectorAll('.dinghai-diff-viewer__match').length).toBeGreaterThan(0);

    viewer.document = createDocument();
    expect(viewer.querySelectorAll('.dinghai-diff-viewer__match').length).toBe(0);
    expect(viewer.querySelector('.dinghai-diff-viewer__search-count')?.textContent).toBe('');
  });
});
