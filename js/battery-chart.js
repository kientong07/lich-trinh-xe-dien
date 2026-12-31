// Sawtooth SVG Battery Chart (Actual vs Predicted) & Multi-stop Google Maps Builder

function isGenericCheckpointName(name) {
  const clean = String(name || '').trim().toLowerCase();
  return !clean || clean === 'xuất phát' || clean === 'đích đến';
}

function getCpMapLocation(cp) {
  if (cp && typeof cp.lat === 'number' && typeof cp.lng === 'number' && Number.isFinite(cp.lat) && Number.isFinite(cp.lng)) {
    return `${cp.lat},${cp.lng}`;
  }
  const rawName = (cp && cp.name) ? String(cp.name).trim() : '';
  const name = rawName.replace(/^đích:\s*/i, '').trim();
  return isGenericCheckpointName(name) ? '' : name;
}

function buildRemainingGoogleMapsUrl(leg) {
  if (!leg) return { ok: false, count: 0, url: '' };
  ensureLegCheckpoints(leg);
  const rem = (leg.checkpoints || []).filter(cp => cp.status !== 'done' && (getCpMapLocation(cp) || (cp.mapUrl && String(cp.mapUrl).trim())));
  if (rem.length === 0) return { ok: false, count: 0, url: '' };

  if (rem.length === 1) {
    const loc = getCpMapLocation(rem[0]);
    if (loc) {
      return {
        ok: true,
        count: 1,
        url: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(loc)}&travelmode=driving`
      };
    }
    return { ok: true, count: 1, url: String(rem[0].mapUrl).trim() };
  }

  const first = rem[0];
  const last = rem[rem.length - 1];
  const destLoc = getCpMapLocation(last);
  if (!destLoc) {
    const fallbackUrl = String(last.mapUrl || first.mapUrl || '').trim();
    return fallbackUrl ? { ok: true, count: rem.length, url: fallbackUrl } : { ok: false, count: 0, url: '' };
  }

  const isFromStart = first.type === 'start';
  const startLoc = getCpMapLocation(first);
  let url = `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destLoc)}`;
  if (isFromStart && startLoc) {
    url += `&origin=${encodeURIComponent(startLoc)}`;
    const wps = rem.slice(1, -1).slice(0, 9).map(getCpMapLocation).filter(Boolean);
    if (wps.length > 0) url += `&waypoints=${encodeURIComponent(wps.join('|'))}`;
  } else {
    // Already departed start or start has no concrete location: route from current GPS
    const sliceStart = isFromStart ? 1 : 0;
    const wps = rem.slice(sliceStart, -1).slice(0, 9).map(getCpMapLocation).filter(Boolean);
    if (wps.length > 0) url += `&waypoints=${encodeURIComponent(wps.join('|'))}`;
  }
  return { ok: true, count: rem.length, url };
}

function renderLegBatteryStrip(leg, m) {
  const cps = leg.checkpoints || [];
  if (Number(leg.distance) <= 0 || cps.length < 2 || !Array.isArray(m.cpEstBattery)) return '';

  const isLegDone = leg.status === 'Hoàn thành';

  const nodes = cps.map((cp, idx) => {
    const actArr = getCpBatteryArrive(cp);
    const actDep = getCpBatteryDepart(cp);
    const estArr = m.cpEstBattery[idx];
    const arrPct = actArr !== null ? actArr : estArr;
    const target = getCpTargetBattery(cp, true);
    const depPct = actDep !== null ? actDep : target;
    const clampedArr = arrPct !== null ? Math.max(0, Math.min(100, Math.round(arrPct))) : null;
    const clampedDep = depPct !== null ? Math.max(0, Math.min(100, Math.round(depPct))) : null;
    const hasChargeUp = clampedArr !== null && clampedDep !== null && clampedDep > clampedArr;
    const km = Math.max(0, Number(cp.kmFromStart) || 0);
    const rawName = String(cp.name || '')
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/^(Trạm sạc VinFast|Trạm dừng nghỉ|Chung cư|Thành phố|TP\.)\s+/i, '')
      .replace(/,.*$/, '')
      .trim();
    const shortName = rawName.length > 12 ? rawName.slice(0, 11).trim() + '…' : (rawName || `Mốc ${idx + 1}`);
    return {
      idx, km, shortName, fullName: cp.name || '',
      arrPct: clampedArr, depPct: clampedDep, hasChargeUp,
      hasActualArr: actArr !== null,
      hasActualDep: actDep !== null,
      status: cp.status || 'pending',
      isDone: isLegDone || cp.status === 'done',
      isActive: !isLegDone && cp.status === 'active'
    };
  }).filter(n => n.arrPct !== null);

  if (nodes.length < 2) return '';

  // Determine latest actual/progress checkpoint index
  let lastProgressIdx = isLegDone ? (nodes.length - 1) : -1;
  if (!isLegDone) {
    for (let i = nodes.length - 1; i >= 0; i--) {
      if (nodes[i].status === 'done' || nodes[i].status === 'active') {
        lastProgressIdx = i;
        break;
      }
    }
  }
  const hasActualData = lastProgressIdx >= 0;
  const hasCurrentMarker = !isLegDone && lastProgressIdx >= 0 && lastProgressIdx < nodes.length - 1;
  const hasPredictedData = !isLegDone && (lastProgressIdx < nodes.length - 1 || (lastProgressIdx >= 0 && nodes[lastProgressIdx].isActive && nodes[lastProgressIdx].hasChargeUp && !nodes[lastProgressIdx].hasActualDep));

  // Dynamic width: fits 360px cleanly for <=5 nodes; gently scrolls for 6+ nodes
  const W = Math.max(360, nodes.length > 5 ? nodes.length * 76 : 360);
  const padL = 30, padR = 16;
  const padT = hasCurrentMarker ? 30 : 22;
  const plotW = W - padL - padR;
  const maxKm = Math.max(1, Number(leg.distance) || 0, nodes[nodes.length - 1].km || 1);

  // Blend proportional distance (60%) + even distribution (40%) so tight stops breathe naturally
  const xs = nodes.map((n, i) => {
    if (i === 0) return padL;
    if (i === nodes.length - 1) return padL + plotW;
    const propX = padL + (n.km / maxKm) * plotW;
    const evenX = padL + (i / (nodes.length - 1)) * plotW;
    return propX * 0.6 + evenX * 0.4;
  });

  // Enforce minimum horizontal separation between adjacent nodes
  const minGap = Math.min(58, (plotW / Math.max(1, nodes.length - 1)) * 0.85);
  for (let i = 1; i < xs.length - 1; i++) {
    if (xs[i] - xs[i - 1] < minGap) xs[i] = xs[i - 1] + minGap;
  }
  for (let i = xs.length - 2; i >= 1; i--) {
    if (xs[i + 1] - xs[i] < minGap) xs[i] = Math.max(xs[i - 1] + 24, xs[i + 1] - minGap);
  }

  // Auto-detect if any two adjacent labels would be closer than 86px -> stagger into 2 clean rows
  let minAdjGap = Infinity;
  for (let i = 1; i < xs.length; i++) {
    minAdjGap = Math.min(minAdjGap, xs[i] - xs[i - 1]);
  }
  const useStagger = nodes.length >= 4 && minAdjGap < 86;
  const padB = useStagger ? 56 : 34;
  const plotH = 104;
  const H = padT + plotH + padB;
  const baseY = padT + plotH;

  const yOf = (pct) => +(padT + plotH * (1 - Math.max(0, Math.min(100, pct)) / 100)).toFixed(1);

  const colorOf = (pct) => {
    if (pct < 20) return '#e11d48';
    if (pct < 40) return '#d97706';
    return '#059669';
  };

  // Build sawtooth vertices with actual vs predicted flags
  const verts = [];
  nodes.forEach((n, i) => {
    const x = +xs[i].toFixed(1);
    const arrIsActual = isLegDone || i <= lastProgressIdx;
    verts.push({ x, y: yOf(n.arrPct), pct: n.arrPct, kind: 'arr', node: n, i, isActual: arrIsActual });
    if (n.hasChargeUp) {
      const depIsActual = isLegDone || n.status === 'done' || n.hasActualDep || i < lastProgressIdx;
      verts.push({ x, y: yOf(n.depPct), pct: n.depPct, kind: 'dep', node: n, i, isActual: depIsActual });
    }
  });

  // Split vertices into Actual chain and Predicted chain
  let splitVertIdx = -1;
  for (let k = verts.length - 1; k >= 0; k--) {
    if (verts[k].isActual) {
      splitVertIdx = k;
      break;
    }
  }

  const safeId = String(leg.id || 'leg').replace(/[^a-zA-Z0-9_-]/g, '');
  const gradActId = 'batGradAct-' + safeId;
  const hatchPredId = 'batHatchPred-' + safeId;
  const y20 = yOf(20);
  const y50 = yOf(50);
  const y100 = yOf(100);

  let actualAreaSvg = '';
  let actualLineSvg = '';
  if (splitVertIdx >= 1) {
    const actVerts = verts.slice(0, splitVertIdx + 1);
    const actPts = actVerts.map(v => `${v.x},${v.y}`).join(' ');
    const actAreaPts = `${actVerts[0].x},${baseY} ${actPts} ${actVerts[actVerts.length - 1].x},${baseY}`;
    actualAreaSvg = `<polygon points="${actAreaPts}" fill="url(#${gradActId})" />`;
    actualLineSvg = `<polyline points="${actPts}" fill="none" stroke="#059669" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />`;
  }

  let predAreaSvg = '';
  let predLineSvg = '';
  if (splitVertIdx < verts.length - 1) {
    const predStart = Math.max(0, splitVertIdx);
    const predVerts = verts.slice(predStart);
    if (predVerts.length >= 2) {
      const predPts = predVerts.map(v => `${v.x},${v.y}`).join(' ');
      const predAreaPts = `${predVerts[0].x},${baseY} ${predPts} ${predVerts[predVerts.length - 1].x},${baseY}`;
      predAreaSvg = `<polygon points="${predAreaPts}" fill="url(#${hatchPredId})" />`;
      predLineSvg = `<polyline points="${predPts}" fill="none" stroke="#059669" stroke-width="2" stroke-dasharray="5 3.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.88" />`;
    }
  }

  // Current position vertical marker + pill
  let currentMarkerSvg = '';
  if (hasCurrentMarker) {
    const curNode = nodes[lastProgressIdx];
    const cx = +xs[lastProgressIdx].toFixed(1);
    const curLabel = curNode.isActive ? 'Đang dừng' : 'Vừa qua';
    const pillW = 58;
    const pillH = 15;
    const px = +Math.max(padL, Math.min(W - padR - pillW, cx - pillW / 2)).toFixed(1);
    const py = 2;
    currentMarkerSvg = `
      <line x1="${cx}" y1="${py + pillH + 1}" x2="${cx}" y2="${baseY}" stroke="#d97706" stroke-width="1.2" stroke-dasharray="2.5 2.5" opacity="0.85" />
      <g>
        <rect x="${px}" y="${py}" width="${pillW}" height="${pillH}" rx="7.5" fill="#fef3c7" stroke="#f59e0b" stroke-width="0.9" />
        <circle cx="${px + 8}" cy="${py + 7.5}" r="2.6" fill="#d97706" />
        <text x="${px + 14}" y="${py + 10.6}" font-size="8.5" font-weight="800" fill="#92400e" font-family="Inter,system-ui,sans-serif">${curLabel}</text>
      </g>`;
  }

  // Charge jump vertical pills (mint for actual charge, soft amber for predicted charge)
  let chargeBadgesSvg = '';
  nodes.forEach((n, i) => {
    if (!n.hasChargeUp) return;
    const x = +xs[i].toFixed(1);
    const yBot = yOf(n.arrPct);
    const yTop = yOf(n.depPct);
    const midY = +((yBot + yTop) / 2).toFixed(1);
    const diff = n.depPct - n.arrPct;
    const badgeW = 46;
    const badgeH = 16;
    const rightRoom = (i < nodes.length - 1 ? xs[i + 1] - x : W - padR - x);
    const placeLeft = x > (W - padR - badgeW - 10) || (rightRoom < badgeW + 10 && x > padL + badgeW + 10);
    const bx = +(placeLeft ? (x - badgeW - 6) : (x + 6)).toFixed(1);
    const by = +(midY - badgeH / 2).toFixed(1);
    const isChargeActual = isLegDone || n.status === 'done' || n.hasActualDep || i < lastProgressIdx;
    const pillFill = isChargeActual ? '#ecfdf5' : '#fffbeb';
    const pillStroke = isChargeActual ? '#a7f3d0' : '#fde68a';
    const boltFill = isChargeActual ? '#10b981' : '#f59e0b';
    const txtCol = isChargeActual ? '#047857' : '#b45309';
    const dashAttr = isChargeActual ? '' : 'stroke-dasharray="4 3"';
    chargeBadgesSvg += `
      <line x1="${x}" y1="${yBot}" x2="${x}" y2="${yTop}" stroke="${isChargeActual ? '#059669' : '#0d9488'}" stroke-width="2.2" ${dashAttr} stroke-linecap="round" />
      <g>
        <rect x="${bx}" y="${by}" width="${badgeW}" height="${badgeH}" rx="8" fill="${pillFill}" stroke="${pillStroke}" stroke-width="1" />
        <svg x="${bx + 4}" y="${by + 3}" width="10" height="10" viewBox="0 0 24 24" fill="${boltFill}" stroke="${txtCol}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
        </svg>
        <text x="${bx + 16}" y="${by + 11.5}" font-size="9.5" font-weight="700" fill="${txtCol}" font-family="Inter,system-ui,sans-serif">+${diff}%</text>
      </g>`;
  });

  // Dots and % labels (solid filled = actual, hollow white = predicted, amber halo = current point)
  let dotsSvg = '';
  verts.forEach((v, vIdx) => {
    const isCurDot = hasCurrentMarker && vIdx === splitVertIdx;
    const col = isCurDot ? '#d97706' : colorOf(v.pct);
    const isChargeBottom = v.kind === 'arr' && v.node.hasChargeUp;
    let lblY = isChargeBottom ? (v.y + 13) : (v.y - 7);
    if (lblY > baseY - 2) lblY = v.y - 7;
    const minLblY = hasCurrentMarker ? 26 : 11;
    if (lblY < minLblY) lblY = isCurDot ? (v.y + 14) : minLblY;
    const anchor = v.i === 0 ? 'start' : (v.i === nodes.length - 1 ? 'end' : 'middle');
    const lblX = v.i === 0 ? Math.max(padL, v.x - 2) : (v.i === nodes.length - 1 ? Math.min(W - 6, v.x + 2) : v.x);
    const haloSvg = isCurDot ? `<circle cx="${v.x}" cy="${v.y}" r="6.5" fill="#fde68a" opacity="0.75" />` : '';
    const dotSvg = v.isActual
      ? `<circle cx="${v.x}" cy="${v.y}" r="3.9" fill="${col}" stroke="#ffffff" stroke-width="1.8" />`
      : `<circle cx="${v.x}" cy="${v.y}" r="3.5" fill="#ffffff" stroke="${col}" stroke-width="2" />`;
    dotsSvg += `
      ${haloSvg}
      ${dotSvg}
      <text x="${lblX}" y="${lblY.toFixed(1)}" text-anchor="${anchor}" font-size="10" font-weight="800" fill="${col}" font-family="Inter,system-ui,sans-serif">${v.pct}%</text>`;
  });

  // X-axis checkpoint ticks & staggered 2-row labels (zero overlap)
  let xTicksSvg = '';
  nodes.forEach((n, i) => {
    const x = +xs[i].toFixed(1);
    const isRow2 = useStagger && (i % 2 === 1);
    const anchor = i === 0 ? 'start' : (i === nodes.length - 1 ? 'end' : 'middle');
    const tx = i === 0 ? padL : (i === nodes.length - 1 ? (W - padR) : x);
    const nameY = isRow2 ? (baseY + 38) : (baseY + 15);
    const kmY = isRow2 ? (baseY + 49) : (baseY + 25.5);
    const isCurNode = hasCurrentMarker && i === lastProgressIdx;
    const nameCol = isCurNode ? '#b45309' : (n.isDone ? '#047857' : '#57534e');
    const tickLine = isRow2
      ? `<line x1="${x}" y1="${baseY}" x2="${x}" y2="${baseY + 28}" stroke="#d6d3d1" stroke-width="1" stroke-dasharray="2 2" />`
      : `<line x1="${x}" y1="${baseY}" x2="${x}" y2="${baseY + 4}" stroke="#a8a29e" stroke-width="1" />`;
    xTicksSvg += `
      ${tickLine}
      <text x="${tx}" y="${nameY}" text-anchor="${anchor}" font-size="9.5" font-weight="${isCurNode || n.isDone ? '700' : '600'}" fill="${nameCol}" font-family="Inter,system-ui,sans-serif">${escapeHtml(n.shortName)}</text>
      <text x="${tx}" y="${kmY}" text-anchor="${anchor}" font-size="8.5" font-weight="500" fill="#78716c" font-family="Inter,system-ui,sans-serif">${formatNumber(n.km)}km</text>`;
  });

  const minArr = Math.min(...nodes.map(n => n.arrPct));
  const minBadge = minArr < 20
    ? `<span class="px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">Thấp nhất ${minArr}%</span>`
    : (minArr < 35
        ? `<span class="px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">Thấp nhất ${minArr}%</span>`
        : `<span class="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">An toàn ≥${minArr}%</span>`);

  const endArrPct = nodes[nodes.length - 1].arrPct;
  const doneKmSafe = Math.min(Number(leg.distance) || 0, Math.round(m.kmDone || 0));
  const donePctSafe = Number(leg.distance) > 0 ? Math.round((doneKmSafe / Number(leg.distance)) * 100) : 0;
  const summaryLine = isLegDone
    ? `Hoàn thành ${formatNumber(leg.distance)} km · Pin về đích: <strong>${endArrPct}%</strong>`
    : (hasActualData
        ? `Đã qua ${formatNumber(doneKmSafe)}/${formatNumber(leg.distance)} km (${donePctSafe}%) · Dự kiến về đích còn <strong>${endArrPct}%</strong>`
        : `Chưa xuất phát · Dự kiến về đích còn <strong>${endArrPct}%</strong>`);

  const svgStyle = W > 360 ? `style="min-width:${W}px"` : '';

  return `<div class="mt-2 mb-2 rounded-2xl bg-[#f7f5f0]/90 border border-stone-200/80 px-2.5 pt-2 pb-2">
    <div class="flex flex-wrap items-center justify-between gap-1.5 mb-1">
      <span class="inline-flex items-center gap-1 text-[11px] font-bold text-stone-800">
        <i data-lucide="battery-charging" class="w-3.5 h-3.5 text-emerald-600"></i>
        <span>Biểu đồ % pin (Thực tế &amp; Dự kiến)</span>
      </span>
      <div class="flex items-center gap-1.5">
        ${minBadge}
        ${m.batBasisLabel ? `<span class="hidden sm:inline text-[10px] text-stone-500 tabular-nums">${escapeHtml(m.batBasisLabel)}</span>` : ''}
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1.5 text-[10px] font-medium text-stone-600">
      <span class="inline-flex items-center gap-1">
        <span class="inline-block w-3.5 h-0.5 bg-emerald-600 rounded-full"></span>
        <span class="inline-block w-2 h-2 rounded-full bg-emerald-600"></span>
        <span>Đã đi (Thực tế)</span>
      </span>
      <span class="inline-flex items-center gap-1">
        <span class="inline-block w-3.5 border-t-2 border-dashed border-emerald-600/85"></span>
        <span class="inline-block w-2 h-2 rounded-full bg-white border-[1.5px] border-emerald-600"></span>
        <span>Sắp đi (Dự kiến)</span>
      </span>
      ${hasCurrentMarker ? `<span class="inline-flex items-center gap-1 text-amber-800 font-semibold"><span class="inline-block w-2 h-2 rounded-full bg-amber-500 ring-2 ring-amber-200"></span><span>Hiện tại</span></span>` : ''}
    </div>
    <div class="rounded-xl bg-white border border-stone-200/70 px-1 pt-1 pb-0.5 overflow-x-auto no-scrollbar">
      <svg viewBox="0 0 ${W} ${H}" ${svgStyle} class="w-full h-auto block select-none" role="img" aria-label="Biểu đồ phần trăm pin thực tế và dự kiến dọc chặng">
        <defs>
          <linearGradient id="${gradActId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.26" />
            <stop offset="100%" stop-color="#10b981" stop-opacity="0.04" />
          </linearGradient>
          <pattern id="${hatchPredId}" width="6" height="6" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <rect width="6" height="6" fill="#ecfdf5" fill-opacity="0.35" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#10b981" stroke-width="1.2" stroke-opacity="0.22" />
          </pattern>
        </defs>
        <!-- 0-20% Danger Zone -->
        <rect x="${padL}" y="${y20}" width="${plotW}" height="${(baseY - y20).toFixed(1)}" fill="#fef2f2" opacity="0.82" />
        <!-- Horizontal gridlines -->
        <line x1="${padL}" y1="${y100}" x2="${W - padR}" y2="${y100}" stroke="#f5f5f4" stroke-width="1" />
        <line x1="${padL}" y1="${y50}" x2="${W - padR}" y2="${y50}" stroke="#f5f5f4" stroke-width="1" />
        <line x1="${padL}" y1="${y20}" x2="${W - padR}" y2="${y20}" stroke="#f87171" stroke-width="1.1" stroke-dasharray="4 3" />
        <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="#e7e5e4" stroke-width="1" />
        <!-- Y-axis labels -->
        <text x="${padL - 4}" y="${y100 + 3}" text-anchor="end" font-size="8.5" font-weight="600" fill="#78716c" font-family="Inter,system-ui,sans-serif">100</text>
        <text x="${padL - 4}" y="${y50 + 3}" text-anchor="end" font-size="8.5" font-weight="600" fill="#78716c" font-family="Inter,system-ui,sans-serif">50</text>
        <text x="${padL - 4}" y="${y20 + 3}" text-anchor="end" font-size="8.5" font-weight="700" fill="#dc2626" font-family="Inter,system-ui,sans-serif">20%</text>
        <text x="${padL - 4}" y="${baseY + 2}" text-anchor="end" font-size="8.5" font-weight="600" fill="#a8a29e" font-family="Inter,system-ui,sans-serif">0</text>
        <!-- Actual vs Predicted Areas & Lines -->
        ${actualAreaSvg}
        ${predAreaSvg}
        ${actualLineSvg}
        ${predLineSvg}
        ${currentMarkerSvg}
        ${chargeBadgesSvg}
        ${dotsSvg}
        ${xTicksSvg}
      </svg>
    </div>
    <div class="mt-1.5 text-[10.5px] text-stone-600 text-center tabular-nums">${summaryLine}</div>
  </div>`;
}
