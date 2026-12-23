(function (global) {
  'use strict';
  // Dibujo del cine (Chat 8): la sala se oscurece y el vídeo ocupa toda la
  // pantalla, con líneas suaves y ruido de pantalla antigua por código. El
  // fotograma lo da so.js; mientras no haya (cargando, o falta el archivo) se ve
  // un marcador sin texto, con su avance abajo. Sin lógica: solo lee
  // `interfaz.ui.video` y los ajustes.
  var LPD = global.LPD = global.LPD || {};
  var textos = LPD.textos;
  var D = LPD.dibujos;

  var W = 960;
  var H = 540;
  var DUR_FOSC = 700;          // ms: la sala se oscurece antes de verse el vídeo
  var DUR_INSTRUCCIO = 5000;   // ms: la indicación se ve al inicio (y al mantener la barra)

  function discontinuo(ctx, r, trazo) {
    ctx.setLineDash(trazo);
    ctx.strokeStyle = 'rgba(240, 220, 150, 0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
  }

  // El vídeo (16:9, como el canvas) y, si hace falta, el rótulo que no debe verse aún.
  function fotograma(ctx, imatge, seg) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(imatge, 0, 0, W, H);
    var tapar = LPD.audio.VIDEO.tapar;
    if (tapar && seg >= tapar.de && seg < tapar.a) D.rect(ctx, '#000000', 0, tapar.y, W, H - tapar.y);
  }
  function marcador(ctx, video) {
    D.rect(ctx, '#22262c', 0, 0, W, H);
    discontinuo(ctx, { x: 40, y: 40, w: W - 80, h: H - 80 }, [12, 10]);
    D.dibujar(ctx, 'pellicula', W / 2, 220, 3.2, null);
    D.rect(ctx, '#3f454e', 40, H - 26, W - 80, 6);
    D.rect(ctx, '#e9c64a', 40, H - 26, (W - 80) * Math.min(1, video.t / video.duracio), 6);
  }

  // Pantalla antigua encima, y los subtítulos.
  function pantalla(ctx, video, tiempo, subtitols, avis) {
    var imatge = LPD.so && LPD.so.imatgeVideo();
    if (imatge) fotograma(ctx, imatge, video.t / 1000);
    else marcador(ctx, video);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (var y = 3; y < H; y += 4) ctx.fillRect(0, y, W, 1);
    // Ruido: motas que cambian de sitio unas doce veces por segundo.
    var paso = Math.floor(tiempo / 80);
    ctx.fillStyle = 'rgba(240, 240, 230, 0.2)';
    for (var i = 0; i < 70; i++) {
      ctx.fillRect(Math.abs(Math.sin(i * 12.99 + paso) * 43758.5) % W, Math.abs(Math.sin(i * 78.23 + paso) * 12543.2) % H, 2, 2);
    }
    // Abajo del todo, o por encima de la indicación de salto si se está viendo.
    if (subtitols && imatge) LPD.render.dibujarLinia(ctx, LPD.audio.VIDEO.id, video.t / 1000, avis ? 366 : H - 66);
  }

  // Indicación aprobada para saltar.
  function indicacio(ctx) {
    var r = { x: W / 2 - 300, y: 424, w: 600, h: 60 };
    D.rect(ctx, 'rgba(8, 10, 16, 0.92)', r.x, r.y, r.w, r.h);
    ctx.strokeStyle = 'rgba(240, 220, 150, 0.7)';
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.font = '16px monospace';
    ctx.fillStyle = '#f2ecd8';
    LPD.lectura.equilibrar(textos.saltarVideo, 58).forEach(function (l, i) {
      ctx.fillText(l, W / 2 - ctx.measureText(l).width / 2, r.y + 26 + i * 22);
    });
  }

  function dibujar(ctx, interfaz, tiempo) {
    var video = interfaz.ui.video;
    var avis = video.t < DUR_INSTRUCCIO || video.espai;
    if (video.t < DUR_FOSC) D.rect(ctx, 'rgba(6, 5, 8, ' + (video.t / DUR_FOSC).toFixed(3) + ')', 0, 0, W, H);
    else pantalla(ctx, video, tiempo, interfaz.ajustes().subtitols, avis);
    if (avis) indicacio(ctx);
  }

  LPD.renderCine = { dibujar: dibujar };
})(typeof window !== 'undefined' ? window : global);
