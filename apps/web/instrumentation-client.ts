// Runs in the browser before the app's own code.
// Zod (used by the shared schemas) normally tries `new Function` to speed itself up. Our
// Content-Security-Policy forbids that, and even the attempt is reported as a violation.
const scope = globalThis as { __zod_globalConfig?: { jitless?: boolean } };
(scope.__zod_globalConfig ??= {}).jitless = true;
