// Applies the saved theme before first paint (CCAF does the same in its page <head>).
export const THEME_SCRIPT =
  "try{document.documentElement.dataset.theme=localStorage.getItem('advocate-theme')||'light'}catch(e){}";
