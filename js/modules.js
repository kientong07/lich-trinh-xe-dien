// Chargers, Checklist, Expenses, Picker Sheet, Zalo Export & JSON Import/Export

const CHARGERS_STORAGE_KEY = 'tet2027_vf6_chargers_v1';
const DEFAULT_CHARGERS_LIST = CHARGERS.map((c, idx) => ({ id: `chg-def-${idx + 1}`, ...c }));
let chargersList = [];

function normalizeCharger(c, fallbackId) {
  return {
    id: c.id || fallbackId,
    area: String(c.area || '').trim(),
    when: String(c.when || '').trim(),
    primary: String(c.primary || '').trim(),
    detail: String(c.detail || '').trim(),
    backup: String(c.backup || '').trim(),
    note: String(c.note || '').trim(),
    mapUrl: String(c.mapUrl || '').trim()
  };
}

function loadChargers() {
  try {
    const raw = localStorage.getItem(CHARGERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        chargersList = parsed.map((c, idx) => normalizeCharger(c, `chg-${Date.now()}-${idx}`));
        return;
      }
    }
  } catch (e) {
    // fallback to defaults
  }
  chargersList = JSON.parse(JSON.stringify(DEFAULT_CHARGERS_LIST));
}

function saveChargers() {
  try {
    localStorage.setItem(CHARGERS_STORAGE_KEY, JSON.stringify(chargersList));
  } catch (e) {
    // ignore storage errors
  }
}

function openChargerModal(charger = null) {
  const modal = document.getElementById('charger-modal');
  const isEdit = Boolean(charger);
  document.getElementById('charger-modal-title').textContent = isEdit ? 'Chỉnh sửa trạm sạc' : 'Thêm trạm sạc mới';
  document.getElementById('chg-edit-id').value = isEdit ? charger.id : '';
  document.getElementById('chg-area').value = isEdit ? (charger.area || '') : '';
  document.getElementById('chg-when').value = isEdit ? (charger.when || '') : '';
  document.getElementById('chg-primary').value = isEdit ? (charger.primary || '') : '';
  document.getElementById('chg-detail').value = isEdit ? (charger.detail || '') : '';
  document.getElementById('chg-backup').value = isEdit ? (charger.backup || '') : '';
  document.getElementById('chg-mapurl').value = isEdit ? (charger.mapUrl || '') : '';
  document.getElementById('chg-note').value = isEdit ? (charger.note || '') : '';
  document.getElementById('chg-gmaps-raw').value = '';
  const statusEl = document.getElementById('chg-gmaps-status');
  if (statusEl) statusEl.classList.add('hidden');
  openModalAnimated(modal);
  refreshIcons(modal);
}

function closeChargerModal() {
  closeModalAnimated('charger-modal');
}

function deleteChargerById(id) {
  const idx = chargersList.findIndex(c => c.id === id);
  if (idx === -1) return;
  const [removed] = chargersList.splice(idx, 1);
  saveChargers();
  renderChargers();
  showToast(`Đã xóa "${removed.primary || removed.area}"`, {
    duration: 4500,
    undoLabel: 'Hoàn tác',
    onUndo: () => {
      chargersList.splice(Math.min(idx, chargersList.length), 0, removed);
      saveChargers();
      renderChargers();
      showToast('Đã khôi phục trạm sạc');
    }
  });
}

let pendingSharePayload = null;

function openShareTargetModal(combined, titleHint) {
  pendingSharePayload = { combined, titleHint };
  const preview = document.getElementById('share-preview-text');
  if (preview) preview.textContent = combined || titleHint || '';

  const sel = document.getElementById('share-target-leg-select');
  const labelEl = document.getElementById('share-leg-picker-label');
  const wrap = document.getElementById('share-leg-select-wrap');
  const noLegHint = document.getElementById('share-no-leg-hint');
  if (sel && wrap && noLegHint) {
    if (state.legs.length > 0) {
      const activeLeg = state.legs.find(l => l.status === 'Đang đi')
        || state.legs.find(l => l.status !== 'Hoàn thành')
        || state.legs[0];
      sel.value = activeLeg ? activeLeg.id : state.legs[0].id;
      if (labelEl) labelEl.textContent = getLegPickerLabel(sel.value, 'Chọn chặng...');
      wrap.classList.remove('hidden');
      noLegHint.classList.add('hidden');
    } else {
      sel.value = '';
      if (labelEl) labelEl.textContent = 'Chưa có chặng';
      wrap.classList.add('hidden');
      noLegHint.classList.remove('hidden');
    }
  }
  const sm = document.getElementById('share-target-modal');
  openModalAnimated(sm);
  refreshIcons(sm);
}

function closeShareTargetModal() {
  closeModalAnimated('share-target-modal');
}

function handleIncomingShareTarget() {
  try {
    const params = new URLSearchParams(window.location.search);
    const shareTitle = (params.get('share_title') || '').trim();
    const shareText = (params.get('share_text') || '').trim();
    const shareUrl = (params.get('share_url') || '').trim();
    if (!shareTitle && !shareText && !shareUrl) return;

    const parts = [];
    if (shareTitle && !shareText.includes(shareTitle)) parts.push(shareTitle);
    if (shareText) parts.push(shareText);
    if (shareUrl && !shareText.includes(shareUrl)) parts.push(shareUrl);
    const combined = parts.join('\n').trim();

    const cleanUrl = window.location.pathname + window.location.hash;
    window.history.replaceState({}, document.title, cleanUrl);

    openShareTargetModal(combined, shareTitle);
  } catch (e) {
    // ignore URL parse issues
  }
}

