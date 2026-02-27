// lib/useUndoRedo.js
// Custom hook: undo/redo with history stack, pointer, and debounce.

import { useState, useCallback, useRef } from "react";

const MAX_HISTORY = 50;
const DEBOUNCE_MS = 300;

export default function useUndoRedo(initialState) {
  const [state, _setState] = useState(initialState);
  const historyRef = useRef([initialState]);
  const pointerRef = useRef(0);
  const timerRef = useRef(null);

  const setState = useCallback((updater) => {
    _setState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;

      // Debounce history push
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const history = historyRef.current;
        const pointer = pointerRef.current;
        // Trim any forward history beyond current pointer
        const trimmed = history.slice(0, pointer + 1);
        trimmed.push(next);
        // Cap history size
        if (trimmed.length > MAX_HISTORY) trimmed.shift();
        historyRef.current = trimmed;
        pointerRef.current = trimmed.length - 1;
      }, DEBOUNCE_MS);

      return next;
    });
  }, []);

  const undo = useCallback(() => {
    clearTimeout(timerRef.current);
    const pointer = pointerRef.current;
    if (pointer <= 0) return;
    pointerRef.current = pointer - 1;
    const prev = historyRef.current[pointerRef.current];
    _setState(prev);
  }, []);

  const redo = useCallback(() => {
    clearTimeout(timerRef.current);
    const pointer = pointerRef.current;
    const history = historyRef.current;
    if (pointer >= history.length - 1) return;
    pointerRef.current = pointer + 1;
    const next = history[pointerRef.current];
    _setState(next);
  }, []);

  const canUndo = pointerRef.current > 0;
  const canRedo = pointerRef.current < historyRef.current.length - 1;

  // Reset history (e.g. when loading a new file)
  const resetHistory = useCallback((newState) => {
    clearTimeout(timerRef.current);
    historyRef.current = [newState];
    pointerRef.current = 0;
    _setState(newState);
  }, []);

  return { state, setState, undo, redo, canUndo, canRedo, resetHistory };
}
