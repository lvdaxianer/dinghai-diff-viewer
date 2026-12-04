import { normalizeDiffInput } from '../core';
import type { DiffDocument, DiffFile, DiffInput, DiffLine } from '../core';
import { VIEWER_STYLES } from './styles';

/**
 * 默认 custom element 标签名。
 *
 * @author lvdaxianer@yeah.net
 */
export const DIFF_VIEWER_TAG_NAME = 'dinghai-diff-viewer';

/**
 * 查看器支持的主题来源。
 *
 * inherited 不声明调色板，允许宿主通过继承和 token 决定外观。
 *
 * @author lvdaxianer@yeah.net
 */
export type DiffViewerTheme = 'inherited' | 'light' | 'dark' | 'system';

/**
 * 将未知主题值收敛到稳定的公开模式。
 *
 * @param value 可能来自 DOM attribute 的主题值。
 * @returns 可安全用于 CSS data 属性的主题模式。
 * @author lvdaxianer@yeah.net
 */
function normalizeTheme(value: string | null | undefined): DiffViewerTheme {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'inherited';
}

/**
 * 当前文件切换事件的 detail。
 *
 * @author lvdaxianer@yeah.net
 */
export interface ActiveFileChangeDetail {
  /**
   * 当前激活文件。
   */
  readonly file: DiffFile;
  /**
   * 当前文件在文档中的索引。
   */
  readonly index: number;
}

/**
 * 输入标准化失败事件的 detail。
 *
 * @author lvdaxianer@yeah.net
 */
export interface DiffErrorDetail {
  /**
   * 供调用方分支处理的标准化错误。
   */
  readonly error: Error & { readonly code?: string };
}

/**
 * 兼容无 DOM 运行时的基类。
 *
 * 在 SSR 或 Node 类型检查场景中避免模块导入阶段访问缺失的 HTMLElement。
 */
const ViewerElementBase = (typeof HTMLElement === 'undefined' ? class {} : HTMLElement) as typeof HTMLElement;

let nextViewerInstanceId = 0;

const NARROW_CONTAINER_REM = 42;

/**
 * 将文件状态转换成不依赖颜色的短标记。
 *
 * @param file 待转换的差异文件。
 * @returns 文件状态短标记。
 * @author lvdaxianer@yeah.net
 */
function getStatusMarker(file: DiffFile): string {
  return { added: 'A', deleted: 'D', modified: 'M', renamed: 'R' }[file.status];
}

/**
 * 返回一行在旧、新文档中的展示编号。
 *
 * @param line 待展示的差异行。
 * @param side 选择旧文件或新文件编号。
 * @returns 可直接展示的行号文本。
 * @author lvdaxianer@yeah.net
 */
function getLineNumber(line: DiffLine, side: 'old' | 'new'): string {
  const value = side === 'old' ? line.oldLineNumber : line.newLineNumber;
  return value === undefined ? '' : String(value);
}

/**
 * 将一行差异渲染成带文本标记的 DOM 节点。
 *
 * @param line 待渲染的差异行。
 * @returns 包含行号、标记和代码文本的行节点。
 * @author lvdaxianer@yeah.net
 */
function renderDiffLine(line: DiffLine): HTMLDivElement {
  const row = document.createElement('div');
  row.className = `dinghai-diff-viewer__line dinghai-diff-viewer__line--${line.type}`;
  const oldNumber = createTextNode('dinghai-diff-viewer__line-number', getLineNumber(line, 'old'));
  const newNumber = createTextNode('dinghai-diff-viewer__line-number', getLineNumber(line, 'new'));
  const marker = createTextNode('dinghai-diff-viewer__marker', line.type === 'added' ? '+' : line.type === 'deleted' ? '-' : ' ');
  const code = createTextNode('dinghai-diff-viewer__code', line.content);
  row.append(oldNumber, newNumber, marker, code);
  return row;
}

/**
 * 创建带 class 和文本的安全文本节点。
 *
 * @param className 文本节点使用的 class 名。
 * @param text 需要安全写入的纯文本。
 * @returns 新建的 span 节点。
 * @author lvdaxianer@yeah.net
 */
