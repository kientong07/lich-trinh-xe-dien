// PWA Service Worker Registration & Update Checker (uses APP_VERSION from js/config.js)

async function checkForAppUpdate(manual = false) {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (data && data.version && data.version !== APP_VERSION) {
      document.getElementById('pwa-update-title').textContent = `Đã có bản v${data.version}`;
      document.getElementById('pwa-update-notes').textContent = data.notes || 'Chạm Cập nhật để tải bản mới (dữ liệu vẫn giữ nguyên).';
      document.getElementById('pwa-update-banner').classList.remove('hidden');
    } else if (manual && typeof showToast === 'function') {
      showToast(`Bạn đang dùng bản mới nhất (v${APP_VERSION})`);
    }
  } catch (err) {
    if (manual && typeof showToast === 'function') {
      showToast('Không kiểm tra được cập nhật khi ngoại tuyến');
    }
  }
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            checkForAppUpdate(false);
          }
        });
      });
    }).catch(() => {});
    checkForAppUpdate(false);
  });
}

document.getElementById('check-update-btn')?.addEventListener('click', async () => {
  const btn = document.getElementById('check-update-btn');
  const ic = btn?.querySelector('svg, i');
  ic?.classList.add('animate-spin');
  try { await checkForAppUpdate(true); } finally { setTimeout(() => ic?.classList.remove('animate-spin'), 450); }
});
document.getElementById('pwa-reload-btn')?.addEventListener('click', async () => {
  if ('serviceWorker' in navigator) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg && reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
  }
  window.location.reload();
});
