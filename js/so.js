(function (global) {
  'use strict';
  // Sonido real. `audio.js` decide QUÉ toca (cinta, música, volúmenes) y no hace
  // ruido; este archivo lo hace sonar. Detalle en docs/arquitectura.md §15.
  //   - Música y efectos: generados aquí con Web Audio, nota a nota. No hay
  //     grabaciones ni melodías de otros, así que no necesitan licencia.
  //   - Cassettes: <audio> con los cortes de assets/so/. No pasan por Web Audio
  //     porque, abriendo el juego desde un archivo, el navegador los silenciaría.
  // Los navegadores no dejan sonar nada hasta la primera tecla o clic: el motor
  // se crea en ese momento (`despertar`).
  // Nada de aquí cambia el estado del juego: solo lo lee, una vez por frame.
  var LPD = global.LPD = global.LPD || {};
  var enNode = typeof module !== 'undefined' && module.exports;

  // ---- Notas ----

  var ESCALA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(nom) {   // 'A4', 'C#5', 'Bb2'
    var alt = nom.charAt(1) === '#' ? 1 : nom.charAt(1) === 'b' ? -1 : 0;
    return ESCALA[nom.charAt(0)] + alt + 12 * (parseInt(nom.slice(alt ? 2 : 1), 10) + 1);
  }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  // 'A4:1 -:2 D5:0.5' (nota:tiempos; - = silencio) → notas seguidas desde `b`.
  function linia(b, text, instr, vel) {
    var out = [];
    text.split(/\s+/).forEach(function (s) {
      var p = s.split(':');
      var d = parseFloat(p[1]);
      if (p[0] !== '-') out.push({ b: b, d: d, m: midi(p[0]), i: instr, v: vel });
      b += d;
    });
    return out;
  }
  function acord(b, d, noms, instr, vel) {
    return noms.split(' ').map(function (n) { return { b: b, d: d, m: midi(n), i: instr, v: vel }; });
  }
  function peca(bpm, llarg, tall, notes) {
    notes = [].concat.apply([], notes).sort(function (a, b) { return a.b - b.b; });
    return { bpm: bpm, llarg: llarg, tall: tall, notes: notes };
  }

  // ---- Las cuatro músicas ----
  // `tall`: al volver a sonar, retoma desde el principio de ese grupo de tiempos.

  function ambiental() {   // misterio suave: acordes largos y una caja de música
    var acords = ['D3 A3 E4 F4', 'Bb2 F3 A3 D4', 'G2 D3 Bb3 F4', 'A2 E3 G3 D4', 'F2 C3 A3 E4', 'A2 E3 G3 C#4'];
    var baixos = ['D2', 'Bb1', 'G1', 'A1', 'F1', 'A1'];
    var notes = [];
    for (var i = 0; i < 12; i++) {
      notes.push(acord(i * 8, 8.4, acords[i % 6], 'coixi', 0.5));
      notes.push(acord(i * 8, 7.5, baixos[i % 6], 'sub', 0.5));
    }
    notes.push(linia(0, '-:1 A4:1 D5:1 F5:1 E5:3 -:1 -:1 D5:1 F5:1 A5:1 G5:2 F5:2 -:2 D5:1 Bb4:1 A4:3 -:1', 'caixa', 0.5));
    notes.push(linia(24, '-:1 E5:1 D5:1 G4:1 A4:4 -:1 C5:1 E5:1 A5:1 G5:2 E5:2 -:2 C#5:1 E5:1 A4:4', 'caixa', 0.5));
    notes.push(linia(48, '-:4 A5:1 E5:3 -:3 D6:1 A5:4 -:4 Bb5:1 A5:3', 'caixa', 0.38));
    notes.push(linia(72, '-:8 -:2 E5:1 G5:1 A5:4 -:3 G5:1 E5:1 C#5:3', 'caixa', 0.42));
    return peca(60, 96, 8, notes);
  }

  function tensio() {   // pulso grave que no para, un latido y cuerdas que rozan
    var notes = [];
    var greus = ['D2', 'D2', 'Eb2', 'C#2'];
    for (var c = 0; c < 4; c++) {
      for (var n = 0; n < 8; n++) {
        notes.push(acord(c * 4 + n / 2, 0.42, greus[c], 'pols', n % 4 === 0 ? 0.75 : n === 3 || n === 6 ? 0.6 : 0.42));
      }
      notes.push([{ b: c * 4, d: 0.3, i: 'batec', v: 0.8 }, { b: c * 4 + 0.5, d: 0.3, i: 'batec', v: 0.5 }]);
      for (var k = 0; k < 4; k++) notes.push([{ b: c * 4 + k, d: 0.1, i: 'fusta', v: k % 2 ? 0.3 : 0.45 }]);
    }
    notes.push(acord(0, 7.8, 'A3 Bb3', 'corda', 0.4), acord(8, 3.9, 'Bb3 B3', 'corda', 0.48), acord(12, 3.9, 'G3 C#4', 'corda', 0.48));
    return peca(116, 16, 4, notes);
  }

  function solar() {   // vals de juguete, en do
    var bas = 'C3 F2 G2 C3 C3 A2 D3 G2 C3 F2 F2 G2 C3 G2 C3 C3'.split(' ');
    var tri = ['E4 G4', 'A3 C4', 'B3 F4', 'E4 G4', 'E4 G4', 'C4 E4', 'C4 F#4', 'B3 D4', 'E4 G4', 'A3 C4', 'A3 C4', 'B3 F4', 'E4 G4', 'B3 F4', 'E4 G4', 'E4 G4'];
    var notes = [linia(0, 'E5:1 G5:1 G5:1 A5:2 G5:1 F5:1 D5:1 D5:1 E5:3 C5:1 E5:1 G5:1 C6:2 B5:1 A5:1 F#5:1 A5:1 G5:3 ' +
      'E5:1 G5:1 G5:1 A5:2 G5:1 F5:1 A5:1 C6:1 B5:2 D5:1 C6:1 G5:1 E5:1 F5:1 D5:1 B4:1 C5:2 E5:1 C5:3', 'joguina', 0.62)];
    bas.forEach(function (b, i) {
      notes.push(acord(i * 3, 0.9, b, 'tuba', 0.6), acord(i * 3 + 1, 0.4, tri[i], 'joguina', 0.24), acord(i * 3 + 2, 0.4, tri[i], 'joguina', 0.2));
    });
    return peca(138, 48, 12, notes);
  }

  function satelits() {   // organillo de feria, en sol
    var bas = ['G2 D3', 'D3 A2', 'D3 A2', 'G2 D3', 'G2 D3', 'A2 E3', 'D3 A2', 'G2 D3', 'C3 G2', 'G2 D3', 'A2 E3', 'D3 A2', 'G2 D3', 'A2 E3', 'D3 A2', 'G2 D3'];
    var tri = ['B3 D4', 'C4 F#4', 'C4 F#4', 'B3 D4', 'B3 D4', 'C4 E4', 'C4 F#4', 'B3 D4', 'E4 G4', 'B3 D4', 'C4 E4', 'C4 F#4', 'B3 D4', 'C4 E4', 'C4 F#4', 'B3 D4'];
    var notes = [linia(0, 'D5:0.5 G5:0.5 B5:0.5 G5:0.5 A5:1 D5:1 C5:0.5 E5:0.5 A5:0.5 F#5:0.5 G5:1.5 -:0.5 ' +
      'D5:0.5 G5:0.5 B5:0.5 D6:0.5 C6:1 A5:1 B5:0.5 A5:0.5 F#5:0.5 A5:0.5 G5:2 ' +
      'E5:0.5 G5:0.5 C6:0.5 G5:0.5 B5:1 G5:1 A5:0.5 E5:0.5 C5:0.5 E5:0.5 D5:2 ' +
      'D5:0.5 G5:0.5 B5:0.5 G5:0.5 C6:1 A5:1 B5:0.5 G5:0.5 A5:0.5 F#5:0.5 G5:2', 'orgue', 0.5)];
    bas.forEach(function (b, i) {
      b.split(' ').forEach(function (n, k) {
        notes.push(acord(i * 2 + k, 0.4, n, 'tuba', 0.5), acord(i * 2 + k + 0.5, 0.25, tri[i], 'orgue', 0.17));
      });
    });
    return peca(108, 32, 8, notes);
  }

  var PECES = { ambiental: ambiental(), tensio: tensio(), solar: solar(), satelits: satelits() };
  var NIVELL = { ambiental: 0.38, tensio: 0.62, solar: 0.72, satelits: 0.42 };   // igualadas en LUFS, ver §15
  var ENTRADA = { ambiental: 2.2, tensio: 0.12, solar: 0.3, satelits: 0.3 };   // s de fundido al empezar
  var BAIX = 0.32;       // la ambiental, con una cinta sonando o el menú abierto
  var VENT = 0.32;       // el viento de la calle: de fondo, por debajo de la música
  var MARGE = 0.6;       // s de música que se programan por adelantado

  // ---- Motor ----

  function crearMotor(ctx, desti) {
    function guany(v, a) { var g = ctx.createGain(); g.gain.value = v; if (a) g.connect(a); return g; }
    function filtre(tipus, f, q, a) {
      var n = ctx.createBiquadFilter();
      n.type = tipus; n.frequency.value = f; n.Q.value = q || 0.7;
      if (a) n.connect(a);
      return n;
    }
    function suau(param, v, seg) { param.setTargetAtTime(v, ctx.currentTime, seg || 0.05); }

    var limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9; limit.knee.value = 6; limit.ratio.value = 14;
    limit.attack.value = 0.003; limit.release.value = 0.18;
    limit.connect(desti || ctx.destination);
    var general = guany(1, limit);
    var busMusica = guany(1, general);
    var busBaixa = guany(1, busMusica);
    var busEfectes = guany(1, general);

    // Ruido de base y eco de edificio vacío.
    function crearSoroll(seg) {
      var b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seg), ctx.sampleRate);
      var d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }
    var blanc = crearSoroll(3);
    function crearSala(seg, caiguda) {
      var b = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seg), ctx.sampleRate);
      for (var c = 0; c < 2; c++) {
        var d = b.getChannelData(c);
        var mitja = 0;
        for (var i = 0; i < d.length; i++) {
          var u = i / d.length;
          mitja += ((Math.random() * 2 - 1) - mitja) * (0.55 - 0.42 * u);   // el eco pierde agudos
          d[i] = mitja * Math.pow(1 - u, caiguda);
        }
      }
      return b;
    }
    function sala(seg, caiguda, nivell, a) {
      var c = ctx.createConvolver();
      c.buffer = crearSala(seg, caiguda);
      c.connect(guany(nivell, a));
      return c;
    }
    var ecoMusica = sala(3.2, 2.4, 0.5, busBaixa);
    var ecoEfectes = sala(1.1, 3, 0.22, busEfectes);

    // Envolvente: sube en `atac`, baja hasta nada al final de `dur`.
    function sobre(t, dur, vel, atac, a) {
      var g = guany(0, a);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vel, t + atac);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(atac + 0.01, dur));
      return g;
    }
    function ona(tipus, f, t, dur, a, f2) {
      var o = ctx.createOscillator();
      o.type = tipus;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      o.connect(a);
      o.start(t); o.stop(t + dur + 0.05);
      return o;
    }
    function to(t, dur, tipus, f, f2, vel, a, atac) { return ona(tipus, f, t, dur, sobre(t, dur, vel, atac || 0.004, a), f2); }
    function soroll(t, dur, tipus, f, f2, q, vel, a, atac) {
      var s = ctx.createBufferSource();
      s.buffer = blanc; s.loop = true;
      var fl = filtre(tipus, f, q, sobre(t, dur, vel, atac || 0.003, a));
      if (f2) { fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur); }
      s.connect(fl);
      s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
    }

    // ---- Instrumentos: (t, dur, midi, vel, salida, eco, balanceo) ----

    function balancejar(o, lfo) { if (lfo) lfo.connect(o.detune); return o; }
    var INSTR = {
      coixi: function (t, d, m, v, a, eco) {
        var g = guany(0);
        var pic = v * 0.09;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(pic, t + 2.4);
        g.gain.setValueAtTime(pic, t + d - 1.2);
        g.gain.linearRampToValueAtTime(0, t + d + 1.8);
        g.connect(a); g.connect(eco);
        var fl = filtre('lowpass', 520, 0.5, g);
        fl.frequency.setValueAtTime(420, t);
        fl.frequency.linearRampToValueAtTime(900, t + d * 0.55);
        fl.frequency.linearRampToValueAtTime(420, t + d + 1.8);
        [-7, 6].forEach(function (c) { ona('sawtooth', hz(m), t, d + 1.8, fl).detune.value = c; });
        ona('triangle', hz(m), t, d + 1.8, fl);
      },
      sub: function (t, d, m, v, a) {
        var g = guany(0, a);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v * 0.2, t + 1.5);
        g.gain.linearRampToValueAtTime(0, t + d + 0.8);
        ona('sine', hz(m), t, d + 0.8, g);
        to(t, d, 'triangle', hz(m + 12), null, v * 0.05, a, 1.2);   // que se oiga también en altavoces pequeños
      },
      caixa: function (t, d, m, v, a, eco) {
        var g = guany(1, a); g.connect(eco);
        to(t, 2.4, 'sine', hz(m), null, v * 0.22, g);
        to(t, 0.9, 'sine', hz(m) * 2.005, null, v * 0.06, g);
        to(t, 0.28, 'sine', hz(m) * 5.4, null, v * 0.05, g);
        soroll(t, 0.02, 'bandpass', 5200, null, 1, v * 0.03, g);
      },
      joguina: function (t, d, m, v, a, eco, lfo) {
        var g = guany(1, a); g.connect(eco);
        balancejar(to(t, 0.75, 'triangle', hz(m), null, v * 0.3, g), lfo);
        balancejar(to(t, 0.2, 'sine', hz(m) * 3, null, v * 0.06, g), lfo);
        soroll(t, 0.018, 'bandpass', 3100, null, 1.2, v * 0.1, g);
      },
      orgue: function (t, d, m, v, a, eco, lfo) {
        var g = guany(0, a); g.connect(eco);
        var pic = v * 0.16;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(pic, t + 0.025);
        g.gain.setValueAtTime(pic * 0.9, t + d * 0.86);
        g.gain.linearRampToValueAtTime(0, t + d * 0.86 + 0.05);
        balancejar(ona('square', hz(m), t, d, g), lfo);
        balancejar(ona('triangle', hz(m + 12), t, d, g), lfo).detune.value = 5;
        soroll(t, 0.04, 'bandpass', 2300, null, 1, v * 0.035, a);   // el soplo del fuelle
      },
      tuba: function (t, d, m, v, a, eco, lfo) {
        balancejar(to(t, d * 0.55 + 0.12, 'triangle', hz(m), null, v * 0.42, a, 0.012), lfo);
        balancejar(to(t, d * 0.4 + 0.08, 'sine', hz(m) * 2, null, v * 0.12, a, 0.012), lfo);
      },
      pols: function (t, d, m, v, a) {
        var g = sobre(t, d * 0.55, v * 0.34, 0.006, a);
        var fl = filtre('lowpass', 700, 3, g);
        fl.frequency.setValueAtTime(420 + v * 1500, t);
        fl.frequency.exponentialRampToValueAtTime(160, t + d * 0.5);
        ona('sawtooth', hz(m), t, d * 0.6, fl);
        ona('square', hz(m), t, d * 0.6, fl).detune.value = 9;
      },
      batec: function (t, d, m, v, a) { to(t, 0.24, 'sine', 95, 44, v * 0.6, a, 0.005); },
      fusta: function (t, d, m, v, a, eco) {
        var g = guany(1, a); g.connect(eco);
        to(t, 0.05, 'sine', 1150, 900, v * 0.14, g, 0.001);
      },
      corda: function (t, d, m, v, a, eco) {
        var g = guany(0);
        var s = 60 / 116 / 4;   // arco que tiembla en semicorcheas
        for (var i = 0; i * s < d; i++) {
          var u = v * 0.16 * (0.45 + 0.55 * i * s / d);
          g.gain.linearRampToValueAtTime(u, t + i * s + s * 0.3);
          g.gain.linearRampToValueAtTime(u * 0.35, t + i * s + s * 0.95);
        }
        g.gain.linearRampToValueAtTime(0, t + d + 0.1);
        g.connect(a); g.connect(eco);
        var fl = filtre('lowpass', 2100, 0.7, g);
        [-6, 7].forEach(function (c) { ona('sawtooth', hz(m), t, d + 0.1, fl).detune.value = c; });
      }
    };

    // ---- Secuenciador: una música a la vez, con fundidos ----

    var sonant = null;       // { id, g, t0, i, volta }
    var posicions = {};      // por dónde iba cada música, en tiempos

    function parar(seg) {
      if (!sonant) return;
      var p = PECES[sonant.id];
      var ara = ctx.currentTime;
      var nodes = [sonant.g, sonant.eco];
      posicions[sonant.id] = Math.max(0, (ara - sonant.t0) * p.bpm / 60) % p.llarg;
      nodes.forEach(function (n) {
        n.gain.cancelScheduledValues(ara);
        n.gain.setValueAtTime(n.gain.value, ara);
        n.gain.linearRampToValueAtTime(0, ara + seg);
      });
      if (sonant.lfo) sonant.lfo.stop(ara + seg + 1);
      if (global.setTimeout) global.setTimeout(function () { nodes.forEach(function (n) { n.disconnect(); }); }, (seg + 0.5) * 1000);
      sonant = null;
    }
    function musica(id) {
      if ((sonant ? sonant.id : null) === (id || null)) return;
      parar(id === 'tensio' ? 0.35 : id ? 0.7 : 0.9);
      if (!id) return;
      var p = PECES[id];
      var des = id === 'tensio' ? 0 : Math.floor((posicions[id] || 0) / p.tall) * p.tall;
      var t = ctx.currentTime + 0.06;
      var antiga = id === 'solar' || id === 'satelits';
      function entrar(g, v) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + ENTRADA[id]); return g; }
      var g = entrar(guany(0, busBaixa), NIVELL[id]);
      var eco = entrar(guany(0, ecoMusica), NIVELL[id] * (antiga ? 0.3 : id === 'tensio' ? 0.4 : 1));
      sonant = { id: id, g: g, a: g, eco: eco, lfo: null, balanceig: null, t0: t - des * 60 / p.bpm, i: 0, volta: 0 };
      while (sonant.i < p.notes.length && p.notes[sonant.i].b < des) sonant.i++;
      if (antiga) {   // aire de aparato viejo: sin graves ni agudos y con la afinación que baila
        sonant.a = filtre('highpass', 170, 0.7, filtre('lowpass', 3800, 0.7, g));
        sonant.lfo = ctx.createOscillator();
        sonant.lfo.frequency.value = 0.7;
        sonant.balanceig = guany(9);   // centésimas de semitono
        sonant.lfo.connect(sonant.balanceig);
        sonant.lfo.start(t);
      }
      programar();
    }
    function programar() {
      if (!sonant) return;
      var p = PECES[sonant.id];
      var spb = 60 / p.bpm;
      var ara = ctx.currentTime;
      for (var n = 0; n < 400; n++) {
        if (sonant.i >= p.notes.length) { sonant.i = 0; sonant.volta++; }
        var x = p.notes[sonant.i];
        var t = sonant.t0 + (sonant.volta * p.llarg + x.b) * spb;
        if (t > ara + MARGE) return;
        sonant.i++;
        if (t < ara - 0.08) continue;   // el navegador se había parado: no se amontonan
        INSTR[x.i](Math.max(t, ara), x.d * spb, x.m, x.v, sonant.a, sonant.eco, sonant.balanceig);
      }
    }

    // ---- Sonidos continuos: viento de la calle y proyector (si falta el vídeo) ----

    var vent = null;
    function posarVent(encès) {
      if (!vent) {
        if (!encès) return;
        var g = guany(0, busEfectes);
        var rafega = guany(0.2, g);   // las rachas suben y bajan el volumen despacio
        var font = ctx.createBufferSource();
        font.buffer = crearSoroll(7); font.loop = true;
        var cos = filtre('bandpass', 360, 0.6, guany(1, rafega));
        var xiula = filtre('bandpass', 760, 9, guany(0.5, rafega));
        font.connect(cos); font.connect(xiula);
        [[0.07, 170, cos.frequency], [0.045, 190, xiula.frequency], [0.09, 0.09, rafega.gain]].forEach(function (l) {
          var o = ctx.createOscillator();
          var prof = guany(l[1]);
          o.frequency.value = l[0];
          o.connect(prof); prof.connect(l[2]); o.start();
        });
        font.start();
        vent = { g: g };
      }
      if (vent.on !== encès) { vent.on = encès; suau(vent.g.gain, encès ? VENT : 0, encès ? 0.6 : 0.25); }
    }
    var projector = null;
    function posarProjector(encès) {
      if (!projector) {
        if (!encès) return;
        var sr = ctx.sampleRate;
        var b = ctx.createBuffer(1, sr, sr);
        var d = b.getChannelData(0);
        for (var k = 0; k < 18; k++) {   // 18 golpes por segundo de la película al pasar
          for (var i = 0; i < sr * 0.022; i++) {
            d[Math.floor(k * sr / 18) + i] += (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.005)) * (k % 2 ? 0.75 : 1);
          }
        }
        for (var j = 0; j < sr; j++) d[j] += 0.1 * Math.sin(j / sr * Math.PI * 2 * 100) + 0.05 * Math.sin(j / sr * Math.PI * 2 * 150);
        var g = guany(0, busEfectes);
        var s = ctx.createBufferSource();
        s.buffer = b; s.loop = true;
        s.connect(filtre('lowpass', 2600, 0.7, g));
        s.start();
        projector = { g: g };
      }
      if (projector.on !== encès) { projector.on = encès; suau(projector.g.gain, encès ? 0.22 : 0, 0.3); }
    }

    // ---- Efectos ----

    function grinyol(t, dur, f, f2, vel, a) {   // bisagra: golpecitos muy seguidos en madera hueca
      var g = sobre(t, dur, vel, dur * 0.3, a);
      var o = ona('sawtooth', f, t, dur, filtre('bandpass', 760, 5, g), f2);
      o.connect(filtre('bandpass', 1500, 7, g));
    }
    function dringar(t, n, f, abast, vel, a, pas) {
      for (var i = 0; i < n; i++) to(t + i * pas * (0.6 + Math.random() * 0.8), 0.12 + Math.random() * 0.14, 'sine', f + Math.random() * abast, null, vel * (1 - 0.5 * i / n), a, 0.001);
    }
    function paper(t, vel, a) {
      for (var i = 0; i < 5; i++) soroll(t + i * 0.045 + Math.random() * 0.02, 0.05 + Math.random() * 0.05, 'highpass', 2200 + Math.random() * 1800, null, 0.7, vel * (0.5 + Math.random() * 0.5), a, 0.008);
    }
    function campana(t, m, vel, a) {
      to(t, 1.1, 'sine', hz(m), null, vel, a);
      to(t, 0.45, 'sine', hz(m) * 2.76, null, vel * 0.3, a);
    }
    var TERRA = { infancia: 'moqueta', sala_secreta: 'moqueta', cine: 'moqueta', exterior: 'carrer' };

    var EFECTES = {
      // Pasos: los de ella, ligeros y agudos; los del guardia, botas pesadas y lentas.
      pas: function (t, a, o) {
        var alt = o.peu ? 1.12 : 1;
        if (o.terra === 'moqueta') {
          soroll(t, 0.1, 'lowpass', 900 * alt, 300, 0.7, 0.75, a, 0.006);
        } else if (o.terra === 'carrer') {
          soroll(t, 0.05, 'bandpass', 1500 * alt, 800, 0.8, 0.5, a);
          soroll(t + 0.035, 0.07, 'bandpass', 2300 * alt, null, 0.8, 0.24, a);
        } else {
          soroll(t, 0.04, 'bandpass', 1900 * alt, 1000, 1.2, 0.62, a);
          to(t, 0.07, 'sine', 250 * alt, 160, 0.3, a, 0.002);
        }
      },
      pasGuardia: function (t, a, o) {
        var alt = o.peu ? 1.08 : 1;
        to(t, 0.16, 'sine', 105 * alt, 52, 0.55, a, 0.003);
        soroll(t, 0.08, 'lowpass', 1100, 300, 0.8, 0.6, a);
        soroll(t + 0.085, 0.07, 'bandpass', 640 * alt, 380, 1.2, 0.6, a);
      },
      porta: function (t, a) {
        soroll(t, 0.03, 'bandpass', 2400, null, 2, 0.3, a);
        to(t, 0.05, 'square', 420, 300, 0.05, a, 0.001);
        grinyol(t + 0.06, 0.42, 58, 96, 0.13, a);
        to(t + 0.56, 0.2, 'sine', 120, 62, 0.5, a, 0.003);
        soroll(t + 0.56, 0.09, 'lowpass', 900, 260, 0.7, 0.32, a);
      },
      portaTancada: function (t, a) {
        [0, 0.11, 0.2].forEach(function (d, i) {
          soroll(t + d, 0.035, 'bandpass', 1700 + i * 220, null, 2, 0.34, a);
          to(t + d, 0.07, 'sine', 175, 120, 0.26, a, 0.002);
        });
      },
      armari: function (t, a) {
        grinyol(t, 0.26, 84, 128, 0.1, a);
        soroll(t + 0.12, 0.2, 'lowpass', 1500, 500, 0.7, 0.13, a, 0.05);
        to(t + 0.32, 0.12, 'sine', 170, 95, 0.34, a, 0.003);
        soroll(t + 0.32, 0.05, 'lowpass', 1100, null, 0.7, 0.2, a);
      },
      roba: function (t, a) {
        soroll(t, 0.16, 'bandpass', 1300, 700, 0.7, 0.2, a, 0.05);
        soroll(t + 0.13, 0.2, 'bandpass', 900, 1500, 0.7, 0.16, a, 0.06);
      },
      paper: function (t, a) { paper(t, 0.24, a); },
      pagina: function (t, a) { paper(t, 0.13, a); soroll(t + 0.16, 0.06, 'lowpass', 700, null, 0.7, 0.12, a); },
      metall: function (t, a) { dringar(t, 6, 2900, 3600, 0.09, a, 0.055); },
      plastic: function (t, a) {
        soroll(t, 0.03, 'bandpass', 1500, null, 2.5, 0.42, a);
        soroll(t + 0.08, 0.04, 'bandpass', 2300, null, 2.5, 0.36, a);
        to(t + 0.08, 0.05, 'triangle', 420, 330, 0.14, a, 0.001);
      },
      objecte: function (t, a) {
        to(t, 0.09, 'triangle', 520, 610, 0.18, a);
        soroll(t, 0.04, 'bandpass', 1300, null, 1.4, 0.2, a);
        campana(t + 0.09, 84, 0.07, a);
      },
      boto: function (t, a) {   // teclas del Walkman
        soroll(t, 0.02, 'bandpass', 2100, null, 2, 0.4, a);
        to(t, 0.06, 'sine', 210, 130, 0.36, a, 0.001);
        soroll(t + 0.05, 0.03, 'bandpass', 1100, null, 2, 0.24, a);
      },
      caixa: function (t, a) {   // caja de herramientas
        soroll(t, 0.05, 'bandpass', 1900, null, 2, 0.32, a);
        dringar(t + 0.04, 7, 1500, 2600, 0.08, a, 0.04);
        to(t + 0.02, 0.14, 'sine', 190, 110, 0.3, a, 0.002);
      },
      calaix: function (t, a) {
        soroll(t, 0.3, 'bandpass', 480, 760, 1.2, 0.3, a, 0.1);
        to(t + 0.3, 0.1, 'sine', 150, 90, 0.36, a, 0.002);
        soroll(t + 0.3, 0.05, 'lowpass', 1300, null, 0.7, 0.22, a);
      },
      // Los seis avisos de audio.js (`audio:efecte`)
      marc: function (t, a) {
        soroll(t, 0.12, 'bandpass', 900, 500, 1, 0.1, a, 0.04);   // se suelta de la mesa
        [[0.2, 0.95], [0.37, 0.5], [0.47, 0.24]].forEach(function (g) {
          to(t + g[0], 0.16, 'sine', 210, 95, 0.55 * g[1], a, 0.002);
          soroll(t + g[0], 0.07, 'lowpass', 2600, 500, 0.7, 0.7 * g[1], a);
        });
        dringar(t + 0.21, 9, 2600, 3800, 0.1, a, 0.045);
      },
      clic: function (t, a) {
        soroll(t, 0.022, 'bandpass', 2700, null, 2, 0.5, a);
        to(t, 0.07, 'triangle', 640, 420, 0.26, a, 0.001);
        to(t + 0.045, 0.05, 'triangle', 980, 860, 0.14, a, 0.001);
      },
      compartiment: function (t, a) {
        soroll(t, 0.03, 'bandpass', 2300, null, 2, 0.45, a);
        grinyol(t + 0.07, 0.38, 105, 178, 0.11, a);
        to(t + 0.47, 0.12, 'sine', 190, 100, 0.42, a, 0.002);
        soroll(t + 0.47, 0.05, 'lowpass', 1500, null, 0.7, 0.26, a);
      },
      cuac: function (t, a) {
        var g = guany(0, a);
        [[0, 0], [0.025, 0.62], [0.1, 0.5], [0.19, 0.3], [0.27, 0]].forEach(function (p) { g.gain.linearRampToValueAtTime(p[1], t + p[0]); });
        var ronc = guany(0.6, g);   // aspereza de la voz del pato
        var asp = ctx.createOscillator();
        asp.type = 'sawtooth'; asp.frequency.value = 72;
        var ap = guany(0.4); asp.connect(ap); ap.connect(ronc.gain);
        asp.start(t); asp.stop(t + 0.32);
        var o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(250, t);
        o.frequency.linearRampToValueAtTime(315, t + 0.05);
        o.frequency.linearRampToValueAtTime(205, t + 0.27);
        [[1150, 4, 1], [2050, 5, 0.7], [3100, 5, 0.3]].forEach(function (f) { o.connect(filtre('bandpass', f[0], f[1], guany(f[2] * 1.5, ronc))); });
        o.start(t); o.stop(t + 0.32);
      },
      assoliment: function (t, a) { [79, 84, 88].forEach(function (m, i) { campana(t + i * 0.085, m, 0.12, a); }); },
      // Algo se ha completado (un puesto o la fotografía)
      complet: function (t, a) { [67, 72, 76, 79].forEach(function (m, i) { campana(t + i * 0.1, m, 0.11, a); }); },
      // Menús: discretos
      navega: function (t, a) { to(t, 0.04, 'triangle', 1150, 1050, 0.13, a, 0.002); },
      confirma: function (t, a) { to(t, 0.05, 'triangle', 780, null, 0.1, a, 0.002); to(t + 0.05, 0.08, 'triangle', 1170, null, 0.1, a, 0.002); },
      gira: function (t, a) { soroll(t, 0.03, 'bandpass', 1500, null, 2, 0.7, a); to(t, 0.1, 'sawtooth', 130, 105, 0.09, a, 0.01); }
    };

    // o: { vol (0–1), pan (−1 a 1), sec (sin eco), ... }
    function efecte(id, o) {
      var f = EFECTES[id];
      if (!f) return false;
      o = o || {};
      var g = guany(o.vol == null ? 1 : o.vol);
      var fi = g;
      if (o.pan && ctx.createStereoPanner) { fi = ctx.createStereoPanner(); fi.pan.value = o.pan; g.connect(fi); }
      fi.connect(busEfectes);
      if (!o.sec) fi.connect(ecoEfectes);
      f((o.t || ctx.currentTime) + 0.005, g, o);
      return true;
    }

    function volums(a, baix) {
      suau(general.gain, a.volumen, 0.03);
      suau(busMusica.gain, a.musica, 0.03);
      suau(busEfectes.gain, a.efectes, 0.03);
      suau(busBaixa.gain, baix ? BAIX : 1, 0.35);
    }

    return {
      ctx: ctx, sortida: limit, musica: musica, programar: programar, efecte: efecte, volums: volums,
      vent: posarVent, projector: posarProjector, terra: function (id) { return TERRA[id] || 'dura'; },
      queSona: function () { return sonant ? sonant.id : null; }, EFECTES: EFECTES
    };
  }

  // ---- Grabaciones: cassettes y vídeo del cine ----

  // Da al elemento su archivo y llama a `llest` cuando ya se puede reproducir.
  //   - En la versión de un solo HTML viene incrustado (LPD_SONS, en base64).
  //   - Desde un servidor se baja entero: así se puede saltar o repetir aunque el
  //     servidor no sepa enviar trozos.
  //   - Abriendo el juego como archivo no se puede bajar: se usa tal cual.
  function carregar(el, arxiu, llest) {
    var u = (global.LPD_SONS && global.LPD_SONS[arxiu]) || arxiu;
    function posar(src) { el.preload = 'auto'; el.src = src; llest(); }
    function posarBlob(b) { posar(global.URL.createObjectURL(b)); }
    var m = /^data:([^;]+);base64,/.exec(u);
    if (m) {
      var bin = global.atob(u.slice(m[0].length));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      posarBlob(new global.Blob([bytes], { type: m[1] }));
    } else if (/^http/.test(global.location.protocol) && global.fetch) {
      global.fetch(u).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.blob();
      }).then(posarBlob).catch(function () { posar(u); });
    } else posar(u);
  }
  function avisarFalla(v, arxiu) {
    v.el.addEventListener('error', function () {
      if (!v.falla && global.console) global.console.warn('No se puede leer la grabación ' + arxiu);
      v.falla = true;
    });
  }

  // El vídeo se carga al llegar al pasillo o al cine, no antes: pesa 7 MB. Se dibuja
  // en el canvas (render_cine.js); aquí solo se pone en marcha y se para.
  function crearVideo(audio) {
    var v = { el: null, llest: false, falla: false, espera: 0, sessio: null };
    function preparar() {
      if (v.el || !audio.VIDEO.arxiu || !global.document.createElement) return;
      v.el = global.document.createElement('video');
      v.el.playsInline = true;
      avisarFalla(v, audio.VIDEO.arxiu);
      carregar(v.el, audio.VIDEO.arxiu, function () { v.llest = true; });
    }
    function viable() { return !!v.el && !v.falla && v.espera < 8; }
    // Mientras carga se queda en 0; si no llega, null y el cine sigue con su marcador.
    function rellotge() {
      if (!viable()) return null;
      if (v.el.ended) return audio.VIDEO.duracio;
      return v.sessio && v.llest ? v.el.currentTime : 0;
    }
    function actualizar(dt, sessio, volum, visible) {   // sessio: `ui.video`, o null si no hay proyección
      if (!v.el || !v.llest || v.falla) { if (sessio) v.espera += dt; return; }
      if (sessio !== v.sessio) {
        v.sessio = sessio;
        v.espera = 0;
        v.el.pause();
        if (sessio && v.el.currentTime) v.el.currentTime = 0;   // cada proyección, desde el principio
      }
      v.el.volume = Math.max(0, Math.min(1, volum));
      if (!sessio || !visible) { if (!v.el.paused) v.el.pause(); return; }
      if (v.el.readyState < 2 || v.el.paused) v.espera += dt; else v.espera = 0;
      if (v.el.paused && !v.el.ended) {
        var p = v.el.play();
        if (p && p.catch) p.catch(function () { /* sin permiso todavía: se reintenta */ });
      }
    }
    return {
      preparar: preparar, rellotge: rellotge, actualizar: actualizar, estat: v,
      // El fotograma que toca, para dibujarlo; null si aún no hay ninguno.
      imatge: function () { return viable() && v.sessio && v.el.readyState >= 2 ? v.el : null; }
    };
  }

  // Un <audio> por cinta.
  function crearVeus(audio) {
    var veus = {};
    audio.CASSETS.forEach(function (c) {
      if (!c.arxiu) return;
      var v = veus[c.id] = { el: new global.Audio(), ultima: 0, falla: false, llest: false, espera: 0 };
      avisarFalla(v, c.arxiu);
      carregar(v.el, c.arxiu, function () { v.llest = true; });
    });

    // El reloj de la cinta es la propia grabación, para que los subtítulos no se
    // separen de la voz. Si la posición ha cambiado por su cuenta (±5 s, partida
    // nueva), la grabación salta allí. null = no hay grabación: cuenta audio.js.
    function rellotge(id) {
      var v = veus[id];
      if (!v || v.falla || v.espera > 5) return null;
      var pos = audio.posicio(id);
      if (Math.abs(pos - v.ultima) > 0.01) {
        v.ultima = pos;
        if (v.llest) v.el.currentTime = pos;
        return pos;
      }
      if (v.el.paused || v.el.readyState < 2) return v.el.ended ? audio.duracio(id) : pos;   // todavía cargando
      v.espera = 0;
      return v.ultima = Math.min(v.el.currentTime, audio.duracio(id));
    }

    function actualizar(dt, volum, visible) {
      var toca = visible && audio.sonant() ? audio.carregat() : null;
      Object.keys(veus).forEach(function (id) {
        var v = veus[id];
        if (!v.llest || v.falla) return;
        v.el.volume = Math.max(0, Math.min(1, volum));
        if (id !== toca) { if (!v.el.paused) v.el.pause(); v.espera = 0; return; }
        if (!v.el.paused) return;
        v.espera += dt;
        var pos = audio.posicio(id);
        if (Math.abs(v.el.currentTime - pos) > 0.05) v.el.currentTime = pos;
        v.ultima = pos;
        var p = v.el.play();
        if (p && p.catch) p.catch(function () { /* interrumpido o sin permiso todavía: se reintenta en el siguiente frame */ });
      });
    }
    return { veus: veus, rellotge: rellotge, actualizar: actualizar };
  }

  // El sonido de Hornet: un archivo aportado por la usuaria, tal cual. Suena cada vez
  // que se examina la figurita, con el volumen de los efectos.
  var SO_HORNET = 'assets/so/hornet.mp3';
  var NIVELL_HORNET = 0.6;   // el archivo viene más fuerte que el resto de efectos
  function crearFigura() {
    var v = { el: new global.Audio(), llest: false, falla: false };
    avisarFalla(v, SO_HORNET);
    carregar(v.el, SO_HORNET, function () { v.llest = true; });
    return v;
  }
  function tocaFigura() {
    if (!figura || !figura.llest || figura.falla) return;
    figura.el.volume = Math.max(0, Math.min(1, volEfectes * NIVELL_HORNET));
    figura.el.currentTime = 0;
    var p = figura.el.play();
    if (p && p.catch) p.catch(function () { /* interrumpido */ });
  }

  // ---- Conexión con el juego ----


  var motor = null;
  var veus = null;
  var video = null;
  var figura = null;
  var volEfectes = 1;
  var avisat = false;

  function visible() { return !global.document || global.document.visibilityState !== 'hidden'; }
  function toca(id, o) { if (motor && motor.ctx.state === 'running') motor.efecte(id, o); }

  function despertar() {
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!motor && Ctx) motor = crearMotor(new Ctx());
    if (motor && motor.ctx.state !== 'running' && motor.ctx.resume && visible()) motor.ctx.resume();
    if (!veus && global.Audio && LPD.audio) {
      veus = crearVeus(LPD.audio);
      LPD.audio.usarRellotge(veus.rellotge);
      video = crearVideo(LPD.audio);
      figura = crearFigura();
      LPD.audio.usarRellotgeVideo(video.rellotge);
    }
  }

  function iniciar() {
    if (!global.addEventListener || !global.document || !global.document.addEventListener) return;
    ['keydown', 'pointerdown', 'touchend'].forEach(function (n) { global.addEventListener(n, despertar, true); });
    global.document.addEventListener('visibilitychange', function () {
      if (!motor) return;
      if (visible()) motor.ctx.resume(); else motor.ctx.suspend();
    });
    var on = LPD.eventos.suscribir;
    on('audio:efecte', function (d) { if (d.id === 'agujolin') tocaFigura(); else toca(d.id); });
    on('audio:casset_reproduint', function (d) { if (!d.represa) toca('boto', { sec: true }); });
    on('audio:casset_pausat', function (d) { if (!d.motiu || d.motiu === 'reproductor') toca('boto', { sec: true }); });
    on('audio:casset_fi', function () { toca('boto', { sec: true }); });
    on('porta:tancada', function () { toca('portaTancada'); });
    on('objecte:examinat', function (d) {
      var so = { caja_herramientas: 'caixa', cajo_arxiu: 'calaix', papelera: 'paper' }[d.id];
      if (so) toca(so);
    });
    on('minijuego:actvat', function () { toca('complet'); });
    on('fotografia:completada', function () { toca('complet'); });
    on('interficie:navega', function () { toca('navega', { sec: true }); });
    on('interficie:confirma', function () { toca('confirma', { sec: true }); });
    on('interficie:gira', function () { toca('gira', { sec: true }); });
    on('guardia:superado', function () { toca('porta', { vol: 0.7 }); });
  }

  // Qué ha cambiado desde el frame anterior.
  var abans = {};
  function soDeRecollir(id) {
    if (/^(pieza|doc)_/.test(id)) return 'paper';
    if (/^(cass_|walkman|tarjeta|targeta)/.test(id)) return 'plastic';
    if (/^clau/.test(id)) return 'metall';
    return 'objecte';
  }
  function observar(estado, ui, pausa, dt) {
    var nova = abans.estado !== estado || abans.principal !== !!ui.principal;
    var n = Object.keys(estado.recogidos).filter(function (k) { return estado.recogidos[k]; });
    var enc = estado.encuentro;
    var fase = enc ? enc.fase : null;
    var g = enc && enc.guardia;
    if (!nova) {
      if (estado.sala !== abans.sala) toca('porta');
      n.filter(function (k) { return abans.recogidos.indexOf(k) < 0; }).slice(0, 1).forEach(function (k) { toca(soDeRecollir(k)); });
      var amagada = estado.escondida ? estado.escondida.id : null;
      if (amagada !== abans.amagada && fase !== 'capturada' && estado.sala === abans.sala) {
        toca(/armario/.test(amagada || abans.amagada) ? 'armari' : 'roba');
      }
      if (fase === 'ronda' && abans.fase === 'aviso') toca('porta', { vol: 0.8, pan: girar(g.x - estado.x) });
      if (!!estado.asseguda !== abans.asseguda) toca('roba');
      // Pasos, por distancia recorrida
      if (!pausa && estado.sala === abans.sala && estado.moviendo) {
        abans.cami += Math.abs(estado.x - abans.x);
        if (abans.cami >= 60) { abans.cami = 0; abans.peu = !abans.peu; toca('pas', { peu: abans.peu, terra: motor && motor.terra(estado.sala), vol: 0.8 }); }
      } else if (!estado.moviendo) abans.cami = 34;   // el primer paso, enseguida
      if (g && abans.gx != null && fase === 'ronda') {
        abans.camiG += Math.abs(g.x - abans.gx);
        if (abans.camiG >= 104) {
          abans.camiG = 0; abans.peuG = !abans.peuG;
          var lluny = Math.abs(g.x - estado.x);
          toca('pasGuardia', { peu: abans.peuG, vol: Math.max(0.22, 1 - lluny / 900), pan: girar(g.x - estado.x) });
        }
      }
      // Carpeta y carteles
      var full = ui.carpeta ? ui.carpeta.seccion : null;
      if (full !== abans.full && !(full === null && ui.principal)) toca('pagina', { sec: true });
      var llegint = ui.lectura ? ui.lectura.tipo + ui.lectura.id + ui.lectura.pagina : null;
      if (llegint !== abans.llegint && llegint && ui.lectura.tipo !== 'document') toca('pagina', { sec: true });
      else if (llegint && abans.llegint && llegint !== abans.llegint) toca('pagina', { sec: true });
      // Escena del sofá: el guardia entra y se va andando
      var esc = ui.escena ? ui.escena.fase : null;
      if (esc && esc !== 'parla') {
        abans.tEsc = (esc === abans.esc ? abans.tEsc : 0.3) + dt;
        if (abans.tEsc >= 0.3) { abans.tEsc -= 0.3; abans.peuG = !abans.peuG; toca('pasGuardia', { peu: abans.peuG, vol: 0.7 }); }
      }
      abans.esc = esc;
    }
    abans = {
      estado: estado, principal: !!ui.principal, sala: estado.sala, x: estado.x, recogidos: n, fase: fase,
      amagada: estado.escondida ? estado.escondida.id : null, asseguda: !!estado.asseguda,
      gx: g ? g.x : null, cami: abans.cami || 0, camiG: g ? abans.camiG || 0 : 0, peu: abans.peu, peuG: abans.peuG,
      full: ui.carpeta ? ui.carpeta.seccion : null,
      llegint: ui.lectura ? ui.lectura.tipo + ui.lectura.id + ui.lectura.pagina : null,
      esc: abans.esc, tEsc: abans.tEsc || 0
    };
  }
  function girar(dx) { return Math.max(-0.8, Math.min(0.8, dx / 480)); }

  // Qué música suena: la que dice audio.js, salvo en la calle, donde hay viento.
  function musicaQueToca(estado, ui, m) {
    if (m.tipus === 'puesto') return m.id;
    if (m.tipus === 'tensio') return 'tensio';
    if (m.tipus === 'ambiental') return alCarrer(estado, ui) ? null : 'ambiental';
    return null;   // vídeo y escena del sofá
  }
  function alCarrer(estado, ui) { return estado.sala === 'exterior' && !ui.principal && !ui.salida; }

  function pas(estado, interfaz, ajustes, dt) {
    var ui = interfaz ? interfaz.ui : {};
    var veu = ajustes.volumen * ajustes.veus;
    if (veus) veus.actualizar(dt, veu, visible());
    if (video) {
      if (estado.sala === 'pasillo' || estado.sala === 'cine') video.preparar();
      video.actualizar(dt, ui.video || null, veu, visible());
    }
    if (!motor || motor.ctx.state !== 'running') return;
    var m = LPD.audio.musicaActual();
    volEfectes = ajustes.volumen * ajustes.efectes;
    motor.volums(ajustes, m.volum === 'baix');
    motor.musica(musicaQueToca(estado, ui, m));
    motor.vent(alCarrer(estado, ui));
    motor.projector(m.tipus === 'video' && !(video && video.rellotge() !== null));   // solo si falta el vídeo
    motor.programar();
    observar(estado, ui, !!interfaz && interfaz.activa(), dt);
  }

  // Desde main.js, una vez por frame. Un fallo del sonido no para el juego, pero
  // queda escrito en la consola.
  function actualizar(estado, interfaz, ajustes, dt) {
    try { pas(estado, interfaz, ajustes, dt); } catch (e) {
      if (!avisat && global.console) { avisat = true; global.console.error('Sonido: ' + (e && e.stack || e)); }
    }
  }

  LPD.so = {
    iniciar: iniciar, actualizar: actualizar, crearMotor: crearMotor, PECES: PECES, SO_HORNET: SO_HORNET,
    imatgeVideo: function () { return video ? video.imatge() : null; },
    estat: function () {   // para pruebas y consola
      return { context: motor ? motor.ctx.state : null, musica: motor ? motor.queSona() : null, motor: motor, veus: veus ? veus.veus : null, video: video ? video.estat : null, figura: figura };
    }
  };
  if (enNode) module.exports = LPD.so;
})(typeof window !== 'undefined' ? window : global);
