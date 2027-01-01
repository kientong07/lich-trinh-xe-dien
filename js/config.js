// App Configuration, Constants & Persistent State (v1.8.0)
const APP_VERSION = '1.8.0';

const STORAGE_KEY = 'tet2027_vf6_tracker_v1';

const CHARGERS = [];

const DEFAULT_TRIP_META = {
  badge: '',
  title: '',
  vehicle: '',
  travelers: ''
};

let loadedFileHandle = null;

const DEFAULT_DRIVE_MODE_RANGES = { real360: 360, eco90: 300, fast110: 255, dash418: 418 };

function normalizeDriveModeRanges(raw) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const clamp = (val, fallback) => Math.max(100, Math.min(800, Math.round(Number(val) || fallback)));
  return {
    real360: clamp(src.real360, DEFAULT_DRIVE_MODE_RANGES.real360),
    eco90: clamp(src.eco90, DEFAULT_DRIVE_MODE_RANGES.eco90),
    fast110: clamp(src.fast110, DEFAULT_DRIVE_MODE_RANGES.fast110),
    dash418: clamp(src.dash418, DEFAULT_DRIVE_MODE_RANGES.dash418)
  };
}

let state = {
  activeTripId: '',
  theme: 'light',
  vehicleType: 'ev',
  legs: [],
  checklist: [],
  activeTab: 'itinerary',
  activePhase: 'all',
  batteryPct: 85,
  tripMeta: { ...DEFAULT_TRIP_META },
  driveMode: 'real360',
  driveModeRanges: { ...DEFAULT_DRIVE_MODE_RANGES },
  vetcRatePerKm: 1200,
  chargerQuery: '',
  stays: [],
  stayQuery: '',
  expandedLegs: {},
  expandedNotes: {},
  expenses: [],
  expenseFilter: 'all',
  loadedFileName: ''
};

const EXPENSE_CATEGORIES = [
  { id: 'VETC / Cầu đường', icon: 'car-front', bar: 'bg-amber-500', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  { id: 'Sạc điện', icon: 'zap', bar: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { id: 'Ăn uống', icon: 'utensils', bar: 'bg-orange-500', badge: 'bg-orange-100 text-orange-800 border-orange-200' },
  { id: 'Khách sạn', icon: 'bed-double', bar: 'bg-sky-500', badge: 'bg-sky-100 text-sky-800 border-sky-200' },
  { id: 'Bé & Gia đình', icon: 'baby', bar: 'bg-pink-500', badge: 'bg-pink-100 text-pink-800 border-pink-200' },
  { id: 'Khác', icon: 'shopping-bag', bar: 'bg-stone-500', badge: 'bg-stone-100 text-stone-700 border-stone-200' }
];

const GAS_EXPENSE_CATEGORY = { id: 'Đổ xăng', icon: 'fuel', bar: 'bg-amber-600', badge: 'bg-amber-100 text-amber-900 border-amber-200' };

function isGasMode() {
  return state.vehicleType === 'gas';
}

function getActiveExpenseCategories() {
  if (!isGasMode()) return EXPENSE_CATEGORIES;
  return EXPENSE_CATEGORIES.map(c => (c.id === 'Sạc điện' ? GAS_EXPENSE_CATEGORY : c));
}

const PHASE_AT_DEST = 'Tại điểm đến';

function normalizePhaseName(phase) {
  const clean = String(phase || '').trim();
  if (clean === 'Ở quê') return PHASE_AT_DEST;
  return clean;
}

function ensureLegCheckpoints(leg) {
  if (leg && leg.phase) {
    leg.phase = normalizePhaseName(leg.phase);
  }
  if (Array.isArray(leg.checkpoints) && leg.checkpoints.length > 0) {
    return leg;
  }
  const dist = Number(leg.distance) || 0;
  const estDrive = dist > 0 ? Math.round((dist / 70) * 60) : 0;
  leg.checkpoints = [
    { id: `cp-${leg.id}-1`, name: 'Xuất phát', type: 'start', kmFromStart: 0, driveMinsFromPrev: 0, stopMins: 0, status: 'pending', activity: '', actualTime: '', batteryPct: null, mapUrl: '' },
    { id: `cp-${leg.id}-2`, name: leg.overnight ? `Đích: ${leg.overnight}` : 'Đích đến', type: 'arrive', kmFromStart: dist, driveMinsFromPrev: estDrive, stopMins: 0, status: 'pending', activity: '', actualTime: '', batteryPct: null, mapUrl: leg.mapUrl || '' }
  ];
  return leg;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed.legs)) {
      state.legs = parsed.legs.map(ensureLegCheckpoints);
    }
    if (Array.isArray(parsed.checklist)) state.checklist = parsed.checklist;
    if (Array.isArray(parsed.expenses)) state.expenses = parsed.expenses;
    if (Array.isArray(parsed.stays)) state.stays = parsed.stays;
    if (parsed.tripMeta && typeof parsed.tripMeta === 'object') {
      state.tripMeta = { ...state.tripMeta, ...parsed.tripMeta };
    }
    if (typeof parsed.batteryPct === 'number') state.batteryPct = parsed.batteryPct;
    if (typeof parsed.vetcRatePerKm === 'number' && parsed.vetcRatePerKm >= 0) state.vetcRatePerKm = Math.round(parsed.vetcRatePerKm);
    if (parsed.driveMode) {
      state.driveMode = (!parsed.driveModeV2 && parsed.driveMode === 'eco90') ? 'real360' : parsed.driveMode;
    }
    if (parsed.driveModeRanges && typeof parsed.driveModeRanges === 'object') {
      state.driveModeRanges = normalizeDriveModeRanges(parsed.driveModeRanges);
    }
    if (typeof parsed.loadedFileName === 'string') {
      state.loadedFileName = parsed.loadedFileName;
    }
    if (parsed.vehicleType === 'gas' || parsed.vehicleType === 'ev') {
      state.vehicleType = parsed.vehicleType;
    }
  } catch (e) {
    // Ignore storage errors inside restricted environments
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      tripMeta: state.tripMeta,
      legs: state.legs,
      stays: state.stays,
      checklist: state.checklist,
      expenses: state.expenses,
      batteryPct: state.batteryPct,
      driveMode: state.driveMode,
      driveModeRanges: state.driveModeRanges,
      vetcRatePerKm: state.vetcRatePerKm,
      loadedFileName: state.loadedFileName || '',
      vehicleType: state.vehicleType === 'gas' ? 'gas' : 'ev',
      driveModeV2: true
    }));
  } catch (e) {
    // Ignore storage errors
  }
  if (typeof syncActiveTripToStore === 'function') {
    syncActiveTripToStore();
  }
}

function getDriveModeRanges() {
  return state.driveModeRanges || DEFAULT_DRIVE_MODE_RANGES;
}

function getDriveModeMeta(mode) {
  const ranges = getDriveModeRanges();
  if (mode === 'dash418') return { id: 'dash418', label: 'Xe báo', rangeKm: Number(ranges.dash418) || 418 };
  if (mode === 'real360') return { id: 'real360', label: 'Thực tế', rangeKm: Number(ranges.real360) || 360 };
  if (mode === 'fast110') return { id: 'fast110', label: 'Cao tốc', rangeKm: Number(ranges.fast110) || 255 };
  return { id: 'eco90', label: 'Trừ hao', rangeKm: Number(ranges.eco90) || 300 };
}
