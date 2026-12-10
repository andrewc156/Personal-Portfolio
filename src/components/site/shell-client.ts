import { initFocusRestore } from './focus-restore';
import { initSettingsPanel } from './settings';
import { initThemeToggle } from './theme';

initThemeToggle();
if (document.querySelector('[data-hero]:not([data-hero-ready])')) {
  document.addEventListener('hero:ready', initSettingsPanel, { once: true });
} else {
  initSettingsPanel();
}
initFocusRestore();
