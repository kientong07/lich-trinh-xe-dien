// Official Cục Đường bộ VN & BOT/VEC Toll Table & VETC Estimator

const VETC_TOLL_META = {
  source: 'Cục Đường bộ VN & BOT/VEC (Xe nhóm 1 <12 chỗ)',
  updated: '30/12/2026 (gồm lộ trình 01/01/2027)'
};

const DEFAULT_VETC_TOLLS = [
  { id: 'hcm-lt-dg', name: 'TP.HCM – Long Thành – Dầu Giây', km: 55, fee: 112126, group: 'VEC', note: 'Toàn tuyến xe nhóm 1' },
  { id: 'pt-dg', name: 'Phan Thiết – Dầu Giây', km: 99, fee: 128700, group: 'CĐBVN', note: '1.300đ/km · đạt chuẩn' },
  { id: 'vh-pt', name: 'Vĩnh Hảo – Phan Thiết', km: 100.6, fee: 90555, group: 'CĐBVN', note: '900đ/km' },
  { id: 'cl-vh', name: 'Cam Lâm – Vĩnh Hảo', km: 78.5, fee: 146000, group: 'BOT', note: 'Giá mới 01/01/2027 (VAT 8%; 10%: 149k)' },
  { id: 'nt-cl', name: 'Nha Trang – Cam Lâm', km: 49.1, fee: 81904, group: 'BOT', note: 'Toàn tuyến xe nhóm 1' },
  { id: 'vp-nt', name: 'Vân Phong – Nha Trang', km: 83.4, fee: 75015, group: 'CĐBVN', note: '900đ/km' },
  { id: 'ct-vp', name: 'Chí Thạnh – Vân Phong', km: 46.8, fee: 42141, group: 'CĐBVN', note: '900đ/km' },
  { id: 'qn-ct', name: 'Quy Nhơn – Chí Thạnh', km: 63.2, fee: 56859, group: 'CĐBVN', note: '900đ/km' },
  { id: 'hn-qn', name: 'Hoài Nhơn – Quy Nhơn', km: 122.5, fee: 110205, group: 'CĐBVN', note: '900đ/km · dài tính phí công bố' },
  { id: 'qng-hn', name: 'Quảng Ngãi – Hoài Nhơn', km: 79, fee: 71100, group: 'CĐBVN', note: '900đ/km' },
  { id: 'pt-qng', name: 'Đà Nẵng – Quảng Ngãi (Phong Thử – Q.Ngãi)', km: 125, fee: 194880, group: 'VEC', note: 'Nút giao Phong Thử đi/về Hội An' },
  { id: 'dn-qng', name: 'Đà Nẵng – Quảng Ngãi (Túy Loan – Q.Ngãi)', km: 139.2, fee: 216160, group: 'VEC', note: 'Toàn tuyến từ/đến Đà Nẵng' },
  { id: 'ham-haivan', name: 'Hầm đường bộ Hải Vân', km: 6.3, fee: 110000, group: 'BOT', note: 'Nếu đi QL1A qua hầm (Hội An – Huế)' },
  { id: 'cl-tl', name: 'Cam Lộ – La Sơn – Túy Loan', km: 175, fee: 0, group: 'CĐBVN', note: 'Chưa thu phí' },
  { id: 'vn-cl', name: 'Vạn Ninh – Cam Lộ', km: 65.7, fee: 59136, group: 'CĐBVN', note: '900đ/km' },
  { id: 'b-vn', name: 'Bùng – Vạn Ninh', km: 46.4, fee: 41785, group: 'CĐBVN', note: '900đ/km' },
  { id: 'va-b', name: 'Vũng Áng – Bùng', km: 57.3, fee: 51605, group: 'CĐBVN', note: '900đ/km' },
  { id: 'hn-va', name: 'Hàm Nghi – Vũng Áng', km: 58.4, fee: 52574, group: 'CĐBVN', note: '900đ/km' },
  { id: 'bv-hn', name: 'Bãi Vọt – Hàm Nghi', km: 30.5, fee: 27443, group: 'CĐBVN', note: '900đ/km' },
  { id: 'dc-bv', name: 'Diễn Châu – Bãi Vọt (Toàn tuyến)', km: 49.3, fee: 93670, group: 'BOT', note: 'Giá mới 01/01/2027 (chỉ tính nếu qua Hưng Tây)' }
];

const VETC_RATE_PRESETS = [
  { rate: 900, label: '900đ', sub: 'CT mới' },
  { rate: 1100, label: '1.100đ', sub: 'TB thực tế' },
  { rate: 1200, label: '1.200đ', sub: 'Dự trù' },
  { rate: 1500, label: '1.500đ', sub: 'BOT' }
];

