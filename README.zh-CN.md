# dinghai-diff-viewer

> 面向可嵌入前端的框架无关 diff 查看器，提供标准化核心模型和基于 light DOM 的 Web Component。

[English README / 英文文档](./README.md)

## 效果预览

| Unified 视图 + diff 内搜索 | Split 双栏对照 |
| --- | --- |
| ![Unified 视图](docs/images/unified-light.png) | ![Split 视图](docs/images/split-view.png) |

| 暗色主题 | mixed 主题（浅色导航 + 深色代码区） |
| --- | --- |
| ![暗色主题](docs/images/theme-dark.png) | ![mixed 主题](docs/images/theme-mixed.png) |

## 当前状态

仓库已经具备首个可发布包边界（0.1.0）：核心标准化器、<dinghai-diff-viewer> 自定义元素、可读/压缩 CSS、现代 ESM/CJS bundle、TypeScript 声明，以及 ES5 语法浏览器 bundle。

包名规定为 dinghai-diff-viewer。本仓库不会自动发布到 npm；准备正式发布时再执行发布命令。

## 安装

包发布后：

~~~bash
npm install dinghai-diff-viewer
~~~

从仓库开发：

~~~bash
git clone https://github.com/lvdaxianer/dinghai-diff-viewer.git
cd dinghai-diff-viewer
npm install
npm test
~~~

## 快速开始

包根入口同时导出 core API 和 viewer API。模块导入不会产生 custom element 的副作用注册：

~~~ts
import {
  defineDiffViewer,
  normalizeDiffInput,
  type DiffViewerElement,
} from 'dinghai-diff-viewer';
import 'dinghai-diff-viewer/style.css';

defineDiffViewer();

const viewer = document.querySelector('dinghai-diff-viewer') as DiffViewerElement | null;
if (!viewer) throw new Error('viewer element is missing');
viewer.input = normalizeDiffInput([
  'diff --git a/hello.txt b/hello.txt',
  '--- a/hello.txt',
  '+++ b/hello.txt',
  '@@ -1 +1 @@',
  '-hello',
  '+hello, world',
].join('\n'));
~~~

~~~html
<dinghai-diff-viewer theme="system" view="split"></dinghai-diff-viewer>
~~~

## 包入口

| 导入或文件 | 用途 |
| --- | --- |
| dinghai-diff-viewer | 现代 ESM/CJS 包根入口，包含 core 和 viewer 导出 |
| dinghai-diff-viewer/style.css | 可读独立 viewer CSS |
| dinghai-diff-viewer/style.min.css | 压缩独立 viewer CSS |
| dinghai-diff-viewer/legacy | 可读 ES5 语法 IIFE bundle |
| dinghai-diff-viewer/legacy.min | 压缩 ES5 语法 IIFE bundle |

同时提供 main、module、types、style、unpkg 和 jsdelivr 元数据，兼容常见工具链。

### 直接使用浏览器脚本

legacy bundle 加载后会注册组件：

~~~html
<link rel="stylesheet" href="https://unpkg.com/dinghai-diff-viewer/dist/dinghai-diff-viewer.css">
<script src="https://unpkg.com/dinghai-diff-viewer/dist/legacy/dinghai-diff-viewer.es5.min.js"></script>
<dinghai-diff-viewer></dinghai-diff-viewer>
~~~

“ES5”只表示 JavaScript 语法被转换。分发包不会内置 customElements、HTMLElement、Shadow DOM、ResizeObserver、CSS container queries 或其他浏览器能力的 polyfill。兼容策略由宿主应用负责；ResizeObserver 只是用于容器变宽后恢复窄布局导航抽屉的增强能力。

## Viewer API

defineDiffViewer(registry?) 对同一个 registry 是幂等的，并返回 DiffViewerElement。如果标签已由其他构造函数注册，则会抛出异常。

组件提供：

- input: DiffInput | undefined：结构化文档、unified patch 文本或内容输入。
- document: DiffDocument | undefined：标准化文档 getter/setter。
- theme: inherited | light | dark | system | mixed：同步到 theme attribute。mixed 让文件导航保持浅色调色板，代码区使用深色调色板。
- view: unified | split：同步到 view attribute。split 以新旧两栏对照渲染，删除行与新增行按序配对。

内置纯前端能力（不依赖后端）：

