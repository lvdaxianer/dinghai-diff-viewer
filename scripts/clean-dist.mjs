import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';

/**
 * 只清理本项目明确约定的 dist 目录，保证连续构建不会残留过期发行物。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
// 该路径由脚本位置推导，不依赖用户环境变量或宽泛目录。
const distDirectory = resolve(import.meta.dirname, '..', 'dist');
// force 允许首次构建时 dist 尚不存在，recursive 只作用于该明确目录。
await rm(distDirectory, { force: true, recursive: true });
// 输出固定路径便于 CI 记录清理证据。
console.log(`[build] cleaned ${distDirectory}`);
