'use strict';
/* =========================================================
   VÍA CLARA · Aplicación (interfaz y lógica)
   ---------------------------------------------------------
   Proyecto : VÍA CLARA – Código Nacional de Tránsito de Colombia ilustrado
   Autor    : Jairo Vergara De La Ossa
   Versión  : 1.0.0 (compilación 1)
   Lenguaje : JavaScript (ES2017) + HTML5 + CSS3, dentro de una app Android en Kotlin
   Pantallas: Inicio, Situaciones (detalle con ilustración incorrecto/correcto,
              sanción, cómo subsanar y mapa), Mapa, Multas, Normas,
              Actualizar normas y Acerca de.
   ========================================================= */
const APP = { name: 'VÍA CLARA', version: '1.0.0', build: 1, author: 'Jairo Vergara De La Ossa', languages: ['Kotlin (Android nativo)', 'JavaScript', 'HTML5', 'CSS3'] };
/** Puente nativo con Android (null si se abre en un navegador). */
const Bridge = window.ViaClaraAndroid || null;

/* ---------------- utilidades ---------------- */
const $ = s => document.querySelector(s);
/** Escapa texto antes de insertarlo como HTML (los datos pueden venir de una actualización). */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COP = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
function store(k, v) { try { localStorage.setItem('via.' + k, JSON.stringify(v)); } catch (e) { } }
function restore(k, d) { try { const v = localStorage.getItem('via.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
let toastT = 0;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800); }

/* ---------------- datos normativos ---------------- */
/** Base integrada en la app (index.html) y, si existe, la actualizada y verificada por Android. */
const BUILTIN = JSON.parse(document.getElementById('normas').textContent);
let D = BUILTIN, dataSource = 'integrada';
function loadData() {
  D = BUILTIN; dataSource = 'integrada';
  if (Bridge && Bridge.getData) {
    try { const s = Bridge.getData(); if (s) { const j = JSON.parse(s); if (j && j.situaciones && j.version > BUILTIN.version) { D = j; dataSource = 'actualizada'; } } } catch (e) { }
  }
}
/** Valor en pesos de una cantidad de UVB con la UVB vigente en los datos. */
const pesos = uvb => Math.round(uvb * D.uvb.valor);
function tipo(t) { return D.tipos[t] || D.tipos.VAR; }
function fineOf(s) { const t = tipo(s.tipo); return t.uvb ? pesos(t.uvb) : 0; }
function sit(id) { return D.situaciones.find(s => s.id === id); }

/* ---------------- navegación ---------------- */
const navStack = [];
let current = null;
/** Muestra una pantalla. push=false cuando se vuelve atrás. */
function go(name, arg, push) {
  if (push !== false && current) navStack.push(current);
  current = { name, arg };
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === name || (name === 'detalle' && b.dataset.go === 'situaciones') || (['normas', 'actualizar', 'acerca'].includes(name) && b.dataset.go === 'mas')));
  $('#btnBack').hidden = !navStack.length || ['inicio'].includes(name);
  const v = $('#view'); v.scrollTop = 0;
  if (window._mapObjs) { window._mapObjs.forEach(m => m.remove()); window._mapObjs = []; }
  (SCREENS[name] || SCREENS.inicio)(v, arg);
  v.focus({ preventScroll: true });
}
function back() { if (!navStack.length) return false; const p = navStack.pop(); go(p.name, p.arg, false); return true; }
/** Botón Atrás de Android: devuelve true si la app lo manejó. */
window.viaBack = () => back();

