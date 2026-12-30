import { create } from 'zustand';

/** Things about the current visit that are not worth remembering. */
export const useView = create<{ wide: boolean; toggleWide: () => void }>()((set) => ({
  /** Only the street, no panel beside it. */
  wide: false,
  toggleWide: () => set((s) => ({ wide: !s.wide })),
}));
