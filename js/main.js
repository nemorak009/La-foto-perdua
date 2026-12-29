(function (global) {
  'use strict';
  // Punto de entrada: bucle del juego (Chat 1 — núcleo jugable) con la interfaz del
  // Chat 5 encima. Sin interfaz.js cargado (tests/smoke.js) el juego arranca directo.
  var LPD = global.LPD;

  var canvas = document.getElementById('joc');
  var ctx = canvas.getContext('2d');
  var storage = global.localStorage;
  var salas = LPD.salas;
  var ajustes = LPD.guardado.cargarAjustes(storage);
  var logros = LPD.guardado.cargarLogros(storage);
  var estado = null;
  var reloj = 0;            // ms de juego: se para con la pausa (también las animaciones)
  var ultimoTiempo = 0;
  var ultimoGuardado = 0;
  var enPausa = false;

  function usar(nuevo) {
    estado = nuevo;
    LPD.recorrido.vincular(estado);
    LPD.guardia.vincular(estado, salas);   // Chat 4: encuentros pendientes y escondites
    if (LPD.secretos) LPD.secretos.vincular(estado);         // Chat 9: easter eggs, gato y sofá
    if (LPD.condiciones) LPD.condiciones.vincular(estado);   // Chat 9: logros de esta partida
    if (global.LPDGame) global.LPDGame.estado = estado;
  }
  function cargarPartida() {
    usar(LPD.guardado.cargarEstado(storage, LPD.logica, salas));
    LPD.guardia.aparecerEnEntrada(estado, salas);
  }
  function guardarPartida() { return LPD.guardado.guardarEstado(storage, estado); }
  function nuevaPartida(confirmar) {
    var nueva = LPD.guardado.nuevaPartida(storage, LPD.logica, confirmar);
    if (nueva) usar(nueva);
    return !!nueva;
  }
  function guardarAjustes() {
    LPD.guardado.guardarAjustes(storage, ajustes);
    LPD.eventos.emitir('ajustos:canviats', ajustes);   // volúmenes y subtítulos (Chat 8)
  }
  function vincularLogros() {
    if (LPD.logros) LPD.logros.vincular(logros, function (datos) { LPD.guardado.guardarLogros(storage, datos); });
  }

  cargarPartida();
  vincularLogros();
  // Chat 8: el audio es de sesión (posiciones en memoria, no en el guardado),
  // así que al cargar la página empieza a 0. Los ajustes guardados sí se aplican.
  if (LPD.audio) { LPD.audio.vincular(); LPD.audio.ajustar(ajustes); }
  if (LPD.so) LPD.so.iniciar();   // sonido real: empieza con la primera tecla o clic

  var interfaz = LPD.interfaz ? LPD.interfaz.crear({
    salas: salas,
    estado: function () { return estado; },
    ajustes: function () { return ajustes; },
    guardarAjustes: guardarAjustes,
    hayPartida: function () { return LPD.guardado.hayPartida(storage, salas); },
    nuevaPartida: function () { nuevaPartida(function () { return true; }); },   // ya lo ha confirmado en pantalla
    continuar: function () {
      cargarPartida();
      if (LPD.condiciones) LPD.condiciones.revisar(estado);   // lo que la partida ya cumplía
    },
    guardarPartida: guardarPartida,
    salir: function () { global.close(); }
  }) : null;
  var input = LPD.input.crear(canvas, interfaz);

  // Adaptació mòbil: el canvas (el joc) s'ajusta al màxim que cab a la
  // pantalla, mantinguda la relació d'aspecte 960×540. S'reserva lloc per
  // als controls tàctils (quan el mode tàctil pot mostrar-los) i a la llegenda,
  // i es tenen en compte els marges segurs (notch / indicador inferior).
  var MARGES = { horiz: 8, vert: 8 };       // marge al voltant del canvas
  var RESERVA_CONTROLS = 130;              // espai baix: controls tàctils + llegenda
  function ajustarCanvas() {
    var ww = global.innerWidth, wh = global.innerHeight;
    // Espai disponible: tota la pantalla menos els marges segurs i la
    // reserva per als controls (que viuen sota el canvas, al flux de pàgina).
    var maxW = ww - 2 * MARGES.horiz;
    var maxH = wh - 2 * MARGES.vert - RESERVA_CONTROLS;
    if (maxW <= 0 || maxH <= 0) return;
    // Escala que cab en ample i en alçada: el més petit de tots dos.
    var escala = Math.min(maxW / canvas.width, maxH / canvas.height);
    if (!(escala > 0) || escala === Infinity) return;
    canvas.style.width = Math.floor(canvas.width * escala) + 'px';
    canvas.style.height = Math.floor(canvas.height * escala) + 'px';
  }
  global.addEventListener('resize', ajustarCanvas);
  global.addEventListener('orientationchange', function () { ajustarCanvas(); });
  ajustarCanvas();   // mida inicial a la carga (quan el DOM ja està llest)

  function bucle(tiempo) {
    var dt = ultimoTiempo ? Math.min((tiempo - ultimoTiempo) / 1000, 0.05) : 0;
    ultimoTiempo = tiempo;

    if (interfaz) interfaz.actualizar(dt);
    var pausa = !!interfaz && interfaz.activa();
    if (pausa !== enPausa) { enPausa = pausa; input.soltar(); }

    if (!pausa) {
      reloj += dt * 1000;
      LPD.logica.actualizar(estado, {
        izq: input.izq(),
        der: input.der(),
        e: input.e()
      }, dt, salas);
    }

    // Autoguardado del estado del juego; no se guardan referencias/UI transitorias.
    // En la pantalla principal no hay partida en curso que guardar.
    if (LPD.so) LPD.so.actualizar(estado, interfaz, ajustes, dt);
    var enPartida = !interfaz || interfaz.enPartida();
    if (enPartida && tiempo - ultimoGuardado >= 500) { guardarPartida(); ultimoGuardado = tiempo; }
    if (enPartida) LPD.render.dibujar(ctx, estado, salas, reloj);
    if (interfaz) LPD.renderInterfaz.dibujar(ctx, interfaz, tiempo);
    global.requestAnimationFrame(bucle);
  }

  global.requestAnimationFrame(bucle);

  // Exponer para pruebas/manipulación desde consola (no usar en lógica del juego).
  global.LPDGame = { estado: estado, salas: salas, ajustes: ajustes, logros: logros, recorrido: LPD.recorrido, interfaz: interfaz,
    guardarAjustes: function (valor) { ajustes = valor; this.ajustes = valor; guardarAjustes(); },
    guardarLogros: function (valor) { logros = valor; this.logros = valor; vincularLogros(); LPD.guardado.guardarLogros(storage, logros); },
    nuevaPartida: function () {
      var hecha = nuevaPartida(global.confirm);
      if (hecha && LPD.audio) LPD.audio.novaPartida();
      return hecha;
    }
  };
})(window);
