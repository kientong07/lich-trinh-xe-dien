// Theme (Dark Mode), Multi-Trip Switcher, Car Mode (Android Box), Quick Expense & Mobile Header Menu

const THEME_STORAGE_KEY = 'tet2027_vf6_theme_v1';
const TRIPS_STORAGE_KEY = 'tet2027_vf6_trips_v1';

// =========================================================
// 1. Dark / Night Driving Mode
// =========================================================
function applyTheme(theme, persist = true) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  state.theme = mode;
  document.documentElement.setAttribute('data-theme', mode);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', mode === 'dark' ? '#141311' : '#064e3b');

  const btn = document.getElementById('btn-toggle-theme');
  if (btn) {
    const isDark = mode === 'dark';
    btn.setAttribute('title', isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang chế độ Ban đêm');
    btn.setAttribute('aria-label', isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang chế độ Ban đêm');
    btn.innerHTML = `<i data-lucide="${isDark ? 'sun' : 'moon'}" class="w-3.5 h-3.5 ${isDark ? 'text-amber-400' : 'text-stone-600'}"></i>`;
    refreshIcons(btn);
  }

  if (persist) {
    try { localStorage.setItem(THEME_STORAGE_KEY, mode); } catch (e) {}
  }
}

function initTheme() {
  let saved = 'light';
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') {
      saved = raw;
    }
  } catch (e) {}
  applyTheme(saved, false);
}

function toggleTheme() {
  const next = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next, true);
  showToast(next === 'dark' ? 'Đã bật chế độ Ban đêm' : 'Đã chuyển giao diện Sáng');
}

// =========================================================
// 1b. Vehicle Type Switch (EV ⚡ ⇄ Gas ⛽)
// =========================================================
function applyVehicleType(type, persist = true) {
  const mode = type === 'gas' ? 'gas' : 'ev';
  state.vehicleType = mode;
  document.documentElement.setAttribute('data-vehicle', mode);

  const sw = document.getElementById('btn-vehicle-switch');
  if (sw) {
    const isGas = mode === 'gas';
    sw.setAttribute('data-mode', mode);
    sw.setAttribute('aria-checked', isGas ? 'true' : 'false');
    sw.setAttribute('title', isGas
      ? 'Đang chọn: Xe xăng (ẩn mục pin/sạc) · Bấm để chuyển sang Xe điện'
      : 'Đang chọn: Xe điện · Bấm để chuyển sang Xe xăng');
  }

  const chargeLbl = document.getElementById('f-charge-label');
  if (chargeLbl) {
    chargeLbl.textContent = mode === 'gas' ? 'Điểm dừng & ăn uống dự kiến' : 'Điểm sạc & ăn trưa dự kiến';
  }
  const legAdvLbl = document.getElementById('leg-advanced-summary-label');
  if (legAdvLbl) {
    legAdvLbl.textContent = mode === 'gas'
      ? 'Tùy chọn thêm (trạng thái, chi phí, điểm dừng, ghi chú)'
      : 'Tùy chọn thêm (trạng thái, chi phí, điểm sạc, ghi chú)';
  }
  const expNoteInp = document.getElementById('exp-note');
  if (expNoteInp) {
    expNoteInp.placeholder = mode === 'gas'
      ? 'VD: Nạp ví VETC, Đổ xăng, Ăn trưa...'
      : 'VD: Nạp ví VETC, Sạc nhanh DC, Ăn trưa...';
  }
  const tripVehInp = document.getElementById('input-trip-vehicle');
  if (tripVehInp) {
    tripVehInp.placeholder = mode === 'gas'
      ? 'VD: Xe xăng · 7 chỗ (tự lái)'
      : 'VD: Xe điện (thực tế ~360 km)';
  }
  const cpActInp = document.getElementById('cp-activity');
  if (cpActInp) {
    cpActInp.placeholder = mode === 'gas' ? 'VD: Đổ xăng, ăn trưa, nghỉ ngơi...' : 'VD: Đang sạc 250kW, bé ngủ...';
  }
  const stayNoteInp = document.getElementById('stay-note');
  if (stayNoteInp) {
    stayNoteInp.placeholder = mode === 'gas'
      ? 'VD: Phòng gia đình có nôi bé, bãi đậu xe rộng, gần quán ăn...'
      : 'VD: Phòng gia đình có nôi bé, gần trạm sạc nhanh...';
  }
  const zaloItinLbl = document.getElementById('zalo-opt-itinerary-label');
  if (zaloItinLbl) {
    zaloItinLbl.textContent = mode === 'gas' ? 'Kèm tiến độ lộ trình' : 'Kèm lộ trình & hiệu suất pin';
  }

  if (mode === 'gas' && state.activeTab === 'chargers') {
    switchTab('itinerary');
  }

  const curExpCat = document.getElementById('exp-category')?.value || '';
  const nextExpCat = (mode === 'gas' && curExpCat === 'Sạc điện')
    ? 'Đổ xăng'
    : ((mode === 'ev' && curExpCat === 'Đổ xăng') ? 'Sạc điện' : (curExpCat || undefined));
  if (typeof renderExpenseCategoryChips === 'function') {
    renderExpenseCategoryChips(nextExpCat);
  }

  if (persist) {
    const list = Array.isArray(state.expenses) ? state.expenses : [];
    if (mode === 'gas' && state.expenseFilter === 'Sạc điện' && !list.some(e => e.category === 'Sạc điện')) {
      state.expenseFilter = 'all';
    } else if (mode === 'ev' && state.expenseFilter === 'Đổ xăng' && !list.some(e => e.category === 'Đổ xăng')) {
      state.expenseFilter = 'all';
    }
    saveState();
    renderKPIs();
    renderItinerary();
    renderExpenses();
    renderChecklist();
    const carModal = document.getElementById('car-mode-modal');
    if (carModal && !carModal.classList.contains('hidden')) renderCarMode();
  }

  requestAnimationFrame(() => updateNavSlidingPill(state.activeTab));
}

