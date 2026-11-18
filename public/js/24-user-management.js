let usuariosMantenimiento = [];
let usuarioEditandoId = null;

function renderGestionUsuarios(area) {
  cambiarTitulo("Mantenimiento · Usuarios");
  if (!["DEVELOPER", "ADMIN"].includes(usuarioActual?.rol) || !tienePermiso("USUARIOS_GESTIONAR")) {
    area.textContent = "No tiene permisos para gestionar usuarios.";
    return;
  }
  usuarioEditandoId = null;
  area.innerHTML = `
    <section class="usuarios-panel">
      <header class="usuarios-header">
        <div><span class="usuarios-eyebrow">MANTENIMIENTO</span><h1>Gestión de usuarios</h1>
          <p>Crea cuentas y administra sus datos, rol y acceso al sistema.</p></div>
        <span class="usuarios-admin-tag">${usuarioActual?.rol === "DEVELOPER" ? "Developer" : "Administrador"}</span>
      </header>
      <div class="usuarios-grid">
        <section class="usuarios-card" aria-labelledby="usuarios-form-titulo">
          <div class="usuarios-card-heading"><h2 id="usuarios-form-titulo">Nuevo usuario</h2><p id="usuarios-form-ayuda">Completa los datos para crear una cuenta.</p></div>
          <form id="usuarios-form">
            <label>Nombre completo<input name="nombre" type="text" maxlength="120" required autocomplete="name"></label>
            <label>Correo electrónico<input name="email" type="email" maxlength="254" required autocomplete="email"></label>
            <label>Rol<select name="rol" required>
              <option value="">Seleccionar rol</option>${usuarioActual?.rol === "DEVELOPER" ? '<option value="DEVELOPER">Developer</option>' : ""}<option value="ADMIN">Administrador</option>
              <option value="JEFE_OPERACIONES">Jefe de operaciones</option><option value="OPERACIONES">Operaciones</option>
              <option value="FINANZAS">Finanzas</option><option value="VENDEDOR">Vendedor</option></select></label>
            <label>Contraseña <span id="usuarios-password-ayuda">(mínimo 8 caracteres)</span>
              <input name="password" type="password" minlength="8" maxlength="1024" required autocomplete="new-password"></label>
            <label class="usuarios-check" id="usuarios-estado-fila" hidden><input name="activo" type="checkbox" checked> Cuenta activa</label>
            <p class="usuarios-aviso" id="usuarios-form-aviso" role="status" aria-live="polite"></p>
            <div class="usuarios-form-actions"><button type="submit" class="usuarios-primary" id="usuarios-guardar">Crear usuario</button>
              <button type="button" class="usuarios-secondary" id="usuarios-cancelar" hidden>Cancelar edición</button></div>
          </form>
        </section>
        <section class="usuarios-card usuarios-listado" aria-labelledby="usuarios-listado-titulo">
          <div class="usuarios-card-heading"><h2 id="usuarios-listado-titulo">Usuarios registrados</h2><p>Los cambios se guardan en la base de datos.</p></div>
          <label class="usuarios-buscar">Buscar por nombre o correo<input id="usuarios-busqueda" type="search" placeholder="Buscar usuario"></label>
          <p class="usuarios-aviso" id="usuarios-lista-aviso" role="status" aria-live="polite">Cargando usuarios…</p>
          <div class="usuarios-tabla-wrap"><table class="usuarios-tabla"><thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody id="usuarios-filas"></tbody></table></div>
        </section>
      </div>
    </section>`;
  area.querySelector("#usuarios-form").addEventListener("submit", guardarUsuarioMantenimiento);
  area.querySelector("#usuarios-cancelar").addEventListener("click", () => prepararFormularioUsuario());
  area.querySelector("#usuarios-busqueda").addEventListener("input", mostrarUsuariosMantenimiento);
  area.querySelector("#usuarios-filas").addEventListener("click", actuarUsuarioMantenimiento);
  cargarUsuariosMantenimiento(area);
}

async function cargarUsuariosMantenimiento(area) {
  const aviso = area.querySelector("#usuarios-lista-aviso");
  try {
    const resultado = await api("/api/usuarios");
    if (!aviso?.isConnected) return;
    usuariosMantenimiento = resultado.usuarios;
    mostrarUsuariosMantenimiento();
  } catch (error) {
    if (aviso?.isConnected) aviso.textContent = error.message;
  }
}

