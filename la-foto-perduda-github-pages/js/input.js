(function (global) {
  'use strict';
  // Entrada de teclado y puntero. Controles del concepto:
  //   A / D: caminar.  E: interactuar (borde: una acción por pulsación).  Tab: menú.
  //   En los menús (Chat 5): flechas o WASD, Enter o E, Esc, + / − y ratón.
  // Sin flechas ni WASD para caminar (el aviso aprobado enseña A/D).
  // Con la interfaz activa las teclas van solo a ella: el juego no las recibe.
  var LPD = global.LPD = global.LPD || {};

  var TECLAS_MENU = {
    ArrowUp: 'arriba', KeyW: 'arriba', ArrowDown: 'abajo', KeyS: 'abajo',
    ArrowLeft: 'izquierda', KeyA: 'izquierda', ArrowRight: 'derecha', KeyD: 'derecha',
    Enter: 'confirmar', NumpadEnter: 'confirmar', KeyE: 'confirmar', Escape: 'atras', Tab: 'menu'
  };
  // + y − dependen de la distribución del teclado: se miran por el signo.
  var SIGNOS = { '+': 'acercar', '=': 'acercar', '-': 'alejar', '−': 'alejar' };
  function accionDe(ev) { return SIGNOS[ev.key] || TECLAS_MENU[ev.code]; }

  LPD.input = {
    // Sin `interfaz` (pruebas del bucle) solo hay A/D/E.
    crear: function (canvas, interfaz) {
      var held = { izq: false, der: false };
      var ePendiente = false;
      var espai = false;   // barra espaiadora pulsada durante el vídeo (Chat 8)

      function soltar() {
        held.izq = false;
        held.der = false;
        ePendiente = false;
        if (interfaz) interfaz.soltarTodo();
      }

      global.addEventListener('keydown', function (ev) {
        // Chat 8: con el vídeo abierto, la barra espaiadora se mantiene para
        // saltarlo (3 s completos); no es una acción de menú ni del juego.
        // Hasta que se suelta no llega al navegador (desplazaría la página).
        if (ev.code === 'Space' && interfaz && (interfaz.ui.video || espai)) {
          ev.preventDefault();
          espai = true;
          interfaz.mantenirEspai(true);
          return;
        }
        if (interfaz && (ev.code === 'Tab' || interfaz.activa())) {
          if (ev.ctrlKey || ev.altKey || ev.metaKey) return;   // atajos del navegador
          var accion = accionDe(ev);
          if (accion) { ev.preventDefault(); interfaz.accion(accion, !!ev.repeat); }
          return;
        }
        // La autorrepetición no cuenta: una tecla pulsada en el menú no hace caminar al cerrarlo.
        if (ev.code === 'KeyA') { if (!ev.repeat) held.izq = true; ev.preventDefault(); }
        if (ev.code === 'KeyD') { if (!ev.repeat) held.der = true; ev.preventDefault(); }
        if (ev.code === 'KeyE') {
          if (!ev.repeat) ePendiente = true;
          ev.preventDefault();
        }
      });
      global.addEventListener('keyup', function (ev) {
        if (ev.code === 'Space' && espai) {
          espai = false;
          interfaz.mantenirEspai(false);
          return;
        }
        if (ev.code === 'KeyA') held.izq = false;
        if (ev.code === 'KeyD') held.der = false;
        if (interfaz) interfaz.soltar(accionDe(ev));
      });
      // Si la pestaña pierde el foco, soltar todo (evita quedarse caminando).
      global.addEventListener('blur', soltar);

      if (interfaz) escucharPuntero(canvas, interfaz);

      return {
        izq: function () { return held.izq; },
        der: function () { return held.der; },
        e: function () { var v = ePendiente; ePendiente = false; return v; },
        soltar: soltar   // al abrir o cerrar algo: nada de lo pulsado pasa al otro lado
      };
    }
  };

  function escucharPuntero(canvas, interfaz) {
    // De la ventana al canvas de 960×540, que puede verse más pequeño y tiene borde.
    function punto(ev) {
      var r = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - r.left - canvas.clientLeft) * canvas.width / canvas.clientWidth,
        y: (ev.clientY - r.top - canvas.clientTop) * canvas.height / canvas.clientHeight
      };
    }
    function cursor(p) { canvas.style.cursor = interfaz.mover(p.x, p.y) ? 'pointer' : 'default'; }

    canvas.addEventListener('pointermove', function (ev) { cursor(punto(ev)); });
    canvas.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      var p = punto(ev);
      canvas.setPointerCapture(ev.pointerId);   // para seguir arrastrando fuera del canvas
      interfaz.pulsar(p.x, p.y);
      cursor(p);
    });
    canvas.addEventListener('pointerup', function () { interfaz.alzar(); });
    canvas.addEventListener('pointercancel', function () { interfaz.alzar(); });
    canvas.addEventListener('wheel', function (ev) {
      var p = punto(ev);
      var px = ev.deltaY * (ev.deltaMode === 1 ? 33 : ev.deltaMode === 2 ? 400 : 1);   // líneas o páginas → píxeles
      var factor = Math.pow(1.2, Math.max(-2, Math.min(2, -px / 100)));
      if (interfaz.rueda(p.x, p.y, factor)) ev.preventDefault();
    }, { passive: false });
  }
})(typeof window !== 'undefined' ? window : global);
