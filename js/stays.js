// Stays / Accommodations Management, Detail Popup, Google Maps Auto-Fill, Auto-Expense & Leg Endpoint Linking

let activeStayDetailId = '';
let isApplyingStayEndpoint = false;
let _stayGmapsParseSeq = 0;
let _stayDetailStaggerTimer = null;

function hasValidStayCoords(stay) {
  return Boolean(stay && stay.lat != null && stay.lng != null && Number.isFinite(Number(stay.lat)) && Number.isFinite(Number(stay.lng)));
}

function normalizeStay(s, fallbackId) {
  const src = (s && typeof s === 'object') ? s : {};
  const latNum = (src.lat !== undefined && src.lat !== null && src.lat !== '') ? Number(src.lat) : null;
  const lngNum = (src.lng !== undefined && src.lng !== null && src.lng !== '') ? Number(src.lng) : null;
  const validStatus = ['Chưa đặt', 'Đã đặt', 'Đã thanh toán'].includes(src.status) ? src.status : 'Chưa đặt';
  return {
    id: src.id || fallbackId || `stay-${Date.now()}`,
    name: String(src.name || '').trim(),
    area: String(src.area || '').trim(),
    address: String(src.address || '').trim(),
    status: validStatus,
    checkIn: String(src.checkIn || '').trim(),
    checkOut: String(src.checkOut || '').trim(),
    checkInTime: String(src.checkInTime || '').trim(),
    checkOutTime: String(src.checkOutTime || '').trim(),
    price: Math.max(0, Math.round(Number(src.price) || 0)),
    phone: String(src.phone || '').trim(),
    bookingCode: String(src.bookingCode || '').trim(),
    parking: String(src.parking || '').trim(),
    mapUrl: String(src.mapUrl || '').trim(),
    lat: (latNum !== null && !Number.isNaN(latNum)) ? latNum : null,
    lng: (lngNum !== null && !Number.isNaN(lngNum)) ? lngNum : null,
    note: String(src.note || '').trim(),
    linkedLegId: String(src.linkedLegId || '').trim()
  };
}

function ensureNormalizedStays() {
  if (!Array.isArray(state.stays)) {
    state.stays = [];
    return state.stays;
  }
  state.stays = state.stays.map((s, idx) => normalizeStay(s, `stay-${Date.now()}-${idx}`));
  return state.stays;
}

