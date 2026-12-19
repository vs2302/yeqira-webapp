// Makes Next.js's WebAssembly SWC fallback usable offline.
//
// Windows Smart App Control can block Next's unsigned native compiler
// (@next/swc-win32-x64-msvc). Next then falls back to WebAssembly, but it only loads that from
// node_modules/next/wasm/ (where it would download it at runtime), not from the
// @next/swc-wasm-nodejs dependency installed by npm. This copies the installed package there.
// Harmless where the native compiler loads: Next tries native first.
import { cpSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
try {
  const source = dirname(require.resolve("@next/swc-wasm-nodejs/package.json"));
  const target = join(dirname(require.resolve("next/package.json")), "wasm", "@next", "swc-wasm-nodejs");
  if (!existsSync(join(target, "wasm.js"))) {
    cpSync(source, target, { recursive: true });
    console.log("prepared Next.js WebAssembly compiler fallback");
  }
} catch (err) {
  console.warn(`skipped WebAssembly compiler fallback: ${err.message}`);
}
