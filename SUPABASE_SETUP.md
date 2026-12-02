# Supabase server setup

This project uses the official `@supabase/server` package alongside `@supabase/supabase-js`.

## Install

```sh
npm install @supabase/server
```

## Link the Supabase project

From the repository directory, link the Supabase CLI to this project:

```sh
supabase link --project-ref bpnviwsknwxqetzeesnn
```

## Environment

Copy `.env.example` to `.env` and set your project keys and database password in the local environment or deployment secret manager. Do not commit `.env` or paste real database credentials into source control.

The direct PostgreSQL connection is configured as:

```dotenv
SUPABASE_DB_URL=postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.bpnviwsknwxqetzeesnn.supabase.co:5432/postgres
```

Replace the placeholder with your database password. Percent-encode special characters in the password before putting it in the URL. Keep this connection string server-side only.

## Claude Code MCP server

The project-level MCP configuration is in `.mcp.json`. To add the same Supabase MCP server using the CLI instead, run:

```sh
claude mcp add --scope project --transport http supabase "https://mcp.supabase.com/mcp?project_ref=bpnviwsknwxqetzeesnn&features=docs%2Caccount%2Cdatabase%2Cdebugging%2Cdevelopment%2Cfunctions%2Cbranching%2Cfeedback%2Cnotebooks"
```

Authenticate from a regular terminal (not an IDE extension):

```sh
claude /mcp
```

Select the `supabase` server and choose **Authenticate** to complete the sign-in flow.

## Optional AI coding skills

Install Supabase's Agent Skills for AI coding tools with:

```sh
npx skills add supabase/agent-skills
```

For the `@supabase/server`-specific skill, run:

```sh
npx skills add supabase/server
```
