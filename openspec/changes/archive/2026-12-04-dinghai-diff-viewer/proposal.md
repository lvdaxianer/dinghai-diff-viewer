# Proposal

## Why

Frontend applications need a small, embeddable way to inspect code changes without adopting a full review workspace. The project will provide a framework-neutral Diff Viewer that accepts common diff inputs, normalizes them into one model, and presents a focused single-file reading experience with a file navigator.

## What Changes

- Add the `dinghai-diff-viewer` TypeScript package as an independent frontend project.
- Accept structured `DiffDocument` data, unified diff text, and old/new file content through one normalized input boundary.
- Provide the A+C interaction model: file navigation on the left and focused unified diff reading on the right.
- Add keyboard navigation, file selection state, hunk orientation, and large-diff rendering boundaries.
- Support inherited, light, dark, system, and custom-token themes.
- Use container-aware responsive behavior for desktop, tablet, narrow, and mobile host containers.
- Publish ESM, CommonJS, TypeScript declarations, and CSS/theme assets.
- Publish an ES5-compatible browser bundle in unminified and minified forms while keeping modern module outputs for bundlers.
- Add English-first documentation with a linked Chinese README.

## Capabilities

### New Capabilities

- `diff-document-input`: Normalize structured diffs, unified patch text, and old/new file content into a stable `DiffDocument` model.
- `diff-viewing`: Render a navigable focused diff viewer with file selection, keyboard navigation, unified line presentation, and boundary-state handling.
- `theme-responsive-layout`: Adapt viewer tokens and layout to inherited/custom themes and the available container width.
- `package-distribution`: Define npm exports, ES5 browser artifacts, minification, and documented runtime compatibility boundaries.

### Modified Capabilities

None.

## Impact

- New standalone TypeScript package at `/Users/lvdaxianer/workspace/my/project/dinghai-diff-viewer`.
- New public package API, CSS token contract, and build artifacts for npm consumers.
- Runtime dependency footprint should remain framework-neutral; host frameworks are not bundled.
- The package will introduce no backend, network, persistence, or authentication behavior.
