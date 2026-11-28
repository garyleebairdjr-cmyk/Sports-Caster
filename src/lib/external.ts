/** Open a URL in the system browser (Tauri) or a new tab (web). */
export async function openExternal(url: string) {
  if ('__TAURI_INTERNALS__' in window) {
    try {
      const { openUrl } = await import('@tauri-apps/plugin-opener');
      await openUrl(url);
      return;
    } catch {
      /* fall back */
    }
  }
  window.open(url, '_blank', 'noopener');
}
