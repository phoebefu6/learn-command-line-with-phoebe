#!/usr/bin/env python3
"""Python reference for the pipe bench (learn-command-line-with-phoebe), by Phoebe Fu.

Computes every number the bench prints straight from the Ferncastle CSVs with the Python
standard library only, WITHOUT a shell and without the simulator: each pipeline is restated as what it
means (a filter, a projection, a distinct, a count, a byte-order sort with GNU's last-resort rule,
a merge join). Prints JSON in the same shape as materials/cln-node.js so compare-ladder.py can
compare the two by VALUE.

Ferncastle is a constructed case; rows are derived, masked Olist rows (CC BY-NC-SA 4.0).
Usage: python3 -I materials/cln_reference.py [repo]
"""
import json
import os
import re
import sys
from collections import Counter

REPO = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FERN = os.path.join(REPO, "materials", "ferncastle")


def lines_of(text):
    a = text.split("\n")
    if a and a[-1] == "":
        a.pop()
    return a


def uniq_c(seq):
    """uniq -c: runs of IDENTICAL ADJACENT lines -> [(count, line)]."""
    out = []
    for x in seq:
        if out and out[-1][1] == x:
            out[-1][0] += 1
        else:
            out.append([1, x])
    return out


def rn_top(pairs, k=5):
    """sort -rn on '%7d key' lines in byte order: numeric desc, then the whole line desc
    (GNU's last-resort comparison, reversed by -r). Returns the first k as [count, key]."""
    lines = sorted(((c, "%7d %s" % (c, key)) for c, key in pairs), reverse=True)
    return [[c, ln[8:]] for c, ln in lines[:k]]


def awk_plus0(s):
    m = re.match(r"[ \t]*[-+]?(\d+\.?\d*|\.\d+)", s)
    v = float(m.group(0)) if m else 0.0
    return str(int(v)) if v == int(v) else repr(v)


