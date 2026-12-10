"use client";

import { useEffect, useRef } from "react";

/**
 * Invokes `onEscape` when the user presses Escape while `active` is true, and
 * restores keyboard focus to the trigger element once the surface closes (WCAG 2.4.3).
 */
export function useEscapeKey(active: boolean, onEscape: () => void): void {
  const onEscapeRef = useRef(onEscape);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasActiveRef = useRef(false);

  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    if (active && !wasActiveRef.current) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      wasActiveRef.current = true;
    } else if (!active && wasActiveRef.current) {
      wasActiveRef.current = false;
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev) {
        requestAnimationFrame(() => {
          if (
            prev.isConnected &&
            (document.activeElement === document.body ||
              document.activeElement === null)
          ) {
            prev.focus({ preventScroll: true });
          }
        });
      }
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onEscapeRef.current();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active]);
}
