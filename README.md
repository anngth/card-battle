# Three Kingdoms Card Battle RPG

Web-based card battle RPG set in the Three Kingdoms period. Strategic multiplayer battles with deck building.

## Quick Start

Install Node.js 24 and PostgreSQL. The repository's `.nvmrc` selects Node 24.

```bash
# 1. Configure PostgreSQL and JWT
cp packages/backend/.env.example packages/backend/.env
nano packages/backend/.env
# Update: DB_USER, DB_PASSWORD, and JWT_SECRET (production: openssl rand -hex 32)

# 2. Create database
psql -U postgres -c "CREATE DATABASE three_kingdoms;"

# 3. Start
npm install
npm run dev
```

Open **http://localhost:5173**

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Zustand, TanStack Query
- **Backend**: Fastify, PostgreSQL, WebSocket, JWT (Argon2id)
- **Shared**: TypeScript, Zod validation

## Project Structure

```
packages/
├── shared/    # Types (Card, Battle, Ability)
├── backend/   # API server (port 3000)
│   └── .env   # Database config
└── frontend/  # React app (port 5173)
```

## Features

- **Factions**: Wei (Blue), Shu (Red), Wu (Green)
- **Card Types**: Generals, Soldiers, Stratagems, Equipment
- **Abilities**: ON_PLAY, ON_ATTACK, ON_DEATH, BUFF, DEBUFF, HEAL, DAMAGE
- **Deck Building**: 20-30 cards, faction-specific
- **Real-time PvP**: WebSocket battles
- **Battle Results**: History, leaderboard, win and loss stats

## Game Flow

1. Register → Choose faction
2. Build deck (20-30 cards)
3. Queue for battle
4. Turn-based combat (energy system)
5. Finish the battle → Record the result

## Commands

```bash
npm run dev           # Start both servers
npm run build         # Production build
npm test              # Run tests
```

See the [test plan](TEST_PLAN.md) for PostgreSQL integration tests and release checks.

## Environment Variables

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=three_kingdoms
DB_USER=postgres
DB_PASSWORD=
JWT_SECRET=            # production: >= 32 random chars (openssl rand -hex 32)
CORS_ORIGINS=http://localhost:5173
TRUST_PROXY=false      # true only behind nginx/LB that overwrites X-Forwarded-For
```

## Docker

```bash
export DB_PASSWORD=$(openssl rand -hex 16)   # required
export JWT_SECRET=$(openssl rand -hex 32)    # required, >= 32 chars
docker compose up -d --build   # web :80, API 127.0.0.1:3000, Postgres 127.0.0.1:5432
```

- `DB_PASSWORD` only applies when the `postgres_data` volume is first created. For an existing volume run `ALTER USER postgres PASSWORD '...'` or recreate it (`docker compose down -v`).
- `CORS_ORIGINS` and `FRONTEND_PORT` (default `80`) can be overridden via environment variables.
- The backend production build is one esbuild bundle (`npm run build --workspace=@tk/backend`; build `@tk/shared` first for type-checking).
- Access tokens must carry `type: access`. Old sessions are refreshed by the REST client; the WebSocket needs a page reload.

## Known issues

- `POST /api/v1/cards/craft` currently returns `501 Not Implemented` until a crafting resource system is added.
- `/cards/collection/:userId` and `/users/stats/:userId` are public.
- `ON_DEATH` abilities are not queued yet.

## Troubleshooting

```bash
# Test DB
psql -U postgres -c "SELECT 1;"

# Kill ports
lsof -ti:3000 | xargs kill -9
lsof -ti:5173 | xargs kill -9
```

## License

MIT
