# SVG Themer 

Upload any scientific SVG → restyle colours, fonts, line widths → export SVG + PNG.
No login required. Built with Next.js + Firebase + Vercel.

---

## Stack

| Layer     | Tech                          | Why                                    |
|-----------|-------------------------------|----------------------------------------|
| Frontend  | Next.js (Pages Router)        | Simple, Vercel-native                  |
| Storage   | Firebase Storage              | Stores uploaded SVGs                   |
| Config    | Firestore `chartPatches`      | Add new chart types without code changes |
| Hosting   | Vercel                        | Auto-deploy on git push                |
| Auth      | None                          | Public tool, link = access             |

---

## Local Setup

```bash
git clone https://github.com/YOU/svgthemer
cd svgthemer
npm install

# Copy env template and fill in your Firebase values
cp .env.example .env.local
# → edit .env.local

npm run dev
# → http://localhost:3000
```

---

## Firebase Setup (one-time)

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Create a new project
3. **Storage**: Enable Firebase Storage, set rules:
   ```
   rules_version = '2';
   service firebase.storage {
     match /b/{bucket}/o {
       match /uploads/{allPaths=**} {
         allow read, write: if true;   // public — tighten if needed
       }
     }
   }
   ```
4. **Firestore**: Enable Firestore (Native mode), set rules:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /chartPatches/{doc} {
         allow read: if true;
         allow write: if false;   // only you write patches (via console)
       }
     }
   }
   ```
5. Go to Project Settings → Your apps → Add web app → copy config values → paste into `.env.local`

---

## Vercel Deploy

```bash
# Install Vercel CLI (once)
npm i -g vercel

# Deploy
vercel

# Set env vars in Vercel dashboard:
# Project → Settings → Environment Variables
# Add all NEXT_PUBLIC_FIREBASE_* keys from .env.example
```

Or connect your GitHub repo in the Vercel dashboard for auto-deploy on every push.

---

## How the Patch System Works

Chart-type patches live in Firestore collection `chartPatches`.
Each document = one chart type. The app loads them at runtime — **no code changes needed**.

### Built-in patches (always available, no Firestore needed)

| Chart type | Auto-detected when SVG has… |
|------------|----------------------------|
| `line`     | `<path>` or `<polyline>` elements |
| `bar`      | Multiple `<rect>` elements |
| `scatter`  | `<circle>` elements |
| `heatmap`  | 10+ `<rect>` elements in a grid |
| `unknown`  | Anything else (generic fallback) |

### Adding a new chart type (e.g. "violin")

**Option A — Firestore Console (no code)**
1. Open Firebase Console → Firestore → `chartPatches`
2. Add document, ID: `violin`
3. Paste fields from `firestore-patches/violin.json`
4. Refresh the app — violin plots now get a dedicated control panel

**Option B — script**
```js
// scripts/upload-patch.mjs
import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc } from "firebase/firestore";
import patch from "../firestore-patches/violin.json" assert { type: "json" };

const app = initializeApp({ /* your config */ });
const db  = getFirestore(app);
await setDoc(doc(db, "chartPatches", patch.chartType), patch);
console.log("Patch uploaded!");
```

### Patch JSON schema

```json
{
  "label":     "Display name in UI",
  "chartType": "must match parseSVG detection output",
  "controls": [
    {
      "key":     "uniqueKey",
      "label":   "Human label",
      "type":    "slider | select | toggle | color",
      "min":     0,
      "max":     10,
      "step":    0.5,
      "default": 1,
      "options": ["only for type=select"],
      "applyTo": "strokeWidth | fontSize | fontFamily | letterSpacing | r | visibility"
    }
  ]
}
```

### Currently supported `applyTo` values

| value           | What it changes                                 |
|-----------------|-------------------------------------------------|
| `strokeWidth`   | `stroke-width` on path/line/polyline elements   |
| `fontSize`      | `font-size` on text/tspan (scaled proportionally) |
| `fontFamily`    | `font-family` on all text elements              |
| `letterSpacing` | `letter-spacing` on all text elements           |
| `r`             | circle radius (scatter point size)              |
| `visibility`    | show/hide elements matching `selector`          |

---

## Project Structure

```
svgthemer/
├── pages/
│   ├── _app.js               # global CSS
│   └── index.js              # main editor page
├── components/
│   ├── ControlPanel.js       # dynamic controls from patch config
│   ├── ColorMapper.js        # colour detection + remapping UI
│   └── ExportBar.js          # SVG + PNG download
├── lib/
│   ├── firebase.js           # Firebase init
│   ├── svgParser.js          # SVG parse + theme apply
│   └── patches.js            # Firestore patch loader + built-ins
├── styles/
│   └── globals.css
├── firestore-patches/
│   └── violin.json           # example patch (upload to Firestore)
├── .env.example              # env var template
└── README.md
```

---

## Adding a New `applyTo` Target (code change needed, rare)

If you need a new SVG transformation not listed above, add it to `lib/svgParser.js`
in the `applyTheme()` function:

```js
// Example: adding "opacity" support
if (theme.opacity != null) {
  allEls.forEach(node => {
    if (node.getAttribute("data-role") === "data") {
      node.setAttribute("opacity", theme.opacity);
    }
  });
}
```

Then expose it in the patch via `"applyTo": "opacity"` and add a handler in
`pages/index.js` where the theme object is built.
