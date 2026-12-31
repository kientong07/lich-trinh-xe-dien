// Leg Metrics, Actual Stats, KPIs, Next Milestone, Itinerary & Range Estimator

function computeLegMetrics(leg) {
  ensureLegCheckpoints(leg);
  const cps = leg.checkpoints || [];
  const totalKm = Number(leg.distance) || 0;
  const totalCps = cps.length;
  const doneCps = cps.filter(c => c.status === 'done').length;

  // Planned baseline start & arrival
  const baseStart = (typeof leg.plannedStartMins === 'number')
    ? leg.plannedStartMins
    : parseHHMM(leg.depart);

  let plannedTotalDrive = 0;
  let plannedTotalStop = 0;
  cps.forEach(c => {
    plannedTotalDrive += Number(c.driveMinsFromPrev) || 0;
    plannedTotalStop += Number(c.stopMins) || 0;
  });
  const plannedEnd = baseStart !== null ? baseStart + plannedTotalDrive + plannedTotalStop : null;

  // Find latest updated checkpoint (active or done)
  let lastIdx = -1;
  for (let i = cps.length - 1; i >= 0; i--) {
    if (cps[i].status === 'active' || cps[i].status === 'done') {
      lastIdx = i;
      break;
    }
  }

  // Compute kmDone & progressPct
  let kmDone = 0;
  let progressPct = 0;
  if (leg.status === 'Hoàn thành') {
    kmDone = totalKm;
    progressPct = 100;
  } else if (lastIdx >= 0) {
    if (totalKm > 0) {
      kmDone = Math.min(totalKm, Number(cps[lastIdx].kmFromStart) || 0);
      progressPct = Math.round((kmDone / totalKm) * 100);
      if (progressPct === 0 && (cps[lastIdx].status === 'active' || cps[lastIdx].status === 'done')) {
        progressPct = Math.max(5, Math.round(((lastIdx + 0.5) / Math.max(1, totalCps)) * 100));
      }
    } else {
      const score = cps.reduce((s, c) => s + (c.status === 'done' ? 1 : (c.status === 'active' ? 0.5 : 0)), 0);
      progressPct = totalCps > 0 ? Math.round((score / totalCps) * 100) : 0;
    }
  }
  const kmRemaining = Math.max(0, totalKm - kmDone);

  // Recalculate downstream ETAs from the latest checkpoint with actualTime (or planned start)
  const cpETAs = new Array(cps.length).fill(null);
  let cursorMins = baseStart;
  let hasDynamicUpdate = false;

  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i];
    const act = parseHHMM(cp.actualTime);
    if (i === 0) {
      if (act !== null) {
        cursorMins = act;
        hasDynamicUpdate = true;
      }
      cpETAs[i] = cursorMins;
      if (cursorMins !== null) {
        cursorMins += Number(cp.stopMins) || 0;
      }
    } else {
      if (cursorMins !== null) {
        cursorMins += Number(cp.driveMinsFromPrev) || 0;
      }
      if (act !== null) {
        // If actual time is logged on this checkpoint:
        // - if 'done', treat actualTime as departure/completion time from this checkpoint
        // - if 'active', treat actualTime as arrival time here, then add remaining stopMins
        cursorMins = act;
        hasDynamicUpdate = true;
        cpETAs[i] = act;
        if (cp.status === 'active') {
          cursorMins += Number(cp.stopMins) || 0;
        }
      } else {
        cpETAs[i] = cursorMins;
        if (cursorMins !== null && cp.status !== 'done') {
          cursorMins += Number(cp.stopMins) || 0;
        } else if (cursorMins !== null && cp.status === 'done') {
          cursorMins += Number(cp.stopMins) || 0;
        }
      }
    }
  }

  // Compute remaining drive + stop minutes from lastIdx onward
  let remDriveMins = 0;
  let remStopMins = 0;
  if (leg.status !== 'Hoàn thành') {
    const startFrom = lastIdx >= 0 ? lastIdx : 0;
    for (let i = startFrom; i < cps.length; i++) {
      if (i === lastIdx) {
        if (cps[i].status === 'active') remStopMins += Number(cps[i].stopMins) || 0;
      } else {
        remDriveMins += Number(cps[i].driveMinsFromPrev) || 0;
        remStopMins += Number(cps[i].stopMins) || 0;
      }
    }
  }

  const finalETA = cps.length > 0 ? cpETAs[cps.length - 1] : plannedEnd;
  const deltaMins = (hasDynamicUpdate && finalETA !== null && plannedEnd !== null)
    ? Math.round(finalETA - plannedEnd)
    : null;

  const getBatArr = cp => {
    if (cp.batteryArrive !== undefined && cp.batteryArrive !== null && cp.batteryArrive !== '') return Number(cp.batteryArrive);
    if (cp.batteryPct !== undefined && cp.batteryPct !== null && cp.batteryPct !== '') return Number(cp.batteryPct);
    return null;
  };
  const getBatDep = cp => {
    if (cp.batteryDepart !== undefined && cp.batteryDepart !== null && cp.batteryDepart !== '') return Number(cp.batteryDepart);
    return null;
  };

  // Base %/km burn rate from selected driveMode
  const modeRange = getDriveModeMeta(state.driveMode).rangeKm;
  let burnRate = 100 / modeRange;
  let isBatCalibrated = false;

  // Self-calibrate burn rate from any logged consecutive segment with departure -> arrival %
  let totalCalKm = 0;
  let totalCalPct = 0;
  for (let i = 0; i < cps.length - 1; i++) {
    const depI = getBatDep(cps[i]) !== null ? getBatDep(cps[i]) : getBatArr(cps[i]);
    if (depI === null) continue;
    // Find next checkpoint with logged arrival battery
    for (let j = i + 1; j < cps.length; j++) {
      const arrJ = getBatArr(cps[j]);
      if (arrJ !== null) {
        const dKm = Math.max(0, (Number(cps[j].kmFromStart) || 0) - (Number(cps[i].kmFromStart) || 0));
        const usedPct = depI - arrJ;
        if (dKm >= 10 && usedPct > 0) {
          const segRate = usedPct / dKm;
          if (segRate >= 0.16 && segRate <= 0.70) {
            totalCalKm += dKm;
            totalCalPct += usedPct;
          }
        }
        break;
      }
      // Stop searching if an intermediate checkpoint has a departure override (charged)
      if (getBatDep(cps[j]) !== null) break;
    }
  }
  if (totalCalKm >= 10 && totalCalPct > 0) {
    burnRate = totalCalPct / totalCalKm;
    isBatCalibrated = true;
  }
  const effectiveRangeKm = Math.round(100 / burnRate);

  // Estimate battery % arriving at each checkpoint
  const cpEstBattery = new Array(cps.length).fill(null);
  if (totalKm > 0 && cps.length > 0) {
    let batCursor = 100;
    const startDep = getBatDep(cps[0]);
    const startArr = getBatArr(cps[0]);
    if (startDep !== null) batCursor = startDep;
    else if (startArr !== null) batCursor = startArr;
    cpEstBattery[0] = startArr !== null ? startArr : Math.round(batCursor);

    for (let i = 1; i < cps.length; i++) {
      const dKm = Math.max(0, (Number(cps[i].kmFromStart) || 0) - (Number(cps[i - 1].kmFromStart) || 0));
      const predictedArr = Math.max(0, Math.min(100, Math.round(batCursor - dKm * burnRate)));
      cpEstBattery[i] = predictedArr;

      const actualArr = getBatArr(cps[i]);
      const actualDep = getBatDep(cps[i]);
      const cpTarget = (cps[i].targetBattery !== undefined && cps[i].targetBattery !== null && cps[i].targetBattery !== '')
        ? Number(cps[i].targetBattery)
        : ((cps[i].type === 'charge' || cps[i].type === 'lunch') ? 100 : null);
      if (actualDep !== null) {
        batCursor = actualDep;
      } else if (actualArr !== null) {
        batCursor = (cpTarget !== null && cps[i].status !== 'done')
          ? Math.max(actualArr, cpTarget)
          : actualArr;
      } else {
        // For future stops with a charging target, project departure at targetBattery %
        if (cpTarget !== null) {
          batCursor = cpTarget;
        } else {
          batCursor = predictedArr;
        }
      }
    }
  }

  // Find next upcoming checkpoint for quick summary banner
  let nextCpIdx = -1;
  for (let i = 0; i < cps.length; i++) {
    if (cps[i].status === 'pending') {
      nextCpIdx = i;
      break;
    }
  }
  let nextBatHint = '';
  if (totalKm > 0 && nextCpIdx > 0 && leg.status !== 'Hoàn thành') {
    const nCp = cps[nextCpIdx];
    const estPct = cpEstBattery[nextCpIdx];
    if (estPct !== null) {
      const modeMeta = getDriveModeMeta(state.driveMode);
      const srcTag = isBatCalibrated
        ? `Hiệu chuẩn thực tế · ~${effectiveRangeKm} km/100%`
        : `${modeMeta.label} · ${effectiveRangeKm} km/100%`;
      nextBatHint = {
        name: nCp.name,
        pct: estPct,
        srcTag,
        isCalibrated: isBatCalibrated
      };
    }
  }

  let activeSummary = '';
  if (lastIdx >= 0 && leg.status !== 'Hoàn thành') {
    const cur = cps[lastIdx];
    const verb = cur.status === 'active' ? 'Đã đến' : (cur.type === 'start' ? 'Đã xuất phát từ' : (cur.type === 'arrive' ? 'Đã đến đích' : 'Đã rời'));
    const timePart = cur.actualTime ? ` (${cur.actualTime})` : '';
    const actPart = cur.activity ? ` · ${cur.activity}` : '';
    const ba = getBatArr(cur);
    const bd = getBatDep(cur);
    let batPart = '';
    if (ba !== null && bd !== null) batPart = ` · Pin ${ba}% → ${bd}%`;
    else if (ba !== null) batPart = ` · Pin đến ${ba}%`;
    else if (bd !== null) batPart = ` · Pin đi ${bd}%`;
    activeSummary = `${verb} ${cur.name}${timePart}${actPart}${batPart}`;
  }

  return {
    totalKm,
    kmDone,
    kmRemaining,
    progressPct,
    doneCps,
    totalCps,
    cpETAs,
    cpEstBattery,
    nextBatHint,
    effectiveRangeKm,
    isBatCalibrated,
    batBasisLabel: isBatCalibrated
      ? `Hiệu chuẩn (${(effectiveRangeKm / 100).toFixed(2).replace('.', ',')} km/% · ~${effectiveRangeKm} km)`
      : `${getDriveModeMeta(state.driveMode).label} (${(effectiveRangeKm / 100).toFixed(1).replace('.', ',')} km/% · ${effectiveRangeKm} km)`,
    finalETA,
    plannedEnd,
    deltaMins,
    hasDynamicUpdate,
    remDriveMins,
    remStopMins,
    activeSummary
  };
}

