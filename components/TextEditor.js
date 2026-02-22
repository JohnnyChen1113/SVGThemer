// components/TextEditor.js
// Per-text-node editing: content, font size, font family
// Plus global font controls and gradient colorbar editor

import { useState, useCallback } from "react";

const MONO   = "'DM Mono', monospace";
const ACCENT = "#6C63FF";
const BORDER = "#2A2A36";
const TEXT   = "#E8E8F0";
const MUTED  = "#888899";
const SURF2  = "#1e1e28";
const GREEN  = "#1A9641";

const FONTS = [
  "Arial","Helvetica","Times New Roman","Georgia",
  "Courier New","Verdana","Gill Sans","Palatino","Garamond",
];

const ROLE_LABEL = {
  title:     "🔤 Title",
  axislabel: "📐 Axis Label",
  legend:    "🔑 Legend",
  tick:      "📏 Tick",
  other:     "💬 Other",
};

// ── Main export ───────────────────────────────────────────────────────────────

export default function TextEditor({
  textNodes,
  gradientStops,
  textEdits,
  globalFont,
  globalFontSize,
  onTextEdit,
  onGlobalFont,
  onGlobalFontSize,
  onGradientChange,
}) {
  const [expandedRole, setExpandedRole] = useState(null);

  // Group text nodes by role
  const byRole = {};
  for (const node of (textNodes || [])) {
    if (!byRole[node.role]) byRole[node.role] = [];
    byRole[node.role].push(node);
  }

  const hasTextNodes = (textNodes || []).length > 0;

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:0 }}>

      {/* ── Global font controls ── */}
      <div style={S.section}>
        <div style={S.sectionLabel}>全局字体</div>

        <div style={{ marginBottom:10 }}>
          <div style={S.rowLabel}>字体</div>
          <select value={globalFont || ""} onChange={e => onGlobalFont(e.target.value)}
            style={S.select}>
            <option value="">— 不改变 —</option>
            {FONTS.map(f => <option key={f} value={f} style={{fontFamily:f}}>{f}</option>)}
          </select>
        </div>

        <div>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
            <span style={S.rowLabel}>字号缩放</span>
            <span style={{ fontSize:11, color:TEXT, fontFamily:MONO }}>
              {globalFontSize != null ? `×${globalFontSize.toFixed(2)}` : "×1.00"}
            </span>
          </div>
          <input type="range" min={0.5} max={2.5} step={0.05}
            value={globalFontSize ?? 1}
            onChange={e => onGlobalFontSize(parseFloat(e.target.value))}
            style={{ width:"100%", accentColor:ACCENT }} />
          <div style={{ display:"flex", justifyContent:"space-between" }}>
            <span style={{ fontSize:9, color:"#555" }}>0.5×</span>
            <span style={{ fontSize:9, color:"#555" }}>2.5×</span>
          </div>
        </div>
      </div>

      {/* ── No text nodes warning ── */}
      {!hasTextNodes && (
        <div style={{ ...S.section, background:"#1a1520" }}>
          <div style={{ fontSize:11, color:"#aa8844", lineHeight:1.6 }}>
            ⚠️ 未检测到文字元素。<br/>
            请在 Python 里加：<br/>
            <span style={{ fontFamily:MONO, color:ACCENT }}>
              mpl.rcParams['svg.fonttype'] = 'none'
            </span><br/>
            重新保存 SVG 后上传。
          </div>
        </div>
      )}

      {/* ── Per-node editing grouped by role ── */}
      {hasTextNodes && Object.entries(byRole).map(([role, nodes]) => (
        <div key={role}>
          {/* Role header — collapsible */}
          <div style={S.roleHeader}
            onClick={() => setExpandedRole(expandedRole === role ? null : role)}>
            <span style={{ fontSize:12 }}>{ROLE_LABEL[role] || role}</span>
            <span style={{ fontSize:10, color:MUTED }}>
              {nodes.length} 个  {expandedRole === role ? "▲" : "▼"}
            </span>
          </div>

          {expandedRole === role && nodes.map(node => (
            <TextNodeRow
              key={node.id}
              node={node}
              edit={textEdits?.[node.id] || {}}
              onChange={(field, val) => onTextEdit(node.id, node, field, val)}
            />
          ))}
        </div>
      ))}

      {/* ── Gradient / colorbar editor ── */}
      {(gradientStops || []).length > 0 && (
        <div style={S.section}>
          <div style={S.sectionLabel}>渐变色 / Colorbar</div>
          {gradientStops.map(grad => (
            <GradientEditor
              key={grad.id}
              grad={grad}
              onChange={(stopIdx, newColor) => onGradientChange(grad.id, stopIdx, newColor)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Single text node row ──────────────────────────────────────────────────────

function TextNodeRow({ node, edit, onChange }) {
  const currentContent    = edit.newContent    ?? node.content;
  const currentFontSize   = edit.newFontSize   ?? node.fontSize;
  const currentFontFamily = edit.newFontFamily ?? node.fontFamily;

  return (
    <div style={S.nodeRow}>
      {/* Content edit */}
      <input
        value={currentContent}
        onChange={e => onChange("newContent", e.target.value)}
        style={S.textInput}
        placeholder="文字内容"
      />

      {/* Font size + family in one row */}
      <div style={{ display:"flex", gap:6, alignItems:"center", marginTop:5 }}>
        {/* Font size */}
        <input
          type="number"
          min={4} max={72} step={0.5}
          value={currentFontSize}
          onChange={e => onChange("newFontSize", parseFloat(e.target.value))}
          style={{ ...S.numInput, width:52 }}
          title="字号 (pt)"
        />
        <span style={{ fontSize:10, color:MUTED }}>pt</span>

        {/* Font family */}
        <select
          value={currentFontFamily || ""}
          onChange={e => onChange("newFontFamily", e.target.value)}
          style={{ ...S.select, flex:1, marginBottom:0, fontSize:10 }}>
          <option value="">— 字体 —</option>
          {FONTS.map(f => <option key={f} value={f} style={{fontFamily:f}}>{f}</option>)}
        </select>
      </div>
    </div>
  );
}

// ── Gradient editor ───────────────────────────────────────────────────────────

function GradientEditor({ grad, onChange }) {
  return (
    <div style={{ marginBottom:12 }}>
      <div style={{ fontSize:10, color:MUTED, marginBottom:6, fontFamily:MONO }}>
        #{grad.id}
      </div>
      <div style={{ display:"flex", gap:4, flexWrap:"wrap" }}>
        {grad.stops.map((stop, i) => (
          <div key={i} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
            <div style={{ position:"relative", width:28, height:28, borderRadius:5,
              overflow:"hidden", border:`1.5px solid ${BORDER}` }}>
              <input type="color"
                value={stop.color?.startsWith('#') ? stop.color : '#888888'}
                onChange={e => onChange(i, e.target.value)}
                style={{ position:"absolute", top:-4, left:-4, width:40, height:40,
                  border:"none", cursor:"pointer" }} />
            </div>
            <span style={{ fontSize:8, color:MUTED, fontFamily:MONO }}>
              {Math.round(parseFloat(stop.offset) * 100)}%
            </span>
          </div>
        ))}
      </div>
      {/* Preview bar */}
      <div style={{
        marginTop:6, height:8, borderRadius:4,
        background: `linear-gradient(to right, ${grad.stops
          .filter(s => s.color?.startsWith('#'))
          .map(s => `${s.color} ${Math.round(parseFloat(s.offset)*100)}%`)
          .join(', ')})`,
      }} />
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const S = {
  section: {
    padding:"14px 16px",
    borderBottom:`1px solid ${BORDER}`,
  },
  sectionLabel: {
    fontSize:10, fontWeight:500, letterSpacing:"0.12em",
    color:MUTED, marginBottom:10, fontFamily:MONO,
  },
  roleHeader: {
    display:"flex", justifyContent:"space-between", alignItems:"center",
    padding:"10px 16px",
    borderBottom:`1px solid ${BORDER}`,
    cursor:"pointer",
    background:SURF2,
    userSelect:"none",
  },
  nodeRow: {
    padding:"10px 16px",
    borderBottom:`1px solid #1e1e28`,
    background:"#13131a",
  },
  rowLabel: {
    fontSize:10, color:MUTED, marginBottom:4, fontFamily:MONO,
  },
  textInput: {
    width:"100%", padding:"5px 8px",
    background:SURF2, border:`1px solid ${BORDER}`,
    borderRadius:6, color:TEXT,
    fontFamily:MONO, fontSize:11,
    boxSizing:"border-box",
  },
  numInput: {
    padding:"4px 6px",
    background:SURF2, border:`1px solid ${BORDER}`,
    borderRadius:6, color:TEXT,
    fontFamily:MONO, fontSize:11,
    textAlign:"center",
  },
  select: {
    width:"100%", padding:"5px 8px",
    background:SURF2, border:`1px solid ${BORDER}`,
    borderRadius:6, color:TEXT,
    fontFamily:MONO, fontSize:11,
    cursor:"pointer", marginBottom:0,
  },
};
