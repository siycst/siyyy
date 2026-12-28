/* SIYYY GLOBE 实时数据代理（Cloudflare Worker）
 * 免 API Key：ADS-B 实时位置 adsb.lol + 航线库 adsbdb + 实况天气 Open-Meteo
 * 用法 A（并入现有 Static Assets Worker）：把本文件内容粘到现有 Worker 代码后，
 *   删掉末尾 export default 行，并在现有 fetch 入口最前面加：
 *     var url = new URL(request.url);
 *     if (url.pathname.startsWith('/api/')) return handleApi(request, env);
 * 用法 B（独立 API Worker）：全文直接部署，绑定 api.siyyy.xyz，
 *   并把 tools/globe/index.html 里的 API_BASE 改为 'https://api.siyyy.xyz'
 */
'use strict';

var CN_ISOS = { CN: 1, HK: 1, MO: 1, TW: 1 }; // 中国境内（含中国香港、中国澳门、中国台湾）
var ADsbPoints = [
  [39.90, 116.41, 250], // 北京
  [31.23, 121.47, 250], // 上海
  [23.13, 113.26, 250]  // 广州
];
var CITIES = [
  ['PEK', 39.90, 116.41], ['PVG', 31.23, 121.47], ['HKG', 22.32, 114.17],
  ['HND', 35.55, 139.78], ['SIN', 1.35, 103.82], ['DXB', 25.25, 55.36],
  ['LHR', 51.47, -0.45], ['JFK', 40.64, -73.78], ['SYD', -33.94, 151.18]
];
var TTL_FLIGHTS = 600; // adsb.lol 免费 500 次/天/IP：3 点 × 144 轮 = 432 次/天
var TTL_ROUTES = 86400;
var TTL_WEATHER = 600;

function json(data, status, ttl) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': 'public, max-age=' + (ttl || 60)
    }
  });
}

/* 边缘缓存优先，本地环境回退内存缓存 */
var mem = new Map();
async function cached(key, ttl, fn) {
  var now = Date.now();
  var m = mem.get(key);
  if (m && now - m.t < ttl * 1000) return m.v;
  var cache = typeof caches !== 'undefined' ? caches.default : null;
  var ck = null;
  if (cache) {
    ck = new Request('https://siyyy.xyz/__cache__/' + key);
    var hit = await cache.match(ck);
    if (hit) {
      try { var hv = await hit.json(); mem.set(key, { t: now, v: hv }); return hv; } catch (e) {}
    }
  }
  var val = await fn();
  mem.set(key, { t: now, v: val });
  if (cache && ck) {
    var res = json(val, 200, ttl);
    try { await cache.put(ck, res); } catch (e) {}
  }
  return val;
}

async function getJson(url, timeoutMs) {
  var res = await fetch(url, {
    headers: {
      'user-agent': 'SIYYY-GLOBE/1.0',
      'accept': 'application/json'
    },
    signal: AbortSignal.timeout(timeoutMs || 8000)
  });
  if (!res.ok) throw new Error('upstream ' + res.status);
  return res.json();
}

/* 并发受限地查 adsbdb 航线库 */
async function mapLimit(list, limit, fn) {
  var out = new Array(list.length), idx = 0;
  async function worker() {
    while (idx < list.length) {
      var i = idx++;
      try { out[i] = await fn(list[i]); } catch (e) { out[i] = null; }
    }
  }
  var ps = [];
  for (var k = 0; k < Math.min(limit, list.length); k++) ps.push(worker());
  await Promise.all(ps);
  return out;
}

async function lookupRoute(callsign) {
  return cached('route:' + callsign, TTL_ROUTES, async function () {
    try {
      var d = await getJson('https://api.adsbdb.com/v0/callsign/' + encodeURIComponent(callsign), 6000);
      var fr = d && d.response && d.response.flightroute;
      if (!fr || !fr.origin || !fr.destination) return null;
      var o = fr.origin, t = fr.destination;
      if (!o.country_iso_name || !t.country_iso_name) return null;
      return {
        no: fr.callsign_iata || callsign,
        airline: (fr.airline && fr.airline.name) || '',
        from: o.iata_code || o.icao_code || o.municipality || '',
        to: t.iata_code || t.icao_code || t.municipality || '',
        fromCity: o.municipality || o.name || '',
        toCity: t.municipality || t.name || '',
        fromLat: o.latitude, fromLng: o.longitude,
        toLat: t.latitude, toLng: t.longitude,
        fromIso: o.country_iso_name, toIso: t.country_iso_name
      };
    } catch (e) { return null; }
  });
}

