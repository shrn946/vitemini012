// Puts the night theme on before the page is drawn, so there is no bright flash. The switch is in src/Site.tsx.
// The admin app has its own dark button.
if (!/^\/login(\.html$|\/|$)/.test(location.pathname) && !new URLSearchParams(location.search).has('facebook')) {
  try { document.documentElement.classList.toggle('night', localStorage.getItem('night') === '1'); } catch { /* storage is blocked: stay in day mode */ }
}
