import { execFileSync } from 'node:child_process';
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'acorn';

/**
 * T7 发布验证脚本检查 metadata、构建资产和实际 npm tarball 边界。
 * 它不执行浏览器行为测试；浏览器行为由 Vitest/JSDOM 测试覆盖。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
const packageRoot = resolve(import.meta.dirname, '..');
const packageJson = JSON.parse(
  readFileSync(resolve(packageRoot, 'package.json'), 'utf8'),
);

/**
 * 用明确断言表达发行物契约，避免构建成功但漏掉入口时静默通过。
 * @param {boolean} condition 需要满足的验证条件。
 * @param {string} message 条件失败时输出的原因。
 * @returns {void}
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
function assert(condition, message) {
  if (!condition) {
    throw new Error(`[package-verification] ${message}`);
  }
}

/**
 * 读取 dist 内的发布文件。
 * @param {string} relativePath dist 内的相对路径。
 * @returns {string} 文件的绝对路径。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
function distPath(relativePath) {
  return resolve(packageRoot, 'dist', relativePath);
}

/**
 * 递归列出目录内的文件，并统一使用 POSIX 分隔符。
 * @param {string} directory 要扫描的目录。
 * @param {string} prefix 当前递归前缀。
 * @returns {string[]} 相对于 dist 的文件路径。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
function listFiles(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = resolve(directory, entry.name);
    const entryRelativePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      return listFiles(entryPath, entryRelativePath);
    }
    return [entryRelativePath];
  });
}

/**
 * 将 npm pack 的路径转成可排序集合。
 * @param {string[]} paths 文件路径集合。
 * @returns {string} 排序后的稳定比较值。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
function stablePathSet(paths) {
  return [...paths].sort().join('\n');
}

assert(packageJson.name === 'dinghai-diff-viewer', 'package name must be dinghai-diff-viewer');
// 首个发布线允许 0.1.0 及其 beta 预发布号（如 0.1.0-beta.0）。
assert(/^0\.1\.0(-beta\.\d+)?$/.test(packageJson.version), 'package version must be 0.1.0 or a 0.1.0-beta.N prerelease');
assert(packageJson.description === 'Framework-neutral embeddable frontend diff viewer with a normalized core model.', 'description metadata is missing');
assert(packageJson.author === 'lvdaxianer', 'author metadata is missing');
assert(packageJson.license === 'MIT', 'license metadata must be MIT');
assert(packageJson.type === 'module', 'package type must be module');
assert(packageJson.engines?.node === '>=22.12.0', 'node engine metadata is missing');
assert(packageJson.repository?.url === 'git+https://github.com/lvdaxianer/dinghai-diff-viewer.git', 'repository metadata is missing');
assert(packageJson.bugs?.url === 'https://github.com/lvdaxianer/dinghai-diff-viewer/issues', 'bugs metadata is missing');
assert(packageJson.homepage === 'https://github.com/lvdaxianer/dinghai-diff-viewer#readme', 'homepage metadata is missing');
assert(packageJson.private !== true, 'publishable package must not be private');
assert(packageJson.main === './dist/modern/index.cjs', 'main must point to the CJS bundle');
assert(packageJson.module === './dist/modern/index.js', 'module must point to the ESM bundle');
assert(packageJson.types === './dist/types/index.d.ts', 'types must point to declarations');
assert(packageJson.style === './dist/dinghai-diff-viewer.css', 'style must point to readable CSS');
assert(packageJson.unpkg === './dist/legacy/dinghai-diff-viewer.es5.min.js', 'unpkg must point to minified ES5');
assert(packageJson.jsdelivr === './dist/legacy/dinghai-diff-viewer.es5.min.js', 'jsdelivr must point to minified ES5');
assert(packageJson.publishConfig?.registry === 'https://registry.npmjs.org/', 'npm registry must be explicit');
assert(stablePathSet(packageJson.files) === stablePathSet(['dist', 'README.md', 'README.zh-CN.md', 'LICENSE']), 'package files allowlist is incorrect');

const rootExports = packageJson.exports?.['.'];
assert(rootExports?.import === './dist/modern/index.js', 'ESM export is missing');
assert(rootExports?.require === './dist/modern/index.cjs', 'CJS export is missing');
assert(rootExports?.types === './dist/types/index.d.ts', 'type export is missing');
assert(packageJson.exports?.['./style.css'] === './dist/dinghai-diff-viewer.css', 'CSS export is missing');
assert(packageJson.exports?.['./style.min.css'] === './dist/dinghai-diff-viewer.min.css', 'minified CSS export is missing');
assert(packageJson.exports?.['./legacy'] === './dist/legacy/dinghai-diff-viewer.es5.js', 'readable ES5 export is missing');
assert(packageJson.exports?.['./legacy.min'] === './dist/legacy/dinghai-diff-viewer.es5.min.js', 'minified ES5 export is missing');
assert(packageJson.exports?.['./package.json'] === './package.json', 'package.json export is missing');

const requiredFiles = [
  'modern/index.js',
  'modern/index.cjs',
  'types/index.d.ts',
  'dinghai-diff-viewer.css',
  'dinghai-diff-viewer.min.css',
  'legacy/dinghai-diff-viewer.es5.js',
  'legacy/dinghai-diff-viewer.es5.min.js',
];
for (const relativePath of requiredFiles) {
  assert(existsSync(distPath(relativePath)), `missing dist/${relativePath}`);
  assert(statSync(distPath(relativePath)).isFile(), `dist/${relativePath} must be a file`);
}

const distFiles = listFiles(resolve(packageRoot, 'dist'));
const allowedDistFile = /^(?:dinghai-diff-viewer(?:\.min)?\.css|legacy\/dinghai-diff-viewer\.es5(?:\.min)?\.js|modern\/index\.(?:js|cjs)|types\/(?:index|core\/[^/]+|viewer\/[^/]+)\.d\.ts)$/;
for (const relativePath of distFiles) {
  assert(allowedDistFile.test(relativePath), `unexpected dist asset: ${relativePath}`);
}

const readableLegacy = readFileSync(
  distPath('legacy/dinghai-diff-viewer.es5.js'),
  'utf8',
);
const minifiedLegacy = readFileSync(
  distPath('legacy/dinghai-diff-viewer.es5.min.js'),
  'utf8',
);
const readableCss = readFileSync(distPath('dinghai-diff-viewer.css'), 'utf8');
const minifiedCss = readFileSync(distPath('dinghai-diff-viewer.min.css'), 'utf8');

// Both browser scripts must parse as ES5; this catches a broken Babel/Terser boundary.
parse(readableLegacy, { ecmaVersion: 5, sourceType: 'script' });
parse(minifiedLegacy, { ecmaVersion: 5, sourceType: 'script' });
assert(!/core-js|regenerator-runtime|@webcomponents/.test(readableLegacy), 'legacy bundle must not include runtime polyfills');
assert(!/core-js|regenerator-runtime|@webcomponents/.test(minifiedLegacy), 'minified legacy bundle must not include runtime polyfills');
assert(minifiedLegacy.length < readableLegacy.length, 'minified legacy bundle must be smaller');
assert(minifiedCss.length < readableCss.length, 'minified CSS asset must be smaller');

// Verify the real npm file list, including package.json and both bilingual READMEs.
const packJson = execFileSync('npm', ['pack', '--dry-run', '--json'], {
  cwd: packageRoot,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'ignore'],
});
const packResult = JSON.parse(packJson);
const packedFiles = packResult[0]?.files?.map(({ path }) => path) ?? [];
const expectedPackedFiles = [
  'LICENSE',
  'README.md',
  'README.zh-CN.md',
  ...distFiles.map((file) => `dist/${file}`),
  'package.json',
];
assert(
  stablePathSet(packedFiles) === stablePathSet(expectedPackedFiles),
  'npm pack contents differ from the documented release allowlist',
);

console.log(`[package-verification] passed: ${distFiles.length} dist assets and ${packedFiles.length} packed files`);
