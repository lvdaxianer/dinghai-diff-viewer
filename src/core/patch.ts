import { DiffInputError } from './errors';
import { freezeDiffDocument } from './immutable';
import type { DiffDocument, DiffFile, DiffHunk, DiffLine, FileStatus } from './index';

const HUNK_PATTERN = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: ?(.*))?$/;
const GIT_PATH_PATTERN = /^(?:"((?:\\.|[^"])*)"|(a\/\S+))\s+(?:"((?:\\.|[^"])*)"|(b\/\S+))$/;
const NO_NEWLINE_MARKER = '\\ No newline at end of file';
const DEV_NULL = '/dev/null';
const FIRST_COUNT = 1;
const ZERO_COUNT = 0;
const PATCH_METADATA_PREFIXES = [
  'index ',
  'old mode ',
  'new mode ',
  'new file mode ',
  'deleted file mode ',
  'similarity index ',
  'dissimilarity index ',
  'copy from ',
  'copy to ',
  'rename from ',
  'rename to ',
];

interface HunkBuilder {
  oldStart: number;
  oldCount: number;
  newStart: number;
  newCount: number;
  header?: string;
  oldLineNumber: number;
  newLineNumber: number;
  lines: DiffLine[];
}

interface PatchBuilder {
  gitOldPath?: string;
  gitNewPath?: string;
  oldPath?: string;
  newPath?: string;
  oldHeaderSeen: boolean;
  newHeaderSeen: boolean;
  renameFrom?: string;
  renameTo?: string;
  oldModeSeen: boolean;
  newModeSeen: boolean;
  statusHint?: FileStatus;
  hunks: DiffHunk[];
  activeHunk?: HunkBuilder;
}

/**
 * 解析标准 Git unified patch 并返回冻结文档。
 *
 * @param patch unified patch 文本。
 * @returns 按 patch 顺序排列的规范文档。
 * @author lvdaxianer@yeah.net
 */
export function parseUnifiedPatch(patch: string): DiffDocument {
  if (patch.length === ZERO_COUNT) {
    return freezeDiffDocument({ files: [] });
  }
  const rawLines = patch.split('\n');
  if (rawLines[rawLines.length - FIRST_COUNT] === '') {
    rawLines.pop();
  }
  const lines = rawLines.map(removeCarriageReturn);
  const files: DiffFile[] = [];
  let current: PatchBuilder | undefined;
  lines.forEach((line, index) => {
    current = consumePatchLine(line, index + FIRST_COUNT, current, files);
  });
  if (current !== undefined) {
    files.push(finalizePatchFile(current, lines.length));
  }
  return freezeDiffDocument({ files });
}

/**
 * 去除 CRLF 输入中的行尾回车。
 *
 * @param line 原始补丁行。
 * @returns 统一换行后的补丁行。
 * @author lvdaxianer@yeah.net
 */
function removeCarriageReturn(line: string): string {
  return line.endsWith('\r') ? line.slice(ZERO_COUNT, -FIRST_COUNT) : line;
}

/**
 * 消费一行 patch 并维护当前文件状态。
 *
 * @param line 当前补丁行。
 * @param lineNumber 当前补丁行号。
 * @param current 当前文件构建器。
 * @param files 已完成的文件列表。
 * @returns 消费后仍处于活动状态的文件构建器。
 * @author lvdaxianer@yeah.net
 */
function consumePatchLine(line: string, lineNumber: number, current: PatchBuilder | undefined, files: DiffFile[]): PatchBuilder | undefined {
  if (current?.activeHunk !== undefined) {
    return consumeActiveHunkLine(line, lineNumber, current, files);
  }
  if (line.startsWith('diff --git ')) {
    return startGitFile(line, lineNumber, current, files);
  }
  if (line.startsWith('--- ')) {
    return consumeOldHeader(line, lineNumber, current, files);
  }
  if (line.startsWith('+++ ')) {
    return consumeNewHeader(line, lineNumber, ensureFile(current, lineNumber));
  }
  if (line.startsWith('@@ ')) {
    return consumeHunkHeader(line, lineNumber, ensureFile(current, lineNumber));
  }
  return consumeMetadataOrLine(line, lineNumber, current);
}

/**
 * 优先按活动 hunk 消费差异行，避免内容前缀碰撞文件头语法。
 *
 * @param line 当前 patch 行。
 * @param lineNumber 当前 patch 行号。
 * @param current 当前文件构建器。
 * @param files 已完成的文件列表。
 * @returns 消费后仍处于活动状态的文件构建器。
 * @throws DiffInputError hunk 中出现未知内容时抛出。
 * @author lvdaxianer@yeah.net
 */
function consumeActiveHunkLine(line: string, lineNumber: number, current: PatchBuilder, files: DiffFile[]): PatchBuilder | undefined {
  if (line === NO_NEWLINE_MARKER) {
    return current;
  }
  if (isHunkLine(line)) {
    consumeHunkLine(current.activeHunk as HunkBuilder, line, lineNumber, current);
    return current;
  }
  if (line.startsWith('@@ ')) {
    return consumeHunkHeader(line, lineNumber, current);
  }
  if (line.startsWith('diff --git ')) {
    return startGitFile(line, lineNumber, current, files);
  }
  throwPatch('活动 hunk 中出现无法识别的内容', lineNumber, resolveBuilderPath(current));
}

/**
 * 开始一个 Git 文件头并关闭前一个文件。
 *
 * @param line Git 文件头。
 * @param lineNumber 文件头行号。
 * @param current 前一个文件构建器。
 * @param files 已完成的文件列表。
 * @returns 新文件构建器。
 * @author lvdaxianer@yeah.net
 */
function startGitFile(line: string, lineNumber: number, current: PatchBuilder | undefined, files: DiffFile[]): PatchBuilder {
  if (current !== undefined) {
    files.push(finalizePatchFile(current, lineNumber - FIRST_COUNT));
  }
  const paths = parseGitPaths(line, lineNumber);
  return {
    gitOldPath: paths[0],
    gitNewPath: paths[1],
    oldHeaderSeen: false,
    newHeaderSeen: false,
    oldModeSeen: false,
    newModeSeen: false,
    hunks: [],
  };
}

/**
 * 消费旧文件路径头，支持无 Git 前置头的单文件 patch。
 *
 * @param line 旧文件路径行。
 * @param lineNumber 当前行号。
 * @param current 当前文件构建器。
 * @param files 已完成的文件列表。
 * @returns 当前文件构建器。
 * @author lvdaxianer@yeah.net
 */
function consumeOldHeader(line: string, lineNumber: number, current: PatchBuilder | undefined, files: DiffFile[]): PatchBuilder {
  let builder = current;
  if (builder !== undefined && builder.oldHeaderSeen) {
    files.push(finalizePatchFile(builder, lineNumber - FIRST_COUNT));
    builder = undefined;
  }
  const active = builder ?? createPlainFile();
  active.oldPath = parsePatchPath(line.slice('--- '.length));
  if (active.oldPath.length === ZERO_COUNT) {
    throwPatch('--- 文件头缺少路径', lineNumber, resolveBuilderPath(active));
  }
  active.oldHeaderSeen = true;
  return active;
}

/**
 * 消费新文件路径头。
 *
 * @param line 新文件路径行。
 * @param current 当前文件构建器。
 * @returns 当前文件构建器。
 * @author lvdaxianer@yeah.net
 */
function consumeNewHeader(line: string, lineNumber: number, current: PatchBuilder): PatchBuilder {
  current.newPath = parsePatchPath(line.slice('+++ '.length));
  if (current.newPath.length === ZERO_COUNT) {
    throwPatch('+++ 文件头缺少路径', lineNumber, resolveBuilderPath(current));
  }
  current.newHeaderSeen = true;
  return current;
}

/**
 * 消费 hunk 头并关闭上一个 hunk。
 *
 * @param line hunk 头。
 * @param lineNumber 当前行号。
 * @param current 当前文件构建器。
 * @returns 当前文件构建器。
 * @author lvdaxianer@yeah.net
 */
function consumeHunkHeader(line: string, lineNumber: number, current: PatchBuilder): PatchBuilder {
  closeActiveHunk(current, lineNumber - FIRST_COUNT);
  current.activeHunk = parseHunkHeader(line, lineNumber, current);
  return current;
}

/**
 * 消费文件元数据或活动 hunk 中的一行。
 *
 * @param line 当前补丁行。
 * @param lineNumber 当前行号。
 * @param current 当前文件构建器。
 * @returns 消费后的文件构建器。
 * @author lvdaxianer@yeah.net
 */
function consumeMetadataOrLine(line: string, lineNumber: number, current: PatchBuilder | undefined): PatchBuilder | undefined {
  if (current === undefined) {
    return consumeBeforeFile(line, lineNumber);
  }
  // 文件元数据可能位于 hunk 前后，先消费元数据再处理行内容。
  if (consumeFileMetadata(line, current, lineNumber)) {
    return current;
  }
  // hunk 之前允许标准 Git 元数据，未知内容必须显式失败。
  if (isKnownMetadata(line)) {
    return current;
  }
  if (line.trim().length > ZERO_COUNT) {
    throwPatch('无法识别的 patch 文件元数据', lineNumber, resolveBuilderPath(current));
  }
  return current;
}

/**
 * 在文件上下文建立前只允许空行，防止孤立文本被当成 patch。
 *
 * @param line 当前 patch 行。
 * @param lineNumber 当前 patch 行号。
 * @returns 空行对应的空状态。
 * @throws DiffInputError 文件头缺失时抛出。
 * @author lvdaxianer@yeah.net
 */
function consumeBeforeFile(line: string, lineNumber: number): undefined {
  if (line.trim().length === ZERO_COUNT) {
    return undefined;
  }
  throwPatch('补丁缺少 diff --git 或 --- 文件头', lineNumber);
}

/**
 * 消费新增、删除和重命名元数据。
 *
 * @param line 当前补丁行。
 * @param current 当前文件构建器。
 * @returns 是否已消费为文件元数据。
 * @author lvdaxianer@yeah.net
 */
function consumeFileMetadata(line: string, current: PatchBuilder, lineNumber: number): boolean {
  if (line.startsWith('old mode ')) {
    current.oldModeSeen = true;
    return true;
  }
  if (line.startsWith('new mode ')) {
    current.newModeSeen = true;
    return true;
  }
  if (line.startsWith('new file mode ')) {
    return consumeStatusMetadata(current, 'added', lineNumber);
  }
  if (line.startsWith('deleted file mode ')) {
    return consumeStatusMetadata(current, 'deleted', lineNumber);
  }
  if (line.startsWith('rename from ')) {
    return consumeRenameFrom(line, current, lineNumber);
  }
  if (line.startsWith('rename to ')) {
    return consumeRenameTo(line, current, lineNumber);
  }
  return false;
}

/**
 * 消费新增或删除状态元数据。
 *
 * @param current 当前文件构建器。
 * @param status 显式文件状态。
 * @param lineNumber 声明所在行号。
 * @returns 始终表示当前行已消费。
 * @throws DiffInputError 显式状态互相冲突时抛出。
 * @author lvdaxianer@yeah.net
 */
function consumeStatusMetadata(current: PatchBuilder, status: FileStatus, lineNumber: number): true {
  setStatusHint(current, status, lineNumber);
  return true;
}

/**
 * 消费 rename from 元数据并记录旧路径。
 *
 * @param line 当前 rename 行。
 * @param current 当前文件构建器。
 * @param lineNumber 声明所在行号。
 * @returns 始终表示当前行已消费。
 * @author lvdaxianer@yeah.net
 */
function consumeRenameFrom(line: string, current: PatchBuilder, lineNumber: number): true {
  current.renameFrom = parseRenamePath(line.slice('rename from '.length));
  setStatusHint(current, 'renamed', lineNumber);
  return true;
}

/**
 * 消费 rename to 元数据并记录新路径。
 *
 * @param line 当前 rename 行。
 * @param current 当前文件构建器。
 * @param lineNumber 声明所在行号。
 * @returns 始终表示当前行已消费。
 * @author lvdaxianer@yeah.net
 */
function consumeRenameTo(line: string, current: PatchBuilder, lineNumber: number): true {
  current.renameTo = parseRenamePath(line.slice('rename to '.length));
  setStatusHint(current, 'renamed', lineNumber);
  return true;
}

/**
 * 记录显式状态并拒绝同一 patch 内互相冲突的状态声明。
 *
 * @param current 当前文件构建器。
 * @param status 新声明的状态。
 * @param lineNumber 声明所在行号。
 * @throws DiffInputError 显式状态互相冲突时抛出。
 * @author lvdaxianer@yeah.net
 */
function setStatusHint(current: PatchBuilder, status: FileStatus, lineNumber: number): void {
  if (current.statusHint !== undefined && current.statusHint !== status) {
    throwPatch('patch 显式状态元数据互相冲突', lineNumber, resolveBuilderPath(current));
  }
  current.statusHint = status;
}

/**
 * 确保普通 patch 行已经进入文件上下文。
 *
 * @param current 当前文件构建器。
 * @param lineNumber 当前行号。
 * @returns 已存在的文件构建器。
 * @throws DiffInputError 文件上下文缺失时抛出。
 * @author lvdaxianer@yeah.net
 */
function ensureFile(current: PatchBuilder | undefined, lineNumber: number): PatchBuilder {
  if (current === undefined) {
    throwPatch('补丁行缺少文件头', lineNumber);
  }
  return current;
}

/**
 * 解析 Git 文件头中的旧、新路径。
 *
 * @param line Git 文件头。
 * @param lineNumber 文件头行号。
 * @returns 旧路径和新路径。
 * @throws DiffInputError 文件头路径缺失时抛出。
 * @author lvdaxianer@yeah.net
 */
function parseGitPaths(line: string, lineNumber: number): [string, string] {
  const value = line.slice('diff --git '.length);
  const match = value.match(GIT_PATH_PATTERN);
  if (match === null) {
    throwPatch('diff --git 文件头缺少成对路径', lineNumber);
  }
  const oldPath = match[1] ?? match[2] ?? '';
  const newPath = match[3] ?? match[4] ?? '';
  return [decodeGitPath(oldPath).replace(/^a\//, ''), decodeGitPath(newPath).replace(/^b\//, '')];
}

/**
 * 解析 unified patch 路径并去除 Git 前缀或时间戳。
 *
 * @param value 路径字段原文。
 * @returns 规范化路径。
 * @author lvdaxianer@yeah.net
 */
function parsePatchPath(value: string): string {
  const trimmed = value.trim();
  const quoted = trimmed.match(/^"((?:\\.|[^"])*)"/);
  const token = quoted === null ? trimmed.split(/[\t ]/, FIRST_COUNT)[ZERO_COUNT] : quoted[1];
  const unquoted = decodeGitPath(token);
  if (unquoted === DEV_NULL) {
    return DEV_NULL;
  }
  if (unquoted.startsWith('a/') || unquoted.startsWith('b/')) {
    return unquoted.slice('a/'.length);
  }
  return unquoted;
}

/**
 * 解析 rename header 的完整路径，保留未加引号的空格。
 *
 * @param value rename header 路径原文。
 * @returns 规范化的重命名路径。
 * @author lvdaxianer@yeah.net
 */
function parseRenamePath(value: string): string {
  const trimmed = value.trim();
  const quoted = trimmed.match(/^"((?:\\.|[^"])*)"$/);
  const path = quoted === null ? trimmed : quoted[1];
  return decodeGitPath(path);
}

