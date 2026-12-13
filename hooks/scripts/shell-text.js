'use strict';
// Tells text a command only carries (a commit message, a search pattern, a heredoc saved to a file) from text
// a shell will run. liveText(cmd) returns cmd with the first kind blanked to spaces, same length, so the shell
// rules stop firing on words that are only being talked about. Spaces, because any other filler can fuse with
// the word next to it: "said `git push -f`ok" must leave `-f` standing alone.
//
// It leans one way on purpose. Text is blanked only inside a pipeline where every command is on the short lists
// below, none of which run what they are given. `bash -c "..."`, `ssh host "..."`, `psql -c "..."` and any
// command this file doesn't know stay exactly as written. So does the whole command line when the reader can't
// be sure it read it right (an open quote, a loop, `case`, process substitution) or when something on it can
// change what a command name means (`alias`, `eval`, `source`). A rule then reads what it read before this
// file existed. Two kinds of text outlive their command, so they are only text when nothing else on the line
// could pick them up and run them: text saved to a file, and text git or gh keeps (a commit message, a PR body).

const LIMIT = 100000;
const DEPTH = 40;

// Commands whose quoted arguments are text to print or search for. They run nothing, not even a file.
const TEXT = new Set(['echo', 'printf', 'grep', 'egrep', 'fgrep', 'rg']);
// Commands that run nothing they are given. Their quoted arguments are file names, which the rules still read.
const PLAIN = new Set(['cat', 'head', 'tail', 'tee', 'wc', 'sort', 'uniq', 'cut', 'tr', 'ls', 'cd', 'pwd', 'mkdir', 'touch', 'true']);
// Test runners match their quoted arguments against test names. git and gh store theirs as a message. None of
// them runs the text, but all of them can run a file: a test, a package script, a git hook.
const TEST_RUNNERS = new Set(['jest', 'vitest', 'mocha', 'pytest']);
const TEST_SCRIPTS = new Set(['npm', 'yarn', 'pnpm', 'bun']);
const GIT_TEXT = new Set(['commit', 'log', 'grep', 'tag', 'notes', 'stash', 'merge', 'show', 'diff', 'shortlog']);
const GIT_PLAIN = new Set(['add', 'status', 'push', 'pull', 'fetch', 'switch', 'checkout', 'branch', 'restore', 'rev-parse']);
const GH_TEXT = new Set(['pr create', 'pr edit', 'pr comment', 'issue create', 'issue edit', 'issue comment']);
// The git commands above that keep their text where a later command can read it back. gh keeps all it is given.
const GIT_KEEPS = new Set(['commit', 'tag', 'notes', 'stash', 'merge']);

const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*\+?=/;
// A flag that hands one of the commands above a program to run or a file to write: go test -exec, rg --pre,
// cargo --config, git log --output, git grep --open-files-in-pager (git takes any unique start of a long flag).
const NOT_ONLY_TEXT = /^--?(?:exec|toolexec|pre|hostname-bin|config|output|compress-program)(?:=|$)|^--op/;
// Loops, conditions, functions and brace groups: where their output goes is decided far from the text.
const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'fi', 'for', 'while', 'until', 'do', 'done', 'case', 'esac', 'select', 'function', 'coproc', '{', '}']);
// Shell builtins that can change what a command name means for the rest of the line, or run text later in this
// shell. After `alias echo=...`, echo may not be echo.
const REDEFINES = new Set(['alias', 'eval', 'source', '.', 'trap', 'builtin', 'command', 'exec', 'enable', 'disable', 'hash', 'rehash', 'unhash', 'noglob', 'nocorrect', 'emulate', 'autoload', 'functions', 'zmodload', 'zcompile', 'fc', 'mapfile', 'readarray']);
// Words a shell allows in front of a command that leave it the same command.
const PREFIXES = new Set(['time', '!', '-']);
const NOT_A_FILE = /^\/dev\/(?:null|stdout|stderr|tty)$/;

class Unsure extends Error {}
const unsure = () => {
  throw new Unsure();
};