function toggleVehicleType() {
  const next = isGasMode() ? 'ev' : 'gas';
  applyVehicleType(next, true);
  showToast(next === 'gas' ? 'Chế độ Xe xăng · Đã ẩn các mục pin & trạm sạc' : 'Chế độ Xe điện · Đã bật theo dõi pin & trạm sạc');
}

// =========================================================
// 2. Mobile Header Overflow Menu
// =========================================================
function closeHeaderMoreMenu() {
  const menu = document.getElementById('header-more-menu');
  const btn = document.getElementById('btn-header-more');
  if (menu) menu.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function toggleHeaderMoreMenu() {
  const menu = document.getElementById('header-more-menu');
  const btn = document.getElementById('btn-header-more');
  if (!menu) return;
  const willOpen = menu.classList.contains('hidden');
  menu.classList.toggle('hidden', !willOpen);
  if (btn) btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
  if (willOpen) refreshIcons(menu);
}

// =========================================================
// 3. Quick Expense from Checkpoint / Next Milestone / Car Mode
// =========================================================
function detectSmartExpenseCategory(cp) {
  const gas = isGasMode();
  if (!cp) return gas ? 'Đổ xăng' : 'Sạc điện';
  const hay = normalizeVN(`${cp.name || ''} ${cp.activity || ''}`);
  if (gas) {
    if (/\b(xang|petrolimex|pvoil|do xang|cay xang|tram xang)\b/.test(hay)) return 'Đổ xăng';
  } else {
    if (cp.type === 'charge' || /\b(sac|vinfast|tram sac|tru sac|ev|dc)\b/.test(hay)) return 'Sạc điện';
  }
  if (cp.type === 'lunch' || /\b(an|com|pho|bun|quan|nha hang|cafe|ca phe|trua|toi|sang|buffet)\b/.test(hay)) return 'Ăn uống';
  if (/\b(vetc|thu phi|cau duong|bot|cao toc)\b/.test(hay)) return 'VETC / Cầu đường';
  if (cp.type === 'arrive' || /\b(khach san|hotel|resort|homestay|nha nghi)\b/.test(hay)) return 'Khách sạn';
  return gas ? 'Đổ xăng' : 'Sạc điện';
}

function openQuickExpenseForLeg(legId, cp = null) {
  closeCheckpointModal();
  closeCarMode();
  switchTab('expenses');
  resetExpenseForm();

  const legInp = document.getElementById('exp-leg');
  if (legInp) legInp.value = legId || '';
  populateExpenseLegSelect();

  const cat = detectSmartExpenseCategory(cp);
  renderExpenseCategoryChips(cat);

  const noteInp = document.getElementById('exp-note');
  if (noteInp && cp && cp.name) {
    noteInp.value = cp.name;
  }

  const form = document.getElementById('expense-form');
  if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => document.getElementById('exp-amount')?.focus(), 180);
  showToast(`Ghi chi tiêu: ${cat}`);
}

// =========================================================
// 4. Multi-Trip Switcher (Local Trips Store)
// =========================================================
let tripsStore = { activeTripId: '', trips: [] };
let _suppressTripSync = false;

