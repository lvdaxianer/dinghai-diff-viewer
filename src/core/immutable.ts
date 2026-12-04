import type { DiffDocument, DiffFile, DiffHunk, DiffLine } from './index';

/**
 * 复制并冻结规范文档，防止调用方就地修改标准化结果。
 *
 * @param document 待复制的差异文档。
 * @returns 深度冻结后的独立文档。
 * @author lvdaxianer@yeah.net
 */
export function freezeDiffDocument(document: DiffDocument): DiffDocument {
  const files = document.files.map(cloneDiffFile);
  return Object.freeze({ files: Object.freeze(files) });
}

/**
 * 复制并冻结一个差异文件。
 *
 * @param file 待复制的差异文件。
 * @returns 独立的冻结文件。
 * @author lvdaxianer@yeah.net
 */
function cloneDiffFile(file: DiffFile): DiffFile {
  const hunks = file.hunks.map(cloneDiffHunk);
  const copy: DiffFile = { ...file, hunks: Object.freeze(hunks) };
  return Object.freeze(copy);
}

/**
 * 复制并冻结一个 hunk。
 *
 * @param hunk 待复制的 hunk。
 * @returns 独立的冻结 hunk。
 * @author lvdaxianer@yeah.net
 */
function cloneDiffHunk(hunk: DiffHunk): DiffHunk {
  const lines = hunk.lines.map(cloneDiffLine);
  const copy: DiffHunk = { ...hunk, lines: Object.freeze(lines) };
  return Object.freeze(copy);
}

/**
 * 复制并冻结一行差异。
 *
 * @param line 待复制的差异行。
 * @returns 独立的冻结行。
 * @author lvdaxianer@yeah.net
 */
function cloneDiffLine(line: DiffLine): DiffLine {
  return Object.freeze({ ...line });
}
