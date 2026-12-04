import { DiffInputError } from './errors';
import type {
  DiffContentInput,
  DiffDocument,
  DiffFile,
  DiffHunk,
  DiffLine,
} from './index';

const FILE_STATUSES = new Set(['added', 'modified', 'deleted', 'renamed']);
const LINE_TYPES = new Set(['context', 'added', 'deleted']);

interface HunkCursor {
  oldLine: number;
  newLine: number;
}

/**
 * 判断值是否是可读取字段的普通对象。
 *
 * @param value 待判断的值。
 * @returns 值是否为非空对象。
 * @author lvdaxianer@yeah.net
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * 判断未知对象是否声明为内容输入。
 *
 * @param value 待判断的值。
 * @returns 值是否具有内容输入的判别字段。
 * @author lvdaxianer@yeah.net
 */
export function isDiffContentInput(value: unknown): value is DiffContentInput {
  return isRecord(value) && value.type === 'content';
}

/**
 * 校验结构化差异文档的运行时形状。
 *
 * @param value 待校验的未知输入。
 * @throws DiffInputError 输入不是有效结构化文档时抛出。
 * @author lvdaxianer@yeah.net
 */
export function validateDiffDocument(value: unknown): asserts value is DiffDocument {
  if (!isRecord(value) || !Array.isArray(value.files)) {
    throwInvalid('结构化差异必须包含 files 数组');
  }
  value.files.forEach((file, index) => validateDiffFile(file, index));
}

/**
 * 校验内容输入的运行时形状。
 *
 * @param value 待校验的未知输入。
 * @throws DiffInputError 内容输入字段无效时抛出。
 * @author lvdaxianer@yeah.net
 */
export function validateDiffContentInput(value: unknown): asserts value is DiffContentInput {
  if (!isRecord(value) || value.type !== 'content' || !Array.isArray(value.files)) {
    throwInvalid('内容输入必须包含 type=content 和 files 数组');
  }
  value.files.forEach((file, index) => validateContentFile(file, index));
}

