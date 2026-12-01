import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

// Writes dist/sw.js listing every built file, named by their content so a new build replaces the old cache.
function offlineWorker() {
  let outDir;
  return {
    name: 'offline-worker',
    apply: 'build',
    configResolved: (c) => { outDir = join(c.root, c.build.outDir); },
    closeBundle() {
      const files = walk(outDir).filter((p) => !p.endsWith('/sw.js')).sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(f));
      const list = ['./', ...files.map((f) => './' + relative(outDir, f))];
      const src = readFileSync(new URL('./scripts/sw.template.js', import.meta.url), 'utf8')
        .replace('__CACHE__', 'mithu-' + hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(list, null, 1));
      writeFileSync(join(outDir, 'sw.js'), src);
    },
  };
}

// Relative base so the built files play from any folder or web path.
export default defineConfig({
  base: './',
  plugins: [offlineWorker()],
  build: { chunkSizeWarningLimit: 1000 },
  test: { include: ['tests/**/*.test.js'] },
});
