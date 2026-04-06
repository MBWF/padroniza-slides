import { create } from 'zustand';

type Step = 1 | 2 | 3;

interface StandardizerState {
  step: Step;
  materialId: string | null;
  setStep: (step: Step) => void;
  setMaterialId: (id: string) => void;
  reset: () => void;
}

export const useStandardizerStore = create<StandardizerState>((set) => ({
  step: 1,
  materialId: null,
  setStep: (step) => set({ step }),
  setMaterialId: (id) => set({ materialId: id }),
  reset: () => set({ step: 1, materialId: null }),
}));
