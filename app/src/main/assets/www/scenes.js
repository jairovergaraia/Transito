'use strict';
/* =========================================================
   VÍA CLARA · Motor de ilustraciones (escenas de tránsito)
   ---------------------------------------------------------
   Autor   : Jairo Vergara De La Ossa · Versión 1.0.0
   Lenguaje: JavaScript (Canvas 2D)
   Dibuja una escena lateral de calle a partir de una descripción
   JSON ({ bg, items[] }). Se usa en dos momentos:
   1) al compilar, para exportar imágenes WebP livianas (calidad media);
   2) dentro de la app, si una actualización trae una situación nueva
      que aún no tiene imagen.
   Coordenadas lógicas: 480 × 300. x de los objetos va de 0 a 1.
   ========================================================= */
const Scenes = (() => {
  const LW = 480, LH = 300;

  /** Altura (y) del suelo según el carril: 0 andén, 1 carril superior, 2 carril inferior (admite decimales). */
  function laneY(l) { l = l == null ? 1 : l; return l <= 1 ? 190 + (232 - 190) * l : 232 + (272 - 232) * (l - 1); }
  /** Rectángulo de esquinas redondeadas. */
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  /** Aclara u oscurece un color hexadecimal. */
  function shade(hex, a) { const n = parseInt(hex.slice(1), 16); const f = v => Math.max(0, Math.min(255, v + a)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
  function text(c, t, x, y, size, color, weight, align) { c.font = `${weight || 800} ${size}px system-ui,"Segoe UI",Roboto,sans-serif`; c.fillStyle = color; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y); }

  /* ---------------- fondos ---------------- */
  /** Fondo: cielo, edificios o paisaje, andén y calzada según el tipo (ciudad, colegio, noche, carretera, parqueadero, ciclorruta). */
  function background(c, bg) {
    const night = bg === 'noche';
    const sky = c.createLinearGradient(0, 0, 0, 170);
    sky.addColorStop(0, night ? '#0b132b' : '#7cc6f0'); sky.addColorStop(1, night ? '#1c2541' : '#dff4ff');
    c.fillStyle = sky; c.fillRect(0, 0, LW, 175);
    if (night) { c.fillStyle = '#f8f9fa'; c.beginPath(); c.arc(420, 40, 16, 0, 7); c.fill(); c.fillStyle = '#1c2541'; c.beginPath(); c.arc(428, 35, 14, 0, 7); c.fill(); }
    else { c.fillStyle = '#ffd166'; c.beginPath(); c.arc(425, 38, 18, 0, 7); c.fill(); }
    if (bg === 'carretera') {
      c.fillStyle = '#74c69d'; c.beginPath(); c.moveTo(0, 175); c.quadraticCurveTo(120, 80, 260, 160); c.quadraticCurveTo(360, 95, 480, 150); c.lineTo(480, 175); c.fill();
      c.fillStyle = '#2d6a4f'; for (let i = 0; i < 8; i++) { const x = 30 + i * 60; c.beginPath(); c.arc(x, 150, 14, 0, 7); c.fill(); c.fillRect(x - 2, 150, 4, 22); }
    } else if (bg === 'parqueadero') {
      c.fillStyle = '#ced4da'; c.fillRect(30, 95, 420, 75); c.fillStyle = '#495057'; c.fillRect(30, 90, 420, 8);
      for (let i = 0; i < 6; i++) { c.fillStyle = '#adb5bd'; c.fillRect(45 + i * 70, 110, 50, 30); }
      text(c, 'PARQUEADERO', 240, 102, 10, '#fff');
    } else {
      const cols = night ? ['#22223b', '#2b2d42', '#3a3a5c'] : ['#e9c46a', '#f4a261', '#90be6d', '#a8dadc', '#ffafcc'];
      let x = -10, i = 0;
      while (x < LW) {
        const w = 60 + (i * 37) % 40, h = 60 + (i * 53) % 55;
        c.fillStyle = cols[i % cols.length]; c.fillRect(x, 170 - h, w, h);
        c.fillStyle = night ? '#ffd166' : 'rgba(255,255,255,0.75)';
        for (let yy = 170 - h + 10; yy < 160; yy += 16) for (let xx = x + 8; xx < x + w - 10; xx += 16) c.fillRect(xx, yy, 8, 9);
        x += w + 4; i++;
      }
      if (bg === 'colegio') {
        c.fillStyle = '#fefae0'; c.fillRect(250, 85, 200, 85); c.fillStyle = '#bc4749'; c.beginPath(); c.moveTo(240, 88); c.lineTo(350, 55); c.lineTo(460, 88); c.fill();
        rr(c, 300, 92, 100, 20, 6); c.fillStyle = '#1d3557'; c.fill(); text(c, 'COLEGIO', 350, 102, 12, '#fff');
        c.fillStyle = '#8ecae6'; for (let k = 0; k < 4; k++) c.fillRect(262 + k * 48, 125, 28, 22);
      }
    }
    // andén superior
    c.fillStyle = bg === 'ciclorruta' ? '#cfd8dc' : '#d9d9d9'; c.fillRect(0, 170, LW, 26);
    c.fillStyle = '#b5b5b5'; for (let k = 0; k < LW; k += 30) c.fillRect(k, 170, 1.5, 26);
    if (bg === 'ciclorruta') { c.fillStyle = '#2a9d8f'; c.fillRect(0, 183, LW, 13); text(c, '🚲  CICLORRUTA  🚲', 240, 190, 9, '#fff'); }
    c.fillStyle = '#8d8d8d'; c.fillRect(0, 195, LW, 4); // sardinel
    // calzada
    c.fillStyle = night ? '#2f3237' : '#4a4e57'; c.fillRect(0, 199, LW, 82);
    if (bg === 'carretera') { c.fillStyle = '#ffd60a'; c.fillRect(0, 236, LW, 3); c.fillRect(0, 241, LW, 3); }
    else { c.fillStyle = '#f1f1f1'; for (let k = 0; k < LW; k += 40) c.fillRect(k + 6, 238, 22, 4); }
    c.fillStyle = '#8d8d8d'; c.fillRect(0, 281, LW, 3);
    c.fillStyle = '#d9d9d9'; c.fillRect(0, 284, LW, 16);
    if (night) { c.fillStyle = 'rgba(255,214,102,0.13)'; for (let k = 40; k < LW; k += 140) { c.beginPath(); c.moveTo(k, 60); c.lineTo(k - 40, 199); c.lineTo(k + 40, 199); c.fill(); } }
  }

  /* ---------------- personajes y vehículos ---------------- */
  /** Persona de pie (kid = niño, vest = chaleco de agente, arm = brazo levantado). */
  function person(c, x, y, o) {
    const s = o.kid ? 0.72 : 1, col = o.color || '#2a9d8f';
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(0, 0, 12, 3, 0, 0, 7); c.fill();
    c.strokeStyle = '#1b1b1b'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-3, -18); c.lineTo(-6, 0); c.moveTo(3, -18); c.lineTo(6, 0); c.stroke();
    rr(c, -9, -42, 18, 26, 6); c.fillStyle = o.vest ? '#c7f000' : col; c.fill();
    if (o.vest) { c.fillStyle = '#e9ecef'; c.fillRect(-9, -32, 18, 3); c.fillRect(-9, -24, 18, 3); }
    c.strokeStyle = o.vest ? '#155d27' : shade(col, -50); c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(-8, -38); c.lineTo(-12, -22);
    if (o.arm) { c.moveTo(8, -38); c.lineTo(20, -56); } else { c.moveTo(8, -38); c.lineTo(12, -22); }
    c.stroke();
    if (o.arm) { c.fillStyle = '#f1c27d'; c.beginPath(); c.arc(21, -59, 4.5, 0, 7); c.fill(); }
    c.fillStyle = o.skin || '#e0ac69'; c.beginPath(); c.arc(0, -50, 8, 0, 7); c.fill();
    c.fillStyle = '#3b2314'; c.beginPath(); c.arc(0, -53, 8, Math.PI, 0); c.fill();
    if (o.vest) { c.fillStyle = '#155d27'; rr(c, -10, -62, 20, 7, 2); c.fill(); }
    c.restore();
  }

  /** Carro de perfil. Opciones: color, dir, big, belt, phone, handsfree, taxi, smoke, speed, plate, wobble. */
  function car(c, x, y, o) {
    const s = o.big ? 1.9 : 1, dir = o.dir || 1, col = o.color || '#1d4ed8';
    c.save(); c.translate(x, y); if (o.wobble) c.rotate(-0.05 * dir); c.scale(s * dir, s);
    if (o.speed) { c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.5; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-78 - i * 6, -30 + i * 9); c.lineTo(-62 - i * 6, -30 + i * 9); c.stroke(); } }
    if (o.smoke) { c.fillStyle = 'rgba(40,40,40,0.55)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-66 - i * 12, -12 - i * 6, 7 + i * 3, 0, 7); c.fill(); } }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 0, 58, 5, 0, 0, 7); c.fill();
    c.fillStyle = o.taxi ? '#ffd60a' : col;
    c.beginPath(); c.moveTo(-56, -10); c.lineTo(-56, -26); c.quadraticCurveTo(-52, -32, -40, -33); c.lineTo(-24, -50); c.lineTo(22, -50); c.lineTo(38, -33); c.lineTo(52, -30); c.quadraticCurveTo(58, -27, 58, -18); c.lineTo(58, -10); c.closePath(); c.fill();
    c.strokeStyle = shade(o.taxi ? '#ffd60a' : col, -70); c.lineWidth = 1.6; c.stroke();
    c.fillStyle = '#cfe8ff'; c.beginPath(); c.moveTo(-20, -46); c.lineTo(-2, -46); c.lineTo(-2, -34); c.lineTo(-34, -34); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(2, -46); c.lineTo(20, -46); c.lineTo(33, -34); c.lineTo(2, -34); c.closePath(); c.fill();
    // conductor
    c.fillStyle = '#e0ac69'; c.beginPath(); c.arc(13, -40, 5.5, 0, 7); c.fill();
    c.fillStyle = '#3b2314'; c.beginPath(); c.arc(13, -42, 5.5, Math.PI, 0); c.fill();
    if (o.belt === true) { c.strokeStyle = '#2b2d42'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(6, -44); c.lineTo(18, -33); c.stroke(); }
    if (o.belt === false) { c.strokeStyle = '#d62828'; c.lineWidth = 1.2; c.setLineDash([2, 2]); c.beginPath(); c.moveTo(6, -44); c.lineTo(18, -33); c.stroke(); c.setLineDash([]); }
    if (o.phone) { c.fillStyle = '#111'; rr(c, 18, -47, 4.5, 8, 1); c.fill(); c.fillStyle = '#4cc9f0'; c.fillRect(19, -46, 2.5, 5.5); }
    if (o.handsfree) { c.fillStyle = '#111'; c.beginPath(); c.arc(9, -40, 1.8, 0, 7); c.fill(); c.fillStyle = '#06d6a0'; c.font = '7px sans-serif'; c.fillText('🎧', 28, -54); }
    if (o.taxi) { c.fillStyle = '#111'; rr(c, -12, -58, 22, 8, 2); c.fill(); c.save(); c.scale(dir, 1); text(c, 'TAXI', -1 * dir, -54, 6, '#ffd60a'); c.restore(); }
    c.fillStyle = '#fff3b0'; c.fillRect(52, -26, 5, 5); c.fillStyle = '#e63946'; c.fillRect(-56, -26, 4, 6);
    if (o.plate) { c.fillStyle = '#ffd60a'; c.fillRect(-58, -20, 22, 9); c.strokeStyle = '#111'; c.lineWidth = 0.8; c.strokeRect(-58, -20, 22, 9); c.save(); c.scale(dir, 1); text(c, o.plate, -47 * dir, -15.5, 5, '#111', 900); c.restore(); }
    for (const wx of [-34, 34]) { c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(wx, -9, 10, 0, 7); c.fill(); c.fillStyle = '#adb5bd'; c.beginPath(); c.arc(wx, -9, 4.5, 0, 7); c.fill(); }
    c.restore();
  }

  /** Motocicleta con conductor (helmet), parrillero (passenger/passHelmet), dir y big. */
  function moto(c, x, y, o) {
    const s = o.big ? 1.8 : 1, dir = o.dir || 1, col = o.color || '#e63946';
    c.save(); c.translate(x, y); c.scale(s * dir, s);
    if (o.speed) { c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2.5; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-50 - i * 6, -26 + i * 8); c.lineTo(-36 - i * 6, -26 + i * 8); c.stroke(); } }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 0, 34, 4, 0, 0, 7); c.fill();
    for (const wx of [-22, 22]) { c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(wx, -11, 11, 0, 7); c.fill(); c.fillStyle = '#adb5bd'; c.beginPath(); c.arc(wx, -11, 4, 0, 7); c.fill(); }
    c.fillStyle = col; c.beginPath(); c.moveTo(-24, -18); c.lineTo(-6, -30); c.lineTo(16, -30); c.lineTo(24, -16); c.lineTo(4, -14); c.closePath(); c.fill();
    c.strokeStyle = '#333'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(22, -12); c.lineTo(16, -38); c.lineTo(10, -40); c.stroke();
    const rider = (rx, helmet, shirt) => {
      c.strokeStyle = '#264653'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(rx, -30); c.lineTo(rx + 8, -18); c.stroke();
      rr(c, rx - 6, -52, 13, 22, 5); c.fillStyle = shirt; c.fill();
      c.strokeStyle = shirt; c.lineWidth = 3.5; c.beginPath(); c.moveTo(rx + 4, -46); c.lineTo(rx + 14, -38); c.stroke();
      c.fillStyle = '#e0ac69'; c.beginPath(); c.arc(rx + 1, -58, 6.5, 0, 7); c.fill();
      if (helmet) { c.fillStyle = '#ffd60a'; c.beginPath(); c.arc(rx + 1, -59, 8, Math.PI * 0.95, Math.PI * 2.1); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#4cc9f0'; c.fillRect(rx + 3, -60, 6, 3); }
      else { c.fillStyle = '#3b2314'; c.beginPath(); c.arc(rx + 1, -61, 6.5, Math.PI, 0); c.fill(); }
    };
    if (o.passenger) rider(-12, o.passHelmet, '#8338ec');
    rider(2, o.helmet, '#2a9d8f');
    c.restore();
  }

  function truck(c, x, y) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 0, 80, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#f1faee'; c.fillRect(-80, -66, 110, 54); c.strokeStyle = '#457b9d'; c.lineWidth = 2; c.strokeRect(-80, -66, 110, 54);
    text(c, 'CARGA', -25, -40, 13, '#1d3557');
    c.fillStyle = '#e76f51'; c.beginPath(); c.moveTo(32, -12); c.lineTo(32, -56); c.lineTo(62, -56); c.lineTo(78, -34); c.lineTo(78, -12); c.closePath(); c.fill();
    c.fillStyle = '#cfe8ff'; c.fillRect(40, -50, 22, 15);
    for (const wx of [-56, -32, 56]) { c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(wx, -10, 11, 0, 7); c.fill(); c.fillStyle = '#adb5bd'; c.beginPath(); c.arc(wx, -10, 4, 0, 7); c.fill(); }
    c.restore();
  }

  function tow(c, x, y) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 0, 60, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#f77f00'; c.fillRect(-55, -26, 80, 16); c.beginPath(); c.moveTo(25, -10); c.lineTo(25, -48); c.lineTo(48, -48); c.lineTo(58, -30); c.lineTo(58, -10); c.fill();
    c.fillStyle = '#cfe8ff'; c.fillRect(30, -44, 16, 12);
    c.strokeStyle = '#333'; c.lineWidth = 3; c.beginPath(); c.moveTo(-10, -26); c.lineTo(-48, -52); c.lineTo(-58, -30); c.stroke();
    c.fillStyle = '#ffd60a'; c.fillRect(30, -52, 12, 4);
    text(c, 'GRÚA', -15, -18, 9, '#fff', 900);
    for (const wx of [-38, 40]) { c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(wx, -9, 10, 0, 7); c.fill(); }
    c.restore();
  }

  function scooter(c, x, y, o) {
    c.save(); c.translate(x, y);
    if (o.speed) { c.strokeStyle = 'rgba(80,80,80,0.8)'; c.lineWidth = 2.5; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-34 - i * 5, -30 + i * 9); c.lineTo(-22 - i * 5, -30 + i * 9); c.stroke(); } }
    c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(-14, -5, 5, 0, 7); c.arc(16, -5, 5, 0, 7); c.fill();
    c.fillStyle = '#495057'; c.fillRect(-16, -9, 30, 4); c.strokeStyle = '#495057'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, -8); c.lineTo(10, -46); c.lineTo(2, -46); c.stroke();
    person(c, -2, -8, { color: '#ff595e' });
    if (o.helmet) { c.fillStyle = '#06d6a0'; c.beginPath(); c.arc(-2, -66, 9, Math.PI, 0); c.fill(); }
    c.restore();
  }

  /* ---------------- señales y elementos de la vía ---------------- */
  function pole(c, x, top) { c.fillStyle = '#6c757d'; c.fillRect(x - 2, top, 4, 192 - top); }
  /** Señales de tránsito colombianas simplificadas. */
  function sign(c, x, o) {
    const y = 120; pole(c, x, y);
    c.save(); c.translate(x, y);
    switch (o.kind) {
      case 'speed': c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); c.strokeStyle = '#d62828'; c.lineWidth = 5; c.stroke(); text(c, String(o.val), 0, 1, 15, '#111', 900); break;
      case 'pare': c.fillStyle = '#d62828'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(Math.cos(a) * 21, Math.sin(a) * 21); } c.closePath(); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); text(c, 'PARE', 0, 1, 10, '#fff', 900); break;
      case 'ceda': c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-22, -16); c.lineTo(22, -16); c.lineTo(0, 22); c.closePath(); c.fill(); c.strokeStyle = '#d62828'; c.lineWidth = 5; c.stroke(); text(c, 'CEDA', 0, -6, 7, '#111', 900); break;
      case 'noparking': c.fillStyle = '#1d4ed8'; c.beginPath(); c.arc(0, 0, 18, 0, 7); c.fill(); c.strokeStyle = '#d62828'; c.lineWidth = 5; c.stroke(); text(c, 'E', 0, 1, 18, '#fff', 900); c.beginPath(); c.moveTo(-12, -12); c.lineTo(12, 12); c.stroke(); break;
      case 'parking': c.fillStyle = '#1d4ed8'; rr(c, -17, -17, 34, 34, 4); c.fill(); text(c, 'P', 0, 1, 22, '#fff', 900); break;
      case 'disabled': c.fillStyle = '#1d4ed8'; rr(c, -17, -17, 34, 34, 4); c.fill(); text(c, '♿', 0, 2, 20, '#fff', 400); break;
      case 'school': c.fillStyle = '#c7f000'; c.beginPath(); c.moveTo(0, -24); c.lineTo(20, -8); c.lineTo(20, 18); c.lineTo(-20, 18); c.lineTo(-20, -8); c.closePath(); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke(); text(c, '🚸', 0, 2, 16, '#111', 400); text(c, 'ESCOLAR', 0, 13, 6, '#111', 900); break;
      case 'picoyplaca': c.fillStyle = '#fff'; rr(c, -26, -18, 52, 36, 4); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke(); text(c, 'PICO Y', 0, -7, 8, '#111', 900); text(c, 'PLACA', 0, 4, 8, '#111', 900); text(c, '6–9 am', 0, 13, 6, '#d62828', 900); break;
      case 'oneway': c.fillStyle = '#111'; rr(c, -26, -12, 52, 24, 3); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-18, -3); c.lineTo(8, -3); c.lineTo(8, -8); c.lineTo(20, 0); c.lineTo(8, 8); c.lineTo(8, 3); c.lineTo(-18, 3); c.closePath(); c.fill(); break;
      case 'noovertake': c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); c.strokeStyle = '#d62828'; c.lineWidth = 5; c.stroke(); text(c, '🚗🚗', 0, 1, 10, '#111', 400); c.beginPath(); c.moveTo(-13, 13); c.lineTo(13, -13); c.stroke(); break;
    }
    c.restore();
  }

  /** Semáforo vehicular (red/yellow/green) o peatonal en verde (pgreen). */
  function light(c, x, o) {
    pole(c, x, 96);
    c.save(); c.translate(x, 96);
    if (o.state === 'pgreen') { c.fillStyle = '#212529'; rr(c, -11, -34, 22, 34, 4); c.fill(); text(c, '🚶', 0, -10, 15, '#06d6a0', 400); c.fillStyle = '#06d6a0'; c.beginPath(); c.arc(0, -10, 9, 0, 7); c.globalAlpha = 0.25; c.fill(); c.restore(); return; }
    c.fillStyle = '#212529'; rr(c, -11, -52, 22, 52, 5); c.fill();
    const on = { red: 0, yellow: 1, green: 2 }[o.state];
    ['#d62828', '#ffd60a', '#06d6a0'].forEach((col, i) => { c.fillStyle = i === on ? col : '#495057'; c.beginPath(); c.arc(0, -42 + i * 16, 6, 0, 7); c.fill(); if (i === on) { c.globalAlpha = 0.35; c.beginPath(); c.arc(0, -42 + i * 16, 11, 0, 7); c.fill(); c.globalAlpha = 1; } });
    c.restore();
  }

  function zebra(c, x) { c.fillStyle = '#ffffff'; for (let yy = 202; yy < 280; yy += 12) c.fillRect(x * LW - 28, yy, 56, 7); }
  function stopline(c, x) { c.fillStyle = '#fff'; c.fillRect(x * LW - 3, 200, 6, 40); }
  function arrow(c, x, y) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 22, y - 13); c.lineTo(x + 6, y - 13); c.lineTo(x + 6, y - 19); c.lineTo(x + 22, y - 10); c.lineTo(x + 6, y - 1); c.lineTo(x + 6, y - 7); c.lineTo(x - 22, y - 7); c.closePath(); c.fill(); }
  function bluecell(c, x) { c.fillStyle = '#1d4ed8'; c.fillRect(x * LW - 62, 176, 124, 18); text(c, '♿', x * LW + 48, 185, 11, '#fff', 400); }
  function bottle(c, x, y) {
    c.save(); c.translate(x, y);
    c.fillStyle = '#8d5524'; rr(c, -18, -26, 9, 24, 3); c.fill(); c.fillRect(-16, -33, 5, 8);
    c.fillStyle = 'rgba(255,214,102,0.9)'; rr(c, -4, -18, 10, 16, 2); c.fill(); c.fillStyle = '#fff'; c.fillRect(-4, -18, 10, 4);
    c.fillStyle = 'rgba(255,214,102,0.9)'; rr(c, 10, -18, 10, 16, 2); c.fill(); c.fillStyle = '#fff'; c.fillRect(10, -18, 10, 4);
    c.restore();
  }
  function camera(c, x) {
    pole(c, x, 70); c.save(); c.translate(x, 70);
    c.fillStyle = '#343a40'; rr(c, -4, -14, 30, 16, 3); c.fill(); c.fillStyle = '#4cc9f0'; c.beginPath(); c.arc(24, -6, 4, 0, 7); c.fill();
    c.fillStyle = '#fff'; rr(c, -26, 30, 52, 20, 3); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 1.5; c.stroke(); text(c, 'FOTO-', 0, 36, 7, '#111', 900); text(c, 'DETECCIÓN', 0, 44, 7, '#111', 900);
    c.restore();
  }
  function flash(c, x) { c.save(); c.globalAlpha = 0.5; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0.2 * LW + 26, 64); c.lineTo(x * LW - 40, 195); c.lineTo(x * LW + 40, 225); c.closePath(); c.fill(); c.restore(); }
  function zigzag(c, x) { c.save(); c.strokeStyle = '#ffd60a'; c.lineWidth = 3; c.setLineDash([7, 5]); c.beginPath(); c.moveTo(x * LW - 150, 230); for (let i = 1; i <= 6; i++) c.lineTo(x * LW - 150 + i * 30, i % 2 ? 262 : 228); c.stroke(); c.restore(); }

  /* ---------------- globos e indicadores ---------------- */
  function doc(c, x, y, o) {
    c.save(); c.translate(x, y);
    c.fillStyle = '#fff'; rr(c, -46, -30, 92, 60, 8); c.fill(); c.strokeStyle = o.ok ? '#146c2e' : '#b00020'; c.lineWidth = 3; c.stroke();
    text(c, o.kind, 0, -16, 11, '#111', 900);
    text(c, o.ok ? '✔' : '✘', -22, 8, 18, o.ok ? '#146c2e' : '#b00020', 900);
    text(c, o.ok ? 'VIGENTE' : (o.kind === 'LICENCIA' || o.kind === 'TARJETA' ? 'NO LA TIENE' : 'VENCIDO'), 12, 8, 8, o.ok ? '#146c2e' : '#b00020', 900);
    c.restore();
  }
  function bubble(c, x, y, t) {
    c.save(); c.font = '800 12px system-ui,sans-serif'; const w = c.measureText(t).width + 22;
    c.fillStyle = '#fff'; rr(c, x - w / 2, y - 16, w, 30, 12); c.fill(); c.beginPath(); c.moveTo(x - 6, y + 13); c.lineTo(x + 4, y + 26); c.lineTo(x + 8, y + 13); c.fill();
    c.strokeStyle = '#111'; c.lineWidth = 1.5; rr(c, x - w / 2, y - 16, w, 30, 12); c.stroke();
    text(c, t, x, y - 1, 12, '#111'); c.restore();
  }
  function speedo(c, x, y, o) {
    const over = o.val > o.limit;
    c.save(); c.translate(x, y);
    c.fillStyle = '#111'; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.fill(); c.strokeStyle = over ? '#ff4d6d' : '#06d6a0'; c.lineWidth = 4; c.stroke();
    const a = Math.PI * 0.8 + Math.min(1, o.val / 120) * Math.PI * 1.4;
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 24, Math.sin(a) * 24); c.stroke();
    text(c, String(o.val), 0, 14, 15, over ? '#ff4d6d' : '#06d6a0', 900); text(c, 'km/h', 0, 26, 7, '#fff');
    c.restore();
  }
  function calendar(c, x, y, t) { c.save(); c.fillStyle = '#fff'; rr(c, x - 40, y - 22, 80, 44, 6); c.fill(); c.fillStyle = '#d62828'; c.fillRect(x - 40, y - 22, 80, 13); text(c, 'RESTRICCIÓN', x, y - 15, 7, '#fff', 900); text(c, t, x, y + 7, 12, '#111', 900); c.restore(); }

  /** Sello de veredicto: rojo «INCORRECTO» o verde «CORRECTO» (texto blanco de alto contraste). */
  function verdict(c, ok) {
    c.save();
    const col = ok ? '#146c2e' : '#b00020';
    rr(c, 10, 10, ok ? 128 : 150, 32, 16); c.fillStyle = col; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke();
    text(c, ok ? '✔ CORRECTO' : '✘ INCORRECTO', ok ? 74 : 85, 26, 14, '#fff', 900);
    c.fillStyle = col; c.fillRect(0, LH - 6, LW, 6);
    c.restore();
  }

  /**
   * Dibuja una escena completa en el contexto c de tamaño W×H.
   * @param {object} sc  { bg, items[] } — descripción de la escena
   * @param {boolean|null} ok true = correcto, false = incorrecto, null = sin sello
   */
  function draw(c, W, H, sc, ok) {
    c.save(); c.scale(W / LW, H / LH);
    background(c, sc.bg || 'ciudad');
    const items = (sc.items || []).slice();
    // primero lo plano (marcas en la vía), luego señales, luego objetos ordenados por profundidad
    const flat = ['zebra', 'stopline', 'arrow', 'bluecell', 'zigzag', 'flash'];
    items.filter(i => flat.includes(i.t)).forEach(i => {
      if (i.t === 'zebra') zebra(c, i.x); else if (i.t === 'stopline') stopline(c, i.x); else if (i.t === 'arrow') arrow(c, i.x * LW, laneY(i.lane));
      else if (i.t === 'bluecell') bluecell(c, i.x); else if (i.t === 'zigzag') zigzag(c, i.x); else if (i.t === 'flash') flash(c, i.x);
    });
    items.filter(i => ['sign', 'light', 'camera'].includes(i.t)).forEach(i => { if (i.t === 'sign') sign(c, i.x * LW, i); else if (i.t === 'light') light(c, i.x * LW, i); else camera(c, i.x * LW); });
    items.filter(i => ['car', 'moto', 'person', 'officer', 'truck', 'tow', 'scooter', 'bottle'].includes(i.t))
      .sort((a, b) => laneY(a.lane) - laneY(b.lane))
      .forEach(i => {
        const x = i.x * LW, y = laneY(i.lane);
        if (i.t === 'car') car(c, x, y, i); else if (i.t === 'moto') moto(c, x, y, i); else if (i.t === 'person') person(c, x, y, i);
        else if (i.t === 'officer') person(c, x, y, { vest: true, arm: i.stop !== false, color: '#155d27' });
        else if (i.t === 'truck') truck(c, x, y); else if (i.t === 'tow') tow(c, x, y); else if (i.t === 'scooter') scooter(c, x, y, i); else if (i.t === 'bottle') bottle(c, x, y);
      });
    items.filter(i => ['doc', 'bubble', 'speedo', 'calendar'].includes(i.t)).forEach(i => {
      const x = i.x * LW, y = (i.y || 0.2) * LH;
      if (i.t === 'doc') doc(c, x, y + 10, i); else if (i.t === 'bubble') bubble(c, x, y, i.text); else if (i.t === 'speedo') speedo(c, x, y + 14, i); else calendar(c, x, y + 6, i.text);
    });
    if (ok != null) verdict(c, ok);
    c.restore();
  }

  return { draw, LW, LH };
})();
if (typeof module !== 'undefined') module.exports = Scenes;
