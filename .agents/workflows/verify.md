---
description: Install dependencies if needed and run typecheck, lint, and production build.
---

# /verify — Project Verification Workflow

Run these steps in order from the repository root and confirm every step exits with code `0`:

1. **Install dependencies** (run whenever `package.json` or `package-lock.json` changed, or `node_modules` is missing):
   ```powershell
   npm install
   ```

2. **Typecheck**:
   ```powershell
   npm run typecheck
   ```

3. **Lint**:
   ```powershell
   npm run lint
   ```

4. **Production build** (also builds the Workbox PWA service worker and manifest):
   ```powershell
   npm run build
   ```

Or run steps 2–4 together after dependencies are installed:
```powershell
npm run verify
```

Never leave the build failing. Fix any TypeScript, ESLint, or Vite/Workbox errors before completing a task or committing.
