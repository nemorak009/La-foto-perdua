(function (global) {
  'use strict';
  // Textos largos (Chat 5): los parte en líneas y páginas. Lógica pura, sin canvas:
  // las medidas van en caracteres porque el juego usa letra monoespaciada.
  var LPD = global.LPD = global.LPD || {};

  // Líneas de `max` caracteres como mucho, sin cortar palabras.
  function partir(texto, max) {
    return componer([texto], max).map(function (linea) {
      return linea.map(function (p) { return p.t; }).join(' ');
    });
  }

  // Como `partir`, con líneas de largo parecido: para textos centrados.
  function equilibrar(texto, max) {
    var n = partir(texto, max).length;
    while (max > 12 && partir(texto, max - 1).length === n) max--;
    return partir(texto, max);
  }

  // Párrafos → líneas. Cada línea es una lista de palabras { t, n } (n = negrita,
  // escrita **así** en textos.js); entre párrafos queda una línea vacía.
  function componer(parrafos, max) {
    var lineas = [];
    parrafos.forEach(function (parrafo, i) {
      if (i) lineas.push([]);
      var linea = [];
      var largo = 0;
      var negrita = false;
      parrafo.split(' ').forEach(function (pal) {
        var marcas = pal.split('**').length - 1;
        var t = pal.split('**').join('');
        if (linea.length && largo + 1 + t.length > max) { lineas.push(linea); linea = []; largo = 0; }
        largo += (linea.length ? 1 : 0) + t.length;
        linea.push({ t: t, n: negrita || marcas > 0 });
        if (marcas % 2) negrita = !negrita;
      });
      lineas.push(linea);
    });
    return lineas;
  }

  // Páginas de `alto` líneas; ninguna empieza por la línea vacía entre párrafos.
  function paginar(lineas, alto) {
    var paginas = [];
    var i = 0;
    while (i < lineas.length) {
      if (!lineas[i].length) { i++; continue; }
      paginas.push(lineas.slice(i, i + alto));
      i += alto;
    }
    return paginas.length ? paginas : [[]];
  }

  LPD.lectura = { partir: partir, equilibrar: equilibrar, componer: componer, paginar: paginar };
  if (typeof module !== 'undefined' && module.exports) module.exports = LPD.lectura;
})(typeof window !== 'undefined' ? window : global);
