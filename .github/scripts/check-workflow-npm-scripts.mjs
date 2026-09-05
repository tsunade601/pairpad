import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const workflowDir = path.join(root, '.github', 'workflows');
const packageCache = new Map();
const failures = [];

const loadPackage = (workingDirectory) => {
  const directory = workingDirectory === '.' ? root : path.resolve(root, workingDirectory);
  if (packageCache.has(directory)) return packageCache.get(directory);
  const packagePath = path.join(directory, 'package.json');
  if (!fs.existsSync(packagePath)) {
    failures.push(`No package.json found for workflow working-directory: ${workingDirectory}`);
    return null;
  }
  const manifest = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  packageCache.set(directory, manifest);
  return manifest;
};

const workflowFiles = fs.readdirSync(workflowDir)
  .filter((file) => file.endsWith('.yml') || file.endsWith('.yaml'))
  .map((file) => path.join(workflowDir, file));

for (const workflowPath of workflowFiles) {
  const lines = fs.readFileSync(workflowPath, 'utf8').split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    if (!/^\s{6}-\s/.test(lines[index])) continue;

    const stepLines = [lines[index]];
    for (let next = index + 1; next < lines.length && !/^\s{6}-\s/.test(lines[next]); next += 1) {
      stepLines.push(lines[next]);
      index = next;
    }

    const directoryLine = stepLines.find((line) => /^\s{8}working-directory:\s*/.test(line));
    const workingDirectory = directoryLine
      ? directoryLine.replace(/^\s{8}working-directory:\s*/, '').trim().replace(/^['"]|['"]$/g, '')
      : '.';
    for (const line of stepLines) {
      const commandMatch = line.match(/^\s+run:\s+.*?npm run ([A-Za-z0-9:_-]+)/);
      if (!commandMatch) continue;
      const scriptName = commandMatch[1];
      const manifest = loadPackage(workingDirectory);
      if (!manifest?.scripts?.[scriptName]) {
        failures.push(`${path.relative(root, workflowPath)} references missing npm script '${scriptName}' in ${workingDirectory}/package.json`);
      }
    }
  }
}

if (failures.length) {
  console.error('Workflow npm-script validation failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(`Workflow npm-script validation passed for ${workflowFiles.length} workflow files.`);
