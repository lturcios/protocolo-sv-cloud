// Prisma CLI configuration. Migrations (E05-T02) run as app_owner via DATABASE_URL_MIGRATE.
// `prisma generate` must also work without a database URL (CI, fresh clones).
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL_MIGRATE ?? '' },
});
