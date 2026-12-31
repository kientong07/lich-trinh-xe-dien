// Google Maps Link Parser, Offline VN Corridor Geocoder & OSRM Road Distance

function normalizeVN(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

const VN_CORRIDOR_PLACES = [
  { keys: ['do luong'], label: 'Đô Lương, Nghệ An', lat: 18.8968, lng: 105.2956 },
  { keys: ['dien chau'], label: 'Diễn Châu, Nghệ An', lat: 18.975, lng: 105.6 },
  { keys: ['tp vinh', 'thanh pho vinh', 'vinh, nghe an', 'nghe an'], label: 'Nghệ An', lat: 18.6796, lng: 105.6813 },
  { keys: ['ky anh'], label: 'Kỳ Anh, Hà Tĩnh', lat: 18.067, lng: 106.292 },
  { keys: ['cam xuyen', 'cam trung', 'xuan khiem'], label: 'Hà Tĩnh', lat: 18.25, lng: 106.05 },
  { keys: ['ha tinh'], label: 'Hà Tĩnh', lat: 18.3428, lng: 105.9057 },
  { keys: ['dong hoi'], label: 'Đồng Hới, Quảng Bình', lat: 17.4689, lng: 106.6223 },
  { keys: ['quang binh'], label: 'Quảng Bình', lat: 17.4689, lng: 106.6223 },
  { keys: ['dong ha'], label: 'Đông Hà, Quảng Trị', lat: 16.8163, lng: 107.1003 },
  { keys: ['quang tri'], label: 'Quảng Trị', lat: 16.75, lng: 107.18 },
  { keys: ['lang co'], label: 'Lăng Cô, Huế', lat: 16.235, lng: 108.075 },
  { keys: ['thua thien hue', 'tp hue', 'tp. hue', 'thanh pho hue', 'hue'], label: 'TP. Huế', lat: 16.4637, lng: 107.5909 },
  { keys: ['da nang', 'ngu hanh son', 'son tra', 'hai chau', 'lien chieu', 'hoa vang'], label: 'Đà Nẵng', lat: 16.0544, lng: 108.2022 },
  { keys: ['hoi an'], label: 'Hội An, Quảng Nam', lat: 15.8801, lng: 108.338 },
  { keys: ['tam ky'], label: 'Tam Kỳ, Quảng Nam', lat: 15.5736, lng: 108.474 },
  { keys: ['quang nam'], label: 'Quảng Nam', lat: 15.5736, lng: 108.474 },
  { keys: ['duc pho'], label: 'Đức Phổ, Quảng Ngãi', lat: 14.81, lng: 108.96 },
  { keys: ['quang ngai'], label: 'TP. Quảng Ngãi', lat: 15.1214, lng: 108.8044 },
  { keys: ['bong son', 'hoai nhon'], label: 'Hoài Nhơn, Bình Định', lat: 14.435, lng: 109.018 },
  { keys: ['quy nhon'], label: 'Quy Nhơn, Bình Định', lat: 13.783, lng: 109.2197 },
  { keys: ['binh dinh'], label: 'Bình Định', lat: 13.783, lng: 109.2197 },
  { keys: ['tuy hoa'], label: 'Tuy Hòa, Phú Yên', lat: 13.0955, lng: 109.3209 },
  { keys: ['song cau'], label: 'Sông Cầu, Phú Yên', lat: 13.455, lng: 109.223 },
  { keys: ['phu yen'], label: 'Phú Yên', lat: 13.0955, lng: 109.3209 },
  { keys: ['ninh hoa', 'tan dinh'], label: 'Ninh Hòa, Khánh Hòa', lat: 12.493, lng: 109.126 },
  { keys: ['cam lam'], label: 'Cam Lâm, Khánh Hòa', lat: 12.067, lng: 109.139 },
  { keys: ['cam ranh'], label: 'Cam Ranh, Khánh Hòa', lat: 11.9214, lng: 109.1591 },
  { keys: ['nha trang'], label: 'Nha Trang, Khánh Hòa', lat: 12.2388, lng: 109.1967 },
  { keys: ['khanh hoa'], label: 'Khánh Hòa', lat: 12.2388, lng: 109.1967 },
  { keys: ['phan rang', 'ninh thuan'], label: 'Phan Rang, Ninh Thuận', lat: 11.5752, lng: 108.989 },
  { keys: ['luong son', 'dai ninh', 'bac binh'], label: 'Lương Sơn – Đại Ninh', lat: 11.2633, lng: 108.3457 },
  { keys: ['vinh hao', 'tuy phong'], label: 'Vĩnh Hảo, Bình Thuận', lat: 11.318, lng: 108.765 },
  { keys: ['phan thiet'], label: 'Phan Thiết, Bình Thuận', lat: 10.9289, lng: 108.1021 },
  { keys: ['binh thuan'], label: 'Bình Thuận', lat: 10.9289, lng: 108.1021 },
  { keys: ['da lat', 'bao loc', 'lam dong'], label: 'Lâm Đồng', lat: 11.9404, lng: 108.4583 },
  { keys: ['long khanh', 'xuan loc', 'dau giay', 'long thanh', 'bien hoa', 'dong nai'], label: 'Đồng Nai', lat: 10.9465, lng: 106.8243 },
  { keys: ['vung tau', 'ba ria'], label: 'Bà Rịa – Vũng Tàu', lat: 10.4114, lng: 107.1362 },
  { keys: ['binh duong', 'thu dau mot', 'di an', 'thuan an'], label: 'Bình Dương', lat: 10.9804, lng: 106.6519 },
  { keys: ['ho chi minh', 'tp.hcm', 'tphcm', 'tp hcm', 'sai gon', 'thu duc', 'binh chanh'], label: 'TP.HCM', lat: 10.7769, lng: 106.7009 },
  { keys: ['thanh hoa'], label: 'Thanh Hóa', lat: 19.8067, lng: 105.7852 },
  { keys: ['ninh binh'], label: 'Ninh Bình', lat: 20.2506, lng: 105.9745 },
  { keys: ['ha noi', 'hanoi'], label: 'Hà Nội', lat: 21.0285, lng: 105.8542 }
];

function cleanAdminPart(part) {
  let s = String(part || '')
    .replace(/\b[2-9CFGHJMPQRVWX]{4}\+[2-9CFGHJMPQRVWX]{2,4}\b/gi, '')
    .replace(/\b\d{5,6}\b/g, '')
    .trim();
  // Keep "Quận 7", "Phường 12", etc. intact when followed by a number
  if (!/^(quận|q\.?|phường|p\.?)\s+\d+/i.test(s)) {
    s = s.replace(/^(tỉnh|thành phố|tp\.?|thị xã|tx\.?|huyện|quận|q\.?|phường|p\.?|xã)\s+/i, '');
  }
  return s.trim();
}

function formatProvinceLabel(part) {
  const cleaned = cleanAdminPart(part);
  const norm = normalizeVN(cleaned);
  if (/^(ho chi minh|ho chi minh city|tphcm|tp hcm|tp\.hcm|hcm|sai gon)$/.test(norm)) {
    return 'TP.HCM';
  }
  return cleaned;
}

function isLikelyStreetPart(part) {
  const s = String(part || '').trim();
  if (!s) return true;
  if (/^\d+[a-zA-Z]?(\/\d+)*\s+/.test(s)) return true;
  const n = normalizeVN(s);
  if (/^(duong|ngo|hem|so|ql|quoc lo|dt|tinh lo|ct|cao toc|tram sac|vinfast)\b/.test(n)) return true;
  return false;
}

function detectAreaFromText(text) {
  const rawText = String(text || '').trim();
  if (!rawText) return '';

  // Priority 1: Preserve detailed 2-level area from comma-separated address (e.g. "Bình Hưng, TP.HCM")
  const parts = rawText
    .split(',')
    .map(s => s.trim())
    .filter(s => {
      if (!s) return false;
      const n = normalizeVN(s);
      if (n === 'viet nam' || n === 'vietnam') return false;
      if (/^\d{5,6}$/.test(s)) return false;
      if (/^[2-9CFGHJMPQRVWX]{4}\+[2-9CFGHJMPQRVWX]{2,4}$/i.test(s)) return false;
      return true;
    });

  if (parts.length >= 2) {
    const p1 = formatProvinceLabel(parts[parts.length - 1]);
    const p2Raw = parts[parts.length - 2];
    const p2 = cleanAdminPart(p2Raw);
    if (p1 && p2 && !isLikelyStreetPart(p2Raw) && normalizeVN(p2) !== normalizeVN(p1)) {
      return `${p2}, ${p1}`;
    }
    if (p1 && !isLikelyStreetPart(parts[parts.length - 1])) {
      return p1;
    }
  }

  // Priority 2: Fallback keyword matching against corridor dictionary (when no comma-separated address)
  const norm = normalizeVN(rawText);
  for (const p of VN_CORRIDOR_PLACES) {
    for (const k of p.keys) {
      const re = new RegExp(`(?:^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`);
      if (re.test(norm)) return p.label;
    }
  }
  return '';
}

function findOfflineAreaCoords(text) {
  const norm = normalizeVN(text || '');
  if (!norm) return null;
  for (const p of VN_CORRIDOR_PLACES) {
    for (const k of p.keys) {
      const re = new RegExp(`(?:^|[^a-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`);
      if (re.test(norm)) return { lat: p.lat, lng: p.lng, label: p.label };
    }
  }
  return null;
}

function isInVietnamBounds(lat, lng) {
  return typeof lat === 'number' && typeof lng === 'number' &&
    !Number.isNaN(lat) && !Number.isNaN(lng) &&
    lat >= 8.0 && lat <= 23.8 && lng >= 102.0 && lng <= 110.0;
}

function matchesExpectedArea(resultText, lat, lng, expectedArea) {
  if (!expectedArea) return true;
  const normExpected = normalizeVN(expectedArea);
  const tokens = normExpected.split(/[,\-–]+/).map(s => s.trim()).filter(s => s.length >= 2);
  const normRes = normalizeVN(resultText || '');
  if (tokens.some(t => normRes.includes(t))) return true;
  const offlineAnchor = findOfflineAreaCoords(expectedArea);
  if (offlineAnchor && haversineKm(lat, lng, offlineAnchor.lat, offlineAnchor.lng) <= 80) return true;
  return false;
}

async function forwardGeocodePlace(primaryName, addressLine, area) {
  const cleanStr = s => String(s || '')
    .replace(/\b[2-9CFGHJMPQRVWX]{4}\+[2-9CFGHJMPQRVWX]{2,4}\b/gi, '')
    .replace(/\b\d{5,6}\b/g, '')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const cleanAddr = cleanStr(addressLine);
  const cleanName = cleanStr(primaryName)
    .replace(/^(trạm sạc vinfast|vinfast charging station)\s*[-–—]?\s*/i, '')
    .trim();
  const cleanArea = cleanStr(area);

  const queries = [];
  if (cleanAddr) {
    queries.push(cleanAddr);
    // Also try without leading house number if address starts with digits
    const noNum = cleanAddr.replace(/^\d+[a-zA-Z]?(\/\d+)*\s+/, '').trim();
    if (noNum && noNum !== cleanAddr) queries.push(noNum);
  }
  if (cleanName && cleanArea && !normalizeVN(cleanName).includes(normalizeVN(cleanArea.split(',')[0]))) {
    queries.push(`${cleanName}, ${cleanArea}`);
  } else if (cleanName) {
    queries.push(cleanName);
  }
  if (cleanArea) queries.push(cleanArea);

  const uniqueQueries = [...new Set(queries.filter(q => q.length >= 3))].slice(0, 4);

  const tryPhoton = async (q, ctrl) => {
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=3&bbox=102.1,8.1,109.6,23.5`;
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return null;
      const data = await res.json();
      const feats = Array.isArray(data.features) ? data.features : [];
      for (const f of feats) {
        const coords = f?.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) continue;
        const lng = Number(coords[0]), lat = Number(coords[1]);
        if (!isInVietnamBounds(lat, lng)) continue;
        const p = f.properties || {};
        const desc = [p.name, p.street, p.district, p.city, p.county, p.state].filter(Boolean).join(', ');
        if (matchesExpectedArea(desc, lat, lng, cleanArea)) {
          return { lat, lng, source: 'địa chỉ (bản đồ mở)' };
        }
      }
    } catch (e) {}
    return null;
  };

  const tryNominatim = async (q, ctrl) => {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&countrycodes=vn&accept-language=vi&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) return null;
      const items = await res.json();
      if (!Array.isArray(items)) return null;
      for (const it of items) {
        const lat = parseFloat(it.lat), lng = parseFloat(it.lon);
        if (!isInVietnamBounds(lat, lng)) continue;
        if (matchesExpectedArea(it.display_name || '', lat, lng, cleanArea)) {
          return { lat, lng, source: 'tra cứu địa chỉ' };
        }
      }
    } catch (e) {}
    return null;
  };

  const raceProviders = (q, timeoutMs) => new Promise(resolve => {
    const ctrlA = new AbortController();
    const ctrlB = new AbortController();
    let pending = 2;
    let settled = false;
    const timer = setTimeout(() => {
      ctrlA.abort();
      ctrlB.abort();
      if (!settled) { settled = true; resolve(null); }
    }, timeoutMs);

    const onResult = (val, otherCtrl) => {
      if (!settled && val) {
        settled = true;
        clearTimeout(timer);
        otherCtrl.abort();
        resolve(val);
      } else if (--pending === 0 && !settled) {
        settled = true;
        clearTimeout(timer);
        resolve(null);
      }
    };

    tryPhoton(q, ctrlA).then(v => onResult(v, ctrlB));
    tryNominatim(q, ctrlB).then(v => onResult(v, ctrlA));
  });

  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    const deadline = Date.now() + 6500;
    for (const q of uniqueQueries) {
      const remMs = deadline - Date.now();
      if (remMs < 600) break;
      const hit = await raceProviders(q, Math.min(3500, remMs));
      if (hit) return hit;
    }
  }

  // Offline corridor fallback when online geocoders cannot resolve
  const offline = findOfflineAreaCoords(`${cleanAddr} ${cleanName} ${cleanArea}`);
  if (offline) {
    return { lat: offline.lat, lng: offline.lng, source: `gần đúng theo khu vực ${offline.label}`, approx: true };
  }
  return null;
}

async function enrichWithReverseGeocode(info, onBusy) {
  let { lat, lng, primaryName, addressLine, area } = info;
  if ((!area || !primaryName) && lat !== null && lng !== null) {
    if (typeof onBusy === 'function') onBusy();
    const geo = await reverseGeocodeArea(lat, lng);
    if (!area && geo.area) area = geo.area;
    if (!addressLine && geo.address) addressLine = safeDecodeURIPart(geo.address);
    if (!primaryName) {
      const geoFirst = geo.name || (addressLine ? addressLine.split(',')[0].trim() : '');
      if (geoFirst && !/^\d{4,6}$/.test(geoFirst) && !isBoilerplateShareLine(geoFirst)) {
        primaryName = safeDecodeURIPart(geoFirst, false);
      }
    }
  }
  if (!primaryName && addressLine) {
    const firstPart = addressLine.split(',')[0].trim();
    if (firstPart && !/^\d{4,6}$/.test(firstPart) && !isBoilerplateShareLine(firstPart)) {
      primaryName = safeDecodeURIPart(firstPart, false);
    }
  }
  return { ...info, primaryName, addressLine, area };
}

function nearestOfflineArea(lat, lng) {
  let best = null;
  let bestDist = Infinity;
  for (const p of VN_CORRIDOR_PLACES) {
    const d = haversineKm(lat, lng, p.lat, p.lng);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return (best && bestDist <= 120) ? best.label : '';
}

async function reverseGeocodeArea(lat, lng) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&accept-language=vi`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const a = data.address || {};
      const province = formatProvinceLabel(a.state || a.city || a.province || '');
      const localCandidates = [a.suburb, a.village, a.town, a.city_district, a.county, a.city, a.quarter]
        .map(cleanAdminPart)
        .filter(v => v && normalizeVN(v) !== normalizeVN(province));
      const local = localCandidates[0] || '';
      if (local && province && normalizeVN(local) !== normalizeVN(province)) {
        return { area: `${local}, ${province}`, address: data.display_name || '', name: (data.name || '').trim() };
      }
      if (province || local) {
        return { area: province || local, address: data.display_name || '', name: (data.name || '').trim() };
      }
    }
  } catch (e) {
    // fallback below
  }
  return { area: nearestOfflineArea(lat, lng), address: '', name: '' };
}

