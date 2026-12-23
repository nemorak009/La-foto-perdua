(function (global) {
  'use strict';
  // Guardia y escondites (Chat 4). Lógica pura, sin DOM: testeable con Node.
  // Contratos (detalle en docs/arquitectura.md §8):
  //   - consume de Chat 3: 'guardia:infancia', 'guardia:tecnica', 'guardia:pasillo'
  //     y 'escondite:usado';
  //   - emite 'guardia:pasillo_superado' (Chat 3 hace aparecer la llave del cine);
  //   - emite además 'guardia:aviso' {id}, 'guardia:descubierta' {id} y
  //     'guardia:superado' {id, capturas} (música del Chat 8, logros del Chat 9);
  //   - Chat 9: `progreso.guardia.amagada[id]` = lo superó escondiéndose del guardia;
  //   - persistente: `encuentrosPendientes[id]`, `progreso.guardia`, `progreso.entrada`;
  //   - transitorio (no se guarda): `estado.encuentro` y `estado.escondida`.
  // Solo actúa sobre estados vinculados con `vincular(estado, salas)`.
  var LPD = global.LPD = global.LPD || {};
  var textos = (typeof module !== 'undefined' && module.exports)
    ? require('./textos.js')
    : LPD.textos;
  if (typeof module !== 'undefined' && module.exports) require('./eventos.js');

  var DUR_AVISO = 5000;        // aviso fijo antes de que entre el guardia (concepto §3 y §5)
  var ALCANCE = 200;           // alcance del haz (px desde el guardia). Elegido en Chat 4; por ajustar
  var MARGEN_ESQUINA = 40;     // distancia a la pared de la «esquina» hasta la que camina
  var DUR_SALIDA = 1200;       // ms: se ve cómo sale antes de apagarse la luz
  var DUR_CAPTURA = 1400;      // ms: pausa al descubrirla, antes del reintento
  var DUR_MIN_TUTORIAL = 400;  // ms: una doble pulsación de E no salta el tutorial
  var MEDIO = 14;              // semianchura de la protagonista (igual que logica.js)

  // La puerta es por la que el guardia entra y sale.
  var ENCUENTROS = {
    infancia: { sala: 'infancia', puerta: 'puerta_tornar' },      // puerta de entrada
    tecnica: { sala: 'sala_tecnica', puerta: 'puerta_tornar' },   // puerta del despacho
    pasillo: { sala: 'pasillo', puerta: 'puerta_arxiu' }          // puerta del archivo
  };
  var ORDEN = ['infancia', 'tecnica', 'pasillo'];

  function emitir(nombre, datos) { if (LPD.eventos) LPD.eventos.emitir(nombre, datos); }
  function suscribir(nombre, fn) { if (LPD.eventos) LPD.eventos.suscribir(nombre, fn); }

  function buscar(sala, id) {
    var objs = (sala && sala.objetos) || [];
    for (var i = 0; i < objs.length; i++) if (objs[i].id === id) return objs[i];
    return null;
  }

  // Datos persistentes del guardia (dentro de `progreso`, que ya se guarda).
  function datos(estado) {
    if (!estado.progreso) estado.progreso = {};
    var g = estado.progreso.guardia;
    if (!g) g = estado.progreso.guardia = {};
    if (!g.superados) g.superados = {};
    if (!g.capturas) g.capturas = {};   // veces descubierta por encuentro (logros, Chat 9)
    return g;
  }

  function superado(estado, id) {
    if (id === 'pasillo' && estado.progreso && estado.progreso.pasilloSuperado) return true;
    return !!datos(estado).superados[id];
  }

  // Deja un encuentro pendiente (se guarda hasta superarlo).
  function programar(estado, id) {
    if (!estado || !ENCUENTROS[id] || superado(estado, id)) return false;
    if (!estado.encuentrosPendientes) estado.encuentrosPendientes = {};
    var rec = estado.encuentrosPendientes[id];
    if (!rec || typeof rec !== 'object') estado.encuentrosPendientes[id] = {};
    return true;
  }

  // Partidas guardadas sin registro pendiente (p. ej. de Chat 3, donde el
  // disparador ya estaba marcado): se reconstruye para no dejar la llave sin salir.
  function sincronizarPendientes(estado) {
    var p = estado.progreso;
    if (p.marcoInfancia) programar(estado, 'infancia');
    if (p.cajaTecnica) programar(estado, 'tecnica');
    if (p.pasilloEncuentroEmitido) programar(estado, 'pasillo');
    ORDEN.forEach(function (id) {
      if (superado(estado, id)) delete estado.encuentrosPendientes[id];
    });
  }

  function pendienteEnSala(estado) {
    var pend = estado.encuentrosPendientes || {};
    for (var i = 0; i < ORDEN.length; i++) {
      var id = ORDEN[i];
      if (pend[id] && ENCUENTROS[id].sala === estado.sala && !superado(estado, id)) return id;
    }
    return null;
  }

  // Punto de entrada: la posición con la que se ha llegado a la sala actual.
  function registrarEntrada(estado) {
    var ent = estado.progreso.entrada;
    if (!ent || ent.sala !== estado.sala) estado.progreso.entrada = { sala: estado.sala, x: estado.x };
  }

  function puntoEntrada(estado, rec) {
    if (rec && typeof rec.entradaX === 'number') return rec.entradaX;
    var ent = estado.progreso.entrada;
    return ent && ent.sala === estado.sala ? ent.x : estado.x;
  }

  function colocarEnEntrada(estado, x, salas) {
    var sala = salas[estado.sala];
    estado.x = Math.max(MEDIO, Math.min(sala.ancho - MEDIO, x));
    estado.dir = estado.x < sala.ancho / 2 ? 1 : -1;   // mirando hacia el interior
    estado.moviendo = false;
    estado.cercano = null;
  }

  // Al cargar una partida, aparece donde entró en la sala (concepto §9; Chat 5).
  function aparecerEnEntrada(estado, salas) {
    var id = pendienteEnSala(estado);
    colocarEnEntrada(estado, puntoEntrada(estado, id && estado.encuentrosPendientes[id]), salas);
  }

  // Tutorial completo en infancia; si la sala técnica (opcional) es la primera,
  // solo el aviso de la tecla E (decisión de la usuaria, 2026-12-22).
  function tutorialPara(estado, id) {
    var g = datos(estado);
    if (id === 'infancia' && !g.tutorialVisto) {
      return { pensamiento: textos.pensamientoGuardia, aviso: textos.avisoAmagatall };
    }
    if (id === 'tecnica' && !g.tutorialVisto && !g.avisoVisto) {
      return { pensamiento: null, aviso: textos.avisoAmagatall };
    }
    return null;
  }

  function empezarAviso(estado) {
    var enc = estado.encuentro;
    enc.fase = 'aviso';
    enc.t = 0;
    emitir('guardia:aviso', { id: enc.id });
  }

  function iniciar(estado, id) {
    var rec = estado.encuentrosPendientes[id];
    if (!rec || typeof rec !== 'object') rec = estado.encuentrosPendientes[id] = {};
    rec.entradaX = puntoEntrada(estado, rec);
    var tutorial = tutorialPara(estado, id);
    estado.encuentro = {
      id: id,
      sala: ENCUENTROS[id].sala,
      fase: 'tutorial',   // tutorial → aviso → ronda → salida (o capturada → aviso)
      t: 0,               // ms transcurridos en la fase
      tutorial: tutorial,
      guardia: null,      // { x, dir, puertaX, ruta, paso } desde que entra
      reintento: false
    };
    if (!tutorial) empezarAviso(estado);
  }

  function cerrarTutorial(estado) {
    var enc = estado.encuentro;
    var g = datos(estado);
    if (enc.tutorial.pensamiento) g.tutorialVisto = true;
    else g.avisoVisto = true;
    enc.tutorial = null;
    empezarAviso(estado);   // la cuenta de 5 s empieza al cerrar el tutorial
  }

  // Entra por su puerta, va hasta la esquina opuesta y vuelve a la misma puerta.
  function entrarGuardia(estado, salas) {
    var enc = estado.encuentro;
    var sala = salas[enc.sala];
    var puerta = buscar(sala, ENCUENTROS[enc.id].puerta);
    var lejos = puerta.x < sala.ancho / 2 ? sala.ancho - MARGEN_ESQUINA : MARGEN_ESQUINA;
    enc.guardia = { x: puerta.x, dir: lejos > puerta.x ? 1 : -1, puertaX: puerta.x, ruta: [lejos, puerta.x], paso: 0 };
    enc.fase = 'ronda';
    enc.t = 0;
  }

  function caminarGuardia(g, distancia) {
    while (distancia > 0 && g.paso < g.ruta.length) {
      var falta = g.ruta[g.paso] - g.x;
      if (Math.abs(falta) <= distancia) {
        g.x = g.ruta[g.paso];
        distancia -= Math.abs(falta);
        g.paso++;
        if (g.paso < g.ruta.length) g.dir = g.ruta[g.paso] > g.x ? 1 : -1;   // el haz gira con él
      } else {
        g.dir = falta > 0 ? 1 : -1;
        g.x += g.dir * distancia;
        distancia = 0;
      }
    }
  }

  // La descubre si está delante (hacia donde mira) y dentro del alcance del haz.
  function detecta(g, x) {
    var d = (x - g.x) * g.dir;
    return d >= 0 && d <= ALCANCE;
  }

  function vigilar(estado) {
    var enc = estado.encuentro;
    if (estado.escondida || !detecta(enc.guardia, estado.x)) return false;
    enc.fase = 'capturada';
    enc.t = 0;
    var g = datos(estado);
    g.capturas[enc.id] = (g.capturas[enc.id] || 0) + 1;
    estado.moviendo = false;
    emitir('guardia:descubierta', { id: enc.id });
    return true;
  }

  // Vuelve al punto de entrada conservando objetos y pistas y repite el
  // encuentro: aviso de 5 s sin tutorial.
  function reintentar(estado, salas) {
    var enc = estado.encuentro;
    colocarEnEntrada(estado, puntoEntrada(estado, estado.encuentrosPendientes[enc.id]), salas);
    estado.escondida = null;
    enc.guardia = null;
    enc.reintento = true;
    enc.amagada = false;
    empezarAviso(estado);
  }

  function quitarMensaje(estado, texto) {
    estado.cola = (estado.cola || []).filter(function (m) { return m.texto !== texto; });
    if (estado.actual && estado.actual.texto === texto) estado.actual = null;
  }

  function superar(estado) {
    var id = estado.encuentro.id;
    var g = datos(estado);
    g.superados[id] = true;
    if (estado.encuentro.amagada) (g.amagada = g.amagada || {})[id] = true;   // Chat 9
    delete estado.encuentrosPendientes[id];
    estado.encuentro = null;                    // desbloquea las puertas y apaga las luces
    quitarMensaje(estado, textos.noPucSortir);  // ya puede salir
    if (id === 'pasillo') emitir('guardia:pasillo_superado', {});
    emitir('guardia:superado', { id: id, capturas: g.capturas[id] || 0 });
  }

  function esconder(estado, salas, id) {
    var obj = buscar(salas[estado.sala], id);
    if (!obj || obj.tipo !== 'escondite') return;
    estado.escondida = { id: obj.id, x: obj.x };
    estado.x = obj.x;
    estado.moviendo = false;
  }

  // Llamada por logica.actualizar antes de mover: tutorial, captura y escondite
  // interceptan las entradas.
  function filtrarEntradas(estado, entradas) {
    if (!estado || !estado.guardiaVinculada) return entradas;
    var nada = { izq: false, der: false, e: false };
    var enc = estado.encuentro;
    if (enc && enc.fase === 'tutorial') {
      if (entradas.e && enc.t >= DUR_MIN_TUTORIAL) cerrarTutorial(estado);
      return nada;
    }
    if (enc && enc.fase === 'capturada') return nada;
    if (estado.escondida) {
      if (entradas.e) estado.escondida = null;   // «E — Sortir»
      return nada;
    }
    return entradas;
  }

  // Llamada por logica.actualizar al final de cada frame. El tiempo solo avanza
  // aquí: una pantalla que pause el juego (menú, documento, pieza) basta con que
  // no llame a logica.actualizar.
  function actualizar(estado, dt, salas) {
    if (!estado || !estado.guardiaVinculada) return;
    registrarEntrada(estado);
    var enc = estado.encuentro;
    // Con las puertas bloqueadas no se cambia de sala; si ocurriera, el
    // encuentro queda pendiente y se retoma al volver.
    if (enc && enc.sala !== estado.sala) enc = estado.encuentro = null;
    if (!enc) {
      var id = pendienteEnSala(estado);
      if (id) iniciar(estado, id);
      return;
    }
    enc.t += dt * 1000;
    if (enc.fase === 'aviso') {
      if (enc.t >= DUR_AVISO) {
        entrarGuardia(estado, salas);
        vigilar(estado);
      }
    } else if (enc.fase === 'ronda') {
      if (estado.escondida) enc.amagada = true;   // en este intento, con el guardia dentro
      caminarGuardia(enc.guardia, LPD.logica.VELOCIDAD * dt);
      if (!vigilar(estado) && enc.guardia.paso >= enc.guardia.ruta.length) {
        enc.fase = 'salida';
        enc.t = 0;
      }
    } else if (enc.fase === 'salida') {
      if (enc.t >= DUR_SALIDA) superar(estado);
    } else if (enc.fase === 'capturada') {
      if (enc.t >= DUR_CAPTURA) reintentar(estado, salas);
    }
    // 'tutorial' espera a E (filtrarEntradas).
  }

  // Luces amarillas de aviso: desde que empieza la cuenta hasta que el guardia se va.
  // El Chat 8 puede usarlo también para la música de tensión.
  function lucesEncendidas(estado) {
    var f = estado.encuentro && estado.encuentro.fase;
    return f === 'aviso' || f === 'ronda' || f === 'salida' || f === 'capturada';
  }

  var ref = null;
  var salasRef = null;
  var vinculado = false;
  function vincular(estado, salas) {
    ref = estado;
    salasRef = salas || LPD.salas;
    estado.guardiaVinculada = true;
    estado.encuentro = null;
    estado.escondida = null;
    if (!estado.encuentrosPendientes) estado.encuentrosPendientes = {};
    if (!estado.progreso) estado.progreso = {};
    sincronizarPendientes(estado);
    // Al cargar con un encuentro pendiente: en el punto de entrada de la sala.
    var id = pendienteEnSala(estado);
    if (id) colocarEnEntrada(estado, puntoEntrada(estado, estado.encuentrosPendientes[id]), salasRef);
    if (vinculado) return;
    vinculado = true;
    suscribir('guardia:infancia', function () { programar(ref, 'infancia'); });
    suscribir('guardia:tecnica', function () { programar(ref, 'tecnica'); });
    suscribir('guardia:pasillo', function () { programar(ref, 'pasillo'); });
    suscribir('escondite:usado', function (d) { if (ref) esconder(ref, salasRef, d && d.id); });
  }

  LPD.guardia = {
    DUR_AVISO: DUR_AVISO, ALCANCE: ALCANCE, MARGEN_ESQUINA: MARGEN_ESQUINA,
    DUR_SALIDA: DUR_SALIDA, DUR_CAPTURA: DUR_CAPTURA, DUR_MIN_TUTORIAL: DUR_MIN_TUTORIAL,
    ENCUENTROS: ENCUENTROS,
    vincular: vincular, aparecerEnEntrada: aparecerEnEntrada, filtrarEntradas: filtrarEntradas, actualizar: actualizar,
    detecta: detecta, programar: programar, superado: superado, lucesEncendidas: lucesEncendidas
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LPD.guardia;
})(typeof window !== 'undefined' ? window : global);
