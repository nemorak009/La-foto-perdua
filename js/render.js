(function (global) {
  'use strict';
  // Render con canvas. ESCENARIOS PROVISIONALES (Chat 1 + Chat 3):
  // formas simples y colores por sala; el pixel art definitivo es Chat 10.
  // Chat 3 añade: cámara lateral para el pasillo largo, dibujo de los objetos
  // nuevos del recorrido, etiquetas de acción aprobadas y objetivos por etapas.
  // Chat 4 añade el guardia y los escondites (render_guardia.js).
  var LPD = global.LPD = global.LPD || {};

  var SUELO = 470; // línea de suelo (y del suelo)
  var W = 960;
  var H = 540;

  // Colores provisionales por sala (referencia del concepto, sin detalle definitivo).
  var ESTILOS = {
    exterior:  { cielo: '#0b1026', suelo: '#2a2d33', pared: '#3a3632' },
    vestibulo: { pared: '#b8ab8f', suelo: '#9a8f78', techo: '#8d8271' },
    pasillo:   { pared: '#b0a488', suelo: '#95896f', techo: '#84795f' },
    cine:      { pared: '#5a1f24', suelo: '#3f161a', techo: '#4a181d' },
    banys:     { pared: '#cfd4d4', suelo: '#b4baba', techo: '#9aa0a0' },
    infancia:  { pared: '#7a8a6a', suelo: '#6b7a5c', techo: '#5f6d52' },
    nasa:      { pared: '#2a3550', suelo: '#1e2740', techo: '#161d31' },
    solar:     { pared: '#b3a25e', suelo: '#8f8552', techo: '#7d7445' },
    satelits:  { pared: '#7d8894', suelo: '#5f6a75', techo: '#4d565f' },
    arxiu:     { pared: '#8a8a86', suelo: '#75756f', techo: '#66665f' },
    despacho:  { pared: '#b0a488', suelo: '#7a5a3c', techo: '#8d8271' },
    sala_tecnica: { pared: '#6f7376', suelo: '#54585a', techo: '#43474a' },
    sala_secreta: { pared: '#b8a488', suelo: '#8a705a', techo: '#7d6a55' }
  };

  // Cámara lateral: sigue a la protagonista y se limita a la sala.
  function camaraDe(estado, sala) {
    var max = Math.max(0, sala.ancho - W);
    var cam = estado.x - W / 2;
    if (cam < 0) cam = 0;
    if (cam > max) cam = max;
    return cam;
  }

  // Caches for procedural pixel art backgrounds
  var bgCaches = {};
  var PIXEL_SIZE = 4;

  function noise(x, y) {
    return (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
  }

  // Fachada del exterior (concepto §1), en píxeles de la textura: pared pintada y
  // descuidada con el ladrillo a la vista en algunas zonas, y ventanas con luz tenue.
  var FACHADA_X = 152;
  var FACHADA_Y = 18;

  function dibujarFachada(ctx, ancho, suelo, pared) {
    function r(color, x, y, w, h) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
    for (var e = 0; e < 46; e++) {   // estrellas fijas
      r('rgba(232, 230, 216, ' + (0.25 + (e * 37 % 50) / 100) + ')', e * 41 % FACHADA_X, 3 + e * 29 % 74, 1, 1);
    }
    r(pared, FACHADA_X, FACHADA_Y, ancho - FACHADA_X, suelo - FACHADA_Y);
    // Ladrillo donde ha saltado la pintura: [x, y, ancho, alto]
    [[154, 24, 13, 9], [160, 33, 9, 6], [196, 20, 22, 7], [226, 48, 14, 16], [220, 60, 9, 9],
      [154, 66, 10, 12], [158, 96, 17, 14], [153, 104, 10, 13], [176, 74, 12, 6], [222, 98, 17, 19]].forEach(function (z) {
      r('#5a3a2e', z[0], z[1], z[2], z[3]);
      for (var y = z[1]; y < z[1] + z[3]; y++) {
        for (var x = z[0]; x < z[0] + z[2]; x++) {
          if (y % 4 === 0 || (y % 4 !== 0 && (x + (Math.floor(y / 4) % 2) * 4) % 8 === 0)) r('#33231d', x, y, 1, 1);
        }
      }
    });
    r('#2c2824', FACHADA_X - 2, FACHADA_Y - 3, ancho - FACHADA_X + 2, 4);   // cornisa
    r('#5a544c', FACHADA_X - 2, FACHADA_Y - 3, ancho - FACHADA_X + 2, 1);
    r('#2a2622', FACHADA_X, suelo - 4, ancho - FACHADA_X, 4);               // zócalo
    [[166, 38, true], [208, 38, false], [166, 80, false]].forEach(function (v) {   // ventanas
      r('#211d1a', v[0] - 2, v[1] - 2, 18, 24);
      r(v[2] ? '#8a7340' : '#141824', v[0], v[1], 14, 20);
      r(v[2] ? '#a88d50' : '#1d2434', v[0], v[1], 14, 7);
      r('#211d1a', v[0] + 6, v[1], 2, 20);
      r('#211d1a', v[0], v[1] + 9, 14, 1);
      r('#59524a', v[0] - 3, v[1] + 22, 20, 2);
    });
  }

  function generarTexturaFondo(sala) {
    var W_PX = Math.ceil(sala.ancho / PIXEL_SIZE);
    var H_PX = Math.ceil(H / PIXEL_SIZE);
    var S_PX = Math.floor(SUELO / PIXEL_SIZE);

    var canvas = document.createElement('canvas');
    canvas.width = W_PX;
    canvas.height = H_PX;
    var ctx = canvas.getContext('2d', {alpha: false});
    var est = ESTILOS[sala.id] || ESTILOS.vestibulo;

    // Cielo o Pared principal
    ctx.fillStyle = sala.id === 'exterior' ? est.cielo : est.pared;
    ctx.fillRect(0, 0, W_PX, S_PX);
    
    if (sala.id === 'exterior') dibujarFachada(ctx, W_PX, S_PX, est.pared);

    // Profundidad: paredes laterales
    if (sala.id !== 'exterior') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(10, 10); ctx.lineTo(10, S_PX); ctx.lineTo(0, S_PX);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(W_PX, 0); ctx.lineTo(W_PX-10, 10); ctx.lineTo(W_PX-10, S_PX); ctx.lineTo(W_PX, S_PX);
      ctx.fill();
    }

    // Suelo principal
    ctx.fillStyle = est.suelo;
    ctx.fillRect(0, S_PX, W_PX, H_PX - S_PX);

    // Detalles base de fondo en pixel art
    var imgData = ctx.getImageData(0, 0, W_PX, H_PX);
    var data = imgData.data;

    for (var i = 0; i < data.length; i += 4) {
      var x = (i / 4) % W_PX;
      var y = Math.floor((i / 4) / W_PX);
      if (sala.id === 'exterior' && y < S_PX && (x < FACHADA_X || y < FACHADA_Y)) continue;   // el cielo, limpio
      var n = noise(x, y);

      // Desgaste en paredes interiores
      if (sala.id !== 'exterior' && y < S_PX) {
        if (noise(x * 0.1, y * 0.1) > 0.65) {
          data[i] -= 25; data[i+1] -= 25; data[i+2] -= 25;
        }
        if (y > S_PX - 5) { // humedad en zócalo
          data[i] -= 20; data[i+1] -= 20; data[i+2] -= 20;
        }
      }

      // Grano general suave
      var grain = (n - 0.5) * 12;
      data[i] += grain; data[i+1] += grain; data[i+2] += grain;

      // Suelo de baldosas y parquet
      if (y >= S_PX && sala.id !== 'exterior' && sala.id !== 'infancia' && sala.id !== 'solar') {
        var tW = sala.id === 'banys' ? 4 : 8;
        if (y % tW === 0 || (x + (y - S_PX)) % tW === 0) {
          data[i] -= 15; data[i+1] -= 15; data[i+2] -= 15;
        }
      } else if (y >= S_PX && sala.id === 'infancia') {
        // Moqueta
        data[i] -= grain*2; data[i+1] -= grain*2; data[i+2] -= grain*2;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    // Decoración pre-renderizada (dibujada en baja resolución)
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    if (sala.id === 'exterior') {
      // Puerta
      ctx.fillStyle = '#2e2a26';
      ctx.fillRect(800/PIXEL_SIZE, (SUELO-128)/PIXEL_SIZE, 60/PIXEL_SIZE, 128/PIXEL_SIZE);
      ctx.fillStyle = 'rgba(160, 170, 150, 0.4)'; // cristal
      ctx.fillRect(808/PIXEL_SIZE, (SUELO-118)/PIXEL_SIZE, 44/PIXEL_SIZE, 46/PIXEL_SIZE);
      ctx.fillStyle = '#222';
      // agrietado
      ctx.fillRect(810/PIXEL_SIZE, (SUELO-110)/PIXEL_SIZE, 5, 1);
      ctx.fillRect(815/PIXEL_SIZE, (SUELO-109)/PIXEL_SIZE, 3, 1);
    } else if (sala.id === 'vestibulo') {
      ctx.fillStyle = '#4a301f';
      ctx.fillRect(480/PIXEL_SIZE, (SUELO-60)/PIXEL_SIZE, 220/PIXEL_SIZE, 60/PIXEL_SIZE);
      ctx.fillStyle = '#3a404c';
      ctx.fillRect(120/PIXEL_SIZE, (SUELO-34)/PIXEL_SIZE, 44/PIXEL_SIZE, 34/PIXEL_SIZE);
      ctx.fillRect(180/PIXEL_SIZE, (SUELO-34)/PIXEL_SIZE, 44/PIXEL_SIZE, 34/PIXEL_SIZE);
    } else if (sala.id === 'pasillo') {
      ctx.fillStyle = '#4a3c26'; // banco
      ctx.fillRect(444/PIXEL_SIZE, (SUELO-30)/PIXEL_SIZE, 52/PIXEL_SIZE, 30/PIXEL_SIZE);
      ctx.fillStyle = '#3a2d1d'; // armario
      ctx.fillRect(1294/PIXEL_SIZE, (SUELO-96)/PIXEL_SIZE, 52/PIXEL_SIZE, 96/PIXEL_SIZE);
      // zócalo específico pasillo
      ctx.fillStyle = '#4a443f';
      ctx.fillRect(0, S_PX - 3, W_PX, 3);
    } else if (sala.id === 'banys') {
      // Cabinas (ya no se abren, solo dibujadas de fondo)
      ctx.fillStyle = '#8a9090';
      ctx.fillRect(560/PIXEL_SIZE, (SUELO-130)/PIXEL_SIZE, 110/PIXEL_SIZE, 130/PIXEL_SIZE);
      ctx.fillRect(690/PIXEL_SIZE, (SUELO-130)/PIXEL_SIZE, 110/PIXEL_SIZE, 130/PIXEL_SIZE);
      ctx.fillStyle = '#555'; // lineas de puertas
      ctx.fillRect(615/PIXEL_SIZE, (SUELO-130)/PIXEL_SIZE, 1, 130/PIXEL_SIZE);
      ctx.fillRect(745/PIXEL_SIZE, (SUELO-130)/PIXEL_SIZE, 1, 130/PIXEL_SIZE);
      ctx.fillStyle = '#e8ecec'; // lavabo
      ctx.fillRect(200/PIXEL_SIZE, (SUELO-50)/PIXEL_SIZE, 70/PIXEL_SIZE, 50/PIXEL_SIZE);
      // espejo roto
      ctx.fillStyle = 'rgba(200, 220, 230, 0.4)';
      ctx.fillRect(210/PIXEL_SIZE, (SUELO-110)/PIXEL_SIZE, 50/PIXEL_SIZE, 40/PIXEL_SIZE);
    } else if (sala.id === 'nasa') {
      ctx.fillStyle = 'rgba(140, 170, 230, 0.2)';
      ctx.fillRect(460/PIXEL_SIZE, (SUELO-90)/PIXEL_SIZE, 150/PIXEL_SIZE, 90/PIXEL_SIZE); // vitrina
      ctx.fillStyle = '#4a3c26'; // soporte
      ctx.fillRect(600/PIXEL_SIZE, (SUELO-60)/PIXEL_SIZE, 40/PIXEL_SIZE, 60/PIXEL_SIZE);
    } else if (sala.id === 'solar') {
      ctx.fillStyle = '#4a301f'; // mesa
      ctx.fillRect(250/PIXEL_SIZE, (SUELO-52)/PIXEL_SIZE, 130/PIXEL_SIZE, 52/PIXEL_SIZE);
    } else if (sala.id === 'cine') {
      ctx.fillStyle = '#5a1f24';
      ctx.fillRect(240/PIXEL_SIZE, (SUELO-44)/PIXEL_SIZE, 120/PIXEL_SIZE, 44/PIXEL_SIZE);
      ctx.fillRect(400/PIXEL_SIZE, (SUELO-44)/PIXEL_SIZE, 120/PIXEL_SIZE, 44/PIXEL_SIZE);
      ctx.fillRect(560/PIXEL_SIZE, (SUELO-44)/PIXEL_SIZE, 120/PIXEL_SIZE, 44/PIXEL_SIZE);
      ctx.fillStyle = '#a8a498'; // pantalla
      ctx.fillRect(330/PIXEL_SIZE, 110/PIXEL_SIZE, 300/PIXEL_SIZE, 130/PIXEL_SIZE);
    } else if (sala.id === 'arxiu') {
      ctx.fillStyle = '#5f5f5a'; // estanterias
      ctx.fillRect(240/PIXEL_SIZE, (SUELO-140)/PIXEL_SIZE, 110/PIXEL_SIZE, 140/PIXEL_SIZE);
      ctx.fillRect(420/PIXEL_SIZE, (SUELO-140)/PIXEL_SIZE, 110/PIXEL_SIZE, 140/PIXEL_SIZE);
      ctx.fillStyle = '#4a301f'; // mesa
      ctx.fillRect(640/PIXEL_SIZE, (SUELO-56)/PIXEL_SIZE, 170/PIXEL_SIZE, 56/PIXEL_SIZE);
    } else if (sala.id === 'despacho') {
      ctx.fillStyle = '#3a2a1a'; // abrigo
      ctx.fillRect(220/PIXEL_SIZE, (SUELO-110)/PIXEL_SIZE, 60/PIXEL_SIZE, 110/PIXEL_SIZE);
      ctx.fillStyle = '#4a301f'; // escritorio
      ctx.fillRect(420/PIXEL_SIZE, (SUELO-56)/PIXEL_SIZE, 160/PIXEL_SIZE, 56/PIXEL_SIZE);
    } else if (sala.id === 'sala_tecnica') {
      ctx.fillStyle = '#34383a'; // equipos
      ctx.fillRect(120/PIXEL_SIZE, (SUELO-80)/PIXEL_SIZE, 90/PIXEL_SIZE, 80/PIXEL_SIZE);
      ctx.fillStyle = '#4a3c26'; // mesa escondite
      ctx.fillRect(660/PIXEL_SIZE, (SUELO-60)/PIXEL_SIZE, 90/PIXEL_SIZE, 60/PIXEL_SIZE);
    } else if (sala.id === 'sala_secreta') {
      ctx.fillStyle = '#4a3c26'; // tablón y mesita
      ctx.fillRect(200/PIXEL_SIZE, 250/PIXEL_SIZE, 100/PIXEL_SIZE, 100/PIXEL_SIZE);
      ctx.fillRect(720/PIXEL_SIZE, (SUELO-40)/PIXEL_SIZE, 100/PIXEL_SIZE, 40/PIXEL_SIZE);
      // El sofá
      ctx.fillStyle = '#3f2212';
      ctx.fillRect(480/PIXEL_SIZE, (SUELO-84)/PIXEL_SIZE, 172/PIXEL_SIZE, 44/PIXEL_SIZE);
      ctx.fillStyle = '#4b2a18';
      ctx.fillRect(480/PIXEL_SIZE, (SUELO-42)/PIXEL_SIZE, 172/PIXEL_SIZE, 34/PIXEL_SIZE);
      ctx.fillStyle = '#34190b';
      ctx.fillRect(470/PIXEL_SIZE, (SUELO-62)/PIXEL_SIZE, 14/PIXEL_SIZE, 56/PIXEL_SIZE);
      ctx.fillRect(648/PIXEL_SIZE, (SUELO-62)/PIXEL_SIZE, 14/PIXEL_SIZE, 56/PIXEL_SIZE);
    } else if (sala.id === 'infancia') {
      ctx.fillStyle = '#3a2d1d'; // armario
      ctx.fillRect(134/PIXEL_SIZE, (SUELO-110)/PIXEL_SIZE, 52/PIXEL_SIZE, 110/PIXEL_SIZE);
      ctx.fillStyle = '#4a3c26'; // estanteria
      ctx.fillRect(664/PIXEL_SIZE, (SUELO-120)/PIXEL_SIZE, 122/PIXEL_SIZE, 120/PIXEL_SIZE);
      ctx.fillStyle = '#4a301f'; // mesa
      ctx.fillRect(380/PIXEL_SIZE, (SUELO-52)/PIXEL_SIZE, 220/PIXEL_SIZE, 52/PIXEL_SIZE);
    }

    return canvas;
  }

  function dibujarFondo(ctx, sala) {
    if (!bgCaches[sala.id] && typeof document !== 'undefined' && document.createElement) {
      bgCaches[sala.id] = generarTexturaFondo(sala);
    }
    
    if (bgCaches[sala.id]) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bgCaches[sala.id], 0, 0, sala.ancho, H);
    } else {
      // Fallback nodejs
      ctx.fillStyle = (ESTILOS[sala.id] || ESTILOS.vestibulo).pared;
      ctx.fillRect(0, 0, sala.ancho, H);
    }

    // Dibujar elementos específicos no texturizados en alta/baja res
    if (sala.id === 'exterior') {
      // Luna pixelada
      ctx.fillStyle = '#e8e6d8';
      ctx.fillRect(124, 74, 32, 32);
      ctx.fillRect(128, 70, 24, 40);
      ctx.fillRect(120, 78, 40, 24);

      // Farola
      ctx.fillStyle = '#1a1c22';
      ctx.fillRect(760, 180, 8, SUELO - 180);
      ctx.fillStyle = '#f2d98c';
      ctx.fillRect(756, 172, 16, 16);
      
      // Halo farola
      ctx.fillStyle = 'rgba(242, 217, 140, 0.15)';
      ctx.beginPath(); ctx.arc(764, 180, 80, 0, Math.PI * 2); ctx.fill();

      // Vegetación pixel art
      ctx.fillStyle = '#2f4a2c';
      ctx.fillRect(540, SUELO - 24, 40, 24);
      ctx.fillRect(550, SUELO - 32, 20, 8);
      ctx.fillRect(590, SUELO - 16, 24, 16);
    } else if (sala.id !== 'exterior') {
      var est = ESTILOS[sala.id] || ESTILOS.vestibulo;
      // Techo tenue
      ctx.fillStyle = est.techo;
      ctx.fillRect(0, 0, sala.ancho, 26);
      // Zócalo
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(0, SUELO - 8, sala.ancho, 8);
    }
  }

  // ---- Rótulos de las puertas (concepto §3: «se distinguen con carteles y detalles propios») ----
  // El nombre es el mismo que usa el mapa (`textos.nomsSales`). Ni la puerta de la sala
  // secreta ni la de la calle llevan rótulo: la primera no debe dar pistas y la fachada
  // no tiene ningún cartel visible.
  var ROTULOS = {
    exterior: { color: '#2f6b4a', icono: ['....#....', '...##....', '..#######', '.########', '..#######', '...##....', '....#....'] },
    vestibulo: { color: '#7a5f38', icono: ['....#....', '...###...', '..#####..', '.#######.', '#########', '.##...##.', '.##...##.', '.##...##.'] },
    pasillo: { color: '#6d6248', icono: ['..#...#..', '.##...##.', '#########', '#########', '.##...##.', '..#...#..'] },
    cine: { color: '#7d262e', icono: ['##.##.##.', '#########', '#..#....#', '#..##...#', '#..###..#', '#..##...#', '#..#....#', '#########', '##.##.##.'] },
    banys: { color: '#3d7a86', icono: ['....#....', '...###...', '...###...', '..#####..', '.#######.', '.#######.', '.##.####.', '..#####..'] },
    infancia: { color: '#4f7040', icono: ['###...###', '#..#.#..#', '#...#...#', '#...#...#', '#...#...#', '###.#.###', '...###...'] },
    nasa: { color: '#2c4377', icono: ['....#....', '...###...', '...#.#...', '...###...', '..#####..', '.#######.', '.#.###.#.', '....#....'] },
    solar: { color: '#9a7414', icono: ['#...#...#', '.#.....#.', '...###...', '..#####..', '#.#####.#', '..#####..', '...###...', '.#.....#.', '#...#...#'] },
    satelits: { color: '#4a6478', icono: ['....#....', '###.#.###', '#.#####.#', '###.#.###', '#.#####.#', '###.#.###', '....#....', '...###...'] },
    arxiu: { color: '#5c5c55', icono: ['####.....', '#########', '#.......#', '#.......#', '#.......#', '#########'] },
    despacho: { color: '#74502f', icono: ['...###...', '..#...#..', '..#...#..', '#########', '#########', '####.####', '#########', '#########'] },
    sala_tecnica: { color: '#4b5356', icono: ['.##...##.', '##.....##', '##.....##', '.#######.', '...###...', '...###...', '...###...', '...###...'] }
  };

  // Lo que pone el rótulo de una puerta, o null si no lleva.
  function rotuloDe(idSala, puerta) {
    if (idSala === 'exterior' || !ROTULOS[puerta.destino]) return null;
    return puerta.destino === 'exterior' ? LPD.textos.mapaSortida : LPD.textos.nomsSales[puerta.destino];
  }

  // Placa sobre el marco: icono y nombre, en una o dos líneas.
  function dibujarRotulo(ctx, sala, puerta) {
    var texto = rotuloDe(sala.id, puerta);
    if (!texto) return;
    var r = ROTULOS[puerta.destino];
    var lineas = texto.length > 10 && texto.indexOf(' ') > 0 ? partirEnDos(texto) : [texto];
    ctx.font = 'bold 14px monospace';
    var tw = 0;
    lineas.forEach(function (l) { tw = Math.max(tw, ctx.measureText(l).width); });
    var w = Math.ceil(tw) + 42;
    var h = 38;
    var x = Math.round(Math.max(4, Math.min(sala.ancho - w - 4, puerta.x - w / 2)));
    var y = SUELO - 187;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x + 3, y + 3, w, h);
    ctx.fillStyle = '#241c14';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = r.color;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';   // esquinas gastadas
    ctx.fillRect(x, y + h - 4, 8, 4);
    ctx.fillRect(x + w - 6, y, 6, 4);
    ctx.fillStyle = '#f4ecd2';
    var iy = Math.round(y + h / 2 - r.icono.length);
    r.icono.forEach(function (fila, j) {
      for (var i = 0; i < fila.length; i++) if (fila[i] === '#') ctx.fillRect(x + 9 + i * 2, iy + j * 2, 2, 2);
    });
    lineas.forEach(function (l, i) {
      ctx.fillText(l, x + 34, y + h / 2 + 5 - (lineas.length - 1) * 8 + i * 16);
    });
  }

  // Corta por el espacio que deja las dos líneas más parecidas.
  function partirEnDos(texto) {
    var mejor = null;
    for (var i = texto.indexOf(' '); i > 0; i = texto.indexOf(' ', i + 1)) {
      if (mejor === null || Math.abs(texto.length / 2 - i) < Math.abs(texto.length / 2 - mejor)) mejor = i;
    }
    return [texto.slice(0, mejor), texto.slice(mejor + 1)];
  }

  function dibujarPuerta(ctx, x, activa, bloqueada) {
    // Puerta provisional: rectángulo con marco. x = centro.
    var w = 70, h = 120;
    var px = x - w / 2;
    var py = SUELO - h;
    ctx.fillStyle = '#3d3128';
    ctx.fillRect(px - 4, py - 4, w + 8, h + 4);
    ctx.fillStyle = activa ? '#5a4636' : '#4a3a2c';
    ctx.fillRect(px, py, w, h);
    // Chapa/manilla
    ctx.fillStyle = '#d9c27a';
    ctx.fillRect(px + w - 16, py + h / 2 - 3, 8, 6);
    if (activa) {
      // Resalte sutil de la puerta seleccionable
      ctx.strokeStyle = 'rgba(240, 220, 150, 0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px - 6, py - 6, w + 12, h + 6);
      ctx.lineWidth = 1;
    }
    if (bloqueada) {
      // Candado provisional
      ctx.strokeStyle = '#d9c27a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, py - 16, 7, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#d9c27a';
      ctx.fillRect(x - 10, py - 16, 20, 16);
      ctx.fillStyle = '#3d3128';
      ctx.fillRect(x - 2, py - 10, 4, 6);
      ctx.lineWidth = 1;
    }
  }

  function dibujarObjeto(ctx, obj, cercano, recogido, estado) {
    if (recogido) return;
    var x = obj.x;
    var y = obj.y != null ? obj.y : SUELO - 40;
    var resalte = cercano;
    var id = obj.id;
    var inactivo = !!(estado && LPD.puestos && obj.efecto && LPD.puestos.completado(estado, obj.efecto));

    if (id === 'walkman') {
      ctx.fillStyle = resalte ? '#5b6472' : '#4a5160';
      ctx.fillRect(x - 16, y - 10, 32, 20);
      ctx.fillStyle = '#c9cdd4';
      ctx.fillRect(x - 10, y - 5, 12, 10);
    } else if (id.indexOf('pieza') === 0) {
      // Pieza de fotografía. La del cine aparece resaltada al volver las luces (§7).
      if (id === 'pieza_cine') {
        ctx.fillStyle = 'rgba(242, 214, 120, 0.22)';
        ctx.beginPath(); ctx.arc(x, y, 34, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, 23, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f4e2a0';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 16, y - 13, 32, 26);
        ctx.lineWidth = 1;
      }
      ctx.fillStyle = resalte ? '#f4efd9' : '#e7e1c8';
      ctx.fillRect(x - 12, y - 9, 24, 18);
      ctx.strokeStyle = '#8a8468';
      ctx.strokeRect(x - 12, y - 9, 24, 18);
    } else if (id.indexOf('cartel') === 0 || id.indexOf('panel') === 0) {
      // Cartel/panel en la pared
      var cw = 96, ch = 64;
      ctx.fillStyle = resalte ? '#efe8d2' : '#ddd5bd';
      ctx.fillRect(x - cw / 2, y - ch / 2, cw, ch);
      ctx.strokeStyle = '#6a6250';
      ctx.strokeRect(x - cw / 2, y - ch / 2, cw, ch);
      ctx.fillStyle = '#6a6250';
      for (var i = 0; i < 3; i++) {
        ctx.fillRect(x - cw / 2 + 10, y - ch / 2 + 14 + i * 14, cw - 20, 5);
      }
    } else if (id.indexOf('doc_') === 0) {
      // Documento provisional
      ctx.fillStyle = resalte ? '#f2ecd8' : '#ddd5bd';
      ctx.fillRect(x - 16, y - 12, 32, 24);
      ctx.strokeStyle = '#6a6250';
      ctx.strokeRect(x - 16, y - 12, 32, 24);
      ctx.fillStyle = '#6a6250';
      ctx.fillRect(x - 11, y - 6, 22, 3);
      ctx.fillRect(x - 11, y, 22, 3);
      ctx.fillRect(x - 11, y + 6, 14, 3);
    } else if (id.indexOf('cass_') === 0) {
      // Cassette provisional
      ctx.fillStyle = resalte ? '#5b6472' : '#454c5a';
      ctx.fillRect(x - 18, y - 11, 36, 22);
      ctx.fillStyle = '#c9cdd4';
      ctx.fillRect(x - 12, y - 6, 24, 12);
      ctx.fillStyle = '#454c5a';
      ctx.beginPath(); ctx.arc(x - 6, y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 6, y, 3, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'clau_cinema') {
      // Clau del cinema
      ctx.strokeStyle = resalte ? '#f4e2a0' : '#d9c27a';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x - 6, y, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 9, y); ctx.lineTo(x + 9, y + 5); ctx.stroke();
      ctx.lineWidth = 1;
    } else if (id === 'col_xapa') {
      ctx.fillStyle = resalte ? '#e8d9a0' : '#c9b98a';
      ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6a6250'; ctx.stroke();
      ctx.fillStyle = '#8a4a3a';
      ctx.fillRect(x - 3, y - 7, 6, 12);
    } else if (id === 'col_dibuix') {
      ctx.fillStyle = resalte ? '#f2ecd8' : '#e0d8c0';
      ctx.fillRect(x - 13, y - 11, 26, 22);
      ctx.strokeStyle = '#6a6250'; ctx.strokeRect(x - 13, y - 11, 26, 22);
      ctx.fillStyle = '#7a4f6b';
      ctx.beginPath(); ctx.arc(x, y - 2, 4, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'col_maqueta') {
      ctx.fillStyle = resalte ? '#e8e8ee' : '#c9c9d4';
      ctx.fillRect(x - 14, y - 5, 28, 10);
      ctx.beginPath();
      ctx.moveTo(x - 14, y); ctx.lineTo(x - 20, y - 6); ctx.lineTo(x - 20, y + 6);
      ctx.closePath(); ctx.fill();
    } else if (id === 'col_satelit') {
      ctx.fillStyle = resalte ? '#d8dce4' : '#b4bac4';
      ctx.fillRect(x - 6, y - 6, 12, 12);
      ctx.fillStyle = '#5a7ab0';
      ctx.fillRect(x - 20, y - 3, 12, 6);
      ctx.fillRect(x + 8, y - 3, 12, 6);
    } else if (id === 'col_clauer') {
      ctx.fillStyle = resalte ? '#f4e2a0' : '#d9c27a';
      ctx.beginPath();
      for (var k = 0; k < 5; k++) {
        var ang = -Math.PI / 2 + k * (Math.PI * 2 / 5);
        var ang2 = ang + Math.PI / 5;
        ctx.lineTo(x + Math.cos(ang) * 11, y + Math.sin(ang) * 11);
        ctx.lineTo(x + Math.cos(ang2) * 5, y + Math.sin(ang2) * 5);
      }
      ctx.closePath(); ctx.fill();
    } else if (id.indexOf('escondite_') === 0) {
      // Escondite: marco punteado para identificarlo (interacción en Chat 4)
      ctx.strokeStyle = resalte ? 'rgba(240,220,150,0.9)' : 'rgba(240,220,150,0.35)';
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(x - 26, y - 30, 52, 30);
      ctx.setLineDash([]);
    } else if (id === 'butaca_cine') {
      // Butaca del cine (Chat 8): se sienta con E para ver el vídeo
      ctx.fillStyle = resalte ? '#a03a41' : '#8a2f35';
      ctx.fillRect(x - 40, y - 18, 80, 26);
      ctx.fillRect(x - 40, y - 34, 12, 34);
      ctx.fillRect(x + 28, y - 34, 12, 34);
    } else if (id.indexOf('puesto_') === 0) {
      // Puesto interactivo provisional (apagado cuando ya está completado)
      ctx.fillStyle = '#6b5a3f';
      ctx.fillRect(x - 26, y - 20, 52, 40);
      ctx.fillStyle = inactivo ? '#7a7465' : (resalte ? '#f2e0a0' : '#cfd8b0');
      ctx.fillRect(x - 18, y - 34, 36, 20);
      ctx.strokeStyle = '#4a3a2c';
      ctx.strokeRect(x - 18, y - 34, 36, 20);
    } else if (id === 'marco_infancia') {
      ctx.fillStyle = '#8a8468';
      ctx.fillRect(x - 16, y - 20, 32, 40);
      ctx.fillStyle = '#e7e1c8';
      ctx.fillRect(x - 11, y - 15, 22, 30);
    } else if (id === 'cuadro_despatx') {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(x - 28, y - 22, 56, 44);
      ctx.fillStyle = '#9ab0c9';
      ctx.fillRect(x - 22, y - 16, 44, 32);
    } else if (id === 'papelera') {
      ctx.fillStyle = '#5f6666';
      ctx.fillRect(x - 14, y - 20, 28, 34);
      ctx.fillStyle = '#4a5050';
      ctx.fillRect(x - 16, y - 24, 32, 6);
    } else if (id === 'cajo_arxiu') {
      ctx.fillStyle = '#54452f';
      ctx.fillRect(x - 22, y - 12, 44, 22);
      ctx.fillStyle = '#d9c27a';
      ctx.fillRect(x - 3, y - 2, 6, 4);
    } else if (id === 'caja_herramientas') {
      ctx.fillStyle = '#a04a3a';
      ctx.fillRect(x - 20, y - 14, 40, 24);
      ctx.fillStyle = '#7a352a';
      ctx.fillRect(x - 20, y - 20, 40, 6);
      ctx.strokeStyle = '#d9c27a';
      ctx.strokeRect(x - 20, y - 14, 40, 24);
    } else if (id === 'secreto_patito') {
      ctx.fillStyle = resalte ? '#f7dc6a' : '#f2d14a';
      ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d98a2a';
      ctx.fillRect(x + 6, y - 3, 8, 5);
    } else if (id === 'secreto_hornet') {
      // Hornet en su repisa; se mueve un momento al examinarla
      var toca = estado && estado.marcadorSo && estado.marcadorSo.id === 'hornet' ? estado.marcadorSo : null;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(x - 25, y + 21, 52, 4);
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(x - 26, y + 16, 52, 5);
      ctx.fillStyle = '#8a6540';
      ctx.fillRect(x - 26, y + 16, 52, 1.5);
      if (LPD.dibujos) LPD.dibujos.hornet(ctx, x, y - 10.6, 1.4, toca ? Math.sin((toca.total - toca.t) / 55) * 0.09 * toca.t / toca.total : 0);
    } else if (id === 'tablon') {
      ctx.fillStyle = '#6b5a3f';
      ctx.fillRect(x - 40, y - 30, 80, 60);
      ctx.fillStyle = '#e0d8c0';
      ctx.fillRect(x - 32, y - 22, 24, 18);
      ctx.fillRect(x + 8, y - 22, 24, 18);
      ctx.fillRect(x - 32, y + 2, 52, 18);
    } else if (id === 'gato') {
      gatoDormido(ctx, x, y + 2, resalte, estado && estado.gatoAnim);
    } else if (id === 'sofa') {
      // El cojín donde se sienta; el resto del sofá es decoración de la sala
      ctx.fillStyle = resalte ? '#8f6b52' : '#7a5a44';
      ctx.fillRect(x - 36, y + 20, 70, 14);
    } else {
      // Objeto genérico provisional
      ctx.fillStyle = resalte ? '#c9b98a' : '#a89a72';
      ctx.fillRect(x - 14, y - 12, 28, 24);
    }

    if (resalte) {
      ctx.strokeStyle = 'rgba(240, 220, 150, 0.9)';
      ctx.lineWidth = 2;
      if (id === 'secreto_hornet') ctx.strokeRect(x - 29, y - 45, 58, 70);
      else ctx.strokeRect(x - 20, y - 16, 40, 32);
      ctx.lineWidth = 1;
    }
  }

  // ---- Gato (Chat 9), provisional ----
  // Dormido en lo alto del respaldo (así la jugadora no lo tapa); al acariciarlo se mueve un poco sin despertarse.
  function gatoDormido(ctx, x, y, resalte, anim) {
    var s = anim ? Math.sin(anim.t / LPD.secretos.DUR_CARICIA * Math.PI * 2) * 1.5 : 0;
    ctx.fillStyle = resalte ? '#c9a06a' : '#a8825a';
    ctx.beginPath(); ctx.ellipse(x, y + 4 - s * 0.5, 16, 9 + s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 10, y - 4 + s, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + 5, y - 12 + s, 4, 6);
    ctx.fillRect(x + 11, y - 12 + s, 4, 6);
    ctx.fillStyle = '#3a2a1a';                   // ojos cerrados
    ctx.fillRect(x + 6, y - 4 + s, 3, 1);
    ctx.fillRect(x + 12, y - 4 + s, 3, 1);
  }

  // A la tercera caricia: se despierta (0–350 ms), zarpazo (350–800) y se va
  // corriendo hacia la puerta, desvaneciéndose al llegar.
  function gatoMarchandose(ctx, estado, salas) {
    var a = estado.gatoAnim;
    if (!a || a.fase !== 'fugida' || estado.sala !== 'sala_secreta') return;
    var o = salas.sala_secreta.objetos.filter(function (b) { return b.id === 'gato'; })[0];
    var corre = Math.max(0, (a.t - 800) / (LPD.secretos.DUR_FUGIDA - 800));
    var x = o.x - corre * (o.x - 70);
    var y = corre ? SUELO - 16 : o.y - 4;
    var d = corre ? -1 : (estado.x >= o.x ? 1 : -1);
    var pata = corre ? Math.sin(a.t / 45) * 5 : 0;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - corre) * 5);
    ctx.fillStyle = '#a8825a';
    ctx.fillRect(x - 15, y - 6, 30, 12);                       // cuerpo de pie
    ctx.fillRect(x - 13 + pata, y + 5, 4, 11);
    ctx.fillRect(x + 9 - pata, y + 5, 4, 11);
    ctx.fillRect(x - d * 20 - 2, y - 18, 4, 16);               // cola levantada
    ctx.beginPath(); ctx.arc(x + d * 15, y - 10, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + d * 15 - 7, y - 21, 4, 7);
    ctx.fillRect(x + d * 15 + 3, y - 21, 4, 7);
    ctx.fillStyle = '#f2e25a';                                 // ojos abiertos
    ctx.fillRect(x + d * 15 - 4, y - 12, 3, 3);
    ctx.fillRect(x + d * 15 + 2, y - 12, 3, 3);
    ctx.restore();
    if (a.t > 350 && a.t < 800) {                              // zarpazo: tres marcas
      ctx.strokeStyle = 'rgba(255, 245, 220, 0.95)';
      ctx.lineWidth = 3;
      for (var i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(estado.x - 14 + i * 11, SUELO - 46);
        ctx.lineTo(estado.x - 20 + i * 11, SUELO - 18);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    }
  }

  function dibujarJugador(ctx, estado, tiempo) {
    var x = estado.x;
    var alto = 52;
    var ancho = 26;
    var asseguda = !!estado.asseguda;
    var py = SUELO - alto - (asseguda ? 17 : 0);   // sentada en el sofá (Chat 9)
    var pierna = estado.moviendo ? Math.sin(tiempo / 90) * 6 : 0;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 6;
    
    // Contorno para contraste
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    
    // Piernas (placeholders; no es el sprite definitivo)
    ctx.fillStyle = '#2f3b52';
    if (asseguda) {   // muslos hacia delante y pies en el suelo
      [-11, 1].forEach(function (d) {
        ctx.fillRect(x + d + 1.5, py + 44, 7, 22);
        ctx.strokeRect(x + d + 1.5, py + 44, 7, 22);
        ctx.fillRect(x + d, py + 35, 10, 11);
        ctx.strokeRect(x + d, py + 35, 10, 11);
      });
    } else {
      ctx.fillRect(x - 8 + pierna, py + 34, 7, 18);
      ctx.strokeRect(x - 8 + pierna, py + 34, 7, 18);
      ctx.fillRect(x + 1 - pierna, py + 34, 7, 18);
      ctx.strokeRect(x + 1 - pierna, py + 34, 7, 18);
    }
    
    // Cuerpo
    ctx.fillStyle = '#7a4f6b';
    ctx.fillRect(x - 11, py + 12, 22, 24);
    ctx.strokeRect(x - 11, py + 12, 22, 24);
    
    // Cabeza
    ctx.fillStyle = '#d9a57c';
    ctx.fillRect(x - 8, py, 16, 14);
    ctx.strokeRect(x - 8, py, 16, 14);
    
    // Pelo
    ctx.fillStyle = '#2b2118';
    ctx.fillRect(x - 9, py - 3, 18, 6);
    
    ctx.restore();
    
    // Dirección (ojos simples)
    ctx.fillStyle = '#20180f';
    ctx.fillRect(x + (estado.dir > 0 ? 3 : -5), py + 5, 3, 3);
  }

  function dibujarMarcadorSo(ctx, m) {
    ctx.fillStyle = 'rgba(14, 18, 28, 0.88)';
    ctx.fillRect(m.x - 23, m.y - 18, 46, 36);
    LPD.dibujos.dibujar(ctx, 'altaveu', m.x, m.y, 1.3);
  }

  function dibujarPrompt(ctx, obj) {
    var x = obj.x;
    var y = (obj.y != null ? obj.y : SUELO - 40) - (obj.id === 'secreto_hornet' ? 74 : 52);
    var texto = 'E — ' + LPD.logica.etiquetaDe(obj);
    ctx.font = 'bold 15px monospace';
    var tw = ctx.measureText(texto).width;
    var pw = tw + 18;
    var px = x - pw / 2;
    // Fondo
    ctx.fillStyle = 'rgba(10, 12, 18, 0.85)';
    ctx.fillRect(px, y - 18, pw, 24);
    ctx.strokeStyle = 'rgba(240, 220, 150, 0.8)';
    ctx.strokeRect(px, y - 18, pw, 24);
    ctx.fillStyle = '#f2e8c8';
    ctx.fillText(texto, px + 9, y - 1);
    // Flechita
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 7);
    ctx.lineTo(x + 5, y + 7);
    ctx.lineTo(x, y + 13);
    ctx.closePath();
    ctx.fill();
  }

  function dibujarMensaje(ctx, mensaje) {
    if (!mensaje) return;
    var texto = mensaje.texto;
    ctx.font = '17px monospace';
    var tw = ctx.measureText(texto).width;
    var pw = Math.min(tw + 36, W - 40);
    var px = (W - pw) / 2;
    // Adaptació mòbil: a la partida en mode tàctil, els controls van a la part
    // de dalt de tot del pantalla; el missatge puja per no tapar-los.
    var despla = (LPD.renderInterfaz && LPD.renderInterfaz.controlsVisible()) ? 78 : 0;
    var py = H - 66 - despla;
    ctx.fillStyle = 'rgba(8, 10, 16, 0.9)';
    ctx.fillRect(px, py, pw, 42);
    ctx.strokeStyle = 'rgba(240, 220, 150, 0.7)';
    ctx.strokeRect(px, py, pw, 42);
    ctx.fillStyle = '#f2ecd8';
    ctx.fillText(texto, px + 18, py + 27);
  }

  // Subtítulos del cassette: lo que se está oyendo, en una o dos líneas centradas.
  // `y` es el borde de arriba. Nada si no suena, si están desactivados o en un silencio.
  var ALTO_SUBTITULOS = 50;
  function dibujarSubtitols(ctx, y) {
    var A = LPD.audio;
    if (A && A.sonant() && A.subtitolsActius()) dibujarLinia(ctx, A.carregat(), A.posicio(A.carregat()), y);
  }
  // La línea de esa grabación (cinta o vídeo) en ese segundo, si la hay.
  function dibujarLinia(ctx, id, seg, y) {
    var texto = LPD.subtitols && LPD.subtitols.linia(id, seg);
    if (!texto) return;
    ctx.font = '16px monospace';
    var lineas = LPD.lectura.equilibrar(texto, 74);
    var ancho = 0;
    lineas.forEach(function (l) { ancho = Math.max(ancho, ctx.measureText(l).width); });
    ctx.fillStyle = 'rgba(6, 8, 12, 0.86)';
    ctx.fillRect((W - ancho) / 2 - 14, y, ancho + 28, lineas.length * 21 + 8);
    ctx.fillStyle = '#ffffff';
    lineas.forEach(function (l, i) { ctx.fillText(l, (W - ctx.measureText(l).width) / 2, y + 19 + i * 21); });
  }

  function dibujarObjetivos(ctx, estado) {
    ctx.font = '15px monospace';
    var lineas = [];
    if (estado.objetivo) lineas.push(estado.objetivo);
    if (estado.objetivoSecundario) lineas.push(estado.objetivoSecundario);
    if (!lineas.length) return;
    var ancho = 0;
    lineas.forEach(function (t) { ancho = Math.max(ancho, ctx.measureText(t).width); });
    var pw = ancho + 24;
    var ph = lineas.length * 20 + 10;
    ctx.fillStyle = 'rgba(8, 10, 16, 0.7)';
    ctx.fillRect(10, 10, pw, ph);
    ctx.strokeStyle = 'rgba(240, 220, 150, 0.4)';
    ctx.strokeRect(10, 10, pw, ph);
    ctx.fillStyle = '#f2e8c8';
    lineas.forEach(function (t, i) { ctx.fillText(t, 22, 29 + i * 20); });
  }

  function dibujar(ctx, estado, salas, tiempo) {
    var sala = salas[estado.sala];
    if (!sala) return;

    ctx.clearRect(0, 0, W, H);

    // Mundo con cámara lateral
    var cam = LPD.renderGuardia.camara(estado, sala, tiempo, camaraDe);
    ctx.save();
    ctx.translate(-cam, 0);

    dibujarFondo(ctx, sala);

    // Elementos dinámicos y específicos que no van en el fondo estático
    if (sala.id === 'infancia') {
      // Marco (encima de la pieza); al examinarlo cae al suelo
      ctx.fillStyle = '#8a8468';
      if (!estado.progreso.marcoInfancia) {
        ctx.fillRect(473, SUELO - 92, 44, 44);
      } else {
        ctx.fillRect(606, SUELO - 9, 44, 9);
        ctx.fillStyle = '#e7e1c8';
        ctx.fillRect(612, SUELO - 7, 32, 4);
      }
    } else if (sala.id === 'solar') {
      // Compartimento bajo el puesto: se abre al volver del minijuego solar
      if (estado.progreso.compartimentSolar && LPD.puestos) {
        var frac = LPD.puestos.fraccionCompartimento(estado);
        ctx.fillStyle = '#221e17';
        ctx.fillRect(520, SUELO - 42, 48, 40);
        ctx.fillStyle = 'rgba(240, 220, 150, 0.25)';
        ctx.fillRect(524, SUELO - 38, 40, 32);
        // Puerta abatible provisional
        ctx.fillStyle = '#6b5a3f';
        ctx.fillRect(520, SUELO - 42 + frac * 36, 48, Math.max(3, 40 * (1 - frac)));
        ctx.strokeStyle = '#3d3128';
        ctx.strokeRect(520, SUELO - 42, 48, 40);
      }
    } else if (sala.id === 'satelits') {
      // Mapa decorativo y ondas (dinámico o de alta resolución)
      ctx.strokeStyle = 'rgba(200, 220, 255, 0.4)';
      ctx.beginPath(); ctx.arc(450, 140, 60, 0.4, 2.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(450, 140, 90, 0.4, 2.6); ctx.stroke();
    } else if (sala.id === 'sala_tecnica') {
      ctx.strokeStyle = 'rgba(220, 120, 60, 0.5)';
      ctx.beginPath(); ctx.moveTo(150, SUELO - 80); ctx.lineTo(260, 40); ctx.stroke();
    } else if (sala.id === 'sala_secreta') {
      // Luz cálida de superposición
      ctx.fillStyle = 'rgba(240, 200, 120, 0.12)';
      ctx.fillRect(0, 0, sala.ancho, SUELO);
    } else if (sala.id === 'pasillo') {
      // Cartel decorativo del pasillo
      ctx.fillStyle = '#c9c0a5';
      ctx.fillRect(992, 240, 96, 64);
      ctx.strokeStyle = '#6a6250';
      ctx.strokeRect(992, 240, 96, 64);
      // Lámparas de techo tenues
      for (var lx = 160; lx < sala.ancho; lx += 320) {
        ctx.fillStyle = 'rgba(255, 236, 180, 0.35)';
        ctx.beginPath();
        ctx.ellipse(lx, 30, 46, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sala.id === 'nasa') {
      ctx.strokeStyle = 'rgba(140, 170, 230, 0.3)';
      ctx.beginPath(); ctx.arc(480, 160, 110, 0.6, 2.4); ctx.stroke();
    } else if (sala.id === 'cine') {
      ctx.strokeStyle = '#2a1013';
      ctx.strokeRect(330, 110, 300, 130);
    }

    // Luces de aviso del guardia (Chat 4)
    LPD.renderGuardia.luces(ctx, estado, sala, tiempo);

    // Puertas de la sala (con candado si no abren, también durante un encuentro)
    var puertas = sala.objetos.filter(function (o) { return o.tipo === 'puerta'; });
    puertas.forEach(function (p) {
      var bloqueada = !LPD.recorrido.comprobarRequisito(estado, p.requisito).ok &&
        !LPD.renderGuardia.guardiaEnPuerta(estado, sala, p.x);
      dibujarPuerta(ctx, p.x, estado.cercano === p, bloqueada);
      dibujarRotulo(ctx, sala, p);
    });
    LPD.renderGuardia.puertaAbierta(ctx, estado, sala);

    // Objetos (solo los visibles: la llave no se ve hasta que el guardia la suelta)
    sala.objetos.forEach(function (o) {
      if (o.tipo === 'puerta') return;
      if (o.condicion && !LPD.recorrido.esVisible(estado, o.condicion)) return;
      dibujarObjeto(ctx, o, estado.cercano === o && !estado.asseguda, estado.recogidos[o.id], estado);
    });

    // Jugador (escondida solo se le ven los ojos) y guardia
    if (estado.escondida) LPD.renderGuardia.escondida(ctx, estado);
    else dibujarJugador(ctx, estado, tiempo);
    LPD.renderGuardia.guardia(ctx, estado);
    gatoMarchandose(ctx, estado, salas);
    // Chat 9: aquí sonará el cuac o «el agujolín» (símbolo sin texto).
    if (estado.marcadorSo && LPD.dibujos) dibujarMarcadorSo(ctx, estado.marcadorSo);

    // Prompt de interacción (acción del objeto más cercano, en catalán)
    var fase = estado.encuentro && estado.encuentro.fase;
    if (fase !== 'tutorial' && fase !== 'capturada') {
      if (estado.escondida) {
        dibujarPrompt(ctx, { x: estado.x, y: SUELO - 56, etiqueta: LPD.textos.etiquetaSortir });
      } else if (estado.cercano && !estado.asseguda) {
        dibujarPrompt(ctx, estado.cercano);
      }
    }

    ctx.restore();

    // HUD en pantalla (no se desplaza con la cámara)
    dibujarMensaje(ctx, estado.actual);
    dibujarObjetivos(ctx, estado);
    // Subtítulos opcionales durante la exploración: debajo de los objetivos, para no
    // tapar ni a la protagonista ni los mensajes de abajo.
    dibujarSubtitols(ctx, 72);
    LPD.renderGuardia.hud(ctx, estado, tiempo, W, H);
  }

  LPD.render = { dibujar: dibujar, dibujarSubtitols: dibujarSubtitols, dibujarLinia: dibujarLinia, ALTO_SUBTITULOS: ALTO_SUBTITULOS, W: W, H: H, SUELO: SUELO, camaraDe: camaraDe, rotuloDe: rotuloDe };
})(typeof window !== 'undefined' ? window : global);
