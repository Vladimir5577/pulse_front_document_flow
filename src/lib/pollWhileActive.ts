/**
 * Первый вызов сразу, дальше только пока вкладка видима и пользователь
 * недавно кликал/печатал. Простой setInterval при простое только шумит в Network.
 */
export function startActivePoll(tick: () => void, ms: number): () => void {
  let lastActive = Date.now();
  const bump = () => {
    lastActive = Date.now();
  };

  tick();
  const id = window.setInterval(() => {
    if (document.visibilityState === 'hidden' || Date.now() - lastActive >= ms) return;
    tick();
  }, ms);

  const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    bump();
    tick();
  };

  window.addEventListener('pointerdown', bump);
  window.addEventListener('keydown', bump);
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    window.clearInterval(id);
    window.removeEventListener('pointerdown', bump);
    window.removeEventListener('keydown', bump);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
