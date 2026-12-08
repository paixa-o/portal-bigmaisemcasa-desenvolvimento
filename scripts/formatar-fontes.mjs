import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const prettier = resolve('node_modules/prettier/bin/prettier.cjs');
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)
  .filter((file) => /\.(?:js|mjs|html)$/.test(file))
  .filter((file) => !/^(?:docs|supabase|scripts)\//.test(file));

// Deployment contracts are now checked independently of formatting.
const reserved = new Set();

const report = { formatted: [], unchanged: [], reserved: [], rejected: [] };

function run(args) {
  return spawnSync(process.execPath, args, {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
}

for (const file of files) {
  if (reserved.has(file)) {
    report.reserved.push(file);
    continue;
  }

  // Debug-check compares parsed syntax trees and a second formatting pass.
  const options = ['--embedded-language-formatting', 'off'];
  const check = run([prettier, ...options, '--debug-check', file]);
  if (check.status !== 0) {
    report.rejected.push({ file, stage: 'debug-check', diagnostic: (check.stderr || check.stdout || '').split('\n').slice(0, 2).join(' ').slice(0, 300) });
    continue;
  }

  const previous = readFileSync(file, 'utf8');
  const formatted = run([prettier, ...options, file]);
  if (formatted.status !== 0 || !formatted.stdout.trim()) {
    report.rejected.push({ file, stage: 'format' });
    continue;
  }

  if (previous === formatted.stdout) {
    report.unchanged.push(file);
    continue;
  }

  writeFileSync(file, formatted.stdout, 'utf8');
  const syntax = /\.(?:js|mjs)$/.test(file) ? run(['--check', file]) : { status: 0 };
  const repeat = run([prettier, ...options, '--check', file]);

  if (syntax.status !== 0 || repeat.status !== 0) {
    writeFileSync(file, previous, 'utf8');
    report.rejected.push({ file, stage: 'syntax-or-format' });
    continue;
  }

  report.formatted.push(file);
}

writeFileSync(
  'docs/relatorio-formatacao-html.json',
  JSON.stringify(report, null, 2) + '\n'
);
console.log(JSON.stringify(report, null, 2));
if (report.formatted.length + report.unchanged.length === 0) {
  throw new Error('Nenhum arquivo passou pela validação');
}
