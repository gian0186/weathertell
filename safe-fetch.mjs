// Runs a KNMI fetch script in the build without letting a failure stop the deploy.
// The fetch scripts only write their files after a complete, checked download, so on failure the
// committed data stays in place and the pages are generated from that.
// Usage: node safe-fetch.mjs fetch-weer-op-datum.mjs
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const script = process.argv[2];
try {
  await import(pathToFileURL(path.resolve(script)).href);
} catch (err) {
  console.warn(`${script} mislukt, bestaande gegevens blijven staan (${err.message})`);
}
