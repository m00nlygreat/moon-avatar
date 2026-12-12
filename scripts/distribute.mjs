import { build } from "esbuild";
import { mkdir, writeFile, copyFile, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
const types = "dist/types";
execFileSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "--project", "tsconfig.release.json"],
  { stdio: "inherit" },
);
const version = JSON.parse(
  await readFile("packages/react/package.json", "utf8"),
).version;
for (const [src, name] of [
  ["core", "core"],
  ["react", "react"],
  ["character-moon", "moon"],
]) {
  const dir = "dist/" + name;
  const react = name === "react";
  await mkdir(dir, { recursive: true });
  const exports = {};
  for (const entry of react
    ? ["index", "landing", "landing-motion"]
    : ["index"]) {
    const ext = react ? "tsx" : "ts";
    await build({
      entryPoints: ["packages/" + src + "/src/" + entry + "." + ext],
      outfile: dir + "/" + entry + ".js",
      bundle: true,
      platform: "browser",
      format: "esm",
      jsx: "automatic",
      loader: { ".svg": "text" },
      external: [
        "react",
        "react/jsx-runtime",
        "@m00n/avatar-core",
        "./landing-motion.js",
      ],

      plugins: [
        {
          name: "raw-svg",
          setup(b) {
            b.onResolve({ filter: /\.svg\?raw$/ }, (a) => ({
              path: resolve(a.resolveDir, a.path.slice(0, -4)),
            }));
          },
        },
      ],
    });
    if (entry !== "landing-motion") {
      await copyFile(
        types + "/" + src + "/src/" + entry + ".d.ts",
        dir + "/" + entry + ".d.ts",
      );
      exports[entry === "index" ? "." : "./" + entry] = {
        types: "./" + entry + ".d.ts",
        import: "./" + entry + ".js",
        default: "./" + entry + ".js",
      };
    }
  }
  if (name === "moon")
    for (const name of ["mouth", "hair"])
      await copyFile(
        types + "/character-moon/src/" + name + ".d.ts",
        dir + "/" + name + ".d.ts",
      );
  if (name === "core")
    await copyFile(types + "/core/src/lip-sync.d.ts", dir + "/lip-sync.d.ts");
  const meta = {
    name: "@m00n/avatar-" + name,
    version,
    type: "module",
    exports,
    sideEffects: false,
  };
  if (react) {
    meta.peerDependencies = { react: ">=19", "@m00n/avatar-core": version };
    meta.peerDependenciesMeta = { "@m00n/avatar-core": { optional: true } };
  }
  await writeFile(dir + "/package.json", JSON.stringify(meta, null, 2) + "\n");
}