function formatStayDateShort(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}`;
}

function formatStayDateFull(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function computeStayNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const d1 = new Date(`${checkIn}T00:00:00`);
  const d2 = new Date(`${checkOut}T00:00:00`);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return 0;
  const diff = Math.round((d2 - d1) / 86400000);
  return diff > 0 ? diff : 0;
}

function stayStatusClasses(status) {
  if (status === 'Đã thanh toán') return 'bg-[#edf7ef] text-emerald-800 border-[#cbe7d0]';
  if (status === 'Đã đặt') return 'bg-[#e4eef9] text-sky-900 border-[#c4dbf3]';
  return 'bg-stone-100 text-stone-600 border-stone-200/90';
}

function buildStayCheckpointLabel(stay) {
  return (stay.area && !normalizeVN(stay.name).includes(normalizeVN(stay.area.split(',')[0])))
    ? `${stay.name} (${stay.area})`
    : stay.name;
}

function buildStayCheckpointActivity(stay) {
  const parts = [];
  if (stay.checkInTime) parts.push(`Nhận phòng ${stay.checkInTime}`);
  else parts.push('Nhận phòng chỗ nghỉ');
  if (stay.bookingCode) parts.push(`Mã: ${stay.bookingCode}`);
  if (stay.parking) parts.push(stay.parking);
  return parts.join(' · ');
}

function copyStayText(text, label) {
  if (!text) return;
  const done = () => showToast(`Đã sao chép ${label}`);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      done();
    });
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    done();
  }
}

function renderStays() {
  const allStays = ensureNormalizedStays();

  const badge = document.getElementById('stays-count-badge');
  if (badge) badge.textContent = `${allStays.length} nơi`;

  const sumCountEl = document.getElementById('stays-summary-count');
  const sumBookedEl = document.getElementById('stays-summary-booked');
  const sumCostEl = document.getElementById('stays-summary-cost');
  const sumNightsEl = document.getElementById('stays-summary-nights');

  const bookedCount = allStays.filter(s => s.status === 'Đã đặt' || s.status === 'Đã thanh toán').length;
  const linkedCount = allStays.filter(s => s.linkedLegId && state.legs.some(l => l.id === s.linkedLegId)).length;
  const totalCost = allStays.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const totalNights = allStays.reduce((sum, s) => sum + computeStayNights(s.checkIn, s.checkOut), 0);

  if (sumCountEl) sumCountEl.textContent = `${allStays.length} nơi`;
  if (sumBookedEl) sumBookedEl.textContent = `${bookedCount} đã đặt · ${linkedCount} đã gắn lộ trình`;
  if (sumCostEl) sumCostEl.textContent = `${formatNumber(totalCost)} đ`;
  if (sumNightsEl) {
    sumNightsEl.textContent = totalNights > 0
      ? `${totalNights} đêm lưu trú · Tổng dự kiến`
      : 'Tổng chi phí phòng dự kiến';
  }

  const q = String(state.stayQuery || '').trim().toLowerCase();
  const list = !q
    ? allStays
    : allStays.filter(s =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.area || '').toLowerCase().includes(q) ||
        (s.address || '').toLowerCase().includes(q) ||
        (s.bookingCode || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.parking || '').toLowerCase().includes(q) ||
        (s.note || '').toLowerCase().includes(q)
      );

  if (activeStayDetailId) renderStayDetailModal();

  const grid = document.getElementById('stays-grid');
  if (!grid) return;

  if (list.length === 0) {
    const emptyMsg = q
      ? `Không tìm thấy chỗ nghỉ khớp với "${escapeHtml(state.stayQuery)}".`
      : 'Danh sách chỗ nghỉ đang trống. Bấm "+ Thêm chỗ nghỉ" để lưu khách sạn, nhà nghỉ hoặc homestay cho chuyến đi.';
    grid.innerHTML = `<div class="md:col-span-2 lg:col-span-3 bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">${emptyMsg}</div>`;
    return;
  }

  grid.innerHTML = list.map(s => {
    const linkedLeg = s.linkedLegId ? state.legs.find(l => l.id === s.linkedLegId) : null;
    const linkedExp = Array.isArray(state.expenses) ? state.expenses.find(e => e.stayId === s.id) : null;
    const nights = computeStayNights(s.checkIn, s.checkOut);
    const inStr = formatStayDateShort(s.checkIn);
    const outStr = formatStayDateShort(s.checkOut);
    const dateParts = [];
    if (inStr) dateParts.push(`Nhận ${inStr}${s.checkInTime ? ` (${s.checkInTime})` : ''}`);
    if (outStr) dateParts.push(`Trả ${outStr}${s.checkOutTime ? ` (${s.checkOutTime})` : ''}`);
    const dateLine = dateParts.join(' → ');
    const mapHref = s.mapUrl || (hasValidStayCoords(s) ? `https://www.google.com/maps?q=${Number(s.lat)},${Number(s.lng)}` : '');
    const cleanTel = (s.phone || '').replace(/[^\d+]/g, '');

    return `
      <div data-action="view-stay" data-id="${escapeHtml(s.id)}" role="button" tabindex="0" title="Chạm để xem chi tiết chỗ nghỉ" class="card-hover bento-card border border-stone-200/80 p-4 flex flex-col justify-between gap-3 cursor-pointer">
        <div class="space-y-2">
          <div class="flex items-start justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-[#e4eef9] border border-[#c8dcf3] text-sky-900 text-[11px] font-semibold truncate max-w-[60%]">${escapeHtml(s.area || 'Chỗ nghỉ')}</span>
            <button type="button" data-action="cycle-stay-status" data-id="${escapeHtml(s.id)}" title="Bấm để đổi trạng thái đặt phòng" class="px-2 py-0.5 rounded-full border text-[10.5px] font-semibold shrink-0 cursor-pointer transition active:scale-95 ${stayStatusClasses(s.status)}">${escapeHtml(s.status || 'Chưa đặt')}</button>
          </div>

          <h3 class="text-sm font-bold text-stone-900 leading-snug">${escapeHtml(s.name)}</h3>

          ${linkedLeg ? `
            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#edf7ef] border border-[#cbe7d0] text-[11px] font-semibold text-emerald-800 max-w-full">
              <i data-lucide="flag" class="w-3 h-3 text-emerald-600 shrink-0"></i>
              <span class="truncate">Điểm cuối: ${escapeHtml(linkedLeg.route)}</span>
            </div>
          ` : ''}

          ${dateLine ? `
            <p class="text-xs text-stone-600 flex items-start gap-1.5 tabular-nums">
              <i data-lucide="calendar-days" class="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5"></i>
              <span>${escapeHtml(dateLine)}${nights > 0 ? ` · <strong class="text-stone-800">${nights} đêm</strong>` : ''}</span>
            </p>
          ` : ''}

          ${s.price > 0 ? `
            <p class="text-xs text-amber-900 flex flex-wrap items-center gap-1.5 tabular-nums font-semibold">
              <i data-lucide="banknote" class="w-3.5 h-3.5 text-amber-600 shrink-0"></i>
              <span>${formatNumber(s.price)} đ</span>
              ${linkedExp ? '<span class="px-1.5 py-0.5 rounded-full bg-[#edf7ef] border border-[#cbe7d0] text-emerald-800 text-[10px] font-semibold">Đã ghi chi tiêu</span>' : ''}
            </p>
          ` : ''}

          ${s.address ? `
            <p class="text-xs text-stone-600 flex items-start gap-1.5">
              <i data-lucide="map-pin" class="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5"></i>
              <span class="line-clamp-2">${escapeHtml(s.address)}</span>
            </p>
          ` : ''}

          ${s.parking ? `
            <p class="text-xs text-stone-600 flex items-start gap-1.5">
              <i data-lucide="car" class="w-3.5 h-3.5 text-stone-500 shrink-0 mt-0.5"></i>
              <span>${escapeHtml(s.parking)}</span>
            </p>
          ` : ''}

          ${(s.bookingCode || s.phone) ? `
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
              ${s.bookingCode ? `<span class="inline-flex items-center gap-1"><i data-lucide="ticket" class="w-3.5 h-3.5 text-stone-400"></i>Mã: <strong class="text-stone-800">${escapeHtml(s.bookingCode)}</strong></span>` : ''}
              ${s.phone ? `<a href="tel:${escapeHtml(cleanTel)}" class="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium tabular-nums"><i data-lucide="phone" class="w-3.5 h-3.5"></i>${escapeHtml(s.phone)}</a>` : ''}
            </div>
          ` : ''}

          ${s.note ? `<p class="text-xs text-stone-500 leading-relaxed bg-[#f6f4ef] rounded-2xl p-2.5 border border-stone-200/60 line-clamp-2">${escapeHtml(s.note)}</p>` : ''}
        </div>

        <div class="space-y-2 pt-1">
          <button type="button" data-action="set-stay-endpoint" data-id="${escapeHtml(s.id)}" class="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-[#edf7ef] hover:bg-[#ddf0e0] border border-[#cbe7d0] text-emerald-800 text-xs font-bold transition cursor-pointer">
            <i data-lucide="flag" class="w-3.5 h-3.5 text-emerald-700 shrink-0"></i>
            <span>${linkedLeg ? 'Cập nhật / Đổi mốc cuối chặng' : 'Đặt làm mốc cuối hành trình'}</span>
          </button>

          <div class="flex items-center gap-1.5">
            ${mapHref ? `<a href="${escapeHtml(mapHref)}" target="_blank" rel="noopener noreferrer" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition">
              <i data-lucide="map-pin" class="w-3.5 h-3.5"></i>
              <span>Mở Google Maps</span>
            </a>` : `<span class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-stone-100 text-stone-400 text-xs font-medium">Chưa có đường dẫn bản đồ</span>`}
            <button type="button" data-action="stay-quick-expense" data-id="${escapeHtml(s.id)}" title="${linkedExp ? 'Xem / sửa khoản chi đã ghi' : 'Ghi nhanh khoản chi Khách sạn'}" class="p-2 rounded-2xl bg-[#e4eef9] hover:bg-[#d4e5f7] text-sky-800 transition cursor-pointer shrink-0">
              <i data-lucide="wallet" class="w-4 h-4"></i>
            </button>
            <button type="button" data-action="edit-stay" data-id="${escapeHtml(s.id)}" title="Chỉnh sửa chỗ nghỉ" class="p-2 rounded-2xl bg-[#f4f3ef] hover:bg-amber-100 hover:text-amber-900 text-stone-600 transition cursor-pointer shrink-0">
              <i data-lucide="pencil" class="w-4 h-4"></i>
            </button>
            <button type="button" data-action="delete-stay" data-id="${escapeHtml(s.id)}" title="Xóa chỗ nghỉ" class="p-2 rounded-2xl bg-[#f4f3ef] hover:bg-rose-100 hover:text-rose-700 text-stone-500 transition cursor-pointer shrink-0">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  refreshIcons(grid);
}

