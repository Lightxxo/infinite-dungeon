import { useEffect, useMemo, useRef, useState } from 'react';
import type { Vector2 } from '../../game/core/types';

type MobileControlsProps = {
  onMove: (vector: Vector2) => void;
  onSkillOne: () => void;
  onSkillTwo: () => void;
  onInventory: () => void;
  onSkills: () => void;
};

const deadZone = 14;

export const MobileControls = ({ onMove, onSkillOne, onSkillTwo, onInventory, onSkills }: MobileControlsProps) => {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [offset, setOffset] = useState<Vector2>({ x: 0, y: 0 });
  const maxRadius = 44;

  useEffect(() => () => onMove({ x: 0, y: 0 }), [onMove]);

  const knobStyle = useMemo(
    () => ({
      transform: `translate(${offset.x}px, ${offset.y}px)`,
    }),
    [offset],
  );

  const updateFromPointer = (clientX: number, clientY: number) => {
    const bounds = stickRef.current?.getBoundingClientRect();
    if (!bounds) {
      return;
    }
    const localX = clientX - (bounds.left + bounds.width / 2);
    const localY = clientY - (bounds.top + bounds.height / 2);
    const length = Math.hypot(localX, localY);
    const limited = length > maxRadius ? maxRadius / length : 1;
    const next = { x: localX * limited, y: localY * limited };
    setOffset(next);
    if (length < deadZone) {
      onMove({ x: 0, y: 0 });
      return;
    }
    onMove({ x: next.x / maxRadius, y: next.y / maxRadius });
  };

  return (
    <div className="mobile-controls" aria-hidden="true">
      <div
        ref={stickRef}
        className="joystick"
        onPointerDown={(event) => {
          pointerIdRef.current = event.pointerId;
          updateFromPointer(event.clientX, event.clientY);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (pointerIdRef.current !== event.pointerId) {
            return;
          }
          updateFromPointer(event.clientX, event.clientY);
        }}
        onPointerUp={(event) => {
          if (pointerIdRef.current !== event.pointerId) {
            return;
          }
          pointerIdRef.current = null;
          setOffset({ x: 0, y: 0 });
          onMove({ x: 0, y: 0 });
          event.currentTarget.releasePointerCapture(event.pointerId);
        }}
      >
        <div className="joystick-knob" style={knobStyle} />
      </div>

      <div className="mobile-actions">
        <button className="touch-skill primary" type="button" onClick={onSkillOne}>
          Nova
        </button>
        <button className="touch-skill" type="button" onClick={onSkillTwo}>
          Step
        </button>
        <button className="touch-skill utility" type="button" onClick={onInventory}>
          Bag
        </button>
        <button className="touch-skill utility" type="button" onClick={onSkills}>
          Tree
        </button>
      </div>
    </div>
  );
};