// The git subcommand, past the options that only say where the repo is. null for -c (it can set a pager or an
// alias to any program) and for anything else it doesn't recognise.
function gitSubcommand(args) {
  for (let k = 0; k < args.length; k++) {
    const { lit, bare } = args[k];
    if (lit === '-C' || lit === '--git-dir' || lit === '--work-tree') k++;
    else if (lit === '--no-pager' || lit === '-P' || /^--(?:git-dir|work-tree)=/.test(lit)) continue;
    else return bare && !lit.startsWith('-') ? lit : null;
  }
  return null;
}

// A command's name when it is typed bare or by a system path. `./grep` and `tools/echo` are somebody's script.
const SYSTEM_BIN = /^(?:(?:\/usr(?:\/local)?|\/opt\/homebrew)?\/s?bin\/)?([^/]+)$/;
const nameOf = (word) => (SYSTEM_BIN.exec(word.lit) || [])[1] || '';
// A test runner is also started from the project's own tools folder.
const LOCAL_BIN = /^(?:\.\/)?(?:node_modules\/\.bin|\.?venv\/bin)\/([^/]+)$/;

// What one command in a pipeline does with quoted text: 'text' (carries it), 'plain' (runs nothing) or 'runs'.
function kindOf(seg) {
  if (seg.group) return seg.words.length ? 'runs' : 'plain';
  const [head, ...args] = seg.words;
  if (!head) return 'plain';
  // A flag counts whether or not it was typed in quotes, so flags are read from the whole word.
  if (!head.bare || ASSIGNMENT.test(head.lit) || args.some((a) => NOT_ONLY_TEXT.test(a.val))) return 'runs';
  const name = nameOf(head);
  const first = args[0] && args[0].bare ? args[0].lit : '';
  const second = args[1] && args[1].bare ? args[1].lit : '';
  // printf -v sets a shell variable.
  if (name === 'printf') return args.some((a) => /^-v/.test(a.val)) ? 'runs' : 'text';
  if (TEXT.has(name) || TEST_RUNNERS.has(name) || TEST_RUNNERS.has((LOCAL_BIN.exec(head.lit) || [])[1])) return 'text';
  if (PLAIN.has(name)) return 'plain';
  if (name === 'git') {
    const sub = gitSubcommand(args);
    // git grep -O<pager> opens the matches in a program.
    if (sub === 'grep' && args.some((a) => /^-[A-Za-z0-9]*O/.test(a.val))) return 'runs';
    return GIT_TEXT.has(sub) ? 'text' : GIT_PLAIN.has(sub) ? 'plain' : 'runs';
  }
  if (name === 'gh') return GH_TEXT.has(`${first} ${second}`) ? 'text' : 'runs';
  if (TEST_SCRIPTS.has(name)) return first === 'test' || first === 't' || (first === 'run' && second.startsWith('test')) ? 'text' : 'runs';
  if (name === 'go' || name === 'cargo') return first === 'test' ? 'text' : 'runs';
  return 'runs';
}

// True when the command can't run a file either: the print, search and list commands, but not git (hooks) or a
// test runner (tests).
const runsNoFile = (seg) => seg.kind !== 'runs' && (!seg.words.length || TEXT.has(nameOf(seg.words[0])) || PLAIN.has(nameOf(seg.words[0])));

// True when git or gh keeps the text it is given: a commit message, a tag, a note, a stash, a PR body.
function keepsText(seg) {
  const [head, ...args] = seg.words;
  if (!head || !head.bare) return false;
  const name = nameOf(head);
  return name === 'gh' || (name === 'git' && GIT_KEEPS.has(gitSubcommand(args)));
}

// True when the command saves what it is given into a file it names itself, with no `>` to show it.
function writesAFile(seg) {
  const [head, ...args] = seg.words;
  if (!head || !head.bare) return false;
  const name = nameOf(head);
  if (name === 'tee') return true;
  if (name === 'sort') return args.some((a) => /^-[A-Za-z0-9]*o|^--o/.test(a.val));
  if (name === 'uniq') return args.filter((a) => !a.val.startsWith('-') || a.val === '-').length > 1;
  return false;
}

