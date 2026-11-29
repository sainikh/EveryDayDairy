# EveryDay Diary

A cross‑platform diary app built with **React**, **Vite**, **Capacitor**, and **Supabase**. The app runs as a web SPA, a native mobile app (iOS/Android) via Capacitor, and can be previewed locally.

---

## 📦 Project Requirements

- **Node.js** (v20 or later) – runtime for the dev server and build tooling.
- **npm / pnpm / yarn** – package manager (the repo uses `npm` scripts).
- **Capacitor CLI** – `npm i -g @capacitor/cli` to add native platforms.
- **Android SDK** (if targeting Android) and **Xcode** (if targeting iOS) for native builds.
- **Supabase project** – for authentication, database and storage. Create a project at https://app.supabase.com and obtain the `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
- **Git** – version control (optional but recommended).

---

## ⚙️ Installation & Development

```bash
# Clone the repository (if you haven’t already)
git clone <repo‑url>
cd diary-app

# Install dependencies
npm install   # or pnpm install / yarn install

# Set up environment variables (create a .env file)
# .env
VITE_SUPABASE_URL=<your‑supabase‑url>
VITE_SUPABASE_ANON_KEY=<your‑supabase‑anon‑key>
```

### Run locally (web)

```bash
npm run dev   # Starts Vite dev server at http://localhost:5173
```

### Build for production

```bash
npm run build   # Generates the `dist/` folder
```

### Preview the production build

```bash
npm run preview   # Serves `dist/` locally
```

---

## 📱 Native Build with Capacitor

```bash
# Add platforms (once)
npx cap add android
npx cap add ios

# Sync web assets to native projects
npm run build
npx cap sync
```

Then open the native IDEs:

- Android: `npx cap open android`
- iOS: `npx cap open ios`

---

## 🏗️ High‑Level Architecture

```mermaid
flowchart TD
    subgraph Frontend[Web / Mobile UI]
        REACT[React Components] --> VITE[Vite Dev Server / Build]
        VITE --> CAP[Capacitor Bridge]
    end

    subgraph Backend[Supabase Services]
        AUTH[Auth (JWT)]
        DB[PostgreSQL DB]
        STORAGE[Storage (Bucket)]
    end

    REACT -->|API Calls| SUPABASE[Supabase JS SDK]
    SUPABASE --> AUTH
    SUPABASE --> DB
    SUPABASE --> STORAGE

    CAP -->|Native Plugins| ANDROID[Android]
    CAP -->|Native Plugins| IOS[iOS]

    style Frontend fill:#f9f,stroke:#333,stroke-width:2px
    style Backend fill:#bbf,stroke:#333,stroke-width:2px
```

- **React** renders the UI.
- **Vite** handles hot‑module reloading and production bundling.
- **Capacitor** provides native bridge APIs (status bar, preferences, etc.).
- **Supabase** supplies authentication, a PostgreSQL database, and file storage.

---

## ✅ Scripts Overview

| Script | Description |
|--------|-------------|
| `dev` | Start Vite dev server |
| `build` | Compile TypeScript and bundle assets |
| `lint` | Run ESLint static analysis |
| `preview` | Serve the built `dist/` folder |

---

## 📚 Resources

- **Capacitor Docs** – https://capacitorjs.com/docs
- **Supabase Docs** – https://supabase.com/docs
- **Vite Docs** – https://vitejs.dev/guide/

---

## 📤 Pushing to Git

If the repository is already a Git repo, you can commit and push the new `README.md`:

```bash
git add README.md
git commit -m "Add comprehensive README and architecture diagram"
git push origin main
```

If the repo isn’t initialized, run:

```bash
git init
git remote add origin <your‑remote‑url>
# then the add/commit/push steps above
```

---

*Happy coding!*