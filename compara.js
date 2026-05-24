if (nombre === "entidades") {
  area.innerHTML = `
    <div class="modulo-vendedor">
      <header class="modulo-header">
        <h2>MAESTRO DE ENTIDADES</h2>
        <p>Fase 1: Configuración Estructurada</p>
      </header>

      <form id="form-entidad" class="form-ejecutivo" onsubmit="guardarEntidad(event)">
        
        <!-- BLOQUE SUPERIOR: DATOS EXCLUSIVOS DE LA EMPRESA -->
        <div class="form-grid-main">
          <div class="field-container">
            <label>Nombre / Razón Social</label>
            <input type="text" id="ent_nombre" placeholder="LOGISTC WORLD S.A.C." required />
          </div>
          <div class="field-container">
            <label>Dirección Fiscal</label>
            <input type="text" id="ent_direccion" placeholder="Av. Principal 123..." required />
          </div>
          <div class="field-container">
            <label>RUC / DNI</label>
            <div class="input-group-api">
              <input type="text" id="ent_doc" placeholder="20XXXXXXXXX" maxlength="11" required />
              <button type="button" onclick="consultarSunat()" class="btn-api-search">BUSCAR</button>
            </div>
          </div>
          <div class="field-container">
            <label>Tipo de Entidad</label>
            <div class="checkbox-row">
              <label><input type="checkbox" name="tipo" value="CLIENTE"> Cliente</label>
              <label><input type="checkbox" name="tipo" value="PROVEEDOR"> Proveedor</label>
            </div>
          </div>
        </div>

        <!-- TABLA 1: PERSONAL DE CONTACTO CENTRALIZADO -->
        <div class="container-cuentas-pro">
          <span class="titulo-subseccion-pro">Personal de Contacto Asignado</span>
          <div class="tabla-personal-header">
            <span>Nombre Completo</span>
            <span>Puesto / Cargo</span>
            <span>Teléfono</span>
            <span>Email</span>
          </div>
          <div id="contenedor-personal">
            <div class="fila-personal">
              <input type="text" class="input-per-nombre" placeholder="Ej: Juan Pérez" required />
              <select class="sel-per-puesto">
                <option value="VENDEDOR">Vendedor</option>
                <option value="COORDINADOR">Coordinador</option>
                <option value="CONTABILIDAD">Contabilidad</option>
              </select>
              <input type="text" class="input-per-tel" placeholder="Ej: 999888777" required />
              <input type="email" class="input-per-email" placeholder="ejemplo@correo.com" required />
            </div>
          </div>
          <button type="button" class="btn-link-naranja-pro" onclick="agregarFilaPersonal()">+ Agregar Contacto</button>
        </div>

        <!-- TABLA 2: CUENTAS BANCARIAS OPERATIVAS -->
        <div class="container-cuentas-pro" style="margin-top: 20px;">
          <span class="titulo-subseccion-pro">Cuentas Bancarias Operativas</span>
          <div class="tabla-cuentas-header">
            <span>Banco</span>
            <span>Moneda</span>
            <span>Cuenta</span>
            <span>CCI</span>
          </div>
          <div id="contenedor-cuentas">
            <div class="fila-cuenta">
              <select class="sel-banco"><option value="BCP">BCP</option><option value="BBVA">BBVA</option><option value="INTERBANK">IBK</option></select>
              <select class="sel-moneda"><option value="PEN">Soles</option><option value="USD">Dólares</option></select>
              <input type="text" class="input-cuenta" placeholder="N° Cuenta" required />
              <input type="text" class="input-cci" placeholder="CCI Interbancario" required />
            </div>
          </div>
          <button type="button" class="btn-link-naranja-pro" onclick="agregarFilaCuenta()">+ Agregar Cuenta</button>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn-guardar-pro">GUARDAR REGISTRO</button>
        </div>
      </form>
    </div>
  `;
}
