// PWA Service Worker Registration & Update Checker (uses APP_VERSION from js/config.js)

// Clean temporary cache-bust query param after an update reload
try {
  const curUrl = new URL(window.location.href);
  if (curUrl.searchParams.has('_upd')) {
    curUrl.searchParams.delete('_upd');
    window.history.replaceState({}, document.title, curUrl.pathname + curUrl.search + curUrl.hash);
  }
} catch (e) {}

let latestRemoteVersion = '';

async function checkForAppUpdate(manual = false) {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (data && data.version && data.version !== APP_VERSION) {
      latestRemoteVersion = String(data.version);
      document.getElementById('pwa-update-title').textContent = `Đã có bản v${data.version}`;
      document.getElementById('pwa-update-notes').textContent = data.notes || 'Chạm Cập nhật để tải bản mới (dữ liệu vẫn giữ nguyên).';
      document.getElementById('pwa-update-banner').classList.remove('hidden');
      // Proactively check for updated Service Worker in the background
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then((reg) => reg?.update().catch(() => {})).catch(() => {});
      }
    } else {
      document.getElementById('pwa-update-banner')?.classList.add('hidden');
      if (manual && typeof showToast === 'function') {
        showToast(`Bạn đang dùng bản mới nhất (v${APP_VERSION})`);
      }
    }
  } catch (err) {
    if (manual && typeof showToast === 'function') {
      showToast('Không kiểm tra được cập nhật khi ngoại tuyến');
    }
  }
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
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
  const btn = document.getElementById('pwa-reload-btn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Đang cập nhật...';
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.update().catch(() => {});
        const installing = reg.installing;
        if (installing) {
          await new Promise((resolve) => {
            const t = setTimeout(resolve, 4500);
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' || installing.state === 'activated' || installing.state === 'redundant') {
                clearTimeout(t);
                resolve();
              }
            });
          });
        }
        if (reg.waiting) {
          const ctrlChanged = new Promise((resolve) => {
            const t = setTimeout(resolve, 2500);
            navigator.serviceWorker.addEventListener('controllerchange', () => {
              clearTimeout(t);
              resolve(true);
            }, { once: true });
          });
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          await ctrlChanged;
        }
      }
    }

    // Clear stale app shell caches (keep localStorage trip data, CDN cache, and freshly precached target version intact)
    if ('caches' in window) {
      const targetCache = latestRemoteVersion ? `tet-roadtrip-v${latestRemoteVersion}` : '';
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith('tet-roadtrip-v') && k !== targetCache)
          .map((k) => caches.delete(k))
      );
    }
  } catch (e) {}

  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set('_upd', String(Date.now()));
  window.location.replace(nextUrl.toString());
});