// True when the command can change what a later command name means in this shell, or is one this file can't
// name: `"$tool" x`, `\alias`, `e'c'ho`.
function redefines(seg) {
  let k = 0;
  while (k < seg.words.length && (ASSIGNMENT.test(seg.words[k].lit) || (seg.words[k].bare && PREFIXES.has(seg.words[k].lit)))) k++;
  const head = seg.words[k];
  if (!head) return false;
  return !head.bare || REDEFINES.has(head.lit) || /^[A-Za-z_][A-Za-z0-9_]*\[/.test(head.lit);
}

// Reads the command into pipelines. Each holds its commands, the quoted text and heredoc bodies found in it, and
// the pipeline it sits inside when it came from $(...), backticks or ( ... ).
function read(src) {
  const n = src.length;
  const pipes = [];
  let i = 0;
  let waiting = 0; // heredocs whose body hasn't started yet, at any depth
  let background = false; // a lone `&` leaves a command running beside the rest of the line

  function list(closer, depth, parent) {
    if (depth > DEPTH) unsure();
    let pipe;
    let seg;
    let word = null;
    let target = null; // the next word names a redirect's file: 'out', 'dup' (>&) or 'in'
    let pending = [];
    const newSeg = () => {
      seg = { words: [], group: false };
      pipe.segs.push(seg);
    };
    const newPipe = () => {
      pipe = { parent, segs: [], spans: [], writes: false };
      pipes.push(pipe);
      newSeg();
    };
    // lit: the characters typed outside quotes. val: those plus quoted text, to read a flag by. bare: no quote,
    // escape or expansion anywhere in the word.
    const begin = () => {
      if (!word) word = { lit: '', val: '', bare: true, spans: pipe.spans.length };
      return word;
    };
    const end = () => {
      if (!word) return;
      const w = word;
      word = null;
      if (target) {
        // A file name, not an argument. Its quotes are never text.
        pipe.spans.length = w.spans;
        const fd = target === 'dup' && w.bare && /^(?:\d+|-)$/.test(w.lit);
        if (target !== 'in' && !fd && !(w.bare && NOT_A_FILE.test(w.lit))) pipe.writes = true;
        target = null;
      } else {
        if (!seg.words.length && w.bare && KEYWORDS.has(w.lit)) unsure();
        seg.words.push(w);
      }
    };
    const stop = () => {
      end();
      target = null;
    };
    const span = (from, to) => {
      if (to > from) pipe.spans.push({ from, to, seg, heredoc: false });
    };
    // A redirect may carry the number of the stream it moves (2>, 0<).
    const dropStreamNumber = () => {
      if (word && word.bare && /^\d+$/.test(word.lit)) word = null;
      else end();
    };

    const heredoc = () => {
      end();
      i += 2;
      const strip = src[i] === '-';
      if (strip) i++;
      while (src[i] === ' ' || src[i] === '\t') i++;
      let delim = '';
      let quoted = false;
      for (; i < n; i++) {
        const c = src[i];
        if (c === "'" || c === '"') {
          const close = src.indexOf(c, i + 1);
          if (close < 0) unsure();
          delim += src.slice(i + 1, close);
          quoted = true;
          i = close;
        } else if (c === '\\') {
          quoted = true;
          delim += src[++i] || '';
        } else if (/[\s;&|<>()`]/.test(c)) {
          break;
        } else {
          delim += c;
        }
      }
      if (!delim) unsure();
      pending.push({ delim, strip, quoted, seg, pipe });
      waiting++;
    };
    // Called just past a newline: each waiting heredoc's body runs to the line that is only its delimiter.
    const bodies = () => {
      for (const h of pending) {
        const from = i;
        for (;;) {
          if (i >= n) unsure();
          let eol = src.indexOf('\n', i);
          if (eol < 0) eol = n;
          const line = src.slice(i, eol);
          if ((h.strip ? line.replace(/^\t+/, '') : line) === h.delim) {
            // With a bare delimiter the shell expands the body, so a command inside it runs.
            if (!h.quoted && /\$\(|`/.test(src.slice(from, i))) unsure();
            if (i > from) h.pipe.spans.push({ from, to: i, seg: h.seg, heredoc: true });
            i = Math.min(eol + 1, n);
            break;
          }
          i = eol + 1;
        }
        waiting--;
      }
      pending = [];
    };

    newPipe();
    for (;;) {
      if (i >= n) {
        if (closer || pending.length) unsure();
        end();
        return;
      }
      const c = src[i];
      if (c === closer) {
        end();
        if (pending.length) unsure();
        i++;
        return;
      }
      switch (c) {
        case ' ':
        case '\t':
          end();
          i++;
          break;
        case '\n':
          stop();
          i++;
          if (pending.length) {
            bodies();
            newPipe();
          } else if (waiting) {
            unsure();
          } else if (seg.words.length || seg.group || pipe.segs.length === 1) {
            newPipe();
          } // else a line break right after `|`: the pipeline goes on
          break;
        case ';':
          if (src[i + 1] === ';') unsure();
          stop();
          i++;
          newPipe();
          break;
        case '&':
          if (src[i + 1] === '>') {
            end();
            i += src[i + 2] === '>' ? 3 : 2;
            target = 'out';
          } else {
            stop();
            if (src[i + 1] !== '&') background = true;
            i += src[i + 1] === '&' ? 2 : 1;
            newPipe();
          }
          break;
        case '|':
          stop();
          if (src[i + 1] === '|') {
            i += 2;
            newPipe();
          } else {
            i += src[i + 1] === '&' ? 2 : 1;
            newSeg();
          }
          break;
        case '>':
          if (src[i + 1] === '(') unsure();
          dropStreamNumber();
          i++;
          if (src[i] === '>') i++;
          if (src[i] === '|') i++;
          target = 'out';
          if (src[i] === '&') {
            i++;
            target = 'dup';
          }
          break;
        case '<':
          if (src[i + 1] === '(') unsure();
          if (src[i + 1] === '<' && src[i + 2] === '<') {
            end();
            i += 3; // a here-string: the next word is this command's input
          } else if (src[i + 1] === '<') {
            heredoc();
          } else {
            dropStreamNumber();
            i++;
            if (src[i] === '&') i++;
            target = 'in';
            if (src[i] === '>') {
              i++;
              target = 'out';
            }
          }
          break;
        case '(':
          // Mid-command this is a function definition, an array or a glob: not ours to judge.
          if (word || seg.words.length || seg.group) unsure();
          seg.group = true;
          i++;
          list(')', depth + 1, pipe);
          break;
        case ')':
          unsure();
          break;
        case '#':
          if (word) {
            word.lit += c;
            i++;
          } else {
            const eol = src.indexOf('\n', i);
            i = eol < 0 ? n : eol;
          }
          break;
        case '\\':
          if (src[i + 1] === '\n') {
            i += 2;
          } else {
            begin().bare = false;
            word.lit += src[i + 1] || '';
            word.val += src[i + 1] || '';
            i += 2;
          }
          break;
        case "'": {
          begin().bare = false;
          const close = src.indexOf("'", i + 1);
          if (close < 0) unsure();
          span(i + 1, close);
          word.val += src.slice(i + 1, close);
          i = close + 1;
          break;
        }
        case '"': {
          const w = begin();
          w.bare = false;
          i++;
          let from = i;
          for (;;) {
            if (i >= n) unsure();
            const d = src[i];
            if (d === '\\') {
              i += 2;
            } else if (d === '"') {
              span(from, i);
              w.val += src.slice(from, i);
              i++;
              break;
            } else if (d === '`' || (d === '$' && src[i + 1] === '(')) {
              // A command inside the quotes runs whatever is around it. Read it as its own list.
              if (d === '$' && src[i + 2] === '(') unsure();
              span(from, i);
              w.val += src.slice(from, i);
              i += d === '`' ? 1 : 2;
              list(d === '`' ? '`' : ')', depth + 1, pipe);
              from = i;
            } else if (d === '$' && src[i + 1] === '{' && /[\s|(]/.test(src[i + 2] || '')) {
              // "${ cmd; }" runs cmd in newer shells, and zsh's "${(e)...}" expands its text a second time.
              unsure();
            } else {
              i++;
            }
          }
          break;
        }
        case '`':
          begin().bare = false;
          i++;
          list('`', depth + 1, pipe);
          break;
        case '$': {
          begin().bare = false;
          const next = src[i + 1];
          if (next === '(') {
            if (src[i + 2] === '(') unsure();
            i += 2;
            list(')', depth + 1, pipe);
          } else if (next === "'") {
            let close = i + 2;
            while (close < n && src[close] !== "'") close += src[close] === '\\' ? 2 : 1;
            if (close >= n) unsure();
            span(i + 2, close);
            word.val += src.slice(i + 2, close);
            i = close + 1;
          } else if (next === '{') {
            const close = src.indexOf('}', i + 2);
            if (close < 0 || /["'`$\\{]/.test(src.slice(i + 2, close))) unsure();
            i = close + 1;
          } else {
            i++; // $name, $?, or the $ of $"..."
          }
          break;
        }
        default:
          begin().lit += c;
          word.val += c;
          i++;
      }
    }
  }

  list(null, 0, null);
  return { pipes, background };
}

function blank(src) {
  const { pipes, background } = read(src);
  for (const p of pipes) {
    for (const seg of p.segs) {
      if (redefines(seg)) unsure();
      seg.kind = kindOf(seg);
      if (writesAFile(seg)) p.writes = true;
    }
    p.calm = p.segs.every((seg) => seg.kind !== 'runs');
  }
  // Text saved to a file can be run by the next command on the line (`cat > q.sql <<EOF ...; psql -f q.sql`,
  // a test file and then the test runner, a git hook and then a commit), so it is only text when nothing on
  // the whole line can run a file.
  const nothingRunsAFile = pipes.every((p) => p.segs.every(runsNoFile));
  const carriesText = (p) => p.calm && (nothingRunsAFile || !p.writes) && (!p.parent || carriesText(p.parent));
  // Text git or gh keeps can be read back out by a later command on the line
  // (`git commit -m "..." && git log -1 --format=%B | sh`), so it is only text when nothing that starts after
  // it runs what it is given. A command left running with `&` is still there, so then nothing on the line may.
  const runsAfter = (k) => pipes.some((p, at) => !p.calm && (background || at > k));

  const cuts = [];
  pipes.forEach((p, k) => {
    if (!p.spans.length || !carriesText(p)) return;
    const readBack = runsAfter(k);
    for (const s of p.spans) {
      if (readBack && keepsText(s.seg)) continue;
      // A quoted word with no space in it is a flag, a path or a refspec, never a sentence. It stays.
      if (s.heredoc || (s.seg.kind === 'text' && /\s/.test(src.slice(s.from, s.to)))) cuts.push(s);
    }
  });
  if (!cuts.length) return src;
  cuts.sort((a, b) => a.from - b.from);
  const out = [];
  let at = 0;
  for (const s of cuts) {
    // A heredoc keeps its line breaks, so a rule never reads two commands as one.
    out.push(src.slice(at, s.from), src.slice(s.from, s.to).replace(s.heredoc ? /[^\n]/g : /[^]/g, ' '));
    at = s.to;
  }
  out.push(src.slice(at));
  return out.join('');
}

// The command with carried text blanked, or the command as written when there is nothing to blank, it is too
// long to read in time, or anything at all goes wrong.
function liveText(cmd) {
  if (typeof cmd !== 'string' || cmd.length > LIMIT || !/["'`]|<</.test(cmd)) return cmd;
  try {
    return blank(cmd);
  } catch {
    return cmd;
  }
}

module.exports = { liveText };