function findChargerLinkedCheckpoints(charger) {
  if (!charger || !Array.isArray(state.legs)) return [];
  const matches = [];
  const chgMap = (charger.mapUrl || '').trim();
  const chgNameNorm = (charger.primary || '').trim().toLowerCase();
  const chgFullLabelNorm = charger.area
    ? `${charger.primary || ''} (${charger.area})`.trim().toLowerCase()
    : chgNameNorm;
  state.legs.forEach(leg => {
    const cps = Array.isArray(leg.checkpoints) ? leg.checkpoints : [];
    const found = cps.find(cp => {
      if (cp.chargerId && cp.chargerId === charger.id) return true;
      if (chgMap.length >= 12 && cp.mapUrl && cp.mapUrl.trim() === chgMap) return true;
      if (chgNameNorm.length >= 6 && cp.name) {
        const cpNameNorm = cp.name.trim().toLowerCase();
        if (cpNameNorm === chgNameNorm || cpNameNorm === chgFullLabelNorm) return true;
      }
      return false;
    });
    if (found) matches.push({ leg, cp: found });
  });
  return matches;
}

function openCheckpointModalWithCharger(legId, chg) {
  if (!legId || !chg || typeof openCheckpointModal !== 'function') return;
  openCheckpointModal(legId, null);
  const cpForm = document.getElementById('cp-form');
  if (cpForm) cpForm.dataset.chargerId = chg.id || '';

  const modalTitle = document.getElementById('cp-modal-title');
  if (modalTitle) modalTitle.textContent = 'Thêm trạm sạc vào lộ trình';

  const nameEl = document.getElementById('cp-name');
  const mapEl = document.getElementById('cp-mapurl');
  const gmapsEl = document.getElementById('cp-gmaps-input');
  const actEl = document.getElementById('cp-activity');
  const stopEl = document.getElementById('cp-stop-mins');
  const adv = document.getElementById('cp-advanced-details');
  if (adv) adv.open = true;

  if (nameEl) nameEl.value = chg.area ? `${chg.primary} (${chg.area})` : chg.primary;
  if (stopEl) stopEl.value = 30;
  if (actEl) {
    const actParts = [chg.detail || 'Sạc điện'];
    if (chg.backup) actParts.push(`Dự phòng: ${chg.backup}`);
    actEl.value = actParts.join(' · ');
  }
  if (mapEl && chg.mapUrl) mapEl.value = chg.mapUrl;

  if (gmapsEl && chg.mapUrl) {
    gmapsEl.value = `${chg.primary}\n${chg.mapUrl}`;
    document.getElementById('btn-parse-gmaps')?.click();
  } else {
    showToast(`Đã điền sẵn "${chg.primary}" — kiểm tra Km rồi bấm Lưu`);
    setTimeout(() => document.getElementById('cp-km')?.focus(), 220);
  }
}

function openAddChargerToLegPicker(chargerId) {
  const chg = chargersList.find(c => c.id === chargerId);
  if (!chg) return;
  if (!Array.isArray(state.legs) || state.legs.length === 0) {
    showToast('Chưa có chặng nào trong lộ trình. Hãy tạo chặng trước nhé.');
    return;
  }

  const linkedMap = new Map(findChargerLinkedCheckpoints(chg).map(m => [m.leg.id, m.cp]));
  const preferredLeg = state.legs.find(l => l.status === 'Đang đi')
    || state.legs.find(l => l.status !== 'Hoàn thành')
    || state.legs[0];

  const options = state.legs.map(l => {
    const existingCp = linkedMap.get(l.id);
    const subParts = [
      l.date,
      l.phase,
      existingCp ? `Đã có tại Km ${existingCp.kmFromStart ?? 0} (bấm để cập nhật)` : ''
    ].filter(Boolean);
    return {
      value: l.id,
      label: l.route,
      sublabel: subParts.join(' · ')
    };
  });

  openPickerSheet({
    title: `Thêm "${chg.primary}" vào chặng`,
    options,
    selectedValue: preferredLeg ? preferredLeg.id : '',
    onSelect: (legId) => {
      const existingCp = linkedMap.get(legId);
      if (existingCp) {
        openCheckpointModal(legId, existingCp.id);
        showToast('Đang mở mốc trạm sạc đã có trên chặng này');
        return;
      }
      openCheckpointModalWithCharger(legId, chg);
    }
  });
}

