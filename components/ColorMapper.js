// components/ColorMapper.js
// Shows every unique colour detected in the SVG and lets the user remap it.

const MONO   = "'DM Mono', monospace";
const BORDER = "#2A2A36";
const MUTED  = "#888899";
const TEXT   = "#E8E8F0";

export default function ColorMapper({ colorGroups, colorMap, onChange }) {
  const entries = Object.entries(colorGroups || {});
  if (!entries.length) return (
    <p style={{ fontSize:11, color:MUTED }}>No colors detected.</p>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
      {entries.map(([hex, ids]) => {
        const mapped  = colorMap[hex] || hex;
        const isGray  = isGrayish(hex);
        return (
          <div key={hex} style={{
            display:"flex", alignItems:"center", gap:8,
            padding:"6px 8px",
            background:"#1a1a22",
            borderRadius:8,
            border:`1px solid ${BORDER}`,
          }}>
            {/* Original swatch */}
            <div style={{ width:22, height:22, borderRadius:4, background:hex,
              border:`1.5px solid #333`, flexShrink:0 }} title={`Original: ${hex}`} />

            <span style={{ fontSize:10, color:MUTED, fontFamily:MONO, flex:1,
              overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
              {hex}
              <span style={{ color:"#444", marginLeft:4 }}>
                ({ids.length} el{ids.length>1?"s":""})
              </span>
            </span>

            {/* Arrow */}
            <span style={{ fontSize:12, color:"#444" }}>→</span>

            {/* New colour picker */}
            <div style={{ position:"relative", width:22, height:22, borderRadius:4,
              overflow:"hidden", border:`1.5px solid ${mapped === hex ? "#333" : "#6C63FF"}`,
              flexShrink:0 }}>
              <input
                type="color"
                value={mapped}
                onChange={e => onChange(hex, e.target.value)}
                style={{ position:"absolute", top:-4, left:-4, width:34, height:34,
                  border:"none", cursor:"pointer" }}
              />
            </div>

            <span style={{ fontSize:10, color: mapped===hex ? MUTED : TEXT,
              fontFamily:MONO, width:62, flexShrink:0 }}>
              {mapped}
            </span>

            {/* Reset button (only shown when remapped) */}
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
}

function isGrayish(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return false;
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  const max = Math.max(r,g,b), min = Math.min(r,g,b);
  return (max - min) < 30;
}