function createTextNode(className: string, text: string): HTMLSpanElement {
  const node = document.createElement('span');
  node.className = className;
  node.textContent = text;
  return node;
}

/**
 * 生成文件列表项，避免把路径文本插入 HTML。
 *
 * @param file 待展示的差异文件。
 * @param index 文件在文档中的索引。
 * @param active 是否为当前激活文件。
 * @returns 可聚焦的文件选择按钮。
 * @author lvdaxianer@yeah.net
 */
function renderFileButton(file: DiffFile, index: number, active: boolean): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = `dinghai-diff-viewer__file${active ? ' dinghai-diff-viewer__file--active' : ''}`;
  button.type = 'button';
  button.dataset.fileIndex = String(index);
  button.tabIndex = active ? 0 : -1;
  button.setAttribute('role', 'option');
  button.setAttribute('aria-selected', String(active));
  button.append(createTextNode('dinghai-diff-viewer__status', getStatusMarker(file)));
  button.append(createTextNode('dinghai-diff-viewer__file-name', file.path));
  return button;
}

/**
 * 渲染单个文件的统一差异内容。
 *
 * @param file 当前激活的差异文件。
 * @returns 当前文件的右侧内容区域。
 * @author lvdaxianer@yeah.net
 */
function renderFileContent(file: DiffFile): HTMLElement {
  const content = document.createElement('section');
  content.className = 'dinghai-diff-viewer__content';
  const header = document.createElement('header');
  header.className = 'dinghai-diff-viewer__header';
  header.append(createTextNode('dinghai-diff-viewer__path', file.path));
  const scroll = document.createElement('div');
  scroll.className = 'dinghai-diff-viewer__code-scroll';
  const code = document.createElement('div');
  code.className = 'dinghai-diff-viewer__code';
  if (file.hunks.length === 0) {
    const emptyFile = createTextNode('dinghai-diff-viewer__empty-file', 'No changed content in this file.');
    emptyFile.setAttribute('role', 'status');
    emptyFile.setAttribute('aria-live', 'polite');
    code.append(emptyFile);
  }
  for (const hunk of file.hunks) {
    const hunkNode = createTextNode('dinghai-diff-viewer__hunk', `@@ -${hunk.oldStart},${hunk.oldCount} +${hunk.newStart},${hunk.newCount} @@${hunk.header ? ` ${hunk.header}` : ''}`);
    code.append(hunkNode);
    for (const line of hunk.lines) code.append(renderDiffLine(line));
  }
  scroll.append(code);
  content.append(header, scroll);
  return content;
}

/**
 * 返回安全的错误展示文本。
 *
 * @param error 待转换的未知错误值。
 * @returns 不暴露对象结构的错误文本。
 * @author lvdaxianer@yeah.net
 */
function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to parse diff input.';
}

/**
 * 将未知异常归一化为可安全暴露给 DOM 事件的错误对象。
 *
 * @param error 捕获到的未知异常。
 * @returns 具有稳定 Error 形状的异常。
 * @author lvdaxianer@yeah.net
 */
function normalizeViewerError(error: unknown): Error & { readonly code?: string } {
  if (error instanceof Error) return error as Error & { readonly code?: string };
  return new Error(getErrorMessage(error));
}

/**
 * framework-neutral 的 light-DOM unified diff 查看器。
 *
 * 组件只负责展示规范化模型和处理选择交互，输入边界统一委托给 core。
 *
 * @author lvdaxianer@yeah.net
 */
export class DiffViewerElement extends ViewerElementBase {
  /**
   * 主题属性由 DOM attribute 和 imperative API 共享。
   *
   * @returns 组件需要监听的 attribute 名称。
   * @author lvdaxianer@yeah.net
   */
  public static get observedAttributes(): string[] {
    return ['theme'];
  }

  private _document?: DiffDocument;

  private _input?: DiffInput;

  private _error?: Error & { readonly code?: string };

  private _activeIndex = -1;

  private _theme: DiffViewerTheme = 'inherited';

