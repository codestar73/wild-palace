import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const enginePath = path.join(process.cwd(), "node_modules", ".prisma", "client", "query_engine-windows.dll.node");
const result = spawnSync("npx", ["prisma", "generate"], {
  cwd: process.cwd(),
  stdio: "pipe",
  shell: process.platform === "win32",
  encoding: "utf8",
});

if (result.status === 0) {
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  process.exit(0);
}

const output = `${result.stdout}\n${result.stderr}`;
const isWindowsLockedPrismaEngine = output.includes("EPERM")
  && output.includes("query_engine-windows.dll.node")
  && existsSync(enginePath);

if (isWindowsLockedPrismaEngine) {
  console.warn("Prisma generate hit a Windows file lock on query_engine-windows.dll.node.");
  console.warn("Existing Prisma client is present, so continuing dev startup.");
  process.exit(0);
}

process.stdout.write(result.stdout);
process.stderr.write(result.stderr);
process.exit(result.status ?? 1);
