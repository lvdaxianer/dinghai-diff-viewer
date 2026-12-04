/**
 * 文件在一次变更中的状态。
 */
export type FileStatus = 'added' | 'modified' | 'deleted' | 'renamed';

/**
 * 统一差异中一行内容的语义类型。
 */
export type DiffLineType = 'context' | 'added' | 'deleted';

/**
 * 结构化差异中的单行内容及其可选的新旧行号。
 */
export interface DiffLine {
  /** 行的语义类型。 */
  readonly type: DiffLineType;
  /** 不含统一差异前缀的行文本。 */
  readonly content: string;
  /** 旧文件中的行号。 */
  readonly oldLineNumber?: number;
  /** 新文件中的行号。 */
  readonly newLineNumber?: number;
}

/**
 * 结构化差异中的一个 hunk 及其新旧范围。
 */
export interface DiffHunk {
  /** 旧文件 hunk 的起始行号。 */
  readonly oldStart: number;
  /** 旧文件 hunk 覆盖的行数。 */
  readonly oldCount: number;
  /** 新文件 hunk 的起始行号。 */
  readonly newStart: number;
  /** 新文件 hunk 覆盖的行数。 */
  readonly newCount: number;
  /** 可选的原始 hunk 标题。 */
  readonly header?: string;
  /** hunk 中按原始顺序排列的差异行。 */
  readonly lines: readonly DiffLine[];
}

/**
 * 结构化差异中的文件元数据和 hunk 列表。
 */
export interface DiffFile {
  /** 供 viewer 展示和定位的规范路径。 */
  readonly path: string;
  /** 旧文件路径，重命名或删除场景可用。 */
  readonly oldPath?: string;
  /** 新文件路径，重命名或新增场景可用。 */
  readonly newPath?: string;
  /** 文件的变化状态。 */
  readonly status: FileStatus;
  /** 文件中的 hunk 列表。 */
  readonly hunks: readonly DiffHunk[];
}

/**
 * 后续 viewer 和 normalizeDiffInput 共用的规范化差异文档。
 */
export interface DiffDocument {
  /** 按输入顺序排列的文件列表。 */
  readonly files: readonly DiffFile[];
}

/**
 * 一个文件的旧内容、新内容及可选路径元数据。
 */
export interface DiffFileContent {
  /** 供输入匹配和输出展示的规范路径。 */
  readonly path: string;
  /** 旧文件路径，重命名或删除场景可用。 */
  readonly oldPath?: string;
  /** 新文件路径，重命名或新增场景可用。 */
  readonly newPath?: string;
  /** 文件的旧版本文本。 */
  readonly oldContent?: string;
  /** 文件的新版本文本。 */
  readonly newContent?: string;
}

/**
 * 由一个或多个文件旧新内容组成的输入。
 */
export interface DiffContentInput {
  /** 输入形式判别值。 */
  readonly type: 'content';
  /** 一个或多个文件的旧新内容。 */
  readonly files: readonly DiffFileContent[];
}

/**
 * normalizeDiffInput 支持的原始输入形式。
 */
export type DiffInput = DiffDocument | string | DiffContentInput;

/**
 * 解析失败时使用的稳定错误码。
 */
export type DiffParseErrorCode =
  | 'invalid-input'
  | 'invalid-patch'
  | 'unsupported-format';

/**
 * 解析失败时返回给调用方的结构化错误信息。
 */
export interface DiffParseError {
  /** 稳定的解析错误码。 */
  readonly code: DiffParseErrorCode;
  /** 面向调用方的错误描述。 */
  readonly message: string;
  /** 发生错误的补丁行号。 */
  readonly line?: number;
  /** 发生错误的文件路径。 */
  readonly path?: string;
}

export { DiffInputError } from './errors';
export { computeInlineDiff } from './inline';
export type { InlineLineDiff, InlineSegment } from './inline';
export { normalizeDiffInput } from './normalize';
