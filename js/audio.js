(function (global) {
  'use strict';
  // Audio, cassettes y cine (Chat 8): lógica pura, sin DOM ni canvas. Decide qué
  // suena y lo avisa con LPD.eventos; quien lo hace sonar de verdad es `so.js`
  // (docs/arquitectura.md §15), que también tiene las grabaciones y el vídeo.
  //
  // Sesión: la posición de cada cassette vive SOLO en memoria (no se guarda
  // en el guardado v1 ni en localStorage). Conserva la posición a medias
  // durante la sesión; `reiniciarSesion()` —equivalente a cerrar el juego y
  // recargar— la vuelve a 0 y detiene la reproducción. `novaPartida()` hace lo
  // mismo conservando los ajustes y `sortirPartida()` solo para la cinta.
  //
  // Prioridades (concepto §1 y §7, plan Chat 8):
  //   - reproducir/pausar/seek de ±5 s en el reproductor del Walkman;
  //   - al entrar en un puesto se pausa el cassette y al salir solo se
  //     reanuda si estaba sonando al entrar; lo mismo con el vídeo del cine;
  //   - con `guardia:aviso` se pausa el cassette (reanudar a mano) y empieza
  //     la música de tensión; con `guardia:superado` vuelve la ambiental;
  //   - la ambiental baja de volumen mientras suena un cassette o está
  //     abierto el menú de pausa;
  //   - la escena del sofá corta la música y pausa el cassette; la cinemática
  //     final solo pausa el cassette. Se reanuda si estaba sonando (Chat 9);
  //   - sin sonido propio del guardia; el ruido del marco se cuelga de
  //     `guardia:infancia`. Ajustes de volumen y subtítulos vía
  //     `ajustos:canviats` (activados por defecto); las líneas de los
  //     cassettes y del vídeo están en `subtitols.js`.
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  var textos = enNode ? require('./textos.js') : LPD.textos;

  function emitir(nombre, datos) { if (LPD.eventos) LPD.eventos.emitir(nombre, datos); }
  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }

  // Los cuatro cassettes, en el orden de textos.cassets: extractos de menos de un
  // minuto de las entrevistas del concepto §17. La usuaria indica que tiene el
  // permiso para usarlas. Duración = la del archivo, en segundos.
  var CASSETS = [
    { id: 'cass_infancia', duracio: 50, arxiu: 'assets/so/cass_infancia.mp3', estat: 'gravacio', font: 'StarTalk, «A Conversation with Dr. Mae Jemison» (concepto §17.1)' },
    { id: 'cass_nasa', duracio: 43.2, arxiu: 'assets/so/cass_nasa.mp3', estat: 'gravacio', font: 'StarTalk, «A Conversation with Dr. Mae Jemison» (concepto §17.2)' },
    { id: 'cass_solar', duracio: 43.1, arxiu: 'assets/so/cass_solar.mp3', estat: 'gravacio', font: 'StarTalk, «A Conversation with Dr. Mae Jemison» (concepto §17.3)' },
    { id: 'cass_secreta', duracio: 30.5, arxiu: 'assets/so/cass_secreta.mp3', estat: 'gravacio', font: 'NOVA, «Mae Jemison: 30 Seconds on When An Astronaut Visits Star Trek» (concepto §17.4)' }
  ];
  // Vídeo del cine (concepto §7): recortado a 55,9 s (pedido de la usuaria,
  // 2026-12-24: un minuto o menos). El corte cae en la pausa natural tras
  // «Vaig enviar la sol·licitud.», antes de que empiece la siguiente frase. La
  // usuaria indica que tiene el permiso. `tapar`: al empezar sale un rótulo con
  // el nombre completo, que solo debe verse en la cinemática final (concepto §4);
  // render_cine.js lo cubre de negro entre esos segundos, desde esa altura hacia
  // abajo. El archivo está recortado, no retocado.
  var VIDEO = { id: 'video_cine', duracio: 55.9, arxiu: 'assets/video/cine.webm', estat: 'gravacio', tapar: { de: 3.8, a: 6.6, y: 300 }, font: 'NOVA, «Mae Jemison: I Wanted To Go Into Space» (concepto §7)' };
  // Una música sencilla por puesto, infantil y con toque antiguo (§1). Sin
  // archivo: `so.js` las toca nota a nota.
  var MUSICA_PUESTOS = {
    solar: { id: 'solar', estat: 'generada', arxiu: null },
    satelits: { id: 'satelits', estat: 'generada', arxiu: null }
  };
  var SALT = 5;              // segundos de retroceso/avance del reproductor
  var DURACIO_SALT_VIDEO = 3000;  // ms de barra espaiadora para saltar el vídeo

  // Cuerpo del Walkman y sus botones (página derecha de la carpeta). La comparten
  // interfaz.elementos (lo que se pulsa) y render_interfaz (lo que se ve).
  var REPRODUCTOR = { x: 492, y: 96, w: 428, h: 386 };
  var BOTONS_REPRODUCTOR = [
    { id: 'reproduir', x: 504, y: 286, w: 198, h: 44 },
    { id: 'pausar', x: 710, y: 286, w: 198, h: 44 },
    { id: 'retrocedeix', x: 504, y: 344, w: 198, h: 44 },
    { id: 'avanca', x: 710, y: 344, w: 198, h: 44 },
    { id: 'tancar', x: 504, y: 424, w: 404, h: 40 }
  ];

  function buscar(id) {
    for (var i = 0; i < CASSETS.length; i++) if (CASSETS[i].id === id) return CASSETS[i];
    return null;
  }
  function titol(id) { return textos.cassets ? textos.cassets[id] : null; }
  function duracio(id) { var c = buscar(id); return c ? c.duracio : null; }

  // Estado de sesión (en memoria). No es parte del guardado del juego.
  // La música no se guarda como estado suelto: `musicaDe()` la deduce de lo
  // que está pasando (capa abierta, tensión, menú, cassette), así que al
  // terminar una cosa vuelve sola la que toque.
  var sesion = {};
  function posicionsInicials() {
    var p = {};
    CASSETS.forEach(function (c) { p[c.id] = 0; });
    return p;
  }
  function reiniciarSesion() {
    sesion = {
      ajustos: { volumen: 1, musica: 1, efectes: 1, veus: 1, subtitols: true }
    };
    novaPartida();
    return sesion;
  }
  // Partida nueva dentro de la misma sesión: cintas a 0 y nada sonando, pero
  // los ajustes de la jugadora se mantienen.
  function novaPartida() {
    var abans = sesion.musica;
    sesion.actual = null;            // id del cassette cargado en el reproductor
    sesion.posicions = posicionsInicials();
    sesion.sonant = false;           // está sonando ahora mismo
    sesion.capa = null;              // { tipus: 'puesto'|'video'|'escena'|'final', id } mientras está abierto
    sesion.reanudar = false;         // estaba sonando al entrar en la capa
    sesion.tensio = null;            // { id } del encuentro, entre aviso y superado
    sesion.menuObert = false;        // carpeta abierta
    sesion.musica = abans || musicaDe();
    actualizarMusica();
  }
  // Volver a la pantalla principal: la cinta se para (conserva su posición,
  // la sesión sigue) y suena la misma música del edificio (concepto §1).
  function sortirPartida() {
    pausar('principal');
    sesion.capa = null;
    sesion.reanudar = false;
    sesion.tensio = null;
    sesion.menuObert = false;
    actualizarMusica();
  }
  reiniciarSesion();

  function posicio(id) { return buscar(id) ? sesion.posicions[id] : null; }
  function carregat() { return sesion.actual; }
  function sonant() { return sesion.sonant; }
  function subtitolsActius() { return sesion.ajustos.subtitols; }
  function musicaActual() {
    var m = sesion.musica;
    return { tipus: m.tipus, id: m.id, volum: m.volum };
  }

  // Qué música toca ahora: ninguna en la escena del sofá (concepto §1, Chat 9);
  // la del puesto o el vídeo abiertos; si no, la de
  // tensión durante un encuentro; si no, la ambiental, que baja mientras
  // suena un cassette o está abierto el menú.
  function musicaDe() {
    if (sesion.capa && sesion.capa.tipus === 'escena') return { tipus: 'silenci', id: sesion.capa.id, volum: 'normal' };
    if (sesion.capa && sesion.capa.tipus !== 'final') return { tipus: sesion.capa.tipus, id: sesion.capa.id, volum: 'normal' };
    if (sesion.tensio) return { tipus: 'tensio', id: sesion.tensio.id, volum: 'normal' };
    return { tipus: 'ambiental', id: null, volum: sesion.sonant || sesion.menuObert ? 'baix' : 'normal' };
  }
  // Avisa solo cuando cambia algo.
  function actualizarMusica() {
    var m = sesion.musica;
    var nou = musicaDe();
    if (nou.tipus === m.tipus && nou.id === m.id && nou.volum === m.volum) return;
    sesion.musica = nou;
    emitir('audio:musica', { tipus: nou.tipus, id: nou.id, volum: nou.volum });
  }

  // ¿Puede sonar este cassette en esta partida? Sin estado se confía en la
  // llamada (tests); con estado, exige haberlo recogido y tener el Walkman
  // (concepto §7: sin Walkman se guarda pero no se puede escuchar).
  function disponible(id, estado) {
    if (!buscar(id)) return false;
    if (!estado) return true;
    return !!estado.recogidos && !!estado.recogidos[id] && !!estado.recogidos.walkman;
  }

  // Poner una cinta en el Walkman sin iniciarla. Si sonaba otra, se pausa;
  // cada cinta conserva su posición. A partir de aquí todos los botones del
  // reproductor actúan sobre la cinta cargada, que es la que se ve.
  function carregar(id, estado) {
    if (!disponible(id, estado)) return false;
    if (sesion.actual !== id) { pausar('canvi'); sesion.actual = id; }
    return true;
  }

  function reproduir(id, estado) {
    if (!carregar(id, estado)) return false;
    if (sesion.sonant) return true;   // ya está sonando
    if (sesion.posicions[id] >= duracio(id)) sesion.posicions[id] = 0;   // terminada: desde el principio
    sesion.sonant = true;
    emitir('audio:casset_reproduint', { id: id, posicio: sesion.posicions[id], represa: false });
    actualizarMusica();
    return true;
  }

  // `motiu`: null (botón), 'canvi', 'reproductor', 'principal', 'guardia', 'puesto', 'video', 'escena' o 'final'.
  function pausar(motiu) {
    if (!sesion.sonant) return false;
    sesion.sonant = false;
    emitir('audio:casset_pausat', { id: sesion.actual, posicio: sesion.posicions[sesion.actual], motiu: motiu || null });
    actualizarMusica();
    return true;
  }

  // Mover la cinta cargada; al llegar al final se detiene y avisa una vez.
  function moure(seg) {
    var id = sesion.actual;
    var abans = sesion.posicions[id];
    var fi = duracio(id);
    sesion.posicions[id] = limitar(abans + seg, 0, fi);
    if (sesion.posicions[id] < fi || abans >= fi) return;
    sesion.sonant = false;
    emitir('audio:casset_fi', { id: id });
    actualizarMusica();
  }
  function cercar(seg) {
    if (!sesion.actual) return false;
    moure(seg);
    return true;
  }
  function retrocedeix() { return cercar(-SALT); }
  function avanca() { return cercar(SALT); }
  // Con grabación, la cinta va al ritmo de lo que se oye: `rellotge(id)` da los
  // segundos reales (lo pone so.js). Sin ella (Node, archivo que falta), al del juego.
  var rellotge = null;
  function usarRellotge(fn) { rellotge = fn; }
  // Lo mismo para el vídeo: segundos por los que va, o null si no hay archivo.
  var rellotgeVideo = null;
  function usarRellotgeVideo(fn) { rellotgeVideo = fn; }
  function tempsVideo() { return rellotgeVideo ? rellotgeVideo() : null; }
  function actualizar(dt) {
    if (!sesion.sonant || !(dt > 0)) return;
    var real = rellotge ? rellotge(sesion.actual) : null;
    moure(typeof real === 'number' ? real - sesion.posicions[sesion.actual] : dt);
  }

  // Puestos y vídeo: pausan la cinta y recuerdan si estaba sonando, para
  // reanudarla solo en ese caso. El guardia no usa esto: su pausa es manual.
  function obrirCapa(tipus, id) {
    if (sesion.capa) return;
    sesion.reanudar = sesion.sonant;
    sesion.capa = { tipus: tipus, id: id };
    pausar(tipus);
    actualizarMusica();
  }
  function tancarCapa() {
    if (!sesion.capa) return false;
    var reanuda = sesion.reanudar;
    sesion.capa = null;
    sesion.reanudar = false;
    if (reanuda) {
      sesion.sonant = true;
      emitir('audio:casset_reproduint', { id: sesion.actual, posicio: sesion.posicions[sesion.actual], represa: true });
    }
    actualizarMusica();
    return reanuda;
  }
  function entrarPuesto(id) { obrirCapa('puesto', id); }
  function sortirPuesto() { return tancarCapa(); }
  function iniciarVideo() { obrirCapa('video', VIDEO.id); }
  function terminarVideo(saltat) {
    var reanuda = tancarCapa();
    emitir('audio:video_fi', { saltat: !!saltat, represa: reanuda });
    return reanuda;
  }

  // Chat 9: escena del sofá y cinemática final (decisión de la usuaria).
  function entrarEscena(id) { obrirCapa('escena', id); }
  function sortirEscena() { return tancarCapa(); }
  function iniciarFinal() { obrirCapa('final', null); }
  function terminarFinal() { return tancarCapa(); }

  function entrarMenu() { sesion.menuObert = true; actualizarMusica(); }
  function sortirMenu() { sesion.menuObert = false; actualizarMusica(); }

  // Volúmenes (0..1) y subtítulos. main.js lo llama al arrancar con los
  // ajustes guardados; después llegan por `ajustos:canviats`.
  function ajustar(datos) {
    var a = datos || {};
    ['volumen', 'musica', 'efectes', 'veus'].forEach(function (k) {
      if (typeof a[k] === 'number' && isFinite(a[k])) sesion.ajustos[k] = limitar(a[k], 0, 1);
    });
    if (typeof a.subtitols === 'boolean') sesion.ajustos.subtitols = a.subtitols;
    emitir('audio:ajustos', { volumen: sesion.ajustos.volumen, musica: sesion.ajustos.musica, efectes: sesion.ajustos.efectes, veus: sesion.ajustos.veus, subtitols: sesion.ajustos.subtitols });
  }

  function marcador(evento, datos) { emitir('audio:marcador', { evento: evento, datos: datos || null }); }

  // Suscripciones, una sola vez (como recorrido.vincular y guardia.vincular).
  var vinculat = false;
  function vincular() {
    if (vinculat) return;
    vinculat = true;
    // Ruido del marco al caer, colgado del evento que ya lo dispara (§1).
    suscribir('guardia:infancia', function () { emitir('audio:efecte', { id: 'marc' }); });
    // Llega también en cada reintento. La cinta no se reanuda sola después.
    suscribir('guardia:aviso', function (d) {
      sesion.tensio = { id: d && d.id ? d.id : null };
      pausar('guardia');
      actualizarMusica();
    });
    suscribir('guardia:superado', function () { sesion.tensio = null; actualizarMusica(); });
    // Música y efectos de los puestos.
    suscribir('minijuego:actvat', function (d) { marcador('minijuego:actvat', d); });
    suscribir('minijuego:peca_encaixada', function (d) { emitir('audio:efecte', { id: 'clic', puesto: d && d.id, peca: d && d.peca }); });
    suscribir('minijuego:completat', function (d) { marcador('minijuego:completat', d); });
    suscribir('minijuego:compartiment', function () { emitir('audio:efecte', { id: 'compartiment' }); });
    suscribir('fotografia:pieza_encajada', function (d) { emitir('audio:efecte', { id: 'clic', pieza: d && d.id }); });
    suscribir('fotografia:completada', function () { marcador('fotografia:completada', {}); });
    suscribir('cinematica:final_mostrada', function () { marcador('cinematica:final_mostrada', {}); });
    suscribir('ajustos:canviats', function (d) { ajustar(d); });
    // Chat 9: cuac y «el agujolín» suenan cada vez que se examinan; el del logro,
    // cuando su aviso aparece en pantalla.
    suscribir('secreto:descobert', function (d) {
      var efecte = d && { patito: 'cuac', hornet: 'agujolin' }[d.id];
      if (efecte) emitir('audio:efecte', { id: efecte });
    });
    suscribir('assoliment:avis', function (d) { emitir('audio:efecte', { id: 'assoliment', assoliment: d && d.id }); });
  }
  function suscribir(nombre, fn) { if (LPD.eventos) LPD.eventos.suscribir(nombre, fn); }

  var api = {
    CASSETS: CASSETS, VIDEO: VIDEO, MUSICA_PUESTOS: MUSICA_PUESTOS,
    SALT: SALT, DURACIO_SALT_VIDEO: DURACIO_SALT_VIDEO,
    REPRODUCTOR: REPRODUCTOR, BOTONS_REPRODUCTOR: BOTONS_REPRODUCTOR,
    buscar: buscar, titol: titol, duracio: duracio,
    reiniciarSesion: reiniciarSesion, novaPartida: novaPartida, sortirPartida: sortirPartida,
    posicio: posicio, carregat: carregat, sonant: sonant,
    subtitolsActius: subtitolsActius, musicaActual: musicaActual,
    disponible: disponible, carregar: carregar, reproduir: reproduir, pausar: pausar,
    cercar: cercar, retrocedeix: retrocedeix, avanca: avanca,
    actualizar: actualizar, usarRellotge: usarRellotge, usarRellotgeVideo: usarRellotgeVideo, tempsVideo: tempsVideo,
    entrarPuesto: entrarPuesto, sortirPuesto: sortirPuesto,
    iniciarVideo: iniciarVideo, terminarVideo: terminarVideo,
    entrarEscena: entrarEscena, sortirEscena: sortirEscena, iniciarFinal: iniciarFinal, terminarFinal: terminarFinal,
    entrarMenu: entrarMenu, sortirMenu: sortirMenu, ajustar: ajustar,
    vincular: vincular
  };
  LPD.audio = api;
  if (enNode) module.exports = api;
})(typeof window !== 'undefined' ? window : global);
