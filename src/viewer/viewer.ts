import { computeInlineDiff, normalizeDiffInput } from '../core';
import type { DiffDocument, DiffFile, DiffHunk, DiffInput, DiffLine, InlineLineDiff, InlineSegment } from '../core';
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
 * mixed 让文件导航保持浅色调色板，代码区使用深色调色板。
 *
 * @author lvdaxianer@yeah.net
 */
export type DiffViewerTheme = 'inherited' | 'light' | 'dark' | 'system' | 'mixed';

/**
 * 查看器支持的差异布局。
 *
 * unified 是传统的单列补丁视图，split 是新旧两栏对照视图。
 *
 * @author lvdaxianer@yeah.net
 */
export type DiffViewerView = 'unified' | 'split';

/**
 * 将未知主题值收敛到稳定的公开模式。
 *
 * @param value 可能来自 DOM attribute 的主题值。
 * @returns 可安全用于 CSS data 属性的主题模式。
 * @author lvdaxianer@yeah.net
 */
function normalizeTheme(value: string | null | undefined): DiffViewerTheme {
  return value === 'light' || value === 'dark' || value === 'system' || value === 'mixed' ? value : 'inherited';
}

/**
 * 将未知布局值收敛到稳定的公开模式。
 *
 * @param value 可能来自 DOM attribute 的布局值。
 * @returns 可安全用于渲染分支的布局模式。
 * @author lvdaxianer@yeah.net
 */
function normalizeView(value: string | null | undefined): DiffViewerView {
  return value === 'split' ? 'split' : 'unified';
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
 * 上下文折叠保留的首尾行数。
 */
const CONTEXT_EDGE_LINES = 3;

/**
 * 触发折叠的最小上下文连续行数。
 */
const CONTEXT_COLLAPSE_THRESHOLD = CONTEXT_EDGE_LINES * 2 + 2;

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
 * 统计一个文件的增删行数。
 *
 * @param file 待统计的差异文件。
 * @returns 新增和删除行数。
 * @author lvdaxianer@yeah.net
 */
function getFileStats(file: DiffFile): { added: number; deleted: number } {
  let added = 0;
  let deleted = 0;
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if (line.type === 'added') added += 1;
      if (line.type === 'deleted') deleted += 1;
    }
  }
  return { added, deleted };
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
 * 生成 +added −deleted 统计节点。
 *
 * @param stats 文件或文档的增删统计。
 * @returns 统计节点，两行都为零时返回 undefined。
 * @author lvdaxianer@yeah.net
 */
function renderStats(stats: { added: number; deleted: number }): HTMLSpanElement | undefined {
  if (stats.added === 0 && stats.deleted === 0) return undefined;
  const node = document.createElement('span');
  node.className = 'dinghai-diff-viewer__stats';
  if (stats.added > 0) node.append(createTextNode('dinghai-diff-viewer__stats-added', `+${stats.added}`));
  if (stats.deleted > 0) node.append(createTextNode('dinghai-diff-viewer__stats-deleted', `−${stats.deleted}`));
  return node;
}

/**
 * 渲染上下文折叠占位按钮。
 *
 * @param key 折叠区在组件状态中的唯一键。
 * @param count 被隐藏的上下文行数。
 * @returns 可点击的展开按钮。
 * @author lvdaxianer@yeah.net
 */
function renderExpander(key: string, count: number): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = 'dinghai-diff-viewer__expander';
  button.type = 'button';
  button.dataset.expanderKey = key;
  button.textContent = `Show ${count} hidden lines`;
  return button;
}

/**
 * 行内片段与搜索高亮的渲染上下文。
 */
interface LineRenderContext {
  /** 当前搜索关键字，空字符串表示不高亮。 */
  readonly query: string;
  /** 按文档顺序收集的搜索命中节点。 */
  readonly matches: HTMLElement[];
}

