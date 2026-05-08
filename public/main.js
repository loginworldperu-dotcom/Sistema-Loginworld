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
            body: JSON.stringify(datos)
        });

        console.log("3. Respuesta recibida del servidor, status:", respuesta.status); // <-- Check 3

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
        <div class="dashboard-container">
            <aside class="sidebar">
                <div class="brand">
                    <h2>LOGISTICS<span>PRO</span></h2>
                </div>
                <nav class="menu-nav">
                    <button onclick="mostrarModulo('operaciones')">🚚 Operaciones</button>
                    <button onclick="mostrarModulo('clientes')">👥 Clientes</button>
                    <button class="btn-logout" onclick="location.reload()">🔒 Salir</button>
                </nav>
            </aside>
            <main class="main-content">
                <header class="top-bar">
                    <p>Usuario: <strong>${usuario.rol}</strong></p>
                </header>
                <section id="area-trabajo">
                    <h1>Panel de Control Ejecutivo</h1>
                    <p>Bienvenido al sistema de gestión de carga.</p>
                </section>
            </main>
        </div>
    `;
}

// Añade o actualiza esta función en tu main.js
function mostrarModulo(nombre) {
    const area = document.getElementById('area-trabajo');
    
    if(nombre === 'operaciones') {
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

