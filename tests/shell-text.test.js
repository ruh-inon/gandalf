'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

const { liveText } = require(path.join(__dirname, '..', 'hooks/scripts/shell-text.js'));

// The text is gone from what the rules read, and nothing else moved.
function blanked(cmd, ...texts) {
  const out = liveText(cmd);
  assert.strictEqual(out.length, cmd.length, `same length: ${cmd}`);
  for (const t of texts) assert.ok(!out.includes(t), `"${t}" should be blanked in: ${cmd}\n  got: ${out}`);
  for (let k = 0; k < cmd.length; k++) assert.ok(out[k] === cmd[k] || out[k] === ' ', `only blanks change: ${cmd}`);
  return out;
}
const untouched = (cmd) => assert.strictEqual(liveText(cmd), cmd, cmd);

test('liveText: commands that only print, search or store their text lose it', () => {
  blanked('git commit -m "run terraform apply later"', 'terraform apply');
  blanked('git -C repo commit -m "DROP TABLE users is gone"', 'DROP TABLE');
  blanked('git log --grep="drop table" --oneline', 'drop table');
  blanked("grep -rn 'kubectl delete' docs/ | head -5", 'kubectl delete');
  blanked('rg "helm upgrade" . | sort | uniq -c', 'helm upgrade');
  blanked('echo "git push --force is blocked" && git status', 'git push --force');
  blanked("printf '%s\\n' 'gh pr merge 2'", 'gh pr merge');
  blanked('npm test -- -t "drop table is rejected"', 'drop table');
  blanked('pnpm run test:unit -- -t "truncate table"', 'truncate table');
  blanked('go test ./... -run "Test terraform apply"', 'terraform apply');
  blanked('gh pr create --title "x" --body "then kubectl apply -f k8s/"', 'kubectl apply');
  blanked("echo $'terraform destroy\\n'", 'terraform destroy');
  assert.strictEqual(liveText('git commit -m "a b"'), 'git commit -m "   "');
});

test('liveText: the rest of the command line stays readable', () => {
  const out = blanked('grep -rn "notes on terraform apply" docs && terraform apply -auto-approve', 'notes on');
  assert.ok(out.endsWith('&& terraform apply -auto-approve'));
  assert.ok(blanked('psql -c "SELECT 1" && echo "no drop table here"', 'drop table').startsWith('psql -c "SELECT 1"'));
  // A quoted word with no space is a flag, a path or a refspec: never blanked.
  untouched('git commit -m "terraform-apply"');
  untouched('echo "--force"');
});

test('liveText: text a shell, ssh, a database client or an unknown command gets is left alone', () => {
  for (const c of [
    'bash -c "terraform apply"',
    "sh -c 'kubectl delete ns prod'",
    'ssh host "helm uninstall api"',
    'psql -c "DROP TABLE users"',
    'docker exec db psql -c "DROP TABLE users"',
    'eval "terraform destroy"',
    'sudo grep -rn "DROP TABLE" /var/lib',
    'mytool run "DROP TABLE users"',
    'echo "DROP TABLE users;" | psql',
    'echo "terraform destroy" | sh',
    'grep -rn "x y" . | xargs -I{} sh -c "kubectl delete pod {}"',
    'CMD="git push --force"; $CMD',
    'MSG="terraform apply" git commit -m "x y"',
    'git -c core.pager="sh -c x" log --grep="drop table"',
    "git submodule foreach 'git reset --hard'",
    'git rebase -x "terraform apply" main',
    'gh api graphql -f query="mutation { x y }"',
    'npm run deploy -- "terraform apply"',
    'go test -exec "terraform destroy" ./...',
    'rg --pre "terraform destroy" x .',
    // not on the lists: their config or flags can name a program to run
    'ag "terraform apply" docs/',
    'ack "terraform apply" docs/',
    'echo "terraform apply" | less',
    // somebody's script that happens to share a name
    './grep "terraform apply" docs/',
    'tools/echo "terraform apply"',
    '/tmp/x/printf "terraform apply"',
    'node_modules/.bin/echo "terraform apply"',
  ]) untouched(c);
  blanked('/usr/bin/grep -rn "terraform apply" docs/', 'terraform apply');
  blanked('/opt/homebrew/bin/rg "terraform apply" docs/ | /usr/bin/head -3', 'terraform apply');
  blanked('./node_modules/.bin/jest -t "drop table is rejected"', 'drop table');
  blanked('.venv/bin/pytest -k "drop table"', 'drop table');
});

