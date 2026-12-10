import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { AuthUser } from '../types/api';
import { configureApiClientAuth } from '../lib/apiClient';

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  mustChangePassword: boolean;
  setSession: (payload: {
    token: string;
    user: AuthUser;
    mustChangePassword?: boolean;
  }) => void;
  updateToken: (token: string) => void;
  updateUser: (patch: Partial<AuthUser>) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      mustChangePassword: false,
      setSession: ({ token, user, mustChangePassword = false }) =>
        set({ token, user, mustChangePassword }),
      updateToken: (token) => set({ token }),
      updateUser: (patch) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...patch } : state.user,
        })),
      logout: () =>
        set({
          token: null,
          user: null,
          mustChangePassword: false,
        }),
    }),
    {
      name: 'tk-pwa-auth-store',
    }
  )
);

configureApiClientAuth({
  getToken: () => useAuthStore.getState().token,
  onUnauthorized: () => {
    useAuthStore.getState().logout();
  },
});
