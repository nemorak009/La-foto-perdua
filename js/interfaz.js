(function (global) {
  'use strict';
  // Interfaz (Chat 5, fotografía y salida del Chat 6): pantalla principal, carpeta
  // de pausa, lecturas, confirmaciones, avisos y la capa de salida/cinemática.
  // Lógica pura, sin DOM ni canvas: testeable con Node.
  // Contratos (detalle en docs/arquitectura.md §9):
  //   - `activa()`: hay algo abierto → main.js no llama a logica.actualizar (pausa);
  //   - input.js traduce teclas y ratón a `accion`, `soltar`, `mover`, `pulsar`,
  //     `alzar` y `rueda`; con la interfaz activa el juego no recibe nada;
  //   - `elementos()` son los rectángulos que se pueden pulsar. render_interfaz.js
  //     dibuja con los mismos, así que lo que se ve y lo que se pulsa coincide;
  //   - cada sección de la carpeta es una entrada de `secciones`: el Chat 6
  //     sustituyó `fotografia`; el Chat 8, `walkman`.
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;
  var textos = enNode ? require('./textos.js') : LPD.textos;
  var recorrido = enNode ? require('./recorrido.js') : LPD.recorrido;
  var mapa = enNode ? require('./mapa.js') : LPD.mapa;
  var lectura = enNode ? require('./lectura.js') : LPD.lectura;
  var fotografia = enNode ? require('./fotografia.js') : LPD.fotografia;
  var final = enNode ? require('./final.js') : LPD.final;
  var puestos = enNode ? require('./puestos.js') : LPD.puestos;
  var audio = enNode ? require('./audio.js') : LPD.audio;

  var W = 960;
  var DUR_AVISO_DOC = 5000;       // «Pots tornar a consultar…» (concepto §6)
  var DUR_ASSOLIMENT = 5000;      // aviso de logro
  var DUR_PASO = 260;             // pasar página
  var DUR_LLUMS = 1200;           // luces del cine al terminar o saltar el vídeo (Chat 8)
  var DUR_GUARDIA_SOFA = 900;     // escena del sofá: lo que tarda en entrar y en irse (Chat 9)
  var DUR_FINAL = 60000;       // ms: la cinemática final (petición de la usuaria: un minuto)
  var DUR_MIRAR = 1300;   // ms que un objeto nuevo conserva la marca una vez a la vista
  var DUR_AJUDA_FINAL = 4000;  // ms: «Prem E per continuar.», si se pulsa antes de que acabe
  var MIN_LECTURA = 300;          // una doble pulsación de E no cierra lo que acaba de abrir
  var VEL_MAPA = 420;             // px/s con una flecha mantenida
  var AREA_MAPA = { x: 50, y: 52, w: 860, h: 396 };
  // Columnas y líneas que caben en la hoja al recoger un documento y en la carpeta.
  var HOJA = { columnas: 56, lineas: 16 };
  var PAGINA = { columnas: 45, lineas: 17 };

  var ORDEN = ['walkman', 'documents', 'colleccionables', 'secrets', 'fotografia', 'claus', 'mapa', 'assoliments', 'configuracio', 'fonts'];
  var DIRECCIONES = { arriba: -1, izquierda: -1, abajo: 1, derecha: 1 };

  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function dentro(e, x, y) { return x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h; }

  // Elemento al que se llega desde `actual` con una flecha; sin nada en esa
  // dirección, el del extremo contrario de la misma fila o columna.
  function vecino(elems, actual, dir) {
    var horizontal = dir === 'izquierda' || dir === 'derecha';
    var mejor = null;
    var mejorD = Infinity;
    var extremo = null;
    var extremoD = 0;
    elems.forEach(function (e) {
      if (!e.foco || e.id === actual.id) return;
      var dx = (e.x + e.w / 2) - (actual.x + actual.w / 2);
      var dy = (e.y + e.h / 2) - (actual.y + actual.h / 2);
      var avance = DIRECCIONES[dir] * (horizontal ? dx : dy);
      var desvio = Math.abs(horizontal ? dy : dx);
      if (avance > 1 && avance + 3 * desvio < mejorD) { mejorD = avance + 3 * desvio; mejor = e; }
      if (desvio < 1 && -avance > extremoD) { extremoD = -avance; extremo = e; }
    });
    return mejor || extremo;
  }

  // op: { estado(), salas, ajustes(), guardarAjustes(), hayPartida(), nuevaPartida(),
  //       continuar(), guardarPartida(), salir() }
  function crear(op) {
    var ui = {
      principal: null,   // { foco, hayPartida } fuera de la partida
      modo: null,        // { foco } selector de modo de control (mòbil), abans de començar
      carpeta: null,     // { seccion, foco, datos, paso, soloAjustes }
      lectura: null,     // { tipo:'document'|'cartell'|'vista', id, pagina, t }
      salida: null,      // { fase:'cinematica'|'preguntar'|'opciones', foco, t } (Chat 6)
      puesto: null,      // { id:'solar'|'satelits', fase, t, arrastrando? } (Chat 7)
      video: null,       // { t, mantenirT, espai, nou, duracio } (Chat 8, cine)
      escena: null,      // { fase:'entra'|'parla'|'surt', linia, t } (Chat 9, sofá)
      llums: 0,          // ms restantes de las luces del cine encendiéndose tras el vídeo
      dialogo: null,     // { texto, foco, al }
      fin: null,         // { foco } mientras se ve «Ja pots tancar aquesta pestanya.»
      avisos: { document: 0, assoliments: [] },   // ms restantes / cola [{ id, t }]
      sobre: null,        // elemento bajo el puntero
    };
    var arrastre = null;     // { mover(x, y), fin() }: un deslizador o una pieza de la fotografía
    var mantenidas = {};     // flechas pulsadas (mapa)

    function soltarTodo() { alzar(); mantenidas = {}; mantenirEspai(false); }

    // ---- Adaptació mòbil: modo de control i controls a la pantalla ----
    // El modo es tria una vegada abans de començar (selector sobre la pantalla
    // principal) i es desa amb els ajustos; després es pot canviar a la
    // Configuración. En mode «teclado» no hi ha cap canvi de comportament.
    // En mode «tactil», a la partida (cap capa oberta) es mostren els controls
    // tàctils com BOTONS HTML reals a la pàgina, al buit entre el canvas i el
    // bord de la pantalla (index.html, #controls-tactils): NO se dibuixen sobre
    // el joc i, per tant, no el tapen. input.js ens llegeix els punteros sobre
    // els botons i els equipara a les tecles A / D / E / Tab.
    var CONTROLES = [
      { id: 'izq', accion: 'izq', texto: '◀', flecha: -1 },
      { id: 'der', accion: 'der', texto: '▶', flecha: 1 },
      { id: 'e', accion: 'e', texto: 'E' },
      { id: 'menu', accion: 'menu', texto: 'Menú' }
    ];

    function modo() { return op.ajustes().modo === 'tactil' ? 'tactil' : 'teclado'; }
    function esTactil() { return modo() === 'tactil'; }

    // Es mostra quan es juga (cap capa oberta) i el modo és tàctil.
    function controlsVisible() { return !ui.principal && !capa() && esTactil(); }

    // input.js: què cal fer al prémer el botó tàctil `id`. Null si els controls
    // no es veuen (aleshores la entrada va a la interfaz de sempre).
    function pulsarControl(id) {
      if (!controlsVisible()) return null;
      var e = CONTROLES.filter(function (c) { return c.id === id; })[0];
      return e ? e.accion : null;
    }

    // Sincronitza el contenedor de botons HTML (#controls-tactils) i la llegenda
    // amb l'estat actual. Els botons viuen fora del canvas: no tapen el joc i
    // només es veuen durant la partida en mode tàctil.
    var ultimaVisibilidad = null;
    function sincronizarControles() {
      var v = controlsVisible();
      if (v === ultimaVisibilidad) return;
      ultimaVisibilidad = v;
      if (typeof document === 'undefined') return;
      var barra = document.getElementById('controls-tactils');
      if (barra) barra.classList.toggle('oberts', v);
      var p = document.querySelector('.controls');
      if (p) p.textContent = textos.controls[modo()];
    }
    // Canviar el modo (des del selector o la fila de Configuración).
    function cambiarModo(m) {
      op.ajustes().modo = m;
      op.guardarAjustes();
      sincronizarControles();
    }
    function elegirModo(m) {
      cambiarModo(m);
      ui.modo = null;
      ui.sobre = null;
      soltarTodo();
    }
    // Selector de modo (capa per sobre de la pantalla principal).
    function abrirModo() {
      ui.modo = { foco: 'teclat' };
      ui.sobre = null;
      soltarTodo();
    }
    function elementosModo() {
      return [
        { id: 'teclat', texto: textos.modo.teclat, x: 240, y: 262, w: 230, h: 92, foco: true, al: function () { elegirModo('teclado'); } },
        { id: 'tactil', texto: textos.modo.tactil, x: 490, y: 262, w: 230, h: 92, foco: true, al: function () { elegirModo('tactil'); } }
      ];
    }
    function teclaModo(d, accion) {
      var n = DIRECCIONES[accion];
      if (!n) return false;
      if (accion === 'arriba' || accion === 'abajo') {
        d.foco = (d.foco === 'tactil') === (accion === 'abajo') ? 'tactil' : 'teclat';
      }
      return true;
    }

    // ---- Pantalla principal ----

    function abrirPrincipal() {
      var hay = op.hayPartida();
      ui.principal = { foco: hay ? 'continua' : 'nova', hayPartida: hay };
      ui.avisos.document = 0;
      ui.llums = 0;
      audio.sortirPartida();   // Chat 8: ni la cinta ni la tensión siguen fuera de la partida
    }
    function empezar(comoEmpezar) {
      if (comoEmpezar === op.nuevaPartida) audio.novaPartida();   // Chat 8: cintas a 0
      comoEmpezar();
      ui.principal = null;
      ui.sobre = null;
      // Chat 6: una partida guardada entre la salida y la cinemática la
      // recupera al continuar (la capa de salida se abre, no la principal).
      var pend = final.consumirSalida(op.estado());
      if (pend) abrirSalidaFinal(pend);
    }

    function elementosPrincipal() {
      var acciones = {
        nova: function () {
          if (ui.principal.hayPartida) preguntar(textos.confirmaNova, function () { empezar(op.nuevaPartida); });
          else empezar(op.nuevaPartida);
        },
        continua: function () { empezar(op.continuar); },
        configuracio: function () { abrirCarpeta('configuracio', true); },
        surt: function () { preguntar(textos.confirmaSortir, function () { ui.fin = { foco: 'fin' }; op.salir(); }); }
      };
      var ids = ui.principal.hayPartida ? ['nova', 'continua', 'configuracio', 'surt'] : ['nova', 'configuracio', 'surt'];
      return ids.map(function (id, i) {
        return { id: id, texto: textos.principal[id], x: 62, y: 226 + i * 52, w: 270, h: 44, foco: true, al: acciones[id] };
      });
    }

    // ---- Confirmaciones ----

    function preguntar(texto, alAceptar) { ui.dialogo = { texto: texto, foco: 'no', al: alAceptar }; soltarTodo(); }
    function cancelar() { ui.dialogo = null; }
    function aceptar() { var al = ui.dialogo.al; ui.dialogo = null; al(); }

    function elementosDialogo() {
      // Chat 8: la pregunta del cassette trae sus propias opciones
      // («Escolta’l ara» / «Més tard»); el resto de confirmaciones, Sí/No.
      if (ui.dialogo.opcions) {
        return ui.dialogo.opcions.map(function (o, i) {
          return { id: o.id, texto: o.texto, x: W / 2 - 170 + i * 170, y: 310, w: 150, h: 42, foco: true, al: o.al };
        });
      }
      return [
        { id: 'si', texto: textos.si, x: W / 2 - 150, y: 310, w: 130, h: 42, foco: true, al: aceptar },
        { id: 'no', texto: textos.no, x: W / 2 + 20, y: 310, w: 130, h: 42, foco: true, al: cancelar }
      ];
    }

    // Chat 8: al recoger un cassette se pregunta si escucharlo ahora.
    // La respuesta segura por defecto es «Més tard» (como el «No» de las
    // demás confirmaciones). Sin Walkman se guarda pero no se puede escuchar
    // (§7), así que no se pregunta.
    function preguntaCassette(id) {
      if (!hallado('walkman')) return;
      if (ui.principal || ui.puesto || ui.video || ui.salida || ui.dialogo) return;
      ui.dialogo = {
        texto: textos.cassettePregunta, foco: 'mesTard',
        opcions: [
          { id: 'escolta', texto: textos.escoltaAra, al: function () { escoltarAra(id); } },
          { id: 'mesTard', texto: textos.mesTard, al: cancelar }
        ]
      };
      soltarTodo();
    }
    function escoltarAra(id) {
      ui.dialogo = null;
      abrirCarpeta('walkman');
      ui.carpeta.datos.abierto = id;
      audio.reproduir(id, op.estado());
    }

    // Tras «Surt del joc», si el navegador no deja cerrar la pestaña: cualquier
    // tecla de menú o clic vuelve a la pantalla principal.
    function cerrarFin() { ui.fin = null; }
    function elementosFin() { return [{ id: 'fin', x: 0, y: 0, w: W, h: 540, foco: true, al: cerrarFin }]; }

    // ---- Salida con la fotografía completa y cinemática final (Chat 6) ----
    // `final.js` deja `progreso.salidaFinal`; al abrir la capa se consume.
    // Fases: 'cinematica' (dura DUR_FINAL y la última imagen se queda hasta
    // confirmar; antes de tiempo, la primera E solo enseña el aviso y la
    // segunda la termina: así no se salta por accidente),
    // 'preguntar' (solo en salidas posteriores: «Sí» muestra la cinemática,
    // «Salta-la» va a 'opciones') y 'opciones' (hay que elegir una).
    // Esc en 'cinematica' o 'preguntar' salta a 'opciones'; en 'opciones' no
    // hace nada: la elección es obligada, como tras la cinemática (§4).

    function abrirSalidaFinal(datos) {
      if (!datos || ui.salida) return false;
      ui.principal = null;
      ui.salida = {
        fase: datos.primera ? 'cinematica' : 'preguntar',
        foco: datos.primera ? 'continuar' : 'salta',   // «Salta-la» = el «No» seguro
        t: 0, ajuda: 0
      };
      ui.sobre = null;
      soltarTodo();
      if (ui.salida.fase === 'cinematica') {
        audio.iniciarFinal();   // Chat 9: pausa el cassette
        LPD.eventos.emitir('cinematica:final_mostrada', {});
      }
      return true;
    }
    function mostrarCinematica() {
      if (!ui.salida) return;
      audio.iniciarFinal();
      ui.salida.fase = 'cinematica';
      ui.salida.foco = 'continuar';
      ui.salida.t = ui.salida.ajuda = 0;
      LPD.eventos.emitir('cinematica:final_mostrada', {});
    }
    function avanzarCinematica() {
      var s = ui.salida;
      if (s.t >= DUR_FINAL || s.ajuda > 0) pasarAOpciones();
      else s.ajuda = DUR_AJUDA_FINAL;
    }
    function pasarAOpciones() {
      if (!ui.salida) return;
      ui.salida.fase = 'opciones';
      ui.salida.foco = 'edifici';
    }
    function elegirEdificio() {
      final.alEdificio(op.estado(), op.salas);
      audio.terminarFinal();   // Chat 9: lo reanuda si sonaba
      ui.salida = null;
      ui.sobre = null;
      soltarTodo();
      if (op.guardarPartida) op.guardarPartida();
    }
    function elegirPrincipal() {
      ui.salida = null;
      ui.carpeta = null;
      ui.sobre = null;
      if (op.guardarPartida) op.guardarPartida();
      abrirPrincipal();
    }
    function atrasSalida() {
      if (!ui.salida || ui.salida.fase === 'opciones') return;
      pasarAOpciones();   // Esc salta la cinemática o la repetición, no la elección
    }
    function elementosSalida() {
      if (!ui.salida) return [];
      if (ui.salida.fase === 'cinematica') {
        return [{ id: 'continuar', x: 0, y: 0, w: W, h: 540, foco: true, al: avanzarCinematica }];
      }
      if (ui.salida.fase === 'preguntar') {
        return [
          { id: 'si', texto: textos.si, x: W / 2 - 170, y: 330, w: 150, h: 44, foco: true, al: mostrarCinematica },
          { id: 'salta', texto: textos.saltaLa, x: W / 2 + 20, y: 330, w: 150, h: 44, foco: true, al: pasarAOpciones }
        ];
      }
      return [
        { id: 'edifici', texto: textos.tornaEdifici, x: W / 2 - 230, y: 300, w: 460, h: 52, foco: true, al: elegirEdificio },
        { id: 'principal', texto: textos.menu.principal, x: W / 2 - 230, y: 368, w: 460, h: 52, foco: true, al: elegirPrincipal }
      ];
    }

    // ---- Puestos interactivos (Chat 7) ----
    // Capa a pantalla completa: mientras está abierta `activa()` es true, de modo
    // que main.js no llama a logica.actualizar y input.js envía todas las teclas
    // y el puntero aquí (la pausa del Chat 5 bloquea el juego, sin rehacerla).
    // Tab y Esc cierran el puesto conservando el progreso parcial.

    function abrirPuesto(id) {
      if (ui.puesto || ui.principal || ui.salida || ui.dialogo || ui.video) return false;
      var p = puestos.abrir(op.estado(), id);
      if (!p) return false;   // ya completado: no se puede repetir
      audio.entrarPuesto(id);   // Chat 8: pausa el cassette
      ui.puesto = p;
      ui.sobre = null;
      soltarTodo();
      return true;
    }

    function cerrarPuesto() {
      if (!ui.puesto) return;
      var p = ui.puesto;
      var est = op.estado();
      ui.puesto = null;
      ui.sobre = null;
      alzar();
      audio.sortirPuesto(p.id);   // Chat 8: reanuda solo si sonaba al entrar
      // Si el solar ya se activó, salir antes de tiempo no permite repetirlo:
      // se abre el compartimento y se muestra el aviso aprobado al volver.
      if (p.id === 'solar' && puestos.completado(est, 'solar') && !est.progreso.compartimentSolar) {
        puestos.abrirCompartimento(est);
        LPD.eventos.emitir('minijuego:compartiment', {});
        if (LPD.logica && LPD.logica.mostrarMensaje) LPD.logica.mostrarMensaje(est, textos.compartimentObert, 4500);
        LPD.eventos.emitir('minijuego:completat', { id: 'solar' });
      } else if (p.id === 'satelits' && puestos.completado(est, 'satelits') && p.fase === 'senyal') {
        LPD.eventos.emitir('minijuego:completat', { id: 'satelits' });
      }
      if (op.guardarPartida) op.guardarPartida();
    }

    function girarPuesto(dir) {
      if (!ui.puesto || ui.puesto.id !== 'solar') return false;
      if (ui.puesto.fase === 'orientacio') LPD.eventos.emitir('interficie:gira', {});
      var activado = puestos.girar(op.estado(), ui.puesto, dir);
      if (op.guardarPartida) op.guardarPartida();
      return activado;
    }

    function elementosPuesto() {
      if (!ui.puesto) return [];
      var p = ui.puesto;
      var est = op.estado();
      return puestos.elementos(est, p).map(function (e) {
        var out = {
          id: e.id, x: e.x, y: e.y, w: e.w, h: e.h,
          texto: e.texto, apunta: e.apunta, dir: e.dir, pieza: e.pieza
        };
        if (e.id === 'tancar') {
          out.al = cerrarPuesto;
        } else if (e.id === 'fletxa-esq' || e.id === 'fletxa-dreta') {
          out.al = function () { girarPuesto(e.dir); };
        } else if (e.pieza) {
          var id = e.pieza;
          out.alPulsar = function (x, y) {
            var centro = puestos.pecaCentro(p, id);
            var dx = centro.x - x;
            var dy = centro.y - y;
            p.arrastrando = { id: id, x: centro.x, y: centro.y };
            arrastre = {
              mover: function (mx, my) { p.arrastrando.x = mx + dx; p.arrastrando.y = my + dy; },
              fin: function () {
                if (ui.puesto === p) puestos.soltarPeca(est, p, id);
                if (op.guardarPartida) op.guardarPartida();
              }
            };
          };
        }
        return out;
      });
    }

    function teclaPuesto(accion, repetida) {
      if (!ui.puesto) return false;
      if (ui.puesto.id === 'solar' && (accion === 'izquierda' || accion === 'derecha')) {
        girarPuesto(accion === 'izquierda' ? -1 : 1);
        return true;
      }
      return false;   // 'atras' lo cierra CAPAS.atras
    }

    function actualizarPuesto(dt) {
      if (!ui.puesto) return;
      if (puestos.actualizar(op.estado(), ui.puesto, dt) === 'tancar') cerrarPuesto();
    }

    // ---- Cine (Chat 8): sentarse en una butaca reproduce el vídeo ----
    // Capa a pantalla completa: `activa()` pausa el juego. Al iniciar se
    // pausa el cassette sonando y al terminar o saltarlo se reanuda solo si
    // estaba sonando (audio.terminarVideo). Al terminar o saltar se emite
    // `proyeccion:completada`, que Chat 3 convierte en `proyeccionHecha`
    // y hace visible la pieza del cine. Salto: mantener la barra
    // espaiadora DURACIO_SALT_VIDEO ms completos.
    function abrirVideo() {
      if (ui.puesto || ui.principal || ui.salida || ui.dialogo || ui.video) return false;
      audio.iniciarVideo();
      ui.video = { t: 0, mantenirT: 0, espai: false, nou: false, duracio: audio.VIDEO.duracio * 1000 };
      ui.sobre = null;
      soltarTodo();
      return true;
    }
    function tancarVideo(saltat) {
      if (!ui.video) return;
      ui.video = null;
      ui.sobre = null;
      ui.llums = DUR_LLUMS;
      audio.terminarVideo(saltat);
      LPD.eventos.emitir('proyeccion:completada', { saltat: !!saltat });
      if (op.guardarPartida) op.guardarPartida();
    }
    // Soltar (aunque sea un instante) reinicia la cuenta. `nou`: el primer
    // paso tras pulsar no cuenta, porque incluye tiempo anterior a la pulsación.
    function mantenirEspai(premuda) {
      var v = ui.video;
      if (!v || v.espai === !!premuda) return;
      v.espai = v.nou = !!premuda;
      v.mantenirT = 0;
    }
    function elementosVideo() { return []; }   // solo se salta con la barra espaiadora
    function actualizarVideo(dt) {
      if (!ui.video) return;
      var v = ui.video;
      var ms = dt * 1000;
      var real = audio.tempsVideo();   // con el vídeo de verdad, manda su reloj
      v.t = typeof real === 'number' ? real * 1000 : v.t + ms;
      if (v.espai && !v.nou) v.mantenirT += ms;
      v.nou = false;
      // En el último instante gana haberlo visto entero (lo distinguirá un logro).
      if (v.t >= v.duracio) tancarVideo(false);
      else if (v.mantenirT >= audio.DURACIO_SALT_VIDEO) tancarVideo(true);
    }

    // ---- Escena del sofá (Chat 9) ----
    // El guardia entra, dice las dos frases aprobadas (cada una se pasa con E,
    // Enter o clic; Tab y Esc no hacen nada) y se va. Es solo un diálogo: no usa
    // guardia.js, así que no hay sigilo, captura ni efecto en sus logros.
    function abrirEscena() {
      if (ui.escena || ui.principal) return;
      ui.escena = { fase: 'entra', linia: 0, t: 0 };
      ui.sobre = null;
      soltarTodo();
      audio.entrarEscena('sofa');   // corta la música y pausa el cassette
      if (op.guardarPartida) op.guardarPartida();
    }
    function avancarEscena() {
      var s = ui.escena;
      if (s.fase !== 'parla' || s.t < MIN_LECTURA) return;
      s.t = 0;
      if (++s.linia >= textos.escenaSofa.length) s.fase = 'surt';
    }
    function elementosEscena() { return [{ id: 'continuar', x: 0, y: 0, w: W, h: 540, foco: true, al: avancarEscena }]; }
    function actualizarEscena(ms) {
      var s = ui.escena;
      if (!s) return;
      s.t += ms;
      if (s.fase === 'parla' || s.t < DUR_GUARDIA_SOFA) return;
      if (s.fase === 'entra') { s.fase = 'parla'; s.t = 0; return; }
      ui.escena = null;
      ui.sobre = null;
      audio.sortirEscena();   // vuelve la ambiental, y el cassette si sonaba
    }

    // ---- Lecturas (documentos al recogerlos, carteles y paneles) ----

    function abrirLectura(tipo, id) {
      if (ui.principal) return;
      ui.lectura = { tipo: tipo, id: id, pagina: 0, t: 0 };
    }
    function cerrarLectura() {
      if (ui.lectura.tipo === 'document') ui.avisos.document = DUR_AVISO_DOC;
      ui.lectura = null;
      ui.sobre = null;
    }

    function paginasDocumento(id, medidas) {
      return lectura.paginar(lectura.componer(textos.documents[id].text, medidas.columnas), medidas.lineas);
    }
    function textoCartel(id) {
      var texto = '';
      Object.keys(op.salas).forEach(function (s) {
        op.salas[s].objetos.forEach(function (o) { if (o.id === id) texto = o.texto; });
      });
      return texto;
    }
    // Lo que hay que dibujar de la lectura abierta.
    function contenidoLectura() {
      var l = ui.lectura;
      if (l.tipo !== 'document') {   // cartel, panel o vista de cerca
        return { titulo: textos.titolsCartells[l.id] || null, lineas: lectura.equilibrar(textoCartel(l.id), HOJA.columnas), pagina: 0, total: 1 };
      }
      var paginas = paginasDocumento(l.id, HOJA);
      return { titulo: textos.documents[l.id].titol, nombre: textos.documents[l.id].nom, lineas: paginas[l.pagina], pagina: l.pagina, total: paginas.length };
    }

    // Flechas de página y «Tanca», comunes a la hoja y a la carpeta. `d` tiene `pagina`.
    function botonesLectura(d, total, caja, cerrar) {
      var y = caja.y + caja.h - 46;
      var elems = [{ id: 'tancar', texto: 'E — ' + textos.tanca, x: caja.x + caja.w / 2 - 65, y: y, w: 130, h: 32, al: cerrar }];
      if (total > 1) {
        elems.push({ id: 'pagina-', flecha: -1, apagado: d.pagina === 0, x: caja.x + 24, y: y, w: 44, h: 32, al: function () { pasarPagina(d, total, -1); } });
        elems.push({ id: 'pagina+', flecha: 1, apagado: d.pagina === total - 1, x: caja.x + caja.w - 68, y: y, w: 44, h: 32, al: function () { pasarPagina(d, total, 1); } });
      }
      return elems;
    }
    function pasarPagina(d, total, n) { d.pagina = limitar(d.pagina + n, 0, total - 1); }

    var CAJA_HOJA = { x: 170, y: 22, w: 620, h: 496 };
    function elementosLectura() { return botonesLectura(ui.lectura, contenidoLectura().total, CAJA_HOJA, cerrarLectura); }
    function teclaLectura(accion) {
      if (accion === 'confirmar') { if (ui.lectura.t >= MIN_LECTURA) cerrarLectura(); return true; }
      if (accion === 'izquierda' || accion === 'derecha') { pasarPagina(ui.lectura, contenidoLectura().total, DIRECCIONES[accion]); return true; }
      return false;
    }

    // ---- Carpeta ----

    function abrirCarpeta(seccion, soloAjustes) {
      ui.carpeta = { seccion: seccion || 'index', foco: null, datos: {}, paso: null, soloAjustes: !!soloAjustes };
      ui.sobre = null;
      soltarTodo();
      audio.entrarMenu();   // Chat 8: la ambiental baja de volumen
    }
    function salirSeccion() {
      var s = secciones[ui.carpeta.seccion];
      if (s.salir) s.salir(ui.carpeta.datos);
      soltarTodo();
      anotarVistos();
    }
    function cerrarCarpeta() {
      salirSeccion(); ui.carpeta = null; ui.sobre = null;
      // Tab cierra todo el menú: la reproducción CONTINÚA en la exploración
      // (el reproductor solo pausa al cerrarlo dentro de la sección).
      audio.sortirMenu();
    }

    function secretos() {
      var s = op.estado().progreso.secretos || {};
      return recorrido.SECRETOS.filter(function (id) { return s[id]; });
    }
    function idsSecciones() { return ORDEN.filter(function (id) { return id !== 'secrets' || secretos().length; }); }

    // ---- Objetos nuevos ----
    // Lo recogido lleva una marca en su sección, en su pestaña y en el índice
    // hasta que se mira: tras DUR_MIRAR a la vista se desvanece sola y se anota en
    // `progreso.vistos`; salir antes de la sección también cuenta. De los
    // documentos solo cuentan los de las páginas que se han abierto.
    var CONTENIDO = {
      walkman: function () { return ['walkman'].concat(audio.CASSETS.map(function (c) { return c.id; })).filter(hallado); },
      documents: function () { return recorrido.DOCUMENTOS.filter(hallado); },
      colleccionables: function () { return recorrido.COLECCIONABLES.filter(hallado); },
      secrets: secretos,
      fotografia: function () {   // una pieza ya colocada no es ninguna novedad
        var c = (op.estado().progreso.fotografia || {}).colocadas || {};
        return fotografia.PIEZAS.filter(function (id) { return hallado(id) && !c[id]; });
      },
      claus: function () { return Object.keys(textos.claus).filter(hallado); }
    };
    function esNuevo(id) { return !(op.estado().progreso.vistos || {})[id]; }
    function nuevos(seccion) { return CONTENIDO[seccion] ? CONTENIDO[seccion]().filter(esNuevo) : []; }
    function mirarNuevos(ms) {
      var c = ui.carpeta;
      var ids = nuevos(c.seccion);
      if (!ids.length) return;
      if (c.seccion === 'documents') {
        var alaVista = secciones.documents.elementos(c.datos).map(function (e) { return e.doc; });
        ids = ids.filter(function (id) { return alaVista.indexOf(id) >= 0; });
      }
      if (!c.mirados) c.mirados = {};
      ids.forEach(function (id) { c.mirados[id] = (c.mirados[id] || 0) + ms; });
      anotarVistos(DUR_MIRAR);
    }
    // De 1 a 0 en el último tramo, para que la marca no desaparezca de golpe.
    function visibilidadNuevo(id) {
      var t = ui.carpeta && ui.carpeta.mirados && ui.carpeta.mirados[id] || 0;
      return Math.max(0, Math.min(1, (DUR_MIRAR - t) / 300));
    }
    function anotarVistos(minimo) {
      var mirados = ui.carpeta.mirados || {};
      var ids = Object.keys(mirados).filter(function (id) { return mirados[id] >= (minimo || 0); });
      if (!ids.length) return;
      var p = op.estado().progreso;
      if (!p.vistos) p.vistos = {};
      ids.forEach(function (id) { p.vistos[id] = true; delete mirados[id]; });
      if (op.guardarPartida) op.guardarPartida();
    }

    // Página que se ve pasar por encima del contenido nuevo.
    function animarPaso(dir) {
      var c = ui.carpeta;
      var antes = {};
      Object.keys(c.datos).forEach(function (k) { antes[k] = c.datos[k]; });
      c.paso = { seccion: c.seccion, datos: antes, dir: dir, t: 0 };
    }

    function irA(seccion) {
      var c = ui.carpeta;
      if (seccion === c.seccion) {   // la pestaña abierta: vuelve a su primera vista
        if (secciones[seccion].atras) secciones[seccion].atras(c.datos);
        return;
      }
      var orden = ['index'].concat(ORDEN);
      animarPaso(orden.indexOf(seccion) > orden.indexOf(c.seccion) ? 1 : -1);
      salirSeccion();
      c.foco = seccion === 'index' ? c.seccion : null;   // el índice recuerda de dónde se vuelve
      c.seccion = seccion;
      c.datos = secciones[seccion].entrar ? secciones[seccion].entrar() : {};
    }

    function atrasCarpeta() {
      var c = ui.carpeta;
      var s = secciones[c.seccion];
      if (s.atras && s.atras(c.datos)) return;
      if (c.seccion === 'index' || c.soloAjustes) cerrarCarpeta();
      else irA('index');
    }

    // Tab: abre el menú o lo cierra del todo, también desde una sección.
    function alternarMenu() {
      if (ui.salida) return;   // la salida/cinemática se cierra eligiendo, no con Tab
      if (ui.escena) return;   // la escena del sofá se pasa confirmando (Chat 9)
      if (ui.video) return;    // el vídeo solo se salta con la barra espaiadora (Chat 8)
      if (ui.puesto) { cerrarPuesto(); return; }   // Tab cierra el puesto, no abre la carpeta
      if (ui.principal) { if (ui.carpeta && !ui.dialogo) cerrarCarpeta(); return; }
      ui.dialogo = null;
      if (ui.carpeta) { cerrarCarpeta(); return; }
      if (ui.lectura) cerrarLectura();
      abrirCarpeta();
    }

    function pestanas() {
      if (!ui.carpeta || ui.carpeta.soloAjustes) return [];
      var ids = ['index'].concat(idsSecciones());
      var letras = ids.reduce(function (n, id) { return n + textos.menu[id].length; }, 0);
      var holgura = Math.min(24, (892 - letras * 7.3) / ids.length);
      var x = 34;
      return ids.map(function (id) {
        var e = { id: 'pestana:' + id, seccion: id, texto: textos.menu[id], x: x, y: 14, w: textos.menu[id].length * 7.3 + holgura, h: 30, al: function () { irA(id); } };
        x += e.w;
        return e;
      });
    }

    function elementosCarpeta() {
      var c = ui.carpeta;
      var s = secciones[c.seccion];
      return pestanas().concat(s.elementos ? s.elementos(c.datos) : []);
    }

    // Cada sección: entrar() → datos; elementos(datos); tecla(datos, accion, repetida)
    // y atras(datos) devuelven true si la usan; salir(datos) al cambiar o cerrar;
    // rueda(datos, x, y, factor) y actualizar(datos, dt). Todo es opcional.
    var secciones = {
      index: {
        elementos: function () {
          return ['continua'].concat(idsSecciones(), ['principal']).map(function (id, i) {
            return {
              id: id, texto: textos.menu[id], x: 58, y: 100 + i * 33, w: 396, h: 31, foco: true,
              al: id === 'continua' ? cerrarCarpeta : id === 'principal' ? pedirPrincipal : function () { irA(id); }
            };
          });
        }
      },
      walkman: {},      // Chat 8: se define más abajo
      fotografia: {},   // Chat 6: se define más abajo, como documents
      claus: {},
      secrets: {},
      assoliments: {},
      fonts: {}
    };

    // ---- Walkman y cassettes (Chat 8) ----
    // Lista a la izquierda con huecos («?») para los no encontrados; al
    // abrir uno, el reproductor aparece a la derecha con la lista visible.
    // Al cerrar solo el reproductor (Esc o «Tanca») se pausa; al cerrar
    // todo el menú con Tab la reproducción continúa (ver cerrarCarpeta).
    function tancarReproductor(d) {
      audio.pausar('reproductor');
      ui.carpeta.foco = 'cass:' + d.abierto;
      d.abierto = null;
    }
    // Abrir otra cinta la pone en el reproductor (y pausa la que sonaba);
    // solo «Reprodueix» la inicia.
    function obrirReproductor(d, id) {
      if (audio.carregar(id, op.estado())) d.abierto = id;
    }
    secciones.walkman = {
      entrar: function () { return { abierto: audio.carregat() }; },
      elementos: function (d) {
        var lista = audio.CASSETS.map(function (c, i) {
          var hall = hallado(c.id);
          return {
            id: 'cass:' + c.id, cass: c.id, x: 58, y: 100 + i * 98, w: 396, h: 84, foco: true,
            al: hall ? function () { obrirReproductor(d, c.id); } : null   // sin Walkman no se abre
          };
        });
        if (!d.abierto) return lista;
        var botones = audio.BOTONS_REPRODUCTOR.map(function (b) {
          var e = { id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, foco: true };
          if (b.id === 'reproduir') {
            e.texto = textos.reproductor.reproduir;
            e.al = function () { audio.reproduir(d.abierto, op.estado()); };
          } else if (b.id === 'pausar') {
            e.texto = textos.reproductor.pausar;
            e.al = function () { audio.pausar(); };
          } else if (b.id === 'retrocedeix') {
            e.texto = textos.reproductor.retrocedeix;
            e.al = function () { audio.retrocedeix(); };
          } else if (b.id === 'avanca') {
            e.texto = textos.reproductor.avanca;
            e.al = function () { audio.avanca(); };
          } else if (b.id === 'tancar') {
            e.texto = textos.tanca;
            e.al = function () { tancarReproductor(d); };
          }
          return e;
        });
        return lista.concat(botones);
      },
      atras: function (d) {
        if (!d.abierto) return false;
        tancarReproductor(d);   // cerrar solo el reproductor pausa el cassette
        return true;
      }
      // salir: nada. Cambiar de sección o cerrar con Tab no pausa la
      // reproducción en curso; al volver, `entrar` muestra el reproductor
      // de la cinta cargada.
    };

    function pedirPrincipal() {
      preguntar(textos.confirmaPrincipal, function () {
        op.guardarPartida();
        cerrarCarpeta();
        abrirPrincipal();
      });
    }

    // Documentos: un documento por página (dos a la vista); al abrir uno, la lista
    // queda a la izquierda y el texto a la derecha.
    var DOCS = recorrido.DOCUMENTOS;
    var CAJA_TEXTO = { x: 482, y: 44, w: 444, h: 478 };
    function hallado(id) { return !!op.estado().recogidos[id]; }

    function cambiarPliego(d, pliego) {
      if (pliego === d.pliego) return;
      animarPaso(pliego > d.pliego ? 1 : -1);
      d.pliego = pliego;
    }

    secciones.documents = {
      entrar: function () { return { pliego: 0, abierto: null, pagina: 0 }; },
      elementos: function (d) {
        function abrir(id) { return hallado(id) ? function () { d.abierto = id; d.pagina = 0; } : null; }
        if (d.abierto) {
          return DOCS.map(function (id, i) {
            return { id: 'doc:' + id, doc: id, x: 54, y: 104 + i * 96, w: 404, h: 84, foco: true, al: abrir(id) };
          }).concat(botonesLectura(d, paginasDocumento(d.abierto, PAGINA).length, CAJA_TEXTO, function () { secciones.documents.atras(d); }));
        }
        var elems = DOCS.slice(d.pliego * 2, d.pliego * 2 + 2).map(function (id, i) {
          return { id: 'doc:' + id, doc: id, x: 106 + i * 448, y: 112, w: 300, h: 330, foco: true, al: abrir(id) };
        });
        elems.push({ id: 'pliego-', flecha: -1, apagado: d.pliego === 0, x: 56, y: 468, w: 44, h: 32, al: function () { cambiarPliego(d, 0); } });
        elems.push({ id: 'pliego+', flecha: 1, apagado: d.pliego === 1, x: 860, y: 468, w: 44, h: 32, al: function () { cambiarPliego(d, 1); } });
        return elems;
      },
      tecla: function (d, accion) {
        var c = ui.carpeta;
        if (d.abierto) {
          if (accion === 'confirmar') return this.atras(d);
          if (accion === 'izquierda' || accion === 'derecha') { pasarPagina(d, paginasDocumento(d.abierto, PAGINA).length, DIRECCIONES[accion]); return true; }
          if (!DIRECCIONES[accion]) return false;
          // Arriba y abajo cambian directamente al documento encontrado más próximo.
          for (var i = DOCS.indexOf(d.abierto) + DIRECCIONES[accion]; DOCS[i]; i += DIRECCIONES[accion]) {
            if (hallado(DOCS[i])) { d.abierto = DOCS[i]; d.pagina = 0; c.foco = 'doc:' + DOCS[i]; break; }
          }
          return true;
        }
        if (!DIRECCIONES[accion]) return false;
        var actual = enfocado(c, this.elementos(d)).doc;
        var j = limitar(DOCS.indexOf(actual) + DIRECCIONES[accion], 0, DOCS.length - 1);
        cambiarPliego(d, Math.floor(j / 2));
        c.foco = 'doc:' + DOCS[j];
        return true;
      },
      atras: function (d) {
        if (!d.abierto) return false;
        ui.carpeta.foco = 'doc:' + d.abierto;
        d.pliego = Math.floor(DOCS.indexOf(d.abierto) / 2);
        d.abierto = null;
        ui.avisos.document = DUR_AVISO_DOC;
        return true;
      },
      salir: function (d) { this.atras(d); }
    };

    // Coleccionables: cinco huecos fijos; el elegido se amplía en la página derecha.
    secciones.colleccionables = {
      entrar: function () { return { ampliado: null }; },
      elementos: function (d) {
        return recorrido.COLECCIONABLES.map(function (id, i) {
          return {
            id: id, x: 58 + (i % 2) * 202, y: 100 + Math.floor(i / 2) * 134, w: 194, h: 126, foco: true,
            al: hallado(id) ? function () { d.ampliado = id; } : null
          };
        });
      },
      atras: function (d) { var habia = !!d.ampliado; d.ampliado = null; return habia; }
    };

    // Fotografia (Chat 6): piezas recogidas en el lateral que se arrastran con
    // el puntero hasta su hueco (decisión de la usuaria: sin alternativa de
    // teclado). Al soltar cerca encajan y quedan fijadas; si quedan mal
    // puestas permanecen donde se soltaron mientras la sección está abierta y
    // vuelven al lateral al salir de ella. Sin elementos con foco: Esc vuelve
    // al índice y Tab cierra la carpeta, como en el resto.
    secciones.fotografia = {
      entrar: function () { fotografia.asegurar(op.estado()); return {}; },
      elementos: function () {
        return fotografia.elementos(op.estado()).map(function (e) {
          return {
            id: e.id, pieza: e.pieza, x: e.x, y: e.y, w: e.w, h: e.h,
            apunta: function () { return true; },
            alPulsar: function (x, y) {
              var est = op.estado();
              var p = fotografia.posicionDe(est, e.pieza);
              if (!p) return;
              var dx = p.x - x;
              var dy = p.y - y;
              arrastre = {
                mover: function (mx, my) { fotografia.moverPieza(est, e.pieza, mx + dx, my + dy); },
                fin: function () {
                  fotografia.soltarPieza(est, e.pieza);
                  if (op.guardarPartida) op.guardarPartida();
                }
              };
            }
          };
        });
      },
      salir: function () {
        fotografia.devolverAlLateral(op.estado());
        if (op.guardarPartida) op.guardarPartida();
      }
    };

    // Mapa: flechas para desplazar, + / − o rueda para el zoom, clic (o Enter y E,
    // que pasan de una a otra) para consultar una puerta.
    function elementosMapa() { return mapa.elementos(op.estado(), op.salas); }

    secciones.mapa = {
      entrar: function () { return { vista: mapa.crearVista(), puerta: null }; },
      elementos: function (d) {
        function bajo(x, y) { return mapa.puertaEn(elementosMapa(), d.vista, AREA_MAPA, x, y); }
        return [{
          id: 'plano', x: AREA_MAPA.x, y: AREA_MAPA.y, w: AREA_MAPA.w, h: AREA_MAPA.h,
          apunta: function (x, y) { return !!bajo(x, y); },
          alPulsar: function (x, y) { var p = bajo(x, y); d.puerta = p && p.id !== d.puerta ? p.id : null; }
        }];
      },
      tecla: function (d, accion, repetida) {
        if (accion === 'acercar' || accion === 'alejar') { mapa.ampliar(d.vista, AREA_MAPA, accion === 'acercar' ? 1.25 : 0.8); return true; }
        if (accion === 'confirmar') {
          var puertas = elementosMapa().puertas;
          var i = -1;
          puertas.forEach(function (p, k) { if (p.id === d.puerta) i = k; });
          if (!puertas.length) return true;
          var sig = puertas[(i + 1) % puertas.length];
          d.puerta = sig.id;
          var c = mapa.aPantalla(d.vista, AREA_MAPA, sig.x, sig.y);
          if (!dentro({ x: AREA_MAPA.x + 60, y: AREA_MAPA.y + 60, w: AREA_MAPA.w - 120, h: AREA_MAPA.h - 120 }, c.x, c.y)) {
            d.vista.cx = sig.x;
            d.vista.cy = sig.y;
            mapa.ajustar(d.vista, AREA_MAPA);
          }
          return true;
        }
        if (!DIRECCIONES[accion]) return false;
        if (!repetida) { mantenidas[accion] = true; this.desplazar(d, accion, 24); }
        return true;
      },
      desplazar: function (d, accion, px) {
        var horizontal = accion === 'izquierda' || accion === 'derecha';
        mapa.mover(d.vista, AREA_MAPA, horizontal ? DIRECCIONES[accion] * px : 0, horizontal ? 0 : DIRECCIONES[accion] * px);
      },
      actualizar: function (d, dt) {
        var s = this;
        Object.keys(mantenidas).forEach(function (accion) { s.desplazar(d, accion, VEL_MAPA * dt); });
      },
      rueda: function (d, x, y, factor) { mapa.ampliar(d.vista, AREA_MAPA, factor, x, y); }
    };

    // Configuración: cuatro volúmenes, los subtítulos y el modo de control.
    var VOLUMENES = ['volumen', 'musica', 'efectes', 'veus'];
    function fijarVolumen(id, v) { op.ajustes()[id] = limitar(Math.round(v * 100) / 100, 0, 1); }
    function alternarSubtitulos() { op.ajustes().subtitols = !op.ajustes().subtitols; op.guardarAjustes(); }

    secciones.configuracio = {
      elementos: function () {
        var elems = VOLUMENES.map(function (id, i) {
          var barra = { x: 72, y: 150 + i * 94, w: 368 };
          return {
            id: id, texto: textos.ajustos[id], x: 58, y: 102 + i * 94, w: 396, h: 80, foco: true, barra: barra,
            alPulsar: function (x, y) {
              if (y < barra.y - 16) return;   // fuera de la barra solo se selecciona
              function a(px) { fijarVolumen(id, (px - barra.x) / barra.w); }
              a(x);
              arrastre = { mover: a, fin: op.guardarAjustes };
            }
          };
        });
        elems.push({ id: 'subtitols', texto: textos.ajustos.subtitols, x: 506, y: 102, w: 396, h: 80, foco: true, al: alternarSubtitulos });
        // Adaptació mòbil: fila de «Mod de control» amb dos botons (Teclat / Tàctil).
        elems.push({
          id: 'modo', texto: textos.ajustos.modo, x: 506, y: 196, w: 396, h: 80, foco: true,
          teclat: { x: 546, y: 216, w: 160, h: 40 }, tactil: { x: 722, y: 216, w: 160, h: 40 },
          alPulsar: function (x, y) {
            if (!dentro(this.teclat, x, y) && !dentro(this.tactil, x, y)) return;
            cambiarModo(dentro(this.tactil, x, y) ? 'tactil' : 'teclado');
            avisar('confirma');
          }
        });
        if (ui.carpeta.soloAjustes) elems.push({ id: 'tancar', texto: textos.tanca, x: 772, y: 470, w: 130, h: 32, al: cerrarCarpeta });
        return elems;
      },
      tecla: function (d, accion) {
        // Enter sobre la fila del mode: interruptor (no té `al`: ho gestiona aquí).
        if (accion === 'confirmar' && enfocado(ui.carpeta, this.elementos(d)).id === 'modo') {
          cambiarModo(op.ajustes().modo === 'tactil' ? 'teclado' : 'tactil');
          return true;
        }
        var n = DIRECCIONES[accion];
        if (!n) return false;
        var filas = VOLUMENES.concat('subtitols', 'modo');
        var id = enfocado(ui.carpeta, this.elementos(d)).id;
        if (accion === 'arriba' || accion === 'abajo') {
          ui.carpeta.foco = filas[(filas.indexOf(id) + n + filas.length) % filas.length];
        } else if (id === 'subtitols') {
          alternarSubtitulos();
        } else if (id === 'modo') {   // interruptor de dues posicions
          if (accion === 'izquierda' || accion === 'derecha' || accion === 'confirmar') {
            cambiarModo(op.ajustes().modo === 'tactil' ? 'teclado' : 'tactil');
          }
        } else {   // de 5 en 5, en múltiplos de 5
          var v = op.ajustes()[id] * 20;
          fijarVolumen(id, (n > 0 ? Math.floor(v + 1.001) : Math.ceil(v - 1.001)) / 20);
          op.guardarAjustes();
        }
        return true;
      }
    };

    // ---- Capas: solo recibe entradas la de más arriba ----

    var CAPAS = [
      { hay: function () { return ui.modo; }, elementos: elementosModo, tecla: teclaModo, atras: function () { elegirModo('teclado'); } },
      { hay: function () { return ui.escena; }, elementos: elementosEscena, atras: function () {} },
      { hay: function () { return ui.video; }, elementos: elementosVideo, atras: function () {} },
      { hay: function () { return ui.puesto; }, elementos: elementosPuesto, tecla: teclaPuesto, atras: cerrarPuesto },
      { hay: function () { return ui.dialogo; }, elementos: elementosDialogo, atras: cancelar },
      { hay: function () { return ui.fin; }, elementos: elementosFin, atras: cerrarFin },
      { hay: function () { return ui.salida; }, elementos: elementosSalida, atras: atrasSalida },
      { hay: function () { return ui.lectura; }, elementos: elementosLectura, tecla: teclaLectura, atras: cerrarLectura },
      {
        hay: function () { return ui.carpeta; }, elementos: elementosCarpeta, atras: atrasCarpeta,
        tecla: function (accion, repetida) {
          var s = secciones[ui.carpeta.seccion];
          return !!s.tecla && s.tecla(ui.carpeta.datos, accion, repetida);
        }
      },
      { hay: function () { return ui.principal; }, elementos: elementosPrincipal, atras: function () {} }
    ];
    function capa() {
      for (var i = 0; i < CAPAS.length; i++) if (CAPAS[i].hay()) return CAPAS[i];
      return null;
    }

    function enfocado(datos, elems) {
      var posibles = elems.filter(function (e) { return e.foco; });
      return posibles.filter(function (e) { return e.id === datos.foco; })[0] || posibles[0] || null;
    }

    // ---- Entradas (input.js) ----

    // Sonidos discretos de menú (concepto §1): los hace so.js. No suenan al pasar
    // el diálogo del sofá, en las flechas del puesto ni en las teclas del Walkman,
    // que ya tienen su propio sonido.
    function avisar(que) { LPD.eventos.emitir('interficie:' + que, {}); }
    var CON_SONIDO = ['reproduir', 'pausar', 'escolta', 'fletxa-esq', 'fletxa-dreta', 'continuar'];
    function avisarConfirma(e) { if (CON_SONIDO.indexOf(e.id) < 0) avisar('confirma'); }

    // nombre: 'menu' | 'arriba' | 'abajo' | 'izquierda' | 'derecha' | 'confirmar' |
    // 'atras' | 'acercar' | 'alejar'. `repetida` = autorrepetición del teclado.
    function accion(nombre, repetida) {
      if (repetida && !DIRECCIONES[nombre] && nombre !== 'acercar' && nombre !== 'alejar') return;
      if (nombre === 'menu') { alternarMenu(); return; }
      var c = capa();
      if (!c) return;
      if (c.tecla && c.tecla(nombre, repetida)) { if (!repetida && !ui.puesto) avisar('navega'); return; }
      if (nombre === 'atras') { c.atras(); return; }
      var elems = c.elementos();
      var datos = c.hay();
      var foco = enfocado(datos, elems);
      if (!foco) return;
      if (nombre === 'confirmar') { if (foco.al) { avisarConfirma(foco); foco.al(); } return; }
      var sig = DIRECCIONES[nombre] && vecino(elems, foco, nombre);
      if (sig) { datos.foco = sig.id; avisar('navega'); }
    }
    function soltar(nombre) {
      delete mantenidas[nombre];
    }

    function elementoEn(x, y) {
      var c = capa();
      var elems = c ? c.elementos().filter(function (e) { return dentro(e, x, y); }) : [];
      return elems[elems.length - 1] || null;
    }

    // Puntero en coordenadas del canvas. `mover` dice si hay algo que pulsar debajo.
    function mover(x, y) {
      if (arrastre) { arrastre.mover(x, y); return true; }
      var e = elementoEn(x, y);
      ui.sobre = e ? e.id : null;
      if (!e) {
        // Adaptació mòbil: els controls tàctils són botons HTML fora del
        // canvas; el canvas només gestiona la interfaz de sempre.
        return false;
      }
      if (e.foco) capa().hay().foco = e.id;
      return e.apunta ? e.apunta(x, y) : !!(e.al || e.alPulsar) && !e.apagado;
    }
    function pulsar(x, y) {
      var e = elementoEn(x, y);
      if (!e) return;
      if (e.foco) capa().hay().foco = e.id;
      if (e.alPulsar) e.alPulsar(x, y);
      else if (e.al) { avisarConfirma(e); e.al(); }
    }
    function alzar() {
      if (arrastre) { arrastre.fin(); arrastre = null; }
    }
    function rueda(x, y, factor) {
      var s = capa() && !ui.dialogo && ui.carpeta && secciones[ui.carpeta.seccion];
      if (!s || !s.rueda) return false;
      s.rueda(ui.carpeta.datos, x, y, factor);
      return true;
    }

    // ---- Tiempo: avisos y animaciones, en tiempo real (también en pausa) ----

    // Durante el minuto de la cinemática no se muestran avisos encima.
    function enFinal() { return !!ui.salida && ui.salida.fase === 'cinematica' && ui.salida.t < DUR_FINAL; }

    function actualizar(dt) {
      var ms = dt * 1000;
      // Adaptació mòbil: els botons tàctils (HTML, fora del canvas) apareixen o
      // s'amaguen quan canvia la visibilitat (inici/sortida de capa, menú…).
      sincronizarControles();
      // Chat 8: el audio avanza en tiempo de interfaz (también en pausa);
      // el vídeo solo avanza con su capa abierta. La reproducción durante
      // la exploración se mantiene porque main.js llama siempre a esto.
      audio.actualizar(dt);
      ui.llums = Math.max(0, ui.llums - ms);
      actualizarVideo(dt);
      actualizarPuesto(dt);
      var c = ui.carpeta;
      if (ui.lectura) ui.lectura.t += ms;
      else ui.avisos.document = Math.max(0, ui.avisos.document - ms);   // espera si se lee otra cosa
      if (ui.salida) {
        ui.salida.t += ms;
        ui.salida.ajuda = Math.max(0, ui.salida.ajuda - ms);
      }
      actualizarEscena(ms);
      var cola = enFinal() ? [] : ui.avisos.assoliments;   // los avisos esperan a que acabe la cinemática
      // El sonido de un secreto (cuac, Hornet) se oye entero antes de la campanita del logro.
      if (cola.length && !cola[0].mostrat && op.estado().marcadorSo && !ui.carpeta) cola = [];
      if (cola.length && !cola[0].mostrat) {   // Chat 9: suena cuando aparece, no en la cola
        cola[0].mostrat = true;
        LPD.eventos.emitir('assoliment:avis', { id: cola[0].id });
      }
      if (cola.length && (cola[0].t += ms) >= DUR_ASSOLIMENT) cola.shift();
      if (!c) return;
      mirarNuevos(ms);
      if (c.paso && (c.paso.t += ms) >= DUR_PASO) c.paso = null;
      if (secciones[c.seccion].actualizar) secciones[c.seccion].actualizar(c.datos, dt);
    }

    // ---- Eventos del juego ----

    LPD.eventos.suscribir('document:recogit', function (d) { abrirLectura('document', d.id); });
    LPD.eventos.suscribir('cartell:examinat', function (d) { abrirLectura('cartell', d.id); });
    LPD.eventos.suscribir('assoliment:desbloquejat', function (d) { ui.avisos.assoliments.push({ id: d.id, t: 0 }); });
    // Chat 6: salir del edificio con la foto completa abre la salida/cinemática.
    LPD.eventos.suscribir('salida:final', function () {
      var datos = final.consumirSalida(op.estado());
      if (datos) abrirSalidaFinal(datos);
    });
    // Chat 7: los puestos emiten estos eventos al usarlos con E (Chat 3).
    LPD.eventos.suscribir('minijuego:solar', function () { abrirPuesto('solar'); });
    LPD.eventos.suscribir('minijuego:satelits', function () { abrirPuesto('satelits'); });
    // Chat 8: al recoger un cassette se pregunta si escucharlo ahora, y
    // sentarse en una butaca abre el vídeo del cine.
    LPD.eventos.suscribir('cassette:recogut', function (d) { if (d && d.id) preguntaCassette(d.id); });
    LPD.eventos.suscribir('video:iniciar', function () { abrirVideo(); });
    // Chat 9: tablón y cuadro de cerca, escena del sofá y guardado inmediato de
    // lo que no debe repetirse.
    LPD.eventos.suscribir('vista:examinada', function (d) { abrirLectura('vista', d.id); });
    LPD.eventos.suscribir('escena:sofa', function () { abrirEscena(); });
    LPD.eventos.suscribir('secreto:registrat', function () { if (op.guardarPartida) op.guardarPartida(); });
    LPD.eventos.suscribir('gato:acariciat', function () { if (op.guardarPartida) op.guardarPartida(); });

    abrirPrincipal();
    // Adaptació mòbil: si encara no s'ha escollit el modo de control, el selector
    // s'obre per sobre de la pantalla principal (una vegada; es desa la elecció).
    if (!op.ajustes().modo) abrirModo();
    sincronizarControles();

    return {
      ui: ui, secciones: secciones, estado: op.estado, salas: op.salas, ajustes: op.ajustes,
      activa: function () { return !!capa(); },
      abrirPuesto: abrirPuesto, cerrarPuesto: cerrarPuesto, elementosPuesto: elementosPuesto,
      abrirVideo: abrirVideo, tancarVideo: tancarVideo, mantenirEspai: mantenirEspai, elementosVideo: elementosVideo,
      enPartida: function () { return !ui.principal; },
      modo: modo, esTactil: esTactil, abrirModo: abrirModo, elementosModo: elementosModo,
      controlsVisible: controlsVisible, pulsarControl: pulsarControl, CONTROLES: CONTROLES,
      accion: accion, soltar: soltar, soltarTodo: soltarTodo, mover: mover, pulsar: pulsar, alzar: alzar, rueda: rueda,
      actualizar: actualizar,
      // Para el dibujo
      elementos: function () { return capa() ? capa().elementos() : []; },
      elementosPrincipal: elementosPrincipal, elementosDialogo: elementosDialogo, elementosLectura: elementosLectura,
      elementosMapa: elementosMapa, pestanas: pestanas, enfocado: enfocado, hallado: hallado, secretos: secretos,
      esNuevo: esNuevo, visibilidadNuevo: visibilidadNuevo, nuevos: nuevos, enFinal: enFinal,
      elementosSalida: elementosSalida, abrirSalidaFinal: abrirSalidaFinal,
      contenidoLectura: contenidoLectura, paginasDocumento: function (id) { return paginasDocumento(id, PAGINA); }
    };
  }

  LPD.interfaz = {
    crear: crear, AREA_MAPA: AREA_MAPA, DUR_AVISO_DOC: DUR_AVISO_DOC, DUR_ASSOLIMENT: DUR_ASSOLIMENT,
    DUR_PASO: DUR_PASO, DUR_LLUMS: DUR_LLUMS, DUR_GUARDIA_SOFA: DUR_GUARDIA_SOFA, DUR_FINAL: DUR_FINAL, DUR_MIRAR: DUR_MIRAR, MIN_LECTURA: MIN_LECTURA
  };
  if (enNode) module.exports = LPD.interfaz;
})(typeof window !== 'undefined' ? window : global);
