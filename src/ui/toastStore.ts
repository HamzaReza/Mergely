import { create } from 'zustand';

interface ToastState {
  message: string | null;
  id: number;
  show: (message: string) => void;
  clear: (id: number) => void;
}

export const useToast = create<ToastState>((set) => ({
  message: null,
  id: 0,
  show: (message) => set((s) => ({ message, id: s.id + 1 })),
  clear: (id) => set((s) => (s.id === id ? { message: null } : s)),
}));

export function showToast(message: string): void {
  useToast.getState().show(message);
}
