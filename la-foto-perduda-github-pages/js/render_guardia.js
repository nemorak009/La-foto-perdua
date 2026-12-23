(function (global) {
  'use strict';
  // Dibujo PROVISIONAL del guardia y los escondites (Chat 4). El pixel art es
  // Chat 10. Solo lee el estado; la lógica está en guardia.js.
  var LPD = global.LPD = global.LPD || {};

  var SUELO = 470;
  var DUR_DEMORA = 1200;   // ms que la cámara se queda en la puerta tras irse el guardia

  // Luces amarillas de aviso, independientes de las lámparas generales. Las que están
  // sobre una puerta van por encima de su rótulo (render.js).
  var LUCES = {
    infancia: [{ x: 60, y: 250 }, { x: 880, y: 200 }],
    sala_tecnica: [{ x: 60, y: 250 }, { x: 880, y: 200 }],
    pasillo: [{ x: 200, y: 210 }, { x: 520, y: 210 }, { x: 840, y: 210 }, { x: 1160, y: 210 }, { x: 1460, y: 250 }]
  };

  var vista = { sala: null, x: 0, fuente: null, suavizando: false, guardiaX: null, hasta: 0 };

  // Cámara: sigue a la protagonista; mientras está escondida sigue al guardia
  // para que se vea su ronda y su salida también en el pasillo largo.
  function camara(estado, sala, tiempo, camaraDe) {
    var enc = estado.encuentro;
    var sigue = null;
    if (estado.escondida && enc && enc.guardia && (enc.fase === 'ronda' || enc.fase === 'salida')) {
      sigue = enc.guardia.x;
      vista.guardiaX = sigue;
      vista.hasta = tiempo + DUR_DEMORA;
    } else if (estado.escondida && !enc && vista.guardiaX !== null && vista.sala === sala.id && tiempo < vista.hasta) {
      sigue = vista.guardiaX;   // un momento más en la puerta (se ve la llave caída)
    }
    var destino = camaraDe({ x: sigue !== null ? sigue : estado.x }, sala);
    var fuente = sigue !== null ? 'guardia' : 'protagonista';
    if (vista.sala !== sala.id) {
      vista = { sala: sala.id, x: destino, fuente: fuente, suavizando: false, guardiaX: sigue, hasta: vista.hasta };
    }
    if (fuente !== vista.fuente) { vista.fuente = fuente; vista.suavizando = true; }
    if (vista.suavizando) {
      vista.x += (destino - vista.x) * 0.12;
      if (Math.abs(destino - vista.x) < 3) { vista.x = destino; vista.suavizando = false; }
    } else {
      vista.x = destino;
    }
    return vista.x;
  }

  function circulo(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function luces(ctx, estado, sala, tiempo) {
    var lista = LUCES[sala.id];
    if (!lista) return;
    var encendida = LPD.guardia.lucesEncendidas(estado) && estado.encuentro.sala === sala.id;
    var pulso = 0.5 + 0.5 * Math.sin(tiempo / 160);
    lista.forEach(function (l) {
      if (encendida) {
        ctx.fillStyle = 'rgba(255, 205, 40, ' + (0.10 + 0.10 * pulso).toFixed(3) + ')';
        circulo(ctx, l.x, l.y, 46);
        ctx.fillStyle = 'rgba(255, 215, 60, ' + (0.22 + 0.18 * pulso).toFixed(3) + ')';
        circulo(ctx, l.x, l.y, 24);
      }
      ctx.fillStyle = '#3a3228';
      ctx.fillRect(l.x - 12, l.y - 14, 24, 8);
      ctx.fillStyle = encendida ? '#ffd23a' : '#6b6040';
      circulo(ctx, l.x, l.y, 9);
    });
  }

  // La puerta se ve abierta mientras el guardia está en ella (entra o sale).
  function guardiaEnPuerta(estado, sala, x) {
    var enc = estado.encuentro;
    return !!(enc && enc.guardia && enc.sala === sala.id &&
      enc.guardia.puertaX === x && Math.abs(enc.guardia.x - x) <= 40);
  }

  function puertaAbierta(ctx, estado, sala) {
    var enc = estado.encuentro;
    if (!enc || !enc.guardia || !guardiaEnPuerta(estado, sala, enc.guardia.puertaX)) return;
    var x = enc.guardia.puertaX;
    ctx.fillStyle = '#14100d';
    ctx.fillRect(x - 35, SUELO - 120, 70, 120);
    ctx.fillStyle = '#5a4636';
    ctx.fillRect(x - 35, SUELO - 120, 12, 120);
  }

  function guardia(ctx, estado) {
    var enc = estado.encuentro;
    if (!enc || !enc.guardia || enc.sala !== estado.sala) return;
    var g = enc.guardia;
    var x = g.x;
    var d = g.dir;
    var alcance = LPD.guardia.ALCANCE;
    var saliendo = enc.fase === 'salida';

    ctx.save();
    if (saliendo) ctx.globalAlpha = Math.max(0, 1 - enc.t / LPD.guardia.DUR_SALIDA);

    if (!saliendo) {
      // Haz: cubre en el suelo exactamente la distancia a la que la descubre.
      ctx.fillStyle = 'rgba(255, 230, 130, 0.22)';
      ctx.beginPath();
      ctx.moveTo(x + d * 16, SUELO - 38);
      ctx.lineTo(x + d * alcance, SUELO - 70);
      ctx.lineTo(x + d * alcance, SUELO);
      ctx.lineTo(x + d * 30, SUELO);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 230, 130, 0.7)';
      ctx.fillRect(d > 0 ? x : x - alcance, SUELO - 3, alcance, 3);
    }

    var paso = enc.fase === 'ronda' ? Math.sin(x / 9) * 6 : 0;
    var py = SUELO - 66;
    ctx.fillStyle = '#141b26';
    ctx.fillRect(x - 10 + paso, py + 44, 8, 22);
    ctx.fillRect(x + 2 - paso, py + 44, 8, 22);
    ctx.fillStyle = '#26354d';
    ctx.fillRect(x - 13, py + 15, 26, 31);
    ctx.fillStyle = '#c8956c';
    ctx.fillRect(x - 9, py, 18, 16);
    ctx.fillStyle = '#141b26';
    ctx.fillRect(x - 11, py - 5, 22, 7);
    ctx.fillRect(x + (d > 0 ? 4 : -16), py, 12, 3);        // visera
    ctx.fillRect(x + (d > 0 ? 3 : -6), py + 6, 3, 3);      // ojo
    ctx.fillStyle = '#d9c27a';
    ctx.fillRect(x + (d > 0 ? 8 : -20), py + 26, 12, 6);   // linterna

    if (enc.fase === 'capturada') {
      ctx.font = 'bold 28px monospace';
      ctx.fillStyle = '#ffd23a';
      ctx.fillText('!', x - 8, py - 14);
    }
    ctx.restore();
  }

  // Escondida: solo se le ven los ojos dentro del escondite.
  function escondida(ctx, estado) {
    var x = estado.escondida.x;
    var y = estado.escondida.id.indexOf('armario') >= 0 ? SUELO - 70 : SUELO - 20;
    ctx.fillStyle = 'rgba(8, 6, 4, 0.75)';
    ctx.fillRect(x - 20, y - 8, 40, 18);
    ctx.fillStyle = '#f2ecd8';
    ctx.fillRect(x - 9, y - 2, 6, 4);
    ctx.fillRect(x + 4, y - 2, 6, 4);
    ctx.fillStyle = '#20180f';
    ctx.fillRect(x - 7 + (estado.dir > 0 ? 1 : -1), y - 1, 2, 2);
    ctx.fillRect(x + 6 + (estado.dir > 0 ? 1 : -1), y - 1, 2, 2);
  }

  function centrado(ctx, texto, cx, y) {
    ctx.fillText(texto, cx - ctx.measureText(texto).width / 2, y);
  }

  // Elementos fijos en pantalla: cuenta atrás, fundido al descubrirla y tutorial.
  function hud(ctx, estado, tiempo, W, H) {
    var enc = estado.encuentro;
    if (!enc || enc.sala !== estado.sala) return;
    if (enc.fase === 'aviso') {
      var seg = String(Math.max(1, Math.ceil((LPD.guardia.DUR_AVISO - enc.t) / 1000)));
      ctx.fillStyle = 'rgba(8, 10, 16, 0.85)';
      ctx.fillRect(W / 2 - 30, 12, 60, 50);
      ctx.strokeStyle = '#ffd23a';
      ctx.lineWidth = 2;
      ctx.strokeRect(W / 2 - 30, 12, 60, 50);
      ctx.lineWidth = 1;
      ctx.fillStyle = '#ffd23a';
      ctx.font = 'bold 32px monospace';
      centrado(ctx, seg, W / 2, 49);
    } else if (enc.fase === 'capturada') {
      var a = Math.max(0, Math.min(0.75, (enc.t - 700) / 600));
      if (a > 0) {
        ctx.fillStyle = 'rgba(0, 0, 0, ' + a.toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
    } else if (enc.fase === 'tutorial' && enc.tutorial) {
      var t = enc.tutorial;
      var alto = t.pensamiento ? 150 : 110;
      var y = 120;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(8, 10, 16, 0.94)';
      ctx.fillRect(W / 2 - 360, y, 720, alto);
      ctx.strokeStyle = 'rgba(240, 220, 150, 0.8)';
      ctx.strokeRect(W / 2 - 360, y, 720, alto);
      var ty = y + 40;
      if (t.pensamiento) {
        ctx.fillStyle = '#f2ecd8';
        ctx.font = 'italic 18px monospace';
        centrado(ctx, t.pensamiento, W / 2, ty);
        ty += 40;
      }
      ctx.fillStyle = '#ffd23a';
      ctx.font = 'bold 17px monospace';
      centrado(ctx, t.aviso, W / 2, ty);
      // Tecla E (sin texto añadido): pulsarla cierra el tutorial.
      var k = y + alto - 36;
      ctx.fillStyle = enc.t >= LPD.guardia.DUR_MIN_TUTORIAL && Math.sin(tiempo / 250) > -0.3 ? '#f2e8c8' : '#8a8468';
      ctx.fillRect(W / 2 - 13, k, 26, 26);
      ctx.fillStyle = '#14100d';
      ctx.font = 'bold 17px monospace';
      centrado(ctx, 'E', W / 2, k + 19);
    }
  }

  LPD.renderGuardia = {
    LUCES: LUCES, camara: camara, luces: luces, puertaAbierta: puertaAbierta, guardiaEnPuerta: guardiaEnPuerta,
    guardia: guardia, escondida: escondida, hud: hud
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LPD.renderGuardia;
})(typeof window !== 'undefined' ? window : global);