function mostrarUsuariosMantenimiento() {
  const filas = document.getElementById("usuarios-filas");
  const aviso = document.getElementById("usuarios-lista-aviso");
  if (!filas || !aviso) return;
  const busqueda = document.getElementById("usuarios-busqueda").value.trim().toLowerCase();
  const usuarios = usuariosMantenimiento.filter((usuario) =>
    `${usuario.nombre} ${usuario.email}`.toLowerCase().includes(busqueda));
  aviso.textContent = usuarios.length ? `${usuarios.length} usuario(s)` : "No se encontraron usuarios.";
  filas.innerHTML = usuarios.map((usuario) => {
    const protegido = usuario.rol === "DEVELOPER" && usuarioActual?.rol !== "DEVELOPER";
    return `<tr>
    <td><strong>${esc(usuario.nombre || "Sin nombre")}</strong><small>${esc(usuario.email)}</small></td>
    <td>${esc(usuario.rol.replaceAll("_", " "))}</td>
    <td><span class="usuarios-estado ${usuario.activo ? "usuarios-estado--activo" : ""}">${usuario.activo ? "Activo" : "Inactivo"}</span></td>
    <td><div class="usuarios-acciones"><button type="button" data-accion="editar" data-id="${esc(usuario.id)}" ${protegido ? 'disabled title="Solo Developer puede editar esta cuenta"' : ""}>Editar</button>
      <button type="button" class="usuarios-eliminar" data-accion="eliminar" data-id="${esc(usuario.id)}" ${usuario.id === usuarioActual.id || protegido ? `disabled title="${protegido ? "Solo Developer puede eliminar esta cuenta" : "No puede eliminar su propia cuenta"}"` : ""}>Eliminar</button></div></td>
  </tr>`;
  }).join("");
}

function prepararFormularioUsuario(usuario = null) {
  const form = document.getElementById("usuarios-form");
  if (!form) return;
  form.reset();
  usuarioEditandoId = usuario?.id || null;
  form.elements.nombre.value = usuario?.nombre || "";
  form.elements.email.value = usuario?.email || "";
  form.elements.rol.value = usuario?.rol || "";
  form.elements.activo.checked = usuario?.activo !== false;
  form.elements.password.required = !usuario;
  document.getElementById("usuarios-estado-fila").hidden = !usuario;
  document.getElementById("usuarios-form-titulo").textContent = usuario ? "Editar usuario" : "Nuevo usuario";
  document.getElementById("usuarios-form-ayuda").textContent = usuario ? `Actualizando ${usuario.email}` : "Completa los datos para crear una cuenta.";
  document.getElementById("usuarios-password-ayuda").textContent = usuario ? "(dejar en blanco para conservarla)" : "(mínimo 8 caracteres)";
  document.getElementById("usuarios-guardar").textContent = usuario ? "Guardar cambios" : "Crear usuario";
  document.getElementById("usuarios-cancelar").hidden = !usuario;
  document.getElementById("usuarios-form-aviso").textContent = "";
  if (usuario) form.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function guardarUsuarioMantenimiento(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const boton = document.getElementById("usuarios-guardar");
  const aviso = document.getElementById("usuarios-form-aviso");
  const id = usuarioEditandoId;
  const datos = {
    nombre: form.elements.nombre.value.trim(), email: form.elements.email.value.trim(),
    rol: form.elements.rol.value, password: form.elements.password.value,
    activo: form.elements.activo.checked,
  };
  boton.disabled = true;
  aviso.textContent = "Guardando…";
  try {
    const resultado = await api(id ? `/api/usuarios/${id}` : "/api/usuarios", {
      method: id ? "PUT" : "POST", body: JSON.stringify(datos),
    });
    prepararFormularioUsuario();
    aviso.textContent = resultado.mensaje;
    await cargarUsuariosMantenimiento(document.getElementById("area-trabajo"));
  } catch (error) { aviso.textContent = error.message; }
  finally { boton.disabled = false; }
}

async function actuarUsuarioMantenimiento(event) {
  const boton = event.target.closest("button[data-accion]");
  if (!boton) return;
  const usuario = usuariosMantenimiento.find((item) => item.id === boton.dataset.id);
  if (!usuario) return;
  if (boton.dataset.accion === "editar") return prepararFormularioUsuario(usuario);
  if (!confirm(`¿Eliminar definitivamente a ${usuario.email} de la base de datos? No se puede deshacer. Los registros históricos que lo referencian permanecerán.`)) return;
  boton.disabled = true;
  try {
    const resultado = await api(`/api/usuarios/${usuario.id}`, { method: "DELETE" });
    if (usuarioEditandoId === usuario.id) prepararFormularioUsuario();
    await cargarUsuariosMantenimiento(document.getElementById("area-trabajo"));
    const aviso = document.getElementById("usuarios-lista-aviso");
    if (aviso) aviso.textContent = resultado.mensaje;
  } catch (error) {
    alert(error.message);
    boton.disabled = false;
  }
}
