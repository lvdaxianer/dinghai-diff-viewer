# dinghai-diff-viewer

> A framework-neutral, embeddable frontend diff viewer with a normalized core model and a light-DOM Web Component.

[中文文档 / Chinese README](./README.zh-CN.md)

## Screenshots

| Unified view with in-diff search | Split view |
| --- | --- |
| ![Unified view](docs/images/unified-light.png) | ![Split view](docs/images/split-view.png) |

| Dark theme | Mixed theme (light navigator, dark diff) |
| --- | --- |
| ![Dark theme](docs/images/theme-dark.png) | ![Mixed theme](docs/images/theme-mixed.png) |

## Status

The repository contains the first release-ready package boundary (0.1.0): the core normalizer, the <dinghai-diff-viewer> custom element, readable and minified CSS, modern ESM/CJS bundles, TypeScript declarations, and ES5-syntax browser bundles.

The package is designed to be published as dinghai-diff-viewer. This repository does not publish to npm automatically; run the release command only when you are ready.

## Install

After the package is published:

~~~bash
npm install dinghai-diff-viewer
~~~

For development from this repository:

~~~bash
git clone https://github.com/lvdaxianer/dinghai-diff-viewer.git
cd dinghai-diff-viewer
npm install
npm test
~~~

## Quick start

The package root exports the core API and viewer API. The custom element is deliberately not registered as a module side effect:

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

## Package entry points

| Import or file | Purpose |
| --- | --- |
| dinghai-diff-viewer | Modern ESM/CJS package root with core and viewer exports |
| dinghai-diff-viewer/style.css | Readable standalone viewer CSS |
| dinghai-diff-viewer/style.min.css | Minified standalone viewer CSS |
| dinghai-diff-viewer/legacy | Readable ES5-syntax IIFE bundle |
| dinghai-diff-viewer/legacy.min | Minified ES5-syntax IIFE bundle |

The package also exposes main, module, types, style, unpkg, and jsdelivr metadata.

### Direct browser script

The legacy bundle registers the element when loaded:

~~~html
<link rel="stylesheet" href="https://unpkg.com/dinghai-diff-viewer/dist/dinghai-diff-viewer.css">
<script src="https://unpkg.com/dinghai-diff-viewer/dist/legacy/dinghai-diff-viewer.es5.min.js"></script>
<dinghai-diff-viewer></dinghai-diff-viewer>
~~~

“ES5” describes JavaScript syntax transformation only. The distribution intentionally does not include polyfills for customElements, HTMLElement, Shadow DOM, ResizeObserver, CSS container queries, or other browser capabilities. The host application owns that compatibility policy; ResizeObserver is an enhancement used to restore the narrow navigation drawer after a container becomes wide.

## Viewer API

defineDiffViewer(registry?) is idempotent for the same registry and returns DiffViewerElement. It throws if the tag has already been registered with a different constructor.

The element exposes:

- input: DiffInput | undefined — structured document, unified patch text, or content input.
- document: DiffDocument | undefined — normalized document getter/setter.
- theme: inherited | light | dark | system | mixed — reflected by the theme attribute. mixed keeps the file navigator on a light palette while the diff panel uses a dark palette.
- view: unified | split — reflected by the view attribute. split renders old and new content side by side with paired change rows.

Built-in frontend capabilities (no backend required):

- File filter: a search box above the navigator filters files by path substring; ArrowDown moves focus into the list, Escape clears the filter.
- Change statistics: every navigator item and the content header show +added −deleted counts.
- In-diff search: the header search box highlights matches with mark elements, shows a match counter, and navigates with Enter/Shift+Enter or the previous/next buttons. Search is scoped to the active file.
- Context collapsing: context runs longer than 7 lines collapse to the first and last 3 lines with a Show N hidden lines expander.
- Word-level inline diff: paired deleted/added lines highlight the changed words on top of the line background.
- Split view: old and new columns with paired rows, per-side line numbers, and wrapped long lines.

The default theme is inherited. The A+C layout shows the file navigator beside one focused unified diff on wide containers. Below the 42rem container breakpoint, the navigator becomes a drawer with a toggle.

Events:

- active-file-change — event.detail.file and event.detail.index identify the selected file.
- diff-error — event.detail.error contains the normalization error.

The navigator supports Arrow Up/Down, Arrow Left/Right, Home, End, Enter, and Space. Escape closes the narrow drawer and restores focus to its toggle. Paths and diff lines are inserted as text nodes, so input content is not interpreted as HTML.

## Theme customization

Explicit modes use the same semantic token names:

~~~css
dinghai-diff-viewer {
  --dinghai-diff-viewer-focus: #7c3aed;
  --dinghai-diff-viewer-selected: #f3e8ff;
}
~~~

Available tokens include text, text-muted, border, focus, surface, surface-subtle, selected, added, deleted, added-marker, deleted-marker, modified-marker, and renamed-marker, all prefixed with --dinghai-diff-viewer-. Change meaning remains visible through A, D, M, R, +, and - markers instead of relying on color alone.

## Input forms

### Structured DiffDocument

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

### Unified patch text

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

Standard Git-style added, modified, deleted, and metadata-only renamed files are supported. Incomplete or contradictory patches throw DiffInputError with a stable code such as invalid-input or invalid-patch.

### Old/new content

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

The comparator derives modified, added, deleted, or renamed status and produces context, added, and deleted lines. All normalized results are cloned and deeply frozen.

### Inline word diff

The word-level comparator used by the viewer is exported for custom renderers:

~~~ts
import { computeInlineDiff } from 'dinghai-diff-viewer';

const diff = computeInlineDiff('const value = 1;', 'const value = 2;');
// diff.oldSegments -> [{ text: 'const value = ', changed: false }, { text: '1', changed: true }, ...]
// diff.newSegments -> [{ text: 'const value = ', changed: false }, { text: '2', changed: true }, ...]
~~~

Results are deeply frozen. Lines above the token limit degrade to a single changed segment so the cost stays bounded.

## Supported boundary

- Supported: standard Git-style unified patches and old/new content inputs.
- Not supported: binary diffs, combined diffs, syntax highlighting, comments, approvals, network requests, or persistence.
- The core normalizer is framework-neutral and can be used without the viewer.

## Development and release

~~~bash
npm test
npm run typecheck
npm run build
npm pack --dry-run
npm audit --omit=optional --audit-level=high
openspec validate dinghai-diff-viewer --strict
~~~

npm run build creates modern ESM/CJS bundles, declarations, readable/minified CSS, and readable/minified ES5-syntax IIFE bundles under dist/legacy/. It also verifies package metadata, parses both legacy scripts with an ES5 parser, and compares the actual npm pack --dry-run file list against the release allowlist.

To publish manually:

~~~bash
npm run build
npm publish --access public
~~~

Update the version and release notes before each subsequent publication.

## License

MIT License. See [LICENSE](./LICENSE).
