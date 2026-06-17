import type { GameSession } from '../../game/core/gameSession';
import { statsToLines } from '../../game/core/utils';
import { useMetaStore } from '../../state/useMetaStore';
import { useRunStore } from '../../state/useRunStore';
import { Modal } from '../shared/Modal';

type CampfireModalProps = {
  session: GameSession;
  onClose: () => void;
};

export const CampfireModal = ({ session, onClose }: CampfireModalProps) => {
  const run = useRunStore();
  const meta = useMetaStore();

  return (
    <Modal
      title="Campfire Checkpoint"
      onClose={onClose}
      actions={
        <>
          <button className="action-button subtle" type="button" onClick={() => session.rerollVendor()}>
            Reroll Vendor (40g)
          </button>
          <button className="action-button" type="button" onClick={() => session.resumeFromCampfire()}>
            Continue Descent
          </button>
        </>
      }
    >
      <div className="campfire-layout">
        <section>
          <p className="eyebrow">Vendor Stock</p>
          <div className="item-list compact-list">
            {run.campfire.vendorStock.map((item) => (
              <article key={item.id} className="item-card compact-card" style={{ borderColor: item.color }}>
                <div className="item-header">
                  <strong style={{ color: item.color }}>{item.name}</strong>
                  <span>{item.value}g</span>
                </div>
                <div className="item-stats">
                  {statsToLines(item.stats).map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </div>
                <button className="tiny-button" type="button" onClick={() => session.buyVendorItem(item.id)}>
                  Buy
                </button>
              </article>
            ))}
            {!run.campfire.vendorStock.length ? <div className="empty-state">Vendor sold out.</div> : null}
          </div>
        </section>

        <section>
          <p className="eyebrow">Persistent Stash {meta.stash.length}/24</p>
          <div className="item-list compact-list">
            {meta.stash.map((item) => (
              <article key={item.id} className="item-card compact-card" style={{ borderColor: item.color }}>
                <div className="item-header">
                  <strong style={{ color: item.color }}>{item.name}</strong>
                  <span>{item.slot}</span>
                </div>
                <div className="item-stats">
                  {statsToLines(item.stats).map((line) => (
                    <div key={line}>{line}</div>
                  ))}
                </div>
                <button className="tiny-button" type="button" onClick={() => session.withdrawStashItem(item.id)}>
                  Withdraw
                </button>
              </article>
            ))}
            {!meta.stash.length ? <div className="empty-state">No stash items saved yet.</div> : null}
          </div>
        </section>
      </div>
    </Modal>
  );
};
