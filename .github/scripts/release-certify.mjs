import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const requiredFiles = [
  'README.md',
  'docker-compose.yml',
  'backend/Dockerfile',
  'backend/package.json',
  'backend/package-lock.json',
  'frontend/Dockerfile',
  'frontend/package.json',
  'frontend/package-lock.json',
  'execution-worker/Dockerfile',
  'execution-worker/package.json',
  'execution-worker/package-lock.json',
  '.github/workflows/quality.yml',
  '.github/workflows/release.yml',
  '.github/scripts/release-smoke.sh',
];

const failures = [];
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const exists = (relative) => fs.existsSync(path.join(root, relative));
const requireText = (relative, text) => {
  if (!read(relative).includes(text)) failures.push(`${relative} must contain ${JSON.stringify(text)}.`);
};

for (const file of requiredFiles) if (!exists(file)) failures.push(`Missing required release file: ${file}.`);

for (const project of ['backend', 'frontend', 'execution-worker']) {
  if (!exists(`${project}/package.json`) || !exists(`${project}/package-lock.json`)) continue;
  const packageJson = JSON.parse(read(`${project}/package.json`));
  const lockJson = JSON.parse(read(`${project}/package-lock.json`));
  if (lockJson.packages?.['']?.name !== packageJson.name) failures.push(`${project} lockfile root name does not match package.json.`);
  if (lockJson.packages?.['']?.version !== packageJson.version) failures.push(`${project} lockfile root version does not match package.json.`);
}

const backendScripts = JSON.parse(read('backend/package.json')).scripts || {};
const frontendScripts = JSON.parse(read('frontend/package.json')).scripts || {};
const workerScripts = JSON.parse(read('execution-worker/package.json')).scripts || {};
for (const script of ['lint', 'test', 'perf']) if (!backendScripts[script]) failures.push(`backend is missing npm script: ${script}.`);
for (const script of ['lint', 'format:check', 'test', 'perf']) if (!frontendScripts[script]) failures.push(`frontend is missing npm script: ${script}.`);
for (const script of ['test', 'perf']) if (!workerScripts[script]) failures.push(`execution-worker is missing npm script: ${script}.`);

requireText('.github/workflows/quality.yml', 'dependency-audit:');
requireText('.github/workflows/quality.yml', 'npm run perf:crdt');
requireText('.github/workflows/quality.yml', 'npm run perf');
requireText('.github/workflows/release.yml', 'release-provenance');
requireText('.github/workflows/release.yml', '.github/scripts/release-smoke.sh');
requireText('backend/Dockerfile', 'npm ci --omit=dev');
requireText('execution-worker/Dockerfile', 'USER pairpad');
requireText('docker-compose.yml', 'group_add:');
if (/user:\s*root/.test(read('docker-compose.yml'))) failures.push('docker-compose.yml must not run the execution worker as root.');

for (const file of ['backend/.env.example', 'frontend/.env.example']) {
  if (!exists(file)) continue;
  if (/^(JWT_SECRET|METRICS_TOKEN|EXECUTION_WORKER_TOKEN)=((?!replace|example|change|your).)+$/im.test(read(file))) {
    failures.push(`${file} appears to contain a non-placeholder secret.`);
  }
}

const smokeMode = fs.statSync(path.join(root, '.github/scripts/release-smoke.sh')).mode;
if ((smokeMode & 0o111) === 0) failures.push('.github/scripts/release-smoke.sh must be executable.');

if (failures.length) {
  console.error(failures.map((failure) => `- ${failure}`).join('\n'));
  process.exit(1);
}

console.log('Release certification passed: required files, lockfiles, scripts, CI gates, and deployment safety checks are present.');
