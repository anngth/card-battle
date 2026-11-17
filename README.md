# Three Kingdoms Card Battle RPG

Web-based card battle RPG set in the Three Kingdoms period. Strategic multiplayer battles with deck building.

## Quick Start

```bash
# 1. Configure PostgreSQL
nano packages/backend/.env
# Update: DB_USER, DB_PASSWORD

# 2. Create database
psql -U postgres -c "CREATE DATABASE card_battle;"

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
- **Card Types**: Officers, Tactics, Events
- **Abilities**: ON_PLAY, ON_ATTACK, ON_DEATH, BUFF, DEBUFF, HEAL, DAMAGE
- **Deck Building**: 20-30 cards, faction-specific
- **Real-time PvP**: WebSocket battles
- **Progression**: Rating, leaderboard, stats

## Game Flow

1. Register → Choose faction
2. Build deck (20-30 cards)
3. Queue for battle
4. Turn-based combat (energy system)
5. Win → Gain rating

## Commands

```bash
npm run dev           # Start both servers
npm run build         # Production build
npm test              # Run tests
```

## Environment Variables

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=card_battle
DB_USER=postgres
DB_PASSWORD=
JWT_SECRET=your-secret
```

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
