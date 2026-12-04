/**
 * 示例逻辑：通过三种输入形式驱动 <dinghai-diff-viewer>。
 * legacy IIFE 包加载后已自动注册元素，元素的 input setter 直接接受
 * 统一补丁文本、新旧内容输入或结构化 DiffDocument。
 */

var viewer = document.getElementById('viewer');
var log = document.getElementById('event-log');

var demos = {
  // 1. 标准 Git 风格统一补丁（多文件：修改 + 新增 + 删除）
  patch: [
    'diff --git a/src/greet.ts b/src/greet.ts',
    'index 3b18e51..f2a1c40 100644',
    '--- a/src/greet.ts',
    '+++ b/src/greet.ts',
    '@@ -1,3 +1,4 @@',
    ' export function greet(name: string): string {',
    '-  return "hello " + name;',
    '+  const prefix = "hello, ";',
    '+  return prefix + name;',
    ' }',
    'diff --git a/src/util.ts b/src/util.ts',
    'new file mode 100644',
    '--- /dev/null',
    '+++ b/src/util.ts',
    '@@ -0,0 +1,3 @@',
    '+export function noop(): void {',
    '+  // do nothing',
    '+}',
    'diff --git a/old-notes.txt b/old-notes.txt',
    'deleted file mode 100644',
    '--- a/old-notes.txt',
    '+++ /dev/null',
    '@@ -1,2 +0,0 @@',
    '-obsolete note',
    '-another line',
  ].join('\n'),

  // 2. 新旧内容对比：由包内比较器自动推导状态并生成 diff
  content: {
    type: 'content',
    files: [
      {
        path: 'config/app.json',
        oldContent: '{\n  "port": 3000,\n  "debug": true\n}\n',
        newContent: '{\n  "port": 8080,\n  "debug": false,\n  "logLevel": "info"\n}\n',
      },
      {
        path: 'src/server.ts',
        oldContent: [
          'import { createServer } from "node:http";',
          '',
          'const host = "127.0.0.1";',
          'const port = 3000;',
          '',
          'function logBoot() {',
          '  console.log("booting");',
          '}',
          '',
          'function logReady() {',
          '  console.log("ready");',
          '}',
          '',
          'function logShutdown() {',
          '  console.log("shutdown");',
          '}',
          '',
          'const server = createServer();',
          '',
          'logBoot();',
          'server.listen(port, host);',
          'logReady();',
          '',
          'process.on("SIGTERM", () => {',
          '  server.close();',
          '  logShutdown();',
          '});',
          '',
        ].join('\n'),
        newContent: [
          'import { createServer } from "node:http";',
          '',
          'const host = "0.0.0.0";',
          'const port = 8080;',
          '',
          'function logBoot() {',
          '  console.log("booting");',
          '}',
          '',
          'function logReady() {',
          '  console.log("ready");',
          '}',
          '',
          'function logShutdown() {',
          '  console.log("shutdown");',
          '}',
          '',
          'const server = createServer();',
          '',
          'logBoot();',
          'server.listen(port, host);',
          'logReady();',
          '',
          'process.on("SIGTERM", () => {',
          '  server.close();',
          '  logShutdown();',
          '});',
          '',
        ].join('\n'),
      },
      {
        path: 'docs/guide.md',
        oldContent: '# Guide\n\nStep 1: install\n',
        newContent: '# Guide\n\nStep 1: install\nStep 2: run\n',
      },
    ],
  },

  // 3. 结构化 DiffDocument：直接描述 hunk 与行级差异
  structured: {
    files: [
      {
        path: 'src/value.ts',
        status: 'modified',
        hunks: [
          {
            oldStart: 1, oldCount: 3, newStart: 1, newCount: 3,
            header: 'value',
            lines: [
              { type: 'context', content: 'export function value() {', oldLineNumber: 1, newLineNumber: 1 },
              { type: 'deleted', content: '  const value = 1;', oldLineNumber: 2 },
              { type: 'added', content: '  const value = 2;', newLineNumber: 2 },
              { type: 'context', content: '}', oldLineNumber: 3, newLineNumber: 3 },
            ],
          },
        ],
      },
    ],
  },
};

function setDemo(name) {
  viewer.input = demos[name];
  log.textContent = '已加载示例: ' + name;
}

var themes = ['light', 'dark', 'system', 'mixed'];
var themeIndex = 0;

document.querySelectorAll('.toolbar button').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var demo = btn.getAttribute('data-demo');
    if (demo === 'theme') {
      themeIndex = (themeIndex + 1) % themes.length;
      viewer.setAttribute('theme', themes[themeIndex]);
      log.textContent = '主题: ' + themes[themeIndex];
      return;
    }
    document.querySelectorAll('.toolbar button[data-demo]').forEach(function (b) {
      b.classList.toggle('active', b === btn);
    });
    setDemo(demo);
  });
});

viewer.addEventListener('active-file-change', function (e) {
  log.textContent = 'active-file-change → ' + e.detail.file.path + ' (index ' + e.detail.index + ')';
});
viewer.addEventListener('diff-error', function (e) {
  log.textContent = 'diff-error → ' + (e.detail.error && e.detail.error.message);
});

// 支持通过 #patch / #content / #structured 直接打开对应示例
var initial = location.hash.slice(1);
if (!demos[initial]) initial = 'patch';
document.querySelectorAll('.toolbar button[data-demo]').forEach(function (b) {
  b.classList.toggle('active', b.getAttribute('data-demo') === initial);
});
// 支持 ?theme=light|dark|system 直接指定主题
var urlTheme = new URLSearchParams(location.search).get('theme');
if (themes.indexOf(urlTheme) !== -1) {
  themeIndex = themes.indexOf(urlTheme);
  viewer.setAttribute('theme', urlTheme);
}
setDemo(initial);

// 支持 ?view=split、?search=关键字、?filter=路径 直接打开对应交互状态
var params = new URLSearchParams(location.search);
if (params.get('view')) viewer.setAttribute('view', params.get('view'));
function setInnerInput(selector, value) {
  var input = viewer.querySelector(selector);
  if (!input) return;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
if (params.get('search')) setInnerInput('.dinghai-diff-viewer__search', params.get('search'));
if (params.get('filter')) setInnerInput('.dinghai-diff-viewer__filter', params.get('filter'));