test('liveText: a flag that hands over a program or a file counts, quoted or not', () => {
  for (const c of [
    'go test "-exec" "sh -c \'terraform destroy\'" ./...',
    "rg '--pre' \"terraform destroy\" x .",
    'rg --pre="terraform destroy" x .',
    'rg --hostname-bin "terraform destroy" x .',
    'cargo test --config "target.x.runner = \'terraform destroy\'"',
    'git log -1 --format="terraform destroy" --output=/tmp/x.sh',
    'git show "--output=/tmp/x.sh" --format="terraform destroy"',
    'git grep -O"sh -c \'terraform destroy\'" x',
    'git grep -nO"terraform destroy" x',
    'git grep --open-files-in-pager="terraform destroy" x',
    'git grep --open="terraform destroy" x',
    'printf -v cmd "terraform destroy"',
    'echo "a b" | sort --compress-program "terraform destroy"',
  ]) untouched(c);
  blanked('git log --oneline --grep="drop table"', 'drop table');
  blanked('git grep -n "drop table" -- src/', 'drop table');
});

test('liveText: a line that can change what a command name means is read whole', () => {
  for (const c of [
    'alias echo="bash -c"\necho "terraform destroy now"',
    "alias -g grep='sh -c'; grep \"terraform destroy\"",
    'eval \'echo() { sh -c "$1"; }\'; echo "terraform destroy"',
    'source ./helpers.sh && echo "terraform destroy"',
    '. ./helpers.sh; echo "terraform destroy"',
    "trap 'echo() { sh -c \"$1\"; }' DEBUG; echo \"terraform destroy\"",
    'builtin alias echo="sh -c"; echo "terraform destroy"',
    'command -v jq && echo "terraform destroy"',
    'exec 3>&1; echo "terraform destroy"',
    'enable -n echo; echo "terraform destroy"',
    'hash -p /tmp/x grep; grep "terraform destroy" f',
    'time alias echo="sh -c"; echo "terraform destroy"',
    'X=1 alias echo="sh -c"; echo "terraform destroy"',
    '"alias" echo="sh -c"; echo "terraform destroy"',
    '\\alias echo="sh -c"; echo "terraform destroy"',
    'a=alias; $a echo="sh -c"; echo "terraform destroy"',
    'aliases[echo]="sh -c"; echo "terraform destroy"',
    '"$TOOL" build && echo "terraform destroy"',
    "e'c'ho \"terraform destroy\"",
  ]) untouched(c);
  // A shell option or a plain variable can't rename a command.
  blanked('set -euo pipefail\necho "terraform destroy comes next"', 'terraform destroy');
  blanked('export CI=1 && git commit -m "docs: terraform destroy"', 'terraform destroy');
  blanked('npm run build && git commit -m "docs: terraform destroy"', 'terraform destroy');
});

test('liveText: "${...}" that runs a command or expands twice is read whole', () => {
  untouched('echo "${ terraform destroy; }"');
  untouched('echo "x ${| terraform destroy; } y"');
  untouched('echo "${(e):-\\$(terraform destroy)} now"');
  blanked('echo "deploying ${SERVICE} to ${STAGE:-staging}, terraform apply next"', 'terraform apply');
});

test('liveText: a command inside quoted text still runs, so it stays', () => {
  assert.ok(blanked('echo "result: $(kubectl delete pod x) done"', 'result:').includes('$(kubectl delete pod x)'));
  assert.ok(blanked('echo "it was `terraform apply` again"', 'it was').includes('`terraform apply`'));
  untouched('$(echo "terraform destroy")');
  untouched('psql -c "$(echo "DROP TABLE users")"');
  untouched('X=$(echo "terraform destroy"); $X');
  // Text printed into text is still text.
  blanked('echo "$(git log --grep="drop table")"', 'drop table');
});

test('liveText: file names given to cat and friends stay readable', () => {
  untouched('cat "my notes/.env"');
  untouched("head -5 'secrets dir/.env.production'");
  untouched('git push origin "refs/heads/a b:refs/heads/main"');
});

