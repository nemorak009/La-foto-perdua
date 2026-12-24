(function (global) {
  'use strict';
  // Secretos y sala secreta (Chat 9): easter eggs, gato y escena del sofá.
  // Lógica pura, sin DOM: testeable con Node. Contratos (docs/arquitectura.md §13):
  //   - consume 'secreto:descobert' {id}, 'gato:acariciar' y 'gato:seure' (Chat 3);
  //   - emite 'secreto:registrat' {id} (solo la primera vez), 'gato:acariciat'
  //     {caricies}, 'gato:marxat' y 'escena:sofa' (la abre la interfaz);
  //   - persistente, dentro de `progreso` (el guardado sigue en v1):
  //     `secretos = { id: true }`, `gato = { caricies, marxat }`, `sofaVist`;
  //   - transitorio (no se guarda): `estado.gatoAnim`, `estado.marcadorSo` {id, sala, x, y, t, total}
  //     y `estado.asseguda` (false, 'escena' o 'descans').
  // La puerta secreta y la sección «Secrets» ya leían `progreso.secretos`.
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  var recorrido = enNode ? require('./recorrido.js') : LPD.recorrido;
  if (enNode) require('./eventos.js');

  var CARICIES = 3;             // a la tercera se despierta (concepto §12)
  var DUR_CARICIA = 600;        // ms: se mueve un poco, dormido
  var DUR_FUGIDA = 2200;        // ms: se despierta, zarpazo y se va hacia la puerta
  var DUR_MARCADOR = 1100;      // ms: símbolo de altavoz sobre lo que suena
  var AMB_SO = ['patito', 'hornet'];   // los que tienen efecto de sonido (concepto §11)

  function emitir(nombre, datos) { if (LPD.eventos) LPD.eventos.emitir(nombre, datos); }
  function esObjeto(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

  // Partidas anteriores al Chat 9 (sin estos datos) o con datos imposibles.
  function asegurar(estado) {
    var p = estado.progreso;
    if (!esObjeto(p.secretos)) p.secretos = {};
    if (!esObjeto(p.gato)) p.gato = { caricies: 0, marxat: false };
    var n = p.gato.caricies;
    p.gato.caricies = typeof n === 'number' && n > 0 ? Math.min(CARICIES, Math.floor(n)) : 0;
    p.gato.marxat = p.gato.caricies >= CARICIES;
    return p;
  }

  function descubrir(estado, id) {
    if (recorrido.SECRETOS.indexOf(id) < 0) return;
    if (AMB_SO.indexOf(id) >= 0) {
      var o = estado.cercano;
      var alt = id === 'hornet' ? 122 : 100;   // la figurita es más alta
      estado.marcadorSo = { id: id, sala: estado.sala, x: o ? o.x : estado.x, y: (o && o.y != null ? o.y : 400) - alt, t: DUR_MARCADOR, total: DUR_MARCADOR };
    }
    var s = asegurar(estado).secretos;
    if (s[id]) return;
    s[id] = true;
    emitir('secreto:registrat', { id: id });
  }

  function acariciar(estado) {
    var g = asegurar(estado).gato;
    if (g.marxat) return;
    g.caricies++;
    g.marxat = g.caricies >= CARICIES;
    estado.gatoAnim = { fase: g.marxat ? 'fugida' : 'caricia', t: 0 };
    emitir('gato:acariciat', { caricies: g.caricies });
    if (g.marxat) emitir('gato:marxat', {});
  }

  // El encuentro ocurre una sola vez por partida: queda anotado al empezar, así
  // que recargar a mitad del diálogo no lo repite. Después, «E — Seure» solo la
  // sienta; se levanta con A, D o E (logica.js).
  function sentarse(estado) {
    if (estado.cercano) estado.x = estado.cercano.x;
    if (estado.progreso.sofaVist) { estado.asseguda = 'descans'; return; }
    estado.progreso.sofaVist = true;
    estado.dir = -1;             // mirando a la puerta por la que entra el guardia
    estado.asseguda = 'escena';
    emitir('escena:sofa', {});
  }

  // La llama logica.actualizar: en pausa las animaciones se paran.
  function actualizar(estado, dt) {
    if (estado.asseguda === 'escena') estado.asseguda = false;   // la escena pausa el juego: al volver, ya está de pie
    var a = estado.gatoAnim;
    if (a && (a.t += dt * 1000) >= (a.fase === 'fugida' ? DUR_FUGIDA : DUR_CARICIA)) estado.gatoAnim = null;
    var m = estado.marcadorSo;
    if (m && ((m.t -= dt * 1000) <= 0 || m.sala !== estado.sala)) estado.marcadorSo = null;
  }

  var ref = null;
  var vinculado = false;
  function vincular(estado) {
    ref = estado;
    estado.gatoAnim = null;
    estado.marcadorSo = null;
    estado.asseguda = false;
    asegurar(estado);
    if (vinculado) return;
    vinculado = true;
    LPD.eventos.suscribir('secreto:descobert', function (d) { if (d) descubrir(ref, d.id); });
    LPD.eventos.suscribir('gato:acariciar', function () { acariciar(ref); });
    LPD.eventos.suscribir('gato:seure', function () { sentarse(ref); });
  }

  LPD.secretos = {
    CARICIES: CARICIES, DUR_CARICIA: DUR_CARICIA, DUR_FUGIDA: DUR_FUGIDA, DUR_MARCADOR: DUR_MARCADOR,
    vincular: vincular, actualizar: actualizar
  };
  if (enNode) module.exports = LPD.secretos;
})(typeof window !== 'undefined' ? window : global);
