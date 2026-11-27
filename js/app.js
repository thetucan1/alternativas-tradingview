(function () {
  'use strict';

  var DATA_URL = 'data/alternativas.json';
  var UNKNOWN = 'Por verificar';

  var state = { items: [], q: '', tipo: '', mercado: '', broker: '', paper: false, conecta: false, tags: new Set() };

  var el = {
    grid: document.getElementById('grid'),
    chips: document.getElementById('chips'),
    q: document.getElementById('q'),
    tipo: document.getElementById('f-tipo'),
    mercado: document.getElementById('f-mercado'),
    broker: document.getElementById('f-broker'),
    paper: document.getElementById('f-paper'),
    conecta: document.getElementById('f-conecta'),
    count: document.getElementById('count'),
    empty: document.getElementById('empty'),
    error: document.getElementById('error'),
    tbody: document.querySelector('#tabla tbody'),
    repo: document.getElementById('repo-link')
  };

  // ---------- helpers ----------
  function h(tag, props, children) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (k) {
        if (k === 'class') node.className = props[k];
        else if (k === 'text') node.textContent = props[k];
        else node.setAttribute(k, props[k]);
      });
    }
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  function safeUrl(u) {
    try {
      var parsed = new URL(u);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '#';
    } catch (e) { return '#'; }
  }

  function isUnknown(v) {
    return !v || String(v).toLowerCase().indexOf('por verificar') === 0;
  }

  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  var TAG_LABELS = {
    'multi-grafico': 'multi-gráfico',
    'analisis-clasico': 'análisis clásico',
    'educacion': 'educación',
    'libreria': 'librería',
    'ia': 'IA',
    'español': 'español'
  };

  function prettyTag(t) { return TAG_LABELS[t] || t.replace(/-/g, ' '); }

  function haystack(it) {
    return norm([it.nombre, it.resumen, it.tipo, it.precio, (it.mercados || []).join(' '), (it.tags || []).join(' '), (it.conexiones || []).join(' '), it.paperTrading].join(' '));
  }

  // Paper trading "real": Sí o Sí (solo de pago). "Limitado" y "Por verificar" no cuentan.
  function hasPaper(it) { return String(it.paperTrading || '').indexOf('Sí') === 0; }

  function hasConn(it) { return Array.isArray(it.conexiones) && it.conexiones.length > 0; }

  function connText(it) {
    if (!Array.isArray(it.conexiones)) return UNKNOWN;
    if (!it.conexiones.length) return 'Ninguna (solo análisis)';
    return it.conexiones.join(', ');
  }

  function connShort(it) {
    if (!Array.isArray(it.conexiones)) return UNKNOWN;
    if (!it.conexiones.length) return 'Ninguna';
    var max = 4;
    if (it.conexiones.length <= max) return it.conexiones.join(', ');
    return it.conexiones.slice(0, max).join(', ') + ' +' + (it.conexiones.length - max) + ' más';
  }

  function uniqueSorted(list) {
    return Array.from(new Set(list)).sort(function (a, b) { return a.localeCompare(b, 'es'); });
  }

  // ---------- filtering ----------
  function filtered() {
    var q = norm(state.q.trim());
    return state.items.filter(function (it) {
      if (state.tipo && it.tipo !== state.tipo) return false;
      if (state.mercado && (it.mercados || []).indexOf(state.mercado) === -1) return false;
      if (state.broker && (it.conexiones || []).indexOf(state.broker) === -1) return false;
      if (state.paper && !hasPaper(it)) return false;
      if (state.conecta && !hasConn(it)) return false;
      var tags = it.tags || [];
      var ok = true;
      state.tags.forEach(function (t) { if (tags.indexOf(t) === -1) ok = false; });
      if (!ok) return false;
      if (q && haystack(it).indexOf(q) === -1) return false;
      return true;
    });
  }

  // ---------- rendering ----------
  function factItem(label, value) {
    var unk = isUnknown(value);
    return h('li', { class: unk ? 'unk' : '', text: label + ': ' + (value || UNKNOWN) });
  }

  function list(cls, items) {
    return h('ul', { class: cls }, (items || []).map(function (t) { return h('li', { text: t }); }));
  }

  function card(it) {
    var kids = [];

    if (it.img) {
      kids.push(h('img', { class: 'shot', src: it.img, alt: 'Captura de ' + it.nombre, loading: 'lazy' }));
    }

    kids.push(h('div', { class: 'card-head' }, [
      h('h3', { text: it.nombre }),
      h('span', { class: 'badge', text: it.tipo })
    ]));
    kids.push(h('p', { class: 'price', text: it.precio }));
    kids.push(h('p', { class: 'summary', text: it.resumen }));

    kids.push(h('ul', { class: 'facts' }, [
      factItem('Registro', it.registro),
      factItem('Alertas', it.alertas),
      factItem('Paper trading', it.paperTrading),
      h('li', { text: (it.mercados || []).join(' · ') })
    ]));

    kids.push(h('div', null, [
      h('p', { class: 'label', text: 'Operar desde el gráfico' }),
      h('ul', { class: 'ops' }, [
        h('li', null, [
          h('strong', { text: 'Paper trading: ' }),
          document.createTextNode((it.paperTrading || UNKNOWN) + (it.paperDetalle ? ' — ' + it.paperDetalle : ''))
        ]),
        h('li', null, [
          h('strong', { text: 'Conecta con: ' }),
          document.createTextNode(connText(it) + (it.conexionesNota ? '. ' + it.conexionesNota : ''))
        ])
      ])
    ]));

    if (it.ventajas && it.ventajas.length) {
      kids.push(h('div', null, [h('p', { class: 'label', text: 'Ventajas' }), list('pros', it.ventajas)]));
    }
    if (it.limitaciones && it.limitaciones.length) {
      kids.push(h('div', null, [h('p', { class: 'label', text: 'Limitaciones' }), list('cons', it.limitaciones)]));
    }

    if (!it.verificado) {
      kids.push(h('p', { class: 'pending', text: 'Ficha pendiente de verificar. ¿La conoces? Ayúdanos a completarla.' }));
    }

    kids.push(h('div', { class: 'card-foot' }, [
      h('a', { class: 'visit', href: safeUrl(it.url), target: '_blank', rel: 'noopener noreferrer', text: 'Visitar sitio' }),
      h('span', { class: 'checked', text: it.verificado ? 'Verificado: ' + it.verificado : '' })
    ]));

    return h('article', { class: 'card', id: it.id }, kids);
  }

  function row(it) {
    function td(v) { return h('td', { class: isUnknown(v) ? 'unk' : '', text: v || UNKNOWN }); }
    return h('tr', null, [
      h('td', null, [h('a', { href: '#' + it.id, text: it.nombre })]),
      td(it.tipo),
      td(it.precio),
      td(it.registro),
      td(it.alertas),
      td(it.paperTrading),
      td(connShort(it)),
      td((it.mercados || []).join(', '))
    ]);
  }

  function render() {
    var list = filtered();
    el.grid.replaceChildren.apply(el.grid, list.map(card));
    el.tbody.replaceChildren.apply(el.tbody, list.map(row));
    el.empty.hidden = list.length !== 0;
    el.count.textContent = list.length + (list.length === 1 ? ' alternativa' : ' alternativas') +
      ' de ' + state.items.length;
    Array.prototype.forEach.call(el.chips.children, function (b) {
      b.setAttribute('aria-pressed', state.tags.has(b.dataset.tag) ? 'true' : 'false');
    });
  }

  function buildControls() {
    uniqueSorted(state.items.map(function (i) { return i.tipo; })).forEach(function (t) {
      el.tipo.appendChild(h('option', { value: t, text: t }));
    });
    var mercados = [];
    state.items.forEach(function (i) { mercados = mercados.concat(i.mercados || []); });
    uniqueSorted(mercados.filter(function (m) { return !isUnknown(m); })).forEach(function (m) {
      el.mercado.appendChild(h('option', { value: m, text: m }));
    });

    var brokers = [];
    state.items.forEach(function (i) { brokers = brokers.concat(i.conexiones || []); });
    uniqueSorted(brokers).forEach(function (b) {
      el.broker.appendChild(h('option', { value: b, text: b }));
    });

    var counts = {};
    state.items.forEach(function (i) { (i.tags || []).forEach(function (t) { counts[t] = (counts[t] || 0) + 1; }); });
    Object.keys(counts)
      .sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b, 'es'); })
      .forEach(function (t) {
        var b = h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', text: prettyTag(t) + ' (' + counts[t] + ')' });
        b.dataset.tag = t;
        b.addEventListener('click', function () {
          if (state.tags.has(t)) state.tags.delete(t); else state.tags.add(t);
          render();
        });
        el.chips.appendChild(b);
      });
  }

  function bind() {
    el.q.addEventListener('input', function () { state.q = el.q.value; render(); });
    el.tipo.addEventListener('change', function () { state.tipo = el.tipo.value; render(); });
    el.mercado.addEventListener('change', function () { state.mercado = el.mercado.value; render(); });
    el.broker.addEventListener('change', function () { state.broker = el.broker.value; render(); });
    el.paper.addEventListener('change', function () { state.paper = el.paper.checked; render(); });
    el.conecta.addEventListener('change', function () { state.conecta = el.conecta.checked; render(); });
  }

  // El enlace "GitHub" apunta al repo cuando está publicado en github.io
  function setRepoLink() {
    var m = location.hostname.match(/^([^.]+)\.github\.io$/);
    var repo = location.pathname.split('/').filter(Boolean)[0];
    if (m && repo) el.repo.href = 'https://github.com/' + m[1] + '/' + repo;
  }

  function showError(msg) {
    el.error.textContent = msg;
    el.error.hidden = false;
    el.count.textContent = '';
  }

  function init() {
    setRepoLink();
    fetch(DATA_URL, { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (!Array.isArray(data)) throw new Error('Formato inválido');
        state.items = data;
        buildControls();
        bind();
        render();
        if (location.hash) {
          var target = document.getElementById(location.hash.slice(1));
          if (target) target.scrollIntoView();
        }
      })
      .catch(function (err) {
        showError('No se pudo cargar data/alternativas.json (' + err.message + '). ' +
          'Si abriste el archivo con doble clic, sírvelo con un servidor local: python3 -m http.server');
      });
  }

  init();
})();