function captureCurrentTripSnapshot(id) {
  return {
    id: id || state.activeTripId || `trip-${Date.now()}`,
    updatedAt: Date.now(),
    tripMeta: JSON.parse(JSON.stringify(state.tripMeta || DEFAULT_TRIP_META)),
    legs: JSON.parse(JSON.stringify(state.legs || [])),
    stays: JSON.parse(JSON.stringify(state.stays || [])),
    checklist: JSON.parse(JSON.stringify(state.checklist || [])),
    expenses: JSON.parse(JSON.stringify(state.expenses || [])),
    batteryPct: state.batteryPct,
    driveMode: state.driveMode,
    driveModeRanges: normalizeDriveModeRanges(state.driveModeRanges),
    vetcRatePerKm: state.vetcRatePerKm,
    vehicleType: state.vehicleType === 'gas' ? 'gas' : 'ev',
    loadedFileName: state.loadedFileName || ''
  };
}

function saveTripsStore() {
  try {
    localStorage.setItem(TRIPS_STORAGE_KEY, JSON.stringify(tripsStore));
  } catch (e) {}
  updateTripSwitcherBadge();
}

function updateTripSwitcherBadge() {
  const count = tripsStore.trips.length;
  const badge = document.getElementById('trip-count-badge');
  if (badge) {
    badge.textContent = String(count);
    badge.classList.toggle('hidden', count <= 1);
  }
}

function syncActiveTripToStore() {
  if (_suppressTripSync) return;
  if (!Array.isArray(tripsStore.trips)) tripsStore.trips = [];
  if (!state.activeTripId) {
    state.activeTripId = tripsStore.activeTripId || `trip-${Date.now()}`;
  }
  tripsStore.activeTripId = state.activeTripId;
  const snap = captureCurrentTripSnapshot(state.activeTripId);
  const idx = tripsStore.trips.findIndex(t => t.id === state.activeTripId);
  if (idx !== -1) tripsStore.trips[idx] = snap;
  else tripsStore.trips.unshift(snap);
  saveTripsStore();
}

function initTripsStore() {
  try {
    const raw = localStorage.getItem(TRIPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.trips) && parsed.trips.length > 0) {
        tripsStore = {
          activeTripId: parsed.activeTripId || parsed.trips[0].id,
          trips: parsed.trips
        };
        const active = tripsStore.trips.find(t => t.id === tripsStore.activeTripId) || tripsStore.trips[0];
        state.activeTripId = active.id;
        tripsStore.activeTripId = active.id;
        // Keep active trip aligned with whatever loadState() loaded from STORAGE_KEY
        syncActiveTripToStore();
        return;
      }
    }
  } catch (e) {}

  // First-time migration from single STORAGE_KEY
  const firstId = `trip-${Date.now()}`;
  state.activeTripId = firstId;
  tripsStore = {
    activeTripId: firstId,
    trips: [captureCurrentTripSnapshot(firstId)]
  };
  saveTripsStore();
}

function applyTripSnapshotToState(trip) {
  _suppressTripSync = true;
  state.activeTripId = trip.id;
  state.tripMeta = { ...DEFAULT_TRIP_META, ...(trip.tripMeta || {}) };
  state.legs = Array.isArray(trip.legs) ? JSON.parse(JSON.stringify(trip.legs)).map(ensureLegCheckpoints) : [];
  state.stays = Array.isArray(trip.stays) ? JSON.parse(JSON.stringify(trip.stays)) : [];
  state.checklist = Array.isArray(trip.checklist) ? JSON.parse(JSON.stringify(trip.checklist)) : [];
  state.expenses = Array.isArray(trip.expenses) ? JSON.parse(JSON.stringify(trip.expenses)) : [];
  state.batteryPct = typeof trip.batteryPct === 'number' ? trip.batteryPct : 85;
  state.driveMode = trip.driveMode || 'real360';
  state.driveModeRanges = normalizeDriveModeRanges(trip.driveModeRanges);
  state.vetcRatePerKm = typeof trip.vetcRatePerKm === 'number' ? trip.vetcRatePerKm : 1200;
  state.vehicleType = trip.vehicleType === 'gas' ? 'gas' : 'ev';
  state.loadedFileName = trip.loadedFileName || '';
  state.activePhase = 'all';
  state.expenseFilter = 'all';
  state.stayQuery = '';
  state.expandedLegs = {};
  state.expandedNotes = {};
  nextMilestoneInlineMode = null;
  loadedFileHandle = null;
  if (typeof closeStayDetailModal === 'function') closeStayDetailModal();
  _suppressTripSync = false;

  tripsStore.activeTripId = trip.id;
  applyVehicleType(state.vehicleType, false);
  saveState();
  renderTripMeta();
  renderKPIs();
  renderItinerary();
  renderEstimator();
  if (typeof renderChargers === 'function') renderChargers();
  if (typeof renderStays === 'function') renderStays();
  renderExpenses();
  renderChecklist();
}

