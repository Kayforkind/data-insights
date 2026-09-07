/**
 * Inline boot so the first paint matches the theme (avoids a flash).
 * Dark is the default — the institute at night — unless the visitor has
 * explicitly chosen the institute by day.
 */
export const THEME_BOOT_SCRIPT =
  '(function(){try{if(localStorage.getItem("di-theme")!=="light")document.documentElement.classList.add("dark")}catch(e){}})();';
