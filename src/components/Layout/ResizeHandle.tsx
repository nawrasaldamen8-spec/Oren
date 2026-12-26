import { useState } from 'react';

interface ResizeHandleProps {
  readonly orientation: 'col' | 'row';
  readonly onDragStart: () => void;
  readonly onDragDelta: (delta: number) => void;
  readonly ariaLabel: string;
}

export function ResizeHandle({ orientation, onDragStart, onDragDelta, ariaLabel }: ResizeHandleProps) {
  const [dragging, setDragging] = useState(false);

  return (
    <div
      role="separator"
      aria-orientation={orientation === 'col' ? 'vertical' : 'horizontal'}
      aria-label={ariaLabel}
      className={`resize-handle resize-handle-${orientation}${dragging ? ' is-dragging' : ''}`}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const origin = orientation === 'col' ? event.clientX : event.clientY;
        const target = event.currentTarget;
        target.setPointerCapture(event.pointerId);
        setDragging(true);
        onDragStart();

        const onMove = (moveEvent: PointerEvent) => {
          const current = orientation === 'col' ? moveEvent.clientX : moveEvent.clientY;
          onDragDelta(current - origin);
        };
        const onUp = () => {
          setDragging(false);
          target.removeEventListener('pointermove', onMove);
          target.removeEventListener('pointerup', onUp);
          target.removeEventListener('pointercancel', onUp);
        };
        target.addEventListener('pointermove', onMove);
        target.addEventListener('pointerup', onUp);
        target.addEventListener('pointercancel', onUp);
      }}
    />
  );
}
