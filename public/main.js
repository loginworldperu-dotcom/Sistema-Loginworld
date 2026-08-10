// public/main.js

async function ejecutarLogin(event) {
  event.preventDefault();
  console.log("1. Intento de login detectado...");

  const formData = new FormData(event.target);
  const datos = Object.fromEntries(formData);
  console.log("2. Datos empaquetados:", datos); // <-- Check 2

  try {
    const respuesta = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });

    console.log(
      "3. Respuesta recibida del servidor, status:",
      respuesta.status,
    ); // <-- Check 3

    const resultado = await respuesta.json();
    console.log("4. JSON procesado:", resultado); // <-- Check 4

    if (respuesta.ok) {
      console.log("5. Entrando a renderizarDashboard..."); // <-- Check 5
      renderizarDashboard(resultado.usuario);
    } else {
      alert("❌ " + resultado.mensaje);
    }
  } catch (error) {
    console.error("Error:", error);
  }
}

function renderizarDashboard(usuario) {
    const body = document.getElementById('body-principal');
    if (!body) return console.error("No se encontró el ID body-principal");

    body.innerHTML = `
        <div class="dashboard">
            <!-- BOTÓN HAMBURGUESA -->
            <button class="dashboard__toggle" onclick="document.getElementById('sidebar').classList.toggle('dashboard__sidebar--active')">
                <i class="fas fa-bars"></i>
            </button>

            <!-- SIDEBAR -->
            <aside class="dashboard__sidebar" id="sidebar">
                <div class="dashboard__brand">
                    <h2>LOGISTICS<span>PRO</span></h2>
                </div>
                <nav class="dashboard__nav">
                    <button class="dashboard__nav-btn" onclick="mostrarModulo('entidades')">
                        <i class="fas fa-building"></i> <span>Entidades</span>
                    </button>
                    <button class="dashboard__nav-btn" onclick="mostrarModulo('operaciones')">
                        <i class="fas fa-truck-moving"></i> <span>Operaciones</span>
                    </button>
                    <button class="dashboard__nav-btn" onclick="mostrarModulo('clientes')">
                        <i class="fas fa-users"></i> <span>Clientes</span>
                    </button>
                    <button class="dashboard__nav-btn dashboard__nav-btn--logout" onclick="location.reload()">
                        <i class="fas fa-power-off"></i> <span>Salir</span>
                    </button>
                </nav>
            </aside>

            <!-- CONTENIDO PRINCIPAL -->
            <main class="dashboard__content">
                <header class="dashboard__top-bar">
                    <div class="dashboard__user-info">
                        <i class="fas fa-user-circle"></i>
                        <p>Usuario: <strong>${usuario.rol}</strong></p>
                    </div>
                </header>
                
                <section id="area-trabajo" class="dashboard__workspace">
                    <div class="dashboard__welcome">
                        <h1>Panel de Control Ejecutivo</h1>
                        <p>Seleccione un módulo en el menú lateral para comenzar.</p>
                    </div>
                </section>
            </main>
        </div>
    `;
}


