// pages/index.js
import { useState, useCallback, useEffect, useRef } from "react";
import Head from "next/head";
import { parseSVG, applyTheme } from "../lib/svgParser";
import { loadPatch } from "../lib/patches";
import ControlPanel from "../components/ControlPanel";
import ColorMapper  from "../components/ColorMapper";
import ExportBar    from "../components/ExportBar";
import TextEditor   from "../components/TextEditor";

export default function Home() {
  const [svgText,      setSvgText]      = useState(null);
  const [parsed,       setParsed]       = useState(null);
  const [patch,        setPatch]        = useState(null);
  const [colorMap,     setColorMap]     = useState({});
  const [controls,     setControls]     = useState({});
  const [textEdits,    setTextEdits]    = useState({});   // { nodeId: { newContent, newFontSize, newFontFamily } }
  const [globalFont,   setGlobalFont]   = useState("");
  const [globalFontSize, setGlobalFontSize] = useState(1);
  const [gradientEdits,  setGradientEdits]  = useState({});  // { gradId: [color, color, …] }
  const [previewSvg,   setPreviewSvg]   = useState(null);
  const [loading,      setLoading]      = useState(false);
  const [fileName,     setFileName]     = useState("");
  const [dragOver,     setDragOver]     = useState(false);
  const [activeTab,    setActiveTab]    = useState("colors"); // colors | text | export
  const fileInputRef = useRef();

  // ── Load file ───────────────────────────────────────────────────────────────
  const loadFile = useCallback(async (file) => {
    if (!file || !file.name.endsWith(".svg")) {
      alert("Please upload an SVG file.");
      return;
    }
    setFileName(file.name);
    setLoading(true);
    try {
      const text   = await file.text();
      const result = parseSVG(text);
      setSvgText(text);
      setParsed(result);
      setPreviewSvg(result.svgText);

      const p = await loadPatch(result?.chartType || "unknown");
      setPatch(p);

      const initControls = {};
      for (const ctrl of (p?.controls || [])) initControls[ctrl.key] = ctrl.default;
      setControls(initControls);

      const initColors = {};
      for (const hex of Object.keys(result?.colorGroups || {})) initColors[hex] = hex;
      setColorMap(initColors);

      setTextEdits({});
      setGlobalFont("");
      setGlobalFontSize(1);
      setGradientEdits({});
    } catch (err) {
      console.error(err);
      alert("Error loading SVG: " + err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Re-apply theme on any change ────────────────────────────────────────────
  useEffect(() => {
    if (!svgText || !parsed) return;

    // Build textEdits array for applyTheme
    const textEditsList = Object.entries(textEdits).map(([id, edit]) => {
      const node = parsed.textNodes.find(n => n.id === id);
      if (!node) return null;
      return { ...node, ...edit };
    }).filter(Boolean);

    // Build gradientStops map for applyTheme
    const gradientStopsMap = {};
    for (const [gradId, colorArr] of Object.entries(gradientEdits)) {
      gradientStopsMap[gradId] = colorArr;
    }

    const theme = {
      colorMap,
      strokeWidth:   controls.lineWidth ?? controls.barStrokeWidth ?? controls.strokeWidth ?? null,
      fontFamily:    globalFont || null,
      fontSizeScale: globalFontSize !== 1 ? globalFontSize : null,
      textEdits:     textEditsList,
      gradientStops: gradientStopsMap,
    };

    setPreviewSvg(applyTheme(svgText, theme));
  }, [svgText, parsed, colorMap, controls, textEdits, globalFont, globalFontSize, gradientEdits]);

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const onDrop = useCallback(e => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  }, [loadFile]);

  const onColorChange    = useCallback((old, nw) => setColorMap(p => ({...p, [old]: nw})), []);
  const onControlChange  = useCallback((k, v) => setControls(p => ({...p, [k]: v})), []);

  const onTextEdit = useCallback((id, node, field, val) => {
    setTextEdits(prev => ({
      ...prev,
      [id]: { ...(prev[id] || {}), fullTag: node.fullTag, offset: node.offset, [field]: val },
    }));
  }, []);

  const onGradientChange = useCallback((gradId, stopIdx, newColor) => {
    setGradientEdits(prev => {
      const grad = parsed.gradientStops.find(g => g.id === gradId);
      const current = prev[gradId] || grad.stops.map(s => s.color);
      const updated = [...current];
      updated[stopIdx] = newColor;
      return { ...prev, [gradId]: updated };
    });
  }, [parsed]);

  // ── Color palette presets ─────────────────────────────────────────────────
  const PRESETS = [
    { label:"Publication", colors:["#2C7BB6","#D7191C","#1A9641","#FDAE61","#756BB1","#636363"] },
    { label:"Pastel",      colors:["#AEC6CF","#FFB347","#B5EAD7","#FF9AA2","#C7CEEA","#FFDAC1"] },
    { label:"Vivid",       colors:["#E63946","#F4A261","#2A9D8F","#264653","#E9C46A","#A8DADC"] },
    { label:"Grayscale",   colors:["#111111","#444444","#777777","#AAAAAA","#CCCCCC","#EEEEEE"] },
    { label:"Nature",      colors:["#386641","#6A994E","#A7C957","#F2E8CF","#BC4749","#BC6C25"] },
  ];
  const applyPreset = useCallback((preset) => {
    const newMap = {};
    Object.keys(colorMap).forEach((k, i) => { newMap[k] = preset.colors[i % preset.colors.length]; });
    setColorMap(newMap);
  }, [colorMap]);

  return (
    <>
      <Head>
        <title>SVG Themer</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Syne:wght@700;800&display=swap" rel="stylesheet" />
      </Head>

      <div style={S.root}>
        <header style={S.header}>
          <div style={S.headerInner}>
            <div style={S.logo}>
              <span style={S.logoMark}>◈</span>
              <span style={S.logoText}>SVG Themer</span>
            </div>
            <div style={S.headerSub}>Upload · Restyle · Export</div>
          </div>
        </header>

        <main style={S.main}>
          {!parsed ? (
            <div style={S.uploadWrapper}>
              <div
                style={{...S.dropzone, ...(dragOver ? S.dropzoneActive : {})}}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input ref={fileInputRef} type="file" accept=".svg"
                  style={{ display:"none" }} onChange={e => loadFile(e.target.files[0])} />
                {loading
                  ? <div style={S.uploadMsg}>⟳ Parsing SVG…</div>
                  : <>
                      <div style={S.uploadIcon}>⬆</div>
                      <div style={S.uploadMsg}>Drop SVG here, or click to browse</div>
                      <div style={S.uploadSub}>matplotlib · ggplot2 · seaborn · plotly · any SVG</div>
                    </>}
              </div>
              <div style={S.badgeRow}>
                {["line","bar","scatter","heatmap","violin","boxplot"].map(t =>
                  <span key={t} style={S.badge}>{t}</span>)}
              </div>
            </div>
          ) : (
            <div style={S.editorLayout}>
              {/* ── SIDEBAR ── */}
              <aside style={S.sidebar}>
                {/* File info + tabs */}
                <div style={S.sideTop}>
                  <div style={S.sectionTitle}>
                    <span style={S.chartBadge}>{patch?.label || parsed.chartType}</span>
                    <button style={S.resetBtn}
                      onClick={() => { setSvgText(null); setParsed(null); setFileName(""); }}>
                      ↩ New file
                    </button>
                  </div>
                  <div style={S.fileName}>{fileName}</div>

                  {/* Tabs */}
                  <div style={S.tabs}>
                    {[["colors","🎨 Colors"],["text","✏️ Text"],["export","↓ Export"]].map(([id, label]) => (
                      <button key={id} style={{...S.tab, ...(activeTab===id ? S.tabActive : {})}}
                        onClick={() => setActiveTab(id)}>{label}</button>
                    ))}
                  </div>
                </div>

                {/* ── COLORS TAB ── */}
                {activeTab === "colors" && (
                  <>
                    <div style={S.sideSection}>
                      <div style={S.sectionLabel}>PALETTE PRESETS</div>
                      <div style={S.presetRow}>
                        {PRESETS.map(p => (
                          <button key={p.label} style={S.presetBtn} onClick={() => applyPreset(p)}>
                            <div style={S.presetSwatches}>
                              {p.colors.slice(0,4).map((c,i) =>
                                <div key={i} style={{...S.presetSwatch, background:c}} />)}
                            </div>
                            <span style={S.presetLabel}>{p.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div style={S.sideSection}>
                      <div style={S.sectionLabel}>COLORS</div>
                      <ColorMapper colorGroups={parsed.colorGroups} colorMap={colorMap} onChange={onColorChange} />
                    </div>
                    {patch?.controls?.length > 0 && (
                      <div style={S.sideSection}>
                        <div style={S.sectionLabel}>STYLE CONTROLS</div>
                        <ControlPanel controls={patch.controls} values={controls} onChange={onControlChange} />
                      </div>
                    )}
                  </>
                )}

                {/* ── TEXT TAB ── */}
                {activeTab === "text" && (
                  <TextEditor
                    textNodes={parsed.textNodes}
                    gradientStops={parsed.gradientStops}
                    textEdits={textEdits}
                    globalFont={globalFont}
                    globalFontSize={globalFontSize}
                    onTextEdit={onTextEdit}
                    onGlobalFont={setGlobalFont}
                    onGlobalFontSize={setGlobalFontSize}
                    onGradientChange={onGradientChange}
                  />
                )}

                {/* ── EXPORT TAB ── */}
                {activeTab === "export" && (
                  <div style={S.sideSection}>
                    <ExportBar svgText={previewSvg} fileName={fileName} />
                  </div>
                )}
              </aside>

              {/* ── PREVIEW ── */}
              <div style={S.previewPane}>
                <div data-preview="true"
                  style={S.previewInner}
                  dangerouslySetInnerHTML={{ __html: previewSvg || "" }}
                />
              </div>
            </div>
          )}
        </main>
      </div>
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const ACCENT  = "#6C63FF";
const BG      = "#0E0E12";
const SURFACE = "#16161D";
const BORDER  = "#2A2A36";
const TEXT    = "#E8E8F0";
const MUTED   = "#888899";
const MONO    = "'DM Mono', monospace";
const DISPLAY = "'Syne', sans-serif";

const S = {
  root:        { minHeight:"100vh", background:BG, color:TEXT, fontFamily:MONO, display:"flex", flexDirection:"column" },
  header:      { borderBottom:`1px solid ${BORDER}`, background:`linear-gradient(135deg,#0E0E12,#16161D)`, padding:"16px 28px" },
  headerInner: { maxWidth:1400, margin:"0 auto", display:"flex", alignItems:"center", gap:20 },
  logo:        { display:"flex", alignItems:"center", gap:10 },
  logoMark:    { fontSize:22, color:ACCENT },
  logoText:    { fontFamily:DISPLAY, fontSize:20, fontWeight:800, letterSpacing:"-0.03em", color:TEXT },
  headerSub:   { fontSize:11, color:MUTED, marginLeft:"auto" },
  main:        { flex:1, padding:"20px 28px", maxWidth:1400, margin:"0 auto", width:"100%" },

  uploadWrapper: { display:"flex", flexDirection:"column", alignItems:"center", paddingTop:80, gap:24 },
  dropzone:    { width:"100%", maxWidth:580, border:`2px dashed ${BORDER}`, borderRadius:18,
                 padding:"64px 36px", display:"flex", flexDirection:"column", alignItems:"center",
                 gap:12, cursor:"pointer", transition:"all 0.2s", background:SURFACE },
  dropzoneActive: { borderColor:ACCENT, background:"#1a1a28", transform:"scale(1.01)" },
  uploadIcon:  { fontSize:32, opacity:0.4 },
  uploadMsg:   { fontSize:15, color:TEXT, textAlign:"center" },
  uploadSub:   { fontSize:11, color:MUTED, textAlign:"center" },
  badgeRow:    { display:"flex", gap:7, flexWrap:"wrap", justifyContent:"center" },
  badge:       { padding:"3px 11px", borderRadius:20, background:"#1e1e2a", border:`1px solid ${BORDER}`, fontSize:11, color:MUTED },

  editorLayout: { display:"grid", gridTemplateColumns:"300px 1fr", gap:20, alignItems:"start", height:"calc(100vh - 110px)" },
  sidebar:      { background:SURFACE, borderRadius:14, border:`1px solid ${BORDER}`, overflowY:"auto", height:"100%", display:"flex", flexDirection:"column" },
  sideTop:      { padding:"14px 16px", borderBottom:`1px solid ${BORDER}` },
  sideSection:  { padding:"14px 16px", borderBottom:`1px solid ${BORDER}` },
  sectionTitle: { display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:5 },
  sectionLabel: { fontSize:10, fontWeight:500, letterSpacing:"0.12em", color:MUTED, marginBottom:8 },
  chartBadge:   { fontSize:11, padding:"2px 9px", background:`${ACCENT}22`, color:ACCENT, borderRadius:20, border:`1px solid ${ACCENT}44`, fontFamily:DISPLAY, fontWeight:700 },
  resetBtn:     { fontSize:11, background:"none", border:`1px solid ${BORDER}`, color:MUTED, borderRadius:7, padding:"2px 9px", cursor:"pointer" },
  fileName:     { fontSize:10, color:MUTED, wordBreak:"break-all", marginBottom:10 },

  tabs:        { display:"flex", gap:4, marginTop:8 },
  tab:         { flex:1, padding:"6px 0", background:"none", border:`1px solid ${BORDER}`, borderRadius:8, color:MUTED, fontSize:11, cursor:"pointer", fontFamily:MONO, transition:"all 0.15s" },
  tabActive:   { background:`${ACCENT}22`, borderColor:`${ACCENT}66`, color:ACCENT },

  presetRow:     { display:"flex", flexDirection:"column", gap:5 },
  presetBtn:     { display:"flex", alignItems:"center", gap:9, background:"none", border:`1px solid ${BORDER}`, borderRadius:7, padding:"5px 9px", cursor:"pointer", color:TEXT, textAlign:"left" },
  presetSwatches:{ display:"flex", gap:3 },
  presetSwatch:  { width:13, height:13, borderRadius:3 },
  presetLabel:   { fontSize:11, color:MUTED, fontFamily:MONO },

  previewPane:  { background:SURFACE, borderRadius:14, border:`1px solid ${BORDER}`, height:"calc(100vh - 110px)", display:"flex", alignItems:"center", justifyContent:"center", overflow:"auto", padding:20 },
  previewInner: { width:"100%", height:"100%" },
};