async function flightsData() {
  return cached('flights:v1', TTL_FLIGHTS, async function () {
    var sets = await Promise.allSettled(ADsbPoints.map(function (p) {
      return getJson('https://api.adsb.lol/v2/point/' + p[0] + '/' + p[1] + '/' + p[2], 9000);
    }));
    var byCallsign = {};
    sets.forEach(function (s) {
      if (s.status !== 'fulfilled') return;
      var ac = s.value && s.value.ac;
      if (!Array.isArray(ac)) return;
      ac.forEach(function (a) {
        var cs = String(a.flight || '').trim().replace(/\s+/g, '');
        if (!cs || typeof a.lat !== 'number' || typeof a.lon !== 'number') return;
        if (a.alt_baro === 'ground') return;
        var alt = typeof a.alt_baro === 'number' ? Math.round(a.alt_baro * 0.3048) : null;
        var spd = typeof a.gs === 'number' ? Math.round(a.gs * 1.852) : null;
        var prev = byCallsign[cs];
        if (!prev || (alt || 0) > (prev.alt || 0)) {
          byCallsign[cs] = {
            callsign: cs, hex: a.hex || '', lat: a.lat, lng: a.lon,
            alt: alt, gs: spd, track: typeof a.track === 'number' ? a.track : null,
            type: a.t || a.r || ''
          };
        }
      });
    });
    var all = Object.keys(byCallsign).map(function (k) { return byCallsign[k]; });
    var routes = await mapLimit(all, 6, function (a) { return lookupRoute(a.callsign); });
    var out = [];
    all.forEach(function (a, i) {
      var r = routes[i];
      if (!r) return;
      // 只要中国境内出发 → 境外到达
      if (!CN_ISOS[r.fromIso] || CN_ISOS[r.toIso]) return;
      if (typeof r.fromLat !== 'number' || typeof r.toLat !== 'number') return;
      out.push({
        id: a.callsign,
        no: r.no,
        callsign: a.callsign,
        airline: r.airline,
        from: r.from, to: r.to,
        fromCity: r.fromCity, toCity: r.toCity,
        fromLat: r.fromLat, fromLng: r.fromLng,
        toLat: r.toLat, toLng: r.toLng,
        lat: a.lat, lng: a.lng,
        alt: a.alt, gs: a.gs, track: a.track,
        type: a.type
      });
    });
    out.sort(function (a, b) { return (b.alt || 0) - (a.alt || 0); });
    return {
      source: 'ADS-B (adsb.lol) + adsbdb',
      updated: Math.floor(Date.now() / 1000),
      flights: out.slice(0, 40)
    };
  });
}

var WMO = [
  [0, '晴', '☀'], [1, '大体晴朗', '☀'], [2, '局部多云', '⛅'], [3, '阴', '☁'],
  [45, '雾', '🌫'], [48, '冻雾', '🌫'], [51, '轻毛毛雨', '🌦'], [53, '毛毛雨', '🌦'],
  [55, '浓毛毛雨', '🌦'], [56, '冻毛毛雨', '🌦'], [57, '强冻毛毛雨', '🌦'],
  [61, '小雨', '🌧'], [63, '中雨', '🌧'], [65, '大雨', '🌧'],
  [66, '冻雨', '🌧'], [67, '强冻雨', '🌧'], [71, '小雪', '❄'], [73, '中雪', '❄'],
  [75, '大雪', '❄'], [77, '雪粒', '❄'], [80, '小阵雨', '🌦'], [81, '阵雨', '🌦'],
  [82, '强阵雨', '🌦'], [85, '阵雪', '❄'], [86, '强阵雪', '❄'],
  [95, '雷阵雨', '⛈'], [96, '雷阵雨伴冰雹', '⛈'], [99, '强雷暴伴冰雹', '⛈']
];
function wmo(code) {
  for (var i = 0; i < WMO.length; i++) if (WMO[i][0] === code) return { cond: WMO[i][1], icon: WMO[i][2] };
  return { cond: '多云', icon: '⛅' };
}
function windDesc(deg, ms) {
  var dirs = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
  var d = dirs[Math.round(((deg || 0) % 360) / 45) % 8];
  var lv = ms < 0.3 ? 0 : ms < 1.6 ? 1 : ms < 3.4 ? 2 : ms < 5.5 ? 3 : ms < 8 ? 4
    : ms < 10.8 ? 5 : ms < 13.9 ? 6 : ms < 17.2 ? 7 : ms < 20.8 ? 8 : ms < 24.5 ? 9 : 10;
  return d + ' ' + lv + ' 级';
}

async function weatherData() {
  return cached('weather:v1', TTL_WEATHER, async function () {
    var lat = CITIES.map(function (c) { return c[1]; }).join(',');
    var lng = CITIES.map(function (c) { return c[2]; }).join(',');
    var d = await getJson(
      'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lng +
      '&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m&timezone=auto', 9000
    );
    var arr = Array.isArray(d) ? d : [d];
    var list = arr.map(function (item, i) {
      var cur = item && item.current || {};
      var w = wmo(cur.weather_code);
      return {
        id: 'w' + i,
        city: CITIES[i][0],
        t: Math.round(cur.temperature_2m) + '°',
        cond: w.cond,
        icon: w.icon,
        wind: windDesc(cur.wind_direction_10m, cur.wind_speed_10m),
        updated: cur.time || ''
      };
    });
    return { source: 'Open-Meteo', updated: Math.floor(Date.now() / 1000), weather: list };
  });
}

async function handleApi(request, env) {
  var url = new URL(request.url);
  try {
    if (url.pathname === '/api/flights' || url.pathname === '/flights') {
      return json(await flightsData());
    }
    if (url.pathname === '/api/weather' || url.pathname === '/weather') {
      return json(await weatherData());
    }
    return json({ error: 'not found' }, 404, 30);
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 502, 15);
  }
}

export default { fetch: handleApi };
