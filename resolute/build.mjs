import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const typeScriptCompiler = path.join(
  projectRoot,
  "node_modules",
  "typescript",
  "bin",
  "tsc"
);

execFileSync(
  process.execPath,
  [typeScriptCompiler, "-p", path.join(projectRoot, "tsconfig.resolute.json")],
  { cwd: projectRoot, stdio: "inherit" }
);
