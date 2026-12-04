/**
 * dinghai-diff-viewer 的公共入口。
 *
 * 统一导出 core 标准化 API 和 viewer custom element，
 * 让现代 bundler 只需要引用一个入口即可完成集成。
 * 当前入口不自动注册 custom element，避免导入时污染宿主 registry。
 *
 * @author lvdaxianer@yeah.net
 */
export * from './core';
export * from './viewer';
