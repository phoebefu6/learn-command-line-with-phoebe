# Agent brief - shared by every fan-out page of learn-command-line-with-phoebe

Internal build document (never linked from an audience page). Filled 2026-10-31 from
`~/.claude/skills/course-builder/references/agent-brief.template.md`. Change a rule in the template
first, then regenerate.

You are writing ONE static HTML session page. No servers, no npm. **If your target file already
exists on disk, do not write it; report that and stop.** Write the file, return its path and one
line of coverage. No HTML in your reply.

## Read first, in this order

1. The template page. Copy its structure, classes, SVG grammar and quiz markup EXACTLY, including
   4 options (A to D) per question:
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-command-line-with-phoebe/courses/01-where-am-i.html`
   For rhythm on a numbers-heavy page, also skim
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-command-line-with-phoebe/courses/06-the-pipe-bench.html`.
2. The source map: every verified fact, its evidence tier, per-session coverage, the canon numbers,
   the seams. Use ONLY its numbers; never invent a statistic or an output; if a fact is missing,
   cut it or teach the uncertainty.
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-command-line-with-phoebe/materials/official-course-map.md`
3. The stylesheet `:root` block for the palette tokens:
   `/Users/phoebe.fu/Documents/claude_work/github_repo/learn-command-line-with-phoebe/assets/style.css`

## Page skeleton (keep every component)

toolbar (crumb EXACTLY "learn-command-line-with-phoebe / Session N of 6", #toggle-all,
#zoom-toggle) · masthead (eyebrow "Learn Command Line with Phoebe · Session N of 6", h1 with one
`<span class="accent">`, .sub, .chip-row with the level chip (🟡 Core for 02 and 03, 🟠 Deeper for 04
and 05), two `.chip.audience`, `.chip.time` "45 min", .agenda a1-a4) · main.wrap · section#intro
(Part 0: kicker, .lede, .legend pills, .callout.win "★ What you walk out with tonight.") · 3 Parts,
each `section.section#part-N` with section-kicker (klabel "Part N · covers ...", h2,
`.tag.concept "N min live"`), a `.lede`, ONE figure, `details.card` accordions (summary:
`.mode.live` or `.mode.self`, title, `.mini`, `.caret ▶`), at least one `.callout.example` with
`span.ex-pill` "Real world" on the page · section#demo-1 Build-along (kicker `.tag.demo "★ 22 min ·
everyone builds"`, .lede, ONE figure, the sandbox `div.cln-sandbox` (see below), then `.steps >
.step`, each with a `.prompt-box.good` carrying a `span.label`) · section#exercise Homework (ol, 4
items) · section#quiz (3 x `.quiz-q data-answer="0-based"`, `p.qtext`, four `button.qopt` "A · ...",
`p.qwhy`; one `p.quiz-score` after the last) · section#official, h2 EXACTLY "What this session
teaches, and where it came from", `.covered > .covered-row` (pill solid ✓ / light ◐ + name + note),
then the `.mono` line EXACTLY "Every fact on this page, and its verification tier, is recorded in
the course's source map." · section.cheat#cheatsheet (h3 "Session N cheat sheet <span>· pin
this</span>", .grid-2 of six .cheat-item) · `.callout.next` with `.nx-pill` "Next session" ·
footer.pagefoot · scripts, in this order:
`<script src="../assets/cln-data.js?v=1"></script>` `<script src="../assets/cln-live.js?v=2"></script>`
`<script src="../assets/app.js?v=1"></script>`.

Head: the template's social meta block with this page's own title/description/url;
`<title>Session N · <Title> - learn command line with phoebe</title>`;
`<link rel="stylesheet" href="../assets/style.css?v=1">`. Nothing else external.

First `details.card` in the FIRST Part is `open`; no other. Sentence case headings. Warm
practitioner voice, concrete, never dry. Inside prompt-boxes escape `&` `<` `>`. 450 to 650 lines is
guidance about depth, never a target.

### The sandbox (build-along)

`<div class="cln-sandbox" data-try="cmd1|cmd2|..."></div>` mounts a simulator terminal with one
persistent shell starting in `~/ferncastle` (tree in the map). Put 4 to 7 suggested commands in
`data-try`, separated by `|` (write `"` as `&quot;`). The simulator knows ONLY: pwd ls cd cat head
tail wc -l cut (-d -f -s) grep (-i -v -c, basic regex) sort (-n -r -u -t -k) uniq -c tr (-d, sets,
[:lower:] [:upper:]) awk (-F, one `pattern {print ...}` rule: fields, NR, NF, + -, comparisons)
join (-t -1 -2) echo rm cp mv mkdir export, pipes, `;`, `&&`, `||`, `> >> <`, VAR=value, $VAR,
${VAR}, ${VAR:?}, quotes, globs. Anything else prints "command not found (not part of the
simulator)". Session 3, 4 and 5 commands that are NOT in it (which, env, chmod, crontab, man, find,
curl, python3, git) go in prompt boxes as commands to read, never as sandbox suggestions, and never
with an invented output: show the command and say what it does, or show output only if the map
records it.
The simulator behaves like bash: it word-splits an unquoted `$VAR` (`wc -l $DATA` with DATA="exports
2018/orders 2018.csv" fails with three errors). zsh does NOT split unquoted parameter expansions by
default (SH_WORD_SPLIT is on only in sh/ksh emulation [R zsh options]); say so wherever you show it.

**Every output you print in a prompt box must be one the sandbox actually prints.** Before writing a
step, run it: `cd /Users/phoebe.fu/Documents/claude_work/github_repo/learn-command-line-with-phoebe
&& node -e 'const fs=require("fs"),vm=require("vm");const c={window:{}};vm.createContext(c);vm.runInContext(fs.readFileSync("assets/cln-data.js","utf8"),c);const a=require("./assets/cln-live.js");const sh=a.newShell(c.window.CLN_DATA);for(const x of process.argv.slice(1)){const r=a.run(sh,x);console.log("$ "+x+"\n"+r.out+r.err.join("\n"))}' 'pwd' 'ls data'`
(each argument is one command, run in order in one shell). Quote only what it prints. Any count
you put in prose must also be in the map's canon or printed by that command.

## Hard rules (a violation is rework)

- NEVER an em dash or en dash, anywhere (prose, code, aria-labels, comments). Hyphen only.
- No meta text: never "this course", "in this course", "the course teaches", "banned here". State
  the professional norm directly with its reason. The two exact estate phrases above are the only
  self-references; "session 5" cross-references are fine.
- Attribution "by Phoebe Fu". Never "built with" a tool.
- Every number comes from the map or from the sandbox command you ran. Constructed things say
  "constructed".
- Contested or missing evidence: teach the disagreement; never resolve what the sources have not.
- Citations in the exact form of the map's appendix; anything marked [Rep] is "reported".
- NEVER "lottery" or "lotteries"; say the mechanism.
- Default to the English word.
- Titles, widget ids and class names must not collide with siblings. Use only the `cln-` widget
  classes that already exist; do not invent new widget classes or ids beyond the figure prefixes.
- **Course-specific:**
  - Code boxes stay LIGHT (the stylesheet's paper tint). Never a black or dark terminal panel,
    never an inline dark background, anywhere.
  - No destructive command is ever shown running on a real path. `rm -rf`, `rm` with a glob, `mv`
    onto an existing name, `> file` over a real file, `find ... -delete`, `chmod -R`: only inside
    the sandbox, on its copy, or as a line to READ with the warning next to it. Never suggest
    trying a dangerous line "to see what happens".
  - Every flag and default you state must be one the map records as read at source (GNU coreutils
    manual, POSIX spec, bash/zsh manuals, cronie/macOS crontab(5), Microsoft WSL). If you need a
    flag the map lacks, either cut it or open the GNU/POSIX page yourself and add a line to your
    reply saying exactly what you read and where (the lead adds it to the map).
  - POSIX-first: macOS zsh and Linux bash. Where Windows differs, one line pointing to WSL.
  - The `uniq -c` padding differs between GNU (7) and BSD/macOS (4); say "your terminal may pad
    differently" when printing it.
  - Ferncastle's rows are derived Olist rows: whenever a page prints rows or counts from them,
    attribute "Brazilian E-Commerce Public Dataset by Olist, CC BY-NC-SA 4.0" nearby (a figure
    note or the step text).
  - Never reteach a seam: git (GitHub for Builders), Python (Learn Python), querying (Learn SQL),
    containers (planned course: name it, no link). Link with absolute URLs.

## Figure grammar (hand-drawn, every figure)

Palette, ONLY these hexes (no invented greys): `#00647D` (accent), `#003E4E` (deep), `#005468`
(mid), `#A6D4DF` (soft), `#E6F3F6` (tint), `#10232A` (ink), `#4B5F66` (muted), `#C2D1D5` (faint),
`#DFE8EA` (hairline), `#FBF8F1` (paper), `#F5F1E8` (code tint), `#3DDB7C` (cursor green, FILL OR
STROKE ONLY, never text), `#0B4D2C` (green ink for text), `#E2F7E9` (green tint) · `#FFFFFF` ·
universal reds `#991B1B` `#FEF2F2` `#FCA5A5` only for a wrong-way or danger panel.

- `<figure class="zoomable">` > `<svg viewBox="0 0 880 H" role="img" aria-label="the data, not
  the shape">` > `<defs>` + `<style>` + content, then `<figcaption>🔍 Click to zoom - takeaway</figcaption>`.
  Grow H, never W.
- Prefix unique per figure, used for every class and id: `c<session><letter>`, e.g. `c2a`, `c2b`,
  `c2c`, `c2d` on page 02.
- `<defs>` holds, with prefix P: a wobble filter `id="PSk"` (`feTurbulence type="fractalNoise"
  baseFrequency="0.02" numOctaves="2" seed="<int>"` + `feDisplacementMap scale="2.4"
  xChannelSelector="R" yChannelSelector="G"`, `x="-3%" y="-3%" width="106%" height="106%"`), a
  hachure pattern `id="PHc"` (7x7 userSpaceOnUse, rotate(-38), one `#00647D` line, opacity .5), an
  open arrowhead `id="PAr"` (path `M1 1 L9 5 L1 9`, fill none, `#10232A` stroke 1.6). ALL shapes sit
  inside ONE `<g filter="url(#PSk)" fill="none" stroke="#10232A" stroke-width="2"
  stroke-linecap="round" stroke-linejoin="round">`; rects carry a tiny rotation (-4 to 4 degrees for
  hand-placed items, under 1 for panels). Fills: white, the tint, the hachure for "the data", and
  cursor green ONLY for the one thing the figure is about. One doodle anchor per figure, simple
  strokes, never a mascot. Text classes: `.PH` 800 12px ink heading · `.PL` 600 12px ink label ·
  `.PS` 400 11px muted · `.PB` 800 11px `#0B4D2C` · `.PV` 800 16-20px `#003E4E` value · `.PA` 700
  11px accent caption · `.PM` 600 11-13px "SF Mono", ui-monospace, Menlo, monospace for commands ·
  `.PN` 400 12px muted note. Hand-stacked items must not overlap as painted rects.
- ALL `<text>` outside any filtered group, sans stack (or the mono stack for commands), never below
  10.5px.
- Fit (owner: `diagram-kit.md`): max chars ≈ (box width - 20) / 7 at 12px, 6.4px/char at 11px,
  about 7px/char for 11px mono and 8px for 13px mono; full-width note under 110 chars; 40px between
  neighbouring point labels; bottom note 22px below the last row, H clears it by 8px. No line, arrow
  or curve may cross a label. When in doubt, shorten.
- Floor: one figure per Part plus one in the build-along. Draw the MECHANISM (bytes flowing through
  a pipe and what each stage drops; the PATH search walking folders left to right; quoting as what
  the shell does to the line before the program sees it; cron's five fields mapped onto a calendar
  and the environment cron hands the script; a man page read top to bottom), never a metaphor
  literally, never decoration.

## Voice and honesty

Every Part gets a real-world story (a familiar pattern, never a named company or a statistic the map
lacks). Constructed cases say "constructed" on the page: Ferncastle, Maren (the analyst), Joss (the
data engineer and his README), the folder tree, the CRLF copy, the folder with a space. The shell in
the page is a simulator: say so where it matters (its sort compares bytes, as LC_ALL=C does).

## Cross-links (absolute URLs)

- Git: https://phoebefu6.github.io/learn-github-for-builders-with-phoebe/
- Python: https://phoebefu6.github.io/learn-python-with-phoebe/
- Querying: https://phoebefu6.github.io/learn-sql-with-phoebe/
- Same questions in a spreadsheet (link from 02): https://phoebefu6.github.io/learn-excel-sheets-with-phoebe/
- Containers: planned, name only ("a containers course is planned on the same shelf")
- Hub: https://phoebefu6.github.io/learn-with-phoebe/

## Footer chain and session titles

01 Where am I? · 02 Pipes and filters · 03 The environment · 04 Scripts and schedules ·
05 The commands other courses assume · 06 The pipe bench
Files: `courses/01-where-am-i.html`, `02-pipes-and-filters.html`, `03-the-environment.html`,
`04-scripts-and-schedules.html`, `05-the-commands-other-courses-assume.html`, `06-the-pipe-bench.html`.
Footer left: "Session N of 6 · learn-command-line-with-phoebe · by Phoebe Fu &nbsp;·&nbsp; 📚 <a href="https://phoebefu6.github.io/learn-with-phoebe/">Learn with Phoebe ↗</a>"
Footer right: "<a href="0(N-1)-....html">← Prev: <title></a> &nbsp;·&nbsp; <a href="0(N+1)-....html">Next: <title> →</a>".

---

## Per-file outlines (02 to 05)

### === FILE: `courses/02-pipes-and-filters.html` === · "Session 2 of 6" · Pipes and filters · 🟡 Core
h1: Pipes and <span class="accent">filters</span>.
Parts: (1) stdin, stdout and the pipe: one program's output becomes the next one's input; the
return status of a pipeline is the last command's unless pipefail [R bash man page]; figure c2a:
bytes flowing left to right through `cat | grep | wc -l`, each box showing what it keeps.
(2) The filters: head/tail (`tail -n +2` skips the header [R]), wc -l (counts newlines; a last
line without one is not counted [R]), cut (fields from 1, default TAB, `-d,`, no CSV quoting
[R]), grep -i -v -c, tr -d; figure c2b: one orders row cut into its 9 fields with field numbers,
showing which `cut -d, -fN` returns which value (use the real header and row 10001 from the map /
page 01 step 4).
(3) Counting per key: sort then uniq -c; uniq detects repeats only when adjacent [R GNU + POSIX];
sort -n -r -t -k -u and the LC_ALL=C advice [R GNU sort]; the traps T1 (spaced/padded IDs), T4
(payment rows), header counted; CRLF: `grep -c '102.90$'` finds 2 in orders.csv and 0 in the CRLF
copy, 2 again after `tr -d '\r' <` [M]; figure c2c: the unsorted vs sorted stream into uniq.
Build-along: in the sandbox, rungs 1 to 4 of the bench ladder with their canon outputs (map), then
the CRLF check; figure c2d: the build-along pipeline growing one command at a time. Link the Excel
course: "the same count, in a spreadsheet". Forward reference: rung 5 and the audit are session 6.
Quiz topics: what `tail -n +2` does; why uniq needs sort; why `grep -c '102.90$'` returns 0 on a
CRLF file. Covered rows: GNU head/tail/wc/cut/sort/uniq/tr, POSIX uniq, bash man page (pipelines).
Cheat sheet: pipe, head/tail, cut, grep flags, sort|uniq -c, header and CRLF.

### === FILE: `courses/03-the-environment.html` === · "Session 3 of 6" · The environment · 🟡 Core
h1: The <span class="accent">environment</span>.
Parts: (1) Variables: `NAME=value`, `$NAME`, `export` makes it visible to programs you start;
`$HOME`, `$PWD`, `$SHELL`; an unquoted empty expansion produces no word [R bash word splitting];
figure c3a: the shell's variable table, what an exported variable carries into a child program.
(2) PATH: a command name with no slash is searched in each folder of $PATH, left to right, first
match wins [R bash command search]; "command not found" means none matched; adding a folder to
PATH in a startup file (.zshrc for zsh, .bashrc for bash: [Rep] unless you read the manuals'
startup-file sections and say so); `which` / `command -v` only as commands to read (not in the
sandbox, outputs never invented); figure c3b: the PATH search walking three folders.
(3) Quoting and locale: single quotes keep every character literal; double quotes keep all but
`$`, backtick, backslash [R bash man page]; `${VAR:?}` refuses an empty value [R]; LC_ALL and why
sort and join must share one locale, LC_ALL=C recommended [R GNU join pre-sorting]; figure c3c:
the same line `echo "$HOME" '$HOME' $HOME` and what the shell hands echo for each.
Build-along: in the sandbox: `echo $HOME`, set and use a variable, `cd "${SCRATCH:?}"` refusing,
`DATA=data/orders.csv` then `wc -l $DATA` and `wc -l "$DATA"`, the unquoted folder-with-a-space
error from a variable; figure c3d: a variable holding "exports 2018" split into two words unquoted.
Quiz topics: why `export`; what "command not found" means about PATH; single vs double quotes.
Covered rows: bash manual (variables, PATH search, word splitting, parameter expansion, quoting),
zsh NOMATCH / SH_WORD_SPLIT (zsh does not split unquoted parameter expansions by default unless
SH_WORD_SPLIT is set: SH_WORD_SPLIT is on only in ksh and sh emulation [R zsh options]; teach that
difference honestly), GNU join pre-sorting (LC_ALL=C).
Cheat sheet: set / use / export, PATH order, quotes, ${VAR:?}, LC_ALL=C, startup files.

### === FILE: `courses/04-scripts-and-schedules.html` === · "Session 4 of 6" · Scripts and schedules · 🟠 Deeper
h1: Scripts and <span class="accent">schedules</span>.
Parts: (1) A script: a file of commands, a first line `#!/bin/bash` (or `#!/bin/sh` for POSIX),
`chmod +x`, run as `./count-orders.sh`; arguments `$1`; exit status 0 = success [R bash man page:
pipeline status; read the exit-status section in the installed `man bash` before quoting any
other wording]; figure c4a: the script file, the shell reading it top to bottom, `$1` filled from
the command line. Scripts are NOT runnable in the sandbox: show them as files to read; the
pipeline inside them can be run in the sandbox.
(2) Failing loudly: `set -e`, `set -u`, `set -o pipefail` [R bash man page, bash 3.2 on macOS:
pipefail "disabled by default"]; why a pipeline's status hides an earlier failure; the
`${VAR:?}` guard from session 6 previewed; figure c4b: a pipeline whose first command fails, the
status with and without pipefail.
(3) cron: five fields minute 0-59, hour 0-23, day of month 1-31, month 1-12, day of week 0-6 with
0 = Sunday (POSIX); cronie also accepts 7 and names [R]; the sixth field runs under sh; `%` becomes
a newline unless escaped [R]; cron sets SHELL=/bin/sh and HOME/LOGNAME from passwd [R], and its
PATH is a default that finds the standard utilities, not your interactive PATH [R POSIX]; output
not redirected is mailed [R]; redirect with `>> log 2>&1`; macOS: cron is supported but its
functionality has been absorbed into launchd [R macOS crontab(5)]; figure c4c: the five fields
mapped onto a week grid for `15 6 * * 1-5` (constructed schedule), and the bare environment the job
receives.
Build-along: write `count-orders.sh` (the rung-5 pipeline taking the file as `$1`, with
`set -eu` and a `${1:?}` guard), run its pipeline in the sandbox to get the canon output, then a
crontab line to READ, never installed by the page: `15 6 * * 1-5 /home/you/bin/count-orders.sh
/home/you/ferncastle/data/orders.csv >> /home/you/ferncastle/logs/count.log 2>&1` (constructed
paths). Figure c4d: the line split into its six fields.
Quiz topics: what `15 6 * * 1-5` means; why a job works in the terminal and fails in cron (PATH);
what pipefail changes. Covered rows: bash man page (set, pipelines), POSIX crontab, cronie
crontab(5), macOS crontab(5).
Cheat sheet: shebang + chmod +x, $1 and ${1:?}, set -euo pipefail, five fields, absolute paths in
cron, >> log 2>&1.

### === FILE: `courses/05-the-commands-other-courses-assume.html` === · "Session 5 of 6" · The commands other courses assume · 🟠 Deeper
h1: The commands other courses <span class="accent">assume</span>.
Parts: (1) Reading help: `man <cmd>` and `<cmd> --help` (GNU), the SYNOPSIS line read as
command [options] arguments, `less` to page (q quits, / searches) [verify each key you print at the
less man page, or cut it]; figure c5a: a man page's sections (NAME, SYNOPSIS, DESCRIPTION, OPTIONS)
with the SYNOPSIS brackets decoded.
(2) Moving files without losing them: `cp`, `mv` (both replace an existing target silently by
default; `-i` asks) , `rm` (no undo; `-i`), `mkdir -p`; `find . -name '*.csv'` to LIST (never with
`-delete` on a real path); verify every flag at the GNU coreutils / POSIX page before printing;
the sandbox supports cp, mv, rm, mkdir, so the build-along runs those on the copy; figure c5b:
`mv a.csv b.csv` when b.csv exists, before and after (the old b.csv is gone).
(3) The setup lines in other courses' READMEs, read for what they touch: `curl -O <url>`
(downloads and WRITES a file), `unzip`, `python3 -m venv .venv` then `source .venv/bin/activate`
(writes a folder, changes PATH for this shell: seam to Learn Python, link it), `git clone <url>`
(writes a folder: seam to GitHub for Builders, link it), `docker run ...` (seam: planned containers
course, name only), `ssh` (named only), Ctrl-C to stop a running command, `history`. Every one gets
a row in a "what it touches" table: reads / writes where / changes your environment / deletes. Do
NOT print outputs for commands the sandbox does not run; figure c5c: the "what it touches" grid for
six README lines.
Build-along: in the sandbox, `mkdir -p backup`, `cp data/orders.csv backup/`, `ls backup`, a `mv`
that silently replaces (on the copy), `rm` on the copy with `ls` first; then classify a constructed
README of six setup lines (prompt box, read only). Figure c5d: the six lines sorted into bins.
Quiz topics: what `mv` does to an existing target; what `source .venv/bin/activate` changes; which
README line writes outside the current folder. Covered rows: GNU coreutils cp/mv/rm/mkdir (read the
invocation pages you cite), POSIX find (read before citing), plus the seams as links.
Cheat sheet: man/--help/less, cp/mv/rm -i, mkdir -p, find to list, what a README line touches,
Ctrl-C.

## Sandbox suggestion buttons (added 2026-10-31 by the main thread)

Separate `data-try` suggestions with ` ;; ` (space, two semicolons, space) so a suggestion can contain a pipe, e.g. `data-try="head -3 data/orders.csv ;; cut -d, -f2 data/orders.csv | sort | uniq -c | head"`. The old `|` separator still works for pipe-free lists.
