// components/ColorMapper.js
// Shows colours detected in the SVG, grouped by element role, with remap pickers.

import { useState } from "react";

const MONO   = "'DM Mono', monospace";
const BORDER = "#2A2A36";
const MUTED  = "#888899";
const TEXT   = "#E8E8F0";
const ACCENT = "#6C63FF";
const SURF2  = "#1e1e28";

const ROLE_CATEGORY = {
  'data-line':  'data',
  'data-bar':   'data',
  'data-point': 'data',
  'axis':       'axis',
  'tick':       'axis',
  'spine':      'axis',
  'grid':       'grid',
  'legend':     'other',
  'title':      'other',
  'background': 'other',
  'other':      'other',
};

const NEUTRAL_COLORS = new Set(['#ffffff', '#000000']);

const CATEGORY_LABEL = {
  data:    "📊 数据",
  axis:    "📐 坐标轴",
  grid:    "▦ 网格",
  neutral: "◑ 中性色",
  other:   "💬 其他",
};

export default function ColorMapper({ colorGroups, colorMap, onChange }) {
  const entries = Object.entries(colorGroups || {});
  const [collapsed, setCollapsed] = useState({ neutral: true });

  if (!entries.length) return (
    <p style={{ fontSize:11, color:MUTED }}>No colors detected.</p>
  );

  // Group colors by role category
  // colorGroups is { hex: [{id, role}] } (new) or { hex: [id] } (legacy)
  const byCategory = {};
  for (const [hex, members] of entries) {
    // Route white/black to neutral category
    if (NEUTRAL_COLORS.has(hex)) {
      if (!byCategory['neutral']) byCategory['neutral'] = [];
      byCategory['neutral'].push({ hex, members });
      continue;
    }
    // Determine primary role for this color
    const roles = members.map(m => typeof m === 'string' ? 'other' : m.role);
    const counts = {};
    for (const r of roles) {
      const cat = ROLE_CATEGORY[r] || 'other';
      counts[cat] = (counts[cat] || 0) + 1;
    }
    const primaryCat = Object.entries(counts).sort((a,b) => b[1] - a[1])[0][0];
    if (!byCategory[primaryCat]) byCategory[primaryCat] = [];
    byCategory[primaryCat].push({ hex, members });
  }

  const categoryOrder = ['data', 'axis', 'grid', 'neutral', 'other'];

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:0 }}>
      {categoryOrder.map(cat => {
        const items = byCategory[cat];
        if (!items || !items.length) return null;
        const isCollapsed = collapsed[cat];
        return (
          <div key={cat}>
            <div
              style={{
                display:"flex", justifyContent:"space-between", alignItems:"center",
                padding:"8px 0", cursor:"pointer", userSelect:"none",
              }}
              onClick={() => setCollapsed(p => ({ ...p, [cat]: !p[cat] }))}
            >
              <span style={{ fontSize:11, color:TEXT }}>{CATEGORY_LABEL[cat]}</span>
              <span style={{ fontSize:10, color:MUTED }}>
                {items.length} 色  {isCollapsed ? "▼" : "▲"}
              </span>
            </div>

            {!isCollapsed && items.map(({ hex, members }) => {
              const mapped = colorMap[hex] || hex;
              const count = members.length;
              return (
                <div key={hex} style={{
                  display:"flex", alignItems:"center", gap:8,
                  padding:"6px 8px", marginBottom:4,
                  background:"#1a1a22", borderRadius:8,
                  border:`1px solid ${BORDER}`,
                }}>
                  <div style={{ width:22, height:22, borderRadius:4, background:hex,
                    border:"1.5px solid #333", flexShrink:0 }} title={`Original: ${hex}`} />

                  <span style={{ fontSize:10, color:MUTED, fontFamily:MONO, flex:1,
                    overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                    {hex}
                    <span style={{ color:"#444", marginLeft:4 }}>
                      ({count} el{count>1?"s":""})
                    </span>
                  </span>

                  <span style={{ fontSize:12, color:"#444" }}>→</span>

                  <div style={{ position:"relative", width:22, height:22, borderRadius:4,
                    overflow:"hidden", border:`1.5px solid ${mapped === hex ? "#333" : ACCENT}`,
                    flexShrink:0 }}>
                    <input type="color" value={mapped}
                      onChange={e => onChange(hex, e.target.value)}
                      style={{ position:"absolute", top:-4, left:-4, width:34, height:34,
                        border:"none", cursor:"pointer" }} />
                  </div>

                  <span style={{ fontSize:10, color: mapped===hex ? MUTED : TEXT,
                    fontFamily:MONO, width:62, flexShrink:0 }}>
                    {mapped}
                  </span>

                  {mapped !== hex && (
                    <button onClick={() => onChange(hex, hex)}
                      style={{ fontSize:10, background:"none", border:"none",
                        color:"#555", cursor:"pointer", padding:0, flexShrink:0 }}
                      title="Reset to original">
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