function renderChargers() {
  const badge = document.getElementById('chargers-count-badge');
  if (badge) badge.textContent = `${chargersList.length} trạm`;

  const q = state.chargerQuery.trim().toLowerCase();
  const list = !q
    ? chargersList
    : chargersList.filter(c =>
        (c.area || '').toLowerCase().includes(q) ||
        (c.primary || '').toLowerCase().includes(q) ||
        (c.backup || '').toLowerCase().includes(q) ||
        (c.detail || '').toLowerCase().includes(q) ||
        (c.note || '').toLowerCase().includes(q) ||
        (c.when || '').toLowerCase().includes(q)
      );

  const grid = document.getElementById('chargers-grid');
  if (!grid) return;
  if (list.length === 0) {
    const emptyMsg = q
      ? `Không tìm thấy trạm sạc khớp với "${escapeHtml(state.chargerQuery)}".`
      : 'Danh sách trạm sạc đang trống. Bấm "+ Thêm trạm sạc" để tạo mới.';
    grid.innerHTML = `<div class="md:col-span-2 lg:col-span-3 bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">${emptyMsg}</div>`;
    return;
  }

  grid.innerHTML = list.map(c => {
    const linkedList = findChargerLinkedCheckpoints(c);
    return `
    <div class="card-hover bento-card border border-stone-200/80 p-4 flex flex-col justify-between gap-3">
      <div class="space-y-2">
        <div class="flex items-start justify-between gap-2">
          <span class="px-2.5 py-0.5 rounded-full bg-[#edf7ef] border border-[#cbe7d0] text-emerald-800 text-[11px] font-semibold">${escapeHtml(c.area || 'Chưa rõ khu vực')}</span>
          <span class="text-[11px] text-stone-400 text-right">${escapeHtml(c.when || '')}</span>
        </div>
        <h3 class="text-sm font-bold text-stone-900 leading-snug">${escapeHtml(c.primary)}</h3>
        ${linkedList.length > 0 ? `
          <div class="flex flex-wrap gap-1.5">
            ${linkedList.map(({ leg, cp }) => `
              <button type="button" data-action="go-charger-leg" data-leg-id="${escapeHtml(leg.id)}" title="Xem mốc này trong Lộ trình" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#edf7ef] hover:bg-[#ddf0e0] border border-[#cbe7d0] text-[11px] font-semibold text-emerald-800 max-w-full transition cursor-pointer">
                <i data-lucide="route" class="w-3 h-3 text-emerald-600 shrink-0"></i>
                <span class="truncate">Mốc: ${escapeHtml(leg.route)} (Km ${cp.kmFromStart ?? 0})</span>
              </button>
            `).join('')}
          </div>
        ` : ''}
        ${c.detail ? `<p class="text-xs text-stone-600 flex items-start gap-1.5">
          <i data-lucide="zap" class="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5"></i>
          <span>${escapeHtml(c.detail)}</span>
        </p>` : ''}
        ${c.backup ? `<p class="text-xs text-stone-500"><strong class="text-stone-700">Dự phòng:</strong> ${escapeHtml(c.backup)}</p>` : ''}
        ${c.note ? `<p class="text-xs text-stone-500 leading-relaxed bg-[#f6f4ef] rounded-2xl p-2.5 border border-stone-200/60">${escapeHtml(c.note)}</p>` : ''}
      </div>
      <div class="space-y-2 pt-1">
        <button type="button" data-action="add-charger-to-leg" data-id="${escapeHtml(c.id)}" class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#edf7ef] hover:bg-[#ddf0e0] border border-[#cbe7d0] text-emerald-800 text-xs font-bold transition cursor-pointer">
          <i data-lucide="route" class="w-3.5 h-3.5 text-emerald-700 shrink-0"></i>
          <span>${linkedList.length > 0 ? 'Thêm vào mốc chặng khác' : 'Thêm vào mốc lịch trình'}</span>
        </button>
        <div class="flex items-center gap-1.5">
          ${c.mapUrl ? `<a href="${escapeHtml(c.mapUrl)}" target="_blank" rel="noopener noreferrer" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition">
            <i data-lucide="map-pin" class="w-3.5 h-3.5"></i>
            Mở Google Maps
          </a>` : `<span class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-stone-100 text-stone-400 text-xs font-medium">Chưa có đường dẫn bản đồ</span>`}
          <button type="button" data-action="edit-charger" data-id="${escapeHtml(c.id)}" title="Chỉnh sửa trạm sạc" class="p-2 rounded-2xl bg-[#f4f3ef] hover:bg-amber-100 hover:text-amber-900 text-stone-600 transition cursor-pointer shrink-0">
            <i data-lucide="pencil" class="w-4 h-4"></i>
          </button>
          <button type="button" data-action="delete-charger" data-id="${escapeHtml(c.id)}" title="Xóa trạm sạc" class="p-2 rounded-2xl bg-[#f4f3ef] hover:bg-rose-100 hover:text-rose-700 text-stone-500 transition cursor-pointer shrink-0">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    </div>
  `;
  }).join('');

  refreshIcons(grid);
}

function renderChecklist() {
  const container = document.getElementById('checklist-groups');
  const sel = document.getElementById('new-check-group');
  const baseGroups = isGasMode()
    ? ['Xe hơi', 'Hành lý & Gia đình', 'Giấy tờ & Khác']
    : ['Xe điện', 'Hành lý & Gia đình', 'Giấy tờ & Khác'];
  const dynamicGroups = [];
  state.checklist.forEach(i => {
    const g = (i.group || '').trim();
    if (g && !dynamicGroups.includes(g)) dynamicGroups.push(g);
  });
  const chipHost = document.getElementById('new-check-group-chips');
  if (sel && chipHost) {
    const opts = dynamicGroups.length > 0 ? [...new Set([...dynamicGroups, ...baseGroups])] : baseGroups;
    const curVal = opts.includes(sel.value) ? sel.value : opts[0];
    sel.value = curVal;
    chipHost.innerHTML = opts.map(g => {
      const active = g === curVal;
      return `<button type="button" data-check-group="${escapeHtml(g)}" class="px-3 py-1.5 rounded-xl border text-xs transition cursor-pointer ${
        active
          ? 'bg-[#edf7ef] border-emerald-500 text-emerald-900 font-bold shadow-xs'
          : 'bg-stone-50 border-stone-200 text-stone-600 font-medium hover:bg-white hover:border-stone-300'
      }">${escapeHtml(g)}</button>`;
    }).join('');
    if (!chipHost.dataset.delegated) {
      chipHost.dataset.delegated = '1';
      chipHost.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-check-group]');
        if (!btn) return;
        sel.value = btn.getAttribute('data-check-group');
        renderChecklist();
      });
    }
  }

  if (state.checklist.length === 0) {
    container.innerHTML = `
      <div class="bento-card border border-stone-200/80 p-8 text-center space-y-2">
        <div class="text-sm font-bold text-stone-800">Chưa có mục chuẩn bị nào</div>
        <p class="text-xs text-stone-500">Nạp tệp dữ liệu lịch trình hoặc thêm đồ cần chuẩn bị ở khung phía trên.</p>
      </div>`;
    return;
  }

  const groups = dynamicGroups.length > 0 ? dynamicGroups : baseGroups;
  container.innerHTML = groups.map(group => {
    const items = state.checklist.filter(i => i.group === group);
    const done = items.filter(i => i.done).length;
    const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;

    return `
      <div class="bento-card border border-stone-200/80 overflow-hidden">
        <div class="px-4 py-3 bg-[#f7f5f0] border-b border-stone-200/70 flex items-center justify-between gap-2">
          <h3 class="text-sm font-bold text-stone-900">${escapeHtml(group)}</h3>
          <span class="text-xs font-semibold text-emerald-700 tabular-nums">${done}/${items.length} (${pct}%)</span>
        </div>
        <ul class="divide-y divide-stone-100">
          ${items.map(item => `
            <li class="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#faf8f4]">
              <label class="flex items-start gap-3 flex-1 cursor-pointer">
                <input data-action="toggle-check" data-id="${escapeHtml(item.id)}" type="checkbox" ${item.done ? 'checked' : ''} class="mt-0.5 w-4 h-4 rounded border-stone-300 text-emerald-600 focus:ring-emerald-500 accent-emerald-600 cursor-pointer" />
                <span class="text-sm ${item.done ? 'line-through text-stone-400' : 'text-stone-700'}">${escapeHtml(item.text)}</span>
              </label>
              <button data-action="delete-check" data-id="${escapeHtml(item.id)}" type="button" title="Xóa mục" class="p-1 rounded-lg text-stone-300 hover:text-red-600 hover:bg-red-50 transition cursor-pointer">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  }).join('');

  refreshIcons(container);
}

