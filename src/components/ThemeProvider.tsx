"use client";

import { createContext, useCallback, useContext, useMemo, useState, useEffect, type ReactNode } from "react";
import { readTheme, writeTheme, type ThemeName } from "@/lib/prefs";

type ThemeContextValue = {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeClass(theme: ThemeName): void {
  const root = document.documentElement;
  switch (theme) {
    case "dark":
      root.classList.add("dark");
      break;
    case "light":
      root.classList.remove("dark");
      break;
    default: {
      const _never: never = theme;
      void _never;
    }
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Dark is the default — the institute at night (visual plan Part II).
  const [theme, setThemeState] = useState<ThemeName>("dark");

  useEffect(() => {
    const stored = readTheme();
    setThemeState(stored);
    applyThemeClass(stored);
  }, []);

  const setTheme = useCallback((next: ThemeName) => {
    setThemeState(next);
    writeTheme(next);
    applyThemeClass(next);
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