function renderStayDetailModal() {
  const modal = document.getElementById('stay-detail-modal');
  if (!modal || modal.classList.contains('hidden')) return;
  const stay = (state.stays || []).find(s => s.id === activeStayDetailId);
  if (!stay) {
    closeStayDetailModal();
    return;
  }

  const titleEl = document.getElementById('stay-detail-title');
  const badgesEl = document.getElementById('stay-detail-badges');
  const bodyEl = document.getElementById('stay-detail-body');
  const footerEl = document.getElementById('stay-detail-footer');

  const linkedLeg = stay.linkedLegId ? state.legs.find(l => l.id === stay.linkedLegId) : null;
  const linkedExp = Array.isArray(state.expenses) ? state.expenses.find(e => e.stayId === stay.id) : null;
  const nights = computeStayNights(stay.checkIn, stay.checkOut);
  const mapHref = stay.mapUrl || (hasValidStayCoords(stay) ? `https://www.google.com/maps?q=${Number(stay.lat)},${Number(stay.lng)}` : '');
  const cleanTel = (stay.phone || '').replace(/[^\d+]/g, '');

  if (titleEl) titleEl.textContent = stay.name || 'Chi tiết chỗ nghỉ';
  if (badgesEl) {
    badgesEl.innerHTML = `
      ${stay.area ? `<span class="px-2 py-0.5 rounded-full bg-[#e4eef9] border border-[#c8dcf3] text-sky-900 text-[10.5px] font-semibold">${escapeHtml(stay.area)}</span>` : ''}
      <button type="button" data-detail-action="cycle-status" title="Bấm để đổi trạng thái đặt phòng" class="px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold cursor-pointer transition active:scale-95 ${stayStatusClasses(stay.status)}">${escapeHtml(stay.status || 'Chưa đặt')}</button>
      ${linkedExp ? '<span class="px-2 py-0.5 rounded-full bg-[#edf7ef] border border-[#cbe7d0] text-emerald-800 text-[10.5px] font-semibold">Đã ghi chi tiêu</span>' : ''}
    `;
  }

  if (bodyEl) {
    const infoRows = [];
    if (stay.address) {
      infoRows.push(`
        <div class="flex items-start justify-between gap-2 py-2 border-b border-stone-100 last:border-b-0">
          <div class="flex items-start gap-2 min-w-0">
            <i data-lucide="map-pin" class="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"></i>
            <div class="min-w-0">
              <div class="text-[10.5px] font-semibold text-stone-400">Địa chỉ</div>
              <div class="text-xs sm:text-sm text-stone-800 break-words leading-snug mt-0.5">${escapeHtml(stay.address)}</div>
            </div>
          </div>
          <button type="button" data-detail-action="copy-address" title="Sao chép địa chỉ" class="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 text-[11px] font-semibold shrink-0 cursor-pointer">Sao chép</button>
        </div>
      `);
    }
    if (stay.bookingCode) {
      infoRows.push(`
        <div class="flex items-center justify-between gap-2 py-2 border-b border-stone-100 last:border-b-0">
          <div class="flex items-center gap-2 min-w-0">
            <i data-lucide="ticket" class="w-4 h-4 text-sky-600 shrink-0"></i>
            <div class="min-w-0">
              <div class="text-[10.5px] font-semibold text-stone-400">Mã đặt phòng</div>
              <div class="text-xs sm:text-sm font-bold text-stone-900 tabular-nums mt-0.5">${escapeHtml(stay.bookingCode)}</div>
            </div>
          </div>
          <button type="button" data-detail-action="copy-code" title="Sao chép mã đặt phòng" class="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 text-[11px] font-semibold shrink-0 cursor-pointer">Sao chép</button>
        </div>
      `);
    }
    if (stay.phone) {
      infoRows.push(`
        <div class="flex items-center justify-between gap-2 py-2 border-b border-stone-100 last:border-b-0">
          <div class="flex items-center gap-2 min-w-0">
            <i data-lucide="phone" class="w-4 h-4 text-emerald-600 shrink-0"></i>
            <div class="min-w-0">
              <div class="text-[10.5px] font-semibold text-stone-400">Số điện thoại</div>
              <div class="text-xs sm:text-sm font-bold text-stone-900 tabular-nums mt-0.5">${escapeHtml(stay.phone)}</div>
            </div>
          </div>
          <a href="tel:${escapeHtml(cleanTel)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#edf7ef] hover:bg-[#ddf0e0] border border-[#cbe7d0] text-emerald-800 text-[11px] font-semibold shrink-0">Gọi ngay</a>
        </div>
      `);
    }
    if (stay.parking) {
      infoRows.push(`
        <div class="flex items-start gap-2 py-2 border-b border-stone-100 last:border-b-0">
          <i data-lucide="car" class="w-4 h-4 text-stone-500 shrink-0 mt-0.5"></i>
          <div class="min-w-0">
            <div class="text-[10.5px] font-semibold text-stone-400">Đỗ xe &amp; Tiện ích</div>
            <div class="text-xs sm:text-sm text-stone-800 leading-snug mt-0.5">${escapeHtml(stay.parking)}</div>
          </div>
        </div>
      `);
    }
    if (hasValidStayCoords(stay)) {
      infoRows.push(`
        <div class="flex items-center gap-2 py-2 border-b border-stone-100 last:border-b-0">
          <i data-lucide="compass" class="w-4 h-4 text-stone-400 shrink-0"></i>
          <div class="min-w-0">
            <div class="text-[10.5px] font-semibold text-stone-400">Tọa độ</div>
            <div class="text-xs text-stone-600 tabular-nums mt-0.5">${Number(stay.lat).toFixed(5)}, ${Number(stay.lng).toFixed(5)}</div>
          </div>
        </div>
      `);
    }

    bodyEl.innerHTML = `
      ${linkedLeg ? `
        <div class="rounded-2xl bg-[#edf7ef] border border-[#cbe7d0] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <i data-lucide="flag" class="w-4 h-4 text-emerald-700 shrink-0"></i>
            <div class="min-w-0">
              <div class="text-[10px] font-semibold text-emerald-900/70">Đang là điểm cuối chặng</div>
              <div class="text-xs font-bold text-emerald-950 truncate">${escapeHtml(linkedLeg.route)}</div>
            </div>
          </div>
          <button type="button" data-detail-action="go-itinerary" class="px-2.5 py-1 rounded-xl bg-white hover:bg-emerald-50 border border-[#cbe7d0] text-emerald-800 text-[11px] font-semibold shrink-0 cursor-pointer">Xem lộ trình</button>
        </div>
      ` : ''}

      <div class="grid grid-cols-2 gap-2.5">
        <div class="rounded-2xl bg-[#f6f4ef] border border-stone-200/70 p-3">
          <div class="text-[10.5px] font-semibold text-stone-500">Nhận phòng</div>
          <div class="mt-0.5 text-sm font-extrabold text-stone-900 tabular-nums">${stay.checkIn ? escapeHtml(formatStayDateFull(stay.checkIn)) : 'Chưa chọn'}</div>
          ${stay.checkInTime ? `<div class="text-[11px] text-stone-500 tabular-nums mt-0.5">Từ ${escapeHtml(stay.checkInTime)}</div>` : ''}
        </div>
        <div class="rounded-2xl bg-[#f6f4ef] border border-stone-200/70 p-3">
          <div class="text-[10.5px] font-semibold text-stone-500 flex items-center justify-between gap-1">
            <span>Trả phòng</span>
            ${nights > 0 ? `<span class="px-1.5 py-0.2 rounded-md bg-white border border-stone-200 text-emerald-700 text-[10px] font-bold">${nights} đêm</span>` : ''}
          </div>
          <div class="mt-0.5 text-sm font-extrabold text-stone-900 tabular-nums">${stay.checkOut ? escapeHtml(formatStayDateFull(stay.checkOut)) : 'Chưa chọn'}</div>
          ${stay.checkOutTime ? `<div class="text-[11px] text-stone-500 tabular-nums mt-0.5">Trước ${escapeHtml(stay.checkOutTime)}</div>` : ''}
        </div>
      </div>

      <div class="rounded-2xl bg-[#fef4e4] border border-[#f5dfc0] px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <i data-lucide="banknote" class="w-4 h-4 text-amber-700 shrink-0"></i>
          <div>
            <div class="text-[10.5px] font-semibold text-amber-900/70">Giá phòng / Tổng chi phí</div>
            <div class="text-base font-extrabold text-amber-950 tabular-nums">${stay.price > 0 ? `${formatNumber(stay.price)} đ` : 'Chưa nhập giá'}</div>
          </div>
        </div>
        <button type="button" data-detail-action="quick-expense" class="px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-[#f5d29c] text-amber-900 text-[11px] font-semibold shrink-0 cursor-pointer">
          ${linkedExp ? 'Xem khoản chi' : '+ Ghi chi tiêu'}
        </button>
      </div>

      ${infoRows.length > 0 ? `<div class="rounded-2xl bg-white border border-stone-200/80 px-3.5 py-1">${infoRows.join('')}</div>` : ''}

      ${stay.note ? `
        <div class="rounded-2xl bg-[#f6f4ef] border border-stone-200/60 p-3.5">
          <div class="text-[10.5px] font-semibold text-stone-500 mb-1">Ghi chú</div>
          <div class="text-xs sm:text-sm text-stone-700 leading-relaxed whitespace-pre-line">${escapeHtml(stay.note)}</div>
        </div>
      ` : ''}

      ${(!infoRows.length && !stay.note && !stay.checkIn && !stay.checkOut && !stay.price) ? `
        <p class="text-xs text-stone-500 text-center py-2">Chưa có thêm thông tin chi tiết. Bấm <strong>Chỉnh sửa</strong> bên dưới để bổ sung.</p>
      ` : ''}
    `;
  }

  if (footerEl) {
    footerEl.innerHTML = `
      <button type="button" data-detail-action="set-endpoint" class="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer">
        <i data-lucide="flag" class="w-4 h-4 shrink-0"></i>
        <span>${linkedLeg ? 'Cập nhật / Đổi mốc cuối chặng' : 'Đặt làm mốc cuối hành trình'}</span>
      </button>
      <div class="flex items-center gap-2">
        ${mapHref ? `<a href="${escapeHtml(mapHref)}" target="_blank" rel="noopener noreferrer" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-semibold transition">
          <i data-lucide="map-pin" class="w-3.5 h-3.5 text-emerald-600"></i>
          <span>Mở Google Maps</span>
        </a>` : ''}
        <button type="button" data-detail-action="edit" class="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-amber-50 hover:text-amber-900 border border-stone-200 text-stone-700 text-xs font-semibold transition cursor-pointer">
          <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
          <span>Chỉnh sửa</span>
        </button>
        <button type="button" data-detail-action="delete" title="Xóa chỗ nghỉ" class="px-3 py-2 rounded-xl bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-stone-200 text-stone-500 text-xs font-semibold transition cursor-pointer shrink-0">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;
  }

  refreshIcons(modal);
}

function openStayDetailModal(stayId) {
  const stay = (state.stays || []).find(s => s.id === stayId);
  if (!stay) return;
  activeStayDetailId = stay.id;
  const modal = document.getElementById('stay-detail-modal');
  if (!modal) return;
  if (_stayDetailStaggerTimer) {
    clearTimeout(_stayDetailStaggerTimer);
    _stayDetailStaggerTimer = null;
  }
  modal.classList.add('is-stagger-enter');
  openModalAnimated(modal);
  renderStayDetailModal();
  _stayDetailStaggerTimer = setTimeout(() => {
    _stayDetailStaggerTimer = null;
    modal.classList.remove('is-stagger-enter');
  }, 520);
}

function closeStayDetailModal() {
  activeStayDetailId = '';
  if (_stayDetailStaggerTimer) {
    clearTimeout(_stayDetailStaggerTimer);
    _stayDetailStaggerTimer = null;
  }
  const modal = document.getElementById('stay-detail-modal');
  modal?.classList.remove('is-stagger-enter');
  closeModalAnimated(modal);
}

function resetStayParseBtnState() {
  const btn = document.getElementById('btn-parse-stay-gmaps');
  if (!btn) return;
  btn.disabled = false;
  const sp = btn.querySelector('span');
  if (sp) sp.textContent = 'Phân tích & Điền';
}

function openStayModal(stay = null) {
  _stayGmapsParseSeq++;
  resetStayParseBtnState();
  const modal = document.getElementById('stay-modal');
  const isEdit = Boolean(stay);
  document.getElementById('stay-modal-title').textContent = isEdit ? 'Chỉnh sửa chỗ nghỉ' : 'Thêm chỗ nghỉ mới';
  document.getElementById('stay-edit-id').value = isEdit ? stay.id : '';
  document.getElementById('stay-lat').value = (isEdit && hasValidStayCoords(stay)) ? stay.lat : '';
  document.getElementById('stay-lng').value = (isEdit && hasValidStayCoords(stay)) ? stay.lng : '';
  document.getElementById('stay-name').value = isEdit ? (stay.name || '') : '';
  document.getElementById('stay-area').value = isEdit ? (stay.area || '') : '';
  document.getElementById('stay-address').value = isEdit ? (stay.address || '') : '';
  syncSegmentedControl('stay-status', 'stay-status-pills', isEdit ? (stay.status || 'Chưa đặt') : 'Chưa đặt');
  const checkInEl = document.getElementById('stay-checkin');
  const checkOutEl = document.getElementById('stay-checkout');
  if (checkInEl) checkInEl.value = isEdit ? (stay.checkIn || '') : '';
  if (checkOutEl) {
    checkOutEl.value = isEdit ? (stay.checkOut || '') : '';
    checkOutEl.min = (isEdit && stay.checkIn) ? stay.checkIn : '';
  }
  document.getElementById('stay-checkin-time').value = isEdit ? (stay.checkInTime || '14:00') : '14:00';
  document.getElementById('stay-checkout-time').value = isEdit ? (stay.checkOutTime || '12:00') : '12:00';
  document.getElementById('stay-price').value = (isEdit && stay.price > 0) ? stay.price : '';
  document.getElementById('stay-phone').value = isEdit ? (stay.phone || '') : '';
  document.getElementById('stay-booking-code').value = isEdit ? (stay.bookingCode || '') : '';
  document.getElementById('stay-parking').value = isEdit ? (stay.parking || '') : '';
  document.getElementById('stay-mapurl').value = isEdit ? (stay.mapUrl || '') : '';
  document.getElementById('stay-note').value = isEdit ? (stay.note || '') : '';
  document.getElementById('stay-gmaps-raw').value = '';
  const statusEl = document.getElementById('stay-gmaps-status');
  if (statusEl) statusEl.classList.add('hidden');
  openModalAnimated(modal);
  refreshIcons(modal);
}

function closeStayModal() {
  _stayGmapsParseSeq++;
  resetStayParseBtnState();
  closeModalAnimated('stay-modal');
}

function deleteStayById(id) {
  if (!Array.isArray(state.stays)) return;
  const idx = state.stays.findIndex(s => s.id === id);
  if (idx === -1) return;
  const [removed] = state.stays.splice(idx, 1);
  if (activeStayDetailId === id) closeStayDetailModal();
  saveState();
  renderStays();
  showToast(`Đã xóa "${removed.name || removed.area}"`, {
    duration: 4500,
    undoLabel: 'Hoàn tác',
    onUndo: () => {
      state.stays.splice(Math.min(idx, state.stays.length), 0, removed);
      saveState();
      renderStays();
      showToast('Đã khôi phục chỗ nghỉ');
    }
  });
}

async function parseAndFillStayFromMaps(rawInput, titleHint = '') {
  const parseSeq = ++_stayGmapsParseSeq;
  const statusEl = document.getElementById('stay-gmaps-status');
  const btn = document.getElementById('btn-parse-stay-gmaps');
  const raw = String(rawInput || '').trim();

  const setBtnBusy = (busy, label = 'Phân tích & Điền') => {
    if (parseSeq !== _stayGmapsParseSeq || !btn) return;
    btn.disabled = busy;
    const sp = btn.querySelector('span');
    if (sp) sp.textContent = label;
  };

  const setStatus = (msg, tone = 'info') => {
    if (parseSeq !== _stayGmapsParseSeq || !statusEl) return;
    const cls = tone === 'success'
      ? 'bg-[#edf7ef] border border-[#cbe7d0] text-emerald-900'
      : (tone === 'warn'
          ? 'bg-[#fef4e4] border border-[#f5dfc0] text-amber-950'
          : 'bg-white border border-stone-200 text-stone-700');
    statusEl.className = `text-[11px] leading-relaxed rounded-xl px-2.5 py-1.5 ${cls}`;
    statusEl.textContent = msg;
    statusEl.classList.remove('hidden');
  };

  if (!raw && !titleHint) {
    setStatus('Vui lòng dán nội dung chia sẻ hoặc đường dẫn Google Maps vào ô trên.', 'warn');
    return;
  }

  const parsed = await parseGoogleMapsInput(raw, {
    titleHint,
    shouldExpandShort: () => true,
    onExpanding: () => {
      setBtnBusy(true, 'Đang mở rộng liên kết...');
      setStatus('Đang tự động mở rộng liên kết Google Maps rút gọn để trích xuất thông tin...', 'info');
    }
  });
  if (parseSeq !== _stayGmapsParseSeq) return;

  let { lat, lng, primaryName, addressLine, area, mapUrl, isShortLink } = parsed;

  // Fallback forward geocoding so coordinates are available for auto-distance when setting as leg endpoint
  if ((lat === null || lng === null) && (primaryName || addressLine || area)) {
    setBtnBusy(true, 'Đang tìm tọa độ...');
    const fwd = await forwardGeocodePlace(primaryName, addressLine, area);
    if (parseSeq !== _stayGmapsParseSeq) return;
    if (fwd) {
      lat = fwd.lat;
      lng = fwd.lng;
      if (!mapUrl) mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
    }
  }

  ({ lat, lng, primaryName, addressLine, area, mapUrl, isShortLink } = await enrichWithReverseGeocode(
    { lat, lng, primaryName, addressLine, area, mapUrl, isShortLink },
    () => setBtnBusy(true, 'Đang tra địa điểm...')
  ));
  if (parseSeq !== _stayGmapsParseSeq) return;

  setBtnBusy(false, 'Phân tích & Điền');

  if (primaryName) document.getElementById('stay-name').value = safeDecodeURIPart(primaryName, false);
  if (area) document.getElementById('stay-area').value = safeDecodeURIPart(area, false);
  if (addressLine) document.getElementById('stay-address').value = safeDecodeURIPart(addressLine, false);
  if (mapUrl) document.getElementById('stay-mapurl').value = mapUrl;
  if (lat !== null && lng !== null) {
    document.getElementById('stay-lat').value = Number(lat).toFixed(6);
    document.getElementById('stay-lng').value = Number(lng).toFixed(6);
  }

  const foundParts = [];
  if (primaryName) foundParts.push('tên chỗ nghỉ');
  if (area) foundParts.push(`khu vực (${area})`);
  if (addressLine) foundParts.push('địa chỉ');
  if (lat !== null && lng !== null) foundParts.push(`tọa độ (${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)})`);
  if (mapUrl) foundParts.push('đường dẫn bản đồ');

  if (!primaryName && isShortLink && foundParts.length > 0) {
    setStatus(`Đã điền ${foundParts.join(', ')}. Google Maps chỉ gửi liên kết rút gọn nên chưa đọc được tên khách sạn — bạn nhập thêm tên chỗ nghỉ bên dưới nhé.`, 'warn');
    document.getElementById('stay-name')?.focus();
  } else if (!area && foundParts.length > 0) {
    setStatus(`Đã điền ${foundParts.join(', ')}, nhưng chưa xác định được Khu vực. Bạn có thể chọn nhanh ở bên dưới.`, 'warn');
  } else if (foundParts.length > 0) {
    setStatus(`✓ Đã tự điền: ${foundParts.join(', ')}. Bạn kiểm tra lại rồi bấm Lưu chỗ nghỉ nhé.`, 'success');
  } else {
    setStatus('Chưa nhận diện được thông tin chỗ nghỉ từ nội dung vừa dán. Bạn có thể nhập tay ở các ô bên dưới.', 'warn');
  }
}

function buildStayExpenseNote(stay) {
  return [
    stay.name,
    stay.area ? `(${stay.area})` : '',
    stay.bookingCode ? `· Mã: ${stay.bookingCode}` : ''
  ].filter(Boolean).join(' ');
}

function syncStayPaidExpense(stay) {
  if (!stay || !stay.id) return { action: 'none' };
  if (!Array.isArray(state.expenses)) state.expenses = [];
  const idx = state.expenses.findIndex(e => e.stayId === stay.id);
  const validLegId = (stay.linkedLegId && state.legs.some(l => l.id === stay.linkedLegId)) ? stay.linkedLegId : '';
  const price = Math.max(0, Math.round(Number(stay.price) || 0));

  if (stay.status === 'Đã thanh toán') {
    if (price <= 0) {
      return { action: 'missing_price' };
    }
    const expDate = stay.checkIn || new Date().toISOString().slice(0, 10);
    const expNote = buildStayExpenseNote(stay);
    if (idx !== -1) {
      const ex = state.expenses[idx];
      ex.amount = price;
      ex.category = 'Khách sạn';
      ex.date = expDate;
      ex.legId = validLegId;
      ex.note = expNote;
      return { action: 'updated', amount: price, expense: ex };
    }
    const created = {
      id: `exp-stay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      stayId: stay.id,
      amount: price,
      category: 'Khách sạn',
      date: expDate,
      legId: validLegId,
      note: expNote,
      createdAt: Date.now()
    };
    state.expenses.push(created);
    return { action: 'created', amount: price, expense: created };
  }

  // If status moved away from "Đã thanh toán", remove auto-recorded expense for this stay
  if (idx !== -1) {
    const [removed] = state.expenses.splice(idx, 1);
    return { action: 'removed', amount: removed.amount || 0, expense: removed };
  }
  return { action: 'none' };
}

