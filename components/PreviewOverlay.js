// components/PreviewOverlay.js
// Transparent SVG overlay for text drag + rotation interaction.
// Sits on top of the dangerouslySetInnerHTML preview div.

import { useState, useEffect, useRef, useCallback } from "react";

const ACCENT = "#6C63FF";

/**
 * Directly set transform on the preview DOM element (60fps during drag).
 * On mouseup the state commits and applyTheme re-renders with same values.
 */
function directlyTransformText(previewRef, textId, dx, dy, rotation, cx, cy) {
  const svgEl = previewRef.current?.querySelector("svg");
  if (!svgEl) return;
  const idx = parseInt(textId.replace("text_", ""), 10);
  const el = svgEl.querySelectorAll("text")[idx];
  if (!el) return;

  // Preserve original transform on first call
  if (!el.hasAttribute("data-orig-transform")) {
    el.setAttribute("data-orig-transform", el.getAttribute("transform") || "");
  }
  const orig = el.getAttribute("data-orig-transform");

  let t = "";
  if (dx || dy) t += `translate(${dx}, ${dy}) `;
  if (rotation) t += `rotate(${rotation}, ${cx}, ${cy}) `;
  el.setAttribute("transform", `${t}${orig}`.trim());
}

/** Read viewBox from the rendered preview SVG. */
function getViewBox(previewRef) {
  const svgEl = previewRef.current?.querySelector("svg");
  if (!svgEl) return null;
  const vb = svgEl.getAttribute("viewBox");
  if (!vb) return null;
  const parts = vb.trim().split(/\s+/).map(Number);
  if (parts.length === 4) return parts;
  return null;
}

/** Get bounding box of a text element in SVG user-space coordinates. */
function getTextBBox(previewRef, textId) {
  const svgEl = previewRef.current?.querySelector("svg");
  if (!svgEl) return null;
  const idx = parseInt(textId.replace("text_", ""), 10);
  const el = svgEl.querySelectorAll("text")[idx];
  if (!el) return null;
  try {
    const bbox = el.getBBox();
    return { x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height };
  } catch {
    return null;
  }
}

/** Convert screen coords to SVG user-space coords. */
function screenToSVG(previewRef, screenX, screenY) {
  const svgEl = previewRef.current?.querySelector("svg");
  if (!svgEl) return { x: screenX, y: screenY };
  try {
    const ctm = svgEl.getScreenCTM();
    if (!ctm) return { x: screenX, y: screenY };
    return {
      x: (screenX - ctm.e) / ctm.a,
      y: (screenY - ctm.f) / ctm.d,
    };
  } catch {
    return { x: screenX, y: screenY };
  }
}

