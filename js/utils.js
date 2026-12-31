// Formatting, Date/Time, Toast Notifications & Icon Helpers

let toastTimer = null;
let toastUndoHandler = null;
function showToast(msg, options = {}) {
  const el = document.getElementById('toast');
  const txt = document.getElementById('toast-text');
  const undoBtn = document.getElementById('toast-undo-btn');
  txt.textContent = msg;
  el.classList.remove('t-toast-enter');
  void el.offsetWidth;
  el.classList.add('t-toast-enter');
  if (undoBtn) {
    if (typeof options.onUndo === 'function') {
      toastUndoHandler = options.onUndo;
      undoBtn.textContent = options.undoLabel || 'Hoàn tác';
      undoBtn.classList.remove('hidden');
      el.classList.add('pointer-events-auto');
    } else {
      toastUndoHandler = null;
      undoBtn.classList.add('hidden');
      el.classList.remove('pointer-events-auto');
    }
  }
  el.classList.remove('opacity-0', 'pointer-events-none');
  el.classList.add('opacity-100');
  if (toastTimer) clearTimeout(toastTimer);
  const duration = options.duration || (typeof options.onUndo === 'function' ? 4500 : 2400);
  const prog = document.getElementById('toast-progress');
  if (prog) {
    prog.style.setProperty('--toast-life', `${duration}ms`);
    prog.classList.remove('is-draining');
    void prog.offsetWidth;
    prog.classList.add('is-draining');
  }
  toastTimer = setTimeout(() => {
    el.classList.remove('opacity-100', 'pointer-events-auto', 't-toast-enter');
    el.classList.add('opacity-0', 'pointer-events-none');
    toastUndoHandler = null;
    if (undoBtn) undoBtn.classList.add('hidden');
  }, duration);
}

document.getElementById('toast-undo-btn')?.addEventListener('click', () => {
  if (typeof toastUndoHandler === 'function') {
    const fn = toastUndoHandler;
    toastUndoHandler = null;
    fn();
    const el = document.getElementById('toast');
    el?.classList.remove('opacity-100', 'pointer-events-auto', 't-toast-enter');
    el?.classList.add('opacity-0', 'pointer-events-none');
    document.getElementById('toast-undo-btn')?.classList.add('hidden');
    if (toastTimer) clearTimeout(toastTimer);
  }
});

function formatNumber(n) {
  const num = Number(n) || 0;
  return num.toLocaleString('vi-VN');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statusClasses(status) {
  if (status === 'Hoàn thành') return 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100';
  if (status === 'Đang đi') return 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100';
  return 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200/70';
}

function phaseBadgeClasses(phase) {
  if (phase === 'Lượt đi') return 'bg-orange-50 text-orange-800 border-orange-200';
  if (phase === 'Tại điểm đến' || phase === 'Ở quê') return 'bg-rose-50 text-rose-700 border-rose-200';
  return 'bg-sky-50 text-sky-800 border-sky-200';
}

function parseHHMM(str) {
  if (!str || typeof str !== 'string') return null;
  const m = str.match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  if (isNaN(h) || isNaN(min) || h > 23 || min > 59) return null;
  return h * 60 + min;
}

function formatHHMM(totalMins) {
  if (totalMins === null || totalMins === undefined || isNaN(totalMins)) return '—';
  const normalized = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  const dayShift = totalMins >= 1440 ? ' (+1 ngày)' : '';
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}${dayShift}`;
}

function formatDuration(mins) {
  const m = Math.max(0, Math.round(mins || 0));
  if (m === 0) return '0p';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}p`;
  if (rem === 0) return `${h}h`;
  return `${h}h${String(rem).padStart(2, '0')}p`;
}

function getCurrentHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function formatVietnameseDateFromISO(isoStr) {
  const m = String(isoStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (Number.isNaN(dt.getTime())) return '';
  const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${days[dt.getDay()]}, ${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}/${y}`;
}

function parseISOFromVietnameseDate(str) {
  const s = String(str || '').trim();
  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const vn = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (vn) {
    return `${vn[3]}-${String(vn[2]).padStart(2, '0')}-${String(vn[1]).padStart(2, '0')}`;
  }
  return '';
}

function parseBatteryValue(v) {
  return (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) ? Number(v) : null;
}

function getCpBatteryArrive(cp) {
  if (!cp) return null;
  const arr = parseBatteryValue(cp.batteryArrive);
  return arr !== null ? arr : parseBatteryValue(cp.batteryPct);
}

function getCpBatteryDepart(cp) {
  return cp ? parseBatteryValue(cp.batteryDepart) : null;
}

function getCpTargetBattery(cp, includeDefault = false) {
  if (!cp) return null;
  const target = parseBatteryValue(cp.targetBattery);
  if (target !== null) return target;
  return (includeDefault && (cp.type === 'charge' || cp.type === 'lunch')) ? 100 : null;
}

function refreshIcons(root) {
  if (window.lucide) {
    try {
      if (root && root instanceof Element) {
        lucide.createIcons({ root });
      } else {
        lucide.createIcons();
      }
    } catch (e) {
      lucide.createIcons();
    }
  }
  scheduleAutoMarquee();
}

let _marqueeRafId = null;
function scheduleAutoMarquee() {
  if (_marqueeRafId !== null) return;
  _marqueeRafId = requestAnimationFrame(() => {
    _marqueeRafId = null;
    applyAutoMarquees(document);
  });
}

function applyAutoMarquees(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  const candidates = root.querySelectorAll('.marquee-box, .truncate');
  candidates.forEach(el => {
    if (el.id === 'toast-text' || el.closest('#toast')) return;
    if (el.hasAttribute('data-no-marquee') || el.closest('[data-no-marquee]')) return;
    if (el.offsetParent === null || el.clientWidth <= 0) return;
    if (el.querySelector('.truncate, .marquee-box, svg, i[data-lucide], button, a, input, select, textarea')) return;

    let track = el.querySelector(':scope > .marquee-track');
    if (track) {
      const overflow = Math.ceil(track.scrollWidth - el.clientWidth);
      if (overflow > 3) {
        const nextShift = `-${overflow + 8}px`;
        const durSec = Math.max(5.5, Math.min(18, Math.round(overflow / 24) + 4.5));
        const nextDur = `${durSec}s`;
        if (track.style.getPropertyValue('--marquee-shift') !== nextShift) {
          track.style.setProperty('--marquee-shift', nextShift);
        }
        if (track.style.getPropertyValue('--marquee-dur') !== nextDur) {
          track.style.setProperty('--marquee-dur', nextDur);
        }
        if (!el.classList.contains('is-marquee')) {
          el.classList.add('is-marquee');
        }
      } else if (el.classList.contains('is-marquee')) {
        el.classList.remove('is-marquee');
        track.style.removeProperty('--marquee-shift');
        track.style.removeProperty('--marquee-dur');
      }
      return;
    }

    const overflow = Math.ceil(el.scrollWidth - el.clientWidth);
    if (overflow <= 3) return;

    track = document.createElement('span');
    track.className = 'marquee-track';
    while (el.firstChild) {
      track.appendChild(el.firstChild);
    }
    el.appendChild(track);
    const realOverflow = Math.ceil(track.scrollWidth - el.clientWidth);
    if (realOverflow > 3) {
      const durSec = Math.max(5.5, Math.min(18, Math.round(realOverflow / 24) + 4.5));
      track.style.setProperty('--marquee-shift', `-${realOverflow + 8}px`);
      track.style.setProperty('--marquee-dur', `${durSec}s`);
      el.classList.add('is-marquee');
    }
  });
}

const _kpiCounterState = {};
function animateCounterText(elId, targetNum, formatter) {
  const el = document.getElementById(elId);
  if (!el) return;
  const endVal = Math.round(Number(targetNum) || 0);
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prevVal = _kpiCounterState[elId];
  _kpiCounterState[elId] = endVal;
  if (reduceMotion || prevVal === undefined || prevVal === endVal) {
    el.textContent = formatter(endVal);
    scheduleAutoMarquee();
    return;
  }
  const startVal = prevVal;
  const startTs = performance.now();
  const dur = 360;
  function tick(now) {
    const t = Math.min(1, (now - startTs) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    const cur = Math.round(startVal + (endVal - startVal) * eased);
    el.textContent = formatter(cur);
    if (t < 1) requestAnimationFrame(tick);
    else scheduleAutoMarquee();
  }
  requestAnimationFrame(tick);
}
