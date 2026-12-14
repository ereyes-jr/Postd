"use client";

import { useCallback, useState } from "react";
import type { CardPanelSide, CardPayload, InkStroke } from "@/lib/cardState";
import { splitSpreadStroke } from "@/lib/ink";

export interface StrokeHistoryStacks {
  left: InkStroke[][];
  right: InkStroke[][];
}

interface UseComposeStrokeHistoryOptions {
  leftStrokes: InkStroke[];
  rightStrokes: InkStroke[];
  activeSide: CardPanelSide;
  setActiveSide: (side: CardPanelSide) => void;
  updatePayload: (updater: (prev: CardPayload) => CardPayload) => void;
}

export function useComposeStrokeHistory({
  leftStrokes,
  rightStrokes,
  activeSide,
  setActiveSide,
  updatePayload,
}: UseComposeStrokeHistoryOptions) {
  const [undoStacks, setUndoStacks] = useState<StrokeHistoryStacks>({ left: [], right: [] });
  const [redoStacks, setRedoStacks] = useState<StrokeHistoryStacks>({ left: [], right: [] });

  const pushUndo = useCallback((side: CardPanelSide, snapshot: InkStroke[]) => {
    setUndoStacks((u) => ({
      ...u,
      [side]: [...u[side], snapshot].slice(-40),
    }));
    setRedoStacks((r) => ({ ...r, [side]: [] }));
  }, []);

  const resetStrokeHistory = useCallback(() => {
    setUndoStacks({ left: [], right: [] });
    setRedoStacks({ left: [], right: [] });
  }, []);

  const handleCommitStroke = useCallback(
    (side: CardPanelSide, stroke: InkStroke) => {
      setActiveSide(side);
      const before = side === "left" ? leftStrokes : rightStrokes;
      pushUndo(side, before);
      updatePayload((prev) => ({
        ...prev,
        leftStrokes: side === "left" ? [...prev.leftStrokes, stroke] : prev.leftStrokes,
        rightStrokes: side === "right" ? [...prev.rightStrokes, stroke] : prev.rightStrokes,
      }));
    },
    [leftStrokes, rightStrokes, setActiveSide, pushUndo, updatePayload],
  );

  const handleUndo = useCallback(() => {
    const stack = undoStacks[activeSide];
    if (stack.length === 0) return;
    const prevSnapshot = stack[stack.length - 1];
    const currentList = activeSide === "left" ? leftStrokes : rightStrokes;

    setUndoStacks((u) => ({
      ...u,
      [activeSide]: u[activeSide].slice(0, -1),
    }));
    setRedoStacks((r) => ({
      ...r,
      [activeSide]: [...r[activeSide], currentList].slice(-40),
    }));
    updatePayload((prev) =>
      activeSide === "left"
        ? { ...prev, leftStrokes: prevSnapshot }
        : { ...prev, rightStrokes: prevSnapshot },
    );
  }, [activeSide, undoStacks, leftStrokes, rightStrokes, updatePayload]);

  const handleRedo = useCallback(() => {
    const stack = redoStacks[activeSide];
    if (stack.length === 0) return;
    const restoredSnapshot = stack[stack.length - 1];
    const currentList = activeSide === "left" ? leftStrokes : rightStrokes;

    setRedoStacks((r) => ({
      ...r,
      [activeSide]: r[activeSide].slice(0, -1),
    }));
    setUndoStacks((u) => ({
      ...u,
      [activeSide]: [...u[activeSide], currentList].slice(-40),
    }));
    updatePayload((prev) =>
      activeSide === "left"
        ? { ...prev, leftStrokes: restoredSnapshot }
        : { ...prev, rightStrokes: restoredSnapshot },
    );
  }, [activeSide, redoStacks, leftStrokes, rightStrokes, updatePayload]);

  const handleClear = useCallback(() => {
    const currentList = activeSide === "left" ? leftStrokes : rightStrokes;
    if (currentList.length === 0) return;
    pushUndo(activeSide, currentList);
    updatePayload((prev) =>
      activeSide === "left" ? { ...prev, leftStrokes: [] } : { ...prev, rightStrokes: [] },
    );
  }, [activeSide, leftStrokes, rightStrokes, pushUndo, updatePayload]);

  const handleEraseStroke = useCallback(
    (side: CardPanelSide, strokeId: string) => {
      setActiveSide(side);
      const currentList = side === "left" ? leftStrokes : rightStrokes;
      const filtered = currentList.filter((s) => s.id !== strokeId);
      if (filtered.length === currentList.length) return;
      pushUndo(side, currentList);
      updatePayload((prev) =>
        side === "left"
          ? { ...prev, leftStrokes: prev.leftStrokes.filter((s) => s.id !== strokeId) }
          : { ...prev, rightStrokes: prev.rightStrokes.filter((s) => s.id !== strokeId) },
      );
    },
    [leftStrokes, rightStrokes, setActiveSide, pushUndo, updatePayload],
  );

  const handleReplaceStrokes = useCallback(
    (side: CardPanelSide, nextStrokes: InkStroke[], recordUndoSnapshot: boolean) => {
      setActiveSide(side);
      if (recordUndoSnapshot) {
        const before = side === "left" ? leftStrokes : rightStrokes;
        pushUndo(side, before);
      }
      updatePayload((prev) =>
        side === "left"
          ? { ...prev, leftStrokes: nextStrokes }
          : { ...prev, rightStrokes: nextStrokes },
      );
    },
    [leftStrokes, rightStrokes, setActiveSide, pushUndo, updatePayload],
  );

  const handleCommitSpreadStroke = useCallback(
    (spreadStroke: InkStroke) => {
      const { left, right } = splitSpreadStroke(spreadStroke);
      if (left.length === 0 && right.length === 0) return;
      if (left.length > 0) pushUndo("left", leftStrokes);
      if (right.length > 0) pushUndo("right", rightStrokes);
      updatePayload((prev) => ({
        ...prev,
        leftStrokes: left.length > 0 ? [...prev.leftStrokes, ...left] : prev.leftStrokes,
        rightStrokes: right.length > 0 ? [...prev.rightStrokes, ...right] : prev.rightStrokes,
      }));
    },
    [leftStrokes, rightStrokes, pushUndo, updatePayload],
  );

  const handleEraseSpreadStrokes = useCallback(
    (nextLeft: InkStroke[], nextRight: InkStroke[], recordUndoSnapshot: boolean) => {
      if (recordUndoSnapshot) {
        if (nextLeft.length !== leftStrokes.length || nextLeft !== leftStrokes) {
          pushUndo("left", leftStrokes);
        }
        if (nextRight.length !== rightStrokes.length || nextRight !== rightStrokes) {
          pushUndo("right", rightStrokes);
        }
      }
      updatePayload((prev) => ({
        ...prev,
        leftStrokes: nextLeft,
        rightStrokes: nextRight,
      }));
    },
    [leftStrokes, rightStrokes, pushUndo, updatePayload],
  );

  return {
    canUndo: undoStacks[activeSide].length > 0,
    canRedo: redoStacks[activeSide].length > 0,
    resetStrokeHistory,
    handleCommitStroke,
    handleUndo,
    handleRedo,
    handleClear,
    handleEraseStroke,
    handleReplaceStrokes,
    handleCommitSpreadStroke,
    handleEraseSpreadStrokes,
  };
}
