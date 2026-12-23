(function (global) {
  'use strict';
  // Logros (Chat 5): lista, contador y desbloqueo. Lógica pura.
  // Las condiciones de cada uno son del Chat 9: solo tiene que llamar a
  // `LPD.logros.desbloquear(id)` cuando se cumplan; repetir la llamada no hace nada.
  // Emite 'assoliment:desbloquejat' {id} (aviso en pantalla; sonido en el Chat 8).
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  var textos = enNode ? require('./textos.js') : LPD.textos;
  if (enNode) require('./eventos.js');

  var IDS = Object.keys(textos.assoliments);
  // Los de los easter eggs no se ven, ni se cuentan, hasta conseguirlos.
  var OCULTOS = ['astroneer', 'llicencia', 'inicials'];

  var conseguidos = {};
  var alGuardar = null;

  // `datos` = lo que devuelve guardado.cargarLogros: { id: true }.
  function vincular(datos, guardar) {
    conseguidos = datos || {};
    alGuardar = guardar || null;
  }

  function desbloquear(id) {
    if (IDS.indexOf(id) < 0 || conseguidos[id]) return false;
    conseguidos[id] = true;
    if (alGuardar) alGuardar(conseguidos);
    LPD.eventos.emitir('assoliment:desbloquejat', { id: id });
    return true;
  }

  // Lo que se puede enseñar: los normales siempre y los ocultos ya conseguidos.
  function lista() {
    return IDS.map(function (id) {
      return {
        id: id, nom: textos.assoliments[id].nom, condicio: textos.assoliments[id].condicio,
        conseguido: !!conseguidos[id], secreto: OCULTOS.indexOf(id) >= 0
      };
    }).filter(function (l) { return !l.secreto || l.conseguido; });
  }

  // El total cuenta solo los visibles, para no delatar cuántos ocultos hay.
  function contador() {
    var visibles = lista();
    return { conseguidos: visibles.filter(function (l) { return l.conseguido; }).length, total: visibles.length };
  }

  LPD.logros = { IDS: IDS, OCULTOS: OCULTOS, vincular: vincular, desbloquear: desbloquear, lista: lista, contador: contador };
  if (enNode) module.exports = LPD.logros;
})(typeof window !== 'undefined' ? window : global);
