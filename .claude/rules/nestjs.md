# NestJS Rules (apps/api, apps/bot)

## Module Structure
- One module per domain feature. Register in `app.module.ts`.
- Controllers handle HTTP/transport only — delegate all logic to services.
- Use constructor injection. Avoid `@Inject()` when the token matches the class.

## Error Handling
- Services throw on failure — never return boolean/null to signal errors.
- Controllers don't catch service errors unless they need to transform the HTTP response.
- Use NestJS built-in exceptions (`NotFoundException`, `BadRequestException`, etc.) in controllers.

## Validation
- DTOs live in `@bloxswaps/dto`. Use `class-validator` decorators.
- Always apply `ValidationPipe` for incoming request bodies.

## Database Access
- Import `@bloxswaps/database` for Prisma client access.
- Never import Prisma client directly from `@prisma/client` — always go through the database package.

## Scheduling (api)
- Uses `@nestjs/schedule` for cron jobs. Keep scheduled tasks thin — call service methods.
