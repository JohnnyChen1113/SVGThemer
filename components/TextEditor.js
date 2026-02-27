// components/TextEditor.js
// Per-text-node editing: content, font size, font family
// Plus global font controls, batch editing, and gradient colorbar editor

import { useState, useCallback, useEffect, useRef } from "react";

const MONO   = "'DM Mono', monospace";
const ACCENT = "#6C63FF";
const BORDER = "#2A2A36";
const TEXT   = "#E8E8F0";
const MUTED  = "#888899";
const SURF2  = "#1e1e28";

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

const BATCH_SIZES = [6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24];

// ── Main export ───────────────────────────────────────────────────────────────

export default function TextEditor({
  textNodes,
  gradientStops,
  textEdits,
  globalFont,
  globalFontSize,
  selectedTextId,
  canvasPadding,
  canvasPaddingColor,
  onTextEdit,
  onBatchTextEdit,
  onGlobalFont,
  onGlobalFontSize,
  onGradientChange,
  onSelectText,
  onCanvasPadding,
  onCanvasPaddingColor,
}) {
  const [expandedRole, setExpandedRole] = useState(null);
  const [batchMode, setBatchMode] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [batchSize, setBatchSize] = useState("");
  const [batchFont, setBatchFont] = useState("");
  const selectedRef = useRef(null);

  // Auto-expand role and scroll to node when selectedTextId changes
  useEffect(() => {
    if (!selectedTextId || !textNodes?.length) return;
    const node = textNodes.find(n => n.id === selectedTextId);
    if (node) {
      setExpandedRole(node.role);
      // Scroll to selected node after DOM update
      setTimeout(() => {
        selectedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    }
  }, [selectedTextId, textNodes]);

  // Group text nodes by role
  const byRole = {};
  for (const node of (textNodes || [])) {
    if (!byRole[node.role]) byRole[node.role] = [];
    byRole[node.role].push(node);
  }

  const hasTextNodes = (textNodes || []).length > 0;

  // Toggle one node
  const toggleNode = useCallback((id) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  // Toggle all nodes of a role
  const toggleRole = useCallback((role) => {
    const nodes = byRole[role] || [];
    const ids = nodes.map(n => n.id);
    setSelected(prev => {
      const next = new Set(prev);
      const allSelected = ids.every(id => next.has(id));
      if (allSelected) {
        ids.forEach(id => next.delete(id));
      } else {
        ids.forEach(id => next.add(id));
      }
      return next;
    });
  }, [byRole]);

  // Apply batch edit
  const applyBatch = useCallback(() => {
    if (!selected.size) return;
    const ids = Array.from(selected);
    if (batchSize) onBatchTextEdit(ids, "newFontSize", parseFloat(batchSize));
    if (batchFont) onBatchTextEdit(ids, "newFontFamily", batchFont);
    setBatchSize("");
    setBatchFont("");
  }, [selected, batchSize, batchFont, onBatchTextEdit]);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:0 }}>

      {/* ── Global font controls ── */}
      <div style={S.section}>
        <div style={S.sectionLabel}>全局字体</div>

        <div style={{ marginBottom:10 }}>
          <div style={S.rowLabel}>字体</div>
          <select value={FONTS.includes(globalFont) ? globalFont : ""} onChange={e => onGlobalFont(e.target.value)}
            style={S.select}>
            <option value="">— 不改变 —</option>
            {FONTS.map(f => <option key={f} value={f} style={{fontFamily:f}}>{f}</option>)}
          </select>
          <input type="text"
            value={FONTS.includes(globalFont) ? "" : (globalFont || "")}
            onChange={e => onGlobalFont(e.target.value)}
            placeholder="输入自定义字体名…"
            style={{ ...S.textInput, marginTop:4, fontSize:10 }}
          />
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

      {/* ── Canvas padding (directional) ── */}
      <div style={S.section}>
        <div style={S.sectionLabel}>画布扩展</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 }}>
          {[["top","上"],["bottom","下"],["left","左"],["right","右"]].map(([dir, label]) => (
            <div key={dir} style={{ display:"flex", alignItems:"center", gap:4 }}>
              <span style={{ fontSize:10, color:MUTED, width:14, textAlign:"right" }}>{label}</span>
              <input type="number" min={0} max={999} step={10}
                value={(canvasPadding && canvasPadding[dir]) || 0}
                onChange={e => onCanvasPadding({ ...canvasPadding, [dir]: parseInt(e.target.value, 10) || 0 })}
                style={{ ...S.numInput, flex:1, fontSize:10 }}
              />
              <span style={{ fontSize:9, color:MUTED }}>px</span>
            </div>
          ))}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:6, marginTop:8 }}>
          <span style={{ fontSize:10, color:MUTED }}>背景色</span>
          <div style={{ position:"relative", width:22, height:22, borderRadius:4,
            overflow:"hidden", border:`1.5px solid ${BORDER}`, flexShrink:0 }}>
            <input type="color" value={canvasPaddingColor === 'transparent' ? '#ffffff' : (canvasPaddingColor || '#ffffff')}
              onChange={e => onCanvasPaddingColor(e.target.value)}
              style={{ position:"absolute", top:-4, left:-4, width:34, height:34,
                border:"none", cursor:"pointer" }} />
          </div>
          <span style={{ fontSize:10, color:MUTED, fontFamily:MONO, flex:1 }}>
            {canvasPaddingColor || '#ffffff'}
          </span>
          <button onClick={() => onCanvasPaddingColor('transparent')}
            style={{
              fontSize:9, padding:"3px 8px", borderRadius:4, cursor:"pointer",
              fontFamily:MONO, border:`1px solid ${BORDER}`,
              background: canvasPaddingColor === 'transparent' ? `${ACCENT}22` : "none",
              color: canvasPaddingColor === 'transparent' ? ACCENT : MUTED,
            }}>
            透明
          </button>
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

      {/* ── Batch mode toggle ── */}
      {hasTextNodes && (
        <div style={{ ...S.section, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <span style={{ fontSize:11, color:TEXT }}>批量编辑</span>
          <button
            onClick={() => { setBatchMode(!batchMode); setSelected(new Set()); }}
            style={{
              fontSize:10, padding:"3px 10px", borderRadius:6, cursor:"pointer",
              fontFamily:MONO, border:`1px solid ${batchMode ? ACCENT : BORDER}`,
              background: batchMode ? `${ACCENT}22` : "none",
              color: batchMode ? ACCENT : MUTED,
            }}
          >
            {batchMode ? "退出批量" : "进入批量"}
          </button>
        </div>
      )}

      {/* ── Per-node editing grouped by role ── */}
      {hasTextNodes && Object.entries(byRole).map(([role, nodes]) => {
        const roleIds = nodes.map(n => n.id);
        const allChecked = batchMode && roleIds.every(id => selected.has(id));
        const someChecked = batchMode && roleIds.some(id => selected.has(id));

        return (
          <div key={role}>
            {/* Role header — collapsible */}
            <div style={S.roleHeader}>
              {batchMode && (
                <input type="checkbox" checked={allChecked}
                  ref={el => { if (el) el.indeterminate = someChecked && !allChecked; }}
                  onChange={() => toggleRole(role)}
                  style={{ marginRight:8, accentColor:ACCENT, cursor:"pointer" }}
                />
              )}
              <div style={{ flex:1, cursor:"pointer" }}
                onClick={() => setExpandedRole(expandedRole === role ? null : role)}>
                <span style={{ fontSize:12 }}>{ROLE_LABEL[role] || role}</span>
              </div>
              <span style={{ fontSize:10, color:MUTED, cursor:"pointer" }}
                onClick={() => setExpandedRole(expandedRole === role ? null : role)}>
                {nodes.length} 个  {expandedRole === role ? "▲" : "▼"}
              </span>
            </div>

            {expandedRole === role && nodes.map(node => {
              const isSelected = selectedTextId === node.id;
              return (
                <div key={node.id}
                  ref={isSelected ? selectedRef : null}
                  onClick={() => onSelectText?.(node.id)}
                  style={{
                    display:"flex", alignItems:"flex-start",
                    ...(isSelected ? { background:`${ACCENT}11`, borderLeft:`2px solid ${ACCENT}` } : {}),
                  }}>
                  {batchMode && (
                    <div style={{ padding:"12px 0 0 16px" }}>
                      <input type="checkbox" checked={selected.has(node.id)}
                        onChange={() => toggleNode(node.id)}
                        style={{ accentColor:ACCENT, cursor:"pointer" }}
                      />
                    </div>
                  )}
                  <div style={{ flex:1 }}>
                    <TextNodeRow
                      node={node}
                      edit={textEdits?.[node.id] || {}}
                      onChange={(field, val) => onTextEdit(node.id, field, val)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        );
      })}

      {/* ── Batch action bar ── */}
      {batchMode && selected.size > 0 && (
        <div style={{
          padding:"12px 16px",
          background:"#1a1a2e",
          borderTop:`2px solid ${ACCENT}44`,
          borderBottom:`1px solid ${BORDER}`,
        }}>
          <div style={{ fontSize:10, color:ACCENT, marginBottom:8, fontFamily:MONO }}>
            已选 {selected.size} 个节点
          </div>
          <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
            <select value={batchSize} onChange={e => setBatchSize(e.target.value)}
              style={{ ...S.select, width:70, marginBottom:0, fontSize:10 }}>
              <option value="">字号</option>
              {BATCH_SIZES.map(s => <option key={s} value={s}>{s}pt</option>)}
            </select>
            <select value={batchFont} onChange={e => setBatchFont(e.target.value)}
              style={{ ...S.select, flex:1, marginBottom:0, fontSize:10 }}>
              <option value="">字体</option>
              {FONTS.map(f => <option key={f} value={f} style={{fontFamily:f}}>{f}</option>)}
            </select>
            <button onClick={applyBatch}
              style={{
                fontSize:10, padding:"5px 12px", borderRadius:6, cursor:"pointer",
                fontFamily:MONO, border:"none",
                background:ACCENT, color:"#fff",
              }}>
              应用
            </button>
          </div>
        </div>
      )}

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
  const dx       = edit.newDx || 0;
  const dy       = edit.newDy || 0;
  const rotation = edit.newRotation || 0;
  const hasTransform = dx !== 0 || dy !== 0 || rotation !== 0;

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
          value={FONTS.includes(currentFontFamily) ? currentFontFamily : ""}
          onChange={e => onChange("newFontFamily", e.target.value)}
          style={{ ...S.select, flex:1, marginBottom:0, fontSize:10 }}>
          <option value="">— 字体 —</option>
          {FONTS.map(f => <option key={f} value={f} style={{fontFamily:f}}>{f}</option>)}
        </select>
      </div>
      {/* Custom font input */}
      <input type="text"
        value={FONTS.includes(currentFontFamily) ? "" : (currentFontFamily || "")}
        onChange={e => onChange("newFontFamily", e.target.value)}
        placeholder="自定义字体…"
        style={{ ...S.textInput, marginTop:4, fontSize:10 }}
      />

      {/* Position offset + rotation row */}
      <div style={{ display:"flex", gap:4, alignItems:"center", marginTop:5 }}>
        <span style={{ fontSize:9, color:MUTED, width:16 }}>dx</span>
        <input type="number" step={1}
          value={dx}
          onChange={e => onChange("newDx", parseFloat(e.target.value) || 0)}
          style={{ ...S.numInput, width:48, fontSize:10 }}
          title="水平偏移"
        />
        <span style={{ fontSize:9, color:MUTED, width:16 }}>dy</span>
        <input type="number" step={1}
          value={dy}
          onChange={e => onChange("newDy", parseFloat(e.target.value) || 0)}
          style={{ ...S.numInput, width:48, fontSize:10 }}
          title="垂直偏移"
        />
        <span style={{ fontSize:9, color:MUTED, width:10 }}>R</span>
        <input type="number" min={-360} max={360} step={1}
          value={rotation}
          onChange={e => onChange("newRotation", parseFloat(e.target.value) || 0)}
          style={{ ...S.numInput, width:48, fontSize:10 }}
          title="旋转角度"
        />
        <span style={{ fontSize:9, color:MUTED }}>°</span>
        {hasTransform && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onChange("newDx", 0);
              onChange("newDy", 0);
              onChange("newRotation", 0);
            }}
            style={{
              fontSize:9, padding:"2px 6px", borderRadius:4, cursor:"pointer",
              fontFamily:MONO, border:`1px solid ${BORDER}`, background:"none", color:MUTED,
              marginLeft:"auto",
            }}
            title="重置位置和旋转"
          >
            重置
          </button>
        )}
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
    display:"flex", alignItems:"center",
    padding:"10px 16px",
    borderBottom:`1px solid ${BORDER}`,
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
