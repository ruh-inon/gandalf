'use strict';
// What counts as a secret or as personal data. Shared by the edit guard and the memory bank's check,
// so a file the guard would block can't sit in a committed bank unnoticed.

const SECRET_PATTERNS = [
  /-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
  /\bsk-[A-Za-z0-9_-]{32,}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
];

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

const hasSecret = (text) => SECRET_PATTERNS.some((re) => re.test(text));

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

module.exports = { SECRET_PATTERNS, hasSecret, personalData };
