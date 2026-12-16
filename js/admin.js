
/* =========================================================
   FICHATECA - Administración
   ========================================================= */

document.addEventListener("DOMContentLoaded", iniciarAdministracion);

async function iniciarAdministracion() {
    const Contenedor = document.getElementById("contenedorFichas");
    const Mensaje = document.getElementById("mensaje");

    try {
        const Sesion = obtenerSesion();

        if (!Sesion || !Sesion.token) {
            throw new Error("Debes iniciar sesión para acceder a esta página.");
        }

        if (String(Sesion.rol).toLowerCase() !== "admin") {
            throw new Error("No tienes permisos de administrador.");
        }

        Contenedor.innerHTML = "<p>Cargando fichas...</p>";

        const [Fichas, Usuarios] = await Promise.all([
            obtenerFichasAdministracion(),
            obtenerUsuariosAdministracion()
        ]);

        mostrarFichasAdministracion(Fichas, Usuarios);

    } catch (Error) {
        Mensaje.textContent = Error.message;
        Contenedor.innerHTML = "";
    }
}

function mostrarFichasAdministracion(Fichas, Usuarios) {
    const Contenedor = document.getElementById("contenedorFichas");

    Contenedor.innerHTML = "";

    if (!Fichas.length) {
        Contenedor.innerHTML = "<p>No hay fichas registradas.</p>";
        return;
    }

    const Tabla = document.createElement("table");
    Tabla.className = "tabla-administracion";

    const Cabecera = document.createElement("thead");
    Cabecera.innerHTML = `
        <tr>
            <th>Personaje</th>
            <th>ID</th>
            <th>Propietario</th>
            <th>Acción</th>
        </tr>
    `;

    Tabla.appendChild(Cabecera);

    const Cuerpo = document.createElement("tbody");

    Fichas.forEach(Ficha => {
        const Fila = document.createElement("tr");

        const Nombre = [
            Ficha.nombre || "",
            Ficha.apellidos || ""
        ].filter(Boolean).join(" ") || "Sin nombre";

        const CeldaNombre = document.createElement("td");
        CeldaNombre.textContent = Nombre;

        const CeldaId = document.createElement("td");
        CeldaId.textContent = Ficha.id || "";

        const CeldaPropietario = document.createElement("td");
        const Selector = document.createElement("select");

        const OpcionVacia = document.createElement("option");
        OpcionVacia.value = "";
        OpcionVacia.textContent = "Sin propietario";
        Selector.appendChild(OpcionVacia);

        Usuarios.forEach(Usuario => {
            if (String(Usuario.estado).toLowerCase() !== "activo") {
                return;
            }

            const Opcion = document.createElement("option");
            Opcion.value = Usuario.id;
            Opcion.textContent = Usuario.usuario;
            Selector.appendChild(Opcion);
        });

        Selector.value = Ficha.propietarioId || "";

        CeldaPropietario.appendChild(Selector);

        const CeldaAccion = document.createElement("td");
        const Boton = document.createElement("button");

        Boton.type = "button";
        Boton.textContent = "Guardar";

        Boton.addEventListener("click", async function() {
            Boton.disabled = true;
            Boton.textContent = "Guardando...";

            try {
                await asignarPropietarioFicha(
                    Ficha.id,
                    Selector.value
                );

                Ficha.propietarioId = Selector.value;

                Boton.textContent = "Guardado";

            } catch (Error) {
                alert(Error.message);
                Boton.textContent = "Guardar";

            } finally {
                Boton.disabled = false;
            }
        });

        CeldaAccion.appendChild(Boton);

        Fila.append(
            CeldaNombre,
            CeldaId,
            CeldaPropietario,
            CeldaAccion
        );

        Cuerpo.appendChild(Fila);
    });

    Tabla.appendChild(Cuerpo);
    Contenedor.appendChild(Tabla);
}