function decodeHtmlEntities(str) {
  if (!str) return '';
  const txt = document.createElement('textarea');
  txt.innerHTML = str;
  return txt.value;
}

function safeDecodeURIPart(str, isUrlSegment = true) {
  if (!str) return '';
  let s = String(str);
  const PLUS_TOKEN = '__KEEP_PLUS__';
  // Protect Plus Codes (787W+66X), highway markers (Km41+100), and brand '+' (Vincom+, Charge+)
  const protectPlus = text => text
    .replace(/\b([2-9CFGHJMPQRVWX]{4})\+([2-9CFGHJMPQRVWX]{2,4})\b/gi, `$1${PLUS_TOKEN}$2`)
    .replace(/\b(km\s*\d+)\+(\d+)\b/gi, `$1${PLUS_TOKEN}$2`)
    .replace(/\b(vincom|charge)\+(?=\s|,|$)/gi, `$1${PLUS_TOKEN}`);

  for (let i = 0; i < 4; i++) {
    const prev = s;
    s = protectPlus(s);
    if (isUrlSegment) s = s.replace(/\+/g, ' ');
    try {
      s = decodeURIComponent(s);
    } catch (e) {
      s = s.replace(/(?:%[0-9A-Fa-f]{2})+/g, m => {
        try { return decodeURIComponent(m); } catch (err) { return m; }
      });
    }
    if (s === prev) break;
  }
  s = decodeHtmlEntities(s);
  if (isUrlSegment) {
    s = protectPlus(s).replace(/\+/g, ' ');
  }
  return s
    .replace(new RegExp(PLUS_TOKEN, 'g'), '+')
    .replace(/\s*,\s*/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function unwrapRedirectUrl(url) {
  if (!url) return '';
  let current = String(url).trim();
  for (let i = 0; i < 3; i++) {
    const m = current.match(/[?&](?:continue|url|u|q)=(https?(?:%3A|:)[^&]+)/i);
    if (m && m[1]) {
      let inner = m[1];
      try { inner = decodeURIComponent(inner); } catch (e) {}
      if (/^https?:\/\/(?:www\.|maps\.)?google\./i.test(inner) && inner !== current) {
        current = inner;
        continue;
      }
    }
    break;
  }
  return current;
}

function isBoilerplateShareLine(line) {
  const n = normalizeVN(line || '').replace(/[:\-–—.,!]+$/g, '').trim();
  if (!n) return true;
  return /^(chia se|share|shared location|chia se vi tri|vi tri da chia se|vi tri|location|google maps|maps|dropped pin|ghim da tha|dia diem|link|xem tren google maps|xem vi tri)$/.test(n);
}

function splitNameAndAddress(decodedText) {
  const clean = safeDecodeURIPart(decodedText);
  if (!clean) return { name: '', address: '' };
  if (!clean.includes(',')) return { name: clean, address: '' };

  const parts = clean.split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length <= 1) return { name: clean, address: '' };

  const first = parts[0];
  const rest = parts.slice(1).join(', ');
  const normFirst = normalizeVN(first);

  // If first segment is a generic brand name like "VinFast" or "Trạm sạc VinFast",
  // append the street/landmark from parts[1] so users can tell stations apart
  if (/^(vinfast|tram sac vinfast|vinfast charging station)$/.test(normFirst) && parts[1]) {
    const streetPart = parts[1].replace(/\b[2-9CFGHJMPQRVWX]{4}\+[2-9CFGHJMPQRVWX]{2,4}\b/gi, '').trim();
    const niceName = streetPart ? `Trạm sạc VinFast – ${streetPart}` : 'Trạm sạc VinFast';
    return { name: niceName, address: rest };
  }

  return { name: first, address: rest };
}

function extractCoordsFromText(text) {
  if (!text) return null;
  const normalized = safeDecodeURIPart(text);

  const dMatch = normalized.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/);
  if (dMatch) return { lat: parseFloat(dMatch[1]), lng: parseFloat(dMatch[2]) };

  const atMatch = normalized.match(/@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };

  const pathCoordMatch = normalized.match(/\/maps\/(?:search|place)\/(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/i);
  if (pathCoordMatch) return { lat: parseFloat(pathCoordMatch[1]), lng: parseFloat(pathCoordMatch[2]) };

  const llMatch = normalized.match(/[?&](?:q|ll|sll|query|destination|center)=(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/i);
  if (llMatch) return { lat: parseFloat(llMatch[1]), lng: parseFloat(llMatch[2]) };

  const rawCoord = normalized.replace(/https?:\/\/[^\s]+/gi, '').match(/(-?\d{1,2}\.\d{3,})\s*[,\s]\s*(-?\d{1,3}\.\d{3,})/);
  if (rawCoord) return { lat: parseFloat(rawCoord[1]), lng: parseFloat(rawCoord[2]) };

  return null;
}

async function expandShortMapsUrl(shortUrl) {
  const fetchWithTimeout = async (url, ms = 4200) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(t);
      return res;
    } catch (e) {
      clearTimeout(t);
      return null;
    }
  };

  // Strategy 1: unshorten.me JSON endpoint (fast redirect follower)
  try {
    const res = await fetchWithTimeout(`https://unshorten.me/json/${encodeURIComponent(shortUrl)}`, 3500);
    if (res && res.ok) {
      const data = await res.json();
      if (data && data.success && data.resolved_url && data.resolved_url !== shortUrl) {
        return { resolvedUrl: unwrapRedirectUrl(data.resolved_url), ogTitle: '', ogDesc: '' };
      }
    }
  } catch (e) {}

  // Strategy 2: allorigins JSON proxy (returns final URL + HTML metadata)
  try {
    const res = await fetchWithTimeout(`https://api.allorigins.win/get?url=${encodeURIComponent(shortUrl)}`, 4500);
    if (res && res.ok) {
      const data = await res.json();
      const finalUrl = unwrapRedirectUrl((data && data.status && data.status.url) ? data.status.url : '');
      const body = (data && typeof data.contents === 'string') ? data.contents : '';
      let ogTitle = '';
      let ogDesc = '';
      const tMatch = body.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
        || body.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
      if (tMatch) ogTitle = safeDecodeURIPart(tMatch[1]).replace(/\s*[-·|]\s*Google Maps$/i, '').trim();

      const dMatch = body.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)
        || body.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i);
      if (dMatch) ogDesc = safeDecodeURIPart(dMatch[1]).trim();

      const htmlCoords = extractCoordsFromText(finalUrl) || extractCoordsFromText(body);
      if (finalUrl || ogTitle || ogDesc || htmlCoords) {
        return { resolvedUrl: finalUrl, ogTitle, ogDesc, coords: htmlCoords };
      }
    }
  } catch (e) {}

  return null;
}

