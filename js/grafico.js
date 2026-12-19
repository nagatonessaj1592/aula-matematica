/* Gráficos animados sin librerías (SVG). Grafico.crear(tipo, spec) devuelve un <figure>.

   tipo "barras": { titulo, descripcion, eje:"Puntos", ymax, unidad:"puntos",
                    datos:[{n:"Partido 1", v:18}, …],
                    marcas:[{n:"Media", v:21, c:"azul", lado:"arriba"|"abajo"}],   // botones para mostrar líneas
                    ordenable:true }                                              // botón "Ordenar de menor a mayor"
   tipo "porcentaje": { titulo, descripcion, modo:"explorar"|"descuento"|"aumento"|"parte",
                        base:100, pct:10, max:50, unidad:"S/", objeto:"precio",    // explorar/descuento/aumento
                        total:40, parte:10 }                                       // parte (cuadrícula)
   Las animaciones se reproducen una vez al verse y respetan "reducir movimiento". */
'use strict';
const Grafico = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const COL = { valle: '#2E6B4F', tierra: '#B4532A', azul: '#2D5D8A', maiz: '#B9820A', gris: '#8A8478' };
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const coma = n => { const r = Math.round(n * 100) / 100; return String(r).replace('.', ','); };
  const s = (tag, attrs = {}, ...hijos) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v);
    hijos.flat().forEach(h => { if (h != null) e.append(h instanceof Node ? h : document.createTextNode(h)); });
    return e;
  };
  const h = (tag, attrs = {}, ...hijos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v); }
    hijos.flat().forEach(x => { if (x != null && x !== false) e.append(x instanceof Node ? x : document.createTextNode(x)); });
    return e;
  };
  const ease = t => 1 - Math.pow(1 - t, 3);
  const reducir = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function alVerse(nodo, fn) {
    if (!('IntersectionObserver' in window)) { fn(); return; }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { threshold: 0.5 });
    io.observe(nodo);
  }
  function animar(ms, paso, fin) {
    if (reducir()) { paso(1); if (fin) fin(); return; }
    const t0 = performance.now();
    const f = t => { const p = Math.min(1, (t - t0) / ms); paso(p); if (p < 1) requestAnimationFrame(f); else if (fin) fin(); };
    requestAnimationFrame(f);
  }
  function techoBonito(max) {
    const pasos = [1, 2, 5, 10];
    const mag = Math.pow(10, Math.floor(Math.log10(Math.max(1, max))));
    for (const k of pasos) { const paso = k * mag / 2; if (paso * 5 >= max) return { paso, top: paso * 5 }; }
    return { paso: 2 * mag, top: 10 * mag };
  }

  /* ---------------- barras ---------------- */
  function barras(spec) {
    const datos = (Array.isArray(spec.datos) ? spec.datos : []).slice(0, 14).map((d, i) => ({ n: String(d.n ?? i + 1), v: Math.max(0, num(d.v, 0)), i }));
    const unidad = spec.unidad ? ' ' + spec.unidad : '';
    const max = Math.max(1, ...datos.map(d => d.v), ...(spec.marcas || []).map(m => num(m.v, 0)));
    let top, paso;
    if (spec.ymax) { top = num(spec.ymax, max); paso = top / 5; } else ({ paso, top } = techoBonito(max));
    const W = 560, H = 270, ml = 46, mr = 14, mt = 18, mb = 44, pw = W - ml - mr, ph = H - mt - mb;
    const banda = pw / Math.max(1, datos.length), ancho = Math.min(64, banda * 0.62);
    const yv = v => mt + ph - (v / top) * ph;
    const svg = s('svg', { class: 'graf-svg', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': spec.descripcion || spec.titulo || 'Gráfico de barras' });
    for (let v = 0; v <= top + 1e-9; v += paso) {
      svg.append(s('line', { x1: ml, x2: W - mr, y1: yv(v), y2: yv(v), stroke: v === 0 ? '#5b5446' : '#E6DCC8', 'stroke-width': v === 0 ? 2 : 1 }));
      svg.append(s('text', { x: ml - 7, y: yv(v) + 4, 'text-anchor': 'end', 'font-size': 12, fill: '#5b5446' }, coma(v)));
    }
    if (spec.eje) { const t = s('text', { x: 12, y: mt + ph / 2, 'text-anchor': 'middle', 'font-size': 12, fill: '#5b5446', transform: `rotate(-90 12 ${mt + ph / 2})` }, spec.eje); svg.append(t); }
    const readout = h('span', { class: 'graf-vivo', 'aria-live': 'polite' }, 'Toca una barra para ver su valor.');
    const grupos = datos.map(d => {
      const g = s('g', { class: 'graf-barra', tabindex: 0, role: 'img', 'aria-label': `${d.n}: ${coma(d.v)}${unidad}` });
      const rect = s('rect', { x: (banda - ancho) / 2, width: ancho, y: yv(0), height: 0, rx: 4, fill: COL.valle });
      const val = s('text', { x: banda / 2, y: yv(0) - 5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#1F2A37', opacity: 0 }, coma(d.v));
      const cat = s('text', { x: banda / 2, y: H - mb + 17, 'text-anchor': 'middle', 'font-size': banda < 56 ? 10.5 : 12, fill: '#5b5446' }, d.n);
      g.append(rect, val, cat);
      const decir = () => { readout.textContent = `${d.n}: ${coma(d.v)}${unidad}`; };
      g.addEventListener('click', decir); g.addEventListener('focus', decir);
      svg.append(g);
      return { g, rect, val, d };
    });
    let orden = datos.map(d => d.i);
    const posicion = () => grupos.forEach(o => { o.g.style.transform = `translate(${ml + orden.indexOf(o.d.i) * banda}px, 0)`; });
    grupos.forEach(o => { o.g.style.transition = 'none'; });
    posicion();
    requestAnimationFrame(() => grupos.forEach(o => { o.g.style.transition = reducir() ? 'none' : 'transform .7s ease'; }));
    const dibujar = p => grupos.forEach((o, k) => {
      const q = ease(Math.max(0, Math.min(1, p * 1.6 - k * 0.12)));
      const alto = (o.d.v / top) * ph * q;
      o.rect.setAttribute('y', yv(0) - alto); o.rect.setAttribute('height', alto);
      o.val.setAttribute('y', yv(0) - alto - 5); o.val.setAttribute('opacity', q > 0.95 ? 1 : 0);
    });
    // marcas (media, mediana…)
    const chips = [], lineas = [];
    (spec.marcas || []).slice(0, 4).forEach((m, k) => {
      const col = COL[m.c] || [COL.azul, COL.tierra, COL.maiz, COL.gris][k];
      const arriba = m.lado !== 'abajo', y = yv(num(m.v, 0));
      const g = s('g', { opacity: 0, style: 'transition:opacity .5s' });
      g.append(s('line', { x1: ml, x2: W - mr, y1: y, y2: y, stroke: col, 'stroke-width': 2.5, 'stroke-dasharray': k % 2 ? '2 5' : '8 5' }));
      const et = `${m.n} = ${coma(num(m.v, 0))}`;
      g.append(s('rect', { x: W - mr - et.length * 7 - 12, y: arriba ? y - 22 : y + 4, width: et.length * 7 + 10, height: 18, rx: 4, fill: '#fff', opacity: 0.92 }));
      g.append(s('text', { x: W - mr - 7, y: arriba ? y - 8 : y + 17, 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700, fill: col }, et));
      svg.append(g); lineas.push(g);
      const b = h('button', { type: 'button', class: 'graf-chip', 'aria-pressed': 'false', style: `--c:${col}`, onclick: () => {
        const on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', String(on)); g.setAttribute('opacity', on ? 1 : 0);
      } }, `${m.n}: ${coma(num(m.v, 0))}`);
      chips.push(b);
    });
    const ctl = h('div', { class: 'graf-ctl' });
    let ordenado = false;
    const rep = h('button', { type: 'button', class: 'btn sec graf-b', onclick: () => animar(1100, dibujar) }, '↻ Repetir');
    ctl.append(rep);
    if (spec.ordenable && datos.length > 1) {
      const bo = h('button', { type: 'button', class: 'btn sec graf-b', onclick: () => {
        ordenado = !ordenado;
        orden = ordenado ? datos.slice().sort((a, b) => a.v - b.v || a.i - b.i).map(d => d.i) : datos.map(d => d.i);
        posicion(); bo.textContent = ordenado ? '↺ Volver al orden original' : '⇅ Ordenar de menor a mayor';
        readout.textContent = ordenado ? 'Datos ordenados de menor a mayor.' : 'Datos en el orden original.';
      } }, '⇅ Ordenar de menor a mayor');
      ctl.append(bo);
    }
    const fig = h('figure', { class: 'graf' });
    if (spec.titulo) fig.append(h('figcaption', { class: 'graf-t' }, spec.titulo));
    fig.append(h('div', { class: 'graf-lienzo' }, svg));
    if (chips.length) fig.append(h('div', { class: 'graf-chips' }, h('span', { class: 'graf-lbl' }, 'Mostrar en el gráfico:'), chips));
    fig.append(ctl, h('div', { class: 'graf-pie' }, readout));
    alVerse(fig, () => animar(1100, dibujar));
    return fig;
  }

  /* ---------------- porcentaje ---------------- */
  function porcentaje(spec) {
    const modo = ['explorar', 'descuento', 'aumento', 'parte'].includes(spec.modo) ? spec.modo : 'explorar';
    if (modo === 'parte') return cuadricula(spec);
    const base = Math.max(1, num(spec.base, 100)), uni = spec.unidad ? spec.unidad + ' ' : '', obj = spec.objeto || 'precio';
    const maxp = Math.max(10, Math.min(100, Math.round(num(spec.max, 50))));
    let tipo = modo === 'aumento' ? 'aumento' : 'descuento', pct = Math.max(0, Math.min(maxp, num(spec.pct, 10)));
    const dominio = base * (1 + maxp / 100);
    const W = 560, H = 120, ml = 14, pw = W - ml * 2, y0 = 34, alto = 46;
    const x = v => ml + (v / dominio) * pw;
    const svg = s('svg', { class: 'graf-svg', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': spec.descripcion || spec.titulo || 'Barra de porcentaje' });
    const fondo = s('rect', { x: x(0), y: y0, width: x(base) - x(0), height: alto, rx: 6, fill: '#EFE6D2' });
    const queda = s('rect', { x: x(0), y: y0, width: 0, height: alto, rx: 6, fill: COL.valle });
    const cambio = s('rect', { x: x(base), y: y0, width: 0, height: alto, fill: COL.tierra, opacity: 0.9 });
    svg.append(fondo, queda, cambio);
    for (let k = 0; k <= 10; k++) svg.append(s('line', { x1: x(base * k / 10), x2: x(base * k / 10), y1: y0, y2: y0 + alto, stroke: '#fff', 'stroke-width': k % 5 === 0 ? 2 : 1, opacity: 0.8 }));
    svg.append(s('text', { x: x(0), y: y0 - 8, 'font-size': 12, fill: '#5b5446' }, '0'));
    svg.append(s('text', { x: x(base), y: y0 - 8, 'text-anchor': 'middle', 'font-size': 12, fill: '#5b5446', 'font-weight': 700 }, `100 % = ${uni}${coma(base)}`));
    const etq = s('text', { x: 0, y: y0 + alto / 2 + 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700, fill: '#fff' });
    svg.append(etq);
    const llave = s('text', { x: ml, y: H - 12, 'font-size': 12, fill: '#5b5446' });
    svg.append(llave);
    const lectura = h('div', { class: 'graf-calc', 'aria-live': 'polite' });
    let p = 0; // progreso de la animación 0..1
    const pintar = () => {
      const cant = base * pct / 100, fin = tipo === 'descuento' ? base - cant : base + cant, q = ease(p);
      const w = (v) => Math.max(0, (x(v) - x(0)) * q);
      if (tipo === 'descuento') {
        queda.setAttribute('width', w(fin));
        cambio.setAttribute('x', x(fin)); cambio.setAttribute('width', Math.max(0, (x(base) - x(fin)) * q));
        cambio.setAttribute('fill', COL.tierra);
        etq.textContent = pct > 0 ? `−${coma(pct)} %` : ''; etq.setAttribute('x', x(fin) + (x(base) - x(fin)) / 2);
        llave.textContent = 'Verde: lo que pagas. Rojo: lo que se descuenta.';
      } else {
        queda.setAttribute('width', w(base));
        cambio.setAttribute('x', x(base)); cambio.setAttribute('width', Math.max(0, (x(fin) - x(base)) * q)); cambio.setAttribute('fill', COL.maiz);
        etq.textContent = pct > 0 ? `+${coma(pct)} %` : ''; etq.setAttribute('x', x(base) + (x(fin) - x(base)) / 2);
        llave.textContent = 'Verde: el valor inicial. Amarillo: lo que aumenta.';
      }
      etq.setAttribute('opacity', q > 0.9 ? 1 : 0);
      lectura.replaceChildren(
        h('div', {}, `${coma(pct)} % de ${uni}${coma(base)} = `, h('b', {}, `${uni}${coma(cant)}`)),
        h('div', {}, tipo === 'descuento' ? `Con el descuento pagas: ${uni}${coma(base)} − ${uni}${coma(cant)} = ` : `Con el aumento pagas: ${uni}${coma(base)} + ${uni}${coma(cant)} = `, h('b', {}, `${uni}${coma(fin)}`)));
    };
    const correr = () => animar(900, v => { p = v; pintar(); });
    const fig = h('figure', { class: 'graf' });
    if (spec.titulo) fig.append(h('figcaption', { class: 'graf-t' }, spec.titulo));
    fig.append(h('div', { class: 'graf-lienzo' }, svg));
    const ctl = h('div', { class: 'graf-ctl' });
    if (modo === 'explorar') {
      const rg = h('input', { type: 'range', min: 0, max: maxp, step: 1, value: pct, class: 'graf-rg', 'aria-label': 'Porcentaje' });
      const val = h('output', { class: 'graf-val' }, `${coma(pct)} %`);
      rg.addEventListener('input', () => { pct = Number(rg.value); val.textContent = `${coma(pct)} %`; p = 1; pintar(); });
      const sel = h('div', { class: 'graf-chips', role: 'group', 'aria-label': 'Tipo de cambio' });
      const bd = h('button', { type: 'button', class: 'graf-chip', 'aria-pressed': 'true', style: `--c:${COL.tierra}` }, 'Descuento');
      const ba = h('button', { type: 'button', class: 'graf-chip', 'aria-pressed': 'false', style: `--c:${COL.maiz}` }, 'Aumento');
      const elegir = t => { tipo = t; bd.setAttribute('aria-pressed', String(t === 'descuento')); ba.setAttribute('aria-pressed', String(t === 'aumento')); p = 1; pintar(); };
      bd.onclick = () => elegir('descuento'); ba.onclick = () => elegir('aumento');
      sel.append(bd, ba);
      fig.append(sel, h('div', { class: 'graf-ctl' }, h('label', { class: 'graf-lbl' }, 'Porcentaje:'), rg, val));
    } else {
      ctl.append(h('button', { type: 'button', class: 'btn sec graf-b', onclick: correr }, '↻ Repetir'));
      fig.append(ctl);
    }
    fig.append(lectura);
    p = 0; pintar();
    alVerse(fig, correr);
    return fig;
  }

  function cuadricula(spec) {
    const total = Math.max(1, Math.min(100, Math.round(num(spec.total, 40)))), parte = Math.max(0, Math.min(total, Math.round(num(spec.parte, 10))));
    const cols = total <= 20 ? 10 : total <= 50 ? 10 : 10, filas = Math.ceil(total / cols), C = 30;
    const W = cols * C + 4, H = filas * C + 4;
    const svg = s('svg', { class: 'graf-svg graf-cuad', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': spec.descripcion || `${parte} de ${total}` });
    const celdas = [];
    for (let k = 0; k < total; k++) {
      const r = s('rect', { x: 2 + (k % cols) * C, y: 2 + Math.floor(k / cols) * C, width: C - 3, height: C - 3, rx: 4, fill: '#EFE6D2', stroke: '#E6DCC8' });
      svg.append(r); celdas.push(r);
    }
    const pintar = p => celdas.forEach((r, k) => r.setAttribute('fill', k < Math.round(parte * p) ? COL.tierra : '#EFE6D2'));
    const fig = h('figure', { class: 'graf' });
    if (spec.titulo) fig.append(h('figcaption', { class: 'graf-t' }, spec.titulo));
    fig.append(h('div', { class: 'graf-lienzo graf-cuad-w' }, svg));
    fig.append(h('div', { class: 'graf-pie' }, h('span', { class: 'graf-vivo' }, spec.leyenda || `Cuadros pintados: ${parte} de ${total}.`)));
    pintar(0); alVerse(fig, () => animar(900, pintar));
    return fig;
  }

  function crear(tipo, spec) {
    spec = spec || {};
    try { return tipo === 'barras' ? barras(spec) : porcentaje(spec); }
    catch (e) { console.error('Grafico', e); return h('p', { class: 'nota' }, '(No se pudo mostrar el gráfico.)'); }
  }
  return { crear };
})();
