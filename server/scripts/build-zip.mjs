// Builds figma-mcp-bridge-plus.zip: the plugin plus the server bundled into
// one file, so people can run it with Node alone (no npm install, no build).
// Run from the repo root after building the plugin: node server/scripts/build-zip.mjs
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const out = path.join(root, ".zip-build");
const dir = path.join(out, "figma-mcp-bridge-plus");
const { version } = JSON.parse(readFileSync(path.join(root, "server/package.json"), "utf8"));

rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(dir, "plugin"), { recursive: true });

await build({
  entryPoints: [path.join(root, "server/src/index.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  outfile: path.join(dir, "server/figma-mcp-bridge-plus.mjs"),
  // ws loads these native speed-ups only if they're installed.
  external: ["bufferutil", "utf-8-validate"],
  banner: {
    js: 'import { createRequire as __cr } from "node:module"; const require = __cr(import.meta.url);',
  },
  // version.ts reads package.json at runtime, which isn't in the zip.
  plugins: [
    {
      name: "inline-version",
      setup(b) {
        b.onResolve({ filter: /\/version\.js$/ }, () => ({ path: "version", namespace: "v" }));
        b.onLoad({ filter: /.*/, namespace: "v" }, () => ({
          contents: `export const VERSION = ${JSON.stringify(version)};`,
          loader: "js",
        }));
      },
    },
  ],
  logLevel: "warning",
});

cpSync(path.join(root, "plugin/manifest.json"), path.join(dir, "plugin/manifest.json"));
cpSync(path.join(root, "plugin/dist"), path.join(dir, "plugin/dist"), { recursive: true });
cpSync(path.join(root, "LICENSE.md"), path.join(dir, "LICENSE.md"));
writeFileSync(
  path.join(dir, "README.txt"),
  `Figma MCP Bridge Plus ${version}

plugin/  In Figma: Plugins > Development > Import plugin from manifest, pick plugin/manifest.json
server/  Point your AI tool's MCP config at server/figma-mcp-bridge-plus.mjs (needs Node 20 or newer)

Setup guide: https://unslop.email/tools/figma-mcp-bridge
Code: https://github.com/equal-strain/figma-mcp-bridge-plus
`
);

const zip = path.join(root, "figma-mcp-bridge-plus.zip");
rmSync(zip, { force: true });
execFileSync("zip", ["-qr", zip, "figma-mcp-bridge-plus"], { cwd: out });
rmSync(out, { recursive: true, force: true });
console.log(`Built figma-mcp-bridge-plus.zip (${version})`);
