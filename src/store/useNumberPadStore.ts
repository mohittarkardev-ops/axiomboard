import { create } from "zustand";

export interface NumberPadAnchorRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export interface NumberPadSession {
  id: string;
  label: string;
  symbol?: string;
  unit?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  precision: number;
  accentColor?: string;
  anchorRect?: NumberPadAnchorRect;
  onApply: (next: number) => void;
  onCommit?: (finalValue: number) => void;
}

interface NumberPadStoreState {
  session: NumberPadSession | null;
  openNumberPad: (session: NumberPadSession) => void;
  closeNumberPad: () => void;
}

export const useNumberPadStore = create<NumberPadStoreState>((set) => ({
  session: null,
  openNumberPad: (session) => set({ session }),
  closeNumberPad: () => set({ session: null }),
}));
