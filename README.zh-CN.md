# dinghai-diff-viewer

> 面向可嵌入前端差异查看器的框架无关差异模型与输入标准化边界。

[English README / 英文文档](./README.md)

## 当前状态

当前仓库提供核心输入契约和 `normalizeDiffInput` 实现。查看器元素、正式包导出、ES5 构建产物和压缩产物属于后续 OpenSpec 任务，目前尚未生成或可用。

当前包仍是私有开发包，开发阶段直接使用源码。`src/index.ts` 目前有意保持空入口；已经实现的源码 API 从 `src/core/index.ts` 导出。

## 项目定位

`dinghai-diff-viewer` 计划成为一个小型、框架无关的前端 diff 插件。当前首先稳定的是纯输入标准化边界：它把三种输入统一为一份不可变的 `DiffDocument` 模型：

1. 已经结构化的 `DiffDocument`。
2. 标准 Git 风格 unified patch 文本。
3. 通过 `DiffContentInput` 提供的旧版本/新版本文件内容。

后续查看器采用 A+C 交互模型：左侧文件导航，右侧聚焦展示一个文件的 unified diff。OpenSpec 已定义主题继承、明确的 light/dark/system 模式、语义主题 token 和基于容器的响应式方向；当前源码还没有导出查看器或主题 API。

## 当前仓库的安装方式

项目尚未发布，并且 `package.json` 仍设置为 `private: true`。当前请从仓库克隆并安装开发依赖：

```bash
git clone https://github.com/lvdaxianer/dinghai-diff-viewer.git
cd dinghai-diff-viewer
npm install
```

当前实现可以从支持 TypeScript 的 ESM 工具链、测试运行器或开发服务器中导入。它还不是可以直接通过 URL 加载的浏览器脚本，也不是已经发布的 npm 入口。

## 源码级 ESM 使用

由于当前包根入口还没有重新导出 core API，开发时请从已经实现的源码模块导入：

```ts
import {
  DiffInputError,
  normalizeDiffInput,
  type DiffDocument,
} from './src/core/index.ts';

const document = normalizeDiffInput(`diff --git a/hello.txt b/hello.txt
--- a/hello.txt
+++ b/hello.txt
@@ -1 +1 @@
-hello
+hello, world
`);

const firstFile: DiffDocument['files'][number] = document.files[0];
console.log(firstFile.path, firstFile.status, firstFile.hunks[0].lines);

try {
  normalizeDiffInput('not a complete patch');
} catch (error) {
  if (error instanceof DiffInputError) {
    console.error(error.code, error.message, error.line, error.path);
  }
}
```

删除类型专用的 import 后，同一个调用也可以在 JavaScript 中使用：

```js
import { DiffInputError, normalizeDiffInput } from './src/core/index.ts';

const result = normalizeDiffInput({
  type: 'content',
  files: [{
    path: 'src/value.ts',
    oldContent: 'const value = 1;\n',
    newContent: 'const value = 2;\n',
  }],
});

console.log(result.files[0].hunks[0].lines);
```

这是面向支持 TypeScript 的浏览器 bundler 的源码级 ESM 示例。正式的浏览器 URL、包 export map 和预构建浏览器 bundle 会在 package-distribution 任务完成后再补充。

## 三种输入形式

### 1. `DiffDocument`

如果其他工具已经完成 diff 计算，可以直接传入结构化模型。模型包含文件、文件状态、hunk 范围和带类型的差异行：

```ts
import { normalizeDiffInput } from './src/core/index.ts';

const document = normalizeDiffInput({
  files: [{
    path: 'src/value.ts',
    status: 'modified',
    hunks: [{
      oldStart: 1,
      oldCount: 1,
      newStart: 1,
      newCount: 1,
      header: 'value',
      lines: [
        { type: 'deleted', content: 'const value = 1;', oldLineNumber: 1 },
        { type: 'added', content: 'const value = 2;', newLineNumber: 1 },
      ],
    }],
  }],
});
```

