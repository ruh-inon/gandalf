'use strict';
// What counts as a secret or as personal data. Shared by the edit guard and the memory bank's check,
// so a file the guard would block can't sit in a committed bank unnoticed.

const KEY_HEADER = /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/g;
// Access tokens by issuer: [1] the prefix that names the issuer, [2] the random part.
const TOKENS = [
  /\b(AKIA)([0-9A-Z]{16})\b/g,
  /\b(gh[pousr]_)([A-Za-z0-9]{36,})\b/g,
  /\b(xox[baprs]-)([A-Za-z0-9-]{10,})\b/g,
  /\b(sk-)([A-Za-z0-9_-]{32,})\b/g,
  /\b(AIza)([0-9A-Za-z_-]{35})\b/g,
];

// A key header is only a secret with key material after it: a line of base64 within the next few lines, past any
// quotes, indentation or `+` a source file wraps it in. The line break may be a real one or the \n of a JSON or
// .env value. A sentence or a scanner test that names the header has no such line.
function keyFollows(text, from) {
  const lines = text.slice(from, from + 400).split(/\r?\n|\\r\\n|\\n/);
  return lines.some((line) => /^[A-Za-z0-9+/=]{24,}/.test(line.replace(/^[\s"'`+,]+/, '')));
}

// Real tokens are random. One character repeated (ghp_xxxx...) is a filler, and AWS's documented example key
// ids end in EXAMPLE.
const isExample = (prefix, body) => /^(.)\1*$/.test(body) || (prefix === 'AKIA' && body.endsWith('EXAMPLE'));

const EMAIL = /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}\b/g;
// Addresses that are never a person: documentation domains, no-reply senders, git hosts' private aliases.
const NOT_PERSONAL = /@(example\.(com|org|net)|[a-z0-9.-]*\.(example|test|invalid|localhost))$|^(no-?reply|noreply\+?[^@]*)@|@users\.noreply\.github\.com$/i;
const CARD = /\b(?:\d[ -]?){12,18}\d\b/g;

function luhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

function hasSecret(text) {
  for (const m of text.matchAll(KEY_HEADER)) if (keyFollows(text, m.index + m[0].length)) return true;
  for (const re of TOKENS) for (const m of text.matchAll(re)) if (!isExample(m[1], m[2])) return true;
  return false;
}

// Personal data worth a second look: email addresses of people and numbers that pass a card checksum.
function personalData(text) {
  const found = [];
  for (const m of text.matchAll(EMAIL)) if (!NOT_PERSONAL.test(m[0])) found.push('an email address');
  for (const m of text.matchAll(CARD)) {
    const digits = m[0].replace(/\D/g, '');
    if (digits.length >= 13 && digits.length <= 19 && luhn(digits)) found.push('a card number');
  }
  return [...new Set(found)];
}

module.exports = { hasSecret, personalData };
