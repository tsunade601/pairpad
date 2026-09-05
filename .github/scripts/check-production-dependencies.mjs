import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const projects = ['backend', 'frontend', 'execution-worker'];

for (const project of projects) {
  const dir = path.join(root, project);
  const packagePath = path.join(dir, 'package.json');
  const lockPath = path.join(dir, 'package-lock.json');
  if (!fs.existsSync(packagePath) || !fs.existsSync(lockPath)) {
    throw new Error(`${project} must contain package.json and package-lock.json.`);
  }

  const result = spawnSync('npm', ['audit', '--omit=dev', '--audit-level=high'], {
    cwd: dir,
    stdio: 'inherit',
  });
  if (result.status !== 0) throw new Error(`Production dependency audit failed for ${project}.`);
}

console.log('Production dependency audits and lockfile presence checks passed.');
