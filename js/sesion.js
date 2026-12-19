/* Reproductor de sesión: carga la sesión, guarda el avance y envía a calificar. */
'use strict';
(async () => {
  const ses = await Aula.requerir('alumno');
  if (!ses) return;
  const sb = Aula.cliente();
  const main = $('main');
  const id = new URLSearchParams(location.search).get('s');

  const el = (tag, attrs = {}, ...hijos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
    hijos.flat().forEach(h => e.append(h instanceof Node ? h : document.createTextNode(h)));
    return e;
  };
  const limpiar = () => main.replaceChildren();
  const volver = el('a', { href: 'alumno.html', class: 'btn sec small' }, '← Mis competencias');

  /* Normaliza lo que el alumno escribe en preguntas numéricas: "3/4" → 0.75, "1,5" → 1.5 */
  function normalizar(q, v) {
    v = String(v || '').trim();
    if (q.tipo !== 'numero') return v;
    const f = v.replace(',', '.').match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/);
    if (f && Number(f[2]) !== 0) return String(Math.round(Number(f[1]) / Number(f[2]) * 1e6) / 1e6);
    return v;
  }

  /* Recta numérica en SVG (solo números controlados por nosotros) */
  function recta({ a, cerrado, dir }) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 220 50'); s.setAttribute('width', '220'); s.setAttribute('role', 'img');
    s.setAttribute('aria-label', `Recta con ${cerrado ? 'punto lleno' : 'punto vacío'} en ${a} hacia la ${dir === 'izq' ? 'izquierda' : 'derecha'}`);
    const mk = (n, at) => { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); s.append(e); return e; };
    mk('line', { x1: 10, y1: 30, x2: 210, y2: 30, stroke: '#1F2A37', 'stroke-width': 2 });
    for (let i = 0; i <= 4; i++) mk('line', { x1: 30 + i * 40, y1: 25, x2: 30 + i * 40, y2: 35, stroke: '#1F2A37' });
    const x = 110;
    mk('line', { x1: x, y1: 30, x2: dir === 'izq' ? 12 : 208, y2: 30, stroke: '#B4532A', 'stroke-width': 5 });
    mk('circle', { cx: x, cy: 30, r: 7, fill: cerrado ? '#B4532A' : '#fff', stroke: '#B4532A', 'stroke-width': 3 });
    const t = mk('text', { x, y: 14, 'text-anchor': 'middle', 'font-size': 13, fill: '#1F2A37' }); t.textContent = String(Number(a));
    return s;
  }

  function bloque(b) {
    if (b.t === 'titulo') return el('h3', { class: 'bloque-t' }, b.v);
    if (b.t === 'destacado') return el('div', { class: 'dest' }, b.v);
    if (b.t === 'plano') return Plano.crear(b.v);
    if (b.t === 'barras' || b.t === 'porcentaje') return Grafico.crear(b.t, b.v);
    if (b.t === 'recurso') return recurso(b.v);
    if (b.t === 'math') return el('div', { class: 'mathb' }, b.v);
    if (b.t === 'lista') return el('ul', {}, (b.v || []).map(x => el('li', {}, x)));
    if (b.t === 'tabla') { const t = el('table', { class: 't' }); (b.v || []).forEach((fila, i) => t.append(el('tr', {}, fila.map(c => el(i ? 'td' : 'th', {}, c))))); return el('div', { class: 'tablewrap' }, t); }
    return el('p', {}, b.v);
  }

  /* Recurso interactivo incrustado (aplicación propia del docente alojada en /recursos/…).
     Solo se aceptan rutas relativas dentro de la carpeta recursos/ del mismo sitio. */
  function recurso(v) {
    v = v || {};
    const url = String(v.url || '');
    if (!/^recursos\/[A-Za-z0-9_\-\/]+\/?(index\.html)?$/.test(url) || url.includes('..')) return el('p', { class: 'nota' }, '(Recurso no disponible.)');
    const alto = Math.max(360, Math.min(1000, Number(v.alto) || 720));
    const marco = el('iframe', { class: 'recurso-marco', src: url, title: v.titulo || 'Recurso interactivo', loading: 'lazy', allow: 'fullscreen', sandbox: 'allow-scripts allow-same-origin', style: `height:${alto}px` });
    const caja = el('figure', { class: 'recurso' });
    if (v.titulo) caja.append(el('figcaption', { class: 'graf-t' }, v.titulo));
    if (v.indicacion) caja.append(el('p', { class: 'recurso-ind' }, v.indicacion));
    caja.append(marco);
    const barra = el('div', { class: 'graf-ctl' });
    const bf = el('button', { type: 'button', class: 'btn sec graf-b' }, '⛶ Pantalla completa');
    bf.addEventListener('click', () => { try { (marco.requestFullscreen || marco.webkitRequestFullscreen).call(marco); } catch (e) { window.open(url, '_blank', 'noopener'); } });
    const ba = el('a', { class: 'btn sec graf-b', href: url, target: '_blank', rel: 'noopener' }, 'Abrir en otra pestaña');
    barra.append(bf, ba);
    caja.append(barra, el('p', { class: 'recurso-nota' }, 'Este recurso es para practicar y explorar. No tiene nota: lo que vale nota es la ficha final.'));
    return caja;
  }

  /* ---------- estado ---------- */
  let sesion, envio, resp = {}, paso = 0, guardarT = null, pendiente = false, capacidades = [];
  const guardado = el('div', { class: 'guardado', 'aria-live': 'polite' });

  async function cargar() {
    if (!id) return Aula.aviso('Sesión no encontrada', 'Vuelve a tu panel y elige una sesión.', false);
    const r1 = await sb.from('sesiones').select('*').eq('id', id).maybeSingle();
    if (r1.error) throw r1.error;
    sesion = r1.data;
    if (!sesion) return Aula.aviso('Sesión no disponible', 'Esta sesión no existe o todavía no está publicada.', false);
    const rc = await sb.from('competencias').select('capacidades').eq('id', sesion.competencia_id).maybeSingle();
    capacidades = (rc.data && rc.data.capacidades) || [];
    const r2 = await sb.from('envios').select('id,estado,respuestas,liberado').eq('sesion_id', id).maybeSingle();
    if (r2.error) throw r2.error;
    envio = r2.data;
    if (envio) resp = envio.respuestas || {};
    if (!envio) return portada();
    if (envio.estado === 'enviada') return mostrarEnviada();
    jugar();
  }

  function portada() {
    limpiar();
    main.append(el('div', { class: 'sesion' },
      el('div', { class: 'card accent' },
        el('span', { class: 'tag b' }, sesion.grado || ''),
        el('h1', {}, sesion.titulo), el('p', {}, sesion.tema || ''),
        el('p', { class: 'meta' }, `Duración aproximada: ${sesion.duracion_min || '—'} minutos. Tu avance se guarda solo.`),
        el('p', {}, 'La ficha final vale nota y solo puedes enviarla una vez.'),
        el('div', { class: 'row' }, el('button', { class: 'btn', id: 'comenzar', onclick: async e => {
          e.target.disabled = true;
          const { data, error } = await sb.from('envios').insert({ sesion_id: id, respuestas: {} }).select('id,estado,respuestas,liberado').single();
          if (error) { e.target.disabled = false; return Aula.aviso('No se pudo comenzar', 'Revisa tu conexión e inténtalo otra vez.', true); }
          envio = data; resp = {}; jugar();
        } }, 'Comenzar sesión'), volver))));
  }

  async function guardarYa() {
    clearTimeout(guardarT); guardarT = null;
    if (!pendiente) return true;
    guardado.textContent = 'Guardando…';
    const { error } = await sb.from('envios').update({ respuestas: resp }).eq('sesion_id', id);
    if (error) { guardado.textContent = '⚠ No se pudo guardar. Revisa tu conexión.'; return false; }
    pendiente = false; guardado.textContent = '✓ Guardado'; return true;
  }
  function cambio() { pendiente = true; guardado.textContent = 'Sin guardar…'; clearTimeout(guardarT); guardarT = setTimeout(guardarYa, 600); }

  function pregunta(etapa, q, n) {
    const caja = el('div', { class: 'preg', 'data-q': q.id });
    caja.append(el('p', { class: 'enun' }, `${n}. ${q.enunciado}`));
    if (q.plano) caja.append(Plano.crear(q.plano));
    if (q.grafico) caja.append(Grafico.crear(q.grafico.tipo, q.grafico));
    const fb = el('div', { class: 'fb', 'aria-live': 'polite' });
    const actual = () => resp[q.id] ?? '';
    if (q.tipo === 'opcion') {
      const g = el('div', { class: 'opts', role: 'radiogroup' });
      q.opciones.forEach((o, i) => {
        const inp = el('input', { type: 'radio', name: 'r_' + q.id, value: String(i) });
        if (String(actual()) === String(i)) inp.checked = true;
        inp.addEventListener('change', () => { resp[q.id] = String(i); caja.classList.remove('falta'); cambio(); });
        g.append(el('label', {}, inp, typeof o === 'string' ? el('span', {}, o) : recta(o.recta)));
      });
      caja.append(g);
    } else if (q.tipo === 'numero') {
      const inp = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Tu respuesta', placeholder: 'Escribe tu respuesta' });
      inp.value = actual();
      inp.addEventListener('input', () => { resp[q.id] = normalizar(q, inp.value); caja.classList.remove('falta'); cambio(); });
      caja.append(inp);
    } else {
      const ta = el('textarea', { 'aria-label': 'Tu respuesta', placeholder: 'Escribe aquí…' });
      ta.value = actual();
      ta.addEventListener('input', () => { resp[q.id] = ta.value; caja.classList.remove('falta'); cambio(); });
      caja.append(ta);
    }
    if (etapa.verificable && q.tipo !== 'texto') {
      let fallos = 0;
      const btn = el('button', { class: 'btn sec small', type: 'button', style: 'margin-top:10px', onclick: async () => {
        if (!String(actual()).trim()) { fb.className = 'fb no'; fb.textContent = 'Primero escribe o elige una respuesta.'; return; }
        btn.disabled = true; await guardarYa();
        const { data, error } = await sb.rpc('verificar_respuesta', { p_sesion: id, p_pregunta: q.id, p_respuesta: String(actual()) });
        btn.disabled = false;
        if (error || !data || !data.ok) { fb.className = 'fb no'; fb.textContent = 'No se pudo comprobar. Inténtalo otra vez.'; return; }
        if (data.correcta) { fb.className = 'fb ok'; fb.textContent = '✓ ¡Correcto!'; caja.querySelector('.pista')?.remove(); }
        else {
          fallos++; fb.className = 'fb no'; fb.textContent = 'Todavía no. Revisa e inténtalo de nuevo.';
          const ps = q.pistas || [];
          if (ps.length && !caja.querySelector('.pista')) caja.append(el('div', { class: 'pista' }, '💡 Pista: ' + ps[Math.min(fallos - 1, ps.length - 1)]));
          else if (ps.length) caja.querySelector('.pista').textContent = '💡 Pista: ' + ps[Math.min(fallos - 1, ps.length - 1)];
        }
      } }, 'Comprobar');
      caja.append(btn);
    }
    caja.append(fb);
    return caja;
  }

  function jugar() {
    const et = sesion.contenido.etapas;
    limpiar();
    const e = et[paso];
    const barra = el('div', { class: 'prog', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': et.length, 'aria-valuenow': paso + 1 }, el('i', { style: `width:${((paso + 1) / et.length) * 100}%` }));
    const pasos = el('div', { class: 'pasos' }, et.map((x, i) => el('span', { class: i === paso ? 'act' : i < paso ? 'ok' : '' }, x.titulo)));
    const cont = el('div', { class: 'card accent' }, el('h2', { id: 'tituloEtapa' }, e.titulo), (e.bloques || []).map(bloque));
    let n = 0, capAct = null;
    (e.preguntas || []).forEach(q => {
      if (e.es_practica && q.capacidad != null && q.capacidad !== capAct) { capAct = q.capacidad; cont.append(el('h3', { class: 'caph' }, `Capacidad ${capAct}: ${capacidades[capAct - 1] || ''}`)); }
      cont.append(pregunta(e, q, ++n));
    });
    const ultima = paso === et.length - 1;
    const nav = el('div', { class: 'nav' },
      el('button', { class: 'btn sec', id: 'atras', disabled: paso === 0, onclick: async () => { await guardarYa(); paso--; jugar(); window.scrollTo(0, 0); } }, '← Regresar'),
      ultima
        ? el('button', { class: 'btn', id: 'enviar', onclick: enviar }, 'Enviar sesión')
        : el('button', { class: 'btn', id: 'sigue', onclick: async () => { await guardarYa(); paso++; jugar(); window.scrollTo(0, 0); } }, 'Siguiente →'));
    main.append(el('div', { class: 'sesion' }, el('h1', {}, sesion.titulo), barra, pasos, cont, guardado, nav));
  }

  async function enviar(ev) {
    const b = ev.target;
    if (!confirm('¿Enviar la sesión? Después ya no podrás cambiar tus respuestas.')) return;
    b.disabled = true;
    if (!(await guardarYa())) { b.disabled = false; return; }
    const { data, error } = await sb.rpc('enviar_sesion', { p_sesion: id });
    if (error || !data) { b.disabled = false; guardado.textContent = '⚠ No se pudo enviar. Inténtalo otra vez.'; return; }
    if (!data.ok && data.faltan) {
      b.disabled = false;
      const et = sesion.contenido.etapas, primera = data.faltan[0];
      paso = Math.max(0, et.findIndex(x => x.id === primera.etapa)); jugar();
      data.faltan.forEach(f => document.querySelector(`[data-q="${f.pregunta}"]`)?.classList.add('falta'));
      main.querySelector('.card').prepend(el('div', { class: 'msg err', role: 'alert' }, 'Te falta responder las preguntas marcadas en rojo antes de enviar.'));
      return;
    }
    if (!data.ok) { b.disabled = false; guardado.textContent = '⚠ No se pudo enviar (' + (data.error || 'error') + ').'; return; }
    envio = { ...(envio || {}), respuestas: resp, estado: 'enviada', liberado: false };
    // Pide la retroalimentación en segundo plano: el alumno no espera ni ve nada de esto.
    try { if (envio.id && sb.functions) Promise.resolve(sb.functions.invoke('generar-retro', { body: { envio_id: envio.id } })).catch(() => {}); } catch (e) { /* el docente puede generarla después */ }
    pendiente_(false);
  }

  /* Sesión ya enviada: los resultados solo se ven cuando el docente los libera. */
  async function mostrarEnviada() {
    const { data, error } = await sb.rpc('mis_envios');
    if (error) throw error;
    const mio = (data || []).find(x => x.sesion_id === id);
    if (mio && mio.liberado && mio.resultados) return resultado(mio.resultados, mio.retro);
    pendiente_(true);
  }

  function pendiente_(recarga) {
    limpiar();
    main.append(el('div', { class: 'sesion' },
      el('div', { class: 'card green', id: 'enviada' },
        el('h1', {}, '¡Sesión enviada!'), el('p', {}, sesion.titulo),
        el('p', {}, 'Tu docente publicará tus resultados. Podrás verlos aquí cuando lo haga.')),
      volver));
  }

  function resultado(r, retro) {
    limpiar();
    const caja = el('div', { class: 'card green' },
      el('h1', {}, '¡Sesión enviada!'), el('p', {}, sesion.titulo),
      r.nota != null ? el('div', { class: 'row' }, el('div', { class: 'nota', id: 'nota' }, String(r.nota)), el('div', {}, el('b', {}, 'sobre 20'), el('br'), el('span', { class: 'tag g', id: 'nivel' }, 'Nivel ' + r.nivel))) : '');
    const rev = Revision.render({ contenido: sesion.contenido, resultados: r, respuestas: (envio && envio.respuestas) || resp, capacidades });
    main.append(el('div', { class: 'sesion' }, caja,
      retro ? el('div', { class: 'card blue', id: 'retro' }, el('h2', {}, 'Retroalimentación'),
        el('p', { class: 'meta' }, 'Preparada con apoyo de inteligencia artificial y revisada por tu docente.'),
        el('div', { class: 'retro-texto' }, retro)) : '',
      el('div', { class: 'card' }, el('h2', {}, 'Cómo te fue'), rev),
      volver));
  }

  window.addEventListener('beforeunload', () => { if (pendiente) guardarYa(); });
  try { await cargar(); } catch (e) { Aula.aviso('No se pudo cargar la sesión', 'Revisa tu conexión e inténtalo otra vez.', true); }
})();
