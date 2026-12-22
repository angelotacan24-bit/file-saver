import React, { useCallback, useRef } from 'react';

interface LongPressOptions {
  delay?: number;
  moveThreshold?: number;
  onLongPress: (info: { x: number; y: number; mode: 'bottom' | 'context' }) => void;
  onClick?: () => void;
}

/**
 * Custom long-press & right-click hook:
 * - 480ms touch or mouse hold
 * - 10px movement/scroll cancel threshold
 * - Optional subtle haptic vibration
 * - Suppresses subsequent click after long press triggers
 * - Desktop right-click context menu handler
 */
export function useLongPress({
  delay = 480,
  moveThreshold = 10,
  onLongPress,
  onClick,
}: LongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(
    (x: number, y: number, isTouch: boolean) => {
      clearTimer();
      triggeredRef.current = false;
      startPosRef.current = { x, y };
      timerRef.current = window.setTimeout(() => {
        triggeredRef.current = true;
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(15);
          } catch {
            // ignore
          }
        }
        const useBottom = isTouch || window.innerWidth < 768;
        onLongPress({ x, y, mode: useBottom ? 'bottom' : 'context' });
      }, delay);
    },
    [clearTimer, delay, onLongPress]
  );

  const checkMove = useCallback(
    (x: number, y: number) => {
      if (!startPosRef.current) return;
      const dist = Math.hypot(x - startPosRef.current.x, y - startPosRef.current.y);
      if (dist > moveThreshold) {
        clearTimer();
        startPosRef.current = null;
      }
    },
    [clearTimer, moveThreshold]
  );

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      start(t.clientX, t.clientY, true);
    },
    [start]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      checkMove(t.clientX, t.clientY);
    },
    [checkMove]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      start(e.clientX, e.clientY, false);
    },
    [start]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      checkMove(e.clientX, e.clientY);
    },
    [checkMove]
  );

  const handleEnd = useCallback(() => {
    clearTimer();
    startPosRef.current = null;
  }, [clearTimer]);

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      if (triggeredRef.current) {
        e.preventDefault();
        e.stopPropagation();
        triggeredRef.current = false;
        return;
      }
      onClick?.();
    },
    [onClick]
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      clearTimer();
      triggeredRef.current = true;
      onLongPress({
        x: e.clientX,
        y: e.clientY,
        mode: window.innerWidth < 768 ? 'bottom' : 'context',
      });
    },
    [clearTimer, onLongPress]
  );

  return {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleEnd,
    onTouchCancel: handleEnd,
    onMouseDown: handleMouseDown,
    onMouseMove: handleMouseMove,
    onMouseUp: handleEnd,
    onMouseLeave: handleEnd,
    onClick: handleClick,
    onContextMenu: handleContextMenu,
  };
}
