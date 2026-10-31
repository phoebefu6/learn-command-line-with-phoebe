# Official course map - learn-command-line-with-phoebe ("Command Line for Data People")

Internal build document (never linked from an audience page). By Phoebe Fu. Skeleton approved
2026-10-31. Single track, 6 sessions of 45 minutes, session 6 = the bench. Bucket `prog`.
Re-verify the GNU coreutils version and the Microsoft WSL page before delivery (both move).

## Evidence tiers

- **[R] read at source** - fetched and read on 2026-10-31 (URL in the appendix), or read in the
  installed manual page on the build machine (named as such).
- **[Rep] reported** - named or summarised by a source we did not read at its own source; the page
  must say "reported".
- **[C] constructed** - Ferncastle, its people, its folder tree and the two fixtures. Never a
  measurement.
- **[M] measured** - computed by the bench engine on the real derived rows and reproduced by the
  Python reference (and, for the pipelines, by a real shell on a scratch copy).

## The running case (constructed)

**Ferncastle** is a CONSTRUCTED online kitchenware shop: the same case and the same order export as
the sibling course learn-excel-sheets-with-phoebe, now as CSV files in a constructed folder tree.
People (constructed): **Maren**, the analyst who has been sent the export and has never opened a
terminal; **Joss**, the data engineer whose README says "just run these three commands". Every page
says "constructed" when it uses them.

