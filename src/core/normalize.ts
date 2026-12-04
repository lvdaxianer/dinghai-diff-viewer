import { normalizeContentInput } from './content';
import { freezeDiffDocument } from './immutable';
import { parseUnifiedPatch } from './patch';
import type { DiffDocument, DiffInput } from './index';
import { isDiffContentInput, validateDiffDocument } from './validation';

/*
 * 文本输入必须先进入 patch 解析器，保证错误路径与结构化输入一致。
 * 内容输入必须由内容比较器生成完整行号，而不是伪造 patch 文本。
 * 结构化输入需要重新复制，避免标准化结果与调用方共享可变数组。
 * 所有成功分支都返回深度冻结模型，供 viewer 安全消费。
 * 失败分支由各专用校验器抛出稳定的 DiffInputError。
 */

/**
 * 将结构化文档、unified patch 和内容输入统一为规范模型。
 *
 * @param input 支持的任意差异输入。
 * @returns 深度冻结的规范差异文档。
 * @throws DiffInputError 输入无法校验或解析时抛出。
 * @author lvdaxianer@yeah.net
 */
export function normalizeDiffInput(input: DiffInput): DiffDocument {
  // 字符串输入按标准 Git unified patch 解析。
  if (typeof input === 'string') {
    return parseUnifiedPatch(input);
  }
  // 带判别字段的对象输入按旧新内容比较。
  if (isDiffContentInput(input)) {
    return normalizeContentInput(input);
  }
  // 其余对象必须通过结构化文档运行时校验。
  validateDiffDocument(input);
  return freezeDiffDocument(input);
}
