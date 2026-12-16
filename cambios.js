/**
 * Cambios que devuelve Claude ({tipo, antes, despues, ...}) aplicados sobre la hoja que está en pantalla.
 * Se aplican como diferencias, no como fotos: solo se tocan los campos que Claude cambió, así no se pisa
 * lo que la persona editó mientras esperaba ni lo que corrigió después. lado = 'despues' aplica, 'antes' deshace.
 * Devuelve false si no se pudo aplicar (el renglón ya no está, o el dato lo cambió la persona).
 */
(function (raiz) {
  function copia(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function igual(a, b) { return JSON.stringify(a == null ? '' : a) === JSON.stringify(b == null ? '' : b); }

  function aplicarRubros(h, desde, hacia) {
    desde = desde || []; hacia = hacia || [];
    var sacados = desde.filter(function (r) { return hacia.indexOf(r) < 0; });
    var puestos = hacia.filter(function (r) { return desde.indexOf(r) < 0; });
    if (sacados.length === 1 && puestos.length === 1) {          // renombre
      var i = h.rubros.indexOf(sacados[0]);
      if (i >= 0 && h.rubros.indexOf(puestos[0]) < 0) { h.rubros[i] = puestos[0]; return true; }
    }
    sacados.forEach(function (r) { var i = h.rubros.indexOf(r); if (i >= 0) h.rubros.splice(i, 1); });
    puestos.forEach(function (r) {
      if (h.rubros.indexOf(r) >= 0) return;
      var previo = hacia[hacia.indexOf(r) - 1], j = previo == null ? -1 : h.rubros.indexOf(previo);
      if (j >= 0) h.rubros.splice(j + 1, 0, r); else h.rubros.push(r);
    });
    return true;
  }

  function aplicarCambioHoja(h, x, lado) {
    var hacia = x[lado] === undefined ? null : x[lado];
    var desde = lado === 'despues' ? x.antes : x.despues;
    if (desde === undefined) desde = null;
    if (x.tipo === 'dato') {
      if (!igual(h.datos[x.campo], desde)) return false;
      h.datos[x.campo] = copia(hacia == null ? '' : hacia);
      return true;
    }
    if (x.tipo === 'rubros') return aplicarRubros(h, desde, hacia);
    if (x.tipo !== 'renglon') return false;
    var i = h.renglones.findIndex(function (r) { return r.id === x.id; });
    var asegurarRubro = function (rb) { if (rb && h.rubros.indexOf(rb) < 0) h.rubros.push(rb); };
    if (desde == null) {                                        // aparece (agregar, o deshacer un sacar)
      if (i >= 0 || hacia == null) return false;
      var donde = lado === 'despues' ? x.indice : x._pos;
      if (donde == null || donde < 0 || donde > h.renglones.length) donde = h.renglones.length;
      h.renglones.splice(donde, 0, copia(hacia));
      asegurarRubro(hacia.rubro);
      return true;
    }
    if (i < 0) return false;                                    // la persona lo sacó mientras tanto
    if (hacia == null) { x._pos = i; h.renglones.splice(i, 1); return true; }
    var fila = h.renglones[i];
    Object.keys(Object.assign({}, desde, hacia)).forEach(function (k) {
      if (k === 'id' || igual(desde[k], hacia[k])) return;
      if (hacia[k] === undefined) delete fila[k]; else fila[k] = copia(hacia[k]);
    });
    asegurarRubro(fila.rubro);
    if (x.mover) {
      var destino = lado === 'despues' ? x.indice : x._pos;
      if (lado === 'despues') x._pos = i;
      if (destino != null && destino >= 0 && destino !== i) {
        h.renglones.splice(i, 1);
        h.renglones.splice(Math.min(destino, h.renglones.length), 0, fila);
      }
    }
    return true;
  }

  raiz.aplicarCambioHoja = aplicarCambioHoja;
  if (typeof module !== 'undefined' && module.exports) module.exports = { aplicarCambioHoja: aplicarCambioHoja };
})(typeof window !== 'undefined' ? window : globalThis);
