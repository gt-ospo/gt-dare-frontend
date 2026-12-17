# DARE Docs Site

Fumadocs-powered documentation site for DARE. The main frontend remains a Vite
app; this docs app builds a static `/docs` site that can be copied into the
frontend `dist/` output.

## Commands

**GT reconciliation warning:** `docs:sync` currently deletes and regenerates the
entire `docs-site/content/docs` directory. The current pre-commit hook also runs
this sync and stages that directory automatically. These operations can remove
GT-specific pages and overwrite local edits. Do not run them in a working
checkout until a preservation approach is reviewed; use a disposable copy when
investigating. Building uses the generated pages currently on disk; it does not
by itself refresh them from source.

```bash
npm --prefix docs-site install
npm run docs:build
npm run docs:copy
```

After the sync process has been made safe and reviewed, use `npm run docs:sync`
only as directed by that process.

Use Node.js 22 for this docs app.