function getExpenseCatMeta(catId) {
  if (catId === GAS_EXPENSE_CATEGORY.id) return GAS_EXPENSE_CATEGORY;
  return EXPENSE_CATEGORIES.find(c => c.id === catId) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

// =========================================================
// Custom Light-Theme Pickers (Bottom Sheet, Chips, Pills) - v1.2.4
// =========================================================
let activePickerOnSelect = null;

function closePickerSheet() {
  closeModalAnimated('custom-picker-sheet');
  activePickerOnSelect = null;
}

function openPickerSheet({ title, options, selectedValue, onSelect }) {
  const sheet = document.getElementById('custom-picker-sheet');
  const titleEl = document.getElementById('picker-sheet-title');
  const listEl = document.getElementById('picker-sheet-options');
  if (!sheet || !titleEl || !listEl) return;

  titleEl.textContent = title || 'Chọn mục';
  activePickerOnSelect = onSelect;

  listEl.innerHTML = options.map((opt, idx) => {
    const isSelected = String(opt.value) === String(selectedValue ?? '');
    return `
      <button type="button" data-picker-idx="${idx}" class="w-full text-left px-3.5 py-3 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ${
        isSelected
          ? 'bg-[#edf7ef] border-emerald-400 text-emerald-950 shadow-xs'
          : 'bg-white border-stone-200/80 text-stone-800 hover:bg-stone-50 hover:border-stone-300'
      }">
        <div class="min-w-0 flex-1">
          <div class="text-sm ${isSelected ? 'font-bold text-emerald-950' : 'font-semibold text-stone-800'} leading-snug">${escapeHtml(opt.label)}</div>
          ${opt.sublabel ? `<div class="text-[11px] ${isSelected ? 'text-emerald-700' : 'text-stone-500'} mt-0.5">${escapeHtml(opt.sublabel)}</div>` : ''}
        </div>
        <span class="w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
          isSelected ? 'bg-emerald-700 text-white' : 'border border-stone-300 bg-white'
        }">
          ${isSelected ? '<i data-lucide="check" class="w-3.5 h-3.5"></i>' : ''}
        </span>
      </button>
    `;
  }).join('');

  listEl.querySelectorAll('[data-picker-idx]').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-picker-idx'));
      const chosen = options[i];
      const cb = activePickerOnSelect;
      closePickerSheet();
      if (chosen && typeof cb === 'function') cb(chosen.value, chosen);
    });
  });

  openModalAnimated(sheet);
  refreshIcons(sheet);
}

function renderExpenseCategoryChips(selectedVal) {
  const input = document.getElementById('exp-category');
  const host = document.getElementById('exp-category-chips');
  if (!input || !host) return;
  const baseCats = getActiveExpenseCategories();
  const cur = selectedVal !== undefined ? selectedVal : (input.value || baseCats[0].id);
  input.value = cur;

  const cats = [...baseCats];
  if (cur && !cats.some(c => c.id === cur)) {
    cats.push(getExpenseCatMeta(cur));
  }

  host.innerHTML = cats.map(c => {
    const active = c.id === cur;
    return `
      <button type="button" data-exp-cat="${escapeHtml(c.id)}" class="flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs transition cursor-pointer min-w-0 ${
        active
          ? 'bg-[#edf7ef] border-emerald-500 text-emerald-900 font-bold shadow-xs'
          : 'bg-stone-50 border-stone-200 text-stone-700 font-medium hover:bg-white hover:border-stone-300'
      }">
        <i data-lucide="${c.icon}" class="w-3.5 h-3.5 shrink-0 ${active ? 'text-emerald-700' : 'text-stone-400'}"></i>
        <span class="truncate">${escapeHtml(c.id)}</span>
      </button>
    `;
  }).join('');

  if (!host.dataset.delegated) {
    host.dataset.delegated = '1';
    host.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-exp-cat]');
      if (!btn) return;
      renderExpenseCategoryChips(btn.getAttribute('data-exp-cat'));
    });
  }
  refreshIcons(host);
}

function getLegPickerLabel(legId, emptyLabel) {
  if (!legId) return emptyLabel;
  const leg = state.legs.find(l => l.id === legId);
  if (!leg) return emptyLabel;
  return leg.date ? `${leg.route} (${leg.date})` : leg.route;
}

function syncSegmentedControl(inputId, containerId, val) {
  const input = document.getElementById(inputId);
  const box = document.getElementById(containerId);
  if (!input || !box) return;
  input.value = val;
  box.querySelectorAll('[data-seg-val]').forEach(btn => {
    const active = btn.getAttribute('data-seg-val') === val;
    btn.className = active
      ? 'px-2 py-2 rounded-xl border border-emerald-600 bg-[#edf7ef] text-emerald-900 text-xs font-bold shadow-xs transition cursor-pointer'
      : 'px-2 py-2 rounded-xl border border-stone-200 bg-stone-50 hover:bg-white text-stone-600 text-xs font-medium transition cursor-pointer';
  });
}

