(function (global) {
  'use strict';
  // Dibujos PROVISIONALES de los objetos de la carpeta (Chat 5), a cualquier tamaño.
  // El pixel art es del Chat 10. Cada uno ocupa unos 40×40 alrededor de (0, 0).
  var LPD = global.LPD = global.LPD || {};

  function rect(ctx, color, x, y, w, h) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
  function circulo(ctx, color, x, y, r) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function aro(ctx, color, x, y, r, grosor) {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  }
  function linea(ctx, color, grosor, pts) {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
    trazar(ctx, pts);
    ctx.stroke();
  }
  function poligono(ctx, color, pts) {
    ctx.fillStyle = color;
    trazar(ctx, pts);
    ctx.closePath();
    ctx.fill();
  }
  function trazar(ctx, pts) {
    ctx.beginPath();
    for (var i = 0; i < pts.length; i += 2) {
      if (i) ctx.lineTo(pts[i], pts[i + 1]); else ctx.moveTo(pts[i], pts[i + 1]);
    }
  }
  function estrella(x, y, r) {
    var pts = [];
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5;
      var d = k % 2 ? r * 0.45 : r;
      pts.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    return pts;
  }

  function tarjeta(color, oscuro) {
    return function (ctx) {
      rect(ctx, oscuro, -19, -12, 38, 25);
      rect(ctx, color, -19, -13, 38, 25);
      rect(ctx, '#1f1c18', -19, -8, 38, 5);
      rect(ctx, '#f0e6cc', -14, 2, 9, 6);
      rect(ctx, 'rgba(255,255,255,0.55)', 0, 3, 14, 1.5);
      rect(ctx, 'rgba(255,255,255,0.55)', 0, 6.5, 9, 1.5);
    };
  }

  // La figurita de Hornet: imagen y permiso aportados por la usuaria, sin fondo.
  // `gir` la inclina sobre su peana al examinarla. Si la imagen no
  // llega a cargarse, se ve el marcador neutro del Chat 9.
  var IMG_HORNET = 'assets/objectes/hornet.png';
  var imgHornet = null;
  if (typeof global.Image === 'function') {
    imgHornet = new global.Image();
    imgHornet.src = (global.LPD_IMATGES && global.LPD_IMATGES[IMG_HORNET]) || IMG_HORNET;
  }
  function hornet(ctx, gir) {
    if (!imgHornet || !imgHornet.complete || !imgHornet.naturalWidth) {
      rect(ctx, '#8a8a9a', -10, 12, 20, 4);
      rect(ctx, '#c9c9d8', -6, -8, 12, 20);
      rect(ctx, '#a4a4b4', -9, -13, 18, 6);
      return;
    }
    var h = 36;
    var w = h * imgHornet.naturalWidth / imgHornet.naturalHeight;
    rect(ctx, '#5a3d26', -10, 16.5, 20, 2.5);   // peana
    rect(ctx, '#8a6540', -8.5, 14.6, 17, 2);
    ctx.save();
    ctx.translate(0, 15.2);
    if (gir) ctx.rotate(gir);
    var suau = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(imgHornet, -w * 0.63, -h, w, h);   // 0,63: los pies, en el centro de la peana
    ctx.imageSmoothingEnabled = suau;
    ctx.restore();
  }

  // c(color): el color, o el de la silueta si el objeto aún no se ha encontrado.
  var DIBUJOS = {
    col_xapa: function (ctx, c) {
      circulo(ctx, c('#6a6250'), 0, 0, 18);
      circulo(ctx, c('#c9b98a'), 0, 0, 16.5);
      poligono(ctx, c('#8a4a3a'), [-3.5, 4, -8, 10, -3.5, 9]);
      poligono(ctx, c('#8a4a3a'), [3.5, 4, 8, 10, 3.5, 9]);
      rect(ctx, c('#f4efd9'), -3.5, -6, 7, 15);
      poligono(ctx, c('#8a4a3a'), [-3.5, -6, 0, -13, 3.5, -6]);
      circulo(ctx, c('#4a6f9c'), 0, -1, 1.9);
      poligono(ctx, c('#d98a2a'), [-2, 9, 0, 14, 2, 9]);
    },
    col_dibuix: function (ctx, c, silueta) {
      ctx.rotate(-0.06);
      rect(ctx, c('#a89a72'), -19, -14, 38, 29);
      rect(ctx, c('#f6f1de'), -18.4, -13.4, 36.8, 27.8);
      if (silueta) return;
      circulo(ctx, '#e9b93a', 12, -7, 3.6);
      linea(ctx, '#5f8a4a', 1.6, [-16, 11, -4, 10, 6, 11, 16, 10]);
      circulo(ctx, '#7a4f3a', 0, -2, 2.8);
      linea(ctx, '#b5483a', 2.4, [0, 1, 0, 6]);
      linea(ctx, '#7a4f3a', 1, [-4, 1, 0, 3, 4, 1]);
      linea(ctx, '#7a4f3a', 1, [-3, 11, 0, 6, 3, 11]);
      ctx.fillStyle = '#6a4a8a';
      ctx.font = 'bold 8px monospace';
      ctx.fillText('Mae', -16.5, -5);
    },
    col_maqueta: function (ctx, c) {
      rect(ctx, c('#6b5a3f'), -9, 14, 18, 3);
      rect(ctx, c('#8a8468'), -1, 6, 2, 8);
      poligono(ctx, c('#9aa3b5'), [-10, 5, -2, 0, 7, 5]);
      poligono(ctx, c('#e9ebf0'), [-17, 1, -17, -4, 8, -5, 15, -1, 17, 2, 14, 4, -17, 4]);
      poligono(ctx, c('#c9cdd6'), [-17, -4, -18, -14, -13, -14, -7, -4]);
      poligono(ctx, c('#2f343f'), [8, -5, 15, -1, 9, -1]);
      rect(ctx, c('#2f343f'), -17, 3, 31, 1.4);
      rect(ctx, c('#b5483a'), -8, -2.6, 9, 1.4);
    },
    col_satelit: function (ctx, c) {
      rect(ctx, c('#8a8468'), -13, -1, 26, 2);
      rect(ctx, c('#3f6aa8'), -20, -7, 12, 14);
      rect(ctx, c('#3f6aa8'), 8, -7, 12, 14);
      [-16, -12, 12, 16].forEach(function (x) { rect(ctx, c('#a9c3e6'), x - 0.4, -7, 0.8, 14); });
      rect(ctx, c('#a9c3e6'), -20, -0.4, 12, 0.8);
      rect(ctx, c('#a9c3e6'), 8, -0.4, 12, 0.8);
      rect(ctx, c('#d9c27a'), -6, -8, 12, 16);
      rect(ctx, c('#b59a4a'), -6, 2, 12, 6);
      linea(ctx, c('#6a6250'), 1.4, [0, -8, 0, -13]);
      circulo(ctx, c('#b5483a'), 0, -14.5, 2);
    },
    col_clauer: function (ctx, c) {
      aro(ctx, c('#8f9299'), 0, -12, 5.5, 2);
      linea(ctx, c('#8f9299'), 1.8, [0, -6.5, 0, -2]);
      poligono(ctx, c('#b0862a'), estrella(0, 8, 13));
      poligono(ctx, c('#e9c64a'), estrella(0, 7.4, 11));
    },
    clau_cinema: function (ctx) {
      aro(ctx, '#b0862a', -11, 0, 7, 4);
      aro(ctx, '#e0c060', -11, -0.5, 7, 2);
      rect(ctx, '#d0ac48', -4, -2, 23, 4);
      rect(ctx, '#b0862a', 10, 2, 3, 6);
      rect(ctx, '#b0862a', 15, 2, 3, 8);
    },
    targeta_arxiu: tarjeta('#2f6db5', '#1f4d84'),
    targeta_secreta: tarjeta('#b5382f', '#7f231c'),
    casset: function (ctx) {
      rect(ctx, '#343a46', -20, -13, 40, 26);
      rect(ctx, '#e9e2cc', -17, -10, 34, 15);
      rect(ctx, '#b5483a', -17, -10, 34, 3);
      rect(ctx, '#343a46', -11, -4, 22, 7);
      circulo(ctx, '#e9e2cc', -6.5, -0.5, 2.4);
      circulo(ctx, '#e9e2cc', 6.5, -0.5, 2.4);
      poligono(ctx, '#20242c', [-11, 13, -9, 8, 9, 8, 11, 13]);
    },
    hornet: function (ctx) { hornet(ctx, 0); },
    patito: function (ctx) {
      ctx.fillStyle = '#f2d14a';
      ctx.beginPath(); ctx.ellipse(-2, 8, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
      poligono(ctx, '#f2d14a', [-14, 6, -19, 0, -10, 4]);
      circulo(ctx, '#f2d14a', 5, -3, 7);
      poligono(ctx, '#d98a2a', [11, -4, 17, -2, 11, 0]);
      circulo(ctx, '#20180f', 7, -5, 1.3);
      circulo(ctx, 'rgba(190, 215, 235, 0.35)', 6, -3, 11);
      aro(ctx, '#c9d4de', 6, -3, 11, 1.6);
    },
    iniciales: function (ctx) {
      rect(ctx, '#6b4a2f', -20, -15, 40, 30);
      rect(ctx, '#26365a', -17, -12, 34, 24);
      circulo(ctx, '#d8dce8', -7, -3, 5);
      [[3, -8], [10, -5], [6, 1], [13, 3], [-13, 7]].forEach(function (p) { rect(ctx, '#f4efd9', p[0], p[1], 1.2, 1.2); });
      ctx.fillStyle = '#f4efd9';
      ctx.font = 'bold 5px monospace';
      ctx.fillText('AMH', 6, 10.5);
    },
    pieza: function (ctx) {
      ctx.rotate(-0.05);
      rect(ctx, '#8a8468', -17, -13, 34, 26);
      rect(ctx, '#f4efd9', -16, -12, 32, 24);
      rect(ctx, '#d6cdb0', -13, -9, 26, 18);
    },
    // Chat 9: dibujo provisional de dos vacas para el tablón (unos 80×44).
    vaques: function (ctx) {
      function vaca(x, y, d, taca) {
        function r(color, dx, dy, w, h) { rect(ctx, color, d > 0 ? x + dx : x - dx - w, y + dy, w, h); }
        [-11, -6, 5, 10].forEach(function (p) { r('#f6f2e6', p, 6, 3, 10); r('#3a342a', p, 14, 3, 2.5); });
        r('#e8a9a0', -3, 7, 7, 3);                        // ubre
        r('#f6f2e6', -13, -6, 27, 14);                    // cuerpo
        r(taca, -10, -6, 8, 7); r(taca, 2, -1, 9, 6);
        linea(ctx, '#3a342a', 1.4, [x - 13 * d, y - 4, x - 17 * d, y + 5]);
        r('#f6f2e6', 12, -13, 9, 12);                    // cabeza
        r(taca, 12, -13, 5, 6);
        r('#e8a9a0', 15, -4, 7, 4);                       // morro
        r('#3a342a', 17, -10, 2, 2);
        r(taca, 8, -12, 4, 3);                            // oreja
        r('#d9c27a', 13, -17, 2, 4); r('#d9c27a', 18, -17, 2, 4);
      }
      rect(ctx, '#a9cfe0', -42, -21, 84, 36);
      rect(ctx, '#8fb573', -42, 14, 84, 7);
      vaca(-23, 0, 1, '#2f2a24');
      vaca(23, 3, -1, '#7a4f3a');
    },
    // Símbolos sin texto para los marcadores provisionales del Chat 8.
    subtitols: function (ctx, c) {
      rect(ctx, c('#f2ecd8'), -16, -10, 32, 20);
      rect(ctx, '#15181f', -14, -8, 28, 16);
      [[-10, 0, 9], [2, 0, 8], [-10, 4, 5], [-2, 4, 12]].forEach(function (r) { rect(ctx, c('#f2ecd8'), r[0], r[1], r[2], 2); });
    },
    altaveu: function (ctx, c) {
      var color = c('#f2ecd8');
      rect(ctx, color, -12, -4, 6, 8);
      poligono(ctx, color, [-7, -4, 0, -11, 0, 11, -7, 4]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      [6, 11].forEach(function (r) { ctx.beginPath(); ctx.arc(0, 0, r, -0.8, 0.8); ctx.stroke(); });
      ctx.lineWidth = 1;
    },
    pellicula: function (ctx, c) {
      var color = c('#f2ecd8');
      rect(ctx, color, -26, -18, 52, 36);
      for (var i = 0; i < 6; i++) { rect(ctx, '#15181f', -23 + i * 8.4, -16, 4, 4); rect(ctx, '#15181f', -23 + i * 8.4, 12, 4, 4); }
      rect(ctx, '#15181f', -23, -9, 46, 18);
      poligono(ctx, color, [-6, -7, 8, 0, -6, 7]);
    },
    trofeo: function (ctx, c) {
      var oro = c('#d9a92a');
      aro(ctx, oro, -9, -7, 5, 2.4);
      aro(ctx, oro, 9, -7, 5, 2.4);
      poligono(ctx, oro, [-10, -15, 10, -15, 8, -2, 3, 4, -3, 4, -8, -2]);
      rect(ctx, oro, -2, 3, 4, 7);
      rect(ctx, c('#8a6a1c'), -8, 10, 16, 5);
      rect(ctx, c('#f6dc7a'), -6, -13, 3, 9);
    }
  };

  // Dibuja `id` centrado en (x, y). `silueta` = color único, sin detalles.
  function dibujar(ctx, id, x, y, escala, silueta) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(escala, escala);
    DIBUJOS[id](ctx, function (color) { return silueta || color; }, silueta);
    ctx.restore();
  }

  function dibujarHornet(ctx, x, y, escala, gir) {
    ctx.save(); ctx.translate(x, y); ctx.scale(escala, escala); hornet(ctx, gir); ctx.restore();
  }

  LPD.dibujos = { dibujar: dibujar, hornet: dibujarHornet, estrella: estrella, poligono: poligono, circulo: circulo, rect: rect };
})(typeof window !== 'undefined' ? window : global);
