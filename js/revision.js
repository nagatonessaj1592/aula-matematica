/* Revisión de una sesión enviada: nota por capacidad y, pregunta por pregunta,
   lo que respondió el alumno y la respuesta correcta. La usan el alumno y el docente. */
'use strict';
const Revision = (() => {
  const el = (tag, attrs = {}, ...hijos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
    hijos.flat().forEach(h => { if (h != null && h !== false) e.append(h instanceof Node ? h : document.createTextNode(h)); });
    return e;
  };

  function recta({ a, cerrado, dir }) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 220 50'); s.setAttribute('width', '180'); s.setAttribute('role', 'img');
    s.setAttribute('aria-label', `Recta con ${cerrado ? 'punto lleno' : 'punto vacío'} en ${a} hacia la ${dir === 'izq' ? 'izquierda' : 'derecha'}`);
    const mk = (n, at) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); s.append(e); return e; };
    mk('line', { x1: 10, y1: 30, x2: 210, y2: 30, stroke: '#1F2A37', 'stroke-width': 2 });
    mk('line', { x1: 110, y1: 30, x2: dir === 'izq' ? 12 : 208, y2: 30, stroke: '#B4532A', 'stroke-width': 5 });
    mk('circle', { cx: 110, cy: 30, r: 7, fill: cerrado ? '#B4532A' : '#fff', stroke: '#B4532A', 'stroke-width': 3 });
    const t = mk('text', { x: 110, y: 14, 'text-anchor': 'middle', 'font-size': 13, fill: '#1F2A37' }); t.textContent = String(Number(a));
    return s;
  }

  /* Cómo mostrar una respuesta o una clave según el tipo de pregunta */
  function valor(q, v) {
    if (v === undefined || v === null || String(v).trim() === '') return el('i', {}, 'Sin responder');
    if (q.tipo === 'opcion') {
      const o = (q.opciones || [])[parseInt(v, 10)];
      if (o === undefined) return el('i', {}, 'Sin responder');
      return typeof o === 'string' ? el('span', {}, o) : recta(o.recta);
    }
    return el('span', {}, String(v));
  }

  function pregunta(q, n, r, resp) {
    const graduada = r.detalle && q.id in r.detalle, ok = graduada && r.detalle[q.id];
    const caja = el('div', { class: 'rev ' + (!graduada ? 'neutro' : ok ? 'si' : 'no'), 'data-q': q.id },
      el('p', { class: 'enun' }, (graduada ? (ok ? '✓ ' : '✗ ') : '') + `${n}. ${q.enunciado}`),
      q.plano ? Plano.crear(q.plano) : null,
      q.grafico ? Grafico.crear(q.grafico.tipo, q.grafico) : null,
      el('div', { class: 'lin' }, el('b', {}, 'Tu respuesta: '), valor(q, resp[q.id])));
    if (graduada && r.claves && q.id in r.claves) caja.append(el('div', { class: 'lin cl' }, el('b', {}, 'Respuesta correcta: '), valor(q, r.claves[q.id])));
    return caja;
  }

  /* opts: { contenido, resultados, respuestas, capacidades: [nombres] } */
  function render({ contenido, resultados: r, respuestas, capacidades }) {
    const raiz = el('div', { class: 'revision' });
    const resp = respuestas || {}, caps = capacidades || [];
    const pc = r.por_capacidad || {};
    if (Object.keys(pc).length) {
      const g = el('div', { class: 'capgrid' });
      Object.keys(pc).sort((a, b) => a - b).forEach(k => {
        const c = pc[k];
        g.append(el('div', { class: 'capcard', 'data-cap': k },
          el('span', { class: 'n' }, 'Capacidad ' + k), el('b', { class: 'cn' }, caps[k - 1] || ''),
          el('div', { class: 'capnota' }, el('span', { class: 'v' }, String(c.nota)), ' / 20 ', el('span', { class: 'tag ' + (c.nivel === 'C' ? 'r' : c.nivel === 'B' ? 'y' : 'g') }, c.nivel)),
          el('small', {}, `${c.ok} de ${c.total} correctas`)));
      });
      raiz.append(el('h3', { class: 'bloque-t' }, 'Resultado por capacidad'), g);
    }
    (contenido.etapas || []).forEach(e => {
      const qs = e.preguntas || []; if (!qs.length) return;
      const pe = r.por_etapa && r.por_etapa[e.id];
      raiz.append(el('h3', { class: 'bloque-t' }, e.titulo + (pe ? ` · ${pe.ok} de ${pe.total} correctas` : '')));
      let n = 0, capActual = null;
      qs.forEach(q => {
        n++;
        if (e.es_practica && q.capacidad != null && q.capacidad !== capActual) {
          capActual = q.capacidad; const c = pc[capActual];
          raiz.append(el('h4', { class: 'caph' }, `Capacidad ${capActual}: ${caps[capActual - 1] || ''}` + (c ? ` — ${c.nota}/20` : '')));
        }
        raiz.append(pregunta(q, n, r, resp));
      });
    });
    return raiz;
  }
  return { render };
})();
