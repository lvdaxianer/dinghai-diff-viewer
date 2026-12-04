import type { DiffParseError, DiffParseErrorCode } from './index';

/**
 * 输入标准化失败时抛出的稳定错误。
 *
 * @author lvdaxianer@yeah.net
 */
export class DiffInputError extends Error implements DiffParseError {
  /** 稳定的错误码。 */
  readonly code: DiffParseErrorCode;
  /** 补丁中的一基行号。 */
  readonly line?: number;
  /** 发生错误时关联的规范路径。 */
  readonly path?: string;

  /**
   * 使用结构化错误信息创建输入错误。
   *
   * @param error 稳定错误信息。
   * @author lvdaxianer@yeah.net
   */
  constructor(error: DiffParseError) {
    super(error.message);
    this.name = 'DiffInputError';
    this.code = error.code;
    this.line = error.line;
    this.path = error.path;
    Object.setPrototypeOf(this, DiffInputError.prototype);
  }
}
