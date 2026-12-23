(function (global) {
  'use strict';
  // Puestos interactivos (Chat 7): lógica pura, sin DOM ni canvas.
  // Consume los eventos minijuego:solar y minijuego:satelits del Chat 3, fija
  // `minijuegos.solar.completado` (contrato de visibilidad de pieza_solar) y
  // guarda el progreso parcial en `estado.minijuegos`. No implementa audio ni
  // logros: emite marcadores para los Chats 8 y 9.
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  var textos = enNode ? require('./textos.js') : LPD.textos;

  function emitir(nombre, datos) { if (LPD.eventos) LPD.eventos.emitir(nombre, datos); }
  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }

  var SOLAR = {
    objetivo: -30,          // graus: 0 = cap a la dreta, negatiu = cap amunt
    inicio: 30,
    paso: 10,               // decisió de la usuària: 10° per pulsació
    tolerancia: 15,         // decisió de la usuària: ±15°
    min: -90,
    max: 90,
    durActivacion: 1500,    // decisió de la usuària: animacions curtes
    durTextFinal: 10000,    // text aprovat visible 10 s abans de tornar
    durCompartimento: 1500,
    plat: { x: 420, y: 300 },
    sol: { x: 645, y: 170 } // plat + 260 * (cos -30°, sin -30°)
  };

  var SATELITS = {
    durSenyal: 1200,        // decisió de la usuària: animacions curtes
    umbral: 55,             // px entre el centre de la peça i el del buit
    puntos: {
      origen: { x: 210, y: 215 },   // zona remota
      satelit: { x: 480, y: 150 },
      centre: { x: 750, y: 215 }    // centre mèdic
    },
    // Dos peces de connexió, cadascuna amb el seu buit (sense textos nous:
    // es distingeixen per color i posició).
    pecas: {
      '1': { tray: { x: 300, y: 392 }, hueco: { x: 345, y: 182.5 }, color: '#d98a2a' },
      '2': { tray: { x: 660, y: 392 }, hueco: { x: 615, y: 182.5 }, color: '#3f6aa8' }
    }
  };

  // Rectángulos comunes de la pantalla interactiva (compartidos con el dibujo).
  var PANEL = { x: 60, y: 34, w: 840, h: 472 };
  var BOTON_TANCA = { id: 'tancar', texto: textos.tanca, x: 770, y: 452, w: 104, h: 36 };
  var FLETXES = [
    { id: 'fletxa-esq', x: 290, y: 392, w: 72, h: 56, dir: -1, sentit: -1 },
    { id: 'fletxa-dreta', x: 478, y: 392, w: 72, h: 56, dir: 1, sentit: 1 }
  ];

  function objecto(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
  function entero(v, def, min, max) {
    if (typeof v !== 'number' || !isFinite(v)) return def;
    return limitar(Math.round(v), min, max);
  }

  function completado(estado, id) {
    var m = estado && estado.minijuegos;
    return !!(m && m[id] && m[id].completado);
  }

  // Normaliza minijuegos al cargar (guardado v1, sin cambiar la versión).
  function asegurar(estado) {
    if (!objecto(estado.minijuegos)) estado.minijuegos = {};
    var m = estado.minijuegos;
    Object.keys(m).forEach(function (k) {
      if (k !== 'solar' && k !== 'satelits') delete m[k];
    });
    if (!objecto(m.solar)) m.solar = {};
    m.solar.angulo = entero(m.solar.angulo, SOLAR.inicio, SOLAR.min, SOLAR.max);
    m.solar.completado = !!m.solar.completado;
    if (!objecto(m.satelits)) m.satelits = {};
    if (!objecto(m.satelits.colocades)) m.satelits.colocades = {};
    Object.keys(m.satelits.colocades).forEach(function (k) {
      if (!SATELITS.pecas[k] || !m.satelits.colocades[k]) delete m.satelits.colocades[k];
    });
    m.satelits.completado = !!m.satelits.completado;
    return m;
  }

  function abrir(estado, id) {
    if (id !== 'solar' && id !== 'satelits') return null;
    if (completado(estado, id)) return null;   // no repetible tras completar
    asegurar(estado);
    if (id === 'solar') {
      return { id: 'solar', fase: 'orientacio', t: 0 };
    }
    return { id: 'satelits', fase: 'connectar', t: 0, arrastrando: null };
  }

  function cercaDelSol(angulo) {
    return Math.abs(angulo - SOLAR.objetivo) <= SOLAR.tolerancia;
  }

  // Flechas del solar: gira 10° por pulsación; al entrar en la tolerancia el
  // sistema se activa automáticamente (no hace falta confirmar).
  function girar(estado, puesto, dir) {
    if (!puesto || puesto.id !== 'solar' || puesto.fase !== 'orientacio') return false;
    var s = asegurar(estado).solar;
    s.angulo = limitar(s.angulo + dir * SOLAR.paso, SOLAR.min, SOLAR.max);
    if (cercaDelSol(s.angulo)) {
      s.angulo = SOLAR.objetivo;
      s.completado = true;
      puesto.fase = 'activacio';
      puesto.t = 0;
      emitir('minijuego:actvat', { id: 'solar' });
      return true;
    }
    return false;
  }

  // Elementos pulsables de la pantalla (los mismos rectángulos que dibuja
  // render_puestos.js). Sin textos nuevos: solo botón «Tanca», flechas y piezas.
  function elementos(estado, puesto) {
    if (!puesto) return [];
    var elems = [];
    if (puesto.id === 'solar' && puesto.fase === 'orientacio') {
      FLETXES.forEach(function (f) {
        elems.push({ id: f.id, x: f.x, y: f.y, w: f.w, h: f.h, dir: f.dir, sentit: f.sentit, apunta: function () { return true; } });
      });
      elems.push(BOTON_TANCA);
    } else if (puesto.id === 'satelits' && puesto.fase === 'connectar') {
      var c = asegurar(estado).satelits.colocades;
      Object.keys(SATELITS.pecas).forEach(function (id) {
        if (c[id]) return;   // encajada: ya no se arrastra
        var t = SATELITS.pecas[id].tray;
        elems.push({
          id: 'peca:' + id, pieza: id, x: t.x - 62, y: t.y - 20, w: 124, h: 40,
          apunta: function () { return true; }
        });
      });
      elems.push(BOTON_TANCA);
    }
    return elems;
  }

  function pecaCentro(puesto, id) {
    if (puesto && puesto.arrastrando && puesto.arrastrando.id === id) {
      return { x: puesto.arrastrando.x, y: puesto.arrastrando.y };
    }
    return SATELITS.pecas[id].tray;
  }

  // Soltar una pieza de satélites: si cae cerca de su hueco encaja y queda
  // fijada; si no, vuelve a la bandeja sin penalización ni límite de tiempo.
  function soltarPeca(estado, puesto, id) {
    if (!puesto || puesto.id !== 'satelits' || puesto.fase !== 'connectar') return false;
    if (!SATELITS.pecas[id]) return false;
    var pos = puesto.arrastrando;
    puesto.arrastrando = null;
    if (!pos || pos.id !== id) return false;
    var c = asegurar(estado).satelits;
    if (c.colocades[id]) return false;
    if (dist(pos, SATELITS.pecas[id].hueco) > SATELITS.umbral) return false;
    c.colocades[id] = true;
    emitir('minijuego:peca_encaixada', { id: 'satelits', peca: id });
    if (c.colocades['1'] && c.colocades['2']) {
      c.completado = true;
      puesto.fase = 'senyal';
      puesto.t = 0;
      emitir('minijuego:actvat', { id: 'satelits' });
    }
    return true;
  }

  // Avanza las fases temporales. Devuelve 'tancar' cuando hay que volver a la
  // sala automáticamente; `interfaz` cierra la capa y emite minijuego:completat.
  function actualizar(estado, puesto, dt) {
    if (!puesto) return null;
    var ms = (dt || 0) * 1000;
    puesto.t = (puesto.t || 0) + ms;
    if (puesto.id === 'solar') {
      if (puesto.fase === 'activacio' && puesto.t >= SOLAR.durActivacion) {
        puesto.fase = 'textFinal';
        puesto.t = 0;
      } else if (puesto.fase === 'textFinal' && puesto.t >= SOLAR.durTextFinal) {
        return 'tancar';
      }
    } else if (puesto.id === 'satelits') {
      if (puesto.fase === 'senyal' && puesto.t >= SATELITS.durSenyal) return 'tancar';
    }
    return null;
  }

  // Apertura del compartimento de la sala solar al volver del puesto.
  function abrirCompartimento(estado) {
    if (!estado.progreso.compartimentSolar) estado.progreso.compartimentSolar = { t: 0 };
  }
  function actualizarCompartimento(estado, dt) {
    var c = estado.progreso && estado.progreso.compartimentSolar;
    if (!c) return;
    c.t = Math.min(SOLAR.durCompartimento, (c.t || 0) + (dt || 0) * 1000);
  }
  function fraccionCompartimento(estado) {
    var c = estado.progreso && estado.progreso.compartimentSolar;
    return c ? limitar((c.t || 0) / SOLAR.durCompartimento, 0, 1) : 0;
  }

  var api = {
    SOLAR: SOLAR, SATELITS: SATELITS, PANEL: PANEL,
    BOTON_TANCA: BOTON_TANCA, FLETXES: FLETXES,
    asegurar: asegurar, completado: completado, abrir: abrir, girar: girar,
    cercaDelSol: cercaDelSol, elementos: elementos, pecaCentro: pecaCentro,
    soltarPeca: soltarPeca, actualizar: actualizar,
    abrirCompartimento: abrirCompartimento,
    actualizarCompartimento: actualizarCompartimento,
    fraccionCompartimento: fraccionCompartimento
  };
  LPD.puestos = api;
  if (enNode) module.exports = api;
})(typeof window !== 'undefined' ? window : global);
