/* Formulario de registro: crea la cuenta como "pendiente". El docente la aprueba después. */
'use strict';
(() => {
  const cargando = document.getElementById('cargando'); if (cargando) cargando.hidden = true;   // si sigue visible, este archivo no cargó
  const form = $('#regForm'), err = $('#error'), btn = $('#enviar'), aviso = $('#aviso');
  const bloquear = txt => { aviso.textContent = txt; aviso.hidden = false; form.querySelectorAll('input,select,button').forEach(n => n.disabled = true); };
  if (!Aula.configurado()) return bloquear('Falta configurar la web: abre js/config.js y pega la URL y la clave pública de Supabase.');
  if (!window.supabase) return bloquear('No se pudo cargar el servicio de acceso. Revisa tu conexión a internet y recarga la página.');

  (CFG.SECCIONES || []).forEach(s => { const o = document.createElement('option'); o.value = s; o.textContent = s; $('#seccion').append(o); });
  $('#ojo').addEventListener('click', () => { const i = $('#clave'); i.type = i.type === 'password' ? 'text' : 'password'; });
  const falla = (txt, campo, detalle) => {
    if (detalle) { console.error('Registro:', detalle); txt += '  (Detalle técnico: ' + detalle + ')'; }
     err.textContent = txt; if (campo) $(campo).focus(); btn.disabled = false; btn.textContent = 'Enviar solicitud'; };

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
   try {
    const v = id => $(id).value.trim();
    const d = { codAula: v('#codAula'), apellidos: v('#apellidos'), nombres: v('#nombres'), codEst: v('#codEst'), seccion: $('#seccion').value, clave: $('#clave').value, clave2: $('#clave2').value };
    const min = CFG.CLAVE_MINIMA || 8;
    err.textContent = '';
    if (!d.codAula) return falla('Escribe el código de aula que te dio tu docente.', '#codAula');
    if (!d.apellidos) return falla('Escribe tus apellidos.', '#apellidos');
    if (!d.nombres) return falla('Escribe tus nombres.', '#nombres');
    if (!d.codEst) return falla('Escribe tu código de estudiante.', '#codEst');
    d.usuario = d.codEst.toLowerCase();                 // el código de estudiante ES el usuario (es único)
    if (!d.seccion) return falla('Elige tu sección.', '#seccion');
    if (!/^[a-z0-9._-]{4,30}$/.test(d.usuario)) return falla('Tu código de estudiante solo puede tener letras sin tilde, números, punto, guion o guion bajo (sin espacios), de 4 a 30 caracteres. Escríbelo tal como está en tu carnet o lista.', '#codEst');
    if (d.clave.length < min) return falla(`La contraseña debe tener al menos ${min} caracteres.`, '#clave');
    if (d.clave !== d.clave2) return falla('Las dos contraseñas no coinciden.', '#clave2');
    if (!$('#acepto').checked) return falla('Marca la autorización para continuar.');

    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      const sb = Aula.cliente();
      const ok = await sb.rpc('codigo_aula_valido', { p_codigo: d.codAula });
      if (ok.error) return falla('No se pudo comprobar el código de aula. Inténtalo otra vez.', null, ok.error.message);
      if (ok.data !== true) return falla('El código de aula no es correcto. Pídeselo de nuevo a tu docente.', '#codAula');
      const { data, error } = await sb.auth.signUp({
        email: Aula.emailDe(d.usuario), password: d.clave,
        options: { data: { codigo_aula: d.codAula, apellidos: d.apellidos, nombres: d.nombres, codigo: d.codEst, seccion: d.seccion } }
      });
      if (error) {
        if (/already|registered|exists/i.test(error.message)) return falla('Ese código de estudiante ya tiene una cuenta. Si es tuyo y no la creaste, avisa a tu docente.', '#codEst');
        if (error.status === 429 || /rate|too many/i.test(error.message)) return falla('Hay muchos registros a la vez. Espera un minuto e inténtalo otra vez.');
        if (/password/i.test(error.message)) return falla('Esa contraseña no es válida. Prueba con una más larga.', '#clave');
        return falla('No se pudo crear la cuenta. Revisa tus datos e inténtalo otra vez.', null, (error.status || '') + ' ' + error.message);
      }
      if (data && data.session) await sb.auth.signOut();     // aún no tiene acceso: debe aprobarla el docente
      form.hidden = true; $('#uOk').textContent = d.usuario; $('#listo').hidden = false;
    } catch (e) {
      falla('No se pudo completar el registro. Revisa tu internet e inténtalo otra vez.', null, String(e && e.message || e));
    }
   } catch (e) { falla('Ocurrió un error inesperado en la página.', null, String(e && e.message || e)); }
  });
  window.addEventListener('error', e => { err.textContent = 'Error en la página: ' + e.message; });
})();