/**
 * 判断文件头中的一行是否属于已知 Git 元数据。
 *
 * @param line 当前补丁行。
 * @returns 是否为可忽略的标准元数据。
 * @author lvdaxianer@yeah.net
 */
function isKnownMetadata(line: string): boolean {
  return PATCH_METADATA_PREFIXES.some((prefix) => line.startsWith(prefix));
}

/**
 * 解码 Git quoted path 中的基础转义字符。
 *
 * @param value quoted path 内容。
 * @returns 可展示的路径文本。
 * @author lvdaxianer@yeah.net
 */
function decodeGitPath(value: string): string {
  return value.replace(/\\(["\\])/g, '$1');
}

/**
 * 创建无 Git 文件头的 patch 构建器。
 *
 * @param lineNumber 文件起始行号。
 * @returns 空的文件构建器。
 * @author lvdaxianer@yeah.net
 */
function createPlainFile(): PatchBuilder {
  return { oldHeaderSeen: false, newHeaderSeen: false, oldModeSeen: false, newModeSeen: false, hunks: [] };
}

/**
 * 解析 hunk 范围和可选标题。
 *
 * @param line hunk 头。
 * @param lineNumber hunk 行号。
 * @param current 当前文件。
 * @returns 可追加行的 hunk 构建器。
 * @throws DiffInputError hunk 语法无效时抛出。
 * @author lvdaxianer@yeah.net
 */
function parseHunkHeader(line: string, lineNumber: number, current: PatchBuilder): HunkBuilder {
  const match = line.match(HUNK_PATTERN);
  if (match === null) {
    throwPatch('hunk 头格式无效', lineNumber, resolveBuilderPath(current));
  }
  const oldStart = Number(match[1]);
  const oldCount = match[2] === undefined ? FIRST_COUNT : Number(match[2]);
  const newStart = Number(match[3]);
  const newCount = match[4] === undefined ? FIRST_COUNT : Number(match[4]);
  validatePatchRange(oldStart, oldCount, 'old', lineNumber, current);
  validatePatchRange(newStart, newCount, 'new', lineNumber, current);
  const header = match[5] === undefined || match[5].length === ZERO_COUNT ? undefined : match[5];
  return { oldStart, oldCount, newStart, newCount, header, oldLineNumber: oldStart, newLineNumber: newStart, lines: [] };
}

/**
 * 消费 hunk 行并维护新旧行号。
 *
 * @param hunk 活动 hunk。
 * @param line 补丁行。
 * @param lineNumber 补丁行号。
 * @param current 当前文件构建器。
 * @throws DiffInputError hunk 行前缀或数量无效时抛出。
 * @author lvdaxianer@yeah.net
 */
function consumeHunkLine(hunk: HunkBuilder, line: string, lineNumber: number, current: PatchBuilder): void {
  if (line === NO_NEWLINE_MARKER) {
    return;
  }
  if (!isHunkLine(line)) {
    throwPatch('hunk 行缺少合法前缀', lineNumber, resolveBuilderPath(current));
  }
  const type = line[ZERO_COUNT] === ' ' ? 'context' : line[ZERO_COUNT] === '+' ? 'added' : 'deleted';
  const content = line.slice(FIRST_COUNT);
  appendPatchLine(hunk, type, content, lineNumber, current);
}

/**
 * 判断一行是否是带合法前缀的 unified diff 行。
 *
 * @param line 当前 patch 行。
 * @returns 是否可以按 hunk 内容消费。
 * @author lvdaxianer@yeah.net
 */
function isHunkLine(line: string): boolean {
  return line.length > ZERO_COUNT && [' ', '+', '-'].includes(line[ZERO_COUNT]);
}

/**
 * 校验 patch hunk 的起始行号、数量和安全整数边界。
 *
 * @param start hunk 起始行号。
 * @param count hunk 覆盖行数。
 * @param side 新旧范围方向。
 * @param lineNumber hunk 头行号。
 * @param current 当前文件构建器。
 * @throws DiffInputError 范围不合法时抛出。
 * @author lvdaxianer@yeah.net
 */
function validatePatchRange(start: number, count: number, side: string, lineNumber: number, current: PatchBuilder): void {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(count) || start < ZERO_COUNT || count < ZERO_COUNT) {
    throwPatch(`${side} hunk 范围必须是安全的非负整数`, lineNumber, resolveBuilderPath(current));
  }
  if (count > ZERO_COUNT && start === ZERO_COUNT) {
    throwPatch(`${side} hunk 非空范围不能从 0 开始`, lineNumber, resolveBuilderPath(current));
  }
  if (count > ZERO_COUNT && start > Number.MAX_SAFE_INTEGER - count + FIRST_COUNT) {
    throwPatch(`${side} hunk 范围超出安全整数`, lineNumber, resolveBuilderPath(current));
  }
}

/**
 * 追加 hunk 行并检查声明范围。
 *
 * @param hunk 活动 hunk。
 * @param type 行类型。
 * @param content 行文本。
 * @param lineNumber 补丁行号。
 * @param current 当前文件构建器。
 * @throws DiffInputError 行数超出 hunk 声明时抛出。
 * @author lvdaxianer@yeah.net
 */
function appendPatchLine(hunk: HunkBuilder, type: DiffLine['type'], content: string, lineNumber: number, current: PatchBuilder): void {
  const oldUsed = hunk.lines.filter((line) => line.type !== 'added').length;
  const newUsed = hunk.lines.filter((line) => line.type !== 'deleted').length;
  if (type !== 'added' && oldUsed >= hunk.oldCount || type !== 'deleted' && newUsed >= hunk.newCount) {
    throwPatch('hunk 行数超出声明范围', lineNumber, resolveBuilderPath(current));
  }
  const diffLine = createPatchLine(type, content, hunk);
  hunk.lines.push(diffLine);
  advanceHunk(hunk, type);
}

/**
 * 创建带有当前行号的 patch 行。
 *
 * @param type 行类型。
 * @param content 行文本。
 * @param hunk 当前 hunk 游标。
 * @returns 规范差异行。
 * @author lvdaxianer@yeah.net
 */
function createPatchLine(type: DiffLine['type'], content: string, hunk: HunkBuilder): DiffLine {
  if (type === 'context') {
    return { type, content, oldLineNumber: hunk.oldLineNumber, newLineNumber: hunk.newLineNumber };
  }
  if (type === 'added') {
    return { type, content, newLineNumber: hunk.newLineNumber };
  }
  return { type, content, oldLineNumber: hunk.oldLineNumber };
}

/**
 * 推进 hunk 的新旧行号游标。
 *
 * @param hunk 当前 hunk。
 * @param type 已追加的行类型。
 * @author lvdaxianer@yeah.net
 */
function advanceHunk(hunk: HunkBuilder, type: DiffLine['type']): void {
  if (type !== 'added') {
    hunk.oldLineNumber += FIRST_COUNT;
  }
  if (type !== 'deleted') {
    hunk.newLineNumber += FIRST_COUNT;
  }
}

/**
 * 关闭当前 hunk 并校验实际行数。
 *
 * @param current 当前文件构建器。
 * @param lineNumber 校验失败时使用的行号。
 * @throws DiffInputError hunk 行数不匹配时抛出。
 * @author lvdaxianer@yeah.net
 */
function closeActiveHunk(current: PatchBuilder, lineNumber: number): void {
  const hunk = current.activeHunk;
  if (hunk === undefined) {
    return;
  }
  const oldUsed = hunk.lines.filter((line) => line.type !== 'added').length;
  const newUsed = hunk.lines.filter((line) => line.type !== 'deleted').length;
  if (oldUsed !== hunk.oldCount || newUsed !== hunk.newCount) {
    throwPatch('hunk 实际行数与声明不一致', lineNumber, resolveBuilderPath(current));
  }
  current.hunks.push({ oldStart: hunk.oldStart, oldCount: hunk.oldCount, newStart: hunk.newStart, newCount: hunk.newCount, ...(hunk.header === undefined ? {} : { header: hunk.header }), lines: hunk.lines });
  current.activeHunk = undefined;
}

/**
 * 完成一个文件并推导路径和状态。
 *
 * @param current 文件构建器。
 * @param lineNumber 文件结尾行号。
 * @returns 规范差异文件。
 * @throws DiffInputError 文件头或路径不完整时抛出。
 * @author lvdaxianer@yeah.net
 */
function finalizePatchFile(current: PatchBuilder, lineNumber: number): DiffFile {
  closeActiveHunk(current, lineNumber);
  validatePatchPaths(current, lineNumber);
  if (current.hunks.length === ZERO_COUNT && !hasCompleteMetadata(current)) {
    throwPatch('patch 缺少 hunk 或完整文件状态元数据', lineNumber, resolveBuilderPath(current));
  }
  const oldPath = resolveOldPath(current);
  const newPath = resolveNewPath(current);
  const status = resolveStatus(current, oldPath, newPath, lineNumber);
  const path = newPath ?? oldPath;
  if (path === undefined) {
    throwPatch('文件缺少有效路径', lineNumber);
  }
  const file: DiffFile = { path, status, hunks: current.hunks };
  return addPatchPaths(file, status, oldPath, newPath);
}

/**
 * 校验文件头是否成对且至少有一条路径。
 *
 * @param current 文件构建器。
 * @param lineNumber 校验失败时使用的行号。
 * @throws DiffInputError 文件路径头不完整时抛出。
 * @author lvdaxianer@yeah.net
 */
function validatePatchPaths(current: PatchBuilder, lineNumber: number): void {
  if ((current.renameFrom === undefined) !== (current.renameTo === undefined)) {
    throwPatch('rename from 和 rename to 必须成对出现', lineNumber, resolveBuilderPath(current));
  }
  if (current.oldHeaderSeen !== current.newHeaderSeen) {
    throwPatch('--- 和 +++ 文件头必须成对出现', lineNumber, resolveBuilderPath(current));
  }
  if (resolveOldPath(current) === undefined && resolveNewPath(current) === undefined) {
    throwPatch('文件缺少有效路径', lineNumber);
  }
  validateGitPathConsistency(current, lineNumber);
}

/**
 * 校验 Git 文件头、统一文件头和 rename 元数据的路径一致性。
 *
 * @param current 当前文件构建器。
 * @param lineNumber 校验失败时使用的行号。
 * @throws DiffInputError 路径来源互相冲突时抛出。
 * @author lvdaxianer@yeah.net
 */
function validateGitPathConsistency(current: PatchBuilder, lineNumber: number): void {
  if (current.renameFrom !== undefined && current.gitOldPath !== undefined && current.renameFrom !== current.gitOldPath) {
    throwPatch('rename from 与 diff --git 旧路径冲突', lineNumber, resolveBuilderPath(current));
  }
  if (current.renameTo !== undefined && current.gitNewPath !== undefined && current.renameTo !== current.gitNewPath) {
    throwPatch('rename to 与 diff --git 新路径冲突', lineNumber, resolveBuilderPath(current));
  }
  if (current.statusHint === 'added' && current.gitOldPath !== undefined && current.gitNewPath !== undefined && current.gitOldPath !== current.gitNewPath) {
    throwPatch('added patch 的 Git 新旧路径必须一致', lineNumber, resolveBuilderPath(current));
  }
  if (current.statusHint === 'deleted' && current.gitOldPath !== undefined && current.gitNewPath !== undefined && current.gitOldPath !== current.gitNewPath) {
    throwPatch('deleted patch 的 Git 新旧路径必须一致', lineNumber, resolveBuilderPath(current));
  }
  if (current.gitOldPath !== undefined && current.oldHeaderSeen && current.oldPath !== DEV_NULL && current.oldPath !== current.gitOldPath) {
    throwPatch('--- 文件头与 diff --git 旧路径冲突', lineNumber, resolveBuilderPath(current));
  }
  if (current.gitNewPath !== undefined && current.newHeaderSeen && current.newPath !== DEV_NULL && current.newPath !== current.gitNewPath) {
    throwPatch('+++ 文件头与 diff --git 新路径冲突', lineNumber, resolveBuilderPath(current));
  }
}

/**
 * 解析旧文件真实路径，过滤 /dev/null。
 *
 * @param current 文件构建器。
 * @returns 旧文件路径或缺省值。
 * @author lvdaxianer@yeah.net
 */
function resolveOldPath(current: PatchBuilder): string | undefined {
  const path = current.oldHeaderSeen
    ? current.oldPath
    : current.statusHint === 'added' ? undefined : current.renameFrom ?? current.gitOldPath;
  return path === DEV_NULL ? undefined : path;
}

/**
 * 解析新文件真实路径，过滤 /dev/null。
 *
 * @param current 文件构建器。
 * @returns 新文件路径或缺省值。
 * @author lvdaxianer@yeah.net
 */
function resolveNewPath(current: PatchBuilder): string | undefined {
  const path = current.newHeaderSeen
    ? current.newPath
    : current.statusHint === 'deleted' ? undefined : current.renameTo ?? current.gitNewPath;
  return path === DEV_NULL ? undefined : path;
}

/**
 * 根据头部元数据推导文件状态。
 *
 * @param current 文件构建器。
 * @param oldPath 旧文件路径。
 * @param newPath 新文件路径。
 * @returns 规范文件状态。
 * @author lvdaxianer@yeah.net
 */
function resolveStatus(current: PatchBuilder, oldPath: string | undefined, newPath: string | undefined, lineNumber: number): FileStatus {
  const inferred = oldPath === undefined ? 'added' : newPath === undefined ? 'deleted' : oldPath === newPath ? 'modified' : 'renamed';
  if (inferred === 'renamed' && (current.renameFrom === undefined || current.renameTo === undefined)) {
    throwPatch('renamed patch 必须包含成对的 rename from/rename to', lineNumber, resolveBuilderPath(current));
  }
  if (current.statusHint !== undefined && current.statusHint !== inferred) {
    throwPatch('显式状态与路径元数据冲突', lineNumber, resolveBuilderPath(current));
  }
  return current.statusHint ?? inferred;
}

/**
 * 判断无 hunk 文件是否拥有足够明确的元数据表达变化。
 *
 * @param current 当前文件构建器。
 * @returns 是否可以安全表示 metadata-only 文件。
 * @author lvdaxianer@yeah.net
 */
function hasCompleteMetadata(current: PatchBuilder): boolean {
  const hasRename = current.renameFrom !== undefined && current.renameTo !== undefined;
  const hasModeChange = current.oldModeSeen && current.newModeSeen;
  const hasEmptyFileStatus = current.statusHint === 'added' || current.statusHint === 'deleted';
  return hasRename || hasModeChange || hasEmptyFileStatus;
}

/**
 * 将路径元数据补充到新增、删除和重命名文件。
 *
 * @param file 已生成的差异文件。
 * @param status 文件状态。
 * @param oldPath 旧文件路径。
 * @param newPath 新文件路径。
 * @returns 补充路径字段后的文件。
 * @author lvdaxianer@yeah.net
 */
function addPatchPaths(file: DiffFile, status: FileStatus, oldPath: string | undefined, newPath: string | undefined): DiffFile {
  if (status === 'renamed') {
    return { ...file, oldPath, newPath };
  }
  if (status === 'added') {
    return { ...file, newPath: newPath ?? file.path };
  }
  if (status === 'deleted') {
    return { ...file, oldPath: oldPath ?? file.path };
  }
  return file;
}

/**
 * 获取构建器当前可用于错误定位的路径。
 *
 * @param current 文件构建器。
 * @returns 尽可能具体的路径。
 * @author lvdaxianer@yeah.net
 */
function resolveBuilderPath(current: PatchBuilder): string | undefined {
  return current.renameTo ?? current.newPath ?? current.gitNewPath ?? current.renameFrom ?? current.oldPath ?? current.gitOldPath;
}

/**
 * 构造并抛出 unified patch 错误。
 *
 * @param message 面向调用方的描述。
 * @param line 发生错误的补丁行号。
 * @param path 关联路径。
 * @throws DiffInputError 始终抛出 typed patch error。
 * @author lvdaxianer@yeah.net
 */
function throwPatch(message: string, line: number, path?: string): never {
  throw new DiffInputError({ code: 'invalid-patch', message, line, path });
}