function getVetcTollMap() {
  const map = {};
  DEFAULT_VETC_TOLLS.forEach(t => { map[t.id] = t; });
  return map;
}

function estimateVetcFee(km) {
  const dist = Math.max(0, Number(km) || 0);
  const rate = Math.max(0, Number(state.vetcRatePerKm) || 0);
  if (dist <= 0 || rate <= 0) return 0;
  return Math.round((dist * rate) / 1000) * 1000;
}

function getLegVetcInfo(leg) {
  if (!leg) return { amount: 0, mode: 'none', count: 0 };
  if (Array.isArray(leg.vetcSegmentIds)) {
    const map = getVetcTollMap();
    const valid = leg.vetcSegmentIds.filter(id => map[id]);
    const sum = valid.reduce((s, id) => s + (Number(map[id].fee) || 0), 0);
    return { amount: sum, mode: 'official', count: valid.length };
  }
  const dist = Math.max(0, Number(leg.distance) || 0);
  if (dist <= 0) return { amount: 0, mode: 'none', count: 0 };
  return { amount: estimateVetcFee(dist), mode: 'rate', count: 0 };
}

function computeTripVetcSummary(metricsMap = null) {
  let total = 0, remaining = 0, go = 0, back = 0, officialLegs = 0, activeLegs = 0;
  state.legs.forEach(leg => {
    const dist = Math.max(0, Number(leg.distance) || 0);
    const info = getLegVetcInfo(leg);
    if (dist > 0 || info.count > 0) activeLegs++;
    if (info.mode === 'official' && (dist > 0 || info.count > 0)) officialLegs++;
    total += info.amount;
    if (leg.phase === 'Lượt đi') go += info.amount;
    if (leg.phase === 'Lượt về') back += info.amount;
    if (leg.status !== 'Hoàn thành') {
      const m = (metricsMap && metricsMap.get(leg.id)) || computeLegMetrics(leg);
      if (info.mode === 'official') {
        const ratio = dist > 0 ? Math.max(0, 1 - (m.kmDone / dist)) : 1;
        remaining += Math.round(info.amount * ratio);
      } else {
        remaining += estimateVetcFee(Math.max(0, dist - m.kmDone));
      }
    }
  });
  return { total, remaining, go, back, officialLegs, activeLegs };
}

