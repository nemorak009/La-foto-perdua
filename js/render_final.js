(function (global) {
  'use strict';
  // Cinemática final (concepto §4): de día, solo la habitación, con la fotografía
  // sobre el escritorio, los coleccionables recogidos en la estantería y, junto a
  // la foto, el nombre. Dura LPD.interfaz.DUR_FINAL (un minuto): es una sola
  // escena dibujada por código que recorre una cámara lenta. Empieza en la
  // ventana, pasa por cada coleccionable, sube por la fotografía y se aleja hasta
  // la imagen completa, que se queda hasta que la jugadora continúa.
  // Sin lógica: todo sale de `interfaz.ui.salida` y de lo recogido.
  var LPD = global.LPD = global.LPD || {};
  var textos = LPD.textos;
  var D = LPD.dibujos;
  var W = 960;
  var H = 540;

  var VENTANA = { x: 50, y: 28, w: 160, h: 142 };
  var ESTANTE = { x: 226, y: 205, w: 560 };
  var FOTO = { x: 386, y: 228, ancho: 188, alto: 235 };   // 4:5, como la foto
  var MESA = 432;
  function sitio(i) { return 272 + i * 117; }             // de cada coleccionable

  function suave(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
  function entre(t, a, b) { return suave((t - a) / (b - a)); }

  // ---- Cámara: { t (s), x, y (centro), z (aumento) } ----
  // Con pocos coleccionables, el tiempo que sobra lo gana la fotografía.
  function guion(n) {
    var k = [{ t: 0, x: 130, y: 98, z: 3.4 }, { t: 9, x: 150, y: 112, z: 2.5 }];
    var t = 12;
    if (n) {
      var cada = Math.min(7, 24 / n);
      for (var i = 0; i < n; i++, t += cada) {
        k.push({ t: t, x: sitio(i) - 9, y: 176, z: 3 }, { t: t + cada * 0.55, x: sitio(i) + 9, y: 176, z: 3.15 });
      }
    } else {   // estantería vacía: solo pasa por delante
      k.push({ t: 15, x: 330, y: 180, z: 2.2 }, { t: 23, x: 660, y: 180, z: 2.2 });
      t = 23;
    }
    k.push({ t: t + 3.5, x: 480, y: 398, z: 2.6 }, { t: 48, x: 480, y: 300, z: 2.6 }, { t: 57, x: 480, y: 270, z: 1 });
    return k;
  }
  function camara(k, t) {
    var i = 0;
    while (i < k.length - 2 && t > k[i + 1].t) i++;
    var a = k[i];
    var b = k[i + 1];
    var u = entre(t, a.t, b.t);
    var z = a.z * Math.pow(b.z / a.z, u);
    var mx = W / 2 / z;
    var my = H / 2 / z;
    return {   // nunca enseña lo que hay fuera de la escena
      x: Math.max(mx, Math.min(W - mx, a.x + (b.x - a.x) * u)),
      y: Math.max(my, Math.min(H - my, a.y + (b.y - a.y) * u)), z: z
    };
  }

  // ---- La habitación ----

  function degradado(ctx, x0, y0, x1, y1, colores) {
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    colores.forEach(function (c, i) { g.addColorStop(i / (colores.length - 1), c); });
    return g;
  }
  function llenar(ctx, estilo, x, y, w, h) { ctx.fillStyle = estilo; ctx.fillRect(x, y, w, h); }

  function pared(ctx) {
    llenar(ctx, degradado(ctx, 0, 0, W, 0, ['#e6d9b6', '#dccca4', '#cdbb90']), 0, 0, W, MESA);
    for (var x = 0; x < W; x += 24) llenar(ctx, 'rgba(255, 250, 232, 0.16)', x, 0, 12, 330);   // papel a rayas
    llenar(ctx, '#d3c199', 0, 330, W, MESA - 330);                                              // zócalo de madera
    llenar(ctx, '#b9a577', 0, 326, W, 5);
    llenar(ctx, 'rgba(255, 250, 230, 0.5)', 0, 331, W, 1.5);
    for (x = 40; x < W; x += 80) llenar(ctx, 'rgba(120, 96, 56, 0.22)', x, 338, 1.5, MESA - 338);
  }

  function ventana(ctx, s) {
    var v = VENTANA;
    llenar(ctx, 'rgba(90, 68, 36, 0.25)', v.x - 6, v.y - 5, v.w + 16, v.h + 18);
    llenar(ctx, '#f7f0dc', v.x - 9, v.y - 9, v.w + 18, v.h + 18);
    ctx.save();
    ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip();
    llenar(ctx, degradado(ctx, 0, v.y, 0, v.y + v.h, ['#7db7df', '#b9dcef', '#eaf4ee']), v.x, v.y, v.w, v.h);
    D.circulo(ctx, 'rgba(255, 246, 205, 0.45)', v.x + 118, v.y + 34, 27);
    D.circulo(ctx, '#fff6d2', v.x + 118, v.y + 34, 14);
    [[0, 26, 1], [96, 58, 0.72], [170, 40, 0.86]].forEach(function (n) {   // nubes
      var nx = v.x - 50 + (n[0] + s * 1.9) % (v.w + 100);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      [[0, 0, 13], [14, -6, 15], [30, -1, 12], [43, 3, 8]].forEach(function (c) {
        ctx.moveTo(nx + c[0] * n[2] + c[2] * n[2], v.y + n[1]);
        ctx.arc(nx + c[0] * n[2], v.y + n[1] + c[1] * n[2], c[2] * n[2], 0, Math.PI * 2);
      });
      ctx.fill();
    });
    ctx.fillStyle = '#9fbf8c';   // colinas
    ctx.beginPath(); ctx.ellipse(v.x + 30, v.y + v.h + 14, 96, 46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#83a971';
    ctx.beginPath(); ctx.ellipse(v.x + 140, v.y + v.h + 18, 92, 42, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    llenar(ctx, '#f7f0dc', v.x + v.w / 2 - 3, v.y, 6, v.h);
    llenar(ctx, '#f7f0dc', v.x, v.y + v.h * 0.45, v.w, 5);
    llenar(ctx, 'rgba(120, 96, 56, 0.25)', v.x + v.w / 2 + 3, v.y, 1.2, v.h);
    llenar(ctx, '#fffaf0', v.x - 15, v.y + v.h + 7, v.w + 30, 7);          // alféizar
    llenar(ctx, 'rgba(90, 68, 36, 0.3)', v.x - 15, v.y + v.h + 14, v.w + 30, 3);
    llenar(ctx, '#8a6a44', v.x - 24, v.y - 17, v.w + 48, 4);               // barra y cortinas
    [[-1, v.x - 18], [1, v.x + v.w + 18]].forEach(function (c) {
      var mece = Math.sin(s * 0.7 + c[0]) * 2.2;
      for (var i = 0; i < 4; i++) {
        var x0 = c[1] - c[0] * i * 8;
        D.poligono(ctx, i % 2 ? '#c4705a' : '#b5604b', [x0, v.y - 14, x0 - c[0] * 8, v.y - 14, x0 - c[0] * (8 - i) + mece * i / 3, v.y + v.h + 2, x0 + mece * i / 4, v.y + v.h + 2]);
      }
    });
  }

  function estante(ctx, ids) {
    var e = ESTANTE;
    llenar(ctx, 'rgba(90, 68, 36, 0.22)', e.x + 4, e.y + 9, e.w, 7);
    [e.x + 60, e.x + e.w - 66].forEach(function (x) { D.poligono(ctx, '#6f5232', [x, e.y + 8, x + 7, e.y + 8, x + 7, e.y + 14, x, e.y + 24]); });
    llenar(ctx, degradado(ctx, 0, e.y, 0, e.y + 9, ['#a5814f', '#7d5d38']), e.x, e.y, e.w, 9);
    llenar(ctx, 'rgba(255, 240, 205, 0.5)', e.x, e.y, e.w, 1.2);
    ids.forEach(function (id, i) {
      ctx.fillStyle = 'rgba(70, 50, 24, 0.24)';
      ctx.beginPath(); ctx.ellipse(sitio(i) + 5, e.y + 0.5, 27, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      D.dibujar(ctx, id, sitio(i), 178, 1.7);
    });
  }

  function mesa(ctx) {
    llenar(ctx, degradado(ctx, 0, MESA, 0, H, ['#8f6b43', '#77552f', '#694a28']), 0, MESA, W, H - MESA);
    llenar(ctx, '#a9824f', 0, MESA, W, 7);
    llenar(ctx, 'rgba(255, 238, 200, 0.4)', 0, MESA, W, 1.5);
    [[30, 462, 210], [300, 486, 330], [610, 470, 280], [90, 512, 260], [520, 520, 380]].forEach(function (v) { llenar(ctx, 'rgba(64, 42, 18, 0.2)', v[0], v[1], v[2], 1.6); });
    // Libros sin título y una planta
    [[190, 420, 118, 14, '#7b4b52'], [198, 406, 104, 14, '#4f6f73'], [194, 394, 92, 12, '#b98f45']].forEach(function (b) {
      llenar(ctx, 'rgba(60, 40, 18, 0.25)', b[0] + 3, b[1] + 3, b[2], b[3]);
      llenar(ctx, b[4], b[0], b[1], b[2], b[3]);
      llenar(ctx, '#f1e8cf', b[0] + b[2] - 5, b[1] + 2.5, 5, b[3] - 5);
      llenar(ctx, 'rgba(255, 255, 255, 0.22)', b[0] + 10, b[1], 3, b[3]);
    });
    [[-34, -44, -0.7], [-18, -68, -0.35], [2, -80, 0], [21, -66, 0.4], [35, -42, 0.75]].forEach(function (f, i) {
      ctx.strokeStyle = '#5c7f4d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(104, 398); ctx.quadraticCurveTo(104 + f[0] * 0.3, 398 + f[1] * 0.7, 104 + f[0], 398 + f[1]); ctx.stroke();
      ctx.fillStyle = i % 2 ? '#7ba362' : '#668d53';
      ctx.beginPath(); ctx.ellipse(104 + f[0], 398 + f[1], 9, 19, f[2], 0, Math.PI * 2); ctx.fill();
    });
    D.poligono(ctx, '#b8694a', [78, 396, 130, 396, 123, 437, 85, 437]);
    llenar(ctx, '#ca7c5b', 75, 392, 58, 8);
    ctx.lineWidth = 1;
  }

  function fotografia(ctx, s) {
    var f = FOTO;
    var m = { x: f.x - 13, y: f.y - 13, w: f.ancho + 26, h: f.alto + 26 };
    ctx.fillStyle = 'rgba(46, 30, 12, 0.35)';
    ctx.beginPath(); ctx.ellipse(f.x + f.ancho / 2 + 10, m.y + m.h, m.w / 2 + 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    llenar(ctx, 'rgba(60, 40, 18, 0.22)', m.x + 9, m.y + 6, m.w, m.h - 8);
    llenar(ctx, degradado(ctx, m.x, m.y, m.x + m.w, m.y + m.h, ['#6d4c2c', '#4d331b', '#5f4125']), m.x, m.y, m.w, m.h);
    llenar(ctx, 'rgba(255, 228, 180, 0.32)', m.x, m.y, m.w, 2);
    llenar(ctx, '#f4ecd6', f.x - 5, f.y - 5, f.ancho + 10, f.alto + 10);
    ctx.save();
    ctx.beginPath(); ctx.rect(f.x, f.y, f.ancho, f.alto); ctx.clip();
    LPD.renderInterfaz.dibujarFotografia(ctx, f);
    var r = f.x - 160 + (s * 9) % 560;   // reflejo del cristal, muy tenue
    D.poligono(ctx, 'rgba(255, 255, 255, 0.055)', [r, f.y, r + 46, f.y, r - 44, f.y + f.alto, r - 90, f.y + f.alto]);
    ctx.restore();
  }

  // El sol que entra por la ventana y el polvo que flota en él.
  function luz(ctx, s) {
    var a = 0.15 + 0.02 * Math.sin(s * 0.5);
    [[52, 126], [134, 208]].forEach(function (p) {
      ctx.fillStyle = degradado(ctx, p[0], 60, p[0] + 420, 520, ['rgba(255, 244, 200, ' + (a * 1.5).toFixed(3) + ')', 'rgba(255, 238, 190, ' + a.toFixed(3) + ')', 'rgba(255, 236, 184, 0)']);
      ctx.beginPath();
      ctx.moveTo(p[0], 30); ctx.lineTo(p[1], 30); ctx.lineTo(p[1] + 420, H); ctx.lineTo(p[0] + 330, H);
      ctx.closePath(); ctx.fill();
    });
    for (var i = 0; i < 46; i++) {
      var y = (i * 97.3 + s * (2.2 + i % 5)) % 480 + 40;
      var x = 60 + y * 0.72 + (i * 61.7) % 230 - 40 + Math.sin(s * 0.4 + i) * 9;
      ctx.fillStyle = 'rgba(255, 250, 225, ' + (0.28 + 0.24 * Math.sin(s * 0.8 + i * 2.1)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, 0.7 + (i % 3) * 0.35, 0, Math.PI * 2); ctx.fill();
    }
  }

  function centrado(ctx, t, x, y) { ctx.fillText(t, x - ctx.measureText(t).width / 2, y); }

  function dibujar(ctx, interfaz) {
    var salida = interfaz.ui.salida;
    var fin = LPD.interfaz.DUR_FINAL / 1000;
    var s = salida.t / 1000;
    var ids = LPD.recorrido.COLECCIONABLES.filter(interfaz.hallado);
    var c = camara(guion(ids.length), Math.min(s, fin));

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(c.z, c.z);
    ctx.translate(-c.x, -c.y);
    pared(ctx);
    ventana(ctx, s);
    estante(ctx, ids);
    mesa(ctx);
    fotografia(ctx, s);
    luz(ctx, s);
    ctx.globalAlpha = entre(s, 54.5, 57.5);   // el nombre, cuando ya se ve la habitación entera
    ctx.font = 'bold 27px monospace';
    ctx.fillStyle = '#3a342a';
    centrado(ctx, textos.maeCemison, 736, 330);
    ctx.globalAlpha = 1;
    ctx.restore();

    // Primera luz de la mañana, que se va aclarando, y entrada desde negro.
    D.rect(ctx, 'rgba(255, 168, 96, ' + (0.2 * (1 - entre(s, 0, 24))).toFixed(3) + ')', 0, 0, W, H);
    if (s < 3) D.rect(ctx, 'rgba(7, 8, 12, ' + (1 - entre(s, 0.2, 3)).toFixed(3) + ')', 0, 0, W, H);

    var aviso = s >= fin ? entre(s, fin, fin + 0.6) : Math.min(1, salida.ajuda / 400);
    if (aviso <= 0) return;
    ctx.globalAlpha = aviso;
    ctx.font = '16px monospace';
    var w = ctx.measureText(textos.premEContinuar).width + 28;
    D.rect(ctx, 'rgba(243, 235, 211, 0.94)', (W - w) / 2, 496, w, 32);
    ctx.strokeStyle = '#6a604c';
    ctx.strokeRect((W - w) / 2, 496, w, 32);
    ctx.fillStyle = '#3a342a';
    centrado(ctx, textos.premEContinuar, W / 2, 517);
    ctx.globalAlpha = 1;
  }

  LPD.renderFinal = { dibujar: dibujar, guion: guion, camara: camara };
})(typeof window !== 'undefined' ? window : global);
