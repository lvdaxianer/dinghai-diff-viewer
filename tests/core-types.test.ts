/*
 * 这个测试文件锁定 Diff Viewer 的公共类型契约。
 * 类型契约先于解析器和渲染器存在，避免下游模块自行定义近似模型。
 * 结构化文档是解析结果，也是 Viewer 唯一需要消费的规范模型。
 * 文件对象必须能够表达路径、状态和多个 hunk。
 * hunk 对象必须能够表达新旧文件的范围和原始行序列。
 * 行对象必须能够表达上下文、添加和删除三种语义。
 * 行号字段允许缺省，因为统一 diff 的某些输入没有完整定位信息。
 * 内容输入为后续的旧版本与新版本比较器保留边界。
 * patch 文本输入为后续的 unified diff 解析器保留边界。
 * 解析错误类型为调用方提供稳定的错误码和定位字段。
 * 所有模型字段使用 readonly，表示标准化结果不应被 Viewer 就地改写。
 * 本测试不验证解析算法，因为算法属于独立的 normalizeDiffInput 任务。
 * 本测试不验证 DOM 行为，因为 DOM 行为属于 Viewer 任务。
 * 本测试不验证构建产物，因为发布格式属于 package-distribution 任务。
 * TypeScript 类型会在运行时擦除，因此必须同时使用 tsc 和少量运行时断言。
 * 运行时断言只证明测试模块可以加载并保留基本 fixture 关系。
 * 类型断言负责证明每个公开类型都能被消费者导入和实例化。
 * 显式导入所有类型可以防止 export 列表缺项被 smoke test 掩盖。
 * 使用真实的路径、状态和行号 fixture，便于后续扩展为解析器测试。
 * 测试 fixture 保持最小，避免把业务规则提前写进类型层。
 * 当类型契约变化时，本文件应与 OpenSpec 输入规格一起更新。
 * 任何新增字段都应先说明其消费方和空值语义。
 * 任何新增状态都应在 FileStatus 联合类型和 Viewer 规格中同步出现。
 * 任何新增行类型都应在 DiffLineType 联合类型和渲染规格中同步出现。
 * 错误码必须可供调用方做稳定分支判断，message 只承担展示职责。
 * 这些断言共同保证 core 类型可以安全地作为包的公共边界。
 * 失败时应优先检查导出名称、字段可选性和 readonly 约束。
 * 测试名称说明的是消费者可观察到的契约，而不是内部实现。
 * 这里不使用 any，以免测试绕过 TypeScript 的公共边界检查。
 * 这里不使用 null，缺省字段统一通过可选属性表达。
 * 这里保留错误定位字段，便于未来 UI 显示文件和行号。
 * 这里保留重命名路径字段，便于未来文件列表展示来源和目标。
 * 这里保留删除文件的旧路径语义，避免解析器丢失上下文。
 * 后续算法测试可以复用本文件的最小 fixture 语义。
 * 新增文件只提供新路径，删除文件只提供旧路径，重命名文件同时提供两者。
 * 这些状态 fixture 只确认类型可表达，不提前判断解析器如何识别状态。
 * @ts-expect-error 断言用于防止 readonly 被无意移除。
 * 如果 readonly 被移除，TypeScript 会报告未使用的 @ts-expect-error。
 * 这能让模型契约退化直接在 typecheck 阶段失败。
 * 解析错误的行号和路径均为可选字段，兼容不同输入来源的定位能力。
 * content 输入的文本字段也保持可选，以表达新增或删除文件。
 * 断言只检查公共模型的形状，不检查具体 diff 算法结果。
 * 这样后续算法重构不会破坏类型层测试的职责边界。
 */
import * as core from '../src/core';
import { describe, expect, it } from 'vitest';
import type {
  DiffContentInput,
  DiffDocument,
  DiffFile,
  DiffFileContent,
  DiffHunk,
  DiffInput,
  DiffLine,
  DiffLineType,
  DiffParseError,
  DiffParseErrorCode,
  FileStatus,
} from '../src/core';

describe('core diff model types', () => {
  it('exposes the stable input and normalized document contracts', () => {
    // 文件状态和差异行类型必须保持为公开的稳定字面量联合类型。
    const status: FileStatus = 'modified';
    const lineType: DiffLineType = 'context';

    // 差异行类型承载统一 diff 的内容和可选新旧行号。
    const contextLine: DiffLine = { type: lineType, content: 'const value = 1;' };

    // hunk 类型承载一段变更的行号范围、标题和行序列。
    const hunk: DiffHunk = {
      oldStart: 1,
      oldCount: 1,
      newStart: 1,
      newCount: 1,
      lines: [
        contextLine,
        { type: 'added', content: 'const value = 2;', newLineNumber: 2 },
      ],
    };

    // 文件类型承载路径、状态以及所有 hunk。
    const file: DiffFile = {
      path: 'src/example.ts',
      status,
      hunks: [hunk],
    };

    // 文档类型按输入顺序组织多个文件。
    const document: DiffDocument = {
      files: [file],
    };

    // 内容输入类型描述由调用方提供的旧版本和新版本文本。
    const fileContent: DiffFileContent = {
      path: 'src/example.ts',
      oldContent: 'old',
      newContent: 'new',
    };
    const contentInput: DiffContentInput = {
      type: 'content',
      files: [fileContent],
    };

    // 统一输入类型同时覆盖结构化文档、patch 文本和内容输入。
    const inputs: DiffInput[] = [document, '--- a/src/example.ts', contentInput];

    // 解析错误类型提供稳定错误码及可选定位信息。
    const errorCode: DiffParseErrorCode = 'invalid-patch';
    const parseError: DiffParseError = {
      code: errorCode,
      message: '补丁格式无效',
      line: 1,
      path: 'src/example.ts',
    };

    // 文件状态的联合类型必须覆盖新增、删除和重命名的元数据表达。
    const statusVariants: DiffFile[] = [
      { path: 'src/added.ts', newPath: 'src/added.ts', status: 'added', hunks: [] },
      { path: 'src/deleted.ts', oldPath: 'src/deleted.ts', status: 'deleted', hunks: [] },
      {
        path: 'src/new-name.ts',
        oldPath: 'src/old-name.ts',
        newPath: 'src/new-name.ts',
        status: 'renamed',
        hunks: [],
      },
    ];

    // 只读契约必须在编译期阻止调用方直接改写标准化结果。
    if (false) {
      // @ts-expect-error 标准化文档不可被直接替换文件列表。
      document.files = [];
      // @ts-expect-error 标准化文件路径不可被直接改写。
      file.path = 'changed.ts';
      // @ts-expect-error hunk 行序列不可被直接替换。
      hunk.lines = [];
    }

    // 运行时断言只验证测试契约可加载，类型断言由 TypeScript 检查。
    expect(core).toBeDefined();
    expect(document.files).toHaveLength(1);
    expect(hunk.lines).toHaveLength(2);
    expect(file.path).toBe('src/example.ts');
    expect(fileContent.newContent).toBe('new');
    expect(inputs).toHaveLength(3);
    expect(parseError.code).toBe('invalid-patch');
    expect(parseError.line).toBe(1);
    expect(statusVariants).toHaveLength(3);
  });
});