function syncLinkedCheckpointFromStay(stay) {
  if (!stay || !stay.id || !Array.isArray(state.legs)) return false;
  let updatedAny = false;
  const cpName = buildStayCheckpointLabel(stay);
  const cpActivity = buildStayCheckpointActivity(stay);
  const cpMapUrl = stay.mapUrl || (stay.lat !== null && stay.lng !== null ? `https://www.google.com/maps?q=${stay.lat},${stay.lng}` : '');

  state.legs.forEach(leg => {
    const cps = Array.isArray(leg.checkpoints) ? leg.checkpoints : [];
    const cp = cps.find(c => c.stayId === stay.id);
    if (!cp) return;
    cp.name = cpName;
    cp.activity = cpActivity;
    if (cpMapUrl) cp.mapUrl = cpMapUrl;
    if (stay.lat !== null && stay.lng !== null) {
      cp.lat = stay.lat;
      cp.lng = stay.lng;
    }
    if (stay.linkedLegId === leg.id) {
      leg.overnight = stay.name;
    }
    updatedAny = true;
  });
  return updatedAny;
}

function cycleStayStatusById(stayId) {
  const stay = (state.stays || []).find(s => s.id === stayId);
  if (!stay) return;
  const order = ['Chưa đặt', 'Đã đặt', 'Đã thanh toán'];
  const nextIdx = (order.indexOf(stay.status) + 1) % order.length;
  stay.status = order[nextIdx];
  const expRes = syncStayPaidExpense(stay);
  saveState();
  renderKPIs();
  renderExpenses();
  renderStays();

  if (expRes.action === 'created') {
    showToast(`"${stay.name}" → Đã thanh toán · Tự động ghi chi tiêu ${formatNumber(expRes.amount)} đ`);
  } else if (expRes.action === 'updated') {
    showToast(`"${stay.name}" → Đã thanh toán · Đã cập nhật chi tiêu ${formatNumber(expRes.amount)} đ`);
  } else if (expRes.action === 'missing_price') {
    showToast(`"${stay.name}" → Đã thanh toán (chưa nhập giá phòng nên chưa ghi chi tiêu tự động)`);
  } else if (expRes.action === 'removed') {
    showToast(`"${stay.name}" → ${stay.status} · Đã gỡ khoản chi tự động`);
  } else {
    showToast(`"${stay.name}" → ${stay.status}`);
  }
}