function renderTripSwitcherList() {
  const host = document.getElementById('trip-switcher-list');
  if (!host) return;
  syncActiveTripToStore();

  host.innerHTML = tripsStore.trips.map(t => {
    const isActive = t.id === tripsStore.activeTripId;
    const title = (t.tripMeta && t.tripMeta.title) ? t.tripMeta.title : 'Chuyến đi chưa đặt tên';
    const badge = (t.tripMeta && t.tripMeta.badge) ? t.tripMeta.badge : '';
    const legs = Array.isArray(t.legs) ? t.legs : [];
    const totalKm = legs.reduce((s, l) => s + (Number(l.distance) || 0), 0);
    const doneLegs = legs.filter(l => l.status === 'Hoàn thành').length;
    const expCount = Array.isArray(t.expenses) ? t.expenses.length : 0;

    return `
      <div class="rounded-2xl border p-3 transition ${isActive ? 'bg-[#edf7ef] border-emerald-500 ring-2 ring-emerald-500/20' : 'bg-white border-stone-200/85 hover:border-stone-300'}">
        <div class="flex items-start justify-between gap-2">
          <button type="button" data-trip-switch="${escapeHtml(t.id)}" class="flex-1 min-w-0 text-left cursor-pointer">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-sm font-extrabold text-stone-900 truncate">${escapeHtml(title)}</span>
              ${isActive ? '<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shrink-0">Đang mở</span>' : ''}
            </div>
            ${badge ? `<div class="text-[11px] text-stone-500 mt-0.5 truncate">${escapeHtml(badge)}</div>` : ''}
            <div class="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-medium text-stone-600 tabular-nums">
              <span>${doneLegs}/${legs.length} chặng</span>
              <span>· ${formatNumber(totalKm)} km</span>
              <span>· ${expCount} khoản chi</span>
            </div>
          </button>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" data-trip-dup="${escapeHtml(t.id)}" title="Nhân bản chuyến đi" class="p-1.5 rounded-xl bg-white/80 hover:bg-emerald-100 text-stone-500 hover:text-emerald-800 border border-stone-200/80 transition cursor-pointer">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            </button>
            ${tripsStore.trips.length > 1 ? `<button type="button" data-trip-del="${escapeHtml(t.id)}" title="Xóa chuyến đi" class="p-1.5 rounded-xl bg-white/80 hover:bg-rose-100 text-stone-400 hover:text-rose-700 border border-stone-200/80 transition cursor-pointer">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>` : ''}
          </div>
        </div>
      </div>`;
  }).join('');

  refreshIcons(host);
}

function openTripSwitcherModal() {
  closeHeaderMoreMenu();
  renderTripSwitcherList();
  const m = document.getElementById('trip-switcher-modal');
  openModalAnimated(m);
  refreshIcons(m);
}

function closeTripSwitcherModal() {
  closeModalAnimated('trip-switcher-modal');
}

function switchToTrip(tripId) {
  if (tripId === tripsStore.activeTripId) {
    closeTripSwitcherModal();
    return;
  }
  syncActiveTripToStore();
  const target = tripsStore.trips.find(t => t.id === tripId);
  if (!target) return;
  applyTripSnapshotToState(target);
  closeTripSwitcherModal();
  showToast(`Đã chuyển sang "${target.tripMeta?.title || 'Chuyến đi'}"`);
}

function createNewTrip() {
  syncActiveTripToStore();
  const newTrip = {
    id: `trip-${Date.now()}`,
    updatedAt: Date.now(),
    tripMeta: { ...DEFAULT_TRIP_META },
    legs: [],
    stays: [],
    checklist: [],
    expenses: [],
    batteryPct: 85,
    driveMode: state.driveMode || 'real360',
    driveModeRanges: normalizeDriveModeRanges(state.driveModeRanges),
    vetcRatePerKm: state.vetcRatePerKm || 1200,
    vehicleType: state.vehicleType === 'gas' ? 'gas' : 'ev',
    loadedFileName: ''
  };
  tripsStore.trips.unshift(newTrip);
  applyTripSnapshotToState(newTrip);
  closeTripSwitcherModal();
  showToast('Đã tạo chuyến đi mới');
  openTripMetaModal();
}

function duplicateTrip(tripId) {
  syncActiveTripToStore();
  const idx = tripsStore.trips.findIndex(t => t.id === tripId);
  if (idx === -1) return;
  const clone = JSON.parse(JSON.stringify(tripsStore.trips[idx]));
  clone.id = `trip-${Date.now()}`;
  clone.updatedAt = Date.now();
  const origTitle = (clone.tripMeta && clone.tripMeta.title) ? clone.tripMeta.title : 'Chuyến đi';
  clone.tripMeta = { ...DEFAULT_TRIP_META, ...(clone.tripMeta || {}), title: `${origTitle} (Bản sao)` };
  clone.loadedFileName = '';
  tripsStore.trips.splice(idx + 1, 0, clone);
  saveTripsStore();
  renderTripSwitcherList();
  showToast(`Đã nhân bản "${origTitle}"`);
}

