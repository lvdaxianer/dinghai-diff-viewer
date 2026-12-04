/*
 * 这些测试锁定三种输入形式必须收敛到同一份规范文档。
 * 结构化输入覆盖运行时校验、复制和不可变结果。
 * unified patch 覆盖 Git 文件头、hunk 范围、行号和特殊元数据。
 * 多文件 patch 覆盖新增、删除和仅元数据重命名。
 * 内容输入覆盖逐行比较、状态推导和重命名路径。
 * 空输入必须是可消费的空模型，而不是未定义值。
 * malformed patch 必须抛出稳定错误，不能静默返回旧模型。
 * 测试只依赖 core 公共导出，不依赖任何 viewer 实现。
 * 断言优先使用调用方可观察的字段，避免绑定解析器内部结构。
 * 所有 fixture 使用标准 Git unified patch 语法。
 * hunk 行号断言用于防止只解析文本而忽略定位信息。
 * hunk count 断言用于防止解析器接受截断或多余行。
 * No newline 标记只影响元数据，不应产生额外差异行。
 * 内容比较的尾随换行不应制造一个虚假的空行。
 * added 和 deleted 输入分别验证缺失的一侧内容。
 * renamed 输入验证路径变化不会被误判为普通 modified。
 * 结构化输入与 patch 输入都必须返回 readonly 语义的运行时副本。
 * typed error 的 code、line 和 path 是稳定分支依据。
 * message 只承担可读描述，不作为稳定协议使用。
 * 这组测试不覆盖 UI、主题、构建或发布行为。
 * 后续实现可以拆分内部文件，但公共 API 必须保持不变。
 * 每个测试场景都优先验证可观察的模型字段和稳定错误 code。
 * 这些说明同时记录 fixture 为什么合法或为什么必须被拒绝。
 * 解析器内部的 builder、游标和缓存不是测试公共契约的一部分。
 * 输入标准化成功后，结果应可以直接交给 viewer 渲染。
 * 输入标准化失败后，宿主应可以直接进入用户可读的错误状态。
 * 通过这些边界，viewer 层无需重复实现 diff 语义判断。
 * 未来新增输入形式时，应先补充对应的模型不变量测试。
 */
import { describe, expect, it } from 'vitest';
import {
  DiffInputError,
  normalizeDiffInput,
  type DiffDocument,
} from '../src/core';

