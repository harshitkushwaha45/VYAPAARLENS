import { spawn } from 'node:child_process';

const processes = [
  { name: 'db:local', cmd: 'npm', args: ['run', 'db:local'] },
  { name: 'api', cmd: 'npm', args: ['--workspace=@vyapaarlens/api', 'run', 'dev'] },
  { name: 'agency', cmd: 'npm', args: ['--workspace=@vyapaarlens/agency', 'run', 'dev'] },
  { name: 'retail', cmd: 'npm', args: ['--workspace=@vyapaarlens/retail', 'run', 'dev'] },
];

const children = [];

function startProcess(item) {
  const child = spawn(item.cmd, item.args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[dev] ${item.name} exited with code ${code}`);
    }
  });
  children.push(child);
}

console.log('[dev] Starting local PostgreSQL, API (:4000), Agency (:5173), and Retail SaaS (:5174)...');
startProcess(processes[0]);

setTimeout(() => {
  startProcess(processes[1]);
  startProcess(processes[2]);
  startProcess(processes[3]);
}, 2500);

function shutdown() {
  console.log('\n[dev] Stopping all VyapaarLens services...');
  for (const c of children) {
    c.kill('SIGINT');
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