标准化过程会校验运行时结构、复制输入并深度冻结返回的文档，同时校验 hunk 计数、行号连续性，以及状态和新旧路径之间的关系。

### 2. Unified patch 文本

把标准 Git 风格 unified patch 文本作为字符串传入。文件头、hunk 范围、行类型、行号、新增/删除文件和完整重命名元数据都会被标准化：

```ts
import { normalizeDiffInput } from './src/core/index.ts';

const document = normalizeDiffInput([
  'diff --git a/README.md b/README.md',
  '--- a/README.md',
  '+++ b/README.md',
  '@@ -1 +1 @@',
  '-old title',
  '+new title',
].join('\n'));

console.log(document.files[0].path); // README.md
console.log(document.files[0].status); // modified
```

当前 parser 支持标准 Git 风格文件头和 hunk，包括普通新增、修改、删除，以及只有完整重命名元数据的文件。对于有歧义或不完整的 patch，会返回 typed error，而不是静默构造不完整文档。

### 3. 旧版本/新版本内容

如果宿主拿到的是两个版本的文件内容，而不是 patch 字符串，可以使用 `DiffContentInput`：

```ts
import { normalizeDiffInput } from './src/core/index.ts';

const document = normalizeDiffInput({
  type: 'content',
  files: [
    {
      path: 'src/value.ts',
      oldContent: 'const value = 1;\n',
      newContent: 'const value = 2;\nconst ready = true;\n',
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

console.log(document.files.map(({ path, status }) => ({ path, status })));
```

内容比较会生成 context、added、deleted 三种差异行，并根据传入的路径和内容侧推导 `modified`、`added`、`deleted` 或 `renamed` 状态。

## 错误与不可变结果

解析和校验失败统一使用 `DiffInputError`。请根据稳定的 `code` 分支，不要根据面向用户的 message 文本分支：

```ts
import { DiffInputError, normalizeDiffInput } from './src/core/index.ts';

try {
  normalizeDiffInput('diff --git a/file.txt b/file.txt');
} catch (error) {
  if (error instanceof DiffInputError) {
    switch (error.code) {
      case 'invalid-input':
      case 'invalid-patch':
      case 'unsupported-format':
        console.error(`${error.code}: ${error.message}`);
        break;
    }
  }
}
```

`normalizeDiffInput` 返回的是复制后深度冻结的模型。请把结果视为只读；源数据变化时重新创建输入，不要修改返回的文件、hunk 或差异行。

## 当前解析限制

- 文本输入支持标准 Git 风格 unified patch，以及受支持的单文件简化 unified 格式。
- 不支持 binary diff。
- 不支持 combined diff。
- 不完整、有歧义、互相矛盾或未知 patch 元数据会被拒绝，并使用 `DiffInputError` 的 `invalid-patch` code。
- `unsupported-format` 属于公开错误码契约，供未来格式边界使用；当前 parser 不宣称支持其他 diff 方言。
- 当前 core API 不包含语法高亮、评论、审批、网络请求或持久化。

## 后续查看器方向

OpenSpec 设计的后续框架无关 custom element 采用 A+C 布局：宽容器中并列展示文件导航和聚焦 unified diff，窄容器中让文件导航可折叠或覆盖显示，同时保持 diff 可读。方向还包括 inherited、light、dark、system 主题模式、语义 token 覆盖、可见焦点、减弱动效兼容和不依赖颜色的变更标记。

这些是后续 viewer 任务的设计约束，不是当前可以调用的 API。在对应任务实现并更新文档前，请不要依赖 custom element 名称、属性、事件、CSS token 或生成的资源文件。

## 开发命令

```bash
npm test
npm run typecheck
openspec validate dinghai-diff-viewer --strict
```

当前项目骨架也提供 Vite build 命令：

```bash
npm run build
```

只有在 package-distribution 任务实际生成并验证这些产物后，才会补充 ES5 兼容的可读/压缩 bundle、包 exports、声明文件和 CSS 分发说明。

## License

首个正式发布包之前会补充许可证信息。