/**
 * 校验一个结构化文件及其 hunk 列表。
 *
 * @param value 待校验的文件。
 * @param index 文件在输入文档中的索引。
 * @throws DiffInputError 文件字段无效时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateDiffFile(value: unknown, index: number): asserts value is DiffFile {
  if (!isRecord(value)) {
    throwInvalid(`第 ${index + 1} 个文件不是对象`);
  }
  validatePath(value.path, `第 ${index + 1} 个文件路径`);
  validateStatus(value.status);
  validateOptionalPath(value.oldPath, 'oldPath');
  validateOptionalPath(value.newPath, 'newPath');
  validateFileMetadata(value.path as string, value.status as DiffFile['status'], value.oldPath, value.newPath);
  if (!Array.isArray(value.hunks)) {
    throwInvalid(`文件 ${value.path} 必须包含 hunks 数组`, String(value.path));
  }
  value.hunks.forEach((hunk, hunkIndex) => validateDiffHunk(hunk, value.path as string, hunkIndex));
}

/**
 * 校验一个内容文件及其文本字段。
 *
 * @param value 待校验的内容文件。
 * @param index 文件在内容输入中的索引。
 * @throws DiffInputError 内容文件字段无效时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateContentFile(value: unknown, index: number): void {
  if (!isRecord(value)) {
    throwInvalid(`第 ${index + 1} 个内容文件不是对象`);
  }
  validatePath(value.path, `第 ${index + 1} 个内容文件路径`);
  validateOptionalPath(value.oldPath, 'oldPath');
  validateOptionalPath(value.newPath, 'newPath');
  validateContentMetadata(value.path as string, value.oldPath, value.newPath);
  validateOptionalText(value.oldContent, 'oldContent', value.path as string);
  validateOptionalText(value.newContent, 'newContent', value.path as string);
  if (value.oldContent === undefined && value.newContent === undefined) {
    throwInvalid('内容文件至少需要 oldContent 或 newContent', value.path as string);
  }
}

/**
 * 校验一个 hunk 的范围、行类型和声明计数。
 *
 * @param value 待校验的 hunk。
 * @param path 所属文件路径。
 * @param index hunk 在文件中的索引。
 * @throws DiffInputError hunk 结构或计数无效时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateDiffHunk(value: unknown, path: string, index: number): asserts value is DiffHunk {
  if (!isRecord(value) || !Array.isArray(value.lines)) {
    throwInvalid(`文件 ${path} 的第 ${index + 1} 个 hunk 无效`, path);
  }
  validateHunkRange(value.oldStart, value.oldCount, 'old', path);
  validateHunkRange(value.newStart, value.newCount, 'new', path);
  validateOptionalText(value.header, 'header', path);
  value.lines.forEach((line, lineIndex) => validateDiffLine(line, path, lineIndex));
  validateHunkCursors(value, path);
}

/**
 * 校验文件状态与新旧路径元数据的一致性。
 *
 * @param path 规范展示路径。
 * @param status 文件状态。
 * @param oldPath 旧文件路径。
 * @param newPath 新文件路径。
 * @throws DiffInputError 路径方向与状态冲突时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateFileMetadata(path: string, status: DiffFile['status'], oldPath: unknown, newPath: unknown): void {
  const oldValue = oldPath as string | undefined;
  const newValue = newPath as string | undefined;
  if (status === 'added' && (oldValue !== undefined || newValue !== undefined && newValue !== path)) {
    throwInvalid('added 文件的路径元数据不一致', path);
  }
  if (status === 'deleted' && (newValue !== undefined || oldValue !== undefined && oldValue !== path)) {
    throwInvalid('deleted 文件的路径元数据不一致', path);
  }
  if (status === 'renamed' && (oldValue === undefined || newValue === undefined || oldValue === newValue || newValue !== path)) {
    throwInvalid('renamed 文件必须包含不同且匹配 path 的 oldPath/newPath', path);
  }
  if (status === 'modified' && (oldValue !== undefined && oldValue !== path || newValue !== undefined && newValue !== path)) {
    throwInvalid('modified 文件的路径元数据必须匹配 path', path);
  }
}

/**
 * 校验内容输入的路径元数据，防止标准化时静默丢弃单侧路径。
 *
 * @param path 规范展示路径。
 * @param oldPath 旧文件路径。
 * @param newPath 新文件路径。
 * @throws DiffInputError 路径元数据不完整或冲突时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateContentMetadata(path: string, oldPath: unknown, newPath: unknown): void {
  const oldValue = oldPath as string | undefined;
  const newValue = newPath as string | undefined;
  if ((oldValue === undefined) !== (newValue === undefined)) {
    throwInvalid('内容输入的 oldPath 和 newPath 必须成对出现', path);
  }
  if (newValue !== undefined && newValue !== path) {
    throwInvalid('内容输入的 newPath 必须匹配 path', path);
  }
  if (oldValue !== undefined && oldValue === newValue && oldValue !== path) {
    throwInvalid('内容输入的相同路径必须匹配 path', path);
  }
}

/**
 * 校验 hunk 的范围边界，保证游标计算不会得到非法行号。
 *
 * @param start hunk 起始行号。
 * @param count hunk 覆盖行数。
 * @param side 新旧范围方向。
 * @param path 关联文件路径。
 * @throws DiffInputError 范围不是安全的非负范围时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateHunkRange(start: unknown, count: unknown, side: string, path: string): void {
  validateRange(start, `${side}Start`, path);
  validateRange(count, `${side}Count`, path);
  const startValue = start as number;
  const countValue = count as number;
  if (countValue > 0 && startValue === 0) {
    throwInvalid(`${side}Start 不能从 0 开始非空范围`, path);
  }
  if (countValue > 0 && startValue > Number.MAX_SAFE_INTEGER - countValue + 1) {
    throwInvalid(`${side} hunk 范围超出安全整数`, path);
  }
}

/**
 * 按行类型推进并校验结构化 hunk 的新旧行号游标。
 *
 * @param hunk 待校验的 hunk。
 * @param path 关联文件路径。
 * @throws DiffInputError 行号方向、连续性或计数不一致时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateHunkCursors(hunk: Record<string, unknown>, path: string): void {
  const cursor: HunkCursor = { oldLine: hunk.oldStart as number, newLine: hunk.newStart as number };
  const lines = hunk.lines as unknown[];
  lines.forEach((line) => validateStructuredLine(line as DiffLine, cursor, path));
  const oldEnd = hunk.oldStart as number + (hunk.oldCount as number);
  const newEnd = hunk.newStart as number + (hunk.newCount as number);
  if (cursor.oldLine !== oldEnd || cursor.newLine !== newEnd) {
    throwInvalid(`文件 ${path} 的 hunk 行数与范围不一致`, path);
  }
}

/**
 * 校验一行结构化差异并推进对应的新旧游标。
 *
 * @param line 结构化差异行。
 * @param cursor 当前 hunk 游标。
 * @param path 关联文件路径。
 * @throws DiffInputError 行号方向或连续性错误时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateStructuredLine(line: DiffLine, cursor: HunkCursor, path: string): void {
  if (line.type === 'context') {
    validateContextLine(line, cursor, path);
    return;
  }
  if (line.type === 'deleted') {
    validateDeletedLine(line, cursor, path);
    return;
  }
  validateAddedLine(line, cursor, path);
}

/**
 * 校验上下文行的双侧行号并推进两个游标。
 *
 * @param line 上下文差异行。
 * @param cursor 当前 hunk 游标。
 * @param path 关联文件路径。
 * @throws DiffInputError 行号不连续时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateContextLine(line: DiffLine, cursor: HunkCursor, path: string): void {
  validateLineCursor(line.oldLineNumber, cursor.oldLine, 'oldLineNumber', path);
  validateLineCursor(line.newLineNumber, cursor.newLine, 'newLineNumber', path);
  cursor.oldLine += 1;
  cursor.newLine += 1;
}

/**
 * 校验删除行的旧侧行号并推进旧游标。
 *
 * @param line 删除差异行。
 * @param cursor 当前 hunk 游标。
 * @param path 关联文件路径。
 * @throws DiffInputError 删除行携带新侧行号或不连续时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateDeletedLine(line: DiffLine, cursor: HunkCursor, path: string): void {
  if (line.newLineNumber !== undefined) {
    throwInvalid('deleted 行不能包含 newLineNumber', path);
  }
  validateLineCursor(line.oldLineNumber, cursor.oldLine, 'oldLineNumber', path);
  cursor.oldLine += 1;
}

/**
 * 校验新增行的新侧行号并推进新游标。
 *
 * @param line 新增差异行。
 * @param cursor 当前 hunk 游标。
 * @param path 关联文件路径。
 * @throws DiffInputError 新增行携带旧侧行号或不连续时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateAddedLine(line: DiffLine, cursor: HunkCursor, path: string): void {
  if (line.oldLineNumber !== undefined) {
    throwInvalid('added 行不能包含 oldLineNumber', path);
  }
  validateLineCursor(line.newLineNumber, cursor.newLine, 'newLineNumber', path);
  cursor.newLine += 1;
}

/**
 * 校验可选行号是否与当前 hunk 游标一致。
 *
 * @param value 实际行号。
 * @param expected 当前游标行号。
 * @param label 行号字段名称。
 * @param path 关联文件路径。
 * @throws DiffInputError 行号存在但不连续时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateLineCursor(value: number | undefined, expected: number, label: string, path: string): void {
  if (value !== undefined && value !== expected) {
    throwInvalid(`${label} 与 hunk 行号不连续`, path);
  }
}

/**
 * 校验单行差异的字段和可选行号。
 *
 * @param value 待校验的行。
 * @param path 所属文件路径。
 * @param index 行在 hunk 中的索引。
 * @throws DiffInputError 行结构无效时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateDiffLine(value: unknown, path: string, index: number): asserts value is DiffLine {
  if (!isRecord(value) || !LINE_TYPES.has(String(value.type)) || typeof value.content !== 'string') {
    throwInvalid(`文件 ${path} 的第 ${index + 1} 行无效`, path);
  }
  validateOptionalLineNumber(value.oldLineNumber, path);
  validateOptionalLineNumber(value.newLineNumber, path);
}

/**
 * 校验文件状态字面量。
 *
 * @param value 待校验的状态。
 * @throws DiffInputError 状态不受支持时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateStatus(value: unknown): void {
  if (!FILE_STATUSES.has(String(value))) {
    throwInvalid('文件 status 不受支持');
  }
}

/**
 * 校验必填路径。
 *
 * @param value 待校验的路径。
 * @param label 错误信息中的字段名称。
 * @throws DiffInputError 路径为空或类型错误时抛出。
 * @author lvdaxianer@yeah.net
 */