function deleteTripById(tripId) {
  if (tripsStore.trips.length <= 1) {
    showToast('Cần giữ lại ít nhất 1 chuyến đi');
    return;
  }
  const idx = tripsStore.trips.findIndex(t => t.id === tripId);
  if (idx === -1) return;
  const [removed] = tripsStore.trips.splice(idx, 1);
  const wasActive = tripsStore.activeTripId === tripId;
  if (wasActive) {
    applyTripSnapshotToState(tripsStore.trips[0]);
  } else {
    saveTripsStore();
  }
  renderTripSwitcherList();
  showToast(`Đã xóa "${removed.tripMeta?.title || 'Chuyến đi'}"`, {
    duration: 4500,
    undoLabel: 'Hoàn tác',
    onUndo: () => {
      tripsStore.trips.splice(Math.min(idx, tripsStore.trips.length), 0, removed);
      if (wasActive) {
        applyTripSnapshotToState(removed);
      } else {
        saveTripsStore();
      }
      renderTripSwitcherList();
      showToast('Đã khôi phục chuyến đi');
    }
  });
}

function handleImportJSONAsNewTripFile(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
      syncActiveTripToStore();
      const newTrip = {
        id: `trip-${Date.now()}`,
        updatedAt: Date.now(),
        tripMeta: { ...DEFAULT_TRIP_META, ...(parsed.tripMeta || {}) },
        legs: Array.isArray(parsed.legs) ? parsed.legs.map(ensureLegCheckpoints) : [],
        stays: Array.isArray(parsed.stays) ? parsed.stays.map((s, idx) => (typeof normalizeStay === 'function' ? normalizeStay(s, `stay-imp-${Date.now()}-${idx}`) : s)) : [],
        checklist: Array.isArray(parsed.checklist) ? parsed.checklist : [],
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
        batteryPct: typeof parsed.batteryPct === 'number' ? parsed.batteryPct : 85,
        driveMode: parsed.driveMode || 'real360',
        driveModeRanges: normalizeDriveModeRanges(parsed.driveModeRanges),
        vetcRatePerKm: typeof parsed.vetcRatePerKm === 'number' ? Math.round(parsed.vetcRatePerKm) : 1200,
        vehicleType: parsed.vehicleType === 'gas' ? 'gas' : 'ev',
        loadedFileName: file.name || ''
      };
      tripsStore.trips.unshift(newTrip);
      if (Array.isArray(parsed.chargers)) {
        chargersList = parsed.chargers.map((c, idx) => normalizeCharger(c, `chg-imp-${Date.now()}-${idx}`));
        saveChargers();
        renderChargers();
      }
      applyTripSnapshotToState(newTrip);
      closeTripSwitcherModal();
      showToast(`Đã nạp "${file.name}" thành chuyến đi mới`);
    } catch (err) {
      showToast('Tệp dữ liệu không hợp lệ');
    }
  };
  reader.readAsText(file);
}

// =========================================================
// 5. Car Mode (Android Box / Full-Screen Driving Dashboard)
// =========================================================
let carModeWakeLock = null;
let carModeClockTimer = null;
let carModeActionOpen = false;

async function acquireCarWakeLock() {
  try {
    if ('wakeLock' in navigator && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
      carModeWakeLock = await navigator.wakeLock.request('screen');
    }
  } catch (e) {}
}

function releaseCarWakeLock() {
  try {
    if (carModeWakeLock) {
      carModeWakeLock.release();
      carModeWakeLock = null;
    }
  } catch (e) {}
}

