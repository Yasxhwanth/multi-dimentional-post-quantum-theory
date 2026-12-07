/**
 * High-reliability browser chrome & status bar color synchronization.
 * Supports iOS Safari (light & dark mode), Android Chrome, and modern webview environments.
 */
export function setBrowserThemeColor(color: string): void {
  if (typeof document === 'undefined') return;

  try {
    // 1. Set root documentElement background so Safari's address bar sampling picks it up
    document.documentElement.style.backgroundColor = color;

    // 2. Remove all existing theme-color meta elements to force WebKit to re-sample
    const existingMetas = document.querySelectorAll(
      'meta[name="theme-color"], meta[name="msapplication-navbutton-color"], meta[name="apple-mobile-web-app-status-bar-style"]'
    );
    existingMetas.forEach((el) => el.remove());

    // 3. Re-inject standard theme-color
    const defaultMeta = document.createElement('meta');
    defaultMeta.name = 'theme-color';
    defaultMeta.content = color;
    document.head.appendChild(defaultMeta);

    // 4. Re-inject for dark mode preference (crucial for iOS & Android in Dark Mode)
    const darkMeta = document.createElement('meta');
    darkMeta.name = 'theme-color';
    darkMeta.media = '(prefers-color-scheme: dark)';
    darkMeta.content = color;
    document.head.appendChild(darkMeta);

    // 5. Re-inject for light mode preference
    const lightMeta = document.createElement('meta');
    lightMeta.name = 'theme-color';
    lightMeta.media = '(prefers-color-scheme: light)';
    lightMeta.content = color;
    document.head.appendChild(lightMeta);

    // 6. Microsoft mobile navigation bar color
    const msMeta = document.createElement('meta');
    msMeta.name = 'msapplication-navbutton-color';
    msMeta.content = color;
    document.head.appendChild(msMeta);
  } catch (err) {
    console.debug('[ThemeColorSync] Could not update theme color:', err);
  }
}
