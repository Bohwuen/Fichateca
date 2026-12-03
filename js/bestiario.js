const URL_API_BESTIARIO = "https://script.google.com/macros/s/AKfycbyJuVKBMg50mvgTBua9r_E_4la-4QV0sLFVBcAQvw_u1AQ40mxTdf8UltGgFDSYs3Ng/exec";
const URL_API_HECHIZOS_BESTIARIO = "https://script.google.com/macros/s/AKfycbzR0Vgu9PFm3WiLDbQtIboWnvvw8-X1XS2cQoDzSmibOwh38f_FSe-OBT_7gg2FrI7V/exec";
const URL_API_OBJETOS_BESTIARIO = "https://script.google.com/macros/s/AKfycbzfsNTRUTwkDpGyjVKH3QFibVSUkyRiVd1LsZJ_m1t59jLAS2ApGgf4LN-_sFxES4mY-g/exec";

const ResistenciasBestiario = [
    { id: "res_fisica", nombre: "Física" },
    { id: "res_arcana", nombre: "Arcana" },
    { id: "res_fuego", nombre: "Fuego" },
    { id: "res_frio", nombre: "Frío" },
    { id: "res_vil", nombre: "Vil" },
    { id: "res_sombra", nombre: "Sombra" },
    { id: "res_naturaleza", nombre: "Naturaleza" },
    { id: "res_luz", nombre: "Luz" }
];

function normalizarBusquedaBestiario(Texto) {
    return String(Texto || "")
        .toLocaleLowerCase("es")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
}

function cargarJSONPBestiario(URL, NombrePropiedad, PrefijoCallback) {
    return new Promise(function (Resolver, Rechazar) {
        const Callback = PrefijoCallback + "_" + Date.now() + "_" +
            Math.random().toString(36).slice(2);
        const Script = document.createElement("script");
        let Respondido = false;
        let Temporizador;

        function finalizar(Error, Datos) {
            if (Respondido) return;
            Respondido = true;
            clearTimeout(Temporizador);
            delete window[Callback];
            Script.remove();
            if (Error) Rechazar(Error);
            else Resolver(Datos);
        }

        window[Callback] = function (Respuesta) {
            if (!Respuesta || Respuesta.ok !== true ||
                !Array.isArray(Respuesta[NombrePropiedad])) {
                finalizar(new Error(
                    Respuesta && Respuesta.error
                        ? Respuesta.error
                        : "Google Sheets devolvió una respuesta no válida."
                ));
                return;
            }
            finalizar(null, Respuesta[NombrePropiedad]);
        };

        Script.onerror = function () {
            finalizar(new Error("No se pudo conectar con Google Apps Script."));
        };
        const Separador = URL.indexOf("?") === -1 ? "?" : "&";
        Script.src = URL + Separador + "callback=" + encodeURIComponent(Callback);
        Temporizador = setTimeout(function () {
            finalizar(new Error("Google Apps Script no respondió a tiempo."));
        }, 20000);
        document.head.appendChild(Script);
    });
}

function obtenerCriaturasBestiario() {
    if (!URL_API_BESTIARIO || URL_API_BESTIARIO === "PENDIENTE_DE_DESPLIEGUE") {
        return Promise.reject(new Error(
            "Falta configurar la URL del Apps Script del bestiario."
        ));
    }
    return cargarJSONPBestiario(
        URL_API_BESTIARIO + "?action=list",
        "criaturas",
        "recibirCriaturas"
    );
}

function obtenerCatalogoHechizosBestiario() {
    return cargarJSONPBestiario(
        URL_API_HECHIZOS_BESTIARIO,
        "hechizos",
        "recibirHechizosBestiario"
    );
}

function obtenerCatalogoObjetosBestiario() {
    const Tipos = ["objeto", "armadura", "arma"];
    return Promise.all(Tipos.map(function (Tipo) {
        return cargarJSONPBestiario(
            URL_API_OBJETOS_BESTIARIO + "?tipo=" + encodeURIComponent(Tipo),
            "objetos",
            "recibirObjetosSaque"
        ).then(function (Registros) {
            return Registros.map(function (Registro) {
                return normalizarObjetoBestiario(Registro, Tipo);
            }).filter(Boolean);
        });
    })).then(function (Grupos) {
        return Grupos.reduce(function (Todos, Grupo) {
            return Todos.concat(Grupo);
        }, []).sort(function (A, B) {
            return A.nombre.localeCompare(B.nombre, "es");
        });
    });
}

