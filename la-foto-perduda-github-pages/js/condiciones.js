(function (global) {
  'use strict';
  // Condiciones de los 15 logros (Chat 9). Lógica pura, sin DOM. La lista, el
  // guardado y el aviso siguen en logros.js (Chat 5): aquí solo se decide cuándo
  // llamar a `LPD.logros.desbloquear(id)`, que ignora las repeticiones.
  //
  // Todo se deduce de la partida en curso (`ref`), así que no se mezclan datos de
  // dos partidas. `revisar(estado)` se usa también al continuar una partida que
  // ya cumplía una condición (decisión de la usuaria).
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  var recorrido = enNode ? require('./recorrido.js') : LPD.recorrido;
  var mapa = enNode ? require('./mapa.js') : LPD.mapa;
  var puestos = enNode ? require('./puestos.js') : LPD.puestos;
  var audio = enNode ? require('./audio.js') : LPD.audio;
  var logros = enNode ? require('./logros.js') : LPD.logros;
  if (enNode) require('./eventos.js');

  function guardia(e) { return e.progreso.guardia || {}; }
  function superado(e, id) { return !!(guardia(e).superados || {})[id]; }
  function capturas(e, id) { return (guardia(e).capturas || {})[id] || 0; }
  function secreto(id) { return function (e) { return !!(e.progreso.secretos || {})[id]; }; }

  // Encuentros obligatorios: el de la sala técnica es opcional y no cuenta.
  var OBLIGATORIOS = ['infancia', 'pasillo'];

  // Lo que la partida guardada puede demostrar por sí sola.
  var CONDICIONES = {
    per_que: function (e) { return !!(e.progreso.gato && e.progreso.gato.marxat); },
    trencaclosques: function (e) { return !!e.progreso.fotoCompleta; },
    com_un_moix: function (e) {
      var a = guardia(e).amagada || {};
      return Object.keys(a).some(function (id) { return a[id] && superado(e, id); });
    },
    exploradora_nata: function (e) { return mapa.salasVisitadas(e).length === Object.keys(mapa.SALAS).length; },
    colleccionista: function (e) { return recorrido.contarColeccionables(e) === recorrido.COLECCIONABLES.length; },
    fanatica_radio: function (e) {
      var c = e.progreso.cassetsIniciats || {};
      return audio.CASSETS.every(function (x) { return c[x.id]; });
    },
    investigadora: function (e) { return recorrido.contarDocumentos(e) === recorrido.DOCUMENTOS.length; },
    t_avorreixes: function (e) { return puestos.completado(e, 'solar') && puestos.completado(e, 'satelits'); },
    ni_una_esgarrapada: function (e) {
      return OBLIGATORIOS.every(function (id) { return superado(e, id) && !capturas(e, id); });
    },
    segona_oportunitat: function (e) {
      return Object.keys(guardia(e).superados || {}).some(function (id) { return superado(e, id) && capturas(e, id) > 0; });
    },
    // Al salir con la foto se marca historiaCompletada; mientras quede
    // `salidaFinal` pendiente, la cinemática todavía no se ha visto.
    bon_viatge: function (e) { return !!e.progreso.historiaCompletada && !e.progreso.salidaFinal; },
    astroneer: secreto('patito'),
    llicencia: secreto('hornet'),
    inicials: secreto('iniciales')
    // cineasta: haber visto el vídeo entero no queda en la partida; lo concede
    // directamente su evento.
  };

  function revisar(estado, ids) {
    (ids || Object.keys(CONDICIONES)).forEach(function (id) {
      if (CONDICIONES[id](estado)) logros.desbloquear(id);
    });
  }

  var EVENTOS = {
    'gato:acariciat': ['per_que'],
    'fotografia:completada': ['trencaclosques'],
    'guardia:superado': ['com_un_moix', 'ni_una_esgarrapada', 'segona_oportunitat'],
    'mapa:sala_visitada': ['exploradora_nata'],
    'coleccionable:recogut': ['colleccionista'],
    'document:recogit': ['investigadora'],
    'minijuego:completat': ['t_avorreixes'],
    'secreto:registrat': ['astroneer', 'llicencia', 'inicials']
  };

  var ref = null;
  var vinculado = false;
  function vincular(estado) {
    ref = estado;
    if (vinculado) return;
    vinculado = true;
    Object.keys(EVENTOS).forEach(function (nombre) {
      LPD.eventos.suscribir(nombre, function () { revisar(ref, EVENTOS[nombre]); });
    });
    // Basta con iniciarlas, en la misma partida (decisión de la usuaria).
    LPD.eventos.suscribir('audio:casset_reproduint', function (d) {
      var c = ref.progreso.cassetsIniciats || (ref.progreso.cassetsIniciats = {});
      c[d.id] = true;
      revisar(ref, ['fanatica_radio']);
    });
    LPD.eventos.suscribir('proyeccion:completada', function (d) { if (d && d.saltat === false) logros.desbloquear('cineasta'); });
    LPD.eventos.suscribir('cinematica:final_mostrada', function () { logros.desbloquear('bon_viatge'); });
  }

  LPD.condiciones = { CONDICIONES: CONDICIONES, vincular: vincular, revisar: revisar };
  if (enNode) module.exports = LPD.condiciones;
})(typeof window !== 'undefined' ? window : global);