  private _navigationOpen = true;

  private readonly _navigationListId = `dinghai-diff-viewer-file-list-${++nextViewerInstanceId}`;

  private _resizeObserver?: ResizeObserver;

  /**
   * 创建组件并绑定事件委托。
   *
   * @author lvdaxianer@yeah.net
   */
  public constructor() {
    super();
    // Node 环境只有占位基类，不应尝试绑定 DOM 事件。
    if (typeof this.addEventListener === 'function') {
      this.addEventListener('click', this.handleClick);
      this.addEventListener('keydown', this.handleKeyDown);
    }
  }

  /**
   * 连接到 DOM 后按当前状态完成首次渲染。
   *
   * @author lvdaxianer@yeah.net
   */
  public connectedCallback(): void {
    this.applyTheme();
    this.observeContainer();
    this.render();
  }

  /**
   * 从 DOM 断开时停止容器观察，避免保留宿主引用。
   *
   * @author lvdaxianer@yeah.net
   */
  public disconnectedCallback(): void {
    this._resizeObserver?.disconnect();
    this._resizeObserver = undefined;
  }

  /**
   * 返回当前主题模式。
   *
   * @returns 当前主题模式。
   * @author lvdaxianer@yeah.net
   */
  public get theme(): DiffViewerTheme {
    return this._theme;
  }

  /**
   * 同步主题模式，但不重建已有 diff 内容。
   *
   * @param value 新的主题模式。
   * @author lvdaxianer@yeah.net
   */
  public set theme(value: DiffViewerTheme) {
    const next = normalizeTheme(value);
    if (typeof this.setAttribute !== 'function') {
      this._theme = next;
      return;
    }
    this.setAttribute('theme', next);
  }

