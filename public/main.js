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
  const body = document.getElementById("body-principal");
  if (!body) return console.error("No se encontró el ID body-principal");

  body.innerHTML = `
        <div class="dashboard-container">

             <!-- BOTÓN HAMBURGUESA (Solo visible en celular) -->
             <button class="btn-hamburguesa" onclick="document.getElementById('sidebar').classList.toggle('active')">
                <i class="fas fa-bars"></i>
            </button>

            <!-- SIDEBAR: Sólido y Elegante -->
            <aside class="sidebar" id="sidebar">
                <div class="brand">
                    <h2>LOGISTICS<span>PRO</span></h2>
                </div>
                <nav class="menu-nav">
                    <button onclick="mostrarModulo('entidades')">
                        <i class="fas fa-building"></i> <span>Entidades</span>
                    </button>
                    <button onclick="mostrarModulo('operaciones')">
                        <i class="fas fa-truck-moving"></i> <span>Operaciones</span>
                    </button>
                    <button onclick="mostrarModulo('clientes')">
                        <i class="fas fa-users"></i> <span>Clientes</span>
                    </button>
                    <button class="btn-logout" onclick="location.reload()">
                        <i class="fas fa-power-off"></i> <span>Salir</span>
                    </button>
                </nav>
            </aside>

            <!-- CONTENIDO PRINCIPAL -->
            <main class="main-content">
                <header class="top-bar">
                    <div class="user-info">
                        <i class="fas fa-user-circle"></i>
                        <p>Usuario: <strong>${usuario.rol}</strong></p>
                    </div>
                </header>
                
                <section id="area-trabajo">
                    <div class="welcome-screen">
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
  const area = document.getElementById("area-trabajo");

  if (window.innerWidth <= 850) {
    const sidebar = document.getElementById('sidebar');
        document.getElementById('sidebar').classList.remove('active');
    }

  // Dentro de tu función mostrarModulo en main.js:
  if (nombre === "entidades") {
    area.innerHTML = `
    <div class="modulo-vendedor">
      <header class="modulo-header">
        <h2>ENTIDADES</h2>
        <p>Registro y Configuración de Clientes y Proveedores</p>
      </header>

      <!-- AQUÍ AGREGAMOS LA CLASE form-ejecutivo -->
      <form id="form-entidad" class="form-ejecutivo" onsubmit="guardarEntidad(event)">
        <div class="form-grid-main">
          
          <!-- COLUMNA 1 -->

         <div class="col-form">
            <div class=item>
              <label>RUC / DNI</label>
              <div class="input-group-api">
                <input type="text" id="ent_doc" placeholder="20XXXXXXXXX" maxlength="11" minlength="11" oninput="this.value = this.value.replace(/[^0-9]/g, '')" required />
                <button type="button" onclick="consultarSunat()" class="btn-api-search">BUSCAR</button>
              </div>
            </div>

          <div class=item>
            <label>Razón Social</label>
            <input type="text" id="ent_nombre" placeholder="LOGISTC WORLD S.A.C." required />
          </div>

          <div class=item>
            <label>Dirección Fiscal</label>
            <input type="text" id="ent_direccion" placeholder="Av. Principal 123..." required />
          </div>
            
          <div class=item>
            <label>Persona de Contacto</label>
            <input type="text" id="ent_contacto_nom" placeholder="Nombre del contacto" />
        </div>

        </div>

          <!-- COLUMNA 2 -->

          <div class="col-form">
            <div class=item>
                 <label>TIPO DE ENTIDAD</label>
                <div class="checkbox-row">
                    <label><input type="checkbox" name="tipo" value="CLIENTE"> Cliente</label>
                    <label><input type="checkbox" name="tipo" value="PROVEEDOR"> Proveedor</label>
                </div>
           </div>

           <div class=item>
              <label>TELÉFONO DE CONTACTO</label>
              <input type="tel" id="ent_tel" placeholder="999888777" required />
          </div>

           <div class=item>
              <label>CTA DETRACCIÓN (BN)</label>
              <input type="text" id="ent_detraccion" placeholder="00-000-XXXXXX" />
           </div>

            <div class="container-cuentas-pro">
              <span class="titulo-subseccion-pro">Cuentas Bancarias</span>
              <div id="contenedor-cuentas">
                <div class="fila-cuenta">

                  <select class="sel-banco"><option>BCP</option><option>BBVA</option><option>IBK</option></select>
                  
                  <select class="sel-moneda">
                    <option value="PEN">S/</option> <!-- El usuario ve S/ pero el sistema envía PEN -->
                    <option value="USD">$</option>   <!-- El usuario ve $ pero el sistema envía USD -->
                  </select>

                  <input type="text" class="input-cuenta" placeholder="N° Cuenta">
                  <input type="text" class="input-cci" placeholder="CCI Interbancario" required />
                  
                </div>
              </div>
                <button type="button" class="btn-link-naranja-pro" onclick="agregarFilaCuenta()">+ AGREGAR OTRA CUENTA</button>
            </div>
          </div>
        </div>
        <div class="boton-guardar">
            <button type="submit" class="btn-guardar-pro">GUARDAR REGISTRO</button>
        </div>
      </form>
    </div>
  `;
  }

  if (nombre === "operaciones") {
    area.innerHTML = `
            <div class="modulo-header">
                <div>
                    <h2>Operaciones en Tiempo Real</h2>
                    <p style="color: #64748b; font-size: 0.9rem;">Monitoreo de flota y despacho de unidades.</p>
                </div>
                <button class="btn-accion" onclick="abrirFormularioCarga()">+ Despachar Unidad</button>
            </div>
            
            <table class="tabla-logistica">
                <thead>
                    <tr>
                        <th>ID Carga</th>
                        <th>Cliente Corporativo</th>
                        <th>Ruta Logística</th>
                        <th>Estado de Envío</th>
                        <th>Acción</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td><strong>#LOG-8821</strong></td>
                        <td>Inversiones Lima S.A.C</td>
                        <td>Lima <span style="color: #cbd5e1;">➔</span> Trujillo</td>
                        <td><span class="badge ruta">● EN TRÁNSITO</span></td>
                        <td><button style="background:none; border:none; color:var(--accent); cursor:pointer;">Ver Mapa</button></td>
                    </tr>
                    <tr>
                        <td><strong>#LOG-8822</strong></td>
                        <td>AgroIndustrias Norte</td>
                        <td>Callao <span style="color: #cbd5e1;">➔</span> Piura</td>
                        <td><span class="badge ruta">● EN TRÁNSITO</span></td>
                        <td><button style="background:none; border:none; color:var(--accent); cursor:pointer;">Ver Mapa</button></td>
                    </tr>
                </tbody>
            </table>
        `;
  }
}

const obtenerCuentasBancarias = () => {
  const filas = document.querySelectorAll(".fila-cuenta");
  return Array.from(filas)
    .map((fila) => ({
      banco: fila.querySelector(".sel-banco").value,
      moneda: fila.querySelector(".sel-moneda").value,
      nro_cuenta: fila.querySelector(".input-cuenta").value,
      cci: fila.querySelector('.input-cci').value
    }))
    .filter((c) => c.nro_cuenta.trim() !== "");
};

async function guardarEntidad(event) {
  event.preventDefault();

  const tipos = Array.from(
    document.querySelectorAll('input[name="tipo"]:checked'),
  ).map((cb) => cb.value);

  if (tipos.length === 0) return alert("Seleccione si es Cliente o Proveedor");

  // AQUÍ USAS LA FUNCIÓN DE ARRIBA:
  const cuentas = obtenerCuentasBancarias();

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

// BORRAR ESTO ANTES DE PUBLICAR
// Simula un login exitoso automáticamente al cargar
/* window.onload = () => {
  renderizarDashboard({ rol: "ADMIN_MASTER" }); // Llama a tu función de dibujo
  mostrarModulo("entidades"); // Opcional: abre un módulo específico de una vez
}; */
