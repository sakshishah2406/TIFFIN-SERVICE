# Dabba

Dummy subscription tiffin platform. No live Postgres required.

## Roles

- Customer `ananya@dabba.test` / `password123`
- Customer `kabir@dabba.test` / `password123`
- Provider `meera@dabba.test` / `password123` (Amma's Dabba, approved)
- Provider `harpreet@dabba.test` / `password123` (pending approval)
- Admin `admin@dabba.test` / `password123`

## Run

```bash
cd backend
npm run dev
```

```bash
cd frontend
npm run dev
```

Open http://localhost:5173

`USE_DUMMY_DATA=true` keeps the Prisma schema's subscription models in memory: users, addresses, allergies, providers, plans, weekly menus, holidays, subscriptions, skips, pauses, deliveries, complaints, wallet, broadcasts, notifications.
