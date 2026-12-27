# FITLOG

Single-owner fitness journal for Next.js and Supabase.

Install with Node 22 and `npm ci`. Copy `.env.example` to `.env.local`, set the project URL, publishable key and owner UUID. Disable signups, create a single confirmed Supabase user and apply the migrations in order before running your private setup script. Never commit that script or your environment files.

Run `npm run dev` for development and `npm run check` to verify types, lint and production compilation.
