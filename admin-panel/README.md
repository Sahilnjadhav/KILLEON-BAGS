# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## ⚠️ Security: rotate previously hardcoded secrets immediately

Earlier versions of this project had secrets hardcoded in source or committed in
`.env` / `.env.example` / built bundles (see list below). Removing them from the
current code **does not remove them from git history, old zip archives, build
output (`dist/`) or any copies already shared**. Treat every value below as
compromised and **rotate it now**, before deploying:

- The old default admin password was hardcoded in `src/pages/LoginPage.jsx` ("Fill Default Admin" button) and is present in the old `dist/` bundle — the button is removed; **rebuild** and redeploy, and change the admin password.
- See the backend README for the other secrets (these live server-side only).

How to rotate:
- **JWT_SECRET**: generate a new one (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`). All existing login sessions will be invalidated, which is expected.
- **Cloudinary**: Dashboard → Settings → API Keys → generate a new key/secret and delete the old one.
- **Admin password**: change it in the app (or re-seed), and use a unique strong password.
- **MongoDB**: if your real database URI/user ever appeared in code or history, rotate the DB user password.
- Then purge history if the repo was ever pushed (`git filter-repo` or BFG) — rotation is still required even after a purge.

Never commit `.env`. Use `.env.example` (placeholders only). Set real values in your
hosting provider's environment-variable settings. Any `VITE_*` variable is public in the browser bundle.
