// components/ControlPanel.js
// Renders controls dynamically from the patch config.
// Supports: slider | select | toggle | color

const MONO   = "'DM Mono', monospace";
const ACCENT = "#6C63FF";
const BORDER = "#2A2A36";
const TEXT   = "#E8E8F0";
const MUTED  = "#888899";
const SURF2  = "#1e1e28";

export default function ControlPanel({ controls, values, onChange }) {
  if (!controls?.length) return null;

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {controls.map(ctrl => (
        <ControlItem
          key={ctrl.key}
          ctrl={ctrl}
          value={values[ctrl.key] ?? ctrl.default}
          onChange={v => onChange(ctrl.key, v)}
        />
      ))}
    </div>
  );
}

function ControlItem({ ctrl, value, onChange }) {
  switch (ctrl.type) {
    case "slider":  return <SliderCtrl  ctrl={ctrl} value={value} onChange={onChange} />;
    case "select":  return <SelectCtrl  ctrl={ctrl} value={value} onChange={onChange} />;
    case "toggle":  return <ToggleCtrl  ctrl={ctrl} value={value} onChange={onChange} />;
    case "color":   return <ColorCtrl   ctrl={ctrl} value={value} onChange={onChange} />;
    default:        return null;
  }
}

function Label({ label, value, unit="" }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
      <span style={{ fontSize:11, color:MUTED, fontFamily:MONO }}>{label}</span>
      <span style={{ fontSize:11, fontWeight:600, color:TEXT, fontFamily:MONO }}>
        {typeof value === "number"
          ? (value % 1 === 0 ? value : value.toFixed(2))
          : value}{unit}
      </span>
    </div>
  );
}

function SliderCtrl({ ctrl, value, onChange }) {
  return (
    <div>
      <Label label={ctrl.label} value={value} unit={ctrl.unit || ""} />
      <input
        type="range"
        min={ctrl.min} max={ctrl.max} step={ctrl.step}
        value={value}
        onChange={e => onChange(ctrl.step < 1 ? parseFloat(e.target.value) : parseInt(e.target.value))}
        style={{
          width:"100%", accentColor:ACCENT,
          cursor:"pointer", height:4,
        }}
      />
      <div style={{ display:"flex", justifyContent:"space-between", marginTop:2 }}>
        <span style={{ fontSize:9, color:"#555" }}>{ctrl.min}</span>
        <span style={{ fontSize:9, color:"#555" }}>{ctrl.max}</span>
      </div>
    </div>
  );
}

function SelectCtrl({ ctrl, value, onChange }) {
  return (
    <div>
      <Label label={ctrl.label} value={value} />
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          width:"100%", padding:"6px 8px",
          background:SURF2, border:`1px solid ${BORDER}`,
          borderRadius:7, color:TEXT,
          fontFamily:MONO, fontSize:11, cursor:"pointer",
        }}
      >
        {(ctrl.options || []).map(opt => (
          <option key={opt} value={opt} style={{ fontFamily: opt }}>{opt}</option>
        ))}
      </select>
    </div>
  );
}

function ToggleCtrl({ ctrl, value, onChange }) {
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
      <span style={{ fontSize:11, color:MUTED, fontFamily:MONO }}>{ctrl.label}</span>
      <button
        onClick={() => onChange(!value)}
        style={{
          width:38, height:20, borderRadius:10,
          background: value ? ACCENT : "#333",
          border:"none", cursor:"pointer",
          position:"relative", transition:"background 0.2s",
          flexShrink:0,
        }}
      >
        <div style={{
          position:"absolute", top:3,
          left: value ? 20 : 3,
          width:14, height:14, borderRadius:"50%",
          background:"#fff", transition:"left 0.2s",
        }} />
      </button>
    </div>
  );
}

function ColorCtrl({ ctrl, value, onChange }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10 }}>
      <span style={{ fontSize:11, color:MUTED, fontFamily:MONO, flex:1 }}>{ctrl.label}</span>
      <div style={{ position:"relative", width:28, height:28, borderRadius:6,
        overflow:"hidden", border:`1.5px solid ${BORDER}`, flexShrink:0 }}>
        <input type="color" value={value}
          onChange={e => onChange(e.target.value)}
          style={{ position:"absolute", top:-4, left:-4, width:40, height:40,
            border:"none", cursor:"pointer" }} />
      </div>
      <span style={{ fontFamily:MONO, fontSize:10, color:MUTED }}>{value}</span>
    </div>
  );
}
