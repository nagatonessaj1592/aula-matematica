/* =====================================================================
   Aula Virtual de Matemática · código compartido por todas las páginas
   - Conexión con Supabase
   - Inicio y cierre de sesión
   - Protección de páginas según el rol (alumno / docente)
   - Encabezado y ventana "Mi perfil" (con cambio de contraseña)
   IMPORTANTE: la protección real de los datos la hace Supabase (reglas RLS del SQL).
   Las redirecciones de aquí solo sirven para mostrar la página correcta a cada persona.
   ===================================================================== */
'use strict';

const CFG = window.AULA_CONFIG || {};
const $ = (s, r = document) => r.querySelector(s);

const Aula = {
  sb: null,
  PAGINAS: { login: 'index.html', alumno: 'alumno.html', docente: 'docente.html' },

  configurado() {
    return /^https:\/\/.+/.test(CFG.SUPABASE_URL || '') && (CFG.SUPABASE_ANON_KEY || '').length > 20 && !/PEGA_AQUI/.test(CFG.SUPABASE_URL + CFG.SUPABASE_ANON_KEY);
  },
  cliente() {
    if (!Aula.sb) Aula.sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    return Aula.sb;
  },
  emailDe(usuario) {
    const u = String(usuario).trim().toLowerCase();
    return u.includes('@') ? u : `${u}@${CFG.DOMINIO_USUARIOS}`;
  },
  destino(rol) { return rol === 'docente' ? Aula.PAGINAS.docente : Aula.PAGINAS.alumno; },

  /* Lee el perfil (usuario, rol, nombres…) de la persona con la sesión iniciada */
  async perfilDe(userId) {
    const { data, error } = await Aula.cliente().from('perfiles').select('*').eq('id', userId).maybeSingle();
    if (error) throw error;
    return data;
  },

  /* Inicia sesión. Devuelve { perfil } o { error: 'texto para el usuario' } */
  async iniciar(usuario, clave) {
    try {
      const { data, error } = await Aula.cliente().auth.signInWithPassword({ email: Aula.emailDe(usuario), password: clave });
      if (error) {
        if (/invalid login|credentials/i.test(error.message)) return { error: 'Usuario o contraseña incorrectos.' };
        if (error.status === 429 || /rate|too many/i.test(error.message)) return { error: 'Hay muchos ingresos a la vez. Espera un minuto e inténtalo otra vez.' };
        return { error: 'No se pudo ingresar: ' + error.message };
      }
      const perfil = await Aula.perfilDe(data.user.id);
      if (!perfil) {
        await Aula.cliente().auth.signOut();
        return { error: 'Tu cuenta todavía no tiene un perfil. Avisa a tu docente.' };
      }
      if (perfil.estado === 'pendiente' || perfil.estado === 'rechazado') {
        await Aula.cliente().auth.signOut();
        return { error: Aula.textoEstado(perfil.estado) };
      }
      return { perfil };
    } catch (e) {
      return { error: 'Sin conexión con el servidor. Revisa tu internet e inténtalo otra vez.' };
    }
  },

  textoEstado(estado) {
    return estado === 'pendiente'
      ? 'Tu registro está en revisión. Cuando tu docente lo apruebe podrás ingresar.'
      : 'Tu registro no fue aprobado. Habla con tu docente.';
  },

  async salir() {
    try { await Aula.cliente().auth.signOut(); } catch (e) { /* nada */ }
    location.replace(Aula.PAGINAS.login);
  },

  /* Cambia la contraseña de la persona con la sesión iniciada */
  async cambiarClave(nueva) {
    const min = CFG.CLAVE_MINIMA || 8;
    if (nueva.length < min) return `La contraseña debe tener al menos ${min} caracteres.`;
    try {
      const { error } = await Aula.cliente().auth.updateUser({ password: nueva });
      if (error) return /same|different|igual/i.test(error.message) ? 'La nueva contraseña debe ser distinta de la actual.' : 'No se pudo cambiar la contraseña: ' + error.message;
      return null;
    } catch (e) { return 'Sin conexión con el servidor. Inténtalo otra vez.'; }
  },

  /* Pantalla de aviso (error de configuración, de conexión, etc.) */
  aviso(titulo, texto, conReintento) {
    const main = $('main') || document.body;
    main.replaceChildren();
    const card = document.createElement('div'); card.className = 'card accent';
    const h = document.createElement('h2'); h.textContent = titulo;
    const p = document.createElement('p'); p.textContent = texto;
    card.append(h, p);
    if (conReintento) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Reintentar'; b.onclick = () => location.reload(); card.append(b); }
    const out = document.createElement('button'); out.className = 'btn sec small'; out.textContent = 'Ir al inicio de sesión'; out.style.marginLeft = '8px';
    out.onclick = () => Aula.salir(); card.append(out);
    main.append(card);
  },

  /* Protege una página. Devuelve { perfil, user } o null (y redirige) si no corresponde. */
  async requerir(rolEsperado) {
    if (!Aula.configurado()) { Aula.aviso('Falta configurar la web', 'Abre el archivo js/config.js y pega la URL y la clave pública de tu proyecto de Supabase.'); return null; }
    if (!window.supabase) { Aula.aviso('No se pudo cargar el servicio de acceso', 'Revisa tu conexión a internet y vuelve a intentarlo.', true); return null; }
    let session;
    try { ({ data: { session } } = await Aula.cliente().auth.getSession()); }
    catch (e) { Aula.aviso('Sin conexión', 'No se pudo comprobar tu sesión. Revisa tu internet.', true); return null; }
    if (!session) { location.replace(Aula.PAGINAS.login); return null; }
    let perfil;
    try { perfil = await Aula.perfilDe(session.user.id); }
    catch (e) { Aula.aviso('No se pudo cargar tu perfil', 'Revisa tu conexión e inténtalo de nuevo.', true); return null; }
    if (!perfil) { Aula.aviso('Tu cuenta no tiene perfil', 'Avisa a tu docente para que la revise.'); return null; }
    if (perfil.estado === 'pendiente' || perfil.estado === 'rechazado') { Aula.aviso(perfil.estado === 'pendiente' ? 'Registro en revisión' : 'Registro no aprobado', Aula.textoEstado(perfil.estado)); return null; }
    if (perfil.rol !== rolEsperado) { location.replace(Aula.destino(perfil.rol)); return null; }
    Aula.montarEncabezado(perfil);
    return { perfil, user: session.user };
  },

  nombreCorto(p) { return [p.nombres, p.apellidos].filter(Boolean).join(' ') || p.usuario; },

  /* Rellena el encabezado y crea la ventana "Mi perfil" */
  montarEncabezado(perfil) {
    $('#quien').textContent = Aula.nombreCorto(perfil);
    $('.who').hidden = false;   // los botones aparecen recién cuando ya funcionan
    $('#rolTag').textContent = perfil.rol === 'docente' ? 'Docente' : 'Alumno';
    $('#btnSalir').addEventListener('click', Aula.salir);

    const dlg = document.createElement('dialog');
    dlg.innerHTML = `
      <div class="dlg">
        <h2>Mi perfil</h2>
        <dl id="pfDatos"></dl>
        <hr>
        <h3>Cambiar mi contraseña</h3>
        <form id="pfForm" novalidate>
          <label class="f" for="pfNueva">Nueva contraseña</label>
          <input type="password" id="pfNueva" autocomplete="new-password" maxlength="100">
          <label class="f" for="pfRepite">Repite la nueva contraseña</label>
          <input type="password" id="pfRepite" autocomplete="new-password" maxlength="100">
          <div id="pfMsg" role="status" aria-live="polite"></div>
          <div class="row"><button class="btn" type="submit" id="pfGuardar">Guardar contraseña</button>
          <button class="btn sec" type="button" id="pfCerrar">Cerrar</button></div>
        </form>
      </div>`;
    document.body.append(dlg);
    const dl = $('#pfDatos', dlg);
    [['Usuario', perfil.usuario], ['Nombres', perfil.nombres], ['Apellidos', perfil.apellidos], ['Código de estudiante', perfil.codigo], ['Sección', perfil.seccion], ['Institución', perfil.ie], ['Rol', perfil.rol === 'docente' ? 'Docente' : 'Alumno']]
      .forEach(([k, v]) => { if (!v) return; const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); });

    const msg = (tipo, texto) => { const m = $('#pfMsg', dlg); m.className = 'msg ' + tipo; m.textContent = texto; };
    $('#btnPerfil').addEventListener('click', () => { $('#pfMsg', dlg).className = ''; $('#pfMsg', dlg).textContent = ''; dlg.showModal(); });
    $('#pfCerrar', dlg).addEventListener('click', () => dlg.close());
    $('#pfForm', dlg).addEventListener('submit', async ev => {
      ev.preventDefault();
      const a = $('#pfNueva', dlg).value, b = $('#pfRepite', dlg).value, btn = $('#pfGuardar', dlg);
      if (!a || !b) return msg('err', 'Escribe la nueva contraseña dos veces.');
      if (a !== b) return msg('err', 'Las dos contraseñas no coinciden.');
      btn.disabled = true; btn.textContent = 'Guardando…';
      const err = await Aula.cambiarClave(a);
      btn.disabled = false; btn.textContent = 'Guardar contraseña';
      if (err) return msg('err', err);
      $('#pfNueva', dlg).value = ''; $('#pfRepite', dlg).value = '';
      msg('ok', '✔ Tu contraseña se cambió. Úsala la próxima vez que ingreses.');
    });
  }
};
