# TypePact

🔺 **Full-stack API contract triangle validator**

Catches silent divergences between your OpenAPI spec, backend TypeScript types, and frontend TypeScript types — **before** they crash your integration.

## The Problem

In full-stack TypeScript projects, type definitions drift apart silently:

```
OpenAPI spec says:    User.id: integer (required)
Backend defines:      User.id: string
Frontend assumes:     User.id?: number
```

Nobody notices until production. TypePact catches every divergence with **triangle validation**.

## Install

```bash
npm install typepact
```

## Quick Start

```bash
npx typepact --spec openapi.yaml --backend src/server/types.ts --frontend src/client/types.ts
```

### Output

```
✘ Found 3 divergence(s):

  spec ↔ backend     User.id: type: number ≠ string
  spec ↔ frontend    User.email: optionality: required ≠ optional
  backend ↔ frontend User.id: type: string ≠ number
```

## Programmatic API

```typescript
import { parseOpenAPI, parseTypeScript } from 'typepact/src/parser';
import { triangleCheck } from 'typepact/src/index';

const divergences = triangleCheck([
  { label: 'spec', schemas: parseOpenAPI(yamlContent) },
  { label: 'backend', schemas: parseTypeScript(backendCode) },
  { label: 'frontend', schemas: parseTypeScript(frontendCode) },
]);

console.log(divergences);
// [{ schema: 'User', field: 'id', issue: 'type: number ≠ string', pair: 'spec ↔ backend' }]
```

## CI Integration

Add to `.github/workflows/ci.yml`:

```yaml
- run: npx typepact --spec openapi.yaml --backend server/types.ts --frontend client/types.ts
```

TypePact exits with code **1** when divergences are found, failing the build.

## Supported Formats

| Source | Formats |
|--------|---------|  
| OpenAPI | `.yaml`, `.yml`, `.json` |
| TypeScript | `.ts` — interfaces & type aliases |

## How It Works

1. **Parse** — Extract type schemas from each source into a normalized form
2. **Normalize** — Unify representations (`integer` → `number`, whitespace-insensitive)
3. **Triangle Compare** — Diff all source pairs: spec↔backend, spec↔frontend, backend↔frontend
4. **Report** — Show every field-level divergence with colored terminal output

## Options

| Flag | Description |
|------|-------------|
| `--spec <path>` | Path to OpenAPI spec (YAML or JSON) |
| `--backend <path>` | Path to backend TypeScript types |
| `--frontend <path>` | Path to frontend TypeScript types |
| `--help` | Show usage information |

Provide at least 2 of the 3 sources. With all 3, you get full triangle validation.

## License

MIT
