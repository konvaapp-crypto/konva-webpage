# Supabase server setup

This project uses the official `@supabase/server` package alongside `@supabase/supabase-js`.

## Install

```sh
npm install @supabase/server
```

## Environment

Copy `.env.example` to `.env` and set your project keys and database password in the local environment or deployment secret manager. Do not commit `.env` or paste real database credentials into source control.

The direct PostgreSQL connection is configured as:

```dotenv
SUPABASE_DB_URL=postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.bpnviwsknwxqetzeesnn.supabase.co:5432/postgres
```

Replace the placeholder with your database password. Percent-encode special characters in the password before putting it in the URL. Keep this connection string server-side only.

## Optional AI coding skill

To install Supabase's Agent Skills for AI coding tools, run:

```sh
npx skills add supabase/agent-skills
```

For the `@supabase/server`-specific skill, run:

```sh
npx skills add supabase/server
```
