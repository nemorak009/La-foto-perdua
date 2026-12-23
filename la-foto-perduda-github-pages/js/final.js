(function (global) {
  'use strict';
  // Salida y cinemática final (Chat 6). Lógica pura, sin DOM.
  // Flujo aprobado (concepto §4 y propuesta §7; avance/historiaCompletada
  // decididos por la usuaria en el Chat 6):
  //   - con las seis piezas colocadas (`progreso.fotoCompleta`), al salir del
  //     vestíbulo al exterior se marca `progreso.historiaCompletada` AL SALIR,
  //     se deja
  //     `progreso.salidaFinal = { primera }` y se emite `salida:final`;
  //   - la primera vez la interfaz muestra la cinemática y al confirmarla
  //     pregunta «Torna a l’edifici» / «Torna a la pantalla principal»;
  //   - en salidas posteriores pregunta primero «Vols tornar a veure la
  //     cinemàtica?» («Sí» la muestra; «Salta-la» va directa a esas opciones);
  //   - `salidaFinal` es persistente dentro de `progreso`: si se guarda o se
  //     recarga entre la salida y abrir la cinemática, la interfaz la consume
  //     al continuar la partida y no se pierde el final.
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  if (enNode) require('./eventos.js');

  function emitir(nombre, datos) { if (LPD.eventos) LPD.eventos.emitir(nombre, datos); }

  // Se llama justo después de cambiar de sala a `destino` (logica.js, al usar
  // una puerta). Devuelve { primera } si era la salida con la foto completa.
  function alSalirAlExterior(estado, destino) {
    if (!estado || !estado.progreso) return null;
    if (destino !== 'exterior' || estado.sala !== 'exterior') return null;
    if (!estado.progreso.fotoCompleta) return null;
    if (estado.progreso.salidaFinal) return estado.progreso.salidaFinal;
    var primera = !estado.progreso.historiaCompletada;
    estado.progreso.historiaCompletada = true;
    estado.progreso.salidaFinal = { primera: primera };
    emitir('salida:final', { primera: primera });
    return estado.progreso.salidaFinal;
  }

  // La interfaz consume la salida pendiente al abrir su capa. Devuelve los
  // datos o null si no había ninguno.
  function consumirSalida(estado) {
    if (!estado || !estado.progreso || !estado.progreso.salidaFinal) return null;
    var datos = estado.progreso.salidaFinal;
    delete estado.progreso.salidaFinal;
    return datos;
  }

  function haySalidaPendiente(estado) {
    return !!(estado && estado.progreso && estado.progreso.salidaFinal);
  }

  // «Torna a l’edifici»: aparece en el vestíbulo conservando todo lo de la
  // partida (concepto §4). La posición es la de entrada desde el exterior.
  function alEdificio(estado, salas) {
    var x = 110;
    if (salas && salas.exterior) {
      (salas.exterior.objetos || []).forEach(function (o) {
        if (o.id === 'puerta_entrada' && typeof o.spawnX === 'number') x = o.spawnX;
      });
    }
    estado.sala = 'vestibulo';
    estado.x = x;
    estado.dir = 1;
    estado.moviendo = false;
    estado.cercano = null;
    if (!estado.progreso) estado.progreso = {};
    estado.progreso.entrada = { sala: 'vestibulo', x: x };
    return estado;
  }

  LPD.final = {
    alSalirAlExterior: alSalirAlExterior,
    consumirSalida: consumirSalida,
    haySalidaPendiente: haySalidaPendiente,
    alEdificio: alEdificio
  };
  if (enNode) module.exports = LPD.final;
})(typeof window !== 'undefined' ? window : global);
