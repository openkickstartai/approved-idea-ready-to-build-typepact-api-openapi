import { readFileSync } from 'fs';
import * as yaml from 'js-yaml';

export interface Field {
  name: string;
  type: string;
  optional: boolean;
}

export interface Schema {
  name: string;
  fields: Field[];
}

function openAPIType(prop: Record<string, unknown>): string {
  if (!prop) return 'unknown';
  if (typeof prop.$ref === 'string') return prop.$ref.split('/').pop()!;
  if (prop.type === 'integer') return 'number';
  if (prop.type === 'array' && prop.items) {
    return `${openAPIType(prop.items as Record<string, unknown>)}[]`;
  }
  return (prop.type as string) || 'unknown';
}

export function parseOpenAPI(content: string): Schema[] {
  const spec = content.trim().startsWith('{')
    ? JSON.parse(content)
    : yaml.load(content);
  const raw = spec as Record<string, unknown>;
  const comp = raw?.components as Record<string, unknown> | undefined;
  const schemas = (comp?.schemas || {}) as Record<string, Record<string, unknown>>;
  return Object.entries(schemas).map(([name, s]) => {
    const req = new Set<string>((s.required as string[]) || []);
    const props = (s.properties || {}) as Record<string, Record<string, unknown>>;
    const fields: Field[] = Object.entries(props).map(([k, v]) => ({
      name: k,
      type: openAPIType(v),
      optional: !req.has(k),
    }));
    return { name, fields };
  });
}

export function parseTypeScript(content: string): Schema[] {
  const schemas: Schema[] = [];
  const re = /(?:export\s+)?(?:interface|type)\s+(\w+)\s*(?:=\s*)?\{([^}]+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    const fields: Field[] = [];
    const fr = /(\w+)(\?)?:\s*([^;,\n]+)/g;
    let fm: RegExpExecArray | null;
    while ((fm = fr.exec(m[2])) !== null) {
      fields.push({ name: fm[1], type: fm[3].trim(), optional: fm[2] === '?' });
    }
    schemas.push({ name: m[1], fields });
  }
  return schemas;
}

export function loadSource(filePath: string): Schema[] {
  const content = readFileSync(filePath, 'utf-8');
  if (/\.(ya?ml|json)$/.test(filePath)) return parseOpenAPI(content);
  return parseTypeScript(content);
}
