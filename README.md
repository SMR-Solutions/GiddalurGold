# Gid Gold — Digital Jewellery Showroom (MVP v1.0)

Gid Gold is a multi-tenant digital showroom platform for local jewellery shops, enabling shop owners to showcase their latest jewellery designs online and generate customer enquiries directly via WhatsApp.

---

## Project Structure

```plaintext
gid-gold/
├── frontend/          # Next.js (App Router) + TypeScript + Tailwind CSS
├── backend/           # Node.js + Express + TypeScript + raw pg (PostgreSQL)
├── .gitignore
└── README.md
```

### Frontend (`frontend/`)

- Next.js App Router with TypeScript and Tailwind CSS
- Customer storefront & shop owner dashboard (implemented incrementally)
- Environment template: `frontend/.env.example`

### Backend (`backend/`)

```plaintext
backend/
├── migrations/        # Ordered SQL migration files (e.g. 001_init.sql)
├── src/
│   ├── config/        # Environment configuration
│   ├── controllers/   # Request handlers
│   ├── db/            # PostgreSQL pool, query helper, and SQL migration runner
│   ├── middleware/    # 404 & global error handling
│   ├── routes/        # Modular Express routers (/api/*)
│   ├── app.ts         # Express app setup
│   └── server.ts      # HTTP server & graceful shutdown
├── .env.example
├── package.json
└── tsconfig.json
```

---

## Prerequisites

- **Node.js** >= 20 (tested with v24.14.0)
- **npm** >= 10
- **Neon PostgreSQL** database connection string
- **Firebase** project (Google Sign-In enabled + service account credentials)
- **ImageKit** account (public key, private key, and URL endpoint)

---

## Environment Setup

1. **Backend environment**

   ```bash
   cd backend
   cp .env.example .env
   ```

   Update `backend/.env` with your Neon `DATABASE_URL`, Firebase Admin credentials, and ImageKit keys.

2. **Frontend environment**

   ```bash
   cd frontend
   cp .env.example .env
   ```

   Update `frontend/.env` with your backend API URL, Firebase web app config, and ImageKit public configuration.

> **Security note:** `.env` and `.env*.local` files are ignored by Git via `.gitignore`. Never commit real credentials.

---

## Running Locally

### 1. Backend (`http://localhost:5005`)

```bash
cd backend
npm install
npm run migrate   # Optional until DATABASE_URL is configured; applies SQL files in migrations/
npm run dev
```

Verify the health-check endpoint:

```bash
GET http://localhost:5005/api/health
```

### 2. Frontend (`http://localhost:3005`)

```bash
cd frontend
npm install
npm run dev
```

---

## Available Scripts

### Backend (`backend/`)
- `npm run dev` — Start Express API in watch mode with `tsx`
- `npm run build` — Compile TypeScript to `dist/`
- `npm run start` — Run compiled production server (`dist/server.js`)
- `npm run typecheck` — Run TypeScript type checking
- `npm run migrate` — Apply pending `.sql` migrations from `backend/migrations/`

### Frontend (`frontend/`)
- `npm run dev` — Start Next.js development server
- `npm run build` — Create production build
- `npm run start` — Run production build
- `npm run lint` — Run ESLint
