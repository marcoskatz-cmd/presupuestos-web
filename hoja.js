/* Presupuestador INGECO — Inicio, Costeos y la hoja de costeo viva (spec 2026-12-15, entrega 1).
 * Las cuentas las hace SIEMPRE el motor (motor.js, copia exacta del servidor): acá solo se pinta.
 * app.js crea esto con window.PresuHoja(P) pasándole sus utilidades.
 */
window.PresuHoja = function (P) {
  'use strict';
  var api = P.api, esc = P.esc, toast = P.toast, fallo = P.fallo, ir = P.ir, titulo = P.titulo, $ = P.$, $$ = P.$$, ICONO = P.ICONO, S = P.S;
  var N = motorNumero, F = motorFormato;

  // ======================= utilidades =======================
  function hoyISO() { return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function fecha(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function corto(n) { n = Number(n) || 0; return Math.abs(n - Math.round(n)) < 1e-9 ? F(n, 0) : F(n, 2).replace(/,?0+$/, ''); }
  function pesos(n) { return n == null ? '—' : '$ ' + F(n, Math.abs(n) < 100 && n % 1 ? 2 : 0); }
  function usd(n) { return n == null ? '—' : 'US$ ' + F(n, 2); }
  function deCampo(v) { // número del servidor → texto argentino para el campo; el texto se deja como lo escribió la persona
    if (v === '' || v == null) return '';
    if (typeof v === 'number') { var d = (String(v).split('.')[1] || '').length; return F(v, Math.min(d, 4)); }
    return String(v);
  }
  function nuevoId() { return 'R' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4); }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  /** Id de este celular/navegador: el servidor lo usa para no tomar como choque un reintento propio. */
  function dispositivo() {
    var d = ''; try { d = localStorage.getItem('presu-dispositivo') || ''; } catch (e) { }
    if (!d) { d = 'D' + Math.random().toString(36).slice(2, 12); try { localStorage.setItem('presu-dispositivo', d); } catch (e) { } }
    return d;
  }
  function miNombre() { return S.ini ? S.ini.usuario.nombre : ''; }
  var ICO = {
    mas: '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    puntos: '<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/></svg>',
    deshacer: '<svg class="i" viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
    rehacer: '<svg class="i" viewBox="0 0 24 24"><path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/></svg>',
    reloj: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    hoja: '<svg class="i" viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
    plantilla: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 17.5h7M17.5 14v7"/></svg>',
    copiar: '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>',
    pliego: '<svg class="i" viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 15l2 2 4-4"/></svg>',
    cerrar: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    agarre: '<svg class="i" viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="18" r="1.4"/></svg>',
    chispa: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/></svg>',
    enviar: '<svg class="i" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    comparar: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>',
    rama: '<svg class="i" viewBox="0 0 24 24"><circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="9" r="2"/><path d="M6 7v10M18 11c0 4-6 3-11 6"/></svg>'
  };
  // Mientras se arrastra un renglón con el dedo, la página no se mueve (salvo el autodesplazamiento).
  document.addEventListener('touchmove', function (e) { if (document.body.classList.contains('arrastrando') && e.cancelable) e.preventDefault(); }, { passive: false });
  function etiquetaOrigen(o) { return o === 'referencia' ? 'Referencia' : o === 'venta' ? 'Precio de venta' : 'Costeo'; }

  // ======================= memoria de precios (lista reutilizable) =======================
  function filaMemoria(x, i) {
    var unidad = x.unidadValor ? ' / ' + esc(x.unidadValor) : '';
    var donde = x.origen === 'costeo' ? esc(x.costeoNombre) + (x.esPlantilla ? ' (plantilla)' : '') : esc(x.fuente || '');
    return '<button class="mem" data-mem="' + i + '"><span class="mem-txt"><span class="mem-origen o-' + esc(x.origen) + '">' + etiquetaOrigen(x.origen) + '</span> <b>' + esc(x.concepto) + '</b>' +
      '<small>' + donde + (x.autor ? ' · ' + esc(x.autor) : '') + (x.fecha ? ' · ' + fecha(x.fecha) : '') +
      (x.tipoFuente === 'supuesto' ? ' · <span class="txt-ambar">supuesto</span>' : '') + (x.vieja ? ' · <span class="txt-ambar">viejo</span>' : '') + '</small></span>' +
      '<span class="mem-num"><b>' + (x.moneda === 'USD' ? usd(x.valor) : pesos(x.valor)) + unidad + '</b>' +
      (x.moneda === 'USD' ? '<small>' + pesos(x.comparableArs) + '</small>' : '') + '</span></button>';
  }
  /** Buscador de precios dentro de `caja`. alElegir(x) se llama al tocar un resultado. */
  function buscadorMemoria(caja, texto, alElegir, ayuda) {
    caja.innerHTML = '<div class="buscador">' + ICONO.lupa + '<input type="search" placeholder="Buscar un precio: rodillo, gasoil, flete…" value="' + esc(texto || '') + '" data-memq></div>' +
      '<div data-memres>' + (ayuda ? '<p class="nota">' + ayuda + '</p>' : '') + '</div>';
    var inp = $('[data-memq]', caja), res = $('[data-memres]', caja), t, ultimo = null;
    function buscar() {
      var q = inp.value.trim();
      if (!q) { res.innerHTML = ayuda ? '<p class="nota">' + ayuda + '</p>' : ''; return; }
      res.innerHTML = '<div class="cargando" style="padding:20px 0"><div class="spinner"></div></div>';
      var pedido = ultimo = api('buscarPrecios', { texto: q });
      pedido.then(function (lista) {
        if (pedido !== ultimo) return;
        if (!lista.length) { res.innerHTML = '<div class="vacio">No hay precios con "' + esc(q) + '". Probá con otra palabra.</div>'; return; }
        res.innerHTML = lista.map(filaMemoria).join('');
        $$('[data-mem]', res).forEach(function (b) { b.onclick = function () { alElegir(lista[Number(b.dataset.mem)]); }; });
      }).catch(function (e) { if (pedido === ultimo) { res.innerHTML = ''; fallo(e); } });
    }
    inp.addEventListener('input', function () { clearTimeout(t); t = setTimeout(buscar, 350); });
    if (texto) buscar();
    return inp;
  }

  // ======================= INICIO =======================
  function pantallaInicio() {
    titulo('Presupuestador');
    $('#vista').innerHTML = '<section class="pagina inicio">' +
      '<h2>¿Qué querés costear?</h2>' +
      '<div class="buscador">' + ICONO.lupa + '<input type="search" id="buscaTodo" placeholder="Buscar costeos, presupuestos o precios"></div>' +
      '<div id="resTodo"></div>' +
      '<div id="empezar"><div class="empezar">' +
      '<button class="op" id="opPlantilla">' + ICO.plantilla + '<b>De una plantilla</b><small>Renglones ya armados</small></button>' +
      '<button class="op" id="opAnterior">' + ICO.copiar + '<b>De un costeo anterior</b><small>Lo duplica y lo cambiás</small></button>' +
      '<button class="op" id="opBlanco">' + ICO.hoja + '<b>En blanco</b><small>Hoja vacía</small></button>' +
      '<button class="op" id="opPliego">' + ICO.pliego + '<b>De un pliego</b><small>Claude lo lee</small></button>' +
      '</div><div id="elegirDe"></div>' +
      '<h3 class="subtitulo">Últimos costeos</h3><div id="recCosteos"><div class="cargando" style="padding:20px 0"><div class="spinner"></div></div></div>' +
      '<h3 class="subtitulo">Últimos presupuestos</h3><div id="recPres"></div>' +
      '<p class="nota" style="margin-top:14px">¿Un presupuesto sin costeo? <button class="btn texto" id="opPres">Armarlo directo</button></p></div></section>';
    $('#opBlanco').onclick = function () { crear({ desde: 'blanco' }, this); };
    $('#opPliego').onclick = function () { ir('#/pliego'); };
    $('#opPres').onclick = function () { ir('#/nuevo/blanco'); };
    $('#opPlantilla').onclick = function () { elegirOrigen(true); };
    $('#opAnterior').onclick = function () { elegirOrigen(false); };
    Promise.all([api('costeos'), S.lista ? Promise.resolve(S.lista) : api('listar')]).then(function (r) {
      S.costeos = r[0]; S.lista = r[1];
      $('#recCosteos') && ($('#recCosteos').innerHTML = r[0].length ? r[0].slice(0, 5).map(cardCosteo).join('') : '<div class="vacio">Todavía no hay costeos. Empezá con una plantilla.</div>');
      $('#recPres') && ($('#recPres').innerHTML = r[1].slice(0, 4).map(cardPresChica).join('') || '<div class="vacio">Todavía no hay presupuestos.</div>');
      enlazarCards($('#vista'));
    }).catch(fallo);
    var t;
    $('#buscaTodo').addEventListener('input', function () { clearTimeout(t); var q = this.value; t = setTimeout(function () { buscarTodo(q); }, 300); });
  }
  function crear(payload, btn) {
    P.ocupado(btn, true, 'Armando la hoja…');
    api('nuevoCosteo', payload).then(function (c) { S.costeos = null; abrirConDatos(c); }).catch(function (e) { P.ocupado(btn, false); fallo(e); });
  }
  function elegirOrigen(plantillas) {
    var caja = $('#elegirDe');
    caja.innerHTML = '<div class="tarjeta"><h3>' + (plantillas ? 'Elegí una plantilla' : 'Elegí el costeo a duplicar') + '</h3><div data-lista><div class="spinner"></div></div></div>';
    api('costeos', { plantillas: plantillas }).then(function (l) {
      var lista = $('[data-lista]', caja);
      if (!l.length) { lista.innerHTML = '<div class="vacio">' + (plantillas ? 'No hay plantillas todavía. Cualquier hoja se guarda como plantilla desde su menú.' : 'Todavía no hay costeos.') + '</div>'; return; }
      lista.innerHTML = l.map(function (c) { return '<button class="ref" data-origen="' + esc(c.id) + '"><span><span class="nombre">' + esc(c.nombre) + '</span><br><span class="sub">' + esc(c.autorNombre) + ' · ' + fecha(c.modificadoEn) + '</span></span><span class="valor">' + pesos(c.porUnidad) + '<br><span class="sub">por ' + esc(c.unidad) + '</span></span></button>'; }).join('');
      $$('[data-origen]', lista).forEach(function (b) { b.onclick = function () { crear({ desde: 'costeo', id: b.dataset.origen }, b); }; });
      caja.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(fallo);
  }
  function cardCosteo(c) {
    return '<button class="card-pres" data-costeo="' + esc(c.id) + '"><div class="l1"><span class="obra">' + esc(c.nombre) + '</span>' +
      '<span class="total importe">' + pesos(c.porUnidad) + '<small>/' + esc(c.unidad) + '</small></span></div>' +
      '<div class="l3"><span>' + (c.rubro ? esc(c.rubro) + ' · ' : '') + esc(c.modificadoPorNombre || c.autorNombre) + ' · ' + fecha(c.modificadoEn) +
      (c.escenarios ? '<br><span class="chip-esc">' + ICO.rama + ' ' + c.escenarios + (c.escenarios === 1 ? ' escenario' : ' escenarios') + (c.elegido ? ' · vale: ' + esc(c.elegido) : '') + '</span>' : '') + '</span>' +
      '<span>' + (c.porM2 != null && c.unidad === 't' ? pesos(c.porM2) + '/m²' : '') + '</span></div></button>';
  }
  function cardPresChica(p) {
    return '<button class="card-pres" data-pres="' + esc(p.id) + '"><div class="l1"><span class="obra">' + esc(p.obra) + '</span>' + P.chipEstado(p.estado) + '</div>' +
      '<div class="l3"><span>' + esc(p.id) + ' · ' + esc(p.comitente || 'Sin comitente') + '</span><span class="total">' + (p.total != null ? P.plata(p.total, p.moneda) : '') + '</span></div></button>';
  }
  function enlazarCards(raiz) {
    $$('[data-costeo]', raiz).forEach(function (b) { b.onclick = function () { ir('#/costeo/' + encodeURIComponent(b.dataset.costeo)); }; });
    $$('[data-pres]', raiz).forEach(function (b) { b.onclick = function () { ir('#/ver/' + encodeURIComponent(b.dataset.pres)); }; });
  }
  function buscarTodo(q) {
    var caja = $('#resTodo'), emp = $('#empezar');
    if (!caja) return;
    q = q.trim();
    if (!q) { caja.innerHTML = ''; emp.hidden = false; return; }
    emp.hidden = true;
    var w = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/);
    var tiene = function (s) { s = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); return w.every(function (x) { return s.indexOf(x) >= 0; }); };
    var cs = (S.costeos || []).filter(function (c) { return tiene(c.nombre + ' ' + c.rubro + ' ' + c.autorNombre); });
    var ps = (S.lista || []).filter(function (p) { return tiene(p.obra + ' ' + p.comitente + ' ' + p.id + ' ' + p.expediente); });
    caja.innerHTML = '<h3 class="subtitulo">Costeos</h3>' + (cs.slice(0, 8).map(cardCosteo).join('') || '<p class="nota">Ninguno.</p>') +
      '<h3 class="subtitulo">Presupuestos</h3>' + (ps.slice(0, 8).map(cardPresChica).join('') || '<p class="nota">Ninguno.</p>') +
      '<h3 class="subtitulo">Precios</h3><div id="resPrecios"></div>';
    enlazarCards(caja);
    var rp = $('#resPrecios');
    rp.innerHTML = '<div class="spinner"></div>';
    api('buscarPrecios', { texto: q }).then(function (l) {
      if (!$('#resPrecios') || $('#buscaTodo').value.trim() !== q) return;
      rp.innerHTML = l.length ? l.slice(0, 12).map(filaMemoria).join('') : '<p class="nota">Ninguno.</p>';
      $$('[data-mem]', rp).forEach(function (b) { b.onclick = function () { abrirOrigenMemoria(l[Number(b.dataset.mem)]); }; });
    }).catch(fallo);
  }
  function abrirOrigenMemoria(x) {
    if (x.costeoId) return ir('#/costeo/' + encodeURIComponent(x.costeoId));
    if (x.presupuestoId) return ir('#/ver/' + encodeURIComponent(x.presupuestoId));
    ir('#/precios/referencias');
  }

  // ======================= COSTEOS (lista) =======================
  function pantallaCosteos(sub) {
    var plantillas = sub === 'plantillas';
    titulo('Costeos');
    $('#vista').innerHTML = '<section class="pagina"><div class="segmento"><button data-seg="" class="' + (plantillas ? '' : 'sel') + '">Costeos</button><button data-seg="plantillas" class="' + (plantillas ? 'sel' : '') + '">Plantillas</button></div>' +
      '<div class="buscador">' + ICONO.lupa + '<input type="search" id="buscaCosteo" placeholder="Buscar por nombre o rubro"></div>' +
      '<div id="listaCosteos"><div class="cargando"><div class="spinner"></div></div></div>' +
      '<div class="botones"><button class="btn primario" id="nuevoCosteo">' + ICO.mas + ' Costeo nuevo</button></div></section>';
    $$('[data-seg]').forEach(function (b) { b.onclick = function () { ir('#/costeos' + (b.dataset.seg ? '/' + b.dataset.seg : '')); }; });
    $('#nuevoCosteo').onclick = function () { ir('#/inicio'); };
    api('costeos', { plantillas: plantillas }).then(function (l) {
      if (!plantillas) S.costeos = l;
      var pintar = function () {
        var q = ($('#buscaCosteo') || {}).value || '';
        var w = q.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean);
        var f = l.filter(function (c) { var s = (c.nombre + ' ' + c.rubro + ' ' + c.autorNombre).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); return w.every(function (x) { return s.indexOf(x) >= 0; }); });
        var caja = $('#listaCosteos'); if (!caja) return;
        caja.innerHTML = '<div class="contador">' + f.length + (f.length === 1 ? (plantillas ? ' plantilla' : ' costeo') : (plantillas ? ' plantillas' : ' costeos')) + '</div>' +
          (f.map(cardCosteo).join('') || '<div class="vacio">' + (plantillas ? 'No hay plantillas. Cualquier hoja se guarda como plantilla desde su menú (⋯).' : 'No hay costeos todavía.') + '</div>');
        enlazarCards(caja);
      };
      pintar();
      $('#buscaCosteo').addEventListener('input', pintar);
    }).catch(fallo);
  }

  // ======================= LA HOJA =======================
  var H = null;          // hoja abierta
  var CLAVE = function (id) { return 'costeo-pendiente-' + id; };
  var CHATS = {};        // charla con Claude por hoja base (la comparten sus escenarios)
  var DATOS = [
    ['espesorCm', 'Espesor (cm)'], ['anchoM', 'Ancho (m)'], ['densidad', 'Densidad (t/m³)'],
    ['prodDia', 'Producción por día'], ['prodMes', 'Producción por mes'], ['diasPagos', 'Días que se pagan por mes'],
    ['dolar', 'Dólar ($ por US$ 1)'], ['distanciaKm', 'Distancia de transporte (km)']
  ];
  var PRINCIPAL = { unidad: 'precio', porcentaje: 'precio', conK: 'precio', alquiler: 'precioMes', dia: 'precioDia', viaje: 'precioViaje', superficie: 'precio' };
  var FORMA_POR_RUBRO = { 'Equipos': 'alquiler', 'Mano de obra': 'cuadrilla', 'Transporte': 'viaje' };

  function pantallaHoja(id) {
    salir();
    titulo('Hoja de costeo');
    P.cargando('Abriendo la hoja…');
    api('costeo', { id: id }).then(abrirConDatos).catch(function (e) { fallo(e); ir('#/costeos'); });
  }

  function abrirConDatos(c) {
    var id = c.costeo.id;
    if (location.hash !== '#/costeo/' + encodeURIComponent(id)) history.pushState(null, '', '#/costeo/' + encodeURIComponent(id));
    var esEsc = !!c.costeo.escenarioDe, famId = c.costeo.escenarioDe || id;
    H = { id: id, costeo: c.costeo, hoja: c.hoja, modificado: c.costeo.modificado, nombre: esEsc ? c.costeo.nombreEscenario : c.costeo.nombre, rubro: c.costeo.rubro,
      sucio: false, guardando: false, estado: 'guardado', deshacer: [], rehacer: [], datosAbiertos: !c.hoja.renglones.length, vista: 'unidad',
      desglose: false, editando: null, conflictoPendiente: null, chat: CHATS[famId] || null,
      esEscenario: esEsc, famId: famId, familia: c.familia || [], base: c.base ? c.base.hoja : null,
      guardada: copia(c.hoja), presupuestos: c.presupuestos || [] };   // la última hoja que tiene el servidor: de ahí parten los cambios propios
    // ¿Quedaron cambios en este celular sin mandar?
    var pend = null; try { pend = JSON.parse(localStorage.getItem(CLAVE(id)) || 'null'); } catch (e) { pend = null; }
    if (pend && pend.hoja) {
      var mismoPropio = H.esEscenario && pend.base && String(pend.modificado).split('.')[0] === String(H.modificado).split('.')[0];
      if (String(pend.modificado) === String(H.modificado) || mismoPropio) {
        if (mismoPropio) { H.base = pend.base; H.modificado = pend.modificado; }   // solo se movió la base: al mandar, el servidor junta
        H.hoja = pend.hoja; if (pend.nombre) H.nombre = pend.nombre; if (pend.rubro !== undefined) H.rubro = pend.rubro; H.sucio = true;
        toast('Recuperé los cambios que quedaron en este celular. Se mandan ahora.', 'ok');
      } else H.conflictoPendiente = pend;
    }
    if (P.marcarTab) P.marcarTab('costeos');
    window.scrollTo(0, 0);
    pintarHoja();
    if (H.sucio) programarGuardado(10);
  }

  function calcular() {
    H.res = motorCalcular({ datos: Object.assign({}, H.hoja.datos, { hoy: hoyISO(), diasViejo: Number((S.ini.parametros || {}).DIAS_REFERENCIA_VIEJA) || 60 }), renglones: H.hoja.renglones });
    return H.res;
  }
  function unidad() { return (H.hoja.datos.unidad || 't'); }
  function resDe(id) { return (H.res.renglones || []).find(function (x) { return x.id === id; }) || {}; }

  function pintarHoja() {
    calcular();
    tituloHoja();
    document.body.classList.add('con-barra-res');
    $('#vista').innerHTML = '<section class="pagina hoja">' +
      '<div class="hoja-cab"><button class="volver" data-volver>' + ICONO.atras + ' Costeos</button><span class="estado-guardado" id="estadoGuardado"></span>' +
      '<span class="hoja-acc"><button class="barra-btn" id="btnDeshacer" aria-label="Deshacer">' + ICO.deshacer + '</button><button class="barra-btn" id="btnRehacer" aria-label="Rehacer">' + ICO.rehacer + '</button>' +
      '<button class="barra-btn" id="btnMenu" aria-label="Más opciones">' + ICO.puntos + '</button></span></div>' +
      '<div id="avisoHoja"></div>' +
      (H.esEscenario ? '<div class="esc-de">' + ICO.rama + ' Escenario de <button type="button" class="btn texto" data-irbase>' + esc(H.costeo.nombre) + '</button></div>' : '') +
      '<input class="nombre-hoja" id="nombreHoja" value="' + esc(H.nombre) + '" aria-label="' + (H.esEscenario ? 'Nombre del escenario' : 'Nombre de la hoja') + '" maxlength="' + (H.esEscenario ? 60 : 120) + '">' +
      (H.esEscenario ? '' : '<div class="sub-hoja"><select id="rubroHoja" class="chip-sel"><option value="">Sin rubro</option>' + S.ini.listas.RUBRO.map(function (r) { return '<option' + (r === H.rubro ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>' +
      '<span class="nota">' + (H.costeo.esPlantilla ? 'Plantilla · ' : '') + 'de ' + esc(H.costeo.autorNombre) + '</span></div>') +
      '<div id="dePliego"></div><div id="escenarios"></div><div id="enPresupuestos"></div>' +
      '<div id="menuHoja"></div>' +
      '<div class="tarjeta datos-obra" id="datosObra"></div>' +
      '<div id="rubros"></div>' +
      '<div class="botones"><button class="btn" id="agregarRubro">' + ICO.mas + ' Agregar rubro</button></div>' +
      '</section>';
    var barra = document.getElementById('barraRes');
    if (!barra) { barra = document.createElement('div'); barra.id = 'barraRes'; barra.className = 'barra-res'; document.body.appendChild(barra); }
    pintarDatos(); pintarRubros(); pintarBarra(); pintarEstado(); pintarAvisoHoja(); pintarEscenarios(); pintarEnPresupuestos();
    botonClaude();
    if ($('[data-irbase]')) $('[data-irbase]').onclick = function () { irA(H.famId); };
    if (H.chat && H.chat.abierto && !document.getElementById('chatPanel')) abrirChat();
    $('[data-volver]').onclick = function () { ir('#/costeos'); };
    $('#btnDeshacer').onclick = deshacer;
    $('#btnRehacer').onclick = rehacer;
    $('#btnMenu').onclick = menuHoja;
    $('#agregarRubro').onclick = agregarRubro;
    var nom = $('#nombreHoja');
    nom.addEventListener('focus', foto);
    nom.addEventListener('input', function () { tomarFoto(); H.nombre = nom.value; tituloHoja(); var t = $('.esc-tab.activo .esc-n'); if (t && H.esEscenario) t.textContent = nom.value; cambio(); });
    if ($('#rubroHoja')) $('#rubroHoja').onchange = function () { guardarFoto(); H.rubro = this.value; cambio(true); };
    actualizarBotonesDeshacer();
  }

  // ---------- deshacer / rehacer ----------
  var fotoPendiente = null;
  function estadoActual(h) { h = h || H; return JSON.stringify({ hoja: h.hoja, nombre: h.nombre, rubro: h.rubro }); }
  function foto() { fotoPendiente = estadoActual(); }                     // al entrar a un campo
  function tomarFoto() { if (fotoPendiente) { H.serie = (H.serie || 0) + 1; H.deshacer.push(fotoPendiente); H.rehacer = []; fotoPendiente = null; actualizarBotonesDeshacer(); } }
  function guardarFoto() { H.serie = (H.serie || 0) + 1; H.deshacer.push(estadoActual()); H.rehacer = []; if (H.deshacer.length > 200) H.deshacer.shift(); actualizarBotonesDeshacer(); }
  function restaurar(json) { var o = JSON.parse(json); H.hoja = o.hoja; H.nombre = o.nombre; H.rubro = o.rubro; cerrarEditor(true); pintarHoja(); cambio(true); }
  function deshacer() { if (!H.deshacer.length) return; H.serie = (H.serie || 0) + 1; H.rehacer.push(estadoActual()); restaurar(H.deshacer.pop()); toast('Deshecho.'); }
  function rehacer() { if (!H.rehacer.length) return; H.serie = (H.serie || 0) + 1; H.deshacer.push(estadoActual()); restaurar(H.rehacer.pop()); toast('Rehecho.'); }
  function actualizarBotonesDeshacer() {
    if ($('#btnDeshacer')) $('#btnDeshacer').disabled = !H.deshacer.length;
    if ($('#btnRehacer')) $('#btnRehacer').disabled = !H.rehacer.length;
  }

  // ---------- datos de la obra ----------
  function resumenDatos() {
    var d = H.hoja.datos, u = unidad(), p = [];
    p.push('Por ' + u);
    if (N(d.espesorCm)) p.push(corto(N(d.espesorCm)) + ' cm');
    if (N(d.anchoM)) p.push(corto(N(d.anchoM)) + ' m de ancho');
    if (N(d.prodDia)) p.push(corto(N(d.prodDia)) + ' ' + u + '/día');
    if (N(d.prodMes)) p.push(corto(N(d.prodMes)) + ' ' + u + '/mes');
    if (N(d.dolar)) p.push('US$ 1 = $ ' + corto(N(d.dolar)));
    if (N(d.distanciaKm)) p.push(corto(N(d.distanciaKm)) + ' km');
    return p.join(' · ');
  }
  function textoDerivados() {
    var der = H.res.derivados, d = H.hoja.datos, u = unidad(), p = [];
    if (der.tPorM2) p.push(corto(N(d.espesorCm) / 100) + ' m × ' + corto(N(d.densidad)) + ' t/m³ = <b>' + F(der.tPorM2, 3).replace(/,?0+$/, '') + ' t/m²</b>');
    if (der.diasTrab) p.push(corto(N(d.prodMes)) + ' ÷ ' + corto(N(d.prodDia)) + ' = <b>' + corto(Math.round(der.diasTrab * 10) / 10) + ' días trabajados</b> por mes');
    if (der.m2Mes && u === 't') p.push('<b>' + F(der.m2Mes, 0) + ' m²/mes</b>');
    if (der.avanceMMes) p.push('<b>' + F(der.avanceMMes, 0) + ' m</b> de avance por mes');
    if (N(d.prodDia) && !N(d.prodMes)) p.push('<span class="txt-ambar">Falta la producción por mes</span>');
    if (!N(d.prodDia) && N(d.prodMes)) p.push('<span class="txt-ambar">Falta la producción por día</span>');
    return p.join(' · ');
  }
  function pintarDatos() {
    var caja = $('#datosObra'), d = H.hoja.datos, u = unidad();
    if (!H.datosAbiertos) {
      caja.innerHTML = '<button class="datos-resumen" id="abrirDatos"><span><b>Datos de la obra</b><small>' + esc(resumenDatos()) + '</small></span>' + ICONO.abajo + '</button>' +
        '<div class="derivados" id="derivados">' + textoDerivados() + '</div>';
      $('#abrirDatos').onclick = function () { H.datosAbiertos = true; pintarDatos(); };
      return;
    }
    caja.innerHTML = '<button class="datos-resumen" id="cerrarDatos"><span><b>Datos de la obra</b><small>Todo lo que usan los renglones</small></span>' + ICONO.arriba + '</button>' +
      '<div class="grilla-datos"><label class="campo"><span>Se costea por</span><select data-dato="unidad">' + ['t', 'm²', 'm³', 'ml', 'u'].map(function (x) { return '<option' + (x === u ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      DATOS.map(function (x) {
        var l = x[1] + (x[0] === 'prodDia' || x[0] === 'prodMes' ? ' (' + u + ')' : '');
        return '<label class="campo"><span>' + esc(l) + '</span><input inputmode="decimal" data-dato="' + x[0] + '" value="' + esc(deCampo(d[x[0]])) + '"></label>';
      }).join('') + '</div><div class="derivados" id="derivados">' + textoDerivados() + '</div>';
    $('#cerrarDatos').onclick = function () { H.datosAbiertos = false; pintarDatos(); };
    $$('[data-dato]', caja).forEach(function (inp) {
      inp.addEventListener('focus', foto);
      inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', function () {
        if (inp.tagName === 'SELECT') guardarFoto(); else tomarFoto();
        H.hoja.datos[inp.dataset.dato] = inp.value;
        if (inp.tagName === 'SELECT') { pintarDatos(); }
        recalcular();
        cambio();
      });
    });
  }

  // ---------- rubros y renglones ----------
  function pintarRubros() {
    var caja = $('#rubros'); if (!caja) return;
    var u = '/' + unidad();
    var rubros = H.hoja.rubros.slice();
    H.hoja.renglones.forEach(function (r) { if (rubros.indexOf(r.rubro) < 0) rubros.push(r.rubro); });
    H.hoja.rubros = rubros;
    var avisosPor = {};
    (H.res.avisos || []).forEach(function (a) { (avisosPor[a.renglonId] = avisosPor[a.renglonId] || []).push(a); });
    var resaltar = H.resaltarVarios || {};
    var dif = difBase();
    caja.innerHTML = rubros.map(function (rb, ir_) {
      var sub = (H.res.rubros || []).find(function (x) { return x.rubro === rb; });
      var filas = H.hoja.renglones.filter(function (r) { return r.rubro === rb; });
      return '<div class="rubro" data-rubro="' + esc(rb) + '"><div class="rubro-cab"><h3>' + esc(rb) + '</h3><span class="rubro-sub">' +
        (sub ? pesos(sub.subtotal) + u + ' · ' + F(sub.incidencia, 1) + ' %' : '') + '</span><button class="barra-btn" data-menurubro="' + ir_ + '" aria-label="Opciones del rubro">' + ICO.puntos + '</button></div>' +
        '<div data-menu-rubro="' + ir_ + '"></div><div class="rg-lista" data-lista="' + esc(rb) + '">' +
        filas.map(function (r) {
          var x = resDe(r.id), av = (avisosPor[r.id] || []);
          var supuesto = av.some(function (a) { return a.tipo === 'supuesto'; }), viejo = av.some(function (a) { return a.tipo === 'viejo'; });
          var otros = av.filter(function (a) { return a.tipo !== 'supuesto' && a.tipo !== 'viejo' && !(a.tipo === 'vacio' && !x.error); });
          return '<div class="rg-fila" data-fila="' + esc(r.id) + '"><div class="rg-atras"><button type="button" class="rg-a-dup" data-dup="' + esc(r.id) + '" tabindex="-1">' + ICO.copiar + 'Duplicar</button>' +
            '<button type="button" class="rg-a-sac" data-sac="' + esc(r.id) + '" tabindex="-1">' + ICONO.tacho + 'Sacar</button></div>' +
            '<div class="rg' + (x.error ? ' con-error' : '') + (dif && dif.renglones[r.id] ? ' esc-cambiado' : '') + (H.resaltar === r.id || resaltar[r.id] ? ' resaltado' : '') + '" data-rg="' + esc(r.id) + '" role="button" tabindex="0" aria-label="' + esc((r.concepto || 'Renglón sin nombre') + ': tocá para editar') + '">' +
            '<span class="rg-agarre" data-agarre aria-label="Arrastrar para mover" title="Arrastrar para mover">' + ICO.agarre + '</span>' +
            '<span class="rg-txt"><b>' + esc(r.concepto || 'Renglón sin nombre') + '</b>' +
            (supuesto ? ' <span class="badge-supuesto">supuesto</span>' : '') + (viejo ? ' <span class="badge-vieja">' + ICO.reloj + ' viejo</span>' : '') +
            (dif && dif.renglones[r.id] ? ' <span class="badge-esc">' + (dif.renglones[r.id] === 'nuevo' ? 'nuevo acá' : 'cambiado acá') + '</span>' : '') +
            '<small>' + esc(x.error ? '' : x.cuenta) + '</small></span><span class="rg-num"><b>' + (x.error ? '—' : pesos(x.porUnidad)) + '</b><small>' + (x.error ? '' : F(x.incidencia, 1) + ' %') + '</small></span>' +
            '<button type="button" class="rg-rapido" data-sac="' + esc(r.id) + '" aria-label="Sacar ' + esc(r.concepto || 'renglón') + '" title="Sacar">' + ICONO.tacho + '</button></div>' +
            otros.map(function (a) { return '<div class="aviso ' + (a.tipo === 'vacio' ? 'error' : 'ambar') + ' aviso-rg">' + ICONO.alerta + '<div>' + esc(a.texto) + '</div></div>'; }).join('') + '</div>';
        }).join('') +
        '</div><button class="agregar-rg" data-agregar="' + esc(rb) + '">' + ICO.mas + ' Agregar a ' + esc(rb.toLowerCase()) + '</button></div>';
    }).join('');
    $$('[data-rg]', caja).forEach(enlazarGesto);
    $$('[data-sac]', caja).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); sacarRenglon(b.dataset.sac); }; });
    $$('[data-dup]', caja).forEach(function (b) { b.onclick = function (e) { e.stopPropagation(); duplicarRenglon(b.dataset.dup, false); }; });
    $$('[data-agregar]', caja).forEach(function (b) { b.onclick = function () { agregarRenglon(b.dataset.agregar); }; });
    $$('[data-menurubro]', caja).forEach(function (b) { b.onclick = function () { menuRubro(Number(b.dataset.menurubro)); }; });
  }

  // ---------- gestos sobre un renglón: tocar = editar · deslizar a la izquierda = duplicar/sacar · agarradera o dedo quieto = arrastrar ----------
  var abierto = null;   // renglón con las acciones de atrás a la vista
  function cerrarDeslizado() { if (abierto) { abierto.style.transform = ''; abierto.classList.remove('deslizado'); abierto = null; } }
  function enlazarGesto(el) {
    var id = el.dataset.rg;
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirEditor(id); } });
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target.closest('.rg-rapido')) return;
      var x0 = e.clientX, y0 = e.clientY, modo = null, dx = 0, base = el.classList.contains('deslizado') ? -ANCHO_ACC : 0;
      var enAgarre = !!e.target.closest('[data-agarre]');
      var tLargo = null;
      if (enAgarre) { e.preventDefault(); empezarArrastre(el, e); return; }
      tLargo = setTimeout(function () { if (!modo) { modo = 'arrastre'; if (navigator.vibrate) navigator.vibrate(15); empezarArrastre(el, e, true); } }, 450);
      function mover(ev) {
        var mx = ev.clientX - x0, my = ev.clientY - y0;
        if (!modo) {
          if (Math.abs(my) > 8 && Math.abs(my) > Math.abs(mx)) { modo = 'scroll'; clearTimeout(tLargo); return soltar(); }
          if (Math.abs(mx) > 8) { modo = 'desliza'; clearTimeout(tLargo); if (abierto && abierto !== el) cerrarDeslizado(); el.classList.add('moviendo'); try { el.setPointerCapture(ev.pointerId); } catch (er) { } }
        }
        if (modo === 'desliza') { dx = Math.min(0, Math.max(-el.offsetWidth, base + mx)); el.style.transform = 'translateX(' + dx + 'px)'; }
      }
      function fin(ev) {
        clearTimeout(tLargo);
        soltar();
        if (modo === 'arrastre' || modo === 'scroll') return;
        if (modo === 'desliza') {
          el.classList.remove('moviendo');
          if (dx < -el.offsetWidth * 0.6) { el.style.transform = 'translateX(-100%)'; setTimeout(function () { sacarRenglon(id); }, 120); return; }
          if (dx < -ANCHO_ACC / 2) { el.style.transform = 'translateX(' + (-ANCHO_ACC) + 'px)'; el.classList.add('deslizado'); abierto = el; }
          else { el.style.transform = ''; el.classList.remove('deslizado'); if (abierto === el) abierto = null; }
          return;
        }
        if (ev.type === 'pointercancel') return;
        if (el.classList.contains('deslizado')) { cerrarDeslizado(); return; }
        cerrarDeslizado();
        abrirEditor(id);
      }
      function soltar() { el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', fin); el.removeEventListener('pointercancel', fin); }
      el.addEventListener('pointermove', mover);
      el.addEventListener('pointerup', fin);
      el.addEventListener('pointercancel', fin);
    });
  }
  var ANCHO_ACC = 176;

  /** Arrastrar un renglón (con la agarradera, o manteniendo el dedo quieto): se reordena en vivo, también a otro rubro. */
  function empezarArrastre(el, e) {
    cerrarDeslizado();
    var fila = el.closest('.rg-fila'), id = el.dataset.rg;
    var r = renglon(id); if (!r || !fila) return;
    var alto = fila.offsetHeight, rect = fila.getBoundingClientRect();
    var fantasma = fila.cloneNode(true);
    fantasma.className = 'rg-fila rg-fantasma';
    fantasma.style.width = rect.width + 'px'; fantasma.style.left = rect.left + 'px'; fantasma.style.top = rect.top + 'px';
    document.body.appendChild(fantasma);
    fila.classList.add('rg-hueco'); fila.style.height = alto + 'px';
    document.body.classList.add('arrastrando');
    var offY = e.clientY - rect.top, ultimoY = e.clientY, raf = null;
    try { el.setPointerCapture(e.pointerId); } catch (er) { }
    function ubicar(y) {
      fantasma.style.top = (y - offY) + 'px';
      var listas = $$('.rg-lista');
      var destino = null, antesDe = null;
      for (var i = 0; i < listas.length && !destino; i++) {
        var l = listas[i], rr = l.closest('.rubro').getBoundingClientRect();
        if (y < rr.top - 6 || y > rr.bottom + 6) continue;
        destino = l;
        var filas = $$('.rg-fila', l).filter(function (f) { return f !== fila; });
        for (var j = 0; j < filas.length; j++) { var b = filas[j].getBoundingClientRect(); if (y < b.top + b.height / 2) { antesDe = filas[j]; break; } }
      }
      if (!destino) return;
      if (antesDe) { if (fila.nextSibling !== antesDe) destino.insertBefore(fila, antesDe); }
      else if (fila.parentNode !== destino || fila.nextSibling) destino.appendChild(fila);
    }
    function auto() {
      var limiteAbajo = window.innerHeight - (document.getElementById('barraRes') ? document.getElementById('barraRes').offsetHeight : 0) - 70;
      var v = ultimoY < 90 ? -12 : ultimoY > limiteAbajo ? 12 : 0;
      if (v) { window.scrollBy(0, v); ubicar(ultimoY); }
      raf = requestAnimationFrame(auto);
    }
    raf = requestAnimationFrame(auto);
    function mover(ev) { ev.preventDefault(); ultimoY = ev.clientY; ubicar(ev.clientY); }
    function fin() {
      cancelAnimationFrame(raf);
      document.removeEventListener('pointermove', mover); document.removeEventListener('pointerup', fin); document.removeEventListener('pointercancel', fin);
      fantasma.remove(); fila.classList.remove('rg-hueco'); fila.style.height = '';
      document.body.classList.remove('arrastrando');
      // El orden nuevo sale de cómo quedaron las filas en pantalla.
      var orden = [], rubroNuevo = r.rubro;
      $$('.rg-lista').forEach(function (l) { $$('.rg-fila', l).forEach(function (f) { orden.push({ id: f.dataset.fila, rubro: l.dataset.lista }); if (f === fila) rubroNuevo = l.dataset.lista; }); });
      var antes = H.hoja.renglones.map(function (x) { return x.id + '|' + x.rubro; }).join(',');
      var despues = orden.map(function (o) { return o.id + '|' + o.rubro; }).join(',');
      if (antes === despues) { pintarRubros(); return; }
      guardarFoto();
      var porId = {}; H.hoja.renglones.forEach(function (x) { porId[x.id] = x; });
      H.hoja.renglones = orden.map(function (o) { var x = porId[o.id]; x.rubro = o.rubro; return x; });
      recalcular(); cambio(true);
      avisarDeshacer(rubroNuevo !== r.rubro ? 'Pasaste “' + (r.concepto || 'el renglón') + '” a ' + rubroNuevo + '.' : 'Renglón movido.');
    }
    document.addEventListener('pointermove', mover, { passive: false });
    document.addEventListener('pointerup', fin);
    document.addEventListener('pointercancel', fin);
  }

  /** Aviso abajo con "Deshacer" (sacar, mover, duplicar): no hace falta preguntar antes si se puede volver atrás. */
  var tSnack;
  function avisarDeshacer(texto) {
    var s = document.getElementById('snack');
    if (!s) { s = document.createElement('div'); s.id = 'snack'; s.className = 'snack'; s.setAttribute('role', 'status'); document.body.appendChild(s); }
    var marca = H.serie, hoja = H;
    s.innerHTML = '<span>' + esc(texto) + '</span><button type="button">' + ICO.deshacer + ' Deshacer</button>';
    s.hidden = false;
    $('button', s).onclick = function () {
      s.hidden = true;
      if (!H || H !== hoja || H.serie !== marca) { toast('Ya hiciste otro cambio después: usá la flecha ↶ de arriba.'); return; }
      deshacer();
    };
    clearTimeout(tSnack); tSnack = setTimeout(function () { s.hidden = true; }, 7000);
  }
  function ocultarSnack() { var s = document.getElementById('snack'); if (s) s.hidden = true; }

  function sacarRenglon(id) {
    var r = renglon(id); if (!r) return;
    guardarFoto();
    H.hoja.renglones.splice(H.hoja.renglones.indexOf(r), 1);
    abierto = null;
    if (H.editando === id) cerrarEditor(true);
    recalcular(); cambio(true);
    avisarDeshacer('Sacaste “' + (r.concepto || 'un renglón sin nombre') + '”.');
  }
  function duplicarRenglon(id, abrir) {
    var r = renglon(id); if (!r) return;
    guardarFoto();
    var c = copia(r); c.id = nuevoId(); c.concepto = (r.concepto || 'Renglón') + ' (copia)'; delete c._nuevo;
    H.hoja.renglones.splice(H.hoja.renglones.indexOf(r) + 1, 0, c);
    abierto = null;
    H.resaltar = c.id;
    recalcular(); cambio(true);
    if (abrir) abrirEditor(c.id); else avisarDeshacer('Duplicaste “' + (r.concepto || 'el renglón') + '”.');
    setTimeout(function () { if (H && H.resaltar === c.id) { H.resaltar = null; var b = $('[data-rg="' + c.id + '"]'); if (b) b.classList.remove('resaltado'); } }, 1500);
  }

  function menuRubro(i) {
    var caja = $('[data-menu-rubro="' + i + '"]'), rb = H.hoja.rubros[i];
    if (caja.innerHTML) { caja.innerHTML = ''; return; }
    var cuantos = H.hoja.renglones.filter(function (r) { return r.rubro === rb; }).length, vacio = !cuantos;
    caja.innerHTML = '<div class="menu-inline"><label class="campo"><span>Nombre del rubro</span><input value="' + esc(rb) + '" data-nombre-rubro maxlength="60"></label>' +
      '<div class="botones"><button class="btn chico" data-subir' + (i ? '' : ' disabled') + '>' + ICONO.arriba + ' Subir</button><button class="btn chico" data-bajar' + (i < H.hoja.rubros.length - 1 ? '' : ' disabled') + '>' + ICONO.abajo + ' Bajar</button>' +
      '<button class="btn chico peligro" data-sacar>' + ICONO.tacho + (vacio ? ' Sacar rubro' : ' Sacar rubro y sus ' + cuantos + (cuantos === 1 ? ' renglón' : ' renglones')) + '</button><button class="btn chico primario" data-listo>Listo</button></div></div>';
    var inp = $('[data-nombre-rubro]', caja);
    $('[data-listo]', caja).onclick = function () {
      var nuevo = inp.value.trim();
      if (nuevo && nuevo !== rb) {
        if (H.hoja.rubros.indexOf(nuevo) >= 0) { toast('Ya hay un rubro "' + nuevo + '".', 'error'); return; }
        guardarFoto();
        H.hoja.rubros[i] = nuevo;
        H.hoja.renglones.forEach(function (r) { if (r.rubro === rb) r.rubro = nuevo; });
        recalcular(); cambio(true);
      } else caja.innerHTML = '';
    };
    var mover = function (d) { guardarFoto(); var a = H.hoja.rubros; var t = a[i]; a[i] = a[i + d]; a[i + d] = t; recalcular(); cambio(true); };
    if ($('[data-subir]', caja)) $('[data-subir]', caja).onclick = function () { mover(-1); };
    if ($('[data-bajar]', caja)) $('[data-bajar]', caja).onclick = function () { mover(1); };
    $('[data-sacar]', caja).onclick = function () {
      guardarFoto();
      H.hoja.rubros.splice(i, 1);
      H.hoja.renglones = H.hoja.renglones.filter(function (r) { return r.rubro !== rb; });
      recalcular(); cambio(true);
      avisarDeshacer('Sacaste el rubro ' + rb + (vacio ? '.' : ' y sus ' + cuantos + (cuantos === 1 ? ' renglón.' : ' renglones.')));
    };
  }

  function agregarRubro() {
    var n = 1, nombre = 'Rubro nuevo';
    while (H.hoja.rubros.indexOf(nombre) >= 0) nombre = 'Rubro nuevo ' + (++n);
    guardarFoto();
    H.hoja.rubros.push(nombre);
    recalcular(); cambio(true);
    menuRubro(H.hoja.rubros.length - 1);
    var inp = $('[data-nombre-rubro]'); if (inp) { inp.focus(); inp.select(); }
  }

  function valoresPorDefecto(forma) {
    return { unidad: { precio: '' }, porcentaje: { pct: '', precio: '' }, conK: { precio: '', k: '' }, alquiler: { cantidad: 1, precioMes: '', paga: 'mes', conOperario: false },
      dia: { cantidad: 1, precioDia: '' }, cuadrilla: { paga: 'dias', puestos: [{ puesto: '', cantidad: 1, jornal: '' }] }, viaje: { precioViaje: '', carga: '', entero: false },
      superficie: { dotacion: '', precio: '' }, formula: { expr: '' } }[forma];
  }

  function agregarRenglon(rubro) {
    guardarFoto();
    var forma = FORMA_POR_RUBRO[rubro] || 'unidad';
    var r = { id: nuevoId(), rubro: rubro, concepto: '', forma: forma, valores: valoresPorDefecto(forma), moneda: 'ARS',
      fuente: { tipo: 'manual', texto: '', ref: '', fecha: hoyISO(), precioVenta: false }, confirmado: true, nota: '', _nuevo: true };
    H.hoja.renglones.push(r);
    recalcular(); cambio(true);
    abrirEditor(r.id, true);
  }

  // ---------- editor de un renglón (hoja inferior) ----------
  function renglon(id) { return H.hoja.renglones.find(function (r) { return r.id === id; }); }

  function camposForma(r) {
    var u = unidad(), mon = r.moneda === 'USD' ? 'US$' : '$';
    return {
      unidad: [['precio', 'Precio (' + mon + ' por ' + u + ')']],
      porcentaje: [['pct', 'Porcentaje en la mezcla (%)'], ['precio', 'Precio del material (' + mon + ' por t)']],
      conK: [['precio', 'Precio (' + mon + ' por ' + u + ', con margen)'], ['k', 'k que trae ese precio']],
      alquiler: [['cantidad', 'Cantidad'], ['precioMes', 'Alquiler por mes, cada uno (' + mon + ')'], ['paga', 'Se paga', [['mes', 'Mes completo'], ['dias', 'Días trabajados']]], ['conOperario', 'Viene con operario (el alquiler lo incluye)', 'check']],
      dia: [['cantidad', 'Cantidad'], ['precioDia', 'Precio por día trabajado, cada uno (' + mon + ')']],
      viaje: [['precioViaje', 'Precio por viaje (' + mon + ')'], ['carga', 'Carga por viaje (' + u + ')'], ['entero', 'Se paga el viaje entero aunque vaya a medias', 'check']],
      superficie: [['dotacion', 'Dotación por m² (litros, kg…)'], ['precio', 'Precio por litro, kg… (' + mon + ')']],
      formula: [['expr', 'Fórmula', 'texto']]
    }[r.forma] || [];
  }

  function abrirEditor(id, nuevo) {
    var r = renglon(id); if (!r) return;
    H.editando = id;
    H.totalAlAbrir = H.res.total.porUnidad;
    var capa = document.getElementById('capaEditor');
    if (!capa) { capa = document.createElement('div'); capa.id = 'capaEditor'; capa.className = 'capa-editor'; document.body.appendChild(capa); }
    capa.hidden = false;
    document.body.classList.add('con-capa');
    pintarEditor(nuevo);
  }

  function pintarEditor(foco) {
    var r = renglon(H.editando), capa = document.getElementById('capaEditor');
    if (!r || !capa) return cerrarEditor();
    var formas = MOTOR_FORMAS, f = r.fuente || {};
    var esSupuesto = f.tipo === 'supuesto';
    capa.innerHTML = '<div class="editor" role="dialog" aria-label="Renglón">' +
      '<div class="editor-cab"><b>' + (r._nuevo ? 'Renglón nuevo' : 'Renglón') + '</b><span class="ed-total" data-edtotal></span><button class="barra-btn" data-cerrar aria-label="Cerrar">' + ICO.cerrar + '</button></div>' +
      '<div class="editor-cuerpo">' +
      '<label class="campo"><span>Qué es</span><div class="con-lupa"><input data-e="concepto" value="' + esc(r.concepto) + '" placeholder="Ej.: Rodillo neumático" maxlength="120">' +
      '<button class="btn chico" data-lupa type="button">' + ICONO.lupa + ' Precios</button></div></label>' +
      '<div data-memoria hidden class="memoria-editor"></div>' +
      '<div class="fila2"><label class="campo"><span>Cómo se calcula</span><select data-e="forma">' + formas.map(function (x) { return '<option value="' + x.id + '"' + (x.id === r.forma ? ' selected' : '') + '>' + esc(x.nombre) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Rubro</span><select data-e="rubro">' + H.hoja.rubros.map(function (x) { return '<option' + (x === r.rubro ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="opciones moneda"><button type="button" data-moneda="ARS" class="' + (r.moneda !== 'USD' ? 'sel' : '') + '">Pesos</button><button type="button" data-moneda="USD" class="' + (r.moneda === 'USD' ? 'sel' : '') + '">Dólares</button></div>' +
      '<div data-campos>' + htmlCampos(r) + '</div>' +
      '<div class="cuenta-vivo" data-vivo></div>' +
      '<div class="fuente-caja"><label class="campo"><span>De dónde sale <span class="opc">(para que el resto sepa)</span></span><input data-e="fuenteTexto" value="' + esc(f.texto || '') + '" placeholder="Proveedor, obra, “lo pasó el fletero”…" maxlength="200"></label>' +
      '<div class="nota">' + esc(textoFuente(r)) + '</div>' +
      '<label class="check"><input type="checkbox" data-e="supuesto"' + (esSupuesto ? ' checked' : '') + '> Es un supuesto: falta confirmarlo</label>' +
      (esSupuesto && !r.confirmado ? '<button class="btn chico teal" data-confirmar type="button">' + ICONO.ok + ' Confirmar este valor</button>' : '') +
      (esSupuesto && r.confirmado ? '<p class="nota">Supuesto confirmado.</p>' : '') +
      '<label class="check"><input type="checkbox" data-e="precioVenta"' + (f.precioVenta ? ' checked' : '') + '> Sale de un precio de venta (ya trae margen)</label></div>' +
      '<label class="campo"><span>Nota <span class="opc">(opcional)</span></span><textarea data-e="nota" maxlength="500">' + esc(r.nota || '') + '</textarea></label>' +
      '<div class="botones"><button class="btn chico" data-mover="-1" type="button">' + ICONO.arriba + ' Subir</button><button class="btn chico" data-mover="1" type="button">' + ICONO.abajo + ' Bajar</button>' +
      '<button class="btn chico" data-duplicar type="button">' + ICO.copiar + ' Duplicar</button><button class="btn chico peligro" data-sacar type="button">' + ICONO.tacho + ' Sacar</button></div>' +
      (H.esEscenario && H.base && (difBase() || { renglones: {} }).renglones[r.id] === 'cambiado' ? '<div class="aviso info aviso-base">' + ICO.rama + '<div>En la base este renglón es distinto. <button class="btn chico" data-alabase type="button">Volver al de la base</button></div></div>' : '') +
      '<p class="nota">En la lista también podés arrastrar el renglón desde ' + ICO.agarre.replace('class="i"', 'class="i en-texto"') + ' o deslizarlo a la izquierda para sacarlo.</p>' +
      '</div><div class="editor-pie"><button class="btn primario" data-cerrar>Listo</button></div></div>';
    pintarVivo();
    enlazarEditor(capa, r);
    if (foco) { var c = $('[data-e="concepto"]', capa); if (c) c.focus(); }
    $('.editor-cuerpo', capa).scrollTop = 0;
    // la lupa ya sabe qué buscar
    $('[data-lupa]', capa).onclick = function () {
      var m = $('[data-memoria]', capa);
      if (!m.hidden) { m.hidden = true; return; }
      m.hidden = false;
      var inp = buscadorMemoria(m, r.concepto, function (x) { usarDeMemoria(x); }, r.forma === 'cuadrilla' || r.forma === 'formula' ? 'En cuadrillas y fórmulas, tocar un precio cambia el renglón a “Precio por unidad”: mejor buscá el jornal de cada puesto y copialo.' : 'Escribí qué buscás y tocá un precio para usarlo en este renglón.');
      if (!r.concepto) inp.focus();
    };
  }

  function textoFuente(r) {
    var f = r.fuente || {};
    var tipo = { manual: 'Cargado a mano', referencia: 'Tomado de una referencia', costeo: 'Tomado de otro costeo', supuesto: 'Supuesto', historico: 'Importado' }[f.tipo] || 'Cargado a mano';
    return tipo + (f.fecha ? ' · ' + fecha(f.fecha) : '');
  }

  function htmlCampos(r) {
    var v = r.valores || {};
    if (r.forma === 'cuadrilla') {
      var mon = r.moneda === 'USD' ? 'US$' : '$';
      return '<div class="puestos"><div class="puesto puesto-cab"><span>Puesto</span><span>Cant.</span><span>Jornal por día (' + mon + ')</span><span></span></div>' + (v.puestos || []).map(function (p, i) {
        return '<div class="puesto"><input data-puesto="' + i + '" data-pk="puesto" value="' + esc(p.puesto || '') + '" placeholder="Puesto" aria-label="Puesto">' +
          '<input data-puesto="' + i + '" data-pk="cantidad" inputmode="decimal" value="' + esc(deCampo(p.cantidad)) + '" aria-label="Cantidad" class="cant">' +
          '<input data-puesto="' + i + '" data-pk="jornal" inputmode="decimal" value="' + esc(deCampo(p.jornal)) + '" placeholder="' + mon + '/día" aria-label="Jornal por día" class="jornal">' +
          '<button class="barra-btn" data-sacarpuesto="' + i + '" type="button" aria-label="Sacar puesto">' + ICONO.tacho + '</button></div>';
      }).join('') +
        '<button class="btn chico" data-agregarpuesto type="button">' + ICO.mas + ' Agregar puesto</button></div>' +
        '<div class="opciones" style="margin-top:10px"><button type="button" data-paga="dias" class="' + (v.paga !== 'mes' ? 'sel' : '') + '">Cobran días trabajados</button><button type="button" data-paga="mes" class="' + (v.paga === 'mes' ? 'sel' : '') + '">Cobran el mes completo</button></div>';
    }
    return camposForma(r).map(function (c) {
      var k = c[0], l = c[1], tipo = c[2];
      if (Array.isArray(tipo)) return '<div class="campo"><span>' + esc(l) + '</span><div class="opciones">' + tipo.map(function (o) { return '<button type="button" data-opcion="' + k + '" data-valor="' + o[0] + '" class="' + ((v[k] || tipo[0][0]) === o[0] ? 'sel' : '') + '">' + esc(o[1]) + '</button>'; }).join('') + '</div></div>';
      if (tipo === 'check') return '<label class="check"><input type="checkbox" data-v="' + k + '"' + (v[k] ? ' checked' : '') + '> ' + esc(l) + '</label>';
      if (tipo === 'texto') return '<label class="campo"><span>' + esc(l) + '</span><input data-v="' + k + '" value="' + esc(v[k] || '') + '" placeholder="Ej.: diasPagos * 1000 / prodDia" autocapitalize="off" spellcheck="false"></label>' +
        '<p class="nota">Podés usar números, + − * / y paréntesis, y estos datos de la obra: ' + MOTOR_VARIABLES.map(function (x) { return '<code>' + x + '</code>'; }).join(' ') + '. El resultado es ' + (r.moneda === 'USD' ? 'US$' : '$') + ' por ' + unidad() + '.</p>';
      return '<label class="campo"><span>' + esc(l) + '</span><input inputmode="decimal" data-v="' + k + '" value="' + esc(deCampo(v[k])) + '"></label>';
    }).join('');
  }

  function pintarVivo() {
    var tot = $('[data-edtotal]');
    if (tot) {
      var ahora = H.res.total.porUnidad, dif = ahora - (H.totalAlAbrir || 0);
      tot.innerHTML = 'Total <b>' + pesos(ahora) + '/' + esc(unidad()) + '</b>' + (Math.abs(dif) >= 0.5 ? ' <span class="ed-dif">' + (dif > 0 ? '▲ +' : '▼ −') + pesos(Math.abs(dif)).replace('$ ', '$') + '</span>' : '');
    }
    var caja = $('[data-vivo]'); if (!caja) return;
    var x = resDe(H.editando);
    caja.innerHTML = x.error ? '<div class="aviso error">' + ICONO.alerta + '<div>' + esc(x.error) + '</div></div>' :
      '<span>' + esc(x.cuenta || '') + '</span><b>' + pesos(x.porUnidad) + ' / ' + esc(unidad()) + '</b>';
  }

  /** Cualquier cambio de un valor hecho a mano: la fuente pasa a "cargado a mano por <persona>". */
  function marcaManual(r) {
    if (r.fuente && r.fuente.tipo === 'manual' && r.fuente.fecha === hoyISO()) return;
    var texto = (r.fuente && r.fuente.tipo === 'manual') ? r.fuente.texto : '';
    r.fuente = { tipo: 'manual', texto: texto || ('Cargado por ' + miNombre()), ref: '', fecha: hoyISO(), precioVenta: !!(r.fuente && r.fuente.precioVenta) };
    r.confirmado = true;
    var inp = $('[data-e="fuenteTexto"]'); if (inp) inp.value = r.fuente.texto;
  }

  function enlazarEditor(capa, r) {
    $$('[data-cerrar]', capa).forEach(function (b) { b.onclick = function () { cerrarEditor(); }; });
    capa.onclick = function (e) { if (e.target === capa) cerrarEditor(); };
    $$('input, textarea, select', capa).forEach(function (el) { el.addEventListener('focus', foto); });
    $$('[data-e]', capa).forEach(function (el) {
      var k = el.dataset.e;
      el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', function () {
        if (el.type === 'checkbox' || el.tagName === 'SELECT') guardarFoto(); else tomarFoto();
        if (k === 'concepto') r.concepto = el.value;
        else if (k === 'nota') r.nota = el.value;
        else if (k === 'fuenteTexto') { r.fuente = Object.assign({}, r.fuente, { texto: el.value }); }
        else if (k === 'rubro') r.rubro = el.value;
        else if (k === 'precioVenta') r.fuente = Object.assign({}, r.fuente, { precioVenta: el.checked });
        else if (k === 'supuesto') { r.fuente = Object.assign({}, r.fuente, { tipo: el.checked ? 'supuesto' : 'manual' }); r.confirmado = !el.checked; pintarEditor(); }
        else if (k === 'forma') {
          var antes = r.valores || {}, nuevos = valoresPorDefecto(el.value);
          Object.keys(nuevos).forEach(function (x) { if (antes[x] !== undefined && antes[x] !== '' && x !== 'paga') nuevos[x] = antes[x]; });
          if (PRINCIPAL[el.value] && PRINCIPAL[r.forma] && antes[PRINCIPAL[r.forma]] !== undefined) nuevos[PRINCIPAL[el.value]] = antes[PRINCIPAL[r.forma]];
          r.forma = el.value; r.valores = nuevos; pintarEditor();
        }
        recalcular(); cambio();
      });
    });
    $$('[data-moneda]', capa).forEach(function (b) { b.onclick = function () { guardarFoto(); r.moneda = b.dataset.moneda; pintarEditor(); recalcular(); cambio(); }; });
    $$('[data-v]', capa).forEach(function (el) {
      el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', function () {
        if (el.type === 'checkbox') guardarFoto(); else tomarFoto();
        r.valores[el.dataset.v] = el.type === 'checkbox' ? el.checked : el.value;
        if (el.dataset.v !== 'expr') marcaManual(r);
        recalcular(); pintarVivo(); cambio();
      });
    });
    $$('[data-opcion]', capa).forEach(function (b) { b.onclick = function () { guardarFoto(); r.valores[b.dataset.opcion] = b.dataset.valor; pintarEditor(); recalcular(); cambio(); }; });
    $$('[data-paga]', capa).forEach(function (b) { b.onclick = function () { guardarFoto(); r.valores.paga = b.dataset.paga; pintarEditor(); recalcular(); cambio(); }; });
    $$('[data-puesto]', capa).forEach(function (el) {
      el.addEventListener('input', function () {
        tomarFoto();
        r.valores.puestos[Number(el.dataset.puesto)][el.dataset.pk] = el.value;
        if (el.dataset.pk !== 'puesto') marcaManual(r);
        recalcular(); pintarVivo(); cambio();
      });
    });
    $$('[data-sacarpuesto]', capa).forEach(function (b) { b.onclick = function () { guardarFoto(); r.valores.puestos.splice(Number(b.dataset.sacarpuesto), 1); pintarEditor(); recalcular(); cambio(); }; });
    var ap = $('[data-agregarpuesto]', capa);
    if (ap) ap.onclick = function () { guardarFoto(); r.valores.puestos = r.valores.puestos || []; r.valores.puestos.push({ puesto: '', cantidad: 1, jornal: '' }); pintarEditor(); var ins = $$('[data-pk="puesto"]', capa); ins[ins.length - 1].focus(); cambio(); };
    var conf = $('[data-confirmar]', capa);
    if (conf) conf.onclick = function () { guardarFoto(); r.confirmado = true; pintarEditor(); recalcular(); cambio(); toast('Confirmado.', 'ok'); };
    $$('[data-mover]', capa).forEach(function (b) { b.onclick = function () { moverRenglon(r, Number(b.dataset.mover)); }; });
    $('[data-duplicar]', capa).onclick = function () { duplicarRenglon(r.id, true); toast('Renglón duplicado: estás editando la copia.', 'ok'); };
    $('[data-sacar]', capa).onclick = function () { sacarRenglon(r.id); };
    if ($('[data-alabase]', capa)) $('[data-alabase]', capa).onclick = function () {
      var b = (H.base.renglones || []).find(function (x) { return x.id === r.id; }); if (!b) return;
      guardarFoto();
      var i = H.hoja.renglones.indexOf(r); H.hoja.renglones[i] = copia(b);
      recalcular(); cambio(true); pintarEditor(); toast('Volvió al valor de la base.', 'ok');
    };
  }

  function moverRenglon(r, d) {
    var lista = H.hoja.renglones, i = lista.indexOf(r);
    var mismos = lista.map(function (x, j) { return x.rubro === r.rubro ? j : -1; }).filter(function (j) { return j >= 0; });
    var pos = mismos.indexOf(i), destino = mismos[pos + d];
    if (destino === undefined) { toast(d < 0 ? 'Ya es el primero del rubro.' : 'Ya es el último del rubro.'); return; }
    guardarFoto();
    lista[i] = lista[destino]; lista[destino] = r;
    recalcular(); cambio(true);
    var pos = mismos.indexOf(destino) + 1;
    toast('Ahora es el ' + pos + '.º de ' + mismos.length + ' en ' + r.rubro + '.');
  }

  /** A qué forma de cálculo corresponde un precio de la memoria según su unidad; null si no encaja en esta hoja. */
  function formaPara(x, r) {
    var u = String(x.unidadValor || '').toLowerCase(), hoja = unidad().toLowerCase();
    if (u === 'mes') return 'alquiler';
    if (u === 'día' || u === 'dia' || u === 'jornal') return 'dia';
    if (u === 'viaje') return 'viaje';
    if (u === 'l' || u === 'kg') return 'superficie';
    if (!u || u === hoja) return (r.forma === 'porcentaje' || r.forma === 'conK') && hoja === 't' ? r.forma : (x.origen === 'venta' ? 'conK' : 'unidad');
    if (u === 't' && r.forma === 'porcentaje') return 'porcentaje';
    return null;
  }
  function usarDeMemoria(x) {
    var r = renglon(H.editando); if (!r) return;
    var forma = formaPara(x, r);
    if (!forma) {
      toast('Ese precio es por ' + x.unidadValor + ' y esta hoja se costea por ' + unidad() + ': no se puede usar tal cual. Cargalo con la forma de cálculo que corresponda.', 'error');
      return;
    }
    guardarFoto();
    if (r.forma !== forma) {
      var nuevos = valoresPorDefecto(forma);
      if (forma === 'conK') nuevos.k = (H.hoja.datos.ks || [])[1] || '';
      r.forma = forma; r.valores = nuevos;
    }
    r.valores[PRINCIPAL[r.forma]] = x.valor;
    r.moneda = x.moneda === 'USD' ? 'USD' : 'ARS';
    if (!r.concepto) r.concepto = x.concepto;
    var donde = x.origen === 'costeo' ? (x.costeoNombre + (x.autor ? ', ' + x.autor : '')) : x.origen === 'venta' ? ('Precio de venta: ' + x.fuente) : (x.fuente || 'Referencia');
    r.fuente = { tipo: x.origen === 'referencia' ? 'referencia' : x.origen === 'costeo' && x.tipoFuente === 'supuesto' ? 'supuesto' : 'costeo', texto: donde,
      ref: x.referenciaId || x.costeoId || x.presupuestoId || '', fecha: x.fecha || hoyISO(), precioVenta: x.origen === 'venta' };
    r.confirmado = r.fuente.tipo !== 'supuesto';
    pintarEditor(); recalcular(); cambio();
    var forma = (MOTOR_FORMAS.find(function (f) { return f.id === r.forma; }) || {}).nombre;
    toast('Precio tomado: ' + (x.moneda === 'USD' ? usd(x.valor) : pesos(x.valor)) + (x.unidadValor ? ' por ' + x.unidadValor : '') + '. Se calcula como “' + forma + '”.', 'ok');
  }

  function cerrarEditor(sinLimpiar) {
    var capa = document.getElementById('capaEditor');
    if (capa) { capa.hidden = true; capa.innerHTML = ''; }
    document.body.classList.remove('con-capa');
    if (H && H.editando && !sinLimpiar) {
      var r = renglon(H.editando);
      if (r) {
        var vacio = !String(r.concepto || '').trim() && !resDe(r.id).porUnidad;
        delete r._nuevo;
        if (vacio) { H.hoja.renglones.splice(H.hoja.renglones.indexOf(r), 1); recalcular(); cambio(true); }
        else { H.resaltar = r.id; setTimeout(function () { if (H && H.resaltar === r.id) { H.resaltar = null; var b = $('[data-rg="' + r.id + '"]'); if (b) b.classList.remove('resaltado'); } }, 1500); }
      }
    }
    if (H) { H.editando = null; pintarRubros(); }
  }

  // ---------- barra de resultados ----------
  function pintarBarra() {
    var barra = document.getElementById('barraRes'); if (!barra || !H) return;
    var t = H.res.total, u = unidad(), vista = H.vista;
    var val = function (o) { return vista === 'm2' ? o.porM2 : vista === 'mes' ? o.porMes : o.porUnidad; };
    var suf = vista === 'm2' ? '/m²' : vista === 'mes' ? '/mes' : '/' + u;
    var ks = H.hoja.datos.ks || [];
    barra.innerHTML = '<button class="br-main" id="brToggle" aria-expanded="' + H.desglose + '"><span class="br-tit">Costo directo</span>' +
      '<b class="br-total">' + pesos(t.porUnidad) + '<small>/' + esc(u) + '</small></b>' +
      '<span class="br-sub">' + (t.porM2 != null && u !== 'm²' ? pesos(t.porM2) + '/m² · ' : '') + usd(t.usd) + '/' + esc(u) + '</span>' + (H.desglose ? ICONO.abajo : ICONO.arriba) + '</button>' +
      '<div class="br-k">' + H.res.conK.map(function (k) { return '<span class="k-chip"><small>k ' + corto(k.k) + '</small><b>' + pesos(k.porUnidad) + '</b></span>'; }).join('') + '</div>' +
      (H.desglose ? '<div class="br-desglose"><div class="segmento seg3"><button data-vista="unidad" class="' + (vista === 'unidad' ? 'sel' : '') + '">Por ' + esc(u) + '</button>' +
        '<button data-vista="m2" class="' + (vista === 'm2' ? 'sel' : '') + '"' + (t.porM2 == null ? ' disabled' : '') + '>Por m²</button><button data-vista="mes" class="' + (vista === 'mes' ? 'sel' : '') + '">Por mes</button></div>' +
        '<table class="desglose"><thead><tr><th></th><th class="num">$ ' + esc(suf.replace('/', 'por ')) + '</th><th class="num inc">Incide</th></tr></thead><tbody>' + H.res.rubros.map(function (r) {
          var f = t.porUnidad ? r.subtotal / t.porUnidad : 0;
          return '<tr><td>' + esc(r.rubro) + '</td><td class="num">' + pesos(val(t) == null ? null : val(t) * f) + '</td><td class="num inc">' + F(r.incidencia, 1) + ' %</td></tr>';
        }).join('') + '<tr class="tot"><td>Costo directo</td><td class="num">' + pesos(val(t)) + '</td><td class="num inc">100 %</td></tr>' +
        H.res.conK.map(function (k) { return '<tr class="conk"><td>Con k ' + corto(k.k) + '</td><td class="num">' + pesos(val(k)) + '</td><td></td></tr>'; }).join('') + '</tbody></table>' +
        '<div class="ks"><span>Cambiar los k:</span>' + [0, 1, 2].map(function (i) { return '<input inputmode="decimal" data-k="' + i + '" value="' + esc(deCampo(ks[i])) + '" aria-label="k ' + (i + 1) + '">'; }).join('') + '</div>' +
        (t.porMes ? '<p class="nota">Al mes: ' + pesos(t.porMes) + ' de costo directo.</p>' : '') +
        (H.costeo.esPlantilla ? '' : '<button class="btn primario br-pres" data-hacerpres type="button">' + ICO.hoja + ' Hacer presupuesto con este costo</button>') + '</div>' : '');
    pintarDePliego();
    $('#brToggle', barra).onclick = function () { H.desglose = !H.desglose; pintarBarra(); };
    if ($('[data-hacerpres]', barra)) $('[data-hacerpres]', barra).onclick = function () { hacerPresupuesto(this); };
    // Con el desglose abierto, la hoja queda atrás oscurecida; tocarla lo cierra.
    var fondo = document.getElementById('fondoDesglose');
    if (H.desglose && !fondo) { fondo = document.createElement('div'); fondo.id = 'fondoDesglose'; fondo.className = 'fondo-desglose'; fondo.onclick = function () { if (H) { H.desglose = false; pintarBarra(); } }; document.body.appendChild(fondo); }
    if (!H.desglose && fondo) fondo.remove();
    medirBarra();
    $$('[data-vista]', barra).forEach(function (b) { b.onclick = function () { H.vista = b.dataset.vista; pintarBarra(); }; });
    $$('[data-k]', barra).forEach(function (inp) {
      inp.addEventListener('focus', foto);
      inp.addEventListener('change', function () {
        tomarFoto();
        var nuevos = [0, 1, 2].map(function (i) { var e = $('[data-k="' + i + '"]', barra); return N(e.value); }).filter(function (k) { return k > 0; });
        H.hoja.datos.ks = nuevos; recalcular(); cambio();
      });
    });
  }

  function recalcular() {
    calcular();
    if ($('#derivados')) $('#derivados').innerHTML = textoDerivados();
    if (!H.editando) pintarRubros();
    var desgloseConFoco = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.k !== undefined;
    if (!desgloseConFoco) pintarBarra();
    if (H.editando) { pintarVivo(); pintarRubrosEnFondo(); }
  }
  var tFondo;
  function pintarRubrosEnFondo() { clearTimeout(tFondo); tFondo = setTimeout(function () { if (H) pintarRubros(); }, 250); }

  // ---------- guardado automático ----------
  var tGuardar;
  function cambio(inmediato) {
    if (!H) return;
    H.sucio = true;
    guardarLocal();
    if (H.estado !== 'conflicto') { H.estado = 'pendiente'; pintarEstado(); }
    actualizarBotonesDeshacer();
    programarGuardado(inmediato ? 400 : 1500);
  }
  function programarGuardado(ms) { clearTimeout(tGuardar); tGuardar = setTimeout(function () { guardar(); }, ms); }
  function guardarLocal(h) {
    h = h || H;
    // En un escenario se guarda también la base de la que partió: si al volver la base cambió, se junta en vez de chocar.
    try { localStorage.setItem(CLAVE(h.id), JSON.stringify({ modificado: h.modificado, hoja: limpio(h.hoja), antes: h.guardada, nombre: h.nombre, rubro: h.rubro, base: h.esEscenario ? h.base : null, cuando: new Date().toISOString() })); } catch (e) { /* sin lugar: igual se intenta mandar */ }
  }
  function limpio(hoja) { var h = copia(hoja); h.renglones.forEach(function (r) { delete r._nuevo; }); return h; }
  /** Manda la hoja h (por defecto la abierta). Sigue funcionando aunque la persona ya haya salido de la hoja. */
  function guardar(h, conBase) {
    h = h || H;
    if (!h || !h.sucio || h.guardando || h.estado === 'conflicto') return;
    var enviado = estadoActual(h);
    h.guardando = true; h.estado = 'guardando'; pintarEstado();
    var pl = { id: h.id, modificado: h.modificado, hoja: limpio(h.hoja), rubro: h.rubro, dispositivo: dispositivo() };
    // La base de la que partió viaja solo si hace falta (la base cambió): así cada guardado del celular es liviano.
    if (conBase && h.costeo && h.costeo.escenarioDe && h.base) pl.baseAntes = h.base;
    if (String(h.nombre || '').trim()) pl.nombre = h.nombre.trim();
    api('guardarCosteo', pl).then(function (r) {
      h.guardando = false;
      h.modificado = r.costeo.modificado;
      h.costeo = r.costeo;
      h.guardada = pl.hoja;
      if (r.familia) h.familia = r.familia;
      if (r.baseCambio) {
        if (estadoActual(h) === enviado) {
          // Nada tipeado mientras tanto: la hoja pasa a ser la junta (lo suyo + lo nuevo de la base).
          h.hoja = r.hoja; h.guardada = limpio(r.hoja); h.base = r.base.hoja; enviado = estadoActual(h);
          // Lo que había para deshacer estaba armado sobre la base vieja: volver a eso le devolvería valores viejos de la base.
          h.deshacer = []; h.rehacer = []; h.serie = (h.serie || 0) + 1; if (H === h) actualizarBotonesDeshacer();
          if (H === h) { cerrarEditor(true); pintarHoja(); toast('Alguien cambió la base mientras tanto: lo tuyo quedó y lo nuevo de la base ya está en este escenario.', 'ok'); }
        } else {
          // Hay algo tipeado: se sigue con la base de antes y el próximo guardado vuelve a juntar.
          h.modificado = String(r.costeo.modificado).split('.')[0] + '.' + String(pl.modificado).split('.')[1];
        }
      } else if (r.base) h.base = r.base.hoja;
      if (estadoActual(h) === enviado) { h.sucio = false; h.estado = 'guardado'; try { localStorage.removeItem(CLAVE(h.id)); } catch (e) { } }
      else { h.estado = 'pendiente'; guardarLocal(h); if (H === h) programarGuardado(800); else guardar(h); }
      if (H === h) { pintarEstado(); pintarEscenarios(); }
      S.costeos = null;
    }).catch(function (e) {
      h.guardando = false;
      if (e && e.conflicto && !conBase && h.costeo && h.costeo.escenarioDe && h.base) { guardar(h, true); return; }   // puede ser solo la base: se prueba juntando
      if (e && e.conflicto) { h.estado = 'conflicto'; h.mensajeConflicto = e.error; }
      else if (e && e.error && /conexión|señal/i.test(e.error)) { h.estado = 'sinred'; clearTimeout(h.tReintento); h.tReintento = setTimeout(function () { guardar(h); }, 20000); }
      else { h.estado = 'error'; h.mensajeError = (e && e.error) || 'No se pudo guardar.'; }
      if (H === h) { pintarEstado(); pintarAvisoHoja(); }
    });
  }
  window.addEventListener('online', function () { if (H && H.estado === 'sinred') guardar(); });
  window.addEventListener('resize', function () { if (H) medirBarra(); });
  window.addEventListener('beforeunload', function () { if (H && H.sucio) guardarLocal(); });

  function pintarEstado() {
    var e = $('#estadoGuardado'); if (!e || !H) return;
    var t = { guardado: ['ok', ICONO.ok + ' Guardado'], pendiente: ['', 'Sin guardar…'], guardando: ['', 'Guardando…'], sinred: ['ambar', ICONO.alerta + ' Sin conexión'],
      conflicto: ['error', ICONO.alerta + ' No se guardó'], error: ['error', ICONO.alerta + ' No se guardó'] }[H.estado] || ['', ''];
    e.className = 'estado-guardado ' + t[0]; e.innerHTML = t[1];
    pintarAvisoHoja(); pintarInfoEsc();
  }
  function pintarAvisoHoja() {
    var c = $('#avisoHoja'); if (!c || !H) return;
    if (H.conflictoPendiente) {
      c.innerHTML = '<div class="aviso ambar">' + ICONO.alerta + '<div>En este celular quedaron cambios sin mandar (' + fecha(H.conflictoPendiente.cuando) + '), pero alguien cambió la hoja después.' +
        '<div class="botones"><button class="btn chico" data-descartar>Descartar lo mío</button>' + (H.costeo.esPlantilla ? '' : '<button class="btn chico primario" data-comoesc>Guardar lo mío como escenario</button>') +
        '<button class="btn chico" data-aparte>Guardar lo mío como hoja aparte</button></div></div></div>';
      $('[data-descartar]', c).onclick = function () { try { localStorage.removeItem(CLAVE(H.id)); } catch (e) { } H.conflictoPendiente = null; pintarAvisoHoja(); };
      $('[data-aparte]', c).onclick = function () { guardarAparte(H.conflictoPendiente, this); };
      if ($('[data-comoesc]', c)) $('[data-comoesc]', c).onclick = function () { guardarComoEscenario(H.conflictoPendiente, this); };
      return;
    }
    if (H.estado === 'sinred') { c.innerHTML = '<div class="aviso ambar">' + ICONO.alerta + '<div>Sin conexión: tus cambios están en este celular y se mandan solos cuando vuelva la señal.</div></div>'; return; }
    if (H.estado === 'conflicto') {
      c.innerHTML = '<div class="aviso error">' + ICONO.alerta + '<div>' + esc(H.mensajeConflicto || 'Alguien cambió esta hoja.') +
        '<div class="botones"><button class="btn chico" data-recargar>Recargar (pierdo lo mío)</button>' + (H.costeo.esPlantilla ? '' : '<button class="btn chico primario" data-comoesc>Guardar lo mío como escenario</button>') +
        '<button class="btn chico" data-aparte>Guardar lo mío como hoja aparte</button></div></div></div>';
      $('[data-recargar]', c).onclick = function () { try { localStorage.removeItem(CLAVE(H.id)); } catch (e) { } var id = H.id; H = null; pantallaHoja(id); };
      $('[data-aparte]', c).onclick = function () { guardarAparte({ hoja: limpio(H.hoja), nombre: H.nombre, rubro: H.rubro }, this); };
      if ($('[data-comoesc]', c)) $('[data-comoesc]', c).onclick = function () { guardarComoEscenario({ hoja: limpio(H.hoja), antes: H.guardada }, this); };
      return;
    }
    if (H.costeo.esPlantilla && H.estado !== 'error') {
      c.innerHTML = '<div class="aviso info aviso-plantilla">' + ICO.plantilla + '<div><b>Es una plantilla.</b> Lo que cambies acá lo ven todos al arrancar con ella.' +
        '<div class="botones"><button class="btn chico primario" data-usarpl>' + ICO.copiar + ' Hacer un costeo con esta plantilla</button></div></div></div>';
      $('[data-usarpl]', c).onclick = function () { var b = this; enviarYLuego(function () { crear({ desde: 'costeo', id: H.id }, b); }); };
      return;
    }
    if (H.estado === 'error') {
      c.innerHTML = '<div class="aviso error">' + ICONO.alerta + '<div>' + esc(H.mensajeError) + ' <button class="btn texto" data-reintentar>Probar de nuevo</button></div></div>';
      $('[data-reintentar]', c).onclick = function () { H.estado = 'pendiente'; guardar(); };
      return;
    }
    c.innerHTML = '';
  }
  function guardarAparte(lo, btn) {
    var origen = H.id;
    P.ocupado(btn, true, 'Guardando…');
    api('nuevoCosteo', { desde: 'costeo', id: origen, nombre: (lo.nombre || H.nombre) + ' (mi versión)' }).then(function (c) {
      return api('guardarCosteo', { id: c.costeo.id, modificado: c.costeo.modificado, hoja: lo.hoja, dispositivo: dispositivo() });
    }).then(function (c) {
      try { localStorage.removeItem(CLAVE(origen)); } catch (e) { }
      H = null; S.costeos = null; toast('Guardé tus cambios en una hoja aparte.', 'ok'); abrirConDatos(c);
    }).catch(function (e) { P.ocupado(btn, false); fallo(e); });
  }

  // ---------- menú de la hoja ----------
  function menuHoja() {
    var c = $('#menuHoja');
    if (c.innerHTML) { c.innerHTML = ''; return; }
    var nEsc = H.familia.filter(function (f) { return !f.esBase; }).length;
    var yo = H.familia.find(function (f) { return f.id === H.id; }) || {};
    c.innerHTML = '<div class="tarjeta menu-hoja"><div class="botones columna">' +
      (H.costeo.esPlantilla ? '' : '<button class="btn primario" data-hacerpres>' + ICO.hoja + ' Hacer presupuesto</button>') +
      '<button class="btn" data-historial>' + ICO.reloj + ' Historial de cambios</button>' +
      (H.esEscenario ? (yo.elegido ? '' : '<button class="btn" data-elegir>' + ICONO.ok + ' Elegir este escenario para el presupuesto</button>') +
        '<button class="btn" data-separar>' + ICO.copiar + ' Convertir en hoja aparte</button>'
      : '<button class="btn" data-duplicar>' + ICO.copiar + ' Duplicar esta hoja</button>') +
      '<button class="btn" data-plantilla>' + ICO.plantilla + ' Guardar como plantilla</button>' +
      '<button class="btn peligro" data-borrar>' + ICONO.tacho + (H.esEscenario ? ' Sacar este escenario' : ' Borrar esta hoja') + '</button></div><div data-sub></div></div>';
    if ($('[data-hacerpres]', c)) $('[data-hacerpres]', c).onclick = function () { hacerPresupuesto(this); };
    if ($('[data-elegir]', c)) $('[data-elegir]', c).onclick = function () {
      var b = this, h = H; P.ocupado(b, true, 'Eligiendo…');
      api('elegirEscenario', { id: h.id }).then(function (r) { h.familia = r.familia; S.costeos = null; if (H !== h) return; c.innerHTML = ''; pintarEscenarios(); toast('Elegido: “' + h.nombre + '”. Es el que va a usar el presupuesto.', 'ok'); }).catch(function (e) { P.ocupado(b, false); fallo(e); });
    };
    if ($('[data-separar]', c)) $('[data-separar]', c).onclick = function () {
      var b = this; enviarYLuego(function () {
        P.ocupado(b, true, 'Copiando…');
        api('separarEscenario', { id: H.id }).then(function (n) { S.costeos = null; H = null; abrirConDatos(n); toast('Listo: ahora es una hoja aparte. El escenario sigue en la hoja original.', 'ok'); }).catch(function (e) { P.ocupado(b, false); fallo(e); });
      });
    };
    var sub = $('[data-sub]', c);
    $('[data-historial]', c).onclick = function () { historial(sub); };
    if ($('[data-duplicar]', c)) $('[data-duplicar]', c).onclick = function () { var b = this; enviarYLuego(function () { crear({ desde: 'costeo', id: H.id }, b); }); };
    $('[data-plantilla]', c).onclick = function () {
      sub.innerHTML = '<label class="campo" style="margin-top:10px"><span>Nombre de la plantilla</span><input data-nombre-pl value="' + esc(H.costeo.escenarioDe ? H.costeo.nombre + ' — ' + H.nombre : H.nombre) + '" maxlength="120"></label><button class="btn primario" data-ok-pl>Guardar plantilla</button>';
      $('[data-ok-pl]', sub).onclick = function () {
        var b = this, nombre = $('[data-nombre-pl]', sub).value.trim();
        if (!nombre) { toast('Ponele un nombre.', 'error'); return; }
        enviarYLuego(function () {
          P.ocupado(b, true, 'Guardando…');
          api('guardarComoPlantilla', { id: H.id, nombre: nombre }).then(function () { P.ocupado(b, false); c.innerHTML = ''; toast('Plantilla guardada: aparece en Inicio → De una plantilla.', 'ok'); }).catch(function (e) { P.ocupado(b, false); fallo(e); });
        });
      };
    };
    $('[data-borrar]', c).onclick = function () {
      sub.innerHTML = '<div class="confirmar-inline">' + (H.esEscenario ? '¿Sacar el escenario “' + esc(H.nombre) + '”? La base y los otros escenarios no cambian.'
        : '¿Borrar “' + esc(H.nombre) + '”' + (nEsc ? ' y sus ' + nEsc + (nEsc === 1 ? ' escenario' : ' escenarios') : '') + '? Deja de aparecer en la lista y en la memoria de precios.') +
        '<div class="botones"><button class="btn" data-no>No</button><button class="btn peligro lleno" data-si>' + (H.esEscenario ? 'Sacar' : 'Borrar') + '</button></div></div>';
      $('[data-no]', sub).onclick = function () { sub.innerHTML = ''; };
      $('[data-si]', sub).onclick = function () {
        var b = this; P.ocupado(b, true, 'Borrando…');
        api('borrarCosteo', { id: H.id, confirmado: true }).then(function () {
          try { localStorage.removeItem(CLAVE(H.id)); } catch (e) { } H.sucio = false; S.costeos = null;
          if (H.esEscenario) { toast('Escenario sacado.', 'ok'); ir('#/costeo/' + encodeURIComponent(H.famId)); } else { toast('Hoja borrada.', 'ok'); ir('#/costeos'); }
        }).catch(function (e) { P.ocupado(b, false); fallo(e); });
      };
    };
  }
  /** Manda lo pendiente y después corre fn (para no duplicar ni guardar como plantilla una versión vieja). */
  /** Corre fn cuando la hoja abierta ya está guardada. Si no se puede guardar o la persona cambió de hoja, no la corre (y avisa a alFallar). */
  function enviarYLuego(fn, alFallar) {
    var h = H;
    if (!h.sucio) return fn();
    clearTimeout(tGuardar);
    var espera = function () {
      if (H !== h) { if (alFallar) alFallar('cambiaste de hoja antes de que se guardara'); return; }
      if (h.sucio && h.estado !== 'guardado') {
        if (!h.guardando) guardar(h);
        if (h.estado === 'sinred' || h.estado === 'conflicto' || h.estado === 'error') { toast('Primero tiene que guardarse la hoja.', 'error'); if (alFallar) alFallar('la hoja no se pudo guardar'); return; }
        setTimeout(espera, 300);
      } else fn();
    };
    espera();
  }
  function historial(sub) {
    sub.innerHTML = '<div class="spinner" style="margin-top:12px"></div>';
    enviarYLuego(function () {
      api('versionesCosteo', { id: H.id }).then(function (v) {
        sub.innerHTML = '<h3 style="margin-top:14px">Historial</h3>' + v.map(function (x, i) {
          return '<div class="version"><div><b>Versión ' + x.n + '</b> · ' + esc(x.usuarioNombre) + ' · ' + fecha(x.fecha) + ' ' + esc(String(x.fecha).slice(11, 16)) + '<br><small>' + esc(x.resumen) + '</small></div>' +
            (i ? '<button class="btn chico" data-volver-a="' + x.n + '">Volver a esta</button>' : '<span class="nota">actual</span>') + '</div>';
        }).join('');
        $$('[data-volver-a]', sub).forEach(function (b) {
          b.onclick = function () { enviarYLuego(function () {
            P.ocupado(b, true, 'Volviendo…');
            api('restaurarVersion', { id: H.id, n: Number(b.dataset.volverA), modificado: H.modificado }).then(function (c) {
              H.deshacer = []; H.rehacer = [];
              H.hoja = c.hoja; H.modificado = c.costeo.modificado; H.costeo = c.costeo; H.sucio = false; H.estado = 'guardado';
              try { localStorage.removeItem(CLAVE(H.id)); } catch (e) { }
              pintarHoja(); toast('Volviste a la versión ' + b.dataset.volverA + '. Si no era, volvé a la anterior desde el historial.', 'ok');
            }).catch(function (e) { P.ocupado(b, false); fallo(e); });
          }); };
        });
      }).catch(fallo);
    });
  }

  // ======================= CLAUDE AL COSTADO =======================
  // Claude cambia la hoja en el servidor y devuelve una lista de cambios {antes, despues}. Acá se aplican sobre la hoja
  // que está en pantalla (aunque la persona haya tocado algo mientras esperaba) y el guardado automático los manda.
  var SUGERENCIAS = ['¿Qué renglón pesa más?', '¿Qué falta confirmar?', 'Explicame cómo sale el flete', 'Poné dos rodillos en vez de uno'];

  /** Alto de la barra de resultados → variable CSS, para que el chat y el botón de Claude queden justo encima. */
  function medirBarra() {
    var b = document.getElementById('barraRes');
    if (b) document.documentElement.style.setProperty('--res-h', (H && H.desglose ? b.querySelector('.br-main').offsetHeight + b.querySelector('.br-k').offsetHeight : b.offsetHeight) + 'px');
  }

  function botonClaude() {
    var b = document.getElementById('btnClaude');
    if (!b) { b = document.createElement('button'); b.id = 'btnClaude'; b.className = 'btn-claude'; b.type = 'button'; document.body.appendChild(b); }
    b.innerHTML = ICO.chispa + '<span>Claude</span>';
    b.setAttribute('aria-label', 'Hablar con Claude sobre esta hoja');
    b.onclick = function () { abrirChat(); };
    b.hidden = !!(H && H.chat && H.chat.abierto);
  }

  function abrirChat() {
    if (!H) return;
    H.chat = H.chat || { mensajes: [], cargado: false, enviando: false, restantes: null };
    CHATS[H.famId] = H.chat;
    H.chat.abierto = true;
    document.body.classList.add('con-chat');
    var p = document.getElementById('chatPanel');
    if (!p) { p = document.createElement('aside'); p.id = 'chatPanel'; p.className = 'chat'; p.setAttribute('aria-label', 'Claude'); document.body.appendChild(p); }
    p.hidden = false;
    p.innerHTML = '<div class="chat-cab">' + ICO.chispa + '<b>Claude</b><span class="chat-sub" data-restan></span><button class="barra-btn" data-cerrarchat aria-label="Cerrar el chat">' + ICO.cerrar + '</button></div>' +
      '<div class="chat-msgs" data-msgs></div>' +
      '<form class="chat-pie" data-form><textarea data-txt rows="1" maxlength="2000" placeholder="Pedile algo: “la terminadora sale 11 M por mes”"></textarea>' +
      '<button class="btn primario chat-enviar" data-enviar aria-label="Mandar">' + ICO.enviar + '</button></form>';
    $('[data-cerrarchat]', p).onclick = cerrarChat;
    var txt = $('[data-txt]', p);
    txt.addEventListener('input', function () { txt.style.height = 'auto'; txt.style.height = Math.min(txt.scrollHeight, 120) + 'px'; });
    txt.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); mandarChat(); } });
    $('[data-form]', p).onsubmit = function (e) { e.preventDefault(); mandarChat(); };
    botonClaude();
    pintarChat();
    if (!H.chat.cargado) {
      var hoja = H;
      api('chatHistorial', { id: H.id }).then(function (r) {
        if (H !== hoja) return;
        H.chat.cargado = true; H.chat.restantes = r.restantes;
        var yaEstan = {}; r.mensajes.forEach(function (m) { yaEstan[m.n] = true; });
        H.chat.mensajes = r.mensajes.map(function (m) { return { rol: m.rol, texto: m.texto, cambios: m.cambios || [], viejo: true, usuario: m.usuario, n: m.n, hojaId: m.hojaId }; })
          .concat(H.chat.mensajes.filter(function (m) { return !(m.n && yaEstan[m.n]); }));
        pintarChat();
      }).catch(function () { H.chat.cargado = true; pintarChat(); });
    }
    if (window.innerWidth >= 1100 || !('ontouchstart' in window)) setTimeout(function () { txt.focus(); }, 50);
  }
  function cerrarChat() {
    if (H && H.chat) H.chat.abierto = false;
    document.body.classList.remove('con-chat');
    var p = document.getElementById('chatPanel'); if (p) p.hidden = true;
    botonClaude();
  }

  function textoClaude(t) {
    return esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/^[-•] /gm, '• ').replace(/\n/g, '<br>');
  }
  function pintarChat() {
    var p = document.getElementById('chatPanel'); if (!p || !H || !H.chat) return;
    var c = H.chat, caja = $('[data-msgs]', p);
    $('[data-restan]', p).textContent = c.restantes != null && c.restantes < 30 ? 'te quedan ' + c.restantes + ' mensajes hoy' : 'cambia la hoja por vos';
    var html = '';
    if (!c.mensajes.length) {
      html = '<div class="chat-vacio"><p>Pedile cambios como se los pedirías a un compañero: <i>“sacá la camioneta”</i>, <i>“el flete sale 850 mil con 26 t”</i>, <i>“¿y con 2 rodillos?”</i>.</p>' +
        '<p class="nota">Las cuentas las hace siempre la hoja. Lo que Claude supone queda marcado <span class="badge-supuesto">supuesto</span> hasta que alguien lo confirme.</p>' +
        '<div class="chat-sug">' + SUGERENCIAS.map(function (s) { return '<button type="button" data-sug>' + esc(s) + '</button>'; }).join('') + '</div></div>';
    }
    var nombres = {}; (H.familia || []).forEach(function (f) { nombres[f.id] = f.esBase ? 'la base' : '«' + f.nombre + '»'; });
    var donde = function (m) { return m.hojaId && m.hojaId !== H.id ? '<small class="msg-donde">En ' + esc(nombres[m.hojaId] || 'otra hoja') + '</small>' : ''; };
    html += c.mensajes.map(function (m, i) {
      if (m.rol === 'persona') return '<div class="msg msg-yo">' + donde(m) + esc(m.texto).replace(/\n/g, '<br>') + '</div>';
      if (m.rol === 'error') return '<div class="msg msg-error">' + ICONO.alerta + '<div>' + esc(m.texto) + '<br><button class="btn texto" data-reintentar="' + i + '">Probar de nuevo</button></div></div>';
      var cs = (m.cambios || []).filter(function (x) { return !x.interno; });
      var vivos = !m.viejo && m.costeoId === H.id;
      return '<div class="msg msg-claude">' + donde(m) + '<div>' + textoClaude(m.texto) + '</div>' +
        (cs.length ? '<div class="cambios">' + cs.map(function (x) {
          var j = m.cambios.indexOf(x);
          return '<div class="cambio' + (x._deshecho ? ' deshecho' : '') + '"><span>' + esc(x.texto) + (x._salteado ? ' <i>(no aplicado: lo cambiaste mientras tanto)</i>' : '') + '</span>' +
            (vivos ? '<button type="button" class="btn texto" data-cambio="' + i + ':' + j + '">' + (x._deshecho ? 'Volver a poner' : 'Deshacer') + '</button>' : '') + '</div>';
        }).join('') + (vivos && cs.length > 1 ? '<button type="button" class="btn texto deshacer-todo" data-todos="' + i + '">' + (cs.every(function (x) { return x._deshecho; }) ? 'Volver a poner todo' : 'Deshacer todo') + '</button>' : '') + '</div>' : '') + '</div>';
    }).join('');
    if (c.enviando) html += '<div class="msg msg-claude pensando"><span class="puntitos"><i></i><i></i><i></i></span> Claude está pensando…</div>';
    caja.innerHTML = html;
    $$('[data-sug]', caja).forEach(function (b) { b.onclick = function () { $('[data-txt]', p).value = b.textContent; mandarChat(); }; });
    $$('[data-cambio]', caja).forEach(function (b) { b.onclick = function () { var k = b.dataset.cambio.split(':'); alternarCambios(Number(k[0]), [Number(k[1])]); }; });
    $$('[data-todos]', caja).forEach(function (b) {
      b.onclick = function () {
        var m = c.mensajes[Number(b.dataset.todos)];
        var cs = m.cambios.map(function (x, j) { return j; });
        var todosDeshechos = m.cambios.every(function (x) { return x._deshecho || x.interno; });
        alternarCambios(Number(b.dataset.todos), cs.filter(function (j) { return !!m.cambios[j]._deshecho === todosDeshechos; }));
      };
    });
    $$('[data-reintentar]', caja).forEach(function (b) {
      b.onclick = function () {
        var i = Number(b.dataset.reintentar), m = c.mensajes[i], prev = c.mensajes[i - 1];
        var desde = prev && prev.rol === 'persona' && prev.texto === m.pedido ? i - 1 : i;   // se saca también la burbuja del pedido
        c.mensajes.splice(desde, i - desde + 1); $('[data-txt]', p).value = m.pedido || ''; mandarChat();
      };
    });
    caja.scrollTop = caja.scrollHeight;
    $('[data-enviar]', p).disabled = !!c.enviando;
  }

  function mandarChat() {
    var p = document.getElementById('chatPanel'); if (!p || !H) return;
    var txt = $('[data-txt]', p), texto = txt.value.trim();
    if (!texto || H.chat.enviando) return;
    var hoja = H, c = H.chat, yo = { rol: 'persona', texto: texto, hojaId: H.id };
    c.mensajes.push(yo);
    c.enviando = true; txt.value = ''; txt.style.height = '';
    pintarChat();
    api('chatCosteo', { id: H.id, hoja: limpio(H.hoja), texto: texto }, true).then(function (r) {
      c.enviando = false; c.restantes = r.restantes;
      var m = { rol: 'claude', texto: r.respuesta, cambios: r.cambios || [], costeoId: hoja.id, n: r.n, hojaId: hoja.id };
      yo.n = r.n - 1;
      c.mensajes.push(m);
      if (H && H !== hoja && H.id === hoja.id) hoja = H;   // salió y volvió a la misma hoja: los cambios van a la que está abierta
      var mismaFamilia = H && H !== hoja && H.famId === hoja.famId;
      if (r.escenarioNuevo) { escenarioDeClaude(m, r.escenarioNuevo, hoja); if (H === hoja || mismaFamilia) pintarChat(); return; }
      if (H !== hoja) {
        if (mismaFamilia) pintarChat();
        if (!m.cambios.length) return;
        m.cambios.forEach(function (x) { if (!window.aplicarCambioHoja(hoja.hoja, x, 'despues')) { x._deshecho = true; x._salteado = true; } });
        hoja.sucio = true; if (hoja.estado !== 'conflicto') hoja.estado = 'pendiente';
        guardarLocal(hoja); guardar(hoja);
        toast('Claude terminó en “' + (hoja.nombre || 'la hoja') + '”: sus cambios quedaron en esa hoja.', 'ok');
        return;
      }
      if (m.cambios.length) {
        guardarFoto();
        m.cambios.forEach(function (x) { if (!aplicarCambio(x, 'despues')) { x._deshecho = true; x._salteado = true; } });
        var salteados = m.cambios.filter(function (x) { return x._salteado && !x.interno; }).length;
        if (salteados) toast(salteados === 1 ? 'Un cambio de Claude no lo apliqué: ese renglón o dato lo cambiaste mientras tanto.' : salteados + ' cambios de Claude no los apliqué: los cambiaste mientras tanto.');
        resaltarCambios(m.cambios);
        recalcular(); cambio(true);
      }
      pintarChat();
    }).catch(function (e) {
      c.enviando = false;
      c.mensajes.push({ rol: 'error', texto: (e && e.error) || 'No pude hablar con Claude.', pedido: texto });
      if (H && H.famId === hoja.famId) pintarChat();
    });
  }

  /** Aplica un cambio de Claude sobre la hoja en pantalla. lado = 'despues' (aplicar) o 'antes' (deshacer). */
  function aplicarCambio(x, lado) { return window.aplicarCambioHoja(H.hoja, x, lado); }   // web/cambios.js

  /** Deshacer / volver a poner cambios de un mensaje de Claude (uno o varios). */
  function alternarCambios(iMsg, idx) {
    var m = H.chat.mensajes[iMsg]; if (!m || !idx.length) return;
    guardarFoto();
    var deshacerlos = !m.cambios[idx[0]]._deshecho;
    var lista = idx.slice().sort(function (a, b) { return a - b; });
    if (deshacerlos) lista.reverse();
    // Si se deshace un renombre de rubro, también sus renglones (van marcados "interno" a continuación).
    var extra = [];
    lista.forEach(function (j) {
      if (m.cambios[j].tipo !== 'rubros') return;
      for (var k = j + 1; k < m.cambios.length && m.cambios[k].interno; k++) if (lista.indexOf(k) < 0) extra.push(k);
    });
    lista = lista.concat(extra);
    var fallaron = 0;
    lista.forEach(function (j) {
      var x = m.cambios[j]; if (!!x._deshecho === deshacerlos) return;
      if (aplicarCambio(x, deshacerlos ? 'antes' : 'despues')) { x._deshecho = deshacerlos; x._salteado = false; } else if (!x.interno) fallaron++;
    });
    resaltarCambios(lista.map(function (j) { return m.cambios[j]; }));
    recalcular(); cambio(true);
    pintarChat();
    toast(fallaron ? (fallaron === 1 ? 'Uno no se pudo: ese renglón ya no está o lo cambiaste.' : fallaron + ' no se pudieron: esos renglones ya no están o los cambiaste.') : (deshacerlos ? 'Deshecho.' : 'Vuelto a poner.'));
  }

  function resaltarCambios(cs) {
    H.resaltarVarios = {};
    cs.forEach(function (x) { if (x.tipo === 'renglon' && x.id) H.resaltarVarios[x.id] = true; });
    if (cs.some(function (x) { return x.tipo === 'dato'; })) { var d = $('#datosObra'); if (d) { d.classList.add('resaltado'); setTimeout(function () { d.classList.remove('resaltado'); }, 2500); } }
    clearTimeout(resaltarCambios.t);
    resaltarCambios.t = setTimeout(function () { if (H) { H.resaltarVarios = null; $$('.rg.resaltado').forEach(function (b) { b.classList.remove('resaltado'); }); } }, 2500);
  }

  /** Al salir de la hoja: manda lo pendiente y saca la barra y el editor. */
  // ======================= ESCENARIOS =======================
  // Un escenario es la base con cambios encima (Escenarios.gs): lo que se corrige en la base le llega, salvo lo que el escenario cambió.
  function tituloHoja() { titulo(H.esEscenario ? H.costeo.nombre + ' — ' + (H.nombre || 'escenario') : (H.nombre || 'Hoja de costeo')); }
  function etiquetaDato(k) { var d = DATOS.find(function (x) { return x[0] === k; }); return d ? d[1] : k === 'ks' ? 'k' : k === 'unidad' ? 'Unidad' : k; }
  function irA(id) { enviarYLuego(function () { ir('#/costeo/' + encodeURIComponent(id)); }); }

  /** Qué tiene este escenario distinto de su base: { datos: [campo], renglones: {id: 'cambiado'|'nuevo'}, sacados: [concepto] }. */
  function difBase() {
    if (!H || !H.esEscenario || !H.base) return null;
    var b = H.base;
    var out = { datos: [], renglones: {}, sacados: [] }, deBase = {}, enHoja = {};
    Object.keys(H.hoja.datos).forEach(function (k) { if (normDato(H.hoja.datos[k]) !== normDato(b.datos[k])) out.datos.push(k); });
    b.renglones.forEach(function (r) { deBase[r.id] = r; });
    H.hoja.renglones.forEach(function (r) {
      enHoja[r.id] = true;
      var x = deBase[r.id];
      if (!x) out.renglones[r.id] = 'nuevo';
      else if (normRenglon(x) !== normRenglon(r)) out.renglones[r.id] = 'cambiado';
    });
    b.renglones.forEach(function (r) { if (!enHoja[r.id]) out.sacados.push(r.concepto || 'renglón'); });
    return out;
  }
  /** Para comparar con la base: el servidor guarda números aunque en pantalla se escriban como texto argentino. */
  function normNum(v) {
    if (typeof v === 'string' && v.trim() !== '') { var n = Number(v.trim().replace(/\./g, '').replace(',', '.')); if (!isNaN(n)) return n; }
    return v == null ? '' : v;
  }
  function normDato(v) { return JSON.stringify(Array.isArray(v) ? v.map(normNum) : normNum(v)); }
  function normRenglon(r) {
    var f = r.fuente || {}, v = r.valores || {};
    return JSON.stringify([r.rubro, String(r.concepto || '').trim(), r.forma, r.moneda || 'ARS', !!r.confirmado, String(r.nota || ''), f.tipo || 'manual', String(f.texto || ''), !!f.precioVenta,
      Object.keys(v).sort().filter(function (k) { return v[k] !== '' && v[k] != null; }).map(function (k) {
        return [k, Array.isArray(v[k]) ? v[k].map(function (p) { return [String(p.puesto || ''), normNum(p.cantidad), normNum(p.jornal)]; }) : normNum(v[k])];
      })]);
  }

  function pintarEscenarios() {
    var c = $('#escenarios'); if (!c || !H) return;
    if (H.costeo.esPlantilla) { c.innerHTML = ''; return; }
    var fam = H.familia.length ? H.familia : [{ id: H.id, nombre: 'Base', esBase: true, elegido: true }];
    var varios = fam.length > 1;
    var abierto_ = $('[data-probar-form]', c) && $('[data-probar-form]', c).innerHTML;
    if (abierto_) { pintarInfoEsc(); return; }   // no pisar el nombre que se está escribiendo
    c.innerHTML = '<div class="esc-tabs" role="tablist" aria-label="Escenarios de esta hoja">' + fam.map(function (f) {
      var act = f.id === H.id;
      return '<button type="button" role="tab" aria-selected="' + act + '" class="esc-tab' + (act ? ' activo' : '') + '" data-esc="' + esc(f.id) + '">' +
        (f.esBase ? '' : ICO.rama) + '<span class="esc-n">' + esc(act && !f.esBase ? (H.nombre || f.nombre) : f.nombre) + '</span>' +
        (f.elegido && varios ? '<span class="esc-vale">' + ICONO.ok + ' vale</span>' : '') + '</button>';
    }).join('') +
      '<button type="button" class="esc-tab esc-nuevo" data-probar>' + ICO.mas + ' Probar un cambio</button>' +
      (varios ? '<button type="button" class="esc-tab esc-comparar" data-comparar>' + ICO.comparar + ' Comparar</button>' : '') +
      '</div><div data-probar-form></div><div id="escInfo"></div>';
    pintarInfoEsc();
    $$('[data-esc]', c).forEach(function (b) { b.onclick = function () { if (b.dataset.esc !== H.id) irA(b.dataset.esc); }; });
    if ($('[data-comparar]', c)) $('[data-comparar]', c).onclick = function () { var f = H.famId; var desde = H.id; enviarYLuego(function () { ir('#/comparar/' + encodeURIComponent(f) + '/' + encodeURIComponent(desde)); }); };
    $('[data-probar]', c).onclick = function () {
      var caja = $('[data-probar-form]', c);
      if (caja.innerHTML) { caja.innerHTML = ''; return; }
      caja.innerHTML = '<div class="esc-form"><input data-esc-nombre maxlength="60" placeholder="Qué probás: “30 t por viaje”, “2 rodillos”…" aria-label="Nombre del escenario">' +
        '<button class="btn primario chico" data-esc-ok type="button">Probar</button><button class="btn chico" data-esc-no type="button">Cancelar</button></div>' +
        '<p class="nota">Copia ' + (H.esEscenario ? 'este escenario' : 'la hoja') + ' en un escenario aparte: cambiás lo que quieras sin tocar ' + (H.esEscenario ? 'este' : 'la base') + ', y después los comparás.</p>';
      var inp = $('[data-esc-nombre]', caja); inp.focus();
      var ok = function () {
        var nombre = inp.value.trim(), b = $('[data-esc-ok]', caja);
        if (!nombre) { toast('Ponele un nombre corto, por ejemplo “30 t por viaje”.', 'error'); inp.focus(); return; }
        enviarYLuego(function () {
          P.ocupado(b, true, 'Armando…');
          api('nuevoEscenario', { id: H.id, nombre: nombre }).then(function (n) {
            S.costeos = null; H = null; abrirConDatos(n);
            toast('Escenario “' + nombre + '” listo: lo que cambies acá no toca la base.', 'ok');
          }).catch(function (e) { P.ocupado(b, false); fallo(e); });
        });
      };
      $('[data-esc-ok]', caja).onclick = ok;
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ok(); } if (e.key === 'Escape') caja.innerHTML = ''; });
      $('[data-esc-no]', caja).onclick = function () { caja.innerHTML = ''; };
    };
  }

  /** Debajo de las pestañas, en un escenario: qué cambió respecto de la base. */
  function pintarInfoEsc() {
    var c = $('#escInfo'); if (!c || !H) return;
    if (!H.esEscenario) { c.innerHTML = ''; return; }
    var d = difBase(), partes = [];
    if (d) {
      d.datos.forEach(function (k) { partes.push(etiquetaDato(k)); });
      H.hoja.renglones.forEach(function (r) { if (d.renglones[r.id]) partes.push((d.renglones[r.id] === 'nuevo' ? '+ ' : '') + (r.concepto || 'renglón')); });
      d.sacados.forEach(function (t) { partes.push('− ' + t); });
    }
    c.innerHTML = '<div class="esc-info">' + (partes.length ? '<b>Cambiado en este escenario:</b> ' + esc(partes.join(' · ')) : 'Todavía igual a la base: cambiá lo que quieras probar.') +
      '<span class="nota"> Lo que corrijan en la base llega acá, salvo lo que cambiaste.</span></div>';
  }

  // ---------- del pliego ----------
  function unidadComun(u) { u = String(u || '').toLowerCase().replace(/\s/g, '').replace('m2', 'm²').replace('m3', 'm³'); return u === 'gl' ? 'u' : u; }
  /** Si la hoja salió de un ítem del pliego: de dónde, y lo que cuesta toda la obra (cantidad del pliego × costo directo). */
  function pintarDePliego() {
    var c = $('#dePliego'); if (!c || !H) return;
    var pl = H.costeo.pliego, it = pl && pl.item;
    if (!it) { c.innerHTML = ''; return; }
    var u = unidad(), mismo = unidadComun(it.unidad) === unidadComun(u), t = H.res.total.porUnidad;
    c.innerHTML = '<div class="de-pliego">' + ICONO.pdf + '<div><span>Del pliego ' + (pl.id ? '<button type="button" class="btn texto" data-irpliego>' + esc(pl.nombre || 'leído') + '</button>' : '(lo subió otra persona)') + ' · ítem ' + esc(it.numero || it.i + 1) +
      (it.cantidad > 0 ? ': <b>' + F(it.cantidad) + ' ' + esc(it.unidad) + '</b>' : ' (el pliego no dice la cantidad)') + '</span>' +
      (it.cantidad > 0 && mismo && t > 0 ? '<small>Toda la obra: ' + F(it.cantidad) + ' ' + esc(u) + ' × ' + pesos(t) + ' = <b>' + pesos(it.cantidad * t) + '</b> de costo directo</small>' : '') +
      (it.unidad && !mismo ? '<div class="aviso ambar">' + ICONO.alerta + '<div>El pliego lo pide en <b>' + esc(it.unidad) + '</b> y esta hoja calcula por <b>' + esc(u) + '</b>. Revisá la unidad en Datos de la obra o convertí la cantidad al presupuestar.</div></div>' : '') +
      '</div></div>';
    var b = $('[data-irpliego]', c);
    if (b) b.onclick = function () { var id = pl.id; enviarYLuego(function () { ir('#/pliego/' + encodeURIComponent(id)); }); };
  }

  // ---------- del costeo al presupuesto ----------
  function pintarEnPresupuestos() {
    var c = $('#enPresupuestos'); if (!c || !H) return;
    var l = H.presupuestos || [];
    c.innerHTML = l.length ? '<div class="en-presu">' + ICO.hoja + '<span>Está en ' + l.map(function (x) { return '<button type="button" class="btn texto" data-presu="' + esc(x.id) + '">' + esc(x.id) + '</button> <small>(' + esc(x.estado.toLowerCase()) + ')</small>'; }).join(', ') + '</span></div>' : '';
    $$('[data-presu]', c).forEach(function (b) { b.onclick = function () { var id = b.dataset.presu; enviarYLuego(function () { ir('#/ver/' + encodeURIComponent(id)); }); }; });
  }
  /** "Hacer presupuesto": va el costo del escenario elegido de la familia (spec §10); el panel elige k, cantidad y destino. */
  function hacerPresupuesto(btn) {
    var h = H;
    enviarYLuego(function () {
      P.ocupado(btn, true, 'Preparando…');
      api('costeoParaPresupuesto', { id: h.id }).then(function (v) {
        P.ocupado(btn, false);
        if (H !== h) return;
        var yo = (h.familia || []).find(function (f) { return f.id === h.id; });
        var aviso_ = yo && !yo.elegido && h.familia.length > 1 ? 'Al presupuesto va el escenario elegido (' + (v.escenario || 'Base') + '), no este. Para usar este, elegilo desde el menú.' : '';
        if (H.desglose) { H.desglose = false; pintarBarra(); }
        P.hacerPresupuesto(v, aviso_);
      }).catch(function (e) { P.ocupado(btn, false); fallo(e); });
    });
  }

  function guardarComoEscenario(lo, btn) {
    var origen = H.id;
    P.ocupado(btn, true, 'Guardando…');
    api('nuevoEscenario', { id: origen, nombre: 'Lo de ' + (miNombre().split(' ')[0] || 'este celular'), hoja: lo.hoja, antes: lo.antes }).then(function (n) {
      try { localStorage.removeItem(CLAVE(origen)); } catch (e) { }
      S.costeos = null; H = null; abrirConDatos(n);
      toast('Guardé tus cambios como un escenario: compará con lo que cambió el otro y elegí.', 'ok');
    }).catch(function (e) { P.ocupado(btn, false); fallo(e); });
  }

  /** Claude pidió un escenario nuevo: se arma con la hoja abierta + sus cambios, y se abre. */
  function escenarioDeClaude(m, nombre, hoja) {
    var h = hoja || H;
    var noPude = function (por) { m.texto += '\n\n(No armé el escenario “' + nombre + '”: ' + por + '. Pedímelo de nuevo.)'; m.costeoId = null; m.cambios.forEach(function (x) { x._deshecho = true; }); if (H === h) pintarChat(); };
    var correr = function (fn) {
      if (H === h) return enviarYLuego(fn, noPude);
      if (h.sucio) return noPude('saliste de la hoja antes de que se guardara');
      fn();
    };
    correr(function () {
      var antes = limpio(h.hoja), nueva = limpio(h.hoja);
      m.cambios.forEach(function (x) { if (!window.aplicarCambioHoja(nueva, x, 'despues')) { x._deshecho = true; x._salteado = true; } });
      api('nuevoEscenario', { id: h.id, nombre: nombre, hoja: nueva, antes: antes }).then(function (n) {
        m.costeoId = n.costeo.id;
        m.texto += '\n\n(Lo armé en el escenario “' + nombre + '”: la hoja de antes no cambió.)';
        S.costeos = null;
        if (H !== h) { toast('Claude armó el escenario “' + nombre + '” en ' + (h.costeo.nombre || 'la hoja') + '.', 'ok'); return; }
        H = null; abrirConDatos(n);
        resaltarCambios(m.cambios); pintarRubros(); pintarChat();
      }).catch(function (e) { noPude((e && e.error) || 'falló'); });
    });
  }

  // ---------- comparar escenarios lado a lado ----------
  var compararDesde = '';
  function pantallaComparar(id, desde) {
    compararDesde = desde || '';
    salir();
    titulo('Comparar escenarios');
    P.cargando('Calculando los escenarios…');
    api('escenarios', { id: id }).then(function (fam) { pintarComparar(id, fam); }).catch(function (e) { fallo(e); ir('#/costeos'); });
  }
  function pintarComparar(id, fam) {
    var base = fam[0], u = base.hoja.datos.unidad || 't';
    titulo(base.nombreHoja || 'Comparar escenarios');
    var igual = function (x, y) { return JSON.stringify(x == null ? '' : x) === JSON.stringify(y == null ? '' : y); };
    var dif = function (v, b) {
      if (v == null || b == null) return '';
      var d = v - b;
      if (Math.abs(d) < 0.5) return '<small class="cmp-igual">igual</small>';
      return '<small class="cmp-dif">' + (d > 0 ? '▲ +' : '▼ −') + pesos(Math.abs(d)).replace('$ ', '$') + (b ? ' (' + (d > 0 ? '+' : '−') + F(Math.abs(d) / b * 100, 1) + ' %)' : '') + '</small>';
    };
    var col = function (fn, cls) { return fam.map(function (f, i) { return '<td class="' + (cls ? cls(f, i) : '') + '">' + fn(f, i) + '</td>'; }).join(''); };
    var filas = [];
    filas.push('<tr class="cmp-total"><th>Costo directo</th>' + col(function (f) { return '<b>' + pesos(f.resultado.total.porUnidad) + '</b><small>/' + esc(u) + '</small>' + (f.esBase ? '' : dif(f.resultado.total.porUnidad, base.resultado.total.porUnidad)); }) + '</tr>');
    var ksBase = base.resultado.conK || [], km = ksBase.length ? ksBase[Math.floor((ksBase.length - 1) / 2)] : null;
    if (km) filas.push('<tr><th>Con k ' + corto(km.k) + '</th>' + col(function (f) { var k = (f.resultado.conK || []).find(function (x) { return x.k === km.k; }); return k ? pesos(k.porUnidad) : '—'; }) + '</tr>');
    if (base.resultado.total.porM2 != null) filas.push('<tr><th>Por m²</th>' + col(function (f) { return pesos(f.resultado.total.porM2); }) + '</tr>');
    if (base.resultado.total.porMes != null) filas.push('<tr><th>Por mes</th>' + col(function (f) { return pesos(f.resultado.total.porMes); }) + '</tr>');
    var campos = ['unidad'].concat(DATOS.map(function (d) { return d[0]; }), ['ks']).filter(function (k) { return fam.some(function (f) { return !igual(f.hoja.datos[k], base.hoja.datos[k]); }); });
    if (campos.length) {
      filas.push('<tr class="cmp-sec"><th colspan="' + (fam.length + 1) + '">Datos que cambian</th></tr>');
      campos.forEach(function (k) {
        filas.push('<tr><th>' + esc(etiquetaDato(k)) + '</th>' + col(function (f) { var v = f.hoja.datos[k]; return Array.isArray(v) ? v.map(corto).join(' / ') : (v === '' || v == null ? '—' : typeof v === 'number' ? corto(v) : esc(v)); },
          function (f) { return !f.esBase && !igual(f.hoja.datos[k], base.hoja.datos[k]) ? 'cmp-cambia' : ''; }) + '</tr>');
      });
    }
    var ids = [], concepto = {};
    fam.forEach(function (f) { f.hoja.renglones.forEach(function (r) { if (ids.indexOf(r.id) < 0) { ids.push(r.id); concepto[r.id] = r; } }); });
    var valorDe = function (f, rid) {
      if (!f.hoja.renglones.some(function (r) { return r.id === rid; })) return undefined;
      var x = (f.resultado.renglones || []).find(function (r) { return r.id === rid; }) || {};
      return x.error ? null : x.porUnidad;
    };
    var distinto = function (v, b) { return (v === undefined) !== (b === undefined) || (v === null) !== (b === null) || (v != null && b != null && Math.abs(v - b) >= 0.5); };
    var cambian = ids.filter(function (rid) { var b = valorDe(base, rid); return fam.some(function (f) { return distinto(valorDe(f, rid), b); }); });
    if (cambian.length) {
      filas.push('<tr class="cmp-sec"><th colspan="' + (fam.length + 1) + '">Renglones que cambian (por ' + esc(u) + ')</th></tr>');
      cambian.forEach(function (rid) {
        var r = concepto[rid], b = valorDe(base, rid);
        filas.push('<tr><th>' + esc(r.concepto || 'Renglón') + '<small>' + esc(r.rubro) + '</small></th>' + col(function (f) {
          var v = valorDe(f, rid);
          if (v === undefined) return '<span class="cmp-no">no está</span>';
          if (v === null) return '—';
          return pesos(v) + (f.esBase ? '' : b === undefined ? '<small class="cmp-dif">nuevo</small>' : dif(v, b));
        }, function (f) { return !f.esBase && distinto(valorDe(f, rid), b) ? 'cmp-cambia' : ''; }) + '</tr>');
      });
    }
    var iguales = ids.length - cambian.length;
    $('#vista').innerHTML = '<section class="pagina comparar">' +
      '<div class="hoja-cab"><button class="volver" data-volver>' + ICONO.atras + ' Volver a la hoja</button></div>' +
      '<h2>Comparar escenarios</h2><p class="nota">' + esc(base.nombreHoja || '') + ' · Las diferencias son contra la base. Elegí el que vale para el presupuesto.</p>' +
      '<div class="cmp-scroll"><table class="cmp"><thead><tr><th></th>' + fam.map(function (f) {
        return '<th><div class="cmp-nombre">' + (f.esBase ? '' : ICO.rama) + esc(f.nombre) + '</div>' +
          (f.elegido ? '<span class="esc-vale">' + ICONO.ok + ' vale para el presupuesto</span>' : '<button class="btn chico" data-elegir="' + esc(f.id) + '" type="button">Elegir este</button>') +
          '<button class="btn texto chico" data-abrir="' + esc(f.id) + '" type="button">Abrir</button></th>';
      }).join('') + '</tr></thead><tbody>' + filas.join('') + '</tbody></table></div>' +
      (iguales > 0 ? '<p class="nota">' + (cambian.length ? 'Los otros ' : 'Los ') + iguales + (iguales === 1 ? ' renglón da' : ' renglones dan') + ' lo mismo en todos.</p>' : '') +
      '</section>';
    $('[data-volver]').onclick = function () { ir('#/costeo/' + encodeURIComponent(compararDesde || id)); };
    $$('[data-abrir]').forEach(function (b) { b.onclick = function () { ir('#/costeo/' + encodeURIComponent(b.dataset.abrir)); }; });
    $$('[data-elegir]').forEach(function (b) {
      b.onclick = function () {
        P.ocupado(b, true, 'Eligiendo…');
        api('elegirEscenario', { id: b.dataset.elegir }).then(function (r) {
          fam.forEach(function (f) { var x = r.familia.find(function (y) { return y.id === f.id; }); f.elegido = !!(x && x.elegido); });
          S.costeos = null; pintarComparar(id, fam);
          var e = fam.find(function (f) { return f.elegido; }); toast('Elegido: ' + (e ? e.nombre : 'Base') + '. Es el que va a usar el presupuesto.', 'ok');
        }).catch(function (e) { P.ocupado(b, false); fallo(e); });
      };
    });
  }

  function salir() {
    var barra = document.getElementById('barraRes'); if (barra) barra.remove();
    var capa = document.getElementById('capaEditor'); if (capa) { capa.remove(); }
    ['fondoDesglose', 'snack', 'chatPanel', 'btnClaude'].forEach(function (x) { var e = document.getElementById(x); if (e) e.remove(); });
    document.body.classList.remove('con-barra-res', 'con-capa', 'con-chat', 'arrastrando');
    clearTimeout(tGuardar);
    if (H && H.sucio) { guardarLocal(H); guardar(H); }
    H = null;
  }

  return { inicio: pantallaInicio, costeos: pantallaCosteos, hoja: pantallaHoja, comparar: pantallaComparar, salir: salir, buscadorMemoria: buscadorMemoria, abrirOrigenMemoria: abrirOrigenMemoria, filaMemoria: filaMemoria };
};
