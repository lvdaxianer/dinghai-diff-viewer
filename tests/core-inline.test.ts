import { describe, expect, it } from 'vitest';
import { computeInlineDiff } from '../src/core';

describe('computeInlineDiff', () => {
  it('相同文本不产生变化片段', () => {
    const result = computeInlineDiff('const a = 1;', 'const a = 1;');
    expect(result.oldSegments).toEqual([{ text: 'const a = 1;', changed: false }]);
    expect(result.newSegments).toEqual([{ text: 'const a = 1;', changed: false }]);
  });

  it('空文本返回空片段列表', () => {
    const result = computeInlineDiff('', '');
    expect(result.oldSegments).toEqual([]);
    expect(result.newSegments).toEqual([]);
  });

  it('单词替换只标记变化的词', () => {
    const result = computeInlineDiff('const value = 1;', 'const value = 2;');
    const changedOld = result.oldSegments.filter((segment) => segment.changed);
    const changedNew = result.newSegments.filter((segment) => segment.changed);
    expect(changedOld).toEqual([{ text: '1', changed: true }]);
    expect(changedNew).toEqual([{ text: '2', changed: true }]);
  });

  it('片段拼接等于原始行文本', () => {
    const oldText = 'return "hello " + name;';
    const newText = 'return prefix + name.toUpperCase();';
    const result = computeInlineDiff(oldText, newText);
    expect(result.oldSegments.map((segment) => segment.text).join('')).toBe(oldText);
    expect(result.newSegments.map((segment) => segment.text).join('')).toBe(newText);
  });

  it('新增词只出现在新行片段中', () => {
    const result = computeInlineDiff('const prefix = "hello";', 'const prefix = "hello", suffix = "!";');
    expect(result.oldSegments.every((segment) => !segment.changed)).toBe(true);
    expect(result.newSegments.some((segment) => segment.changed)).toBe(true);
  });

  it('相邻同标记 token 合并为单个片段', () => {
    const result = computeInlineDiff('aaa ccc', 'aaa xxx ccc');
    const changedNew = result.newSegments.filter((segment) => segment.changed);
    expect(changedNew).toEqual([{ text: 'xxx ', changed: true }]);
  });

  it('超长行退化为整行变化', () => {
    const oldText = Array.from({ length: 300 }, (_, index) => `token${index}`).join(' ');
    const newText = Array.from({ length: 300 }, (_, index) => `other${index}`).join(' ');
    const result = computeInlineDiff(oldText, newText);
    expect(result.oldSegments).toEqual([{ text: oldText, changed: true }]);
    expect(result.newSegments).toEqual([{ text: newText, changed: true }]);
  });

  it('结果是冻结的，调用方不能篡改', () => {
    const result = computeInlineDiff('a', 'b');
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.oldSegments)).toBe(true);
    expect(Object.isFrozen(result.oldSegments[0])).toBe(true);
  });
});
