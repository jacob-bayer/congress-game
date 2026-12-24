/**
 * Node built-ins for tests that read files from disk. The project has no @types/node (and no need
 * for it at runtime), so this declares just what the tests use. Never import this from app code.
 */
interface NodeFs {
  readFileSync(path: URL): Uint8Array;
  readFileSync(path: URL, encoding: 'utf8'): string;
  existsSync(path: URL): boolean;
  readdirSync(path: URL, options: { recursive: true; withFileTypes?: false }): string[];
}
interface NodeCrypto {
  createHash(algorithm: 'sha256'): { update(data: Uint8Array): { digest(encoding: 'hex'): string } };
}
const nodeProcess = (globalThis as unknown as { process: { getBuiltinModule(id: string): unknown } }).process;

export const fs = nodeProcess.getBuiltinModule('node:fs') as NodeFs;
export const crypto = nodeProcess.getBuiltinModule('node:crypto') as NodeCrypto;

/** The repository root, as a directory URL. */
export const repoRoot = new URL('../../', import.meta.url);