/**
 * 将行文本按词级片段和搜索命中切分后写入容器。
 *
 * 词级变化用 word span 表达，搜索命中始终使用 mark 元素，
 * 两条信息可以叠加在同一段文本上。
 *
 * @param container 代码单元格节点。
 * @param content 原始行文本。
 * @param segments 词级差异片段，无配对行时为 undefined。
 * @param wordClass 变化片段使用的语义 class 后缀。
 * @param context 搜索渲染上下文。
 * @author lvdaxianer@yeah.net
 */
function appendLineContent(
  container: HTMLElement,
  content: string,
  segments: readonly InlineSegment[] | undefined,
  wordClass: 'added' | 'deleted',
  context: LineRenderContext,
): void {
  const length = content.length;
  if (length === 0) return;
  const changed = new Uint8Array(length);
  if (segments) {
    let offset = 0;
    for (const segment of segments) {
      if (segment.changed) changed.fill(1, offset, offset + segment.text.length);
      offset += segment.text.length;
    }
  }
  const matched = new Uint8Array(length);
  const query = context.query.toLowerCase();
  if (query) {
    const lower = content.toLowerCase();
    let from = 0;
    while (from <= length - query.length) {
      const at = lower.indexOf(query, from);
      if (at < 0) break;
      matched.fill(1, at, at + query.length);
      from = at + query.length;
    }
  }
  let start = 0;
  while (start < length) {
    let end = start + 1;
    while (end < length && changed[end] === changed[start] && matched[end] === matched[start]) end += 1;
    const text = content.slice(start, end);
    let node: Node;
    if (matched[start]) {
      const mark = document.createElement('mark');
      mark.className = 'dinghai-diff-viewer__match';
      mark.textContent = text;
      context.matches.push(mark);
      node = mark;
    } else {
      node = document.createTextNode(text);
    }
    if (changed[start]) {
      const span = document.createElement('span');
      span.className = `dinghai-diff-viewer__word dinghai-diff-viewer__word--${wordClass}`;
      span.append(node);
      container.append(span);
    } else {
      container.append(node);
    }
    start = end;
  }
}

/**
 * 计算一个 hunk 内删除行与新增行的词级配对。
 *
 * 连续的删除段与紧随的新增段按下标一一配对，
 * 配对结果供 unified 与 split 两种布局共享。
 *
 * @param lines hunk 中的原始差异行。
 * @returns 行对象到词级差异结果的映射。
 * @author lvdaxianer@yeah.net
 */
function computeInlinePairs(lines: readonly DiffLine[]): Map<DiffLine, InlineLineDiff> {
  const pairs = new Map<DiffLine, InlineLineDiff>();
  let index = 0;
  while (index < lines.length) {
    if (lines[index].type !== 'deleted') {
      index += 1;
      continue;
    }
    const deleted: DiffLine[] = [];
    while (index < lines.length && lines[index].type === 'deleted') {
      deleted.push(lines[index]);
      index += 1;
    }
    const added: DiffLine[] = [];
    while (index < lines.length && lines[index].type === 'added') {
      added.push(lines[index]);
      index += 1;
    }
    const count = Math.min(deleted.length, added.length);
    for (let k = 0; k < count; k += 1) {
      const diff = computeInlineDiff(deleted[k].content, added[k].content);
      pairs.set(deleted[k], diff);
      pairs.set(added[k], diff);
    }
  }
  return pairs;
}

/**
 * 折叠后的 hunk 展示项。
 */
type DisplayItem =
  | { readonly kind: 'line'; readonly line: DiffLine }
  | { readonly kind: 'expander'; readonly key: string; readonly count: number };

/**
 * 将 hunk 行折叠成长上下文段与折叠占位。
 *
 * @param lines hunk 中的原始差异行。
 * @param keyPrefix 折叠键前缀，包含文件与 hunk 索引。
 * @param expanded 已展开的折叠键集合。
 * @returns 按展示顺序排列的展示项。
 * @author lvdaxianer@yeah.net
 */
