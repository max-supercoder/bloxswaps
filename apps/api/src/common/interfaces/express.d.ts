import type { JwtPayload } from "@api/src/modules/auth/auth.types";

// The import above makes this file a module, which is what lets `declare global` reach
// back out and merge into express's Request. Without it the augmentation silently does nothing.
declare global {
  namespace Express {
    interface Request {
      // Assigned by AuthGuard once it verifies the bearer token; absent on @Public() routes
      jwtPayload?: JwtPayload;
    }
  }
}
