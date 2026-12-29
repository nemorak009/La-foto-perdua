(function (global) {
  'use strict';
  // Dibujo de la interfaz (Chat 5): carpeta, lecturas, confirmaciones y avisos.
  // PROVISIONAL (el acabado visual es del Chat 10) y sin lógica: todo sale de
  // `interfaz.ui` y de los mismos rectángulos que usa el ratón.
  // `SECCIONES[id](ctx, interfaz, datos, elems, foco)` pinta cada sección; los
  // El Chat 6 sustituyó `fotografia` (y añadió la salida/cinemática); el Chat 8
  // sustituirá `walkman`.
  var LPD = global.LPD = global.LPD || {};
  var textos = LPD.textos;
  var D = LPD.dibujos;

  var W = 960;
  var H = 540;
  var LOMO = 480;
  var IZQ = { x: 34, y: 44, w: 444, h: 478 };
  var DER = { x: 482, y: 44, w: 444, h: 478 };
  var HOJA = { x: 170, y: 22, w: 620, h: 496 };

  var PAPEL = '#f3ebd3';
  var TINTA = '#3a342a';
  var SUAVE = '#6a604c';
  var ACENTO = '#8a3b2a';
  var HUECO = '#cbbd97';   // siluetas y contornos de lo que falta
  var FOCO = '#c98a1b';

  // Imágenes de los carteles (Drive de la usuaria). En la versión de un solo
  // HTML vienen incrustadas (LPD_IMATGES); en el sitio, desde la carpeta.
  var IMAGENES = {};
  ['cartel_estudis', 'cartel_tecnologia', 'cartel_energia', 'panel_nasa', 'panel_satelits', 'cartel_origens'].forEach(function (id) {
    IMAGENES[id] = new global.Image();
    var fileName = id === 'cartel_origens' ? 'cartel_origen' : id;
    var arxiu = 'assets/cartells/' + fileName + '.jpg';
    IMAGENES[id].src = (global.LPD_IMATGES && global.LPD_IMATGES[arxiu]) || arxiu;
  });

  // ---- Piezas comunes ----

  function letra(ctx, tam, color, estilo) {
    ctx.font = (estilo ? estilo + ' ' : '') + tam + 'px monospace';
    ctx.fillStyle = color;
  }
  function centrar(ctx, t, x, y) { ctx.fillText(t, x - ctx.measureText(t).width / 2, y); }
  function derecha(ctx, t, x, y) { ctx.fillText(t, x - ctx.measureText(t).width, y); }
  function borde(ctx, color, grosor, r) {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
    ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.lineWidth = 1;
  }
  function discontinuo(ctx, r) {
    ctx.setLineDash([6, 5]);
    borde(ctx, HUECO, 2, r);
    ctx.setLineDash([]);
  }
  function resalte(ctx, r) {
    D.rect(ctx, 'rgba(201, 138, 27, 0.16)', r.x, r.y, r.w, r.h);
    borde(ctx, FOCO, 2, r);
  }
  function velo(ctx, alfa) { D.rect(ctx, 'rgba(8, 9, 14, ' + alfa + ')', 0, 0, W, H); }

  // Papel con sombra y una segunda hoja asomando.
  function papel(ctx, r) {
    D.rect(ctx, 'rgba(20, 14, 6, 0.35)', r.x + 5, r.y + 6, r.w, r.h);
    D.rect(ctx, '#ddd2b2', r.x + 2, r.y + 2, r.w, r.h);
    D.rect(ctx, PAPEL, r.x, r.y, r.w, r.h);
  }

  function boton(ctx, e, interfaz) {
    var vivo = !e.apagado;
    ctx.globalAlpha = vivo ? 1 : 0.3;
    D.rect(ctx, vivo && interfaz.ui.sobre === e.id ? '#e6cf97' : '#e9dfc0', e.x, e.y, e.w, e.h);
    borde(ctx, SUAVE, 1.5, e);
    var cx = e.x + e.w / 2;
    var cy = e.y + e.h / 2;
    if (e.flecha) D.poligono(ctx, TINTA, [cx + 7 * e.flecha, cy, cx - 5 * e.flecha, cy - 8, cx - 5 * e.flecha, cy + 8]);
    else { letra(ctx, 15, TINTA, 'bold'); centrar(ctx, e.texto, cx, cy + 5); }
    ctx.globalAlpha = 1;
  }

  // Líneas de lectura.componer: listas de palabras { t, n } (n = negrita).
  function lineas(ctx, ls, x, y, tam, alto) {
    ls.forEach(function (linea, i) {
      var px = x;
      linea.forEach(function (p) {
        letra(ctx, tam, TINTA, p.n ? 'bold' : '');
        ctx.fillText(p.t, px, y + i * alto);
        px += ctx.measureText(p.t + ' ').width;
      });
    });
  }
  function centradas(ctx, texto, max, x, y, alto) {
    LPD.lectura.equilibrar(texto, max).forEach(function (l, i) { centrar(ctx, l, x, y + i * alto); });
  }

  // Nombre con franjas negras; cada letra conserva su posición.
  function nombreTachado(ctx, nom, x, y, tam) {
    letra(ctx, tam, TINTA, 'bold');
    var a = ctx.measureText('M').width;
    // Tramos seguidos de franja o de letra: ['M', '██', ' J', '██', 'i', '███'].
    var i = 0;
    nom.match(/█+|[^█]+/g).forEach(function (t) {
      if (t[0] === '█') D.rect(ctx, '#15130f', x + i * a - 0.5, y - tam * 0.84, t.length * a + 1, tam * 1.1);
      else { ctx.fillStyle = TINTA; ctx.fillText(t, x + i * a, y); }
      i += t.length;
    });
  }
  function anchoNombre(ctx, nom, tam) { letra(ctx, tam, TINTA, 'bold'); return nom.length * ctx.measureText('M').width; }

  function cabecera(ctx, texto) {
    letra(ctx, 21, TINTA, 'bold');
    ctx.fillText(texto, 58, 81);
    D.rect(ctx, ACENTO, 58, 89, 46, 3);
  }

  // Objeto nuevo, aún sin mirar: punto rojo con un destello (sin texto). Con `n`,
  // cuántos hay en esa sección.
  function marcaNuevo(ctx, x, y, r, n) {
    D.circulo(ctx, 'rgba(58, 30, 16, 0.3)', x + 0.8, y + 1.4, r + 1.6);
    D.circulo(ctx, '#fffaf0', x, y, r + 1.6);
    D.circulo(ctx, '#c5352a', x, y, r);
    if (n) { letra(ctx, 14, '#fffaf0', 'bold'); centrar(ctx, String(n), x, y + 5); return; }
    if (r < 6) return;
    var k = r * 0.72;
    var q = r * 0.2;
    D.poligono(ctx, '#fffaf0', [x, y - k, x + q, y - q, x + k, y, x + q, y + q, x, y + k, x - q, y + q, x - k, y, x - q, y - q]);
  }
  // En la esquina superior derecha de `r`, si `id` es nuevo.
  function siNuevo(ctx, interfaz, id, r) { if (interfaz.esNuevo(id)) marcaQueSeVa(ctx, interfaz, id, r.x + r.w - 3, r.y + 3, 9); }
  function marcaQueSeVa(ctx, interfaz, id, x, y, r) {
    var antes = ctx.globalAlpha;
    ctx.globalAlpha = antes * interfaz.visibilidadNuevo(id);
    marcaNuevo(ctx, x, y, r);
    ctx.globalAlpha = antes;
  }

  // ---- Secciones de la carpeta ----

  var SECCIONES = {};

  SECCIONES.index = function (ctx, interfaz, d, elems, foco) {
    cabecera(ctx, textos.menu.index);
    elems.forEach(function (e, i) {
      if (e === foco) {
        D.rect(ctx, 'rgba(201, 138, 27, 0.2)', e.x, e.y, e.w, e.h);
        D.poligono(ctx, ACENTO, [e.x + 9, e.y + 8, e.x + 19, e.y + 15.5, e.x + 9, e.y + 23]);
      }
      if (i === 1 || i === elems.length - 1) D.rect(ctx, HUECO, e.x, e.y - 1.5, e.w, 1);
      letra(ctx, 17, TINTA, e === foco ? 'bold' : '');
      ctx.fillText(e.texto, e.x + 30, e.y + 21);
      var n = interfaz.nuevos(e.id).length;
      if (n) marcaNuevo(ctx, e.x + e.w - 22, e.y + 15.5, 10, n);
    });
  };

  // Miniatura de un documento: papel con el nombre tachado y renglones.
  function miniatura(ctx, r, id) {
    var doc = textos.documents[id];
    D.rect(ctx, 'rgba(20, 14, 6, 0.25)', r.x + 3, r.y + 4, r.w, r.h);
    D.rect(ctx, '#fffaf0', r.x, r.y, r.w, r.h);
    borde(ctx, '#a89a72', 1, r);
    var m = r.w * 0.1;
    var tam = (r.w - 2 * m) / doc.nom.length / 0.62;
    nombreTachado(ctx, doc.nom, r.x + m, r.y + m + tam, tam);
    var paso = r.h * 0.085;
    for (var y = r.y + m + tam * 1.9, i = 0; y < r.y + r.h - m; y += paso, i++) {
      D.rect(ctx, '#b9ae90', r.x + m, y, (r.w - 2 * m) * (i % 5 === 4 ? 0.55 : 1), Math.max(1.5, paso * 0.28));
    }
  }
  function interrogante(ctx, r, tam) {
    discontinuo(ctx, r);
    letra(ctx, tam, '#8d8060', 'bold');
    centrar(ctx, textos.noTrobat, r.x + r.w / 2, r.y + r.h / 2 + tam * 0.35);
  }

  SECCIONES.documents = function (ctx, interfaz, d, elems, foco) {
    cabecera(ctx, textos.menu.documents);
    elems.forEach(function (e) {
      if (!e.doc) { boton(ctx, e, interfaz); return; }
      var hallado = interfaz.hallado(e.doc);
      if (d.abierto) {   // lista a la izquierda, junto al texto
        if (e.doc === d.abierto) D.rect(ctx, 'rgba(201, 138, 27, 0.2)', e.x, e.y, e.w, e.h);
        if (e === foco) resalte(ctx, e);
        var p = { x: e.x + 14, y: e.y + 8, w: 52, h: 68 };
        if (!hallado) { interrogante(ctx, p, 30); return; }
        miniatura(ctx, p, e.doc);
        siNuevo(ctx, interfaz, e.doc, p);
        letra(ctx, 15, TINTA, e.doc === d.abierto ? 'bold' : '');
        LPD.lectura.partir(textos.documents[e.doc].titol, 32).forEach(function (l, i, todas) {
          ctx.fillText(l, e.x + 84, e.y + 47 - (todas.length - 1) * 9 + i * 19);
        });
        return;
      }
      if (e === foco) resalte(ctx, e);
      var hoja = { x: e.x + 62, y: e.y + 18, w: 176, h: 232 };
      if (!hallado) { interrogante(ctx, hoja, 84); return; }
      miniatura(ctx, hoja, e.doc);
      siNuevo(ctx, interfaz, e.doc, hoja);
      letra(ctx, 16, TINTA, 'bold');
      centradas(ctx, textos.documents[e.doc].titol, 28, e.x + e.w / 2, e.y + 282, 21);
    });
    if (!d.abierto) return;
    var doc = textos.documents[d.abierto];
    var x = DER.x + 20;
    letra(ctx, 18, TINTA, 'bold');
    ctx.fillText(doc.titol, x, 80);
    nombreTachado(ctx, doc.nom, x, 112, 22);
    lineas(ctx, interfaz.paginasDocumento(d.abierto)[d.pagina], x, 146, 15, 19);
  };

  SECCIONES.colleccionables = function (ctx, interfaz, d, elems, foco) {
    cabecera(ctx, textos.menu.colleccionables);
    elems.forEach(function (e) {
      var hallado = interfaz.hallado(e.id);
      if (hallado) { D.rect(ctx, '#fbf5e2', e.x, e.y, e.w, e.h); borde(ctx, '#a89a72', 1, e); } else discontinuo(ctx, e);
      if (e === foco || e.id === d.ampliado) resalte(ctx, e);
      D.dibujar(ctx, e.id, e.x + e.w / 2, e.y + e.h / 2, 2.3, hallado ? null : HUECO);
      if (hallado) siNuevo(ctx, interfaz, e.id, e);
    });
    if (!d.ampliado) return;
    var datos = textos.colleccionables[d.ampliado];
    var cx = DER.x + DER.w / 2;
    D.dibujar(ctx, d.ampliado, cx, 214, 5.6);
    letra(ctx, 21, TINTA, 'bold');
    centrar(ctx, datos.nom, cx, 372);
    letra(ctx, 16, TINTA);
    centradas(ctx, datos.descripcio, 38, cx, 406, 23);
  };

  // Lista de objetos con dibujo y nombre (secretos, llaves y tarjetas, cassettes).
  function fila(ctx, i, dibujo, nombre, alto) {
    var y = 100 + i * alto;
    D.rect(ctx, '#fbf5e2', 58, y, 396, alto - 14);
    borde(ctx, '#a89a72', 1, { x: 58, y: y, w: 396, h: alto - 14 });
    D.dibujar(ctx, dibujo, 116, y + alto / 2 - 7, Math.min(2.2, (alto - 26) / 40));
    letra(ctx, 17, TINTA, 'bold');
    ctx.fillText(nombre, 176, y + alto / 2 - 1);
    return { x: 58, y: y, w: 396, h: alto - 14 };
  }

  SECCIONES.secrets = function (ctx, interfaz) {
    cabecera(ctx, textos.menu.secrets);
    interfaz.secretos().forEach(function (id, i) { siNuevo(ctx, interfaz, id, fila(ctx, i, id, textos.secrets[id], 118)); });
  };

  SECCIONES.claus = function (ctx, interfaz) {
    cabecera(ctx, textos.menu.claus);
    var halladas = Object.keys(textos.claus).filter(interfaz.hallado);
    halladas.forEach(function (id, i) { siNuevo(ctx, interfaz, id, fila(ctx, i, id, textos.claus[id], 118)); });
    if (!halladas.length) { letra(ctx, 16, SUAVE); LPD.lectura.partir(textos.clausBuit, 40).forEach(function (l, i) { ctx.fillText(l, 58, 128 + i * 23); }); }
  };

  // Chat 8: selección de cinta a la izquierda y reproductor Walkman a la
  // derecha, dibujado por código: tiempo transcurrido, duración, los botones
  // aprobados y, si están activados, los subtítulos de lo que suena.
  function formatoTiempo(seg) {
    seg = Math.max(0, Math.floor(seg || 0));
    return Math.floor(seg / 60) + ':' + ('0' + (seg % 60)).slice(-2);
  }
  SECCIONES.walkman = function (ctx, interfaz, d, elems, foco) {
    cabecera(ctx, textos.menu.walkman);
    if (interfaz.hallado('walkman') && interfaz.esNuevo('walkman')) marcaQueSeVa(ctx, interfaz, 'walkman', 166, 74, 9);   // el aparato en sí
    var A = LPD.audio;
    A.CASSETS.forEach(function (c, i) {
      var e = elems.filter(function (x) { return x.cass === c.id; })[0];
      if (interfaz.hallado(c.id)) fila(ctx, i, 'casset', textos.cassets[c.id], 98);
      else interrogante(ctx, e, 34);
      if (d.abierto === c.id) D.rect(ctx, 'rgba(201, 138, 27, 0.2)', e.x, e.y, e.w, e.h);
      if (e === foco) resalte(ctx, e);
      if (interfaz.hallado(c.id)) siNuevo(ctx, interfaz, c.id, e);
    });
    if (!d.abierto) return;
    var pos = A.posicio(d.abierto) || 0;
    var dur = A.duracio(d.abierto) || 0;
    // Cuerpo de un Walkman físico (provisional, por código)
    var R = A.REPRODUCTOR;
    D.rect(ctx, 'rgba(20, 14, 6, 0.35)', R.x + 5, R.y + 5, R.w, R.h);
    D.rect(ctx, '#3a3f47', R.x, R.y, R.w, R.h);
    borde(ctx, '#22262d', 2, R);
    D.rect(ctx, '#20242c', 516, 112, 380, 118);
    borde(ctx, '#565e6a', 1, { x: 516, y: 112, w: 380, h: 118 });
    // Ventanilla de la cinta: dos carretes que giran mientras suena
    var giro = A.sonant() ? (Date.now() / 240) % (Math.PI * 2) : 0;
    [-95, 95].forEach(function (dx) {
      ctx.save();
      ctx.translate(706 + dx, 158);
      ctx.rotate(giro);
      ctx.strokeStyle = '#c9cdd4';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke();
      ctx.restore();
    });
    ctx.lineWidth = 1;
    D.rect(ctx, '#c9cdd4', 516, 196, 380, 14);
    letra(ctx, 15, '#f2ecd8', 'bold');
    centrar(ctx, textos.cassets[d.abierto], 706, 224);
    // Tiempo transcurrido y duración, con barra de progreso
    letra(ctx, 17, '#f2ecd8', 'bold');
    centrar(ctx, formatoTiempo(pos) + '  /  ' + formatoTiempo(dur), 706, 256);
    D.rect(ctx, '#22262d', 516, 264, 380, 8);
    D.rect(ctx, '#e9c64a', 516, 264, 380 * Math.min(1, pos / dur), 8);
    D.dibujar(ctx, 'altaveu', 704, 156, 1.3, A.sonant() ? '#e9c64a' : '#8b93a0');
    // Botones aprobados (los mismos rectángulos que se pulsan)
    elems.forEach(function (e) {
      if (e.cass || e.seccion) return;   // cintas y pestañas
      boton(ctx, e, interfaz);
      if (e === foco) borde(ctx, FOCO, 3, e);
    });
    LPD.render.dibujarSubtitols(ctx, H - LPD.render.ALTO_SUBTITULOS - 6);
  };

  // La fotografía (`imagen_puzzle.jpg`). `marco` es el rectángulo {x, y, ancho, alto}
  // que llena entera, sin deformarse: si la proporción no coincide, se recorta lo que
  // sobra por igual a los dos lados. Si falta el archivo se ve un degradado.
  var imgPuzzle = new Image();
  if (typeof window !== 'undefined') {
    var arxiuPuzzle = 'assets/cartells/imagen_puzzle.jpg';
    imgPuzzle.src = (global.LPD_IMATGES && global.LPD_IMATGES[arxiuPuzzle]) || arxiuPuzzle;
  }

  function dibujarFotografia(ctx, marco) {
    var x = marco.x, y = marco.y, w = marco.ancho, h = marco.alto;
    if (imgPuzzle.complete && imgPuzzle.naturalWidth > 0) {
      var escala = Math.max(w / imgPuzzle.naturalWidth, h / imgPuzzle.naturalHeight);
      var sw = w / escala, sh = h / escala;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(imgPuzzle, (imgPuzzle.naturalWidth - sw) / 2, (imgPuzzle.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
    } else {
      var g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, '#3d5878');
      g.addColorStop(0.55, '#7d9bbd');
      g.addColorStop(1, '#c8b98d');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    }
  }
  // Una pieza: el recorte de su hueco dibujado en `rect` (colocada o arrastrada).
  function piezaFoto(ctx, id, rect) {
    var F = LPD.fotografia;
    var hueco = F.huecoRect(id);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    ctx.translate(rect.x - hueco.x, rect.y - hueco.y);
    dibujarFotografia(ctx, { x: F.TABLERO.x, y: F.TABLERO.y, ancho: F.TABLERO.ancho, alto: F.TABLERO.alto });
    ctx.restore();
  }

  // Chat 6: tablero a la izquierda con las marcas suaves de los huecos y el
  // lateral a la derecha con las piezas recogidas sin fijar. Lo ya montado se
  // resalta; al completar las seis, el tablero entero queda resaltado.
  SECCIONES.fotografia = function (ctx, interfaz) {
    cabecera(ctx, textos.menu.fotografia);
    var F = LPD.fotografia;
    var est = interfaz.estado();
    var datos = F.asegurar(est);
    var tab = F.TABLERO;
    var ban = F.BANDEJA;
    D.rect(ctx, '#e9dfc0', tab.x - 8, tab.y - 8, tab.ancho + 16, tab.alto + 16);
    borde(ctx, '#a89a72', 1, { x: tab.x - 8, y: tab.y - 8, w: tab.ancho + 16, h: tab.alto + 16 });
    piezasFoto().forEach(function (id) {
      var r = F.huecoRect(id);
      discontinuo(ctx, r);
      if (datos.colocadas[id]) {
        piezaFoto(ctx, id, r);
        borde(ctx, FOCO, 2, r);
      }
    });
    if (est.progreso.fotoCompleta) {
      borde(ctx, FOCO, 3, { x: tab.x - 8, y: tab.y - 8, w: tab.ancho + 16, h: tab.alto + 16 });
    }
    D.rect(ctx, '#e9dfc0', ban.x - 8, ban.y - 8, ban.ancho + 16, ban.alto + 16);
    borde(ctx, '#a89a72', 1, { x: ban.x - 8, y: ban.y - 8, w: ban.ancho + 16, h: ban.alto + 16 });
    for (var i = 0; i < 6; i++) discontinuo(ctx, F.bandejaRect(i));
    F.elementos(est).forEach(function (e) {
      var r = { x: e.x, y: e.y, w: e.w, h: e.h };
      piezaFoto(ctx, e.pieza, r);
      var sobre = interfaz.ui.sobre === e.id;
      borde(ctx, sobre ? FOCO : SUAVE, sobre ? 3 : 1.5, r);
      siNuevo(ctx, interfaz, e.pieza, r);
    });
    if (F.recogidas(est).length && !est.progreso.fotoCompleta) {
      letra(ctx, 15, SUAVE);
      LPD.lectura.partir(textos.fotoArrossega, 48).forEach(function (l, k) {
        ctx.fillText(l, 58, 486 + k * 20);
      });
    }
  };
  function piezasFoto() { return LPD.fotografia.PIEZAS; }

  SECCIONES.mapa = function (ctx, interfaz, d) {
    LPD.renderMapa.dibujar(ctx, interfaz.elementosMapa(), d.vista, LPD.interfaz.AREA_MAPA, { puerta: d.puerta });
    var y = 470;
    function rotulo(t, x) { letra(ctx, 14, TINTA); ctx.fillText(t, x, y + 5); }
    LPD.renderMapa.puerta(ctx, 74, y + 4, false, true, 1, false); rotulo(textos.llegendaOberta, 102);
    LPD.renderMapa.puerta(ctx, 254, y, false, false, 1, false); rotulo(textos.llegendaTancada, 280);
    LPD.renderMapa.punto(ctx, 436, y, 7); rotulo(textos.llegendaAqui, 454);
    letra(ctx, 14, SUAVE);
    ctx.fillText(textos.mapaAjuda, 62, y + 34);
  };

  SECCIONES.assoliments = function (ctx, interfaz, d, elems, foco, tiempo) {
    cabecera(ctx, textos.menu.assoliments);
    var n = LPD.logros.contador();
    letra(ctx, 19, TINTA, 'bold');
    derecha(ctx, n.conseguidos + '/' + n.total, 454, 81);
    D.dibujar(ctx, 'trofeo', 366, 74, 0.7);
    D.rect(ctx, '#d9cda9', 58, 98, 396, 6);
    D.rect(ctx, FOCO, 58, 98, 396 * n.conseguidos / n.total, 6);
    LPD.logros.lista().forEach(function (l, i) {
      var izquierda = i < 7;
      var x = izquierda ? 58 : DER.x + 24;
      var y = izquierda ? 114 + i * 57 : 56 + (i - 7) * 57;
      if (l.conseguido) D.rect(ctx, l.secreto ? '#f6e3a6' : '#fbf5e2', x, y, 396, 52);
      if (l.secreto) brillo(ctx, x, y, 396, 52, tiempo);
      borde(ctx, l.secreto ? FOCO : l.conseguido ? '#a89a72' : '#d9cda9', l.secreto ? 2 : 1, { x: x, y: y, w: 396, h: 52 });
      D.dibujar(ctx, 'trofeo', x + 25, y + 26, 0.95, l.conseguido ? null : HUECO);
      letra(ctx, 14, l.conseguido ? TINTA : SUAVE, 'bold');
      ctx.fillText(l.nom, x + 52, y + 17);
      letra(ctx, 12, SUAVE);
      LPD.lectura.partir(l.condicio, 46).forEach(function (t, k) { ctx.fillText(t, x + 52, y + 32 + k * 14); });
    });
  };
  // Los secretos conseguidos se distinguen por un reflejo que los recorre.
  function brillo(ctx, x, y, w, h, tiempo) {
    var p = x - 60 + (tiempo / 2600 % 1) * (w + 120);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    D.poligono(ctx, 'rgba(255, 255, 255, 0.65)', [p, y, p + 34, y, p + 10, y + h, p - 24, y + h]);
    ctx.restore();
  }

  SECCIONES.configuracio = function (ctx, interfaz, d, elems, foco) {
    var ajustes = interfaz.ajustes();
    cabecera(ctx, textos.menu.configuracio);
    elems.forEach(function (e) {
      if (!e.foco) { boton(ctx, e, interfaz); return; }
      if (e === foco) resalte(ctx, e);
      letra(ctx, 17, TINTA, 'bold');
      ctx.fillText(e.texto, e.x + 14, e.y + 28);
      if (e.barra) {
        var b = e.barra;
        var px = b.x + b.w * ajustes[e.id];
        letra(ctx, 16, TINTA);
        derecha(ctx, Math.round(ajustes[e.id] * 100) + ' %', e.x + e.w - 14, e.y + 28);
        D.rect(ctx, '#cbbd97', b.x, b.y - 4, b.w, 8);
        D.rect(ctx, FOCO, b.x, b.y - 4, px - b.x, 8);
        D.circulo(ctx, TINTA, px, b.y, 11);
        D.circulo(ctx, PAPEL, px, b.y, 5);
      } else {   // interruptor de los subtítulos
        var si = ajustes.subtitols;
        D.rect(ctx, si ? FOCO : '#a89a72', e.x + 14, e.y + 42, 52, 24);
        D.rect(ctx, PAPEL, e.x + (si ? 41 : 17), e.y + 45, 22, 18);
        letra(ctx, 16, TINTA);
        ctx.fillText(si ? textos.activats : textos.desactivats, e.x + 80, e.y + 60);
      }
    });
  };

  SECCIONES.fonts = function (ctx) {
    cabecera(ctx, textos.menu.fonts);
    // Bibliografía a la izquierda; grabaciones y fotografía a la derecha.
    function bloque(x, y, titulo, fuentes) {   // devuelve la altura a la que acaba
      letra(ctx, 16, ACENTO, 'bold');
      ctx.fillText(titulo, x, y);
      y += 30;
      fuentes.forEach(function (f) {
        letra(ctx, 14, TINTA, 'bold');
        LPD.lectura.partir(f.titol, 46).forEach(function (l) { ctx.fillText(l, x, y); y += 18; });
        letra(ctx, 14, SUAVE);
        LPD.lectura.partir(f.autor, 46).forEach(function (l) { ctx.fillText(l, x, y); y += 18; });
        y += 14;
      });
      return y;
    }
    bloque(58, 122, textos.fontsBibliografia, textos.fonts);
    var y = bloque(506, 122, textos.fontsGravacions, textos.fontsSo);
    bloque(506, y + 16, textos.menu.fotografia, textos.fontsFoto);
  };

  // ---- Carpeta ----

  function pestanas(ctx, interfaz) {
    var actual = interfaz.ui.carpeta.seccion;
    interfaz.pestanas().forEach(function (p) {
      var abierta = p.seccion === actual;
      var y = abierta ? p.y : p.y + 4;
      D.poligono(ctx, abierta ? PAPEL : interfaz.ui.sobre === p.id ? '#dcc188' : '#c6a76b',
        [p.x + 1, 45, p.x + 4, y, p.x + p.w - 4, y, p.x + p.w - 1, 45]);
      letra(ctx, 12, abierta ? TINTA : '#33270f', abierta ? 'bold' : '');
      centrar(ctx, p.texto, p.x + p.w / 2, 35);
      if (interfaz.nuevos(p.seccion).length) marcaNuevo(ctx, p.x + p.w - 8, y + 2, 4.5);
    });
  }

  function hojas(ctx, seccion) {
    D.rect(ctx, PAPEL, IZQ.x, IZQ.y, DER.x + DER.w - IZQ.x, IZQ.h);
    if (seccion === 'mapa') {   // el plano es una sola hoja desplegada, con sus dobleces
      [257, LOMO, 703].forEach(function (x) { D.rect(ctx, 'rgba(120, 100, 60, 0.13)', x - 1.5, IZQ.y, 3, IZQ.h); });
      return;
    }
    var g = ctx.createLinearGradient(LOMO - 22, 0, LOMO + 22, 0);
    g.addColorStop(0, 'rgba(90, 70, 35, 0)');
    g.addColorStop(0.5, 'rgba(90, 70, 35, 0.42)');
    g.addColorStop(1, 'rgba(90, 70, 35, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(LOMO - 22, IZQ.y, 44, IZQ.h);
    D.rect(ctx, 'rgba(70, 52, 24, 0.5)', LOMO - 0.5, IZQ.y, 1, IZQ.h);
  }

  function pintarSeccion(ctx, interfaz, id, datos, conFoco, tiempo) {
    var s = interfaz.secciones[id];
    var elems = s.elementos ? s.elementos(datos) : [];
    hojas(ctx, id);
    SECCIONES[id](ctx, interfaz, datos, elems, conFoco ? interfaz.enfocado(interfaz.ui.carpeta, elems) : null, tiempo);
  }

  // Media carpeta (`lado`), encogida hacia el lomo según `k` (1 = extendida).
  function media(ctx, lado, k, pintar) {
    ctx.save();
    ctx.translate(LOMO, 0);
    ctx.scale(k, 1);
    ctx.translate(-LOMO, 0);
    ctx.beginPath();
    ctx.rect(lado === 'der' ? LOMO : IZQ.x, IZQ.y, DER.x + DER.w - LOMO, IZQ.h);
    ctx.clip();
    pintar();
    if (k < 1) D.rect(ctx, 'rgba(60, 45, 20, ' + (0.3 * (1 - k)).toFixed(3) + ')', IZQ.x, IZQ.y, DER.x + DER.w - IZQ.x, IZQ.h);
    ctx.restore();
  }

  function carpeta(ctx, interfaz, tiempo) {
    var c = interfaz.ui.carpeta;
    D.rect(ctx, 'rgba(0, 0, 0, 0.4)', 26, 52, 920, 484);
    D.rect(ctx, '#7d5f35', 20, 44, 920, 486);
    D.rect(ctx, '#a5834f', 23, 44, 914, 483);
    D.rect(ctx, '#ddd2b2', IZQ.x - 4, IZQ.y, DER.x + DER.w - IZQ.x + 8, IZQ.h + 3);
    pestanas(ctx, interfaz);

    function nueva() { pintarSeccion(ctx, interfaz, c.seccion, c.datos, true, tiempo); }
    if (!c.paso) { nueva(); return; }
    // Pasar página: bajo la hoja que gira asoma lo nuevo; lo viejo sigue al otro lado
    // hasta que la hoja, ya por el reverso, lo tapa.
    function vieja() { pintarSeccion(ctx, interfaz, c.paso.seccion, c.paso.datos, false, tiempo); }
    var origen = c.paso.dir > 0 ? 'der' : 'izq';
    var destino = c.paso.dir > 0 ? 'izq' : 'der';
    var k = Math.cos(Math.PI * Math.min(1, c.paso.t / LPD.interfaz.DUR_PASO));
    media(ctx, origen, 1, nueva);
    media(ctx, destino, 1, vieja);
    if (k >= 0) media(ctx, origen, Math.max(0.01, k), vieja);
    else media(ctx, destino, Math.max(0.01, -k), nueva);
  }

  // ---- Vistas de cerca (Chat 9): tablón y cuadro, con dibujos provisionales ----

  var VISTAS = {
    // Solo el ID y las dos vacas (decisión de la usuaria).
    tablon: function (ctx, l, cx) {
      D.rect(ctx, '#6b4a2f', HOJA.x + 30, HOJA.y + 24, HOJA.w - 60, 408);
      D.rect(ctx, '#b98d5a', HOJA.x + 42, HOJA.y + 36, HOJA.w - 84, 384);
      function nota(x, y, w, h) {
        D.rect(ctx, 'rgba(40, 24, 8, 0.3)', x + 4, y + 5, w, h);
        D.rect(ctx, '#fbf5e2', x, y, w, h);
        D.circulo(ctx, '#b5483a', x + w / 2, y + 10, 5);
      }
      nota(cx - 200, HOJA.y + 62, 400, 226);
      D.dibujar(ctx, 'vaques', cx, HOJA.y + 182, 4.3);
      nota(cx - 130, HOJA.y + 318, 260, 74);
      letra(ctx, 27, TINTA, 'bold');
      centrar(ctx, l.lineas[0], cx, HOJA.y + 368);
    },
    // El texto queda por encima del aviso de logro que sale a la vez.
    // El cuadro entero, con las iniciales en su esquina, y el pensamiento aprobado.
    cuadro_despatx: function (ctx, l, cx) {
      D.dibujar(ctx, 'iniciales', cx, HOJA.y + 168, 9.6);
      letra(ctx, 17, TINTA);
      l.lineas.forEach(function (linea, i) { centrar(ctx, linea, cx, HOJA.y + 348 + i * 22); });
    }
  };

  // ---- Escena del sofá (Chat 9): el guardia provisional y sus dos frases ----
  // Reutiliza el dibujo del guardia sin haz de linterna: aquí no hay sigilo.
  function escenaSofa(ctx, interfaz, tiempo) {
    var s = interfaz.ui.escena;
    var k = Math.min(1, s.t / LPD.interfaz.DUR_GUARDIA_SOFA);
    var x = s.fase === 'entra' ? 60 + k * 380 : s.fase === 'surt' ? 440 - k * 380 : 440;
    LPD.renderGuardia.guardia(ctx, { sala: 'sala_secreta', encuentro: {
      sala: 'sala_secreta', fase: 'salida', t: 0, guardia: { x: x, dir: s.fase === 'surt' ? -1 : 1 }
    } });
    if (s.fase !== 'parla') return;
    var r = { x: 130, y: 96, w: 700, h: 124 };
    D.rect(ctx, 'rgba(8, 10, 16, 0.94)', r.x, r.y, r.w, r.h);
    borde(ctx, 'rgba(240, 220, 150, 0.8)', 1.5, r);
    letra(ctx, 18, '#f2ecd8');
    centradas(ctx, textos.escenaSofa[s.linia], 58, W / 2, r.y + 40, 25);
    letra(ctx, 14, 'rgba(242, 232, 200, 0.75)');
    centrar(ctx, textos.premEContinuar, W / 2, r.y + r.h - 16);
  }

  // ---- Lecturas a pantalla: documentos al recogerlos, carteles y paneles ----

  function lecturaAbierta(ctx, interfaz) {
    var l = interfaz.contenidoLectura();
    var cx = HOJA.x + HOJA.w / 2;
    var y = HOJA.y + 44;
    papel(ctx, HOJA);
    if (interfaz.ui.lectura.tipo === 'vista') {
      VISTAS[interfaz.ui.lectura.id](ctx, l, cx);
      interfaz.elementosLectura().forEach(function (e) { boton(ctx, e, interfaz); });
      return;
    }
    letra(ctx, 21, TINTA, 'bold');
    if (l.titulo) { centrar(ctx, l.titulo, cx, y); y += 20; }
    if (interfaz.ui.lectura.tipo === 'document') {
      nombreTachado(ctx, l.nombre, cx - anchoNombre(ctx, l.nombre, 25) / 2, y + 22, 25);
      lineas(ctx, l.lineas, HOJA.x + 42, y + 62, 16, 20);
    } else {
      var alto = l.lineas.length * 23;
      var caja = { x: HOJA.x + 40, y: l.titulo ? y : HOJA.y + 28, w: HOJA.w - 80 };
      caja.h = HOJA.y + HOJA.h - 78 - alto - caja.y;
      foto(ctx, IMAGENES[interfaz.ui.lectura.id], caja);
      letra(ctx, 16, TINTA);
      l.lineas.forEach(function (linea, i) { centrar(ctx, linea, cx, caja.y + caja.h + 32 + i * 23); });
    }
    interfaz.elementosLectura().forEach(function (e) { boton(ctx, e, interfaz); });
  }

  // Imagen entera y centrada en la caja; si falta, un marcador sin texto.
  function foto(ctx, img, c) {
    if (img && img.complete && img.naturalWidth) {
      var k = Math.min(c.w / img.naturalWidth, c.h / img.naturalHeight);
      var w = img.naturalWidth * k;
      var h = img.naturalHeight * k;
      var r = { x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2, w: w, h: h };
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, r.x, r.y, r.w, r.h);
      borde(ctx, SUAVE, 1, r);
      return;
    }
    var m = { x: c.x + c.w / 2 - 170, y: c.y + c.h / 2 - 115, w: 340, h: 230 };
    D.rect(ctx, '#e6dbbb', m.x, m.y, m.w, m.h);
    D.circulo(ctx, HUECO, m.x + 90, m.y + 70, 22);
    D.poligono(ctx, HUECO, [m.x + 30, m.y + 190, m.x + 130, m.y + 100, m.x + 185, m.y + 150, m.x + 235, m.y + 110, m.x + 310, m.y + 190]);
    discontinuo(ctx, m);
  }

  // ---- Confirmaciones ----

  function dialogo(ctx, interfaz) {
    var d = interfaz.ui.dialogo;
    var elems = interfaz.elementosDialogo();
    var foco = interfaz.enfocado(d, elems);
    velo(ctx, 0.6);
    papel(ctx, { x: 220, y: 168, w: 520, h: 210 });
    var ls = LPD.lectura.equilibrar(d.texto, 46);
    letra(ctx, 17, TINTA);
    ls.forEach(function (l, i) { centrar(ctx, l, W / 2, 246 - (ls.length - 1) * 12 + i * 24); });
    elems.forEach(function (e) {
      D.rect(ctx, e === foco ? '#e6cf97' : '#e9dfc0', e.x, e.y, e.w, e.h);
      borde(ctx, e === foco ? FOCO : '#a89a72', e === foco ? 3 : 1, e);
      letra(ctx, 17, TINTA, 'bold');
      centrar(ctx, e.texto, e.x + e.w / 2, e.y + 27);
    });
  }

  // ---- Avisos ----

  // Arriba a la derecha; con la carpeta abierta, por debajo de las pestañas.
  function avisoDocumento(ctx, interfaz) {
    letra(ctx, 14, '#f2ecd8');
    var w = ctx.measureText(textos.avisDocument).width + 24;
    var r = { x: W - 12 - w, y: interfaz.ui.carpeta ? 52 : 12, w: w, h: 34 };
    ctx.globalAlpha = Math.min(1, interfaz.ui.avisos.document / 300);
    D.rect(ctx, 'rgba(8, 10, 16, 0.92)', r.x, r.y, r.w, r.h);
    borde(ctx, 'rgba(240, 220, 150, 0.7)', 1, r);
    letra(ctx, 14, '#f2ecd8');
    ctx.fillText(textos.avisDocument, r.x + 12, r.y + 22);
    ctx.globalAlpha = 1;
  }

  // Abajo a la derecha, por encima de los mensajes del juego: icono y nombre.
  function avisoLogro(ctx, a) {
    var ls = LPD.lectura.partir(textos.assoliments[a.id].nom, 26);
    letra(ctx, 16, '#f2ecd8', 'bold');
    var ancho = 0;
    ls.forEach(function (l) { ancho = Math.max(ancho, ctx.measureText(l).width); });
    var entra = Math.min(1, a.t / 250, (LPD.interfaz.DUR_ASSOLIMENT - a.t) / 250);
    var r = { w: Math.max(230, ancho + 92), h: 68, y: 392 };
    r.x = W - (r.w + 12) * Math.max(0, entra);
    D.rect(ctx, 'rgba(14, 18, 28, 0.96)', r.x, r.y, r.w, r.h);
    borde(ctx, 'rgba(233, 198, 74, 0.8)', 1.5, r);
    D.rect(ctx, '#2a3346', r.x + 8, r.y + 8, 52, 52);
    D.dibujar(ctx, 'trofeo', r.x + 34, r.y + 34, 1.15);
    letra(ctx, 16, '#f2ecd8', 'bold');
    ls.forEach(function (l, i) { ctx.fillText(l, r.x + 74, r.y + 40 - (ls.length - 1) * 10 + i * 20); });
  }

  // ---- Salida final (Chat 6, concepto §4); la cinemática está en render_final.js ----
  function salidaFinal(ctx, interfaz) {
    var salida = interfaz.ui.salida;
    if (salida.fase === 'cinematica') { LPD.renderFinal.dibujar(ctx, interfaz); return; }
    velo(ctx, 0.62);
    var elems = interfaz.elementosSalida();
    var papelFinal = salida.fase === 'preguntar'
      ? { x: 220, y: 168, w: 520, h: 210 }
      : { x: 220, y: 235, w: 520, h: 215 };
    papel(ctx, papelFinal);
    if (salida.fase === 'preguntar') {
      var ls = LPD.lectura.equilibrar(textos.volsTornarCinematica, 46);
      letra(ctx, 18, TINTA);
      ls.forEach(function (l, i) { centrar(ctx, l, W / 2, 246 - (ls.length - 1) * 12 + i * 24); });
    }
    var foco = interfaz.enfocado(salida, elems);
    elems.forEach(function (e) {
      boton(ctx, e, interfaz);
      if (e === foco) borde(ctx, FOCO, 3, e);
    });
  }

  // ---- Adaptació mòbil: selector de modo i controls a la pantalla ----

  // Selector de modo de control (sobre la pantalla principal, una vegada).
  function modo(ctx, interfaz) {
    var m = interfaz.ui.modo;
    var elems = interfaz.elementosModo();
    var foco = interfaz.enfocado(m, elems);
    velo(ctx, 0.8);
    letra(ctx, 30, '#efe9d8', 'bold');
    centrar(ctx, textos.modo.titol, W / 2, 148);
    letra(ctx, 16, SUAVE);
    centradas(ctx, textos.modo.subtitol, 52, W / 2, 180, 22);
    elems.forEach(function (e) {
      var vivo = e === foco || interfaz.ui.sobre === e.id;
      D.rect(ctx, vivo ? '#e6cf97' : '#e9dfc0', e.x, e.y, e.w, e.h);
      borde(ctx, vivo ? FOCO : SUAVE, vivo ? 3 : 1.5, e);
      letra(ctx, 21, TINTA, 'bold');
      centrar(ctx, e.texto, e.x + e.w / 2, e.y + e.h / 2 - 6);
      letra(ctx, 12, SUAVE);
      var desc = e.id === 'tactil' ? textos.modo.tactilDesc : textos.modo.teclatDesc;
      LPD.lectura.equilibrar(desc, 28).forEach(function (l, i) {
        centrar(ctx, l, e.x + e.w / 2, e.y + e.h - 22 + i * 17);
      });
    });
    letra(ctx, 13, '#9a917c');
    centrar(ctx, textos.modo.okey, W / 2, 472);
  }

  // Controls tàctils dibuixats a la pantalla (mode tàctil, a la partida).
  function controlesTactil(ctx, interfaz) {
    interfaz.CONTROLES.forEach(function (e) {
      var sobre = interfaz.ui.sobreControl === e.id;
      ctx.globalAlpha = 0.8;
      D.rect(ctx, sobre ? '#e6cf97' : 'rgba(24, 20, 16, 0.82)', e.x, e.y, e.w, e.h);
      ctx.globalAlpha = 1;
      borde(ctx, sobre ? FOCO : 'rgba(240, 220, 150, 0.55)', sobre ? 3 : 2, e);
      if (e.flecha) {
        var cx = e.x + e.w / 2, cy = e.y + e.h / 2;
        var punta = e.flecha > 0 ? 26 : -26, base = e.flecha > 0 ? -14 : 14;
        D.poligono(ctx, '#efe9d8', [cx + punta, cy, cx + base, cy - 24, cx + base, cy + 24]);
      } else {
        letra(ctx, 19, '#efe9d8', 'bold');
        centrar(ctx, e.texto, e.x + e.w / 2, e.y + e.h / 2 + 7);
      }
    });
  }

  // ---- Todo junto, de abajo arriba ----

  var ultimoInterfaz = null;   // para `controlsVisible()` (render.js desplaça el missatge)

  function dibujar(ctx, interfaz, tiempo) {
    var ui = interfaz.ui;
    ultimoInterfaz = interfaz;
    if (ui.principal) LPD.renderPrincipal.dibujar(ctx, interfaz, tiempo);
    if (ui.modo) modo(ctx, interfaz);   // Adaptació mòbil: selector sobre la principal
    if (ui.carpeta) { velo(ctx, 0.62); carpeta(ctx, interfaz, tiempo); }
    if (ui.lectura) { velo(ctx, 0.62); lecturaAbierta(ctx, interfaz); }
    if (ui.escena) escenaSofa(ctx, interfaz, tiempo);
    if (ui.salida) salidaFinal(ctx, interfaz);
    if (ui.dialogo) dialogo(ctx, interfaz);
    if (ui.fin) {
      D.rect(ctx, '#07080c', 0, 0, W, H);
      letra(ctx, 19, '#efe9d8');
      centrar(ctx, textos.potsTancar, W / 2, H / 2);
    }
    if (ui.puesto && LPD.renderPuestos) LPD.renderPuestos.dibujar(ctx, interfaz, tiempo);
    if (ui.video) LPD.renderCine.dibujar(ctx, interfaz, tiempo);
    // Tras el vídeo vuelven a encenderse las luces (concepto §7).
    if (ui.llums > 0) D.rect(ctx, 'rgba(6, 5, 8, ' + (ui.llums / LPD.interfaz.DUR_LLUMS).toFixed(3) + ')', 0, 0, W, H);
    if (ui.avisos.document > 0 && !ui.lectura) avisoDocumento(ctx, interfaz);
    if (ui.avisos.assoliments.length && ui.avisos.assoliments[0].mostrat && !interfaz.enFinal()) avisoLogro(ctx, ui.avisos.assoliments[0]);
    // Adaptació mòbil: controls tàctils, el més de dalt de tot (només a la partida).
    if (interfaz.controlsVisible && interfaz.controlsVisible()) controlesTactil(ctx, interfaz);
  }

  LPD.renderInterfaz = {
    dibujar: dibujar, secciones: SECCIONES, dibujarFotografia: dibujarFotografia,
    controlsVisible: function () { return ultimoInterfaz && ultimoInterfaz.controlsVisible ? ultimoInterfaz.controlsVisible() : false; }
  };
})(typeof window !== 'undefined' ? window : global);
