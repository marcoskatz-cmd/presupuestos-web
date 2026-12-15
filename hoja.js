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
    cerrar: '<svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };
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
      '<div class="l3"><span>' + (c.rubro ? esc(c.rubro) + ' · ' : '') + esc(c.modificadoPorNombre || c.autorNombre) + ' · ' + fecha(c.modificadoEn) + '</span>' +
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
    H = { id: id, costeo: c.costeo, hoja: c.hoja, modificado: c.costeo.modificado, nombre: c.costeo.nombre, rubro: c.costeo.rubro,
      sucio: false, guardando: false, estado: 'guardado', deshacer: [], rehacer: [], datosAbiertos: !c.hoja.renglones.length, vista: 'unidad',
      desglose: false, editando: null, conflictoPendiente: null };
    // ¿Quedaron cambios en este celular sin mandar?
    var pend = null; try { pend = JSON.parse(localStorage.getItem(CLAVE(id)) || 'null'); } catch (e) { pend = null; }
    if (pend && pend.hoja) {
      if (String(pend.modificado) === String(H.modificado)) {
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
    titulo(H.nombre);
    document.body.classList.add('con-barra-res');
    $('#vista').innerHTML = '<section class="pagina hoja">' +
      '<div class="hoja-cab"><button class="volver" data-volver>' + ICONO.atras + ' Costeos</button><span class="estado-guardado" id="estadoGuardado"></span>' +
      '<span class="hoja-acc"><button class="barra-btn" id="btnDeshacer" aria-label="Deshacer">' + ICO.deshacer + '</button><button class="barra-btn" id="btnRehacer" aria-label="Rehacer">' + ICO.rehacer + '</button>' +
      '<button class="barra-btn" id="btnMenu" aria-label="Más opciones">' + ICO.puntos + '</button></span></div>' +
      '<div id="avisoHoja"></div>' +
      '<input class="nombre-hoja" id="nombreHoja" value="' + esc(H.nombre) + '" aria-label="Nombre de la hoja" maxlength="120">' +
      '<div class="sub-hoja"><select id="rubroHoja" class="chip-sel"><option value="">Sin rubro</option>' + S.ini.listas.RUBRO.map(function (r) { return '<option' + (r === H.rubro ? ' selected' : '') + '>' + esc(r) + '</option>'; }).join('') + '</select>' +
      '<span class="nota">' + (H.costeo.esPlantilla ? 'Plantilla · ' : '') + 'de ' + esc(H.costeo.autorNombre) + '</span></div>' +
      '<div id="menuHoja"></div>' +
      '<div class="tarjeta datos-obra" id="datosObra"></div>' +
      '<div id="rubros"></div>' +
      '<div class="botones"><button class="btn" id="agregarRubro">' + ICO.mas + ' Agregar rubro</button></div>' +
      '</section>';
    var barra = document.getElementById('barraRes');
    if (!barra) { barra = document.createElement('div'); barra.id = 'barraRes'; barra.className = 'barra-res'; document.body.appendChild(barra); }
    pintarDatos(); pintarRubros(); pintarBarra(); pintarEstado(); pintarAvisoHoja();
    $('[data-volver]').onclick = function () { ir('#/costeos'); };
    $('#btnDeshacer').onclick = deshacer;
    $('#btnRehacer').onclick = rehacer;
    $('#btnMenu').onclick = menuHoja;
    $('#agregarRubro').onclick = agregarRubro;
    var nom = $('#nombreHoja');
    nom.addEventListener('focus', foto);
    nom.addEventListener('input', function () { tomarFoto(); H.nombre = nom.value; titulo(nom.value || 'Hoja de costeo'); cambio(); });
    $('#rubroHoja').onchange = function () { guardarFoto(); H.rubro = this.value; cambio(true); };
    actualizarBotonesDeshacer();
  }

  // ---------- deshacer / rehacer ----------
  var fotoPendiente = null;
  function estadoActual(h) { h = h || H; return JSON.stringify({ hoja: h.hoja, nombre: h.nombre, rubro: h.rubro }); }
  function foto() { fotoPendiente = estadoActual(); }                     // al entrar a un campo
  function tomarFoto() { if (fotoPendiente) { H.deshacer.push(fotoPendiente); H.rehacer = []; fotoPendiente = null; actualizarBotonesDeshacer(); } }
  function guardarFoto() { H.deshacer.push(estadoActual()); H.rehacer = []; if (H.deshacer.length > 200) H.deshacer.shift(); actualizarBotonesDeshacer(); }
  function restaurar(json) { var o = JSON.parse(json); H.hoja = o.hoja; H.nombre = o.nombre; H.rubro = o.rubro; cerrarEditor(true); pintarHoja(); cambio(true); }
  function deshacer() { if (!H.deshacer.length) return; H.rehacer.push(estadoActual()); restaurar(H.deshacer.pop()); toast('Deshecho.'); }
  function rehacer() { if (!H.rehacer.length) return; H.deshacer.push(estadoActual()); restaurar(H.rehacer.pop()); toast('Rehecho.'); }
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
    caja.innerHTML = rubros.map(function (rb, ir_) {
      var sub = (H.res.rubros || []).find(function (x) { return x.rubro === rb; });
      var filas = H.hoja.renglones.filter(function (r) { return r.rubro === rb; });
      return '<div class="rubro" data-rubro="' + esc(rb) + '"><div class="rubro-cab"><h3>' + esc(rb) + '</h3><span class="rubro-sub">' +
        (sub ? pesos(sub.subtotal) + u + ' · ' + F(sub.incidencia, 1) + ' %' : '') + '</span><button class="barra-btn" data-menurubro="' + ir_ + '" aria-label="Opciones del rubro">' + ICO.puntos + '</button></div>' +
        '<div data-menu-rubro="' + ir_ + '"></div>' +
        filas.map(function (r) {
          var x = resDe(r.id), av = (avisosPor[r.id] || []);
          var supuesto = av.some(function (a) { return a.tipo === 'supuesto'; }), viejo = av.some(function (a) { return a.tipo === 'viejo'; });
          var otros = av.filter(function (a) { return a.tipo !== 'supuesto' && a.tipo !== 'viejo' && !(a.tipo === 'vacio' && !x.error); });
          return '<button class="rg' + (x.error ? ' con-error' : '') + (H.resaltar === r.id ? ' resaltado' : '') + '" data-rg="' + esc(r.id) + '"><span class="rg-txt"><b>' + esc(r.concepto || 'Renglón sin nombre') + '</b>' +
            (supuesto ? ' <span class="badge-supuesto">supuesto</span>' : '') + (viejo ? ' <span class="badge-vieja">' + ICO.reloj + ' viejo</span>' : '') +
            '<small>' + esc(x.error ? '' : x.cuenta) + '</small></span><span class="rg-num"><b>' + (x.error ? '—' : pesos(x.porUnidad)) + '</b><small>' + (x.error ? '' : F(x.incidencia, 1) + ' %') + '</small></span></button>' +
            otros.map(function (a) { return '<div class="aviso ' + (a.tipo === 'vacio' ? 'error' : 'ambar') + ' aviso-rg">' + ICONO.alerta + '<div>' + esc(a.texto) + '</div></div>'; }).join('');
        }).join('') +
        '<button class="agregar-rg" data-agregar="' + esc(rb) + '">' + ICO.mas + ' Agregar a ' + esc(rb.toLowerCase()) + '</button></div>';
    }).join('');
    $$('[data-rg]', caja).forEach(function (b) { b.onclick = function () { abrirEditor(b.dataset.rg); }; });
    $$('[data-agregar]', caja).forEach(function (b) { b.onclick = function () { agregarRenglon(b.dataset.agregar); }; });
    $$('[data-menurubro]', caja).forEach(function (b) { b.onclick = function () { menuRubro(Number(b.dataset.menurubro)); }; });
  }

  function menuRubro(i) {
    var caja = $('[data-menu-rubro="' + i + '"]'), rb = H.hoja.rubros[i];
    if (caja.innerHTML) { caja.innerHTML = ''; return; }
    var vacio = !H.hoja.renglones.some(function (r) { return r.rubro === rb; });
    caja.innerHTML = '<div class="menu-inline"><label class="campo"><span>Nombre del rubro</span><input value="' + esc(rb) + '" data-nombre-rubro maxlength="60"></label>' +
      '<div class="botones"><button class="btn chico" data-subir' + (i ? '' : ' disabled') + '>' + ICONO.arriba + ' Subir</button><button class="btn chico" data-bajar' + (i < H.hoja.rubros.length - 1 ? '' : ' disabled') + '>' + ICONO.abajo + ' Bajar</button>' +
      (vacio ? '<button class="btn chico peligro" data-sacar>' + ICONO.tacho + ' Sacar rubro</button>' : '') + '<button class="btn chico primario" data-listo>Listo</button></div>' +
      (vacio ? '' : '<p class="nota">Para sacar el rubro, primero sacá o mové sus renglones.</p>') + '</div>';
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
    if ($('[data-sacar]', caja)) $('[data-sacar]', caja).onclick = function () { guardarFoto(); H.hoja.rubros.splice(i, 1); recalcular(); cambio(true); };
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
      '<div class="editor-cab"><b>' + (r._nuevo ? 'Renglón nuevo' : 'Renglón') + '</b><button class="barra-btn" data-cerrar aria-label="Cerrar">' + ICO.cerrar + '</button></div>' +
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
      '<div data-confirmar-sacar></div>' +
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
    $('[data-duplicar]', capa).onclick = function () {
      guardarFoto();
      var c = copia(r); c.id = nuevoId(); c.concepto = r.concepto + ' (copia)'; delete c._nuevo;
      H.hoja.renglones.splice(H.hoja.renglones.indexOf(r) + 1, 0, c);
      recalcular(); cambio(true); abrirEditor(c.id); toast('Renglón duplicado.', 'ok');
    };
    $('[data-sacar]', capa).onclick = function () {
      var caja = $('[data-confirmar-sacar]', capa);
      caja.innerHTML = '<div class="confirmar-inline">¿Sacar “' + esc(r.concepto || 'este renglón') + '”? Se puede deshacer.<div class="botones"><button class="btn" data-no type="button">No</button><button class="btn peligro lleno" data-si type="button">Sacar</button></div></div>';
      $('[data-no]', caja).onclick = function () { caja.innerHTML = ''; };
      $('[data-si]', caja).onclick = function () { guardarFoto(); H.hoja.renglones.splice(H.hoja.renglones.indexOf(r), 1); cerrarEditor(true); recalcular(); cambio(true); toast('Renglón sacado. Podés deshacerlo.'); };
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
        '<table class="desglose">' + H.res.rubros.map(function (r) {
          var f = t.porUnidad ? r.subtotal / t.porUnidad : 0;
          return '<tr><td>' + esc(r.rubro) + '</td><td class="num">' + pesos(val(t) == null ? null : val(t) * f) + '</td><td class="num inc">' + F(r.incidencia, 1) + ' %</td></tr>';
        }).join('') + '<tr class="tot"><td>Costo directo</td><td class="num">' + pesos(val(t)) + '</td><td class="num">' + esc(suf) + '</td></tr>' +
        H.res.conK.map(function (k) { return '<tr class="conk"><td>Con k ' + corto(k.k) + '</td><td class="num">' + pesos(val(k)) + '</td><td></td></tr>'; }).join('') + '</table>' +
        '<div class="ks"><span>k que se muestran:</span>' + [0, 1, 2].map(function (i) { return '<input inputmode="decimal" data-k="' + i + '" value="' + esc(deCampo(ks[i])) + '" aria-label="k ' + (i + 1) + '">'; }).join('') + '</div>' +
        (t.porMes ? '<p class="nota">Al mes: ' + pesos(t.porMes) + ' de costo directo.</p>' : '') + '</div>' : '');
    $('#brToggle', barra).onclick = function () { H.desglose = !H.desglose; pintarBarra(); };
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
  var tGuardar, tReintento;
  function cambio(inmediato) {
    if (!H) return;
    H.sucio = true;
    guardarLocal();
    if (H.estado !== 'conflicto') { H.estado = 'pendiente'; pintarEstado(); }
    actualizarBotonesDeshacer();
    programarGuardado(inmediato ? 400 : 1500);
  }
  function programarGuardado(ms) { clearTimeout(tGuardar); tGuardar = setTimeout(guardar, ms); }
  function guardarLocal(h) {
    h = h || H;
    try { localStorage.setItem(CLAVE(h.id), JSON.stringify({ modificado: h.modificado, hoja: limpio(h.hoja), nombre: h.nombre, rubro: h.rubro, cuando: new Date().toISOString() })); } catch (e) { /* sin lugar: igual se intenta mandar */ }
  }
  function limpio(hoja) { var h = copia(hoja); h.renglones.forEach(function (r) { delete r._nuevo; }); return h; }
  /** Manda la hoja h (por defecto la abierta). Sigue funcionando aunque la persona ya haya salido de la hoja. */
  function guardar(h) {
    h = h || H;
    if (!h || !h.sucio || h.guardando || h.estado === 'conflicto') return;
    var enviado = estadoActual(h);
    h.guardando = true; h.estado = 'guardando'; pintarEstado();
    var pl = { id: h.id, modificado: h.modificado, hoja: limpio(h.hoja), rubro: h.rubro, dispositivo: dispositivo() };
    if (String(h.nombre || '').trim()) pl.nombre = h.nombre.trim();
    api('guardarCosteo', pl).then(function (r) {
      h.guardando = false;
      h.modificado = r.costeo.modificado;
      h.costeo = r.costeo;
      if (estadoActual(h) === enviado) { h.sucio = false; h.estado = 'guardado'; try { localStorage.removeItem(CLAVE(h.id)); } catch (e) { } }
      else { h.estado = 'pendiente'; guardarLocal(h); if (H === h) programarGuardado(800); else guardar(h); }
      if (H === h) pintarEstado();
      S.costeos = null;
    }).catch(function (e) {
      h.guardando = false;
      if (e && e.conflicto) { h.estado = 'conflicto'; h.mensajeConflicto = e.error; }
      else if (e && e.error && /conexión|señal/i.test(e.error)) { h.estado = 'sinred'; clearTimeout(tReintento); tReintento = setTimeout(function () { guardar(h); }, 20000); }
      else { h.estado = 'error'; h.mensajeError = (e && e.error) || 'No se pudo guardar.'; }
      if (H === h) { pintarEstado(); pintarAvisoHoja(); }
    });
  }
  window.addEventListener('online', function () { if (H && H.estado === 'sinred') guardar(); });
  window.addEventListener('beforeunload', function () { if (H && H.sucio) guardarLocal(); });

  function pintarEstado() {
    var e = $('#estadoGuardado'); if (!e || !H) return;
    var t = { guardado: ['ok', ICONO.ok + ' Guardado'], pendiente: ['', 'Sin guardar…'], guardando: ['', 'Guardando…'], sinred: ['ambar', ICONO.alerta + ' Sin conexión'],
      conflicto: ['error', ICONO.alerta + ' No se guardó'], error: ['error', ICONO.alerta + ' No se guardó'] }[H.estado] || ['', ''];
    e.className = 'estado-guardado ' + t[0]; e.innerHTML = t[1];
    pintarAvisoHoja();
  }
  function pintarAvisoHoja() {
    var c = $('#avisoHoja'); if (!c || !H) return;
    if (H.conflictoPendiente) {
      c.innerHTML = '<div class="aviso ambar">' + ICONO.alerta + '<div>En este celular quedaron cambios sin mandar (' + fecha(H.conflictoPendiente.cuando) + '), pero alguien cambió la hoja después.' +
        '<div class="botones"><button class="btn chico" data-descartar>Descartar lo mío</button><button class="btn chico primario" data-aparte>Guardar lo mío como hoja aparte</button></div></div></div>';
      $('[data-descartar]', c).onclick = function () { try { localStorage.removeItem(CLAVE(H.id)); } catch (e) { } H.conflictoPendiente = null; pintarAvisoHoja(); };
      $('[data-aparte]', c).onclick = function () { guardarAparte(H.conflictoPendiente, this); };
      return;
    }
    if (H.estado === 'sinred') { c.innerHTML = '<div class="aviso ambar">' + ICONO.alerta + '<div>Sin conexión: tus cambios están en este celular y se mandan solos cuando vuelva la señal.</div></div>'; return; }
    if (H.estado === 'conflicto') {
      c.innerHTML = '<div class="aviso error">' + ICONO.alerta + '<div>' + esc(H.mensajeConflicto || 'Alguien cambió esta hoja.') +
        '<div class="botones"><button class="btn chico" data-recargar>Recargar (pierdo lo mío)</button><button class="btn chico primario" data-aparte>Guardar lo mío como hoja aparte</button></div></div></div>';
      $('[data-recargar]', c).onclick = function () { try { localStorage.removeItem(CLAVE(H.id)); } catch (e) { } var id = H.id; H = null; pantallaHoja(id); };
      $('[data-aparte]', c).onclick = function () { guardarAparte({ hoja: limpio(H.hoja), nombre: H.nombre, rubro: H.rubro }, this); };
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
    c.innerHTML = '<div class="tarjeta menu-hoja"><div class="botones columna">' +
      '<button class="btn" data-historial>' + ICO.reloj + ' Historial de cambios</button>' +
      '<button class="btn" data-duplicar>' + ICO.copiar + ' Duplicar esta hoja</button>' +
      '<button class="btn" data-plantilla>' + ICO.plantilla + ' Guardar como plantilla</button>' +
      '<button class="btn peligro" data-borrar>' + ICONO.tacho + ' Borrar esta hoja</button></div><div data-sub></div></div>';
    var sub = $('[data-sub]', c);
    $('[data-historial]', c).onclick = function () { historial(sub); };
    $('[data-duplicar]', c).onclick = function () { var b = this; enviarYLuego(function () { crear({ desde: 'costeo', id: H.id }, b); }); };
    $('[data-plantilla]', c).onclick = function () {
      sub.innerHTML = '<label class="campo" style="margin-top:10px"><span>Nombre de la plantilla</span><input data-nombre-pl value="' + esc(H.nombre) + '" maxlength="120"></label><button class="btn primario" data-ok-pl>Guardar plantilla</button>';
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
      sub.innerHTML = '<div class="confirmar-inline">¿Borrar “' + esc(H.nombre) + '”? Deja de aparecer en la lista y en la memoria de precios.<div class="botones"><button class="btn" data-no>No</button><button class="btn peligro lleno" data-si>Borrar</button></div></div>';
      $('[data-no]', sub).onclick = function () { sub.innerHTML = ''; };
      $('[data-si]', sub).onclick = function () {
        var b = this; P.ocupado(b, true, 'Borrando…');
        api('borrarCosteo', { id: H.id, confirmado: true }).then(function () { try { localStorage.removeItem(CLAVE(H.id)); } catch (e) { } H.sucio = false; S.costeos = null; toast('Hoja borrada.', 'ok'); ir('#/costeos'); }).catch(function (e) { P.ocupado(b, false); fallo(e); });
      };
    };
  }
  /** Manda lo pendiente y después corre fn (para no duplicar ni guardar como plantilla una versión vieja). */
  function enviarYLuego(fn) {
    if (!H.sucio) return fn();
    clearTimeout(tGuardar);
    var espera = function () { if (!H) return; if (H.sucio && H.estado !== 'guardado') { if (!H.guardando) guardar(); if (H.estado === 'sinred' || H.estado === 'conflicto' || H.estado === 'error') { toast('Primero tiene que guardarse la hoja.', 'error'); return; } setTimeout(espera, 300); } else fn(); };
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

  /** Al salir de la hoja: manda lo pendiente y saca la barra y el editor. */
  function salir() {
    var barra = document.getElementById('barraRes'); if (barra) barra.remove();
    var capa = document.getElementById('capaEditor'); if (capa) { capa.remove(); }
    document.body.classList.remove('con-barra-res', 'con-capa');
    clearTimeout(tGuardar);
    if (H && H.sucio) { guardarLocal(H); guardar(H); }
    H = null;
  }

  return { inicio: pantallaInicio, costeos: pantallaCosteos, hoja: pantallaHoja, salir: salir, buscadorMemoria: buscadorMemoria, abrirOrigenMemoria: abrirOrigenMemoria, filaMemoria: filaMemoria };
};