function formatVetcCompact(amount) {
  const val = Math.max(0, Number(amount) || 0);
  if (val >= 1000000) {
    const m = (val / 1000000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
    return `${m}tr`;
  }
  if (val >= 1000) return `${Math.round(val / 1000)}k`;
  return `${val}đ`;
}

function setVetcRatePerKm(rate, showNotice = false) {
  const clean = Math.max(0, Math.min(10000, Math.round(Number(rate) || 0)));
  state.vetcRatePerKm = clean;
  saveState();
  renderKPIs();
  renderItinerary();
  renderExpenses();
  if (showNotice) showToast(`Đã cập nhật đơn giá VETC dự phòng: ${formatNumber(clean)} đ/km`);
}

let activeVetcPickerLegId = null;
function openVetcLegPicker(legId) {
  const leg = state.legs.find(l => l.id === legId);
  if (!leg) return;
  activeVetcPickerLegId = legId;
  const modal = document.getElementById('vetc-leg-modal');
  const titleEl = document.getElementById('vetc-leg-modal-title');
  const subEl = document.getElementById('vetc-leg-modal-sub');
  const listEl = document.getElementById('vetc-leg-modal-list');
  if (!modal || !listEl) return;

  if (titleEl) titleEl.textContent = `Chọn đoạn cao tốc · ${leg.route}`;
  const selected = new Set(Array.isArray(leg.vetcSegmentIds) ? leg.vetcSegmentIds : []);
  const updateSub = () => {
    const map = getVetcTollMap();
    let sum = 0;
    selected.forEach(id => { if (map[id]) sum += map[id].fee; });
    if (subEl) subEl.textContent = selected.size > 0
      ? `Đã chọn ${selected.size} đoạn · Tổng theo biểu phí CĐBVN: ${formatNumber(sum)} đ`
      : `Chưa chọn đoạn nào · Đang ước tính theo km (~${formatNumber(estimateVetcFee(leg.distance))} đ)`;
  };
  updateSub();

  listEl.innerHTML = DEFAULT_VETC_TOLLS.map(t => {
    const checked = selected.has(t.id);
    const grpCls = t.group === 'CĐBVN'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : (t.group === 'VEC' ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-amber-50 text-amber-800 border-amber-200');
    return `<label class="flex items-start gap-2.5 p-2.5 rounded-2xl border cursor-pointer transition ${checked ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-stone-200/80 hover:bg-stone-50'}">
      <input type="checkbox" value="${escapeHtml(t.id)}" ${checked ? 'checked' : ''} class="mt-0.5 w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0" />
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between gap-2">
          <span class="text-xs font-bold text-stone-900 leading-snug">${escapeHtml(t.name)}</span>
          <span class="shrink-0 text-xs font-extrabold tabular-nums ${t.fee > 0 ? 'text-amber-800' : 'text-emerald-700'}">${t.fee > 0 ? `${formatNumber(t.fee)} đ` : 'Miễn phí'}</span>
        </div>
        <div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-stone-500">
          <span class="px-1.5 py-0.2 rounded-md border text-[10px] font-semibold ${grpCls}">${escapeHtml(t.group)}</span>
          <span class="tabular-nums">${t.km} km</span>
          <span>· ${escapeHtml(t.note)}</span>
        </div>
      </div>
    </label>`;
  }).join('');

  listEl.onchange = (e) => {
    const cb = e.target.closest('input[type="checkbox"]');
    if (!cb) return;
    const lbl = cb.closest('label');
    if (cb.checked) {
      selected.add(cb.value);
      lbl?.classList.remove('bg-white', 'border-stone-200/80');
      lbl?.classList.add('bg-emerald-50/70', 'border-emerald-300');
    } else {
      selected.delete(cb.value);
      lbl?.classList.remove('bg-emerald-50/70', 'border-emerald-300');
      lbl?.classList.add('bg-white', 'border-stone-200/80');
    }
    updateSub();
  };

  const btnSave = document.getElementById('btn-save-vetc-leg');
  const btnClear = document.getElementById('btn-clear-vetc-leg');
  if (btnSave) {
    btnSave.onclick = () => {
      leg.vetcSegmentIds = Array.from(selected);
      saveState();
      renderKPIs();
      renderItinerary();
      renderExpenses();
      closeVetcLegPicker();
      const info = getLegVetcInfo(leg);
      showToast(`Đã lưu biểu phí CĐBVN chặng ${leg.route}: ${formatNumber(info.amount)} đ`);
    };
  }
  if (btnClear) {
    btnClear.onclick = () => {
      delete leg.vetcSegmentIds;
      saveState();
      renderKPIs();
      renderItinerary();
      renderExpenses();
      closeVetcLegPicker();
      showToast('Đã chuyển chặng về ước tính theo đ/km');
    };
  }

  modal.classList.remove('hidden');
  refreshIcons(modal);
}

function closeVetcLegPicker() {
  activeVetcPickerLegId = null;
  document.getElementById('vetc-leg-modal')?.classList.add('hidden');
}

function renderVetcEstimator() {
  const rate = Math.max(0, Number(state.vetcRatePerKm) || 0);
  const summary = computeTripVetcSummary();
  const totalKm = state.legs.reduce((s, l) => s + (Number(l.distance) || 0), 0);

  const elTotal = document.getElementById('vetc-est-total');
  const elSub = document.getElementById('vetc-est-sub');
  const elInput = document.getElementById('vetc-rate-input');
  const elChips = document.getElementById('vetc-rate-chips');
  const elBreakdown = document.getElementById('vetc-est-breakdown');
  const elLegs = document.getElementById('vetc-legs-list');
  const elTable = document.getElementById('vetc-official-table-body');

  if (elTotal) elTotal.textContent = `${summary.officialLegs === summary.activeLegs && summary.activeLegs > 0 ? '' : '~'}${formatNumber(summary.total)} đ`;
  if (elSub) {
    const modeLabel = summary.officialLegs > 0
      ? `Biểu phí CĐBVN (${summary.officialLegs}/${summary.activeLegs} chặng)`
      : `${formatNumber(totalKm)} km × ${formatNumber(rate)} đ/km`;
    elSub.textContent = `${modeLabel} · Còn lại: ${formatNumber(summary.remaining)} đ`;
  }
  if (elInput && document.activeElement !== elInput) elInput.value = rate;

  if (elChips) {
    elChips.innerHTML = VETC_RATE_PRESETS.map(p => {
      const active = rate === p.rate;
      const cls = active
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-200/80 font-bold'
        : 'bg-white text-stone-600 border-stone-200 hover:bg-emerald-50/50 hover:text-emerald-700 font-medium';
      return `<button type="button" data-vetc-rate="${p.rate}" class="px-2.5 py-1.5 rounded-xl border text-xs transition cursor-pointer flex items-center gap-1 whitespace-nowrap ${cls}"><span>${p.label}</span><span class="text-[10px] opacity-75">(${p.sub})</span></button>`;
    }).join('');
  }

  if (elBreakdown) {
    const parts = [];
    if (summary.go > 0) parts.push(`<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#f7f5f0] border border-stone-200/80 text-[11px] text-stone-700 tabular-nums">Lượt đi: <strong class="text-amber-800">${formatNumber(summary.go)} đ</strong></span>`);
    if (summary.back > 0) parts.push(`<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#f7f5f0] border border-stone-200/80 text-[11px] text-stone-700 tabular-nums">Lượt về: <strong class="text-amber-800">${formatNumber(summary.back)} đ</strong></span>`);
    parts.push(`<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-[11px] text-emerald-800">Nguồn: CĐBVN 2026–2027</span>`);
    elBreakdown.innerHTML = parts.join('');
  }

  if (elLegs) {
    const drivingLegs = state.legs.filter(l => Number(l.distance) > 0 || (Array.isArray(l.vetcSegmentIds) && l.vetcSegmentIds.length > 0));
    elLegs.innerHTML = drivingLegs.map(leg => {
      const info = getLegVetcInfo(leg);
      const badge = info.mode === 'official'
        ? `<span class="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">${info.count} đoạn CĐBVN</span>`
        : `<span class="px-1.5 py-0.5 rounded-md bg-stone-100 text-stone-600 text-[10px] font-medium">Ước tính/km</span>`;
      return `<button type="button" data-vetc-leg="${escapeHtml(leg.id)}" class="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#f9f8f5] hover:bg-emerald-50/50 border border-stone-200/80 transition cursor-pointer">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-xs font-bold text-stone-800 truncate">${escapeHtml(leg.route)}</span>
            ${badge}
          </div>
          <div class="text-[10.5px] text-stone-500 tabular-nums">${escapeHtml(leg.phase || '')} · ${formatNumber(leg.distance)} km · Bấm để chọn trạm</div>
        </div>
        <div class="shrink-0 text-xs font-extrabold text-amber-800 tabular-nums">${info.mode === 'official' ? '' : '~'}${formatNumber(info.amount)} đ</div>
      </button>`;
    }).join('');
  }

  if (elTable) {
    elTable.innerHTML = DEFAULT_VETC_TOLLS.map(t => {
      const grpCls = t.group === 'CĐBVN'
        ? 'bg-emerald-50 text-emerald-700'
        : (t.group === 'VEC' ? 'bg-sky-50 text-sky-700' : 'bg-amber-50 text-amber-800');
      return `<tr class="border-t border-stone-100">
        <td class="py-1.5 pr-2">
          <div class="font-semibold text-stone-800 leading-snug">${escapeHtml(t.name)}</div>
          <div class="text-[10px] text-stone-500">${escapeHtml(t.note)}</div>
        </td>
        <td class="py-1.5 px-1.5 text-center whitespace-nowrap"><span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${grpCls}">${escapeHtml(t.group)}</span></td>
        <td class="py-1.5 px-1.5 text-right tabular-nums text-stone-600 whitespace-nowrap">${t.km}</td>
        <td class="py-1.5 pl-1.5 text-right tabular-nums font-bold whitespace-nowrap ${t.fee > 0 ? 'text-amber-800' : 'text-emerald-700'}">${t.fee > 0 ? `${formatNumber(t.fee)}đ` : '0đ'}</td>
      </tr>`;
    }).join('');
  }
}

document.getElementById('vetc-legs-list')?.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-vetc-leg]');
  if (!btn) return;
  openVetcLegPicker(btn.getAttribute('data-vetc-leg'));
});
document.getElementById('btn-close-vetc-leg-modal')?.addEventListener('click', closeVetcLegPicker);
document.getElementById('vetc-leg-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'vetc-leg-modal') closeVetcLegPicker();
});
document.getElementById('vetc-rate-chips')?.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-vetc-rate]');
  if (!btn) return;
  setVetcRatePerKm(Number(btn.getAttribute('data-vetc-rate')), true);
});
document.getElementById('vetc-rate-input')?.addEventListener('change', (e) => {
  setVetcRatePerKm(Number(e.target.value), true);
});
document.getElementById('vetc-rate-input')?.addEventListener('input', (e) => {
  const val = Number(e.target.value);
  if (!Number.isNaN(val) && val >= 0) {
    state.vetcRatePerKm = Math.min(10000, Math.round(val));
    saveState();
    renderKPIs();
    renderItinerary();
    renderVetcEstimator();
    const vetcSum = computeTripVetcSummary();
    const vetcEstEl = document.getElementById('exp-summary-vetc-est');
    if (vetcEstEl) vetcEstEl.textContent = vetcSum.officialLegs > 0
      ? `Biểu phí CĐBVN: ${formatNumber(vetcSum.total)} đ`
      : `Dự kiến: ~${formatNumber(vetcSum.total)} đ (${formatNumber(state.vetcRatePerKm)}đ/km)`;
  }
});