async function parseGoogleMapsInput(rawInput, options = {}) {
  const { titleHint = '', onExpanding = null, shouldExpandShort = null } = options;
  const raw = String(rawInput || '').trim();

  const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
  let mapUrl = urlMatch ? urlMatch[0].replace(/[),.;]+$/, '') : '';
  const isShortLink = /^https?:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(mapUrl);

  const coords = extractCoordsFromText(raw);
  let lat = coords ? coords.lat : null;
  let lng = coords ? coords.lng : null;

  // Extract non-URL text lines (ignore generic share headers like "Chia sẻ", "Share", "Google Maps")
  const nonUrlText = raw.replace(/https?:\/\/[^\s]+/gi, '').trim();
  const lines = nonUrlText.split(/\r?\n/).map(l => l.trim()).filter(l => l && !isBoilerplateShareLine(l));

  const cleanTitleHint = safeDecodeURIPart(titleHint || '', false);
  let primaryName = isBoilerplateShareLine(cleanTitleHint) ? '' : cleanTitleHint;
  let addressLine = '';

  if (lines.length >= 1) {
    const firstLine = lines[0];
    const isJustCoords = /^-?\d{1,2}\.\d+\s*[,\s]\s*-?\d{1,3}\.\d+$/.test(firstLine);
    if (!isJustCoords) {
      if (lines.length >= 2) {
        if (!primaryName) primaryName = safeDecodeURIPart(firstLine, false);
        const rest = safeDecodeURIPart(lines.slice(1).join(', '), false);
        if (normalizeVN(rest) !== normalizeVN(primaryName)) addressLine = rest;
      } else {
        const split = splitNameAndAddress(firstLine);
        if (!primaryName) primaryName = split.name;
        if (split.address) addressLine = split.address;
      }
    }
  }

  const isGenericName = n => !n || /^(vinfast|tram sac vinfast|vinfast charging station)$/i.test(normalizeVN(n));

  // Expand shortened maps.app.goo.gl link when needed
  let workingUrl = unwrapRedirectUrl(mapUrl);
  const needExpand = isShortLink && (typeof shouldExpandShort === 'function'
    ? shouldExpandShort({ lat, primaryName, addressLine, nonUrlText, isGenericName })
    : (lat === null || isGenericName(primaryName)));
  if (needExpand) {
    if (typeof onExpanding === 'function') onExpanding();
    const expandedMeta = await expandShortMapsUrl(mapUrl);
    if (expandedMeta) {
      if (expandedMeta.resolvedUrl) workingUrl = unwrapRedirectUrl(expandedMeta.resolvedUrl);
      if (expandedMeta.coords) {
        lat = expandedMeta.coords.lat;
        lng = expandedMeta.coords.lng;
      } else if (workingUrl) {
        const c2 = extractCoordsFromText(workingUrl);
        if (c2) { lat = c2.lat; lng = c2.lng; }
      }
      if (expandedMeta.ogTitle) {
        const parts = expandedMeta.ogTitle.split('·').map(s => s.trim()).filter(Boolean);
        if (parts[0] && isGenericName(primaryName)) {
          const splitOg = splitNameAndAddress(parts[0]);
          primaryName = splitOg.name || parts[0];
          if (splitOg.address && !addressLine) addressLine = splitOg.address;
        }
        if (parts.length > 1 && !addressLine) {
          addressLine = safeDecodeURIPart(parts.slice(1).join(', '), false);
        }
      }
      if (expandedMeta.ogDesc && !addressLine && !/^(★|Find local businesses)/i.test(expandedMeta.ogDesc)) {
        addressLine = safeDecodeURIPart(expandedMeta.ogDesc, false);
      }
    }
  }

  // Extract place name / address from full URL (original or expanded)
  if (workingUrl) {
    const placeMatch = workingUrl.match(/\/maps\/(?:place|search)\/([^\/@?]+)/i);
    if (placeMatch && placeMatch[1]) {
      const decodedPlace = safeDecodeURIPart(placeMatch[1]);
      if (decodedPlace && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(decodedPlace)) {
        const split = splitNameAndAddress(decodedPlace);
        if (isGenericName(primaryName) && split.name) primaryName = split.name;
        if (!addressLine && split.address) addressLine = split.address;
      }
    }
    const queryMatch = workingUrl.match(/[?&](?:q|query)=([^&]+)/i);
    if (queryMatch && queryMatch[1]) {
      const qDec = safeDecodeURIPart(queryMatch[1]);
      if (qDec && !/^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(qDec) && !/^https?:/i.test(qDec)) {
        const split = splitNameAndAddress(qDec);
        if (isGenericName(primaryName) && split.name) primaryName = split.name;
        if (!addressLine && split.address) addressLine = split.address;
      }
    }
  }

  const validCoords = (lat !== null && lng !== null && !isNaN(lat) && !isNaN(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180);
  if (validCoords && !mapUrl) {
    mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
  }

  const area = detectAreaFromText(addressLine) || detectAreaFromText(primaryName) || detectAreaFromText(nonUrlText);

  return {
    lat: validCoords ? lat : null,
    lng: validCoords ? lng : null,
    primaryName: safeDecodeURIPart(primaryName, false),
    addressLine: safeDecodeURIPart(addressLine, false),
    area: safeDecodeURIPart(area, false),
    mapUrl,
    isShortLink
  };
}

