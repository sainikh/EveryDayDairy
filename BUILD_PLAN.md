# Diary App: Build Plan
*As of 27 Nov 2026. Scope: build the diary app first (Android, iOS, web, rich text, tables, templates, sync), then add the ask-your-diary chat on top.*

---

## 1. Decisions at a glance

| Decision | Recommendation | Why |
| :--- | :--- | :--- |
| **App approach** | **Web-first app (React + TypeScript) wrapped for iOS and Android with Capacitor** | Best rich text editors with tables live on the web, and one codebase covers all three platforms. |
| *Alternative* | Kotlin Multiplatform shell with the editor inside a WebView | Uses your KMP skills, but you still need a web editor, so it adds a layer. |
| **Editor** | **TipTap (ProseMirror) with the table extension** | Tables, slash commands, and template insertion are built in (from my own knowledge, verify before committing). |
| **Backend** | **Supabase (Postgres, auth, row-level security, edge functions)** | Date-range queries and vector search for the later chat feature sit in one database. |
| **Local storage** | **SQLite on mobile, IndexedDB on web** | Writing must work offline and sync later. |
| **Content format** | **Editor JSON as the source of truth, plus a plain-text copy per entry** | JSON keeps tables and templates intact, plain text feeds search and the AI later. |
| **Subscriptions** | **RevenueCat** | One place for Apple, Google, and web billing. |
| **Voice** | **Dictation into the editor in phase 2, spoken questions with the chat feature** | Keeps the first release small. |

---

## 2. Platform choice (the honest part)

Earlier I leaned toward Kotlin Multiplatform. The rich text and tables requirement changes that, because the editor is the part users touch every day and it is the weakest part of the Kotlin options right now.

