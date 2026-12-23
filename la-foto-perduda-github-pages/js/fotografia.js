(function (global) {
  'use strict';
  // Fotografía (Chat 6): colocación de las seis piezas. Lógica pura, sin DOM:
  // la posición se guarda en coordenadas del canvas 960×540 de la carpeta.
  // Contratos (ver docs/arquitectura.md §10):
  //   - persistente (dentro de `progreso`, así que guardado.js ya lo guarda):
  //     `progreso.fotografia = { colocadas: {pieza:true}, posiciones: {pieza:{x,y}} }`
  //     y `progreso.fotoCompleta` sincronizado con «las seis colocadas»;
  //   - una pieza recogida y no encajada vive en el lateral (bandeja derecha) o
  //     donde se soltó mientras la sección sigue abierta; al salir de la sección
  //     o al cargar devuelve al lateral (concepto §4);
  //   - al soltar una pieza a ≤ UMBRAL_ENCAJE px del centro de su hueco encaja,
  //     queda fijada y emite `fotografia:pieza_encajada`; la última emite además
  //     `fotografia:completada` (sonido del clic: Chat 8; logro: Chat 9);
  //   - el orden es libre: cada pieza tiene su hueco (índice en PIEZAS, fila a
  //     fila) y se puede encajar en cualquier orden, también la del cine antes
  //     que alguna exterior una vez recogida.
  // La foto (`imagen_puzzle.jpg`, 4:5) la dibuja render_interfaz.js. Aquí solo hay
  // geometría y estado.
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  if (enNode) { require('./eventos.js'); require('./recorrido.js'); }

  var PIEZAS = (LPD.recorrido && LPD.recorrido.PIEZAS) ||
    ['pieza_vestibulo', 'pieza_infancia', 'pieza_banco', 'pieza_cartel', 'pieza_solar', 'pieza_cine'];

  // Orden del lateral. Es fijo y está mezclado: ninguna pieza cae en su propio
  // sitio de la rejilla ni al lado de la que le toca, así que la bandeja no enseña
  // la foto montada.
  var ORDEN_BANDEJA = ['pieza_solar', 'pieza_banco', 'pieza_cartel', 'pieza_cine', 'pieza_infancia', 'pieza_vestibulo'];

  // Tablero (página izquierda de la carpeta): 3×2 huecos. Entero mide 273×342, la
  // proporción 4:5 de la foto, para que no salga estirada.
  var TABLERO = { x: 120, y: 108, anchoPieza: 87, altoPieza: 168, separacion: 6, columnas: 3, filas: 2 };
  TABLERO.ancho = TABLERO.columnas * TABLERO.anchoPieza + (TABLERO.columnas - 1) * TABLERO.separacion;
  TABLERO.alto = TABLERO.filas * TABLERO.altoPieza + (TABLERO.filas - 1) * TABLERO.separacion;
  // Lateral/bandeja (página derecha): las mismas piezas, en 3×2.
  var BANDEJA = { x: 568, y: 108, anchoPieza: 87, altoPieza: 168, separacion: 6, columnas: 3, filas: 2 };
  BANDEJA.ancho = BANDEJA.columnas * BANDEJA.anchoPieza + (BANDEJA.columnas - 1) * BANDEJA.separacion;
  BANDEJA.alto = BANDEJA.filas * BANDEJA.altoPieza + (BANDEJA.filas - 1) * BANDEJA.separacion;

  var UMBRAL_ENCAJE = 46;   // px entre centros para que la pieza encaje sola
  // Una pieza arrastrada no puede salirse de las dos páginas de la carpeta.
  var LIMITE = { minX: 78, maxX: 882, minY: 128, maxY: 438 };

  function emitir(nombre, datos) { if (LPD.eventos) LPD.eventos.emitir(nombre, datos); }
  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function huecoDe(id) { return PIEZAS.indexOf(id); }
  function esPieza(id) { return huecoDe(id) >= 0; }

  function rectEn(rejilla, indice) {
    var col = indice % rejilla.columnas;
    var fila = Math.floor(indice / rejilla.columnas);
    return {
      x: rejilla.x + col * (rejilla.anchoPieza + rejilla.separacion),
      y: rejilla.y + fila * (rejilla.altoPieza + rejilla.separacion),
      w: rejilla.anchoPieza, h: rejilla.altoPieza
    };
  }
  function centro(r) { return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
  function huecoRect(id) { return rectEn(TABLERO, huecoDe(id)); }
  function huecoCentro(id) { return centro(huecoRect(id)); }
  function bandejaRect(indice) { return rectEn(BANDEJA, indice); }
  function bandejaCentro(indice) { return centro(bandejaRect(indice)); }

  function recogidas(estado) {
    return PIEZAS.filter(function (id) { return !!(estado.recogidos && estado.recogidos[id]); });
  }
  // Las que siguen en el lateral, en el orden mezclado de la bandeja.
  function sinColocar(estado, datos) {
    return ORDEN_BANDEJA.filter(function (id) {
      return !!(estado.recogidos && estado.recogidos[id]) && !datos.colocadas[id];
    });
  }
  function contarColocadas(estado, datos) {
    return recogidas(estado).filter(function (id) { return !!datos.colocadas[id]; }).length;
  }
  function todasColocadas(estado, datos) {
    return recogidas(estado).length === PIEZAS.length && contarColocadas(estado, datos) === PIEZAS.length;
  }

  // Crea/normaliza `progreso.fotografia`: solo piezas recogidas, posiciones
  // finitas. Las colocadas quedan fijadas en su hueco; las demás conservan la
  // posición que tengan (si falta, su sitio en el lateral).
  function asegurar(estado) {
    if (!estado.progreso || typeof estado.progreso !== 'object') estado.progreso = {};
    var datos = estado.progreso.fotografia;
    if (!datos || typeof datos !== 'object') datos = estado.progreso.fotografia = {};
    if (!datos.colocadas || typeof datos.colocadas !== 'object') datos.colocadas = {};
    if (!datos.posiciones || typeof datos.posiciones !== 'object') datos.posiciones = {};
    Object.keys(datos.colocadas).forEach(function (id) { if (!esPieza(id)) delete datos.colocadas[id]; });
    Object.keys(datos.posiciones).forEach(function (id) { if (!esPieza(id)) delete datos.posiciones[id]; });
    PIEZAS.forEach(function (id) {
      var hallada = !!(estado.recogidos && estado.recogidos[id]);
      if (!hallada) { delete datos.colocadas[id]; delete datos.posiciones[id]; return; }
      if (datos.colocadas[id]) {
        datos.posiciones[id] = huecoCentro(id);
        return;
      }
      var p = datos.posiciones[id];
      if (!p || typeof p.x !== 'number' || !isFinite(p.x) || typeof p.y !== 'number' || !isFinite(p.y)) {
        var i = sinColocar(estado, datos).indexOf(id);
        datos.posiciones[id] = bandejaCentro(i >= 0 ? i : 0);
      }
    });
    estado.progreso.fotoCompleta = todasColocadas(estado, datos);
    return datos;
  }

  // Las piezas no encajadas vuelven al lateral, en ORDEN_BANDEJA. Se llama al
  // recoger una pieza, al salir de la sección Fotografia y al cargar (concepto §4).
  function devolverAlLateral(estado) {
    var datos = asegurar(estado);
    sinColocar(estado, datos).forEach(function (id, i) {
      datos.posiciones[id] = bandejaCentro(i);
    });
    return datos;
  }

  // Una pieza recién recogida en el juego aparece en el lateral. Se recolocan todas:
  // la nueva puede ir antes que otras, y dos en el mismo sitio se taparían.
  function alRecogerPieza(estado, id) {
    if (!esPieza(id) || !estado.recogidos || !estado.recogidos[id]) return;
    devolverAlLateral(estado);
  }

  function posicionDe(estado, id) {
    var datos = asegurar(estado);
    var p = datos.posiciones[id];
    return p ? { x: p.x, y: p.y } : null;
  }

  // Mueve el centro de la pieza (solo si está recogida y no fijada).
  function moverPieza(estado, id, x, y) {
    var datos = asegurar(estado);
    if (!esPieza(id) || !estado.recogidos || !estado.recogidos[id] || datos.colocadas[id]) return null;
    if (typeof x !== 'number' || !isFinite(x) || typeof y !== 'number' || !isFinite(y)) return null;
    datos.posiciones[id] = {
      x: limitar(x, LIMITE.minX, LIMITE.maxX),
      y: limitar(y, LIMITE.minY, LIMITE.maxY)
    };
    return { x: datos.posiciones[id].x, y: datos.posiciones[id].y };
  }

  // Suelta la pieza: encaja si su centro está en su hueco (≤ UMBRAL_ENCAJE px);
  // si no, se queda donde está mientras la sección siga abierta.
  function soltarPieza(estado, id) {
    var datos = asegurar(estado);
    if (!esPieza(id) || !estado.recogidos || !estado.recogidos[id] || datos.colocadas[id]) {
      return { encajada: false, completada: !!estado.progreso.fotoCompleta };
    }
    var p = datos.posiciones[id];
    var h = huecoCentro(id);
    var d = Math.hypot(p.x - h.x, p.y - h.y);
    if (d > UMBRAL_ENCAJE) return { encajada: false, completada: !!estado.progreso.fotoCompleta };
    datos.colocadas[id] = true;
    datos.posiciones[id] = h;
    emitir('fotografia:pieza_encajada', { id: id });
    var completa = todasColocadas(estado, datos);
    estado.progreso.fotoCompleta = completa;
    if (completa) emitir('fotografia:completada', {});
    return { encajada: true, completada: completa };
  }

  // Lo que hay que dibujar/pulsar: las recogidas no fijadas, con su rectángulo
  // centrado en su posición actual. Las fijadas no se pueden arrastrar.
  function elementos(estado) {
    var datos = asegurar(estado);
    return sinColocar(estado, datos).map(function (id) {
      var p = datos.posiciones[id];
      return {
        id: 'pieza:' + id, pieza: id,
        x: p.x - TABLERO.anchoPieza / 2, y: p.y - TABLERO.altoPieza / 2,
        w: TABLERO.anchoPieza, h: TABLERO.altoPieza
      };
    });
  }

  LPD.fotografia = {
    PIEZAS: PIEZAS, ORDEN_BANDEJA: ORDEN_BANDEJA, TABLERO: TABLERO, BANDEJA: BANDEJA, UMBRAL_ENCAJE: UMBRAL_ENCAJE, LIMITE: LIMITE,
    esPieza: esPieza, huecoDe: huecoDe, huecoRect: huecoRect, huecoCentro: huecoCentro,
    bandejaRect: bandejaRect, bandejaCentro: bandejaCentro,
    recogidas: recogidas, asegurar: asegurar, devolverAlLateral: devolverAlLateral,
    alRecogerPieza: alRecogerPieza, posicionDe: posicionDe,
    moverPieza: moverPieza, soltarPieza: soltarPieza, elementos: elementos,
    contarColocadas: function (estado) { return contarColocadas(estado, asegurar(estado)); },
    todasColocadas: function (estado) { return todasColocadas(estado, asegurar(estado)); }
  };
  if (enNode) module.exports = LPD.fotografia;
})(typeof window !== 'undefined' ? window : global);