function syncLegStatusFromCheckpoints(leg) {
  const cps = leg.checkpoints || [];
  if (cps.length === 0) return;
  const allPending = cps.every(c => c.status === 'pending');
  const lastDone = cps[cps.length - 1].status === 'done';
  if (lastDone) leg.status = 'Hoàn thành';
  else if (allPending) leg.status = 'Chưa đi';
  else leg.status = 'Đang đi';
}

function cycleStatus(legId) {
  const leg = state.legs.find(l => l.id === legId);
  if (!leg) return;
  ensureLegCheckpoints(leg);
  const order = ['Chưa đi', 'Đang đi', 'Hoàn thành'];
  const idx = order.indexOf(leg.status);
  leg.status = order[(idx + 1) % order.length];
  if (leg.status === 'Hoàn thành') {
    leg.checkpoints.forEach(c => { c.status = 'done'; });
  } else if (leg.status === 'Chưa đi') {
    leg.checkpoints.forEach(c => { c.status = 'pending'; c.actualTime = ''; c.activity = ''; c.batteryPct = null; c.batteryArrive = null; c.batteryDepart = null; });
  } else if (leg.status === 'Đang đi') {
    state.expandedLegs[leg.id] = true;
    if (leg.checkpoints.length > 0 && leg.checkpoints.every(c => c.status === 'pending')) {
      leg.checkpoints[0].status = 'done';
      if (!leg.checkpoints[0].actualTime) leg.checkpoints[0].actualTime = getCurrentHHMM();
      leg.checkpoints[0].activity = 'Đã xuất phát';
    }
  }
  saveState();
  renderKPIs();
  renderItinerary();
  showToast(`"${leg.route}" → ${leg.status}`);
}

function renderTripMeta() {
  const meta = state.tripMeta || {};
  const hasTripData = Boolean(meta.title || meta.badge || meta.vehicle || meta.travelers || state.legs.length > 0);
  const badgeEl = document.getElementById('trip-meta-badge');
  const titleEl = document.getElementById('trip-meta-title');
  const welcomeEl = document.getElementById('trip-welcome-line');
  const subRowEl = document.getElementById('trip-meta-sub-row');
  const vehEl = document.getElementById('trip-meta-vehicle');
  const vehWrap = document.getElementById('trip-meta-vehicle-wrap');
  const travEl = document.getElementById('trip-meta-travelers');
  const travWrap = document.getElementById('trip-meta-travelers-wrap');

  if (badgeEl) {
    if (!hasTripData) {
      badgeEl.textContent = 'Chào mừng đến với Lịch trình';
      badgeEl.parentElement.classList.remove('hidden');
    } else {
      badgeEl.textContent = meta.badge || '';
      badgeEl.parentElement.classList.toggle('hidden', !meta.badge);
    }
  }
  if (titleEl) {
    const rawTitle = meta.title || 'Lịch trình';
    const formatted = escapeHtml(rawTitle)
      .replace(/⇄/g, '<span class="text-emerald-600">⇄</span>')
      .replace(/→/g, '<span class="text-emerald-600">→</span>');
    titleEl.innerHTML = formatted;
    document.title = meta.title ? `${meta.title} · Lịch trình` : 'Lịch trình';
  }
  if (welcomeEl) {
    welcomeEl.classList.toggle('hidden', hasTripData);
  }
  if (vehEl && vehWrap) {
    vehEl.textContent = meta.vehicle || '';
    vehWrap.classList.toggle('hidden', !meta.vehicle);
  }
  if (travEl && travWrap) {
    travEl.textContent = meta.travelers || '';
    travWrap.classList.toggle('hidden', !meta.travelers);
  }
  if (subRowEl) {
    subRowEl.classList.toggle('hidden', !meta.vehicle && !meta.travelers);
  }
  const fileBadge = document.getElementById('loaded-file-badge');
  const fileNameEl = document.getElementById('loaded-file-name');
  if (fileBadge && fileNameEl) {
    if (state.loadedFileName) {
      fileNameEl.textContent = state.loadedFileName;
      fileBadge.classList.remove('hidden');
    } else {
      fileNameEl.textContent = '';
      fileBadge.classList.add('hidden');
    }
  }
}

function openTripMetaModal() {
  const meta = state.tripMeta || {};
  document.getElementById('input-trip-title').value = meta.title || '';
  document.getElementById('input-trip-badge').value = meta.badge || '';
  document.getElementById('input-trip-vehicle').value = meta.vehicle || '';
  document.getElementById('input-trip-travelers').value = meta.travelers || '';
  document.getElementById('trip-meta-modal').classList.remove('hidden');
  setTimeout(() => document.getElementById('input-trip-title').focus(), 40);
}

function closeTripMetaModal() {
  document.getElementById('trip-meta-modal').classList.add('hidden');
}

