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
      isDark: false, 

      toggleDark: () =>
        set((state) => {
          const newIsDark = !state.isDark;
          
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
      name: "lumeno-theme-storage", 
    }
  )
);

