import { createLegacyConfig } from './build/legacy-vite-config.ts';

// legacy 配置只生成待 Babel/Terser 后处理的临时 IIFE。
/**
 * 最终可发布文件由 scripts/build-legacy.mjs 写入。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
export default createLegacyConfig();