- 文件过滤：导航上方的搜索框按路径子串过滤文件，ArrowDown 进入列表，Escape 清空过滤。
- 增删统计：每个导航项和内容头部展示 +added −deleted 行数。
- diff 内搜索：头部搜索框用 mark 元素高亮命中并显示命中计数，Enter/Shift+Enter 或上下按钮跳转，搜索范围是当前文件。
- 上下文折叠：超过 7 行的连续上下文折叠为首尾各 3 行，点击 Show N hidden lines 展开。
- 行内词级差异：配对的删除/新增行会在行背景上高亮变化的词。
- 双栏对照：新旧两栏、两侧行号、长行自动折行。

默认主题是 inherited。A+C 布局在宽容器中并列显示文件导航和一个聚焦的 unified diff；低于 42rem 容器断点后，导航变成带 toggle 的抽屉。

事件：

- active-file-change：event.detail.file 和 event.detail.index 标识当前文件。
- diff-error：event.detail.error 包含标准化错误。

文件导航支持 Arrow Up/Down、Arrow Left/Right、Home、End、Enter 和 Space。窄布局中 Escape 会关闭抽屉并把焦点还给 toggle。路径和 diff 行都作为文本节点写入，不会把输入内容当作 HTML 解析。

## 主题定制

显式主题模式使用同一套语义 token：

~~~css
dinghai-diff-viewer {
  --dinghai-diff-viewer-focus: #7c3aed;
  --dinghai-diff-viewer-selected: #f3e8ff;
}
~~~

可用 token 包括 text、text-muted、border、focus、surface、surface-subtle、selected、added、deleted、added-marker、deleted-marker、modified-marker、renamed-marker，统一使用 --dinghai-diff-viewer- 前缀。A、D、M、R 以及 +、- 文本标记持续表达变更含义，不把颜色作为唯一信息来源。

## 输入形式

### 结构化 DiffDocument

~~~ts
import { normalizeDiffInput } from 'dinghai-diff-viewer';

const document = normalizeDiffInput({
  files: [{
    path: 'src/value.ts',
    status: 'modified',
    hunks: [{
      oldStart: 1, oldCount: 1, newStart: 1, newCount: 1, header: 'value',
      lines: [
        { type: 'deleted', content: 'const value = 1;', oldLineNumber: 1 },
        { type: 'added', content: 'const value = 2;', newLineNumber: 1 },
      ],
    }],
  }],
});
~~~

### Unified patch 文本

~~~ts
const document = normalizeDiffInput([
  'diff --git a/README.md b/README.md',
  '--- a/README.md',
  '+++ b/README.md',
  '@@ -1 +1 @@',
  '-old title',
  '+new title',
].join('\n'));
~~~

支持标准 Git 风格的新增、修改、删除，以及只有元数据的重命名文件。不完整或互相矛盾的 patch 会抛出 DiffInputError，并提供 invalid-input 或 invalid-patch 等稳定 code。

### 旧版本/新版本内容

~~~ts
const document = normalizeDiffInput({
  type: 'content',
  files: [{
    path: 'src/value.ts',
    oldContent: 'const value = 1;\n',
    newContent: 'const value = 2;\n',
  }],
});
~~~

比较器会推导 modified、added、deleted 或 renamed 状态，并生成 context、added、deleted 差异行。所有标准化结果都会复制并深度冻结。

### 行内词级差异

viewer 使用的词级比较器也已导出，供自定义渲染器使用：

~~~ts
import { computeInlineDiff } from 'dinghai-diff-viewer';

const diff = computeInlineDiff('const value = 1;', 'const value = 2;');
// diff.oldSegments -> [{ text: 'const value = ', changed: false }, { text: '1', changed: true }, ...]
// diff.newSegments -> [{ text: 'const value = ', changed: false }, { text: '2', changed: true }, ...]
~~~

结果深度冻结。超过 token 上限的超长行退化为整行变化，保证计算成本有上界。

## 支持边界

- 支持：标准 Git 风格 unified patch 和旧/新内容输入。
- 不支持：binary diff、combined diff、语法高亮、评论、审批、网络请求或持久化。
- core 标准化器与框架无关，可以脱离 viewer 单独使用。

## 开发与发布

~~~bash
npm test
npm run typecheck
npm run build
npm pack --dry-run
npm audit --omit=optional --audit-level=high
openspec validate dinghai-diff-viewer --strict
~~~

npm run build 会生成现代 ESM/CJS bundle、声明文件、可读/压缩 CSS，以及位于 dist/legacy/ 下的可读/压缩 ES5 语法 IIFE bundle。构建还会校验包 metadata，使用 ES5 parser 解析两个 legacy 脚本，并把实际 npm pack --dry-run 文件列表和发布白名单进行比较。

手动发布：

~~~bash
npm run build
npm publish --access public
~~~

后续每次发布前请更新版本号和发布说明。

## License

MIT License，详见 [LICENSE](./LICENSE)。
