(function (global) {
  'use strict';
  // Persistencia aislada del navegador; lógica de serialización no depende del DOM.
  var VERSION = 1;
  var CLAVE_PARTIDA = 'la-foto-perduda.partida';
  var CLAVE_AJUSTES = 'la-foto-perduda.ajustes';
  var CLAVE_LOGROS = 'la-foto-perduda.logros';
  var LPD = global.LPD = global.LPD || {};
  var textos = (typeof module !== 'undefined' && module.exports) ? require('./textos.js') : LPD.textos;
  var fotografia = (typeof module !== 'undefined' && module.exports) ? require('./fotografia.js') : LPD.fotografia;
  var puestos = (typeof module !== 'undefined' && module.exports) ? require('./puestos.js') : LPD.puestos;
  var VOLUMENES = ['volumen', 'musica', 'efectes', 'veus'];   // de 0 a 1 (Chat 5)
  function copia(obj) { return JSON.parse(JSON.stringify(obj)); }
  // `modo`: 'teclado' | 'tactil' | null. Null = encara no escollit: la pantalla
  // de selecció del modo de control (adaptació mòbil) s'obre una vegada abans
  // de començar. Quan s'ha escollit, es guarda amb la resta d'ajustos.
  function valoresAjustes() { return { volumen: 1, musica: 1, efectes: 1, veus: 1, subtitols: true, modo: null }; }
  function valoresLogros() { return {}; }
  function serializar(estado) {
    return { version: VERSION, estado: {
      sala: estado.sala, x: estado.x, dir: estado.dir, recogidos: copia(estado.recogidos || {}),
      avisos: copia(estado.avisos || {}), minijuegos: copia(estado.minijuegos || {}),
      encuentrosPendientes: copia(estado.encuentrosPendientes || {}), progreso: copia(estado.progreso || {})
    }};
  }
  function leer(storage, key) {
    try { var raw = storage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (_) { return null; }
  }
  function guardarEstado(storage, estado) {
    try { storage.setItem(CLAVE_PARTIDA, JSON.stringify(serializar(estado))); return true; } catch (_) { return false; }
  }
  function cargarEstado(storage, logica, salas) {
    var dato = leer(storage, CLAVE_PARTIDA);
    var e = logica.crearEstado();
    if (!dato || dato.version !== VERSION || !dato.estado || !salas[dato.estado.sala]) return e;
    var s = dato.estado;
    e.sala = s.sala;
    var ancho = salas[e.sala].ancho;
    e.x = typeof s.x === 'number' && isFinite(s.x) ? Math.max(14, Math.min(ancho - 14, s.x)) : e.x;
    e.dir = s.dir === -1 ? -1 : 1;
    e.recogidos = s.recogidos && typeof s.recogidos === 'object' ? s.recogidos : {};
    e.avisos = Object.assign(e.avisos, s.avisos || {});
    e.minijuegos = s.minijuegos || {};
    e.encuentrosPendientes = s.encuentrosPendientes || {};
    e.progreso = s.progreso || {};
    asegurarVistos(e);
    // Chat 6: las piezas encajadas quedan fijadas; las no encajadas vuelven al
    // lateral (como al cerrar la sección) y `fotoCompleta` se resincroniza.
    if (fotografia) fotografia.devolverAlLateral(e);
    // Chat 7: normaliza el progreso parcial de los puestos al cargar.
    if (puestos) puestos.asegurar(e);
    // Cola, actual, cercano y mensajesEncolados nunca se restauran.
    return e;
  }
  // Partidas guardadas antes de que existiera la marca de «nuevo»: lo que ya
  // tenían se da por visto, para no marcarlo todo de golpe.
  function asegurarVistos(e) {
    var v = e.progreso.vistos;
    if (v && typeof v === 'object' && !Array.isArray(v)) return;
    v = e.progreso.vistos = {};
    [e.recogidos, e.progreso.secretos || {}].forEach(function (lista) {
      Object.keys(lista).forEach(function (id) { if (lista[id]) v[id] = true; });
    });
  }
  function guardarObjeto(storage, key, value) {
    try { storage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
  }
  function cargarObjeto(storage, key, defaults) {
    var v = leer(storage, key);
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.assign(defaults(), v) : defaults();
  }
  function cargarAjustes(storage) {
    var a = cargarObjeto(storage, CLAVE_AJUSTES, valoresAjustes);
    VOLUMENES.forEach(function (k) { if (typeof a[k] !== 'number' || !(a[k] >= 0 && a[k] <= 1)) a[k] = 1; });
    if (a.modo !== 'teclado' && a.modo !== 'tactil') a.modo = null;   // no escollit o valor antic
    return a;
  }
  // ¿Hay una partida que se pueda continuar? (pantalla principal, Chat 5)
  function hayPartida(storage, salas) {
    var d = leer(storage, CLAVE_PARTIDA);
    return !!(d && d.version === VERSION && d.estado && salas[d.estado.sala]);
  }
  function nuevaPartida(storage, logica, confirmar) {
    if (leer(storage, CLAVE_PARTIDA) && !confirmar(textos.confirmaNova)) return null;
    var e = logica.crearEstado();
    guardarEstado(storage, e);
    return e;
  }
  LPD.guardado = { VERSION: VERSION, CLAVE_PARTIDA: CLAVE_PARTIDA, CLAVE_AJUSTES: CLAVE_AJUSTES,
    CLAVE_LOGROS: CLAVE_LOGROS, valoresAjustes: valoresAjustes, valoresLogros: valoresLogros,
    serializar: serializar, guardarEstado: guardarEstado, cargarEstado: cargarEstado,
    VOLUMENES: VOLUMENES, hayPartida: hayPartida, cargarAjustes: cargarAjustes,
    guardarAjustes: function (s, a) { return guardarObjeto(s, CLAVE_AJUSTES, a); },
    cargarLogros: function (s) { return cargarObjeto(s, CLAVE_LOGROS, valoresLogros); },
    guardarLogros: function (s, a) { return guardarObjeto(s, CLAVE_LOGROS, a); }, nuevaPartida: nuevaPartida };
  if (typeof module !== 'undefined' && module.exports) module.exports = LPD.guardado;
})(typeof window !== 'undefined' ? window : global);
