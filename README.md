# dinghai-diff-viewer

> A framework-neutral diff model and normalization boundary for an embeddable frontend diff viewer.

[中文文档 / Chinese README](./README.zh-CN.md)

## Status

This repository currently provides the core input contract and `normalizeDiffInput` implementation. The viewer element, published package exports, ES5 bundles, and minified artifacts are planned for later OpenSpec tasks and are not available yet.

The current package is private and is consumed from source during development. The package root entry at `src/index.ts` is intentionally empty today; the implemented source API is exported from `src/core/index.ts`.

## What it does

`dinghai-diff-viewer` is being built as a small, framework-neutral frontend diff plugin. Its first stable boundary is a pure normalizer that turns three input forms into one immutable `DiffDocument` model:

1. An already structured `DiffDocument`.
2. Standard Git-style unified patch text.
3. Old/new file content supplied through a `DiffContentInput` object.

The later viewer is defined around an A+C interaction model: a file navigator on the left and one focused unified diff on the right. Theme inheritance, explicit light/dark/system modes, semantic theme tokens, and container-aware responsive behavior are public design directions in OpenSpec; no viewer or theme API is exported by the current source yet.

## Installation for the current repository

The package has not been published and remains `private: true`. Clone the repository and install its development dependencies:

```bash
git clone https://github.com/lvdaxianer/dinghai-diff-viewer.git
cd dinghai-diff-viewer
npm install
```

The current implementation can be imported from a TypeScript-aware ESM toolchain, test runner, or dev server. It is not yet a standalone browser script or a published npm entry.

## Source-level ESM usage

Because the current package root does not re-export the core API, import from the implemented source module while developing:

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

The same call is valid in JavaScript when the type-only import is removed:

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

These are source-level ESM examples for a TypeScript-aware browser bundler. A direct browser URL, package export map, and prebuilt browser bundle will be documented when the package-distribution task is implemented.

## Input forms

### 1. `DiffDocument`

Use this form when another tool has already calculated the diff. The model contains files, file status, hunk ranges, and typed lines:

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

The normalizer validates the runtime shape, clones it, and deep-freezes the returned document. It also validates hunk counts, line-number continuity, and the relationship between status and old/new paths.

### 2. Unified patch text

Pass standard Git-style unified patch text as a string. File headers, hunk ranges, line types, line numbers, added/deleted files, and complete rename metadata are normalized for you:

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

The current parser supports standard Git-style file headers and hunks, including ordinary added, modified, deleted, and metadata-only renamed files. It rejects ambiguous or incomplete patches with a typed error instead of silently constructing a partial document.

### 3. Old/new content

Use `DiffContentInput` when the host has the two file versions but does not have a patch string:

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

The content comparator produces context, added, and deleted lines and derives `modified`, `added`, `deleted`, or `renamed` status from the supplied paths and content sides.

## Errors and immutability

Parsing and validation failures use `DiffInputError`. Branch on its stable `code`, not on the human-readable message:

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

`normalizeDiffInput` returns a cloned, deeply frozen model. Treat the result as read-only and create a new input when the source changes; do not mutate the returned files, hunks, or lines.

## Current parsing limits

- Supported text input is standard Git-style unified patch syntax, plus the supported plain single-file unified form.
- Binary diffs are not supported.
- Combined diffs are not supported.
- Incomplete, ambiguous, contradictory, or unknown patch metadata is rejected with `DiffInputError` using the `invalid-patch` code.
- `unsupported-format` remains part of the public error-code contract for future format boundaries; the current parser does not claim support for other diff dialects.
- No syntax highlighting, comments, approvals, network requests, or persistence are part of the current core API.

## Planned viewer direction

The OpenSpec design defines a future framework-neutral custom element with an A+C layout: file navigation beside a focused unified diff on wide containers, and a collapsible or overlaid navigator on narrow containers. The direction also includes inherited, light, dark, and system theme modes, semantic token overrides, visible focus, reduced-motion compatibility, and non-color change markers.

Those are design constraints for later viewer tasks, not currently callable APIs. Do not rely on a custom element name, property, event, CSS token, or generated asset until that task is implemented and documented here.

## Development commands

```bash
npm test
npm run typecheck
openspec validate dinghai-diff-viewer --strict
```

The current repository also has a Vite build script for the existing project skeleton:

```bash
npm run build
```

ES5-compatible readable/minified bundles, package exports, declarations, and CSS distribution instructions will be added only after the package-distribution task produces and verifies those artifacts.

## License

License information will be added before the first published package release.