/* ---------------- componentes ---------------- */
function badges(s) {
  const t = tipo(s.tipo);
  return `<div class="badges"><span class="badge code">${esc(s.codigo)}</span><span class="badge t-${esc(s.tipo)}">${esc(t.nombre)}</span></div>`;
}
/** Imagen de la situación (WebP integrado); si no existe, se dibuja la escena en vivo. */
function illus(s, k, cls) {
  return `<img class="${cls}" loading="lazy" alt="${k === 'mal' ? 'Incumplimiento' : 'Forma correcta'}: ${esc(s.titulo)}" src="img/${encodeURIComponent(s.id)}_${k}.webp" data-sid="${esc(s.id)}" data-k="${k}" onerror="window.drawFallback(this)">`;
}
window.drawFallback = img => {
  const s = sit(img.dataset.sid); if (!s || !s.escena) return;
  const c = document.createElement('canvas'); c.width = 640; c.height = 400; c.className = img.className;
  Scenes.draw(c.getContext('2d'), 640, 400, s.escena[img.dataset.k], img.dataset.k === 'bien');
  img.replaceWith(c);
};
function sitCard(s) {
  const f = fineOf(s);
  return `<button class="sit" data-sit="${esc(s.id)}">${illus(s, 'mal', '')}<div class="b"><div class="t">${esc(s.titulo)}</div>${badges(s)}<div class="small mut" style="margin-top:6px">${f ? 'Multa 2026: <span class="money" style="color:var(--ink)">' + COP.format(f) + '</span>' : esc(tipo(s.tipo).detalle)}</div></div></button>`;
}
function bindSitCards(root) { root.querySelectorAll('[data-sit]').forEach(b => b.onclick = () => go('detalle', b.dataset.sit)); }
const CAT_ICON = { 'Velocidad': '🏎️', 'Semáforos y señales': '🚦', 'Seguridad en el vehículo': '🪢', 'Motociclistas': '🏍️', 'Estacionamiento': '🅿️', 'Restricciones': '📅', 'Documentos': '📄', 'Maniobras': '↩️', 'Peatones': '🚶', 'Alcohol': '🍺', 'Fotodetección': '📷', 'Bicicletas y patinetas': '🛴' };

