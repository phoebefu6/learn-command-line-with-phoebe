/* cln-live.js - the pipe bench for learn-command-line-with-phoebe, by Phoebe Fu
 *
 * A SANDBOXED SHELL SIMULATOR. Nothing here runs on your computer: no process is started, no file
 * on your disk is read or written, nothing touches the network. Every command works on an
 * in-memory file tree that holds the Ferncastle CSVs (Ferncastle is a CONSTRUCTED online
 * kitchenware shop; its rows are derived, masked rows of the Olist Brazilian E-Commerce Public
 * Dataset, CC BY-NC-SA 4.0) plus two constructed fixtures (a CRLF copy and a folder whose name
 * holds a space).
 *
 * The taught subset: pwd ls cd cat head tail wc cut grep sort uniq tr awk join echo
 * rm cp mv mkdir, pipes |, sequences ; and &&, redirection > >> <, VAR=value, $VAR, ${VAR},
 * ${VAR:?}, quoting with ' and ", globs * and ?.
 * Deliberate simplifications (printed on the widget): sort compares bytes, as LC_ALL=C does, in
 * every locale; uniq -c pads the count to 7 columns as GNU uniq does (BSD pads to 4); awk knows
 * print, fields, NR, NF, + - and comparisons only.
 *
 * Ladder (one question: how many orders did each customer place?):
 *   r1 cat | grep -> r2 + cut -> r3 + sort | uniq -c -> r4 + tail -n +2 -> r5 cleaned answer.
 * Anti-lever: rm -rf as a cleanup habit, run on a COPY of the tree, counted.
 * Break button: raw keys into uniq without a sort - counts split silently.
 * The Python reference (materials/cln_reference.py) computes every answer from the same CSVs
 * without a shell and must agree by value (materials/compare-ladder.py). selfTest() runs on load.
 */
