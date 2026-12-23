(function (global) {
  'use strict';
  // Definición de salas y objetos (Chat 3 — recorrido y salas).
  // Contrato de sala (ver docs/arquitectura.md):
  //   { id, nombre, ancho, objetos: [...] }
  // Contrato de objeto:
  //   tipo 'puerta':    { id, tipo, x, etiqueta:'Entrar'|'Sortir', destino, spawnX, requisito? }
  //   tipo 'recollir':  { id, tipo, x, y, texto?, efecto?, condicion? }
  //   tipo 'examinar':  { id, tipo, x, y, texto?, efecto?, condicion?, lectura?, vista? }   (lectura: carteles y paneles, Chat 5;
  //                      vista: se ve de cerca con pausa — tablón y cuadro, Chat 9)
  //   tipo 'escondite': { id, tipo, x, y, etiqueta:'Amagar-se' }   (Chat 4)
  //   tipo 'utilizar':  { id, tipo, x, y, etiqueta:'Utilitzar', efecto? } (Chat 7)
  //   tipo 'gato'/'sofa':{ id, tipo, x, y, etiqueta:'Acariciar'|'Seure', efecto? } (Chat 9)
  // x = centro horizontal del objeto. y = centro vertical (suelo = 470).
  // spawnX = posición X del jugador en la sala destino al usar la puerta.
  // requisito: { tipo:'recogido', id, texto } | { tipo:'sala', sala, texto } | { tipo:'secreta', texto }
  // condicion: 'marcoInfancia' | 'marcoEnPie' | 'solarCompletado' | 'proyeccionHecha' | 'pasilloSuperado' | 'gatoPresent'
  var LPD = global.LPD = global.LPD || {};
  var textos = (typeof module !== 'undefined' && module.exports)
    ? require('./textos.js')
    : LPD.textos;

  var salas = {
    exterior: {
      id: 'exterior',
      nombre: textos.nomsSales.exterior,
      ancho: 960,
      objetos: [
        { id: 'puerta_entrada', tipo: 'puerta', x: 830, etiqueta: 'Entrar', destino: 'vestibulo', spawnX: 110 }
      ]
    },

    vestibulo: {
      id: 'vestibulo',
      nombre: textos.nomsSales.vestibulo,
      ancho: 960,
      objetos: [
        { id: 'puerta_exterior', tipo: 'puerta', x: 55, etiqueta: 'Sortir', destino: 'exterior', spawnX: 770 },
        { id: 'puerta_pasillo', tipo: 'puerta', x: 900, etiqueta: 'Entrar', destino: 'pasillo', spawnX: 110,
          requisito: { tipo: 'recogido', id: 'walkman', texto: 'faltaWalkman' } },
        { id: 'col_xapa', tipo: 'recollir', x: 340, y: 464, texto: textos.hasXapaCoet },
        { id: 'walkman', tipo: 'recollir', x: 545, y: 396, texto: textos.walkman },
        { id: 'pieza_vestibulo', tipo: 'recollir', x: 610, y: 396, texto: textos.piezaVestibulo }
      ]
    },

    pasillo: {
      id: 'pasillo',
      nombre: textos.nomsSales.pasillo,
      ancho: 1600,
      objetos: [
        { id: 'puerta_vestibulo', tipo: 'puerta', x: 90, etiqueta: 'Entrar', destino: 'vestibulo', spawnX: 850 },
        { id: 'puerta_cine', tipo: 'puerta', x: 340, etiqueta: 'Entrar', destino: 'cine', spawnX: 110,
          requisito: { tipo: 'recogido', id: 'clau_cinema', texto: 'faltaClau' } },
        { id: 'escondite_banco', tipo: 'escondite', x: 470, y: 452, etiqueta: 'Amagar-se' },
        { id: 'pieza_banco', tipo: 'recollir', x: 505, y: 452 },
        { id: 'puerta_banys', tipo: 'puerta', x: 620, etiqueta: 'Entrar', destino: 'banys', spawnX: 110 },
        { id: 'puerta_infancia', tipo: 'puerta', x: 900, etiqueta: 'Entrar', destino: 'infancia', spawnX: 110 },
        { id: 'pieza_cartel', tipo: 'recollir', x: 1040, y: 455 },
        { id: 'puerta_nasa', tipo: 'puerta', x: 1180, etiqueta: 'Entrar', destino: 'nasa', spawnX: 110,
          requisito: { tipo: 'recogido', id: 'pieza_infancia', texto: 'faltaMaterial' } },
        { id: 'escondite_armario', tipo: 'escondite', x: 1320, y: 430, etiqueta: 'Amagar-se' },
        { id: 'puerta_arxiu', tipo: 'puerta', x: 1460, etiqueta: 'Entrar', destino: 'arxiu', spawnX: 110,
          requisito: { tipo: 'recogido', id: 'targeta_arxiu', texto: 'faltaTargeta' } },
        { id: 'clau_cinema', tipo: 'recollir', x: 1440, y: 455, texto: textos.hasClauCinema, condicion: 'pasilloSuperado' }
      ]
    },

    cine: {
      id: 'cine',
      nombre: textos.nomsSales.cine,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'pasillo', spawnX: 290 },
        // Chat 8: sentarse en una butaca reproduce el vídeo (propuesta §3).
        { id: 'butaca_cine', tipo: 'cine', x: 300, y: 430, etiqueta: 'Seure', efecto: 'cine' },
        { id: 'pieza_cine', tipo: 'recollir', x: 500, y: 452, texto: textos.jaTincTotesPeces, condicion: 'proyeccionHecha' }
      ]
    },

    banys: {
      id: 'banys',
      nombre: textos.nomsSales.banys,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'pasillo', spawnX: 570 },
        { id: 'secreto_patito', tipo: 'examinar', x: 235, y: 408, efecto: 'patito' },
        { id: 'papelera', tipo: 'examinar', x: 380, y: 430, efecto: 'targeta_arxiu' }
      ]
    },

    infancia: {
      id: 'infancia',
      nombre: textos.nomsSales.infancia,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'pasillo', spawnX: 850,
          requisito: { tipo: 'sala', sala: 'infancia', texto: 'faltaMaterial' } },
        { id: 'escondite_armario_infancia', tipo: 'escondite', x: 160, y: 430, etiqueta: 'Amagar-se' },
        { id: 'cartel_origens', tipo: 'examinar', x: 350, y: 300, texto: textos.cartelOrigens, lectura: true },
        { id: 'doc_infancia_1', tipo: 'recollir', x: 410, y: 400 },
        { id: 'col_dibuix', tipo: 'recollir', x: 455, y: 400, texto: textos.hasDibuixMae },
        { id: 'pieza_infancia', tipo: 'recollir', x: 495, y: 415, condicion: 'marcoInfancia' },
        // Chat 4: el marco está encima de la pieza (concepto §5), así que al caer la
        // siguiente E la recoge. Caído, ya no se examina.
        { id: 'marco_infancia', tipo: 'examinar', x: 495, y: 390, efecto: 'marco_infancia', condicion: 'marcoEnPie' },
        // Chat 4: segundo escondite, «armario o debajo de la mesa».
        { id: 'escondite_mesa_infancia', tipo: 'escondite', x: 560, y: 452, etiqueta: 'Amagar-se' },
        { id: 'cartel_estudis', tipo: 'examinar', x: 640, y: 300, texto: textos.cartelEstudis, lectura: true },
        { id: 'doc_infancia_2', tipo: 'recollir', x: 710, y: 360 },
        { id: 'cass_infancia', tipo: 'recollir', x: 770, y: 300, texto: textos.cassettePregunta }
      ]
    },

    nasa: {
      id: 'nasa',
      nombre: textos.nomsSales.nasa,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'pasillo', spawnX: 1130,
          requisito: { tipo: 'sala', sala: 'nasa', texto: 'faltaMaterial' } },
        { id: 'panel_nasa', tipo: 'examinar', x: 300, y: 310, texto: textos.panelNasa, lectura: true },
        { id: 'col_maqueta', tipo: 'recollir', x: 500, y: 420, texto: textos.hasMaquetaEspacial },
        { id: 'cass_nasa', tipo: 'recollir', x: 555, y: 350, texto: textos.cassettePregunta },
        { id: 'doc_nasa', tipo: 'recollir', x: 620, y: 400 },
        { id: 'puerta_solar', tipo: 'puerta', x: 900, etiqueta: 'Entrar', destino: 'solar', spawnX: 110,
          requisito: { tipo: 'sala', sala: 'nasa', texto: 'faltaMaterial' } }
      ]
    },

    solar: {
      id: 'solar',
      nombre: textos.nomsSales.solar,
      ancho: 960,
      objetos: [
        { id: 'puerta_nasa', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'nasa', spawnX: 850,
          requisito: { tipo: 'sala', sala: 'solar', texto: 'faltaMaterial' } },
        { id: 'cartel_tecnologia', tipo: 'examinar', x: 220, y: 250, texto: textos.cartelTecnologia, lectura: true },
        { id: 'doc_solar', tipo: 'recollir', x: 290, y: 400 },
        { id: 'cass_solar', tipo: 'recollir', x: 340, y: 350, texto: textos.cassettePregunta },
        { id: 'puesto_solar', tipo: 'utilizar', x: 540, y: 400, etiqueta: 'Utilitzar', efecto: 'puesto_solar' },
        { id: 'pieza_solar', tipo: 'recollir', x: 590, y: 435, condicion: 'solarCompletado' },
        { id: 'cartel_energia', tipo: 'examinar', x: 720, y: 250, texto: textos.cartelEnergia, lectura: true },
        { id: 'puerta_satelits', tipo: 'puerta', x: 900, etiqueta: 'Entrar', destino: 'satelits', spawnX: 110,
          requisito: { tipo: 'sala', sala: 'solar', texto: 'faltaMaterial' } }
      ]
    },

    satelits: {
      id: 'satelits',
      nombre: textos.nomsSales.satelits,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'solar', spawnX: 850 },
        { id: 'col_satelit', tipo: 'recollir', x: 200, y: 440, texto: textos.hasSatelitJoguina },
        { id: 'panel_satelits', tipo: 'examinar', x: 450, y: 300, texto: textos.panelSatelits, lectura: true },
        { id: 'puesto_satelits', tipo: 'utilizar', x: 700, y: 400, etiqueta: 'Utilitzar', efecto: 'puesto_satelits' }
      ]
    },

    arxiu: {
      id: 'arxiu',
      nombre: textos.nomsSales.arxiu,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'pasillo', spawnX: 1410 },
        { id: 'cajo_arxiu', tipo: 'examinar', x: 700, y: 430, etiqueta: 'Obrir', efecto: 'targeta_secreta' },
        { id: 'puerta_despatx', tipo: 'puerta', x: 900, etiqueta: 'Entrar', destino: 'despacho', spawnX: 110 }
      ]
    },

    despacho: {
      id: 'despacho',
      nombre: textos.nomsSales.despacho,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'arxiu', spawnX: 850 },
        { id: 'col_clauer', tipo: 'recollir', x: 250, y: 380, texto: textos.hasClauerEstrella },
        { id: 'cuadro_despatx', tipo: 'examinar', x: 550, y: 280, texto: textos.cuadroIniciales, efecto: 'cuadro_despatx', vista: true },
        { id: 'puerta_tecnica', tipo: 'puerta', x: 900, etiqueta: 'Entrar', destino: 'sala_tecnica', spawnX: 110 }
      ]
    },

    sala_tecnica: {
      id: 'sala_tecnica',
      nombre: textos.nomsSales.sala_tecnica,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'despacho', spawnX: 850 },
        { id: 'caja_herramientas', tipo: 'examinar', x: 300, y: 430, efecto: 'caja_tecnica' },
        { id: 'secreto_hornet', tipo: 'examinar', x: 550, y: 350, efecto: 'hornet' },
        { id: 'escondite_mesa', tipo: 'escondite', x: 700, y: 450, etiqueta: 'Amagar-se' },
        { id: 'puerta_secreta', tipo: 'puerta', x: 900, etiqueta: 'Entrar', destino: 'sala_secreta', spawnX: 110,
          requisito: { tipo: 'secreta', texto: 'tancada' } }
      ]
    },

    sala_secreta: {
      id: 'sala_secreta',
      nombre: textos.nomsSales.sala_secreta,
      ancho: 960,
      objetos: [
        { id: 'puerta_tornar', tipo: 'puerta', x: 60, etiqueta: 'Entrar', destino: 'sala_tecnica', spawnX: 850 },
        { id: 'tablon', tipo: 'examinar', x: 250, y: 300, texto: textos.idBrawl, vista: true },
        { id: 'gato', tipo: 'gato', x: 520, y: 371, etiqueta: 'Acariciar', efecto: 'gato', condicion: 'gatoPresent' },
        { id: 'sofa', tipo: 'sofa', x: 610, y: 400, etiqueta: 'Seure', efecto: 'sofa' },
        { id: 'cass_secreta', tipo: 'recollir', x: 770, y: 400, texto: textos.cassettePregunta }
      ]
    }
  };

  LPD.salas = salas;
  if (typeof module !== 'undefined' && module.exports) module.exports = salas;
})(typeof window !== 'undefined' ? window : global);