  /**
   * 响应宿主直接修改 theme attribute。
   *
   * @param name 变化的 attribute 名。
   * @param oldValue 旧 attribute 值。
   * @param newValue 新 attribute 值。
   * @author lvdaxianer@yeah.net
   */
  public attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (name !== 'theme' || oldValue === newValue) return;
    const next = normalizeTheme(newValue);
    if (newValue !== next) return this.setAttribute('theme', next);
    this._theme = next;
    this.applyTheme();
  }

  /**
   * 返回最近一次标准化成功的文档。
   *
   * @returns 最近一次成功标准化的差异文档。
   * @author lvdaxianer@yeah.net
   */
  public get document(): DiffDocument | undefined {
    return this._document;
  }

  /**
   * 接受规范文档，并清除之前的输入错误。
   *
   * @param value 新的规范差异文档。
   * @author lvdaxianer@yeah.net
   */
  public set document(value: DiffDocument | undefined) {
    this.setInput(value);
  }

  /**
   * 返回最近一次设置的原始输入。
   *
   * @returns 最近一次传入的输入值。
   * @author lvdaxianer@yeah.net
   */
  public get input(): DiffInput | undefined {
    return this._input;
  }

  /**
   * 接受规范文档、unified patch 或旧新内容输入。
   *
   * @param value 新的原始差异输入。
   * @author lvdaxianer@yeah.net
   */
  public set input(value: DiffInput | undefined) {
    this.setInput(value);
  }

  /**
   * 统一处理输入，错误时先丢弃旧文档再通知宿主。
   *
   * @param value 新的差异输入或清空信号。
   * @author lvdaxianer@yeah.net
   */
  private setInput(value: DiffInput | undefined): void {
    this._input = value;
    this._document = undefined;
    this._error = undefined;
    this._activeIndex = -1;
    // undefined 代表主动清空组件，清空后显示空状态。
    if (value === undefined) return this.render();
    try {
      this._document = normalizeDiffInput(value);
    } catch (error) {
      this._error = normalizeViewerError(error);
      this.render();
      this.dispatchDiffError(this._error);
      return;
    }
    this._activeIndex = this._document.files.length > 0 ? 0 : -1;
    this.render();
  }

  /**
   * 将主题模式投影到 host data 属性，交给 CSS 即时切换 token。
   *
   * @author lvdaxianer@yeah.net
   */
  private applyTheme(): void {
    if (typeof this.setAttribute !== 'function') return;
    if (this.getAttribute('theme') !== this._theme) this.setAttribute('theme', this._theme);
    this.setAttribute('data-theme', this._theme);
  }

  /**
   * 处理文件列表点击，支持事件委托。
   *
   * @param event 组件根节点收到的点击事件。
   * @author lvdaxianer@yeah.net
   */
  private handleClick = (event: Event): void => {
    const target = event.target;
    // 事件可能来自自定义元素内部的非元素节点。
    if (!(target instanceof Element)) return;
    const toggle = target.closest<HTMLButtonElement>('[data-navigation-toggle]');
    if (toggle) {
      this.toggleNavigation();
      return;
    }
    const button = target.closest<HTMLButtonElement>('[data-file-index]');
    // 只有文件按钮才会触发选择，其他点击保持宿主行为。
    if (!button) return;
    this.selectFile(Number(button.dataset.fileIndex));
  };

  /**
   * 处理列表方向键和选择键。
   *
   * @param event 组件根节点收到的键盘事件。
   * @author lvdaxianer@yeah.net
   */
  private handleKeyDown = (event: KeyboardEvent): void => {
    const targetElement = event.target instanceof Element ? event.target : undefined;
    const isNavigationToggle = targetElement?.closest('[data-navigation-toggle]') !== null;
    if (event.key === 'Escape' && this._navigationOpen && isNavigationToggle) {
      event.preventDefault();
      this._navigationOpen = false;
      this.updateNavigationState();
      this.focusNavigationToggle();
      return;
    }
    const target = event.target;
    // 只处理文件按钮的键盘事件，避免干预宿主输入控件。
    if (!(target instanceof HTMLButtonElement) || !target.dataset.fileIndex) return;
    const key = event.key;
    // Enter/Space 是显式选择键，不改变键盘焦点位置。
    if (key === 'Enter' || key === ' ' || key === 'Spacebar') return this.activateKeyboard(event, target);
    const index = Number(target.dataset.fileIndex);
    const next = this.getKeyboardIndex(key, index);
    // 非导航键交给浏览器和宿主继续处理。
    if (next < 0) return;
    event.preventDefault();
    this.selectFile(next);
    this.focusFile(next);
  };

  /**
   * 处理 Enter/Space 的显式选择动作。
   *
   * @param event 当前键盘事件。
   * @param target 当前获得焦点的文件按钮。
   * @author lvdaxianer@yeah.net
   */
  private activateKeyboard(event: KeyboardEvent, target: HTMLButtonElement): void {
    event.preventDefault();
    this.selectFile(Number(target.dataset.fileIndex));
  }

  /**
   * 计算文件列表键盘导航的目标索引。
   *
   * @param key 当前按键名称。
   * @param current 当前文件索引。
   * @returns 目标索引，非导航键返回 -1。
   * @author lvdaxianer@yeah.net
   */
  private getKeyboardIndex(key: string, current: number): number {
    const count = this._document?.files.length ?? 0;
    // 空文档没有可移动的焦点目标。
    if (count === 0) return -1;
    // ArrowUp 到达首项后保持首项，不循环跳转。
    if (key === 'ArrowUp' || key === 'ArrowLeft') return Math.max(0, current - 1);
    // ArrowDown 到达末项后保持末项，不循环跳转。
    if (key === 'ArrowDown' || key === 'ArrowRight') return Math.min(count - 1, current + 1);
    // Home 和 End 提供列表首尾快速定位。
    if (key === 'Home') return 0;
    if (key === 'End') return count - 1;
    return -1;
  }

  /**
   * 选择文件并同步按钮状态和 DOM 事件。
   *
   * @param index 目标文件索引。
   * @author lvdaxianer@yeah.net
   */
  private selectFile(index: number): void {
    const file = this._document?.files[index];
    // 无效索引或重复选择都不应发出伪造事件。
    if (!file || index === this._activeIndex) return;
    this._activeIndex = index;
    this.updateSelection();
    this.dispatchEvent(new CustomEvent<ActiveFileChangeDetail>('active-file-change', {
      bubbles: true,
      composed: true,
      detail: { file, index },
    }));
  }

  /**
   * 原地更新导航选择和右侧内容，保留当前按钮焦点。
   *
   * @author lvdaxianer@yeah.net
   */
  private updateSelection(): void {
    const buttons = this.querySelectorAll<HTMLButtonElement>('[data-file-index]');
    buttons.forEach((button) => {
      const active = Number(button.dataset.fileIndex) === this._activeIndex;
      button.classList.toggle('dinghai-diff-viewer__file--active', active);
      button.tabIndex = active ? 0 : -1;
      button.setAttribute('aria-selected', String(active));
    });
    const file = this._document?.files[this._activeIndex];
    const content = this.querySelector('.dinghai-diff-viewer__content');
    // 正常选择保留按钮节点，保证键盘焦点不会因重建列表丢失。
    if (file && content) content.replaceWith(renderFileContent(file));
  }

  /**
   * 将焦点移动到指定文件按钮。
   *
   * @param index 目标文件索引。
   * @author lvdaxianer@yeah.net
   */
  private focusFile(index: number): void {
    this.querySelector<HTMLButtonElement>(`[data-file-index="${index}"]`)?.focus();
  }

  /**
   * 派发可供宿主处理的标准化失败事件。
   *
   * @param error 标准化阶段捕获的错误。
   * @author lvdaxianer@yeah.net
   */
  private dispatchDiffError(error: Error & { readonly code?: string }): void {
    this.dispatchEvent(new CustomEvent<DiffErrorDetail>('diff-error', {
      bubbles: true,
      composed: true,
      detail: { error },
    }));
  }

  /**
   * 渲染当前状态，保证错误状态不会残留旧 diff。
   *
   * @author lvdaxianer@yeah.net
   */
  private render(): void {
    // SSR 导入可以拥有组件类，但没有真实 DOM，渲染应安全跳过。
    if (typeof document === 'undefined' || typeof this.replaceChildren !== 'function') return;
    this.replaceChildren(this.createStyle());
    const root = document.createElement('div');
    root.className = 'dinghai-diff-viewer';
    root.setAttribute('data-layout', 'navigator');
    root.setAttribute('data-navigation-open', String(this._navigationOpen));
    // 错误状态优先于文档状态，避免任何旧内容残留。
    if (this._error) return this.renderError(root);
    // 没有文件时仍保留统一的根容器，方便宿主布局。
    if (!this._document || this._document.files.length === 0) return this.renderEmpty(root);
    root.append(this.renderNavigator(), renderFileContent(this._document.files[this._activeIndex]));
    this.append(root);
  }

  /**
   * 创建组件样式节点，避免重复污染页面全局。
   *
   * @returns 当前组件使用的样式节点。
   * @author lvdaxianer@yeah.net
   */
  private createStyle(): HTMLStyleElement {
    const style = document.createElement('style');
    style.dataset.dinghaiDiffViewer = 'true';
    style.textContent = VIEWER_STYLES;
    return style;
  }

  /**
   * 渲染文件导航区域和当前文件选中状态。
   *
   * @returns 文件导航区域。
   * @author lvdaxianer@yeah.net
   */
  private renderNavigator(): HTMLElement {
    const shell = document.createElement('div');
    shell.className = 'dinghai-diff-viewer__navigation-shell';
    const toggle = document.createElement('button');
    toggle.className = 'dinghai-diff-viewer__navigation-toggle';
    toggle.type = 'button';
    toggle.dataset.navigationToggle = 'true';
    toggle.textContent = 'Files';
    toggle.setAttribute('aria-controls', this._navigationListId);
    toggle.setAttribute('aria-expanded', String(this._navigationOpen));
    const navigator = document.createElement('aside');
    navigator.className = 'dinghai-diff-viewer__navigator';
    const list = document.createElement('div');
    list.className = 'dinghai-diff-viewer__file-list';
    list.id = this._navigationListId;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Changed files');
    for (const [index, file] of this._document?.files.entries() ?? []) list.append(renderFileButton(file, index, index === this._activeIndex));
    navigator.append(list);
    shell.append(toggle, navigator);
    return shell;
  }

  /**
   * 切换窄容器中的文件导航 drawer 状态。
   *
   * @author lvdaxianer@yeah.net
   */
  private toggleNavigation(): void {
    this._navigationOpen = !this._navigationOpen;
    this.updateNavigationState();
  }

  /**
   * 同步 drawer 的 DOM 状态和按钮无障碍属性。
   *
   * @author lvdaxianer@yeah.net
   */
  private updateNavigationState(): void {
    const root = this.querySelector<HTMLElement>('.dinghai-diff-viewer');
    const toggle = this.querySelector<HTMLButtonElement>('[data-navigation-toggle]');
    if (root) root.setAttribute('data-navigation-open', String(this._navigationOpen));
    if (toggle) toggle.setAttribute('aria-expanded', String(this._navigationOpen));
  }

  /**
   * 监听宿主容器变宽，并恢复被窄布局关闭的导航状态。
   *
   * @author lvdaxianer@yeah.net
   */
  private observeContainer(): void {
    if (typeof ResizeObserver === 'undefined') return;
    this._resizeObserver?.disconnect();
    this._resizeObserver = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0;
      if (width > this.getNarrowContainerWidth() && !this._navigationOpen) {
        this._navigationOpen = true;
        this.updateNavigationState();
      }
    });
    this._resizeObserver.observe(this);
  }

  /**
   * 按 CSS rem 根字号计算窄容器断点，保持 JS 与 CSS 同步。
   *
   * @returns 与 42rem 对应的像素宽度。
   * @author lvdaxianer@yeah.net
   */
  private getNarrowContainerWidth(): number {
    if (typeof document === 'undefined') return NARROW_CONTAINER_REM * 16;
    const rootSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    return Number.isFinite(rootSize) && rootSize > 0 ? rootSize * NARROW_CONTAINER_REM : NARROW_CONTAINER_REM * 16;
  }

  /**
   * 关闭 drawer 后把焦点收回可见的切换按钮。
   *
   * @author lvdaxianer@yeah.net
   */
  private focusNavigationToggle(): void {
    this.querySelector<HTMLButtonElement>('[data-navigation-toggle]')?.focus();
  }

  /**
   * 渲染无输入或空文档状态。
   *
   * @param root 查看器根节点。
   * @author lvdaxianer@yeah.net
   */
  private renderEmpty(root: HTMLElement): void {
    const empty = createTextNode('dinghai-diff-viewer__empty', 'No changed files.');
    empty.setAttribute('role', 'status');
    empty.setAttribute('aria-live', 'polite');
    root.append(empty);
    this.append(root);
  }

  /**
   * 渲染输入错误状态。
   *
   * @param root 查看器根节点。
   * @author lvdaxianer@yeah.net
   */
  private renderError(root: HTMLElement): void {
    const error = createTextNode('dinghai-diff-viewer__error', getErrorMessage(this._error));
    error.setAttribute('role', 'alert');
    error.setAttribute('aria-live', 'assertive');
    root.append(error);
    this.append(root);
  }
}

/**
 * 幂等注册 custom element，并兼容宿主自行传入的 registry。
 *
 * @param registry 可选的自定义元素注册表。
 * @returns 已注册或待注册的元素构造器。
 * @author lvdaxianer@yeah.net
 */
export function defineDiffViewer(registry?: CustomElementRegistry): typeof DiffViewerElement {
  const target = registry ?? (typeof customElements === 'undefined' ? undefined : customElements);
  if (!target) return DiffViewerElement;
  const existing = target.get(DIFF_VIEWER_TAG_NAME);
  if (existing && existing !== DiffViewerElement) {
    throw new Error(`Custom element ${DIFF_VIEWER_TAG_NAME} is already registered with another constructor.`);
  }
  if (!existing) target.define(DIFF_VIEWER_TAG_NAME, DiffViewerElement);
  return DiffViewerElement;
}
