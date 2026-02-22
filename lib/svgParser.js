// lib/svgParser.js — Pure regex, no DOMParser.

export function normalizeColor(c) {
  if (!c) return null;
  const t = c.trim();
  if (!t || t === 'none' || t === 'transparent' || t === 'currentColor') return null;
  if (/^#[0-9a-fA-F]{3,8}$/.test(t)) return t.toLowerCase();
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

// ── Parse SVG ─────────────────────────────────────────────────────────────────

export function parseSVG(svgText) {
  const cleaned = cleanSVG(svgText);

  // ── 1. Colors (from all shape elements) ──────────────────────────────────
  const tagRe = /<(path|rect|circle|ellipse|line|polyline|polygon|text|tspan|g)(\s[^>]*)?\/?>/gi;
  const colorGroups = {};
  const elements = [];
  let counter = 0;
  let match;

  while ((match = tagRe.exec(cleaned)) !== null) {
    const tag   = match[1].toLowerCase();
    const attrs = match[2] || '';
    const styleM   = attrs.match(/style\s*=\s*["']([^"']*)["']/i);
    const styleStr = styleM ? styleM[1] : '';
    const fillAttr   = attrs.match(/\bfill\s*=\s*["']([^"']*)["']/i);
    const strokeAttr = attrs.match(/\bstroke\s*=\s*["']([^"']*)["']/i);
    const fill   = normalizeColor(extractStyleProp(styleStr,'fill')   || fillAttr?.[1]);
    const stroke = normalizeColor(extractStyleProp(styleStr,'stroke') || strokeAttr?.[1]);
    const id = `el_${counter++}`;
    elements.push({ id, tag, fill, stroke });
    for (const c of [fill, stroke]) {
      if (!c || c === '#ffffff' || c === '#000000') continue;
      if (!colorGroups[c]) colorGroups[c] = [];
      colorGroups[c].push(id);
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

// ── Text node parser ──────────────────────────────────────────────────────────

export function parseTextNodes(svgText) {
  const nodes = [];
  // Match <text …>…content…</text> including tspan children
  const textRe = /<text(\s[^>]*)?>( [\s\S]*?)<\/text>/gi;
  let m;
  let idx = 0;

  while ((m = textRe.exec(svgText)) !== null) {
    const attrs   = m[1] || '';
    const inner   = m[2] || '';
    const fullTag = m[0];
    const offset  = m.index;

    // Extract text content — collect from tspan children or direct text
    const tspanContents = [];
    const tspanRe = /<tspan[^>]*>([\s\S]*?)<\/tspan>/gi;
    let ts;
    while ((ts = tspanRe.exec(inner)) !== null) {
      const txt = ts[1].replace(/<[^>]+>/g,'').trim();
      if (txt) tspanContents.push(txt);
    }
    const content = tspanContents.length
      ? tspanContents.join(' ')
      : inner.replace(/<[^>]+>/g,'').trim();

    if (!content) continue;

    // Font size + family — handle both shorthand "font: 12px 'Arial'" and separate props
    const styleM   = attrs.match(/style\s*=\s*["']([^"']*)["']/i);
    const styleStr = styleM ? styleM[1] : '';
    const fontShorthand = styleStr.match(/\bfont:\s*([\d.]+)px(?:\s+['"]([^'"]+)['"])?/i);
    const fsAttr  = attrs.match(/\bfont-size\s*=\s*["']([\d.]+)["']/i);
    const ffAttr  = attrs.match(/\bfont-family\s*=\s*["']([^"']+)["']/i);
    const fontSize   = parseFloat(fontShorthand?.[1] || extractStyleProp(styleStr,'font-size') || fsAttr?.[1] || '12');
    const fontFamily = fontShorthand?.[2] || extractStyleProp(styleStr,'font-family') || ffAttr?.[1] || '';

    // Role guess from parent context (look back 200 chars)
    const before = svgText.slice(Math.max(0, offset - 200), offset);
    let role = 'other';
    if (/id\s*=\s*["'][^"']*title/i.test(before))  role = 'title';
    else if (/id\s*=\s*["'][^"']*legend/i.test(before)) role = 'legend';
    else if (/id\s*=\s*["'][^"']*[xy]tick/i.test(before)) role = 'tick';
    else if (/id\s*=\s*["'][^"']*label/i.test(before)) role = 'axislabel';

    nodes.push({ id: `text_${idx++}`, content, fontSize, fontFamily, role, offset, fullTag });
  }

  return nodes;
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
      const styleM  = sa.match(/style\s*=\s*["']([^"']*)["']/i);
      const sStyle  = styleM ? styleM[1] : '';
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

  // ── Colors ────────────────────────────────────────────────────────────────
  if (theme.colorMap) {
    const remap = {};
    for (const [from, to] of Object.entries(theme.colorMap)) {
      if (from !== to) remap[from.toLowerCase()] = to;
    }
    if (Object.keys(remap).length > 0) {
      svg = svg.replace(/style\s*=\s*["']([^"']*)["']/gi, (full, sc) => {
        const s = sc.replace(/(fill|stroke|stop-color)\s*:\s*([^;}"'\s][^;}"']*)/gi,
          (m, prop, rawColor) => {
            const norm = normalizeColor(rawColor.trim());
            return norm && remap[norm] ? `${prop}: ${remap[norm]}` : m;
          });
        return full.replace(sc, s);
      });
      svg = svg.replace(/\b(fill|stroke|stop-color)\s*=\s*["']([^"']*)["']/gi,
        (m, prop, rawColor) => {
          const norm = normalizeColor(rawColor.trim());
          return norm && remap[norm] ? `${prop}="${remap[norm]}"` : m;
        });
    }
  }

  // ── Gradient stops (colorbar) ─────────────────────────────────────────────
  if (theme.gradientStops) {
    for (const [gradId, stops] of Object.entries(theme.gradientStops)) {
      // Replace each stop color inside the matching gradient block
      svg = svg.replace(
        new RegExp(`(<(?:linear|radial)Gradient[^>]*id\\s*=\\s*["']${gradId}["'][^>]*>[\\s\\S]*?</(?:linear|radial)Gradient>)`, 'gi'),
        (gradBlock) => {
          let idx = 0;
          return gradBlock.replace(/<stop([^>]*)>/gi, (stopTag, stopAttrs) => {
            const newColor = stops[idx++];
            if (!newColor) return stopTag;
            // replace stop-color in style or attribute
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

  // ── Text content edits ────────────────────────────────────────────────────
  if (theme.textEdits) {
    for (const { offset, fullTag, newContent, newFontSize, newFontFamily } of theme.textEdits) {
      if (!fullTag) continue;
      let newTag = fullTag;

      // Replace text content (handle tspan or direct)
      if (newContent !== undefined) {
        if (/<tspan/i.test(fullTag)) {
          // Replace first tspan's content
          newTag = newTag.replace(/(<tspan[^>]*>)([\s\S]*?)(<\/tspan>)/i,
            (_, open, _content, close) => `${open}${newContent}${close}`);
        } else {
          newTag = newTag.replace(/(<text[^>]*>)([\s\S]*?)(<\/text>)/i,
            (_, open, _content, close) => `${open}${newContent}${close}`);
        }
      }

      // Replace font-size and font-family — handle shorthand "font: 12px 'Arial'" too
      if (newFontSize !== undefined || newFontFamily) {
        newTag = newTag.replace(
          /(style\s*=\s*["'][^"']*?)\bfont:\s*([\d.]+)px(\s+['"][^'"]*['"])?/gi,
          (match, pre, oldSize, oldFamily) => {
            const sz  = newFontSize !== undefined ? newFontSize : parseFloat(oldSize);
            const fam = newFontFamily || (oldFamily ? oldFamily.trim().replace(/['"]/g,'') : 'DejaVu Sans');
            return `${pre}font: ${sz}px '${fam}'`;
          }
        );
        // Also handle separate font-size / font-family props
        if (newFontSize !== undefined) {
          newTag = newTag.replace(/\bfont-size\s*=\s*["'][\d.]+["']/gi, `font-size="${newFontSize}"`);
          newTag = newTag.replace(/(font-size\s*:\s*)[\d.]+/gi, `$1${newFontSize}`);
        }
        if (newFontFamily) {
          newTag = newTag.replace(/\bfont-family\s*=\s*["'][^"']*["']/gi, `font-family="${newFontFamily}"`);
          newTag = newTag.replace(/(font-family\s*:\s*)[^;}"']+/gi, `$1${newFontFamily}`);
        }
      }

      svg = svg.replace(fullTag, newTag);
    }
  }

  // ── Global font family (all text elements) ────────────────────────────────
  if (theme.fontFamily && !theme.textEdits?.length) {
    // Handle font: shorthand (matplotlib svg.fonttype='none')
    svg = svg.replace(
      /(style\s*=\s*["'][^"']*?)\bfont:\s*([\d.]+)px(\s+['"][^'"]*['"])?/gi,
      (match, pre, size, _fam) => `${pre}font: ${size}px '${theme.fontFamily}'`
    );
    // Handle separate font-family attr/prop
    svg = svg.replace(/\bfont-family\s*=\s*["'][^"']*["']/gi, `font-family="${theme.fontFamily}"`);
    svg = svg.replace(/style\s*=\s*["']([^"']*)["']/gi, (full, sc) => {
      if (!/font-family/.test(sc)) return full;
      return full.replace(sc, sc.replace(/font-family\s*:\s*[^;}"']+/gi, `font-family: ${theme.fontFamily}`));
    });
  }

  // ── Global font size scale ────────────────────────────────────────────────
  if (theme.fontSizeScale != null && theme.fontSizeScale !== 1) {
    const scale = theme.fontSizeScale;
    // Handle font: shorthand (matplotlib svg.fonttype='none')
    svg = svg.replace(
      /(style\s*=\s*["'][^"']*?)\bfont:\s*([\d.]+)px(\s+['"][^'"]*['"])?/gi,
      (match, pre, size, family) => {
        const newSize = (parseFloat(size) * scale).toFixed(2);
        return `${pre}font: ${newSize}px${family || ''}`;
      }
    );
    // Handle separate font-size attr/prop
    svg = svg.replace(/\bfont-size\s*=\s*["']([\d.]+)["']/gi,
      (_, sz) => `font-size="${(parseFloat(sz) * scale).toFixed(2)}"`);
    svg = svg.replace(/style\s*=\s*["']([^"']*)["']/gi, (full, sc) => {
      if (!/font-size/.test(sc)) return full;
      return full.replace(sc, sc.replace(/font-size\s*:\s*([\d.]+)/gi,
        (_, sz) => `font-size: ${(parseFloat(sz) * scale).toFixed(2)}`));
    });
  }

  // ── Stroke width ──────────────────────────────────────────────────────────
  if (theme.strokeWidth != null) {
    svg = svg.replace(/style\s*=\s*["']([^"']*)["']/gi, (full, sc) => {
      if (!/stroke-width/.test(sc)) return full;
      return full.replace(sc, sc.replace(/stroke-width\s*:\s*[\d.]+/gi,
        `stroke-width: ${theme.strokeWidth}`));
    });
    svg = svg.replace(/\bstroke-width\s*=\s*["'][\d.]+["']/gi,
      `stroke-width="${theme.strokeWidth}"`);
  }

  return svg;
}
