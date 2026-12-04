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
 */

import { afterEach, describe, expect, it } from 'vitest';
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

/* 每个用例独立清理宿主 DOM，保证焦点和自定义元素状态可重复。 */
afterEach(() => {
  document.body.replaceChildren();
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
});
