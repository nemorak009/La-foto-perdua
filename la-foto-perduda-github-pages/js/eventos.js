(function (global) {
  'use strict';
  // Bus de eventos mínimo (Chat 3). Coordina el recorrido con el guardia (Chat 4),
  // los puestos (Chat 7), el reproductor (Chat 8) y los secretos (Chat 9) sin
  // acoplar la lógica entre módulos.
  //
  // Contrato: suscribir(nombre, fn) / emitir(nombre, datos). `emitir` es síncrono
  // y seguro: un suscriptor que falle no rompe el resto. `historial()` es solo
  // para depuración y pruebas.
  var LPD = global.LPD = global.LPD || {};
  var suscriptores = {};
  var historial = [];

  function suscribir(nombre, fn) {
    if (typeof fn !== 'function') return;
    (suscriptores[nombre] = suscriptores[nombre] || []).push(fn);
  }

  function emitir(nombre, datos) {
    historial.push({ nombre: nombre, datos: datos || null });
    var lista = suscriptores[nombre] || [];
    for (var i = 0; i < lista.length; i++) {
      try { lista[i](datos); } catch (_) { /* un suscriptor no debe romper el juego */ }
    }
  }

  function limpiar() { suscriptores = {}; historial = []; }

  LPD.eventos = {
    suscribir: suscribir,
    emitir: emitir,
    limpiar: limpiar,
    historial: function () { return historial; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LPD.eventos;
})(typeof window !== 'undefined' ? window : global);
