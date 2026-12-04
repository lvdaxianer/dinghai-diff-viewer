import { freezeDiffDocument } from './immutable';
import type {
  DiffContentInput,
  DiffDocument,
  DiffFile,
  DiffFileContent,
  DiffHunk,
  DiffLine,
  FileStatus,
} from './index';
import { validateDiffContentInput } from './validation';

const FIRST_LINE = 1;
const EMPTY_COUNT = 0;

interface DiffCursor {
  oldIndex: number;
  newIndex: number;
  oldLineNumber: number;
  newLineNumber: number;
  lines: DiffLine[];
}

/**
 * 将内容输入转换为冻结的规范差异文档。
 *
 * @param input 已校验的旧新内容输入。
 * @returns 内容比较得到的规范文档。
 * @author lvdaxianer@yeah.net
 */
export function normalizeContentInput(input: DiffContentInput): DiffDocument {
  validateDiffContentInput(input);
  const files = input.files.map(normalizeContentFile);
  return freezeDiffDocument({ files });
}

/**
 * 比较一个内容文件并推导文件状态。
 *
 * @param input 单个文件的旧新内容。
 * @returns 一个带有完整行差异的文件。
 * @author lvdaxianer@yeah.net
 */
function normalizeContentFile(input: DiffFileContent): DiffFile {
  const oldLines = splitContent(input.oldContent);
  const newLines = splitContent(input.newContent);
  const lines = buildDiffLines(oldLines, newLines);
  const hunk = createContentHunk(oldLines.length, newLines.length, lines);
  const status = deriveStatus(input);
  const path = input.newPath ?? input.path;
  const file: DiffFile = { path, status, hunks: [hunk] };
  return addContentPaths(file, input, status);
}

/**
 * 将文本拆成不含尾随换行空项的逻辑行。
 *
 * @param content 可选的文件文本。
 * @returns 可用于逐行比较的文本数组。
 * @author lvdaxianer@yeah.net
 */
function splitContent(content: string | undefined): string[] {
  if (content === undefined || content.length === EMPTY_COUNT) {
    return [];
  }
  const lines = content.split('\n').map((line) => line.endsWith('\r') ? line.slice(0, -1) : line);
  return content.endsWith('\n') ? lines.slice(0, -1) : lines;
}

/**
 * 生成两组文本的最长公共子序列表。
 *
 * @param oldLines 旧版本逻辑行。
 * @param newLines 新版本逻辑行。
 * @returns 用于回溯的动态规划表。
 * @author lvdaxianer@yeah.net
 */
function buildLcsTable(oldLines: readonly string[], newLines: readonly string[]): number[][] {
  const table = Array.from({ length: oldLines.length + 1 }, () => Array<number>(newLines.length + 1).fill(EMPTY_COUNT));
  for (let oldIndex = oldLines.length - 1; oldIndex >= EMPTY_COUNT; oldIndex -= 1) {
    for (let newIndex = newLines.length - 1; newIndex >= EMPTY_COUNT; newIndex -= 1) {
      table[oldIndex][newIndex] = oldLines[oldIndex] === newLines[newIndex]
        ? table[oldIndex + 1][newIndex + 1] + 1
        : Math.max(table[oldIndex + 1][newIndex], table[oldIndex][newIndex + 1]);
    }
  }
  return table;
}

/**
 * 按最长公共子序列回溯上下文、删除和新增行。
 *
 * @param oldLines 旧版本逻辑行。
 * @param newLines 新版本逻辑行。
 * @returns 带有一基行号的差异行。
 * @author lvdaxianer@yeah.net
 */
function buildDiffLines(oldLines: readonly string[], newLines: readonly string[]): DiffLine[] {
  const cursor: DiffCursor = { oldIndex: 0, newIndex: 0, oldLineNumber: FIRST_LINE, newLineNumber: FIRST_LINE, lines: [] };
  const table = buildLcsTable(oldLines, newLines);
  while (cursor.oldIndex < oldLines.length || cursor.newIndex < newLines.length) {
    if (isSameLine(oldLines, newLines, cursor)) {
      appendContext(cursor, oldLines[cursor.oldIndex]);
    } else if (shouldDelete(oldLines, newLines, cursor, table)) {
      appendDeleted(cursor, oldLines[cursor.oldIndex]);
    } else {
      appendAdded(cursor, newLines[cursor.newIndex]);
    }
  }
  return cursor.lines;
}

