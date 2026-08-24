import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ThemeState {
  isDark: boolean;
  toggleDark: () => void;
  setDark: (isDark: boolean) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      isDark: false, // Default light mode

      toggleDark: () =>
        set((state) => {
          const newIsDark = !state.isDark;
          // Langsung aplikasikan class 'dark' ke root HTML supaya Tailwind bisa bereaksi
          if (typeof document !== "undefined") {
            if (newIsDark) {
              document.documentElement.classList.add("dark");
            } else {
              document.documentElement.classList.remove("dark");
            }
          }
          return { isDark: newIsDark };
        }),

      setDark: (isDark) =>
        set(() => {
          if (typeof document !== "undefined") {
            if (isDark) {
              document.documentElement.classList.add("dark");
            } else {
              document.documentElement.classList.remove("dark");
            }
          }
          return { isDark };
        }),
    }),
    {
      name: "lumeno-theme-storage", // Disimpan di localStorage agar mode gak kereset saat refresh
    }
  )
);
