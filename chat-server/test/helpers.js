import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
export const tmpDir = () => mkdtempSync(join(tmpdir(), "chat-test-"));
export const SECRET = "x".repeat(40);
