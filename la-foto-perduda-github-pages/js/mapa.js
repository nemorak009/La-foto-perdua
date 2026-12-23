(function (global) {
  'use strict';
  // Mapa del edificio (Chat 5). Lógica pura, sin DOM: testeable con Node.
  // Contratos (detalle en docs/arquitectura.md §9):
  //   - persistente: `progreso.mapa = { visitadas:{sala}, vistas:{'sala.puerta'}, probadas:{'sala.puerta'} }`;
  //   - logica.actualizar llama a `registrar` al final de cada frame;
  //   - `elementos` es la ÚNICA fuente de lo que se dibuja o se puede pulsar en el
  //     mapa: salas visitadas, puertas vistas y la sala actual. No contiene
  //     escondites, objetos ni los requisitos de la puerta secreta.
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  var textos = enNode ? require('./textos.js') : LPD.textos;
  var recorrido = enNode ? require('./recorrido.js') : LPD.recorrido;

  var ANCHO_VISIBLE = 960;   // px de sala que caben en pantalla (render.W)
  var ZOOM_MIN = 1;
  var ZOOM_MAX = 3;

  // Plano en unidades = píxeles con zoom 1. El concepto fija las conexiones y el
  // orden de las puertas del pasillo; la forma y posición de las salas son del Chat 5.
  var PLANO = { ancho: 860, alto: 392 };
  var SALAS = {
    vestibulo:    { x: 60,  y: 160, w: 102, h: 122 },
    pasillo:      { x: 162, y: 176, w: 508, h: 90 },
    cine:         { x: 248, y: 16,  w: 89,  h: 160 },
    banys:        { x: 337, y: 16,  w: 89,  h: 160 },
    infancia:     { x: 426, y: 16,  w: 89,  h: 160 },
    nasa:         { x: 515, y: 16,  w: 89,  h: 160 },
    solar:        { x: 604, y: 16,  w: 94,  h: 160 },
    satelits:     { x: 698, y: 16,  w: 98,  h: 160 },
    arxiu:        { x: 670, y: 176, w: 86,  h: 90 },
    despacho:     { x: 756, y: 176, w: 92,  h: 90 },
    sala_tecnica: { x: 748, y: 266, w: 100, h: 110 },
    sala_secreta: { x: 640, y: 266, w: 108, h: 110 }
  };

  // Cada puerta física une dos espacios y tiene en cada uno un lado (la puerta de
  // rooms.js). (x, y) = centro sobre la pared; vertical = está en una pared vertical.
  var PUERTAS = [
    { id: 'salida', x: 60, y: 221, vertical: true, salida: true, lados: { vestibulo: 'puerta_exterior', exterior: 'puerta_entrada' } },
    { id: 'vestibulo_pasillo', x: 162, y: 221, vertical: true, lados: { vestibulo: 'puerta_pasillo', pasillo: 'puerta_vestibulo' } },
    { id: 'pasillo_cine', x: 270, y: 176, vertical: false, lados: { pasillo: 'puerta_cine', cine: 'puerta_tornar' } },
    { id: 'pasillo_banys', x: 359, y: 176, vertical: false, lados: { pasillo: 'puerta_banys', banys: 'puerta_tornar' } },
    { id: 'pasillo_infancia', x: 448, y: 176, vertical: false, lados: { pasillo: 'puerta_infancia', infancia: 'puerta_tornar' } },
    { id: 'pasillo_nasa', x: 537, y: 176, vertical: false, lados: { pasillo: 'puerta_nasa', nasa: 'puerta_tornar' } },
    { id: 'pasillo_arxiu', x: 670, y: 221, vertical: true, lados: { pasillo: 'puerta_arxiu', arxiu: 'puerta_tornar' } },
    { id: 'nasa_solar', x: 604, y: 110, vertical: true, lados: { nasa: 'puerta_solar', solar: 'puerta_nasa' } },
    { id: 'solar_satelits', x: 698, y: 110, vertical: true, lados: { solar: 'puerta_satelits', satelits: 'puerta_tornar' } },
    { id: 'arxiu_despacho', x: 756, y: 221, vertical: true, lados: { arxiu: 'puerta_despatx', despacho: 'puerta_tornar' } },
    { id: 'despacho_tecnica', x: 820, y: 266, vertical: false, lados: { despacho: 'puerta_tecnica', sala_tecnica: 'puerta_tornar' } },
    { id: 'tecnica_secreta', x: 748, y: 321, vertical: true, lados: { sala_tecnica: 'puerta_secreta', sala_secreta: 'puerta_tornar' } }
  ];

  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function clave(sala, puerta) { return sala + '.' + puerta; }

  function buscar(sala, id) {
    var objs = (sala && sala.objetos) || [];
    for (var i = 0; i < objs.length; i++) if (objs[i].id === id) return objs[i];
    return null;
  }

  // ---- Registro (persistente, dentro de `progreso`) ----

  function vacio() { return { visitadas: {}, vistas: {}, probadas: {} }; }

  // Sala desde la que se llega a cada una (recorrido en anchura desde el exterior).
  function previas(salas) {
    var prev = { exterior: null };
    var cola = ['exterior'];
    while (cola.length) {
      var id = cola.shift();
      ((salas[id] && salas[id].objetos) || []).forEach(function (o) {
        if (o.tipo !== 'puerta' || o.destino in prev) return;
        prev[o.destino] = id;
        cola.push(o.destino);
      });
    }
    return prev;
  }

  // Partidas guardadas antes del Chat 5: las salas visitadas se deducen de la sala
  // actual, de lo recogido y de que para llegar a una hay que cruzar las anteriores.
  function reconstruir(estado, salas) {
    var m = vacio();
    var prev = previas(salas);
    Object.keys(salas).forEach(function (id) {
      var huella = id === estado.sala || salas[id].objetos.some(function (o) {
        return o.tipo !== 'puerta' && (estado.recogidos[o.id] || (o.efecto && estado.recogidos[o.efecto]));
      });
      for (var s = huella ? id : null; s && SALAS[s] && !m.visitadas[s]; s = prev[s]) {
        m.visitadas[s] = true;
        if (s !== estado.sala) marcarVistas(m, salas[s], -Infinity, Infinity);
      }
    });
    return m;
  }

  function marcarVistas(m, sala, desde, hasta) {
    sala.objetos.forEach(function (o) {
      if (o.tipo === 'puerta' && o.x >= desde && o.x <= hasta) m.vistas[clave(sala.id, o.id)] = true;
    });
  }

  // Apunta la sala actual y las puertas que se están viendo en pantalla.
  // La primera vez que se pisa una sala emite 'mapa:sala_visitada' {id} (Chat 9).
  function registrar(estado, salas) {
    var sala = salas[estado.sala];
    if (!sala || !SALAS[sala.id]) return;   // el exterior no cuenta como sala
    if (!estado.progreso) estado.progreso = {};
    var m = estado.progreso.mapa;
    var nueva = !m || !m.visitadas[sala.id];
    if (!m) m = estado.progreso.mapa = reconstruir(estado, salas);
    m.visitadas[sala.id] = true;
    if (nueva && LPD.eventos) LPD.eventos.emitir('mapa:sala_visitada', { id: sala.id });
    var cam = limitar(estado.x - ANCHO_VISIBLE / 2, 0, Math.max(0, sala.ancho - ANCHO_VISIBLE));
    marcarVistas(m, sala, cam, cam + ANCHO_VISIBLE);
  }

  // La puerta no se ha abierto y se ha leído por qué: el mapa ya puede decirlo.
  function registrarIntento(estado, salaId, puertaId) {
    var m = estado.progreso && estado.progreso.mapa;
    if (m) m.probadas[clave(salaId, puertaId)] = true;
  }

  function datos(estado) { return (estado.progreso && estado.progreso.mapa) || vacio(); }

  function salasVisitadas(estado) {
    var m = datos(estado);
    return Object.keys(SALAS).filter(function (id) { return m.visitadas[id]; });
  }

  // ---- Lo que muestra el mapa ----

  // Está cerrada si no abre por alguno de sus lados vistos (p. ej. desde dentro de
  // infancia mientras falte material). El requisito solo se dice si ya se conoce.
  function estadoPuerta(estado, salas, puerta, vistos, m) {
    for (var i = 0; i < vistos.length; i++) {
      var lado = buscar(salas[vistos[i]], puerta.lados[vistos[i]]);
      var r = recorrido.comprobarRequisito(estado, lado.requisito, vistos[i]);
      if (r.ok) continue;
      var conocido = r.bloqueo === 'guardia' || m.probadas[clave(vistos[i], lado.id)];
      return { abierta: false, texto: conocido ? r.texto : textos.tancada };
    }
    return { abierta: true, texto: textos.portaOberta };
  }

  function elementos(estado, salas) {
    var m = datos(estado);
    var res = { salas: [], puertas: [], aqui: null };
    salasVisitadas(estado).forEach(function (id) {
      var r = SALAS[id];
      res.salas.push({ id: id, nombre: textos.nomsSales[id], x: r.x, y: r.y, w: r.w, h: r.h });
      if (id === estado.sala) res.aqui = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    });
    PUERTAS.forEach(function (p) {
      var vistos = Object.keys(p.lados).filter(function (s) { return m.visitadas[s] && m.vistas[clave(s, p.lados[s])]; });
      if (!vistos.length) return;
      var e = estadoPuerta(estado, salas, p, vistos, m);
      res.puertas.push({ id: p.id, x: p.x, y: p.y, vertical: p.vertical, salida: !!p.salida, abierta: e.abierta, texto: e.texto });
      if (p.salida && estado.sala === 'exterior') res.aqui = { x: p.x - 26, y: p.y };   // fuera, junto a la salida
    });
    return res;
  }

  // ---- Vista: zoom y desplazamiento. `area` = { x, y, w, h } en pantalla ----

  function ajustar(vista, area) {
    vista.zoom = limitar(vista.zoom, ZOOM_MIN, ZOOM_MAX);
    var mx = area.w / (2 * vista.zoom);
    var my = area.h / (2 * vista.zoom);
    vista.cx = 2 * mx >= PLANO.ancho ? PLANO.ancho / 2 : limitar(vista.cx, mx, PLANO.ancho - mx);
    vista.cy = 2 * my >= PLANO.alto ? PLANO.alto / 2 : limitar(vista.cy, my, PLANO.alto - my);
    return vista;
  }

  function crearVista() { return { zoom: ZOOM_MIN, cx: PLANO.ancho / 2, cy: PLANO.alto / 2 }; }

  function aPantalla(vista, area, x, y) {
    return { x: area.x + area.w / 2 + (x - vista.cx) * vista.zoom, y: area.y + area.h / 2 + (y - vista.cy) * vista.zoom };
  }
  function aPlano(vista, area, px, py) {
    return { x: vista.cx + (px - area.x - area.w / 2) / vista.zoom, y: vista.cy + (py - area.y - area.h / 2) / vista.zoom };
  }

  // Desplaza la vista (dx, dy en píxeles de pantalla).
  function mover(vista, area, dx, dy) {
    vista.cx += dx / vista.zoom;
    vista.cy += dy / vista.zoom;
    return ajustar(vista, area);
  }

  // Amplía o reduce manteniendo fijo el punto (px, py); sin punto, el centro.
  function ampliar(vista, area, factor, px, py) {
    if (px == null) { px = area.x + area.w / 2; py = area.y + area.h / 2; }
    var antes = aPlano(vista, area, px, py);
    vista.zoom = limitar(vista.zoom * factor, ZOOM_MIN, ZOOM_MAX);
    var ahora = aPlano(vista, area, px, py);
    vista.cx += antes.x - ahora.x;
    vista.cy += antes.y - ahora.y;
    return ajustar(vista, area);
  }

  // Puerta bajo el puntero (la más cercana), o null.
  function puertaEn(elems, vista, area, px, py) {
    var mejor = null;
    var mejorD = Infinity;
    if (px < area.x || px > area.x + area.w || py < area.y || py > area.y + area.h) return null;
    elems.puertas.forEach(function (p) {
      var c = aPantalla(vista, area, p.x, p.y);
      var dx = Math.abs(px - c.x);
      var dy = Math.abs(py - c.y);
      var largo = Math.max(18, 18 * vista.zoom);
      var ancho = Math.max(14, 9 * vista.zoom);
      if (dx > (p.vertical ? ancho : largo) || dy > (p.vertical ? largo : ancho)) return;
      if (dx + dy < mejorD) { mejorD = dx + dy; mejor = p; }
    });
    return mejor;
  }

  LPD.mapa = {
    PLANO: PLANO, SALAS: SALAS, PUERTAS: PUERTAS, ZOOM_MIN: ZOOM_MIN, ZOOM_MAX: ZOOM_MAX,
    registrar: registrar, registrarIntento: registrarIntento, salasVisitadas: salasVisitadas,
    elementos: elementos, crearVista: crearVista, ajustar: ajustar, mover: mover, ampliar: ampliar,
    aPantalla: aPantalla, aPlano: aPlano, puertaEn: puertaEn
  };
  if (enNode) module.exports = LPD.mapa;
})(typeof window !== 'undefined' ? window : global);