function buildDisplayItems(lines: readonly DiffLine[], keyPrefix: string, expanded: ReadonlySet<string>): DisplayItem[] {
  const items: DisplayItem[] = [];
  let index = 0;
  while (index < lines.length) {
    if (lines[index].type !== 'context') {
      items.push({ kind: 'line', line: lines[index] });
      index += 1;
      continue;
    }
    let end = index;
    while (end < lines.length && lines[end].type === 'context') end += 1;
    const key = `${keyPrefix}:${index}`;
    if (end - index >= CONTEXT_COLLAPSE_THRESHOLD && !expanded.has(key)) {
      for (let k = index; k < index + CONTEXT_EDGE_LINES; k += 1) items.push({ kind: 'line', line: lines[k] });
      items.push({ kind: 'expander', key, count: end - index - CONTEXT_EDGE_LINES * 2 });
      for (let k = end - CONTEXT_EDGE_LINES; k < end; k += 1) items.push({ kind: 'line', line: lines[k] });
    } else {
      for (let k = index; k < end; k += 1) items.push({ kind: 'line', line: lines[k] });
    }
    index = end;
  }
  return items;
}

/**
 * split 布局中的一行对照。
 */
type SplitRow =
  | { readonly kind: 'pair'; readonly oldLine?: DiffLine; readonly newLine?: DiffLine }
  | { readonly kind: 'expander'; readonly key: string; readonly count: number };

/**
 * 将展示项按删除段与新增段配对成左右两栏行。
 *
 * @param items 折叠后的展示项。
 * @returns split 布局使用的对照行。
 * @author lvdaxianer@yeah.net
 */
function buildSplitRows(items: readonly DisplayItem[]): SplitRow[] {
  const rows: SplitRow[] = [];
  let index = 0;
  while (index < items.length) {
    const item = items[index];
    if (item.kind === 'expander') {
      rows.push(item);
      index += 1;
      continue;
    }
    if (item.line.type === 'context') {
      rows.push({ kind: 'pair', oldLine: item.line, newLine: item.line });
      index += 1;
      continue;
    }
    if (item.line.type === 'deleted') {
      const deleted: DiffLine[] = [];
      while (index < items.length && items[index].kind === 'line' && (items[index] as { line: DiffLine }).line.type === 'deleted') {
        deleted.push((items[index] as { line: DiffLine }).line);
        index += 1;
      }
      const added: DiffLine[] = [];
      while (index < items.length && items[index].kind === 'line' && (items[index] as { line: DiffLine }).line.type === 'added') {
        added.push((items[index] as { line: DiffLine }).line);
        index += 1;
      }
      const count = Math.max(deleted.length, added.length);
      for (let k = 0; k < count; k += 1) rows.push({ kind: 'pair', oldLine: deleted[k], newLine: added[k] });
      continue;
    }
    rows.push({ kind: 'pair', newLine: item.line });
    index += 1;
  }
  return rows;
}

/**
 * 将一行差异渲染成带文本标记的 DOM 节点。
 *
 * @param line 待渲染的差异行。
 * @param inline 该行所属的词级差异结果。
 * @param context 搜索渲染上下文。
 * @returns 包含行号、标记和代码文本的行节点。
 * @author lvdaxianer@yeah.net
 */
function renderDiffLine(line: DiffLine, inline: InlineLineDiff | undefined, context: LineRenderContext): HTMLDivElement {
  const row = document.createElement('div');
  row.className = `dinghai-diff-viewer__line dinghai-diff-viewer__line--${line.type}`;
  const oldNumber = createTextNode('dinghai-diff-viewer__line-number', getLineNumber(line, 'old'));
  const newNumber = createTextNode('dinghai-diff-viewer__line-number', getLineNumber(line, 'new'));
  const marker = createTextNode('dinghai-diff-viewer__marker', line.type === 'added' ? '+' : line.type === 'deleted' ? '-' : ' ');
  const code = createTextNode('dinghai-diff-viewer__code-text', '');
  const segments = line.type === 'added' ? inline?.newSegments : line.type === 'deleted' ? inline?.oldSegments : undefined;
  if (segments || context.query) {
    appendLineContent(code, line.content, segments, line.type === 'context' ? 'added' : line.type, context);
  } else {
    code.textContent = line.content;
  }
  row.append(oldNumber, newNumber, marker, code);
  return row;
}

