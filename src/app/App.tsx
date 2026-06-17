import { useEffect, useMemo, useRef, useState } from 'react';
import { FIXED_TIME_STEP, GAME_TITLE, MAX_FRAME_DELTA } from '../game/core/constants';
import { GameSession } from '../game/core/gameSession';
import type { Vector2 } from '../game/core/types';
import { preloadVisualAssets } from '../game/render/assetManager';
import { renderWorld } from '../game/render/canvasRenderer';
import { createLocalSaveRepository } from '../game/services/localSaveRepository';
import { useMetaStore } from '../state/useMetaStore';
import { useRunStore } from '../state/useRunStore';
import { useUiStore } from '../state/useUiStore';
import { CampfireModal } from '../ui/campfire/CampfireModal';
import { Hud } from '../ui/hud/Hud';
import { InventoryModal } from '../ui/inventory/InventoryModal';
import { MobileControls } from '../ui/mobile-controls/MobileControls';
import { SkillTreeModal } from '../ui/skill-tree/SkillTreeModal';

type CanvasSize = {
  width: number;
  height: number;
  dpr: number;
};

const defaultCanvasSize: CanvasSize = {
  width: 1280,
  height: 720,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
};

const touchCapable = window.matchMedia('(pointer: coarse)').matches;

export const App = () => {
  const [session, setSession] = useState<GameSession | null>(null);
  const [assetsReady, setAssetsReady] = useState(false);
  const [canvasSize, setCanvasSize] = useState<CanvasSize>(defaultCanvasSize);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const run = useRunStore();
  const meta = useMetaStore();
  const ui = useUiStore();
  const previousCampfireRef = useRef(false);

  const isPaused = ui.modal !== null || run.campfire.active;

  useEffect(() => {
    let cancelled = false;
    void preloadVisualAssets()
      .then(() => {
        if (!cancelled) {
          setAssetsReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAssetsReady(true);
        }
      });

    const repo = createLocalSaveRepository();
    void GameSession.create(repo, {
      onRunView: useRunStore.getState().setRunView,
      onMeta: useMetaStore.getState().setMeta,
    }).then((nextSession) => {
      if (!cancelled) {
        setSession(nextSession);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }
    session.setPaused(isPaused);
  }, [session, isPaused]);

  useEffect(() => {
    if (run.campfire.active && !previousCampfireRef.current) {
      ui.setModal('campfire');
    }
    if (!run.campfire.active && ui.modal === 'campfire') {
      ui.setModal(null);
    }
    previousCampfireRef.current = run.campfire.active;
  }, [run.campfire.active, ui]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const width = entry.contentRect.width;
      const height = entry.contentRect.height;
      setCanvasSize({
        width,
        height,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
      });
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!session || !canvasRef.current) {
      return;
    }

    let frame = 0;
    let previous = performance.now();
    let accumulator = 0;

    const loop = (timestamp: number) => {
      const delta = Math.min((timestamp - previous) / 1000, MAX_FRAME_DELTA);
      previous = timestamp;
      accumulator += delta;

      while (accumulator >= FIXED_TIME_STEP) {
        session.update(FIXED_TIME_STEP);
        accumulator -= FIXED_TIME_STEP;
      }

      renderWorld(canvasRef.current!, session.getWorldSnapshot(), canvasSize, meta.settings.reducedMotion, timestamp);
      frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [session, canvasSize, meta.settings.reducedMotion]);

  useEffect(() => {
    if (!session) {
      return;
    }
    const pressed = new Set<string>();
    const updateMovement = () => {
      const vector: Vector2 = {
        x: (pressed.has('d') || pressed.has('arrowright') ? 1 : 0) - (pressed.has('a') || pressed.has('arrowleft') ? 1 : 0),
        y: (pressed.has('s') || pressed.has('arrowdown') ? 1 : 0) - (pressed.has('w') || pressed.has('arrowup') ? 1 : 0),
      };
      session.setMoveInput(vector);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        pressed.add(key);
        updateMovement();
      }
      if (key === '1') {
        session.triggerSkill(0);
      }
      if (key === '2') {
        session.triggerSkill(1);
      }
      if (key === 'i') {
        ui.setModal('inventory');
      }
      if (key === 'k') {
        ui.setModal('skills');
      }
      if (key === 'escape') {
        ui.setModal(null);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      pressed.delete(key);
      updateMovement();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      session.setMoveInput({ x: 0, y: 0 });
    };
  }, [session, ui]);

  const activeModal = useMemo(() => {
    if (!session) {
      return null;
    }
    if (ui.modal === 'inventory') {
      return <InventoryModal session={session} onClose={() => ui.setModal(null)} />;
    }
    if (ui.modal === 'skills') {
      return <SkillTreeModal session={session} onClose={() => ui.setModal(null)} />;
    }
    if (ui.modal === 'campfire') {
      return <CampfireModal session={session} onClose={() => ui.setModal(null)} />;
    }
    return null;
  }, [session, ui]);

  return (
    <main className="app-shell">
      <div className="game-frame" ref={stageRef}>
        <canvas ref={canvasRef} className="game-canvas" />
        {session ? <Hud session={session} /> : null}
        {session && touchCapable ? (
          <MobileControls
            onMove={(vector) => session.setMoveInput(vector)}
            onSkillOne={() => session.triggerSkill(0)}
            onSkillTwo={() => session.triggerSkill(1)}
            onInventory={() => ui.setModal('inventory')}
            onSkills={() => ui.setModal('skills')}
          />
        ) : null}
        {!run.ready || !assetsReady ? (
          <div className="loading-overlay">
            <h1>{GAME_TITLE}</h1>
            <p>{run.ready ? 'Loading dungeon art...' : 'Forging dungeon state...'}</p>
          </div>
        ) : null}
      </div>
      {activeModal}
    </main>
  );
};
