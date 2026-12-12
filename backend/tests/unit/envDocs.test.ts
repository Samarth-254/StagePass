import fs from 'node:fs';
import path from 'node:path';

describe('Environment variable documentation drift check', () => {
  it('ensures every key in env.ts envSchema is documented in backend/.env.example and README.md', () => {
    const repoRoot = path.resolve(__dirname, '../../..');
    const envTs = fs.readFileSync(path.join(repoRoot, 'backend/src/config/env.ts'), 'utf8');
    const envExample = fs.readFileSync(path.join(repoRoot, 'backend/.env.example'), 'utf8');
    const readme = fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8');

    const schemaMatch = /const envSchema = z\.object\(\{([\s\S]*?)\}\);/.exec(envTs);
    expect(schemaMatch).not.toBeNull();

    const keys = Array.from(schemaMatch![1].matchAll(/^\s*([A-Z0-9_]+)\s*:/gm)).map(
      (m) => m[1],
    );
    expect(keys.length).toBeGreaterThan(10);

    for (const key of keys) {
      expect(envExample).toMatch(new RegExp(`^#?\\s*${key}=`, 'm'));
      expect(readme).toContain(`\`${key}\``);
    }
  });
});