(function (root) {
  "use strict";

  var HOME = "/home/you";

  /* ================= file tree ================= */
  function mkdir() { return { t: "d", c: {} }; }
  function mkfile(s) { return { t: "f", s: s }; }

  function buildTree(files) {
    var r = mkdir();
    function put(path, node) {
      var parts = path.split("/").filter(Boolean), cur = r;
      for (var i = 0; i < parts.length - 1; i++) {
        if (!cur.c[parts[i]]) cur.c[parts[i]] = mkdir();
        cur = cur.c[parts[i]];
      }
      cur.c[parts[parts.length - 1]] = node;
    }
    put("/home/you/ferncastle/data/orders.csv", mkfile(files["orders.csv"]));
    put("/home/you/ferncastle/data/customers.csv", mkfile(files["customers.csv"]));
    put("/home/you/ferncastle/data/items.csv", mkfile(files["items.csv"]));
    var fx = fixtures(files);
    put("/home/you/ferncastle/fixtures/orders-crlf.csv", mkfile(fx.crlf));
    put("/home/you/ferncastle/exports 2018/orders 2018.csv", mkfile(fx.y2018));
    put("/home/you/ferncastle/tmp/scratch-1.txt", mkfile(fx.tmp1));
    put("/home/you/ferncastle/tmp/scratch-2.txt", mkfile(fx.tmp2));
    put("/home/you/ferncastle/README.txt", mkfile(fx.readme));
    put("/tmp", mkdir());
    return r;
  }

  /* Constructed fixtures, derived from the real rows by a stated rule (never invented rows):
     crlf   = orders.csv with every line ending rewritten as CR LF (a Windows-style export)
     y2018  = header + every orders.csv row whose purchase_date starts 2018
     tmp1/2 = scratch files a pipeline left behind (the first 3 and the last 3 lines of orders.csv) */
  function fixtures(files) {
    var lines = files["orders.csv"].split("\n");
    if (lines[lines.length - 1] === "") lines.pop();
    var y = [lines[0]];
    for (var i = 1; i < lines.length; i++) if ((lines[i].split(",")[2] || "").slice(0, 4) === "2018") y.push(lines[i]);
    return {
      crlf: lines.join("\r\n") + "\r\n",
      y2018: y.join("\n") + "\n",
      tmp1: lines.slice(0, 3).join("\n") + "\n",
      tmp2: lines.slice(-3).join("\n") + "\n",
      readme: "Ferncastle (constructed case). data/ holds derived, masked Olist rows, CC BY-NC-SA 4.0.\n"
    };
  }

  function cloneTree(n) {
    if (n.t === "f") return mkfile(n.s);
    var d = mkdir();
    for (var k in n.c) d.c[k] = cloneTree(n.c[k]);
    return d;
  }

  function norm(cwd, p, env) {
    if (p === "~" || p.indexOf("~/") === 0) p = (env.HOME || HOME) + p.slice(1);
    var abs = p.charAt(0) === "/" ? p : cwd + "/" + p;
    var out = [];
    abs.split("/").forEach(function (s) {
      if (!s || s === ".") return;
      if (s === "..") out.pop(); else out.push(s);
    });
    return "/" + out.join("/");
  }
  function lookup(tree, abs) {
    var parts = abs.split("/").filter(Boolean), cur = tree;
    for (var i = 0; i < parts.length; i++) {
      if (!cur || cur.t !== "d") return null;
      cur = cur.c[parts[i]];
    }
    return cur || null;
  }
  function parentOf(tree, abs) {
    var i = abs.lastIndexOf("/");
    return { dir: lookup(tree, abs.slice(0, i) || "/"), name: abs.slice(i + 1) };
  }
  function countFiles(n) {
    if (n.t === "f") return { files: 1, lines: lineCount(n.s) };
    var f = 0, l = 0;
    for (var k in n.c) { var x = countFiles(n.c[k]); f += x.files; l += x.lines; }
    return { files: f, lines: l };
  }
  function lineCount(s) { var n = 0; for (var i = 0; i < s.length; i++) if (s.charCodeAt(i) === 10) n++; return n; }

  /* ================= tokenizer ================= */
  // A word is a list of parts {q: 0|1|2, s}; q 0 = unquoted, 1 = single, 2 = double.
  function tokenize(src) {
    var toks = [], i = 0, w = null;
    function push() { if (w) { toks.push({ k: "w", parts: w }); w = null; } }
    function add(q, ch) {
      if (!w) w = [];
      var last = w[w.length - 1];
      if (last && last.q === q) last.s += ch; else w.push({ q: q, s: ch });
    }
    while (i < src.length) {
      var ch = src.charAt(i);
      if (ch === " " || ch === "\t") { push(); i++; continue; }
      if (ch === "#" && !w) break;
      if (ch === "'") {
        var j = src.indexOf("'", i + 1);
        if (j < 0) throw new Error("unexpected end of input: unmatched '");
        if (!w) w = [];
        w.push({ q: 1, s: src.slice(i + 1, j) }); i = j + 1; continue;
      }
      if (ch === '"') {
        var s = "", k = i + 1;
        while (k < src.length && src.charAt(k) !== '"') {
          if (src.charAt(k) === "\\" && /["\\$`]/.test(src.charAt(k + 1))) { s += src.charAt(k + 1); k += 2; continue; }
          s += src.charAt(k); k++;
        }
        if (k >= src.length) throw new Error('unexpected end of input: unmatched "');
        if (!w) w = [];
        w.push({ q: 2, s: s }); i = k + 1; continue;
      }
      if (ch === "\\") { add(1, src.charAt(i + 1)); i += 2; continue; }
      if (ch === "|" || ch === ";" || ch === "<" || ch === ">" || ch === "&") {
        push();
        if (src.substr(i, 2) === ">>") { toks.push({ k: "op", v: ">>" }); i += 2; continue; }
        if (src.substr(i, 2) === "&&") { toks.push({ k: "op", v: "&&" }); i += 2; continue; }
        if (src.substr(i, 2) === "||") { toks.push({ k: "op", v: "||" }); i += 2; continue; }
        if (ch === "&") throw new Error("background jobs (&) are not part of the simulator");
        toks.push({ k: "op", v: ch }); i++; continue;
      }
      add(0, ch); i++;
    }
    push();
    return toks;
  }

  // Parse into a list of {sep, pipeline:[{words, redirs}]}
  function parse(src) {
    var toks = tokenize(src), list = [], pipe = [], cmd = { words: [], redirs: [] }, sep = ";";
    function endCmd() {
      if (!cmd.words.length && !cmd.redirs.length) throw new Error("syntax error near a pipe or separator");
      pipe.push(cmd); cmd = { words: [], redirs: [] };
    }
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (t.k === "w") { cmd.words.push(t.parts); continue; }
      if (t.v === "|") { endCmd(); continue; }
      if (t.v === ">" || t.v === ">>" || t.v === "<") {
        var nx = toks[++i];
        if (!nx || nx.k !== "w") throw new Error("syntax error: " + t.v + " needs a file name");
        cmd.redirs.push({ op: t.v, parts: nx.parts }); continue;
      }
      if (t.v === ";" || t.v === "&&" || t.v === "||") {
        if (cmd.words.length || cmd.redirs.length) endCmd();
        if (pipe.length) list.push({ sep: sep, pipeline: pipe });
        pipe = []; sep = t.v; continue;
      }
    }
    if (cmd.words.length || cmd.redirs.length) endCmd();
    if (pipe.length) list.push({ sep: sep, pipeline: pipe });
    return list;
  }

  /* ================= expansion ================= */
  function expandVars(s, env, errs) {
    return s.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)(:\?([^}]*))?\}|\$([A-Za-z_][A-Za-z0-9_]*|\?)/g,
      function (m, a, q, qmsg, b) {
        var name = a || b, v = env[name];
        if (q && (v === undefined || v === "")) {
          errs.push(name + ": " + (qmsg || "parameter null or not set"));
          return "";
        }
        return v === undefined ? "" : String(v);
      });
  }
  function globToRe(g) {
    var re = "^";
    for (var i = 0; i < g.length; i++) {
      var c = g.charAt(i);
      if (c === "*") re += "[^/]*";
      else if (c === "?") re += "[^/]";
      else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
    }
    return new RegExp(re + "$");
  }
  function globExpand(sh, pat) {
    // pat carries \u0001 where an unquoted * and \u0002 where an unquoted ? sit
    if (pat.indexOf("\u0001") < 0 && pat.indexOf("\u0002") < 0) return null;
    var abs = pat.charAt(0) === "/", segs = pat.split("/"), bases = [abs ? "/" : sh.cwd];
    var shown = [abs ? "" : null];
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (seg === "" && i === 0) continue;
      if (seg === "") continue;
      var nb = [], ns = [];
      var magic = seg.indexOf("\u0001") >= 0 || seg.indexOf("\u0002") >= 0;
      for (var b = 0; b < bases.length; b++) {
        var dirAbs = bases[b];
        if (!magic) {
          var lit = seg;
          var p = norm(dirAbs, lit, sh.env);
          if (i === segs.length - 1 || (lookup(sh.tree, p) || {}).t === "d") {
            if (lookup(sh.tree, p)) { nb.push(p); ns.push(shown[b] === null ? lit : shown[b] + "/" + lit); }
          }
          continue;
        }
        var d = lookup(sh.tree, dirAbs);
        if (!d || d.t !== "d") continue;
        var re = globToRe(seg.replace(/\u0001/g, "*").replace(/\u0002/g, "?"));
        Object.keys(d.c).sort().forEach(function (name) {
          if (name.charAt(0) === "." ) return;
          if (re.test(name)) {
            nb.push(norm(dirAbs, name, sh.env));
            ns.push(shown[b] === null ? name : shown[b] + "/" + name);
          }
        });
      }
      bases = nb; shown = ns;
    }
    return shown.length ? shown : [];
  }
  function expandWord(sh, parts, errs) {
    // returns a list of argument strings
    var fields = [""], magicSeen = false, cur = 0;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.q === 1) { fields[cur] += p.s; continue; }
      var v = p.s;
      if (p.q === 0 && i === 0 && (v === "~" || v.indexOf("~/") === 0)) v = (sh.env.HOME || HOME) + v.slice(1);
      var hadVar = /\$/.test(v);
      var ex = expandVars(v, sh.env, errs);
      if (p.q === 2) { fields[cur] += ex; continue; }
      // unquoted: mark glob characters, split expansions on blanks
      if (hadVar) {
        var pieces = ex.split(/[ \t\n]+/);
        for (var k = 0; k < pieces.length; k++) {
          if (k > 0) { fields.push(""); cur++; }
          fields[cur] += pieces[k].replace(/\*/g, function () { magicSeen = true; return "\u0001"; })
                                   .replace(/\?/g, function () { magicSeen = true; return "\u0002"; });
        }
      } else {
        fields[cur] += ex.replace(/\*/g, function () { magicSeen = true; return "\u0001"; })
                         .replace(/\?/g, function () { magicSeen = true; return "\u0002"; });
      }
    }
    var allUnquotedEmpty = parts.every(function (p) { return p.q === 0; });
    var out = [];
    fields.forEach(function (f) {
      if (f === "" && allUnquotedEmpty) return; // an unquoted empty expansion vanishes
      if (magicSeen) {
        var g = globExpand(sh, f);
        if (g && g.length) { out.push.apply(out, g); return; }
      }
      out.push(f.replace(/\u0001/g, "*").replace(/\u0002/g, "?"));
    });
    return out;
  }

  /* ================= helpers ================= */
  function splitLines(s) {
    if (s === "") return [];
    var a = s.split("\n");
    if (a[a.length - 1] === "") a.pop();
    return a;
  }
  function joinLines(a) { return a.length ? a.join("\n") + "\n" : ""; }
  function readArg(sh, name, io) {
    if (name === "-") return io.stdin;
    var n = lookup(sh.tree, norm(sh.cwd, name, sh.env));
    if (!n) { io.err.push(io.cmd + ": " + name + ": No such file or directory"); io.status = 1; return null; }
    if (n.t === "d") { io.err.push(io.cmd + ": " + name + ": Is a directory"); io.status = 1; return null; }
    return n.s;
  }
  function inputs(sh, files, io) {
    if (!files.length) return io.stdin;
    var s = "";
    for (var i = 0; i < files.length; i++) { var x = readArg(sh, files[i], io); if (x !== null) s += x; }
    return s;
  }
  function parseNum(s, def) { var n = parseInt(s, 10); return isNaN(n) ? def : n; }
  function cmpBytes(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  // field list for cut: "2", "1,2", "2-4", "3-", "-2"
  function fieldList(spec) {
    var out = [];
    spec.split(",").forEach(function (r) {
      var m = r.match(/^(\d*)-(\d*)$/);
      if (m) out.push([m[1] ? +m[1] : 1, m[2] ? +m[2] : Infinity]);
      else if (/^\d+$/.test(r)) out.push([+r, +r]);
      else throw new Error("cut: invalid field list " + spec);
    });
    return out;
  }
  function inList(list, n) { for (var i = 0; i < list.length; i++) if (n >= list[i][0] && n <= list[i][1]) return true; return false; }

  // option parser: returns {flags:{}, vals:{}, rest:[]}; spec "nru" flags, "t:k:" valued
  function opts(args, flagChars, valChars) {
    var flags = {}, vals = {}, rest = [], i = 0;
    while (i < args.length) {
      var a = args[i];
      if (a === "--") { rest = rest.concat(args.slice(i + 1)); break; }
      var isOpt = a.length > 1 && a.charAt(0) === "-" && (!/^-\d/.test(a) || valChars.indexOf(a.charAt(1)) >= 0);
      if (isOpt) {
        var j = 1;
        while (j < a.length) {
          var c = a.charAt(j);
          if (valChars.indexOf(c) >= 0) {
            var v = a.slice(j + 1);
            if (v === "") { v = args[++i]; if (v === undefined) throw new Error("option -" + c + " needs a value"); }
            if (vals[c] === undefined) vals[c] = [];
            vals[c].push(v);
            break;
          } else if (flagChars.indexOf(c) >= 0) { flags[c] = true; j++; }
          else throw new Error("invalid option -- '" + c + "'");
        }
        i++; continue;
      }
      rest.push(a); i++;
    }
    return { flags: flags, vals: vals, rest: rest };
  }

  /* ---------- grep: basic regular expressions, translated ---------- */
  function breToRe(p, icase) {
    var out = "", i = 0, inBr = false;
    while (i < p.length) {
      var c = p.charAt(i);
      if (inBr) { if (c === "]" ) inBr = false; out += c === "\\" ? "\\\\" : c; i++; continue; }
      if (c === "[") { inBr = true; out += c; if (p.charAt(i + 1) === "^") { out += "^"; i++; } if (p.charAt(i + 1) === "]") { out += "\\]"; i++; } i++; continue; }
      if (c === "\\") { var n = p.charAt(i + 1); out += /[.*\[\]^$\\\/]/.test(n) ? "\\" + n : n.replace(/[+?(){}|]/g, "\\$&"); i += 2; continue; }
      if (/[+?(){}|]/.test(c)) { out += "\\" + c; i++; continue; }
      if (c === "*" && (out === "" || out === "^")) { out += "\\*"; i++; continue; }
      out += c; i++;
    }
    return new RegExp(out, icase ? "i" : "");
  }

  /* ---------- sort ---------- */
  function sortKeyParse(spec) {
    var m = spec.match(/^(\d+)(?:\.\d+)?([bnr]*)(?:,(\d+)(?:\.\d+)?([bnr]*))?$/);
    if (!m) throw new Error("sort: invalid key " + spec);
    var mods = (m[2] || "") + (m[4] || "");
    return { a: +m[1], b: m[3] ? +m[3] : Infinity, n: mods.indexOf("n") >= 0, r: mods.indexOf("r") >= 0, bl: mods.indexOf("b") >= 0 };
  }
  function fieldsBlank(line) {
    // GNU default: a field is leading blanks + non-blanks
    var out = [], m, re = /[ \t]*[^ \t]+/g;
    while ((m = re.exec(line))) out.push(m[0]);
    return out;
  }
  function keyText(line, k, t) {
    var f, sep;
    if (t !== null) { f = line.split(t); sep = t; } else { f = fieldsBlank(line); sep = ""; }
    if (k.a > f.length) return "";
    var s = f.slice(k.a - 1, Math.min(k.b, f.length)).join(sep);
    if (k.bl || t === null && k.a === k.b) s = s.replace(/^[ \t]+/, "");
    return s;
  }
  function numVal(s) {
    var m = s.match(/^[ \t]*(-?)(\d*)(?:\.(\d*))?/);
    if (!m || (m[2] === "" && (m[3] === undefined || m[3] === ""))) return 0;
    return parseFloat((m[1] || "") + (m[2] || "0") + "." + (m[3] || "0"));
  }
  function sortLines(lines, o) {
    var keys = o.keys, t = o.t;
    function cmpKey(a, b, k) {
      var x = keys.length ? keyText(a, k, t) : a, y = keys.length ? keyText(b, k, t) : b, r;
      if (k.n || o.n) r = numVal(x) - numVal(y); else r = cmpBytes(x, y);
      if (r < 0) r = -1; else if (r > 0) r = 1;
      if (k.r) r = -r;
      return r;
    }
    var ks = keys.length ? keys : [{ a: 1, b: Infinity, n: false, r: false }];
    var idx = lines.map(function (l, i) { return i; });
    idx.sort(function (i, j) {
      var a = lines[i], b = lines[j];
      for (var q = 0; q < ks.length; q++) {
        var r = cmpKey(a, b, ks[q]);
        if (r) return o.r ? -r : r;
      }
      if (o.u) return i - j; // -u disables the last-resort comparison
      var lr = cmpBytes(a, b); // last resort: whole line, bytes
      if (lr) return o.r ? -lr : lr;
      return i - j;
    });
    var out = idx.map(function (i) { return lines[i]; });
    if (o.u) {
      var u = [];
      for (var i = 0; i < out.length; i++) {
        if (u.length) {
          var same = true;
          for (var q = 0; q < ks.length; q++) if (cmpKey(u[u.length - 1], out[i], ks[q])) { same = false; break; }
          if (same) continue;
        }
        u.push(out[i]);
      }
      out = u;
    }
    return out;
  }

  /* ---------- tr ---------- */
  function trSet(s) {
    s = s.replace(/\[:lower:\]/g, "abcdefghijklmnopqrstuvwxyz").replace(/\[:upper:\]/g, "ABCDEFGHIJKLMNOPQRSTUVWXYZ")
         .replace(/\[:digit:\]/g, "0123456789").replace(/\[:space:\]/g, " \t\n\r\v\f");
    var out = [], i = 0;
    var esc = { n: "\n", r: "\r", t: "\t", "\\": "\\" };
    function ch() {
      var c = s.charAt(i);
      if (c === "\\" && i + 1 < s.length) { i += 2; var e = s.charAt(i - 1); return esc[e] !== undefined ? esc[e] : e; }
      i++; return c;
    }
    while (i < s.length) {
      var a = ch();
      if (s.charAt(i) === "-" && i + 1 < s.length) {
        i++; var b = ch();
        for (var c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) out.push(String.fromCharCode(c));
      } else out.push(a);
    }
    return out;
  }

  /* ---------- awk (print, fields, NR, NF, + -, comparisons) ---------- */
  function awkLex(src) {
    var toks = [], i = 0;
    while (i < src.length) {
      var c = src.charAt(i);
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"') { var j = i + 1, s = ""; while (j < src.length && src.charAt(j) !== '"') { if (src.charAt(j) === "\\" ) { var e = src.charAt(j + 1); s += e === "n" ? "\n" : e === "t" ? "\t" : e; j += 2; } else s += src.charAt(j++); } toks.push({ k: "s", v: s }); i = j + 1; continue; }
      if (c === "$") { toks.push({ k: "$" }); i++; continue; }
      var m = src.slice(i).match(/^(\d+(\.\d+)?|==|!=|<=|>=|[<>{}(),+\-;]|[A-Za-z_][A-Za-z0-9_]*)/);
      if (!m) throw new Error("awk: the simulator does not understand '" + src.slice(i, i + 8) + "'");
      var v = m[0];
      if (/^\d/.test(v)) toks.push({ k: "n", v: parseFloat(v) });
      else if (/^[A-Za-z_]/.test(v)) toks.push({ k: "id", v: v });
      else toks.push({ k: "op", v: v });
      i += v.length;
    }
    return toks;
  }
  function awkParse(src) {
    var t = awkLex(src), p = 0;
    function peek(v) { return t[p] && (t[p].v === v && (t[p].k === "op" || t[p].k === "id")); }
    function eat(v) { if (!peek(v)) throw new Error("awk: expected " + v); p++; }
    function primary() {
      var x = t[p];
      if (!x) throw new Error("awk: unexpected end of program");
      if (x.k === "$") { p++; var e = primary(); return { k: "field", e: e }; }
      if (x.k === "n") { p++; return { k: "num", v: x.v }; }
      if (x.k === "s") { p++; return { k: "str", v: x.v }; }
      if (x.k === "id" && (x.v === "NR" || x.v === "NF")) { p++; return { k: x.v }; }
      if (x.k === "op" && x.v === "(") { p++; var e2 = cmp(); eat(")"); return { k: "paren", e: e2 }; }
      if (x.k === "op" && x.v === "-") { p++; return { k: "neg", e: primary() }; }
      throw new Error("awk: the simulator does not support '" + (x.v || x.k) + "'");
    }
    function additive() {
      var l = primary();
      while (t[p] && t[p].k === "op" && (t[p].v === "+" || t[p].v === "-")) { var op = t[p++].v; l = { k: "bin", op: op, l: l, r: primary() }; }
      return l;
    }
    function startsPrimary() { var x = t[p]; return x && (x.k === "$" || x.k === "n" || x.k === "s" || (x.k === "id" && (x.v === "NR" || x.v === "NF")) || (x.k === "op" && x.v === "(")); }
    function concat(inPrint) {
      var l = additive();
      while (startsPrimary()) l = { k: "cat", l: l, r: additive() };
      return l;
    }
    function cmp(inPrint) {
      var l = concat();
      if (t[p] && t[p].k === "op" && /^(==|!=|<=|>=|<|>)$/.test(t[p].v)) {
        if (inPrint && (t[p].v === ">")) throw new Error("awk: inside print, > writes to a file. Wrap the comparison in parentheses: print ($a > $b)");
        var op = t[p++].v; l = { k: "cmp", op: op, l: l, r: concat() };
      }
      return l;
    }
    var pattern = null, action = null;
    if (!peek("{")) pattern = cmp(false);
    if (peek("{")) {
      eat("{");
      action = [];
      if (t[p] && t[p].k === "id" && t[p].v === "print") {
        p++;
        if (!peek("}") && !peek(";")) { action.push(cmp(true)); while (peek(",")) { p++; action.push(cmp(true)); } }
        else action = null;
      } else throw new Error("awk: the simulator knows only { print ... }");
      if (peek(";")) p++;
      eat("}");
    }
    if (p < t.length) throw new Error("awk: the simulator runs one pattern { print ... } rule");
    return { pattern: pattern, action: action };
  }
  function looksNum(s) { return /^[ \t]*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?[ \t]*$/.test(s); }
  function awkNumStr(n) { return Number.isInteger(n) ? String(n) : String(parseFloat(n.toPrecision(6))); }
  function awkEval(e, rec) {
    // returns {s, n, strnum} - strnum true when it came from input and looks numeric
    switch (e.k) {
      case "num": return { n: e.v, s: awkNumStr(e.v), num: true };
      case "str": return { s: e.v, n: parseFloat(e.v) || 0, num: false };
      case "NR": return { n: rec.nr, s: String(rec.nr), num: true };
      case "NF": return { n: rec.f.length, s: String(rec.f.length), num: true };
      case "paren": return awkEval(e.e, rec);
      case "neg": var v0 = awkEval(e.e, rec); return { n: -v0.n, s: awkNumStr(-v0.n), num: true };
      case "field":
        var i = Math.floor(awkEval(e.e, rec).n), s = i === 0 ? rec.line : (rec.f[i - 1] === undefined ? "" : rec.f[i - 1]);
        return { s: s, n: parseFloat(s) || 0, num: looksNum(s) };
      case "bin":
        var a = awkEval(e.l, rec), b = awkEval(e.r, rec), r = e.op === "+" ? toN(a) + toN(b) : toN(a) - toN(b);
        return { n: r, s: awkNumStr(r), num: true };
      case "cat":
        var c = awkEval(e.l, rec).s + awkEval(e.r, rec).s;
        return { s: c, n: parseFloat(c) || 0, num: false };
      case "cmp":
        var x = awkEval(e.l, rec), y = awkEval(e.r, rec), d;
        if (x.num && y.num) d = toN(x) - toN(y); else d = cmpBytes(x.s, y.s);
        var ok = e.op === "==" ? d === 0 : e.op === "!=" ? d !== 0 : e.op === "<" ? d < 0 : e.op === ">" ? d > 0 : e.op === "<=" ? d <= 0 : d >= 0;
        return { n: ok ? 1 : 0, s: ok ? "1" : "0", num: true };
    }
    throw new Error("awk: internal");
  }
  function toN(v) { var m = String(v.s).match(/^[ \t]*[-+]?(\d+\.?\d*|\.\d+)/); return v.num && typeof v.n === "number" && !isNaN(v.n) && v.s === awkNumStr(v.n) ? v.n : (m ? parseFloat(m[0]) : 0); }

  /* ================= commands ================= */
  var CMDS = {
    pwd: function (sh, a, io) { io.out.push(sh.cwd); },
    echo: function (sh, a, io) { io.out.push(a.join(" ")); },
    cd: function (sh, a, io) {
      var target = a.length ? a[0] : (sh.env.HOME || HOME);
      var p = norm(sh.cwd, target, sh.env), n = lookup(sh.tree, p);
      if (!n) { io.err.push("cd: no such file or directory: " + target); io.status = 1; return; }
      if (n.t !== "d") { io.err.push("cd: not a directory: " + target); io.status = 1; return; }
      sh.cwd = p; sh.env.PWD = p;
    },
    ls: function (sh, a, io) {
      var o = opts(a, "1a", ""), targets = o.rest.length ? o.rest : ["."];
      targets.forEach(function (tg, k) {
        var n = lookup(sh.tree, norm(sh.cwd, tg, sh.env));
        if (!n) { io.err.push("ls: " + tg + ": No such file or directory"); io.status = 1; return; }
        if (n.t === "f") { io.out.push(tg); return; }
        if (targets.length > 1) { if (k) io.out.push(""); io.out.push(tg + ":"); }
        Object.keys(n.c).sort(cmpBytes).forEach(function (name) { if (name.charAt(0) !== "." || o.flags.a) io.out.push(name); });
      });
    },
    cat: function (sh, a, io) { io.raw = inputs(sh, a, io); },
    head: function (sh, a, io) {
      var n = 10, files = [];
      for (var i = 0; i < a.length; i++) {
        if (a[i] === "-n") n = parseNum(a[++i], 10);
        else if (/^-n\d+$/.test(a[i])) n = parseNum(a[i].slice(2), 10);
        else if (/^-\d+$/.test(a[i])) n = parseNum(a[i].slice(1), 10);
        else files.push(a[i]);
      }
      io.raw = joinLines(splitLines(inputs(sh, files, io)).slice(0, n));
    },
    tail: function (sh, a, io) {
      var n = 10, from = false, files = [];
      for (var i = 0; i < a.length; i++) {
        var v = null;
        if (a[i] === "-n") v = a[++i];
        else if (/^-n[+\d]/.test(a[i])) v = a[i].slice(2);
        else if (/^-\d+$/.test(a[i])) v = a[i].slice(1);
        else { files.push(a[i]); continue; }
        if (v.charAt(0) === "+") { from = true; n = parseNum(v.slice(1), 1); } else n = parseNum(v, 10);
      }
      var L = splitLines(inputs(sh, files, io));
      io.raw = joinLines(from ? L.slice(Math.max(0, n - 1)) : L.slice(Math.max(0, L.length - n)));
    },
    wc: function (sh, a, io) {
      var o = opts(a, "l", "");
      if (!o.flags.l) throw new Error("wc: the simulator counts lines only: use wc -l");
      if (!o.rest.length) { io.out.push(String(lineCount(io.stdin))); return; }
      var tot = 0;
      o.rest.forEach(function (f) { var s = readArg(sh, f, io); if (s === null) return; var c = lineCount(s); tot += c; io.out.push(c + " " + f); });
      if (o.rest.length > 1) io.out.push(tot + " total");
    },
    cut: function (sh, a, io) {
      var o = opts(a, "s", "df");
      if (!o.vals.f) throw new Error("cut: the simulator needs -f (fields) and -d (delimiter)");
      var d = o.vals.d ? o.vals.d[0] : "\t";
      if (d.length !== 1) throw new Error("cut: the delimiter must be a single character");
      var fl = fieldList(o.vals.f[0]);
      var out = [];
      splitLines(inputs(sh, o.rest, io)).forEach(function (line) {
        if (line.indexOf(d) < 0) { if (!o.flags.s) out.push(line); return; }
        var f = line.split(d), keep = [];
        for (var i = 0; i < f.length; i++) if (inList(fl, i + 1)) keep.push(f[i]);
        out.push(keep.join(d));
      });
      io.raw = joinLines(out);
    },
    grep: function (sh, a, io) {
      var o = opts(a, "ivcE", "");
      if (o.flags.E) throw new Error("grep: the simulator speaks basic regular expressions only (no -E)");
      if (!o.rest.length) throw new Error("grep: no pattern given");
      var re = breToRe(o.rest[0], o.flags.i), files = o.rest.slice(1), n = 0, out = [];
      var multi = files.length > 1;
      (files.length ? files : ["-"]).forEach(function (f) {
        var s = f === "-" ? io.stdin : readArg(sh, f, io), c = 0;
        if (s === null) return;
        splitLines(s).forEach(function (line) {
          if (re.test(line) !== !!o.flags.v) { c++; if (!o.flags.c) out.push((multi ? f + ":" : "") + line); }
        });
        if (o.flags.c) out.push((multi ? f + ":" : "") + c);
        n += c;
      });
      io.raw = joinLines(out);
      if (!n) io.status = 1;
    },
    sort: function (sh, a, io) {
      var o = opts(a, "nruf", "tk");
      if (o.flags.f) throw new Error("sort: -f is not part of the simulator");
      var t = o.vals.t ? o.vals.t[0] : null;
      if (t !== null && t.length !== 1) throw new Error("sort: the separator must be one character");
      var keys = (o.vals.k || []).map(sortKeyParse);
      io.raw = joinLines(sortLines(splitLines(inputs(sh, o.rest, io)), { n: !!o.flags.n, r: !!o.flags.r, u: !!o.flags.u, t: t, keys: keys }));
    },
    uniq: function (sh, a, io) {
      var o = opts(a, "c", "");
      var L = splitLines(inputs(sh, o.rest, io)), out = [], prev = null, cnt = 0;
      function flush() { if (prev !== null) out.push(o.flags.c ? pad7(cnt) + " " + prev : prev); }
      L.forEach(function (l) { if (l === prev) cnt++; else { flush(); prev = l; cnt = 1; } });
      flush();
      io.raw = joinLines(out);
    },
    tr: function (sh, a, io) {
      var o = opts(a, "d", "");
      var s = io.stdin, out = "";
      if (o.flags.d) {
        if (o.rest.length !== 1) throw new Error("tr -d takes one set");
        var del = {}; trSet(o.rest[0]).forEach(function (c) { del[c] = 1; });
        for (var i = 0; i < s.length; i++) if (!del[s.charAt(i)]) out += s.charAt(i);
      } else {
        if (o.rest.length !== 2) throw new Error("tr needs two sets: tr SET1 SET2");
        var s1 = trSet(o.rest[0]), s2 = trSet(o.rest[1]), map = {};
        for (var k = 0; k < s1.length; k++) map[s1[k]] = s2[Math.min(k, s2.length - 1)];
        for (var j = 0; j < s.length; j++) { var c = s.charAt(j); out += map[c] !== undefined ? map[c] : c; }
      }
      io.raw = out;
    },
    awk: function (sh, a, io) {
      var fs = null, i = 0;
      while (i < a.length && /^-F/.test(a[i])) { fs = a[i].length > 2 ? a[i].slice(2) : a[++i]; i++; }
      if (i >= a.length) throw new Error("awk: no program given");
      var prog = awkParse(a[i]), files = a.slice(i + 1), out = [], nr = 0;
      if (fs === "\\t") fs = "\t";
      splitLines(inputs(sh, files, io)).forEach(function (line) {
        nr++;
        var f = fs === null ? line.trim().split(/[ \t]+/).filter(function (x) { return x !== ""; }) : line.split(fs);
        var rec = { line: line, f: f, nr: nr };
        if (prog.pattern && !awkTruth(awkEval(prog.pattern, rec))) return;
        if (!prog.action) { out.push(line); return; }
        out.push(prog.action.map(function (e) { return awkEval(e, rec).s; }).join(" "));
      });
      io.raw = joinLines(out);
    },
    join: function (sh, a, io) {
      var o = opts(a, "", "t12");
      if (o.rest.length !== 2) throw new Error("join needs two files (use - for the pipe)");
      var t = o.vals.t ? o.vals.t[0] : null, f1 = o.vals["1"] ? +o.vals["1"][0] : 1, f2 = o.vals["2"] ? +o.vals["2"][0] : 1;
      if (t === null) throw new Error("join: the simulator needs -t (for a CSV, -t,)");
      var A = splitLines(readArg(sh, o.rest[0], io) || ""), B = splitLines(readArg(sh, o.rest[1], io) || "");
      var out = [], i = 0, j = 0;
      function key(l, f) { return l.split(t)[f - 1] || ""; }
      function rest(l, f) { var x = l.split(t); x.splice(f - 1, 1); return x; }
      // merge join, exactly as a sorted-input join walks: unsorted input silently loses pairs
      while (i < A.length && j < B.length) {
        var ka = key(A[i], f1), kb = key(B[j], f2), c = cmpBytes(ka, kb);
        if (c < 0) { i++; continue; }
        if (c > 0) { j++; continue; }
        var i2 = i; while (i2 < A.length && key(A[i2], f1) === ka) i2++;
        var j2 = j; while (j2 < B.length && key(B[j2], f2) === kb) j2++;
        for (var x = i; x < i2; x++) for (var y = j; y < j2; y++) out.push([ka].concat(rest(A[x], f1), rest(B[y], f2)).join(t));
        i = i2; j = j2;
      }
      io.raw = joinLines(out);
    },
    mkdir: function (sh, a, io) {
      var o = opts(a, "p", "");
      o.rest.forEach(function (p) {
        var abs = norm(sh.cwd, p, sh.env), parts = abs.split("/").filter(Boolean), cur = sh.tree;
        for (var i = 0; i < parts.length; i++) {
          if (!cur.c[parts[i]]) {
            if (i < parts.length - 1 && !o.flags.p) { io.err.push("mkdir: " + p + ": No such file or directory"); io.status = 1; return; }
            cur.c[parts[i]] = mkdir();
          } else if (i === parts.length - 1 && !o.flags.p) { io.err.push("mkdir: " + p + ": File exists"); io.status = 1; return; }
          cur = cur.c[parts[i]];
        }
      });
    },
    rm: function (sh, a, io) {
      var o = opts(a, "rfR", "");
      var rec = o.flags.r || o.flags.R;
      o.rest.forEach(function (p) {
        var abs = norm(sh.cwd, p, sh.env), n = lookup(sh.tree, abs);
        if (!n) { if (!o.flags.f) { io.err.push("rm: " + p + ": No such file or directory"); io.status = 1; } return; }
        if (n.t === "d" && !rec) { io.err.push("rm: " + p + ": is a directory"); io.status = 1; return; }
        if (abs === "/") { io.err.push("rm: it is dangerous to operate recursively on '/'"); io.status = 1; return; }
        var cnt = countFiles(n);
        sh.removed.files += cnt.files; sh.removed.lines += cnt.lines; sh.removed.paths.push(abs);
        var po = parentOf(sh.tree, abs); delete po.dir.c[po.name];
      });
    },
    cp: function (sh, a, io) { copyMove(sh, a, io, false); },
    mv: function (sh, a, io) { copyMove(sh, a, io, true); }
  };
  function copyMove(sh, a, io, move) {
    var o = opts(a, "rR", "");
    if (o.rest.length < 2) throw new Error((move ? "mv" : "cp") + ": needs a source and a target");
    var dst = o.rest[o.rest.length - 1], srcs = o.rest.slice(0, -1);
    var dabs = norm(sh.cwd, dst, sh.env), dn = lookup(sh.tree, dabs);
    srcs.forEach(function (s) {
      var sabs = norm(sh.cwd, s, sh.env), sn = lookup(sh.tree, sabs);
      if (!sn) { io.err.push((move ? "mv: " : "cp: ") + s + ": No such file or directory"); io.status = 1; return; }
      if (sn.t === "d" && !move && !(o.flags.r || o.flags.R)) { io.err.push("cp: " + s + " is a directory (not copied)"); io.status = 1; return; }
      var target = dn && dn.t === "d" ? dabs + "/" + sabs.slice(sabs.lastIndexOf("/") + 1) : dabs;
      var po = parentOf(sh.tree, target);
      if (!po.dir || po.dir.t !== "d") { io.err.push((move ? "mv: " : "cp: ") + dst + ": No such file or directory"); io.status = 1; return; }
      po.dir.c[po.name] = cloneTree(sn);
      if (move) { var ps = parentOf(sh.tree, sabs); delete ps.dir.c[ps.name]; }
    });
  }
  function awkTruth(v) { return v.num ? v.n !== 0 : v.s !== ""; }
  function pad7(n) { var s = String(n); while (s.length < 7) s = " " + s; return s; }

  /* ================= running ================= */
  function newShell(data) {
    var env = { HOME: HOME, PWD: HOME + "/ferncastle", USER: "you", SHELL: "/bin/bash", PATH: "/usr/local/bin:/usr/bin:/bin" };
    return { tree: buildTree(data.files), cwd: HOME + "/ferncastle", env: env, removed: { files: 0, lines: 0, paths: [] } };
  }

  function runPipeline(sh, pipe) {
    var stdin = "", status = 0, errs = [], out = "";
    for (var i = 0; i < pipe.length; i++) {
      var c = pipe[i], xerr = [];
      var words = [], assigns = {}, lead = true;
      for (var w = 0; w < c.words.length; w++) {
        var parts = c.words[w];
        var first = parts[0];
        if (lead && first && first.q === 0 && /^[A-Za-z_][A-Za-z0-9_]*=/.test(first.s)) {
          var eq = first.s.indexOf("="), name = first.s.slice(0, eq);
          var rest = [{ q: 0, s: first.s.slice(eq + 1) }].concat(parts.slice(1));
          assigns[name] = expandWord(sh, rest.map(function (p) { return p.q === 0 ? { q: 2, s: p.s } : p; }), xerr).join(" ");
          continue;
        }
        lead = false;
        words = words.concat(expandWord(sh, parts, xerr));
      }
      if (xerr.length) { errs = errs.concat(xerr.map(function (e) { return "bash: " + e; })); return { out: "", err: errs, status: 1 }; }
      if (!words.length) { for (var k in assigns) sh.env[k] = assigns[k]; stdin = ""; status = 0; continue; }
      if (words[0] === "export") { words.slice(1).forEach(function (x) { var e = x.indexOf("="); if (e > 0) sh.env[x.slice(0, e)] = x.slice(e + 1); }); continue; }
      var io = { stdin: stdin, out: [], raw: null, err: [], status: 0, cmd: words[0] };
      var redirOut = null;
      for (var r = 0; r < c.redirs.length; r++) {
        var rd = c.redirs[r], tgt = expandWord(sh, rd.parts, xerr);
        if (tgt.length !== 1) { errs.push("bash: " + rd.parts.map(function (p) { return p.s; }).join("") + ": ambiguous redirect"); return { out: "", err: errs, status: 1 }; }
        if (rd.op === "<") { var s = readArg(sh, tgt[0], io); if (s === null) { errs = errs.concat(io.err); return { out: "", err: errs, status: 1 }; } io.stdin = s; }
        else redirOut = { op: rd.op, path: tgt[0] };
      }
      var fn = CMDS[words[0]];
      if (!fn) { errs.push("bash: " + words[0] + ": command not found (not part of the simulator)"); return { out: "", err: errs, status: 127 }; }
      var saved = {};
      for (var an in assigns) { saved[an] = sh.env[an]; sh.env[an] = assigns[an]; }
      try { fn(sh, words.slice(1), io); }
      catch (e) { io.err.push(String(e.message || e)); io.status = 2; io.raw = ""; io.out = []; }
      for (var bn in saved) { if (saved[bn] === undefined) delete sh.env[bn]; else sh.env[bn] = saved[bn]; }
      var produced = io.raw !== null ? io.raw : joinLines(io.out);
      errs = errs.concat(io.err);
      status = io.status;
      if (redirOut) {
        var abs = norm(sh.cwd, redirOut.path, sh.env), po = parentOf(sh.tree, abs);
        if (!po.dir || po.dir.t !== "d") { errs.push("bash: " + redirOut.path + ": No such file or directory"); return { out: "", err: errs, status: 1 }; }
        var ex = po.dir.c[po.name];
        if (ex && ex.t === "d") { errs.push("bash: " + redirOut.path + ": Is a directory"); return { out: "", err: errs, status: 1 }; }
        po.dir.c[po.name] = mkfile(redirOut.op === ">>" && ex ? ex.s + produced : produced);
        produced = "";
      }
      stdin = produced;
      out = produced;
    }
    return { out: out, err: errs, status: status };
  }

  function run(sh, src) {
    var list;
    try { list = parse(src); } catch (e) { return { out: "", err: ["bash: " + e.message], status: 2 }; }
    var out = "", err = [], status = 0;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (it.sep === "&&" && status !== 0) continue;
      if (it.sep === "||" && status === 0) continue;
      var r = runPipeline(sh, it.pipeline);
      out += r.out; err = err.concat(r.err); status = r.status;
    }
    return { out: out, err: err, status: status };
  }

  /* ================= the ladder ================= */
  var RUNGS = [
    { id: "r1", label: "1 · cat | grep", cmd: "cat data/orders.csv | grep 8683 | wc -l",
      note: "Every line that mentions 8683 anywhere. Fast, and it answers a different question." },
    { id: "r2", label: "2 · + cut", cmd: "cut -d, -f2 data/orders.csv | grep -c '^8683$'",
      note: "Only the customer_id column, matched whole. Still one line per PAYMENT, and blind to padded IDs like 03082 and spaced ones like '8683 '." },
    { id: "r3", label: "3 · + sort | uniq -c", cmd: "cut -d, -f2 data/orders.csv | sort | uniq -c | sort -rn | head -5",
      note: "Every customer at once. sort puts equal keys next to each other so uniq -c can count them." },
    { id: "r4", label: "4 · + tail -n +2", cmd: "tail -n +2 data/orders.csv | cut -d, -f2 | sort | uniq -c | sort -rn | head -5",
      note: "Drop the header line before counting. The top five do not move; the total does." },
    { id: "r5", label: "5 · The cleaned answer", cmd: "tail -n +2 data/orders.csv | cut -d, -f1,2 | tr -d ' ' | awk -F, '{print $1\",\"$2+0}' | sort -u | cut -d, -f2 | sort | uniq -c | sort -rn | head -5",
      note: "One line per ORDER (sort -u on order_id,customer_id), trailing spaces deleted, leading zeros removed by +0. Matches the audited answer." }
  ];
  var ANTI = { id: "anti", label: "rm -rf as a cleanup habit", anti: true,
    cmd: "cd $SCRATCH && rm -rf *",
    safe: "cd \"${SCRATCH:?}\" && rm -rf ./*",
    note: "Meant to empty the scratch folder. SCRATCH was never set in this terminal, so cd went home and the glob matched everything there. Run on a COPY." };
  var BREAK = { id: "brk", label: "Break: raw keys, no sort before uniq", brk: true,
    cmd: "tail -n +2 data/orders.csv | cut -d, -f1,2 | sort -u | cut -d, -f2 | uniq -c | sort -rn | head -5",
    note: "The lazy version of rung 5: no clean, and uniq straight after a sort on a DIFFERENT key." };
  var QUESTIONS = [
    { id: "orders", label: "Distinct orders", cmd: "tail -n +2 data/orders.csv | cut -d, -f1 | sort -u | wc -l" },
    { id: "customers", label: "Distinct customers", cmd: "tail -n +2 data/orders.csv | cut -d, -f2 | tr -d ' ' | awk '{print $1+0}' | sort -u | wc -l" },
    { id: "late", label: "Late orders (delivered after the estimate)", cmd: "tail -n +2 data/orders.csv | cut -d, -f1,4,5 | sort -u | tr '/' ',' | awk -F, '{print ($5\"-\"$4\"-\"$3 > $2)}' | sort | uniq -c" },
    { id: "state", label: "Orders per state, top 5", cmd: "tail -n +2 data/orders.csv | cut -d, -f1,2 | tr -d ' ' | awk -F, '{print $2+0\",\"$1}' | sort -u | sort -t, -k1,1 > /tmp/o.csv; tail -n +2 data/customers.csv | sort -t, -k1,1 > /tmp/c.csv; join -t, /tmp/o.csv /tmp/c.csv | cut -d, -f4 | sort | uniq -c | sort -rn | head -5" },
    { id: "stateUnsorted", label: "Same join, customers.csv NOT sorted first", cmd: "tail -n +2 data/orders.csv | cut -d, -f1,2 | tr -d ' ' | awk -F, '{print $2+0\",\"$1}' | sort -u | sort -t, -k1,1 > /tmp/o.csv; tail -n +2 data/customers.csv > /tmp/c.csv; join -t, /tmp/o.csv /tmp/c.csv | wc -l" }
  ];

  function parseCounts(out) {
    return splitLines(out).map(function (l) { var m = l.match(/^\s*(\d+) (.*)$/); return m ? [+m[1], m[2]] : [0, l]; });
  }
  function fullCounts(sh, cmd) {
    // the same pipeline without "| head -5", to total every counted line
    var r = run(sh, cmd.replace(/ \| head -5$/, ""));
    return parseCounts(r.out).reduce(function (s, x) { return s + x[0]; }, 0);
  }

  function canon(data) {
    var out = { rungs: {}, questions: {}, anti: {}, brk: {}, fixtures: {} };
    RUNGS.forEach(function (R) {
      var sh = newShell(data), r = run(sh, R.cmd);
      if (R.id === "r1" || R.id === "r2") out.rungs[R.id] = { n: parseInt(r.out, 10) };
      else out.rungs[R.id] = { top: parseCounts(r.out), counted: fullCounts(newShell(data), R.cmd) };
    });
    // r5 stage by stage: lines left after each command of the cleaned pipeline
    var parts5 = RUNGS[4].cmd.split(" | "), stages = [];
    for (var si = 1; si < parts5.length; si++) stages.push(lineCount(run(newShell(data), parts5.slice(0, si).join(" | ")).out));
    out.rungs.r5.stages = stages;
    var shb = newShell(data), rb = run(shb, BREAK.cmd);
    var brkCust = String(data.meta.breakCustomer);
    var all = parseCounts(run(newShell(data), BREAK.cmd.replace(/ \| sort -rn \| head -5$/, "")).out);
    var forCust = all.filter(function (x) { return x[1].replace(/ /g, "").replace(/^0+/, "") === brkCust; });
    var noSortOnly = parseCounts(run(newShell(data), "tail -n +2 data/orders.csv | cut -d, -f1,2 | tr -d ' ' | awk -F, '{print $1\",\"$2+0}' | sort -u | cut -d, -f2 | uniq -c").out)
      .filter(function (x) { return x[1] === brkCust; });
    var noCleanOnly = parseCounts(run(newShell(data), "tail -n +2 data/orders.csv | cut -d, -f1,2 | sort -u | cut -d, -f2 | sort | uniq -c").out)
      .filter(function (x) { return x[1].replace(/ /g, "").replace(/^0+/, "") === brkCust; });
    out.brk = {
      top: parseCounts(rb.out), customer: +brkCust,
      linesForCustomer: forCust.length, largestLine: Math.max.apply(null, forCust.map(function (x) { return x[0]; })),
      noSortLines: noSortOnly.length, noSortLargest: Math.max.apply(null, noSortOnly.map(function (x) { return x[0]; })),
      noCleanLines: noCleanOnly.length, noCleanLargest: Math.max.apply(null, noCleanOnly.map(function (x) { return x[0]; }))
    };
    // anti-lever on a copy
    var sha = newShell(data);
    var before = countFiles(lookup(sha.tree, HOME + "/ferncastle"));
    var tmpOnly = countFiles(lookup(sha.tree, HOME + "/ferncastle/tmp"));
    sha.cwd = HOME + "/ferncastle/tmp";
    var ra = run(sha, ANTI.cmd);
    var shs = newShell(data); shs.cwd = HOME + "/ferncastle/tmp";
    var rs = run(shs, ANTI.safe);
    out.anti = { filesRemoved: sha.removed.files, linesRemoved: sha.removed.lines, intendedFiles: tmpOnly.files,
      treeFiles: before.files, safeStatus: rs.status, safeRemoved: shs.removed.files, status: ra.status };
    QUESTIONS.forEach(function (Q) {
      var r = run(newShell(data), Q.cmd);
      if (Q.id === "orders" || Q.id === "customers" || Q.id === "stateUnsorted") out.questions[Q.id] = parseInt(r.out, 10);
      else if (Q.id === "late") {
        var c = parseCounts(r.out), late = 0, on = 0;
        c.forEach(function (x) { if (x[1] === "1") late = x[0]; else if (x[1] === "0") on = x[0]; });
        out.questions.late = { late: late, onTime: on, share: late / (late + on) };
      } else out.questions[Q.id] = parseCounts(r.out);
    });
    var shf = newShell(data);
    out.fixtures = {
      crlfLines: parseInt(run(shf, "wc -l < fixtures/orders-crlf.csv").out, 10),
      crlfGrepEnd: parseInt(run(newShell(data), "grep -c '102.90$' fixtures/orders-crlf.csv").out, 10),
      plainGrepEnd: parseInt(run(newShell(data), "grep -c '102.90$' data/orders.csv").out, 10),
      crlfFixed: parseInt(run(newShell(data), "tr -d '\\r' < fixtures/orders-crlf.csv | grep -c '102.90$'").out, 10),
      y2018Rows: parseInt(run(newShell(data), "tail -n +2 \"exports 2018/orders 2018.csv\" | wc -l").out, 10),
      unquotedSpace: run(newShell(data), "wc -l exports 2018/orders 2018.csv").status
    };
    return out;
  }

  /* ================= selfTest: properties that must hold, and must FAIL on a planted fault ======= */
  function selfTest(plant) {
    var ok = true;
    var data = { files: { "orders.csv": "order_id,customer_id\n3,b\n1,a\n2,b\n1,a\n", "customers.csv": "x\n", "items.csv": "y\n" }, meta: {} };
    var sh = newShell(data);
    function check(cond) { if (!cond) ok = false; }
    // property 1: sort output is ordered, and sort | uniq -c conserves the line count
    var s = run(sh, "tail -n +2 data/orders.csv | cut -d, -f2 | sort").out.split("\n").filter(Boolean);
    if (plant) s = s.slice().reverse();
    for (var i = 1; i < s.length; i++) check(s[i - 1] <= s[i]);
    var c = parseCounts(run(sh, "tail -n +2 data/orders.csv | cut -d, -f2 | sort | uniq -c").out);
    check(c.reduce(function (a, x) { return a + x[0]; }, 0) === 4 && c.length === 2);
    // property 2: uniq without sort splits non-adjacent keys (the lesson must be reproducible)
    check(parseCounts(run(sh, "tail -n +2 data/orders.csv | cut -d, -f2 | uniq -c").out).length === 4);
    // property 3: tail -n +2 drops exactly one line; wc -l counts newlines
    check(run(sh, "wc -l < data/orders.csv").out.trim() === "5" && run(sh, "tail -n +2 data/orders.csv | wc -l").out.trim() === "4");
    // property 4: ${VAR:?} refuses an unset variable and stops the && chain
    var sh2 = newShell(data); var before = countFiles(sh2.tree).files;
    run(sh2, "cd \"${NOPE:?}\" && rm -rf ./*");
    check(countFiles(sh2.tree).files === before);
    return ok;
  }

  var api = { newShell: newShell, run: run, canon: canon, selfTest: selfTest, RUNGS: RUNGS, ANTI: ANTI, BREAK: BREAK, QUESTIONS: QUESTIONS, countFiles: countFiles, lookup: lookup };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.CLN = api;

  /* ================= the bench widget ================= */
  if (typeof document === "undefined") return;

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }

  function mount(host) {
    var data = root.CLN_DATA;
    if (!data) { host.textContent = "The bench data did not load."; return; }
    var testOk = selfTest(false) && !selfTest(true);
    var C = canon(data);
    var EX = data.excel || null;
    var audited = data.audited;
    host.innerHTML = "";
    host.appendChild(el("h4", null, "The pipe bench: one question, five rungs, two ways to make it worse"));
    host.appendChild(el("p", "cln-intro", "A sandboxed shell in your browser: nothing runs on your computer and no file of yours is touched. The rows are real (derived from Olist); the folder tree and the two fixtures are constructed."));

    var pick = el("div", "cln-presets");
    var all = RUNGS.concat([ANTI, BREAK]);
    all.forEach(function (R) {
      var b = el("button", "cln-preset" + (R.anti ? " is-anti" : "") + (R.brk ? " is-brk" : ""), esc(R.label));
      b.type = "button"; b.setAttribute("data-rung", R.id);
      b.addEventListener("click", function () { show(R.id); });
      pick.appendChild(b);
    });
    host.appendChild(pick);

    var term = el("div", "cln-term");
    var prompt = el("div", "cln-cmdrow");
    prompt.appendChild(el("span", "cln-ps", "you@ferncastle:~/ferncastle$"));
    var input = el("input", "cln-input"); input.type = "text"; input.spellcheck = false; input.setAttribute("aria-label", "Command to run in the sandbox");
    prompt.appendChild(input);
    var runBtn = el("button", "cln-run", "Run in the sandbox"); runBtn.type = "button";
    prompt.appendChild(runBtn);
    term.appendChild(prompt);
    var outBox = el("pre", "cln-out"); outBox.setAttribute("aria-live", "polite");
    term.appendChild(outBox);
    host.appendChild(term);

    var verdict = el("div", "cln-verdict");
    host.appendChild(verdict);
    var metrics = el("div", "cln-metrics");
    host.appendChild(metrics);

    var side = el("div", "cln-side");
    host.appendChild(side);
    host.appendChild(el("p", "cln-rail",
      "Honesty rail: the shell is a simulator of a taught subset. Real commands, real counts on the real derived rows; sort compares bytes as LC_ALL=C does, and uniq -c pads like GNU uniq. " +
      "Ferncastle is constructed. Data: derived, masked rows of the Olist Brazilian E-Commerce Public Dataset (Kaggle, olistbr), licence CC BY-NC-SA 4.0. " +
      "Self-test " + (testOk ? "passed" : "FAILED") + " on load."));

    function metric(label, value, unit, kind) {
      return '<div class="cln-metric"><div class="cln-mlabel">' + esc(label) + '</div><div class="cln-mvalue">' + esc(value) + '</div><div class="cln-munit">' + esc(unit) + '</div>' + (kind ? '<span class="cln-mkind">' + esc(kind) + '</span>' : '') + '</div>';
    }
    function topLine(top) { return top.length ? top[0][1].trim() + " with " + top[0][0] : "none"; }

    function exec(cmd, fresh) {
      var sh = fresh || newShell(data);
      var r = run(sh, cmd);
      var txt = r.out + (r.err.length ? r.err.join("\n") + "\n" : "");
      outBox.textContent = "$ " + cmd + "\n" + (txt || "(no output)\n") + "exit status " + r.status;
      return { r: r, sh: sh };
    }

    function show(id) {
      Array.prototype.forEach.call(pick.children, function (b) { b.classList.toggle("is-on", b.getAttribute("data-rung") === id); });
      var R = all.filter(function (x) { return x.id === id; })[0];
      input.value = R.cmd;
      var html = "", vcls = "is-ok", v = "";
      if (R.id === "anti") {
        var sh = newShell(data); sh.cwd = HOME + "/ferncastle/tmp";
        exec(R.cmd, sh);
        v = "On the copy, the cleanup removed " + C.anti.filesRemoved + " files (" + C.anti.linesRemoved.toLocaleString("en-US") + " lines of data). It was meant to remove " + C.anti.intendedFiles + ". The safe form, " + R.safe + ", stops with an error and removes " + C.anti.safeRemoved + ".";
        vcls = "is-bad";
        html = metric("Files the habit removed", C.anti.filesRemoved, "on the copy, of " + C.anti.treeFiles + " under ferncastle/", "measured") +
               metric("Files it was meant to remove", C.anti.intendedFiles, "the two in tmp/", "measured") +
               metric("Lines of data lost", C.anti.linesRemoved.toLocaleString("en-US"), "newlines in the removed files", "measured") +
               metric("Removed by the safe form", C.anti.safeRemoved, "${SCRATCH:?} refused the empty variable", "measured");
      } else if (R.id === "brk") {
        exec(R.cmd);
        var b = C.brk;
        v = "False count: customer " + b.customer + " shows as " + b.linesForCustomer + " separate lines, the largest " + b.largestLine + ", against an audited " + audited.topCount + ". Why: uniq merges only IDENTICAL, ADJACENT lines. Skip the sort and the same key arrives in pieces (" + b.noSortLines + " lines, largest " + b.noSortLargest + "); skip the clean and 8683 and '8683 ' are different bytes (" + b.noCleanLines + " lines, largest " + b.noCleanLargest + "). Sort right before uniq, clean the key first, and pin LC_ALL=C so the order is the same on every machine.";
        vcls = "is-bad";
        html = metric("Lines for customer " + b.customer, b.linesForCustomer, "should be 1", "measured") +
               metric("Largest of them", b.largestLine, "orders, audited " + audited.topCount, "measured") +
               metric("Without the sort only", b.noSortLargest, b.noSortLines + " lines", "measured") +
               metric("Without the clean only", b.noCleanLargest, b.noCleanLines + " lines", "measured");
      } else {
        exec(R.cmd);
        var x = C.rungs[R.id];
        if (R.id === "r1" || R.id === "r2") {
          v = (R.id === "r1" ? "Lines mentioning 8683: " : "Rows whose customer_id is exactly 8683: ") + x.n + ". Audited orders for customer 8683: " + audited.topCount + ".";
          vcls = x.n === audited.topCount ? "is-good" : "is-ok";
          html = metric("Pipe answer", x.n, "lines", "measured") + metric("Audited answer", audited.topCount, "orders by customer 8683", "measured");
        } else {
          var match = x.top.length && x.top[0][1].trim() === String(audited.topCustomer) && x.top[0][0] === audited.topCount && JSON.stringify(x.top.slice(1, 4).map(function (y) { return y[0]; })) === JSON.stringify(audited.next3);
          v = "Top customer: " + topLine(x.top) + ". Lines counted: " + x.counted.toLocaleString("en-US") + " (" + audited.orders.toLocaleString("en-US") + " distinct orders). " + (match ? "Matches the audited answer." : "Does not match the audited answer.");
          vcls = match ? "is-good" : "is-ok";
          html = metric("Top line", topLine(x.top), "count, customer_id", "measured") +
                 metric("Lines counted", x.counted.toLocaleString("en-US"), "audited " + audited.orders.toLocaleString("en-US") + " orders", "measured") +
                 metric("Matches audited", match ? "yes" : "no", "top 4 counts and the winner", "measured");
          if (x.stages) html += metric("Lines after each stage", x.stages[0] + " > " + x.stages[4] + " > " + x.stages[7] + " > 5", "after tail, sort -u, uniq -c, head", "measured");
        }
      }
      verdict.className = "cln-verdict " + vcls;
      verdict.innerHTML = '<b>' + esc(R.label) + '</b> · ' + esc(R.note) + '<br>' + esc(v);
      metrics.innerHTML = html;
    }

    function free() {
      var cmd = input.value.trim();
      if (!cmd) return;
      Array.prototype.forEach.call(pick.children, function (b) { b.classList.remove("is-on"); });
      var res = exec(cmd);
      verdict.className = "cln-verdict is-ok";
      verdict.innerHTML = "<b>Your command</b> · ran in a fresh sandbox" + (res.sh.removed.files ? ", and removed " + res.sh.removed.files + " files there (the real tree is untouched)" : "") + ".";
      metrics.innerHTML = "";
    }
    runBtn.addEventListener("click", free);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") free(); });

    // side by side with the Excel course
    var q = C.questions;
    function fmt(n) { return Number(n).toLocaleString("en-US"); }
    var rows = [
      ["Distinct orders", fmt(q.orders), EX ? fmt(EX.orders) : null],
      ["Distinct customers", fmt(q.customers), EX ? fmt(EX.customers) : null],
      ["Late orders", q.late.late + " of " + fmt(q.late.late + q.late.onTime), EX ? EX.late + " of " + fmt(EX.orders) : null],
      ["Late share", (q.late.share * 100).toFixed(2) + "%", EX ? (EX.lateShare * 100).toFixed(2) + "%" : null],
      ["Top state by orders", q.state[0][1] + " · " + q.state[0][0], null],
      ["Join with customers.csv unsorted", q.stateUnsorted + " of " + fmt(q.orders) + " orders matched", null]
    ];
    var t = '<table class="cln-table"><thead><tr><th>Ferncastle question</th><th>Pipe answer (this bench)</th><th>Spreadsheet answer (Excel course canon)</th></tr></thead><tbody>';
    rows.forEach(function (r) { t += "<tr><th>" + esc(r[0]) + "</th><td>" + esc(r[1]) + "</td><td>" + (r[2] === null ? '<span class="cln-na">not asked there</span>' : esc(r[2])) + "</td></tr>"; });
    t += "</tbody></table>";
    side.innerHTML = "<h5>The same questions, answered in a spreadsheet</h5>" + (EX ? "" : '<p class="cln-na">The Excel course canon was not available when this page was built; only the pipe answers are printed.</p>') + t;

    var start = host.getAttribute("data-rung");
    show(start === null || start === "" ? "r5" : start);
  }

  /* a plain sandbox terminal (session pages): one persistent shell, suggested commands, reset */
  function mountSandbox(host) {
    var data = root.CLN_DATA;
    if (!data) { host.textContent = "The sandbox data did not load."; return; }
    var sh = newShell(data), log = "";
    host.innerHTML = "";
    var rawTry = host.getAttribute("data-try") || "";
    // " ;; " separates suggestions so a suggestion can hold a pipe; plain "|" is the old form.
    var tries = (rawTry.indexOf(" ;; ") >= 0 ? rawTry.split(" ;; ") : rawTry.split("|")).map(function (x) { return x.trim(); }).filter(Boolean);
    var chips = el("div", "cln-presets");
    tries.forEach(function (c) {
      var b = el("button", "cln-preset", esc(c)); b.type = "button";
      b.addEventListener("click", function () { input.value = c; go(); });
      chips.appendChild(b);
    });
    host.appendChild(chips);
    var term = el("div", "cln-term");
    var row = el("div", "cln-cmdrow");
    var ps = el("span", "cln-ps", "");
    row.appendChild(ps);
    var input = el("input", "cln-input"); input.type = "text"; input.spellcheck = false; input.setAttribute("aria-label", "Command to run in the sandbox");
    row.appendChild(input);
    var runBtn = el("button", "cln-run", "Run"); runBtn.type = "button"; row.appendChild(runBtn);
    var reset = el("button", "cln-preset", "Reset the sandbox"); reset.type = "button"; row.appendChild(reset);
    term.appendChild(row);
    var outBox = el("pre", "cln-out"); outBox.setAttribute("aria-live", "polite");
    term.appendChild(outBox);
    host.appendChild(term);
    host.appendChild(el("p", "cln-rail", "A simulator in your browser: nothing runs on your computer. Ferncastle is constructed; its rows are derived from the Olist Brazilian E-Commerce Public Dataset (Kaggle, olistbr), CC BY-NC-SA 4.0. ls prints one name per line here; your terminal may print columns."));
    function prompt() { ps.textContent = "you@ferncastle:" + sh.cwd.replace(HOME, "~") + "$"; }
    function go() {
      var cmd = input.value.trim(); if (!cmd) return;
      var where = ps.textContent;
      var r = run(sh, cmd);
      log += where + " " + cmd + "\n" + r.out + (r.err.length ? r.err.join("\n") + "\n" : "");
      var lines = log.split("\n"); if (lines.length > 60) log = lines.slice(-60).join("\n");
      outBox.textContent = log;
      input.value = ""; prompt();
    }
    runBtn.addEventListener("click", go);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    reset.addEventListener("click", function () { sh = newShell(data); log = ""; outBox.textContent = "(a fresh copy of the Ferncastle folder)"; prompt(); });
    prompt();
    outBox.textContent = "(type a command, or press one of the suggestions)";
  }

  function boot() {
    var h = document.getElementById("cln-bench"); if (h) mount(h);
    Array.prototype.forEach.call(document.querySelectorAll(".cln-sandbox"), mountSandbox);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})(typeof window !== "undefined" ? window : this);
