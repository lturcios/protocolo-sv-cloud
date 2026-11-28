# Servicios de desarrollo

`compose.dev.yml` levanta PostgreSQL 16 (roles `app_owner`, `app_user`, `app_system` y base `psv`), Redis 7, MinIO (bucket `psv-dev`) y Mailpit.

```bash
docker compose -f infra/docker/compose.dev.yml up -d     # desde la raíz del repo
docker compose -f infra/docker/compose.dev.yml ps        # los 4 servicios deben quedar "healthy"
docker compose -f infra/docker/compose.dev.yml down      # detener (los datos quedan en volúmenes)
docker compose -f infra/docker/compose.dev.yml down -v   # detener y BORRAR los datos de desarrollo
```

`postgres/init.sql` solo corre cuando el volumen de datos está vacío. Si lo cambias, recrea el volumen con `down -v`.

## Puertos

Todos se publican solo en `127.0.0.1`: las credenciales de desarrollo son públicas y nunca deben quedar expuestas a la red local.

| Servicio | Puerto por defecto | Variable para cambiarlo |
| --- | --- | --- |
| PostgreSQL | 5432 | `PSV_POSTGRES_PORT` |
| Redis | 6379 | `PSV_REDIS_PORT` |
| MinIO API / consola | 9000 / 9001 | `PSV_MINIO_API_PORT` / `PSV_MINIO_CONSOLE_PORT` |
| Mailpit UI / SMTP | 8025 / 1025 | `PSV_MAILPIT_UI_PORT` / `PSV_MAILPIT_SMTP_PORT` |

Si un puerto ya está ocupado en tu máquina (por ejemplo, otro PostgreSQL instalado como servicio de Windows), define la variable en el entorno antes de levantar los servicios:

```bash
PSV_POSTGRES_PORT=5433 docker compose -f infra/docker/compose.dev.yml up -d        # Git Bash, solo ese comando
```

En Windows puedes dejarla fija para tu usuario con `setx PSV_POSTGRES_PORT 5433` (abre una terminal nueva después). Recuerda usar el mismo puerto en `DATABASE_URL`.

## Credenciales de desarrollo

Valores solo para uso local (no son secretos y nunca se usan en producción):

| Uso | Usuario | Contraseña |
| --- | --- | --- |
| Superusuario PostgreSQL | `postgres` | `dev_only_postgres` |
| Migraciones | `app_owner` | `dev_only_app_owner` |
| API y worker | `app_user` | `dev_only_app_user` |
| Jobs de sistema | `app_system` | `dev_only_app_system` |
| MinIO | `psv-dev` | `dev_only_minio_password` |

## Imágenes

Las imágenes oficiales `minio/minio` y `minio/mc` ya no se publican en Docker Hub. Se usan las compilaciones de Chainguard del mismo software (`chainguard/minio`, `chainguard/minio-client`), fijadas por digest. Para actualizarlas: `docker pull chainguard/minio:latest`, copia el nuevo digest al compose y verifica que los 4 servicios queden `healthy`.
