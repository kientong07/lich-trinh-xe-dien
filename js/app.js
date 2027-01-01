// Navigation, Modals, Swipe Gestures, Event Bindings & App Bootstrap

let cpSwipeSuppressClickUntil = 0;
(() => {
  const container = document.getElementById('itinerary-list') || document;
  let startX = 0, startY = 0, curDx = 0, activeWrap = null, activeCard = null, isHorizontal = null;
  const MAX_DRAG = 88;
  const TRIGGER_DX = 54;

  container.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    const card = e.target.closest('.cp-swipe-card[data-action="edit-cp"]');
    if (!card) return;
    const wrap = card.closest('.cp-swipe-wrap');
    if (!wrap) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    curDx = 0;
    isHorizontal = null;
    activeWrap = wrap;
    activeCard = card;
  }, { passive: true });

  container.addEventListener('touchmove', (e) => {
    if (!activeCard || !e.touches || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;
    if (isHorizontal === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      isHorizontal = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.25;
      if (!isHorizontal) {
        activeWrap = null;
        activeCard = null;
        return;
      }
      activeWrap.classList.add('is-swiping');
    }
    if (isHorizontal) {
      curDx = Math.max(0, Math.min(MAX_DRAG, dx));
      activeCard.style.transform = `translateX(${curDx}px)`;
    }
  }, { passive: true });

  const finishSwipe = () => {
    if (!activeCard || !activeWrap) return;
    const wrap = activeWrap;
    const card = activeCard;
    const triggered = isHorizontal && curDx >= TRIGGER_DX;
    wrap.classList.remove('is-swiping');
    card.style.transform = '';
    activeWrap = null;
    activeCard = null;
    isHorizontal = null;
    if (triggered) {
      cpSwipeSuppressClickUntil = Date.now() + 380;
      const lid = card.getAttribute('data-leg-id');
      const cid = card.getAttribute('data-cp-id');
      const toggleBtn = document.querySelector(`[data-action="quick-toggle-cp"][data-leg-id="${lid}"][data-cp-id="${cid}"]`);
      if (toggleBtn) toggleBtn.click();
    }
  };

  container.addEventListener('touchend', finishSwipe, { passive: true });
  container.addEventListener('touchcancel', finishSwipe, { passive: true });
})();

const tabScrollMemory = {};
const visitedTabs = new Set(['itinerary']);

function updateNavSlidingPill(tabName) {
  const track = document.getElementById('nav-tabs-track');
  const pill = document.getElementById('nav-sliding-pill');
  if (!track || !pill) return;
  const activeBtn = track.querySelector(`.tab-btn[data-tab="${tabName || state.activeTab}"]`);
  if (!activeBtn) return;
  pill.style.width = `${activeBtn.offsetWidth}px`;
  pill.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
}