### What I found:
- **Compose Multiplatform for web (Wasm) is in Beta**, so it is usable but still maturing. ([JetBrains announcement](https://blog.jetbrains.com/zh-hans/kotlin/2025/10/compose-multiplatform-1-9-0-compose-for-web-beta/), [Neowin summary](https://www.neowin.net/news/compose-multiplatform-19-lands-pushing-web-target-to-beta/))
- **Compose Rich Editor** works on Android, iOS, desktop and web and imports or exports HTML and Markdown, but I did not find table support in its docs. ([Repository](https://github.com/Qawaz/Compose-Rich-Editor))
- **A block-based Compose Multiplatform editor with tables exists**, but it is an experimental alpha released on 10 Jun 2026. ([klibs.io listing](https://klibs.io/package/io.github.taocent/compose-block-richtext))

So with Kotlin you would likely end up embedding a web editor anyway.

### Comparison

| Metric | Path A: Web tech + Capacitor | Path B: KMP + WebView editor |
| :--- | :--- | :--- |
| **Codebase** | One (TypeScript) | Kotlin shell plus a separate web editor bundle |
| **Editor quality with tables** | Strong (TipTap) | Same editor, but inside a WebView on each platform |
| **Web version** | Native browser app | Compose web (Beta) plus HTML interop |
| **Uses your KMP skills** | No, for version 1 | Yes |
| **Speed to all three platforms** | Fastest | Slower, more moving parts |
| **Native feel** | Good, not perfect | Better for the shell, same editor |
| **Main risk** | WebView performance on long entries | Three layers of tooling to keep working |

> **Recommendation**: Path A to get to users fast. Choose Path B only if showing off KMP is part of the goal, and accept that it costs time.

---

## 3. Product standpoint

- **Promise**: A diary that is easy to write (rich text, tables, templates) and that you can later ask questions about by date.
- **Who it is for**: Not decided yet (see the questions at the end). The templates, the pitch and the marketing all depend on picking one group first.

### Version 1 scope

| In | Out for now |
| :--- | :--- |
| Sign up and login | Chat and voice questions |
| Rich text entries with tables and checklists | Public template gallery |
| Templates: built-in and your own | Shared or collaborative diaries |
| Start each day from a default template | Import from other apps |
| Calendar and timeline browsing, plain search | AI summaries |
| Sync across Android, iOS and web, works offline | |
| Export and account deletion | |

### Templates (the hook for "useful for others")
- **Built in**: Daily log, Gratitude, Study log (table), Workout log (table), Meeting notes, Weekly review, Expense log (table).
- **Variables filled in automatically**: date, weekday, month.
- A user picks a default template that opens on each new day.
- Sharing templates starts as export or share-a-link. A public gallery needs moderation, so it comes later.

### Monetization
The AI is the cost, so the paywall belongs with the chat feature. Version 1 can be free to build a user base, or free with a small premium layer (extra templates, export formats). This is one of the questions below.

### Metrics to watch from day one
- Share of new users who write a second entry within 7 days
- Entries per active user per week
- Template usage rate
- Trial to paid conversion (once the paywall exists)

### Privacy promise
Diaries are deeply personal, so decide the promise early. "Encrypted in transit and at rest" is easy. "Nobody can read it, not even us" blocks server-side AI. These two conflict.

---

## 4. UI standpoint

### Screens

| Screen | Purpose | Key elements |
| :--- | :--- | :--- |
| **Today** | Write now | Editor, template picker, date header, mic button (phase 2) |
| **Timeline** | Browse by day | Calendar strip, list of past entries, month filter |
| **Search** | Find by words | Search box, date filters |
| **Templates** | Manage starting formats | Built-in list, my templates, set default |
| **Ask (phase 3)** | Chat with your diary | Text and mic input, answers with dates |
| **Settings** | Account and plan | Reminders, export, delete account, subscription |

- **Navigation**: Bottom tab bar on phones, left sidebar on web and tablets.
- **Editor**:
  - Toolbar: headings, bold, italic, bullet list, numbered list, checklist, link, divider, table.
  - A `/` menu to insert a table, a checklist or a template block quickly.
  - Table controls: add or remove rows and columns, and a header row toggle.
  - Autosave with a small "saved" indicator.

### Things that need thought
- Tables on a phone are cramped. Plan horizontal scroll inside the table and large tap targets for cells.
- Time from opening the app to typing the first word should feel instant. Open straight into Today.
- Light and dark mode from the start, and adjustable text size.
- Empty states: first launch should offer a template, not a blank page.

---

## 5. Technical standpoint

### Architecture
```
Client (React + TipTap, wrapped by Capacitor on Android and iOS)
  | local database (SQLite or IndexedDB), works offline
  | sync queue
  v
Supabase: Auth, Postgres, Row Level Security, Storage, Edge Functions
  |
  +-- later: edge function that calls the AI model (keys never ship in the app)
  +-- later: vector search over entries
```

### Data model (starting point)
- **`profiles`** (`user_id`, `timezone`, `default_template_id`, `reminder_time`, `plan`)
- **`entries`** (`id`, `user_id`, `entry_date date`, -- the user's local date `title`, `content jsonb`, -- editor JSON, source of truth `content_text text`, -- plain text for search and AI `template_id`, `created_at`, `updated_at`, `deleted_at`)
- **`templates`** (`id`, `owner_id null for built-in`, `name`, `description`, `content jsonb`, `visibility`, `created_at`, `updated_at`)

*Store `entry_date` as the user's local date and `created_at` in UTC. "What happened on 14 March" must match what the user saw on their own calendar.*

### Sync
- Write to the local database first, then push changes in the background.
- Pull changes using an "updated since" cursor.
- Start with last-write-wins per entry. If the same entry is edited on two devices at once, consider a collaborative text approach later.
- Use soft deletes (`deleted_at`) so a sync bug cannot silently destroy a diary.

### Security and privacy
- Row Level Security so each user reads only their own rows.
- Encryption in transit and at rest.
- Export (JSON and Markdown) and account deletion, which both app stores require.
- AI provider keys live only in server functions.

### Subscriptions
Plan on in-app purchase for iOS via RevenueCat, and check Apple's current rules on external payment links before choosing web billing for iOS users.

### Voice (phase 2)
Dictate into the editor at the cursor. On-device speech for short input, a cloud service for long entries. Browser speech support varies, so web may need the cloud route.

### Chat feature (phase 3)
Turn the question into a date range, pull only those entries, send them to the model with the instruction to answer from them and cite dates. Add vector search for questions without dates.

### Quality
- Crash reporting and basic analytics from the first beta.
- Automated tests for sync and for template insertion.
- Daily database backups.

---

## 6. Build phases

| Phase | Outcome | Done when |
| :--- | :--- | :--- |
| **0. Decisions** | Answers to the questions below | Platform, persona, one-note-per-day or many, privacy promise decided |
| **1. Core app** | Login, editor with tables, templates, save locally and in the cloud | You use it daily on web and one phone |
| **2. Everywhere** | iOS and Android builds, offline sync, reminders, export | Beta users on all three platforms |
| **3. Voice** | Dictation into entries | Long entries transcribe accurately enough to keep |
| **4. Chat** | Ask your diary by date, with usage caps | Answers cite correct dates on test entries |
| **5. Launch** | Subscriptions, privacy policy, store review | Live on both stores and the web |

---

## 7. Risks
- The editor on phones, especially tables, can feel clumsy. Test it early with real users.
- A sync bug could lose data, which destroys trust in a diary app. Soft deletes and backups are not optional.
- Store review for apps that use AI and voice can take extra rounds.
- Choosing E2EE would force the chat feature to run on the device, which is much harder.
- Scope creep: rich text, templates, voice, chat and subscriptions each could be a product on their own.

---

## 8. Grill me

Answer these and the plan gets sharper. The hard ones come first in each group.

### Product
1. Who is version 1 for, exactly? You, students, professionals, people who already journal? Templates, tone and marketing all change with the answer.
2. One note per day, or many entries per day? This changes the data model, the Today screen and how search results look.
3. Why does someone open this tomorrow? A diary is easy to forget. Reminders, streaks, a template waiting for them? Pick your retention hook.
4. What do users pay for before the chat feature exists? If nothing, when does the paywall appear, and does the free version feel complete?
5. Privacy promise: "even you cannot read it" or "AI can search it"? You cannot fully have both. Which one do you sell?
6. Are shared templates a gallery or just a share link? A gallery needs moderation and discovery. A link is a weekend of work.
7. What happens to a user's data if they cancel? Read-only, export only, or deleted after some time?

### UI
1. Notes-app feel or diary-page feel? Block-based and slash commands, or calm and minimal? This sets the whole look.
2. How much table building do you expect on phones? If most tables are made on desktop and only filled in on phones, the mobile UI can be much simpler.
3. How fast must typing start after opening the app? Name a target, because it affects what loads at launch.
4. Voice inside the editor: dictate at the cursor, or record a voice note that becomes an entry? They are different features.
5. Which languages must the editor and voice support? This affects fonts, speech engines and cost.
6. Does the editor work fully offline? If yes, sync design matters from day one.

### Technical
1. Do you accept web tech and Capacitor for version 1, setting your KMP skills aside for now? Or is showing KMP part of the point? This is the biggest fork in the plan.
2. Editor JSON or Markdown as the source of truth? JSON keeps tables and templates intact. Markdown is more portable. Which loss can you live with?
3. Can the same entry be edited on two devices at the same time? If yes, last-write-wins may lose text.
4. Managed backend (Supabase) or Firebase or your own server? How much lock-in and how much operations work are you willing to take on?
5. How will you cap AI cost per user? Questions per month, entries per question, which model? Decide before building the chat feature.
6. If a bug deletes someone's diary, what is your recovery plan? Soft deletes and backups are the minimum. What is your promise to users?
7. What is your launch date, and what gets cut if you miss it? Name the first thing you would drop.

---

## Sources
- JetBrains, Compose Multiplatform 1.9.0 with Compose for web in Beta: https://blog.jetbrains.com/zh-hans/kotlin/2025/10/compose-multiplatform-1-9-0-compose-for-web-beta/
- Neowin, Compose Multiplatform 1.9 summary: https://www.neowin.net/news/compose-multiplatform-19-lands-pushing-web-target-to-beta/
- Compose Rich Editor repository: https://github.com/Qawaz/Compose-Rich-Editor
- compose-block-richtext on klibs.io: https://klibs.io/package/io.github.taocent/compose-block-richtext
- TipTap, Supabase, Capacitor and RevenueCat capabilities above come from my own knowledge, not from sources opened for this plan. Verify pricing, limits and current features before committing.