/**
 * 渲染 split 布局中的单侧代码单元格。
 *
 * @param line 该侧对应的差异行，缺失表示配对空位。
 * @param side 单元格属于旧侧还是新侧。
 * @param inline 配对行的词级差异结果。
 * @param context 搜索渲染上下文。
 * @returns 单侧代码单元格。
 * @author lvdaxianer@yeah.net
 */
function renderSplitCell(
  line: DiffLine | undefined,
  side: 'old' | 'new',
  inline: InlineLineDiff | undefined,
  context: LineRenderContext,
): HTMLSpanElement {
  if (!line) {
    const empty = createTextNode('dinghai-diff-viewer__code-text dinghai-diff-viewer__code-text--empty', '');
    return empty;
  }
  const modifier = line.type === 'context' ? 'context' : line.type;
  const cell = createTextNode(`dinghai-diff-viewer__code-text dinghai-diff-viewer__code-text--${modifier}`, '');
  const segments = line.type === 'added' ? inline?.newSegments : line.type === 'deleted' ? inline?.oldSegments : undefined;
  if (segments || context.query) {
    appendLineContent(cell, line.content, segments, line.type === 'context' ? 'added' : line.type, context);
  } else {
    cell.textContent = line.content;
  }
  return cell;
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
  button.append(createTextNode(`dinghai-diff-viewer__status dinghai-diff-viewer__status--${file.status}`, getStatusMarker(file)));
  button.append(createTextNode('dinghai-diff-viewer__file-name', file.path));
  const stats = renderStats(getFileStats(file));
  if (stats) button.append(stats);
  return button;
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
 * 过滤、搜索、折叠与布局切换都是纯前端状态，不依赖网络和后端。
 *
 * @author lvdaxianer@yeah.net
 */
export class DiffViewerElement extends ViewerElementBase {
  /**
   * 主题与布局属性由 DOM attribute 和 imperative API 共享。
   *
   * @returns 组件需要监听的 attribute 名称。
   * @author lvdaxianer@yeah.net
   */
  public static get observedAttributes(): string[] {
    return ['theme', 'view'];
  }

  private _document?: DiffDocument;

  private _input?: DiffInput;

  private _error?: Error & { readonly code?: string };

  private _activeIndex = -1;

  private _theme: DiffViewerTheme = 'inherited';

  private _view: DiffViewerView = 'unified';

  private _navigationOpen = true;

  private _filter = '';

  private _query = '';

  private _matchIndex = -1;

  private _matchCount = 0;

  private _matches: HTMLElement[] = [];

  private readonly _expandedContexts = new Set<string>();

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
      this.addEventListener('input', this.handleInputEvent);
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
   * 返回当前差异布局模式。
   *
   * @returns 当前布局模式。
   * @author lvdaxianer@yeah.net
   */
  public get view(): DiffViewerView {
    return this._view;
  }

  /**
   * 同步布局模式，只重建代码区域。
   *
   * @param value 新的布局模式。
   * @author lvdaxianer@yeah.net
   */
  public set view(value: DiffViewerView) {
    const next = normalizeView(value);
    if (typeof this.setAttribute !== 'function') {
      this._view = next;
      return;
    }
    this.setAttribute('view', next);
  }

  /**
   * 响应宿主直接修改 theme 或 view attribute。
   *
   * @param name 变化的 attribute 名。
   * @param oldValue 旧 attribute 值。
   * @param newValue 新 attribute 值。
   * @author lvdaxianer@yeah.net
   */
  public attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null): void {
    if (oldValue === newValue) return;
    if (name === 'theme') {
      const next = normalizeTheme(newValue);
      if (newValue !== next) return this.setAttribute('theme', next);
      this._theme = next;
      this.applyTheme();
      return;
    }
    if (name === 'view') {
      const next = normalizeView(newValue);
      if (newValue !== next) return this.setAttribute('view', next);
      if (this._view === next) return;
      this._view = next;
      this.updateViewToggle();
      this.updateCode(false);
    }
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
    this.resetTransientState();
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
   * 新输入到达时重置过滤、搜索和折叠等瞬态状态。
   *
   * @author lvdaxianer@yeah.net
   */
  private resetTransientState(): void {
    this._filter = '';
    this._query = '';
    this._matchIndex = -1;
    this._matchCount = 0;
    this._matches = [];
    this._expandedContexts.clear();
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
   * 处理文件列表、布局切换、搜索跳转和折叠展开点击。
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
    if (target.closest('[data-view-toggle]')) {
      this.view = this._view === 'unified' ? 'split' : 'unified';
      return;
    }
    if (target.closest('[data-search-prev]')) {
      this.moveMatch(-1);
      return;
    }
    if (target.closest('[data-search-next]')) {
      this.moveMatch(1);
      return;
    }
    const expander = target.closest<HTMLButtonElement>('[data-expander-key]');
    if (expander) {
      this._expandedContexts.add(expander.dataset.expanderKey ?? '');
      this.updateCode(false);
      return;
    }
    const button = target.closest<HTMLButtonElement>('[data-file-index]');
    // 只有文件按钮才会触发选择，其他点击保持宿主行为。
    if (!button) return;
    this.selectFile(Number(button.dataset.fileIndex));
  };

  /**
   * 处理过滤输入和搜索输入的值变化。
   *
   * @param event 组件根节点收到的 input 事件。
   * @author lvdaxianer@yeah.net
   */
  private handleInputEvent = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    if (target.classList.contains('dinghai-diff-viewer__filter')) {
      this._filter = target.value;
      this.updateFileFilter();
      return;
    }
    if (target.classList.contains('dinghai-diff-viewer__search')) {
      this._query = target.value;
      this._matchIndex = 0;
      // 只重建代码区域，搜索框保持焦点。
      this.updateCode(true);
    }
  };

  /**
   * 处理输入框、列表方向键和选择键。
   *
   * @param event 组件根节点收到的键盘事件。
   * @author lvdaxianer@yeah.net
   */
  private handleKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLInputElement) return this.handleInputKeyDown(event, target);
    const targetElement = target instanceof Element ? target : undefined;
    const isNavigationToggle = targetElement?.closest('[data-navigation-toggle]') !== null;
    if (event.key === 'Escape' && this._navigationOpen && isNavigationToggle) {
      event.preventDefault();
      this._navigationOpen = false;
      this.updateNavigationState();
      this.focusNavigationToggle();
      return;
    }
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
   * 处理过滤框与搜索框的专用按键。
   *
   * @param event 当前键盘事件。
   * @param target 当前获得焦点的输入框。
   * @author lvdaxianer@yeah.net
   */
  private handleInputKeyDown(event: KeyboardEvent, target: HTMLInputElement): void {
    if (target.classList.contains('dinghai-diff-viewer__search')) {
      // Enter 跳下一个命中，Shift+Enter 回上一个。
      if (event.key === 'Enter') {
        event.preventDefault();
        this.moveMatch(event.shiftKey ? -1 : 1);
      }
      return;
    }
    if (!target.classList.contains('dinghai-diff-viewer__filter')) return;
    if (event.key === 'Escape' && target.value !== '') {
      event.preventDefault();
      target.value = '';
      this._filter = '';
      this.updateFileFilter();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const visible = this.getVisibleFileIndices();
      const next = visible.includes(this._activeIndex) ? this._activeIndex : visible[0];
      if (next !== undefined) this.focusFile(next);
    }
  }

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
   * 返回当前未被过滤隐藏的文件索引。
   *
   * @returns 可见文件的原始索引列表。
   * @author lvdaxianer@yeah.net
   */
  private getVisibleFileIndices(): number[] {
    const indices: number[] = [];
    this.querySelectorAll<HTMLButtonElement>('[data-file-index]').forEach((button) => {
      if (!button.hidden) indices.push(Number(button.dataset.fileIndex));
    });
    return indices;
  }

  /**
   * 计算文件列表键盘导航的目标索引，跳过被过滤的项。
   *
   * @param key 当前按键名称。
   * @param current 当前文件索引。
   * @returns 目标索引，非导航键返回 -1。
   * @author lvdaxianer@yeah.net
   */
  private getKeyboardIndex(key: string, current: number): number {
    const visible = this.getVisibleFileIndices();
    // 空列表没有可移动的焦点目标。
    if (visible.length === 0) return -1;
    const position = visible.indexOf(current);
    // 当前项被过滤时，任何导航键都回到第一个可见项。
    if (position === -1) return visible[0];
    if (key === 'ArrowUp' || key === 'ArrowLeft') return visible[Math.max(0, position - 1)];
    if (key === 'ArrowDown' || key === 'ArrowRight') return visible[Math.min(visible.length - 1, position + 1)];
    if (key === 'Home') return visible[0];
    if (key === 'End') return visible[visible.length - 1];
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
    if (file && content) {
      content.replaceWith(this.renderFileContent(file));
      this.refreshMatches(false);
    }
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
   * 按当前过滤条件隐藏不匹配的导航项。
   *
   * @author lvdaxianer@yeah.net
   */
  private updateFileFilter(): void {
    const query = this._filter.trim().toLowerCase();
    let visible = 0;
    this.querySelectorAll<HTMLButtonElement>('[data-file-index]').forEach((button) => {
      const path = this._document?.files[Number(button.dataset.fileIndex)]?.path ?? '';
      const show = query === '' || path.toLowerCase().includes(query);
      button.hidden = !show;
      if (show) visible += 1;
    });
    const empty = this.querySelector<HTMLElement>('.dinghai-diff-viewer__filter-empty');
    if (empty) empty.hidden = visible > 0;
  }

  /**
   * 只重建代码区域并刷新搜索命中，输入框和导航保持原节点。
   *
   * @param scrollToMatch 是否滚动到当前命中。
   * @author lvdaxianer@yeah.net
   */
  private updateCode(scrollToMatch: boolean): void {
    const file = this._document?.files[this._activeIndex];
    const code = this.querySelector('.dinghai-diff-viewer__code');
    if (!file || !code) return;
    code.replaceWith(this.renderCodeElement(file));
    this.refreshMatches(scrollToMatch);
  }

  /**
   * 重新收集搜索命中并同步计数器与当前命中样式。
   *
   * @param scrollToMatch 是否滚动到当前命中。
   * @author lvdaxianer@yeah.net
   */
  private refreshMatches(scrollToMatch: boolean): void {
    const code = this.querySelector('.dinghai-diff-viewer__code');
    this._matches = code ? Array.from(code.querySelectorAll<HTMLElement>('.dinghai-diff-viewer__match')) : [];
    this._matchCount = this._matches.length;
    if (this._matchCount === 0) this._matchIndex = -1;
    else if (this._matchIndex < 0 || this._matchIndex >= this._matchCount) this._matchIndex = 0;
    this.applyCurrentMatch(scrollToMatch);
  }

  /**
   * 在已有命中之间移动当前位置。
   *
   * @param delta 移动方向，1 表示下一个，-1 表示上一个。
   * @author lvdaxianer@yeah.net
   */
  private moveMatch(delta: number): void {
    if (this._matchCount === 0) return;
    this._matchIndex = (this._matchIndex + delta + this._matchCount) % this._matchCount;
    this.applyCurrentMatch(true);
  }

  /**
   * 同步当前命中的样式、计数器文本和滚动位置。
   *
   * @param scroll 是否滚动到当前命中。
   * @author lvdaxianer@yeah.net
   */
  private applyCurrentMatch(scroll: boolean): void {
    this._matches.forEach((match, index) => {
      match.classList.toggle('dinghai-diff-viewer__match--current', index === this._matchIndex);
    });
    const counter = this.querySelector<HTMLElement>('.dinghai-diff-viewer__search-count');
    if (counter) {
      counter.textContent = this._query === '' ? '' : `${this._matchIndex + 1}/${this._matchCount}`;
    }
    const current = this._matches[this._matchIndex];
    if (scroll && current && typeof current.scrollIntoView === 'function') {
      current.scrollIntoView({ block: 'center' });
    }
  }

  /**
   * 同步布局切换按钮的按下状态。
   *
   * @author lvdaxianer@yeah.net
   */
  private updateViewToggle(): void {
    const toggle = this.querySelector<HTMLButtonElement>('[data-view-toggle]');
    if (toggle) toggle.setAttribute('aria-pressed', String(this._view === 'split'));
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
    root.append(this.renderNavigator(), this.renderFileContent(this._document.files[this._activeIndex]));
    this.append(root);
    this.updateFileFilter();
    this.refreshMatches(false);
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
    const filter = document.createElement('input');
    filter.className = 'dinghai-diff-viewer__filter';
    filter.type = 'search';
    filter.placeholder = 'Filter files';
    filter.value = this._filter;
    filter.setAttribute('aria-label', 'Filter files');
    const list = document.createElement('div');
    list.className = 'dinghai-diff-viewer__file-list';
    list.id = this._navigationListId;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', 'Changed files');
    for (const [index, file] of this._document?.files.entries() ?? []) list.append(renderFileButton(file, index, index === this._activeIndex));
    const filterEmpty = createTextNode('dinghai-diff-viewer__filter-empty', 'No matching files.');
    filterEmpty.setAttribute('role', 'status');
    filterEmpty.hidden = true;
    navigator.append(filter, list, filterEmpty);
    shell.append(toggle, navigator);
    return shell;
  }

  /**
   * 渲染单个文件的头部工具栏和差异内容。
   *
   * @param file 当前激活的差异文件。
   * @returns 当前文件的右侧内容区域。
   * @author lvdaxianer@yeah.net
   */
  private renderFileContent(file: DiffFile): HTMLElement {
    const content = document.createElement('section');
    content.className = 'dinghai-diff-viewer__content';
    content.append(this.renderContentHeader(file), this.renderCodeScroll(file));
    return content;
  }

  /**
   * 渲染路径、统计、搜索和布局切换组成的头部。
   *
   * @param file 当前激活的差异文件。
   * @returns 内容区头部节点。
   * @author lvdaxianer@yeah.net
   */
  private renderContentHeader(file: DiffFile): HTMLElement {
    const header = document.createElement('header');
    header.className = 'dinghai-diff-viewer__header';
    header.append(createTextNode('dinghai-diff-viewer__path', file.path));
    const stats = renderStats(getFileStats(file));
    if (stats) header.append(stats);
    const toolbar = document.createElement('div');
    toolbar.className = 'dinghai-diff-viewer__toolbar';
    const search = document.createElement('input');
    search.className = 'dinghai-diff-viewer__search';
    search.type = 'search';
    search.placeholder = 'Search';
    search.value = this._query;
    search.setAttribute('aria-label', 'Search in diff');
    const counter = createTextNode('dinghai-diff-viewer__search-count', '');
    counter.setAttribute('aria-live', 'polite');
    const previous = document.createElement('button');
    previous.className = 'dinghai-diff-viewer__search-button';
    previous.type = 'button';
    previous.dataset.searchPrev = 'true';
    previous.textContent = '↑';
    previous.setAttribute('aria-label', 'Previous match');
    const next = document.createElement('button');
    next.className = 'dinghai-diff-viewer__search-button';
    next.type = 'button';
    next.dataset.searchNext = 'true';
    next.textContent = '↓';
    next.setAttribute('aria-label', 'Next match');
    const viewToggle = document.createElement('button');
    viewToggle.className = 'dinghai-diff-viewer__view-toggle';
    viewToggle.type = 'button';
    viewToggle.dataset.viewToggle = 'true';
    viewToggle.textContent = 'Split';
    viewToggle.setAttribute('aria-pressed', String(this._view === 'split'));
    toolbar.append(search, counter, previous, next, viewToggle);
    header.append(toolbar);
    return header;
  }

  /**
   * 渲染代码滚动容器。
   *
   * @param file 当前激活的差异文件。
   * @returns 代码滚动区域。
   * @author lvdaxianer@yeah.net
   */
  private renderCodeScroll(file: DiffFile): HTMLElement {
    const scroll = document.createElement('div');
    scroll.className = 'dinghai-diff-viewer__code-scroll';
    scroll.append(this.renderCodeElement(file));
    return scroll;
  }

  /**
   * 按当前布局渲染代码区域。
   *
   * @param file 当前激活的差异文件。
   * @returns unified 或 split 布局的代码节点。
   * @author lvdaxianer@yeah.net
   */
  private renderCodeElement(file: DiffFile): HTMLElement {
    const code = document.createElement('div');
    code.className = `dinghai-diff-viewer__code${this._view === 'split' ? ' dinghai-diff-viewer__code--split' : ''}`;
    if (file.hunks.length === 0) {
      const emptyFile = createTextNode('dinghai-diff-viewer__empty-file', 'No changed content in this file.');
      emptyFile.setAttribute('role', 'status');
      emptyFile.setAttribute('aria-live', 'polite');
      code.append(emptyFile);
      return code;
    }
    const context: LineRenderContext = { query: this._query.trim(), matches: [] };
    for (const [hunkIndex, hunk] of file.hunks.entries()) {
      const hunkNode = createTextNode('dinghai-diff-viewer__hunk', `@@ -${hunk.oldStart},${hunk.oldCount} +${hunk.newStart},${hunk.newCount} @@${hunk.header ? ` ${hunk.header}` : ''}`);
      code.append(hunkNode);
      const inline = computeInlinePairs(hunk.lines);
      const items = buildDisplayItems(hunk.lines, `${this._activeIndex}:${hunkIndex}`, this._expandedContexts);
      if (this._view === 'split') {
        for (const row of buildSplitRows(items)) code.append(this.renderSplitRow(row, hunk, inline, context));
      } else {
        for (const item of items) {
          code.append(item.kind === 'expander' ? renderExpander(item.key, item.count) : renderDiffLine(item.line, inline.get(item.line), context));
        }
      }
    }
    return code;
  }

  /**
   * 渲染 split 布局中的一行对照。
   *
   * @param row 对照行或折叠占位。
   * @param hunk 当前 hunk，用于行号兜底。
   * @param inline 当前 hunk 的词级配对结果。
   * @param context 搜索渲染上下文。
   * @returns split 布局的行节点。
   * @author lvdaxianer@yeah.net
   */
  private renderSplitRow(
    row: SplitRow,
    hunk: DiffHunk,
    inline: Map<DiffLine, InlineLineDiff>,
    context: LineRenderContext,
  ): HTMLElement {
    if (row.kind === 'expander') {
      const expander = renderExpander(row.key, row.count);
      expander.classList.add('dinghai-diff-viewer__expander--split');
      return expander;
    }
    const node = document.createElement('div');
    node.className = 'dinghai-diff-viewer__split-line';
    const oldLine = row.oldLine;
    const newLine = row.newLine;
    const pair = (oldLine && inline.get(oldLine)) || (newLine && inline.get(newLine)) || undefined;
    node.append(
      createTextNode('dinghai-diff-viewer__line-number', oldLine ? getLineNumber(oldLine, 'old') : ''),
      renderSplitCell(oldLine, 'old', pair, context),
      createTextNode('dinghai-diff-viewer__line-number', newLine ? getLineNumber(newLine, 'new') : ''),
      renderSplitCell(newLine, 'new', pair, context),
    );
    // hunk 参数保留给未来按 hunk 定位的增强。
    void hunk;
    return node;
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
