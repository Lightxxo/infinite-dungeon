import type { PropsWithChildren, ReactNode } from 'react';

type ModalProps = PropsWithChildren<{
  title: string;
  onClose: () => void;
  actions?: ReactNode;
}>;

export const Modal = ({ title, onClose, actions, children }: ModalProps) => {
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <header className="modal-header">
          <div>
            <p className="eyebrow">Infinite Dungeon</p>
            <h2>{title}</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {actions ? <footer className="modal-footer">{actions}</footer> : null}
      </section>
    </div>
  );
};
