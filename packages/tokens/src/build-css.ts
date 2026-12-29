import { writeFileSync } from 'node:fs';
import { toCss } from './css.js';

// Runs from dist/ after tsc, so the file lands next to this script.
writeFileSync(new URL('./tokens.css', import.meta.url), toCss());
