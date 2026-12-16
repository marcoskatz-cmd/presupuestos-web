// NO EDITAR: copia de ingeco-plataforma/sistemas/presupuestador/Motor.gs, se actualiza con scripts/copiar-motor.mjs
// === Motor de cálculo de la hoja de costeo (Presupuestador INGECO) ===
// Cuentas puras: no lee ni escribe nada. Es la ÚNICA fuente de las cuentas de la hoja: lo usa el servidor
// (guardar el resultado, la memoria de precios, Claude) y el navegador carga una copia exacta (web/motor.js,
// se actualiza con scripts/copiar-motor.mjs del repo presupuestador). Todo lo suyo empieza con "motor"/"MOTOR".

var MOTOR_FORMAS = [
  { id: 'unidad', nombre: 'Precio por unidad', campos: ['precio'] },
  { id: 'porcentaje', nombre: 'Porcentaje de la mezcla', campos: ['pct', 'precio'] },
  { id: 'conK', nombre: 'Precio con k a sacar', campos: ['precio', 'k'] },
  { id: 'alquiler', nombre: 'Alquiler mensual', campos: ['cantidad', 'precioMes', 'paga', 'conOperario'] },
  { id: 'dia', nombre: 'Por día trabajado', campos: ['cantidad', 'precioDia'] },
  { id: 'cuadrilla', nombre: 'Cuadrilla', campos: ['puestos', 'paga'] },
  { id: 'viaje', nombre: 'Por viaje', campos: ['precioViaje', 'carga', 'entero'] },
  { id: 'superficie', nombre: 'Por superficie', campos: ['dotacion', 'precio'] },
  { id: 'formula', nombre: 'Fórmula libre', campos: ['expr'] }
];

var MOTOR_VARIABLES = ['prodDia', 'prodMes', 'diasTrab', 'diasPagos', 'dolar', 'tPorM2', 'espesorCm', 'densidad'];

/** Número desde número o texto argentino ("1.400.000", "4,9", "1.234,5"). Vacío o raro → 0. */
function motorNumero(v) {
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  var s = String(v === undefined || v === null ? '' : v).trim().replace(/\$|\s|USD/gi, '');
  if (!s) return 0;
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  var n = Number(s);
  return isFinite(n) ? n : 0;
}

/** 1400000 → "1.400.000"; (128.364, 2) → "128,36". */
function motorFormato(n, dec) {
  dec = dec || 0;
  n = Number(n) || 0;
  var p = Math.pow(10, dec);
  var r = Math.round((Math.abs(n) + Number.EPSILON) * p) / p;
  var partes = r.toFixed(dec).split('.');
  var ent = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (n < 0 && r !== 0 ? '-' : '') + ent + (dec ? ',' + partes[1] : '');
}

/** Formato corto: entero sin decimales, si no con hasta 2. */
function motorCorto_(n) {
  n = Number(n) || 0;
  if (Math.abs(n - Math.round(n)) < 1e-9) return motorFormato(n, 0);
  return motorFormato(n, 2).replace(/,?0+$/, '');
}

function motorDias_(desde, hasta) {
  var a = String(desde || '').match(/^(\d{4})-(\d{2})-(\d{2})/), b = String(hasta || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!a || !b) return null;
  return Math.round((Date.UTC(+b[1], b[2] - 1, +b[3]) - Date.UTC(+a[1], a[2] - 1, +a[3])) / 86400000);
}

// ---------- fórmula libre: + - * / paréntesis, números y variables de la obra (sin eval) ----------

function motorFormula_(expr, vars) {
  var s = String(expr || ''), i = 0, toks = [];
  while (i < s.length) {
    var c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    var mNum = s.slice(i).match(/^\d[\d.,]*/);
    if (mNum) {
      // número argentino: "1.400" = mil cuatrocientos, "1,5" = uno y medio; "2.5" también se entiende como 2,5
      if (!/^\d+([.,]\d+)?$/.test(mNum[0]) && !/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(mNum[0])) throw new Error('No entiendo el número "' + mNum[0] + '" de la fórmula.');
      toks.push({ t: 'n', v: motorNumero(mNum[0]) }); i += mNum[0].length; continue;
    }
    var mId = s.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (mId) {
      if (MOTOR_VARIABLES.indexOf(mId[0]) < 0) throw new Error('No entiendo la fórmula: "' + mId[0] + '" no es un dato de la obra.');
      toks.push({ t: 'n', v: Number(vars[mId[0]]) || 0 }); i += mId[0].length; continue;
    }
    if ('+-*/()'.indexOf(c) >= 0) { toks.push({ t: c }); i++; continue; }
    throw new Error('No entiendo la fórmula: sobra "' + c + '".');
  }
  var pos = 0;
  var mal = function () { return new Error('No entiendo la fórmula. Usá números, datos de la obra, + − × ÷ y paréntesis.'); };
  function primario() {
    var tk = toks[pos];
    if (!tk) throw mal();
    if (tk.t === 'n') { pos++; return tk.v; }
    if (tk.t === '-') { pos++; return -primario(); }
    if (tk.t === '+') { pos++; return primario(); }
    if (tk.t === '(') { pos++; var v = suma(); if (!toks[pos] || toks[pos].t !== ')') throw mal(); pos++; return v; }
    throw mal();
  }
  function producto() {
    var v = primario();
    while (toks[pos] && (toks[pos].t === '*' || toks[pos].t === '/')) {
      var op = toks[pos++].t, d = primario();
      if (op === '/') { if (d === 0) throw new Error('La fórmula divide por cero.'); v = v / d; } else v = v * d;
    }
    return v;
  }
  function suma() {
    var v = producto();
    while (toks[pos] && (toks[pos].t === '+' || toks[pos].t === '-')) { var op = toks[pos++].t, d = producto(); v = op === '+' ? v + d : v - d; }
    return v;
  }
  if (!toks.length) throw mal();
  var r = suma();
  if (pos !== toks.length || !isFinite(r)) throw mal();
  return r;
}

