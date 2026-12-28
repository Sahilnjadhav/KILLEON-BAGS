# KILLEON BAGS — Backend API

## Setup

1. `cp .env.example .env` and fill in real values (see comments in the file).
2. `npm install`
3. `npm run seed:admin` (requires `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`)
4. `npm start`

The server refuses to start if `MONGO_URI` or `JWT_SECRET` is missing (in production `JWT_SECRET` must also be >= 32 chars and not a placeholder).

## ⚠️ Security: rotate previously hardcoded secrets immediately

Earlier versions of this project had secrets hardcoded in source or committed in
`.env` / `.env.example` / built bundles (see list below). Removing them from the
current code **does not remove them from git history, old zip archives, build
output (`dist/`) or any copies already shared**. Treat every value below as
compromised and **rotate it now**, before deploying:

- `JWT_SECRET` (value in `.env`; plus the hardcoded fallback strings `killeon_bags_fallback_secret_key_change_in_production` and `killeon_bags_super_secure_jwt_secret_key_2025` — anyone who knew these could forge admin tokens if `JWT_SECRET` was ever unset)
- `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` (in `.env`, which was inside the shared zip)
- `ADMIN_PASSWORD` (the old default admin password was hardcoded in ~20 scripts, in `.env.example`, and in the admin panel bundle)
- Any MongoDB credentials, if your real deployment URI was ever placed in `.env`

How to rotate:
- **JWT_SECRET**: generate a new one (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`). All existing login sessions will be invalidated, which is expected.
- **Cloudinary**: Dashboard → Settings → API Keys → generate a new key/secret and delete the old one.
- **Admin password**: change it in the app (or re-seed), and use a unique strong password.
- **MongoDB**: if your real database URI/user ever appeared in code or history, rotate the DB user password.
- Then purge history if the repo was ever pushed (`git filter-repo` or BFG) — rotation is still required even after a purge.

Never commit `.env`. Use `.env.example` (placeholders only). Set real values in your
hosting provider's environment-variable settings. Any `VITE_*` variable is public in the browser bundle.