function renderCarMode() {
  const body = document.getElementById('car-mode-body');
  const clockEl = document.getElementById('car-mode-clock');
  if (clockEl) clockEl.textContent = getCurrentHHMM();
  if (!body) return;

  const target = getNextMilestoneTarget();
  if (!target) {
    body.innerHTML = `
      <div class="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4">
        <div class="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
          <i data-lucide="flag" class="w-8 h-8"></i>
        </div>
        <h2 class="text-2xl sm:text-3xl font-extrabold text-stone-100">Chưa có chặng đang chạy</h2>
        <p class="text-sm text-stone-400 max-w-md">Hãy nạp lịch trình hoặc tạo chặng mới để dùng Màn hình lái xe.</p>
      </div>`;
    refreshIcons(body);
    return;
  }

  const { leg, cp, idx, nextCp } = target;
  const m = computeLegMetrics(leg);
  const etaMins = m.cpETAs[idx];
  const estBat = m.cpEstBattery ? m.cpEstBattery[idx] : null;
  const isStopped = cp.status === 'active';
  const isStart = cp.type === 'start';
  const isArrive = cp.type === 'arrive';

  let actionType = 'arrive';
  let actionLabel = 'Đã đến mốc này';
  let statusBadge = 'Mốc tiếp theo';
  let badgeStyle = 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  if (isStart && cp.status === 'pending') {
    actionType = 'depart';
    actionLabel = 'Bắt đầu xuất phát';
    statusBadge = 'Chuẩn bị xuất phát';
    badgeStyle = 'bg-sky-500/20 text-sky-300 border-sky-500/40';
  } else if (isStopped) {
    actionType = 'depart';
    actionLabel = 'Xuất phát tiếp';
    statusBadge = 'Đang dừng tại mốc';
    badgeStyle = 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  } else if (isArrive) {
    actionType = 'arrive';
    actionLabel = 'Đã đến đích chặng';
    statusBadge = 'Đích đến chặng này';
  }

  const distToCp = Math.max(0, (Number(cp.kmFromStart) || 0) - (m.kmDone || 0));
  const distDisplay = distToCp > 0 ? `${formatNumber(distToCp)} km` : `Km ${formatNumber(cp.kmFromStart || 0)}`;
  const distSub = distToCp > 0 ? `Mốc Km ${formatNumber(cp.kmFromStart || 0)}` : `Tổng chặng ${formatNumber(leg.distance || 0)} km`;

  const multiInfo = buildRemainingGoogleMapsUrl(leg);
  const mapHref = cp.mapUrl
    || (cp.lat && cp.lng ? `https://www.google.com/maps?q=${cp.lat},${cp.lng}` : '')
    || (multiInfo.ok ? multiInfo.url : (leg.mapUrl || ''));

  const batColor = estBat === null
    ? 'text-stone-300'
    : (estBat < 20 ? 'text-rose-400' : (estBat < 35 ? 'text-amber-300' : 'text-emerald-400'));

  const defaultBat = actionType === 'depart'
    ? (cp.batteryDepart ?? cp.targetBattery ?? (isStart ? state.batteryPct : (estBat ?? 85)))
    : (cp.batteryArrive ?? estBat ?? state.batteryPct);
  const quickChips = actionType === 'depart' ? [80, 85, 90, 95, 100] : [15, 20, 30, 40, 50];

  const gas = isGasMode();

  body.innerHTML = `
    <div class="w-full max-w-2xl mx-auto flex-1 flex flex-col justify-between gap-4 sm:gap-5 py-2">
      <!-- Leg context & progress -->
      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2 text-xs sm:text-sm text-stone-400">
          <span class="font-semibold text-stone-200 truncate">${escapeHtml(leg.route)}</span>
          <span class="tabular-nums font-bold text-emerald-400 shrink-0">${m.progressPct}% · còn ${formatNumber(m.kmRemaining)} km</span>
        </div>
        <div class="h-2 w-full rounded-full bg-stone-800 overflow-hidden">
          <div class="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300" style="width:${m.progressPct}%"></div>
        </div>
      </div>

      <!-- Hero Next Checkpoint -->
      <div class="rounded-3xl bg-[#1d1b19] border border-stone-700/70 p-5 sm:p-7 space-y-4">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <span class="inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold ${badgeStyle}">
            <span class="w-2 h-2 rounded-full bg-current nm-pulse-dot"></span>
            <span>${statusBadge}</span>
          </span>
          ${nextCp ? `<span class="text-xs text-stone-400 truncate">Kế tiếp: <strong class="text-stone-200">${escapeHtml(nextCp.name)}</strong></span>` : ''}
        </div>

        <h2 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">${escapeHtml(cp.name)}</h2>

        <div class="grid ${gas ? 'grid-cols-2' : 'grid-cols-3'} gap-2.5 sm:gap-3 pt-1">
          <div class="rounded-2xl bg-[#272421] border border-stone-700/60 p-3 sm:p-4">
            <div class="text-[11px] sm:text-xs font-medium text-stone-400">Cự ly tới mốc</div>
            <div class="mt-1 text-xl sm:text-3xl font-extrabold text-white tabular-nums">${distDisplay}</div>
            <div class="text-[10.5px] text-stone-400 tabular-nums truncate mt-0.5">${distSub}</div>
          </div>
          <div class="rounded-2xl bg-[#272421] border border-stone-700/60 p-3 sm:p-4">
            <div class="text-[11px] sm:text-xs font-medium text-stone-400">Dự kiến tới</div>
            <div class="mt-1 text-xl sm:text-3xl font-extrabold text-amber-300 tabular-nums">${etaMins !== null && etaMins !== undefined ? formatHHMM(etaMins) : '—'}</div>
            <div class="text-[10.5px] text-stone-400 tabular-nums truncate mt-0.5">${m.finalETA !== null ? `Đích ${formatHHMM(m.finalETA)}` : 'Theo kế hoạch'}</div>
          </div>
          ${!gas ? `<div class="rounded-2xl bg-[#272421] border border-stone-700/60 p-3 sm:p-4">
            <div class="text-[11px] sm:text-xs font-medium text-stone-400">Pin dự kiến</div>
            <div class="mt-1 text-xl sm:text-3xl font-extrabold tabular-nums ${batColor}">${estBat !== null && estBat !== undefined ? `~${estBat}%` : '—'}</div>
            <div class="text-[10.5px] text-stone-400 tabular-nums truncate mt-0.5">${cp.targetBattery ? `Sạc lên ${cp.targetBattery}%` : (m.isBatCalibrated ? 'Hiệu chuẩn' : getDriveModeMeta(state.driveMode).label)}</div>
          </div>` : ''}
        </div>

        ${(!gas && carModeActionOpen) ? `
          <div class="rounded-2xl bg-[#152920] border border-emerald-700/60 p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <label for="car-bat-input" class="text-xs sm:text-sm font-bold text-emerald-200">
                ${actionType === 'depart' ? '% Pin lúc xuất phát' : '% Pin thực tế lúc đến'}
              </label>
              <button type="button" data-car-action="cancel-checkin" class="text-xs font-semibold text-stone-400 hover:text-white cursor-pointer">Đóng</button>
            </div>
            <div class="flex items-center gap-2.5">
              <div class="relative flex-1">
                <input id="car-bat-input" type="number" inputmode="numeric" min="0" max="100" step="1" value="${defaultBat ?? ''}" class="w-full px-4 py-3 pr-10 rounded-2xl bg-[#141311] border border-emerald-600/60 text-white text-xl font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                <span class="absolute right-4 top-1/2 -translate-y-1/2 text-base font-bold text-stone-400">%</span>
              </div>
              <button type="button" data-car-action="confirm-checkin" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(cp.id)}" data-mode="${actionType}" class="px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-sm sm:text-base font-extrabold cursor-pointer shrink-0">Xác nhận</button>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${quickChips.map(v => `<button type="button" data-car-chip="${v}" class="px-3.5 py-2 rounded-xl bg-[#1d1b19] hover:bg-emerald-600 text-stone-100 text-xs sm:text-sm font-bold tabular-nums border border-stone-700 cursor-pointer">${v}%</button>`).join('')}
            </div>
          </div>
        ` : ''}
      </div>

      <!-- Giant Driving Actions -->
      <div class="space-y-2.5">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          ${mapHref ? `<a href="${escapeHtml(mapHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-2.5 px-5 py-4 rounded-2xl bg-[#272421] hover:bg-[#322e2a] border border-stone-600 text-white text-base sm:text-lg font-extrabold transition">
            <i data-lucide="navigation" class="w-5 h-5 text-emerald-400"></i>
            <span>Mở Google Maps</span>
          </a>` : `<button type="button" disabled class="inline-flex items-center justify-center gap-2 px-5 py-4 rounded-2xl bg-stone-800 text-stone-500 text-base font-bold">Chưa có đường dẫn bản đồ</button>`}
          <button type="button" data-car-action="${gas ? 'confirm-checkin' : 'toggle-checkin'}" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(cp.id)}" data-mode="${actionType}" class="inline-flex items-center justify-center gap-2.5 px-5 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-stone-950 text-base sm:text-lg font-extrabold shadow-lg transition cursor-pointer">
            <i data-lucide="${actionType === 'depart' ? 'play' : 'check-circle-2'}" class="w-5 h-5"></i>
            <span>${actionLabel}</span>
          </button>
        </div>
        <div class="flex items-center justify-center">
          <button type="button" data-car-action="quick-expense" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(cp.id)}" class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-stone-800/90 hover:bg-stone-700 border border-stone-700 text-stone-200 text-xs sm:text-sm font-semibold transition cursor-pointer">
            <i data-lucide="wallet" class="w-4 h-4 text-sky-400"></i>
            <span>+ Ghi chi tiêu tại mốc này</span>
          </button>
        </div>
      </div>
    </div>`;

  refreshIcons(body);
}

