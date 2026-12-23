(function (global) {
  'use strict';
  // Pantalla principal (Chat 5, concepto §9): fachada de noche con el letrero del
  // título, que solo se ve aquí. Dibujo PROVISIONAL (Chat 10).
  var LPD = global.LPD = global.LPD || {};
  var D = LPD.dibujos;

  var SUELO = 470;
  var FACHADA = { x: 420, y: 118, w: 470, h: 352 };
  var LETRERO = { x: 446, y: 62, w: 418, h: 84 };
  var FAROLA = 384;
  var BLANCO_ROTO = '#efe9d8';

  // Con «reducir movimiento» activado en el sistema, las luces no parpadean.
  var calma = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Brillo de 0 a 1: bajadas breves e irregulares, menos de una por segundo.
  function parpadeo(tiempo, desfase, hondo) {
    if (calma) return 1;
    var tramo = Math.floor((tiempo + desfase) / 1700);
    var azar = Math.abs(Math.sin(tramo * 12.9898 + desfase) * 43758.5453) % 1;
    var dentro = (tiempo + desfase) % 1700 - azar * 1100;
    return azar > 0.35 && dentro > 0 && dentro < 130 ? 1 - hondo : 1;
  }

  function cielo(ctx) {
    var g = ctx.createLinearGradient(0, 0, 0, SUELO);
    g.addColorStop(0, '#080c1f');
    g.addColorStop(1, '#1a2140');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, SUELO);
    for (var i = 0; i < 60; i++) {   // estrellas fijas
      D.rect(ctx, 'rgba(232, 230, 216, ' + (0.25 + (i * 37 % 50) / 100) + ')', i * 163 % 960, i * 97 % 300, i % 7 ? 1.5 : 2.5, i % 7 ? 1.5 : 2.5);
    }
    D.circulo(ctx, 'rgba(232, 230, 216, 0.08)', 150, 108, 56);
    D.circulo(ctx, '#e8e6d8', 150, 108, 36);
    D.circulo(ctx, '#d3d0be', 139, 99, 7);
    D.circulo(ctx, '#d3d0be', 162, 119, 5);
  }

  function ventana(ctx, x, y) {   // tapiada
    D.rect(ctx, '#2b2622', x - 4, y - 4, 74, 84);
    D.rect(ctx, '#0f1118', x, y, 66, 76);
    D.poligono(ctx, '#6b4f33', [x - 8, y + 12, x + 74, y + 4, x + 74, y + 18, x - 8, y + 26]);
    D.poligono(ctx, '#5d442b', [x - 8, y + 42, x + 74, y + 50, x + 74, y + 64, x - 8, y + 56]);
  }

  function fachada(ctx) {
    var f = FACHADA;
    D.rect(ctx, '#4a443f', f.x, f.y, f.w, f.h);
    for (var fila = 0; fila * 16 < f.h; fila++) {   // ladrillos
      D.rect(ctx, 'rgba(0, 0, 0, 0.2)', f.x, f.y + fila * 16, f.w, 1.5);
      for (var x = fila % 2 ? 20 : 0; x < f.w; x += 40) D.rect(ctx, 'rgba(0, 0, 0, 0.14)', f.x + x, f.y + fila * 16, 1.5, 16);
    }
    D.rect(ctx, '#38332e', f.x - 8, f.y - 8, f.w + 16, 12);   // cornisa
    ventana(ctx, 470, 196);
    ventana(ctx, 774, 196);
    ventana(ctx, 470, 336);
    ventana(ctx, 774, 336);
    // Puerta entreabierta con el cristal sucio
    D.rect(ctx, '#2b2622', 610, 316, 92, 154);
    D.rect(ctx, '#0a0b10', 616, 322, 80, 148);
    D.poligono(ctx, '#4d3c2c', [634, 322, 696, 322, 696, 470, 634, 462]);
    D.poligono(ctx, 'rgba(160, 170, 150, 0.4)', [644, 334, 688, 334, 688, 396, 644, 394]);
    D.circulo(ctx, '#d9c27a', 643, 416, 3.5);
  }

  function letrero(ctx, tiempo) {
    var l = LETRERO;
    var luz = parpadeo(tiempo, 0, 0.45);
    D.rect(ctx, '#26221e', l.x + 50, l.y + l.h, 8, 40);
    D.rect(ctx, '#26221e', l.x + l.w - 58, l.y + l.h, 8, 40);
    D.rect(ctx, '#1b1714', l.x - 6, l.y - 6, l.w + 12, l.h + 12);
    D.rect(ctx, '#6e2f25', l.x, l.y, l.w, l.h);
    D.rect(ctx, 'rgba(255, 214, 130, ' + 0.14 * luz + ')', l.x, l.y, l.w, l.h);
    // Desconchones y óxido
    [[14, 60, 46, 8], [120, 6, 30, 5], [230, 70, 70, 7], [330, 12, 54, 6], [388, 48, 22, 18], [6, 20, 12, 22]].forEach(function (m) {
      D.rect(ctx, 'rgba(38, 26, 20, 0.45)', l.x + m[0], l.y + m[1], m[2], m[3]);
    });
    ctx.font = 'bold 42px monospace';
    var a = ctx.measureText('M').width;
    var x = l.x + (l.w - a * LPD.textos.titol.length) / 2;
    LPD.textos.titol.split('').forEach(function (c, i) {
      var b = luz * (i === 6 ? parpadeo(tiempo, 900, 0.7) : 1);   // una letra falla por su cuenta
      ctx.fillStyle = 'rgba(20, 12, 8, 0.6)';
      ctx.fillText(c, x + i * a + 2, l.y + 57);
      ctx.fillStyle = 'rgba(250, 226, 165, ' + (0.25 + 0.75 * b).toFixed(2) + ')';
      ctx.fillText(c, x + i * a, l.y + 55);
    });
    for (var bx = l.x + 12; bx < l.x + l.w; bx += 24.6) {   // bombillas; alguna, fundida
      var fundida = Math.round(bx) % 5 === 0;
      D.circulo(ctx, fundida ? '#4a3a30' : 'rgba(255, 222, 150, ' + (0.3 + 0.7 * luz).toFixed(2) + ')', bx, l.y + 6, 2.6);
      D.circulo(ctx, fundida ? '#4a3a30' : 'rgba(255, 222, 150, ' + (0.3 + 0.7 * luz).toFixed(2) + ')', bx, l.y + l.h - 6, 2.6);
    }
  }

  function calle(ctx) {
    D.rect(ctx, '#2a2d33', 0, SUELO, 960, 70);
    D.rect(ctx, '#3a3e46', 0, SUELO, 960, 5);
    ctx.fillStyle = '#23381f';
    [[412, 456, 22], [440, 462, 15], [902, 454, 24], [874, 463, 13]].forEach(function (m) { D.circulo(ctx, '#23381f', m[0], m[1], m[2]); });
  }

  function farola(ctx, tiempo) {
    var luz = calma ? 1 : (0.94 + 0.06 * Math.sin(tiempo / 700)) * parpadeo(tiempo, 3300, 0.3);
    D.poligono(ctx, 'rgba(242, 217, 140, ' + (0.13 * luz).toFixed(3) + ')', [FAROLA - 12, 226, FAROLA + 12, 226, FAROLA + 108, SUELO, FAROLA - 108, SUELO]);
    D.rect(ctx, '#14161b', FAROLA - 4, 214, 8, SUELO - 214);
    D.rect(ctx, '#14161b', FAROLA - 10, SUELO - 12, 20, 12);
    D.circulo(ctx, 'rgba(242, 217, 140, ' + (0.22 * luz).toFixed(3) + ')', FAROLA, 208, 32);
    D.circulo(ctx, 'rgba(250, 229, 165, ' + luz.toFixed(3) + ')', FAROLA, 208, 13);
    D.rect(ctx, '#14161b', FAROLA - 15, 192, 30, 6);
  }

  function dibujar(ctx, interfaz, tiempo) {
    cielo(ctx);
    fachada(ctx);
    letrero(ctx, tiempo);
    calle(ctx);
    farola(ctx, tiempo);
    var elems = interfaz.elementosPrincipal();
    var foco = interfaz.enfocado(interfaz.ui.principal, elems);
    elems.forEach(function (e) {
      if (e === foco) D.poligono(ctx, '#f2d98c', [e.x, e.y + 13, e.x + 14, e.y + 22, e.x, e.y + 31]);
      ctx.font = (e === foco ? 'bold ' : '') + '22px monospace';
      ctx.fillStyle = BLANCO_ROTO;
      ctx.fillText(e.texto, e.x + 28, e.y + 29);
    });
  }

  LPD.renderPrincipal = { dibujar: dibujar };
})(typeof window !== 'undefined' ? window : global);