// ---------- un renglón ----------

function motorFaltaProduccion_() { return new Error('Falta la producción (por día y por mes) en los datos de la obra.'); }

/** → { valor (en la moneda del renglón, por unidad de costeo), cuenta } o tira Error con el motivo. */
function motorRenglon_(r, d, der) {
  var v = r.valores || {}, N = motorNumero, mon = r.moneda === 'USD' ? ' USD' : '', u = '/' + (d.unidad || 't');
  var din = function (x) { return (r.moneda === 'USD' ? '' : '$') + motorCorto_(x) + mon; };
  var conProd = function () { if (!(d.prodDia > 0) || !(d.prodMes > 0)) throw motorFaltaProduccion_(); };
  var val, cuenta;
  switch (r.forma) {
    case 'unidad':
      val = N(v.precio); cuenta = din(val) + u; break;
    case 'porcentaje':
      val = N(v.pct) / 100 * N(v.precio);
      cuenta = motorCorto_(N(v.pct)) + ' % × ' + din(N(v.precio)) + ' = ' + din(val) + u; break;
    case 'conK':
      if (!(N(v.k) > 0)) throw new Error('Falta el k que trae el precio.');
      val = N(v.precio) / N(v.k);
      cuenta = din(N(v.precio)) + ' ÷ ' + motorCorto_(N(v.k)) + ' = ' + din(val) + u; break;
    case 'alquiler':
      conProd();
      if (v.paga === 'dias') {
        if (!(d.diasPagos > 0)) throw new Error('Faltan los días que se pagan por mes en los datos de la obra.');
        val = N(v.cantidad) * N(v.precioMes) / d.diasPagos * der.diasTrab / d.prodMes;
        cuenta = motorCorto_(N(v.cantidad)) + ' × ' + din(N(v.precioMes)) + '/mes ÷ ' + motorCorto_(d.diasPagos) + ' × ' + motorCorto_(der.diasTrab) + ' días ÷ ' + motorCorto_(d.prodMes) + ' ' + (d.unidad || 't');
      } else {
        val = N(v.cantidad) * N(v.precioMes) / d.prodMes;
        cuenta = motorCorto_(N(v.cantidad)) + ' × ' + din(N(v.precioMes)) + '/mes ÷ ' + motorCorto_(d.prodMes) + ' ' + (d.unidad || 't') + '/mes';
      }
      break;
    case 'dia':
      conProd();
      val = N(v.cantidad) * N(v.precioDia) / d.prodDia;
      cuenta = motorCorto_(N(v.cantidad)) + ' × ' + din(N(v.precioDia)) + '/día ÷ ' + motorCorto_(d.prodDia) + ' ' + (d.unidad || 't') + '/día'; break;
    case 'cuadrilla':
      conProd();
      var puestos = Array.isArray(v.puestos) ? v.puestos.filter(function (p) { return p && typeof p === 'object'; }) : [];
      var dia = puestos.reduce(function (s, p) { return s + N(p.cantidad) * N(p.jornal); }, 0);
      var gente = puestos.reduce(function (s, p) { return s + N(p.cantidad); }, 0);
      if (v.paga === 'mes') {
        if (!(d.diasPagos > 0)) throw new Error('Faltan los días que se pagan por mes en los datos de la obra.');
        val = dia * d.diasPagos / d.prodMes;
        cuenta = motorCorto_(gente) + ' personas, ' + din(dia) + '/día × ' + motorCorto_(d.diasPagos) + ' días pagos ÷ ' + motorCorto_(d.prodMes) + ' ' + (d.unidad || 't') + '/mes';
      } else {
        val = dia / d.prodDia;
        cuenta = motorCorto_(gente) + ' personas, ' + din(dia) + '/día ÷ ' + motorCorto_(d.prodDia) + ' ' + (d.unidad || 't') + '/día';
      }
      break;
    case 'viaje':
      if (!(N(v.carga) > 0)) throw new Error('Falta la carga por viaje.');
      if (v.entero) {
        if (!(d.prodDia > 0)) throw motorFaltaProduccion_();
        var viajes = Math.ceil(d.prodDia / N(v.carga) - 1e-9);
        val = viajes * N(v.precioViaje) / d.prodDia;
        cuenta = motorCorto_(viajes) + ' viajes enteros × ' + din(N(v.precioViaje)) + ' ÷ ' + motorCorto_(d.prodDia) + ' ' + (d.unidad || 't') + '/día';
      } else {
        val = N(v.precioViaje) / N(v.carga);
        cuenta = din(N(v.precioViaje)) + ' por viaje ÷ ' + motorCorto_(N(v.carga)) + ' ' + (d.unidad || 't');
      }
      break;
    case 'superficie':
      if (['t', 'm²'].indexOf(d.unidad || 't') < 0) throw new Error('"Por superficie" sirve en hojas por t o por m²: elegí otra forma de cálculo.');
      val = N(v.dotacion) * N(v.precio);
      cuenta = motorCorto_(N(v.dotacion)) + '/m² × ' + din(N(v.precio));
      if ((d.unidad || 't') === 't') {
        if (!(der.tPorM2 > 0)) throw new Error('Falta el espesor o la densidad en los datos de la obra.');
        val = val / der.tPorM2;
        cuenta += ' ÷ ' + motorCorto_(der.tPorM2) + ' t/m²';
      }
      break;
    case 'formula':
      val = motorFormula_(v.expr, { prodDia: d.prodDia, prodMes: d.prodMes, diasTrab: der.diasTrab, diasPagos: d.diasPagos, dolar: d.dolar,
        tPorM2: der.tPorM2, espesorCm: d.espesorCm, densidad: d.densidad });
      cuenta = String(v.expr || '') + ' = ' + din(val); break;
    default:
      throw new Error('Forma de cálculo desconocida: ' + r.forma + '.');
  }
  if (!isFinite(val)) throw new Error('La cuenta no da un número: revisá los valores.');
  return { valor: val, cuenta: cuenta };
}

