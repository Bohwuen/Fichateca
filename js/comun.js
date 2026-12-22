/* =========================================================
   FICHATECA - Utilidades comunes
   ========================================================= */


// -----------------------------------------------------------
// AUTENTICACIÓN REAL (Google Apps Script)
// -----------------------------------------------------------

const URL_API_AUTENTICACION = "https://script.google.com/macros/s/AKfycbxoSVZeRW_MrbNUZ0DOm6SoWfDuoCKQx4bMbF4B5sgZsIDmrPjLuauSAU7a1-pH-gsNzw/exec";

const ClaveSesion = "fichateca_sesion";

// -----------------------------------------------------------
// OBTENER SESIÓN
// -----------------------------------------------------------

function obtenerSesion() {
    try {
        return JSON.parse(localStorage.getItem(ClaveSesion));
    } catch (Error) {
        return null;
    }
}

function obtenerUsuario() {
    const Sesion = obtenerSesion();
    return Sesion ? Sesion.usuario : null;
}

function obtenerRol() {
    const Sesion = obtenerSesion();
    return Sesion ? Sesion.rol : null;
}

// -----------------------------------------------------------
// COMUNICACIÓN CON GOOGLE APPS SCRIPT
// -----------------------------------------------------------

async function enviarSolicitudAPI(Accion, Datos = {}) {

    const Respuesta = await fetch(URL_API_AUTENTICACION, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify({
            accion: Accion,
            ...Datos
        })
    });

    const Resultado = await Respuesta.json();

    if (!Resultado.ok) {
        throw new Error(Resultado.error || "Error de autenticación.");
    }

    return Resultado;
}

// -----------------------------------------------------------
// REGISTRAR CUENTA
// -----------------------------------------------------------

async function registrarCuenta(Nombre, Password) {

    return await enviarSolicitudAPI("registro", {
        usuario: Nombre,
        password: Password
    });
}

// -----------------------------------------------------------
// INICIAR SESIÓN
// -----------------------------------------------------------



async function iniciarSesion(Nombre, Password) {

    const Resultado = await enviarSolicitudAPI("login", {
        usuario: Nombre,
        password: Password
    });

    const Sesion = {
        token: Resultado.token,
        id: Resultado.id,
        usuario: Resultado.usuario,
        rol: Resultado.rol,
        caducidad: Resultado.caducidad
    };

    localStorage.setItem(
        ClaveSesion,
        JSON.stringify(Sesion)
    );

    return Resultado;
}

// -----------------------------------------------------------
// VALIDAR SESIÓN CON EL SERVIDOR
// -----------------------------------------------------------

async function validarSesion() {

    const Sesion = obtenerSesion();

    if (!Sesion || !Sesion.token) {
        return false;
    }

    try {
        const Resultado = await enviarSolicitudAPI("validar", {
            token: Sesion.token
        });

        Sesion.usuario = Resultado.usuario;
        Sesion.rol = Resultado.rol;

        localStorage.setItem(
            ClaveSesion,
            JSON.stringify(Sesion)
        );

        return true;

    } catch (Error) {
        localStorage.removeItem(ClaveSesion);
        return false;
    }
}

// -----------------------------------------------------------
// CERRAR SESIÓN
// -----------------------------------------------------------

async function cerrarSesion() {

    const Sesion = obtenerSesion();

    try {
        if (Sesion && Sesion.token) {
            await enviarSolicitudAPI("logout", {
                token: Sesion.token
            });
        }
    } finally {
        localStorage.removeItem(ClaveSesion);
    }
}

// -----------------------------------------------------------
// EXIGIR SESIÓN
// -----------------------------------------------------------

async function exigirSesion(RutaLogin = "login/signin.html") {

    const Valida = await validarSesion();

    if (!Valida) {
        window.location.href = RutaLogin;
        return false;
    }

    return true;
}

/**
 * Calcula la ruta base correcta para la página actual.
 * Ejemplos:
 *  - /Fichateca/index.html -> ""
 *  - /Fichateca/usuario/ficha/ficha.html -> "../../"
 *  - /Fichateca/objetos/crear.html -> "../"
 */
function obtenerRutaBase() {
    const pathname = window.location.pathname.replace(/\/+$/, "");
    const repoRoot = "/Fichateca";

    if (!pathname.includes(repoRoot)) return "";

    const restante = pathname.slice(repoRoot.length + 1); // quita /Fichateca/
    const partes = restante ? restante.split("/").filter(Boolean) : [];
    const nivel = partes.length > 0 && partes[partes.length - 1] !== "index.html" ? partes.length : partes.length - 1;

    return "../".repeat(Math.max(0, nivel));
}

/**
 * Comprueba si hay sesión. Si no la hay, redirige a login.
 * @param {string} rutaLogin - ruta relativa al signin (por defecto login/signin.html)
 */
function exigirSesion(RutaLogin = "login/signin.html") {
    if (!obtenerUsuario()) {
        window.location.href = RutaLogin;
    }
}

// -----------------------------------------------------------
// BARRA DE SESIÓN (login / nombre usuario)
// -----------------------------------------------------------