function openCarMode() {
  closeHeaderMoreMenu();
  carModeActionOpen = false;
  const modal = document.getElementById('car-mode-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  renderCarMode();
  acquireCarWakeLock();
  if (carModeClockTimer) clearInterval(carModeClockTimer);
  carModeClockTimer = setInterval(() => {
    const el = document.getElementById('car-mode-clock');
    if (el) el.textContent = getCurrentHHMM();
  }, 15000);
}

function closeCarMode() {
  carModeActionOpen = false;
  document.getElementById('car-mode-modal')?.classList.add('hidden');
  releaseCarWakeLock();
  if (carModeClockTimer) {
    clearInterval(carModeClockTimer);
    carModeClockTimer = null;
  }
}

function bindEnhancementEvents() {
  // Theme toggle
  document.getElementById('btn-toggle-theme')?.addEventListener('click', toggleTheme);

  // Vehicle type toggle (EV ⚡ ⇄ Gas ⛽)
  document.getElementById('btn-vehicle-switch')?.addEventListener('click', toggleVehicleType);

  // Mobile header overflow menu
  document.getElementById('btn-header-more')?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleHeaderMoreMenu();
  });
  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('header-more-wrap');
    if (wrap && !wrap.contains(e.target)) closeHeaderMoreMenu();
  });
  document.getElementById('header-more-menu')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-more-action]');
    if (!btn) return;
    const act = btn.getAttribute('data-more-action');
    closeHeaderMoreMenu();
    if (act === 'trips') openTripSwitcherModal();
    else if (act === 'car-mode') openCarMode();
    else if (act === 'edit-meta') openTripMetaModal();
    else if (act === 'check-update') {
      if (typeof checkForAppUpdate === 'function') checkForAppUpdate(true);
    }
    else if (act === 'export') exportJSON();
    else if (act === 'import') triggerImportJSON();
    else if (act === 'reset') openModalAnimated('reset-modal');
  });

  // Desktop quick buttons
  document.getElementById('btn-open-trips')?.addEventListener('click', openTripSwitcherModal);
  document.getElementById('btn-open-car-mode')?.addEventListener('click', openCarMode);

  // Quick expense button inside Checkpoint Modal
  document.getElementById('btn-cp-quick-expense')?.addEventListener('click', () => {
    const legId = document.getElementById('cp-leg-id')?.value || '';
    const cpId = document.getElementById('cp-id')?.value || '';
    const leg = state.legs.find(l => l.id === legId);
    const cp = leg && Array.isArray(leg.checkpoints) ? leg.checkpoints.find(c => c.id === cpId) : null;
    openQuickExpenseForLeg(legId, cp);
  });

  // Trip Switcher Modal events
  document.getElementById('btn-close-trip-switcher')?.addEventListener('click', closeTripSwitcherModal);
  document.getElementById('trip-switcher-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'trip-switcher-modal') closeTripSwitcherModal();
  });
  document.getElementById('btn-create-new-trip')?.addEventListener('click', createNewTrip);
  document.getElementById('btn-import-new-trip')?.addEventListener('click', () => {
    document.getElementById('input-import-new-trip-file')?.click();
  });
  document.getElementById('input-import-new-trip-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleImportJSONAsNewTripFile(file);
    e.target.value = '';
  });
  document.getElementById('trip-switcher-list')?.addEventListener('click', (e) => {
    const sw = e.target.closest('[data-trip-switch]');
    if (sw) { switchToTrip(sw.getAttribute('data-trip-switch')); return; }
    const dup = e.target.closest('[data-trip-dup]');
    if (dup) { duplicateTrip(dup.getAttribute('data-trip-dup')); return; }
    const del = e.target.closest('[data-trip-del]');
    if (del) { deleteTripById(del.getAttribute('data-trip-del')); }
  });

  // Car Mode Modal events
  document.getElementById('btn-close-car-mode')?.addEventListener('click', closeCarMode);
  document.getElementById('car-mode-body')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-car-chip]');
    if (chip) {
      const inp = document.getElementById('car-bat-input');
      if (inp) inp.value = chip.getAttribute('data-car-chip');
      return;
    }
    const actBtn = e.target.closest('[data-car-action]');
    if (!actBtn) return;
    const act = actBtn.getAttribute('data-car-action');
    if (act === 'toggle-checkin') {
      carModeActionOpen = !carModeActionOpen;
      renderCarMode();
      if (carModeActionOpen) document.getElementById('car-bat-input')?.focus();
      return;
    }
    if (act === 'cancel-checkin') {
      carModeActionOpen = false;
      renderCarMode();
      return;
    }
    if (act === 'quick-expense') {
      const lid = actBtn.getAttribute('data-leg-id');
      const cid = actBtn.getAttribute('data-cp-id');
      const leg = state.legs.find(l => l.id === lid);
      const cp = leg?.checkpoints?.find(c => c.id === cid) || null;
      openQuickExpenseForLeg(lid, cp);
      return;
    }
    if (act === 'confirm-checkin') {
      const done = performCheckpointCheckIn(
        actBtn.getAttribute('data-leg-id'),
        actBtn.getAttribute('data-cp-id'),
        actBtn.getAttribute('data-mode'),
        document.getElementById('car-bat-input')?.value || ''
      );
      if (done) {
        carModeActionOpen = false;
        renderCarMode();
      }
    }
  });
}