/* ---------------- pantallas ---------------- */
const SCREENS = {
  /** Inicio: búsqueda, categorías, valores del año, velocidades y novedades. */
  inicio(v) {
    const cats = [...new Set(D.situaciones.map(s => s.categoria))];
    v.innerHTML = `<div class="wrap">
      <div class="hero"><div><h2>Conoce la norma, evita la multa</h2><p>${D.situaciones.length} situaciones ilustradas del Código Nacional de Tránsito (Ley 769 de 2002 y sus reformas), con cómo subsanar cada infracción.</p></div><div class="big">🚸</div></div>
      <div class="search"><input id="q" type="search" placeholder="Buscar: casco, SOAT, C29, pico y placa…" aria-label="Buscar"><button class="btn" id="qGo">Buscar</button></div>
      <h3>Categorías</h3>
      <div class="cats">${cats.map(c => `<button class="cat" data-cat="${esc(c)}"><span class="ci">${CAT_ICON[c] || '📘'}</span>${esc(c)}</button>`).join('')}</div>
      <h3>Valores de las multas ${D.uvb.anio}</h3>
      <div class="card"><table><tr><th>Tipo</th><th>Para</th><th class="r">Valor</th></tr>
        ${['A', 'B', 'C', 'D', 'E'].map(k => `<tr><td><span class="badge t-${k}">${k}</span></td><td>${esc(D.tipos[k].detalle)}</td><td class="r"><b>${COP.format(pesos(D.tipos[k].uvb))}</b></td></tr>`).join('')}
      </table><p class="small mut">UVB ${D.uvb.anio}: ${COP.format(D.uvb.valor)} · ${esc(D.uvb.fuente)}. Con curso y pago oportuno puede pagar el 50% o el 75%.</p></div>
      <h3>Velocidades máximas</h3>
      <div class="card"><table>${D.velocidades.map(x => `<tr><td>${x.icono}</td><td>${esc(x.via)}</td><td class="r"><b>${x.kmh} km/h</b></td></tr>`).join('')}</table><p class="small mut">Art. 106 y 107 de la Ley 769 de 2002, modificados por la Ley 2251 de 2022. La autoridad local puede fijar límites menores con señales.</p></div>
      <h3>Novedades normativas</h3>
      <div class="card">${D.novedades.map(n => `<p><b>${esc(n.fecha)}</b> · ${esc(n.texto)}</p>`).join('')}<button class="btn alt" id="toUpd">🔄 Buscar actualización de normas</button></div>
      <div class="panel warn small">${esc(D.nota)}</div></div>`;
    const run = () => go('situaciones', { q: $('#q').value });
    $('#qGo').onclick = run; $('#q').onkeydown = e => { if (e.key === 'Enter') run(); };
    v.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => go('situaciones', { cat: b.dataset.cat }));
    $('#toUpd').onclick = () => go('actualizar');
  },

  /** Lista de situaciones con filtros por categoría y búsqueda. */
  situaciones(v, arg) {
    arg = arg || {};
    const cats = ['Todas', ...new Set(D.situaciones.map(s => s.categoria))];
    let cat = arg.cat || 'Todas', q = (arg.q || '').trim();
    v.innerHTML = `<div class="wrap"><h2>Situaciones ilustradas</h2>
      <div class="search"><input id="q" type="search" value="${esc(q)}" placeholder="Buscar por tema o código" aria-label="Buscar"></div>
      <div class="row" id="cats" style="margin-bottom:12px"></div><div class="list" id="list"></div></div>`;
    const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const draw = () => {
      $('#cats').innerHTML = cats.map(c => `<button class="chip ${c === cat ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
      $('#cats').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cat = b.dataset.c; draw(); });
      const qq = norm(q);
      const list = D.situaciones.filter(s => (cat === 'Todas' || s.categoria === cat) && (!qq || norm([s.titulo, s.codigo, s.categoria, s.actor, s.oficial, s.incumplimiento].join(' ')).includes(qq)));
      $('#list').innerHTML = list.length ? list.map(sitCard).join('') : '<p class="mut">No hay resultados. Pruebe con otra palabra.</p>';
      bindSitCards($('#list'));
    };
    $('#q').oninput = e => { q = e.target.value; draw(); };
    draw();
  },

  /** Detalle: ilustración incorrecto/correcto, norma, sanción, cómo subsanar y mapa. */
  detalle(v, id) {
    const s = sit(id); if (!s) return SCREENS.inicio(v);
    const t = tipo(s.tipo), f = fineOf(s);
    const alc = s.tipo === 'ALC' ? `<div class="panel bad"><b>Sin descuento:</b> estas multas se pagan completas (no aplica el art. 136).</div><div class="scroll"><table class="alc"><tr><th>Grado</th><th class="r">1.ª vez</th><th class="r">2.ª vez</th><th class="r">3.ª vez</th></tr>${D.alcohol.grados.map(g => `<tr><td>${esc(g.grado)}<br><small class="mut">Suspensión: ${esc(g.suspension)}</small></td>${g.uvb.map(u => `<td class="r">${COP.format(pesos(u))}</td>`).join('')}</tr>`).join('')}</table></div><p class="small">${esc(D.alcohol.negarse)} ${esc(D.alcohol.nota)}</p><p class="small mut">${esc(D.alcohol.fuente)}</p>` : '';
    v.innerHTML = `<div class="wrap">
      <h2>${esc(s.titulo)}</h2>${badges(s)}
      <div class="seg" style="margin-top:12px"><button class="bad on" data-k="mal">✘ Incumplimiento</button><button class="ok" data-k="bien">✔ Lo correcto</button></div>
      <div id="ill">${illus(s, 'mal', 'illus')}</div>
      <div class="panel bad"><h3>🚫 Así se incumple</h3>${esc(s.incumplimiento)}</div>
      <div class="panel ok"><h3>✅ Así se cumple</h3>${esc(s.correcto)}</div>
      <div class="panel info"><h3>📜 Qué dice la norma</h3><p style="margin:0 0 6px">“${esc(s.oficial)}”</p><small class="mut">${esc(s.norma)} · Actor: ${esc(s.actor)}</small></div>
      <h3>💰 Sanción ${D.uvb.anio}</h3>
      ${f && s.tipo !== 'ALC' ? `<div class="fine"><div><small>Valor total</small><b>${COP.format(f)}</b><small>${t.uvb} UVB</small></div><div><small>Con curso, días 1 a 5</small><b>${COP.format(Math.round(f * 0.5))}</b><small>50%</small></div><div><small>Con curso, días 6 a 20</small><b>${COP.format(Math.round(f * 0.75))}</b><small>75%</small></div></div>` : ''}
      ${alc}
      <div class="card" style="margin-top:10px"><b>Medidas:</b><ul style="margin:6px 0 0">${s.medidas.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>
      <h3>🛠️ Cómo subsanar la infracción</h3>
      <div class="card"><ol class="steps">${s.subsanar.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
      <h3>🗺️ Dónde aplica y sitios de referencia</h3>
      <p class="mut small" id="mapTxt">${esc(s.mapa.texto)}</p>
      <div class="mapbox" id="m1"></div>
      <div id="poiList" class="card" style="margin-top:10px"><span class="mut">Buscando sitios cercanos…</span></div>
      <div class="row"><button class="btn acc" id="calc">🧮 Calcular mi pago</button><button class="btn alt" id="bigMap">🗺️ Abrir en el mapa</button></div>
    </div>`;
    v.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
      v.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
      $('#ill').innerHTML = illus(s, b.dataset.k, 'illus');
    });
    $('#calc').onclick = () => go('multas', { id: s.id });
    const keys = [...new Set([...MapKit.layersFor(s.mapa.tags), ...MapKit.layersFor(s.mapa.subsanarTags)])];
    $('#bigMap').onclick = () => go('mapa', { layers: keys });
    showMap('m1', keys, '#poiList', 6);
  },

  /** Mapa grande con capas de sitios de referencia. */
  mapa(v, arg) {
    const sel = new Set((arg && arg.layers) || restore('layers', ['transito', 'policia', 'cda']));
    v.innerHTML = `<div class="wrap"><h2>Mapa de referencia</h2>
      <div class="row scroll" id="lay" style="margin-bottom:10px"></div>
      <div class="mapbox" id="bigmap"></div>
      <div class="row" style="margin-top:10px"><button class="btn" id="reload">📍 Usar mi ubicación</button></div>
      <div id="poiList" class="card" style="margin-top:10px"></div>
      <p class="small mut">Datos del mapa: © colaboradores de OpenStreetMap. Los sitios dependen de lo que la comunidad haya registrado; confirme horarios y direcciones con cada entidad.</p></div>`;
    const draw = () => {
      $('#lay').innerHTML = Object.entries(MapKit.LAYERS).map(([k, L0]) => `<button class="chip ${sel.has(k) ? 'on' : ''}" data-l="${k}">${L0.icon} ${esc(L0.name)}</button>`).join('');
      $('#lay').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { sel.has(b.dataset.l) ? sel.delete(b.dataset.l) : sel.add(b.dataset.l); store('layers', [...sel]); draw(); showMap('bigmap', [...sel], '#poiList', 25); });
    };
    draw();
    $('#reload').onclick = () => showMap('bigmap', [...sel], '#poiList', 25);
    showMap('bigmap', [...sel], '#poiList', 25);
  },

  /** Calculadora de multas con descuentos del artículo 136. */
  multas(v, arg) {
    let id = (arg && arg.id) || restore('calcSit', D.situaciones[0].id), plazo = 'p5', foto = false;
    v.innerHTML = `<div class="wrap"><h2>Calculadora de multas</h2>
      <div class="card"><label for="selS"><b>Infracción</b></label><select id="selS">${D.situaciones.map(s => `<option value="${esc(s.id)}" ${s.id === id ? 'selected' : ''}>${esc(s.codigo)} · ${esc(s.titulo)}</option>`).join('')}</select>
      <h3>¿Cómo le llegó el comparendo?</h3><div class="row" id="modo"></div>
      <h3>¿Cuándo va a pagar?</h3><div class="row" id="pl"></div></div>
      <div id="res"></div>
      <div class="card small">${D.descuentos.map(x => `<p>• ${esc(x)}</p>`).join('')}</div></div>`;
    const draw = () => {
      store('calcSit', id);
      const s = sit(id), f = fineOf(s), alc = s.tipo === 'ALC';
      $('#modo').innerHTML = [['vía', false, '👮 En la vía'], ['foto', true, '📷 Fotomulta']].map(([k, val, l]) => `<button class="chip ${foto === val ? 'on' : ''}" data-m="${k}">${l}</button>`).join('');
      const opts = foto ? [['p5', 'Hasta 11 días hábiles desde la notificación, con curso'], ['p20', 'Después, dentro del plazo, con curso'], ['tarde', 'Sin curso o fuera de plazo']] : [['p5', 'Días 1 a 5 hábiles, con curso'], ['p20', 'Días 6 a 20 hábiles, con curso'], ['tarde', 'Sin curso o después del día 20']];
      $('#pl').innerHTML = opts.map(([k, l]) => `<button class="chip ${plazo === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('');
      v.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { foto = b.dataset.m === 'foto'; draw(); });
      v.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { plazo = b.dataset.p; draw(); });
      let html;
      if (alc) html = `<div class="panel bad"><h3>Sin descuento</h3>Las sanciones por alcoholemia se pagan completas y no tienen reducción. Primera vez en grado 0: <b>${COP.format(pesos(D.alcohol.grados[0].uvb[0]))}</b>. Vea la tabla completa en la situación.</div>`;
      else if (!f) html = `<div class="panel info"><h3>Valor según el caso</h3>${esc(tipo(s.tipo).detalle)}. Consulte el valor exacto en su organismo de tránsito o en el SIMIT.</div>`;
      else {
        const pct = foto ? (plazo === 'p5' ? 0.5 : plazo === 'p20' ? 0.75 : 1) : (plazo === 'p5' ? 0.5 : plazo === 'p20' ? 0.75 : 1);
        html = `<div class="card" style="text-align:center"><div class="mut">Valor a pagar (${Math.round(pct * 100)}%)</div><div style="font-size:2.2rem;font-weight:900">${COP.format(Math.round(f * pct))}</div><div class="mut small">Valor total ${COP.format(f)} · ahorro ${COP.format(f - Math.round(f * pct))}</div>${foto && plazo === 'p20' ? '<p class="small">Para fotomultas, el 75% depende del procedimiento del organismo de tránsito; confírmelo en su notificación.</p>' : ''}</div>`;
      }
      $('#res').innerHTML = html;
    };
    $('#selS').onchange = e => { id = e.target.value; draw(); };
    draw();
  },

  /** Menú «Más». */
  mas(v) {
    v.innerHTML = `<div class="wrap"><h2>Más</h2>
      ${[['normas', '📜', 'Leyes y normas', 'Ley 769 de 2002 y todas sus reformas, con enlaces oficiales'], ['actualizar', '🔄', 'Actualizar normas', 'Versión de datos ' + esc(D.version) + ' (' + dataSource + ')'], ['acerca', 'ℹ️', 'Acerca de', 'Autor y versión']]
        .map(([k, i, t, d]) => `<button class="cat" style="flex-direction:row;justify-content:flex-start;width:100%;margin-bottom:10px;text-align:left" data-k="${k}"><span class="ci">${i}</span><span>${t}<br><small class="mut" style="font-weight:600">${d}</small></span></button>`).join('')}</div>`;
    v.querySelectorAll('[data-k]').forEach(b => b.onclick = () => go(b.dataset.k));
  },

  /** Leyes, reformas y enlaces a las fuentes oficiales. */
  normas(v) {
    v.innerHTML = `<div class="wrap"><h2>Leyes y normas</h2><p class="mut">El Código Nacional de Tránsito (Ley 769 de 2002) ha sido reformado muchas veces. Estas son las normas que usa la app:</p>
      ${D.leyes.map(l => `<div class="card"><b>${esc(l.nombre)}</b> · <span class="mut">${esc(l.titulo)}</span><p style="margin:6px 0">${esc(l.resumen)}</p>${l.url ? `<a href="#" data-url="${esc(l.url)}">Ver texto oficial ↗</a>` : ''}</div>`).join('')}
      <h3>Reducción de multas</h3><div class="card small">${D.descuentos.map(x => `<p>• ${esc(x)}</p>`).join('')}</div></div>`;
    v.querySelectorAll('[data-url]').forEach(a => a.onclick = e => { e.preventDefault(); openUrl(a.dataset.url); });
  },

  /** Actualización de la base normativa (paquete firmado digitalmente). */
  actualizar(v) {
    const url = restore('updUrl', '');
    v.innerHTML = `<div class="wrap"><h2>Actualizar normas</h2>
      <div class="card"><b>Datos en uso:</b> versión ${esc(D.version)} (${esc(D.fecha)}) · base ${dataSource}<br><span class="small mut">UVB ${D.uvb.anio}: ${COP.format(D.uvb.valor)} · ${D.situaciones.length} situaciones</span></div>
      <div class="panel info small">Cuando cambie la ley o el valor de la UVB, se publica un <b>paquete de normas firmado digitalmente</b> (ECDSA P-256). La app solo lo acepta si la firma es auténtica y la versión es más nueva; así nadie puede alterar las multas ni los textos.</div>
      <label for="u"><b>Dirección del paquete (https)</b></label>
      <input id="u" type="url" placeholder="https://…/paquete_normas.json" value="${esc(url)}">
      <div class="row" style="margin-top:10px"><button class="btn" id="chk">🔄 Buscar actualización</button><button class="btn alt" id="imp">📂 Importar archivo</button><button class="btn bad" id="rst">↩️ Volver a la integrada</button></div>
      <div id="updRes" style="margin-top:10px"></div>
      <h3>Historial</h3><div class="card">${D.novedades.map(n => `<p><b>${esc(n.fecha)}</b> · ${esc(n.texto)}</p>`).join('')}</div></div>`;
    const res = m => { $('#updRes').innerHTML = m; };
    $('#chk').onclick = () => {
      const u = $('#u').value.trim();
      if (!/^https:\/\//i.test(u)) return res('<div class="panel bad">Escriba una dirección que empiece por https://</div>');
      store('updUrl', u);
      if (!Bridge || !Bridge.checkUpdate) return res('<div class="panel warn">La actualización en línea funciona en la app Android.</div>');
      res('<div class="panel info">Descargando y verificando la firma…</div>'); Bridge.checkUpdate(u);
    };
    $('#imp').onclick = () => {
      if (!Bridge || !Bridge.importPackage) return res('<div class="panel warn">La importación de archivos funciona en la app Android.</div>');
      Bridge.importPackage();
    };
    $('#rst').onclick = () => { if (Bridge && Bridge.resetData) Bridge.resetData(); loadData(); toast('Se restableció la base integrada'); go('actualizar', null, false); };
  },

  /** Acerca de: autor, versión, lenguajes y créditos. */
  acerca(v) {
    v.innerHTML = `<div class="wrap about"><div style="font-size:3.4rem">🚦</div><h2 style="font-size:2rem;margin:0">${APP.name}</h2>
      <div>Código Nacional de Tránsito de Colombia ilustrado</div>
      <div class="ver">Versión ${APP.version} (compilación ${APP.build})</div>
      <div class="card"><div class="mut">Desarrollado por</div><div style="font-size:1.3rem;font-weight:900">${esc(APP.author)}</div>
        <div class="mut" style="margin-top:10px">Desarrollada en</div><b>${APP.languages.join(' · ')}</b>
        <div class="mut" style="margin-top:10px">Base normativa</div><b>Versión ${esc(D.version)} · Ley 769 de 2002 y modificaciones</b></div>
      <div class="card small" style="text-align:left">Mapas: © colaboradores de OpenStreetMap (ODbL) mediante Leaflet y la API Overpass. Ilustraciones propias de la aplicación.<br><br>${esc(D.nota)}</div>
      <p class="small mut">© 2026 ${esc(APP.author)}. Todos los derechos reservados.</p></div>`;
  }
};

/* ---------------- mapa en pantalla ---------------- */
/** Dibuja un mapa con la ubicación del usuario y los sitios de las capas pedidas, y la lista ordenada por distancia. */
async function showMap(elId, keys, listSel, max) {
  const el = document.getElementById(elId), list = $(listSel);
  if (!el) return;
  if (typeof L === 'undefined') { list.innerHTML = '<span class="mut">El mapa no está disponible.</span>'; return; }
  const at = await MapKit.locate();
  if (!document.getElementById(elId)) return;
  if (el._map) el._map.remove();
  const m = MapKit.create(el, at, keys.includes('cda') || keys.includes('transito') ? 13 : 15);
  el._map = m; (window._mapObjs = window._mapObjs || []).push(m);
  setTimeout(() => m.invalidateSize(), 200);
  const head = at.real ? '' : `<p class="small mut">📍 Sin GPS: se muestra ${esc(at.label)}. Active la ubicación para ver sitios cerca de usted.</p>`;
  if (!keys.length) { list.innerHTML = head + '<span class="mut">Elija una o más capas.</span>'; return; }
  list.innerHTML = head + '<span class="mut">Buscando sitios cercanos…</span>';
  try {
    const p = await MapKit.pois(keys, at);
    if (!document.getElementById(elId)) return;
    MapKit.addPois(m, p, esc);
    if (p.length) m.fitBounds(L.latLngBounds([[at.lat, at.lng], ...p.slice(0, 8).map(x => [x.lat, x.lng])]).pad(0.15), { maxZoom: 16 });
    list.innerHTML = head + (p.length ? p.slice(0, max).map(x => `<div class="poi"><span class="pi">${MapKit.LAYERS[x.layer].icon}</span><span class="pt"><b>${esc(x.name)}</b><small class="mut">${esc(MapKit.LAYERS[x.layer].name)}${x.addr ? ' · ' + esc(x.addr) : ''}</small></span><button class="btn alt" style="min-height:40px;padding:6px 12px" data-geo="${x.lat},${x.lng}" data-name="${esc(x.name)}">${MapKit.fmtDist(x.d)} ↗</button></div>`).join('') : '<span class="mut">No se encontraron sitios registrados en esta zona. Pruebe con otra capa.</span>');
  } catch (e) {
    list.innerHTML = head + `<span class="mut">No se pudieron cargar los sitios (${esc(e.message || 'sin conexión')}). Revise su conexión a Internet.</span>`;
  }
}
/** Abre la navegación hacia un punto (app de mapas del teléfono). */
document.addEventListener('click', e => {
  const a = e.target.closest('[data-geo]'); if (!a) return;
  e.preventDefault();
  const [la, lo] = a.dataset.geo.split(',');
  openUrl(`geo:${la},${lo}?q=${la},${lo}(${encodeURIComponent(a.dataset.name || 'Destino')})`, `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=18/${la}/${lo}`);
});
function openUrl(u, fallback) {
  if (Bridge && Bridge.openUrl) { try { Bridge.openUrl(u); return; } catch (e) { } }
  window.open(fallback || u, '_blank', 'noopener');
}

/* ---------------- resultado de actualización (llamado desde Kotlin) ---------------- */
window.onUpdateResult = r => {
  const box = document.getElementById('updRes');
  const msg = r.ok ? `<div class="panel ok"><h3>✔ Normas actualizadas</h3>Versión ${esc(r.version)} verificada con firma digital.</div>` : `<div class="panel ${r.same ? 'info' : 'bad'}">${esc(r.message)}</div>`;
  if (r.ok) { loadData(); toast('Normas actualizadas a la versión ' + r.version); }
  if (box) box.innerHTML = msg; else toast(r.message || 'Listo');
};

/* ---------------- tema e inicio ---------------- */
function applyTheme() { document.documentElement.dataset.theme = restore('theme', 'light'); }
function init() {
  loadData(); applyTheme();
  $('#btnTheme').onclick = () => { store('theme', restore('theme', 'light') === 'light' ? 'dark' : 'light'); applyTheme(); };
  $('#btnBack').onclick = back;
  document.querySelectorAll('#nav button').forEach(b => b.onclick = () => { navStack.length = 0; go(b.dataset.go, null, false); });
  go('inicio', null, false);
  setTimeout(() => $('#splash').classList.add('hide'), 900);
  setTimeout(() => { const s = $('#splash'); if (s) s.remove(); }, 1400);
}
window.addEventListener('load', init);