// ---------- la hoja entera ----------

/**
 * hoja = { datos, renglones } → { derivados, renglones, rubros, total, conK, avisos }  (ver el plan de la entrega 1).
 * Todos los importes en pesos por unidad de costeo salvo `usd`.
 */
function motorCalcular(hoja) {
  hoja = hoja || {};
  // lo que no es un renglón se toma como renglón vacío: el motor no se cae nunca
  var lista = (Array.isArray(hoja.renglones) ? hoja.renglones : []).map(function (r) { return r && typeof r === 'object' ? r : {}; });
  var d0 = hoja.datos || {}, N = motorNumero;
  var d = {
    unidad: d0.unidad || 't', espesorCm: N(d0.espesorCm), anchoM: N(d0.anchoM), densidad: N(d0.densidad), prodDia: N(d0.prodDia),
    prodMes: N(d0.prodMes), diasPagos: N(d0.diasPagos), dolar: N(d0.dolar), distanciaKm: N(d0.distanciaKm),
    ks: (Array.isArray(d0.ks) ? d0.ks : []).map(N).filter(function (k) { return k > 0; }), hoy: d0.hoy || '', diasViejo: N(d0.diasViejo)
  };
  var tPorM2 = d.espesorCm > 0 && d.densidad > 0 ? d.espesorCm / 100 * d.densidad : 0;
  var diasTrab = d.prodDia > 0 ? d.prodMes / d.prodDia : 0;
  var m2Mes = d.unidad === 'm²' ? d.prodMes : (d.unidad === 't' && tPorM2 > 0 ? d.prodMes / tPorM2 : 0);
  var der = { tPorM2: tPorM2, diasTrab: diasTrab, m2Mes: m2Mes, avanceMMes: d.anchoM > 0 && m2Mes > 0 ? m2Mes / d.anchoM : 0 };
  var aM2 = function (x) { return d.unidad === 'm²' ? x : (d.unidad === 't' && tPorM2 > 0 ? x * tPorM2 : null); };

  var avisos = [];
  var renglones = lista.map(function (r) {
    var sal = { id: r.id, porUnidad: 0, usd: 0, incidencia: 0, cuenta: '', error: '' };
    try {
      var c = motorRenglon_(r, d, der);
      var ars = c.valor;
      if (r.moneda === 'USD') {
        if (!(d.dolar > 0)) throw new Error('Falta el dólar en los datos de la obra (este renglón está en USD).');
        ars = c.valor * d.dolar;
      }
      sal.porUnidad = ars;
      sal.cuenta = c.cuenta;
    } catch (e) {
      sal.error = String(e && e.message || e);
    }
    return sal;
  });
  var total = renglones.reduce(function (s, x) { return s + x.porUnidad; }, 0);
  renglones.forEach(function (x) {
    x.usd = d.dolar > 0 ? x.porUnidad / d.dolar : 0;
    x.incidencia = total ? x.porUnidad / total * 100 : 0;
  });

  var rubros = [], porRubro = {};
  lista.forEach(function (r, i) {
    var nombre = r.rubro || 'Sin rubro';
    if (!porRubro[nombre]) { porRubro[nombre] = { rubro: nombre, subtotal: 0, usd: 0, incidencia: 0 }; rubros.push(porRubro[nombre]); }
    porRubro[nombre].subtotal += renglones[i].porUnidad;
  });
  rubros.forEach(function (x) { x.usd = d.dolar > 0 ? x.subtotal / d.dolar : 0; x.incidencia = total ? x.subtotal / total * 100 : 0; });

  // ---------- avisos ----------
  lista.forEach(function (r, i) {
    var f = r.fuente || {}, v = r.valores || {}, res = renglones[i], nombre = r.concepto || 'Un renglón sin nombre';
    if (res.error || !res.porUnidad) {
      avisos.push({ renglonId: r.id, tipo: 'vacio', texto: res.error ? res.error : nombre + ' está en cero.' });
    }
    if (f.tipo === 'supuesto' && !r.confirmado) {
      avisos.push({ renglonId: r.id, tipo: 'supuesto', texto: nombre + ' es un supuesto' + (f.texto ? ' (' + f.texto + ')' : '') + ': confirmalo o cambialo.' });
    }
    if (d.hoy && d.diasViejo > 0 && f.fecha) {
      var dias = motorDias_(f.fecha, d.hoy);
      if (dias !== null && dias > d.diasViejo) avisos.push({ renglonId: r.id, tipo: 'viejo', texto: 'El valor de ' + nombre + ' es de hace ' + dias + ' días.' });
    }
    if (f.precioVenta && r.forma !== 'conK') {
      avisos.push({ renglonId: r.id, tipo: 'precioVenta', texto: nombre + ' sale de un precio de venta: ya trae margen. Usá "Precio con k a sacar" para no contarlo dos veces.' });
    }
    if (r.forma === 'viaje' && v.entero && d.prodDia > 0 && N(v.carga) > 0) {
      var carga = N(v.carga), llenos = Math.floor(d.prodDia / carga + 1e-9), resto = d.prodDia - llenos * carga;
      if (resto > 1e-9) {
        var abajo = llenos * carga, arriba = (llenos + 1) * carga;
        avisos.push({ renglonId: r.id, tipo: 'viajeIncompleto', texto: 'Con ' + motorCorto_(d.prodDia) + ' ' + d.unidad + '/día y ' + motorCorto_(carga) + ' ' + d.unidad +
          ' por viaje, el último viaje sale con ' + motorCorto_(resto) + ' ' + d.unidad + ' y se paga entero. ' +
          (abajo > 0 ? motorCorto_(abajo) + ' o ' : '') + motorCorto_(arriba) + ' ' + d.unidad + '/día llenan los camiones.' });
      }
    }
  });
  var conOperario = lista.filter(function (r) { return r.valores && r.valores.conOperario; });
  if (conOperario.length) {
    lista.forEach(function (r) {
      if (r.forma !== 'cuadrilla') return;
      var ops = (Array.isArray((r.valores || {}).puestos) ? r.valores.puestos : []).filter(function (p) { return p && /operador/i.test(String(p.puesto || '')) && N(p.cantidad) > 0; });
      if (!ops.length) return;
      var cuantos = ops.reduce(function (s, p) { return s + N(p.cantidad); }, 0);
      avisos.push({ renglonId: r.id, tipo: 'dobleOperador', texto: conOperario.map(function (x) { return x.concepto || 'un alquiler'; }).join(', ') +
        ' ya ' + (conOperario.length > 1 ? 'traen' : 'trae') + ' operario en el alquiler y la cuadrilla tiene ' + motorCorto_(cuantos) +
        ' operador' + (cuantos === 1 ? '' : 'es') + ': puede estar contado dos veces.' });
    });
  }

  return {
    derivados: der,
    renglones: renglones,
    rubros: rubros,
    total: { porUnidad: total, usd: d.dolar > 0 ? total / d.dolar : 0, porM2: aM2(total), porMes: total * d.prodMes },
    conK: d.ks.map(function (k) { return { k: k, porUnidad: total * k, porM2: aM2(total * k), porMes: total * k * d.prodMes }; }),
    avisos: avisos
  };
}