def main():
    txt = {n: open(os.path.join(FERN, n), encoding="ascii", newline="").read() for n in ("orders.csv", "customers.csv", "items.csv")}
    L = lines_of(txt["orders.csv"])
    body = L[1:]
    F = [ln.split(",") for ln in L]
    out = {"rungs": {}, "questions": {}, "anti": {}, "brk": {}, "fixtures": {}}

    # rung 1: lines containing 8683 anywhere; rung 2: field 2 exactly 8683
    out["rungs"]["r1"] = {"n": sum(1 for ln in L if "8683" in ln)}
    out["rungs"]["r2"] = {"n": sum(1 for f in F if len(f) > 1 and f[1] == "8683")}
    # rung 3: count raw field 2 over every line (header included); rung 4: header dropped
    c3 = Counter(f[1] for f in F)
    out["rungs"]["r3"] = {"top": rn_top([(v, k) for k, v in c3.items()]), "counted": sum(c3.values())}
    c4 = Counter(f[1] for f in F[1:])
    out["rungs"]["r4"] = {"top": rn_top([(v, k) for k, v in c4.items()]), "counted": sum(c4.values())}
    # rung 5: one row per order, key trimmed and read as a number
    pairs5 = {(f[0], awk_plus0(f[1].replace(" ", ""))) for f in F[1:]}
    c5 = Counter(c for _, c in pairs5)
    out["rungs"]["r5"] = {"top": rn_top([(v, k) for k, v in c5.items()]), "counted": sum(c5.values()),
                          # lines left after tail, cut, tr, awk, sort -u, cut, sort, uniq -c, sort -rn
                          "stages": [len(body)] * 4 + [len(pairs5)] * 3 + [len(c5)] * 2}

    # break: distinct raw "order,customer" lines in byte order, then uniq on the customer column
    first = {}
    for f in F[1:]:
        first.setdefault(f[0], f)
    cnt = Counter(int(f[1].strip()) for f in first.values())
    brk = sorted(cnt.items(), key=lambda kv: (-kv[1], kv[0]))[0][0]
    raw_pairs = sorted({f[0] + "," + f[1] for f in F[1:]})
    runs = uniq_c([p.split(",", 1)[1] for p in raw_pairs])
    norm = lambda k: k.replace(" ", "").lstrip("0")
    mine = [c for c, k in runs if norm(k) == str(brk)]
    ns_pairs = sorted({f[0] + "," + awk_plus0(f[1].replace(" ", "")) for f in F[1:]})
    ns_runs = [c for c, k in uniq_c([p.split(",", 1)[1] for p in ns_pairs]) if k == str(brk)]
    nc = Counter(p.split(",", 1)[1] for p in raw_pairs)
    nc_mine = [v for k, v in nc.items() if norm(k) == str(brk)]
    out["brk"] = {"top": rn_top(runs), "customer": brk,
                  "linesForCustomer": len(mine), "largestLine": max(mine),
                  "noSortLines": len(ns_runs), "noSortLargest": max(ns_runs),
                  "noCleanLines": len(nc_mine), "noCleanLargest": max(nc_mine)}

    # anti-lever: the files under ~/ferncastle on the copy (data, fixtures, exports, tmp, README)
    y2018 = [L[0]] + [ln for ln in body if ln.split(",")[2][:4] == "2018"]
    tree = {
        "data/orders.csv": txt["orders.csv"], "data/customers.csv": txt["customers.csv"], "data/items.csv": txt["items.csv"],
        "fixtures/orders-crlf.csv": "\r\n".join(L) + "\r\n",
        "exports 2018/orders 2018.csv": "\n".join(y2018) + "\n",
        "tmp/scratch-1.txt": "\n".join(L[:3]) + "\n", "tmp/scratch-2.txt": "\n".join(L[-3:]) + "\n",
        "README.txt": "x\n",
    }
    out["anti"] = {"filesRemoved": len(tree), "linesRemoved": sum(v.count("\n") for v in tree.values()),
                   "intendedFiles": sum(1 for k in tree if k.startswith("tmp/")), "treeFiles": len(tree),
                   "safeStatus": 1, "safeRemoved": 0, "status": 0}

    # the Ferncastle questions
    out["questions"]["orders"] = len({f[0] for f in F[1:]})
    out["questions"]["customers"] = len({awk_plus0(f[1].replace(" ", "")) for f in F[1:]})
    trip = {(f[0], f[3], f[4]) for f in F[1:]}
    late = sum(1 for _, est, dl in trip if f"{dl[6:10]}-{dl[3:5]}-{dl[0:2]}" > est)
    out["questions"]["late"] = {"late": late, "onTime": len(trip) - late, "share": late / len(trip)}
    o_lines = sorted({awk_plus0(f[1].replace(" ", "")) + "," + f[0] for f in F[1:]},
                     key=lambda s: (s.split(",")[0], s))
    c_body = lines_of(txt["customers.csv"])[1:]
    c_sorted = sorted(c_body, key=lambda s: (s.split(",")[0], s))

    def merge_join(A, B):
        res, i, j = [], 0, 0
        key = lambda s: s.split(",")[0]
        while i < len(A) and j < len(B):
            ka, kb = key(A[i]), key(B[j])
            if ka < kb:
                i += 1
            elif ka > kb:
                j += 1
            else:
                i2 = i
                while i2 < len(A) and key(A[i2]) == ka:
                    i2 += 1
                j2 = j
                while j2 < len(B) and key(B[j2]) == kb:
                    j2 += 1
                for x in A[i:i2]:
                    for y in B[j:j2]:
                        res.append(",".join([ka] + x.split(",")[1:] + y.split(",")[1:]))
                i, j = i2, j2
        return res

    joined = merge_join(o_lines, c_sorted)
    st = Counter(r.split(",")[3] for r in joined)
    out["questions"]["state"] = rn_top([(v, k) for k, v in st.items()])
    out["questions"]["stateUnsorted"] = len(merge_join(o_lines, c_body))

    crlf = tree["fixtures/orders-crlf.csv"]
    pat = re.compile(r"102.90$")
    out["fixtures"] = {
        "crlfLines": crlf.count("\n"),
        "crlfGrepEnd": sum(1 for ln in lines_of(crlf) if pat.search(ln)),
        "plainGrepEnd": sum(1 for ln in L if pat.search(ln)),
        "crlfFixed": sum(1 for ln in lines_of(crlf.replace("\r", "")) if pat.search(ln)),
        "y2018Rows": len(y2018) - 1,
        "unquotedSpace": 0 if all(p in tree for p in ("exports", "2018/orders", "2018.csv")) else 1,
    }
    json.dump(out, sys.stdout, indent=1)


if __name__ == "__main__":
    main()