function renderKPIs() {
  const totalLegs = state.legs.length;
  const doneLegs = state.legs.filter(l => l.status === 'Hoàn thành').length;
  const pct = totalLegs > 0 ? Math.round((doneLegs / totalLegs) * 100) : 0;

  const totalKm = state.legs.reduce((s, l) => s + (Number(l.distance) || 0), 0);
  const doneKm = state.legs.reduce((s, l) => s + computeLegMetrics(l).kmDone, 0);

  const plannedCost = state.legs.reduce((s, l) => s + (Number(l.cost) || 0), 0);
  const actualCost = (state.expenses || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const expCount = (state.expenses || []).length;

  const totalCheck = state.checklist.length;
  const doneCheck = state.checklist.filter(c => c.done).length;
  const checkPct = totalCheck > 0 ? Math.round((doneCheck / totalCheck) * 100) : 0;

  document.getElementById('kpi-progress-text').textContent = `${doneLegs} / ${totalLegs} chặng`;
  document.getElementById('kpi-progress-bar').style.width = `${pct}%`;
  animateCounterText('kpi-distance-total', totalKm, v => `${formatNumber(v)} km`);
  const vetcSum = computeTripVetcSummary();
  document.getElementById('kpi-distance-done').textContent = vetcSum.total > 0
    ? `Đã đi: ${formatNumber(doneKm)} km · VETC ${vetcSum.officialLegs === vetcSum.activeLegs ? '' : '~'}${formatVetcCompact(vetcSum.total)}`
    : `Đã đi: ${formatNumber(doneKm)} km`;
  animateCounterText('kpi-cost-total', actualCost, v => `${formatNumber(v)} đ`);
  const kpiCostSub = document.getElementById('kpi-cost-sub');
  if (kpiCostSub) kpiCostSub.textContent = `${expCount} khoản • Dự kiến: ${formatNumber(plannedCost)} đ`;
  document.getElementById('kpi-checklist-text').textContent = `${doneCheck} / ${totalCheck} mục`;
  document.getElementById('kpi-checklist-sub').textContent = `Hoàn thành ${checkPct}%`;
}

function diffHHMM(startStr, endStr) {
  const a = parseHHMM(startStr);
  const b = parseHHMM(endStr);
  if (a === null || b === null) return null;
  let d = b - a;
  if (d < -720) d += 1440; // handle crossing midnight
  return d >= 0 ? d : null;
}

function computeLegActualStats(leg) {
  const m = computeLegMetrics(leg);
  const cps = Array.isArray(leg.checkpoints) ? leg.checkpoints : [];
  const getArrBat = c => (c.batteryArrive !== undefined && c.batteryArrive !== null && c.batteryArrive !== '')
    ? Number(c.batteryArrive)
    : ((c.batteryPct !== undefined && c.batteryPct !== null && c.batteryPct !== '') ? Number(c.batteryPct) : null);
  const getDepBat = c => (c.batteryDepart !== undefined && c.batteryDepart !== null && c.batteryDepart !== '')
    ? Number(c.batteryDepart)
    : null;

  let driveMins = 0;
  let stopMins = 0;
  let batUsedPct = 0;
  let batKmDone = 0;
  let hasActualDrive = false;
  let hasActualStop = false;
  let hasActualBat = false;

  // Actual stop durations at intermediate checkpoints
  for (let i = 1; i < cps.length - 1; i++) {
    const cp = cps[i];
    if (cp.actualArriveTime && cp.actualDepartTime) {
      const d = diffHHMM(cp.actualArriveTime, cp.actualDepartTime);
      if (d !== null) {
        stopMins += d;
        hasActualStop = true;
      }
    }
  }

  // Actual driving durations & battery % consumed between consecutive checkpoints
  for (let i = 1; i < cps.length; i++) {
    const prev = cps[i - 1];
    const cur = cps[i];
    if (cur.status !== 'active' && cur.status !== 'done') continue;

    const prevDep = prev.actualDepartTime || (prev.type === 'start' ? prev.actualTime : (prev.status === 'done' ? prev.actualTime : ''));
    const curArr = cur.actualArriveTime || (cur.type === 'arrive' ? cur.actualTime : (cur.status === 'active' ? cur.actualTime : ''));

    if (prevDep && curArr) {
      const d = diffHHMM(prevDep, curArr);
      if (d !== null) {
        driveMins += d;
        hasActualDrive = true;
      }
    } else if (prevDep && cur.actualDepartTime && !cur.actualArriveTime) {
      const d = diffHHMM(prevDep, cur.actualDepartTime);
      if (d !== null) {
        const estStop = (i < cps.length - 1) ? (Number(cur.stopMins) || 0) : 0;
        driveMins += Math.max(0, d - estStop);
        hasActualDrive = true;
      }
    }

  }

  // Compute actual battery % consumed & matching km across logged checkpoints (handles skipped intermediate rest stops)
  let lastBatVal = null;
  let lastBatKm = null;
  if (cps.length > 0 && (cps[0].status === 'active' || cps[0].status === 'done')) {
    const b0 = getDepBat(cps[0]) !== null ? getDepBat(cps[0]) : getArrBat(cps[0]);
    if (b0 !== null) {
      lastBatVal = b0;
      lastBatKm = Number(cps[0].kmFromStart) || 0;
    }
  }
  for (let i = 1; i < cps.length; i++) {
    const cur = cps[i];
    if (cur.status !== 'active' && cur.status !== 'done') break;
    const curKm = Number(cur.kmFromStart) || 0;
    const bArr = getArrBat(cur);
    const bDep = getDepBat(cur);
    if (bArr !== null && lastBatVal !== null && lastBatVal > bArr) {
      const dKm = Math.max(0, curKm - lastBatKm);
      if (dKm > 0) {
        batUsedPct += (lastBatVal - bArr);
        batKmDone += dKm;
        hasActualBat = true;
      }
    }
    if (bDep !== null) {
      lastBatVal = bDep;
      lastBatKm = curKm;
    } else if (bArr !== null) {
      lastBatVal = bArr;
      lastBatKm = curKm;
    }
  }

  const totalMins = driveMins + stopMins;
  const avgSpeed = (hasActualDrive && driveMins > 0 && m.kmDone > 0)
    ? Math.round(m.kmDone / (driveMins / 60))
    : null;
  const kmPerPct = (hasActualBat && batUsedPct > 0 && batKmDone > 0)
    ? (batKmDone / batUsedPct)
    : null;

  return {
    kmDone: m.kmDone,
    totalKm: m.totalKm,
    driveMins,
    stopMins,
    totalMins,
    batUsedPct: Math.round(batUsedPct),
    batKmDone: Math.round(batKmDone),
    kmPerPct,
    hasActualDrive,
    hasActualStop,
    hasActualBat,
    avgSpeed
  };
}

function renderLegStatsTable() {
  const kmEl = document.getElementById('sum-actual-km');
  const drvEl = document.getElementById('sum-actual-drive');
  const stpEl = document.getElementById('sum-actual-stop');
  const batEl = document.getElementById('sum-actual-bat');
  if (!kmEl) return;

  const filtered = (state.activePhase === 'all'
    ? state.legs
    : state.legs.filter(l => l.phase === state.activePhase))
    .filter(l => (Number(l.distance) || 0) > 0);

  const effEl = document.getElementById('sum-actual-eff');
  let sumKmDone = 0, sumTotalKm = 0, sumDrive = 0, sumStop = 0, sumBat = 0, sumBatKm = 0;
  let anyDrive = false, anyStop = false, anyBat = false;

  filtered.forEach(leg => {
    const st = computeLegActualStats(leg);
    sumKmDone += st.kmDone;
    sumTotalKm += st.totalKm;
    if (st.hasActualDrive) { sumDrive += st.driveMins; anyDrive = true; }
    if (st.hasActualStop) { sumStop += st.stopMins; anyStop = true; }
    if (st.hasActualBat) {
      sumBat += st.batUsedPct;
      sumBatKm += st.batKmDone;
      anyBat = true;
    }
  });

  const sumSpeed = (anyDrive && sumDrive > 0 && sumKmDone > 0) ? Math.round(sumKmDone / (sumDrive / 60)) : null;
  const tripKmPerPct = (anyBat && sumBat > 0 && sumBatKm > 0) ? (sumBatKm / sumBat) : null;
  const estModeKmPerPct = (getDriveModeMeta(state.driveMode).rangeKm / 100).toFixed(2).replace('.', ',');
  kmEl.textContent = `${formatNumber(sumKmDone)} / ${formatNumber(sumTotalKm)} km`;
  drvEl.textContent = anyDrive ? `${formatDuration(sumDrive)}${sumSpeed ? ` (${sumSpeed} km/h)` : ''}` : '—';
  stpEl.textContent = anyStop ? formatDuration(sumStop) : '—';
  batEl.textContent = anyBat ? `${sumBat}%` : '—';
  if (effEl) {
    effEl.textContent = tripKmPerPct !== null
      ? `Thực tế: ${tripKmPerPct.toFixed(2).replace('.', ',')} km/% pin`
      : `Dự kiến: ~${estModeKmPerPct} km/% pin`;
  }
}

let nextMilestoneInlineMode = null;

function getNextMilestoneTarget() {
  if (!Array.isArray(state.legs) || state.legs.length === 0) return null;
  const leg = state.legs.find(l => l.status === 'Đang đi')
    || state.legs.find(l => l.status !== 'Hoàn thành');
  if (!leg) return null;
  ensureLegCheckpoints(leg);
  const cps = leg.checkpoints || [];
  if (cps.length === 0) return null;
  const idx = cps.findIndex(c => c.status === 'active' || c.status === 'pending');
  if (idx === -1) return null;
  return { leg, cp: cps[idx], idx, nextCp: cps[idx + 1] || null };
}

function computePreviewNextArrivalPct(leg, curIdx, departPct) {
  const cps = leg.checkpoints || [];
  const nextCp = cps[curIdx + 1];
  if (!nextCp || departPct === null || isNaN(departPct)) return null;
  const m = computeLegMetrics(leg);
  const effRange = m.effectiveRangeKm || 300;
  const curKm = Number(cps[curIdx].kmFromStart) || 0;
  const nextKm = Number(nextCp.kmFromStart) || curKm;
  const segKm = Math.max(0, nextKm - curKm);
  const usedPct = (segKm / effRange) * 100;
  return Math.max(0, Math.min(100, Math.round(departPct - usedPct)));
}

function renderNextMilestone() {
  const host = document.getElementById('next-milestone-container');
  if (!host) return;
  const target = getNextMilestoneTarget();
  if (!target) {
    host.innerHTML = '';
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
  let actionLabel = 'Đã đến';
  let statusBadge = 'Mốc tiếp theo';
  let badgeCls = 'bg-white text-emerald-800 border-emerald-200';
  let dotCls = 'bg-emerald-600';
  let borderAccent = 'border-l-emerald-600';
  let headerBg = 'bg-[#edf7ef] border-[#d5ebd9]';

  if (isStart && cp.status === 'pending') {
    actionType = 'depart';
    actionLabel = 'Đã xuất phát';
    statusBadge = 'Chuẩn bị xuất phát';
    badgeCls = 'bg-white text-sky-800 border-sky-200';
    dotCls = 'bg-sky-600';
  } else if (isStopped) {
    actionType = 'depart';
    actionLabel = 'Xuất phát tiếp';
    statusBadge = 'Đang dừng tại mốc';
    badgeCls = 'bg-white text-amber-800 border-amber-200';
    dotCls = 'bg-amber-500';
    borderAccent = 'border-l-amber-500';
    headerBg = 'bg-[#fef6e7] border-[#f4dfb6]';
  } else if (isArrive) {
    actionType = 'arrive';
    actionLabel = 'Đã đến đích';
    statusBadge = 'Đích đến chặng này';
    badgeCls = 'bg-white text-emerald-800 border-emerald-200';
    dotCls = 'bg-emerald-600';
  }

  const mapHref = cp.mapUrl || (cp.lat && cp.lng ? `https://www.google.com/maps?q=${cp.lat},${cp.lng}` : (leg.mapUrl || ''));
  const defaultBat = actionType === 'depart'
    ? (cp.batteryDepart ?? cp.targetBattery ?? (isStart ? state.batteryPct : (estBat ?? 80)))
    : (cp.batteryArrive ?? estBat ?? state.batteryPct);

  const inlineOpen = nextMilestoneInlineMode === `${leg.id}:${cp.id}:${actionType}`;
  const previewNextPct = (inlineOpen && actionType === 'depart' && nextCp)
    ? computePreviewNextArrivalPct(leg, idx, Number(defaultBat))
    : null;

  host.innerHTML = `
    <div class="bento-card border border-stone-200/90 border-l-4 ${borderAccent} overflow-hidden">
      <div class="px-3.5 sm:px-4 py-2 ${headerBg} border-b flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2 min-w-0">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badgeCls} shrink-0">
            <span class="w-1.5 h-1.5 rounded-full ${dotCls} nm-pulse-dot"></span>
            <span>${statusBadge}</span>
          </span>
          <span class="text-xs font-medium text-stone-600 truncate">${escapeHtml(leg.route)}${leg.date ? ' · ' + escapeHtml(leg.date) : ''}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${mapHref ? `<a href="${escapeHtml(mapHref)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white hover:bg-stone-50 border border-stone-200/80 text-stone-700 text-[11px] font-semibold transition">
            <i data-lucide="map-pin" class="w-3.5 h-3.5 text-emerald-600"></i>
            <span>Maps</span>
          </a>` : ''}
          <button type="button" data-action="nm-edit-cp" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(cp.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white hover:bg-stone-50 border border-stone-200/80 text-stone-600 text-[11px] font-medium transition cursor-pointer">
            <i data-lucide="pencil" class="w-3 h-3"></i>
            <span>Sửa</span>
          </button>
        </div>
      </div>

      <div class="p-3.5 sm:p-4 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1 min-w-0">
            <h3 class="text-base sm:text-lg font-extrabold tracking-tight text-stone-900 leading-snug">${escapeHtml(cp.name)}</h3>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
              <span class="inline-flex items-center gap-1 tabular-nums"><i data-lucide="milestone" class="w-3.5 h-3.5 text-emerald-600"></i>Km ${formatNumber(cp.kmFromStart || 0)}</span>
              ${etaMins !== null && etaMins !== undefined ? `<span class="inline-flex items-center gap-1 tabular-nums"><i data-lucide="clock" class="w-3.5 h-3.5 text-amber-600"></i>Dự kiến ${formatHHMM(etaMins)}</span>` : ''}
              ${estBat !== null && estBat !== undefined ? `<span class="inline-flex items-center gap-1 tabular-nums font-semibold ${estBat <= 20 ? 'text-rose-600' : 'text-emerald-700'}"><i data-lucide="battery-charging" class="w-3.5 h-3.5"></i>Pin dự kiến ~${estBat}%</span>` : ''}
              ${cp.targetBattery ? `<span class="inline-flex items-center gap-1 tabular-nums text-sky-700 font-medium">Mục tiêu sạc ${cp.targetBattery}%</span>` : ''}
            </div>
          </div>
          <button type="button" data-action="nm-toggle-inline" data-key="${escapeHtml(leg.id + ':' + cp.id + ':' + actionType)}" class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.98] text-white text-xs sm:text-sm font-bold shadow-sm transition cursor-pointer whitespace-nowrap shrink-0">
            <i data-lucide="${actionType === 'depart' ? 'navigation' : 'check-circle-2'}" class="w-4 h-4"></i>
            <span>${actionLabel}</span>
          </button>
        </div>

        ${inlineOpen ? `
          <div class="nm-panel-enter rounded-2xl bg-[#f5faf6] border border-emerald-200/80 p-3.5 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-end gap-2.5">
              <div class="flex-1 min-w-0">
                <label for="nm-bat-input" class="block text-[11px] font-semibold text-emerald-900 mb-1">
                  ${actionType === 'depart' ? '% Pin lúc xuất phát (tự tính lại các mốc sau)' : '% Pin lúc đến (tùy chọn, dùng hiệu chuẩn km/%)'}
                </label>
                <div class="relative">
                  <input id="nm-bat-input" type="number" inputmode="numeric" min="0" max="100" step="1" value="${defaultBat !== null && defaultBat !== undefined ? defaultBat : ''}" placeholder="VD: ${actionType === 'depart' ? '90' : '35'}" class="w-full px-3 py-2 pr-8 rounded-xl bg-white border border-emerald-200 text-stone-900 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500" />
                  <span class="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">%</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-action="nm-cancel-inline" class="px-3 py-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-stone-600 text-xs font-semibold cursor-pointer">Hủy</button>
                <button type="button" data-action="nm-confirm-inline" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(cp.id)}" data-mode="${actionType}" class="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.98] text-white text-xs font-bold cursor-pointer">Xác nhận</button>
              </div>
            </div>
            ${actionType === 'depart' ? `
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[10px] font-medium text-stone-500">Chọn nhanh:</span>
                  ${[80, 85, 90, 95, 100].map(v => `<button type="button" data-action="nm-bat-chip" data-val="${v}" class="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-700 hover:text-white border border-emerald-200 text-emerald-900 text-[11px] font-bold tabular-nums cursor-pointer transition">${v}%</button>`).join('')}
                </div>
                ${nextCp ? `<div id="nm-next-bat-preview" data-leg-id="${escapeHtml(leg.id)}" data-cur-idx="${idx}" class="text-[11px] font-semibold text-emerald-800 tabular-nums">
                  ${previewNextPct !== null ? `→ Tới ${escapeHtml(nextCp.name)} còn ~${previewNextPct}% pin` : ''}
                </div>` : ''}
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>
    </div>
  `;
  refreshIcons(host);
}

function renderItinerary() {
  renderNextMilestone();
  renderLegStatsTable();
  const controlsBar = document.getElementById('itinerary-controls-bar');
  const summaryStrip = document.getElementById('trip-actual-summary');
  const phaseBar = document.getElementById('phase-filter-bar');
  const container = document.getElementById('itinerary-list');

  if (controlsBar) controlsBar.classList.toggle('hidden', state.legs.length === 0);
  if (summaryStrip) summaryStrip.classList.toggle('hidden', state.legs.length === 0);

  if (state.legs.length === 0) {
    container.innerHTML = `
      <div class="bento-card border border-stone-200/80 p-8 sm:p-10 text-center space-y-4">
        <div class="w-14 h-14 mx-auto rounded-3xl bg-[#ddf0e0] text-emerald-700 flex items-center justify-center">
          <i data-lucide="sparkles" class="w-7 h-7"></i>
        </div>
        <div class="space-y-1.5 max-w-md mx-auto">
          <h3 class="text-lg font-extrabold text-stone-900">Chào mừng đến với Lịch trình</h3>
          <p class="text-xs sm:text-sm text-stone-500 leading-relaxed">Ứng dụng đang sẵn sàng. Hãy nạp file JSON lịch trình bạn đã lưu để hiển thị toàn bộ hành trình, trạm sạc và checklist — hoặc tạo chặng mới ngay.</p>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button type="button" data-action="empty-import-json" class="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer transition">
            <i data-lucide="upload" class="w-4 h-4"></i>
            <span>Nạp file JSON lịch trình</span>
          </button>
          <button type="button" data-action="empty-add-leg" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm cursor-pointer transition">
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>Tạo chặng mới</span>
          </button>
        </div>
      </div>`;
    refreshIcons(container);
    return;
  }

  // Dynamically render phase filter buttons from loaded legs
  if (phaseBar) {
    const phases = [];
    state.legs.forEach(l => {
      const p = (l.phase || '').trim();
      if (p && !phases.includes(p)) phases.push(p);
    });
    if (state.activePhase !== 'all' && !phases.includes(state.activePhase)) {
      state.activePhase = 'all';
    }
    const allItems = [{ key: 'all', label: `Tất cả (${state.legs.length})` }, ...phases.map(p => ({ key: p, label: p }))];
    phaseBar.innerHTML = allItems.map(item => {
      const active = item.key === state.activePhase;
      const cls = active
        ? 'phase-btn px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-xs whitespace-nowrap cursor-pointer'
        : 'phase-btn px-3.5 py-1.5 rounded-full text-xs font-medium bg-white text-stone-600 border border-stone-200 hover:bg-stone-100 whitespace-nowrap cursor-pointer';
      return `<button data-phase="${escapeHtml(item.key)}" type="button" class="${cls}">${escapeHtml(item.label)}</button>`;
    }).join('');
  }

  const filtered = state.activePhase === 'all'
    ? state.legs
    : state.legs.filter(l => l.phase === state.activePhase);
  if (filtered.length === 0) {
    container.innerHTML = `<div class="bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">Chưa có chặng nào trong mục này.</div>`;
    return;
  }

  container.innerHTML = filtered.map(leg => {
    const m = computeLegMetrics(leg);
    const isDone = leg.status === 'Hoàn thành';
    const isActive = leg.status === 'Đang đi';
    const isExpanded = Boolean(state.expandedLegs[leg.id]);
    const kmText = Number(leg.distance) > 0 ? `${formatNumber(leg.distance)} km` : 'Nghỉ / tại chỗ';
    const timeText = (leg.depart && leg.depart !== '—')
      ? `${escapeHtml(leg.depart)} → ${escapeHtml(leg.arrive || '—')}`
      : 'Không di chuyển đường dài';
    const hotelDisplay = leg.hotel
      ? `<span class="font-medium text-stone-800">${escapeHtml(leg.hotel)}</span>`
      : `<span class="italic text-stone-400">Chưa chọn khách sạn</span>`;
    const costDisplay = Number(leg.cost) > 0
      ? `<span class="font-semibold text-stone-900 tabular-nums">${formatNumber(leg.cost)} đ</span>`
      : `<span class="text-stone-400">—</span>`;
    const mapBtn = leg.mapUrl
      ? `<a href="${escapeHtml(leg.mapUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"><i data-lucide="map-pin" class="w-3.5 h-3.5"></i>Google Maps</a>`
      : '';

    // Dynamic ETA badge
    let etaBadge = '';
    if (m.finalETA !== null && Number(leg.distance) > 0) {
      let deltaHtml = '';
      if (m.deltaMins !== null) {
        if (m.deltaMins > 5) {
          deltaHtml = `<span class="text-red-700 font-semibold">· Trễ ${formatDuration(m.deltaMins)}</span>`;
        } else if (m.deltaMins < -5) {
          deltaHtml = `<span class="text-emerald-700 font-semibold">· Sớm ${formatDuration(-m.deltaMins)}</span>`;
        } else {
          deltaHtml = `<span class="text-emerald-700 font-semibold">· Đúng giờ</span>`;
        }
      }
      const etaLabel = m.hasDynamicUpdate ? 'Dự kiến đến (tính lại)' : 'Dự kiến đến';
      const etaBg = m.hasDynamicUpdate ? 'bg-[#e4eef9] border-[#c8dcf3] text-sky-950' : 'bg-white border-stone-200 text-stone-700';
      etaBadge = `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] border tabular-nums ${etaBg}"><i data-lucide="timer" class="w-3 h-3"></i>${etaLabel}: <strong>${formatHHMM(m.finalETA)}</strong> ${deltaHtml}</span>`;
    }

    const barColor = isDone ? 'bg-emerald-500' : (isActive ? 'bg-gradient-to-r from-emerald-500 to-teal-500' : 'bg-stone-300');
    const remainText = Number(leg.distance) > 0
      ? (isDone
          ? `Hoàn thành ${formatNumber(m.totalKm)} km`
          : `Còn ${formatNumber(m.kmRemaining)} km · lái ~${formatDuration(m.remDriveMins)}${m.remStopMins > 0 ? ` + dừng ${formatDuration(m.remStopMins)}` : ''}`)
      : `${m.doneCps}/${m.totalCps} mốc hoạt động`;

    // Interactive checkpoints list (Vertical dot timeline + Bento mini-cards + 2-tone battery bar)
    const cps = leg.checkpoints || [];
    const cpRowsHtml = cps.map((cp, idx) => {
      const isCpDone = cp.status === 'done';
      const isCpActive = cp.status === 'active';
      const isLast = idx === cps.length - 1;
      const nextCp = !isLast ? cps[idx + 1] : null;
      const isEnRouteNext = isCpDone && nextCp && nextCp.status !== 'done';

      // Timeline dot & connector
      const dotInnerCls = isCpDone
        ? 'w-3 h-3 rounded-full bg-emerald-600 ring-4 ring-[#ddf0e0]'
        : (isCpActive
            ? 'w-3.5 h-3.5 rounded-full bg-amber-500 cp-step-active-dot shadow-xs'
            : 'w-3 h-3 rounded-full bg-white border-2 border-stone-300');
      const lineCls = isCpDone
        ? 'w-[2px] bg-emerald-500'
        : 'border-l-2 border-dashed border-stone-300';

      // Card surface harmonized with warm porcelain Bento palette
      const cardCls = isCpActive
        ? 'bg-[#fefaf2] border-amber-400 ring-2 ring-[#fde6c4]/70 shadow-xs'
        : (isCpDone
            ? 'bg-[#f4faf5]/90 border-[#cbe7d0]'
            : 'bg-white border-stone-200/80 hover:border-stone-300');

      // Time display
      const etaVal = m.cpETAs[idx];
      const timeText = cp.actualTime
        ? escapeHtml(cp.actualTime)
        : (etaVal !== null ? formatHHMM(etaVal) : '');
      const timeCls = cp.actualTime
        ? 'text-emerald-700 font-bold'
        : (isCpActive ? 'text-amber-800 font-bold' : 'text-stone-500 font-semibold');

      // Compact metadata line (with segment distance from previous checkpoint)
      const metaParts = [];
      if (Number(leg.distance) > 0) {
        if (idx === 0) {
          metaParts.push(`Km ${formatNumber(cp.kmFromStart)}`);
        } else {
          const prevKm = Number(cps[idx - 1].kmFromStart) || 0;
          const segKm = Math.max(0, (Number(cp.kmFromStart) || 0) - prevKm);
          metaParts.push(`<span class="font-semibold text-emerald-700">+${formatNumber(segKm)} km</span>`);
          metaParts.push(`Tổng ${formatNumber(cp.kmFromStart)} km`);
        }
      }
      if (Number(cp.stopMins) > 0) metaParts.push(`Dừng ${formatDuration(cp.stopMins)}`);
      if (isCpDone) metaParts.push('<span class="font-semibold text-emerald-700">Đã qua</span>');

      // Battery bar calculations
      const cpBa = (cp.batteryArrive !== undefined && cp.batteryArrive !== null && cp.batteryArrive !== '') ? Number(cp.batteryArrive) : ((cp.batteryPct !== undefined && cp.batteryPct !== null && cp.batteryPct !== '') ? Number(cp.batteryPct) : null);
      const cpBd = (cp.batteryDepart !== undefined && cp.batteryDepart !== null && cp.batteryDepart !== '') ? Number(cp.batteryDepart) : null;
      const cpTargetBat = (cp.targetBattery !== undefined && cp.targetBattery !== null && cp.targetBattery !== '') ? Number(cp.targetBattery) : null;

      let batBarHtml = '';
      if (Number(leg.distance) > 0) {
        const arrPct = cpBa !== null ? cpBa : (m.cpEstBattery[idx] !== null ? m.cpEstBattery[idx] : null);
        const depPct = cpBd !== null ? cpBd : (cpTargetBat !== null ? cpTargetBat : null);
        if (arrPct !== null) {
          const clampedArr = Math.max(0, Math.min(100, arrPct));
          const clampedDep = depPct !== null ? Math.max(0, Math.min(100, depPct)) : null;
          const arrColor = clampedArr < 20 ? 'bg-rose-500' : (clampedArr < 35 ? 'bg-amber-500' : 'bg-emerald-600');
          const isChargingStop = clampedDep !== null && clampedDep > clampedArr;
          const isActualArr = cpBa !== null;
          const isActualDep = cpBd !== null;

          let labelHtml = '';
          if (isChargingStop) {
            const arrTxt = isActualArr ? `${clampedArr}%` : `~${clampedArr}%`;
            const depTxt = isActualDep ? `${clampedDep}%` : `Sạc ${clampedDep}%`;
            if (!isActualDep && cpTargetBat !== null) {
              labelHtml = `<button type="button" data-action="edit-cp-target" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(cp.id)}" title="Bấm để chỉnh target % pin" class="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-700 hover:text-sky-800 cursor-pointer tabular-nums"><i data-lucide="battery-charging" class="w-3 h-3 ${clampedArr < 20 ? 'text-rose-600' : (clampedArr < 35 ? 'text-amber-600' : 'text-emerald-600')}"></i><span>${isActualArr ? '' : 'Dự kiến '}${arrTxt}</span><span class="text-stone-400">→</span><span class="px-1.5 py-0.2 rounded-md bg-[#e4eef9] text-sky-900 border border-[#c4dbf3] text-[10px]">${depTxt}</span></button>`;
            } else {
              labelHtml = `<span class="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 tabular-nums"><i data-lucide="zap" class="w-3 h-3 text-emerald-600"></i>${arrTxt} → ${depTxt}</span>`;
            }
          } else {
            const prefix = idx === 0 ? 'Pin xuất phát: ' : (isActualArr ? 'Pin thực tế: ' : 'Dự kiến: ~');
            const valTxt = idx === 0 && !isActualArr ? `${clampedArr}%` : `${clampedArr}%`;
            labelHtml = `<span class="inline-flex items-center gap-1 text-[11px] font-medium ${clampedArr < 20 ? 'text-rose-700 font-semibold' : (clampedArr < 35 ? 'text-amber-800 font-semibold' : 'text-stone-600')} tabular-nums"><i data-lucide="battery-medium" class="w-3 h-3 ${clampedArr < 20 ? 'text-rose-500' : (clampedArr < 35 ? 'text-amber-500' : 'text-emerald-600')}"></i>${prefix}<strong class="text-stone-800">${valTxt}</strong></span>`;
          }

          // Segment consumption & km/% pin from previous checkpoint
          let segEffHtml = '';
          if (idx > 0) {
            const segKmNow = Math.max(0, (Number(cp.kmFromStart) || 0) - (Number(cps[idx - 1].kmFromStart) || 0));
            if (cpBa !== null) {
              let prevBat = null;
              let prevBatKm = null;
              for (let j = idx - 1; j >= 0; j--) {
                const p = cps[j];
                const pbDep = (p.batteryDepart !== undefined && p.batteryDepart !== null && p.batteryDepart !== '') ? Number(p.batteryDepart) : null;
                const pbArr = (p.batteryArrive !== undefined && p.batteryArrive !== null && p.batteryArrive !== '') ? Number(p.batteryArrive) : ((p.batteryPct !== undefined && p.batteryPct !== null && p.batteryPct !== '') ? Number(p.batteryPct) : null);
                const pVal = pbDep !== null ? pbDep : pbArr;
                if (pVal !== null) {
                  prevBat = pVal;
                  prevBatKm = Number(p.kmFromStart) || 0;
                  break;
                }
              }
              const dBatKm = prevBatKm !== null ? Math.max(0, (Number(cp.kmFromStart) || 0) - prevBatKm) : 0;
              if (prevBat !== null && prevBat > cpBa && dBatKm > 0) {
                const usedPct = Math.round(prevBat - cpBa);
                const segRate = dBatKm / (prevBat - cpBa);
                const rateCls = segRate >= 3.3
                  ? 'bg-[#edf7ef] text-emerald-800 border-[#cbe7d0]'
                  : (segRate >= 2.7 ? 'bg-[#fef4e4] text-amber-900 border-[#f5dfc0]' : 'bg-[#fdefef] text-rose-800 border-[#f7d8d8]');
                segEffHtml = `<span title="Tiêu hao thực tế đoạn vừa chạy (${formatNumber(dBatKm)} km / ${usedPct}%)" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold tabular-nums ${rateCls}">-${usedPct}% · ${segRate.toFixed(2).replace('.', ',')} km/%</span>`;
              }
            } else if (segKmNow > 0 && m.effectiveRangeKm > 0) {
              const estUsed = Math.round(segKmNow * (100 / m.effectiveRangeKm));
              const estRate = (m.effectiveRangeKm / 100).toFixed(1).replace('.', ',');
              segEffHtml = `<span title="Dự kiến tiêu hao từ mốc trước (${formatNumber(segKmNow)} km)" class="text-[10px] font-medium text-stone-500 tabular-nums">-${estUsed}% · ~${estRate} km/%</span>`;
            }
          }

          batBarHtml = `
            <div class="mt-1.5 space-y-1">
              <div class="h-1.5 w-full rounded-full bg-stone-200/80 overflow-hidden relative">
                ${isChargingStop ? `<div class="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-emerald-400 to-sky-400/90 transition-all duration-300" style="width:${clampedDep}%"></div>` : ''}
                <div class="absolute inset-y-0 left-0 rounded-full ${arrColor} transition-all duration-300" style="width:${clampedArr}%"></div>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                ${labelHtml}
                ${segEffHtml}
              </div>
            </div>
          `;
        }
      }

      const mapBtnCls = (isCpActive || isCpDone)
        ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
        : 'bg-[#edf7ef] text-emerald-700 border border-[#cbe7d0] hover:bg-[#ddf0e0]';

      return `
        <div class="relative flex items-stretch gap-2.5">
          <!-- Vertical dot timeline column -->
          <div class="relative flex flex-col items-center w-5 shrink-0">
            <button type="button" data-action="quick-toggle-cp" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(cp.id)}" title="Bấm nhanh để đổi trạng thái mốc" class="relative z-10 mt-2.5 w-6 h-6 flex items-center justify-center rounded-full cursor-pointer transition active:scale-90">
              <span class="block transition-all ${dotInnerCls}"></span>
            </button>
            ${!isLast ? (isEnRouteNext
              ? `<div class="relative flex-1 my-0.5 w-3 flex justify-center overflow-hidden" aria-hidden="true">
                  <div class="w-[2px] h-full rounded-full bg-emerald-200/90"></div>
                  <span class="cp-rain-lane"><i class="cp-rain-drop"></i></span>
                  <span class="cp-rain-lane d2"><i class="cp-rain-drop"></i></span>
                  <span class="cp-rain-lane d3"><i class="cp-rain-drop"></i></span>
                </div>`
              : `<div class="flex-1 my-1 ${lineCls}"></div>`) : ''}
          </div>

          <!-- Swipeable Bento mini-card (swipe right to quick-toggle, tap to open Update modal) -->
          <div class="cp-swipe-wrap flex-1 min-w-0 mb-2">
            <div class="cp-swipe-bg ${isCpDone ? 'bg-stone-500 text-white' : 'bg-emerald-600 text-white'}">
              <i data-lucide="${isCpDone ? 'rotate-ccw' : 'check-circle-2'}" class="w-4 h-4 shrink-0"></i>
              <span>${isCpDone ? 'Đặt lại chưa đi' : (cp.type === 'start' || cp.type === 'arrive' ? 'Đánh dấu Đã qua' : (isCpActive ? 'Hoàn thành mốc' : 'Đang dừng / Đã qua'))}</span>
            </div>
            <div data-action="edit-cp" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(cp.id)}" role="button" tabindex="0" class="cp-swipe-card rounded-2xl border px-2.5 py-2 cursor-pointer active:scale-[0.99] ${cardCls}">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[12.5px] font-bold leading-snug break-words ${isCpDone ? 'text-stone-600' : 'text-stone-900'}">${escapeHtml(cp.name)}</span>
                  ${isCpActive ? '<span class="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#fde6c4] text-amber-950 border border-[#f5d29d]">Đang dừng</span>' : ''}
                </div>
                ${metaParts.length ? `<div class="mt-0.5 text-[11px] text-stone-500 tabular-nums">${metaParts.join(' · ')}</div>` : ''}
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                ${timeText ? `<span class="text-[11.5px] tabular-nums ${timeCls}">${timeText}</span>` : ''}
                ${cp.mapUrl ? `<a href="${escapeHtml(cp.mapUrl)}" target="_blank" rel="noopener noreferrer" class="w-7 h-7 rounded-xl inline-flex items-center justify-center transition active:scale-95 ${mapBtnCls}" title="Mở Google Maps"><i data-lucide="map" class="w-3.5 h-3.5"></i></a>` : ''}
              </div>
            </div>
            ${batBarHtml}
            ${cp.activity ? `<div class="mt-1.5 text-[11px] text-amber-900 bg-[#fef4e4] border border-[#f5dfc0] rounded-xl px-2 py-0.5 inline-block">${escapeHtml(cp.activity)}</div>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <article class="card-hover bento-card border ${isDone ? 'border-[#c4e4c9] bg-[#f4faf5]' : (isActive ? 'border-emerald-400 ring-2 ring-emerald-500/15' : 'border-stone-200/80')} p-3 sm:p-4">
        <!-- Compact Leg Header -->
        <div class="space-y-1">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0 overflow-hidden">
              <span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold border shrink-0 ${phaseBadgeClasses(leg.phase)}">${escapeHtml(leg.phase)}</span>
              <span class="text-[11px] font-medium text-stone-500 truncate">${escapeHtml(leg.date)}${leg.lunar ? ` · ${escapeHtml(leg.lunar)}` : ''}</span>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <button data-action="cycle-status" data-id="${escapeHtml(leg.id)}" type="button" class="px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${statusClasses(leg.status)}" title="Bấm để đổi trạng thái">
                ${escapeHtml(leg.status)}
              </button>
              <button data-action="edit-leg" data-id="${escapeHtml(leg.id)}" type="button" title="Sửa thông tin chặng" class="w-7 h-7 sm:w-auto sm:px-2.5 rounded-full inline-flex items-center justify-center gap-1 text-[11px] font-medium bg-white border border-stone-200 text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition cursor-pointer">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                <span class="hidden sm:inline">Sửa</span>
              </button>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2">
            <h3 class="text-[15px] sm:text-lg font-extrabold text-stone-900 truncate ${isDone ? 'line-through decoration-emerald-400 decoration-2' : ''}">${escapeHtml(leg.route)}</h3>
            <div class="shrink-0 flex items-center gap-1"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f7f5f0] border border-stone-200/80 text-[11px] font-bold text-stone-800 tabular-nums"><i data-lucide="navigation" class="w-3 h-3 text-emerald-600"></i>${kmText}</span>${(() => { const vi = getLegVetcInfo(leg); if (vi.amount <= 0) return ""; const pfx = vi.mode === "official" ? "" : "~"; const tip = vi.mode === "official" ? `Biểu phí CĐBVN (${vi.count} đoạn): ${formatNumber(vi.amount)} đ` : `Ước tính (${formatNumber(state.vetcRatePerKm)} đ/km): ${formatNumber(vi.amount)} đ`; return `<span title="${tip}" class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-800 tabular-nums"><i data-lucide="car-front" class="w-3 h-3 text-amber-600"></i>${pfx}${formatVetcCompact(vi.amount)}</span>`; })()}</div>
          </div>

          <div class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-stone-500">
            <span class="inline-flex items-center gap-1 tabular-nums"><i data-lucide="clock" class="w-3 h-3 text-stone-400"></i>${timeText}</span>
            <span class="inline-flex items-center gap-1"><i data-lucide="moon" class="w-3 h-3 text-stone-400"></i>Nghỉ: <strong class="font-medium text-stone-700">${escapeHtml(leg.overnight || '—')}</strong></span>
          </div>
        </div>

        <!-- Per-Leg Status Progress Bar & Live ETA -->
        <div class="mt-2.5 p-2.5 rounded-2xl bg-[#f7f5f0] border border-stone-200/70 space-y-2">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="font-bold text-stone-800 tabular-nums shrink-0">${m.progressPct}%</span>
                <span class="text-stone-600 tabular-nums truncate">${remainText}</span>
              </div>
              ${etaBadge ? `<div class="shrink-0">${etaBadge}</div>` : ''}
            </div>
            <div class="h-1.5 w-full rounded-full bg-stone-200/80 overflow-hidden">
              <div class="progress-bar h-full rounded-full ${barColor}" style="width: ${m.progressPct}%"></div>
            </div>
          </div>

          ${(() => {
            if (Number(leg.distance) <= 0) return '';
            const st = computeLegActualStats(leg);
            return `
              <div class="grid grid-cols-4 gap-1.5">
                <div class="rounded-xl bg-[#edf7ef] border border-[#d6ecd9] px-2 py-1.5 min-w-0">
                  <div class="text-[9.5px] font-medium text-emerald-900/65 truncate">Đã đi</div>
                  <div class="text-[11px] font-bold tabular-nums truncate ${st.kmDone > 0 ? 'text-emerald-800' : 'text-stone-600'}">${formatNumber(st.kmDone)}<span class="font-normal text-stone-400">/${formatNumber(st.totalKm)}</span></div>
                </div>
                <div class="rounded-xl bg-white border border-stone-200/80 px-2 py-1.5 min-w-0">
                  <div class="text-[9.5px] font-medium text-stone-400 truncate">Chạy</div>
                  <div class="text-[11px] font-bold tabular-nums truncate ${st.hasActualDrive ? 'text-stone-800' : 'text-stone-400'}">${st.hasActualDrive ? formatDuration(st.driveMins) : '—'}</div>
                </div>
                <div class="rounded-xl bg-[#fef4e4] border border-[#f5dfc0] px-2 py-1.5 min-w-0">
                  <div class="text-[9.5px] font-medium text-amber-900/65 truncate">Dừng</div>
                  <div class="text-[11px] font-bold tabular-nums truncate ${st.hasActualStop ? 'text-amber-800' : 'text-stone-400'}">${st.hasActualStop ? formatDuration(st.stopMins) : '—'}</div>
                </div>
                <div class="rounded-xl bg-[#fdefef] border border-[#f7d8d8] px-2 py-1.5 min-w-0">
                  <div class="text-[9.5px] font-medium text-rose-900/65 truncate">Pin · km/%</div>
                  <div class="text-[11px] font-bold tabular-nums truncate ${st.hasActualBat ? 'text-rose-700' : 'text-stone-400'}">${st.hasActualBat ? `${st.batUsedPct}%` : '—'}</div>
                  <div class="text-[9.5px] font-semibold tabular-nums truncate ${st.kmPerPct !== null ? 'text-rose-800/80' : 'text-stone-400'}">${st.kmPerPct !== null ? `${st.kmPerPct.toFixed(2).replace('.', ',')} km/%` : `~${(m.effectiveRangeKm / 100).toFixed(1).replace('.', ',')} km/%`}</div>
                </div>
              </div>
            `;
          })()}
          ${m.activeSummary ? `<div class="text-[11px] font-medium text-amber-900 flex items-center gap-1.5"><i data-lucide="radio" class="w-3.5 h-3.5 text-amber-600 shrink-0"></i><span>${escapeHtml(m.activeSummary)}</span></div>` : ''}
          ${m.nextBatHint ? `<div class="text-[11px] flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ${m.nextBatHint.pct < 20 ? 'bg-red-50 border-red-200 text-red-900' : (m.nextBatHint.pct < 30 ? 'bg-amber-100/70 border-amber-300 text-amber-950' : 'bg-white/90 border-amber-200/80 text-stone-700')}"><i data-lucide="battery-charging" class="w-3.5 h-3.5 shrink-0 ${m.nextBatHint.pct < 20 ? 'text-red-600' : (m.nextBatHint.pct < 30 ? 'text-amber-600' : 'text-emerald-600')}"></i><span>Mốc tiếp: <strong>${escapeHtml(m.nextBatHint.name)}</strong> — ước tính còn <strong class="tabular-nums">${m.nextBatHint.pct}%</strong> pin</span><span class="text-[10px] text-stone-500">(${escapeHtml(m.nextBatHint.srcTag)})</span></div>` : ''}

          ${Number(leg.distance) > 0 ? `
            <div class="px-2.5 py-1.5 rounded-xl bg-white/90 border border-stone-200/80 flex items-center justify-between gap-2 text-[11px]">
              <div class="inline-flex items-center gap-1.5 text-stone-600 min-w-0">
                <i data-lucide="gauge" class="w-3.5 h-3.5 ${m.isBatCalibrated ? 'text-emerald-600' : 'text-sky-600'} shrink-0"></i>
                <span class="truncate">Tính pin: <strong class="${m.isBatCalibrated ? 'text-emerald-800' : 'text-stone-900'}">${escapeHtml(m.batBasisLabel)}</strong></span>
              </div>
              ${!m.isBatCalibrated ? `<button type="button" data-action="cycle-drive-mode" class="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#f4f3ef] hover:bg-stone-200/80 text-stone-700 font-semibold text-[10px] border border-stone-200/80 transition cursor-pointer"><i data-lucide="refresh-cw" class="w-2.5 h-2.5"></i>Đổi mức</button>` : '<span class="shrink-0 text-[10px] font-semibold text-emerald-700">Tự hiệu chuẩn</span>'}
            </div>
          ` : ''}

          <!-- Checkpoints toggle bar right below Tính pin -->
          <div class="flex items-center gap-1.5">
            <button type="button" data-action="toggle-cps" data-id="${escapeHtml(leg.id)}" class="flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-stone-200/90 hover:border-stone-400 text-[11.5px] font-semibold text-stone-800 transition cursor-pointer">
            <span class="inline-flex items-center gap-1.5">
              <i data-lucide="milestone" class="w-3.5 h-3.5 text-emerald-600"></i>
              <span>Checkpoints (${m.doneCps}/${m.totalCps})</span>
            </span>
            <span class="inline-flex items-center gap-1 text-[10.5px] font-medium text-stone-500">
              <span>${isExpanded ? 'Thu gọn' : 'Mở rộng'}</span>
              <i data-lucide="${isExpanded ? 'chevron-up' : 'chevron-down'}" class="w-3.5 h-3.5 text-stone-600"></i>
            </span>
          </button>
            ${(() => {
              if (Number(leg.distance) <= 0) return '';
              const remInfo = buildRemainingGoogleMapsUrl(leg);
              if (!remInfo.ok) return '';
              return `<button type="button" data-action="open-leg-multistop" data-leg-id="${escapeHtml(leg.id)}" title="Mở Google Maps chỉ gồm ${remInfo.count} checkpoint chưa đi" class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold transition cursor-pointer whitespace-nowrap"><i data-lucide="navigation-2" class="w-3.5 h-3.5 shrink-0"></i><span>Maps (${remInfo.count})</span></button>`;
            })()}
          </div>

          ${isExpanded ? `
            <div class="pt-1">
              ${renderLegBatteryStrip(leg, m)}
              <div class="pt-0.5">${cpRowsHtml}</div>
              <div class="mt-1 pt-2 border-t border-stone-200/70 flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-medium text-stone-500">
                  <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>Đã qua</span>
                  <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-[#fde6c4]"></span>Đang dừng</span>
                  <span class="inline-flex items-center gap-1 text-emerald-700/90"><i data-lucide="move-right" class="w-3 h-3"></i>Vuốt phải đổi trạng thái · Chạm nhập chi tiết</span>
                  <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-white border-2 border-stone-300"></span>Sắp tới</span>
                </div>
                <span class="text-[11px] text-stone-400">Bấm tròn số để tick nhanh hoặc bấm <strong>Cập nhật</strong> để nhập giờ & hoạt động.</span>
                <button type="button" data-action="add-cp" data-leg-id="${escapeHtml(leg.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#edf7ef] hover:bg-[#ddf0e0] text-emerald-800 text-[11px] font-semibold cursor-pointer shrink-0 transition">
                  <i data-lucide="plus" class="w-3 h-3"></i>
                  Thêm mốc
                </button>
              </div>
            </div>
          ` : ''}
        </div>

        <div class="mt-3.5 pt-3.5 border-t border-stone-100 grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <div class="md:col-span-6 space-y-1.5">
            <div class="text-stone-400 font-medium uppercase tracking-wide text-[10px]">Điểm sạc & ăn trưa dự kiến</div>
            <p class="text-stone-700 leading-relaxed">${escapeHtml(leg.charge || 'Chưa cập nhật')}</p>
            ${(() => {
              const chargeTargets = cps.filter(c => c.targetBattery !== undefined && c.targetBattery !== null && c.targetBattery !== '');
              if (chargeTargets.length === 0) return '';
              return `<div class="flex flex-wrap items-center gap-1.5 pt-0.5">${chargeTargets.map(c => {
                const shortName = c.name.split('(')[0].trim();
                return `<button type="button" data-action="edit-cp-target" data-leg-id="${escapeHtml(leg.id)}" data-cp-id="${escapeHtml(c.id)}" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#e4eef9] hover:bg-[#d4e5f7] border border-[#c4dbf3] text-[11px] font-semibold text-sky-950 tabular-nums cursor-pointer transition"><i data-lucide="target" class="w-3 h-3 text-sky-700"></i>${escapeHtml(shortName)}: <strong>${c.targetBattery}%</strong></button>`;
              }).join('')}</div>`;
            })()}
            ${mapBtn ? `<div class="pt-0.5">${mapBtn}</div>` : ''}
          </div>
          <div class="md:col-span-4 space-y-1">
            <div class="text-stone-400 font-medium uppercase tracking-wide text-[10px]">Khách sạn / Nơi ở</div>
            <div>${hotelDisplay}</div>
          </div>
          <div class="md:col-span-2 space-y-1 md:text-right">
            <div class="text-stone-400 font-medium uppercase tracking-wide text-[10px]">Chi phí</div>
            <div>${costDisplay}</div>
          </div>
        </div>

        ${leg.notes ? `<div class="mt-3 px-3 py-2 rounded-xl bg-stone-50 border border-stone-100 text-xs text-stone-600 leading-relaxed"><span class="font-semibold text-stone-700">Ghi chú: </span>${escapeHtml(leg.notes)}</div>` : ''}
      </article>
    `;
  }).join('');

  refreshIcons(container);
}