function validatePath(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || value.length === 0) {
    throwInvalid(`${label}不能为空`);
  }
}

/**
 * 校验可选路径字段。
 *
 * @param value 待校验的路径。
 * @param label 字段名称。
 * @throws DiffInputError 可选路径存在但无效时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateOptionalPath(value: unknown, label: string): void {
  if (value !== undefined) {
    validatePath(value, label);
  }
}

/**
 * 校验可选文本字段。
 *
 * @param value 待校验的文本。
 * @param label 字段名称。
 * @param path 关联路径。
 * @throws DiffInputError 文本类型错误时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateOptionalText(value: unknown, label: string, path: string): void {
  if (value !== undefined && typeof value !== 'string') {
    throwInvalid(`${label}必须是字符串`, path);
  }
}

/**
 * 校验非负整数范围字段。
 *
 * @param value 待校验的数值。
 * @param label 字段名称。
 * @param path 关联路径。
 * @throws DiffInputError 数值不是非负整数时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateRange(value: unknown, label: string, path: string): void {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throwInvalid(`${label}必须是非负整数`, path);
  }
}

/**
 * 校验可选的一基行号。
 *
 * @param value 待校验的行号。
 * @param path 关联路径。
 * @throws DiffInputError 行号类型或范围错误时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateOptionalLineNumber(value: unknown, path: string): void {
  if (value !== undefined && (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1)) {
    throwInvalid('行号必须是一基正整数', path);
  }
}

/**
 * 构造结构化输入错误并立即抛出。
 *
 * @param message 面向调用方的描述。
 * @param path 关联路径。
 * @throws DiffInputError 始终抛出输入错误。
 * @author lvdaxianer@yeah.net
 */
function throwInvalid(message: string, path?: string): never {
  throw new DiffInputError({ code: 'invalid-input', message, path });
}
