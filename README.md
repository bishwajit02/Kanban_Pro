# Pinstack 🚀

**Live at [pinstack.xyz](https://pinstack.xyz)**

A modern, high-performance, and visually stunning Kanban management system inspired by the simplicity of Notion and the power of Trello. Built for creators and developers who value speed, aesthetics, and organization.

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![React](https://img.shields.io/badge/React-19-61DAFB.svg)
![Tailwind](https://img.shields.io/badge/Tailwind-4.0-38B2AC.svg)
![Firebase](https://img.shields.io/badge/Firebase-11-FFCA28.svg)

---

## ✨ Core Features

### 📋 Professional Kanban Board

- **Fluid Drag & Drop:** Seamlessly move tasks between "To Do", "In Progress", and "Done" columns powered by `@hello-pangea/dnd`.
- **Rich Task Metadata:** Assign priorities (Low, Medium, High), set due dates, add image attachments, and link GitHub repositories.
- **Smart Mentions:** Assign team members using an intuitive `@mention` system.
- **Visual Priorities:** Instant visual cues with color-coded ribbons and badges.

### 💡 Ideas (Infinite Canvases)

- **PureRef-style canvases:** Pan, zoom and arrange references on an infinite canvas. Paste or drop anything — images, screenshots, files, text and links.
- **Embeds:** YouTube, Vimeo, Loom, Streamable, Dailymotion, Google Drive, Spotify, Figma, CodePen and direct video files play right on the canvas.
- **Lightweight images:** The canvas shows a 360p thumbnail; clicking opens the full-quality original.
- **Folders & canvases:** Each folder holds as many canvases as you need. Folder names are unique per owner (enforced by Firestore rules).
- **Sharing:** Invite people by email to a folder as **Visitor** (view), **Commenter** (view + pinned comments) or **Editor** (full edit). Invitees must sign in with that Google account or a verified email.

### 📊 Multi-View Dashboard

- **Kanban View:** The classic board layout for project flow.
- **Table View:** A high-density, spreadsheet-style view for batch editing and deep analysis.
- **Live Statistics:** Real-time tracking of task counts, overdue items, and priority distribution.

### 👤 Profile & Workspace

- **Custom Branding:** Personalize your display name and profile avatar.
- **Theme Engine:** Fully optimized Dark and Light modes that respect system preferences.
- **Security:** Robust authentication powered by Firebase (Google & Email/Password).

---

## 🛠 Tech Stack

- **Frontend:** [React 19](https://react.dev/) (Functional Components, Hooks)
- **Styling:** [Tailwind CSS 4.0](https://tailwindcss.com/) (Custom Design Tokens, Utility-first)
- **Animations:** [Framer Motion 12](https://www.framer.com/motion/) (Layout animations, Micro-interactions)
- **Backend/DB:** [Firebase 11](https://firebase.google.com/) (Firestore, Auth)
- **Icons:** [React Icons](https://react-icons.github.io/react-icons/) (Font Awesome, Lucide)
- **Drag & Drop:** [@hello-pangea/dnd](https://github.com/hello-pangea/dnd)

---

## 🚀 Future Roadmap

### 1. Real-time Collaboration (Multi-player)

Implement WebSockets or Firestore Listeners to allow multiple users to edit the same board simultaneously with "presence indicators" (seeing who is currently viewing/editing).

### 2. Advanced Analytics & Insights

A dedicated "Insights" tab with burn-down charts, velocity tracking, and time-tracking data to help teams understand their productivity bottlenecks.

### 3. Third-party Integrations (Slack/GitHub Actions)

Auto-create cards from GitHub Issues and send notifications to Slack channels when a task moves to "Done".

---

## 🛠 Installation & Setup

1. **Clone the repository:**

   ```bash
   git clone https://github.com/bishwajit02/Kanban_Pro.git
   cd Kanban_Pro
   ```

2. **Install dependencies:**

   ```bash
   npm install
   ```

3. **Configure Firebase:**
   Update `src/config/firebase.js` with your credentials:

   ```javascript
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "YOUR_AUTH_DOMAIN",
     projectId: "YOUR_PROJECT_ID",
     // ...
   };
   ```

4. **Deploy the Firestore security rules** (required for Ideas and sharing):

   ```bash
   firebase deploy --only firestore:rules
   ```

5. **Run Development Server:**
   ```bash
   npm run dev
   ```

### Local development with the Firebase emulators

Requires Java 11+. Runs Auth and Firestore locally with the same rules, so nothing touches production:

```bash
npm run emulators       # terminal 1
npm run dev:emulators   # terminal 2
```

### How Ideas are stored

Everything lives in Firestore, so no paid Storage bucket is needed:

- `ideaFolders/{id}` — name, owner, `members` (email → role) and `memberEmails`
- `ideaFolderNames/{ownerUid}_{name}` — reserves a folder name so duplicates are rejected server-side
- `ideaFolders/{id}/canvases/{id}/items|comments` — canvas content (thumbnails are stored inline)
- `ideaFolders/{id}/assets/{id}/chunks/{n}` — full-quality originals split into 1 MB chunks (max 8 MB per file)
- `usage/{uid}` — bytes each user has uploaded. Uploads are capped at **100 MB per user**; the rules charge the quota in the same write that creates an asset and refund it when the asset is deleted, so the limit can't be bypassed from the client. Limits live in `src/lib/ideas/assets.js` and `firestore.rules` — change both together.

Run the quota rules tests (needs Java 11+): `npm run test:rules`.

---

## 🌐 Deployment (Firebase Hosting, free Spark plan)

The app is served by Firebase Hosting from `dist/`. `firebase.json` adds the SPA rewrite, long-lived caching for hashed assets, and security headers (CSP, HSTS, `frame-ancestors 'none'`, etc.). The headers skip Firebase's reserved `/__/` paths so the sign-in handler keeps working.

```bash
firebase login              # once
npm run deploy              # build + deploy hosting and Firestore rules
```

**Custom domain (pinstack.xyz):** Firebase console → Hosting → Add custom domain, then add the DNS records it shows. If DNS is on Cloudflare, set those records to **DNS only** (grey cloud).

**Sign-in on the custom domain:** `src/config/firebase.js` uses the current host as `authDomain` on Firebase-hosted domains. For that to work:

1. Firebase console → Authentication → Settings → Authorized domains: add `pinstack.xyz` (and `www.pinstack.xyz`).
2. Google Cloud console → APIs & Services → Credentials → the Web OAuth client: add `https://pinstack.xyz/__/auth/handler` to Authorized redirect URIs.

**If you add a new embed provider or external service,** add its origin to the Content-Security-Policy in `firebase.json`, or the browser will block it.

---

## 🎨 UI System

Pinstack uses a custom-built atomic design system located in `src/components/ui/`.

- **Button:** Variants (Primary, Secondary, Ghost, Error, Success)
- **Input:** Icon support, error states, and high-contrast focus rings.
- **Badge:** Status indicators with dot markers.
- **Card:** Motion-ready surfaces with elevation levels.
- **Modal:** Spring-animated overlays with scroll-lock.

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

Developed with ❤️ for the modern web.
