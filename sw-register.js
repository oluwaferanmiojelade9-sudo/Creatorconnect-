if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/Creatorconnect-/service-worker.js')
      .catch(err => console.warn('SW registration failed:', err));
  });
}