function openQuickExpenseForStay(stayId) {
  const stay = (state.stays || []).find(s => s.id === stayId);
  if (!stay) return;
  closeStayDetailModal();
  const existingExp = Array.isArray(state.expenses) ? state.expenses.find(e => e.stayId === stay.id) : null;
  switchTab('expenses');
  if (existingExp && typeof editExpense === 'function') {
    editExpense(existingExp.id);
    showToast('Đang mở khoản chi Khách sạn đã ghi tự động');
    return;
  }
  resetExpenseForm();
  renderExpenseCategoryChips('Khách sạn');
  const legInp = document.getElementById('exp-leg');
  if (legInp) {
    const validLeg = stay.linkedLegId && state.legs.some(l => l.id === stay.linkedLegId) ? stay.linkedLegId : '';
    legInp.value = validLeg;
    populateExpenseLegSelect();
  }
  const amtInp = document.getElementById('exp-amount');
  if (amtInp && stay.price > 0) amtInp.value = stay.price;
  const noteInp = document.getElementById('exp-note');
  if (noteInp) {
    noteInp.value = buildStayExpenseNote(stay);
  }
  const dateInp = document.getElementById('exp-date');
  if (dateInp && stay.checkIn) dateInp.value = stay.checkIn;
  const form = document.getElementById('expense-form');
  if (form) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => { amtInp?.focus(); }, 260);
  showToast('Đã điền sẵn thông tin chi tiêu Khách sạn');
}