Rows: derived, masked rows of the Olist Brazilian E-Commerce Public Dataset (Kaggle,
olistbr/brazilian-ecommerce), licence CC BY-NC-SA 4.0 [Rep: licence as recorded in the sibling's
builder header `learn-excel-sheets-with-phoebe/materials/build-ferncastle.py`; re-verify against the
sibling's course map once it exists]. Attribution and licence are printed on every widget that
shows rows. No original IDs, no review text, no zip codes; money in BRL with two decimals.

Shared files (written by the sibling's builder, never edited here), `materials/ferncastle/`:

| File | Lines (incl. header) | sha256 (2026-10-31) |
|---|---|---|
| orders.csv | 1,566 | ff80bab7b269884ddb824a0a6c77cfefbfbb4c8f7d49ed328b0898b6bc4221bf |
| customers.csv | 1,371 | ba9bad82d390b572891c4891bbb7c7975a622b8dbf724c5d214d6ac3aaca57ce |
| items.csv | 1,750 | 1892f67b4993e89cb01086b3fafeef290d5ba3ba0b46b639df2cc8a68d6fbb43 |

orders.csv columns: order_id, customer_id, purchase_date, estimated_date, delivered_date,
payment_seq, payment_type, payment_value, order_value. No quoted fields, no commas inside fields
(checked: every orders line has 9 fields, customers 3, items 5), so `cut -d,` is safe ON THESE
FILES; say on the page that a real CSV with quoted commas breaks `cut` (GNU cut has no CSV mode [R]).

Planted traps (the sibling's, [C] by construction on real rows):
- T1 customer_id sometimes text: zero-padded (`03082`) or trailing space (`7060 `): 94 of 1,565
  data rows [M].
- T2 delivered_date is day-first text DD/MM/YYYY; the other two dates are ISO.
- T3 customers.csv is not sorted by customer_id.
- T4 one row per PAYMENT, so 57 order_id values repeat (1,565 rows, 1,508 distinct orders) [M].

Our constructed fixtures (derived from the real rows by a stated rule, never invented rows), built
in the simulator at load:
- `fixtures/orders-crlf.csv` = orders.csv with every line ending rewritten CR LF.
- `exports 2018/orders 2018.csv` (a folder AND a file name with a space) = header + every row whose
  purchase_date starts 2018: 878 rows [M].
- `tmp/scratch-1.txt`, `tmp/scratch-2.txt` = first 3 and last 3 lines of orders.csv (what a
  pipeline left behind).

Simulator tree: `/home/you/ferncastle/{README.txt, data/, fixtures/, exports 2018/, tmp/}`, start
directory `~/ferncastle`, `$HOME` = `/home/you`.

## Canon (measured 2026-10-31; node engine = Python reference = real shell)

Agreement: `python3 -I materials/compare-ladder.py <repo>` compared **90 values, 0 disagreements**
(exit 0); `--plant` (one number x 1.001) reports 1 disagreement and exits 1. The same pipelines run
in a real shell (macOS zsh, BSD tools, LC_ALL=C) on a scratch copy printed the same counts; only
the `uniq -c` padding differs (BSD pads the count to 4 columns, GNU to 7). selfTest() passes and
fails on its planted fault (reversed sort output).

The question: **how many orders did each customer place, and who is top?**
Audited answer (csv module, one row per order, customer_id trimmed and read as a number):
customer **8683 with 10 orders**; then three customers with 4 (7876, 7762, 1706); 1,508 orders,
1,370 customers.

| Rung | Pipeline (run from ~/ferncastle) | Prints |
|---|---|---|
| 1 cat \| grep | `cat data/orders.csv \| grep 8683 \| wc -l` | **10** lines mention 8683 |
| 2 + cut | `cut -d, -f2 data/orders.csv \| grep -c '^8683$'` | **9** rows whose customer_id is exactly 8683 |
| 3 + sort \| uniq -c | `cut -d, -f2 data/orders.csv \| sort \| uniq -c \| sort -rn \| head -5` | 9 8683 · 7 8163 · 6 4382 · 5 1706 · 4 7876; **1,566** lines counted (header included) |
| 4 + tail -n +2 | `tail -n +2 data/orders.csv \| cut -d, -f2 \| sort \| uniq -c \| sort -rn \| head -5` | same top five; **1,565** lines counted |
| 5 cleaned | `tail -n +2 data/orders.csv \| cut -d, -f1,2 \| tr -d ' ' \| awk -F, '{print $1","$2+0}' \| sort -u \| cut -d, -f2 \| sort \| uniq -c \| sort -rn \| head -5` | **10 8683 · 4 7876 · 4 7762 · 4 1706 · 3 9805**; **1,508** counted = audited |

Stage counts for rung 5 (canon key `rungs.r5.stages`, printed in the bench's last tile): 1,565
lines after tail, cut, tr and awk; **1,508** after `sort -u` (one line per order); **1,370** after
`uniq -c` (one line per customer); 5 after head. Page 01's sandbox counts: `wc -l data/*.csv`
prints 1371, 1750, 1566 and 4687 total; `"exports 2018/orders 2018.csv"` has 879 lines (878 rows +
header); `head -100 ... > tmp/sample.csv` then `rm -rf tmp/*` removes 3 files in the sandbox.

Rung 1's 10 equals the audited 10 for a fragile reason: customer 8683 paid each of its 10 orders
in one payment, one of its rows carries the trailing-space ID `8683 ` (order 10250), and no other
field in the file happens to contain the digits 8683; grep matched all ten as substrings. Rung 2
drops to 9 because `^8683$` misses the spaced row. A right-looking number from a fragile pipeline
proves nothing. Rung 3 ranks 8163 second with 7 rows; 8163 has fewer orders
(payment rows inflate it). Ties at 4 print in reverse byte order (7876, 7762, 1706) because
`sort -r` also reverses GNU's last-resort whole-line comparison [R GNU sort].

**Anti-lever** (`cd $SCRATCH && rm -rf *`, started in ~/ferncastle/tmp, SCRATCH never set, run on a
COPY): `cd` with no argument goes to $HOME [R bash: HOME is "the default for the cd builtin
command"], so the glob matches everything there: **8 files removed (7,139 lines of data)**, against
**2** intended. The safe form `cd "${SCRATCH:?}" && rm -rf ./*` stops with
"SCRATCH: parameter null or not set" and removes **0** [R bash `${parameter:?word}`].

**Break button** (`tail -n +2 data/orders.csv | cut -d, -f1,2 | sort -u | cut -d, -f2 | uniq -c |
sort -rn | head -5`: no clean, and uniq straight after a sort on a different key): top line becomes
**2 9805** (false); customer 8683 arrives as **10 separate lines of 1**. Without the sort only: 10
lines, largest 1. Without the clean only: 2 lines, largest 9. Reason named on the widget: uniq
merges only identical, adjacent lines [R POSIX + GNU uniq]; sort right before uniq; clean the key;
pin LC_ALL=C for a reproducible order [R GNU sort footnote, GNU join pre-sorting].

**The Ferncastle questions, pipe vs spreadsheet** (Excel canon = the sibling's reference run,
`truth` block, read 2026-10-31):

| Question | Pipe (this bench) | Excel course canon |
|---|---|---|
| Distinct orders | 1,508 | 1,508 |
| Distinct customers | 1,370 | 1,370 |
| Late orders (delivered date after estimated date) | 109 of 1,508 | 109 of 1,508 |
| Late share | 7.23% | 7.23% |
| Orders per state, top 5 | SP 645 · RJ 221 · MG 183 · RS 85 · SC 69 | not asked (Excel asks revenue: SP R$ 80,469.61) |
| Join with customers.csv NOT sorted first | 7 of 1,508 orders matched | (Excel's version of T3 is the approximate-match lookup) |

Late pipeline: `tail -n +2 data/orders.csv | cut -d, -f1,4,5 | sort -u | tr '/' ',' | awk -F,
'{print ($5"-"$4"-"$3 > $2)}' | sort | uniq -c` prints `1399 0` and `109 1`. Inside awk's print an
unparenthesised `>` is a redirection to a file; the parentheses make it a comparison.

Fixtures: CRLF copy has 1,566 lines; `grep -c '102.90$'` finds 2 in orders.csv and **0** in the
CRLF copy (the line ends in a carriage return, so `$` never sits after the 0); after
`tr -d '\r' <` it finds 2 again (BSD grep agreed on the scratch copy). `wc -l exports 2018/orders
2018.csv` without quotes fails (exit 1): three arguments, none of them the file.

Every number a page quotes must be one of the above. If a page needs another number, add it to the
engine's canon and the reference, re-run compare-ladder, then quote it.

## Per-session coverage

Ids/slugs (estate grep 2026-10-31: no collisions for these titles, `cln`, or "Ferncastle"):

| # | Title (exact) | File | Level |
|---|---|---|---|
| 01 | Where am I? | courses/01-where-am-i.html | 🟢 |
| 02 | Pipes and filters | courses/02-pipes-and-filters.html | 🟡 |
| 03 | The environment | courses/03-the-environment.html | 🟡 |
| 04 | Scripts and schedules | courses/04-scripts-and-schedules.html | 🟠 |
| 05 | The commands other courses assume | courses/05-the-commands-other-courses-assume.html | 🟠 |
| 06 | The pipe bench | courses/06-the-pipe-bench.html | 🔴 |

### 01 Where am I? (hand-authored)
Terminal vs shell vs prompt; macOS default shell is zsh for new accounts since macOS 10.15 [R Apple];
Linux distributions usually bash [Rep, general]; Windows: run a Linux environment through WSL [R
Microsoft, one line]. pwd / ls / cd; absolute vs relative paths; `~`, `.`, `..`; HOME is the default
for cd [R bash]. Reading a command before running it: command, options, arguments, and what it
TOUCHES (reads only / writes / deletes). Spaces in names: unquoted words split [R bash word
splitting]; quoting preserves the literal value [R bash man page, quoting]. A glob that matches
nothing: bash leaves the word unchanged unless nullglob/failglob [R bash]; zsh prints an error
(NOMATCH, on by default in zsh emulation) [R zsh options]. Build-along: walk the Ferncastle tree,
count lines with `wc -l`, read three commands from Joss's README and classify what each touches.

### 02 Pipes and filters (fan-out)
stdin/stdout and `|`; the return status of a pipeline is the last command's unless pipefail [R bash
man page]. head/tail (`tail -n +2` skips the first line [R GNU tail]); wc -l counts newline
characters, a last line without one is not counted [R GNU wc]; cut fields are numbered from 1,
default delimiter TAB, lines with no delimiter print whole unless -s [R GNU cut]; grep -i -v -c;
sort -n -r -t -k -u, fields from 1, locale collation, LC_ALL=C advice [R GNU sort]; uniq detects
repeats only when adjacent, sort first or `sort -u` [R GNU uniq, POSIX uniq]; tr -d, translation
[R GNU tr]. Header handling, CRLF (fixture numbers above), the T1/T4 traps. Rungs 1-4 previewed;
canon numbers only. Link the Excel sibling: same question in a spreadsheet.

### 03 The environment (fan-out)
Shell variables vs environment variables, `export`, `$HOME`, `PATH` and how a command name is found
(searches each element of $PATH for an executable [R bash command search]), `which`/`command -v`
[Rep unless read], quoting: single quotes keep every character literal, double quotes keep all but
`$`, backtick, backslash (and `!` with history) [R bash man page]; `${VAR:?}` [R bash]; LC_ALL and
why sort and join should share one locale, LC_ALL=C recommended [R GNU join pre-sorting]; startup
files (.zshrc, .bashrc) [Rep unless read]. Build-along in prose and light code boxes; simulator
canon for `${SCRATCH:?}`.

### 04 Scripts and schedules (fan-out)
A script file, shebang, chmod +x, arguments, exit status; `set -e` (exit on a failing simple
command), `set -u` (unset variables are an error), `pipefail` [R bash man page, bash 3.2 on macOS;
re-read in the current GNU bash manual before quoting wording]. cron: five time fields
minute 0-59, hour 0-23, day of month 1-31, month 1-12, day of week 0-6 with 0 = Sunday (POSIX) [R
POSIX crontab]; cronie allows 0-7 with 0 or 7 = Sunday and names [R man7 crontab(5)]; the sixth
field runs under sh; `%` becomes a newline unless escaped [R POSIX + cronie]; cron sets SHELL=/bin/sh
and HOME/LOGNAME from passwd [R cronie crontab(5), same text in macOS crontab(5)]; POSIX requires a
default PATH that finds the standard utilities, which is NOT your interactive PATH [R POSIX]; output
not redirected is mailed [R POSIX]. macOS note: cron is supported but its functionality has been
absorbed into launchd [R macOS crontab(5) man page]. Logging with `>> log 2>&1`.

### 05 The commands other courses assume (fan-out)
The commands sibling courses type without explaining, read rather than taught deeply: `man` and
`--help`, `less`, `cp`/`mv`/`rm` (rm has no undo; `-i`), `mkdir -p`, `chmod`, `find` (read, never
with `-delete` on real paths), `curl -O`, `unzip`, `history`, Ctrl-C, `python3 -m venv` (seam:
learn-python), `git clone` (seam: learn-github-for-builders), `docker run` (seam: the planned
containers course, no link until it ships), `ssh` (named only). Every flag on this page must be
checked at its man page / GNU manual / POSIX page before it is printed; anything not checked is cut.
Pattern: "what does it touch?" table for each.

### 06 The pipe bench (hand-authored)
The simulator (`assets/cln-live.js`, `#cln-bench`), the ladder, the anti-lever and the break
button above, and the pipe-vs-spreadsheet table.

## Seams (absolute links, never reteach)

- Git: https://phoebefu6.github.io/learn-github-for-builders-with-phoebe/
- Python: https://phoebefu6.github.io/learn-python-with-phoebe/
- Querying: https://phoebefu6.github.io/learn-sql-with-phoebe/
- Same question in a spreadsheet (sibling, publishes together):
  https://phoebefu6.github.io/learn-excel-sheets-with-phoebe/ (link from 02 and 06)
- Containers: learn-docker-containers-with-phoebe is PLANNED: name it, do not link it.
- Hub: https://phoebefu6.github.io/learn-with-phoebe/

## Not covered (honest list)

Text editors (vim, nano), sed and full awk programming, regular expressions beyond the basics,
process control (jobs, kill, nohup, &), permissions in depth (users, groups, sudo), ssh keys and
remote servers, package managers (brew, apt), Windows PowerShell and cmd (pointed to WSL instead),
shell scripting beyond a first script (functions, arrays, loops in depth), CSV with quoted commas
(use a CSV-aware tool: the SQL or Python courses), launchd plists in depth, systemd timers.

## Corrections and cautions found while building

- The simulator compares bytes in `sort` in every locale (as LC_ALL=C does). A real terminal in a
  UTF-8 locale may order mixed-case or accented keys differently; GNU's own manual advises
  LC_ALL=C [R]. The bench says so on the widget; never claim a locale-specific order.
- `uniq -c` padding differs: GNU 7 columns, BSD (macOS) 4. Counts are identical.
- The simulator word-splits unquoted `$VAR` as bash does. zsh does not by default (SH_WORD_SPLIT is
  on only in sh and ksh emulation [R zsh options]); pages that show splitting say "in bash" and give
  the zsh difference. Unquoted literal names with spaces split in both shells.
- GNU's manual says `--nocheck-order` is join's default [R], yet some builds warn on unsorted
  input; teach "join may not warn you", never "join always warns".
- macOS `ls` to a terminal prints columns and GNU ls quotes names with spaces; the simulator prints
  one name per line. Pages show the simulator's output and say so.

## Palette

Deep teal-ink primary `#00647D` (white on it 6.73:1), deep `#003E4E`, mid `#005468`, soft
`#A6D4DF`, tint `#E6F3F6`, ink `#10232A`, muted `#4B5F66` (6.33:1 on paper), faint `#C2D1D5`,
hairline `#DFE8EA`, warm paper `#FBF8F1`, code box `#F5F1E8` (light, never black), cursor green
`#3DDB7C` FILL ONLY under ink (8.97:1), green ink `#0B4D2C` on `#E2F7E9` (8.86:1).
Crowding: teal-ink is the most crowded region of the estate (177 primaries scanned). No dark teal
reaches CIEDE2000 10. Nearest live primaries to `#00647D`: learn-ai-media-domain / data-governance /
data-heuristics / deep-learning `#0E7490` at 5.7, then learn-focus `#2B5C78` and
learn-market-sizing `#005F6B`. Stays clear of the five named in the brief (data-engineering
`#0E6F6B`, statistics `#0E7C90`, ship-internal-ai-assistant `#0E8086`, web3 `#1F5F5B`, dataviz
`#264653`). The deepest alternative `#004C52` reaches only 6.6 and reads near-black on a masthead,
so the brighter ink-ward teal was chosen.

## Citation appendix

- GNU Coreutils manual, version 9.12: sort invocation, uniq invocation, cut invocation, head
  invocation, tail invocation, wc invocation, tr invocation, join invocation + General options in
  join + Pre-sorting. https://www.gnu.org/software/coreutils/manual/html_node/ (read 2026-10-31) [R]
- The Open Group Base Specifications Issue 8, IEEE Std 1003.1-2024: sort, uniq, cut, head, tail,
  wc, tr, join, crontab. https://pubs.opengroup.org/onlinepubs/9799919799/utilities/ (read
  2026-10-31) [R]
- GNU Bash Reference Manual: Shell Parameter Expansion, Word Splitting, Quoting, Bourne Shell
  Variables, Command Search and Execution, Filename Expansion.
  https://www.gnu.org/software/bash/manual/html_node/ (read 2026-10-31) [R]; single/double quotes,
  pipelines, set -e/-u/pipefail read in the installed bash(1) man page, GNU bash 3.2.57 on macOS [R]
- Zsh manual, Options (NOMATCH, NULL_GLOB, SH_WORD_SPLIT). https://zsh.sourceforge.io/Doc/Release/Options.html [R]
- Apple Support, "Use zsh as the default shell on Mac". https://support.apple.com/en-us/102360 [R]
- crontab(5), cronie project. https://man7.org/linux/man-pages/man5/crontab.5.html [R]; macOS
  crontab(5) man page (Darwin note on launchd) [R]
- Microsoft Learn, "What is Windows Subsystem for Linux" (ms.date 2025-05-19).
  https://learn.microsoft.com/en-us/windows/wsl/about [R]
- Olist, Brazilian E-Commerce Public Dataset, Kaggle olistbr/brazilian-ecommerce, CC BY-NC-SA 4.0
  [Rep via the sibling's builder].

### Added 2026-10-31 from the page agents (read at source while writing 02-04)
- POSIX Issue 8 `grep`: -c writes only a count of selected lines; -i case-insensitive; -v selects non-matching lines. https://pubs.opengroup.org/onlinepubs/9799919799/utilities/grep.html
- POSIX Issue 8 `chmod`: `+x` with no who-letter sets execute for owner, group and others except bits masked by umask. .../utilities/chmod.html
- POSIX Issue 8 `date` + `strftime()`: `date` formats as strftime does; `%F` is `%Y-%m-%d`. .../utilities/date.html, .../functions/strftime.html
- POSIX `crontab` (extra points): both day fields restricted means either match runs the job; synopsis has -e and -l; bare `crontab` then Ctrl-D replaces the crontab with an empty one.
- Installed bash(1), GNU bash 3.2.57 (macOS): INVOCATION startup files; COMMAND EXECUTION search order, hash table, exit 127; `export`; `command -v`; `#!`; EXIT STATUS 126/127; slash-containing names skip PATH; positional parameters; `2>&1` ordering; `$(command)`; the exceptions to `set -e`. Quoted as the installed 3.2.57 wording.
- Installed zsh(1), zsh 5.9, STARTUP/SHUTDOWN FILES: /etc/zshenv, .zshenv, .zprofile (login), .zshrc (interactive).
- Session 05 (gnu.org unreachable from this machine; POSIX + installed man pages + each tool's docs instead): POSIX Issue 8 cp (opens an existing target with O_TRUNC, prompts only with -i), mv (prompts only with -i or an unwritable target on a terminal), rm (-i asks, -f skips, -r = -R), mkdir (-p ignores an existing folder), find (no expression prints each path; -delete is not POSIX). Installed man(1) (pager "less -sR"), less(1) keys, mv/cp/rm -i, curl -O (overwrites), unzip (-d, -l, -o), bash 3.2.57 source/., history, SIGINT. docs.python.org venv; git-scm.com git-clone; docs.docker.com docker container run. Not confirmed at source: GNU `--help` (marked common practice), Ctrl-C = SIGINT (said "usually").