export default function PreviewOverlay({
  previewRef,
  textNodes,
  textEdits,
  selectedTextId,
  onTextEditMulti,
  previewSvg,
}) {
  const [viewBox, setViewBox] = useState(null);
  const [bbox, setBBox] = useState(null);
  const dragState = useRef(null);
  const rotateState = useRef(null);

  // Sync viewBox from rendered SVG
  useEffect(() => {
    const vb = getViewBox(previewRef);
    if (vb) setViewBox(vb.join(" "));
  }, [previewRef, previewSvg]);

  // Compute bbox of selected text
  useEffect(() => {
    if (!selectedTextId || !previewSvg) { setBBox(null); return; }
    // Small delay for DOM to update after applyTheme
    const t = setTimeout(() => {
      setBBox(getTextBBox(previewRef, selectedTextId));
    }, 50);
    return () => clearTimeout(t);
  }, [selectedTextId, previewSvg, previewRef]);

  // ── Drag handlers ──────────────────────────────────────────────────────────

  const handleDragStart = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();
    const edit = textEdits?.[selectedTextId] || {};
    const startSVG = screenToSVG(previewRef, e.clientX, e.clientY);
    dragState.current = {
      startX: startSVG.x,
      startY: startSVG.y,
      initDx: edit.newDx || 0,
      initDy: edit.newDy || 0,
    };

    const onMove = (ev) => {
      if (!dragState.current) return;
      const cur = screenToSVG(previewRef, ev.clientX, ev.clientY);
      const dx = dragState.current.initDx + (cur.x - dragState.current.startX);
      const dy = dragState.current.initDy + (cur.y - dragState.current.startY);
      // Get rotation + center for direct DOM
      const edit2 = textEdits?.[selectedTextId] || {};
      const node = textNodes?.find(n => n.id === selectedTextId);
      const cx = node?.x || 0;
      const cy = node?.y || 0;
      directlyTransformText(previewRef, selectedTextId, dx, dy, edit2.newRotation || 0, cx, cy);
      // Update local ref for commit
      dragState.current.lastDx = dx;
      dragState.current.lastDy = dy;
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (dragState.current && (dragState.current.lastDx !== undefined)) {
        onTextEditMulti(selectedTextId, {
          newDx: Math.round(dragState.current.lastDx * 100) / 100,
          newDy: Math.round(dragState.current.lastDy * 100) / 100,
        });
      }
      // Clean up data-orig-transform
      const svgEl = previewRef.current?.querySelector("svg");
      if (svgEl) {
        svgEl.querySelectorAll("[data-orig-transform]").forEach(el =>
          el.removeAttribute("data-orig-transform")
        );
      }
      dragState.current = null;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [selectedTextId, textEdits, textNodes, previewRef, onTextEditMulti]);

  // ── Rotate handlers ────────────────────────────────────────────────────────

  const handleRotateStart = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();
    if (!bbox) return;

    const node = textNodes?.find(n => n.id === selectedTextId);
    const edit = textEdits?.[selectedTextId] || {};
    // Center of the bbox
    const cx = bbox.x + bbox.width / 2;
    const cy = bbox.y + bbox.height / 2;
    const startSVG = screenToSVG(previewRef, e.clientX, e.clientY);
    const startAngle = Math.atan2(startSVG.y - cy, startSVG.x - cx) * (180 / Math.PI);

    rotateState.current = {
      cx, cy,
      startAngle,
      initRotation: edit.newRotation || 0,
      nodeCx: node?.x || 0,
      nodeCy: node?.y || 0,
    };

    const onMove = (ev) => {
      if (!rotateState.current) return;
      const cur = screenToSVG(previewRef, ev.clientX, ev.clientY);
      const angle = Math.atan2(cur.y - rotateState.current.cy, cur.x - rotateState.current.cx) * (180 / Math.PI);
      const delta = angle - rotateState.current.startAngle;
      const rotation = rotateState.current.initRotation + delta;

      const edit2 = textEdits?.[selectedTextId] || {};
      directlyTransformText(
        previewRef, selectedTextId,
        edit2.newDx || 0, edit2.newDy || 0,
        rotation,
        rotateState.current.nodeCx, rotateState.current.nodeCy
      );
      rotateState.current.lastRotation = rotation;
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (rotateState.current && rotateState.current.lastRotation !== undefined) {
        onTextEditMulti(selectedTextId, {
          newRotation: Math.round(rotateState.current.lastRotation * 10) / 10,
        });
      }
      // Clean up data-orig-transform
      const svgEl = previewRef.current?.querySelector("svg");
      if (svgEl) {
        svgEl.querySelectorAll("[data-orig-transform]").forEach(el =>
          el.removeAttribute("data-orig-transform")
        );
      }
      rotateState.current = null;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [selectedTextId, bbox, textEdits, textNodes, previewRef, onTextEditMulti]);

  if (!viewBox || !bbox) return null;

  const cx = bbox.x + bbox.width / 2;
  const pad = 4;
  const handleDist = 24;

  return (
    <svg
      viewBox={viewBox}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
      }}
    >
      {/* Selection dashed box */}
      <rect
        x={bbox.x - pad}
        y={bbox.y - pad}
        width={bbox.width + pad * 2}
        height={bbox.height + pad * 2}
        fill="none"
        stroke={ACCENT}
        strokeWidth={1}
        strokeDasharray="4 2"
      />
      {/* Drag area (transparent, captures mouse) */}
      <rect
        x={bbox.x - pad}
        y={bbox.y - pad}
        width={bbox.width + pad * 2}
        height={bbox.height + pad * 2}
        fill="transparent"
        style={{ pointerEvents: "all", cursor: "move" }}
        onMouseDown={handleDragStart}
      />
      {/* Rotation handle line */}
      <line
        x1={cx}
        y1={bbox.y - pad}
        x2={cx}
        y2={bbox.y - handleDist}
        stroke={ACCENT}
        strokeWidth={1}
      />
      {/* Rotation handle circle */}
      <circle
        cx={cx}
        cy={bbox.y - handleDist - 4}
        r={5}
        fill={ACCENT}
        stroke="white"
        strokeWidth={1.5}
        style={{ pointerEvents: "all", cursor: "grab" }}
        onMouseDown={handleRotateStart}
      />
    </svg>
  );
}
