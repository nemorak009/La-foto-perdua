(function (global) {
  'use strict';
  // Recorrido y salas (Chat 3). Lógica pura, sin DOM: testeable con Node.
  // Contratos que amplía (ver docs/arquitectura.md):
  //   - requisitos de salida por puerta (`requisito` en el objeto puerta);
  //   - objetivos por etapas (`estado.objetivo` / `estado.objetivoSecundario`);
  //   - visibilidad condicionada de objetos (`condicion`);
  //   - efectos de examinar/recoger (`efecto`);
  //   - coordinación con el guardia y otros chats mediante `LPD.eventos`.
  var LPD = global.LPD = global.LPD || {};
  var textos = (typeof module !== 'undefined' && module.exports)
    ? require('./textos.js')
    : LPD.textos;
  if (typeof module !== 'undefined' && module.exports) require('./eventos.js');

  // Emisión robusta: en Node requiere eventos.js; en navegador ya está cargado.
  function emitir(nombre, datos) { if (LPD.eventos) LPD.eventos.emitir(nombre, datos); }
  function suscribir(nombre, fn) { if (LPD.eventos) LPD.eventos.suscribir(nombre, fn); }

  // Listas canónicas del recorrido (no añaden hechos: están en el concepto).
  var PIEZAS = ['pieza_vestibulo', 'pieza_infancia', 'pieza_banco', 'pieza_cartel', 'pieza_solar', 'pieza_cine'];
  var DOCUMENTOS = ['doc_infancia_1', 'doc_infancia_2', 'doc_nasa', 'doc_solar'];
  var COLECCIONABLES = ['col_xapa', 'col_dibuix', 'col_maqueta', 'col_satelit', 'col_clauer'];
  var SECRETOS = ['patito', 'hornet', 'iniciales'];

  // Requisitos para poder SALIR de una sala por cualquier puerta (concepto §6).
  var REQUISITOS_SALA = {
    infancia: ['doc_infancia_1', 'doc_infancia_2', 'cass_infancia', 'pieza_infancia'],
    nasa: ['doc_nasa', 'cass_nasa'],
    solar: ['doc_solar', 'cass_solar']
  };

  // Condiciones de visibilidad de objetos (banderas de estado).
  var CONDICIONES = {
    marcoInfancia: function (e) { return !!e.progreso.marcoInfancia; },
    marcoEnPie: function (e) { return !e.progreso.marcoInfancia; },   // Chat 4
    solarCompletado: function (e) { return !!(e.minijuegos && e.minijuegos.solar && e.minijuegos.solar.completado); },
    proyeccionHecha: function (e) { return !!e.progreso.proyeccionHecha; },
    pasilloSuperado: function (e) { return !!e.progreso.pasilloSuperado; },
    gatoPresent: function (e) { return !(e.progreso.gato && e.progreso.gato.marxat); }   // Chat 9
  };

  // Duración del aviso de informació completada (concepto: "durante un rato").
  var DUR_INFO_COMPLETA = 5000;

  function contar(estado, ids) {
    var n = 0;
    ids.forEach(function (id) { if (estado.recogidos[id]) n++; });
    return n;
  }
  function contarPeces(estado) { return contar(estado, PIEZAS); }
  function contarDocumentos(estado) { return contar(estado, DOCUMENTOS); }
  function contarColeccionables(estado) { return contar(estado, COLECCIONABLES); }
  function contarSecretos(estado) {
    var s = estado.progreso.secretos || {};
    var n = 0;
    SECRETOS.forEach(function (id) { if (s[id]) n++; });
    return n;
  }

  function esVisible(estado, condicion) {
    var fn = CONDICIONES[condicion];
    return fn ? fn(estado) : true;
  }

  function textoRequisito(req) {
    if (req && req.texto && textos[req.texto]) return textos[req.texto];
    return textos.faltaMaterial;
  }

  // Devuelve { ok: bool, texto: string }. `req` es el campo `requisito` de una puerta.
  // Chat 4: mientras hay un encuentro de sigilo (`estado.encuentro`), ninguna
  // puerta de esa sala se abre; el resultado lleva además `bloqueo: 'guardia'`.
  // `salaPuerta` (opcional, por defecto la sala actual) es para consultar puertas
  // de otras salas, p. ej. desde el mapa.
  function comprobarRequisito(estado, req, salaPuerta) {
    if (estado.encuentro && estado.encuentro.sala === (salaPuerta || estado.sala)) {
      return { ok: false, texto: textos.noPucSortir, bloqueo: 'guardia' };
    }
    if (!req) return { ok: true, texto: null };
    if (req.tipo === 'recogido') {
      return { ok: !!estado.recogidos[req.id], texto: textoRequisito(req) };
    }
    if (req.tipo === 'sala') {
      var ids = REQUISITOS_SALA[req.sala] || [];
      var falta = ids.some(function (id) { return !estado.recogidos[id]; });
      return { ok: !falta, texto: textoRequisito(req) };
    }
    if (req.tipo === 'secreta') {
      var ok = !!estado.recogidos.targeta_secreta &&
        contarColeccionables(estado) >= COLECCIONABLES.length &&
        contarSecretos(estado) >= SECRETOS.length;
      return { ok: ok, texto: textos.tancada };
    }
    return { ok: true, texto: null };
  }

  // Efectos al recoger/examinar. Devuelven el texto a mostrar (o null) y hacen
  // las modificaciones de estado y los avisos de eventos que correspondan.
  var EFECTOS = {
    targeta_arxiu: function (estado) {
      if (estado.recogidos.targeta_arxiu) return null;
      estado.recogidos.targeta_arxiu = true;
      emitir('tarjeta:recogida', { id: 'targeta_arxiu' });
      return textos.hasTargetaArxiu;
    },
    targeta_secreta: function (estado) {
      if (estado.recogidos.targeta_secreta) return null;
      estado.recogidos.targeta_secreta = true;
      emitir('tarjeta:recogida', { id: 'targeta_secreta' });
      return textos.hasTargetaSecreta;
    },
    marco_infancia: function (estado) {
      if (estado.progreso.marcoInfancia) return null;
      estado.progreso.marcoInfancia = true;
      emitir('guardia:infancia', {});
      return null;
    },
    caja_tecnica: function (estado) {
      if (estado.progreso.cajaTecnica) return null;
      estado.progreso.cajaTecnica = true;
      emitir('guardia:tecnica', {});
      return null;
    },
    cuadro_despatx: function () {
      emitir('secreto:descobert', { id: 'iniciales' });
      return textos.cuadroIniciales;
    },
    patito: function () {
      emitir('secreto:descobert', { id: 'patito' });
      return null;
    },
    hornet: function () {
      emitir('secreto:descobert', { id: 'hornet' });
      return null;
    },
    puesto_solar: function () {
      emitir('minijuego:solar', {});
      return null;
    },
    puesto_satelits: function () {
      emitir('minijuego:satelits', {});
      return null;
    },
    // Chat 8: sentarse en una butaca del cine abre la capa del vídeo.
    cine: function () {
      emitir('video:iniciar', {});
      return null;
    },
    gato: function () {
      emitir('gato:acariciar', {});
      return null;
    },
    sofa: function () {
      emitir('gato:seure', {});
      return null;
    }
  };

  function efecto(estado, obj) {
    if (obj.efecto && EFECTOS[obj.efecto]) return EFECTOS[obj.efecto](estado, obj);
    return obj.texto != null ? obj.texto : null;
  }

  // Avisos de recogida genéricos, para otros chats (Chat 5/6/8/9).
  function emitirInteraccion(obj) {
    if (obj.tipo === 'escondite') {
      emitir('escondite:usado', { id: obj.id });
      return;
    }
    if (obj.lectura) {   // carteles y paneles: los abre la interfaz (Chat 5)
      emitir('cartell:examinat', { id: obj.id });
      return;
    }
    if (obj.vista) {   // tablón y cuadro: vista de cerca (Chat 9)
      emitir('vista:examinada', { id: obj.id });
      return;
    }
    if (obj.tipo !== 'recollir') return;
    if (obj.id.indexOf('pieza_') === 0) emitir('pieza:recogida', { id: obj.id });
    else if (obj.id.indexOf('doc_') === 0) emitir('document:recogit', { id: obj.id });
    else if (obj.id.indexOf('cass_') === 0) emitir('cassette:recogut', { id: obj.id });
    else if (obj.id.indexOf('col_') === 0) emitir('coleccionable:recogut', { id: obj.id });
  }

  // Encuentro obligatorio del pasillo: se activa al entrar con las cinco piezas
  // exteriores al cine recogidas, o al recoger la quinta estando ya en el pasillo.
  // Chat 3 solo emite el evento; el encuentro lo implementa el Chat 4.
  function dispararEncuentros(estado) {
    if (estado.sala !== 'pasillo') return;
    if (estado.progreso.pasilloSuperado) return;
    if (estado.progreso.pasilloEncuentroEmitido) return;
    if (contarPeces(estado) >= 5) {
      estado.progreso.pasilloEncuentroEmitido = true;
      emitir('guardia:pasillo', { peces: contarPeces(estado) });
    }
  }

  function infoSecundario(estado, docs) {
    if (docs >= DOCUMENTOS.length) {
      return estado.infoCompletaRestante != null ? textos.objInformacioCompletada : null;
    }
    return textos.objInformacio.replace('{documents}', docs);
  }

  // Objetivos por etapas (concepto §2 y propuesta §2). Muta estado.objetivo y
  // estado.objetivoSecundario (transitorios: no se guardan).
  function actualizarObjetivo(estado, dtSeg) {
    var peces = contarPeces(estado);
    var docs = contarDocumentos(estado);

    if (docs >= DOCUMENTOS.length && estado.infoCompletaRestante == null && !estado.infoCompletada) {
      estado.infoCompletaRestante = DUR_INFO_COMPLETA;
    }
    if (estado.infoCompletaRestante != null) {
      estado.infoCompletaRestante -= dtSeg * 1000;
      if (estado.infoCompletaRestante <= 0) {
        estado.infoCompletaRestante = null;
        estado.infoCompletada = true;
      }
    }

    var principal = null;
    var secundario = null;
    if (!estado.progreso.historiaCompletada) {
      if (estado.progreso.fotoCompleta) {
        principal = textos.objTornaCasa;
      } else if (peces >= 6) {
        principal = textos.objCompletaFotografia;
      } else if (estado.recogidos.clau_cinema) {
        principal = textos.objEntraCinema;
      } else if (peces >= 5) {
        // Si ya está en el pasillo, el encuentro lo gestiona el Chat 4: sin objetivo fijo.
        if (estado.sala !== 'pasillo') principal = textos.objTornaPassadis;
      } else if (peces >= 1) {
        principal = textos.objFotografia.replace('{peces}', peces);
      } else {
        principal = textos.objExplora;
      }
      if (peces >= 1) secundario = infoSecundario(estado, docs);
    }
    estado.objetivo = principal;
    estado.objetivoSecundario = secundario;
  }

  // Coordinación con otros chats: el Chat 3 consume estos dos eventos.
  var estadoRef = null;
  var vinculado = false;
  function vincular(estado) {
    estadoRef = estado;
    if (vinculado) return;
    vinculado = true;
    // El guardia deja la llave del cine al superar el encuentro (Chat 4).
    suscribir('guardia:pasillo_superado', function () {
      if (estadoRef) estadoRef.progreso.pasilloSuperado = true;
    });
    // La sexta pieza aparece tras la proyección (Chat 8).
    suscribir('proyeccion:completada', function () {
      if (estadoRef) estadoRef.progreso.proyeccionHecha = true;
    });
  }

  LPD.recorrido = {
    PIEZAS: PIEZAS, DOCUMENTOS: DOCUMENTOS, COLECCIONABLES: COLECCIONABLES, SECRETOS: SECRETOS,
    REQUISITOS_SALA: REQUISITOS_SALA, CONDICIONES: CONDICIONES, EFECTOS: EFECTOS,
    DUR_INFO_COMPLETA: DUR_INFO_COMPLETA,
    contarPeces: contarPeces, contarDocumentos: contarDocumentos,
    contarColeccionables: contarColeccionables, contarSecretos: contarSecretos,
    esVisible: esVisible, comprobarRequisito: comprobarRequisito, efecto: efecto,
    emitirInteraccion: emitirInteraccion, dispararEncuentros: dispararEncuentros,
    actualizarObjetivo: actualizarObjetivo, vincular: vincular
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LPD.recorrido;
})(typeof window !== 'undefined' ? window : global);