// Añade o actualiza esta función en tu main.js
function mostrarModulo(nombre) {
    const area = document.getElementById('area-trabajo');
    if (!area) return console.error("No se encontró el contenedor area-trabajo");

    // --- NUEVO: Cierra el menú lateral automáticamente al elegir una opción en celular ---
    const sidebar = document.getElementById('sidebar');
    if (sidebar && window.innerWidth <= 850) {
        sidebar.classList.remove('dashboard__sidebar--active');
    }

    // --- MÓDULO 1: ENTIDADES (BEM + DOS COLUMNAS + TABLAS HORIZONTALES) ---
    if (nombre === "entidades") {
        area.innerHTML = `
            <div class="maestro-form">
                <header class="maestro-form__header">
                    <h2 class="maestro-form__title">MAESTRO DE ENTIDADES</h2>
                    <p class="maestro-form__subtitle">Registro y Configuración de Clientes y Proveedores</p>
                </header>

                <form id="form-entidad" class="maestro-form__body" onsubmit="guardarEntidad(event)">
                    <div class="maestro-form__grid">
                        
                        <!-- COLUMNA 1 (IZQUIERDA) -->
                        <div class="maestro-form__column">
                            <div class="maestro-form__field-group">
                                <label class="maestro-form__label">RUC / DNI</label>
                                <div class="maestro-form__input-group-api">
                                    <input type="text" id="ent_doc" class="maestro-form__input" placeholder="20XXXXXXXXX" maxlength="11" minlength="11" oninput="this.value = this.value.replace(/[^0-9]/g, '')" required />
                                    <button type="button" onclick="consultarSunat()" class="maestro-form__btn-search">BUSCAR</button>
                                </div>
                            </div>

                            <div class="maestro-form__field-group">
                                <label class="maestro-form__label">Nombre / Razón Social</label>
                                <input type="text" id="ent_nombre" class="maestro-form__input" placeholder="LOGISTC WORLD S.A.C." required />
                            </div>

                            <div class="maestro-form__field-group">
                                <label class="maestro-form__label">Dirección Fiscal</label>
                                <input type="text" id="ent_direccion" class="maestro-form__input" placeholder="Av. Principal 123..." required />
                            </div>
                        </div>

                        <!-- COLUMNA 2 (DERECHA) -->
                        <div class="maestro-form__column">
                            <div class="maestro-form__field-group">
                                <label class="maestro-form__label">Tipo de Entidad</label>
                                <div class="maestro-form__checkbox-row">
                                    <label class="maestro-form__checkbox-label"><input type="checkbox" name="tipo" value="CLIENTE" class="maestro-form__checkbox"> Cliente</label>
                                    <label class="maestro-form__checkbox-label"><input type="checkbox" name="tipo" value="PROVEEDOR" class="maestro-form__checkbox"> Proveedor</label>
                                </div>
                            </div>

                            <div class="maestro-form__field-group">
                                <label class="maestro-form__label">Días Crédito / Cuenta Detracción</label>
                                <div class="maestro-form__flex-row">
                                    <input type="number" id="ent_credito" class="maestro-form__input" value="0" min="0" style="flex:1;" />
                                    <input type="text" id="ent_detraccion" class="maestro-form__input" placeholder="Cta. BN" style="flex:2;" />
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- TABLA 1: PERSONAL DE CONTACTO CENTRALIZADO -->
                    <div class="maestro-form__table-container">
                        <span class="maestro-form__table-title">Personal de Contacto</span>
                        <div id="contenedor-personal">
                            <div class="maestro-form__table-row">
                                <input type="text" class="input-per-nombre maestro-form__input" placeholder="Nombre Completo" required style="flex: 2;" />
                                <select class="sel-per-puesto maestro-form__select" style="flex: 1.2;">
                                    <option value="VENDEDOR">Vendedor</option>
                                    <option value="COORDINADOR">Coordinador</option>
                                    <option value="CONTABILIDAD">Contabilidad</option>
                                </select>
                                <input type="tel" class="input-per-tel maestro-form__input" placeholder="Teléfono" required style="flex: 1.2;" />
                                <input type="email" class="input-per-email maestro-form__input" placeholder="Email" required style="flex: 2;" />
                            </div>
                        </div>
                        <button type="button" class="maestro-form__btn-add" onclick="agregarFilaPersonal()">+ AGREGAR CONTACTO</button>
                    </div>

                    <!-- TABLA 2: CUENTAS BANCARIAS OPERATIVAS -->
                    <div class="maestro-form__table-container">
                        <span class="maestro-form__table-title">Cuentas Bancarias Operativas</span>
                        <div id="contenedor-cuentas">
                            <div class="maestro-form__table-row">
                                <select class="sel-banco maestro-form__select" style="flex: 1;"><option value="BCP">BCP</option><option value="BBVA">BBVA</option><option value="INTERBANK">IBK</option></select>
                                <select class="sel-moneda maestro-form__select" style="flex: 1;"><option value="PEN">Soles</option><option value="USD">Dólares</option></select>
                                <input type="text" class="input-cuenta maestro-form__input" placeholder="N° Cuenta" required style="flex: 2;" />
                                <input type="text" class="input-cci maestro-form__input" placeholder="CCI Interbancario" required style="flex: 2;" />
                            </div>
                        </div>
                        <button type="button" class="maestro-form__btn-add" onclick="agregarFilaCuenta()">+ AGREGAR CUENTA</button>
                    </div>

                    <div class="maestro-form__actions">
                        <button type="submit" class="maestro-form__btn-submit">GUARDAR REGISTRO</button>
                    </div>
                </form>

                <!-- 4. TABLA INFERIOR: LISTADO DE REGISTROS -->
                <div class="maestro-listado">
                    <header class="maestro-listado__header">
                        <h3 class="maestro-listado__title">Registros Almacenados</h3>
                        <button type="button" class="maestro-listado__btn-refresh" onclick="cargarTablaEntidades()">
                            <i class="fas fa-sync-alt"></i> Actualizar Lista
                        </button>
                    </header>
                    <div class="maestro-listado__table-wrapper">
                        <table class="maestro-listado__table">
                            <thead>
                                <tr>
                                    <th>Documento</th>
                                    <th>Razón Social / Nombre</th>
                                    <th>Tipo</th>
                                    <th>Dirección Fiscal</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="tabla-entidades-body">
                                <tr>
                                    <td colspan="5" style="text-align: center; color: var(--text-muted);">Cargando registros...</td>
                                }
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        // Fuerza la carga de la tabla tras inyectar el HTML
        setTimeout(cargarTablaEntidades, 100);
        return;
    }

    // --- MÓDULO 2: OPERACIONES (Se mantiene listo para Fase 2) ---
    if (nombre === "operaciones") {
        area.innerHTML = `
            <div class="dashboard__welcome">
                <h1>Módulo de Operaciones Logísticas</h1>
                <p>Monitoreo de flota, despacho de unidades y asignación de rutas.</p>
            </div>
        `;
        return;
    }

    // --- MÓDULO 3: CLIENTES ---
    if (nombre === "clientes") {
        area.innerHTML = `
            <div class="dashboard__welcome">
                <h1>Gestión de Clientes Corporativos</h1>
                <p>Seguimiento comercial, tarifas personalizadas e historial de servicios.</p>
            </div>
        `;
        return;
    }
}


const obtenerCuentasBancarias = () => {
  const filas = document.querySelectorAll(".fila-cuenta");
  return Array.from(filas)
    .map((fila) => ({
      banco: fila.querySelector(".sel-banco").value,
      moneda: fila.querySelector(".sel-moneda").value,
      nro_cuenta: fila.querySelector(".input-cuenta").value,
      cci: fila.querySelector(".input-cci").value,
    }))
    .filter((c) => c.nro_cuenta.trim() !== "");
};

// 1. Función Helper para capturar el personal de contacto
const obtenerPersonalContacto = () => {
  const filas = document.querySelectorAll(".fila-personal");
  return Array.from(filas)
    .map((fila) => ({
      nombre: fila.querySelector(".input-per-nombre").value,
      puesto: fila.querySelector(".sel-per-puesto").value,
      telefono: fila.querySelector(".input-per-tel").value,
    }))
    .filter((p) => p.nombre.trim() !== "");
};

async function guardarEntidad(event) {
  event.preventDefault();

  const tipos = Array.from(
    document.querySelectorAll('input[name="tipo"]:checked'),
  ).map((cb) => cb.value);

  if (tipos.length === 0) return alert("Seleccione si es Cliente o Proveedor");

  // AQUÍ USAS LA FUNCIÓN DE ARRIBA:
  const cuentas = obtenerCuentasBancarias();
  const personal = obtenerPersonalContacto();

  const datos = {
    documento: document.getElementById("ent_doc")?.value || "",
    razon_social: document.getElementById("ent_nombre")?.value || "",
    tipo: tipos,
    telefono_contacto: document.getElementById("ent_tel")?.value || "",
    email_cobranza_pagos: document.getElementById("ent_email")?.value || "",
    direccion_fiscal: document.getElementById("ent_direccion")?.value || "",
    dias_credito: document.getElementById("ent_credito")?.value || 0,
    cuenta_detraccion: document.getElementById("ent_detraccion")?.value || "",
    cuentas_bancarias: cuentas,
    personal_contacto: personal, // ➔ Se envía limpio a MongoDB Atlas
  };

  console.log("Enviando estos datos a Atlas:", datos);

  try {
    const respuesta = await fetch("/api/entidades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });

    const resultado = await respuesta.json();

    if (respuesta.ok) {
      alert("✅ Entidad guardada correctamente");
      event.target.reset(); // Limpia el formulario
    } else {
      alert("❌ Error: " + resultado.mensaje);
    }
  } catch (error) {
    console.error("Error al guardar entidad:", error);
  }

  // 3. Función dinámica para clonar las filas de personal
  function agregarFilaPersonal() {
    const contenedor = document.getElementById("contenedor-personal");
    const nuevaFila = contenedor
      .querySelector(".fila-personal")
      .cloneNode(true);
    // Limpiamos los textos de la nueva fila clonada
    nuevaFila.querySelector(".input-per-nombre").value = "";
    nuevaFila.querySelector(".input-per-tel").value = "";
    contenedor.appendChild(nuevaFila);
  }
}

// Simulación de búsqueda SUNAT (Para que no dé error al clickear)
function consultarSunat() {
  const doc = document.getElementById("ent_doc").value;
  if (doc.length === 11) {
    alert("Buscando RUC " + doc + " en SUNAT...");
    // Aquí conectarás luego con tu API de SUNAT
  } else {
    alert("Ingrese un RUC de 11 dígitos");
  }
}


// Agrega esto en la línea 351 de tu archivo public/main.js
async function cargarTablaEntidades() {
    const tbody = document.getElementById("tabla-entidades-body");
    if (!tbody) return; // Si la tabla no está renderizada, no hace nada

    try {
        const respuesta = await fetch("/api/entidades");
        const entidades = await respuesta.json();

        if (!respuesta.ok) throw new Error(entidades.mensaje);

        if (entidades.length === 0) {
            tbody.innerHTML = `
                <tr class="maestro-listado__row">
                    <td colspan="5" class="maestro-listado__td" style="text-align: center; color: var(--text-muted);">
                        No hay registros almacenados.
                    </td>
                </tr>`;
            return;
        }

        // Limpia el "Cargando..." e inyecta los registros que tienes en Atlas
        tbody.innerHTML = entidades.map(ent => `
            <tr class="maestro-listado__row">
                <td class="maestro-listado__td" data-label="Documento"><strong>${ent.documento}</strong></td>
                <td class="maestro-listado__td" data-label="Razón Social">${ent.razon_social}</td>
                <td class="maestro-listado__td" data-label="Tipo">
                    ${ent.tipo.map(t => `<span class="maestro-listado__badge maestro-listado__badge--${t.toLowerCase()}">${t}</span>`).join(' ')}
                </td>
                <td class="maestro-listado__td" data-label="Dirección">${ent.direccion_fiscal || '---'}</td>
                <td class="maestro-listado__td" data-label="Acciones">
                    <div class="maestro-listado__actions">
                        <button type="button" class="maestro-listado__btn-action" onclick="editarEntidad('${ent._id}')" title="Editar">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button type="button" class="maestro-listado__btn-action" onclick="eliminarEntidad('${ent._id}')" title="Eliminar">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');

    } catch (error) {
        console.error("Error al cargar la tabla:", error);
        tbody.innerHTML = `
            <tr class="maestro-listado__row">
                <td colspan="5" class="maestro-listado__td" style="text-align: center; color: #f87171;">
                    ❌ Error al conectar con la lista.
                </td>
            </tr>`;
    }
}

// Deja estas funciones vacías abajo para que los botones de la tabla no te den error al hacerles clic
function editarEntidad(id) {
    alert("ID seleccionado para editar: " + id);
}

// Función para eliminar un registro desde la tabla
async function eliminarEntidad(id) {
    if (!confirm("⚠️ ¿Estás seguro de que deseas eliminar este registro?")) return;

    try {
        const respuesta = await fetch(`/api/entidades/${id}`, {
            method: "DELETE"
        });
        
        const resultado = await respuesta.json();

        if (respuesta.ok) {
            alert(resultado.mensaje);
            cargarTablaEntidades(); // Refresca la tabla automáticamente para que desaparezca la fila
        } else {
            alert("❌ Error: " + resultado.mensaje);
        }
    } catch (error) {
        console.error("Error al eliminar:", error);
        alert("❌ Error de comunicación con el servidor");
    }
}


// BORRAR ESTO ANTES DE PUBLICAR
// Simula un login exitoso automáticamente al cargar
window.onload = () => {
  renderizarDashboard({ rol: "ADMIN_MASTER" }); // Llama a tu función de dibujo
  mostrarModulo("entidades"); // Opcional: abre un módulo específico de una vez
};
