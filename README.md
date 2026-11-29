# EveryDay Diary

**EveryDay Diary** is a cross‑platform personal diary app built with **React**, **Vite**, **Capacitor**, and **Supabase**. It runs as a web SPA, a native iOS/Android app via Capacitor, and can be previewed locally.

---

## 📦 Prerequisites

- **Node.js** ≥ 20 (download from https://nodejs.org/)
- **npm**, **pnpm** or **yarn** (the repo uses npm scripts)
- **Capacitor CLI** – `npm i -g @capacitor/cli`
- **Android SDK** (for Android builds) and **Xcode** (for iOS builds)
- A **Supabase** project – you need the `SUPABASE_URL` and `SUPABASE_ANON_KEY`
- **Git** (optional, but required for committing/pushing)

---

## ⚙️ Setting Up the Project

```bash
# 1️⃣ Clone the repo (if you haven’t already)
git clone <repo‑url>
cd diary-app

# 2️⃣ Install dependencies
npm install   # or pnpm install / yarn install

# 3️⃣ Create a .env file with your Supabase credentials
# .env (placed in the diary‑app root)
VITE_SUPABASE_URL=<your‑supabase‑url>
VITE_SUPABASE_ANON_KEY=<your‑supabase‑anon‑key>
```

### Run the web version locally

```bash
npm run dev   # http://localhost:5173 (or the port shown in the console)
```

### Build for production (static assets)

```bash
npm run build   # output goes to the `dist/` folder
```

### Preview the production build

```bash
npm run preview   # serves `dist/` locally
```

---

## 📱 Adding an App Icon / Splash Image

1. **Create the image** – you can use any graphic tool (Figma, Sketch, Photoshop, or an online generator). Export a square PNG at 1024×1024 px for the app icon and a 2732×2732 px PNG for the splash screen.
2. **Place the images** in the `resources/` folder (create it if it does not exist):
   ```bash
   mkdir -p resources
   cp path/to/your-icon.png resources/icon.png
   cp path/to/your-splash.png resources/splash.png
   ```
3. **Update Capacitor assets** – Capacitor provides a helper to generate the required densities:
   ```bash
   npx cap copy
   npx cap sync
   # or explicitly generate icons/splash screens (Capacitor 5+):
   npx cap assets generate resources/icon.png --type icon
   npx cap assets generate resources/splash.png --type splash
   ```
4. **Re‑build** the native projects so the new assets are bundled:
   ```bash
   npm run build
   npx cap sync
   ```
5. **Test** on a device or emulator:
   ```bash
   npx cap open android   # Android Studio opens
   npx cap open ios       # Xcode opens
   ```

---

## 🏗️ High‑Level Architecture

```mermaid
flowchart TD
    subgraph UI[Web / Mobile UI]
        REACT[React components] --> VITE[Vite dev server / build]
        VITE --> CAP[Capacitor bridge]
    end

    subgraph Services[Supabase Services]
        AUTH[Auth (JWT)]
        DB[PostgreSQL DB]
        STORAGE[Storage bucket]
    end

    REACT -->|API calls| SUPABASE[Supabase JS SDK]
    SUPABASE --> AUTH
    SUPABASE --> DB
    SUPABASE --> STORAGE

    CAP -->|Native plugins| ANDROID[Android]
    CAP -->|Native plugins| IOS[iOS]

    style UI fill:#f9f,stroke:#333,stroke-width:2px
    style Services fill:#bbf,stroke:#333,stroke-width:2px
```

- **React** renders the UI and handles routing.
- **Vite** provides fast HMR for development and bundles the app for production.
- **Capacitor** acts as a bridge, exposing native APIs (status‑bar, preferences, file system, etc.) to the web code.
- **Supabase** supplies authentication, a PostgreSQL DB, and object storage for user diaries and media.

---

## 📜 Scripts Overview

| Script | What it does |
|--------|--------------|
| `dev` | Starts the Vite dev server (`http://localhost:5173`). |
| `build` | Compiles TypeScript and bundles assets into `dist/`. |
| `preview` | Serves the production build locally. |
| `lint` | Runs ESLint checks on the source. |

---

## 📚 Helpful Links

- **Capacitor docs** – https://capacitorjs.com/docs
- **Supabase docs** – https://supabase.com/docs
- **Vite docs** – https://vitejs.dev/guide/

---

## 📤 Pushing Changes

```bash
git add .
git commit -m "Update README with setup, image generation and architecture"
git push origin main   # or the branch you are working on
```

---

*Happy coding!*