function bindSegmentedControl(inputId, containerId) {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.querySelectorAll('[data-seg-val]').forEach(btn => {
    btn.addEventListener('click', () => {
      syncSegmentedControl(inputId, containerId, btn.getAttribute('data-seg-val'));
    });
  });
}

function populateExpenseLegSelect() {
  const input = document.getElementById('exp-leg');
  const labelEl = document.getElementById('exp-leg-label');
  if (!input || !labelEl) return;
  const current = input.value;
  if (current && !state.legs.some(l => l.id === current)) {
    input.value = '';
  }
  labelEl.textContent = getLegPickerLabel(input.value, 'Chung / Không gắn chặng');
}

function resetExpenseForm() {
  document.getElementById('exp-edit-id').value = '';
  document.getElementById('exp-amount').value = '';
  document.getElementById('exp-note').value = '';
  document.getElementById('exp-leg').value = '';
  populateExpenseLegSelect();
  const activeCats = getActiveExpenseCategories();
  const curCat = document.getElementById('exp-category')?.value;
  renderExpenseCategoryChips(activeCats.some(c => c.id === curCat) ? curCat : activeCats[0].id);
  const dateEl = document.getElementById('exp-date');
  if (dateEl && !dateEl.value) {
    const now = new Date();
    dateEl.value = now.toISOString().slice(0, 10);
  }
  document.getElementById('exp-form-title').innerHTML = '<i data-lucide="plus-circle" class="w-4 h-4 text-emerald-700"></i> Thêm khoản chi tiêu mới';
  document.getElementById('btn-exp-submit-text').textContent = 'Thêm khoản chi';
  document.getElementById('btn-exp-cancel-edit').classList.add('hidden');
  refreshIcons(document.getElementById('expense-form'));
}