/**
 * 判断当前两行是否相同。
 *
 * @param oldLines 旧版本逻辑行。
 * @param newLines 新版本逻辑行。
 * @param cursor 当前回溯位置。
 * @returns 当前是否应该生成上下文行。
 * @author lvdaxianer@yeah.net
 */
function isSameLine(oldLines: readonly string[], newLines: readonly string[], cursor: DiffCursor): boolean {
  return cursor.oldIndex < oldLines.length && cursor.newIndex < newLines.length
    && oldLines[cursor.oldIndex] === newLines[cursor.newIndex];
}

/**
 * 根据动态规划表选择删除或新增动作。
 *
 * @param oldLines 旧版本逻辑行。
 * @param newLines 新版本逻辑行。
 * @param cursor 当前回溯位置。
 * @param table 最长公共子序列表。
 * @returns 是否优先消费旧行。
 * @author lvdaxianer@yeah.net
 */
function shouldDelete(oldLines: readonly string[], newLines: readonly string[], cursor: DiffCursor, table: number[][]): boolean {
  if (cursor.oldIndex >= oldLines.length) {
    return false;
  }
  if (cursor.newIndex >= newLines.length) {
    return true;
  }
  return table[cursor.oldIndex + 1][cursor.newIndex] >= table[cursor.oldIndex][cursor.newIndex + 1];
}

/**
 * 追加一行上下文并推进新旧游标。
 *
 * @param cursor 当前比较游标。
 * @param content 行文本。
 * @author lvdaxianer@yeah.net
 */
function appendContext(cursor: DiffCursor, content: string): void {
  cursor.lines.push({ type: 'context', content, oldLineNumber: cursor.oldLineNumber, newLineNumber: cursor.newLineNumber });
  cursor.oldIndex += 1;
  cursor.newIndex += 1;
  cursor.oldLineNumber += 1;
  cursor.newLineNumber += 1;
}

/**
 * 追加一行删除并推进旧版本游标。
 *
 * @param cursor 当前比较游标。
 * @param content 行文本。
 * @author lvdaxianer@yeah.net
 */
function appendDeleted(cursor: DiffCursor, content: string): void {
  cursor.lines.push({ type: 'deleted', content, oldLineNumber: cursor.oldLineNumber });
  cursor.oldIndex += 1;
  cursor.oldLineNumber += 1;
}

/**
 * 追加一行新增并推进新版本游标。
 *
 * @param cursor 当前比较游标。
 * @param content 行文本。
 * @author lvdaxianer@yeah.net
 */
function appendAdded(cursor: DiffCursor, content: string): void {
  cursor.lines.push({ type: 'added', content, newLineNumber: cursor.newLineNumber });
  cursor.newIndex += 1;
  cursor.newLineNumber += 1;
}

/**
 * 创建内容比较使用的完整文件 hunk。
 *
 * @param oldCount 旧版本逻辑行数。
 * @param newCount 新版本逻辑行数。
 * @param lines 比较后的行列表。
 * @returns 内容比较 hunk。
 * @author lvdaxianer@yeah.net
 */
function createContentHunk(oldCount: number, newCount: number, lines: DiffLine[]): DiffHunk {
  return { oldStart: FIRST_LINE, oldCount, newStart: FIRST_LINE, newCount, lines };
}

/**
 * 根据内容路径元数据补充新增、删除或重命名字段。
 *
 * @param file 已生成的差异文件。
 * @param input 原始内容文件。
 * @param status 推导出的文件状态。
 * @returns 补充路径元数据后的文件。
 * @author lvdaxianer@yeah.net
 */
function addContentPaths(file: DiffFile, input: DiffFileContent, status: FileStatus): DiffFile {
  if (status === 'renamed') {
    return { ...file, oldPath: input.oldPath, newPath: input.newPath };
  }
  if (status === 'added') {
    return { ...file, newPath: input.newPath ?? input.path };
  }
  if (status === 'deleted') {
    return { ...file, oldPath: input.oldPath ?? input.path };
  }
  return file;
}

/**
 * 从内容字段和路径字段推导文件状态。
 *
 * @param input 原始内容文件。
 * @returns 规范文件状态。
 * @author lvdaxianer@yeah.net
 */
function deriveStatus(input: DiffFileContent): FileStatus {
  if (input.oldPath !== undefined && input.newPath !== undefined && input.oldPath !== input.newPath) {
    return 'renamed';
  }
  if (input.oldContent === undefined) {
    return 'added';
  }
  if (input.newContent === undefined) {
    return 'deleted';
  }
  return 'modified';
}
