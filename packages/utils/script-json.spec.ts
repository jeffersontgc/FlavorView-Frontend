import { describe, expect, it } from 'vitest';
import { serializeJsonForScript } from './script-json';

describe('serializeJsonForScript', () => {
  it('never lets a value close the script element or open markup', () => {
    const value = { name: '</script><script>alert(1)</script>', note: '<!-- & -->' };

    const serialized = serializeJsonForScript(value);

    expect(serialized).not.toMatch(/[<>&]/);
    expect(serialized).toContain('\\u003c/script\\u003e');
  });

  it('round-trips through JSON.parse unchanged', () => {
    const value = { name: 'Café <Ñandú> & Co', lines: 'a\u2028b\u2029c', price: 480 };

    expect(JSON.parse(serializeJsonForScript(value))).toEqual(value);
  });

  it('escapes the line and paragraph separators', () => {
    expect(serializeJsonForScript('a\u2028b\u2029c')).toBe('"a\\u2028b\\u2029c"');
  });
});