function editExpense(id) {
  const item = state.expenses.find(e => e.id === id);
  if (!item) return;
  populateExpenseLegSelect();
  document.getElementById('exp-edit-id').value = item.id;
  document.getElementById('exp-amount').value = item.amount || '';
  renderExpenseCategoryChips(item.category || 'Khác');
  document.getElementById('exp-date').value = item.date || '';
  document.getElementById('exp-leg').value = item.legId || '';
  populateExpenseLegSelect();
  document.getElementById('exp-note').value = item.note || '';
  document.getElementById('exp-form-title').innerHTML = '<i data-lucide="pencil" class="w-4 h-4 text-amber-600"></i> Chỉnh sửa khoản chi';
  document.getElementById('btn-exp-submit-text').textContent = 'Lưu thay đổi';
  document.getElementById('btn-exp-cancel-edit').classList.remove('hidden');
  document.getElementById('expense-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
  document.getElementById('exp-amount').focus();
  refreshIcons(document.getElementById('expense-form'));
}

function deleteExpense(id) {
  const idx = state.expenses.findIndex(e => e.id === id);
  if (idx === -1) return;
  const [removed] = state.expenses.splice(idx, 1);
  saveState();
  renderKPIs();
  renderExpenses();
  if (typeof renderStays === 'function') renderStays();
  showToast(`Đã xóa khoản chi ${formatNumber(removed.amount)} đ`, {
    duration: 4500,
    undoLabel: 'Hoàn tác',
    onUndo: () => {
      state.expenses.splice(Math.min(idx, state.expenses.length), 0, removed);
      saveState();
      renderKPIs();
      renderExpenses();
      if (typeof renderStays === 'function') renderStays();
      showToast('Đã khôi phục khoản chi');
    }
  });
}

function renderExpenses() {
  populateExpenseLegSelect();
  const dateEl = document.getElementById('exp-date');
  if (dateEl && !dateEl.value) {
    dateEl.value = new Date().toISOString().slice(0, 10);
  }

  const list = Array.isArray(state.expenses) ? state.expenses : [];
  const total = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const vetcTotal = list.filter(e => e.category === 'VETC / Cầu đường').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const plannedTotal = state.legs.reduce((s, l) => s + (Number(l.cost) || 0), 0);

  document.getElementById('exp-summary-total').textContent = `${formatNumber(total)} đ`;
  document.getElementById('exp-summary-count').textContent = `${list.length} khoản chi đã lưu trên máy`;
  document.getElementById('exp-summary-vetc').textContent = `${formatNumber(vetcTotal)} đ`;
  const vetcSum = computeTripVetcSummary();
  const vetcEstEl = document.getElementById('exp-summary-vetc-est');
  if (vetcEstEl) vetcEstEl.textContent = vetcSum.officialLegs > 0
    ? `Biểu phí CĐBVN: ${formatNumber(vetcSum.total)} đ`
    : `Dự kiến: ~${formatNumber(vetcSum.total)} đ (${formatNumber(state.vetcRatePerKm)}đ/km)`;
  renderVetcEstimator();
  document.getElementById('exp-summary-planned').textContent = `${formatNumber(plannedTotal)} đ`;

  // Filter chips
  const chipsEl = document.getElementById('exp-filter-chips');
  const baseCatList = getActiveExpenseCategories();
  const extraCatObjs = [];
  list.forEach(e => {
    if (e.category && !baseCatList.some(c => c.id === e.category) && !extraCatObjs.some(c => c.id === e.category)) {
      extraCatObjs.push(getExpenseCatMeta(e.category));
    }
  });
  const activeCatList = [...baseCatList, ...extraCatObjs];
  if (state.expenseFilter !== 'all' && !activeCatList.some(c => c.id === state.expenseFilter)) {
    state.expenseFilter = 'all';
  }
  const allActive = state.expenseFilter === 'all';
  chipsEl.innerHTML = [
    `<button type="button" data-exp-filter="all" class="exp-filter-btn px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${allActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs' : 'bg-white text-stone-600 border border-stone-200 hover:bg-emerald-50/50 hover:text-emerald-700'}">Tất cả (${list.length})</button>`,
    ...activeCatList.map(c => {
      const cnt = list.filter(e => e.category === c.id).length;
      const active = state.expenseFilter === c.id;
      return `<button type="button" data-exp-filter="${escapeHtml(c.id)}" class="exp-filter-btn px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer ${active ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs' : 'bg-white text-stone-600 border border-stone-200 hover:bg-emerald-50/50 hover:text-emerald-700'}">${escapeHtml(c.id)}${cnt > 0 ? ` (${cnt})` : ''}</button>`;
    })
  ].join('');

  // Breakdown bars
  const brkEl = document.getElementById('exp-breakdown');
  brkEl.innerHTML = activeCatList.map(c => {
    const sum = list.filter(e => e.category === c.id).reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const pct = total > 0 ? Math.round((sum / total) * 100) : 0;
    return `
      <div class="space-y-1">
        <div class="flex items-center justify-between text-xs">
          <span class="font-medium text-stone-700 flex items-center gap-1.5">
            <i data-lucide="${c.icon}" class="w-3.5 h-3.5 text-stone-500"></i>
            ${escapeHtml(c.id)}
          </span>
          <span class="tabular-nums font-semibold text-stone-900">${formatNumber(sum)} đ <span class="text-stone-400 font-normal">(${pct}%)</span></span>
        </div>
        <div class="h-1.5 w-full rounded-full bg-stone-100 overflow-hidden">
          <div class="${c.bar} h-full rounded-full transition-all duration-300" style="width:${pct}%"></div>
        </div>
      </div>
    `;
  }).join('');

  // Filtered & sorted list
  const filtered = state.expenseFilter === 'all'
    ? list
    : list.filter(e => e.category === state.expenseFilter);
  const sorted = [...filtered].sort((a, b) => {
    const da = a.date || '';
    const db = b.date || '';
    if (db !== da) return db.localeCompare(da);
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  const listEl = document.getElementById('expenses-list');
  if (sorted.length === 0) {
    listEl.innerHTML = `
      <div class="bg-white rounded-2xl border border-dashed border-stone-300 p-8 text-center space-y-1.5">
        <i data-lucide="wallet" class="w-7 h-7 text-stone-300 mx-auto"></i>
        <p class="text-sm font-medium text-stone-600">Chưa có khoản chi nào${state.expenseFilter !== 'all' ? ' trong danh mục này' : ''}</p>
        <p class="text-xs text-stone-400">Nhập số tiền và bấm "Thêm khoản chi" ở phía trên để bắt đầu theo dõi.</p>
      </div>
    `;
  } else {
    listEl.innerHTML = sorted.map(e => {
      const meta = getExpenseCatMeta(e.category);
      const leg = e.legId ? state.legs.find(l => l.id === e.legId) : null;
      return `
        <div class="bg-white rounded-2xl border border-stone-200/80 shadow-sm p-3.5 sm:p-4 flex items-start sm:items-center justify-between gap-3">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${meta.badge}">
                <i data-lucide="${meta.icon}" class="w-3 h-3"></i>
                ${escapeHtml(e.category)}
              </span>
              ${e.date ? `<span class="text-[11px] text-stone-400 tabular-nums">${escapeHtml(e.date)}</span>` : ''}
              ${leg ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 truncate max-w-[200px]">${escapeHtml(leg.route)}</span>` : ''}
            </div>
            <div class="text-sm font-medium text-stone-800 break-words">${escapeHtml(e.note || e.category)}</div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <div class="text-right font-extrabold text-stone-900 text-sm sm:text-base tabular-nums">${formatNumber(e.amount)} đ</div>
            <button type="button" data-exp-edit="${escapeHtml(e.id)}" title="Sửa" class="p-1.5 rounded-lg text-stone-400 hover:text-amber-700 hover:bg-amber-50 cursor-pointer">
              <i data-lucide="pencil" class="w-4 h-4"></i>
            </button>
            <button type="button" data-exp-del="${escapeHtml(e.id)}" title="Xóa" class="p-1.5 rounded-lg text-stone-400 hover:text-red-700 hover:bg-red-50 cursor-pointer">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  refreshIcons(document.getElementById('tab-expenses'));
}

function buildExportPayload() {
  return {
    app: 'Lịch trình',
    version: typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1.2.0',
    exportedAt: new Date().toISOString(),
    tripMeta: state.tripMeta,
    batteryPct: state.batteryPct,
    driveMode: state.driveMode,
    driveModeRanges: state.driveModeRanges,
    vetcRatePerKm: state.vetcRatePerKm,
    vehicleType: state.vehicleType === 'gas' ? 'gas' : 'ev',
    legs: state.legs,
    chargers: chargersList,
    stays: state.stays || [],
    checklist: state.checklist,
    expenses: state.expenses
  };
}

async function exportJSON() {
  const payload = buildExportPayload();
  const jsonText = JSON.stringify(payload, null, 2);
  const targetName = (state.loadedFileName && state.loadedFileName.trim())
    ? state.loadedFileName.trim()
    : 'lich-trinh.json';

  // Write directly back into the exact loaded file if File System Access API handle is active
  if (loadedFileHandle && typeof loadedFileHandle.createWritable === 'function') {
    try {
      const writable = await loadedFileHandle.createWritable();
      await writable.write(jsonText);
      await writable.close();
      showToast(`Đã lưu đè trực tiếp vào "${targetName}"`);
      return;
    } catch (err) {
      // Fall back to browser download with the exact loaded filename
    }
  }

  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = targetName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Đã xuất tệp "${targetName}"`);
}

function applyImportedJSON(parsed, fileName = '') {
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
  if (parsed.tripMeta && typeof parsed.tripMeta === 'object') {
    state.tripMeta = { ...DEFAULT_TRIP_META, ...parsed.tripMeta };
  }
  if (Array.isArray(parsed.legs)) {
    state.legs = parsed.legs.map(ensureLegCheckpoints);
    state.expandedLegs = {};
    state.legs.forEach(l => { state.expandedLegs[l.id] = true; });
  }
  if (Array.isArray(parsed.chargers)) {
    chargersList = parsed.chargers.map((c, idx) => normalizeCharger(c, `chg-imp-${Date.now()}-${idx}`));
    saveChargers();
  }
  if (Array.isArray(parsed.stays)) {
    state.stays = parsed.stays.map((s, idx) => (typeof normalizeStay === 'function' ? normalizeStay(s, `stay-imp-${Date.now()}-${idx}`) : s));
  } else {
    state.stays = [];
  }
  if (Array.isArray(parsed.checklist)) state.checklist = parsed.checklist;
  if (Array.isArray(parsed.expenses)) state.expenses = parsed.expenses;
  if (typeof parsed.batteryPct === 'number') state.batteryPct = parsed.batteryPct;
  if (typeof parsed.vetcRatePerKm === 'number' && parsed.vetcRatePerKm >= 0) state.vetcRatePerKm = Math.round(parsed.vetcRatePerKm);
  if (parsed.driveMode) state.driveMode = parsed.driveMode;
  if (parsed.driveModeRanges && typeof parsed.driveModeRanges === 'object') {
    state.driveModeRanges = normalizeDriveModeRanges(parsed.driveModeRanges);
  }
  if (parsed.vehicleType === 'gas' || parsed.vehicleType === 'ev') {
    state.vehicleType = parsed.vehicleType;
    if (typeof applyVehicleType === 'function') applyVehicleType(state.vehicleType, false);
  }
  if (fileName) state.loadedFileName = fileName;
  state.activePhase = 'all';
  state.expenseFilter = 'all';
  state.expandedNotes = {};
  nextMilestoneInlineMode = null;
  saveState();
  renderTripMeta();
  renderKPIs();
  renderItinerary();
  renderEstimator();
  renderChargers();
  if (typeof renderStays === 'function') renderStays();
  renderExpenses();
  renderChecklist();
  const chgNote = Array.isArray(parsed.chargers) ? ` · ${chargersList.length} trạm sạc` : '';
  const stayNote = state.stays.length > 0 ? ` · ${state.stays.length} chỗ nghỉ` : '';
  showToast(`Đã nạp "${fileName || 'tệp dữ liệu'}" (${state.legs.length} chặng${chgNote}${stayNote})`);
}

async function triggerImportJSON() {
  if (typeof window.showOpenFilePicker === 'function') {
    try {
      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [{ description: 'Tệp dữ liệu lịch trình', accept: { 'application/json': ['.json'] } }]
      });
      if (!handle) return;
      const file = await handle.getFile();
      const text = await file.text();
      const parsed = JSON.parse(text);
      loadedFileHandle = handle;
      applyImportedJSON(parsed, file.name);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  document.getElementById('input-import-file')?.click();
}

function renderCpChargerPickerList(query = '') {
  const listEl = document.getElementById('cp-charger-picker-list');
  if (!listEl) return;
  const q = normalizeVN(query).trim();
  const items = !q
    ? chargersList
    : chargersList.filter(c =>
        normalizeVN(c.area).includes(q) ||
        normalizeVN(c.primary).includes(q) ||
        normalizeVN(c.detail).includes(q)
      );
  if (items.length === 0) {
    listEl.innerHTML = `<div class="text-[11px] text-stone-500 text-center py-3 bg-white rounded-lg border border-stone-200">${chargersList.length === 0 ? 'Kho Trạm sạc đang trống. Hãy nạp file JSON hoặc thêm trạm trước.' : 'Không tìm thấy trạm sạc phù hợp.'}</div>`;
    return;
  }
  listEl.innerHTML = items.map(c => `
    <button type="button" data-action="pick-cp-charger" data-id="${escapeHtml(c.id)}" class="w-full text-left p-2.5 rounded-xl bg-white hover:bg-[#ddf0e0]/60 border border-stone-200/80 hover:border-emerald-300 transition cursor-pointer flex items-start justify-between gap-2">
      <div class="min-w-0">
        <div class="text-[10px] font-bold text-emerald-700">${escapeHtml(c.area || 'Trạm sạc')}</div>
        <div class="text-xs font-bold text-stone-900 truncate">${escapeHtml(c.primary)}</div>
        ${c.detail ? `<div class="text-[11px] text-stone-500 truncate">${escapeHtml(c.detail)}</div>` : ''}
      </div>
      <span class="shrink-0 px-2 py-1 rounded-lg bg-emerald-700 text-white text-[10px] font-semibold">Chọn</span>
    </button>
  `).join('');
}

let zaloScope = 'all';

const ZALO_EXPENSE_ICONS = {
  'VETC / Cầu đường': '🎟️',
  'Sạc điện': '⚡',
  'Đổ xăng': '⛽',
  'Ăn uống': '🍜',
  'Khách sạn': '🏨',
  'Bé & Gia đình': '🧸',
  'Khác': '🛍️'
};

function generateZaloSummaryText() {
  const includeItin = document.getElementById('zalo-opt-itinerary')?.checked ?? true;
  const includeExp = document.getElementById('zalo-opt-expenses')?.checked ?? true;
  const includeExpItems = document.getElementById('zalo-opt-expense-items')?.checked ?? false;
  const gas = isGasMode();

  const lines = [];
  const title = state.tripMeta.title || 'Lịch trình';
  lines.push(`🧭 ${title.toUpperCase()}`);
  if (state.tripMeta.badge) lines.push(`🗓️ ${state.tripMeta.badge}`);
  if (state.tripMeta.vehicle) lines.push(`${gas ? '🚘' : '🔋'} ${state.tripMeta.vehicle}`);
  if (state.tripMeta.travelers) lines.push(`👥 ${state.tripMeta.travelers}`);

  if (includeItin && state.legs.length > 0) {
    const legsPool = zaloScope === 'progress'
      ? state.legs.filter(l => l.status === 'Đang đi' || l.status === 'Hoàn thành')
      : state.legs;
    const poolMetrics = new Map(legsPool.map(l => [l.id, computeLegMetrics(l)]));
    const totalKm = legsPool.reduce((s, l) => s + (Number(l.distance) || 0), 0);
    const doneKm = legsPool.reduce((s, l) => s + poolMetrics.get(l.id).kmDone, 0);
    const doneLegs = legsPool.filter(l => l.status === 'Hoàn thành').length;

    lines.push('');
    lines.push(`🛣️ LỘ TRÌNH (${doneLegs}/${legsPool.length} chặng · ${formatNumber(doneKm)}/${formatNumber(totalKm)} km)`);
    if (legsPool.length === 0) {
      lines.push('▫️ Chưa có chặng nào đang chạy hoặc hoàn thành.');
    } else {
      legsPool.forEach((l, i) => {
        const m = poolMetrics.get(l.id);
        const mark = l.status === 'Hoàn thành' ? '🟢' : (l.status === 'Đang đi' ? '🟠' : '⚪');
        const dist = Number(l.distance) || 0;
        const kmPart = dist > 0
          ? `${formatNumber(dist)} km`
          : (l.phase === PHASE_AT_DEST ? '🌴 Điểm dừng chơi' : 'Tại chỗ');
        const batPart = (!gas && m.isBatCalibrated) ? ` · ~${(m.effectiveRangeKm / 100).toFixed(2).replace('.', ',')} km/%` : '';
        const statusPart = l.status === 'Đang đi' ? ' · đang đi' : '';
        lines.push(`${mark} ${i + 1}. ${l.route} (${kmPart}${batPart}${statusPart})`);
      });
    }
  }

  if (includeExp) {
    const totalExp = state.expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    lines.push('');
    lines.push(`💳 TỔNG CHI TIÊU: ${formatNumber(totalExp)} đ`);
    if (state.expenses.length === 0) {
      lines.push('▫️ Chưa ghi nhận khoản chi nào.');
    } else {
      const byCat = {};
      state.expenses.forEach(e => {
        const cat = e.category || 'Khác';
        byCat[cat] = (byCat[cat] || 0) + (Number(e.amount) || 0);
      });
      Object.entries(byCat)
        .sort((a, b) => b[1] - a[1])
        .forEach(([cat, sum]) => {
          const ic = ZALO_EXPENSE_ICONS[cat] || '▫️';
          lines.push(`${ic} ${cat}: ${formatNumber(sum)} đ`);
        });
      if (includeExpItems) {
        lines.push('');
        lines.push('🧾 CHI TIẾT KHOẢN CHI');
        state.expenses.forEach((e, idx) => {
          const ic = ZALO_EXPENSE_ICONS[e.category] || '▫️';
          const notePart = e.note ? ` (${e.note})` : '';
          lines.push(`${idx + 1}. ${ic} ${e.category}: ${formatNumber(e.amount)} đ${notePart}`);
        });
      }
    }
  }

  return lines.join('\n');
}

function openZaloSummaryModal() {
  const out = document.getElementById('zalo-summary-output');
  if (out) out.value = generateZaloSummaryText();
  const zm = document.getElementById('zalo-summary-modal');
  openModalAnimated(zm);
  refreshIcons(zm);
}

function closeZaloSummaryModal() {
  closeModalAnimated('zalo-summary-modal');
}

function sortAndRebalanceCheckpoints(leg, changedCpId = '', parsedTotalMins = null) {
  if (!leg || !Array.isArray(leg.checkpoints) || leg.checkpoints.length === 0) return;
  const startCps = leg.checkpoints.filter(c => c.type === 'start');
  const arriveCps = leg.checkpoints.filter(c => c.type === 'arrive');
  const midCps = leg.checkpoints
    .filter(c => c.type !== 'start' && c.type !== 'arrive')
    .sort((a, b) => (Number(a.kmFromStart) || 0) - (Number(b.kmFromStart) || 0));
  leg.checkpoints = [...startCps, ...midCps, ...arriveCps];

  // Keep leg.distance synchronized with checkpoints so KPIs, VETC, ETA & battery stay up to date
  const arriveCp = arriveCps[arriveCps.length - 1] || null;
  const maxMidKm = midCps.reduce((mx, c) => Math.max(mx, Number(c.kmFromStart) || 0), 0);
  const arriveKm = arriveCp ? (Number(arriveCp.kmFromStart) || 0) : 0;

  if (arriveCp && changedCpId && arriveCp.id === changedCpId) {
    // User explicitly edited destination checkpoint km -> update leg distance directly
    const nextDist = Math.max(arriveKm, maxMidKm);
    arriveCp.kmFromStart = nextDist;
    leg.distance = nextDist;
  } else {
    const maxKm = Math.max(arriveKm, maxMidKm);
    if (maxKm > (Number(leg.distance) || 0)) {
      leg.distance = maxKm;
      if (arriveCp && arriveKm < maxKm) arriveCp.kmFromStart = maxKm;
    } else if (!changedCpId && leg.checkpoints.length > 0 && maxKm > 0 && (Number(leg.distance) || 0) === 0) {
      leg.distance = maxKm;
    }
  }

  // Rebalance driveMinsFromPrev across affected segments
  for (let i = 1; i < leg.checkpoints.length; i++) {
    const cur = leg.checkpoints[i];
    const prev = leg.checkpoints[i - 1];
    const dKm = Math.max(0, (Number(cur.kmFromStart) || 0) - (Number(prev.kmFromStart) || 0));
    const touched = !changedCpId || cur.id === changedCpId || prev.id === changedCpId;
    if (touched || (dKm > 0 && !(Number(cur.driveMinsFromPrev) > 0))) {
      if (parsedTotalMins && cur.id === changedCpId && i === 1) {
        cur.driveMinsFromPrev = Math.max(5, Math.round(parsedTotalMins));
      } else {
        cur.driveMinsFromPrev = dKm > 0 ? Math.max(5, Math.round((dKm / 72) * 60)) : 0;
      }
    }
  }
}

// Event bindings
