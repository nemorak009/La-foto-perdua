(function (global) {
  'use strict';
  // Lógica pura del núcleo jugable (Chat 1) ampliada con el recorrido (Chat 3).
  // Sin DOM: testeable con Node.
  var LPD = global.LPD = global.LPD || {};
  var textos = (typeof module !== 'undefined' && module.exports)
    ? require('./textos.js')
    : LPD.textos;
  var recorrido = (typeof module !== 'undefined' && module.exports)
    ? require('./recorrido.js')
    : LPD.recorrido;
  var guardia = (typeof module !== 'undefined' && module.exports)
    ? require('./guardia.js')
    : LPD.guardia;
  var mapa = (typeof module !== 'undefined' && module.exports)
    ? require('./mapa.js')
    : LPD.mapa;
  var fotografia = (typeof module !== 'undefined' && module.exports)
    ? require('./fotografia.js')
    : LPD.fotografia;
  var final = (typeof module !== 'undefined' && module.exports)
    ? require('./final.js')
    : LPD.final;
  var puestos = (typeof module !== 'undefined' && module.exports)
    ? require('./puestos.js')
    : LPD.puestos;
  var secretos = (typeof module !== 'undefined' && module.exports)
    ? require('./secretos.js')
    : LPD.secretos;

  var RANGO = 78;        // alcance de interacción (px, distancia horizontal al centro del objeto)
  var VELOCIDAD = 210;   // velocidad de caminar (px/s)
  var MEDIO = 14;        // semianchura del jugador (para límites de sala)
  var DUR_AVISO = 4000;      // avisos iniciales (ms) — "avisos breves sin pausar el juego"
  var DUR_RECOGIDA = 4500;   // mensaje al recoger (ms)
  var DUR_EXAMINAR = 6500;   // mensaje al examinar (ms)
  var DUR_BLOQUEO = 2500;    // «No puc sortir ara.» (Chat 4)

  // Acción aprobada que se muestra junto a E para cada tipo de objeto.
  var ETIQUETAS_TIPO = {
    puerta: 'Entrar',
    recollir: 'Recollir',
    examinar: 'Examinar',
    escondite: 'Amagar-se',
    utilizar: 'Utilitzar',
    gato: 'Acariciar',
    sofa: 'Seure',
    cine: 'Seure'   // Chat 8: butaca del cine (el objeto ya lleva etiqueta)
  };

  function etiquetaDe(obj) {
    return obj.etiqueta || ETIQUETAS_TIPO[obj.tipo] || 'Examinar';
  }

  function crearEstado() {
    return {
      sala: 'exterior',
      x: 140,                 // centro del jugador
      dir: 1,                 // 1 derecha, -1 izquierda
      moviendo: false,
      recogidos: {},          // id -> true
      minijuegos: {},          // progreso parcial/completado por id
      encuentrosPendientes: {}, // encuentros todavía por resolver
      progreso: { vistos: {} }, // datos de recorrido extensibles; `vistos`: objetos ya mirados en el menú
      avisos: { caminar: false, pensamiento: false, interactuar: false },
      cola: [],               // mensajes pendientes [{texto, restante, total}]
      actual: null,           // mensaje en pantalla {texto, restante, total}
      cercano: null,          // objeto/último más cercano (referencia a datos estáticos)
      mensajesEncolados: [],   // DEPURACIÓN/PRUEBAS: textos encolados. No persistir en el guardado.
      objetivo: null,          // objetivo principal actual (transitorio, no se guarda)
      objetivoSecundario: null // objetivo secundario actual (transitorio, no se guarda)
    };
  }

  function encolar(estado, texto, dur) {
    var msg = { texto: texto, restante: dur, total: dur };
    // Si no hay mensaje en pantalla, mostrarlo ya mismo (sin esperar al siguiente frame).
    if (!estado.actual) {
      estado.actual = msg;
    } else {
      estado.cola.push(msg);
    }
    estado.mensajesEncolados.push(texto);
  }

  // «No puc sortir ara.» no espera en la cola: pasa delante y después se reanuda
  // el mensaje interrumpido (Chat 4).
  function mostrarYa(estado, texto, dur) {
    if (estado.actual && estado.actual.texto === texto) {
      estado.actual.restante = dur;
      return;
    }
    if (estado.actual) estado.cola.unshift(estado.actual);
    estado.actual = { texto: texto, restante: dur, total: dur };
    estado.mensajesEncolados.push(texto);
  }

  function actualizarMensajes(estado, dt) {
    var ms = dt * 1000;
    if (!estado.actual && estado.cola.length > 0) {
      estado.actual = estado.cola.shift();
    }
    if (estado.actual) {
      estado.actual.restante -= ms;
      if (estado.actual.restante <= 0) estado.actual = null;
    }
  }

  // Objetos interactivos de la sala: excluye los ya recogidos y los que tienen
  // una condición de visibilidad aún no cumplida.
  function listaInteractiva(estado, sala) {
    var lista = [];
    var objs = sala.objetos || [];
    for (var i = 0; i < objs.length; i++) {
      var o = objs[i];
      if (o.tipo === 'recollir' && estado.recogidos[o.id]) continue;
      // Chat 7: un puesto completado ya no se puede repetir; así E actúa sobre
      // el objeto siguiente (p. ej. la pieza del compartimento solar).
      if (o.tipo === 'utilizar' && puestos && puestos.completado(estado, o.efecto)) continue;
      if (o.condicion && !recorrido.esVisible(estado, o.condicion)) continue;
      lista.push(o);
    }
    return lista;
  }

  // Selección del objeto más cercano dentro de rango (contrato del Chat 1).
  function seleccionarCercano(x, lista, rango) {
    var mejor = null;
    var mejorD = Infinity;
    for (var i = 0; i < lista.length; i++) {
      var d = Math.abs(x - lista[i].x);
      if (d <= rango && d < mejorD) {
        mejorD = d;
        mejor = lista[i];
      }
    }
    return mejor;
  }

  function interaccion(estado, obj, salas) {
    if (!obj) return;
    if (obj.tipo === 'puerta') {
      // Requisitos de salida/acceso (Chat 3). Si no se cumplen, la puerta no abre.
      var req = recorrido.comprobarRequisito(estado, obj.requisito);
      if (!req.ok) {
        if (LPD.eventos) LPD.eventos.emitir('porta:tancada', { id: obj.id });   // sonido (so.js)
        if (req.bloqueo === 'guardia') mostrarYa(estado, req.texto, DUR_BLOQUEO);
        else {
          encolar(estado, req.texto, DUR_RECOGIDA);
          mapa.registrarIntento(estado, estado.sala, obj.id);   // Chat 5: requisito conocido
        }
        return;
      }
      var destino = salas[obj.destino];
      if (!destino) return; // el grafo se valida con validarGrafo()
      estado.sala = obj.destino;
      estado.x = obj.spawnX;
      estado.cercano = null;
      estado.moviendo = false;
      // Salida con la fotografía completa (Chat 6): marca historiaCompletada
      // y deja la cinemática/pregunta pendiente para la interfaz.
      if (final) final.alSalirAlExterior(estado, obj.destino);
      return;
    }
    if (obj.tipo === 'recollir') {
      if (estado.recogidos[obj.id]) return;
      estado.recogidos[obj.id] = true;
      // Chat 6: la pieza entra en el lateral de la sección Fotografia.
      if (fotografia && fotografia.esPieza(obj.id)) fotografia.alRecogerPieza(estado, obj.id);
    }
    var texto = recorrido.efecto(estado, obj);
    recorrido.emitirInteraccion(obj);
    if (obj.tipo === 'examinar' && LPD.eventos) LPD.eventos.emitir('objecte:examinat', { id: obj.id });   // sonido (so.js)
    // Carteles y paneles se leen a pantalla con pausa (Chat 5), no como mensaje;
    // igual el tablón y el cuadro, que se ven de cerca (Chat 9).
    // La pregunta del cassette la hace la interfaz con sus dos opciones (Chat 8).
    if (obj.lectura || obj.vista || obj.id.indexOf('cass_') === 0) { estado.mensajesEncolados.push(texto); return; }
    if (texto) encolar(estado, texto, obj.tipo === 'examinar' ? DUR_EXAMINAR : DUR_RECOGIDA);
  }

  // entradas: { izq:bool, der:bool, e:bool } — e es de BORDE (una sola vez por pulsación).
  function actualizar(estado, entradas, dt, salas) {
    actualizarMensajes(estado, dt);
    if (puestos) puestos.actualizarCompartimento(estado, dt);
    if (secretos) secretos.actualizar(estado, dt);   // Chat 9: gato y marcador de sonido

    var sala = salas[estado.sala];
    if (!sala) return;

    // Guardia (Chat 4): el tutorial, la captura y el escondite interceptan las entradas.
    entradas = guardia.filtrarEntradas(estado, entradas);
    // Descansando en el sofá: A, D o E la levantan. Esa E no vuelve a sentarla.
    if (estado.asseguda && (entradas.izq || entradas.der || entradas.e)) {
      estado.asseguda = false;
      entradas = { izq: entradas.izq, der: entradas.der, e: false };
    }

    // Movimiento lateral A/D. Sin saltos ni plataformas (Chat 1).
    var mov = 0;
    if (entradas.izq) mov -= 1;
    if (entradas.der) mov += 1;
    estado.moviendo = mov !== 0;
    if (mov !== 0) {
      estado.dir = mov;
      estado.x += mov * VELOCIDAD * dt;
      if (estado.x < MEDIO) estado.x = MEDIO;
      if (estado.x > sala.ancho - MEDIO) estado.x = sala.ancho - MEDIO;
    }

    // Selección del interactivo más cercano (escondida solo puede «Sortir»).
    function cercanoActual() {
      return estado.escondida ? null : seleccionarCercano(estado.x, listaInteractiva(estado, sala), RANGO);
    }
    estado.cercano = cercanoActual();

    // Avisos iniciales (una sola vez, sin pausar).
    if (estado.sala === 'exterior' && !estado.avisos.caminar) {
      estado.avisos.caminar = true;
      encolar(estado, textos.avisoCamina, DUR_AVISO);
    }
    if (estado.cercano && estado.cercano.id === 'puerta_entrada' && !estado.avisos.pensamiento) {
      estado.avisos.pensamiento = true;
      encolar(estado, textos.pensamientoEntrada, DUR_AVISO);
      estado.avisos.interactuar = true;
      encolar(estado, textos.avisoInteractuar, DUR_AVISO);
    }

    // Interacción con E.
    if (entradas.e && estado.cercano) {
      interaccion(estado, estado.cercano, salas);
      // Recalcular al instante: al recoger un objeto el prompt debe cambiar
      // en el mismo frame (si no, apuntaría al objeto ya recogido).
      estado.cercano = cercanoActual();
    }

    // Objetivos por etapas y coordinación con el guardia (Chat 3).
    recorrido.actualizarObjetivo(estado, dt);
    recorrido.dispararEncuentros(estado);
    // Encuentros de sigilo (Chat 4).
    guardia.actualizar(estado, dt, salas);
    // Salas visitadas y puertas vistas (Chat 5).
    mapa.registrar(estado, salas);
  }

  // Valida el grafo de salas: destinos existentes, spawns válidos, toda sala
  // accesible desde exterior y con vuelta al exterior.
  function validarGrafo(salas) {
    var errores = [];
    Object.keys(salas).forEach(function (id) {
      (salas[id].objetos || []).forEach(function (o) {
        if (o.tipo !== 'puerta') return;
        var dest = salas[o.destino];
        if (!dest) {
          errores.push(id + ': destino inexistente "' + o.destino + '"');
          return;
        }
        if (typeof o.spawnX !== 'number' || o.spawnX < 0 || o.spawnX > dest.ancho) {
          errores.push(id + '.' + o.id + ': spawnX inválido para ' + o.destino);
        }
      });
    });

    // Alcanzables desde exterior.
    var alc = {};
    var cola = ['exterior'];
    while (cola.length) {
      var id = cola.pop();
      if (alc[id] || !salas[id]) continue;
      alc[id] = true;
      (salas[id].objetos || []).forEach(function (o) {
        if (o.tipo === 'puerta' && salas[o.destino] && !alc[o.destino]) cola.push(o.destino);
      });
    }
    Object.keys(salas).forEach(function (id) {
      if (!alc[id]) errores.push('sala inaccesible desde exterior: ' + id);
    });

    // Grafo invertido: toda sala alcanzable debe poder volver al exterior.
    var inv = {};
    Object.keys(salas).forEach(function (id) { inv[id] = []; });
    Object.keys(salas).forEach(function (id) {
      (salas[id].objetos || []).forEach(function (o) {
        if (o.tipo === 'puerta' && salas[o.destino]) inv[o.destino].push(id);
      });
    });
    var vuelve = {};
    var c2 = ['exterior'];
    while (c2.length) {
      var v = c2.pop();
      if (vuelve[v]) continue;
      vuelve[v] = true;
      (inv[v] || []).forEach(function (p) { if (!vuelve[p]) c2.push(p); });
    }
    Object.keys(salas).forEach(function (id) {
      if (alc[id] && !vuelve[id]) errores.push('no puede volver al exterior: ' + id);
    });

    return errores;
  }

  var api = {
    crearEstado: crearEstado,
    actualizar: actualizar,
    seleccionarCercano: seleccionarCercano,
    validarGrafo: validarGrafo,
    etiquetaDe: etiquetaDe,
    mostrarMensaje: encolar,
    RANGO: RANGO,
    VELOCIDAD: VELOCIDAD
  };
  LPD.logica = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : global);
