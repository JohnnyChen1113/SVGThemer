// pages/index.js
import { useState, useCallback, useEffect, useRef } from "react";
import Head from "next/head";
import { parseSVG, applyTheme } from "../lib/svgParser";
import { loadPatch } from "../lib/patches";
import useUndoRedo from "../lib/useUndoRedo";
import ControlPanel from "../components/ControlPanel";
import ColorMapper  from "../components/ColorMapper";
import ExportBar    from "../components/ExportBar";
import TextEditor   from "../components/TextEditor";
import PreviewOverlay from "../components/PreviewOverlay";
import ThemeManager from "../components/ThemeManager";
import { PRESET_CATEGORIES } from "../lib/colorPresets";

const INITIAL_EDITABLE = {
  colorMap: {},
  controls: {},
  textEdits: {},
  globalFont: "",
  globalFontSize: 1,
  gradientEdits: {},
  canvasPadding: { top: 0, bottom: 0, left: 0, right: 0 },
  canvasPaddingColor: "#ffffff",
};

export default function Home() {
  const [svgText,      setSvgText]      = useState(null);
  const [parsed,       setParsed]       = useState(null);
  const [patch,        setPatch]        = useState(null);
  const [previewSvg,   setPreviewSvg]   = useState(null);
  const [loading,      setLoading]      = useState(false);
  const [fileName,     setFileName]     = useState("");
  const [dragOver,     setDragOver]     = useState(false);
  const [activeTab,    setActiveTab]    = useState("colors"); // colors | text | export | themes
  const [selectedTextId, setSelectedTextId] = useState(null);
  const [zoomLevel,    setZoomLevel]    = useState(1);
  const [showOriginal, setShowOriginal] = useState(false);
  const fileInputRef = useRef();
  const previewRef = useRef();

  // ── Undo/redo managed editable state ──────────────────────────────────────
  const {
    state: editable,
    setState: setEditable,
    undo, redo, canUndo, canRedo,
    resetHistory,
  } = useUndoRedo(INITIAL_EDITABLE);

  const { colorMap, controls, textEdits, globalFont, globalFontSize, gradientEdits, canvasPadding, canvasPaddingColor } = editable;

  // ── Keyboard shortcuts (Cmd+Z / Cmd+Shift+Z) ─────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) { redo(); } else { undo(); }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo]);

  // ── Preview zoom (Ctrl/Cmd + scroll) ────────────────────────────────────────
  useEffect(() => {
    const container = previewRef.current;
    if (!container) return;
    const handler = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoomLevel(prev => {
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        return Math.min(4, Math.max(0.25, +(prev + delta).toFixed(2)));
      });
    };
    container.addEventListener('wheel', handler, { passive: false });
    return () => container.removeEventListener('wheel', handler);
  }, [parsed]);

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

      const initColors = {};
      for (const hex of Object.keys(result?.colorGroups || {})) initColors[hex] = hex;

      resetHistory({
        colorMap: initColors,
        controls: initControls,
        textEdits: {},
        globalFont: "",
        globalFontSize: 1,
        gradientEdits: {},
        canvasPadding: { top: 0, bottom: 0, left: 0, right: 0 },
        canvasPaddingColor: "#ffffff",
      });
    } catch (err) {
      console.error(err);
      alert("Error loading SVG: " + err.message);
    } finally {
      setLoading(false);
    }
  }, [resetHistory]);

  // ── Re-apply theme on any change ────────────────────────────────────────────
  useEffect(() => {
    if (!svgText || !parsed) return;

    // Build textEdits array for applyTheme (id-based, no fullTag/offset)
    const textEditsList = Object.entries(textEdits).map(([id, edit]) => {
      return { id, ...edit };
    });

    // Build gradientStops map for applyTheme
    const gradientStopsMap = {};
    for (const [gradId, colorArr] of Object.entries(gradientEdits)) {
      gradientStopsMap[gradId] = colorArr;
    }

    const theme = {
      colorMap,
      fontFamily:    globalFont || null,
      fontSizeScale: globalFontSize !== 1 ? globalFontSize : null,
      textEdits:     textEditsList,
      gradientStops: gradientStopsMap,
      canvasPadding: canvasPadding || { top: 0, bottom: 0, left: 0, right: 0 },
      canvasPaddingColor: canvasPaddingColor || "#ffffff",
      controls,
      controlDefs: patch?.controls,
    };

    setPreviewSvg(applyTheme(svgText, theme));
  }, [svgText, parsed, colorMap, controls, textEdits, globalFont, globalFontSize, gradientEdits, canvasPadding, canvasPaddingColor, patch]);

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const onDrop = useCallback(e => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  }, [loadFile]);

  const onColorChange = useCallback((old, nw) =>
    setEditable(prev => ({ ...prev, colorMap: { ...prev.colorMap, [old]: nw } })), [setEditable]);

  const onControlChange = useCallback((k, v) =>
    setEditable(prev => ({ ...prev, controls: { ...prev.controls, [k]: v } })), [setEditable]);

  const onTextEdit = useCallback((id, field, val) => {
    setEditable(prev => ({
      ...prev,
      textEdits: {
        ...prev.textEdits,
        [id]: { ...(prev.textEdits[id] || {}), [field]: val },
      },
    }));
  }, [setEditable]);

  const onBatchTextEdit = useCallback((nodeIds, field, value) => {
    setEditable(prev => {
      const nextEdits = { ...prev.textEdits };
      for (const id of nodeIds) {
        nextEdits[id] = {
          ...(nextEdits[id] || {}),
          [field]: value,
        };
      }
      return { ...prev, textEdits: nextEdits };
    });
  }, [setEditable]);

  const onGradientChange = useCallback((gradId, stopIdx, newColor) => {
    setEditable(prev => {
      const grad = parsed.gradientStops.find(g => g.id === gradId);
      const current = prev.gradientEdits[gradId] || grad.stops.map(s => s.color);
      const updated = [...current];
      updated[stopIdx] = newColor;
      return { ...prev, gradientEdits: { ...prev.gradientEdits, [gradId]: updated } };
    });
  }, [parsed, setEditable]);

  const onGlobalFont = useCallback((v) =>
    setEditable(prev => ({ ...prev, globalFont: v })), [setEditable]);

  const onGlobalFontSize = useCallback((v) =>
    setEditable(prev => ({ ...prev, globalFontSize: v })), [setEditable]);

  const onTextEditMulti = useCallback((id, edits) => {
    setEditable(prev => ({
      ...prev,
      textEdits: {
        ...prev.textEdits,
        [id]: { ...(prev.textEdits[id] || {}), ...edits },
      },
    }));
  }, [setEditable]);

  const onCanvasPadding = useCallback((v) =>
    setEditable(prev => ({ ...prev, canvasPadding: v })), [setEditable]);

  const onCanvasPaddingColor = useCallback((v) =>
    setEditable(prev => ({ ...prev, canvasPaddingColor: v })), [setEditable]);

  const onLoadTheme = useCallback((data) => {
    setEditable(prev => ({
      ...prev,
      colorMap: data.colorMap || prev.colorMap,
      controls: data.controls || prev.controls,
      textEdits: data.textEdits || prev.textEdits,
      globalFont: data.globalFont ?? prev.globalFont,
      globalFontSize: data.globalFontSize ?? prev.globalFontSize,
      gradientEdits: data.gradientEdits || prev.gradientEdits,
      canvasPadding: data.canvasPadding ?? prev.canvasPadding,
      canvasPaddingColor: data.canvasPaddingColor ?? prev.canvasPaddingColor,
    }));
  }, [setEditable]);

  // ── Color palette presets ─────────────────────────────────────────────────
  // ── Preview click-to-select text ────────────────────────────────────────────
  const handlePreviewClick = useCallback((e) => {
    if (!parsed?.textNodes?.length) return;
    // Walk up from click target to find a <text> element
    let el = e.target;
    while (el && el.tagName !== 'text' && el.tagName !== 'TEXT') {
      if (el === e.currentTarget) { setSelectedTextId(null); return; }
      el = el.parentElement;
    }
    if (!el || (el.tagName !== 'text' && el.tagName !== 'TEXT')) { setSelectedTextId(null); return; }

    // Get the text content from the clicked element
    const clickedText = el.textContent.trim();
    if (!clickedText) return;

    // Find matching text node — try exact match first, then substring
    let match = parsed.textNodes.find(n => n.content === clickedText);
    if (!match) {
      match = parsed.textNodes.find(n =>
        clickedText.includes(n.content) || n.content.includes(clickedText)
      );
    }
    if (match) {
      setSelectedTextId(match.id);
      setActiveTab("text");
    }
  }, [parsed]);

  // Add hover cursor style for text elements in preview
  useEffect(() => {
    const container = previewRef.current;
    if (!container || !parsed?.textNodes?.length) return;
    const svgEl = container.querySelector('svg');
    if (!svgEl) return;
    const textEls = svgEl.querySelectorAll('text');
    textEls.forEach(el => { el.style.cursor = 'pointer'; });
    return () => { textEls.forEach(el => { el.style.cursor = ''; }); };
  }, [previewSvg, parsed]);

  const [expandedPresetCat, setExpandedPresetCat] = useState("Journals");
  const NEUTRAL = new Set(['#ffffff', '#000000']);
  const applyPreset = useCallback((preset) => {
    setEditable(prev => {
      const newMap = {};
      let ci = 0;
      Object.keys(prev.colorMap).forEach(k => {
        if (NEUTRAL.has(k)) { newMap[k] = k; }              // keep neutral as-is
        else { newMap[k] = preset.colors[ci++ % preset.colors.length]; }
      });
      return { ...prev, colorMap: newMap };
    });
  }, [setEditable]);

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

            {/* Undo / Redo buttons */}
            {parsed && (
              <div style={{ display:"flex", gap:4, marginLeft:16 }}>
                <button onClick={undo} disabled={!canUndo} title="撤销 (Cmd+Z)"
                  style={{ ...S.undoBtn, opacity: canUndo ? 1 : 0.3 }}>↶</button>
                <button onClick={redo} disabled={!canRedo} title="重做 (Cmd+Shift+Z)"
                  style={{ ...S.undoBtn, opacity: canRedo ? 1 : 0.3 }}>↷</button>
              </div>
            )}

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
                    {[["colors","🎨 Colors"],["text","✏️ Text"],["themes","💾 Themes"],["export","↓ Export"]].map(([id, label]) => (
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
                      {PRESET_CATEGORIES.map(cat => (
                        <div key={cat.label} style={{ marginBottom:2 }}>
                          <div
                            style={{
                              display:"flex", justifyContent:"space-between", alignItems:"center",
                              padding:"5px 0", cursor:"pointer", userSelect:"none",
                            }}
                            onClick={() => setExpandedPresetCat(expandedPresetCat === cat.label ? null : cat.label)}
                          >
                            <span style={{ fontSize:10, color: expandedPresetCat === cat.label ? TEXT : MUTED, fontWeight:500 }}>
                              {cat.label}
                            </span>
                            <span style={{ fontSize:9, color:MUTED }}>
                              {cat.palettes.length}  {expandedPresetCat === cat.label ? "▲" : "▼"}
                            </span>
                          </div>
                          {expandedPresetCat === cat.label && (
                            <div style={S.presetRow}>
                              {cat.palettes.map(p => (
                                <button key={p.label} style={S.presetBtn} onClick={() => applyPreset(p)}>
                                  <div style={S.presetSwatches}>
                                    {p.colors.slice(0,6).map((c,i) =>
                                      <div key={i} style={{...S.presetSwatch, background:c}} />)}
                                  </div>
                                  <span style={S.presetLabel}>{p.label}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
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
                    selectedTextId={selectedTextId}
                    canvasPadding={canvasPadding}
                    canvasPaddingColor={canvasPaddingColor}
                    onTextEdit={onTextEdit}
                    onBatchTextEdit={onBatchTextEdit}
                    onGlobalFont={onGlobalFont}
                    onGlobalFontSize={onGlobalFontSize}
                    onGradientChange={onGradientChange}
                    onSelectText={setSelectedTextId}
                    onCanvasPadding={onCanvasPadding}
                    onCanvasPaddingColor={onCanvasPaddingColor}
                  />
                )}

                {/* ── THEMES TAB ── */}
                {activeTab === "themes" && (
                  <ThemeManager
                    editable={editable}
                    currentColors={colorMap}
                    onLoadTheme={onLoadTheme}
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
              <div style={S.previewPane} ref={previewRef}>
                <div style={{ position:"relative", width:"100%", height:"100%" }}>
                  {/* Compare button */}
                  <button
                    onMouseDown={() => setShowOriginal(true)}
                    onMouseUp={() => setShowOriginal(false)}
                    onMouseLeave={() => setShowOriginal(false)}
                    style={S.compareBtn}
                  >
                    {showOriginal ? "原图" : "对比"}
                  </button>

                  {/* Zoom indicator */}
                  <div style={S.zoomIndicator}>
                    <span>{Math.round(zoomLevel * 100)}%</span>
                    {zoomLevel !== 1 && (
                      <button onClick={() => setZoomLevel(1)} style={S.zoomFitBtn}>Fit</button>
                    )}
                  </div>

                  <div data-preview="true"
                    style={{ ...S.previewInner, transform: `scale(${zoomLevel})`, transformOrigin: "center" }}
                    onClick={handlePreviewClick}
                    dangerouslySetInnerHTML={{ __html: showOriginal ? (parsed.svgText || "") : (previewSvg || "") }}
                  />
                  {selectedTextId && parsed?.textNodes?.length > 0 && !showOriginal && (
                    <PreviewOverlay
                      previewRef={previewRef}
                      textNodes={parsed.textNodes}
                      textEdits={textEdits}
                      selectedTextId={selectedTextId}
                      onTextEditMulti={onTextEditMulti}
                      previewSvg={previewSvg}
                    />
                  )}
                </div>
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

  undoBtn:     { fontSize:16, background:"none", border:`1px solid ${BORDER}`, color:TEXT,
                 borderRadius:6, padding:"2px 8px", cursor:"pointer", fontFamily:MONO, lineHeight:1 },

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
  tab:         { flex:1, padding:"6px 0", background:"none", border:`1px solid ${BORDER}`, borderRadius:8, color:MUTED, fontSize:10, cursor:"pointer", fontFamily:MONO, transition:"all 0.15s" },
  tabActive:   { background:`${ACCENT}22`, borderColor:`${ACCENT}66`, color:ACCENT },

  presetRow:     { display:"flex", flexDirection:"column", gap:5 },
  presetBtn:     { display:"flex", alignItems:"center", gap:9, background:"none", border:`1px solid ${BORDER}`, borderRadius:7, padding:"5px 9px", cursor:"pointer", color:TEXT, textAlign:"left" },
  presetSwatches:{ display:"flex", gap:3 },
  presetSwatch:  { width:13, height:13, borderRadius:3 },
  presetLabel:   { fontSize:11, color:MUTED, fontFamily:MONO },

  previewPane:  { background:SURFACE, borderRadius:14, border:`1px solid ${BORDER}`, height:"calc(100vh - 110px)", display:"flex", alignItems:"center", justifyContent:"center", overflow:"auto", padding:20, position:"relative" },
  previewInner: { width:"100%", height:"100%", transition:"transform 0.15s ease" },

  compareBtn: {
    position:"absolute", top:10, left:10, zIndex:10,
    fontSize:10, padding:"4px 10px", borderRadius:6, cursor:"pointer",
    fontFamily:MONO, border:`1px solid ${BORDER}`, background:`${SURFACE}cc`,
    color:MUTED, userSelect:"none",
  },
  zoomIndicator: {
    position:"absolute", bottom:10, right:10, zIndex:10,
    display:"flex", alignItems:"center", gap:6,
    fontSize:10, color:MUTED, fontFamily:MONO,
    background:`${SURFACE}cc`, padding:"4px 10px", borderRadius:6,
    border:`1px solid ${BORDER}`,
  },
  zoomFitBtn: {
    fontSize:9, padding:"2px 6px", borderRadius:4, cursor:"pointer",
    fontFamily:MONO, border:`1px solid ${BORDER}`, background:"none",
    color:ACCENT,
  },
};