async function parseAndFillChargerFromMaps(rawInput, titleHint = '') {
  const statusEl = document.getElementById('chg-gmaps-status');
  const btn = document.getElementById('btn-parse-charger-gmaps');
  const raw = String(rawInput || '').trim();

  const setBtnBusy = (busy, label = 'Phân tích & Điền') => {
    if (!btn) return;
    btn.disabled = busy;
    const sp = btn.querySelector('span');
    if (sp) sp.textContent = label;
  };

  const setStatus = (msg, tone = 'info') => {
    if (!statusEl) return;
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
    shouldExpandShort: ({ lat, primaryName, addressLine, nonUrlText }) =>
      lat === null && !detectAreaFromText(addressLine || primaryName || nonUrlText),
    onExpanding: () => {
      setBtnBusy(true, 'Đang mở rộng liên kết...');
      setStatus('Đang tự động mở rộng liên kết Google Maps rút gọn để tìm khu vực...', 'info');
    }
  });

  let { lat, lng, primaryName, addressLine, area, mapUrl, isShortLink } = await enrichWithReverseGeocode(
    parsed,
    () => setBtnBusy(true, 'Đang tra địa điểm...')
  );

  setBtnBusy(false, 'Phân tích & Điền');

  // Populate form fields cleanly
  if (area) document.getElementById('chg-area').value = safeDecodeURIPart(area, false);
  if (primaryName) document.getElementById('chg-primary').value = safeDecodeURIPart(primaryName, false);
  if (addressLine) document.getElementById('chg-detail').value = safeDecodeURIPart(addressLine, false);
  if (mapUrl) document.getElementById('chg-mapurl').value = mapUrl;

  const foundParts = [];
  if (primaryName) foundParts.push('tên trạm');
  if (area) foundParts.push(`khu vực (${area})`);
  if (addressLine) foundParts.push('địa chỉ');
  if (lat !== null && lng !== null) foundParts.push(`tọa độ (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
  if (mapUrl) foundParts.push('đường dẫn bản đồ');

  if (!area && isShortLink) {
    setStatus(`Đã điền ${foundParts.join(', ')}. Google Maps chỉ gửi liên kết rút gọn không kèm địa chỉ nên không thể đọc khu vực tự động — bạn chạm 1 nút "Chọn nhanh" ngay dưới ô Khu vực nhé!`, 'warn');
    document.getElementById('chg-area')?.focus();
  } else if (!area && foundParts.length > 0) {
    setStatus(`Đã điền ${foundParts.join(', ')}, nhưng chưa xác định được Khu vực. Bạn chọn nhanh ngay bên dưới nhé.`, 'warn');
    document.getElementById('chg-area')?.focus();
  } else if (foundParts.length > 0) {
    setStatus(`✓ Đã tự điền: ${foundParts.join(', ')}. Bạn kiểm tra lại rồi bấm Lưu trạm sạc nhé.`, 'success');
  } else {
    setStatus('Chưa nhận diện được thông tin trạm sạc từ nội dung vừa dán. Bạn có thể nhập tay ở các ô bên dưới.', 'warn');
  }
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function parseGoogleMapsForCheckpoint(rawInput, onProgress, nameHint = '') {
  const raw = String(rawInput || '').trim();
  if (!raw) return { error: 'Vui lòng dán nội dung chia sẻ, đường dẫn Google Maps hoặc tọa độ (vĩ độ, kinh độ).' };

  const parsed = await parseGoogleMapsInput(raw, {
    onExpanding: () => {
      if (typeof onProgress === 'function') onProgress('Đang mở rộng liên kết Google Maps rút gọn...');
    }
  });

  let { lat, lng, primaryName, addressLine, area, mapUrl, isShortLink } = parsed;
  let coordSource = '';
  let coordApprox = false;

  const cleanHint = String(nameHint || '').replace(/^đích:\s*/i, '').trim();
  const usableHint = (cleanHint && !/^(xuất phát|đích đến)$/i.test(cleanHint)) ? cleanHint : '';
  const geoName = primaryName || usableHint;
  const geoArea = area || detectAreaFromText(usableHint);

  // Fallback: forward geocode from place name / address when short link did not yield coords
  if ((lat === null || lng === null) && (geoName || addressLine || geoArea)) {
    if (typeof onProgress === 'function') onProgress('Đang tìm tọa độ từ tên & địa chỉ điểm dừng...');
    const fwd = await forwardGeocodePlace(geoName, addressLine, geoArea);
    if (fwd) {
      lat = fwd.lat;
      lng = fwd.lng;
      coordSource = fwd.source || '';
      coordApprox = Boolean(fwd.approx);
      if (!mapUrl) mapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
    }
  }

  ({ primaryName, addressLine, area } = await enrichWithReverseGeocode(
    { lat, lng, primaryName, addressLine, area },
    () => {
      if (typeof onProgress === 'function') onProgress('Đang tra tên địa điểm từ tọa độ...');
    }
  ));

  if (lat === null && !primaryName && !mapUrl) {
    return { error: 'Không tìm thấy tọa độ hoặc đường dẫn Google Maps hợp lệ. Hãy dán đoạn chia sẻ từ Google Maps, đường dẫn đầy đủ hoặc cặp tọa độ (VD: 15.1135, 108.8102).' };
  }

  return {
    lat,
    lng,
    placeName: safeDecodeURIPart(primaryName, false),
    addressLine: safeDecodeURIPart(addressLine, false),
    area: safeDecodeURIPart(area, false),
    mapUrl,
    isShortLink,
    coordSource,
    coordApprox
  };
}

async function fetchRoadDistanceKmAndMins(lat1, lng1, lat2, lng2) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      if (data.routes && data.routes[0]) {
        const km = Math.round(data.routes[0].distance / 1000);
        const mins = Math.round(data.routes[0].duration / 60);
        return { km, mins, source: 'đường bộ thực tế' };
      }
    }
  } catch (e) {
    // Fallback to Haversine road estimate below
  }
  const straight = haversineKm(lat1, lng1, lat2, lng2);
  const km = Math.round(straight * 1.22);
  const mins = Math.max(5, Math.round((km / 72) * 60));
  return { km, mins, source: 'ước tính theo tọa độ' };
}
