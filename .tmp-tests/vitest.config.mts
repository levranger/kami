import { defineConfig } from "vitest/config";
import path from "node:path";
export default defineConfig({ resolve: { alias: { "@": path.resolve("/home/claude/kami/src") } }, test: { include: ["/home/claude/tests/*.test.ts"], root: "/home/claude/kami" } });
