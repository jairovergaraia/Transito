'use strict';
/* =========================================================
   VÍA CLARA · Mapas y sitios de referencia
   ---------------------------------------------------------
   Autor   : Jairo Vergara De La Ossa · Versión 1.0.0
   Lenguaje: JavaScript + Leaflet 1.9.4 (incluido en la app)
   Mapa base: OpenStreetMap. Sitios cercanos: API pública Overpass
   (datos abiertos de OpenStreetMap), consultados alrededor de la
   ubicación del usuario y guardados en caché 24 horas para ahorrar datos.
   ========================================================= */
const MapKit = (() => {
  /** Ubicación de ejemplo cuando no hay GPS: centro de Sincelejo (Sucre). */
  const DEFAULT = { lat: 9.3047, lng: -75.3978, label: 'Sincelejo (ubicación de ejemplo)' };
  const OVERPASS = 'https://overpass-api.de/api/interpreter';

  /**
   * Capas de sitios de referencia. q(r) arma la consulta Overpass alrededor de (LAT,LNG);
   * is(tags) reconoce a qué capa pertenece cada resultado.
   */
  const LAYERS = {
    transito:    { name: 'Organismos de tránsito', icon: '🏛️', color: '#0b3d91', r: 15000, q: r => `nwr["name"~"tr[aá]nsito|movilidad",i]["highway"!~"."]["public_transport"!~"."](around:${r},LAT,LNG);`, is: t => /tr[aá]nsito|movilidad/i.test(t.name || '') && !t.highway },
    alcaldia:    { name: 'Alcaldías', icon: '🏢', color: '#37474f', r: 15000, q: r => `nwr["amenity"="townhall"](around:${r},LAT,LNG);`, is: t => t.amenity === 'townhall' },
    policia:     { name: 'Policía', icon: '👮', color: '#155d27', r: 6000, q: r => `nwr["amenity"="police"](around:${r},LAT,LNG);`, is: t => t.amenity === 'police' },
    cda:         { name: 'Centros de diagnóstico (CDA)', icon: '🔧', color: '#b23c00', r: 20000, q: r => `nwr["amenity"="vehicle_inspection"](around:${r},LAT,LNG);nwr["name"~"^CDA|diagn[oó]stico automotor",i](around:${r},LAT,LNG);`, is: t => t.amenity === 'vehicle_inspection' || /^CDA|diagn[oó]stico automotor/i.test(t.name || '') },
    hospital:    { name: 'Hospitales y clínicas', icon: '🏥', color: '#b00020', r: 6000, q: r => `nwr["amenity"~"^(hospital|clinic)$"](around:${r},LAT,LNG);`, is: t => /^(hospital|clinic)$/.test(t.amenity || '') },
    colegio:     { name: 'Colegios (zona 30 km/h)', icon: '🏫', color: '#6a1b9a', r: 2500, q: r => `nwr["amenity"~"^(school|kindergarten)$"](around:${r},LAT,LNG);`, is: t => /^(school|kindergarten)$/.test(t.amenity || '') },
    parqueadero: { name: 'Parqueaderos', icon: '🅿️', color: '#1565c0', r: 2500, q: r => `nwr["amenity"="parking"](around:${r},LAT,LNG);`, is: t => t.amenity === 'parking' },
    gasolinera:  { name: 'Estaciones de servicio', icon: '⛽', color: '#00695c', r: 5000, q: r => `nwr["amenity"="fuel"](around:${r},LAT,LNG);`, is: t => t.amenity === 'fuel' },
    camara:      { name: 'Cámaras de velocidad', icon: '📷', color: '#4a148c', r: 15000, q: r => `node["highway"="speed_camera"](around:${r},LAT,LNG);`, is: t => t.highway === 'speed_camera' },
    semaforo:    { name: 'Semáforos', icon: '🚦', color: '#b00020', r: 1500, q: r => `node["highway"="traffic_signals"](around:${r},LAT,LNG);`, is: t => t.highway === 'traffic_signals' },
    pare:        { name: 'Señales de PARE', icon: '🛑', color: '#b00020', r: 1500, q: r => `node["highway"="stop"](around:${r},LAT,LNG);`, is: t => t.highway === 'stop' },
    ceda:        { name: 'Ceda el paso y glorietas', icon: '🔻', color: '#b23c00', r: 2500, q: r => `node["highway"="give_way"](around:${r},LAT,LNG);way["junction"="roundabout"](around:${r},LAT,LNG);`, is: t => t.highway === 'give_way' || t.junction === 'roundabout' },
    cebra:       { name: 'Pasos peatonales', icon: '🚸', color: '#111827', r: 1200, q: r => `node["highway"="crossing"](around:${r},LAT,LNG);`, is: t => t.highway === 'crossing' },
    peatonal:    { name: 'Vías peatonales y puentes', icon: '🚶', color: '#2e7d32', r: 2500, q: r => `way["highway"="pedestrian"](around:${r},LAT,LNG);way["highway"="footway"]["bridge"="yes"](around:${r},LAT,LNG);`, is: t => t.highway === 'pedestrian' || (t.highway === 'footway' && t.bridge === 'yes') },
    ciclorruta:  { name: 'Ciclorrutas', icon: '🚲', color: '#2a9d8f', r: 3000, q: r => `way["highway"="cycleway"](around:${r},LAT,LNG);`, is: t => t.highway === 'cycleway' },
    taxi:        { name: 'Paraderos de taxi', icon: '🚕', color: '#8d6e00', r: 3000, q: r => `nwr["amenity"="taxi"](around:${r},LAT,LNG);`, is: t => t.amenity === 'taxi' },
    autoescuela: { name: 'Escuelas de conducción (CEA)', icon: '🎓', color: '#5d4037', r: 15000, q: r => `nwr["amenity"="driving_school"](around:${r},LAT,LNG);`, is: t => t.amenity === 'driving_school' }
  };

  /** Traduce las etiquetas OSM usadas en normas.json a capas del mapa. */
  const TAG2LAYER = {
    'office=government': 'transito', 'amenity=townhall': 'alcaldia', 'amenity=police': 'policia', 'amenity=vehicle_inspection': 'cda',
    'amenity=hospital': 'hospital', 'amenity=clinic': 'hospital', 'amenity=school': 'colegio', 'amenity=kindergarten': 'colegio',
    'amenity=parking': 'parqueadero', 'amenity=fuel': 'gasolinera', 'highway=speed_camera': 'camara', 'highway=traffic_signals': 'semaforo',
    'highway=stop': 'pare', 'highway=give_way': 'ceda', 'junction=roundabout': 'ceda', 'highway=crossing': 'cebra', 'highway=pedestrian': 'peatonal',
    'man_made=bridge': 'peatonal', 'highway=cycleway': 'ciclorruta', 'amenity=taxi': 'taxi', 'amenity=driving_school': 'autoescuela'
  };
  function layersFor(tags) { return [...new Set((tags || []).map(t => TAG2LAYER[t]).filter(Boolean))]; }

  /** Distancia en metros entre dos coordenadas (fórmula de Haversine). */
  function dist(a, b) {
    const R = 6371000, toR = x => x * Math.PI / 180;
    const dLa = toR(b.lat - a.lat), dLo = toR(b.lng - a.lng);
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLo / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function fmtDist(m) { return m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km'; }

  /** Ubicación actual con permiso del usuario; si no hay, usa la de ejemplo. */
  let last = null;
  function locate() {
    return new Promise(res => {
      if (!navigator.geolocation) return res(Object.assign({ real: false }, DEFAULT));
      navigator.geolocation.getCurrentPosition(
        p => { last = { lat: p.coords.latitude, lng: p.coords.longitude, real: true, label: 'Tu ubicación' }; res(last); },
        () => res(last || Object.assign({ real: false }, DEFAULT)),
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
    });
  }

  /** Consulta los sitios de las capas pedidas alrededor de (lat,lng). Usa caché local de 24 h. */
  async function pois(keys, at) {
    keys = keys.filter(k => LAYERS[k]);
    if (!keys.length) return [];
    const ck = 'via.poi.' + keys.sort().join(',') + '@' + at.lat.toFixed(2) + ',' + at.lng.toFixed(2);
    try { const c = JSON.parse(localStorage.getItem(ck) || 'null'); if (c && Date.now() - c.t < 864e5) return c.v; } catch (e) { }
    const body = keys.map(k => LAYERS[k].q(LAYERS[k].r)).join('').replace(/LAT/g, at.lat.toFixed(5)).replace(/LNG/g, at.lng.toFixed(5));
    const q = `[out:json][timeout:20];(${body});out center 80;`;
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 22000);
    const r = await fetch(OVERPASS, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
    clearTimeout(tm);
    if (!r.ok) throw new Error('Servicio de mapas no disponible (' + r.status + ')');
    const j = await r.json();
    const out = [];
    for (const e of j.elements || []) {
      const lat = e.lat != null ? e.lat : e.center && e.center.lat, lng = e.lon != null ? e.lon : e.center && e.center.lon;
      if (lat == null) continue;
      const t = e.tags || {};
      const layer = keys.find(k => LAYERS[k].is(t));
      if (!layer) continue;
      out.push({ lat, lng, layer, name: t.name || LAYERS[layer].name.replace(/s$/, ''), addr: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), d: dist(at, { lat, lng }) });
    }
    out.sort((a, b) => a.d - b.d);
    const v = out.slice(0, 60);
    try { localStorage.setItem(ck, JSON.stringify({ t: Date.now(), v })); } catch (e) { }
    return v;
  }

  /** Crea un mapa Leaflet con el mapa base de OpenStreetMap. */
  function create(el, at, zoom) {
    const m = L.map(el, { zoomControl: true, attributionControl: true }).setView([at.lat, at.lng], zoom || 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© colaboradores de OpenStreetMap' }).addTo(m);
    L.circleMarker([at.lat, at.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#1565c0', fillOpacity: 1 }).addTo(m).bindPopup(at.label || 'Tu ubicación');
    return m;
  }
  function icon(layer) {
    const L0 = LAYERS[layer];
    return L.divIcon({ className: '', html: `<div class="pin" style="background:${L0.color}">${L0.icon}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] });
  }
  /** Agrega marcadores con ventana emergente (nombre, distancia y «Cómo llegar»). */
  function addPois(map, list, esc) {
    const g = L.layerGroup().addTo(map);
    list.forEach(p => L.marker([p.lat, p.lng], { icon: icon(p.layer) }).addTo(g)
      .bindPopup(`<b>${esc(p.name)}</b><br>${esc(LAYERS[p.layer].name)} · ${fmtDist(p.d)}<br><a href="#" data-geo="${p.lat},${p.lng}" data-name="${esc(p.name)}">Cómo llegar</a>`));
    return g;
  }

  return { DEFAULT, LAYERS, layersFor, locate, pois, create, addPois, fmtDist, dist };
})();
