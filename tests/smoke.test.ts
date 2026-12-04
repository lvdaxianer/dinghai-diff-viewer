import * as entry from '../src/index';
import { describe, expect, it } from 'vitest';

describe('package foundation', () => {
  it('loads the TypeScript library entrypoint', () => {
    expect(entry).toBeDefined();
  });
});