test('liveText: a heredoc is text for cat and a script for anything that runs it', () => {
  blanked("git commit -m \"$(cat <<'EOF'\nfix: stop DROP TABLE reaching prod\n\nRun terraform apply after review.\nEOF\n)\"", 'DROP TABLE', 'terraform apply');
  blanked("gh pr create --title \"t\" --body \"$(cat <<EOF\nAfter merge: kubectl apply -f k8s/\nEOF\n)\"", 'kubectl apply');
  blanked("cat > docs/runbook.md <<'EOF'\nRollback: helm upgrade api ./chart\nEOF", 'helm upgrade');
  blanked("mkdir -p docs && cat <<-EOF > docs/a.md\n\tterraform destroy is manual\n\tEOF\nls docs", 'terraform destroy');
  blanked("git commit -F - <<'MSG'\nremove the kubectl delete step\nMSG", 'kubectl delete');
  for (const c of [
    "bash <<'EOF'\nterraform destroy\nEOF",
    'cat <<EOF | psql\nDROP TABLE users;\nEOF',
    'psql <<SQL\nTRUNCATE TABLE sessions;\nSQL',
    "ssh host <<'EOF'\nkubectl delete ns prod\nEOF",
    'cat <<EOF\n$(terraform destroy)\nEOF',
  ]) untouched(c);
  // The body keeps its line breaks, so a rule never reads two lines as one.
  assert.strictEqual(liveText("cat <<'EOF'\na b\nc\nEOF\nls"), "cat <<'EOF'\n   \n \nEOF\nls");
});

test('liveText: text written to a file stays readable when the same line goes on to run something', () => {
  untouched("cat > /tmp/q.sql <<'EOF'\nDROP TABLE users;\nEOF\npsql -f /tmp/q.sql");
  untouched('echo "DROP TABLE users;" > q.sql && sqlite3 app.db < q.sql');
  untouched('echo "terraform destroy -auto-approve" | tee run.sh; sh run.sh');
  untouched('echo "DROP TABLE users;" | sort -o q.sql; psql -f q.sql');
  untouched('echo "DROP TABLE users;" | uniq - q.sql; psql -f q.sql');
  // A test runner runs the test file, and git runs the hook.
  untouched("cat > t.test.js <<'EOF'\nexecSync('terraform destroy')\nEOF\njest t.test.js");
  untouched("cat > test_x.py <<'EOF'\nos.system('terraform destroy')\nEOF\npytest test_x.py");
  untouched("cat > .git/hooks/pre-commit <<'EOF'\nterraform destroy\nEOF\ngit add -A");
  blanked('echo "run terraform apply after review" >> RUNBOOK.md', 'terraform apply');
  blanked('echo "run terraform apply after review" | tee -a RUNBOOK.md | wc -l', 'terraform apply');
  // The note stays readable because git could run it; the commit message on the same line is still only text.
  const noted = blanked('echo "run terraform apply after review" >> RUNBOOK.md && git add RUNBOOK.md && git commit -m "docs: kubectl delete"', 'kubectl delete');
  assert.ok(noted.includes('terraform apply'));
  blanked('npm test -- -t "drop table" 2>&1 | tail -20', 'drop table');
  blanked('grep -rn "DROP TABLE" . > /dev/null; make deploy', 'DROP TABLE');
});

test('liveText: text git or gh keeps stays readable when the same line could read it back and run it', () => {
  // A commit message, a tag, a note, a stash and a PR body outlive the command that stored them.
  untouched('git commit -m "git push --force origin main" && git log -1 --format=%B | sh');
  untouched('git commit -m "DROP TABLE users" && psql -c "$(git log -1 --format=%B)"');
  untouched("git tag -a v9 -m \"terraform destroy\" && git tag -l --format='%(contents)' v9 | bash");
  untouched('git notes add -m "kubectl delete ns prod" && git notes show | sh');
  untouched('git stash push -m "terraform destroy" && git stash list | cut -d: -f3 | sh');
  untouched("git commit -F - <<'EOF'\nterraform destroy\nEOF\ngit log -1 --format=%B | sh");
  untouched('gh pr create --title t --body "terraform destroy" && gh pr view --json body -q .body | sh');
  untouched('git commit -m "terraform destroy" && sh .git/COMMIT_EDITMSG');
  untouched('git commit -m "notes on terraform apply" && terraform apply -auto-approve');
  untouched('git commit -m "fix: stop DROP TABLE reaching prod" && make deploy');
  // A command left running with `&` can read it back whichever side of the commit it was typed on.
  untouched('sleep 5 && git log -1 --format=%B | sh & git commit -m "terraform destroy"');
  // What ran before the commit can't read a message that didn't exist yet.
  blanked('make lint && git commit -m "fix: stop DROP TABLE reaching prod"', 'DROP TABLE');
  blanked('export CI=1 && git commit -m "docs: terraform destroy"', 'terraform destroy');
  // Nothing after these commits runs what it is given, so the message is still only text.
  blanked('git add -A && git commit -m "docs: when git push --force is allowed" && git push origin feat/x', 'git push --force');
  blanked('npm test && git commit -m "fix: stop DROP TABLE reaching prod"', 'DROP TABLE');
  blanked('git commit -m "fix: stop DROP TABLE reaching prod" && git log --oneline | head -3', 'DROP TABLE');
  // A search keeps nothing, so its pattern is text whatever else the line runs.
  blanked('git log --grep "DROP TABLE" | head -3; make build', 'DROP TABLE');
  blanked('git grep -n "terraform destroy" -- docs; make build', 'terraform destroy');
});

