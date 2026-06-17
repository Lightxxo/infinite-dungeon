import { create } from 'zustand';

export type ModalName = 'inventory' | 'skills' | 'campfire' | null;

type UiStore = {
  modal: ModalName;
  setModal: (modal: ModalName) => void;
};

export const useUiStore = create<UiStore>((set) => ({
  modal: null,
  setModal: (modal) => set({ modal }),
}));
