/**
 * 行内词级差异的一个片段。
 *
 * @author lvdaxianer@yeah.net
 */
export interface InlineSegment {
  /** 片段文本，按原始顺序拼接后等于整行内容。 */
  readonly text: string;
  /** 该片段是否属于本行相对另一行的变化部分。 */
  readonly changed: boolean;
}

/**
 * 一对删除行与新增行的词级差异结果。
 *
 * @author lvdaxianer@yeah.net
 */
export interface InlineLineDiff {
  /** 旧行内容按变化标记切分后的片段。 */
  readonly oldSegments: readonly InlineSegment[];
  /** 新行内容按变化标记切分后的片段。 */
  readonly newSegments: readonly InlineSegment[];
}

/**
 * 词级 diff 的单侧 token 上限。
 *
 * LCS 代价是两侧 token 数的乘积，超限时整行标记为变化，
 * 避免超长行（压缩代码、data URI 等）造成明显的计算停顿。
 */
const MAX_TOKENS = 200;

/**
 * 将一行文本切分为词、空白和单个标点字符的 token 序列。
 *
 * 标点按单字符切分，相邻标点不会粘成一个 token，
 * 行内 diff 才能精确到具体符号。切分保留原始顺序且不丢失字符。
 *
 * @param text 待切分的行文本。
 * @returns 按原始顺序排列的 token 列表。
 * @author lvdaxianer@yeah.net
 */
function tokenize(text: string): string[] {
  return text.match(/\w+|\s+|[^\w\s]/gu) ?? [];
}

/**
 * 基于 LCS 计算两侧 token 的保留、删除和插入操作。
 *
 * @param oldTokens 旧行 token。
 * @param newTokens 新行 token。
 * @returns 按旧行优先顺序排列的操作序列。
 * @author lvdaxianer@yeah.net
 */
function diffTokens(oldTokens: readonly string[], newTokens: readonly string[]): Array<{ type: 'keep' | 'delete' | 'insert'; text: string }> {
  const rows = oldTokens.length;
  const columns = newTokens.length;
  // lengths[i][j] 表示 oldTokens[i:] 与 newTokens[j:] 的 LCS 长度。
  const lengths: number[][] = Array.from({ length: rows + 1 }, () => new Array<number>(columns + 1).fill(0));
  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = columns - 1; j >= 0; j -= 1) {
      lengths[i][j] = oldTokens[i] === newTokens[j]
        ? lengths[i + 1][j + 1] + 1
        : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }
  const operations: Array<{ type: 'keep' | 'delete' | 'insert'; text: string }> = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < columns) {
    if (oldTokens[i] === newTokens[j]) {
      operations.push({ type: 'keep', text: oldTokens[i] });
      i += 1;
      j += 1;
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
      operations.push({ type: 'delete', text: oldTokens[i] });
      i += 1;
    } else {
      operations.push({ type: 'insert', text: newTokens[j] });
      j += 1;
    }
  }
  while (i < rows) {
    operations.push({ type: 'delete', text: oldTokens[i] });
    i += 1;
  }
  while (j < columns) {
    operations.push({ type: 'insert', text: newTokens[j] });
    j += 1;
  }
  return operations;
}

/**
 * 把 token 操作折叠成指定侧的连续片段。
 *
 * @param operations diff 操作序列。
 * @param side 选择旧行（keep+delete）或新行（keep+insert）。
 * @returns 该侧按顺序排列的差异片段。
 * @author lvdaxianer@yeah.net
 */
function toSegments(
  operations: ReadonlyArray<{ type: 'keep' | 'delete' | 'insert'; text: string }>,
  side: 'old' | 'new',
): InlineSegment[] {
  const changedType = side === 'old' ? 'delete' : 'insert';
  const segments: InlineSegment[] = [];
  for (const operation of operations) {
    // 另一侧的增删操作不属于本行内容。
    if (operation.type !== 'keep' && operation.type !== changedType) continue;
    const changed = operation.type === changedType;
    const last = segments[segments.length - 1];
    // 相邻同标记片段合并，减少渲染节点数量。
    if (last && last.changed === changed) {
      segments[segments.length - 1] = Object.freeze({ text: last.text + operation.text, changed });
    } else {
      segments.push(Object.freeze({ text: operation.text, changed }));
    }
  }
  return segments;
}

/**
 * 计算一对删除行与新增行的词级差异。
 *
 * 结果只描述行内哪些片段发生变化，行级对齐由调用方决定。
 * 超长行退化为整行变化，保证计算成本有上界。
 *
 * @param oldText 删除行文本。
 * @param newText 新增行文本。
 * @returns 两侧按变化标记切分后的片段。
 * @author lvdaxianer@yeah.net
 */
export function computeInlineDiff(oldText: string, newText: string): InlineLineDiff {
  if (oldText === newText) {
    const unchangedOld = oldText === '' ? [] : [Object.freeze({ text: oldText, changed: false })];
    return Object.freeze({ oldSegments: Object.freeze(unchangedOld), newSegments: Object.freeze(unchangedOld) });
  }
  const oldTokens = tokenize(oldText);
  const newTokens = tokenize(newText);
  if (oldTokens.length > MAX_TOKENS || newTokens.length > MAX_TOKENS) {
    return Object.freeze({
      oldSegments: Object.freeze(oldText === '' ? [] : [Object.freeze({ text: oldText, changed: true })]),
      newSegments: Object.freeze(newText === '' ? [] : [Object.freeze({ text: newText, changed: true })]),
    });
  }
  const operations = diffTokens(oldTokens, newTokens);
  return Object.freeze({
    oldSegments: Object.freeze(toSegments(operations, 'old')),
    newSegments: Object.freeze(toSegments(operations, 'new')),
  });
}
