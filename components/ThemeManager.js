// components/ThemeManager.js
// Save / load / import / export theme configurations.

import { useState, useCallback, useRef, useEffect } from "react";
import {
  getSavedThemes, saveTheme, deleteTheme,
  exportThemeJSON, importThemeJSON,
} from "../lib/themeStorage";

const MONO   = "'DM Mono', monospace";
const ACCENT = "#6C63FF";
const BORDER = "#2A2A36";
const TEXT   = "#E8E8F0";
const MUTED  = "#888899";
const SURF2  = "#1e1e28";
const GREEN  = "#1A9641";
const RED    = "#D7191C";

export default function ThemeManager({ editable, currentColors, onLoadTheme }) {
  const [themes, setThemes] = useState([]);
  const [saveName, setSaveName] = useState("");
  const [message, setMessage] = useState(null);
  const importRef = useRef();

  useEffect(() => {
    setThemes(getSavedThemes());
  }, []);

  const showMsg = useCallback((text, ok) => {
    setMessage({ text, ok });
    setTimeout(() => setMessage(null), 3000);
  }, []);

  const handleSave = useCallback(() => {
    const name = saveName.trim();
    if (!name) return;
    saveTheme(name, editable);
    setThemes(getSavedThemes());
    setSaveName("");
    showMsg("已保存", true);
  }, [saveName, editable, showMsg]);

  const handleDelete = useCallback((id) => {
    deleteTheme(id);
    setThemes(getSavedThemes());
    showMsg("已删除", true);
  }, [showMsg]);

  const handleLoad = useCallback((theme) => {
    const data = theme.data;
    // Smart color matching: only map colors that exist in the current SVG
    const availableColors = new Set(Object.keys(currentColors || {}));
    const newColorMap = {};
    let matched = 0, skipped = 0;
    for (const [from, to] of Object.entries(data.colorMap || {})) {
      if (availableColors.has(from)) {
        newColorMap[from] = to;
        matched++;
      } else {
        skipped++;
      }
    }
    // Keep existing colors that weren't in the saved theme
    for (const hex of availableColors) {
      if (!(hex in newColorMap)) newColorMap[hex] = hex;
    }

    onLoadTheme({
      ...data,
      colorMap: newColorMap,
    });
    showMsg(`已加载 (${matched} 色匹配${skipped ? `, ${skipped} 跳过` : ""})`, true);
  }, [currentColors, onLoadTheme, showMsg]);

  const handleExport = useCallback((theme) => {
    exportThemeJSON(theme);
  }, []);

  const handleImport = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await importThemeJSON(file);
      const name = file.name.replace(/\.json$/i, "").replace(/_/g, " ");
      saveTheme(name, data);
      setThemes(getSavedThemes());
      showMsg("已导入", true);
    } catch (err) {
      showMsg("导入失败: " + err.message, false);
    }
    e.target.value = "";
  }, [showMsg]);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:0 }}>
      {/* Save current theme */}
      <div style={S.section}>
        <div style={S.sectionLabel}>保存当前主题</div>
        <div style={{ display:"flex", gap:6 }}>
          <input
            value={saveName}
            onChange={e => setSaveName(e.target.value)}
            placeholder="主题名称…"
            onKeyDown={e => e.key === "Enter" && handleSave()}
            style={{ ...S.textInput, flex:1 }}
          />
          <button onClick={handleSave} disabled={!saveName.trim()}
            style={{
              ...S.btn,
              background: saveName.trim() ? ACCENT : "#333",
              color: saveName.trim() ? "#fff" : MUTED,
            }}>
            保存
          </button>
        </div>
      </div>

      {/* Message */}
      {message && (
        <div style={{
          padding:"8px 16px", fontSize:11, fontFamily:MONO,
          color: message.ok ? GREEN : RED,
          background: message.ok ? "#1a2a1a" : "#2a1a1a",
        }}>
          {message.text}
        </div>
      )}

      {/* Import */}
      <div style={S.section}>
        <button onClick={() => importRef.current?.click()}
          style={{ ...S.btn, width:"100%", background:"none", border:`1px solid ${BORDER}`, color:MUTED }}>
          导入 JSON
        </button>
        <input ref={importRef} type="file" accept=".json"
          style={{ display:"none" }} onChange={handleImport} />
      </div>

      {/* Saved themes list */}
      {themes.length > 0 && (
        <div style={S.section}>
          <div style={S.sectionLabel}>已保存的主题</div>
          <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
            {themes.map(theme => (
              <div key={theme.id} style={{
                padding:"8px 10px", background:"#1a1a22", borderRadius:8,
                border:`1px solid ${BORDER}`,
              }}>
                <div style={{ fontSize:11, color:TEXT, marginBottom:6 }}>
                  {theme.name}
                </div>
                <div style={{ fontSize:9, color:MUTED, marginBottom:6, fontFamily:MONO }}>
                  {new Date(theme.createdAt).toLocaleDateString()}
                </div>
                <div style={{ display:"flex", gap:4 }}>
                  <button onClick={() => handleLoad(theme)}
                    style={{ ...S.smallBtn, background:`${ACCENT}22`, color:ACCENT, border:`1px solid ${ACCENT}44` }}>
                    加载
                  </button>
                  <button onClick={() => handleExport(theme)}
                    style={{ ...S.smallBtn, background:"none", color:MUTED, border:`1px solid ${BORDER}` }}>
                    导出
                  </button>
                  <button onClick={() => handleDelete(theme.id)}
                    style={{ ...S.smallBtn, background:"none", color:"#664444", border:`1px solid #332222`, marginLeft:"auto" }}>
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {themes.length === 0 && (
        <div style={{ ...S.section, textAlign:"center" }}>
          <div style={{ fontSize:11, color:MUTED }}>
            暂无保存的主题
          </div>
        </div>
      )}
    </div>
  );
}

const S = {
  section: {
    padding:"14px 16px",
    borderBottom:`1px solid ${BORDER}`,
  },
  sectionLabel: {
    fontSize:10, fontWeight:500, letterSpacing:"0.12em",
    color:MUTED, marginBottom:10, fontFamily:MONO,
  },
  textInput: {
    padding:"5px 8px",
    background:SURF2, border:`1px solid ${BORDER}`,
    borderRadius:6, color:TEXT,
    fontFamily:MONO, fontSize:11,
    boxSizing:"border-box",
  },
  btn: {
    padding:"5px 14px", borderRadius:6, border:"none",
    fontFamily:MONO, fontSize:11, cursor:"pointer",
  },
  smallBtn: {
    padding:"3px 8px", borderRadius:5,
    fontFamily:MONO, fontSize:9, cursor:"pointer",
  },
};
