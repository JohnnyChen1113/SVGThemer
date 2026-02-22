// lib/patches.js
// ─────────────────────────────────────────────────────────────────────────────
// "Patch" system: each Firestore document in the `chartPatches` collection
// describes extra controls for a specific chart type.
//
// To add a new chart type (e.g. "violin"):
//   1. In Firestore console → chartPatches → Add document → id: "violin"
//   2. Paste the JSON below (see PATCH SCHEMA)
//   3. Deploy nothing – the UI picks it up on next load.
//
// PATCH SCHEMA (Firestore document fields):
// {
//   label:       "Violin Plot",          // display name
//   chartType:   "violin",               // must match parseSVG output
//   controls: [
//     {
//       key:      "violinWidth",          // unique key for this control
//       label:    "Violin width",
//       type:     "slider",              // "slider" | "color" | "select" | "toggle"
//       min:      0.1, max: 3, step: 0.1,
//       default:  1,
//       applyTo:  "strokeWidth",         // which SVG attribute to patch
//       selector: ".violin path",        // CSS selector inside SVG (optional)
//     },
//     {
//       key:     "showMedian",
//       label:   "Show median line",
//       type:    "toggle",
//       default: true,
//       selector: ".median",
//       applyTo: "visibility",           // "visibility" | "display" | "opacity"
//     },
//   ]
// }
// ─────────────────────────────────────────────────────────────────────────────

import { db } from "./firebase";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";

const COLLECTION = "chartPatches";

// Built-in fallback patches (always available, no Firestore needed)
export const BUILTIN_PATCHES = {
  line: {
    label: "Line Chart",
    chartType: "line",
    controls: [
      { key:"lineWidth",    label:"Line width",      type:"slider", min:0.5, max:6,   step:0.25, default:1.5, applyTo:"strokeWidth" },
      { key:"fontSize",     label:"Font size (×)",   type:"slider", min:0.6, max:2,   step:0.05, default:1,   applyTo:"fontSize"    },
      { key:"letterSpacing",label:"Letter spacing",  type:"slider", min:-2,  max:8,   step:0.5,  default:0,   applyTo:"letterSpacing" },
      { key:"fontFamily",   label:"Font",            type:"select", options:["Arial","Helvetica","Times New Roman","Georgia","Courier New","Verdana","Gill Sans"], default:"Arial", applyTo:"fontFamily" },
    ],
  },
  bar: {
    label: "Bar Chart",
    chartType: "bar",
    controls: [
      { key:"barStrokeWidth", label:"Bar border width", type:"slider", min:0, max:4, step:0.25, default:0, applyTo:"strokeWidth" },
      { key:"fontSize",       label:"Font size (×)",    type:"slider", min:0.6, max:2, step:0.05, default:1, applyTo:"fontSize" },
      { key:"fontFamily",     label:"Font",             type:"select", options:["Arial","Helvetica","Times New Roman","Georgia","Courier New","Verdana"], default:"Arial", applyTo:"fontFamily" },
    ],
  },
  scatter: {
    label: "Scatter Plot",
    chartType: "scatter",
    controls: [
      { key:"pointSize",   label:"Point size (×)",   type:"slider", min:0.3, max:4,  step:0.1, default:1, applyTo:"r" },
      { key:"fontSize",    label:"Font size (×)",    type:"slider", min:0.6, max:2,  step:0.05,default:1, applyTo:"fontSize" },
      { key:"fontFamily",  label:"Font",             type:"select", options:["Arial","Helvetica","Times New Roman","Georgia","Courier New"], default:"Arial", applyTo:"fontFamily" },
    ],
  },
  heatmap: {
    label: "Heatmap",
    chartType: "heatmap",
    controls: [
      { key:"cellStroke",  label:"Cell border width", type:"slider", min:0, max:3, step:0.25, default:0.5, applyTo:"strokeWidth" },
      { key:"fontSize",    label:"Font size (×)",     type:"slider", min:0.6, max:2, step:0.05, default:1, applyTo:"fontSize" },
    ],
  },
  unknown: {
    label: "Generic SVG",
    chartType: "unknown",
    controls: [
      { key:"fontSize",      label:"Font size (×)",   type:"slider", min:0.6, max:2,   step:0.05, default:1,     applyTo:"fontSize"    },
      { key:"strokeWidth",   label:"Stroke width",    type:"slider", min:0.25,max:6,   step:0.25, default:1,     applyTo:"strokeWidth" },
      { key:"letterSpacing", label:"Letter spacing",  type:"slider", min:-2,  max:8,   step:0.5,  default:0,     applyTo:"letterSpacing" },
      { key:"fontFamily",    label:"Font",            type:"select", options:["Arial","Helvetica","Times New Roman","Georgia","Courier New","Verdana"], default:"Arial", applyTo:"fontFamily" },
    ],
  },
};

/** Load all patches: built-ins merged with Firestore extras. */
export async function loadPatches() {
  let patches = { ...BUILTIN_PATCHES };
  try {
    const snap = await getDocs(collection(db, COLLECTION));
    snap.forEach(docSnap => {
      const data = docSnap.data();
      if (data.chartType) {
        patches[data.chartType] = data;   // Firestore overrides built-in if same key
      }
    });
  } catch (e) {
    // Firestore unavailable (e.g. dev without credentials) — use built-ins only
    console.warn("Firestore unavailable, using built-in patches only.", e.message);
  }
  return patches;
}

/** Load a single patch by chartType. */
export async function loadPatch(chartType) {
  if (BUILTIN_PATCHES[chartType]) return BUILTIN_PATCHES[chartType];
  try {
    const snap = await getDoc(doc(db, COLLECTION, chartType));
    if (snap.exists()) return snap.data();
  } catch (_) {}
  return BUILTIN_PATCHES.unknown;
}
