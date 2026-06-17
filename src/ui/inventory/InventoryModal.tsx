import type { ReactNode } from 'react';
import type { GameSession } from '../../game/core/gameSession';
import type { ItemInstance } from '../../game/core/types';
import { statsToLines } from '../../game/core/utils';
import { useMetaStore } from '../../state/useMetaStore';
import { useRunStore } from '../../state/useRunStore';
import { Modal } from '../shared/Modal';

type InventoryModalProps = {
  session: GameSession;
  onClose: () => void;
};

const ItemCard = ({
  item,
  actions,
}: {
  item: ItemInstance;
  actions: ReactNode;
}) => {
  return (
    <article className="item-card" style={{ borderColor: item.color }}>
      <div className="item-header">
        <strong style={{ color: item.color }}>{item.name}</strong>
        <span>Lv {item.levelRequirement}</span>
      </div>
      <div className="muted small-copy">{item.description}</div>
      <div className="item-stats">
        {statsToLines(item.stats).map((line) => (
          <div key={line}>{line}</div>
        ))}
        {item.affixes.map((affix) => (
          <div key={affix.id}>{affix.description}</div>
        ))}
      </div>
      <div className="item-actions">{actions}</div>
    </article>
  );
};

export const InventoryModal = ({ session, onClose }: InventoryModalProps) => {
  const run = useRunStore();
  const meta = useMetaStore();

  return (
    <Modal title="Inventory" onClose={onClose}>
      <div className="inventory-layout">
        <section>
          <p className="eyebrow">Equipped</p>
          <div className="equipment-grid">
            {Object.entries(run.player.equipment).map(([slot, item]) => (
              <div key={slot} className="equipment-slot">
                <span className="slot-label">{slot}</span>
                {item ? (
                  <ItemCard
                    item={item}
                    actions={
                      <button className="tiny-button" type="button" onClick={() => session.unequip(slot as 'weapon' | 'helm' | 'chest' | 'ring' | 'charm')}>
                        Unequip
                      </button>
                    }
                  />
                ) : (
                  <div className="empty-state">Empty</div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section>
          <p className="eyebrow">Backpack {run.player.inventory.length}/{run.inventoryCapacity}</p>
          <div className="item-list">
            {run.player.inventory.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                actions={
                  <>
                    {item.slot === 'consumable' ? (
                      <button className="tiny-button" type="button" onClick={() => session.useConsumable(item.id)}>
                        Use
                      </button>
                    ) : (
                      <button className="tiny-button" type="button" onClick={() => session.equipItem(item.id)}>
                        Equip
                      </button>
                    )}
                    {run.campfire.active ? (
                      <>
                        <button className="tiny-button subtle" type="button" onClick={() => session.stashItem(item.id)}>
                          Stash
                        </button>
                        <button className="tiny-button subtle" type="button" onClick={() => session.sellInventoryItem(item.id)}>
                          Sell
                        </button>
                      </>
                    ) : null}
                  </>
                }
              />
            ))}
            {!run.player.inventory.length ? <div className="empty-state">No items in the pack yet.</div> : null}
          </div>
        </section>

        <section>
          <p className="eyebrow">Meta</p>
          <div className="meta-column">
            <div>Gold: {meta.gold}</div>
            <div>Persistent stash: {meta.stash.length}/24</div>
            <div className="muted">Gold persists between runs. Inventory does not.</div>
          </div>
        </section>
      </div>
    </Modal>
  );
};
