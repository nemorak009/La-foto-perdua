(function (global) {
  'use strict';
  // Dibujo PROVISIONAL de los puestos interactivos (Chat 7), con canvas 2D.
  // Sin lógica y sin materiales nuevos: panel infantil antiguo dibujado por
  // código, textos aprobados de LPD.textos y los mismos rectángulos que
  // devuelve interfaz.elementosPuesto() para el ratón. El arte final es Chat 10.
  var LPD = global.LPD = global.LPD || {};
  var textos = LPD.textos;
  var D = LPD.dibujos;
  var P = LPD.puestos;

  var W = 960;
  var H = 540;
  var GRAD = Math.PI / 180;

  function letra(ctx, tam, color, estilo) {
    ctx.font = (estilo ? estilo + ' ' : '') + tam + 'px monospace';
    ctx.fillStyle = color;
  }
  function centrar(ctx, t, x, y) { ctx.fillText(t, x - ctx.measureText(t).width / 2, y); }
  function borde(ctx, color, grosor, r) {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.lineWidth = 1;
  }

  function panelBase(ctx, instruccio) {
    D.rect(ctx, '#0d1018', 0, 0, W, H);
    var r = P.PANEL;
    // Marco de madera desgastada y pantalla retro
    D.rect(ctx, '#4a3a2c', r.x - 6, r.y - 6, r.w + 12, r.h + 12);
    D.rect(ctx, '#6b5a3f', r.x, r.y, r.w, r.h);
    D.rect(ctx, '#2c3238', r.x + 12, r.y + 12, r.w - 24, r.h - 24);
    D.rect(ctx, '#e8e0c6', r.x + 18, r.y + 18, r.w - 36, 44);
    letra(ctx, 17, '#3a342a', 'bold');
    centrar(ctx, instruccio, W / 2, r.y + 46);
  }

  function boton(ctx, e, sobre) {
    if (!e.texto) return;
    D.rect(ctx, sobre === e.id ? '#e6cf97' : '#e9dfc0', e.x, e.y, e.w, e.h);
    borde(ctx, '#6a604c', 1.5, e);
    letra(ctx, 15, '#3a342a', 'bold');
    centrar(ctx, e.texto, e.x + e.w / 2, e.y + e.h / 2 + 5);
  }

  // ---- Puesto solar ----

  function dibujarSolar(ctx, interfaz, puesto, tiempo, elems) {
    var S = P.SOLAR;
    var est = interfaz.estado();
    var ang = est.minijuegos.solar.angulo;
    var diff = Math.abs(ang - S.objetivo);
    var precision = Math.max(0, 1 - diff / 90);
    var activado = !!est.minijuegos.solar.completado;
    var sobre = interfaz.ui.sobre;
    panelBase(ctx, textos.instruccioSolar);

    var px = S.plat.x, py = S.plat.y;
    var a = ang * GRAD;
    var obj = S.objetivo * GRAD;

    // Cono de ayuda: zona válida hacia el sol (± tolerancia), sin texto nuevo
    ctx.fillStyle = 'rgba(240, 214, 120, 0.16)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, 300, (S.objetivo - S.tolerancia) * GRAD, (S.objetivo + S.tolerancia) * GRAD);
    ctx.closePath();
    ctx.fill();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(240, 214, 120, 0.5)';
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 260 * Math.cos(obj), py + 260 * Math.sin(obj));
    ctx.stroke();
    ctx.setLineDash([]);

    // Sol con rayos suaves
    var pulso = 0.5 + 0.5 * Math.sin(tiempo / 320);
    ctx.save();
    ctx.translate(S.sol.x, S.sol.y);
    for (var k = 0; k < 10; k++) {
      var ra = k * Math.PI * 2 / 10 + tiempo / 4000;
      ctx.strokeStyle = 'rgba(246, 214, 110, ' + (0.45 + 0.25 * pulso) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ra) * 30, Math.sin(ra) * 30);
      ctx.lineTo(Math.cos(ra) * (40 + 4 * pulso), Math.sin(ra) * (40 + 4 * pulso));
      ctx.stroke();
    }
    D.circulo(ctx, '#f4d469', 0, 0, 26);
    D.circulo(ctx, '#fff0b0', 0, 0, 20);
    ctx.restore();

    // Haz de luz del plato (se concentra al acertar)
    var anchura = activado ? 7 : (5 + (1 - precision) * 26);
    var alfa = activado ? 0.9 : (0.2 + 0.6 * precision);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(250, 226, 132, ' + alfa + ')';
    ctx.beginPath();
    ctx.moveTo(18, -anchura / 2);
    ctx.lineTo(270, -anchura * 0.25);
    ctx.lineTo(270, anchura * 0.25);
    ctx.lineTo(18, anchura / 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Indicador visual de ayuda: arco con zona objetivo y marca del ángulo
    ctx.strokeStyle = 'rgba(232, 224, 198, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, 80, -90 * GRAD, 90 * GRAD);
    ctx.stroke();
    ctx.strokeStyle = '#f4d469';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(px, py, 80, (S.objetivo - S.tolerancia) * GRAD, (S.objetivo + S.tolerancia) * GRAD);
    ctx.stroke();
    ctx.lineWidth = 1;
    D.circulo(ctx, precision >= 1 - S.tolerancia / 90 ? '#fff0b0' : '#d98a2a',
      px + 80 * Math.cos(a), py + 80 * Math.sin(a), 6);

    // Plato parabólico sobre soporte, motor Stirling y bombilla
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.strokeStyle = '#d9c27a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(-8, 0, 42, -0.95, 0.95);
    ctx.stroke();
    ctx.strokeStyle = '#8a8468';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(32, 0); ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 1;
    D.rect(ctx, '#8a8468', px - 6, py + 4, 12, 52);
    D.rect(ctx, '#6b5a3f', px - 26, py + 54, 52, 10);

    // Motor Stirling: rueda que gira al activarse
    var giro = activado ? tiempo / 90 : 0;
    ctx.save();
    ctx.translate(180, 408);
    D.circulo(ctx, '#8a8468', 0, 0, 22);
    D.circulo(ctx, '#c9b98a', 0, 0, 17);
    ctx.rotate(giro);
    ctx.strokeStyle = '#4a443f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 13); ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 1;
    D.rect(ctx, '#6b5a3f', 158, 430, 44, 8);

    // Bombilla: se enciende al activarse
    var brillo = activado ? (0.75 + 0.2 * Math.sin(tiempo / 200)) : 0.08;
    D.rect(ctx, '#8a8468', 752, 418, 16, 20);
    if (activado) D.circulo(ctx, 'rgba(255, 236, 150, ' + (brillo * 0.35) + ')', 760, 396, 42);
    D.circulo(ctx, 'rgba(250, 232, 150, ' + brillo + ')', 760, 396, 18);
    ctx.strokeStyle = '#d9c27a';
    ctx.beginPath(); ctx.arc(760, 396, 18, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(180, 160, 100, 0.6)';
    ctx.beginPath();
    ctx.moveTo(px + 24, py + 58); ctx.lineTo(200, 430);
    ctx.moveTo(px + 24, py + 58); ctx.lineTo(752, 428);
    ctx.stroke();

    // Botones de flecha (solo durante la orientación) y «Tanca»
    elems.forEach(function (e) {
      if (e.dir) {
        var cx = e.x + e.w / 2, cy = e.y + e.h / 2;
        D.rect(ctx, sobre === e.id ? '#e6cf97' : '#e9dfc0', e.x, e.y, e.w, e.h);
        borde(ctx, '#6a604c', 1.5, e);
        D.poligono(ctx, '#3a342a', [
          cx + 13 * e.dir, cy, cx - 9 * e.dir, cy - 14, cx - 9 * e.dir, cy + 14
        ]);
      }
      boton(ctx, e, sobre);
    });

    // Texto final aprobado, visible 10 segundos antes de volver a la sala
    if (puesto.fase === 'textFinal') {
      D.rect(ctx, 'rgba(18, 20, 26, 0.9)', 140, 414, 640, 66);
      borde(ctx, '#d9c27a', 2, { x: 140, y: 414, w: 640, h: 66 });
      letra(ctx, 16, '#f2ecd8', 'bold');
      var lineas = LPD.lectura.equilibrar(textos.solarCompletat, 62);
      lineas.forEach(function (l, i) { centrar(ctx, l, W / 2, 438 + i * 22); });
    }
  }

  // ---- Puesto de satélites ----

  function dibujarSatelits(ctx, interfaz, puesto, tiempo, elems) {
    var T = P.SATELITS;
    var est = interfaz.estado();
    var colocades = est.minijuegos.satelits.colocades;
    var sobre = interfaz.ui.sobre;
    panelBase(ctx, textos.instruccioSatelits);

    // Mapa infantil ilustrado provisional (sin imágenes externas)
    D.rect(ctx, '#5f6a75', 130, 118, 700, 150);
    D.rect(ctx, '#6d7c74', 130, 118, 700, 150);
    D.rect(ctx, '#8aa4b8', 130, 200, 700, 68);
    ctx.strokeStyle = 'rgba(220, 230, 240, 0.35)';
    ctx.beginPath(); ctx.arc(480, 150, 58, 0.4, 2.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(480, 150, 92, 0.4, 2.7); ctx.stroke();

    // Zona remota: casas pequeñas
    var o = T.puntos.origen;
    D.circulo(ctx, '#7a9a6a', o.x, o.y + 10, 38);
    D.rect(ctx, '#c9b98a', o.x - 22, o.y - 4, 18, 16);
    D.rect(ctx, '#e0d8c0', o.x + 4, o.y - 10, 20, 22);
    D.rect(ctx, '#8a4a3a', o.x - 24, o.y - 10, 22, 7);
    D.rect(ctx, '#8a4a3a', o.x + 2, o.y - 16, 24, 7);
    // Satélite
    var s = T.puntos.satelit;
    D.rect(ctx, '#3f6aa8', s.x - 30, s.y - 8, 18, 16);
    D.rect(ctx, '#3f6aa8', s.x + 12, s.y - 8, 18, 16);
    D.rect(ctx, '#d9c27a', s.x - 10, s.y - 10, 20, 20);
    ctx.strokeStyle = '#d9c27a';
    ctx.beginPath(); ctx.moveTo(s.x, s.y - 10); ctx.lineTo(s.x, s.y - 22); ctx.stroke();
    D.circulo(ctx, '#b5483a', s.x, s.y - 24, 3);
    // Centro médico
    var c = T.puntos.centre;
    D.circulo(ctx, '#7a9a6a', c.x, c.y + 10, 38);
    D.rect(ctx, '#e8ecec', c.x - 24, c.y - 12, 48, 28);
    D.rect(ctx, '#b5483a', c.x - 3, c.y - 6, 6, 16);
    D.rect(ctx, '#b5483a', c.x - 8, c.y - 1, 16, 6);

    // Huecos indicados (línea discontinua) y piezas encajadas con brillo suave
    ['1', '2'].forEach(function (id) {
      var info = T.pecas[id];
      var h = info.hueco;
      var a = id === '1' ? Math.atan2(s.y - o.y, s.x - o.x) : Math.atan2(c.y - s.y, c.x - s.x);
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(a);
      if (colocades[id]) {
        var brillo = 0.2 + 0.12 * Math.sin(tiempo / 260);
        D.rect(ctx, 'rgba(255, 240, 180, ' + brillo + ')', -74, -20, 148, 40);
        D.rect(ctx, info.color, -68, -9, 136, 18);
        D.rect(ctx, '#f4efd9', -68, -4, 10, 8);
        D.rect(ctx, '#f4efd9', 58, -4, 10, 8);
      } else {
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = info.color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-68, -12, 136, 24);
        ctx.setLineDash([]);
      }
      ctx.restore();
    });

    // Bandeja: piezas sin colocar; la arrastrada sigue al puntero
    if (puesto.fase === 'connectar') D.rect(ctx, 'rgba(24, 28, 34, 0.55)', 210, 350, 540, 84);
    elems.forEach(function (e) {
      if (!e.pieza) { boton(ctx, e, sobre); return; }
      var id = e.pieza;
      var p = P.pecaCentro(puesto, id);
      var activa = puesto.arrastrando && puesto.arrastrando.id === id;
      D.rect(ctx, 'rgba(10, 12, 18, 0.35)', p.x - 62 + 3, p.y - 18 + 4, 124, 36);
      D.rect(ctx, activa || sobre === e.id ? '#f2e2ae' : P.SATELITS.pecas[id].color,
        p.x - 62, p.y - 18, 124, 36);
      D.rect(ctx, '#f4efd9', p.x - 62, p.y - 4, 10, 8);
      D.rect(ctx, '#f4efd9', p.x + 52, p.y - 4, 10, 8);
      borde(ctx, '#3a342a', 1.5, { x: p.x - 62, y: p.y - 18, w: 124, h: 36 });
    });

    // Animación sencilla: señal luminosa que recorre la conexión y regreso
    if (puesto.fase === 'senyal') {
      var f = Math.min(1, puesto.t / T.durSenyal);
      var puntos = [o, s, c];
      var total = Math.hypot(s.x - o.x, s.y - o.y) + Math.hypot(c.x - s.x, c.y - s.y);
      var recorrido = f * total;
      var d1 = Math.hypot(s.x - o.x, s.y - o.y);
      var q;
      if (recorrido <= d1) {
        var t1 = recorrido / d1;
        q = { x: o.x + (s.x - o.x) * t1, y: o.y + (s.y - o.y) * t1 };
      } else {
        var t2 = (recorrido - d1) / (total - d1);
        q = { x: s.x + (c.x - s.x) * t2, y: s.y + (c.y - s.y) * t2 };
      }
      ctx.strokeStyle = 'rgba(255, 240, 170, 0.8)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      if (recorrido <= d1) ctx.lineTo(q.x, q.y);
      else { ctx.lineTo(s.x, s.y); ctx.lineTo(q.x, q.y); }
      ctx.stroke();
      D.circulo(ctx, 'rgba(255, 244, 190, 0.35)', q.x, q.y, 22);
      D.circulo(ctx, '#fff7cf', q.x, q.y, 8);
    }
  }

  function dibujar(ctx, interfaz, tiempo) {
    var puesto = interfaz.ui.puesto;
    if (!puesto) return;
    var elems = interfaz.elementosPuesto();
    if (puesto.id === 'solar') dibujarSolar(ctx, interfaz, puesto, tiempo, elems);
    else if (puesto.id === 'satelits') dibujarSatelits(ctx, interfaz, puesto, tiempo, elems);
  }

  LPD.renderPuestos = { dibujar: dibujar };
})(typeof window !== 'undefined' ? window : global);
