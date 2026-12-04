# Tasks

## 1. Project foundation, diff model, and normalization

- [x] 1.1 **Foundation agent** — own only `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `src/index.ts`, and test setup; establish the smallest runnable TypeScript/Vitest library skeleton without implementing viewer or diff behavior; verify dependency installation, `npm run typecheck`, and an intentionally passing smoke test.
- [x] 1.2 **Core model agent** — own `src/core/**` and focused tests only; define the public `DiffDocument`, file, hunk, line, input, and error types, with no UI or release-config work; verify with `npm test -- --run tests/core-types.test.ts` and `npm run typecheck`. RED evidence: before `src/core/index.ts` existed, `npm run typecheck` failed because `../src/core` could not be resolved; GREEN evidence: the same command passes after the type exports are added.
- [x] 1.3 Implement structured-document validation, unified patch parsing, and old/new content comparison behind one normalization API; verify added, modified, deleted, renamed, empty, malformed, and multi-file cases with unit tests. Evidence: focused 12/12, full 14/14, typecheck, noUnused, OpenSpec strict, whitespace, and secret/artifact checks pass; a read-only regression review passed trailing-newline and empty-path handling.
- [x] 1.4 Document the normalized input contract in the English README and linked Chinese README section; verify every public input form has a runnable example or a clearly documented limitation.

## 2. Focused Diff Viewer

- [x] 2.1 **Viewer interaction agent** — own `src/viewer/**`, component styles, and viewer tests only; implement the A+C file navigator plus focused unified diff, with no parser changes; verify selection, keyboard navigation, focus, empty, invalid, and long-content states. First-version evidence: viewer focused 5/5, full 19/19, typecheck, build, noUnused, and OpenSpec strict pass.
- [x] 2.2 Add inherited/light/dark/system theme modes, semantic token overrides, container-aware responsive layout, horizontal code scrolling, and non-color change markers; verify narrow-container and accessibility interaction scenarios with tests and a production build. Evidence: viewer tests 12/12, full tests 26/26, typecheck, noUnused, build, OpenSpec strict, audit, diff check, and comment-ratio checks pass; viewport fallback is supports-gated and the narrow drawer has unique aria controls, Escape recovery, and rem-aligned ResizeObserver recovery.
- [x] 2.3 Expose the idempotent custom-element registration API, host properties, and DOM events; verify direct browser usage with the package example and event assertions. First-version evidence: `defineDiffViewer()` is idempotent; `document`/`input`, `active-file-change`, and `diff-error` are covered by jsdom DOM tests. The package README example remains part of task 3.2.

## 3. Package, documentation, and release readiness

- [x] 3.1 **Package agent** — own export entrypoints and release metadata only; add a Babel/Terser legacy build that produces readable and minified ES5 browser bundles while preserving ESM, CommonJS, declarations, and readable/minified CSS assets; verify with `npm run build`, Acorn ES5 syntax inspection, modern ESM/CJS entry smoke, npm pack content inspection, no-polyfill assertion, and full package checks without changing core/viewer behavior. Evidence: `npm run build` passes with 17 dist assets and 21 packed files; the verifier checks package identity, public metadata, export map, exact dist allowlist, both ES5 bundles, no injected polyfills, and exact `npm pack --dry-run` contents; `npm test` (26/26), typecheck/noUnused, `npm ci --dry-run`, audit (0 vulnerabilities), OpenSpec strict, ESM/CJS export smoke, cwd-independent legacy build, whitespace, and secret/artifact checks pass.
- [x] 3.2 Add English-first `README.md` and `README.zh-CN.md` with reciprocal links, installation, usage, input model, theme, responsive behavior, API, development, testing, and publishing instructions; verify links and commands against the repository. Evidence: both READMEs document the real package exports, CSS and legacy paths, ES5/polyfill responsibility, A+C responsive behavior, theme tokens, input forms, events, commands, publishing, MIT license, and reciprocal links; README link check, build verifier, and npm pack content check pass.
- [ ] 3.3 Run full typecheck, unit tests, production build, OpenSpec strict validation, artifact/secret checks, and final package smoke test; verify the integration branch contains the complete deliverable.

## Workflow follow-up

- After each task passes its required review and audit gates, mark exactly its checkbox complete and commit it with the OpenSpec task footer.
- Archive the completed OpenSpec change after the final audit and verify the archived result on `main`.