function renderEstimator() {
  const pct = state.batteryPct;
  const baseRange = getDriveModeMeta(state.driveMode).rangeKm;
  const estKm = Math.round((pct / 100) * baseRange);
  const kmTo20 = Math.max(0, Math.round(((pct - 20) / 100) * baseRange));

  document.getElementById('battery-slider').value = pct;
  document.getElementById('battery-pct-label').textContent = `${pct}%`;
  document.getElementById('est-range').textContent = `${estKm} km`;
  document.getElementById('est-to-20').textContent = `${kmTo20} km`;
  const modeMeta = getDriveModeMeta(state.driveMode);
  const burnPer100Km = (10000 / baseRange).toFixed(1).replace('.', ',');
  const modeBadgeEl = document.getElementById('est-mode-badge');
  if (modeBadgeEl) {
    modeBadgeEl.textContent = `Đang tính: ${modeMeta.label} · ${baseRange} km/100% (~${burnPer100Km}%/100km)`;
  }
  const syncNoteEl = document.getElementById('est-sync-note');
  if (syncNoteEl) {
    const kmPerPctStr = (baseRange / 100).toFixed(2).replace('.', ',');
    const spanEl = syncNoteEl.querySelector('span');
    if (spanEl) spanEl.textContent = `Đang đồng bộ trực tiếp với toàn bộ Lịch trình (${modeMeta.label}: ${baseRange} km · ${kmPerPctStr} km/%).`;
  }
  document.querySelectorAll('.mode-btn').forEach(btn => {
    const mId = btn.getAttribute('data-mode');
    const meta = getDriveModeMeta(mId);
    const prefix = mId === 'dash418' ? '' : '~';
    btn.innerHTML = `${meta.label}<br class="sm:hidden" /> (${prefix}${meta.rangeKm} km)`;
  });

  const noteEl = document.getElementById('est-safe-note');
  if (pct <= 20) noteEl.textContent = 'Nên tấp trạm sạc ngay';
  else if (pct <= 45) noteEl.textContent = 'Canh trạm tiếp theo';
  else noteEl.textContent = 'Đủ cho chặng 2–3h';

  document.querySelectorAll('.mode-btn').forEach(btn => {
    if (btn.getAttribute('data-mode') === state.driveMode) {
      btn.className = 'mode-btn px-2 sm:px-3 py-2 sm:py-1.5 rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/90 font-semibold shadow-xs cursor-pointer text-center leading-tight';
    } else {
      btn.className = 'mode-btn px-2 sm:px-3 py-2 sm:py-1.5 rounded-xl text-stone-600 cursor-pointer text-center leading-tight';
    }
  });
}
