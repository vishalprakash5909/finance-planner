// Build: JSX -> bundled JS (no in-browser Babel), Tailwind -> static CSS, copy HTML. Output in dist/.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['client/app.jsx'],
  bundle: true, minify: true, sourcemap: false,
  format: 'iife', target: ['es2020'],
  loader: { '.jsx': 'jsx' },
  define: { 'process.env.NODE_ENV': '"production"' },
  outfile: 'dist/app.js',
  logLevel: 'info',
});
execFileSync('npx', ['tailwindcss', '-c', 'tailwind.config.js', '-i', 'client/styles.css', '-o', 'dist/app.css', '--minify'], { stdio: 'inherit' });
cpSync('client/index.html', 'dist/index.html');
cpSync('client/sync.js', 'dist/sync.js');
cpSync('public', 'dist', { recursive: true });
