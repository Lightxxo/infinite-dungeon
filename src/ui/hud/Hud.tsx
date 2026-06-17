import type { GameSession } from '../../game/core/gameSession';
import { useMetaStore } from '../../state/useMetaStore';
import { useRunStore } from '../../state/useRunStore';
import { useUiStore } from '../../state/useUiStore';

type HudProps = {
  session: GameSession;
};

export const Hud = ({ session }: HudProps) => {
  const run = useRunStore();
  const meta = useMetaStore();
  const { modal, setModal } = useUiStore();
  const hpRatio = run.player.hp / Math.max(1, run.player.level > 0 ? session.getWorldSnapshot().playerStats.maxHp : 1);
  const xpRatio = run.player.xp / Math.max(1, run.player.nextXp);

  return (
    <div className="hud-layer">
      <section className="hud-top-row">
        <div className="status-card">
          <div className="status-headline">
            <strong>Level {run.player.level}</strong>
            <span>
              Floor {run.floor} · {run.biome}
            </span>
          </div>
          <div className="meter hp-meter">
            <span style={{ width: `${Math.max(0, Math.min(100, hpRatio * 100))}%` }} />
          </div>
          <div className="meter xp-meter">
            <span style={{ width: `${Math.max(0, Math.min(100, xpRatio * 100))}%` }} />
          </div>
          <div className="status-readout">
            <span>HP {Math.round(run.player.hp)}</span>
            <span>XP {run.player.xp}/{run.player.nextXp}</span>
            <span>Enemies {run.enemiesRemaining}</span>
          </div>
        </div>
        <div className="top-actions">
          <button className="action-button" type="button" onClick={() => setModal('inventory')}>
            Inventory
          </button>
          <button className="action-button" type="button" onClick={() => setModal('skills')}>
            Skill Tree
          </button>
          <button className="action-button subtle" type="button" onClick={() => void session.startFreshRun()}>
            New Run
          </button>
        </div>
      </section>

      <section className="hud-bottom-row">
        <div className="loot-card">
          <p className="eyebrow">Nearby Loot</p>
          {run.selectedLoot.length ? (
            run.selectedLoot.map((drop) => (
              <div key={drop.id} className="loot-line" style={{ color: drop.item?.color ?? '#f1d78d' }}>
                {drop.item ? drop.item.name : `${drop.gold} gold`}
              </div>
            ))
          ) : (
            <div className="muted">Move near drops to auto-pick them up.</div>
          )}
        </div>

        <div className="hotbar-card">
          <button className="skill-button" type="button" onClick={() => session.triggerSkill(0)}>
            Nova
            <span>{run.player.skillCooldowns[0] > 0 ? `${run.player.skillCooldowns[0].toFixed(1)}s` : '1'}</span>
          </button>
          <button className="skill-button" type="button" onClick={() => session.triggerSkill(1)}>
            Rift Step
            <span>{run.player.skillCooldowns[1] > 0 ? `${run.player.skillCooldowns[1].toFixed(1)}s` : '2'}</span>
          </button>
        </div>

        <div className="meta-card">
          <p className="eyebrow">Meta</p>
          <div>Gold {meta.gold}</div>
          <div>Stash {meta.stash.length}/24</div>
          <div>Skill Points {run.player.skillPoints}</div>
          <div className="muted">{modal === 'campfire' ? 'Campfire active' : run.notification}</div>
        </div>
      </section>
    </div>
  );
};
