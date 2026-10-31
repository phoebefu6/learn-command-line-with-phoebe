// Node runner: loads assets/cln-data.js and assets/cln-live.js exactly as the browser does and
// prints the canon as JSON. Compare with: python3 -I materials/cln_reference.py <repo>
const fs = require("fs"), path = require("path"), vm = require("vm");
const repo = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const ctx = { window: {} }; ctx.window.window = ctx.window;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(repo, "assets/cln-data.js"), "utf8"), ctx);
const api = require(path.join(repo, "assets/cln-live.js"));
if (!api.selfTest(false) || api.selfTest(true)) { process.stderr.write("selfTest failed (or failed to catch the planted fault)\n"); process.exit(2); }
process.stdout.write(JSON.stringify(api.canon(ctx.window.CLN_DATA), null, 1));
