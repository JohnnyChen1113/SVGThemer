// lib/themeStorage.js
// localStorage CRUD for saved themes + JSON import/export.

const STORAGE_KEY = "svgthemer_saved_themes";

export function getSavedThemes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function saveTheme(name, data) {
  const themes = getSavedThemes();
  const id = `theme_${Date.now()}`;
  themes.push({ id, name, data, createdAt: new Date().toISOString() });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(themes));
  return id;
}

export function deleteTheme(id) {
  const themes = getSavedThemes().filter(t => t.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(themes));
}

export function exportThemeJSON(theme) {
  const blob = new Blob([JSON.stringify(theme.data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${theme.name.replace(/\s+/g, "_")}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importThemeJSON(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        resolve(data);
      } catch (e) { reject(new Error("Invalid JSON file")); }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}
