#!/usr/bin/env node
import { Schema, loadSource } from './parser';

export interface Divergence {
  schema: string;
  field: string;
  issue: string;
  pair: string;
}

function norm(t: string): string {
  return t.replace(/\s+/g, '').replace(/integer/g, 'number');
}

export function compare(
  a: Schema[], b: Schema[], labelA: string, labelB: string
): Divergence[] {
  const result: Divergence[] = [];
  const pair = `${labelA} ↔ ${labelB}`;
  const mapA = new Map(a.map(s => [s.name, s]));
  const mapB = new Map(b.map(s => [s.name, s]));
  for (const [name, sa] of mapA) {
    const sb = mapB.get(name);
    if (!sb) continue;
    const fa = new Map(sa.fields.map(f => [f.name, f]));
    const fb = new Map(sb.fields.map(f => [f.name, f]));
    const allFields = new Set([...fa.keys(), ...fb.keys()]);
    for (const field of allFields) {
      const x = fa.get(field);
      const y = fb.get(field);
      if (!x) {
        result.push({ schema: name, field, issue: `missing in ${labelA}`, pair });
      } else if (!y) {
        result.push({ schema: name, field, issue: `missing in ${labelB}`, pair });
      } else {
        if (norm(x.type) !== norm(y.type)) {
          result.push({ schema: name, field, issue: `type: ${x.type} ≠ ${y.type}`, pair });
        }
        if (x.optional !== y.optional) {
          const l = x.optional ? 'optional' : 'required';
          const r = y.optional ? 'optional' : 'required';
          result.push({ schema: name, field, issue: `optionality: ${l} ≠ ${r}`, pair });
        }
      }
    }
  }
  return result;
}

export function triangleCheck(
  sources: { label: string; schemas: Schema[] }[]
): Divergence[] {
  const all: Divergence[] = [];
  for (let i = 0; i < sources.length; i++) {
    for (let j = i + 1; j < sources.length; j++) {
      all.push(...compare(
        sources[i].schemas, sources[j].schemas,
        sources[i].label, sources[j].label
      ));
    }
  }
  return all;
}

export function main(): void {
  const flags: Record<string, string> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 2) {
    if (argv[i].startsWith('--')) flags[argv[i].slice(2)] = argv[i + 1] || '';
  }
  if ('help' in flags || Object.keys(flags).length === 0) {
    console.log('Usage: typepact --spec <openapi> --backend <file.ts> --frontend <file.ts>');
    process.exit(0);
  }
  const sources: { label: string; schemas: Schema[] }[] = [];
  for (const key of ['spec', 'backend', 'frontend'] as const) {
    if (flags[key]) sources.push({ label: key, schemas: loadSource(flags[key]) });
  }
  if (sources.length < 2) {
    console.error('\x1b[31mError: provide at least 2 sources (--spec, --backend, --frontend)\x1b[0m');
    process.exit(1);
  }
  const divs = triangleCheck(sources);
  if (divs.length === 0) {
    console.log('\x1b[32m✔ All contracts are in sync!\x1b[0m');
    process.exit(0);
  }
  console.log(`\x1b[31m✘ Found ${divs.length} divergence(s):\x1b[0m\n`);
  for (const d of divs) {
    console.log(`  \x1b[33m${d.pair}\x1b[0m  ${d.schema}.${d.field}: ${d.issue}`);
  }
  process.exit(1);
}

const cliFlags = ['--spec', '--backend', '--frontend', '--help'];
if (process.argv.some(a => cliFlags.includes(a))) main();