/**
 * Rellena el elemento con id="barra-sesion" con:
 *  - "Inicia sesión" si no hay usuario
 *  - Nombre + botón cerrar sesión si lo hay
 * @param {string} rutaBase - prefijo relativo a la raíz del proyecto ("" en raíz, "../" en subcarpetas)
 */

function pintarBarraSesion(RutaBase = obtenerRutaBase()) {

    const Cont = document.getElementById("barra-sesion");
    if (!Cont) return;

    const Usuario = obtenerUsuario();

    if (Usuario) {

        Cont.innerHTML =
            `<span>Hola, <a href="${RutaBase}usuario/perfil.html">${escapar(Usuario)}</a></span>` +
            `<a href="#" id="btn-cerrar-sesion">Cerrar sesión</a>`;

        document.getElementById("btn-cerrar-sesion")
            .addEventListener("click", async (Evento) => {

                Evento.preventDefault();

                try {
                    await cerrarSesion();
                } finally {
                    window.location.href = RutaBase + "index.html";
                }
            });

    } else {

        Cont.innerHTML =
            `<a href="${RutaBase}login/signin.html">Inicia sesión</a>`;
    }
}


// -----------------------------------------------------------
// NAVEGACIÓN
// -----------------------------------------------------------

/**
 * Genera el menú principal y lo inserta en el elemento con id="nav-principal".
 * @param {string} rutaBase - prefijo relativo a la raíz ("" o "../" etc.)
 * @param {string} activo - id de la sección activa: 'inicio' | 'manual' | 'addon' | 'foro'
 */
function pintarMenu(RutaBase = obtenerRutaBase(), Activo = "") {
    const Cont = document.getElementById("nav-principal");
    if (!Cont) return;

    const Enlaces = [
        { id: "inicio", texto: "Inicio", href: RutaBase + "index.html" },
        { id: "manual", texto: "Manual", href: RutaBase + "manual/index.html" },
        { id: "addon", texto: "Addon", href: RutaBase + "addon/index.html" },
        { id: "foro", texto: "Foro", href: RutaBase + "foro/index.html" }
    ];

    const Html =
        `<ul>` +
        Enlaces.map(Enlace =>
            `<li><a href="${Enlace.href}"${Enlace.id === Activo ? ' class="activo"' : ''}>${Enlace.texto}</a></li>`
        ).join("") +
        `</ul>`;

    Cont.innerHTML = Html;
}

// -----------------------------------------------------------
// UTILIDADES
// -----------------------------------------------------------

/**
 * Crea un elemento HTML con atributos y contenido.
 */
function crear(Tag, Atributos = {}, Contenido = "") {
    const Elemento = document.createElement(Tag);
    for (const Clave in Atributos) {
        if (Clave === "clase") Elemento.className = Atributos[Clave];
        else Elemento.setAttribute(Clave, Atributos[Clave]);
    }
    if (Contenido) Elemento.innerHTML = Contenido;
    return Elemento;
}

/**
 * Escapa HTML para evitar inyección al pintar texto de usuario.
 */
function escapar(Texto) {
    return String(Texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

// -----------------------------------------------------------
// MODAL DE PDFs (solo se activa si la página tiene el modal)
// -----------------------------------------------------------
function enlazarModalPdf() {
    const modal = document.getElementById("modal-pdf");
    const iframe = document.getElementById("modal-iframe");
    const tituloModal = document.getElementById("modal-titulo");
    const btnCerrarModal = document.getElementById("btn-cerrar-modal");

    if (!modal || !iframe) return;

    document.querySelectorAll(".btn-guia").forEach(btn => {
        btn.addEventListener("click", () => {
            const ruta = btn.dataset.pdf;
            const titulo = btn.textContent.trim();
            if (tituloModal) tituloModal.textContent = titulo;
            iframe.src = ruta;
            modal.showModal();
        });
    });

    if (btnCerrarModal) {
        btnCerrarModal.addEventListener("click", () => {
            iframe.src = "";
            modal.close();
        });
    }

    modal.addEventListener("click", (e) => {
        if (e.target === modal) {
            iframe.src = "";
            modal.close();
        }
    });
}

// Llamar automáticamente cuando el DOM esté listo
document.addEventListener("DOMContentLoaded", enlazarModalPdf);

// ---------------------------------------------------
// NORMALIZACIÓN DE NOMBRES
// ---------------------------------------------------
function normalizarNombre(Texto) {
    return Texto
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "");
}

function bonoDeColumna(NombreColumna, Bonos) {
    if (!NombreColumna || !Bonos) return 0;
    const Buscado = normalizarNombre(NombreColumna);
    for (const Clave in Bonos) {
        if (normalizarNombre(Clave) === Buscado) {
            return Number(Bonos[Clave]) || 0;
        }
    }
    return 0;
}

function humanizarColumna(Texto) {
    if (!Texto) return "";
    const Correcciones = {
        "subterfugio": "Engañar"
    };
    const Base = String(Texto)
        .replace(/_/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/\b\w/g, Letra => Letra.toUpperCase());
    return Correcciones[Base.toLowerCase()] || Base;
}