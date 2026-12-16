/* Presupuestador INGECO — frontend (HTML/CSS/JS sin frameworks, mobile-first).
 * Habla con el servidor del sistema `presupuestador` de ingeco-plataforma: POST text/plain { accion, ingeco_sesion, payload }.
 * La identidad la pone guard.js (App INGECO). En la prueba local (localhost) se entra con ?como=marcos|ana|beto|caro.
 */
(function () {
  'use strict';

  // ======================= conexión =======================
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API = LOCAL ? '/api/presupuestador' : 'https://ingeco-plataforma.vercel.app/api/presupuestador';
  // Leer un pliego con Claude tarda hasta 4–5 minutos: va a la función lenta de la plataforma (300 s).
  var API_LENTO = LOCAL ? '/api/presupuestador' : 'https://ingeco-plataforma.vercel.app/api/presupuestador-lento';
  var CLAVE_BORRADOR = 'presupuestador_en_curso';

  function sesion() {
    if (LOCAL) {
      var como = new URLSearchParams(location.search).get('como') || sessionStorage.getItem('dev_como') || 'marcos';
      sessionStorage.setItem('dev_como', como);
      return 'dev:' + como;
    }
    return window.INGECO_SESION || '';
  }

  function api(accion, payload, lento) {
    var ctrl = new AbortController();
    var corte = setTimeout(function () { ctrl.abort(); }, lento ? 300000 : 30000);
    return fetch(lento ? API_LENTO : API, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctrl.signal,
      body: JSON.stringify({ accion: accion, ingeco_sesion: sesion(), payload: payload || {} })
    }).then(function (r) { return r.json(); }, function () {
      throw { error: 'No hay conexión con el servidor. Revisá la señal y probá de nuevo.' };
    }).then(function (j) {
      clearTimeout(corte);
      if (!j.ok) throw j;
      return j.data;
    }, function (e) { clearTimeout(corte); throw e && e.error ? e : { error: 'No hay conexión con el servidor. Revisá la señal y probá de nuevo.' }; });
  }

  // ======================= utilidades =======================
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { if (v === '' || v == null) return null; var n = Number(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : null; }
  function numInput(v) { if (v === '' || v == null) return null; var n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
  function fmt(n, dec) {
    if (n == null || n === '') return '—';
    var d = dec == null ? (Math.abs(n) < 1000 && n % 1 ? 2 : (n % 1 ? 2 : 0)) : dec;
    return Number(n).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function plata(n, moneda) { return n == null ? '—' : (moneda === 'USD' ? 'US$ ' : '$ ') + fmt(n, n % 1 ? 2 : 0); }
  function fecha(iso) { if (!iso) return ''; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
  function claseEstado(e) { return { 'Borrador': 'e-borrador', 'Emitido': 'e-emitido', 'Adjudicado': 'e-adjudicado', 'En ejecución': 'e-ejecucion', 'Rechazado': 'e-rechazado', 'Vencido': 'e-vencido' }[e] || 'e-borrador'; }
  function chipEstado(e) { return '<span class="estado ' + claseEstado(e) + '">' + esc(e) + '</span>'; }
  var ICONO = {
    alerta: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.01"/></svg>',
    info: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/></svg>',
    ok: '<svg class="i" viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg>',
    atras: '<svg class="i" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
    arriba: '<svg class="i" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>',
    abajo: '<svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
    tacho: '<svg class="i" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    lupa: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
    historial: '<svg class="i" viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/></svg>'
  };
  function aviso(tipo, html) { return '<div class="aviso ' + tipo + '">' + (tipo === 'ambar' || tipo === 'error' ? ICONO.alerta : tipo === 'ok' ? ICONO.ok : ICONO.info) + '<div>' + html + '</div></div>'; }

  var tToast;
  function toast(msg, tipo) {
    var t = $('#toast'); t.textContent = msg; t.className = 'toast ' + (tipo || ''); t.hidden = false;
    clearTimeout(tToast); tToast = setTimeout(function () { t.hidden = true; }, tipo === 'error' ? 6000 : 3000);
  }
  function fallo(e) {
    if (e && e.relogin) return pantallaSinAcceso(e.error);
    if (e && e.sinAlta) return pantallaSinAcceso(e.error);
    toast((e && e.error) || 'Algo salió mal. Probá de nuevo.', 'error');
  }
  function cargando(msg) { $('#vista').innerHTML = '<div class="cargando"><div class="spinner"></div><p>' + esc(msg || 'Cargando…') + '</p></div>'; }
  function ocupado(btn, si, texto) {
    if (!btn) return;
    if (si) { btn.dataset.txt = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:18px;height:18px;margin:0;border-width:2px"></span> ' + esc(texto || 'Un momento…'); }
    else { btn.disabled = false; if (btn.dataset.txt) btn.innerHTML = btn.dataset.txt; }
  }

  // ======================= estado =======================
  var S = { ini: null, lista: null, filtros: { texto: '', estado: '', rubro: '', anio: '', autor: '' }, tab: 'presupuestos', refs: null };
  function rol() { return S.ini ? S.ini.usuario.rol : ''; }
  function puedeCargar() { return rol() === 'INGENIERO' || rol() === 'ADMIN'; }
  function tipoItem(id) { return (S.ini.itemsTipo || []).find(function (t) { return t.id === id; }); }

  // ======================= hoja de costeo (hoja.js) =======================
  var Hoja = window.PresuHoja({ api: api, esc: esc, toast: toast, fallo: fallo, ir: ir, titulo: titulo, $: $, $$: $$, ICONO: ICONO, S: S,
    ocupado: ocupado, cargando: cargando, chipEstado: chipEstado, plata: plata, marcarTab: marcarTab });

  // ======================= arranque =======================
  function pantallaSinAcceso(msg) {
    $('#nav').hidden = true;
    $('#vista').innerHTML = '<div class="tarjeta" style="margin-top:30px;text-align:center"><h3>No se pudo abrir el Presupuestador</h3><p>' + esc(msg) + '</p>' +
      (LOCAL ? '' : '<a class="btn primario" href="https://app.ingecosa.com.ar/">Ir a la App INGECO</a>') + '</div>';
  }

  var arrancado = false;
  function arrancar() {
    if (arrancado) return; arrancado = true;
    if (!LOCAL && !window.INGECO_SESION) return pantallaSinAcceso('Abrí el Presupuestador desde la App INGECO.');
    api('inicio').then(function (d) {
      S.ini = d;
      $('#nav').hidden = false;
      ['#tabInicio', '#tabCosteos', '#tabPrecios'].forEach(function (t) { $(t).hidden = !puedeCargar(); });
      $('#nav').style.gridTemplateColumns = puedeCargar() ? 'repeat(4, 1fr)' : '1fr';
      $('#btnAdmin').hidden = rol() !== 'ADMIN';
      ir(location.hash && location.hash !== '#/' ? location.hash : (puedeCargar() ? '#/inicio' : '#/presupuestos'));
    }).catch(fallo);
  }

  // ======================= navegación =======================
  function ir(hash) { if (location.hash !== hash) location.hash = hash; else rutear(); }
  window.addEventListener('hashchange', rutear);
  function marcarTab(t) { S.tab = t; $$('#nav button').forEach(function (b) { b.classList.toggle('activo', b.dataset.tab === t); }); }
  function titulo(t) { $('#barraTitulo').textContent = t; }

  function rutear() {
    if (!S.ini) return;
    var h = location.hash.replace(/^#\//, '').split('/');
    window.scrollTo(0, 0);
    if (h[0] === 'costeo' && h[1] && puedeCargar()) { marcarTab('costeos'); return Hoja.hoja(decodeURIComponent(h[1])); }
    Hoja.salir();
    if (h[0] === 'inicio' && puedeCargar()) { marcarTab('inicio'); return Hoja.inicio(); }
    if (h[0] === 'costeos' && puedeCargar()) { marcarTab('costeos'); return Hoja.costeos(h[1]); }
    if (h[0] === 'comparar' && h[1] && puedeCargar()) { marcarTab('costeos'); return Hoja.comparar(decodeURIComponent(h[1])); }
    if (h[0] === 'ver' && h[1]) { marcarTab('presupuestos'); return pantallaVer(decodeURIComponent(h[1])); }
    if (h[0] === 'editar' && h[1] && puedeCargar()) { marcarTab('presupuestos'); return abrirEditor(decodeURIComponent(h[1])); }
    if (h[0] === 'nuevo' && puedeCargar()) { marcarTab('presupuestos'); return pantallaNuevo(h[1]); }
    if (h[0] === 'pliego' && puedeCargar()) { marcarTab('inicio'); return h[1] ? pantallaPliego(decodeURIComponent(h[1])) : pantallaSubirPliego(); }
    if (h[0] === 'precios' && puedeCargar()) { marcarTab('precios'); return pantallaPrecios(h[1] || 'referencias'); }
    if (h[0] === 'ayuda') { marcarTab(''); titulo('Ayuda'); $('#vista').innerHTML = ''; $('#vista').appendChild($('#tplAyuda').content.cloneNode(true)); return; }
    if (h[0] === 'admin' && rol() === 'ADMIN') { marcarTab(''); return pantallaAdmin(); }
    marcarTab('presupuestos'); pantallaLista();
  }

  $('#nav').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]'); if (!b) return;
    ir('#/' + b.dataset.tab);
  });
  $('#btnAdmin').addEventListener('click', function () { ir('#/admin'); });
  $('#btnAyuda').addEventListener('click', function () { ir('#/ayuda'); });

  // ======================= lista =======================
  function pantallaLista() {
    titulo('Presupuestos');
    if (!S.lista) cargando('Buscando presupuestos…');
    else dibujarLista();
    api('listar').then(function (l) { S.lista = l; if (S.tab === 'presupuestos' && /^#\/(presupuestos)?$/.test(location.hash || '#/')) dibujarLista(); }).catch(fallo);
  }

  function opcionesUnicas(campo) {
    var vistos = {}; (S.lista || []).forEach(function (p) { if (p[campo]) vistos[p[campo]] = true; });
    return Object.keys(vistos).sort();
  }

  function dibujarLista() {
    var f = S.filtros;
    var chip = function (campo, rotulo, opciones, valores) {
      return '<span class="chip"><select data-filtro="' + campo + '" class="' + (f[campo] ? 'activo' : '') + '"><option value="">' + rotulo + '</option>' +
        opciones.map(function (o, i) { var v = valores ? valores[i] : o; return '<option value="' + esc(v) + '"' + (f[campo] === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></span>';
    };
    var estados = ['Borrador', 'Emitido', 'Adjudicado', 'En ejecución', 'Rechazado', 'Vencido'].filter(function (e) { return rol() !== 'CONSULTA' || e !== 'Borrador'; });
    var html = '<section class="pagina">' +
      '<div class="buscador">' + ICONO.lupa + '<input id="buscar" type="search" placeholder="Buscar obra, comitente, expediente…" value="' + esc(f.texto) + '"></div>' +
      '<div class="chips">' +
      chip('estado', 'Estado', estados) + chip('rubro', 'Rubro', opcionesUnicas('rubro')) + chip('anio', 'Año', opcionesUnicas('anio').reverse()) +
      (puedeCargar() ? chip('autor', 'De todos', ['Míos'], ['yo']) : '') +
      '</div><div id="resultados"></div></section>';
    $('#vista').innerHTML = html;
    dibujarResultados();
    $('#buscar').addEventListener('input', function (e) { f.texto = e.target.value; dibujarResultados(); });
    $$('[data-filtro]').forEach(function (s) {
      s.addEventListener('change', function () { f[s.dataset.filtro] = s.value; s.classList.toggle('activo', !!s.value); dibujarResultados(); });
    });
  }

  function normalizar(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  function dibujarResultados() {
    var f = S.filtros, palabras = normalizar(f.texto).split(/\s+/).filter(Boolean);
    var yo = S.ini.usuario.mail.toLowerCase();
    var l = (S.lista || []).filter(function (p) {
      if (f.estado && p.estado !== f.estado) return false;
      if (f.rubro && p.rubro !== f.rubro) return false;
      if (f.anio && p.anio !== f.anio) return false;
      if (f.autor === 'yo' && String(p.autor).toLowerCase() !== yo) return false;
      if (palabras.length) {
        var t = normalizar([p.id, p.obra, p.comitente, p.expediente, p.ubicacion, p.autorNombre, p.rubro].join(' '));
        return palabras.every(function (w) { return t.indexOf(w) >= 0; });
      }
      return true;
    });
    var cont = $('#resultados'); if (!cont) return;
    if (!l.length) {
      cont.innerHTML = '<div class="vacio">' + ((S.lista || []).length ? 'Ningún presupuesto coincide con la búsqueda.' :
        (puedeCargar() ? 'Todavía no hay presupuestos. Armalo desde <b>Inicio</b> o desde una hoja de costeo.' : 'Todavía no hay presupuestos emitidos.')) + '</div>';
      return;
    }
    cont.innerHTML = '<div class="contador">' + l.length + (l.length === 1 ? ' presupuesto' : ' presupuestos') + '</div>' + l.map(function (p) {
      return '<button class="card-pres" data-id="' + esc(p.id) + '">' +
        '<div class="l1"><span class="obra">' + esc(p.obra) + '</span>' + chipEstado(p.estado) + '</div>' +
        '<div class="l2">' + esc(p.comitente || 'Sin comitente') + ' · ' + esc(p.rubro) + (p.tipo !== 'Presupuesto' ? ' · ' + esc(p.tipo) : '') + '</div>' +
        '<div class="l3"><span>' + esc(p.id) + ' · ' + fecha(p.fecha) + ' · ' + esc(String(p.autorNombre).split(' ')[0]) + '</span><span class="total">' + plata(p.total, p.moneda) + '</span></div>' +
        '</button>';
    }).join('');
    $$('.card-pres', cont).forEach(function (b) { b.addEventListener('click', function () { ir('#/ver/' + encodeURIComponent(b.dataset.id)); }); });
  }

  // ======================= ver un presupuesto =======================
  function pantallaVer(id) {
    titulo(id);
    cargando('Abriendo ' + id + '…');
    api('ver', { id: id }).then(dibujarVer).catch(function (e) { fallo(e); ir('#/presupuestos'); });
  }

  function tablaItems(v) {
    var p = v.presupuesto;
    var filas = v.items.map(function (f) {
      if (f.fila === 'Sección') return '<tr class="seccion"><td>' + esc(f.n) + '</td><td colspan="6">' + esc(f.titulo) + '</td></tr>';
      return '<tr><td>' + esc(f.n) + '</td><td>' + esc(f.titulo) + '</td><td>' + esc(f.unidad) + '</td>' +
        '<td class="num">' + (f.sinCargo ? '' : fmt(f.cantidad)) + '</td>' +
        '<td class="num">' + (f.sinCargo ? '' : plata(f.precioUnitario, p.moneda)) + '</td>' +
        '<td class="num">' + (f.sinCargo ? '<b>Sin cargo</b>' : plata(f.subtotal, p.moneda)) + '</td>' +
        '<td class="num">' + (f.incidencia == null ? '' : fmt(f.incidencia, 2) + ' %') + '</td></tr>';
    }).join('');
    var t = v.totales;
    var pie = '';
    if (t.descuento) pie += '<tr><td></td><td colspan="4">Subtotal</td><td class="num">' + plata(t.suma, p.moneda) + '</td><td></td></tr>' +
      '<tr><td></td><td colspan="4">Descuento ' + fmt(p.descuentoPct) + ' %</td><td class="num">− ' + plata(t.descuento, p.moneda) + '</td><td></td></tr>';
    pie += '<tr class="total"><td></td><td colspan="4">' + esc(t.leyendaIva).toUpperCase() + '</td><td class="num">' + plata(t.total, p.moneda) + '</td><td class="num">100 %</td></tr>';
    return '<div class="tabla-wrap"><table class="planilla"><thead><tr><th>N°</th><th>Descripción</th><th>Unid.</th><th class="num">Cant.</th><th class="num">P. unit.</th><th class="num">Subtotal</th><th class="num">Inc.</th></tr></thead><tbody>' +
      filas + pie + '</tbody></table></div>' +
      '<div class="resumen-totales"><span class="grande">' + esc(t.leyendaIva) + '</span><span class="grande importe">' + plata(t.total, p.moneda) + '</span></div><p class="letras">' + esc(t.totalLetras) + '</p>';
  }

  function bloqueCostos(v) {
    var p = v.presupuesto;
    if (!p.veCostos) return '';
    var costo = 0, conCosto = 0, items = 0;
    v.items.forEach(function (f) {
      if (f.fila === 'Sección' || f.sinCargo) return;
      items++;
      if (f.costoUnitario != null && f.cantidad != null) { costo += f.costoUnitario * f.cantidad; conCosto++; }
    });
    var txt = 'k del presupuesto: <b>' + fmt(p.k, 2) + '</b>';
    if (conCosto) {
      var margen = v.totales.suma ? (v.totales.suma - costo) / v.totales.suma * 100 : 0;
      txt += '<br>Costo directo cargado: <b>' + plata(costo, p.moneda) + '</b> (' + conCosto + ' de ' + items + ' ítems) · Margen sobre la venta: <b>' + fmt(margen, 1) + ' %</b>';
    }
    return '<div class="costos">' + txt + '<div class="nota" style="margin-top:4px">Esto lo ven solo el autor y los administradores. No sale en el PDF.</div></div>';
  }

  function bloqueAlcance(a) {
    if (!a) return '';
    var activos = Object.keys(a).filter(function (k) { return a[k].activo && String(a[k].texto || '').trim(); });
    if (!activos.length) return '';
    return '<div class="tarjeta"><h3>Alcance y condiciones</h3>' + activos.map(function (k) {
      return '<h4 style="margin-top:8px">' + esc(k) + '</h4><p style="white-space:pre-wrap;margin:0 0 6px">' + esc(a[k].texto) + '</p>';
    }).join('') + '</div>';
  }

  function dibujarVer(v) {
    var p = v.presupuesto;
    titulo(p.id);
    var meta = [['Comitente', p.comitente || '—'], ['Ubicación', p.ubicacion], ['Expediente', p.expediente], ['Rubro', p.rubro + (p.tipo !== 'Presupuesto' ? ' · ' + p.tipo : '')],
      ['Marco', p.marco], ['Fecha', fecha(p.fecha)], ['Validez', p.validezDias + ' días'], ['Moneda', p.moneda + (p.tc ? ' · dólar $ ' + fmt(p.tc) : '')], ['Autor', p.autorNombre],
      ['Basado en', p.basadoEn]].filter(function (x) { return x[1]; });
    var html = '<section class="pagina">' +
      '<button class="volver" data-ir="#/presupuestos">' + ICONO.atras + ' Presupuestos</button>' +
      '<div class="tarjeta cab-pres">' + chipEstado(p.estadoVisible) + '<h2>' + esc(p.obra) + '</h2>' +
      '<dl class="meta">' + meta.map(function (m) { return '<dt>' + esc(m[0]) + '</dt><dd>' + esc(m[1]) + '</dd>'; }).join('') + '</dl>' +
      (p.observaciones ? '<p class="nota" style="white-space:pre-wrap;margin:10px 0 0">' + esc(p.observaciones) + '</p>' : '') + '</div>' +
      (v.importado ? aviso('info', 'Importado de la planilla vieja: tiene un solo renglón de referencia.') : '') +
      '<div class="tarjeta">' + tablaItems(v) + bloqueCostos(v) + '</div>' +
      bloqueAlcance(v.alcance) +
      '<div class="tarjeta" id="acciones"></div></section>';
    $('#vista').innerHTML = html;
    dibujarAcciones(v);
    $$('[data-ir]').forEach(function (b) { b.addEventListener('click', function () { ir(b.dataset.ir); }); });
  }

  function dibujarAcciones(v) {
    var p = v.presupuesto, caja = $('#acciones'), b = [];
    if (p.pdfUrl) b.push('<a class="btn primario" href="' + esc(p.pdfUrl) + '" target="_blank" rel="noopener">Abrir el PDF</a>');
    b.push('<button class="btn' + (p.pdfUrl ? '' : ' primario') + '" data-acc="vista">' + (p.estado === 'Borrador' ? 'Vista previa del PDF' : 'Ver / imprimir') + '</button>');
    if (p.veCostos && p.estado !== 'Borrador') b.push('<button class="btn" data-acc="generarPdf">' + (p.pdfUrl ? 'Volver a generar el PDF' : 'Guardar PDF en Drive') + '</button>');
    if (p.puedeEditar) {
      b.push('<button class="btn primario" data-acc="editar">Editar</button>');
      b.push('<button class="btn teal" data-acc="revisar">Revisar y emitir</button>');
    }
    if (p.veCostos && p.estado === 'Emitido') {
      b.push('<button class="btn teal" data-acc="estado" data-estado="Adjudicado">Marcar adjudicado</button>');
      b.push('<button class="btn peligro" data-acc="estado" data-estado="Rechazado">Marcar rechazado</button>');
    }
    if (p.veCostos && p.estado === 'Adjudicado') {
      b.push('<button class="btn teal" data-acc="estado" data-estado="En ejecución">Pasar a en ejecución</button>');
      b.push('<button class="btn peligro" data-acc="estado" data-estado="Rechazado">Marcar rechazado</button>');
    }
    if (p.veCostos && p.estado !== 'Borrador') b.push('<button class="btn" data-acc="revision">Hacer revisión (' + esc(p.id.replace(/-R\d+$/, '')) + '-R…)</button>');
    if (puedeCargar()) b.push('<button class="btn" data-acc="duplicar">Duplicar como nuevo</button>');
    if (p.puedeEditar) b.push('<button class="btn peligro" data-acc="borrar">Borrar borrador</button>');
    if (!b.length) { caja.remove(); return; }
    caja.innerHTML = '<h3>¿Qué querés hacer?</h3><div class="botones">' + b.join('') + '</div><div id="confirmar"></div>';
    caja.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-acc]'); if (!btn) return;
      var acc = btn.dataset.acc;
      if (acc === 'editar') return ir('#/editar/' + encodeURIComponent(p.id));
      if (acc === 'vista') return abrirVistaPdf(p.id, btn);
      if (acc === 'generarPdf') {
        ocupado(btn, true, 'Generando…');
        return api('pdf', { id: p.id }).then(function (r) { toast('PDF guardado en Drive.', 'ok'); window.open(r.pdfUrl, '_blank'); return api('ver', { id: p.id }).then(dibujarVer); })
          .catch(function (er) { ocupado(btn, false); fallo(er); });
      }
      if (acc === 'revisar') { sessionStorage.setItem('ir_a_paso', '4'); return ir('#/editar/' + encodeURIComponent(p.id)); }
      if (acc === 'estado') return confirmarInline('¿Pasar ' + p.id + ' a <b>' + esc(btn.dataset.estado.toLowerCase()) + '</b>?', 'Sí, cambiar', function (bt) {
        ocupado(bt, true); api('cambiarEstado', { id: p.id, estado: btn.dataset.estado }).then(function (nv) { S.lista = null; toast('Listo: quedó ' + btn.dataset.estado.toLowerCase() + '.', 'ok'); dibujarVer(nv); }).catch(function (er) { ocupado(bt, false); fallo(er); });
      });
      if (acc === 'revision') return confirmarInline('Se crea una copia en borrador con el mismo número y -R. El original queda como está.', 'Crear revisión', function (bt) {
        ocupado(bt, true); api('duplicar', { id: p.id, como: 'revision' }).then(function (nv) { S.lista = null; toast('Revisión ' + nv.presupuesto.id + ' creada.', 'ok'); ir('#/editar/' + encodeURIComponent(nv.presupuesto.id)); }).catch(function (er) { ocupado(bt, false); fallo(er); });
      }, true);
      if (acc === 'duplicar') return confirmarInline('Se crea un presupuesto nuevo con todos estos ítems, a tu nombre, para que lo adaptes a otra obra.', 'Duplicar', function (bt) {
        ocupado(bt, true); api('duplicar', { id: p.id, como: 'nuevo' }).then(function (nv) { S.lista = null; toast('Copia ' + nv.presupuesto.id + ' creada. Cambiá lo que haga falta.', 'ok'); ir('#/editar/' + encodeURIComponent(nv.presupuesto.id)); }).catch(function (er) { ocupado(bt, false); fallo(er); });
      }, true);
      if (acc === 'borrar') return confirmarInline('¿Borrar <b>' + esc(p.id) + '</b>? No se puede deshacer.', 'Sí, borrar', function (bt) {
        ocupado(bt, true); api('borrar', { id: p.id, confirmado: true }).then(function () { S.lista = null; toast('Borrador borrado.', 'ok'); ir('#/presupuestos'); }).catch(function (er) { ocupado(bt, false); fallo(er); });
      });
    });
  }

  /** Muestra el presupuesto en el formato del PDF dentro de la app (sin ventanas nuevas, que el celular bloquea),
   *  con un botón para imprimirlo o guardarlo como PDF. */
  function abrirVistaPdf(id, btn) {
    ocupado(btn, true, 'Armando…');
    api('vistaPdf', { id: id }).then(function (r) {
      ocupado(btn, false);
      var capa = document.createElement('div');
      capa.className = 'capa-pdf';
      capa.innerHTML = '<div class="capa-barra"><button class="btn chico" data-cerrar>' + ICONO.atras + ' Cerrar</button>' +
        '<span>' + (r.borrador ? 'Vista previa (borrador)' : 'Presupuesto') + '</span><button class="btn chico primario" data-imprimir>Imprimir / PDF</button></div>' +
        '<div class="capa-hoja"><div class="escala"><iframe title="Presupuesto"></iframe></div></div>';
      document.body.appendChild(capa);
      document.body.classList.add('con-capa');
      var fr = $('iframe', capa);
      fr.srcdoc = r.html.replace('</head>', '<style>@media screen{body{background:#fff;padding:10mm 8mm}}</style></head>');
      // La hoja mide A4 (794 px); en el celular se achica para que entre entera de ancho.
      var ajustar = function () {
        var alto = 1123; try { alto = Math.max(1123, fr.contentDocument.documentElement.scrollHeight + 20); } catch (e) { }
        var sc = Math.min(1, ($('.capa-hoja', capa).clientWidth - 24) / 794);
        fr.style.height = alto + 'px'; fr.style.transform = 'scale(' + sc + ')';
        var es = $('.escala', capa); es.style.width = (794 * sc) + 'px'; es.style.height = (alto * sc) + 'px';
      };
      window.addEventListener('resize', ajustar);
      fr.onload = function () {
        ajustar();
        try { fr.contentDocument.title = r.nombre.replace(/\.pdf$/, ''); } catch (e) { }
      };
      $('[data-cerrar]', capa).onclick = function () { window.removeEventListener('resize', ajustar); capa.remove(); document.body.classList.remove('con-capa'); };
      $('[data-imprimir]', capa).onclick = function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('No se pudo abrir la impresión.', 'error'); } };
    }).catch(function (e) { ocupado(btn, false); fallo(e); });
  }

  function confirmarInline(html, textoSi, alConfirmar, neutro) {
    var c = $('#confirmar');
    c.innerHTML = '<div class="confirmar-inline"' + (neutro ? ' style="background:var(--azul-suave);color:var(--azul)"' : '') + '>' + html +
      '<div class="botones"><button class="btn" data-no>Cancelar</button><button class="btn ' + (neutro ? 'primario' : 'peligro lleno') + '" data-si>' + esc(textoSi) + '</button></div></div>';
    c.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('[data-no]', c).onclick = function () { c.innerHTML = ''; };
    $('[data-si]', c).onclick = function (e) { alConfirmar(e.currentTarget); };
  }

  // ======================= editor (asistente en 4 pasos) =======================
  var ED = null;        // { id, modificado, p: {...}, items: [...], alcance: {...}, paso, sucio }
  var PASOS = ['Datos', 'Condiciones', 'Ítems', 'Revisión'];

  function alcanceVacio() {
    var a = {}; S.ini.listas.BLOQUES_ALCANCE.forEach(function (b, i) { a[b] = { activo: i === 0, texto: '' }; }); return a;
  }
  function editorNuevo() {
    return {
      id: '', modificado: '', paso: 1, sucio: true, items: [], alcance: alcanceVacio(),
      p: { obra: '', comitenteId: '', comitente: '', ubicacion: '', expediente: '', rubro: '', tipo: 'Presupuesto', marco: 'Interno INGECO', iva: '', moneda: 'ARS',
        tc: S.ini.parametros.TC_ACTUAL || '', k: S.ini.parametros.K_DEFAULT || 1.4, descuentoPct: 0, validezDias: S.ini.parametros.VALIDEZ_DIAS || 15, observaciones: '' }
    };
  }
  function editorDesde(v) {
    var p = v.presupuesto;
    return {
      id: p.id, modificado: p.modificado, paso: 1, sucio: false, alcance: v.alcance || alcanceVacio(),
      p: { obra: p.obra, comitenteId: p.comitenteId, comitente: p.comitente, ubicacion: p.ubicacion, expediente: p.expediente, rubro: p.rubro, tipo: p.tipo, marco: p.marco,
        iva: p.iva, moneda: p.moneda, tc: p.tc || S.ini.parametros.TC_ACTUAL || '', k: p.k, descuentoPct: p.descuentoPct, validezDias: p.validezDias, observaciones: p.observaciones },
      items: v.items.map(function (f) {
        return { fila: f.fila, titulo: f.titulo, itemTipoId: f.itemTipoId, unidad: f.unidad, cantidad: f.cantidad, precioUnitario: f.precioUnitario, costoUnitario: f.costoUnitario, sinCargo: f.sinCargo };
      })
    };
  }
  function guardarLocal() { if (ED) try { localStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ u: S.ini.usuario.mail, ed: ED, t: Date.now() })); } catch (e) { } }
  function leerLocal() { try { var x = JSON.parse(localStorage.getItem(CLAVE_BORRADOR) || 'null'); return x && x.u === S.ini.usuario.mail ? x : null; } catch (e) { return null; } }
  function borrarLocal() { try { localStorage.removeItem(CLAVE_BORRADOR); } catch (e) { } }
  function tocar() { ED.sucio = true; guardarLocal(); }

  function pantallaNuevo(modo) {
    titulo('Nuevo presupuesto');
    var previo = leerLocal();
    if (modo === 'seguir' && previo && previo.ed) { ED = previo.ed; return dibujarEditor(); }   // recién armado desde un pliego
    if (modo !== 'blanco' && !(previo && previo.ed && previo.ed.sucio && (previo.ed.p.obra || previo.ed.items.length))) return pantallaComoEmpezar();
    if (previo && previo.ed && previo.ed.sucio && (previo.ed.p.obra || previo.ed.items.length)) {
      $('#vista').innerHTML = '<section class="pagina"><div class="tarjeta"><h3>Tenés uno a medio armar</h3><p><b>' + esc(previo.ed.p.obra || 'Sin nombre') + '</b>' +
        (previo.ed.id ? ' (' + esc(previo.ed.id) + ')' : '') + ' — ' + previo.ed.items.length + ' renglones, sin guardar en el sistema.</p>' +
        '<div class="botones"><button class="btn primario" id="seguir">Seguir con ese</button><button class="btn" id="descartar">Empezar otro</button></div></div></section>';
      $('#seguir').onclick = function () { ED = previo.ed; dibujarEditor(); };
      $('#descartar').onclick = function () { borrarLocal(); ED = editorNuevo(); dibujarEditor(); };
      return;
    }
    ED = editorNuevo(); dibujarEditor();
  }

  /** Primera pantalla de "Nuevo": desde el pliego de la obra o en blanco (+ los pliegos ya leídos que todavía no se usaron). */
  function pantallaComoEmpezar() {
    $('#vista').innerHTML = '<section class="pagina"><h2>¿Cómo empezás?</h2>' +
      '<button class="opcion-grande" id="desdePliego">' + ICONO.pdf + '<span><b>Desde el pliego de la obra</b><small>Subís el PDF y Claude te arma los ítems, las cantidades y las condiciones. Los precios los ponés vos.</small></span></button>' +
      '<button class="opcion-grande" id="enBlanco">' + ICONO.hoja + '<span><b>En blanco</b><small>Cargás vos los ítems uno por uno.</small></span></button>' +
      '<div id="pliegosPrevios"></div></section>';
    $('#desdePliego').onclick = function () { ir('#/pliego'); };
    $('#enBlanco').onclick = function () { ir('#/nuevo/blanco'); };
    api('pliegos').then(function (l) {
      l = l.filter(function (x) { return !x.presupuestoId; }).slice(0, 8);
      var caja = $('#pliegosPrevios'); if (!caja || !l.length) return;
      caja.innerHTML = '<h3 class="subtitulo">Pliegos que subiste y todavía no usaste</h3>' + l.map(function (x) {
        return '<button class="card-pliego" data-pl="' + esc(x.id) + '"><span class="nombre">' + esc(x.nombre) + '</span>' + chipPliego(x.estado) + '<span class="fecha">' + esc(fecha(x.fecha)) + '</span></button>';
      }).join('');
      $$('[data-pl]', caja).forEach(function (b) { b.onclick = function () { ir('#/pliego/' + encodeURIComponent(b.dataset.pl)); }; });
    }).catch(function () { });
  }

  function abrirEditor(id) {
    titulo(id);
    var previo = leerLocal();
    cargando('Abriendo ' + id + '…');
    api('ver', { id: id }).then(function (v) {
      if (!v.presupuesto.puedeEditar) { toast('Este presupuesto no se puede editar.', 'error'); return ir('#/ver/' + encodeURIComponent(id)); }
      ED = (previo && previo.ed && previo.ed.id === id && previo.ed.sucio && previo.ed.modificado === v.presupuesto.modificado) ? previo.ed : editorDesde(v);
      var paso = sessionStorage.getItem('ir_a_paso'); sessionStorage.removeItem('ir_a_paso');
      if (paso) ED.paso = Number(paso);
      dibujarEditor();
    }).catch(function (e) { fallo(e); ir('#/presupuestos'); });
  }

  function dibujarEditor() {
    titulo(ED.id ? ED.id : 'Nuevo presupuesto');
    var pasos = '<div class="pasos">' + PASOS.map(function (n, i) {
      var k = i + 1; return '<button data-paso="' + k + '" class="' + (k === ED.paso ? 'actual' : k < ED.paso ? 'hecho' : '') + '">' + k + '. ' + n + '</button>';
    }).join('') + '</div>';
    $('#vista').innerHTML = '<section class="pagina">' + pasos + '<div id="cuerpoPaso"></div>' +
      '<div class="pie-asistente">' + (ED.paso > 1 ? '<button class="btn" id="atras">' + ICONO.atras + ' Atrás</button>' : '') +
      (ED.paso < 4 ? '<button class="btn primario" id="siguiente">Siguiente</button>' : '') + '</div></section>';
    $$('[data-paso]').forEach(function (b) {
      b.addEventListener('click', function () { var k = Number(b.dataset.paso); if (k < ED.paso || validarHasta(k - 1)) { ED.paso = k; guardarLocal(); dibujarEditor(); } });
    });
    if ($('#atras')) $('#atras').onclick = function () { ED.paso--; guardarLocal(); dibujarEditor(); };
    if ($('#siguiente')) $('#siguiente').onclick = function () { if (validarHasta(ED.paso)) { ED.paso++; guardarLocal(); dibujarEditor(); } };
    [null, paso1, paso2, paso3, paso4][ED.paso]();
    window.scrollTo(0, 0);
  }

  /** Valida los pasos 1..hasta; marca el primer problema y devuelve false. */
  function validarHasta(hasta) {
    var p = ED.p, problema = null;
    if (hasta >= 1) {
      if (!p.obra.trim()) problema = [1, 'obra', 'Escribí el nombre de la obra.'];
      else if ((p.tipo === 'Presupuesto' || p.tipo === 'Nota de cotización') && !p.comitenteId) problema = [1, 'comitente', 'Elegí el comitente.'];
      else if (!p.rubro) problema = [1, 'rubro', 'Elegí el rubro.'];
    }
    if (!problema && hasta >= 2) {
      if (!p.iva) problema = [2, 'iva', 'Elegí si los precios van con IVA incluido o sin IVA.'];
      else if (p.moneda === 'USD' && !(numInput(p.tc) > 0)) problema = [2, 'tc', 'Falta el dólar: el presupuesto está en USD.'];
      else if (!(numInput(p.k) > 0)) problema = [2, 'k', 'El coeficiente k tiene que ser mayor que cero.'];
      else if (!(numInput(p.validezDias) > 0)) problema = [2, 'validez', 'La validez tiene que ser de al menos un día.'];
    }
    if (!problema && hasta >= 3) {
      var items = ED.items.filter(function (f) { return f.fila !== 'Sección'; });
      if (!items.length) problema = [3, null, 'Agregá al menos un ítem.'];
      else ED.items.some(function (f, i) {
        if (f.fila === 'Sección' && !String(f.titulo).trim()) { problema = [3, 'r' + i, 'Hay una sección sin título.']; return true; }
        if (f.fila !== 'Sección' && !f.itemTipoId) { problema = [3, 'r' + i, 'Elegí el tipo de ítem del renglón ' + (i + 1) + '.']; return true; }
        if (f.fila !== 'Sección' && !String(f.titulo).trim()) { problema = [3, 'r' + i, 'Falta la descripción del renglón ' + (i + 1) + '.']; return true; }
        return false;
      });
    }
    if (!problema) return true;
    if (ED.paso !== problema[0]) { ED.paso = problema[0]; dibujarEditor(); }
    toast(problema[2], 'error');
    var campo = problema[1] && $('[data-campo="' + problema[1] + '"]');
    if (campo) { campo.classList.add('error'); campo.scrollIntoView({ behavior: 'smooth', block: 'center' }); var inp = $('input,select,textarea', campo); if (inp) inp.focus(); }
    return false;
  }

  function campoTexto(clave, rotulo, opc, extra) {
    return '<label class="campo" data-campo="' + clave + '"><span>' + rotulo + (opc ? ' <span class="opc">(opcional)</span>' : '') + '</span>' +
      '<input data-p="' + clave + '" value="' + esc(ED.p[clave]) + '" ' + (extra || '') + '></label>';
  }
  function campoLista(clave, rotulo, lista, vacio) {
    return '<label class="campo" data-campo="' + clave + '"><span>' + rotulo + '</span><select data-p="' + clave + '">' +
      (vacio ? '<option value="">' + vacio + '</option>' : '') +
      lista.map(function (o) { return '<option' + (ED.p[clave] === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
  }
  function enlazarCampos(cont) {
    $$('[data-p]', cont).forEach(function (el) {
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () {
        ED.p[el.dataset.p] = el.value; var c = el.closest('.campo'); if (c) c.classList.remove('error'); tocar();
      });
    });
  }

  // ---------- paso 1: datos generales ----------
  function paso1() {
    var L = S.ini.listas, c = $('#cuerpoPaso');
    c.innerHTML = '<div class="tarjeta">' +
      campoTexto('obra', 'Obra', false, 'placeholder="Ej.: Bacheo asfáltico calle San Martín" autocomplete="off"') +
      '<div class="campo" data-campo="comitente"><span>Comitente <span class="opc" id="comOpc"></span></span><div id="selCom"></div></div>' +
      campoTexto('ubicacion', 'Ubicación', true, 'placeholder="Ej.: Yerba Buena, Tucumán"') +
      campoTexto('expediente', 'Expediente', true) +
      campoLista('rubro', 'Rubro', L.RUBRO, 'Elegí…') +
      '<div class="fila2">' + campoLista('tipo', 'Tipo', L.TIPO) + campoLista('marco', 'Marco de costeo', L.MARCO) + '</div>' +
      '</div>';
    enlazarCampos(c);
    var opc = function () { $('#comOpc').textContent = (ED.p.tipo === 'Presupuesto' || ED.p.tipo === 'Nota de cotización') ? '' : '(opcional)'; };
    opc();
    $('[data-p="tipo"]').addEventListener('change', opc);
    selectorComitente($('#selCom'));
  }

  function selectorComitente(caja) {
    if (ED.p.comitenteId) {
      caja.innerHTML = '<div class="elegido"><span>' + esc(ED.p.comitente) + '</span><button class="btn texto" id="cambiarCom">Cambiar</button></div>';
      $('#cambiarCom').onclick = function () { ED.p.comitenteId = ''; ED.p.comitente = ''; tocar(); selectorComitente(caja); setTimeout(function () { $('#buscaCom').focus(); }, 0); };
      return;
    }
    caja.innerHTML = '<div class="selector-com"><input id="buscaCom" placeholder="Escribí para buscar…" autocomplete="off"><div class="lista" hidden></div></div><div id="altaCom"></div>' +
      (ED.comitentePliego ? '<p class="ayuda-campo">El pliego dice: <b>' + esc(ED.comitentePliego) + '</b>. Buscalo en la lista o agregalo.</p>' : '');
    var inp = $('#buscaCom'), lista = $('.lista', caja);
    if (ED.comitentePliego) inp.value = ED.comitentePliego;
    function mostrar() {
      var q = normalizar(inp.value).trim();
      // Cada palabra escrita tiene que ser el comienzo de alguna palabra del nombre ("muni bella" encuentra "Municipalidad de Bella Vista").
      var pal = q.split(/\s+/).filter(function (w) { return w && ['de', 'la', 'del', 'el'].indexOf(w) < 0; });
      var coinc = S.ini.comitentes.filter(function (x) {
        var ws = normalizar(x.nombre).split(/[\s.,()-]+/);
        return pal.every(function (w) { return ws.some(function (n) { return n.indexOf(w) === 0; }); });
      }).slice(0, 30);
      var html = coinc.map(function (x) { return '<button data-id="' + esc(x.id) + '">' + esc(x.nombre) + '</button>'; }).join('');
      if (q.length >= 3 && !S.ini.comitentes.some(function (x) { return normalizar(x.nombre) === q; })) html += '<button class="nuevo" data-nuevo>+ Agregar «' + esc(inp.value.trim()) + '»</button>';
      if (!html) html = '<div style="padding:11px 12px;color:var(--texto-2)">Escribí el nombre para buscarlo o agregarlo.</div>';
      lista.innerHTML = html; lista.hidden = false;
    }
    inp.addEventListener('focus', mostrar);
    inp.addEventListener('input', mostrar);
    document.addEventListener('click', function cerrar(e) { if (!caja.contains(e.target)) { lista.hidden = true; } if (!document.body.contains(caja)) document.removeEventListener('click', cerrar); });
    lista.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.id) { elegir({ id: b.dataset.id, nombre: b.textContent }); return; }
      if (b.hasAttribute('data-nuevo')) alta(inp.value.trim(), false);
    });
    function elegir(x) { ED.p.comitenteId = x.id; ED.p.comitente = x.nombre; caja.closest('.campo').classList.remove('error'); tocar(); selectorComitente(caja); }
    function alta(nombre, forzar) {
      lista.hidden = true;
      api('altaComitente', { nombre: nombre, forzar: forzar }).then(function (r) {
        if (r.parecidos) {
          $('#altaCom').innerHTML = '<div class="aviso ambar" style="display:block"><b>¿Es alguno de estos?</b> Ya hay comitentes con un nombre parecido:' +
            '<div class="botones columna">' + r.parecidos.map(function (x) { return '<button class="btn chico" data-par="' + esc(x.id) + '">Sí, es ' + esc(x.nombre) + '</button>'; }).join('') +
            '<button class="btn chico" data-otro>No, «' + esc(nombre) + '» es otro distinto</button></div></div>';
          $$('[data-par]', caja).forEach(function (b) { b.onclick = function () { var x = S.ini.comitentes.find(function (c) { return c.id === b.dataset.par; }); elegir(x); }; });
          $('[data-otro]', caja).onclick = function () { alta(nombre, true); };
          return;
        }
        S.ini.comitentes = r.comitentes;
        toast('Comitente agregado: ' + r.comitente.nombre, 'ok');
        elegir(r.comitente);
      }).catch(function (e) {
        if (e && e.existente) { var x = S.ini.comitentes.find(function (c) { return c.id === e.existente; }); if (x) { toast(e.error); return elegir(x); } }
        fallo(e);
      });
    }
  }

  // ---------- paso 2: condiciones ----------
  function paso2() {
    var p = ED.p, c = $('#cuerpoPaso');
    var opciones = function (clave, lista, rot) {
      return '<div class="campo" data-campo="' + clave + '"><span>' + rot + '</span><div class="opciones">' +
        lista.map(function (o) { return '<button type="button" data-op="' + clave + '" data-v="' + esc(o[0]) + '" class="' + (p[clave] === o[0] ? 'sel' : '') + '">' + esc(o[1]) + '</button>'; }).join('') + '</div></div>';
    };
    c.innerHTML = '<div class="tarjeta">' +
      opciones('iva', [['IVA incluido', 'Con IVA incluido'], ['Sin IVA', 'Sin IVA']], 'Los precios van…') +
      opciones('moneda', [['ARS', 'Pesos'], ['USD', 'Dólares']], 'Moneda') +
      '<div id="filaTc"' + (p.moneda === 'USD' ? '' : ' hidden') + '><label class="campo" data-campo="tc"><span>Dólar ($ por US$)</span><input data-p="tc" inputmode="decimal" value="' + esc(p.tc) + '"></label></div>' +
      '<div class="fila2">' +
      '<label class="campo" data-campo="k"><span>Coeficiente k</span><input data-p="k" inputmode="decimal" value="' + esc(p.k) + '"><div class="ayuda-campo">Lo ven solo vos y los administradores.</div></label>' +
      '<label class="campo" data-campo="validez"><span>Validez (días)</span><input data-p="validezDias" inputmode="numeric" value="' + esc(p.validezDias) + '"></label>' +
      '</div>' +
      '<label class="campo"><span>Descuento <span class="opc">(%, opcional)</span></span><input data-p="descuentoPct" inputmode="decimal" value="' + esc(p.descuentoPct || '') + '" placeholder="0"></label>' +
      '<label class="campo"><span>Observaciones <span class="opc">(opcional, uso interno)</span></span><textarea data-p="observaciones">' + esc(p.observaciones) + '</textarea></label>' +
      '</div>';
    enlazarCampos(c);
    $$('[data-op]', c).forEach(function (b) {
      b.addEventListener('click', function () {
        p[b.dataset.op] = b.dataset.v; tocar();
        $$('[data-op="' + b.dataset.op + '"]', c).forEach(function (x) { x.classList.toggle('sel', x === b); });
        b.closest('.campo').classList.remove('error');
        if (b.dataset.op === 'moneda') $('#filaTc').hidden = p.moneda !== 'USD';
      });
    });
  }

  // ---------- paso 3: ítems ----------
  var cacheUltimos = {};
  function paso3() {
    var c = $('#cuerpoPaso');
    var html = '';
    if (!ED.items.length) html += aviso('info', 'Agregá los renglones del presupuesto. Las <b>secciones</b> agrupan ítems (1, 2…) y numeran los ítems de adentro (1.1, 1.2…).');
    html += '<div id="renglones"></div>' +
      '<div class="botones"><button class="btn primario" id="addItem">+ Ítem</button><button class="btn" id="addSec">+ Sección</button></div>' +
      '<div class="tarjeta" style="margin-top:12px"><div class="resumen-totales" id="totalesVivos"></div></div>';
    c.innerHTML = html;
    dibujarRenglones();
    $('#addItem').onclick = function () { ED.items.push({ fila: 'Ítem', titulo: '', itemTipoId: '', unidad: '', cantidad: null, precioUnitario: null, costoUnitario: null, sinCargo: false }); tocar(); dibujarRenglones(ED.items.length - 1); };
    $('#addSec').onclick = function () { ED.items.push({ fila: 'Sección', titulo: '' }); tocar(); dibujarRenglones(ED.items.length - 1); };
  }

  function numeracion() {
    var sec = 0, sub = 0, suelto = 0;
    return ED.items.map(function (f) {
      if (f.fila === 'Sección') { sec++; sub = 0; return String(sec); }
      if (sec) { sub++; return sec + '.' + sub; } suelto++; return String(suelto);
    });
  }

  function subtotalDe(f) { return f.sinCargo ? 0 : (numInput(f.cantidad) || 0) * (numInput(f.precioUnitario) || 0); }

  function dibujarTotalesVivos() {
    var caja = $('#totalesVivos'); if (!caja) return;
    var suma = ED.items.reduce(function (a, f) { return f.fila === 'Sección' ? a : a + subtotalDe(f); }, 0);
    var d = numInput(ED.p.descuentoPct) || 0, desc = suma * d / 100;
    caja.innerHTML = (d ? '<span>Subtotal</span><span class="importe">' + plata(suma, ED.p.moneda) + '</span><span>Descuento ' + fmt(d) + ' %</span><span class="importe">− ' + plata(desc, ED.p.moneda) + '</span>' : '') +
      '<span class="grande">' + (ED.p.iva === 'Sin IVA' ? 'Total sin IVA' : 'Total con IVA') + '</span><span class="grande importe">' + plata(suma - desc, ED.p.moneda) + '</span>';
  }

  function dibujarRenglones(enfocar) {
    var cont = $('#renglones'), ns = numeracion(), tipos = S.ini.itemsTipo;
    cont.innerHTML = ED.items.map(function (f, i) {
      var acciones = '<div class="acciones">' + (i > 0 ? '<button data-mover="-1" aria-label="Subir">' + ICONO.arriba + '</button>' : '') +
        (i < ED.items.length - 1 ? '<button data-mover="1" aria-label="Bajar">' + ICONO.abajo + '</button>' : '') +
        '<button data-quitar aria-label="Quitar">' + ICONO.tacho + '</button></div>';
      if (f.fila === 'Sección') {
        return '<div class="renglon sec" data-i="' + i + '" data-campo="r' + i + '"><div class="cab-renglon"><span class="n">' + ns[i] + '</span><b>Sección</b>' + acciones + '</div>' +
          '<label class="campo" style="margin:0"><input data-f="titulo" value="' + esc(f.titulo) + '" placeholder="Título de la sección (ej.: Trabajos preparatorios)"></label></div>';
      }
      var tipo = tipoItem(f.itemTipoId);
      var unidadFija = tipo && tipo.unidad;
      var unidadHtml = !tipo ? '<span class="unidad-fija" style="color:var(--texto-3)">—</span>' : unidadFija ? '<span class="unidad-fija">' + esc(tipo.unidad) + '</span>' :
        '<select data-f="unidad"><option value="">Elegí…</option>' + S.ini.listas.UNIDAD.map(function (u) { return '<option' + (f.unidad === u ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('') + '</select>';
      return '<div class="renglon" data-i="' + i + '" data-campo="r' + i + '"><div class="cab-renglon"><span class="n">' + ns[i] + '</span><b>Ítem</b>' + acciones + '</div>' +
        '<label class="campo"><span>Tipo de ítem</span><select data-f="itemTipoId"><option value="">Elegí…</option>' +
        tipos.map(function (t) { return '<option value="' + esc(t.id) + '"' + (f.itemTipoId === t.id ? ' selected' : '') + '>' + esc(t.nombre) + (t.unidad && !/\(por /.test(t.nombre) ? ' (' + esc(t.unidad) + ')' : '') + '</option>'; }).join('') + '</select></label>' +
        '<label class="campo"><span>Descripción</span><textarea data-f="titulo" rows="2" placeholder="Lo que va a leer el comitente">' + esc(f.titulo) + '</textarea></label>' +
        '<label class="check"><input type="checkbox" data-f="sinCargo"' + (f.sinCargo ? ' checked' : '') + '> Sin cargo</label>' +
        '<div class="detalle"' + (f.sinCargo ? ' hidden' : '') + '>' +
        '<div class="fila2"><label class="campo"><span>Cantidad</span><input data-f="cantidad" inputmode="decimal" value="' + esc(f.cantidad == null ? '' : f.cantidad) + '"></label>' +
        '<div class="campo"><span>Unidad</span>' + unidadHtml + '</div></div>' +
        (tipo && tipo.unidad === 't' ? '<button class="btn texto" data-ayudante>Calcular toneladas desde m² y espesor</button><div class="ayudante" hidden></div>' : '') +
        '<div class="ultimos"></div>' +
        '<div class="fila2"><label class="campo"><span>Costo directo <span class="opc">(opcional)</span></span><input data-f="costoUnitario" inputmode="decimal" value="' + esc(f.costoUnitario == null ? '' : f.costoUnitario) + '"></label>' +
        '<label class="campo"><span>Precio unitario</span><input data-f="precioUnitario" inputmode="decimal" value="' + esc(f.precioUnitario == null ? '' : f.precioUnitario) + '"></label></div>' +
        '<button class="btn texto" data-ck' + (f.costoUnitario ? '' : ' hidden') + '>Precio = costo × k (' + fmt(numInput(ED.p.k), 2) + ')</button>' +
        '</div><div class="subtotal-renglon">' + (f.sinCargo ? 'Sin cargo' : plata(subtotalDe(f), ED.p.moneda)) + '</div></div>';
    }).join('');
    $$('.renglon', cont).forEach(function (r) { enlazarRenglon(r); });
    dibujarTotalesVivos();
    if (enfocar != null) {
      var r = $('.renglon[data-i="' + enfocar + '"]', cont);
      if (r) { r.scrollIntoView({ behavior: 'smooth', block: 'center' }); var x = $('select,input', r); if (x) setTimeout(function () { x.focus(); }, 250); }
    }
  }

  function enlazarRenglon(r) {
    var i = Number(r.dataset.i), f = ED.items[i];
    $$('[data-f]', r).forEach(function (el) {
      var ev = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(ev, function () {
        var k = el.dataset.f;
        r.classList.remove('error');
        if (k === 'sinCargo') { f.sinCargo = el.checked; tocar(); return dibujarRenglones(); }
        if (k === 'itemTipoId') {
          f.itemTipoId = el.value; var t = tipoItem(el.value); f.unidad = t && t.unidad ? t.unidad : '';
          if (!String(f.titulo).trim() && t && t.id !== 'TI-99') f.titulo = t.descripcion || t.nombre;
          tocar(); return dibujarRenglones(i);
        }
        if (k === 'cantidad' || k === 'precioUnitario' || k === 'costoUnitario') f[k] = el.value === '' ? null : el.value;
        else f[k] = el.value;
        tocar();
        if (k === 'costoUnitario') $('[data-ck]', r).hidden = !el.value;
        $('.subtotal-renglon', r).textContent = f.sinCargo ? 'Sin cargo' : plata(subtotalDe(f), ED.p.moneda);
        dibujarTotalesVivos();
      });
    });
    var mover = $$('[data-mover]', r);
    mover.forEach(function (b) { b.onclick = function () { var j = i + Number(b.dataset.mover); var x = ED.items[i]; ED.items[i] = ED.items[j]; ED.items[j] = x; tocar(); dibujarRenglones(j); }; });
    $('[data-quitar]', r).onclick = function () {
      var vacio = f.fila === 'Sección' ? !f.titulo : !(f.titulo || f.cantidad || f.precioUnitario);
      if (vacio) { ED.items.splice(i, 1); tocar(); return dibujarRenglones(); }
      if (r.querySelector('.confirmar-inline')) return;
      var c = document.createElement('div');
      c.className = 'confirmar-inline';
      c.innerHTML = '¿Quitar este renglón?<div class="botones"><button class="btn chico">No</button><button class="btn chico peligro lleno">Sí, quitar</button></div>';
      r.appendChild(c);
      var bs = $$('button', c);
      bs[0].onclick = function () { c.remove(); };
      bs[1].onclick = function () { ED.items.splice(i, 1); tocar(); dibujarRenglones(); };
    };
    var ck = $('[data-ck]', r);
    if (ck) ck.onclick = function () {
      var costo = numInput(f.costoUnitario), k = numInput(ED.p.k);
      if (!(costo > 0 && k > 0)) return;
      f.precioUnitario = String(Math.round(costo * k * 100) / 100); tocar();
      $('[data-f="precioUnitario"]', r).value = f.precioUnitario;
      $('.subtotal-renglon', r).textContent = plata(subtotalDe(f), ED.p.moneda); dibujarTotalesVivos();
    };
    var ay = $('[data-ayudante]', r);
    if (ay) ay.onclick = function () {
      var caja = $('.ayudante', r); caja.hidden = !caja.hidden; if (caja.hidden) return;
      var dens = S.ini.parametros.DENSIDAD_MEZCLA || 2.4;
      caja.innerHTML = '<div class="fila3"><label class="campo"><span>m²</span><input data-a="m2" inputmode="decimal"></label><label class="campo"><span>Espesor cm</span><input data-a="cm" inputmode="decimal"></label>' +
        '<label class="campo"><span>t/m³</span><input data-a="d" inputmode="decimal" value="' + dens + '"></label></div><div class="nota" id="resAy">Completá m² y espesor.</div>' +
        '<button class="btn chico primario" data-usar disabled>Usar como cantidad</button>';
      var calc = function () {
        var m2 = numInput($('[data-a="m2"]', caja).value), cm = numInput($('[data-a="cm"]', caja).value), d = numInput($('[data-a="d"]', caja).value);
        var t = m2 > 0 && cm > 0 && d > 0 ? Math.round(m2 * cm / 100 * d * 100) / 100 : null;
        $('#resAy', caja).textContent = t ? fmt(m2) + ' m² × ' + fmt(cm) + ' cm × ' + fmt(d) + ' t/m³ = ' + fmt(t) + ' t' : 'Completá m² y espesor.';
        $('[data-usar]', caja).disabled = !t; return t;
      };
      $$('[data-a]', caja).forEach(function (x) { x.addEventListener('input', calc); });
      $('[data-usar]', caja).onclick = function () { var t = calc(); if (!t) return; f.cantidad = String(t); tocar(); dibujarRenglones(i); };
    };
    if (f.fila !== 'Sección' && f.itemTipoId && !f.sinCargo) mostrarUltimos(r, f);
  }

  function mostrarUltimos(r, f) {
    var caja = $('.ultimos', r); if (!caja) return;
    var pintar = function (lista) {
      if (!lista.length) { caja.innerHTML = '<div class="nota" style="margin-bottom:8px">Primera vez que se cotiza este tipo de ítem.</div>'; return; }
      var u = lista[0];
      caja.innerHTML = '<button class="ultimo" data-usar-ult>' + ICONO.historial + ' Última vez: ' + plata(u.precio, u.moneda) + '/' + esc(u.unidad) + ' · ' + esc(u.iva === 'Sin IVA' ? 'sin IVA' : 'c/IVA') +
        ' · ' + esc(u.obra) + ' (' + fecha(u.fecha).slice(3) + ')</button>' + (lista.length > 1 ? ' <button class="btn texto" data-mas-ult>Ver ' + lista.length + '</button>' : '') + '<div class="mas-ult"></div>';
      $('[data-usar-ult]', caja).onclick = function () {
        if (u.moneda !== ED.p.moneda || u.iva !== ED.p.iva) return toast('Ojo: ese precio era ' + (u.moneda !== ED.p.moneda ? 'en ' + u.moneda : '') + (u.iva !== ED.p.iva ? ' ' + u.iva.toLowerCase() : '') + '. Cargalo a mano convertido.', 'error');
        f.precioUnitario = String(u.precio); tocar(); $('[data-f="precioUnitario"]', r).value = f.precioUnitario;
        $('.subtotal-renglon', r).textContent = plata(subtotalDe(f), ED.p.moneda); dibujarTotalesVivos();
      };
      var mas = $('[data-mas-ult]', caja);
      if (mas) mas.onclick = function () {
        var m = $('.mas-ult', caja);
        m.innerHTML = m.innerHTML ? '' : '<div class="ayudante">' + lista.map(function (h) {
          return '<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;font-size:.88rem"><span>' + esc(h.obra) + ' · ' + fecha(h.fecha) + '</span><b class="importe">' + plata(h.precio, h.moneda) + ' ' + (h.iva === 'Sin IVA' ? 's/IVA' : 'c/IVA') + '</b></div>';
        }).join('') + '</div>';
      };
    };
    if (cacheUltimos[f.itemTipoId]) return pintar(cacheUltimos[f.itemTipoId]);
    api('ultimosPrecios', { tipoId: f.itemTipoId, excluirId: ED.id || '' }).then(function (l) { cacheUltimos[f.itemTipoId] = l; if (document.body.contains(caja)) pintar(l); }).catch(function () { });
  }

  // ---------- paso 4: revisión ----------
  function payloadGuardar() {
    var p = ED.p;
    return {
      presupuesto: { id: ED.id || undefined, modificado: ED.modificado || undefined, obra: p.obra, comitenteId: p.comitenteId, ubicacion: p.ubicacion, expediente: p.expediente,
        rubro: p.rubro, tipo: p.tipo, marco: p.marco, iva: p.iva, moneda: p.moneda, tc: p.moneda === 'USD' ? numInput(p.tc) : '', k: numInput(p.k),
        descuentoPct: numInput(p.descuentoPct) || 0, validezDias: numInput(p.validezDias), observaciones: p.observaciones },
      items: ED.items.map(function (f) {
        if (f.fila === 'Sección') return { fila: 'Sección', titulo: f.titulo };
        return { fila: 'Ítem', titulo: f.titulo, itemTipoId: f.itemTipoId, unidad: f.unidad, cantidad: numInput(f.cantidad), precioUnitario: numInput(f.precioUnitario),
          costoUnitario: numInput(f.costoUnitario), sinCargo: !!f.sinCargo };
      }),
      alcance: ED.alcance,
      pliegoId: ED.pliegoId || undefined
    };
  }

  function guardarEnServidor() {
    return api('guardar', payloadGuardar()).then(function (v) {
      var paso = ED.paso, alc = ED.alcance;
      ED = editorDesde(v); ED.paso = paso; ED.alcance = alc;
      borrarLocal(); S.lista = null; cacheUltimos = {};
      if (location.hash.indexOf('#/editar/') !== 0) history.replaceState(null, '', '#/editar/' + encodeURIComponent(ED.id));
      titulo(ED.id);
      return v;
    }).catch(function (e) {
      if (e && e.conflicto) {
        $('#cuerpoPaso').insertAdjacentHTML('afterbegin', aviso('error', esc(e.error) + ' <button class="btn chico" onclick="location.reload()">Recargar</button>'));
      }
      throw e;
    });
  }

  function paso4() {
    var c = $('#cuerpoPaso');
    c.innerHTML = '<div class="cargando"><div class="spinner"></div><p>Guardando y revisando…</p></div>';
    var hacer = ED.sucio || !ED.id ? guardarEnServidor() : api('ver', { id: ED.id });
    hacer.then(function (v) {
      return api('revisar', { id: v.presupuesto.id }).then(function (r) { dibujarPaso4(v, r); });
    }).catch(function (e) { c.innerHTML = aviso('error', esc((e && e.error) || 'No se pudo guardar.')) + '<button class="btn primario" id="reint">Probar de nuevo</button>'; $('#reint').onclick = paso4; });
  }

  function dibujarPaso4(v, r) {
    var c = $('#cuerpoPaso');
    var avisos = r.errores.map(function (x) { return aviso('error', esc(x)); }).join('') + r.avisos.map(function (x) { return aviso('ambar', esc(x)); }).join('');
    if (!r.errores.length && !r.avisos.length) avisos = aviso('ok', 'Todo en orden. Se puede emitir.');
    avisos += (r.info || []).map(function (x) { return aviso('info', esc(x)); }).join('');
    var alc = S.ini.listas.BLOQUES_ALCANCE.map(function (b) {
      var x = ED.alcance[b] || { activo: false, texto: '' };
      return '<div class="bloque-alcance"><label class="check"><input type="checkbox" data-alc="' + esc(b) + '"' + (x.activo ? ' checked' : '') + '> ' + esc(b) + '</label>' +
        '<textarea data-alct="' + esc(b) + '" rows="3" style="width:100%"' + (x.activo ? '' : ' hidden') + ' placeholder="Escribí el texto que va en el presupuesto">' + esc(x.texto) + '</textarea></div>';
    }).join('');
    c.innerHTML = aviso('ok', 'Guardado como borrador <b>' + esc(v.presupuesto.id) + '</b>.') +
      '<div class="tarjeta"><h3>' + esc(v.presupuesto.obra) + '</h3><p class="nota" style="margin-top:-4px">' + esc(v.presupuesto.comitente || 'Sin comitente') + '</p>' + tablaItems(v) + bloqueCostos(v) + '</div>' +
      '<div class="tarjeta"><h3>Revisión</h3>' + avisos + '</div>' +
      '<div class="tarjeta"><h3>Alcance y condiciones</h3><p class="nota" style="margin-top:-4px">Tildá los bloques que van en el presupuesto.</p>' + alc + '</div>' +
      '<div class="tarjeta"><div class="botones"><button class="btn" id="guardarAlc"' + (ED.sucio ? '' : ' disabled') + '>Guardar cambios</button>' +
      '<button class="btn teal" id="emitir"' + (r.puedeEmitir ? '' : ' disabled') + '>Emitir</button></div>' +
      (r.puedeEmitir ? '' : '<p class="nota">Para emitir hay que resolver lo que está en naranja.</p>') + '<div id="confirmar"></div>' +
      '<div class="botones"><button class="btn" id="vistaPdf4">Vista previa del PDF</button><button class="btn texto" id="verPres">Ver el presupuesto</button></div></div>';
    $$('[data-alc]', c).forEach(function (ch) {
      ch.addEventListener('change', function () {
        var b = ch.dataset.alc; ED.alcance[b] = ED.alcance[b] || { activo: false, texto: '' }; ED.alcance[b].activo = ch.checked;
        $('[data-alct="' + b + '"]', c).hidden = !ch.checked; tocar(); $('#guardarAlc').disabled = false;
      });
    });
    $$('[data-alct]', c).forEach(function (t) {
      t.addEventListener('input', function () { ED.alcance[t.dataset.alct].texto = t.value; tocar(); $('#guardarAlc').disabled = false; });
    });
    $('#guardarAlc').onclick = function () { var b = this; ocupado(b, true, 'Guardando…'); guardarEnServidor().then(function () { toast('Guardado.', 'ok'); paso4(); }).catch(function (e) { ocupado(b, false); fallo(e); }); };
    $('#verPres').onclick = function () { ir('#/ver/' + encodeURIComponent(ED.id)); };
    $('#vistaPdf4').onclick = function () {
      var b = this;
      if (ED.sucio) { ocupado(b, true, 'Guardando…'); return guardarEnServidor().then(function () { ocupado(b, false); abrirVistaPdf(ED.id, b); }).catch(function (e) { ocupado(b, false); fallo(e); }); }
      abrirVistaPdf(ED.id, b);
    };
    $('#emitir').onclick = function () {
      confirmarInline('¿Emitir <b>' + esc(ED.id) + '</b> por <b>' + plata(r.total, ED.p.moneda) + '</b> (' + esc(r.leyendaIva.replace(/^Total /, '')) + ')? Después ya no se edita: los cambios se hacen con una revisión.', 'Sí, emitir', function (bt) {
        ocupado(bt, true, 'Emitiendo…');
        var antes = ED.sucio ? guardarEnServidor() : Promise.resolve();
        antes.then(function () { return api('emitir', { id: ED.id, confirmado: true }); }).then(function (nv) {
          borrarLocal(); S.lista = null; var id = ED.id; ED = null;
          if (nv.avisoPdf) toast(nv.avisoPdf, 'error');
          else toast('Emitido ' + id + (nv.presupuesto.pdfUrl ? ': el PDF quedó guardado en Drive.' : '.'), 'ok');
          ir('#/ver/' + encodeURIComponent(nv.presupuesto.id));
        }).catch(function (e) { ocupado(bt, false); fallo(e); });
      }, true);
    };
  }

  // ======================= precios =======================
  // ======================= pliego + IA =======================
  ICONO.pdf = '<svg class="i" viewBox="0 0 24 24"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
  ICONO.hoja = '<svg class="i" viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M12 8v8M8 12h8"/></svg>';
  var MAX_PLIEGO = 32 * 1024 * 1024, TROZO_PLIEGO = 4 * 1024 * 1024;

  function chipPliego(e) {
    var c = { 'Listo': 'e-adjudicado', 'Leyendo': 'e-emitido', 'Subido': 'e-borrador', 'Error': 'e-rechazado' }[e] || 'e-borrador';
    return '<span class="estado ' + c + '">' + esc(e === 'Listo' ? 'Leído' : e) + '</span>';
  }
  function mb(b) { return (b / 1048576).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' MB'; }

  function pantallaSubirPliego() {
    titulo('Desde el pliego');
    $('#vista').innerHTML = '<section class="pagina"><div class="tarjeta"><h3>Elegí el PDF del pliego</h3>' +
      '<p class="nota">Puede ser el pliego entero o solo las partes que sirven para cotizar (planilla de cómputo, especificaciones técnicas, condiciones). Hasta 32 MB.</p>' +
      '<label class="elegir-archivo"><input type="file" id="archivoPliego" accept="application/pdf,.pdf">' + ICONO.pdf + '<span id="nombreArchivo">Tocá para elegir el archivo</span></label>' +
      '<div id="estadoArchivo"></div>' +
      '<div class="botones"><button class="btn primario" id="subirPliego" disabled>Subir y leer</button></div></div>' +
      '<p class="nota">Claude propone qué hay que cotizar; vos revisás y elegís qué pasa al presupuesto. <b>Nunca pone precios.</b></p></section>';
    var archivo = null;
    $('#archivoPliego').addEventListener('change', function (e) {
      archivo = e.target.files[0] || null;
      var est = $('#estadoArchivo'), btn = $('#subirPliego');
      btn.disabled = true; est.innerHTML = '';
      if (!archivo) { $('#nombreArchivo').textContent = 'Tocá para elegir el archivo'; return; }
      $('#nombreArchivo').innerHTML = '<b>' + esc(archivo.name) + '</b> · ' + mb(archivo.size);
      if (!/\.pdf$/i.test(archivo.name)) { est.innerHTML = aviso('error', 'Tiene que ser un PDF.'); return; }
      if (archivo.size > MAX_PLIEGO) { est.innerHTML = aviso('error', 'Pesa ' + mb(archivo.size) + ' y el tope es 32 MB. Subí solo las partes que sirven para cotizar (planilla de cómputo, especificaciones, condiciones).'); return; }
      btn.disabled = false;
    });
    $('#subirPliego').onclick = function () { if (archivo) subirPliego(archivo); };
  }

  function progresoPliego(texto, parte, total, nota) {
    var pct = total ? Math.round(parte / total * 100) : null;
    $('#vista').innerHTML = '<section class="pagina"><div class="tarjeta progreso-pliego"><div class="spinner"></div><h3>' + esc(texto) + '</h3>' +
      (pct != null ? '<div class="barra-progreso"><div style="width:' + pct + '%"></div></div>' : '') +
      (nota ? '<p class="nota">' + nota + '</p>' : '') + '</div></section>';
  }

  function leerTrozo(archivo, n) {
    return new Promise(function (ok, mal) {
      var fr = new FileReader();
      fr.onload = function () { ok(String(fr.result).replace(/^data:[^,]*,/, '')); };
      fr.onerror = function () { mal({ error: 'No se pudo leer el archivo del celular. Elegilo de nuevo.' }); };
      fr.readAsDataURL(archivo.slice(n * TROZO_PLIEGO, Math.min(archivo.size, (n + 1) * TROZO_PLIEGO)));
    });
  }

  /** Manda un trozo al ayudante de Google; reintenta 3 veces si se corta la señal. */
  function mandarTrozo(subida, cuerpo, intento) {
    return fetch(subida.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ __pliego: cuerpo }) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw { error: j.error, final: true }; return j; })
      .catch(function (e) {
        if (e && e.final) throw e;
        if ((intento || 0) >= 3) throw { error: 'Se cortó la subida. Revisá la señal y probá de nuevo.' };
        return new Promise(function (r) { setTimeout(r, 2000 * ((intento || 0) + 1)); }).then(function () { return mandarTrozo(subida, cuerpo, (intento || 0) + 1); });
      });
  }

  function subirPliego(archivo) {
    var total = Math.ceil(archivo.size / TROZO_PLIEGO), prep;
    progresoPliego('Preparando la subida…', 0, total);
    api('prepararPliego', { nombre: archivo.name, bytes: archivo.size }).then(function (r) {
      prep = r;
      var cadena = Promise.resolve(null);
      for (var n = 0; n < total; n++) (function (n) {
        cadena = cadena.then(function () {
          progresoPliego('Subiendo el pliego…', n, total, 'Parte ' + (n + 1) + ' de ' + total + '. No cierres esta pantalla.');
          return leerTrozo(archivo, n).then(function (b64) {
            return mandarTrozo(prep.subida, { id: prep.id, vence: prep.subida.vence, firma: prep.subida.firma, bytes: archivo.size, nombre: archivo.name, n: n, b64: b64 });
          });
        });
      })(n);
      return cadena;
    }).then(function (fin) {
      progresoPliego('Subiendo el pliego…', total, total, 'Confirmando…');
      return api('pliegoSubido', { id: prep.id, driveId: fin.driveId, fileId: fin.fileId, recibo: fin.recibo });
    }).then(function () {
      location.hash = '#/pliego/' + encodeURIComponent(prep.id) + '/leer';
    }).catch(function (e) { fallo(e); pantallaSubirPliego(); });
  }

  function pantallaPliego(id) {
    titulo('Pliego');
    var leer = /\/leer$/.test(location.hash);
    if (leer) history.replaceState(null, '', '#/pliego/' + encodeURIComponent(id));
    cargando('Abriendo el pliego…');
    api('pliego', { id: id }).then(function (pl) {
      if (pl.estado === 'Listo') return dibujarPliego(pl);
      if (pl.estado === 'Leyendo') return esperarLectura(id);
      if (pl.estado === 'Subido' && leer) return leerPliego(id);
      dibujarPliegoSinLeer(pl);
    }).catch(function (e) { fallo(e); ir('#/nuevo'); });
  }

  function dibujarPliegoSinLeer(pl) {
    $('#vista').innerHTML = '<section class="pagina"><div class="tarjeta"><h3>' + esc(pl.nombre) + '</h3>' +
      (pl.error ? aviso('error', esc(pl.error)) : aviso('info', 'El pliego está subido pero todavía no se leyó.')) +
      '<div class="botones"><button class="btn primario" id="leerOtraVez">' + (pl.error ? 'Probar de nuevo' : 'Leer con Claude') + '</button></div></div></section>';
    $('#leerOtraVez').onclick = function () { leerPliego(pl.id); };
  }

  var NOTA_LECTURA = 'Claude está leyendo el pliego. Suele tardar entre 1 y 4 minutos según el largo. Si cerrás esta pantalla sigue leyendo: lo encontrás después en <b>Nuevo</b>.';

  function leerPliego(id) {
    progresoPliego('Leyendo el pliego…', null, null, NOTA_LECTURA);
    api('leerPliego', { id: id }, true).then(function (pl) {
      if (pl.estado === 'Listo') return mostrarSiSigue(id, function () { dibujarPliego(pl); });
      esperarLectura(id);
    }).catch(function (e) {
      // Se cortó la conexión pero el servidor puede seguir leyendo: se pregunta cada 10 segundos.
      if (e && /conexión/.test(e.error || '')) return esperarLectura(id);
      mostrarSiSigue(id, function () { fallo(e); pantallaPliego(id); });
    });
  }

  /** Solo dibuja si la persona sigue en la pantalla de ese pliego. */
  function mostrarSiSigue(id, fn) { if (location.hash.indexOf('#/pliego/' + encodeURIComponent(id)) === 0) fn(); }

  function esperarLectura(id, vueltas) {
    vueltas = vueltas || 0;
    mostrarSiSigue(id, function () { progresoPliego('Leyendo el pliego…', null, null, NOTA_LECTURA); });
    setTimeout(function () {
      if (location.hash.indexOf('#/pliego/' + encodeURIComponent(id)) !== 0) return;
      api('pliego', { id: id }).then(function (pl) {
        if (pl.estado === 'Leyendo' && vueltas < 60) return esperarLectura(id, vueltas + 1);
        mostrarSiSigue(id, function () { pl.estado === 'Listo' ? dibujarPliego(pl) : dibujarPliegoSinLeer(pl); });
      }).catch(function () { esperarLectura(id, vueltas + 1); });
    }, 10000);
  }

  function pag(n) { return n ? ' <span class="pag">pág. ' + n + '</span>' : ''; }

  function dibujarPliego(pl) {
    var r = pl.resultado || { datosGenerales: {}, items: [], especificaciones: [], condiciones: [], paraRevisar: [] }, g = r.datosGenerales;
    titulo('Pliego leído');
    var datos = [['Obra', g.obra], ['Comitente', g.comitente], ['Ubicación', g.ubicacion], ['Expediente', g.expediente], ['Plazo de obra', g.plazoObra], ['Apertura', g.fechaApertura]]
      .filter(function (x) { return x[1]; });
    var seccion = null;
    var items = r.items.map(function (it, i) {
      var cab = '';
      if (it.seccion && it.seccion !== seccion) { seccion = it.seccion; cab = '<div class="pl-seccion">' + esc(it.seccion) + '</div>'; }
      var t = tipoItem(it.itemTipoId);
      return cab + '<label class="pl-item' + (it.paraRevisar ? ' revisar' : '') + '"><input type="checkbox" data-it="' + i + '"' + (it.enPlanilla !== false || !it.paraRevisar ? ' checked' : '') + '>' +
        '<span><b>' + (it.numero ? esc(it.numero) + ' · ' : '') + esc(it.descripcion) + '</b>' +
        '<small>' + (it.cantidad != null ? fmt(it.cantidad) + ' ' : 'Sin cantidad ') + esc(it.unidad || it.unidadPliego || '') + ' · ' + esc(t ? t.nombre : 'Otro ítem') + pag(it.pagina) + '</small>' +
        (it.paraRevisar && it.motivo ? '<small class="motivo">' + ICONO.alerta + esc(it.motivo) + '</small>' : '') +
        (it.enPlanilla === false ? '<small class="motivo">' + ICONO.info + 'No está en la planilla del pliego: lo propone Claude.</small>' : '') + '</span></label>';
    }).join('');
    var bloques = S.ini.listas.BLOQUES_ALCANCE;
    var cond = bloques.map(function (b) {
      var l = r.condiciones.map(function (c, i) { return [c, i]; }).filter(function (x) { return x[0].bloque === b; });
      if (!l.length) return '';
      return '<div class="pl-seccion">' + esc(b) + '</div>' + l.map(function (x) {
        return '<label class="pl-item' + (x[0].paraRevisar ? ' revisar' : '') + '"><input type="checkbox" data-co="' + x[1] + '"' + (x[0].paraRevisar ? '' : ' checked') + '><span>' + esc(x[0].texto) + pag(x[0].pagina) + '</span></label>';
      }).join('');
    }).join('');
    var requisitos = r.condiciones.filter(function (c) { return bloques.indexOf(c.bloque) < 0; });
    var revisar = r.paraRevisar.map(function (x) { return aviso('ambar', esc(x.texto) + pag(x.pagina)); }).join('');
    $('#vista').innerHTML = '<section class="pagina">' +
      '<div class="tarjeta"><h3>' + esc(pl.nombre) + '</h3>' + (pl.driveUrl ? '<a class="btn texto" href="' + esc(pl.driveUrl) + '" target="_blank" rel="noopener">' + ICONO.pdf + ' Abrir el PDF</a>' : '') +
      '<p class="nota">Claude propone; vos decidís. Los ítems de la planilla del pliego vienen tildados (en una licitación se cotizan todos). Lo que está en <span class="txt-ambar">naranja</span> conviene mirarlo en el pliego.</p></div>' +
      (revisar ? '<div class="tarjeta"><h3>Para revisar antes de cotizar</h3>' + revisar + '</div>' : '') +
      '<div class="tarjeta"><h3>Datos de la obra</h3>' + (datos.length ? '<dl class="meta">' + datos.map(function (m) { return '<dt>' + esc(m[0]) + '</dt><dd>' + esc(m[1]) + '</dd>'; }).join('') + '</dl>' : '<p class="nota">El pliego no trae datos generales claros.</p>') +
      (g.presupuestoOficial ? aviso('info', 'Presupuesto oficial: <b>' + plata(g.presupuestoOficial, g.monedaOficial) + '</b> (' + esc({ 'IVA incluido': 'con IVA', 'Sin IVA': 'sin IVA' }[g.oficialConIva] || 'el pliego no dice si es con IVA') + '). No se copia: sirve para comparar en la revisión.') : '') + '</div>' +
      '<div class="tarjeta"><h3>Ítems a cotizar <span class="contador-pl" id="cuentaItems"></span></h3>' + (items || '<p class="nota">No encontró ítems. Podés armar el presupuesto igual y cargarlos a mano.</p>') +
      (r.items.length ? '<div class="botones"><button class="btn chico" id="todosItems">Tildar todos</button><button class="btn chico" id="ningunItem">Destildar todos</button></div>' : '') + '</div>' +
      (cond ? '<div class="tarjeta"><h3>Alcance y condiciones</h3><p class="nota" style="margin-top:-4px">Lo tildado va a la hoja 2 del presupuesto; después lo podés corregir.</p>' + cond + '</div>' : '') +
      (requisitos.length ? '<div class="tarjeta"><h3>Para presentar la oferta</h3><p class="nota" style="margin-top:-4px">No va en el presupuesto: es lo que pide el pliego para cotizar.</p><ul class="pl-lista">' +
        requisitos.map(function (c) { return '<li>' + esc(c.texto) + pag(c.pagina) + '</li>'; }).join('') + '</ul></div>' : '') +
      (r.especificaciones.length ? '<details class="tarjeta"><summary><b>Especificaciones que pesan en el costo (' + r.especificaciones.length + ')</b></summary><ul class="pl-lista">' +
        r.especificaciones.map(function (e) { return '<li><b>' + esc(e.tema) + ':</b> ' + esc(e.texto) + pag(e.pagina) + '</li>'; }).join('') + '</ul></details>' : '') +
      '<div id="confirmar"></div><div class="pie-asistente"><button class="btn primario" id="armarPres">Armar el presupuesto</button></div></section>';
    var contar = function () {
      var n = $$('[data-it]:checked').length;
      $('#cuentaItems').textContent = '· ' + n + ' de ' + r.items.length;
      $('#armarPres').textContent = n ? 'Armar el presupuesto con ' + n + (n === 1 ? ' ítem' : ' ítems') : 'Armar el presupuesto sin ítems';
    };
    $$('[data-it]').forEach(function (c) { c.addEventListener('change', contar); });
    if ($('#todosItems')) { $('#todosItems').onclick = function () { $$('[data-it]').forEach(function (c) { c.checked = true; }); contar(); }; $('#ningunItem').onclick = function () { $$('[data-it]').forEach(function (c) { c.checked = false; }); contar(); }; }
    contar();
    $('#armarPres').onclick = function () {
      var elegidos = $$('[data-it]:checked').map(function (c) { return r.items[Number(c.dataset.it)]; });
      var conds = $$('[data-co]:checked').map(function (c) { return r.condiciones[Number(c.dataset.co)]; });
      armarDesdePliego(pl, elegidos, conds);
    };
  }

  /** Arma un borrador nuevo con lo elegido: datos de la obra, secciones e ítems (sin precio) y los bloques de alcance. */
  function armarDesdePliego(pl, items, conds) {
    var g = pl.resultado.datosGenerales;
    var previo = leerLocal();
    if (previo && previo.ed && previo.ed.sucio && (previo.ed.p.obra || previo.ed.items.length) && !armarDesdePliego.confirmado) {
      return confirmarInline('Tenés otro presupuesto a medio armar (<b>' + esc(previo.ed.p.obra || 'sin nombre') + '</b>) sin guardar en el sistema. Si seguís, se reemplaza.', 'Seguir igual', function () {
        armarDesdePliego.confirmado = true; armarDesdePliego(pl, items, conds); armarDesdePliego.confirmado = false;
      }, true);
    }
    ED = editorNuevo();
    ED.pliegoId = pl.id;
    ED.p.obra = g.obra || ''; ED.p.ubicacion = g.ubicacion || ''; ED.p.expediente = g.expediente || '';
    var q = normalizar(g.comitente);
    var com = q && S.ini.comitentes.find(function (c) { return normalizar(c.nombre) === q; });
    if (com) { ED.p.comitenteId = com.id; ED.p.comitente = com.nombre; } else if (g.comitente) ED.comitentePliego = g.comitente;
    var seccion = null;
    items.forEach(function (it) {
      if (it.seccion && it.seccion !== seccion) { seccion = it.seccion; ED.items.push({ fila: 'Sección', titulo: it.seccion }); }
      var t = tipoItem(it.itemTipoId);
      ED.items.push({ fila: 'Ítem', titulo: it.descripcion, itemTipoId: it.itemTipoId, unidad: t && t.unidad ? t.unidad : it.unidad, cantidad: it.cantidad != null ? String(it.cantidad) : '',
        precioUnitario: null, costoUnitario: null, sinCargo: false });
    });
    conds.forEach(function (c) {
      var b = ED.alcance[c.bloque] || (ED.alcance[c.bloque] = { activo: false, texto: '' });
      b.activo = true; b.texto = (b.texto ? b.texto + '\n' : '') + '• ' + c.texto;
    });
    ED.sucio = true; guardarLocal();
    toast('Listo: revisá los datos y poné los precios.', 'ok');
    location.hash = '#/nuevo/seguir';
  }

  function pantallaPrecios(sub) {
    titulo('Precios');
    $('#vista').innerHTML = '<section class="pagina"><div class="segmento"><button data-seg="referencias" class="' + (sub === 'referencias' ? 'sel' : '') + '">Referencias</button>' +
      '<button data-seg="historial" class="' + (sub === 'historial' ? 'sel' : '') + '">Precios cotizados</button></div><div id="cuerpoPrecios"></div></section>';
    $$('[data-seg]').forEach(function (b) { b.onclick = function () { ir('#/precios/' + b.dataset.seg); }; });
    if (sub === 'historial') return preciosCotizados();
    referencias();
  }

  function referencias() {
    var c = $('#cuerpoPrecios');
    c.innerHTML = '<div class="cargando"><div class="spinner"></div></div>';
    api('referencias').then(function (d) {
      S.refs = d.referencias;
      var dias = 60;
      var porCat = {};
      d.referencias.forEach(function (r) { (porCat[r.categoria] = porCat[r.categoria] || []).push(r); });
      var html = d.avisos.map(function (a) { return aviso('error', esc(a.mensaje)); }).join('');
      if (rol() === 'ADMIN') html += '<div class="botones" style="margin:0 0 10px"><button class="btn primario" id="refNueva">+ Insumo nuevo</button></div><div id="formRef"></div>';
      if (!d.referencias.length) html += '<div class="vacio">Todavía no hay precios de referencia cargados.</div>';
      Object.keys(porCat).forEach(function (cat) {
        html += '<div class="tarjeta"><h3>' + esc(cat) + '</h3>' + porCat[cat].map(function (r) {
          return '<button class="ref" data-ref="' + esc(r.id) + '"><span><span class="nombre">' + esc(r.nombre) + '</span><br><span class="sub">' + esc(r.fuente) + ' · desde ' + fecha(r.vigenteDesde) + '</span>' +
            (r.vieja ? '<br><span class="badge-vieja">' + r.dias + ' días: conviene actualizarlo</span>' : '') + '</span>' +
            '<span class="valor">' + plata(r.valor, r.moneda) + '<br><span class="sub">por ' + esc(r.unidad) + (r.conIva ? ' c/IVA' : '') + '</span></span></button><div class="det-ref" data-det="' + esc(r.id) + '"></div>';
        }).join('') + '</div>';
      });
      c.innerHTML = html;
      $$('[data-ref]', c).forEach(function (b) { b.onclick = function () { detalleRef(b.dataset.ref); }; });
      if ($('#refNueva')) $('#refNueva').onclick = function () { formRef(null); };
    }).catch(fallo);
  }

  function detalleRef(id) {
    var caja = $('[data-det="' + id + '"]');
    if (caja.innerHTML) { caja.innerHTML = ''; return; }
    caja.innerHTML = '<div class="ayudante">Cargando…</div>';
    api('historialReferencia', { id: id }).then(function (h) {
      var r = S.refs.find(function (x) { return x.id === id; });
      caja.innerHTML = '<div class="ayudante">' + (h.length > 1 ? grafico(h.map(function (x) { return { f: x.vigenteDesde, v: x.valor }; })) : '') +
        h.slice().reverse().map(function (x) { return '<div style="display:flex;justify-content:space-between;font-size:.88rem;padding:3px 0"><span>' + fecha(x.vigenteDesde) + ' · ' + esc(x.fuente) + '</span><b class="importe">' + plata(x.valor, x.moneda) + '</b></div>'; }).join('') +
        (rol() === 'ADMIN' ? '<button class="btn chico primario" style="margin-top:8px" data-nuevo-valor>Cargar valor nuevo</button><div class="form-ref"></div>' : '') + '</div>';
      var b = $('[data-nuevo-valor]', caja); if (b) b.onclick = function () { formRef(r, $('.form-ref', caja)); };
    }).catch(fallo);
  }

  function formRef(base, donde) {
    var caja = donde || $('#formRef'), L = S.ini.listas;
    var hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    caja.innerHTML = '<div class="tarjeta" style="margin-top:8px">' + (base ? '<h3>Valor nuevo: ' + esc(base.nombre) + '</h3>' :
      '<h3>Insumo nuevo</h3><label class="campo"><span>Categoría</span><select data-r="categoria"><option value="">Elegí…</option>' + L.CATEGORIA_REF.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Nombre</span><input data-r="nombre"></label><label class="campo"><span>Unidad</span><select data-r="unidad"><option value="">Elegí…</option>' + L.UNIDAD_REF.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></label>') +
      '<div class="fila2"><label class="campo"><span>Valor</span><input data-r="valor" inputmode="decimal"></label><label class="campo"><span>Moneda</span><select data-r="moneda"><option' + (base && base.moneda === 'USD' ? '' : ' selected') + '>ARS</option><option' + (base && base.moneda === 'USD' ? ' selected' : '') + '>USD</option></select></label></div>' +
      '<div class="fila2"><label class="campo"><span>Vigente desde</span><input type="date" data-r="vigenteDesde" max="' + hoy + '" value="' + hoy + '"></label><label class="campo"><span>Fuente</span><input data-r="fuente" placeholder="Proveedor, UOCRA…"></label></div>' +
      '<div class="botones"><button class="btn" data-cancelar>Cancelar</button><button class="btn primario" data-guardar>Guardar</button></div></div>';
    $('[data-cancelar]', caja).onclick = function () { caja.innerHTML = ''; };
    $('[data-guardar]', caja).onclick = function () {
      var bt = this, v = function (k) { var e = $('[data-r="' + k + '"]', caja); return e ? e.value : undefined; };
      var pl = { valor: numInput(v('valor')), moneda: v('moneda'), vigenteDesde: v('vigenteDesde'), fuente: v('fuente') };
      if (base) pl.id = base.id; else { pl.categoria = v('categoria'); pl.nombre = v('nombre'); pl.unidad = v('unidad'); }
      ocupado(bt, true, 'Guardando…');
      api('cargarReferencia', pl).then(function () { toast('Guardado.', 'ok'); referencias(); }).catch(function (e) { ocupado(bt, false); fallo(e); });
    };
  }

  function preciosCotizados() {
    var c = $('#cuerpoPrecios');
    c.innerHTML = '<label class="campo"><span>Tipo de ítem</span><select id="tipoHist"><option value="">Elegí…</option>' +
      S.ini.itemsTipo.filter(function (t) { return t.id !== 'TI-99'; }).map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.nombre) + (t.unidad ? ' (' + esc(t.unidad) + ')' : '') + '</option>'; }).join('') +
      '</select></label><div id="histTipo"><p class="nota">Precios a los que se cotizó cada tipo de ítem en presupuestos emitidos, llevados a pesos sin IVA para poder compararlos.</p></div>';
    $('#tipoHist').onchange = function () {
      var id = this.value, caja = $('#histTipo'); if (!id) return;
      caja.innerHTML = '<div class="cargando"><div class="spinner"></div></div>';
      api('historialPrecios', { tipoId: id }).then(function (h) {
        if (!h.length) { caja.innerHTML = '<div class="vacio">Todavía no hay presupuestos emitidos con este tipo de ítem.</div>'; return; }
        var orden = h.slice().sort(function (a, b) { return a.fecha.localeCompare(b.fecha); });
        caja.innerHTML = '<div class="tarjeta">' + (h.length > 1 ? grafico(orden.map(function (x) { return { f: x.fecha, v: x.comparable }; })) + '<p class="nota" style="margin:0 0 8px">Pesos sin IVA por ' + esc(h[0].unidad) + '.</p>' : '') +
          h.map(function (x) {
            return '<button class="ref" data-ver="' + esc(x.presupuestoId) + '"><span><span class="nombre">' + esc(x.obra) + '</span><br><span class="sub">' + esc(x.comitente) + ' · ' + fecha(x.fecha) + ' · ' + esc(x.estado) + '</span></span>' +
              '<span class="valor">' + plata(x.precio, x.moneda) + '<br><span class="sub">' + (x.iva === 'Sin IVA' ? 'sin IVA' : 'con IVA') + (x.moneda === 'USD' ? ' · $ ' + fmt(x.comparable, 0) + ' s/IVA' : '') + '</span></span></button>';
          }).join('') + '</div>';
        $$('[data-ver]', caja).forEach(function (b) { b.onclick = function () { ir('#/ver/' + encodeURIComponent(b.dataset.ver)); }; });
      }).catch(fallo);
    };
  }

  /** Gráfico de línea simple en SVG: puntos {f: 'AAAA-MM-DD', v: número}. */
  function grafico(puntos) {
    // Con un solo día no hay evolución que mostrar.
    if (puntos.every(function (p) { return p.f === puntos[0].f; })) return '';
    var W = 320, H = 140, m = { i: 46, d: 10, a: 10, b: 22 };
    var ts = puntos.map(function (p) { return new Date(p.f).getTime(); }), vs = puntos.map(function (p) { return p.v; });
    var t0 = Math.min.apply(null, ts), t1 = Math.max.apply(null, ts), v0 = Math.min.apply(null, vs) * 0.9, v1 = Math.max.apply(null, vs) * 1.05;
    if (t1 === t0) t1 = t0 + 1; if (v1 === v0) v1 = v0 + 1;
    var x = function (t) { return m.i + (t - t0) / (t1 - t0) * (W - m.i - m.d); }, y = function (v) { return H - m.b - (v - v0) / (v1 - v0) * (H - m.a - m.b); };
    var corto = function (v) { return v >= 1e6 ? fmt(v / 1e6, 1) + ' M' : v >= 1e3 ? fmt(v / 1e3, 0) + ' mil' : fmt(v, 0); };
    var linea = puntos.map(function (p, i) { return (i ? 'L' : 'M') + x(ts[i]).toFixed(1) + ' ' + y(p.v).toFixed(1); }).join(' ');
    return '<svg class="grafico" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Evolución del precio">' +
      [v0, (v0 + v1) / 2, v1].map(function (v) { return '<line x1="' + m.i + '" x2="' + (W - m.d) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e2dfd7"/><text x="' + (m.i - 4) + '" y="' + (y(v) + 4) + '" font-size="10" text-anchor="end" fill="#5b6274">' + corto(v) + '</text>'; }).join('') +
      '<text x="' + m.i + '" y="' + (H - 6) + '" font-size="10" fill="#5b6274">' + fecha(puntos[0].f).slice(3) + '</text><text x="' + (W - m.d) + '" y="' + (H - 6) + '" font-size="10" text-anchor="end" fill="#5b6274">' + fecha(puntos[puntos.length - 1].f).slice(3) + '</text>' +
      '<path d="' + linea + '" fill="none" stroke="#1e3a8a" stroke-width="2"/>' +
      puntos.map(function (p, i) { return '<circle cx="' + x(ts[i]) + '" cy="' + y(p.v) + '" r="3.5" fill="#1e3a8a"/>'; }).join('') + '</svg>';
  }

  // ======================= administración =======================
  function pantallaAdmin() {
    titulo('Usuarios y parámetros');
    cargando();
    Promise.all([api('usuarios'), api('parametros')]).then(function (d) { dibujarAdmin(d[0], d[1]); }).catch(fallo);
  }

  function dibujarAdmin(usuarios, params) {
    var L = S.ini.listas;
    $('#vista').innerHTML = '<section class="pagina"><div class="tarjeta"><h3>Usuarios</h3><p class="nota" style="margin-top:-4px">Entran desde la App INGECO; acá se define qué puede hacer cada uno.</p>' +
      usuarios.map(function (u) {
        return '<div class="ref" style="cursor:default"><span><span class="nombre">' + esc(u.nombre) + '</span><br><span class="sub">' + esc(u.mail) + '</span></span>' +
          '<span><select data-rol="' + esc(u.mail) + '" data-nombre="' + esc(u.nombre) + '">' + L.ROL.map(function (r) { return '<option' + (u.activo && u.rol === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') +
          '<option value="BAJA"' + (u.activo ? '' : ' selected') + '>Sin acceso</option></select></span></div>';
      }).join('') +
      '<h4 style="margin-top:14px">Agregar</h4><div class="fila2"><label class="campo"><span>Mail</span><input id="uMail" type="email" placeholder="nombre@grupoingeco.com.ar"></label><label class="campo"><span>Nombre</span><input id="uNombre"></label></div>' +
      '<label class="campo"><span>Rol</span><select id="uRol">' + L.ROL.map(function (r) { return '<option>' + r + '</option>'; }).join('') + '</select></label><button class="btn primario" id="uAlta">Agregar usuario</button>' +
      '<p class="nota"><b>INGENIERO</b> arma y ve sus costos. <b>ADMIN</b> además ve todos los costos, carga precios y maneja usuarios. <b>CONSULTA</b> solo ve presupuestos emitidos, sin costos ni k.</p></div>' +
      '<div class="tarjeta"><h3>Parámetros</h3>' + params.map(function (p) {
        return '<label class="campo"><span>' + esc(p.descripcion || p.clave) + '</span><div style="display:flex;gap:6px"><input data-par="' + esc(p.clave) + '" value="' + esc(p.valor) + '"' + (p.clave === 'CARPETA_PDF' ? '' : ' inputmode="decimal"') + '><button class="btn chico" data-gpar="' + esc(p.clave) + '" disabled>Guardar</button></div></label>';
      }).join('') + '</div></section>';
    $$('[data-rol]').forEach(function (s) {
      s.onchange = function () {
        api('guardarUsuario', { mail: s.dataset.rol, nombre: s.dataset.nombre, rol: s.value === 'BAJA' ? 'CONSULTA' : s.value, activo: s.value !== 'BAJA' })
          .then(function (u) { toast('Guardado.', 'ok'); dibujarAdmin(u, params); }).catch(function (e) { fallo(e); pantallaAdmin(); });
      };
    });
    $('#uAlta').onclick = function () {
      var b = this; ocupado(b, true);
      api('guardarUsuario', { mail: $('#uMail').value, nombre: $('#uNombre').value, rol: $('#uRol').value }).then(function (u) { toast('Usuario agregado.', 'ok'); dibujarAdmin(u, params); }).catch(function (e) { ocupado(b, false); fallo(e); });
    };
    $$('[data-par]').forEach(function (i) { i.oninput = function () { $('[data-gpar="' + i.dataset.par + '"]').disabled = false; }; });
    $$('[data-gpar]').forEach(function (b) {
      b.onclick = function () {
        var clave = b.dataset.gpar, val = $('[data-par="' + clave + '"]').value;
        api('guardarParametro', { clave: clave, valor: clave === 'CARPETA_PDF' ? val : numInput(val) }).then(function (p) {
          params = p; b.disabled = true; toast('Guardado.', 'ok');
          return api('inicio').then(function (d) { S.ini = d; });
        }).catch(fallo);
      };
    });
  }

  // ======================= listo =======================
  if (window.INGECO_SESION || LOCAL) arrancar();
  else document.addEventListener('ingeco:usuario', arrancar, { once: true });
  setTimeout(function () { if (!S.ini && !LOCAL && !window.INGECO_SESION) arrancar(); }, 2500);
})();