describe('normalizeDiffInput', () => {
  /*
   * 结构化文档是调用方已经完成 diff 计算后的输入。
   * 这个场景验证标准化边界仍然执行运行时校验。
   * 结果必须和原始文档值相等，方便 viewer 直接消费。
   * 结果不能复用调用方对象，避免外部修改反向污染内部状态。
   * 顶层文档需要冻结，保证公开 API 的 readonly 语义落到运行时。
   * 文件对象需要冻结，保证文件导航不会意外改写数据。
   * hunk 行数组需要冻结，保证渲染层不能追加或删除 diff 行。
   * 行内容使用上下文行，分别携带旧版本和新版本行号。
   * 计数与行类型相互一致，确保输入代表一个完整 hunk。
   * 断言对象身份而不是只断言值，锁定输入输出解耦行为。
   * 该用例不依赖 patch 文本解析器，隔离结构化输入路径。
   * 后续增加字段时，仍应保持当前字段的复制和冻结保证。
   * 该保证是 viewer、适配器和宿主框架之间的共享契约。
   * 如果冻结失败，调用方可能在渲染过程中看到不一致的文件列表。
   * 如果复制失败，React/Vue 等宿主的响应式更新可能污染模型。
   * 因此先验证模型边界，再验证 patch 和内容比较边界。
   * 这里的错误应该使用 invalid-input，而不是 patch 专用错误。
   * 这是所有输入类型统一成 DiffDocument 的第一个验收场景。
   */
  it('validates and clones a structured document', () => {
    const input: DiffDocument = {
      files: [
        {
          path: 'src/value.ts',
          status: 'modified',
          hunks: [
            {
              oldStart: 1,
              oldCount: 1,
              newStart: 1,
              newCount: 1,
              lines: [
                {
                  type: 'context',
                  content: 'const value = 1;',
                  oldLineNumber: 1,
                  newLineNumber: 1,
                },
              ],
            },
          ],
        },
      ],
    };

    const result = normalizeDiffInput(input);

    expect(result).toEqual(input);
    expect(result).not.toBe(input);
    expect(result.files[0]).not.toBe(input.files[0]);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.files[0])).toBe(true);
    expect(Object.isFrozen(result.files[0].hunks[0].lines)).toBe(true);
  });

  /*
   * Git unified patch 需要保留文件路径、hunk 范围和可选标题。
   * 旧文件和新文件的行号必须从 hunk 声明的起点开始递增。
   * context 行同时消耗旧游标和新游标。
   * deleted 行只消耗旧游标，不能携带新版本行号。
   * added 行只消耗新游标，不能携带旧版本行号。
   * 文件头中的 a/ 与 b/ 前缀不应暴露给 viewer。
   * index 行是合法 Git metadata，不应变成差异行。
   * No newline 标记属于 hunk 元数据，不应制造额外空行。
   * 结尾换行是 patch 文本的常见表示，不能被误判为 hunk 内容。
   * oldCount 和 newCount 必须分别匹配实际消耗的两侧行数。
   * header 仅保留 @@ 之后的上下文说明，不影响行列表。
   * 该用例锁定最常见的 modified 文件路径。
   * 后续 parser 优化仍必须保持这些公开字段的含义稳定。
   * 解析完成后的文件会被深度冻结，和结构化输入保持一致。
   * 这里使用真实 Git 语法，避免测试只覆盖自定义简化格式。
   * 行类型前缀是 viewer 的语义基础，不能只依赖颜色表现。
   * 这是 unified patch 与结构化 DiffDocument 对齐的核心场景。
   */
  it('parses one Git patch with line numbers, counts, and no-newline metadata', () => {
    const patch = [
      'diff --git a/src/value.ts b/src/value.ts',
      'index 1111111..2222222 100644',
      '--- a/src/value.ts',
      '+++ b/src/value.ts',
      '@@ -1,3 +1,4 @@ function value',
      ' const first = 1;',
      '-const second = 2;',
      '+const second = 3;',
      ' const third = 4;',
      '+const fourth = 5;',
      '\\ No newline at end of file',
    ].join('\n');

    const file = normalizeDiffInput(patch).files[0];
    const hunk = file.hunks[0];

    expect(file.path).toBe('src/value.ts');
    expect(file.status).toBe('modified');
    expect(hunk).toMatchObject({
      oldStart: 1,
      oldCount: 3,
      newStart: 1,
      newCount: 4,
      header: 'function value',
    });
    expect(hunk.lines).toEqual([
      { type: 'context', content: 'const first = 1;', oldLineNumber: 1, newLineNumber: 1 },
      { type: 'deleted', content: 'const second = 2;', oldLineNumber: 2 },
      { type: 'added', content: 'const second = 3;', newLineNumber: 2 },
      { type: 'context', content: 'const third = 4;', oldLineNumber: 3, newLineNumber: 3 },
      { type: 'added', content: 'const fourth = 5;', newLineNumber: 4 },
    ]);

    expect(normalizeDiffInput(`${patch}\n`).files[0].hunks[0].lines).toEqual(hunk.lines);
  });

  /*
   * 一个 patch 可以连续描述多个文件，文件顺序必须保持输入顺序。
   * 新文件使用 new file mode 和 /dev/null 旧文件头表达。
   * 删除文件使用 deleted file mode 和 /dev/null 新文件头表达。
   * 纯重命名可以只有 metadata，没有可渲染的 hunk。
   * rename from 与 rename to 必须成对出现并且路径不同。
   * 新增文件的 path 应以新路径为准，并暴露 newPath 元数据。
   * 删除文件的 path 应以旧路径为准，并暴露 oldPath 元数据。
   * 重命名文件的 path 应以新路径为准，同时保留两侧路径。
   * metadata-only 新增和删除在语义完整时允许没有 hunk。
   * 只有 diff 头而没有状态 metadata 时不属于这个合法例外。
   * 文件边界由下一个 diff --git 头明确关闭前一个 builder。
   * 解析器不能把多个文件合并到同一个 hunks 数组。
   * 该场景同时验证状态推导和文件导航所需的路径数据。
   * 任何文件失败都应整体拒绝，而不是返回部分可信文档。
   * 结果数组保持 patch 中出现的顺序，供侧栏直接展示。
   * 该用例是多文件 viewer 文件列表的输入基础。
   */
  it('parses added, deleted, and renamed files in a multi-file patch', () => {
    const patch = [
      'diff --git a/new.txt b/new.txt',
      'new file mode 100644',
      '--- /dev/null',
      '+++ b/new.txt',
      '@@ -0,0 +1 @@',
      '+created',
      'diff --git a/old.txt b/old.txt',
      'deleted file mode 100644',
      '--- a/old.txt',
      '+++ /dev/null',
      '@@ -1 +0,0 @@',
      '-removed',
      'diff --git a/old-name.txt b/new-name.txt',
      'similarity index 100%',
      'rename from old-name.txt',
      'rename to new-name.txt',
    ].join('\n');

    const result = normalizeDiffInput(patch);

    expect(result.files).toHaveLength(3);
    expect(result.files[0]).toMatchObject({
      path: 'new.txt',
      newPath: 'new.txt',
      status: 'added',
    });
    expect(result.files[1]).toMatchObject({
      path: 'old.txt',
      oldPath: 'old.txt',
      status: 'deleted',
    });
    expect(result.files[2]).toMatchObject({
      path: 'new-name.txt',
      oldPath: 'old-name.txt',
      newPath: 'new-name.txt',
      status: 'renamed',
      hunks: [],
    });

    const emptyFileMetadata = normalizeDiffInput([
      'diff --git a/empty.txt b/empty.txt',
      'new file mode 100644',
      'diff --git a/removed-empty.txt b/removed-empty.txt',
      'deleted file mode 100644',
    ].join('\n'));

    expect(emptyFileMetadata.files).toEqual([
      expect.objectContaining({ path: 'empty.txt', status: 'added', hunks: [] }),
      expect.objectContaining({ path: 'removed-empty.txt', status: 'deleted', hunks: [] }),
    ]);
  });

  /*
   * Git 会为包含空格的路径使用 quoted path 表达。
   * 解析器必须先完成引号解码，再去除 a/ 或 b/ 前缀。
   * 不能按空白字符简单切断 quoted path。
   * 普通 unified 文件头和 rename metadata 都需要支持这类路径。
   * 文件路径是侧栏标签和错误定位信息，截断会导致误导性 UI。
   * quoted path 的反斜杠转义只解码基础引号和反斜杠。
   * rename from/to 的路径没有 a/、b/ 前缀时也要保持原样。
   * 文件头路径与 diff --git 路径必须保持一致。
   * 该用例同时锁定 modified 和 renamed 两种状态。
   * parser 不应因为路径展示形式不同而改变状态推导。
   * 这也是跨平台路径名兼容的最小回归样本。
   * viewer 只接收规范化后的路径，不需要理解 Git 引号规则。
   * 失败时应抛 invalid-patch，并附带可定位的文件上下文。
   * 该测试不验证文件系统存在性，路径仅是 patch 元数据。
   * 统一路径后，结构化输入和文本输入才能共享导航行为。
   * 未来扩展转义规则时不能破坏包含空格的现有路径。
   * 这是输入标准化与 UI 可读性之间的边界测试。
   */
  it('parses quoted Git paths without truncating spaces', () => {
    const patch = [
      'diff --git "a/old name.txt" "b/old name.txt"',
      '--- "a/old name.txt"',
      '+++ "b/old name.txt"',
      '@@ -1 +1 @@',
      '-old',
      '+new',
    ].join('\n');

    const file = normalizeDiffInput(patch).files[0];

    expect(file.path).toBe('old name.txt');
    expect(file.status).toBe('modified');

    const rename = normalizeDiffInput([
      'diff --git "a/old name.txt" "b/new name.txt"',
      'similarity index 100%',
      'rename from old name.txt',
      'rename to new name.txt',
    ].join('\n')).files[0];

    expect(rename).toMatchObject({
      path: 'new name.txt',
      oldPath: 'old name.txt',
      newPath: 'new name.txt',
      status: 'renamed',
    });
  });

  /**
   * 没有 diff --git 前缀的单文件 unified patch 仍然是受支持的输入。
   * 路径一致性校验只比较实际存在的 Git 文件头，不能误伤这种格式。
   */
  /*
   * 没有 diff --git 的单文件 unified patch 仍是常见输入形式。
   * 这种格式只提供 --- 和 +++ 文件头，不能要求 Git 扩展头存在。
   * 两个文件头必须成对出现，否则输入是不完整的。
   * hunk 头提供文件状态所需的实际变更证据。
   * 单文件 patch 的路径仍需去掉 a/ 与 b/ 前缀。
   * 旧新路径相同且存在增删行时，状态应为 modified。
   * 该场景验证 parser 对最小合法 patch 的兼容性。
   * 它和带 diff --git 的输入最终应生成相同的 DiffFile 形状。
   * viewer 不应因为输入缺少 Git 扩展 metadata 而显示空状态。
   * 但是缺少 hunk 的裸文件头仍应被拒绝，避免静默成功。
   * 这是“支持简化格式”和“拒绝歧义输入”的分界。
   * 该用例只断言公共字段，避免绑定内部 builder 实现。
   * 后续 parser 重构仍需保持单文件入口可用。
   * 错误 code 由调用方分支处理，错误 message 只用于展示。
   * 该场景对应 README 中的最小 patch 示例。
   * 它也是浏览器直接传入文本时的常用入口。
   * 因此必须和标准 Git patch 一起长期维护。
   */
  it('parses a plain single-file unified patch', () => {
    const file = normalizeDiffInput([
      '--- a/file.txt',
      '+++ b/file.txt',
      '@@ -1 +1 @@',
      '-old',
      '+new',
    ].join('\n')).files[0];

    expect(file).toMatchObject({ path: 'file.txt', status: 'modified' });
  });

  /*
   * 内容输入用于宿主已经拿到旧文件和新文件文本的场景。
   * 比较结果必须生成与 patch 输入一致的 context、deleted、added 行。
   * 行号从一开始计数，并在各自版本的游标上独立递增。
   * 公共路径决定 viewer 侧栏显示的文件名称。
   * 只有 newContent 时应推导 added 状态。
   * 只有 oldContent 时应推导 deleted 状态。
   * oldPath 与 newPath 同时存在且内容相同，应推导 renamed 状态。
   * 内容相同的重命名仍可产生空 hunk 行列表。
   * 尾随换行不应制造一个虚假的空逻辑行。
   * 内容比较不需要调用 patch parser，保持纯函数边界。
   * 结果 hunk 的 count 应覆盖完整文件内容。
   * LCS 回溯的确定性保证相同输入得到相同输出。
   * 该场景覆盖 viewer 需要的三种差异行语义。
   * 输入文本保持原样，只有 CRLF 的行尾会被拆成逻辑行。
   * 调用方可以用同一 normalizeDiffInput API 传入三种形式。
   * status 是模型字段，不要求宿主预先计算。
   * 这是 README 内容输入示例对应的行为验收。
   * 它将来也是 framework adapter 最重要的适配入口。
   */
  it('compares old and new content line by line and derives file status', () => {
    const result = normalizeDiffInput({
      type: 'content',
      files: [
        {
          path: 'src/value.ts',
          oldContent: 'same\nold\n',
          newContent: 'same\nnew\nadded\n',
        },
        { path: 'created.txt', newContent: 'created\n' },
        { path: 'removed.txt', oldContent: 'removed\n' },
        {
          path: 'new-name.txt',
          oldPath: 'old-name.txt',
          newPath: 'new-name.txt',
          oldContent: 'same\n',
          newContent: 'same\n',
        },
      ],
    });

    expect(result.files[0].status).toBe('modified');
    expect(result.files[0].hunks[0]).toMatchObject({ oldCount: 2, newCount: 3 });
    expect(result.files[0].hunks[0].lines).toEqual([
      { type: 'context', content: 'same', oldLineNumber: 1, newLineNumber: 1 },
      { type: 'deleted', content: 'old', oldLineNumber: 2 },
      { type: 'added', content: 'new', newLineNumber: 2 },
      { type: 'added', content: 'added', newLineNumber: 3 },
    ]);
    expect(result.files[1].status).toBe('added');
    expect(result.files[2].status).toBe('deleted');
    expect(result.files[3].status).toBe('renamed');
  });

  /*
   * 空文档是合法的初始状态，适合 viewer 首次挂载或清空输入。
   * 空内容文件也需要有稳定的文件模型，而不是返回 undefined。
   * 空内容不能被错误地渲染成一条空字符串差异行。
   * content 输入仍然必须至少声明 oldContent 或 newContent 字段。
   * 两侧都为空时，hunk 范围为零，行列表为空。
   * hunk 起点保持统一的一基语义，便于 UI 复用行号列。
   * 空模型和 malformed 输入要区分，前者不应触发错误态。
   * 该场景保证侧栏和主面板可以安全处理零行结果。
   * viewer 可以据此显示“没有变更”而不是崩溃。
   * 冻结行为也适用于空数组和空 hunk。
   * 这里不引入任何默认文件名，路径仍由调用方提供。
   * 解析器的空字符串输入同样返回空文档，属于可消费状态。
   * 内容比较不会凭空创建 added 或 deleted 行。
   * 这组断言锁定空状态的最小公共契约。
   * 后续分页或虚拟滚动不应改变空输入的语义。
   * 它对应 viewer 的 empty state 回归基础。
   * 该行为必须在主题和响应式布局之外独立成立。
   * 这是核心模型对 UI 状态机的安全保障。
   */
  it('accepts empty documents and empty content without inventing rows', () => {
    expect(normalizeDiffInput({ files: [] })).toEqual({ files: [] });

    const result = normalizeDiffInput({
      type: 'content',
      files: [{ path: 'empty.txt', oldContent: '', newContent: '' }],
    });

    expect(result.files[0].hunks[0]).toMatchObject({
      oldStart: 1,
      oldCount: 0,
      newStart: 1,
      newCount: 0,
      lines: [],
    });
  });

  /*
   * malformed patch 必须返回 typed error，而不是构造部分文档。
   * 解析错误 code 是调用方进入 error state 的稳定依据。
   * line 字段用于定位 patch 文本中的问题位置。
   * path 字段用于在多文件 patch 中提示具体文件。
   * 缺少完整文件头时，错误应保持 invalid-patch 分类。
   * hunk 声明计数不匹配时，不能丢弃多余或缺失的行后继续。
   * 未知 metadata 不能被静默忽略，否则会展示错误 diff。
   * 结构化输入的字段错误则属于 invalid-input。
   * 断言使用 objectContaining，避免依赖易变的自然语言 message。
   * try/catch 用于验证错误实例仍保留可观察的 typed 属性。
   * parser 失败后不能留下上一次调用的缓存或旧模型。
   * 该场景覆盖标准化 API 的安全失败出口。
   * error state 可以据此展示用户可读说明和定位信息。
   * 未来增加错误类型时仍需保持现有 code 向后兼容。
   * 这组用例保护 viewer 不把坏输入当成空输入。
   * 它同时验证文本入口和结构化入口的错误分层。
   * 错误边界是输入标准化与渲染状态之间的契约。
   * 该契约不依赖任何浏览器 API，适合 Node 单测。
   */
  it('throws a typed error for malformed patches and invalid structures', () => {
    let patchError: unknown;

    try {
      normalizeDiffInput('diff --git a/file.txt b/file.txt\n--- a/file.txt');
    } catch (error) {
      patchError = error;
    }

    expect(patchError).toBeInstanceOf(DiffInputError);
    expect(patchError).toMatchObject({ code: 'invalid-patch', line: 2, path: 'file.txt' });
    expect(() => normalizeDiffInput('diff --git a/file.txt b/file.txt\n--- a/file.txt\n+++ b/file.txt\n@@ -1,2 +1 @@\n-only-one'))
      .toThrowError(expect.objectContaining({ code: 'invalid-patch' }));
    expect(() => normalizeDiffInput('diff --git a/file.txt b/file.txt\nunknown metadata'))
      .toThrowError(expect.objectContaining({ code: 'invalid-patch' }));
    expect(() => normalizeDiffInput({ files: [{ path: '', status: 'modified', hunks: [] }] } as never)).toThrowError(
      expect.objectContaining({ code: 'invalid-input' }),
    );
  });

  /**
   * 没有 hunk 的 patch 只有在状态元数据完整时才具有确定语义。
   * 单独的 diff 头、文件头或 rename 单侧字段都不能伪造一个空变更。
   * 仅有 diff --git 头时，解析器不知道文件是否真的发生了变化。
   * 仅有 --- 和 +++ 时，也无法确认这是完整 patch 还是截断输入。
   * rename from 与 rename to 缺一侧时，路径方向是不确定的。
   * 这些输入不能被降级成 modified、renamed 或空文件。
   * 对不完整输入统一返回 invalid-patch，方便宿主进入错误态。
   * 合法 metadata-only patch 只允许新增、删除和完整重命名。
   * 合法例外仍需要明确的模式或成对的 rename metadata。
   * 该测试防止 finalizePatchFile 通过默认状态掩盖截断问题。
   * 空 hunks 不是任意 patch 都可使用的默认值。
   * 解析器不能因为没有差异行就跳过文件完整性校验。
   * 错误发生在标准化层，viewer 无需自行判断 patch 是否完整。
   * 对每个输入分别断言 code，锁定调用方可依赖的错误协议。
   * 这里还覆盖空路径文件头，防止 path 为空的伪文档流出。
   * 末尾换行属于文本格式，不改变这个拒绝规则。
   * 多文件 patch 中任意一个不完整文件都应使整体输入失败。
   * 该边界与 diff-document-input 的 malformed 场景直接对应。
   * 它保证 error state 不会显示一份误导性的空差异。
   * 后续支持新的 metadata 类型时，必须先定义其完整性条件。
   */
  it('rejects incomplete metadata-only patches with invalid-patch', () => {
    const incompletePatches = [
      'diff --git a/file.txt b/file.txt',
      'diff --git a/file.txt b/file.txt\n--- a/file.txt\n+++ b/file.txt',
      'diff --git a/old.txt b/new.txt\nrename from old.txt',
      'diff --git a/old.txt b/new.txt\nrename to new.txt',
    ];

    for (const patch of incompletePatches) {
      expect(() => normalizeDiffInput(patch)).toThrowError(
        expect.objectContaining({ code: 'invalid-patch' }),
      );
    }

    for (const patch of ['--- ', '+++ ']) {
      expect(() => normalizeDiffInput(patch)).toThrowError(
        expect.objectContaining({ code: 'invalid-patch' }),
      );
    }
  });

  /**
   * 文件状态必须和路径方向一致，避免 viewer 展示出被静默修正过的错误元数据。
   * 这里同时覆盖结构化文档、内容输入和 unified patch 三种入口。
   * added 文件不应同时携带代表旧文件的 oldPath。
   * deleted 文件不应同时携带代表新文件的 newPath。
   * renamed 文件必须有不同且完整的两侧路径。
   * modified 文件不能借助 oldPath/newPath 偷渡重命名语义。
   * 内容输入的单侧路径也不能被实现悄悄丢弃。
   * patch 的 new file mode 必须和 /dev/null 旧侧保持一致。
   * rename metadata 必须和 diff --git 的两侧路径保持一致。
   * 普通 modified patch 不应被状态提示覆盖成其他状态。
   * 这些冲突如果静默修正，会导致侧栏文件名和状态标签错误。
   * 结构化输入错误使用 invalid-input，文本 patch 错误使用 invalid-patch。
   * 三种入口虽然形状不同，但最终都必须遵守同一状态不变量。
   * 每个拒绝案例都使用稳定 code，而不是匹配中文 message。
   * 该测试保护路径数据不被 normalizeContentInput 过滤掉。
   * 它也保护 patch parser 不根据单个 statusHint 猜测事实。
   * viewer 可以因此安全地显示 added、deleted、renamed、modified 标签。
   * 失败发生在生成 DiffDocument 之前，不会污染旧的渲染模型。
   * 这是文件导航可靠性的核心输入校验。
   * 新增状态元数据时仍需补充对应的路径一致性断言。
   */
  it('rejects contradictory status and path metadata', () => {
    const invalidDocuments = [
      { path: 'new.txt', status: 'added', oldPath: 'old.txt', hunks: [] },
      { path: 'old.txt', status: 'deleted', newPath: 'new.txt', hunks: [] },
      { path: 'new.txt', status: 'renamed', newPath: 'new.txt', hunks: [] },
      { path: 'new.txt', status: 'renamed', oldPath: 'old.txt', newPath: 'other.txt', hunks: [] },
      { path: 'new.txt', status: 'modified', oldPath: 'old.txt', hunks: [] },
    ];

    for (const document of invalidDocuments) {
      expect(() => normalizeDiffInput({ files: [document] } as never)).toThrowError(
        expect.objectContaining({ code: 'invalid-input' }),
      );
    }

    expect(() => normalizeDiffInput({
      type: 'content',
      files: [{ path: 'new.txt', oldPath: 'old.txt', newContent: 'new\n' }],
    })).toThrowError(expect.objectContaining({ code: 'invalid-input' }));

    expect(() => normalizeDiffInput([
      'diff --git a/old.txt b/new.txt',
      'new file mode 100644',
      '--- a/old.txt',
      '+++ b/new.txt',
      '@@ -0,0 +1 @@',
      '+new',
    ].join('\n'))).toThrowError(expect.objectContaining({ code: 'invalid-patch' }));

    expect(() => normalizeDiffInput([
      'diff --git a/other.txt b/new.txt',
      'similarity index 100%',
      'rename from old.txt',
      'rename to new.txt',
    ].join('\n'))).toThrowError(expect.objectContaining({ code: 'invalid-patch' }));

    expect(() => normalizeDiffInput([
      'diff --git a/old.txt b/new.txt',
      '--- a/old.txt',
      '+++ b/new.txt',
      '@@ -1 +1 @@',
      '-old',
      '+new',
    ].join('\n'))).toThrowError(expect.objectContaining({ code: 'invalid-patch' }));
  });

  /**
   * 结构化 hunk 的行号必须从声明的起点连续推进，并且行号方向不能交叉携带。
   * 非零范围从零行开始或超出安全整数范围时也必须拒绝。
   * context 行应同时匹配 oldLineNumber 和 newLineNumber 两个游标。
   * deleted 行只能匹配旧游标，newLineNumber 必须缺省。
   * added 行只能匹配新游标，oldLineNumber 必须缺省。
   * 每消费一行，相关游标必须推进一位且不能跳号。
   * hunk 结束时，游标消耗量必须等于 oldCount 和 newCount。
   * 非安全整数可能在 JavaScript 中丢失精度，不能作为行号。
   * 非零 count 从零开始会产生无效的一基行号。
   * 结构化模型和 patch parser 必须共享相同的行号不变量。
   * 断言 invalid-input 是因为这些数据在进入 parser 前已经成形。
   * patch 文本中的对应错误则断言 invalid-patch。
   * 该用例防止 viewer 把错误行号显示成可信定位信息。
   * 行号列是代码审查时跳转和定位的关键交互信息。
   * 错误方向的可选字段也必须被拒绝，而不是被忽略。
   * count 校验不能替代游标校验，两者保护不同层面的完整性。
   * 安全整数校验还防止 Infinity 或指数形式绕过范围判断。
   * 这个场景覆盖结构化和文本两种错误来源。
   * 后续增加折叠或虚拟滚动时仍依赖这些稳定行号。
   * 它是统一 diff 行模型的基础不变量回归。
   */
  it('validates structured hunk cursors and safe ranges', () => {
    const invalidHunks = [
      {
        oldStart: 1,
        oldCount: 1,
        newStart: 1,
        newCount: 1,
        lines: [{ type: 'context', content: 'x', oldLineNumber: 99, newLineNumber: 1 }],
      },
      {
        oldStart: 1,
        oldCount: 1,
        newStart: 1,
        newCount: 1,
        lines: [{ type: 'added', content: 'x', oldLineNumber: 1, newLineNumber: 1 }],
      },
      {
        oldStart: 1,
        oldCount: 1,
        newStart: 1,
        newCount: 1,
        lines: [{ type: 'deleted', content: 'x', oldLineNumber: 1, newLineNumber: 1 }],
      },
      {
        oldStart: 0,
        oldCount: 1,
        newStart: 1,
        newCount: 1,
        lines: [{ type: 'context', content: 'x' }],
      },
      {
        oldStart: Number.MAX_SAFE_INTEGER,
        oldCount: 2,
        newStart: 1,
        newCount: 1,
        lines: [{ type: 'context', content: 'x' }],
      },
    ];

    for (const hunk of invalidHunks) {
      expect(() => normalizeDiffInput({
        files: [{ path: 'file.txt', status: 'modified', hunks: [hunk] }],
      } as never)).toThrowError(expect.objectContaining({ code: 'invalid-input' }));
    }

    expect(() => normalizeDiffInput([
      'diff --git a/file.txt b/file.txt',
      '--- a/file.txt',
      '+++ b/file.txt',
      '@@ -0,1 +1,1 @@',
      '-old',
      '+new',
    ].join('\n'))).toThrowError(expect.objectContaining({ code: 'invalid-patch' }));

    expect(() => normalizeDiffInput([
      'diff --git a/file.txt b/file.txt',
      '--- a/file.txt',
      '+++ b/file.txt',
      '@@ -9007199254740992,1 +1,1 @@',
      '-old',
      '+new',
    ].join('\n'))).toThrowError(expect.objectContaining({ code: 'invalid-patch' }));
  });

  /**
   * 活动 hunk 中的 -- 和 ++ 只是删除或新增内容的一部分，不能被重新识别成文件头。
   * 同一位置出现未知 metadata 时必须立即失败，不能等到 viewer 阶段猜测含义。
   * hunk 消费优先级必须高于文件头识别优先级。
   * 删除内容可以以两个连字符开头，新增内容也可以以两个加号开头。
   * 这些文本前缀不能改变它们的 diff 行类型。
   * 只有 hunk 外部的 --- 和 +++ 才有文件头语义。
   * 活动 hunk 中的 index metadata 不属于标准行内容。
   * 未知 metadata 不能被忽略，否则会让 count 和内容错位。
   * 解析器应在发现未知行时立刻给出 invalid-patch。
   * 错误定位需要保留当前文件路径和 patch 行号。
   * 该测试同时验证合法碰撞和非法 metadata 两条路径。
   * 它防止文件列表被 hunk 内文本误切分成多个文件。
   * 也防止 hunk 结束前悄悄跳过未识别的输入。
   * viewer 收到的行列表因此只包含 context、added、deleted 三类。
   * 颜色和前缀之外，行类型本身仍是可访问性语义来源。
   * 这个边界不依赖浏览器 DOM，适合在核心层固定。
   * 后续支持更多 Git metadata 时应显式加入白名单。
   * 白名单之外的内容必须继续保持拒绝策略。
   * 该场景对应解析器最容易出现的前缀碰撞回归。
   * 它保证复杂源码文本不会被 parser 误解释。
   */
  it('consumes hunk content before file headers and rejects active metadata', () => {
    const file = normalizeDiffInput([
      'diff --git a/file.txt b/file.txt',
      '--- a/file.txt',
      '+++ b/file.txt',
      '@@ -1,1 +1,1 @@',
      '--- removed-looking-content',
      '+++ added-looking-content',
    ].join('\n')).files[0];

    expect(file.hunks[0].lines).toEqual([
      { type: 'deleted', content: '-- removed-looking-content', oldLineNumber: 1 },
      { type: 'added', content: '++ added-looking-content', newLineNumber: 1 },
    ]);

    expect(() => normalizeDiffInput([
      'diff --git a/file.txt b/file.txt',
      '--- a/file.txt',
      '+++ b/file.txt',
      '@@ -1,1 +1,1 @@',
      'index 1111111..2222222 100644',
      '-old',
      '+new',
    ].join('\n'))).toThrowError(expect.objectContaining({ code: 'invalid-patch' }));
  });
});
