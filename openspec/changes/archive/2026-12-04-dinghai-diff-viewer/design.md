# Design

## Context

See `proposal.md` for the motivation and scope. The package is a new standalone frontend repository with no existing framework or component-library constraint. It must be embeddable in Vue, React, and plain browser applications while keeping the A+C focused navigation model.

## Goals / Non-Goals

**Goals:**

- Expose a framework-neutral custom element and a typed imperative API.
- Normalize three input forms into one immutable `DiffDocument` model.
- Render a file navigator plus one focused unified diff at a time.
- Keep theme and responsive behavior controlled by host context and semantic tokens.
- Produce portable npm artifacts with declarations and CSS.
- Produce an ES5 browser bundle in readable and minified forms without forcing legacy runtime polyfills into every consumer.
- Make parsing, normalization, navigation, and rendering states testable independently.

**Non-Goals:**

- No comments, approvals, review workflow, persistence, network requests, or authentication.
- No split old/new pane in the first release.
- No framework-specific adapters in the first release.
- No syntax highlighting dependency until the core viewer contract is stable.

## Decisions

### Use a framework-neutral Web Component

The public element will be `<dinghai-diff-viewer>`, with typed properties for object inputs and DOM events for file changes and errors. A light-DOM implementation is preferred over Shadow DOM so the package can export one CSS file, inherit host CSS variables naturally, and remain easy to inspect and theme. All internal selectors use the `dinghai-diff-viewer__*` prefix.

Vue and React wrappers are deferred because they would multiply the public API before the data and interaction contract has stabilized. Consumers can use the custom element directly in either framework.

### Normalize inputs before rendering

The package will expose a pure normalization boundary:

- `DiffDocument` input passes through validation and normalization.
- Unified patch text is parsed into files, hunks, and typed lines.
- Old/new file pairs are compared by line using a deterministic line diff.

The renderer receives only the normalized model. Parser failures become typed errors and never mutate the previously rendered model.

### Keep the focused viewer as the primary state machine

The viewer state consists of the normalized document, active file index, sidebar visibility, focused element, and optional theme/density settings. File selection and keyboard navigation update the active file through one path so mouse, keyboard, and host-controlled changes remain consistent.

The first release uses unified diff rows. Added and deleted lines have both a semantic marker and text prefix so meaning is not conveyed by color alone. Long lines scroll horizontally, and large row sets are rendered incrementally when the model exceeds the viewport threshold.

### Use semantic CSS tokens and container queries

The root element exposes semantic custom properties for surfaces, text, borders, focus, selected files, added lines, and deleted lines. `inherit`, `light`, `dark`, and `system` modes set token defaults; consumer-supplied token values override defaults. The root establishes a container query context. Wide containers show the sidebar beside the focused pane; narrow containers collapse the sidebar into a toggleable drawer while preserving the focused diff.

### Use a small Vite library build

Vite library mode with TypeScript will emit ESM, CommonJS, declarations, and CSS. A dedicated legacy Rollup/Babel output will transpile the browser bundle to ES5, and Terser will provide minified output. Runtime dependencies remain empty in the first release. The ES5 artifact is a syntax-compatibility target; Web Component APIs and other runtime capabilities are documented as host/polyfill responsibilities. Vitest will cover pure normalization and viewer interaction tests; package verification will run type checking, unit tests, and a production build.

## Risks / Trade-offs

- [Unified diff dialect differences] → Support standard Git-style headers and hunks first; return a typed parse error for unsupported syntax instead of guessing.
- [Large diffs can consume memory] → Keep the normalized model line-based and add bounded/incremental rendering at the viewer boundary; document limits.
- [Light-DOM CSS can meet host styles] → Prefix every selector, expose semantic tokens, and avoid generic element selectors.
- [Custom element registration can be duplicated] → Make registration idempotent and export both the element class and an explicit `defineDiffViewer()` helper.
- [Browser support for container queries varies] → Keep a CSS fallback layout and use `ResizeObserver` only for behavior that cannot be expressed by CSS.
- [ES5 syntax does not provide missing Web Platform APIs] → Keep polyfills out of the default bundle, publish the ES5 artifact separately, and document the required custom-elements/runtime capabilities for legacy hosts.

## Migration Plan

There is no existing consumer or data migration. The release workflow is: install dependencies, run type checking/tests/build, publish the generated package, and consume the custom element plus `style.css`. A rollback is an npm version rollback; the package has no persistent state.

## Open Questions

None that change the current specs or architecture. Syntax highlighting and framework-specific wrappers can be evaluated after the first stable release.
