import type { GameSession } from '../../game/core/gameSession';
import { useRunStore } from '../../state/useRunStore';
import { Modal } from '../shared/Modal';

type SkillTreeModalProps = {
  session: GameSession;
  onClose: () => void;
};

export const SkillTreeModal = ({ session, onClose }: SkillTreeModalProps) => {
  const run = useRunStore();
  const nodes = session.getSkillNodeDetails();

  return (
    <Modal title="Passive Skill Tree" onClose={onClose}>
      <div className="skill-tree-summary">
        <div>
          <strong>{run.player.skillPoints}</strong>
          <span> skill points available</span>
        </div>
        <div className="muted">Each node changes combat behavior or fixes a real weakness. No filler nodes.</div>
      </div>

      <div className="skill-tree-board">
        <svg className="skill-tree-lines" viewBox="0 0 700 650" preserveAspectRatio="none" aria-hidden="true">
          {nodes.flatMap((node) =>
            node.requires.map((requiredId) => {
              const previous = nodes.find((entry) => entry.id === requiredId);
              if (!previous) {
                return null;
              }
              const unlocked = run.player.unlockedSkills.includes(node.id) && run.player.unlockedSkills.includes(previous.id);
              return (
                <line
                  key={`${node.id}-${previous.id}`}
                  x1={previous.x + 44}
                  y1={previous.y + 44}
                  x2={node.x + 44}
                  y2={node.y + 44}
                  stroke={unlocked ? '#f7cf72' : 'rgba(255,255,255,0.14)'}
                  strokeWidth="4"
                />
              );
            }),
          )}
        </svg>

        {nodes.map((node) => {
          const unlocked = run.player.unlockedSkills.includes(node.id);
          const available = node.requires.every((requiredId) => run.player.unlockedSkills.includes(requiredId));
          return (
            <button
              key={node.id}
              className={`skill-node ${unlocked ? 'unlocked' : available ? 'available' : ''}`}
              type="button"
              style={{ left: node.x, top: node.y }}
              onClick={() => session.allocateSkill(node.id)}
            >
              <strong>{node.name}</strong>
              <span>{node.description}</span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
};
