// JSON for an inline <script> (JSON-LD, a page bootstrap): every character that could end the script element or
// start markup inside it becomes its JSON escape sequence, which JSON.parse turns back into the same text. A dish
// named "</script><script>alert(1)</script>" stays a string. U+2028/U+2029 are escaped for old JavaScript parsers.
// (Shared version of the admin's scan bootstrap serializer, which can switch to it)

const LINE_SEPARATOR = String.fromCodePoint(0x2028);
const PARAGRAPH_SEPARATOR = String.fromCodePoint(0x2029);
const SCRIPT_UNSAFE_CHARACTERS = new RegExp('[<>&' + LINE_SEPARATOR + PARAGRAPH_SEPARATOR + ']', 'g');
const UNICODE_ESCAPE_DIGITS = 4;
const HEX_RADIX = 16;

const toUnicodeEscape = (character: string): string =>
  `\\u${character.charCodeAt(0).toString(HEX_RADIX).padStart(UNICODE_ESCAPE_DIGITS, '0')}`;

export const serializeJsonForScript = (value: unknown): string =>
  JSON.stringify(value).replace(SCRIPT_UNSAFE_CHARACTERS, toUnicodeEscape);