function openSetStayAsLegEndPicker(stayId) {
  const stay = (state.stays || []).find(s => s.id === stayId);
  if (!stay) return;
  if (!Array.isArray(state.legs) || state.legs.length === 0) {
    showToast('Chưa có chặng nào trong lộ trình. Hãy tạo chặng trước nhé.');
    return;
  }

  const options = state.legs.map(l => {
    const subParts = [l.date, l.phase, l.overnight ? `Nghỉ: ${l.overnight}` : ''].filter(Boolean);
    return {
      value: l.id,
      label: l.route,
      sublabel: subParts.join(' · ')
    };
  });

  openPickerSheet({
    title: `Đặt "${stay.name}" làm điểm cuối chặng`,
    options,
    selectedValue: stay.linkedLegId || '',
    onSelect: (legId) => {
      applyStayAsLegEndpoint(stayId, legId);
    }
  });
}

async function applyStayAsLegEndpoint(stayId, legId) {
  if (isApplyingStayEndpoint) return;
  const stay = (state.stays || []).find(s => s.id === stayId);
  const leg = (state.legs || []).find(l => l.id === legId);
  if (!stay || !leg) return;

  isApplyingStayEndpoint = true;
  try {
    ensureLegCheckpoints(leg);

    // Capture undo snapshot before mutation
    const prevLegSnap = JSON.parse(JSON.stringify(leg));
    const prevStayLinked = stay.linkedLegId || '';
    const linkedExp = Array.isArray(state.expenses) ? state.expenses.find(e => e.stayId === stay.id) : null;
    const prevExpLegId = linkedExp ? (linkedExp.legId || '') : '';

    let stayLat = (typeof stay.lat === 'number' && !Number.isNaN(stay.lat)) ? stay.lat : null;
    let stayLng = (typeof stay.lng === 'number' && !Number.isNaN(stay.lng)) ? stay.lng : null;

    // Try extracting coordinates from saved mapUrl if lat/lng wasn't stored yet
    if ((stayLat === null || stayLng === null) && stay.mapUrl && typeof extractCoordsFromText === 'function') {
      const c = extractCoordsFromText(stay.mapUrl);
      if (c) {
        stayLat = c.lat;
        stayLng = c.lng;
        stay.lat = stayLat;
        stay.lng = stayLng;
      }
    }

    const cpName = buildStayCheckpointLabel(stay);
    const cpActivity = buildStayCheckpointActivity(stay);
    const cpMapUrl = stay.mapUrl || (stayLat !== null && stayLng !== null ? `https://www.google.com/maps?q=${stayLat},${stayLng}` : '');

    // Determine distance from start of leg
    const cps = leg.checkpoints || [];
    const existingStayIdx = cps.findIndex(c => c.stayId === stay.id);
    const maxOtherKm = cps.reduce((mx, c, i) => (i === existingStayIdx ? mx : Math.max(mx, Number(c.kmFromStart) || 0)), 0);
    let targetKm = Math.max(Number(leg.distance) || 0, maxOtherKm);
    let parsedTotalMins = null;

    const firstCp = cps[0] || null;
    const startCoords = (firstCp && typeof firstCp.lat === 'number' && typeof firstCp.lng === 'number')
      ? { lat: firstCp.lat, lng: firstCp.lng }
      : (leg.startCoords || null);

    if (stayLat !== null && stayLng !== null && startCoords && typeof fetchRoadDistanceKmAndMins === 'function') {
      showToast('Đang tính khoảng cách đường bộ tới chỗ nghỉ...', { duration: 2500 });
      try {
        const routeInfo = await fetchRoadDistanceKmAndMins(startCoords.lat, startCoords.lng, stayLat, stayLng);
        if (routeInfo && routeInfo.km > 0) {
          targetKm = Math.max(routeInfo.km, maxOtherKm);
          parsedTotalMins = routeInfo.mins || null;
        }
      } catch (e) {
        // keep fallback targetKm
      }
    }

    let targetCpId = '';
    if (existingStayIdx !== -1) {
      // Update existing checkpoint for this stay and ensure it's the final arrive endpoint
      cps.forEach((c, i) => {
        if (i !== existingStayIdx && c.type === 'arrive') c.type = 'rest';
      });
      const ex = cps[existingStayIdx];
      ex.name = cpName;
      ex.type = 'arrive';
      ex.kmFromStart = targetKm;
      ex.activity = cpActivity;
      ex.mapUrl = cpMapUrl || ex.mapUrl || '';
      if (stayLat !== null && stayLng !== null) {
        ex.lat = stayLat;
        ex.lng = stayLng;
      }
      targetCpId = ex.id;
    } else {
      // Check if the current last checkpoint is only an auto-generated empty placeholder ("Đích đến")
      const lastIdx = cps.length - 1;
      const lastCp = lastIdx >= 0 ? cps[lastIdx] : null;
      const isEmptyPlaceholder = Boolean(
        lastCp &&
        lastCp.type === 'arrive' &&
        lastCp.status === 'pending' &&
        !lastCp.actualTime &&
        !lastCp.mapUrl &&
        !lastCp.stayId &&
        /^(đích đến)$/i.test(String(lastCp.name || '').trim())
      );

      if (isEmptyPlaceholder) {
        lastCp.name = cpName;
        lastCp.kmFromStart = targetKm;
        lastCp.activity = cpActivity;
        lastCp.mapUrl = cpMapUrl;
        lastCp.stayId = stay.id;
        if (stayLat !== null && stayLng !== null) {
          lastCp.lat = stayLat;
          lastCp.lng = stayLng;
        }
        targetCpId = lastCp.id;
      } else {
        // Demote any previous 'arrive' checkpoint to 'rest' and append this stay as the new final endpoint
        cps.forEach(c => {
          if (c.type === 'arrive') c.type = 'rest';
        });
        const newCp = {
          id: `cp-stay-${Date.now()}`,
          name: cpName,
          type: 'arrive',
          stayId: stay.id,
          kmFromStart: targetKm,
          driveMinsFromPrev: 0,
          stopMins: 0,
          status: 'pending',
          activity: cpActivity,
          actualTime: '',
          actualArriveTime: '',
          actualDepartTime: '',
          batteryPct: null,
          batteryArrive: null,
          batteryDepart: null,
          targetBattery: null,
          mapUrl: cpMapUrl
        };
        if (stayLat !== null && stayLng !== null) {
          newCp.lat = stayLat;
          newCp.lng = stayLng;
        }
        cps.push(newCp);
        targetCpId = newCp.id;
      }
    }

    leg.overnight = stay.name;
    stay.linkedLegId = leg.id;
    if (linkedExp) linkedExp.legId = leg.id;

    sortAndRebalanceCheckpoints(leg, targetCpId, parsedTotalMins);
    syncLegStatusFromCheckpoints(leg);
    state.expandedLegs[leg.id] = true;

    saveState();
    renderKPIs();
    renderItinerary();
    renderStays();
    renderExpenses();

    showToast(`Đã thêm "${stay.name}" làm điểm cuối chặng "${leg.route}"`, {
      duration: 5000,
      undoLabel: 'Hoàn tác',
      onUndo: () => {
        const lIdx = state.legs.findIndex(l => l.id === leg.id);
        if (lIdx !== -1) state.legs[lIdx] = prevLegSnap;
        stay.linkedLegId = prevStayLinked;
        if (linkedExp) linkedExp.legId = prevExpLegId;
        saveState();
        renderKPIs();
        renderItinerary();
        renderStays();
        renderExpenses();
        showToast('Đã hoàn tác gắn điểm cuối');
      }
    });
  } finally {
    isApplyingStayEndpoint = false;
  }
}

