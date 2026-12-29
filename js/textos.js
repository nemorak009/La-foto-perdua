(function (global) {
  'use strict';
  // Textos aprobados por la usuaria (propuesta_dialogos_y_mensajes.md y concepto).
  // ÚNICA fuente de textos del juego. No inventar textos nuevos aquí.
  // Los elementos entre llaves son variables, no texto literal.
  var textos = {
    // Inicio y exploración (aprobados)
    avisoCamina: 'Prem A o D per caminar.',
    avisoInteractuar: 'Prem E per interactuar.',
    pensamientoEntrada: 'Espero trobar-hi quelcom interessant...',
    walkman: 'Això em pot ser útil.',
    piezaVestibulo: 'Aquesta fotografia deu ser important per a l’exposició.',
    cartelOrigens: 'Va néixer a Decatur, Alabama, l’any 1956, i va créixer a Chicago.',
    cartelEstudis: 'Durant els seus estudis va patir discriminació pel fet de ser dona i afroamericana, però va continuar la seva formació.',
    panelNasa: 'L’any 1992 es va convertir en la primera dona afroamericana que va viatjar a l’espai.',

    // Recorrido y salas (Chat 3) — aprobados
    faltaWalkman: 'Potser m’hauria d’endur aquell Walkman.',
    faltaMaterial: 'Encara em queda material per revisar aquí.',
    faltaClau: 'Necessites una clau.',
    faltaTargeta: 'Necessites una targeta.',
    tancada: 'Tancada',
    cassettePregunta: 'Vols escoltar el casset ara?',
    hasClauCinema: 'Has trobat: clau del cinema.',
    hasTargetaArxiu: 'Has trobat: targeta de l’arxiu.',
    hasTargetaSecreta: 'Has trobat: targeta de la sala secreta.',
    hasXapaCoet: 'Has trobat: Xapa de coet.',
    hasDibuixMae: 'Has trobat: Dibuix de Mae.',
    hasMaquetaEspacial: 'Has trobat: Maqueta espacial.',
    hasSatelitJoguina: 'Has trobat: Satèl·lit de joguina.',
    hasClauerEstrella: 'Has trobat: Clauer d’estrella.',
    cuadroIniciales: 'A, M i H... De qui deuen ser aquestes inicials?',
    cartelTecnologia: 'The Jemison Group té en compte l’impacte social i cultural de la tecnologia.',
    cartelEnergia: 'Un plat solar concentra la llum del sol. La calor acciona un motor Stirling que ajuda a generar electricitat.',
    panelSatelits: 'The Jemison Group va investigar l’ús de satèl·lits per facilitar l’atenció mèdica a l’Àfrica Occidental.',

    // Guardia y escondites (Chat 4) — aprobados (propuesta §1 y §4)
    pensamientoGuardia: 'Algú ve! M’hauria d’amagar… Potser dins aquell armari.',
    avisoAmagatall: 'Acosta’t a un amagatall i prem E per amagar-te.',
    noPucSortir: 'No puc sortir ara.',
    etiquetaSortir: 'Sortir',   // «E — Sortir» al salir de un escondite

    // Objetivos (aprobados)
    objExplora: 'Explora l’edifici.',
    objInformacio: 'Recull informació sobre ella. {documents}/4',
    objFotografia: 'Troba les peces de la fotografia. {peces}/6',
    objInformacioCompletada: 'Informació recollida. 4/4',
    objTornaPassadis: 'Torna al passadís.',
    objEntraCinema: 'Entra al cinema.',
    objCompletaFotografia: 'Completa la fotografia.',
    objTornaCasa: 'Torna a casa.',

    // ---- Chat 5 — carpeta, documentos, mapa y pantalla principal (aprobados) ----

    // Nombres de las salas (también los usa rooms.js).
    nomsSales: {
      exterior: 'Exterior', vestibulo: 'Vestíbul', pasillo: 'Passadís', cine: 'Cinema', banys: 'Banys',
      infancia: 'Infància i estudis', nasa: 'NASA', solar: 'Sala solar', satelits: 'Sala de satèl·lits',
      arxiu: 'Arxiu', despacho: 'Despatx', sala_tecnica: 'Sala tècnica', sala_secreta: 'Sala secreta'
    },

    // Mapa
    portaOberta: 'Oberta',
    mapaSortida: 'Sortida',
    llegendaOberta: 'Porta oberta',
    llegendaTancada: 'Porta tancada',
    llegendaAqui: 'Ets aquí',
    mapaAjuda: 'Fletxes: mou · + / −: zoom · Clic: consulta una porta',

    // Documentos (concepto §6). █ = franja negra: cada letra conserva su posición.
    // **así** = negrita.
    documents: {
      doc_infancia_1: {
        titol: 'Els primers anys',
        nom: 'M██ J██i███',
        text: [
          'Va néixer el 17 d’octubre de 1956 a Decatur, Alabama. Quan tenia tres anys, la seva família es va traslladar a Chicago, Illinois, on va créixer.',
          'Des de petita va sentir interès per la ciència. La seva família la va animar a estudiar i li va donar suport perquè seguís una carrera científica.'
        ]
      },
      doc_infancia_2: {
        titol: 'Estudiar malgrat els obstacles',
        nom: '█a█ █e██s██',
        text: [
          'Va estudiar Enginyeria Química i Estudis Afroamericans a la Universitat de Stanford. Més endavant, es va graduar en Medicina a la Universitat de Cornell.',
          'Durant els anys d’estudiant va patir discriminació per part de professorat i alumnat pel fet de ser dona i afroamericana. Malgrat aquestes dificultats, va continuar la seva formació.',
          'Al llarg de la seva trajectòria ha estat enginyera, metgessa, astronauta i professora, i ha defensat una educació inclusiva en ciència i tecnologia.'
        ]
      },
      doc_nasa: {
        titol: 'El camí cap a l’espai',
        nom: '██e ██m██o█',
        text: [
          'Va ser la primera dona afroamericana admesa al programa de formació d’astronautes de la NASA.',
          'L’any 1992 es va convertir també en la primera dona afroamericana que va viatjar a l’espai. La seva trajectòria va unir dues de les seves grans àrees de formació: la medicina i l’enginyeria.'
        ]
      },
      doc_solar: {
        titol: 'Tecnologia per a les persones',
        nom: '███ ██████n',
        text: [
          'Després de deixar la NASA, va fundar **The Jemison Group** l’any 1993. Aquesta empresa de consultoria tecnològica estudia com el disseny i el desenvolupament de la tecnologia poden tenir un impacte en la societat.',
          'La seva feina té en compte factors socials, polítics, culturals i econòmics a l’hora de dissenyar i aplicar tecnologies per ajudar països en desenvolupament.',
          'Entre els seus projectes hi ha la investigació sobre l’ús de satèl·lits per facilitar l’atenció mèdica a l’Àfrica Occidental. També ha treballat amb motors Stirling de plats solars per generar electricitat en països en desenvolupament.'
        ]
      }
    },
    avisDocument: 'Pots tornar a consultar el document al menú.',
    noTrobat: '?',
    tanca: 'Tanca',

    // Carteles con título (los paneles de NASA y satélites no tienen).
    titolsCartells: {
      cartel_origens: 'Orígens',
      cartel_estudis: 'Estudis i obstacles',
      cartel_tecnologia: 'Tecnologia i societat',
      cartel_energia: 'Energia solar'
    },

    // Índice y pestañas de la carpeta (concepto §9)
    menu: {
      index: 'Índex',
      continua: 'Continua',
      walkman: 'Walkman',
      documents: 'Documents',
      colleccionables: 'Col·leccionables',
      secrets: 'Secrets',   // solo aparece al descubrir el primero
      fotografia: 'Fotografia',
      claus: 'Claus i targetes',
      mapa: 'Mapa',
      assoliments: 'Assoliments',
      configuracio: 'Configuració',
      fonts: 'Fonts',
      principal: 'Torna a la pantalla principal'
    },

    // Coleccionables (concepto §10)
    colleccionables: {
      col_xapa: { nom: 'Xapa de coet', descripcio: 'Una xapa de l’exposició amb un coet.' },
      col_dibuix: { nom: 'Dibuix de Mae', descripcio: 'Un dibuix infantil que algú va deixar a l’exposició.' },
      col_maqueta: { nom: 'Maqueta espacial', descripcio: 'Una petita nau espacial de la sala de la NASA.' },
      col_satelit: { nom: 'Satèl·lit de joguina', descripcio: 'Un petit satèl·lit trobat a la sala interactiva.' },
      col_clauer: { nom: 'Clauer d’estrella', descripcio: 'Un clauer en forma d’estrella trobat en un abric.' }
    },
    secrets: { patito: 'Ànec astronauta', hornet: 'Figureta de Hornet', iniciales: 'Inicials A, M i H' },
    claus: { clau_cinema: 'Clau del cinema', targeta_arxiu: 'Targeta de l’arxiu', targeta_secreta: 'Targeta de la sala secreta' },
    clausBuit: 'Encara no has trobat cap clau ni targeta.',
    cassets: { cass_infancia: 'Infància i estudis', cass_nasa: 'NASA i espai', cass_solar: 'Tecnologia', cass_secreta: 'Curiositats' },

    // Logros (concepto §13; condiciones aprobadas en el Chat 5)
    assoliments: {
      per_que: { nom: 'Per què?', condicio: 'Acaricia tres vegades el gat.' },
      trencaclosques: { nom: 'Trencaclosques', condicio: 'Col·loca les sis peces de la fotografia.' },
      com_un_moix: { nom: 'Com un moix', condicio: 'Amaga’t i supera un encontre amb el guàrdia.' },
      exploradora_nata: { nom: 'Exploradora nata', condicio: 'Visita les 12 sales de l’edifici.' },
      colleccionista: { nom: 'Col·leccionista', condicio: 'Troba els cinc col·leccionables.' },
      cineasta: { nom: 'Cineasta', condicio: 'Mira el vídeo del cinema sencer, sense saltar-lo.' },
      fanatica_radio: { nom: 'Fanàtica de la ràdio', condicio: 'Reprodueix els quatre cassets.' },
      investigadora: { nom: 'Investigadora', condicio: 'Recull tots els documents.' },
      t_avorreixes: { nom: 'T’avorreixes, eh?', condicio: 'Completa els dos minijocs.' },
      ni_una_esgarrapada: { nom: 'Ni una esgarrapada', condicio: 'Supera els encontres obligatoris sense que el guàrdia et descobreixi.' },
      segona_oportunitat: { nom: 'Segona oportunitat', condicio: 'Supera un encontre després que el guàrdia t’hagi descobert.' },
      bon_viatge: { nom: 'Bon viatge!', condicio: 'Acaba la història i mira la cinemàtica final.' },
      astroneer: { nom: 'Astroneer 🦆', condicio: 'Has descobert l’ànec astronauta del lavabo.' },
      llicencia: { nom: 'No estic segura que tinguem llicència', condicio: 'Has descobert la figureta de Hornet.' },
      inicials: { nom: 'De qui deuen ser aquestes inicials?', condicio: 'Has descobert les inicials del quadre.' }
    },

    // Configuración
    ajustos: { volumen: 'Volum general', musica: 'Música', efectes: 'Efectes', veus: 'Veus', subtitols: 'Subtítols', modo: 'Mod de control' },
    activats: 'Activats',
    desactivats: 'Desactivats',

    // Adaptació mòbil: elecció del modo de control abans de començar (una vegada,
    // es desa la decisió). El comportament per teclat no canvia en escollir-lo.
    modo: {
      titol: 'En què jugues?',
      subtitol: 'Escull com vols jugar. Es desa la teva elecció.',
      teclat: 'Teclat',
      teclatDesc: 'A / D per caminar, E per interactuar i Tab pel menú.',
      tactil: 'Tàctil',
      tactilDesc: 'Botons a la pantalla: caminar, interactuar i menú.',
      okey: 'Prem Enter o toca un botó per confirmar.'
    },
    // Llegenda sota el canvas (index.html), segons el modo escelles.
    controls: {
      teclado: 'A / D — caminar · E — interactuar · Tab — menú',
      tactil: 'Tàctil: botons a la pantalla (camina, interactua, menú)'
    },

    // Fuentes: título y autoría copiados de las páginas que aportó la usuaria
    fontsBibliografia: 'Bibliografia',
    fonts: [
      { titol: 'Mae Jemison: astronauta comprometida con la educación inclusiva en STEM', autor: 'Fundación Aquae' },
      { titol: 'Mae Jemison', autor: 'Marisa Mathias, National Women’s History Museum' },
      { titol: 'La resiliencia de Mae Jemison, primera mujer astronauta afroamericana', autor: 'Diario Feminista' },
      { titol: 'Mae Jemison', autor: 'Dones de Ciència, Universitat Politècnica de València' },
      { titol: 'Black Women in Science: The Story of Mae Jemison, MD', autor: 'Izza Choudhry, History of Vaccines' }
    ],
    // Cassettes y vídeo del cine: título original y procedencia
    fontsGravacions: 'Gravacions',
    fontsSo: [
      { titol: 'A Conversation with Dr. Mae Jemison', autor: 'StarTalk, 25 de gener de 2019' },
      { titol: 'Mae Jemison: 30 Seconds on When An Astronaut Visits Star Trek', autor: 'NOVA’s Secret Life of Scientists and Engineers' },
      { titol: 'Mae Jemison: I Wanted To Go Into Space', autor: 'NOVA’s Secret Life of Scientists and Engineers' }
    ],
    // Foto del cartel «Orígens» (título original, abreviado)
    fontsFoto: [
      { titol: 'South Side Black community in Chicago with small businesses and apartments over the stores…', autor: 'John H. White, juny de 1973. U.S. National Archives, NAID 556225' }
    ],

    // Pantalla principal y confirmaciones (propuesta §7)
    titol: 'La foto perduda',
    principal: { nova: 'Partida nova', continua: 'Continua', configuracio: 'Configuració', surt: 'Surt del joc' },
    confirmaNova: 'Vols començar una partida nova? Se sobreescriurà la partida actual. Els assoliments es conservaran.',
    confirmaPrincipal: 'Vols tornar a la pantalla principal? Es desarà el progrés.',
    confirmaSortir: 'Vols sortir del joc?',
    si: 'Sí',
    no: 'No',
    potsTancar: 'Ja pots tancar aquesta pestanya.',

    // ---- Chat 6 — fotografía y final ----
    // Aprobados en propuesta_dialogos_y_mensajes.md §5/§7 y concepto §4, aún no
    // incorporados al juego. La única frase nueva de este chat («Prem E per
    // continuar.») la aprobó la usuaria junto con el avance confirmando de la
    // cinemática; la de ayuda con teclado no se incorpora porque la colocación
    // es solo con ratón (decisión del Chat 6).
    fotoArrossega: 'Arrossega les peces fins al lloc correcte.',
    jaTincTotesPeces: 'Ja tinc totes les peces. Ara les puc col·locar.',
    maeCemison: 'Mae C. Jemison',
    tornaEdifici: 'Torna a l’edifici',
    volsTornarCinematica: 'Vols tornar a veure la cinemàtica?',
    saltaLa: 'Salta-la',
    premEContinuar: 'Prem E per continuar.',

    // ---- Chat 7 — puestos interactivos ----
    // Todos aprobados en propuesta_dialogos_y_mensajes.md (§1 y §5) y concepto §8.
    // El texto final del solar es la redacción aprobada para el puesto; el cartel
    // «Energia solar» (cartelEnergia) se conserva intacto y sin duplicar.
    instruccioSolar: 'Fes servir les fletxes per orientar el plat cap al sol.',
    instruccioSatelits: 'Arrossega les peces per connectar els tres punts.',
    solarCompletat: 'El plat concentra la llum del sol. La calor acciona un motor Stirling que ajuda a generar electricitat.',
    compartimentObert: 'S’ha obert un compartiment.',

    // ---- Chat 8 — cassettes, reproductor y cine ----
    // Todos aprobados en propuesta_dialogos_y_mensajes.md (§5 y §6): no hay
    // ningún texto nuevo inventado. Los textos de las grabaciones reales y
    // los subtítulos dependen de los materiales pendientes de aprobación
    // y permisos (concepto §7 y §17).
    escoltaAra: 'Escolta’l ara',
    mesTard: 'Més tard',
    reproductor: {
      reproduir: 'Reprodueix',
      pausar: 'Pausa',
      retrocedeix: 'Retrocedeix 5 segons',
      avanca: 'Avança 5 segons'
    },
    saltarVideo: 'Mantén premuda la barra espaiadora durant 3 segons per saltar el vídeo.',

    // ---- Chat 9 — sala secreta ----
    // Diálogo aprobado (propuesta §1 y concepto §12), literal, e ID facilitado
    // por la usuaria para el tablón. El tablón no lleva ningún otro texto.
    escenaSofa: [
      'Què hi fas, aquí? Aquest edifici no està abandonat.',
      'Ves cap a casa. Si et torno a trobar aquí, hi haurà conseqüències.'
    ],
    idBrawl: '#2UV9RV0QV8'
  };
  var LPD = global.LPD = global.LPD || {};
  LPD.textos = textos;
  if (typeof module !== 'undefined' && module.exports) module.exports = textos;
})(typeof window !== 'undefined' ? window : global);
