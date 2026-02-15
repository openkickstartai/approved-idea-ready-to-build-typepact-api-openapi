import { describe, it, expect } from 'vitest';
import { parseOpenAPI, parseTypeScript } from '../src/parser';
import { compare, triangleCheck } from '../src/index';

const specYAML = `
openapi: "3.0.0"
info: { title: Test, version: "1.0" }
paths: {}
components:
  schemas:
    User:
      type: object
      required: [id, name]
      properties:
        id: { type: integer }
        name: { type: string }
        email: { type: string }
    Post:
      type: object
      required: [title]
      properties:
        title: { type: string }
        tags: { type: array, items: { type: string } }
`;

const backendTS = `
export interface User {
  id: number;
  name: string;
  email?: string;
}
export interface Post {
  title: string;
  tags: string[];
}
`;

describe('parseOpenAPI', () => {
  it('extracts schemas with correct types and optionality', () => {
    const schemas = parseOpenAPI(specYAML);
    expect(schemas).toHaveLength(2);
    const user = schemas.find(s => s.name === 'User')!;
    expect(user.fields).toHaveLength(3);
    expect(user.fields[0]).toEqual({ name: 'id', type: 'number', optional: false });
    expect(user.fields[2]).toEqual({ name: 'email', type: 'string', optional: true });
    const post = schemas.find(s => s.name === 'Post')!;
    expect(post.fields[1]).toEqual({ name: 'tags', type: 'string[]', optional: true });
  });

  it('handles JSON format', () => {
    const json = JSON.stringify({
      components: { schemas: { Item: {
        type: 'object', required: ['id'],
        properties: { id: { type: 'integer' }, label: { type: 'string' } },
      } } },
    });
    const schemas = parseOpenAPI(json);
    expect(schemas[0].fields[0].type).toBe('number');
  });
});

describe('parseTypeScript', () => {
  it('parses interfaces with optional fields', () => {
    const schemas = parseTypeScript(backendTS);
    expect(schemas).toHaveLength(2);
    const user = schemas.find(s => s.name === 'User')!;
    expect(user.fields.find(f => f.name === 'email')!.optional).toBe(true);
    expect(user.fields.find(f => f.name === 'id')!.optional).toBe(false);
  });

  it('parses type aliases', () => {
    const code = 'type Config = { host: string; port: number; debug?: boolean }';
    const schemas = parseTypeScript(code);
    expect(schemas[0].name).toBe('Config');
    expect(schemas[0].fields).toHaveLength(3);
    expect(schemas[0].fields[2].optional).toBe(true);
  });
});

describe('compare', () => {
  it('detects type mismatches between sources', () => {
    const a = [{ name: 'User', fields: [{ name: 'id', type: 'string', optional: false }] }];
    const b = [{ name: 'User', fields: [{ name: 'id', type: 'number', optional: false }] }];
    const divs = compare(a, b, 'spec', 'backend');
    expect(divs).toHaveLength(1);
    expect(divs[0].issue).toContain('string');
    expect(divs[0].issue).toContain('number');
    expect(divs[0].pair).toBe('spec ↔ backend');
  });

  it('detects missing fields in either source', () => {
    const a = [{ name: 'User', fields: [{ name: 'id', type: 'number', optional: false }] }];
    const b = [{ name: 'User', fields: [
      { name: 'id', type: 'number', optional: false },
      { name: 'role', type: 'string', optional: false },
    ] }];
    const divs = compare(a, b, 'spec', 'backend');
    expect(divs).toHaveLength(1);
    expect(divs[0].field).toBe('role');
    expect(divs[0].issue).toContain('missing in spec');
  });

  it('detects optionality divergence', () => {
    const a = [{ name: 'User', fields: [{ name: 'email', type: 'string', optional: false }] }];
    const b = [{ name: 'User', fields: [{ name: 'email', type: 'string', optional: true }] }];
    const divs = compare(a, b, 'frontend', 'backend');
    expect(divs).toHaveLength(1);
    expect(divs[0].issue).toContain('optionality');
    expect(divs[0].issue).toContain('required');
  });

  it('skips schemas not present in both sources', () => {
    const a = [{ name: 'User', fields: [{ name: 'id', type: 'number', optional: false }] }];
    const b = [{ name: 'Post', fields: [{ name: 'title', type: 'string', optional: false }] }];
    const divs = compare(a, b, 'spec', 'backend');
    expect(divs).toHaveLength(0);
  });
});

describe('triangleCheck', () => {
  it('validates all three pairs in triangle', () => {
    const spec = [{ name: 'User', fields: [{ name: 'id', type: 'number', optional: false }] }];
    const back = [{ name: 'User', fields: [{ name: 'id', type: 'string', optional: false }] }];
    const front = [{ name: 'User', fields: [{ name: 'id', type: 'number', optional: true }] }];
    const divs = triangleCheck([
      { label: 'spec', schemas: spec },
      { label: 'backend', schemas: back },
      { label: 'frontend', schemas: front },
    ]);
    expect(divs.length).toBe(3);
    const pairs = divs.map(d => d.pair);
    expect(pairs).toContain('spec ↔ backend');
    expect(pairs).toContain('spec ↔ frontend');
    expect(pairs).toContain('backend ↔ frontend');
  });

  it('returns empty array when all sources agree', () => {
    const schema = [{ name: 'User', fields: [{ name: 'id', type: 'number', optional: false }] }];
    const divs = triangleCheck([
      { label: 'spec', schemas: schema },
      { label: 'backend', schemas: schema },
      { label: 'frontend', schemas: schema },
    ]);
    expect(divs).toHaveLength(0);
  });
});
