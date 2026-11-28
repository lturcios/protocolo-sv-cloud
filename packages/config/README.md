# @psv/config

Configuración compartida del monorepo.

| Export | Qué es |
| --- | --- |
| `@psv/config/tsconfig.base.json` | Opciones de TypeScript estrictas (docs/17). |
| `@psv/config/eslint` | Config plana de ESLint usada por `eslint.config.js` en la raíz. |
| `@psv/config/vitest` | `definePsvVitestConfig({ coverageLines })`: preset de Vitest con umbral de cobertura (NFR-MAINT-01). |
| `@psv/config/env` | `loadEnv(schema, source)` y `base64Key(...)`: validación de variables de entorno con zod. |

## Variables de entorno

Cada app define su esquema y lo valida al arrancar; si algo falta o es inválido, la app termina con un mensaje que nombra las variables (nunca sus valores):

```ts
import { z } from 'zod';
import { base64Key, loadEnv } from '@psv/config/env';

const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  DATABASE_URL: z.url(),
  JWT_SECRET: base64Key({ minBytes: 32 }),
  MFA_ENC_KEY: base64Key({ exactBytes: 32 }),
});

export const env = loadEnv(apiEnvSchema, process.env);
// Sin JWT_SECRET → EnvValidationError: Invalid environment configuration:
//   - JWT_SECRET: missing
```

- Un valor vacío cuenta como faltante. Todos los problemas se reportan juntos.
- `loadEnv` es pura: recibe la fuente (`process.env`) en lugar de leerla.
- Las claves son aleatorias de 32 bytes en base64: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`.
- Plantilla de variables: `.env.example` en la raíz. `node scripts/check-env-example.mjs` comprueba que estén todas y que no haya valores reales (solo imprime nombres y veredictos).

## Pruebas

```bash
pnpm --filter @psv/config test     # Vitest con cobertura (umbral 95 %)
pnpm --filter @psv/config build    # compila src/ a dist/
```
