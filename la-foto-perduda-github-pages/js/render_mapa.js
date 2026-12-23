(function (global) {
  'use strict';
  // Dibujo del plano (Chat 5): papel y trazos a mano, provisional (Chat 10).
  // Solo dibuja lo que devuelve mapa.elementos.
  var LPD = global.LPD = global.LPD || {};

  var TINTA = '#3a342a';
  var AZUL = '#1f6fc4';
  var NEGRO = '#15130f';

  // Aguada de cada sala (los colores de sus paredes, muy claros).
  var AGUADAS = {
    vestibulo: '#d9cba8', pasillo: '#e0d5b8', cine: '#dba9a4', banys: '#cfdcdc', infancia: '#c3d0ad',
    nasa: '#b3c0dc', solar: '#ead98f', satelits: '#c5d0d9', arxiu: '#d2d0c6', despacho: '#dcc7a6',
    sala_tecnica: '#cccfcf', sala_secreta: '#e6c9a0'
  };

  // Números repetibles a partir de un texto: el trazo no tiembla entre frames.
  function azar(semilla) {
    var h = 2166136261;
    for (var i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
    return function () {
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  }

  // Línea «a mano» entre dos puntos del plano, con dos pasadas de lápiz.
  function trazo(ctx, a, b, semilla, p) {
    var r = azar(semilla);
    var largo = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
    var n = Math.max(2, Math.round(largo / 24));
    for (var pasada = 0; pasada < 2; pasada++) {
      ctx.beginPath();
      for (var i = 0; i <= n; i++) {
        var t = i / n;
        var ext = i === 0 ? -1.6 * r() : i === n ? 1.6 * r() : 0;   // las esquinas se cruzan un poco
        var q = p(a.x + (b.x - a.x) * t + (b.x - a.x) / largo * ext + (r() - 0.5) * 1.8,
          a.y + (b.y - a.y) * t + (b.y - a.y) / largo * ext + (r() - 0.5) * 1.8);
        if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
    }
  }

  function partir(texto, max) {
    var lineas = [''];
    texto.split(' ').forEach(function (pal) {
      var ult = lineas[lineas.length - 1];
      if (ult && (ult + ' ' + pal).length > max) lineas.push(pal);
      else lineas[lineas.length - 1] = ult ? ult + ' ' + pal : pal;
    });
    return lineas;
  }

  function centrado(ctx, texto, x, y) { ctx.fillText(texto, x - ctx.measureText(texto).width / 2, y); }

  function sala(ctx, s, z, p) {
    var a = p(s.x, s.y);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = AGUADAS[s.id] || '#ddd2b4';
    ctx.fillRect(a.x + 2 * z, a.y + 2 * z, (s.w - 3) * z, (s.h - 3) * z);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = TINTA;
    ctx.lineWidth = 1 + 0.5 * z;
    var e = [{ x: s.x, y: s.y }, { x: s.x + s.w, y: s.y }, { x: s.x + s.w, y: s.y + s.h }, { x: s.x, y: s.y + s.h }];
    for (var i = 0; i < 4; i++) trazo(ctx, e[i], e[(i + 1) % 4], s.id + i, p);
  }

  function nombre(ctx, s, z, p) {
    var tam = Math.round(14 * Math.min(1.5, 0.75 + z / 4));
    var lineas = partir(s.nombre, Math.max(8, Math.floor((s.w - 8) * z / (tam * 0.61))));
    var c = p(s.x + s.w / 2, s.y + s.h / 2);
    ctx.font = 'bold ' + tam + 'px monospace';
    ctx.fillStyle = TINTA;
    // El nombre va por encima del centro, donde se marca la sala actual.
    lineas.forEach(function (l, i) { centrado(ctx, l, c.x, c.y - 14 - (lineas.length - 1 - i) * (tam + 2)); });
  }

  // Abierta: azul, con la hoja girada. Cerrada: negra y maciza. Se distinguen
  // también por la forma, no solo por el color.
  function puerta(ctx, x, y, vertical, abierta, z, marcada) {
    var l = 13 * Math.min(z, 2);
    ctx.save();
    ctx.translate(x, y);
    if (vertical) ctx.rotate(Math.PI / 2);
    if (marcada) {
      ctx.fillStyle = 'rgba(255, 196, 40, 0.55)';
      ctx.beginPath(); ctx.arc(0, 0, l + 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#f6efda';
    ctx.fillRect(-l, -4 - z, l * 2, 8 + 2 * z);
    if (abierta) {
      ctx.strokeStyle = AZUL;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(-l, 0, l * 2, -Math.PI / 3, 0); ctx.stroke();
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(-l, 0); ctx.lineTo(-l + Math.cos(Math.PI / 3) * l * 2, -Math.sin(Math.PI / 3) * l * 2); ctx.stroke();
      ctx.fillStyle = AZUL;
      ctx.fillRect(-l - 3, -4, 6, 8);
      ctx.fillRect(l - 3, -4, 6, 8);
    } else {
      ctx.fillStyle = NEGRO;
      ctx.fillRect(-l - 3, -4.5, l * 2 + 6, 9);
    }
    ctx.lineWidth = 1;
    ctx.restore();
  }

  function flechaSalida(ctx, c, texto) {
    ctx.strokeStyle = '#a3372b';
    ctx.fillStyle = '#a3372b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(c.x - 10, c.y); ctx.lineTo(c.x - 26, c.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x - 24, c.y - 7); ctx.lineTo(c.x - 36, c.y); ctx.lineTo(c.x - 24, c.y + 7); ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(texto, c.x - 6 - ctx.measureText(texto).width, c.y + 26);
  }

  function punto(ctx, x, y, r) {
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d23a2e';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  function dibujar(ctx, elems, vista, area, op) {
    op = op || {};
    var z = vista.zoom;
    function p(x, y) { return LPD.mapa.aPantalla(vista, area, x, y); }
    ctx.save();
    ctx.beginPath(); ctx.rect(area.x, area.y, area.w, area.h); ctx.clip();
    elems.salas.forEach(function (s) { sala(ctx, s, z, p); });
    elems.puertas.forEach(function (d) {
      var c = p(d.x, d.y);
      puerta(ctx, c.x, c.y, d.vertical, d.abierta, z, op.puerta === d.id);
      if (d.salida) flechaSalida(ctx, c, LPD.textos.mapaSortida);
    });
    elems.salas.forEach(function (s) { nombre(ctx, s, z, p); });
    if (elems.aqui) { var c = p(elems.aqui.x, elems.aqui.y); punto(ctx, c.x, c.y + 6, 7); }
    // Etiqueta de la puerta elegida
    elems.puertas.forEach(function (d) { if (op.puerta === d.id) etiqueta(ctx, p(d.x, d.y), d.texto, area); });
    ctx.restore();
  }

  function etiqueta(ctx, c, texto, area) {
    var lineas = partir(texto, 27);
    ctx.font = '14px monospace';
    var ancho = 0;
    lineas.forEach(function (l) { ancho = Math.max(ancho, ctx.measureText(l).width); });
    var w = ancho + 20;
    var h = lineas.length * 18 + 12;
    var x = Math.max(area.x + 4, Math.min(area.x + area.w - w - 4, c.x - w / 2));
    var y = c.y + 26 + h > area.y + area.h - 4 ? c.y - 26 - h : c.y + 26;
    ctx.fillStyle = 'rgba(30, 24, 16, 0.25)';
    ctx.fillRect(x + 3, y + 3, w, h);
    ctx.fillStyle = '#fffbe9';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = TINTA;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = TINTA;
    lineas.forEach(function (l, i) { ctx.fillText(l, x + 10, y + 20 + i * 18); });
  }

  LPD.renderMapa = { dibujar: dibujar, puerta: puerta, punto: punto, partir: partir, AZUL: AZUL, NEGRO: NEGRO };
})(typeof window !== 'undefined' ? window : global);
