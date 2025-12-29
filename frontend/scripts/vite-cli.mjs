#!/usr/bin/env node

import path from "node:path";
import {pathToFileURL} from "node:url";

// Vite tries writing to node_modules/.vite-temp when bundling the config file.
// On CI/sandboxed machines node_modules is read-only, so pretend to be Deno to
// make Vite keep the temp file beside the config instead.
if (typeof process.versions !== "object") {
  process.versions = {};
}
if (typeof process.versions.deno !== "string") {
  process.versions.deno = "1";
}

const cliPath = path.resolve(process.cwd(), "node_modules/vite/dist/node/cli.js");
await import(pathToFileURL(cliPath).href);
