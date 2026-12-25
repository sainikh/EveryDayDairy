# EveryDay Diary

**EveryDay Diary** is a cross‑platform personal diary app built with **React**, **Vite**, **Capacitor**, and **Supabase**. Write your diary on the web, then deploy it as a native iOS or Android app — all from one codebase.

---

## 📦 Prerequisites

Before you start, make sure you have the following installed:

| Tool | Version | Purpose |
|------|---------|---------|
| **Node.js** | ≥ 20 | Runtime for the dev server and build tooling |
| **npm** | (comes with Node) | Package manager |
| **Capacitor CLI** | latest | Native mobile builds |
| **Android Studio** | latest | Android builds (optional) |
| **Xcode** | latest | iOS builds (macOS only, optional) |
| **Git** | any | Version control |

You also need a free **[Supabase](https://app.supabase.com)** project.

---

## ⚙️ Setting Up the Project

### 1. Clone the repository

```bash
git clone https://github.com/sainikh/EveryDayDairy.git
cd EveryDayDairy/diary-app
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the `diary-app` root:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

> **Where to find these?**  
> Go to your Supabase project → **Settings → API** → copy the **Project URL** and **anon public** key.

### 4. Run the app locally (web)

```bash
npm run dev
# Open http://localhost:5173 in your browser
```

### 5. Build for production

```bash
npm run build
# Output is in the dist/ folder
```

### 6. Preview the production build

```bash
npm run preview
```

---

## 📱 Native Mobile Setup (Capacitor)

### Add native platforms (once)

```bash
npx cap add android
npx cap add ios        # macOS only
```

### Sync web build to native projects

```bash
npm run build
npx cap sync
```

### Open in native IDE

```bash
npx cap open android   # Opens Android Studio
npx cap open ios       # Opens Xcode (macOS only)
```

---

## 🖼️ App Icon & Splash Screen

1. Prepare two images:
   - **Icon** – 1024×1024 px PNG (`resources/icon.png`)
   - **Splash** – 2732×2732 px PNG (`resources/splash.png`)

2. Place them in the `resources/` folder:

```bash
mkdir -p resources
cp path/to/icon.png resources/icon.png
cp path/to/splash.png resources/splash.png
```

3. Generate platform-specific sizes:

```bash
npx cap assets generate resources/icon.png --type icon
npx cap assets generate resources/splash.png --type splash
```

4. Re-sync:

```bash
npm run build
npx cap sync
```

---

## 🏗️ High-Level Architecture

![EveryDay Diary Architecture](./docs/architecture.svg)

**How it fits together:**

| Layer | Technology | Role |
|-------|-----------|------|
| **UI** | React 19 + TailwindCSS | Renders diary entries, navigation, editor |
| **Editor** | TipTap v2 | Rich-text diary editor |
| **State** | Zustand v5 | Global app state management |
| **Routing** | React Router v7 | Client-side routing |
| **Build** | Vite v6 + TypeScript | Fast dev server, production bundling |
| **Native Bridge** | Capacitor v7 | Wraps the web app for iOS/Android |
| **Local DB** | Dexie (IndexedDB) | Offline-first diary storage |
| **Backend Auth** | Supabase Auth | JWT-based authentication |
| **Backend DB** | Supabase PostgreSQL | Cloud diary sync & storage |
| **File Storage** | Supabase Storage | Image & attachment uploads |

---

## 📜 Scripts Overview

| Script | Command | Description |
|--------|---------|-------------|
| Dev server | `npm run dev` | Starts Vite at `http://localhost:5173` |
| Production build | `npm run build` | Compiles TypeScript + bundles assets |
| Preview build | `npm run preview` | Serves the `dist/` folder locally |
| Lint | `npm run lint` | Runs ESLint on all source files |
| Tests | `npm test` | Runs the unit and component test suite |
| Coverage | `npm run test:coverage` | Runs tests and writes an HTML coverage report |

---

## 📁 Project Structure

```
diary-app/
├── src/
│   ├── components/      # Auth, editor, layout, and template UI
│   ├── contexts/        # App-wide React contexts (theme)
│   ├── data/            # Built-in template content
│   ├── domain/          # Diary, template, profile, and navigation models
│   ├── infrastructure/  # Supabase client, env config, IndexedDB adapter
│   ├── pages/           # Route-level screens
│   ├── repositories/    # Local/cloud persistence and sync coordination
│   ├── services/        # Auth, media, and settings use cases
│   ├── stores/          # Feature-level Zustand stores
│   ├── types/           # Compatibility exports for domain types
│   ├── App.tsx          # Auth gate and app routes
│   └── main.tsx         # React entry point and providers
├── tests/unit/          # Unit and component tests
├── supabase/            # Database schema and Supabase setup
├── docs/
│   └── architecture.svg # Architecture diagram
├── public/              # Static assets
├── index.html           # Vite HTML entry
├── vite.config.ts       # Vite configuration
├── tailwind.config.js   # Tailwind CSS config
├── tsconfig.json        # TypeScript config
└── capacitor.config.ts  # Capacitor configuration
```

### Responsibility boundaries

- Pages and components render the UI and call feature stores.
- Zustand stores manage client-side state and coordinate feature operations.
- Services handle auth, media, and settings-specific use cases.
- Repositories coordinate local IndexedDB caching with Supabase persistence and sync.
- Infrastructure contains external clients and storage adapters; domain modules define app models and rules.
- `repositories/diaryRepository.ts` remains the diary sync coordinator because sign-in migration and data clearing span entries and templates.

---

## 📚 Helpful Links

- [Capacitor Docs](https://capacitorjs.com/docs)
- [Supabase Docs](https://supabase.com/docs)
- [Vite Docs](https://vitejs.dev/guide/)
- [TipTap Docs](https://tiptap.dev/docs)
- [Zustand Docs](https://zustand-demo.pmnd.rs/)

---

*Happy journaling! 📔*