function normalizarObjetoBestiario(Registro, Tipo) {
    if (!Registro || typeof Registro !== "object") return null;

    const Campos = {};
    Object.keys(Registro).forEach(function (Clave) {
        const ClaveNormalizada = Clave.trim().toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]/g, "");
        Campos[ClaveNormalizada] = Registro[Clave];
    });
    const Nombre = String(Campos.nombre || "").trim();
    if (!Nombre) return null;
    const PesoTexto = String(Campos.peso == null ? "" : Campos.peso)
        .trim()
        .replace(",", ".");
    const Peso = PesoTexto === "" ? NaN : Number(PesoTexto);

    return {
        nombre: Nombre,
        tipo: Tipo,
        calidad: String(Campos.calidad || "").trim(),
        creador: String(Campos.creador || "").trim(),
        peso: Number.isFinite(Peso) ? Peso : null,
        tooltipIzq: String(Campos.tooltipizq || "").trim(),
        tooltipDer: String(Campos.tooltipder || "").trim(),
        efectos: String(Campos.efectos || "").trim(),
        descripcion: String(Campos.descripcion || "").trim()
    };
}

function normalizarHechizoBestiario(Registro, Escuelas, Rangos) {
    if (!Registro || typeof Registro !== "object") return null;

    const Campos = {};
    Object.keys(Registro).forEach(function (Clave) {
        const ClaveNormalizada = Clave.trim().toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]/g, "");
        Campos[ClaveNormalizada] = Registro[Clave];
    });

    const Nombre = String(Campos.nombre || Campos.name || "").trim();
    if (!Nombre) return null;

    const ValorEscuela = String(Campos.escuela || Campos.escuelaid || "").trim();
    const Escuela = Escuelas.find(function (Elemento) {
        return Elemento.id === ValorEscuela ||
            normalizarBusquedaBestiario(Elemento.nombre) ===
                normalizarBusquedaBestiario(ValorEscuela);
    });
    const ValorRango = String(
        Campos.rango || Campos.rangoid || Campos.requisito || ""
    ).trim();
    const Rango = Rangos.find(function (Elemento) {
        return Elemento.id === ValorRango ||
            normalizarBusquedaBestiario(Elemento.nombre) ===
                normalizarBusquedaBestiario(ValorRango);
    });
    const CategoriaOriginal = String(Campos.categoria || Campos.tipo || "").toLowerCase();
    const TipoEscuela = Escuela
        ? Escuela.tipo
        : (CategoriaOriginal.includes("marcial") ||
            CategoriaOriginal.includes("facultad") ||
            CategoriaOriginal.includes("habilidad") ? "marcial" : "magica");
    const CosteOriginal = Campos.costetotal !== undefined && Campos.costetotal !== null
        ? Campos.costetotal
        : (Campos.coste !== undefined && Campos.coste !== null ? Campos.coste : "");
    const CosteTexto = String(CosteOriginal).trim().replace(",", ".");
    const CosteNumero = CosteTexto === "" ? NaN : Number(CosteTexto);
    const Hechizo = {
        nombre: Nombre,
        tipoEscuela: TipoEscuela,
        etiquetaTipo: TipoEscuela === "marcial" ? "Facultad" : "Conjuro",
        escuela: Escuela ? Escuela.nombre : ValorEscuela,
        rango: Rango ? Rango.nombre : ValorRango,
        coste: Number.isFinite(CosteNumero) ? Math.abs(CosteNumero) : null,
        efectos: String(Campos.efectos || Campos.efectostexto || "").trim(),
        descripcion: String(Campos.descripcion || "").trim(),
        macro: String(Campos.macro || Campos.macroparajuego || "").trim(),
        creador: String(Campos.creador || "").trim()
    };
    Hechizo.clave = normalizarBusquedaBestiario([
        Hechizo.tipoEscuela, Hechizo.nombre, Hechizo.escuela,
        Hechizo.rango, Hechizo.creador, Hechizo.efectos
    ].join("|"));
    return Hechizo;
}

async function guardarCriaturaBestiario(Criatura) {
    if (!URL_API_BESTIARIO || URL_API_BESTIARIO === "PENDIENTE_DE_DESPLIEGUE") {
        throw new Error("Falta configurar la URL del Apps Script del bestiario.");
    }

    const Respuesta = await fetch(URL_API_BESTIARIO, {
        method: "POST",
        body: JSON.stringify({ action: "save", criatura: Criatura }),
        headers: { "Content-Type": "text/plain;charset=utf-8" }
    });
    if (!Respuesta.ok) {
        throw new Error("Google Sheets respondió con el estado " + Respuesta.status + ".");
    }

    let Resultado;
    try {
        Resultado = await Respuesta.json();
    } catch (Error) {
        throw new Error("Google Sheets devolvió una respuesta de guardado no válida.");
    }
    if (!Resultado || Resultado.ok !== true || !Resultado.id) {
        throw new Error(Resultado && Resultado.error
            ? Resultado.error
            : "Google Sheets no pudo guardar la criatura.");
    }
    Criatura.id = Resultado.id;
    return Resultado.id;
}
