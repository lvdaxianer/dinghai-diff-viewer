import { defineDiffViewer } from './index';

/**
 * 浏览器 IIFE 入口负责注册 custom element，适合通过 script 标签直接加载。
 * Web Components API 本身不由本入口补齐，旧宿主需自行提供对应 polyfill。
 * @author lvdaxianer@yeah.net
 * @date 2026-12-04
 */
defineDiffViewer();