function switchTab(tabName) {
  if (tabName === 'chargers' && isGasMode()) tabName = 'itinerary';
  const prevTab = state.activeTab;
  if (prevTab === tabName) {
    tabScrollMemory[tabName] = 0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (prevTab) {
    tabScrollMemory[prevTab] = window.scrollY || document.documentElement.scrollTop || 0;
  }
  state.activeTab = tabName;
  ['itinerary', 'chargers', 'stays', 'expenses', 'checklist'].forEach(t => {
    const sec = document.getElementById(`tab-${t}`);
    if (!sec) return;
    if (t === tabName) {
      sec.classList.remove('hidden', 'tab-enter');
      void sec.offsetWidth;
      sec.classList.add('tab-enter');
    } else {
      sec.classList.add('hidden');
      sec.classList.remove('tab-enter');
    }
  });

  document.querySelectorAll('.tab-btn').forEach(btn => {
    const t = btn.getAttribute('data-tab');
    const evOnly = (btn.classList.contains('ev-only') || t === 'chargers') ? ' ev-only' : '';
    if (t === tabName) {
      btn.className = `tab-btn${evOnly} is-active-tab flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 px-1 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[10px] sm:text-sm font-semibold text-emerald-700 whitespace-nowrap cursor-pointer`;
    } else {
      btn.className = `tab-btn${evOnly} flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-2 px-1 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[10px] sm:text-sm font-medium text-stone-500 hover:text-emerald-700 whitespace-nowrap cursor-pointer`;
    }
  });
  const PAGE_META = {
    itinerary: { label: 'Lộ trình chi tiết', icon: 'map' },
    chargers: { label: 'Trạm sạc & Dự toán pin', icon: 'battery-charging' },
    stays: { label: 'Chỗ nghỉ & Khách sạn', icon: 'bed-double' },
    expenses: { label: 'Chi tiêu & Biểu phí VETC', icon: 'wallet' },
    checklist: { label: 'Danh mục chuẩn bị', icon: 'clipboard-check' }
  };
  const pm = PAGE_META[tabName];
  const divWrap = document.getElementById('active-page-divider');
  const divLbl = document.getElementById('active-page-divider-label');
  if (pm && divWrap && divLbl) {
    divLbl.textContent = pm.label;
    const oldIc = divWrap.querySelector('svg, i');
    if (oldIc) {
      const freshIc = document.createElement('i');
      freshIc.id = 'active-page-divider-icon';
      freshIc.setAttribute('data-lucide', pm.icon);
      freshIc.className = 'w-3.5 h-3.5 text-emerald-600 shrink-0';
      oldIc.replaceWith(freshIc);
      refreshIcons(divWrap);
    }
  }
  if (tabName === 'chargers' && typeof renderChargers === 'function') renderChargers();
  refreshIcons(document.getElementById(`tab-${tabName}`));

  const isFirstVisit = !visitedTabs.has(tabName);
  visitedTabs.add(tabName);
  const targetY = isFirstVisit ? 0 : (tabScrollMemory[tabName] || 0);
  updateNavSlidingPill(tabName);
  requestAnimationFrame(() => window.scrollTo(0, targetY));
}

function openLegModal(leg = null) {
  const modal = document.getElementById('leg-modal');
  const isEdit = Boolean(leg);
  document.getElementById('modal-title').textContent = isEdit ? 'Chỉnh sửa chặng di chuyển' : 'Thêm chặng mới';
  document.getElementById('f-id').value = isEdit ? leg.id : '';
  document.getElementById('f-route').value = isEdit ? leg.route : '';
  syncSegmentedControl('f-phase', 'f-phase-pills', isEdit ? normalizePhaseName(leg.phase) : 'Lượt đi');
  syncSegmentedControl('f-status', 'f-status-pills', isEdit ? leg.status : 'Chưa đi');
  document.getElementById('f-date').value = isEdit ? (leg.date || '') : '';
  const datePicker = document.getElementById('f-date-picker');
  if (datePicker) datePicker.value = isEdit ? parseISOFromVietnameseDate(leg.date) : '';
  document.getElementById('f-lunar').value = isEdit ? (leg.lunar || '') : '';
  document.getElementById('f-distance').value = isEdit ? (leg.distance ?? 0) : '';
  document.getElementById('f-cost').value = isEdit ? (leg.cost ?? 0) : '';
  const depMins = isEdit ? parseHHMM(leg.depart) : null;
  document.getElementById('f-depart').value = depMins !== null ? formatHHMM(depMins).slice(0, 5) : '';
  document.getElementById('f-arrive').value = isEdit ? (leg.arrive && leg.arrive !== '—' ? leg.arrive : '') : '';
  const arrPicker = document.getElementById('f-arrive-picker');
  if (arrPicker) {
    const arrMins = isEdit ? parseHHMM(leg.arrive) : null;
    arrPicker.value = arrMins !== null ? formatHHMM(arrMins).slice(0, 5) : '';
  }
  document.getElementById('f-charge').value = isEdit ? (leg.charge || '') : '';
  document.getElementById('f-overnight').value = isEdit ? (leg.overnight || '') : '';
  document.getElementById('f-mapurl').value = isEdit ? (leg.mapUrl || '') : '';
  document.getElementById('f-notes').value = isEdit ? (leg.notes || '') : '';

  const advDetails = document.getElementById('leg-advanced-details');
  if (advDetails) advDetails.open = false;

  const delBtn = document.getElementById('btn-delete-leg');
  if (isEdit) delBtn.classList.remove('hidden');
  else delBtn.classList.add('hidden');

  openModalAnimated(modal);
  refreshIcons(modal);
}

function updateCpStatusButtons(val, isUserSwitch = false) {
  const cpType = document.getElementById('cp-type')?.value || 'rest';
  const isStart = cpType === 'start';
  const isArrive = cpType === 'arrive';

  if ((isStart || isArrive) && val === 'active') val = 'done';
  document.getElementById('cp-status').value = val;

  if (isUserSwitch && val !== 'pending') {
    const timeInp = document.getElementById('cp-actual-time');
    if (timeInp) {
      const wantDepart = isStart || (!isArrive && val === 'done');
      const stored = wantDepart ? (timeInp.dataset.departTime || '') : (timeInp.dataset.arriveTime || '');
      timeInp.value = stored || getCurrentHHMM();
    }
  }

  const grid = document.getElementById('cp-status-btn-grid');
  const btnAct = document.getElementById('btn-cp-status-active');
  const btnDone = document.getElementById('btn-cp-status-done');
  const btnReset = document.getElementById('btn-cp-reset-pending');

  if (grid) grid.className = 'grid grid-cols-2 gap-2.5';

  if (isStart) {
    if (btnAct) {
      btnAct.classList.remove('hidden');
      btnAct.setAttribute('data-cp-status', 'pending');
      btnAct.innerHTML = '<i data-lucide="clock" class="w-4 h-4 shrink-0"></i><span>Chưa xuất phát</span>';
    }
    if (btnDone) btnDone.innerHTML = '<i data-lucide="navigation" class="w-4 h-4 shrink-0"></i><span>Đã xuất phát</span>';
    if (btnReset) btnReset.classList.add('hidden');
  } else if (isArrive) {
    if (btnAct) {
      btnAct.classList.remove('hidden');
      btnAct.setAttribute('data-cp-status', 'pending');
      btnAct.innerHTML = '<i data-lucide="clock" class="w-4 h-4 shrink-0"></i><span>Chưa tới</span>';
    }
    if (btnDone) btnDone.innerHTML = '<i data-lucide="flag" class="w-4 h-4 shrink-0"></i><span>Đã đến đích</span>';
    if (btnReset) btnReset.classList.add('hidden');
  } else {
    if (btnAct) {
      btnAct.classList.remove('hidden');
      btnAct.setAttribute('data-cp-status', 'active');
      btnAct.innerHTML = '<i data-lucide="map-pin" class="w-4 h-4 shrink-0"></i><span>Đã đến</span>';
    }
    if (btnDone) btnDone.innerHTML = '<i data-lucide="navigation" class="w-4 h-4 shrink-0"></i><span>Xuất phát tiếp</span>';
    if (btnReset) {
      btnReset.classList.remove('hidden');
      btnReset.textContent = 'Đặt lại chưa tới';
    }
  }
  refreshIcons(document.getElementById('checkpoint-modal'));

  document.querySelectorAll('.cp-status-btn').forEach(btn => {
    const s = btn.getAttribute('data-cp-status');
    if (btn.id === 'btn-cp-reset-pending') {
      const h = btn.classList.contains('hidden') ? ' hidden' : '';
      btn.className = (s === val
        ? 'cp-status-btn text-[11px] font-bold text-red-700 underline cursor-pointer'
        : 'cp-status-btn text-[11px] font-medium text-stone-400 hover:text-stone-700 underline cursor-pointer') + h;
      return;
    }
    if (s === val) {
      if (s === 'done') btn.className = 'cp-status-btn px-3 py-3 rounded-2xl border-2 text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 bg-emerald-600 text-white border-emerald-600 shadow-xs';
      else if (s === 'active') btn.className = 'cp-status-btn px-3 py-3 rounded-2xl border-2 text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 bg-[#fde6c4] text-amber-950 border-[#f5c77e] shadow-xs';
      else btn.className = 'cp-status-btn px-3 py-3 rounded-2xl border-2 text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 bg-emerald-50 text-emerald-700 border-emerald-300 shadow-xs';
    } else {
      btn.className = 'cp-status-btn px-3 py-3 rounded-2xl border-2 text-sm font-bold transition cursor-pointer flex items-center justify-center gap-1.5 bg-white text-stone-600 border-stone-200 hover:bg-stone-50';
    }
  });

  const targetWrap = document.getElementById('cp-target-bat-wrap');
  if (targetWrap) {
    if (isStart || isArrive) targetWrap.classList.add('hidden');
    else targetWrap.classList.remove('hidden');
  }
  const fieldsWrap = document.getElementById('cp-progress-fields');
  const arrWrap = document.getElementById('cp-bat-arrive-wrap');
  const depWrap = document.getElementById('cp-bat-depart-wrap');
  const timeLabel = document.getElementById('cp-time-label');
  const arrRef = document.getElementById('cp-bat-arrive-ref');
  const arrVal = document.getElementById('cp-bat-arrive')?.value?.trim();

  if (val === 'pending') {
    if (fieldsWrap) fieldsWrap.classList.add('hidden');
  } else {
    if (fieldsWrap) fieldsWrap.classList.remove('hidden');
    if (isStart) {
      if (arrWrap) arrWrap.classList.add('hidden');
      if (depWrap) depWrap.classList.remove('hidden');
      if (arrRef) arrRef.classList.add('hidden');
      if (timeLabel) timeLabel.textContent = 'Giờ xuất phát thực tế';
    } else if (isArrive) {
      if (arrWrap) arrWrap.classList.remove('hidden');
      if (depWrap) depWrap.classList.add('hidden');
      if (timeLabel) timeLabel.textContent = 'Giờ đến đích thực tế';
    } else if (val === 'active') {
      if (arrWrap) arrWrap.classList.remove('hidden');
      if (depWrap) depWrap.classList.add('hidden');
      if (timeLabel) timeLabel.textContent = 'Giờ đến thực tế';
    } else {
      if (arrWrap) arrWrap.classList.add('hidden');
      if (depWrap) depWrap.classList.remove('hidden');
      if (timeLabel) timeLabel.textContent = 'Giờ xuất phát thực tế';
      if (arrRef) {
        if (arrVal !== '') {
          arrRef.textContent = `Pin lúc đến: ${arrVal}%`;
          arrRef.classList.remove('hidden');
        } else {
          arrRef.classList.add('hidden');
        }
      }
    }
  }
}

let _cpGmapsParseSeq = 0;

function resetCpParseBtnState() {
  const btn = document.getElementById('btn-parse-gmaps');
  if (!btn) return;
  btn.disabled = false;
  const sp = btn.querySelector('span');
  if (sp) sp.textContent = 'Phân tích & Tính km';
  else btn.textContent = 'Phân tích & Tính km';
}

function openCheckpointModal(legId, cpId) {
  _cpGmapsParseSeq++;
  resetCpParseBtnState();
  const leg = state.legs.find(l => l.id === legId);
  if (!leg) return;
  ensureLegCheckpoints(leg);
  const isEdit = Boolean(cpId);
  const cp = isEdit ? leg.checkpoints.find(c => c.id === cpId) : null;

  document.getElementById('cp-leg-id').value = legId;
  document.getElementById('cp-id').value = cp ? cp.id : '';
  const cpFormEl = document.getElementById('cp-form');
  if (cpFormEl) cpFormEl.dataset.chargerId = (cp && cp.chargerId) ? cp.chargerId : '';
  document.getElementById('cp-lat').value = (cp && cp.lat !== undefined && cp.lat !== null) ? cp.lat : '';
  document.getElementById('cp-lng').value = (cp && cp.lng !== undefined && cp.lng !== null) ? cp.lng : '';
  document.getElementById('cp-mapurl').value = cp ? (cp.mapUrl || '') : '';
  document.getElementById('cp-gmaps-input').value = cp ? (cp.mapUrl || '') : '';
  const fb = document.getElementById('cp-gmaps-feedback');
  fb.className = 'text-[11px] text-stone-600 leading-relaxed';
  fb.textContent = 'Hỗ trợ dán nội dung chia sẻ từ ứng dụng Google Maps, liên kết rút gọn maps.app.goo.gl, đường dẫn đầy đủ hoặc cặp tọa độ (VD: 15.1135, 108.8102).';
  document.getElementById('cp-modal-title').textContent = isEdit ? cp.name : 'Thêm điểm dừng mới';
  document.getElementById('cp-modal-sub').textContent = `${leg.route} (${leg.date})`;
  document.getElementById('cp-name').value = cp ? cp.name : '';
  document.getElementById('cp-km').value = cp ? (cp.kmFromStart ?? 0) : Math.round((Number(leg.distance) || 0) / 2);
  document.getElementById('cp-km').dataset.parsedDriveMins = '';
  document.getElementById('cp-stop-mins').value = cp ? (cp.stopMins ?? 0) : 30;
  const resolvedType = cp ? (cp.type || 'rest') : 'rest';
  const preservedStatus = cp ? (cp.status || 'pending') : 'pending';
  const storedArrTime = cp ? (cp.actualArriveTime || ((resolvedType === 'arrive' || (resolvedType !== 'start' && preservedStatus === 'active')) ? (cp.actualTime || '') : '')) : '';
  const storedDepTime = cp ? (cp.actualDepartTime || ((resolvedType === 'start' || (resolvedType !== 'arrive' && preservedStatus === 'done')) ? (cp.actualTime || '') : '')) : '';
  let initTime = '';
  if (cp && preservedStatus !== 'pending') {
    if (resolvedType === 'start') initTime = storedDepTime;
    else if (resolvedType === 'arrive') initTime = storedArrTime;
    else if (preservedStatus === 'active') initTime = storedArrTime;
    else initTime = storedDepTime;
  }
  const timeInput = document.getElementById('cp-actual-time');
  timeInput.dataset.arriveTime = storedArrTime;
  timeInput.dataset.departTime = storedDepTime;
  timeInput.value = initTime || getCurrentHHMM();
  const initBa = cp ? ((cp.batteryArrive !== undefined && cp.batteryArrive !== null) ? cp.batteryArrive : (cp.batteryPct ?? '')) : '';
  const initBd = cp ? (cp.batteryDepart ?? '') : '';
  document.getElementById('cp-bat-arrive').value = initBa;
  document.getElementById('cp-bat-depart').value = initBd;
  const initTarget = (cp && cp.targetBattery !== undefined && cp.targetBattery !== null) ? cp.targetBattery : '';
  const targetInput = document.getElementById('cp-target-bat');
  if (targetInput) targetInput.value = initTarget;
  document.getElementById('cp-activity').value = cp ? (cp.activity || '') : '';

  document.getElementById('cp-type').value = resolvedType;
  updateCpStatusButtons(preservedStatus, false);

  const advDetails = document.getElementById('cp-advanced-details');
  if (advDetails) advDetails.open = !isEdit;

  const delBtn = document.getElementById('btn-delete-cp');
  if (isEdit) delBtn.classList.remove('hidden');
  else delBtn.classList.add('hidden');

  document.getElementById('cp-charger-picker-panel')?.classList.add('hidden');
  const cpPickTxt = document.getElementById('cp-charger-picker-btn-text');
  if (cpPickTxt) cpPickTxt.textContent = `Mở kho trạm (${chargersList.length})`;
  openModalAnimated('checkpoint-modal');
}

function closeCheckpointModal() {
  _cpGmapsParseSeq++;
  resetCpParseBtnState();
  closeModalAnimated('checkpoint-modal');
}

function closeLegModal() {
  closeModalAnimated('leg-modal');
}

function bindEvents() {
      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
      });

      document.getElementById('phase-filter-bar')?.addEventListener('click', e => {
        const btn = e.target.closest('.phase-btn');
        if (!btn) return;
        state.activePhase = btn.getAttribute('data-phase');
        renderItinerary();
      });

      document.getElementById('itinerary-list').addEventListener('click', e => {
        const moveBtn = e.target.closest('[data-action="move-leg"]');
        if (moveBtn && !moveBtn.disabled) {
          moveLeg(moveBtn.getAttribute('data-id'), Number(moveBtn.getAttribute('data-dir')) || 0);
          return;
        }
        const statusBtn = e.target.closest('[data-action="cycle-status"]');
        if (statusBtn) {
          cycleStatus(statusBtn.getAttribute('data-id'));
          return;
        }
        const editBtn = e.target.closest('[data-action="edit-leg"]');
        if (editBtn) {
          const leg = state.legs.find(l => l.id === editBtn.getAttribute('data-id'));
          if (leg) openLegModal(leg);
          return;
        }
        const cycleModeBtn = e.target.closest('[data-action="cycle-drive-mode"]');
        if (cycleModeBtn) {
          const order = ['real360', 'eco90', 'fast110', 'dash418'];
          const nextIdx = (order.indexOf(state.driveMode) + 1) % order.length;
          state.driveMode = order[nextIdx];
          saveState();
          renderEstimator();
          renderItinerary();
          const m = getDriveModeMeta(state.driveMode);
          showToast(`Đang tính % pin theo: ${m.label} (${m.rangeKm} km/100%)`);
          return;
        }
        const toggleCps = e.target.closest('[data-action="toggle-cps"]');
        if (toggleCps) {
          const lid = toggleCps.getAttribute('data-id');
          state.expandedLegs[lid] = !state.expandedLegs[lid];
          renderItinerary();
          return;
        }
        const toggleNote = e.target.closest('[data-action="toggle-leg-note"]');
        if (toggleNote) {
          const lid = toggleNote.getAttribute('data-id');
          state.expandedNotes = state.expandedNotes || {};
          state.expandedNotes[lid] = !state.expandedNotes[lid];
          renderItinerary();
          return;
        }
        const quickToggle = e.target.closest('[data-action="quick-toggle-cp"]');
        if (quickToggle) {
          const lid = quickToggle.getAttribute('data-leg-id');
          const cid = quickToggle.getAttribute('data-cp-id');
          const leg = state.legs.find(l => l.id === lid);
          if (!leg) return;
          ensureLegCheckpoints(leg);
          const idx = leg.checkpoints.findIndex(c => c.id === cid);
          if (idx === -1) return;
          const cp = leg.checkpoints[idx];
          const order = (cp.type === 'start' || cp.type === 'arrive') ? ['pending', 'done'] : ['pending', 'active', 'done'];
          cp.status = order[(order.indexOf(cp.status) + 1) % order.length];
          if (cp.status === 'active' || cp.status === 'done') {
            const nowStr = getCurrentHHMM();
            if (!cp.actualTime) cp.actualTime = nowStr;
            if (cp.type === 'start') {
              if (!cp.actualDepartTime) cp.actualDepartTime = nowStr;
            } else if (cp.type === 'arrive') {
              if (!cp.actualArriveTime) cp.actualArriveTime = nowStr;
            } else if (cp.status === 'active') {
              if (!cp.actualArriveTime) cp.actualArriveTime = nowStr;
            } else if (cp.status === 'done') {
              if (!cp.actualDepartTime) cp.actualDepartTime = nowStr;
            }
            for (let i = 0; i < idx; i++) {
              if (leg.checkpoints[i].status !== 'done') leg.checkpoints[i].status = 'done';
            }
          } else {
            cp.actualTime = '';
            cp.actualArriveTime = '';
            cp.actualDepartTime = '';
          }
          syncLegStatusFromCheckpoints(leg);
          saveState();
          renderKPIs();
          renderItinerary();
          renderExpenses();
          const m = computeLegMetrics(leg);
          const etaMsg = m.finalETA !== null ? ` · Dự kiến đến ${formatHHMM(m.finalETA)}` : '';
          showToast(`Đã cập nhật "${cp.name}"${etaMsg}`);
          return;
        }
        if (e.target.closest('a[href]')) return;
        const editCpTarget = e.target.closest('[data-action="edit-cp-target"]');
        if (editCpTarget) {
          openCheckpointModal(editCpTarget.getAttribute('data-leg-id'), editCpTarget.getAttribute('data-cp-id'));
          const tInp = document.getElementById('cp-target-bat');
          if (tInp) setTimeout(() => { tInp.focus(); tInp.select(); }, 60);
          return;
        }
        const openMultiBtn = e.target.closest('[data-action="open-leg-multistop"]');
        if (openMultiBtn) {
          const lid = openMultiBtn.getAttribute('data-leg-id');
          const leg = state.legs.find(l => l.id === lid);
          const info = buildRemainingGoogleMapsUrl(leg);
          if (!info.ok) {
            showToast('Chặng này đã hoàn thành tất cả điểm dừng!');
            return;
          }
          window.open(info.url, '_blank', 'noopener,noreferrer');
          showToast(`Đã mở Google Maps (${info.count} điểm chưa đi)`);
          return;
        }
        const editCp = e.target.closest('[data-action="edit-cp"]');
        if (editCp) {
          if (Date.now() < cpSwipeSuppressClickUntil) return;
          openCheckpointModal(editCp.getAttribute('data-leg-id'), editCp.getAttribute('data-cp-id'));
          return;
        }
        const addCp = e.target.closest('[data-action="add-cp"]');
        if (addCp) {
          openCheckpointModal(addCp.getAttribute('data-leg-id'), null);
          return;
        }
        if (e.target.closest('[data-action="empty-import-json"]')) {
          triggerImportJSON();
          return;
        }
        if (e.target.closest('[data-action="empty-add-leg"]')) {
          openLegModal(null);
        }
      });

      document.getElementById('btn-close-cp-modal').addEventListener('click', closeCheckpointModal);
      document.getElementById('btn-cancel-cp-modal').addEventListener('click', closeCheckpointModal);
      document.getElementById('checkpoint-modal').addEventListener('click', e => {
        if (e.target.id === 'checkpoint-modal') closeCheckpointModal();
      });
      document.querySelectorAll('.cp-status-btn').forEach(btn => {
        btn.addEventListener('click', () => updateCpStatusButtons(btn.getAttribute('data-cp-status'), true));
      });
      document.getElementById('btn-cp-now').addEventListener('click', () => {
        document.getElementById('cp-actual-time').value = getCurrentHHMM();
      });
      document.getElementById('cp-km')?.addEventListener('input', e => {
        e.target.dataset.parsedDriveMins = '';
      });
      document.querySelectorAll('.cp-target-preset').forEach(btn => {
        btn.addEventListener('click', () => {
          const inp = document.getElementById('cp-target-bat');
          if (inp) inp.value = btn.getAttribute('data-target-bat');
        });
      });

      document.getElementById('btn-clear-cp-gmaps')?.addEventListener('click', () => {
        const inp = document.getElementById('cp-gmaps-input');
        if (inp) inp.value = '';
        const fb = document.getElementById('cp-gmaps-feedback');
        if (fb) {
          fb.className = 'text-[11px] text-stone-600 leading-relaxed';
          fb.textContent = 'Hỗ trợ dán nội dung chia sẻ từ ứng dụng Google Maps, liên kết rút gọn maps.app.goo.gl, đường dẫn đầy đủ hoặc cặp tọa độ (VD: 15.1135, 108.8102).';
        }
      });

      document.getElementById('btn-parse-gmaps').addEventListener('click', async () => {
        const parseSeq = ++_cpGmapsParseSeq;
        const legId = document.getElementById('cp-leg-id').value;
        const leg = state.legs.find(l => l.id === legId);
        const inputVal = document.getElementById('cp-gmaps-input').value;
        const fb = document.getElementById('cp-gmaps-feedback');
        const btn = document.getElementById('btn-parse-gmaps');

        const setBtnState = (busy, label = 'Phân tích & Tính km') => {
          if (parseSeq !== _cpGmapsParseSeq) return;
          btn.disabled = busy;
          const sp = btn.querySelector('span');
          if (sp) sp.textContent = label;
          else btn.textContent = label;
        };

        setBtnState(true, 'Đang phân tích...');
        const currentCpName = document.getElementById('cp-name')?.value || '';
        const parsed = await parseGoogleMapsForCheckpoint(inputVal, (msg) => {
          if (parseSeq !== _cpGmapsParseSeq) return;
          fb.className = 'text-[11px] text-amber-800 font-medium leading-relaxed';
          fb.textContent = msg;
        }, currentCpName);
        if (parseSeq !== _cpGmapsParseSeq) return;

        if (parsed.error) {
          setBtnState(false);
          fb.className = 'text-[11px] text-red-700 font-medium leading-relaxed';
          fb.textContent = parsed.error;
          return;
        }

        if (parsed.mapUrl) document.getElementById('cp-mapurl').value = parsed.mapUrl;
        const nameInput = document.getElementById('cp-name');
        const curName = nameInput.value.trim();
        if (parsed.placeName && (!curName || /^(xuất phát|đích đến)$/i.test(curName))) {
          const niceLabel = (parsed.area && !normalizeVN(parsed.placeName).includes(normalizeVN(parsed.area.split(',')[0])))
            ? `${parsed.placeName} (${parsed.area})`
            : parsed.placeName;
          nameInput.value = niceLabel;
        }

        if (parsed.lat === null || parsed.lng === null) {
          setBtnState(false);
          const savedParts = [];
          if (parsed.placeName) savedParts.push('tên điểm dừng');
          if (parsed.mapUrl) savedParts.push('đường dẫn bản đồ');
          fb.className = 'text-[11px] text-amber-900 bg-[#fef4e4] border border-[#f5dfc0] rounded-lg px-2 py-1.5 font-medium leading-relaxed';
          fb.textContent = `Đã lưu ${savedParts.join(' & ') || 'đường dẫn bản đồ'}, nhưng chưa lấy được tọa độ từ liên kết rút gọn để tự tính km (mạng yếu hoặc liên kết bị chặn). Bạn nhập tay cự ly km ở trên, hoặc dán đường dẫn đầy đủ có @vĩ_độ,kinh_độ để tự tính km nhé.`;
          document.getElementById('cp-km')?.focus();
          return;
        }

        document.getElementById('cp-lat').value = parsed.lat.toFixed(6);
        document.getElementById('cp-lng').value = parsed.lng.toFixed(6);

        const cpTypeVal = document.getElementById('cp-type')?.value || 'rest';
        if (cpTypeVal === 'start') {
          setBtnState(false);
          document.getElementById('cp-km').value = 0;
          fb.className = 'text-[11px] text-emerald-900 bg-[#edf7ef] border border-[#cbe7d0] rounded-lg px-2 py-1.5 font-medium leading-relaxed';
          fb.textContent = `✓ Đã lưu tọa độ điểm xuất phát (${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)}). Bấm "Lưu" để các mốc sau tự tính km từ điểm này.`;
          return;
        }

        // Determine start coordinates from first checkpoint or leg.startCoords
        const firstCp = leg && Array.isArray(leg.checkpoints) ? leg.checkpoints[0] : null;
        const startCoords = (firstCp && typeof firstCp.lat === 'number' && typeof firstCp.lng === 'number')
          ? { lat: firstCp.lat, lng: firstCp.lng }
          : (leg && leg.startCoords ? leg.startCoords : null);

        if (startCoords) {
          setBtnState(true, 'Đang tính km...');
          fb.className = 'text-[11px] text-amber-800 font-medium leading-relaxed';
          fb.textContent = 'Đang tính khoảng cách & thời gian lái từ điểm đầu chặng...';

          const routeInfo = await fetchRoadDistanceKmAndMins(
            startCoords.lat, startCoords.lng,
            parsed.lat, parsed.lng
          );
          if (parseSeq !== _cpGmapsParseSeq) return;
          const kmInp = document.getElementById('cp-km');
          kmInp.value = routeInfo.km;
          kmInp.dataset.parsedDriveMins = String(routeInfo.mins || '');

          setBtnState(false);
          const areaSuffix = parsed.area ? ` · ${parsed.area}` : '';
          const srcNote = parsed.coordSource ? ` (${parsed.coordSource})` : '';
          fb.className = parsed.coordApprox
            ? 'text-[11px] text-amber-900 bg-[#fef4e4] border border-[#f5dfc0] rounded-lg px-2 py-1.5 font-medium leading-relaxed'
            : 'text-[11px] text-emerald-900 bg-[#edf7ef] border border-[#cbe7d0] rounded-lg px-2 py-1.5 font-medium leading-relaxed';
          fb.textContent = `✓ Đã lấy tọa độ (${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)})${srcNote}${areaSuffix} · Cách đầu chặng ${routeInfo.km} km (~${formatDuration(routeInfo.mins)}, ${routeInfo.source}). Bấm "Lưu" để cập nhật lộ trình, thống kê & VETC.`;
        } else {
          setBtnState(false);
          fb.className = 'text-[11px] text-emerald-900 bg-[#edf7ef] border border-[#cbe7d0] rounded-lg px-2 py-1.5 font-medium leading-relaxed';
          fb.textContent = `✓ Đã lưu đường dẫn & tọa độ (${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)}). Hãy nhập tọa độ điểm Xuất phát trước hoặc nhập tay số km ở trên nhé.`;
        }
      });

      document.getElementById('cp-form').addEventListener('submit', e => {
        e.preventDefault();
        const legId = document.getElementById('cp-leg-id').value;
        const cpId = document.getElementById('cp-id').value;
        const leg = state.legs.find(l => l.id === legId);
        if (!leg) return;
        ensureLegCheckpoints(leg);

        const name = document.getElementById('cp-name').value.trim();
        const kmVal = Math.max(0, Number(document.getElementById('cp-km').value) || 0);
        const stopVal = Math.max(0, Number(document.getElementById('cp-stop-mins').value) || 0);
        const statusVal = document.getElementById('cp-status').value;
        const actualTimeVal = document.getElementById('cp-actual-time').value.trim();
        const batArrRaw = document.getElementById('cp-bat-arrive').value.trim();
        const batDepRaw = document.getElementById('cp-bat-depart').value.trim();
        const targetBatRaw = (document.getElementById('cp-target-bat')?.value || '').trim();
        const batArrVal = batArrRaw === '' ? null : Math.min(100, Math.max(0, Number(batArrRaw)));
        const batDepVal = batDepRaw === '' ? null : Math.min(100, Math.max(0, Number(batDepRaw)));
        const targetBatVal = targetBatRaw === '' ? null : Math.min(100, Math.max(10, Number(targetBatRaw)));
        const batVal = batDepVal !== null ? batDepVal : batArrVal;
        const activityVal = document.getElementById('cp-activity').value.trim();

        const parsedDriveMinsRaw = document.getElementById('cp-km')?.dataset?.parsedDriveMins || '';
        const parsedDriveMins = parsedDriveMinsRaw !== '' ? Number(parsedDriveMinsRaw) : null;

        let targetIdx = -1;
        if (cpId) {
          targetIdx = leg.checkpoints.findIndex(c => c.id === cpId);
          if (targetIdx !== -1) {
            const mapUrlVal = document.getElementById('cp-mapurl').value.trim();
            const latRaw = document.getElementById('cp-lat').value.trim();
            const lngRaw = document.getElementById('cp-lng').value.trim();
            const curCp = leg.checkpoints[targetIdx];
            const tType = curCp.type || 'rest';
            let newArrTime = curCp.actualArriveTime || '';
            let newDepTime = curCp.actualDepartTime || '';
            if (statusVal === 'pending') {
              newArrTime = '';
              newDepTime = '';
            } else if (tType === 'start') {
              newDepTime = actualTimeVal;
            } else if (tType === 'arrive') {
              newArrTime = actualTimeVal;
            } else if (statusVal === 'active') {
              newArrTime = actualTimeVal;
            } else if (statusVal === 'done') {
              newDepTime = actualTimeVal;
            }
            const nextLat = latRaw !== '' ? parseFloat(latRaw) : curCp.lat;
            const nextLng = lngRaw !== '' ? parseFloat(lngRaw) : curCp.lng;
            const linkedChargerId = document.getElementById('cp-form')?.dataset?.chargerId || '';
            Object.assign(curCp, {
              name,
              kmFromStart: kmVal,
              stopMins: stopVal,
              status: statusVal,
              actualTime: statusVal === 'pending' ? '' : actualTimeVal,
              actualArriveTime: newArrTime,
              actualDepartTime: newDepTime,
              batteryPct: batVal,
              batteryArrive: batArrVal,
              batteryDepart: batDepVal,
              targetBattery: targetBatVal,
              activity: activityVal,
              mapUrl: mapUrlVal || curCp.mapUrl || '',
              lat: nextLat,
              lng: nextLng
            });
            if (linkedChargerId) curCp.chargerId = linkedChargerId;
            if (tType === 'start' && typeof nextLat === 'number' && typeof nextLng === 'number' && !Number.isNaN(nextLat) && !Number.isNaN(nextLng)) {
              leg.startCoords = { lat: nextLat, lng: nextLng };
            }
          }
        } else {
          const mapUrlVal = document.getElementById('cp-mapurl').value.trim();
          const latRaw = document.getElementById('cp-lat').value.trim();
          const lngRaw = document.getElementById('cp-lng').value.trim();
          const linkedChargerId = document.getElementById('cp-form')?.dataset?.chargerId || '';
          const newCp = {
            id: `cp-${Date.now()}`,
            name,
            type: 'rest',
            kmFromStart: kmVal,
            driveMinsFromPrev: 30,
            stopMins: stopVal,
            status: statusVal,
            actualTime: statusVal === 'pending' ? '' : actualTimeVal,
            actualArriveTime: statusVal === 'active' ? actualTimeVal : '',
            actualDepartTime: statusVal === 'done' ? actualTimeVal : '',
            batteryPct: batVal,
            batteryArrive: batArrVal,
            batteryDepart: batDepVal,
            targetBattery: targetBatVal,
            activity: activityVal,
            mapUrl: mapUrlVal,
            lat: latRaw !== '' ? parseFloat(latRaw) : null,
            lng: lngRaw !== '' ? parseFloat(lngRaw) : null
          };
          if (linkedChargerId) newCp.chargerId = linkedChargerId;
          leg.checkpoints.push(newCp);
          sortAndRebalanceCheckpoints(leg, newCp.id, parsedDriveMins);
          targetIdx = leg.checkpoints.findIndex(c => c.id === newCp.id);
        }
        if (cpId) {
          sortAndRebalanceCheckpoints(leg, cpId, parsedDriveMins);
          targetIdx = leg.checkpoints.findIndex(c => c.id === cpId);
        }

        // If marked active or done, mark earlier checkpoints as done
        if (targetIdx > 0 && (statusVal === 'active' || statusVal === 'done')) {
          for (let i = 0; i < targetIdx; i++) {
            if (leg.checkpoints[i].status !== 'done') leg.checkpoints[i].status = 'done';
          }
        }
        // If battery % provided, sync battery estimator too
        if (batVal !== null) {
          state.batteryPct = batVal;
          renderEstimator();
        }

        syncLegStatusFromCheckpoints(leg);
        state.expandedLegs[leg.id] = true;
        saveState();
        closeCheckpointModal();
        renderKPIs();
        renderItinerary();
        renderExpenses();
        renderChargers();
        const m = computeLegMetrics(leg);
        const etaText = m.finalETA !== null ? ` · Dự kiến đến ${formatHHMM(m.finalETA)}` : '';
        const savedChargerId = document.getElementById('cp-form')?.dataset?.chargerId || '';
        const actionMsg = (!cpId && savedChargerId)
          ? `Đã thêm "${name}" vào chặng ${leg.route}${etaText}`
          : `Đã cập nhật "${name}"${etaText}`;
        showToast(actionMsg);
      });

      document.getElementById('btn-delete-cp').addEventListener('click', () => {
        const legId = document.getElementById('cp-leg-id').value;
        const cpId = document.getElementById('cp-id').value;
        const leg = state.legs.find(l => l.id === legId);
        if (!leg || !cpId) return;
        const cps = leg.checkpoints || [];
        const cpIdx = cps.findIndex(c => c.id === cpId);
        if (cpIdx === -1) return;
        const [removed] = cps.splice(cpIdx, 1);
        sortAndRebalanceCheckpoints(leg);
        syncLegStatusFromCheckpoints(leg);
        saveState();
        closeCheckpointModal();
        renderKPIs();
        renderItinerary();
        renderExpenses();
        renderChargers();
        showToast(`Đã xóa mốc "${removed.name}"`, {
          duration: 4500,
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            const targetLeg = state.legs.find(l => l.id === legId);
            if (!targetLeg) return;
            targetLeg.checkpoints = targetLeg.checkpoints || [];
            targetLeg.checkpoints.splice(Math.min(cpIdx, targetLeg.checkpoints.length), 0, removed);
            sortAndRebalanceCheckpoints(targetLeg);
            syncLegStatusFromCheckpoints(targetLeg);
            saveState();
            renderKPIs();
            renderItinerary();
            renderExpenses();
            renderChargers();
            showToast('Đã khôi phục điểm dừng');
          }
        });
      });

      document.getElementById('btn-open-add').addEventListener('click', () => openLegModal(null));
      document.getElementById('btn-close-modal').addEventListener('click', closeLegModal);
      document.getElementById('btn-cancel-modal').addEventListener('click', closeLegModal);
      document.getElementById('leg-modal').addEventListener('click', e => {
        if (e.target.id === 'leg-modal') closeLegModal();
      });
      document.getElementById('f-date-picker')?.addEventListener('change', e => {
        const formatted = formatVietnameseDateFromISO(e.target.value);
        if (formatted) document.getElementById('f-date').value = formatted;
      });
      document.getElementById('f-arrive-picker')?.addEventListener('change', e => {
        if (e.target.value) document.getElementById('f-arrive').value = e.target.value;
      });
      document.querySelectorAll('.leg-quick-depart').forEach(btn => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-quick-depart');
          const inp = document.getElementById('f-depart');
          if (inp && val) inp.value = val;
        });
      });

      document.getElementById('leg-form').addEventListener('submit', e => {
        e.preventDefault();
        const id = document.getElementById('f-id').value;
        const departVal = document.getElementById('f-depart').value.trim() || '—';
        const data = {
          phase: document.getElementById('f-phase').value,
          date: document.getElementById('f-date').value.trim(),
          lunar: document.getElementById('f-lunar').value.trim(),
          route: document.getElementById('f-route').value.trim(),
          distance: Math.max(0, Number(document.getElementById('f-distance').value) || 0),
          depart: departVal,
          plannedStartMins: parseHHMM(departVal),
          arrive: document.getElementById('f-arrive').value.trim() || '—',
          charge: document.getElementById('f-charge').value.trim(),
          overnight: document.getElementById('f-overnight').value.trim(),
          cost: Math.max(0, Number(document.getElementById('f-cost').value) || 0),
          status: document.getElementById('f-status').value,
          mapUrl: document.getElementById('f-mapurl').value.trim(),
          notes: document.getElementById('f-notes').value.trim()
        };

        if (id) {
          const idx = state.legs.findIndex(l => l.id === id);
          if (idx !== -1) {
            const existing = state.legs[idx];
            const prevDist = Number(existing.distance) || 0;
            const updated = { ...existing, id, ...data };
            if (Array.isArray(updated.checkpoints) && updated.checkpoints.length >= 2) {
              const arrCp = updated.checkpoints.find(c => c.type === 'arrive');
              if (arrCp && (Number(arrCp.kmFromStart) === prevDist || Number(arrCp.kmFromStart) === 0)) {
                arrCp.kmFromStart = updated.distance;
                sortAndRebalanceCheckpoints(updated, arrCp.id);
              }
            }
            state.legs[idx] = updated;
          }
          showToast('Đã lưu cập nhật chặng');
        } else {
          const newLeg = ensureLegCheckpoints({ id: `leg-${Date.now()}`, ...data });
          state.legs.push(newLeg);
          showToast('Đã thêm chặng mới');
        }

        saveState();
        closeLegModal();
        renderKPIs();
        renderItinerary();
        if (typeof renderStays === 'function') renderStays();
        renderExpenses();
      });

      document.getElementById('btn-delete-leg').addEventListener('click', () => {
        const id = document.getElementById('f-id').value;
        if (!id) return;
        const idx = state.legs.findIndex(l => l.id === id);
        if (idx === -1) return;
        const [removed] = state.legs.splice(idx, 1);
        const wasExpanded = Boolean(state.expandedLegs[id]);
        saveState();
        closeLegModal();
        renderKPIs();
        renderItinerary();
        if (typeof renderStays === 'function') renderStays();
        renderExpenses();
        showToast(`Đã xóa "${removed.route}"`, {
          duration: 4500,
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            state.legs.splice(Math.min(idx, state.legs.length), 0, removed);
            if (wasExpanded) state.expandedLegs[removed.id] = true;
            saveState();
            renderKPIs();
            renderItinerary();
            if (typeof renderStays === 'function') renderStays();
            renderExpenses();
            showToast('Đã khôi phục chặng');
          }
        });
      });

      document.getElementById('battery-slider').addEventListener('input', e => {
        state.batteryPct = Number(e.target.value) || 85;
        saveState();
        renderEstimator();
      });

      document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          state.driveMode = btn.getAttribute('data-mode');
          saveState();
          renderEstimator();
          renderItinerary();
          renderKPIs();
        });
      });

      document.getElementById('charger-search').addEventListener('input', e => {
        state.chargerQuery = e.target.value;
        renderChargers();
      });

      document.getElementById('btn-open-add-charger')?.addEventListener('click', () => openChargerModal(null));
      document.getElementById('close-charger-modal-btn')?.addEventListener('click', closeChargerModal);
      document.getElementById('cancel-charger-modal-btn')?.addEventListener('click', closeChargerModal);
      document.getElementById('charger-modal')?.addEventListener('click', e => {
        if (e.target.id === 'charger-modal') closeChargerModal();
      });

      document.getElementById('btn-parse-charger-gmaps')?.addEventListener('click', () => {
        const raw = document.getElementById('chg-gmaps-raw')?.value || '';
        parseAndFillChargerFromMaps(raw);
      });

      document.querySelectorAll('.chg-quick-area').forEach(btn => {
        btn.addEventListener('click', () => {
          const areaInput = document.getElementById('chg-area');
          if (areaInput) {
            areaInput.value = btn.getAttribute('data-quick-area') || '';
            areaInput.focus();
          }
        });
      });

      document.getElementById('btn-clear-charger-gmaps')?.addEventListener('click', () => {
        const box = document.getElementById('chg-gmaps-raw');
        if (box) box.value = '';
        document.getElementById('chg-gmaps-status')?.classList.add('hidden');
      });

      document.getElementById('charger-form')?.addEventListener('submit', e => {
        e.preventDefault();
        const editId = document.getElementById('chg-edit-id').value;
        const item = {
          id: editId || `chg-${Date.now()}`,
          area: document.getElementById('chg-area').value.trim(),
          when: document.getElementById('chg-when').value.trim(),
          primary: document.getElementById('chg-primary').value.trim(),
          detail: document.getElementById('chg-detail').value.trim(),
          backup: document.getElementById('chg-backup').value.trim(),
          mapUrl: document.getElementById('chg-mapurl').value.trim(),
          note: document.getElementById('chg-note').value.trim()
        };
        if (!item.area || !item.primary) return;

        if (editId) {
          const idx = chargersList.findIndex(c => c.id === editId);
          if (idx !== -1) chargersList[idx] = item;
          showToast('Đã cập nhật trạm sạc');
        } else {
          chargersList.unshift(item);
          showToast(`Đã thêm "${item.primary}"`);
        }
        saveChargers();
        closeChargerModal();
        renderChargers();
      });

      document.getElementById('chargers-grid')?.addEventListener('click', e => {
        const addLegBtn = e.target.closest('[data-action="add-charger-to-leg"]');
        if (addLegBtn) {
          openAddChargerToLegPicker(addLegBtn.getAttribute('data-id'));
          return;
        }
        const goLegBtn = e.target.closest('[data-action="go-charger-leg"]');
        if (goLegBtn) {
          const lid = goLegBtn.getAttribute('data-leg-id');
          if (lid) state.expandedLegs[lid] = true;
          renderItinerary();
          switchTab('itinerary');
          return;
        }
        const editBtn = e.target.closest('[data-action="edit-charger"]');
        if (editBtn) {
          const target = chargersList.find(c => c.id === editBtn.getAttribute('data-id'));
          if (target) openChargerModal(target);
          return;
        }
        const delBtn = e.target.closest('[data-action="delete-charger"]');
        if (delBtn) {
          deleteChargerById(delBtn.getAttribute('data-id'));
        }
      });

      document.getElementById('btn-reset-chargers')?.addEventListener('click', () => {
        if (chargersList.length === 0) return;
        if (!window.confirm('Xóa toàn bộ danh sách trạm sạc hiện tại? (Lộ trình và chi tiêu không bị ảnh hưởng)')) return;
        chargersList = [];
        saveChargers();
        renderChargers();
        showToast('Đã xóa toàn bộ kho trạm sạc');
      });

      // Next Milestone Pinned Card events (Feature 2)
      const nmHost = document.getElementById('next-milestone-container');
      nmHost?.addEventListener('click', e => {
        const quickExpBtn = e.target.closest('[data-action="nm-quick-expense"]');
        if (quickExpBtn) {
          const lid = quickExpBtn.getAttribute('data-leg-id');
          const cid = quickExpBtn.getAttribute('data-cp-id');
          const leg = state.legs.find(l => l.id === lid);
          const cp = leg?.checkpoints?.find(c => c.id === cid) || null;
          openQuickExpenseForLeg(lid, cp);
          return;
        }
        if (e.target.closest('[data-action="nm-car-mode"]')) {
          openCarMode();
          return;
        }
        const editBtn = e.target.closest('[data-action="nm-edit-cp"]');
        if (editBtn) {
          openCheckpointModal(editBtn.getAttribute('data-leg-id'), editBtn.getAttribute('data-cp-id'));
          return;
        }
        const toggleBtn = e.target.closest('[data-action="nm-toggle-inline"]');
        if (toggleBtn) {
          const key = toggleBtn.getAttribute('data-key');
          nextMilestoneInlineMode = (nextMilestoneInlineMode === key) ? null : key;
          renderNextMilestone();
          if (nextMilestoneInlineMode) document.getElementById('nm-bat-input')?.focus();
          return;
        }
        if (e.target.closest('[data-action="nm-cancel-inline"]')) {
          nextMilestoneInlineMode = null;
          renderNextMilestone();
          return;
        }
        const chipBtn = e.target.closest('[data-action="nm-bat-chip"]');
        if (chipBtn) {
          const val = chipBtn.getAttribute('data-val');
          const inp = document.getElementById('nm-bat-input');
          if (inp) {
            inp.value = val;
            inp.dispatchEvent(new Event('input', { bubbles: true }));
          }
          return;
        }
        const confirmBtn = e.target.closest('[data-action="nm-confirm-inline"]');
        if (confirmBtn) {
          performCheckpointCheckIn(
            confirmBtn.getAttribute('data-leg-id'),
            confirmBtn.getAttribute('data-cp-id'),
            confirmBtn.getAttribute('data-mode'),
            document.getElementById('nm-bat-input')?.value || ''
          );
        }
      });

      nmHost?.addEventListener('input', e => {
        if (e.target.id === 'nm-bat-input') {
          const previewEl = document.getElementById('nm-next-bat-preview');
          if (!previewEl) return;
          const leg = state.legs.find(l => l.id === previewEl.getAttribute('data-leg-id'));
          const curIdx = Number(previewEl.getAttribute('data-cur-idx'));
          const val = Number(e.target.value);
          if (!leg || isNaN(val) || e.target.value.trim() === '') {
            previewEl.textContent = '';
            return;
          }
          const nextCp = leg.checkpoints[curIdx + 1];
          const pct = computePreviewNextArrivalPct(leg, curIdx, val);
          previewEl.textContent = (nextCp && pct !== null) ? `→ Tới ${nextCp.name} còn ~${pct}% pin` : '';
        }
      });

      // Share Target Chooser Modal events (Feature 3)
      document.getElementById('btn-close-share-modal')?.addEventListener('click', closeShareTargetModal);
      document.getElementById('share-target-modal')?.addEventListener('click', e => {
        if (e.target.id === 'share-target-modal') closeShareTargetModal();
      });
      document.getElementById('btn-share-to-charger')?.addEventListener('click', () => {
        const p = pendingSharePayload || { combined: '', titleHint: '' };
        closeShareTargetModal();
        switchTab('chargers');
        openChargerModal(null);
        const rawBox = document.getElementById('chg-gmaps-raw');
        if (rawBox) rawBox.value = p.combined;
        parseAndFillChargerFromMaps(p.combined, p.titleHint);
      });
      document.getElementById('btn-share-to-stay')?.addEventListener('click', () => {
        const p = pendingSharePayload || { combined: '', titleHint: '' };
        closeShareTargetModal();
        switchTab('stays');
        if (typeof openStayModal === 'function') openStayModal(null);
        const rawBox = document.getElementById('stay-gmaps-raw');
        if (rawBox) rawBox.value = p.combined;
        if (typeof parseAndFillStayFromMaps === 'function') parseAndFillStayFromMaps(p.combined, p.titleHint);
      });
      document.getElementById('btn-share-to-checkpoint')?.addEventListener('click', () => {
        const p = pendingSharePayload || { combined: '', titleHint: '' };
        const legId = document.getElementById('share-target-leg-select')?.value;
        if (!legId) return;
        closeShareTargetModal();
        switchTab('itinerary');
        openCheckpointModal(legId, null);
        const adv = document.getElementById('cp-advanced-details');
        if (adv) adv.open = true;
        const inp = document.getElementById('cp-gmaps-input');
        if (inp) inp.value = p.combined;
        document.getElementById('btn-parse-gmaps')?.click();
      });

      // Feature 4: Charger Picker inside Checkpoint Modal
      document.getElementById('btn-toggle-cp-charger-picker')?.addEventListener('click', () => {
        const panel = document.getElementById('cp-charger-picker-panel');
        const txt = document.getElementById('cp-charger-picker-btn-text');
        if (!panel) return;
        const willOpen = panel.classList.contains('hidden');
        panel.classList.toggle('hidden', !willOpen);
        if (txt) txt.textContent = willOpen ? 'Thu gọn' : `Mở kho trạm (${chargersList.length})`;
        if (willOpen) {
          const s = document.getElementById('cp-charger-picker-search');
          if (s) s.value = '';
          renderCpChargerPickerList('');
          s?.focus();
        }
      });
      document.getElementById('cp-charger-picker-search')?.addEventListener('input', e => {
        renderCpChargerPickerList(e.target.value);
      });
      document.getElementById('cp-charger-picker-list')?.addEventListener('click', e => {
        const btn = e.target.closest('[data-action="pick-cp-charger"]');
        if (!btn) return;
        const chg = chargersList.find(c => c.id === btn.getAttribute('data-id'));
        if (!chg) return;
        const cpForm = document.getElementById('cp-form');
        if (cpForm) cpForm.dataset.chargerId = chg.id || '';
        const nameEl = document.getElementById('cp-name');
        const mapEl = document.getElementById('cp-mapurl');
        const gmapsEl = document.getElementById('cp-gmaps-input');
        const actEl = document.getElementById('cp-activity');
        if (nameEl) nameEl.value = chg.area ? `${chg.primary} (${chg.area})` : chg.primary;
        if (mapEl && chg.mapUrl) mapEl.value = chg.mapUrl;
        if (actEl && !actEl.value.trim()) actEl.value = chg.detail || 'Sạc điện';
        document.getElementById('cp-charger-picker-panel')?.classList.add('hidden');
        const txt = document.getElementById('cp-charger-picker-btn-text');
        if (txt) txt.textContent = `Mở kho trạm (${chargersList.length})`;
        if (gmapsEl && chg.mapUrl) {
          gmapsEl.value = `${chg.primary}
${chg.mapUrl}`;
          document.getElementById('btn-parse-gmaps')?.click();
        } else {
          showToast(`Đã chọn trạm "${chg.primary}"`);
        }
      });

      // Feature 6: Zalo Summary Modal events
      document.getElementById('btn-open-zalo')?.addEventListener('click', openZaloSummaryModal);
      document.getElementById('btn-close-zalo-modal')?.addEventListener('click', closeZaloSummaryModal);
      document.getElementById('btn-cancel-zalo-modal')?.addEventListener('click', closeZaloSummaryModal);
      document.getElementById('zalo-summary-modal')?.addEventListener('click', e => {
        if (e.target.id === 'zalo-summary-modal') closeZaloSummaryModal();
      });
      document.querySelectorAll('.zalo-scope-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          zaloScope = btn.getAttribute('data-zalo-scope') || 'all';
          document.querySelectorAll('.zalo-scope-btn').forEach(b => {
            const active = b.getAttribute('data-zalo-scope') === zaloScope;
            b.className = active
              ? 'zalo-scope-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer'
              : 'zalo-scope-btn px-3 py-1.5 rounded-full text-xs font-medium bg-stone-100 text-stone-700 hover:bg-stone-200 cursor-pointer';
          });
          const out = document.getElementById('zalo-summary-output');
          if (out) out.value = generateZaloSummaryText();
        });
      });
      ['zalo-opt-itinerary', 'zalo-opt-expenses', 'zalo-opt-expense-items'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', () => {
          const out = document.getElementById('zalo-summary-output');
          if (out) out.value = generateZaloSummaryText();
        });
      });
      document.getElementById('btn-copy-zalo-summary')?.addEventListener('click', async () => {
        const text = document.getElementById('zalo-summary-output')?.value || '';
        if (!text) return;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
          } else {
            const ta = document.getElementById('zalo-summary-output');
            ta.select();
            document.execCommand('copy');
          }
          showToast('Đã sao chép tóm tắt gửi Zalo!');
        } catch (err) {
          const ta = document.getElementById('zalo-summary-output');
          ta?.select();
          document.execCommand('copy');
          showToast('Đã sao chép tóm tắt gửi Zalo!');
        }
      });

      document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
          closeHeaderMoreMenu();
          closeCarMode();
          closeTripSwitcherModal();
          closePickerSheet();
          closeRangeModal();
          closeChargerModal();
          if (typeof closeStayModal === 'function') closeStayModal();
          if (typeof closeStayDetailModal === 'function') closeStayDetailModal();
          closeCheckpointModal();
          closeLegModal();
          closeTripMetaModal();
          closeShareTargetModal();
          closeZaloSummaryModal();
          closeVetcLegPicker();
          closeModalAnimated('reset-modal');
        }
      });


      document.getElementById('checklist-groups').addEventListener('change', e => {
        const box = e.target.closest('[data-action="toggle-check"]');
        if (!box) return;
        const item = state.checklist.find(c => c.id === box.getAttribute('data-id'));
        if (item) {
          item.done = box.checked;
          saveState();
          renderKPIs();
          renderChecklist();
        }
      });

      document.getElementById('checklist-groups').addEventListener('click', e => {
        const del = e.target.closest('[data-action="delete-check"]');
        if (!del) return;
        const id = del.getAttribute('data-id');
        const idx = state.checklist.findIndex(c => c.id === id);
        if (idx === -1) return;
        const [removed] = state.checklist.splice(idx, 1);
        saveState();
        renderKPIs();
        renderChecklist();
        showToast(`Đã xóa "${removed.text}"`, {
          duration: 4500,
          undoLabel: 'Hoàn tác',
          onUndo: () => {
            state.checklist.splice(Math.min(idx, state.checklist.length), 0, removed);
            saveState();
            renderKPIs();
            renderChecklist();
            showToast('Đã khôi phục mục chuẩn bị');
          }
        });
      });

      document.getElementById('btn-add-check').addEventListener('click', () => {
        const input = document.getElementById('new-check-text');
        const group = document.getElementById('new-check-group').value;
        const text = input.value.trim();
        if (!text) return;
        state.checklist.push({ id: `c-${Date.now()}`, group, text, done: false });
        input.value = '';
        saveState();
        renderKPIs();
        renderChecklist();
        showToast('Đã thêm vào danh mục chuẩn bị');
      });

      document.getElementById('new-check-text').addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          document.getElementById('btn-add-check').click();
        }
      });

      // Quick amount chips
      document.querySelectorAll('.exp-quick-amt').forEach(btn => {
        btn.addEventListener('click', () => {
          const amtEl = document.getElementById('exp-amount');
          const add = Number(btn.getAttribute('data-quick-amt')) || 0;
          amtEl.value = (Number(amtEl.value) || 0) + add;
        });
      });

      // Cancel edit
      document.getElementById('btn-exp-cancel-edit').addEventListener('click', resetExpenseForm);

      // Submit expense form
      document.getElementById('expense-form').addEventListener('submit', e => {
        e.preventDefault();
        const editId = document.getElementById('exp-edit-id').value;
        const amount = Math.round(Number(document.getElementById('exp-amount').value) || 0);
        if (amount <= 0) {
          showToast('Vui lòng nhập số tiền hợp lệ');
          return;
        }
        const category = document.getElementById('exp-category').value;
        const date = document.getElementById('exp-date').value || new Date().toISOString().slice(0, 10);
        const legId = document.getElementById('exp-leg').value;
        const note = document.getElementById('exp-note').value.trim();

        if (editId) {
          const existing = state.expenses.find(x => x.id === editId);
          if (existing) {
            existing.amount = amount;
            existing.category = category;
            existing.date = date;
            existing.legId = legId;
            existing.note = note;
            showToast('Đã cập nhật khoản chi');
          }
        } else {
          state.expenses.push({
            id: `exp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            amount,
            category,
            date,
            legId,
            note,
            createdAt: Date.now()
          });
          showToast(`Đã thêm ${formatNumber(amount)} đ`);
        }
        saveState();
        resetExpenseForm();
        renderKPIs();
        renderExpenses();
      });

      // Delegate filter clicks
      document.getElementById('exp-filter-chips').addEventListener('click', e => {
        const btn = e.target.closest('.exp-filter-btn');
        if (!btn) return;
        state.expenseFilter = btn.getAttribute('data-exp-filter') || 'all';
        renderExpenses();
      });

      // Delegate edit/delete clicks on expense list
      document.getElementById('expenses-list').addEventListener('click', e => {
        const editBtn = e.target.closest('[data-exp-edit]');
        if (editBtn) {
          editExpense(editBtn.getAttribute('data-exp-edit'));
          return;
        }
        const delBtn = e.target.closest('[data-exp-del]');
        if (delBtn) {
          deleteExpense(delBtn.getAttribute('data-exp-del'));
        }
      });

      const btnToggleAll = document.getElementById('btn-toggle-all-legs');
      if (btnToggleAll) {
        btnToggleAll.addEventListener('click', () => {
          const anyExpanded = state.legs.some(l => state.expandedLegs[l.id]);
          state.legs.forEach(l => { state.expandedLegs[l.id] = !anyExpanded; });
          const txt = document.getElementById('btn-toggle-all-legs-text');
          if (txt) txt.textContent = anyExpanded ? 'Mở tất cả' : 'Thu gọn tất cả';
          renderItinerary();
        });
      }

      document.getElementById('btn-edit-trip-meta').addEventListener('click', openTripMetaModal);
      document.getElementById('trip-meta-title').addEventListener('click', openTripMetaModal);
      document.getElementById('btn-close-trip-meta').addEventListener('click', closeTripMetaModal);
      document.getElementById('btn-cancel-trip-meta').addEventListener('click', closeTripMetaModal);
      document.getElementById('trip-meta-modal').addEventListener('click', e => {
        if (e.target.id === 'trip-meta-modal') closeTripMetaModal();
      });
      document.getElementById('trip-meta-form').addEventListener('submit', e => {
        e.preventDefault();
        const title = document.getElementById('input-trip-title').value.trim();
        if (!title) return;
        state.tripMeta = {
          title,
          badge: document.getElementById('input-trip-badge').value.trim(),
          vehicle: document.getElementById('input-trip-vehicle').value.trim(),
          travelers: document.getElementById('input-trip-travelers').value.trim()
        };
        saveState();
        renderTripMeta();
        closeTripMetaModal();
        showToast('Đã cập nhật tiêu đề chuyến đi');
      });

      document.getElementById('btn-export').addEventListener('click', exportJSON);
      document.getElementById('btn-import-trigger').addEventListener('click', () => {
        triggerImportJSON();
      });

      document.getElementById('input-import-file').addEventListener('change', e => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            loadedFileHandle = null;
            applyImportedJSON(parsed, file.name);
          } catch (err) {
            showToast('Tệp dữ liệu không hợp lệ');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });

      document.getElementById('btn-open-reset').addEventListener('click', () => {
        openModalAnimated('reset-modal');
      });
      document.getElementById('btn-cancel-reset').addEventListener('click', () => {
        closeModalAnimated('reset-modal');
      });
      document.getElementById('reset-modal').addEventListener('click', e => {
        if (e.target.id === 'reset-modal') closeModalAnimated('reset-modal');
      });
      document.getElementById('btn-confirm-reset').addEventListener('click', () => {
        state.tripMeta = { ...DEFAULT_TRIP_META };
        state.legs = [];
        state.stays = [];
        state.stayQuery = '';
        state.checklist = [];
        state.expenses = [];
        state.expenseFilter = 'all';
        state.batteryPct = 85;
        state.driveMode = 'real360';
        state.driveModeRanges = { ...DEFAULT_DRIVE_MODE_RANGES };
        state.vetcRatePerKm = 1200;
        state.activePhase = 'all';
        state.expandedLegs = {};
        state.expandedNotes = {};
        state.loadedFileName = '';
        nextMilestoneInlineMode = null;
        loadedFileHandle = null;
        chargersList = [];
        saveChargers();
        saveState();
        closeModalAnimated('reset-modal');
        renderTripMeta();
        renderKPIs();
        renderItinerary();
        renderEstimator();
        renderChargers();
        if (typeof renderStays === 'function') renderStays();
        renderExpenses();
        renderChecklist();
        showToast('Đã xóa trắng dữ liệu hiện tại');
      });
    }


    // Range Modes Edit Modal
    function updateRangePreviewLabels() {
      ['real360', 'eco90', 'fast110', 'dash418'].forEach(k => {
        const inp = document.getElementById(`input-range-${k}`);
        const prev = document.getElementById(`preview-range-${k}`);
        if (!inp || !prev) return;
        const val = Number(inp.value) || 0;
        prev.textContent = val > 0 ? `~${(val / 100).toFixed(1).replace('.', ',')} km/%` : '—';
      });
    }

    function openRangeModal() {
      const ranges = getDriveModeRanges();
      ['real360', 'eco90', 'fast110', 'dash418'].forEach(k => {
        const inp = document.getElementById(`input-range-${k}`);
        if (inp) inp.value = ranges[k] ?? DEFAULT_DRIVE_MODE_RANGES[k];
      });
      updateRangePreviewLabels();
      const rm = document.getElementById('range-modes-modal');
      openModalAnimated(rm);
      refreshIcons(rm);
    }

    function closeRangeModal() {
      closeModalAnimated('range-modes-modal');
    }

    document.getElementById('open-range-modal-btn')?.addEventListener('click', openRangeModal);
    document.getElementById('close-range-modal-btn')?.addEventListener('click', closeRangeModal);
    document.getElementById('range-modes-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'range-modes-modal') closeRangeModal();
    });
    ['real360', 'eco90', 'fast110', 'dash418'].forEach(k => {
      document.getElementById(`input-range-${k}`)?.addEventListener('input', updateRangePreviewLabels);
    });
    document.getElementById('range-reset-default-btn')?.addEventListener('click', () => {
      ['real360', 'eco90', 'fast110', 'dash418'].forEach(k => {
        const inp = document.getElementById(`input-range-${k}`);
        if (inp) inp.value = DEFAULT_DRIVE_MODE_RANGES[k];
      });
      updateRangePreviewLabels();
    });
    document.getElementById('range-use-actual-btn')?.addEventListener('click', () => {
      let sumBatKm = 0;
      let sumBat = 0;
      state.legs.forEach(leg => {
        if ((Number(leg.distance) || 0) <= 0) return;
        const st = computeLegActualStats(leg);
        if (st && st.batKmDone > 0 && st.batUsedPct > 0) {
          sumBatKm += st.batKmDone;
          sumBat += st.batUsedPct;
        }
      });
      if (sumBat > 0 && sumBatKm > 0) {
        const actualRange = Math.max(100, Math.min(800, Math.round((sumBatKm / sumBat) * 100)));
        const inp = document.getElementById('input-range-real360');
        if (inp) inp.value = actualRange;
        updateRangePreviewLabels();
        showToast(`Đã lấy mức thực tế: ${actualRange} km/100%`);
      } else {
        showToast('Chưa có dữ liệu pin thực tế trên đường để tính');
      }
    });
    document.getElementById('range-modes-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      state.driveModeRanges = normalizeDriveModeRanges({
        real360: document.getElementById('input-range-real360').value,
        eco90: document.getElementById('input-range-eco90').value,
        fast110: document.getElementById('input-range-fast110').value,
        dash418: document.getElementById('input-range-dash418').value
      });
      saveState();
      renderEstimator();
      renderItinerary();
      renderKPIs();
      closeRangeModal();
      const activeMeta = getDriveModeMeta(state.driveMode);
      showToast(`Đã đồng bộ lịch trình theo ${activeMeta.label} (${activeMeta.rangeKm} km/100%)`);
    });

    // Init
    if (typeof APP_VERSION !== 'undefined') {
      const versionEl = document.getElementById('app-version-label');
      if (versionEl) versionEl.textContent = `v${APP_VERSION}`;
      const menuVerEl = document.getElementById('menu-version-label');
      if (menuVerEl) menuVerEl.textContent = `v${APP_VERSION}`;
    }
    initTheme();
    loadState();
    initTripsStore();
    applyVehicleType(state.vehicleType, false);
    loadChargers();
    bindEvents();
    bindEnhancementEvents();
    if (typeof bindStayEvents === 'function') bindStayEvents();
    if (typeof initModalMotionObserver === 'function') initModalMotionObserver();
    renderTripMeta();
    renderKPIs();
    renderItinerary();
    renderEstimator();
    renderChargers();
    if (typeof renderStays === 'function') renderStays();
    // Bind custom picker controls (v1.2.4)
    document.getElementById('btn-close-picker-sheet')?.addEventListener('click', closePickerSheet);
    document.getElementById('custom-picker-sheet')?.addEventListener('click', (e) => {
      if (e.target.id === 'custom-picker-sheet') closePickerSheet();
    });
    document.getElementById('btn-exp-leg-picker')?.addEventListener('click', () => {
      const curVal = document.getElementById('exp-leg')?.value || '';
      const opts = [
        { value: '', label: 'Chung / Không gắn chặng', sublabel: 'Áp dụng cho toàn chuyến đi' },
        ...state.legs.map(l => ({
          value: l.id,
          label: l.route,
          sublabel: [l.date, l.phase].filter(Boolean).join(' · ')
        }))
      ];
      openPickerSheet({
        title: 'Gắn với chặng di chuyển',
        options: opts,
        selectedValue: curVal,
        onSelect: (val) => {
          const inp = document.getElementById('exp-leg');
          if (inp) inp.value = val;
          populateExpenseLegSelect();
        }
      });
    });
    document.getElementById('btn-share-leg-picker')?.addEventListener('click', () => {
      const curVal = document.getElementById('share-target-leg-select')?.value || '';
      const opts = state.legs.map(l => ({
        value: l.id,
        label: l.route,
        sublabel: [l.date, l.status].filter(Boolean).join(' · ')
      }));
      openPickerSheet({
        title: 'Chọn chặng để thêm mốc dừng',
        options: opts,
        selectedValue: curVal,
        onSelect: (val) => {
          const inp = document.getElementById('share-target-leg-select');
          const lbl = document.getElementById('share-leg-picker-label');
          if (inp) inp.value = val;
          if (lbl) lbl.textContent = getLegPickerLabel(val, 'Chọn chặng...');
        }
      });
    });
    bindSegmentedControl('f-phase', 'f-phase-pills');
    bindSegmentedControl('f-status', 'f-status-pills');
    renderExpenseCategoryChips(document.getElementById('exp-category')?.value || EXPENSE_CATEGORIES[0].id);

    renderExpenses();
    renderChecklist();
    handleIncomingShareTarget();
    refreshIcons();
requestAnimationFrame(() => {
  updateNavSlidingPill(state.activeTab);
  scheduleAutoMarquee();
});
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => scheduleAutoMarquee());
}
window.addEventListener('resize', () => {
  updateNavSlidingPill(state.activeTab);
  scheduleAutoMarquee();
});