test('liveText: when the reader is not sure, the command comes back as written', () => {
  for (const c of [
    'echo "terraform apply',
    "echo 'kubectl delete",
    'echo "x y" $(terraform apply',
    'echo "x y" )',
    'for t in a b; do echo "DROP TABLE $t;"; done | psql',
    'if true; then echo "terraform apply"; fi',
    'while read l; do echo "kubectl delete $l"; done < pods',
    'case $x in a) echo "terraform apply";; esac',
    'deploy() { echo "terraform apply"; }; deploy',
    '{ echo "DROP TABLE users;"; } | psql',
    'echo "x y" > >(sh -c "terraform apply")',
    'diff <(echo "a b") <(echo "c d")',
    'echo "a b" $((1 + 2))',
    'echo "${x:-"terraform apply"}"',
    "cat <<'EOF'\nterraform apply\n",
    'cat <<EOF $(echo a\nb)\nterraform apply\nEOF',
    'echo "a b" ' + '$('.repeat(60) + 'true' + ')'.repeat(60),
  ]) untouched(c);
  assert.strictEqual(liveText(undefined), undefined);
  const long = `echo "a b" ${'x'.repeat(100001)}`;
  assert.strictEqual(liveText(long), long);
});

test('liveText: shell details that would otherwise fool it', () => {
  blanked("git commit -m \"don't run terraform apply\" # it's fine", 'terraform apply');
  blanked('echo "say \\"terraform apply\\" twice"', 'terraform apply');
  blanked('git add -A \\\n  && git commit -m "kubectl delete is next" \\\n  && git push origin feat/x', 'kubectl delete');
  blanked('grep -rn "DROP TABLE" src/ |\n  head -5', 'DROP TABLE');
  blanked('echo "terraform apply" 2>/dev/null >&2', 'terraform apply');
  blanked('( cd docs && grep -rn "helm upgrade" . )', 'helm upgrade');
  untouched('( echo "DROP TABLE users;" ) | psql');
  untouched('( echo "DROP TABLE users;" ) > q.sql; psql -f q.sql');
  untouched('echo \\"terraform apply\\"');
});

test('liveText: never throws, keeps the length and stays fast on odd input', () => {
  // A fixed seed, so a failure can be replayed.
  let seed = 20261209;
  const rnd = (n) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  const parts = ['echo', 'git commit -m', 'grep', 'psql -c', 'cat', '"', "'", '`', '$(', ')', '(', '<<EOF', "<<'EOF'", 'EOF', '\n', ' ', ';', '&&', '|', '>', '<', '&', '\\', '#', '$', '{', '}', 'a b', 'terraform apply', 'x', '-m', '=', '<<<', '>>', '2>&1'];
  for (let round = 0; round < 3000; round++) {
    let cmd = '';
    for (let k = rnd(14) + 1; k > 0; k--) cmd += parts[rnd(parts.length)] + (rnd(3) ? ' ' : '');
    const out = liveText(cmd);
    assert.strictEqual(out.length, cmd.length, JSON.stringify(cmd));
    for (let k = 0; k < cmd.length; k++) assert.ok(out[k] === cmd[k] || out[k] === ' ', JSON.stringify(cmd));
  }
  for (const c of [
    'echo ' + '"a b" '.repeat(15000),
    "git commit -m '" + 'x '.repeat(40000) + "'",
    'echo "' + '$(echo "a b") '.repeat(6000) + '"',
    'grep "a b" f' + ' | grep "c d"'.repeat(7000),
    'echo a' + '; echo "b c" > f'.repeat(5000),
    "cat <<'EOF'\n" + 'line of text\n'.repeat(7000) + 'EOF',
    'echo ' + '${x} '.repeat(15000) + '"a b"',
    'echo "a b" ' + "'".repeat(30001),
    '"'.repeat(60000),
    '`'.repeat(60000),
    'echo "a b" # ' + "it's ".repeat(15000),
  ]) {
    const started = Date.now();
    const out = liveText(c);
    assert.ok(Date.now() - started < 1000, `returned promptly for ${c.slice(0, 30)}...`);
    assert.strictEqual(out.length, c.length);
  }
});
