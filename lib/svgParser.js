// lib/svgParser.js — Hybrid: regex for colors + DOMParser for text/font.

export function normalizeColor(c) {
  if (!c) return null;
  const t = c.trim();
  if (!t || t === 'none' || t === 'transparent' || t === 'currentColor') return null;
  // Expand 3-char hex (#abc → #aabbcc) and 4-char hex (#abcd → #aabbccdd)
  if (/^#[0-9a-fA-F]{3}$/.test(t))
    return `#${t[1]}${t[1]}${t[2]}${t[2]}${t[3]}${t[3]}`.toLowerCase();
  if (/^#[0-9a-fA-F]{4}$/.test(t))
    return `#${t[1]}${t[1]}${t[2]}${t[2]}${t[3]}${t[3]}${t[4]}${t[4]}`.toLowerCase();
  if (/^#[0-9a-fA-F]{6,8}$/.test(t)) return t.toLowerCase();
  const named = { black:'#000000', white:'#ffffff', red:'#ff0000', green:'#008000',
    blue:'#0000ff', gray:'#808080', grey:'#808080', silver:'#c0c0c0' };
  if (named[t.toLowerCase()]) return named[t.toLowerCase()];
  const rgb = t.match(/^rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)$/i);
  if (rgb) return '#' + [rgb[1],rgb[2],rgb[3]]
    .map(n => parseInt(n).toString(16).padStart(2,'0')).join('');
  return null;
}

function extractStyleProp(styleStr, prop) {
  const m = styleStr.match(new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)', 'i'));
  return m ? m[1].trim() : null;
}

function cleanSVG(svgText) {
  return svgText
    .replace(/<\?xml[^?]*\?>/gi, '')
    .replace(/<!DOCTYPE[^>[]*(?:\[[^\]]*\])?>/gi, '')
    .trim();
}

// ── Element role classification ──────────────────────────────────────────────

const ROLE_ENUM = [
  'data-line','data-bar','data-point','axis','tick','grid','spine',
  'legend','title','background','other'
];

/** Scan <g> open/close tags to build nesting context. */
export function buildGroupContext(svgText) {
  // Collect all <g ...> opens (with optional id) and </g> closes with their offsets
  const events = [];
  const openRe = /<g(\s[^>]*)?\s*>/gi;
  const closeRe = /<\/g\s*>/gi;
  let m;
  while ((m = openRe.exec(svgText)) !== null) {
    const attrs = m[1] || '';
    const idM = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i);
    events.push({ type: 'open', id: idM ? idM[1] : '', offset: m.index });
  }
  while ((m = closeRe.exec(svgText)) !== null) {
    events.push({ type: 'close', offset: m.index });
  }
  events.sort((a, b) => a.offset - b.offset);
  return events;
}

/** Find all enclosing <g> ids for an element at a given offset. */
function findGroupId(events, offset) {
  const stack = [];
  for (const ev of events) {
    if (ev.offset >= offset) break;
    if (ev.type === 'open') {
      stack.push(ev.id);
    } else {
      stack.pop();
    }
  }
  return stack.filter(Boolean).join(' ');
}

/** Classify an element by its id, class, tag, and enclosing group id. */
export function classifyElement(tag, elId, elClass, groupId) {
  const all = `${elId} ${elClass} ${groupId}`.toLowerCase();

  // title
  if (/title/i.test(all) && !/subtitle/i.test(all)) return 'title';

  // legend
  if (/legend/i.test(all)) return 'legend';

  // ticks
  if (/[xy]?tick|xtick|ytick|tick_/i.test(all)) return 'tick';

  // grid
  if (/grid/i.test(all)) return 'grid';

  // spine / axis frame
  if (/spine/i.test(all)) return 'spine';

  // axis labels
  if (/label|xlabel|ylabel/i.test(all)) return 'axis';

  // data elements by matplotlib id patterns
  if (/line2d|pathcollection|linecollection/i.test(all)) return 'data-line';
  if (/patch_?\d|barpatch/i.test(all)) return 'data-bar';
  if (/pathcollection|scatter/i.test(all)) return 'data-point';

  // data elements by tag heuristic
  if (tag === 'circle' || tag === 'ellipse') return 'data-point';
  if (tag === 'rect' && !/axes|figure/i.test(all)) return 'data-bar';
  if ((tag === 'path' || tag === 'polyline') && !/axes|figure|spine|grid/i.test(all)) return 'data-line';

  // background / figure
  if (/figure|axes_\d|patch_0/i.test(all) && tag === 'rect') return 'background';

  return 'other';
}

// ── Parse SVG ─────────────────────────────────────────────────────────────────

export function parseSVG(svgText) {
  const cleaned = cleanSVG(svgText);
  const groups = buildGroupContext(cleaned);

  // ── 1. Colors (from all shape elements) ──────────────────────────────────
  const tagRe = /<(path|rect|circle|ellipse|line|polyline|polygon|text|tspan|g)(\s[^>]*)?\/?>/gi;
  const colorGroups = {};
  const elements = [];
  let counter = 0;
  let match;

  while ((match = tagRe.exec(cleaned)) !== null) {
    const tag   = match[1].toLowerCase();
    const attrs = match[2] || '';
    const styleM   = attrs.match(/style\s*=\s*(["'])([\s\S]*?)\1/i);
    const styleStr = styleM ? styleM[2] : '';
    const fillAttr   = attrs.match(/\bfill\s*=\s*["']([^"']*)["']/i);
    const strokeAttr = attrs.match(/\bstroke\s*=\s*["']([^"']*)["']/i);
    const fill   = normalizeColor(extractStyleProp(styleStr,'fill')   || fillAttr?.[1]);
    const stroke = normalizeColor(extractStyleProp(styleStr,'stroke') || strokeAttr?.[1]);

    // Extract element id and class for role classification
    const elIdM    = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i);
    const elClassM = attrs.match(/\bclass\s*=\s*["']([^"']+)["']/i);
    const elId     = elIdM ? elIdM[1] : '';
    const elClass  = elClassM ? elClassM[1] : '';
    const groupId  = findGroupId(groups, match.index);
    const role     = classifyElement(tag, elId, elClass, groupId);

    const id = `el_${counter++}`;
    elements.push({ id, tag, fill, stroke, role });
    for (const c of [fill, stroke]) {
      if (!c) continue;
      if (!colorGroups[c]) colorGroups[c] = [];
      colorGroups[c].push({ id, role });
    }
  }

  // ── 2. Text nodes (requires svg.fonttype='none') ──────────────────────────
  const textNodes = parseTextNodes(cleaned);

  // ── 3. Colorbar / gradient stops ─────────────────────────────────────────
  const gradientStops = parseGradientStops(cleaned);

  // ── 4. Chart type ─────────────────────────────────────────────────────────
  const tags = elements.map(e => e.tag);
  let chartType = 'unknown';
  if (elements.filter(e => e.tag === 'rect').length > 10) chartType = 'heatmap';
  else if (tags.filter(t => t === 'rect').length > 3) chartType = 'bar';
  else if (tags.includes('circle') || tags.includes('ellipse')) chartType = 'scatter';
  else if (tags.includes('path') || tags.includes('polyline')) chartType = 'line';

  return { chartType, elements, colorGroups, textNodes, gradientStops, svgText: cleaned };
}

// ── Text node parser (DOMParser-based) ───────────────────────────────────────

export function parseTextNodes(svgText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const nodes = [];

  doc.querySelectorAll('text').forEach((el, idx) => {
    const content = el.textContent.trim();
    if (!content) return;

    const style = el.getAttribute('style') || '';
    const fontSize = parseFontSizeFromEl(style, el);
    const fontFamily = parseFontFamilyFromEl(style, el);

    // Walk up DOM tree to collect ancestor <g> ids for role classification
    const groupIds = [];
    let p = el.parentElement;
    while (p && p.tagName?.toLowerCase() !== 'svg') {
      if (p.id) groupIds.push(p.id);
      p = p.parentElement;
    }
    const ctx = [el.id, el.className?.baseVal, ...groupIds].join(' ').toLowerCase();

    let role = 'other';
    if (/title/i.test(ctx))                            role = 'title';
    else if (/legend/i.test(ctx))                      role = 'legend';
    else if (/[xy]?tick|xtick|ytick|tick_/i.test(ctx)) role = 'tick';
    else if (/label|xlabel|ylabel/i.test(ctx))         role = 'axislabel';

    const x = parseFloat(el.getAttribute('x')) || 0;
    const y = parseFloat(el.getAttribute('y')) || 0;
    const origTransform = el.getAttribute('transform') || '';

    nodes.push({ id: `text_${idx}`, content, fontSize, fontFamily, role, x, y, origTransform });
  });

  return nodes;
}

// ── DOM-based font helpers ───────────────────────────────────────────────────

function parseFontSizeFromEl(styleStr, el) {
  const fontShort = styleStr.match(
    /\bfont:\s*(?:(?:italic|oblique|normal|bold|bolder|lighter|\d{3}|small-caps)\s+)*([\d.]+)px/i
  );
  if (fontShort) return parseFloat(fontShort[1]);
  const fsStyle = extractStyleProp(styleStr, 'font-size');
  if (fsStyle) return parseFloat(fsStyle);
  const fsAttr = el.getAttribute('font-size');
  if (fsAttr) return parseFloat(fsAttr);
  return 12;
}

function parseFontFamilyFromEl(styleStr, el) {
  const fontShort = styleStr.match(
    /\bfont:\s*(?:(?:italic|oblique|normal|bold|bolder|lighter|\d{3}|small-caps)\s+)*[\d.]+px(?:\s*\/\s*[\d.]+[a-z%]*)?(?:\s+(?:['"]([^'"]+)['"]|([^;'"]+)))/i
  );
  if (fontShort) {
    const fam = (fontShort[1] || fontShort[2] || '').trim();
    if (fam) return fam;
  }
  const ffStyle = extractStyleProp(styleStr, 'font-family');
  if (ffStyle) return ffStyle.replace(/['"]/g, '').trim();
  const ffAttr = el.getAttribute('font-family');
  if (ffAttr) return ffAttr;
  return '';
}

function setFontFamily(el, family) {
  const style = el.getAttribute('style') || '';
  if (/\bfont:\s/.test(style)) {
    const updated = style.replace(
      /(\bfont:\s*(?:(?:italic|oblique|normal|bold|bolder|lighter|\d{3}|small-caps)\s+)*[\d.]+px(?:\s*\/\s*[\d.]+[a-z%]*)?)(?:\s+[^;]*)?(;|$)/gi,
      (_, prefix, end) => `${prefix} '${family}'${end}`
    );
    el.setAttribute('style', updated);
  } else if (/font-family/i.test(style)) {
    el.setAttribute('style', style.replace(/font-family\s*:\s*[^;]+/gi, `font-family: '${family}'`));
  } else if (style) {
    el.setAttribute('style', style + `; font-family: '${family}'`);
  } else {
    el.setAttribute('style', `font-family: '${family}'`);
  }
  if (el.hasAttribute('font-family')) {
    el.setAttribute('font-family', family);
  }
}

function setFontSize(el, size) {
  const style = el.getAttribute('style') || '';
  if (/\bfont:\s/.test(style)) {
    const updated = style.replace(
      /(\bfont:\s*(?:(?:italic|oblique|normal|bold|bolder|lighter|\d{3}|small-caps)\s+)*)[\d.]+px/gi,
      `$1${size}px`
    );
    el.setAttribute('style', updated);
  } else if (/font-size/i.test(style)) {
    el.setAttribute('style', style.replace(/font-size\s*:\s*[\d.]+[a-z%]*/gi, `font-size: ${size}px`));
  } else if (style) {
    el.setAttribute('style', style + `; font-size: ${size}px`);
  } else {
    el.setAttribute('style', `font-size: ${size}px`);
  }
  if (el.hasAttribute('font-size')) {
    el.setAttribute('font-size', String(size));
  }
}

function scaleFontSize(el, scale) {
  const style = el.getAttribute('style') || '';
  const currentSize = parseFontSizeFromEl(style, el);
  setFontSize(el, (currentSize * scale).toFixed(2));
}

// ── Gradient stop parser ──────────────────────────────────────────────────────

export function parseGradientStops(svgText) {
  const gradients = [];
  const gradRe = /<(linearGradient|radialGradient)([^>]*)>([\s\S]*?)<\/\1>/gi;
  let gm;
  while ((gm = gradRe.exec(svgText)) !== null) {
    const gAttrs = gm[2];
    const gInner = gm[3];
    const gId    = gAttrs.match(/\bid\s*=\s*["']([^"']+)["']/i)?.[1] || `grad_${gradients.length}`;
    const stops  = [];
    const stopRe = /<stop([^>]*)>/gi;
    let sm;
    while ((sm = stopRe.exec(gInner)) !== null) {
      const sa      = sm[1];
      const styleM  = sa.match(/style\s*=\s*(["'])([\s\S]*?)\1/i);
      const sStyle  = styleM ? styleM[2] : '';
      const offset  = sa.match(/\boffset\s*=\s*["']([^"']+)["']/i)?.[1] || '0';
      const rawColor = extractStyleProp(sStyle,'stop-color') ||
                       sa.match(/\bstop-color\s*=\s*["']([^"']+)["']/i)?.[1] || '';
      const color = normalizeColor(rawColor) || rawColor;
      const opacity = extractStyleProp(sStyle,'stop-opacity') ||
                      sa.match(/\bstop-opacity\s*=\s*["']([\d.]+)["']/i)?.[1] || '1';
      stops.push({ offset, color, opacity });
    }
    if (stops.length) gradients.push({ id: gId, stops });
  }
  return gradients;
}

// ── Apply theme ───────────────────────────────────────────────────────────────

// Helper: match style="..." or style='...' with proper quote handling.
// Uses backreference so 'DejaVu Sans' inside style="..." is captured correctly.
const STYLE_RE = /style\s*=\s*(["'])([\s\S]*?)\1/gi;

/** Run a callback on each style attribute's content, rebuilding the attribute. */
function replaceStyles(svg, fn) {
  return svg.replace(STYLE_RE, (full, quote, content, offset) => {
    const updated = fn(content, offset, full);
    if (updated !== content) return `style=${quote}${updated}${quote}`;
    return full;
  });
}

export function applyTheme(svgText, theme) {
  let svg = cleanSVG(svgText);

  // Fix viewBox
  if (!/viewBox/i.test(svg)) {
    const wm = svg.match(/\bwidth\s*=\s*["']([\d.]+)(?:pt)?["']/i);
    const hm = svg.match(/\bheight\s*=\s*["']([\d.]+)(?:pt)?["']/i);
    if (wm && hm) svg = svg.replace(/<svg\b/, `<svg viewBox="0 0 ${wm[1]} ${hm[1]}"`);
  }
  svg = svg.replace(/(<svg\b[^>]*?)\s+width\s*=\s*["'][^"']*["']/i, '$1');
  svg = svg.replace(/(<svg\b[^>]*?)\s+height\s*=\s*["'][^"']*["']/i, '$1');

  // ── Canvas padding (directional viewBox extension) ──────────────────────────
  const cp = theme.canvasPadding;
  if (cp && (cp.top || cp.bottom || cp.left || cp.right)) {
    const pt = cp.top || 0, pb = cp.bottom || 0, pl = cp.left || 0, pr = cp.right || 0;
    const vbMatch = svg.match(/viewBox\s*=\s*["']([\d.\-\s]+)["']/i);
    if (vbMatch) {
      const [vx, vy, vw, vh] = vbMatch[1].trim().split(/\s+/).map(Number);
      const nx = vx - pl, ny = vy - pt, nw = vw + pl + pr, nh = vh + pt + pb;
      svg = svg.replace(vbMatch[0], `viewBox="${nx} ${ny} ${nw} ${nh}"`);
      const bgColor = theme.canvasPaddingColor || 'white';
      if (bgColor !== 'transparent') {
        svg = svg.replace(
          /(<svg[^>]*>)/,
          `$1<rect x="${nx}" y="${ny}" width="${nw}" height="${nh}" fill="${bgColor}"/>`
        );
      }
    }
  }

  // ── Colors (regex) ─────────────────────────────────────────────────────────
  if (theme.colorMap) {
    const remap = {};
    for (const [from, to] of Object.entries(theme.colorMap)) {
      if (from !== to) remap[from.toLowerCase()] = to;
    }
    if (Object.keys(remap).length > 0) {
      svg = replaceStyles(svg, (sc) => {
        return sc.replace(/(fill|stroke|stop-color)\s*:\s*([^;}\s][^;}'"]*)(?=[;'"]|$)/gi,
          (m, prop, rawColor) => {
            const norm = normalizeColor(rawColor.trim());
            return norm && remap[norm] ? `${prop}: ${remap[norm]}` : m;
          });
      });
      svg = svg.replace(/\b(fill|stroke|stop-color)\s*=\s*["']([^"']*)["']/gi,
        (m, prop, rawColor) => {
          const norm = normalizeColor(rawColor.trim());
          return norm && remap[norm] ? `${prop}="${remap[norm]}"` : m;
        });
    }
  }

  // ── Gradient stops (regex) ─────────────────────────────────────────────────
  if (theme.gradientStops) {
    for (const [gradId, stops] of Object.entries(theme.gradientStops)) {
      svg = svg.replace(
        new RegExp(`(<(?:linear|radial)Gradient[^>]*id\\s*=\\s*["']${gradId}["'][^>]*>[\\s\\S]*?</(?:linear|radial)Gradient>)`, 'gi'),
        (gradBlock) => {
          let idx = 0;
          return gradBlock.replace(/<stop([^>]*)>/gi, (stopTag) => {
            const newColor = stops[idx++];
            if (!newColor) return stopTag;
            let updated = stopTag.replace(/(stop-color\s*:\s*)[^;}"']+/gi, `$1${newColor}`);
            if (updated === stopTag) {
              updated = stopTag.replace(/\bstop-color\s*=\s*["'][^"']*["']/gi, `stop-color="${newColor}"`);
            }
            return updated;
          });
        }
      );
    }
  }

  // ── Generic controls (from patch definitions) ──────────────────────────────
  if (theme.controlDefs && theme.controls) {
    // Batch DOM-based operations to avoid repeated parse/serialize
    const domOps = [];

    for (const def of theme.controlDefs) {
      const val = theme.controls[def.key];
      if (val == null) continue;

      if (def.applyTo === 'strokeWidth') {
        if (def.selector) {
          // Targeted: only affect matching elements (e.g. rects for bar borders)
          domOps.push((doc) => {
            doc.querySelectorAll(def.selector).forEach(el => {
              const s = el.getAttribute('style') || '';
              if (/stroke-width/i.test(s)) {
                el.setAttribute('style', s.replace(/stroke-width\s*:\s*[\d.]+/gi, `stroke-width: ${val}`));
              } else if (el.hasAttribute('stroke-width')) {
                el.setAttribute('stroke-width', String(val));
              }
            });
          });
        } else {
          // Global: apply to all elements via regex (for lineWidth, generic strokeWidth)
          svg = replaceStyles(svg, (sc) => {
            if (!/stroke-width/.test(sc)) return sc;
            return sc.replace(/stroke-width\s*:\s*[\d.]+/gi, `stroke-width: ${val}`);
          });
          svg = svg.replace(/\bstroke-width\s*=\s*["'][\d.]+["']/gi, `stroke-width="${val}"`);
        }
      } else if (def.applyTo === 'r') {
        domOps.push((doc) => {
          doc.querySelectorAll('circle').forEach(circle => {
            const origR = parseFloat(circle.getAttribute('r')) || 0;
            if (origR > 0) circle.setAttribute('r', String(origR * val));
          });
        });
      } else if (def.applyTo === 'opacity') {
        domOps.push((doc) => {
          const els = def.selector ? doc.querySelectorAll(def.selector) : doc.querySelectorAll('*');
          els.forEach(el => el.setAttribute('opacity', String(val)));
        });
      } else if (def.applyTo === 'visibility') {
        domOps.push((doc) => {
          const els = def.selector ? doc.querySelectorAll(def.selector) : doc.querySelectorAll('*');
          els.forEach(el => el.setAttribute('visibility', val ? 'visible' : 'hidden'));
        });
      }
    }

    // Run all DOM operations in a single parse/serialize pass
    if (domOps.length > 0) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svg, 'image/svg+xml');
      for (const op of domOps) op(doc);
      svg = new XMLSerializer().serializeToString(doc.documentElement);
    }
  }

  // ── DOM-based text & font modifications ────────────────────────────────────
  if (theme.textEdits?.length || theme.fontFamily || theme.fontSizeScale) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svg, 'image/svg+xml');
    const allTexts = Array.from(doc.querySelectorAll('text'));

    // Per-node text edits (content, font size, font family)
    if (theme.textEdits) {
      for (const edit of theme.textEdits) {
        const idx = parseInt(edit.id?.replace('text_', ''), 10);
        const el = allTexts[idx];
        if (!el) continue;

        if (edit.newContent !== undefined) {
          const tspans = el.querySelectorAll('tspan');
          if (tspans.length) {
            tspans[0].textContent = edit.newContent;
            for (let i = 1; i < tspans.length; i++) tspans[i].remove();
          } else {
            el.textContent = edit.newContent;
          }
        }
        if (edit.newFontSize !== undefined) {
          setFontSize(el, edit.newFontSize);
        }
        if (edit.newFontFamily) {
          setFontFamily(el, edit.newFontFamily);
          el.setAttribute('data-font-edited', '1');
        }

        // Position offset + rotation
        if (edit.newDx || edit.newDy || edit.newRotation) {
          const dx = edit.newDx || 0;
          const dy = edit.newDy || 0;
          const angle = edit.newRotation || 0;
          const cx = parseFloat(el.getAttribute('x')) || 0;
          const cy = parseFloat(el.getAttribute('y')) || 0;
          const existing = el.getAttribute('transform') || '';

          let userTransform = '';
          if (dx !== 0 || dy !== 0) userTransform += `translate(${dx}, ${dy}) `;
          if (angle !== 0) userTransform += `rotate(${angle}, ${cx}, ${cy}) `;

          el.setAttribute('transform', `${userTransform}${existing}`.trim());
        }
      }
    }

    // Global font — all <text>, parent <g> elements, and <defs><style> CSS
    if (theme.fontFamily) {
      allTexts.forEach(el => {
        if (el.getAttribute('data-font-edited')) return;
        setFontFamily(el, theme.fontFamily);
      });

      doc.querySelectorAll('g').forEach(g => {
        const s = g.getAttribute('style') || '';
        if (/font-family|font:/i.test(s) || g.getAttribute('font-family')) {
          setFontFamily(g, theme.fontFamily);
        }
      });

      doc.querySelectorAll('style').forEach(styleEl => {
        styleEl.textContent = styleEl.textContent
          .replace(/font-family\s*:\s*[^;}\n]+/gi, `font-family: '${theme.fontFamily}'`);
      });
    }

    // Global font size scale
    if (theme.fontSizeScale != null && theme.fontSizeScale !== 1) {
      allTexts.forEach(el => scaleFontSize(el, theme.fontSizeScale));
    }

    // Clean up temporary markers
    allTexts.forEach(el => el.removeAttribute('data-font-edited'));

    svg = new XMLSerializer().serializeToString(doc.documentElement);
  }

  return svg;
}