function bindStayEvents() {
  ensureNormalizedStays();

  document.getElementById('stay-search')?.addEventListener('input', e => {
    state.stayQuery = e.target.value;
    renderStays();
  });

  document.getElementById('btn-open-add-stay')?.addEventListener('click', () => openStayModal(null));
  document.getElementById('close-stay-modal-btn')?.addEventListener('click', closeStayModal);
  document.getElementById('cancel-stay-modal-btn')?.addEventListener('click', closeStayModal);
  document.getElementById('stay-modal')?.addEventListener('click', e => {
    if (e.target.id === 'stay-modal') closeStayModal();
  });

  // Stay Detail Popup bindings
  document.getElementById('close-stay-detail-modal-btn')?.addEventListener('click', closeStayDetailModal);
  document.getElementById('stay-detail-modal')?.addEventListener('click', e => {
    if (e.target.id === 'stay-detail-modal') {
      closeStayDetailModal();
      return;
    }
    const actBtn = e.target.closest('[data-detail-action]');
    if (!actBtn || !activeStayDetailId) return;
    const act = actBtn.getAttribute('data-detail-action');
    const stay = (state.stays || []).find(s => s.id === activeStayDetailId);
    if (!stay) return;

    if (act === 'cycle-status') {
      cycleStayStatusById(stay.id);
    } else if (act === 'copy-address') {
      copyStayText(stay.address, 'địa chỉ');
    } else if (act === 'copy-code') {
      copyStayText(stay.bookingCode, 'mã đặt phòng');
    } else if (act === 'go-itinerary') {
      closeStayDetailModal();
      if (stay.linkedLegId) state.expandedLegs[stay.linkedLegId] = true;
      renderItinerary();
      switchTab('itinerary');
    } else if (act === 'quick-expense') {
      openQuickExpenseForStay(stay.id);
    } else if (act === 'set-endpoint') {
      openSetStayAsLegEndPicker(stay.id);
    } else if (act === 'edit') {
      closeStayDetailModal();
      openStayModal(stay);
    } else if (act === 'delete') {
      deleteStayById(stay.id);
    }
  });

  // Auto-set check-out min & suggest next day when check-in changes
  document.getElementById('stay-checkin')?.addEventListener('change', e => {
    const inVal = e.target.value;
    const outEl = document.getElementById('stay-checkout');
    if (!outEl) return;
    outEl.min = inVal || '';
    if (inVal && (!outEl.value || outEl.value < inVal)) {
      const d = new Date(`${inVal}T00:00:00`);
      if (!Number.isNaN(d.getTime())) {
        d.setDate(d.getDate() + 1);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        outEl.value = `${y}-${m}-${day}`;
      }
    }
  });

  document.getElementById('btn-parse-stay-gmaps')?.addEventListener('click', () => {
    const raw = document.getElementById('stay-gmaps-raw')?.value || '';
    parseAndFillStayFromMaps(raw);
  });

  document.getElementById('btn-clear-stay-gmaps')?.addEventListener('click', () => {
    const box = document.getElementById('stay-gmaps-raw');
    if (box) box.value = '';
    document.getElementById('stay-gmaps-status')?.classList.add('hidden');
  });

  document.querySelectorAll('.stay-quick-area').forEach(btn => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById('stay-area');
      if (inp) {
        inp.value = btn.getAttribute('data-stay-quick-area') || '';
        inp.focus();
      }
    });
  });

  bindSegmentedControl('stay-status', 'stay-status-pills');

  document.getElementById('stay-form')?.addEventListener('submit', e => {
    e.preventDefault();
    if (!Array.isArray(state.stays)) state.stays = [];
    const editId = document.getElementById('stay-edit-id').value;
    const existing = editId ? state.stays.find(s => s.id === editId) : null;
    const mapUrlVal = document.getElementById('stay-mapurl').value.trim();
    const latRaw = document.getElementById('stay-lat').value.trim();
    const lngRaw = document.getElementById('stay-lng').value.trim();
    let finalLat = latRaw !== '' ? Number(latRaw) : null;
    let finalLng = lngRaw !== '' ? Number(lngRaw) : null;

    // Prevent stale coordinates if user manually edited the Google Maps URL field without re-parsing
    const mapUrlChanged = existing && mapUrlVal !== (existing.mapUrl || '');
    const coordsUnchangedFromOld = existing && finalLat === existing.lat && finalLng === existing.lng;
    if (mapUrlChanged && coordsUnchangedFromOld) {
      const extracted = (mapUrlVal && typeof extractCoordsFromText === 'function') ? extractCoordsFromText(mapUrlVal) : null;
      if (extracted) {
        finalLat = extracted.lat;
        finalLng = extracted.lng;
      } else {
        finalLat = null;
        finalLng = null;
      }
    } else if ((finalLat === null || finalLng === null) && mapUrlVal && typeof extractCoordsFromText === 'function') {
      const extracted = extractCoordsFromText(mapUrlVal);
      if (extracted) {
        finalLat = extracted.lat;
        finalLng = extracted.lng;
      }
    }

    const item = normalizeStay({
      id: editId || `stay-${Date.now()}`,
      name: document.getElementById('stay-name').value.trim(),
      area: document.getElementById('stay-area').value.trim(),
      address: document.getElementById('stay-address').value.trim(),
      status: document.getElementById('stay-status').value,
      checkIn: document.getElementById('stay-checkin').value,
      checkOut: document.getElementById('stay-checkout').value,
      checkInTime: document.getElementById('stay-checkin-time').value,
      checkOutTime: document.getElementById('stay-checkout-time').value,
      price: Number(document.getElementById('stay-price').value) || 0,
      phone: document.getElementById('stay-phone').value.trim(),
      bookingCode: document.getElementById('stay-booking-code').value.trim(),
      parking: document.getElementById('stay-parking').value.trim(),
      mapUrl: mapUrlVal,
      lat: finalLat,
      lng: finalLng,
      note: document.getElementById('stay-note').value.trim(),
      linkedLegId: existing ? (existing.linkedLegId || '') : ''
    });

    if (!item.name) return;

    if (editId) {
      const idx = state.stays.findIndex(s => s.id === editId);
      if (idx !== -1) state.stays[idx] = item;
    } else {
      state.stays.unshift(item);
    }

    const expRes = syncStayPaidExpense(item);
    const cpSynced = syncLinkedCheckpointFromStay(item);

    saveState();
    closeStayModal();
    renderKPIs();
    if (cpSynced) renderItinerary();
    renderExpenses();
    renderStays();

    if (expRes.action === 'created') {
      showToast(`Đã lưu "${item.name}" & tự động ghi chi tiêu ${formatNumber(expRes.amount)} đ`);
    } else if (expRes.action === 'updated') {
      showToast(`Đã cập nhật "${item.name}" & đồng bộ chi tiêu ${formatNumber(expRes.amount)} đ`);
    } else if (expRes.action === 'removed') {
      showToast(`Đã cập nhật "${item.name}" & gỡ khoản chi tự động`);
    } else if (expRes.action === 'missing_price') {
      showToast(`Đã lưu "${item.name}" (chưa nhập giá phòng nên chưa ghi chi tiêu tự động)`);
    } else {
      showToast(editId ? 'Đã cập nhật chỗ nghỉ' : `Đã thêm "${item.name}"`);
    }
  });

  document.getElementById('stays-grid')?.addEventListener('click', e => {
    const statusBtn = e.target.closest('[data-action="cycle-stay-status"]');
    if (statusBtn) {
      cycleStayStatusById(statusBtn.getAttribute('data-id'));
      return;
    }
    const endpointBtn = e.target.closest('[data-action="set-stay-endpoint"]');
    if (endpointBtn) {
      openSetStayAsLegEndPicker(endpointBtn.getAttribute('data-id'));
      return;
    }
    const expBtn = e.target.closest('[data-action="stay-quick-expense"]');
    if (expBtn) {
      openQuickExpenseForStay(expBtn.getAttribute('data-id'));
      return;
    }
    const editBtn = e.target.closest('[data-action="edit-stay"]');
    if (editBtn) {
      const target = (state.stays || []).find(s => s.id === editBtn.getAttribute('data-id'));
      if (target) openStayModal(target);
      return;
    }
    const delBtn = e.target.closest('[data-action="delete-stay"]');
    if (delBtn) {
      deleteStayById(delBtn.getAttribute('data-id'));
      return;
    }
    if (e.target.closest('a[href], button')) return;
    const card = e.target.closest('[data-action="view-stay"]');
    if (card) {
      openStayDetailModal(card.getAttribute('data-id'));
    }
  });

  document.getElementById('stays-grid')?.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('[data-action="view-stay"]');
    if (!card || e.target.closest('a[href], button')) return;
    e.preventDefault();
    openStayDetailModal(card.getAttribute('data-id'));
  });

  document.getElementById('btn-reset-stays')?.addEventListener('click', () => {
    if (!Array.isArray(state.stays) || state.stays.length === 0) return;
    if (!window.confirm('Xóa toàn bộ danh sách chỗ nghỉ của chuyến đi hiện tại? (Các mốc đã gắn trên lộ trình và chi tiêu vẫn được giữ nguyên)')) return;
    state.stays = [];
    closeStayDetailModal();
    saveState();
    renderStays();
    showToast('Đã xóa toàn bộ danh sách chỗ nghỉ');
  });
}
