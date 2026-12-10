import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { fetchMobileMenus } from '../services/menuService';
import { DynamicMenuItem } from '../types/api';

interface MenuState {
  information: DynamicMenuItem[];
  other: DynamicMenuItem[];
  hasLoadedOnce: boolean;
  isLoading: boolean;
  errorMessage: string | null;
  lastFetchedAt: number | null;
  loadMenus: (options?: { force?: boolean }) => Promise<void>;
  reset: () => void;
}

let inFlightMenuPromise: Promise<void> | null = null;

export const useMenuStore = create<MenuState>()(
  persist(
    (set, get) => ({
      information: [],
      other: [],
      hasLoadedOnce: false,
      isLoading: false,
      errorMessage: null,
      lastFetchedAt: null,

      reset: () => {
        inFlightMenuPromise = null;
        set({
          information: [],
          other: [],
          hasLoadedOnce: false,
          isLoading: false,
          errorMessage: null,
          lastFetchedAt: null,
        });
      },

      loadMenus: async (options) => {
        const force = Boolean(options?.force);
        const state = get();
        const isFresh =
          state.hasLoadedOnce &&
          state.lastFetchedAt !== null &&
          Date.now() - state.lastFetchedAt < 2 * 60 * 1000;

        if (!force && isFresh && (state.information.length > 0 || state.other.length > 0)) {
          return;
        }

        if (inFlightMenuPromise) {
          return inFlightMenuPromise;
        }

        if (!state.hasLoadedOnce) {
          set({ isLoading: true, errorMessage: null });
        } else {
          set({ errorMessage: null });
        }

        inFlightMenuPromise = fetchMobileMenus()
          .then((res) => {
            set({
              information: res.information,
              other: res.other,
              hasLoadedOnce: true,
              isLoading: false,
              errorMessage: null,
              lastFetchedAt: Date.now(),
            });
          })
          .catch((err) => {
            set({
              isLoading: false,
              errorMessage:
                err instanceof Error ? err.message : 'Gagal memuat menu dari server.',
            });
          })
          .finally(() => {
            inFlightMenuPromise = null;
          });

        return inFlightMenuPromise;
      },
    }),
    {
      name: 'tk-pwa-menu-store-v2',
      partialize: (state) => ({
        information: state.information,
        other: state.other,
        hasLoadedOnce: state.hasLoadedOnce,
        lastFetchedAt: state.lastFetchedAt,
      }),
    }
  )
);
