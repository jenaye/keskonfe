// Runs BEFORE paint to apply theme (prevents flash of wrong theme).
// Reads localStorage, falls back to OS preference, then to light.
(function () {
  try {
    var saved = localStorage.getItem('keskonfe:theme');
    var theme = saved;
    if (theme !== 'light' && theme !== 'dark') {
      theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
    }
    document.documentElement.setAttribute('data-theme', theme);
  } catch (_) {
    // localStorage can throw in private mode / disabled storage — ignore silently.
    document.documentElement.setAttribute('data-theme', 'light');
  }
})();
