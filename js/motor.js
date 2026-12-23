/* =========================================================
   FICHATECA - Motor de reglas
   ========================================================= */

// -----------------------------------------------------------
// RUTAS DE CSVs
// -----------------------------------------------------------
const RutasCsv = {
    razas:                "datos/razas.csv",
    subrazas:             "datos/subrazas.csv",
    clases:               "datos/clases.csv",
    demonios:             "datos/demonios.csv",
    transformaciones:     "datos/transformaciones.csv",
    bonosRaciales:        "datos/bonos_raciales.csv",
    bonosClase:           "datos/bonos_clase.csv",
    bonosTransformacion:  "datos/bonos_transformacion.csv",
    racialesEspeciales:   "datos/raciales_especiales.csv",
    magias:               "datos/magias.csv",
    escuelas:             "datos/escuelas.csv",
    armasHabilidades:     "datos/armas_habilidades.csv",
    profesiones:          "datos/profesiones.csv",
    conocimientos:        "datos/conocimientos.csv",
    armas:                "datos/armas.csv",
    calidadesObjeto:      "datos/calidades_objeto.csv",
    tiposObjeto:          "datos/tipos_objeto.csv",
    materialesArmadura:   "datos/materiales_armadura.csv",
    casillasArmadura:     "datos/casillas_armadura.csv",
    complementosArmadura: "datos/complementos_armadura.csv",
    rangosHechizo:        "datos/rangos_hechizo.csv",
    skillsDicemaster:     "datos/skills_dicemaster.csv",
    requisitos:           "datos/requisitos.csv",

    // Efectos (nombres nuevos)
    efectosObjetos:       "datos/efectos_objetos.csv",
    efectosArmas:         "datos/efectos_armas.csv",
    efectosArmaduras:     "datos/efectos_armaduras.csv",
    efectosHechizos:      "datos/efectos_hechizos.csv",
    buffsDebuffs:         "datos/buffs_debuffs.csv",
    costesDado:           "datos/costes_dado.csv",
};

// -----------------------------------------------------------
// COSTES (constantes del sistema)
// -----------------------------------------------------------
const Costes = {
  atributo:     { normal: 4, primera: 4 }, // atributos no tienen primera vez
  defensa:      { normal: 3, primera: 4 },
  habilidad:    { normal: 2, primera: 3 },
  magia:        { normal: 3, primera: 4 },
  mye:          { normal: 3, primera: 4 },
  habilidadArma:{ normal: 3, primera: 4 },
  profesion:    { normal: 2, primera: 3 },
  conocimiento: { normal: 2, primera: 3 },
  nivel: 7
};

const PtInicial = 20;

// -----------------------------------------------------------
// CARGA INICIAL
// -----------------------------------------------------------
let Datos = null;

function cargarDatosMotor() {
    // Ajustamos rutas al prefijo (para subcarpetas)
    const Prefijo = window.RUTA_BASE || "";
    const Mapa = {};
    for (const Clave in RutasCsv) {
        Mapa[Clave] = Prefijo + RutasCsv[Clave];
    }
    return cargarVariosCSV(Mapa).then(DatosCargados => {
        Datos = DatosCargados;
        return DatosCargados;
    });
}

// -----------------------------------------------------------
// CONSULTAS SOBRE CSVs
// -----------------------------------------------------------

/**
 * Devuelve las subrazas de una raza dada.
 */
function subrazasDe(RazaId) {
    if (!Datos) return [];
    return Datos.subrazas.filter(Subraza => Subraza.raza_id === RazaId);
}

/**
 * Devuelve los bonos aplicables a una ficha concreta.
 * @param {Object} ficha - Datos de personaje y estados activos.
 * @returns {Object} - { columna: valorTotal }
 */
function calcularBonos(Ficha) {
    const Acumulado = {};

    function sumar(Filas) {
        Filas.forEach(Fila => {
            const Columna = normalizarNombre(Fila.columna);
            const Valor = parseInt(Fila.valor, 10);
            if (!Columna || isNaN(Valor)) return;
            const Clave = normalizarNombre(Columna);
                Acumulado[Clave] = (Acumulado[Clave] || 0) + Valor;
        });
    }

    // Origen racial: si hay subraza, se usa subraza; si no, la raza.
    const OrigenRacial = Ficha.subraza || Ficha.raza;
    if (OrigenRacial) {
        sumar(Datos.bonosRaciales.filter(Bono => Bono.origen_id === OrigenRacial));
    }

    // Bonos de clase
    if (Ficha.clase) {
        sumar(Datos.bonosClase.filter(Bono => Bono.clase_id === Ficha.clase));
    }

    // Bonos de transformación activa
    if (Ficha.transformacion) {
        sumar(Datos.bonosTransformacion.filter(Bono => Bono.transformacion_id === Ficha.transformacion));
    }

    const ColumnasAtributo = {
        vigor: "Vigor",
        destreza: "Destreza",
        inteligencia: "Inteligencia",
        voluntad: "Voluntad",
        percepcion: "Percepcion",
        carisma: "Carisma",
        aguante: "Aguante",
        energia: "Energia",
        mana: "Mana"
    };
    (Array.isArray(Ficha.estadosActivos) ? Ficha.estadosActivos : []).forEach(Estado => {
        (Array.isArray(Estado.afijos) ? Estado.afijos : []).forEach(Afijo => {
            const IdAfijo = String(Afijo.id_base || "").trim().toLowerCase();
            const Variables = Afijo.variables && typeof Afijo.variables === "object"
                ? Afijo.variables
                : {};
            const Nombre = String(Afijo.nombre || "");
            if (IdAfijo === "fuente_poder") {
                const CoincidenciaFuente = Nombre.match(
                    /^(?:fuente de poder\s+)?(.+?)\s+([+-]?\d+)$/i
                );
                const Fuente = String(Variables.Fuente ||
                    (CoincidenciaFuente && CoincidenciaFuente[1]) || "")
                    .toLowerCase()
                    .normalize("NFD")
                    .replace(/[\u0300-\u036f]/g, "")
                    .trim();
                const ValorFuente = parseInt(
                    Variables.X || (CoincidenciaFuente && CoincidenciaFuente[2]),
                    10
                );
                if (Fuente === "mana" && !isNaN(ValorFuente)) {
                    Acumulado[normalizarNombre("Mana")] = (Acumulado[normalizarNombre("Mana")] || 0) + ValorFuente;
                }
                return;
            }
            const Coincidencia = Nombre.match(/^Amplificado\s+(.+?)\s+([+-]?\d+)$/i);
            if (IdAfijo !== "amplificado" && !Coincidencia) return;
            if (IdAfijo !== "amplihab" && !Coincidencia) return;

            const Cualidad = String(Variables.Cualidad || (Coincidencia && Coincidencia[1]) || "")
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "");
            const Valor = parseInt(Variables.X || (Coincidencia && Coincidencia[2]), 10);
            const Columna = ColumnasAtributo[Cualidad];
            if (!Columna || isNaN(Valor)) return;
            const Clave = normalizarNombre(Columna);
                Acumulado[Clave] = (Acumulado[Clave] || 0) + Valor;
        });
    });

    // Bonos de elección (profesiones, etc.)
        if (Ficha.bonosEleccion && typeof Ficha.bonosEleccion === "object") {
            Object.keys(Ficha.bonosEleccion).forEach(Clave => {
                const Valor = Ficha.bonosEleccion[Clave];
                if (Array.isArray(Valor)) {
                    // Si es una lista de IDs (profesiones), no es una columna de atributo.
                    // Se gestiona en la tabla de profesiones, no aquí.
                    return;
                }
                const Numero = parseInt(Valor, 10);
                if (!isNaN(Numero)) {
                    const ClaveNorm = normalizarNombre(Clave);
                        Acumulado[ClaveNorm] = (Acumulado[ClaveNorm] || 0) + Numero;
                }
            });
        }

    return Acumulado;
}

/**
 * Devuelve la descripción de raciales especiales de una raza/subraza.
 */
function racialesEspecialesDe(OrigenId) {
    if (!Datos) return "";
    const Fila = Datos.racialesEspeciales.find(Racial => Racial.origen_id === OrigenId);
    return Fila ? Fila.descripcion : "";
}

// -----------------------------------------------------------
// FICHAS COMPARTIDAS (Google Sheets)
// -----------------------------------------------------------

const URL_API_FICHAS = "https://script.google.com/macros/s/AKfycbxXbn6L5wGZNz0UAhHcJLpxm1ER4vbRDmlwWVxQaFaZjZkbPxyLsg2NJyHV5j_oVvFs/exec";
const ClaveFichas = "fichateca_fichas";
const ClaveMigracionFichasSheets = "fichateca_fichas_migradas_sheets";

async function obtenerFichas() {
    return obtenerFichasRemotas();
}

function obtenerFichasLocales() {
    const Texto = localStorage.getItem(ClaveFichas);
    if (!Texto) return [];
    const Fichas = JSON.parse(Texto);
    if (!Array.isArray(Fichas)) {
        throw new Error("Las fichas locales guardadas tienen un formato inválido.");
    }
    return Fichas.filter(Ficha =>
        Ficha && typeof Ficha === "object" && !Array.isArray(Ficha)
    );
}

function obtenerFichasLocalesPendientes() {
    return localStorage.getItem(ClaveMigracionFichasSheets) === "true"
        ? []
        : obtenerFichasLocales();
}

async function importarFichasLocales() {
    if (localStorage.getItem(ClaveMigracionFichasSheets) === "true") {
        return { importadas: 0, omitidas: 0 };
    }
    const FichasLocales = obtenerFichasLocales();
    const FichasRemotas = await obtenerFichasRemotas();
    const IdsExistentes = new Set(FichasRemotas.map(Ficha => String(Ficha.id || "")));
    let Importadas = 0;
    let Omitidas = 0;
    for (const Ficha of FichasLocales) {
        if (Ficha.id && IdsExistentes.has(String(Ficha.id))) {
            Omitidas++;
            continue;
        }
        if (!Ficha.id) {
            Ficha.id = "f_" + Date.now() + "_" + Math.random().toString(36).slice(2);
            localStorage.setItem(ClaveFichas, JSON.stringify(FichasLocales));
        }
        const IdGuardado = await guardarFicha(Ficha);
        IdsExistentes.add(String(IdGuardado));
        Importadas++;
    }

    localStorage.setItem(ClaveMigracionFichasSheets, "true");
    return { importadas: Importadas, omitidas: Omitidas };
}

function obtenerFichasRemotas() {
    return new Promise(function (Resolver, Rechazar) {
        const Callback = "recibirFichas_" + Date.now() + "_" +
            Math.random().toString(36).slice(2);
        const Script = document.createElement("script");
        let Respondido = false;
        let Temporizador;

        function finalizar(Error, Fichas) {
            if (Respondido) return;
            Respondido = true;
            clearTimeout(Temporizador);
            delete window[Callback];
            Script.remove();
            if (Error) Rechazar(Error);
            else Resolver(Fichas);
        }

        window[Callback] = function (Respuesta) {
            if (!Respuesta || Respuesta.ok !== true || !Array.isArray(Respuesta.fichas)) {
                finalizar(new Error(
                    Respuesta && Respuesta.error
                        ? Respuesta.error
                        : "Google Sheets devolvió una lista de fichas no válida."
                ));
                return;
            }
            finalizar(null, Respuesta.fichas);
        };

        Script.onerror = function () {
            finalizar(new Error("No se pudo conectar con Google Sheets para cargar las fichas."));
        };
        Script.src = URL_API_FICHAS + "?action=list&callback=" + encodeURIComponent(Callback);
        Temporizador = setTimeout(function () {
            finalizar(new Error("Google Sheets no respondió al cargar las fichas."));
        }, 20000);
        document.head.appendChild(Script);
    });
}


async function enviarOperacionFichas(Operacion) {
    const Sesion = obtenerSesion();

    if (!Sesion || !Sesion.token) {
        throw new Error("Debes iniciar sesión para realizar esta acción.");
    }

    const Respuesta = await fetch(URL_API_FICHAS, {
        method: "POST",
        body: JSON.stringify({
            ...Operacion,
            token: Sesion.token
        }),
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

    if (!Resultado || Resultado.ok !== true) {
        throw new Error(Resultado && Resultado.error
            ? Resultado.error
            : "Google Sheets no pudo completar la operación.");
    }

    return Resultado;
}


/**
 * Guarda o actualiza una ficha compartida y devuelve su id.
 */
async function guardarFicha(Ficha) {
    const Resultado = await enviarOperacionFichas({
        action: "save",
        ficha: Ficha
    });
    if (!Resultado.id) {
        throw new Error("Google Sheets guardó la ficha, pero no devolvió su identificador.");
    }
    Ficha.id = Resultado.id;
    return Ficha.id;
}

/**
 * Devuelve una ficha compartida por id, o null.
 */
async function obtenerFicha(Id) {
    const Fichas = await obtenerFichas();
    return Fichas.find(Ficha => String(Ficha.id) === String(Id)) || null;
}

/**
 * Borra una ficha compartida por id.
 */
async function borrarFicha(Id) {
    await enviarOperacionFichas({
        action: "delete",
        id: Id
    });
}

/**
 * Crea una ficha en blanco con valores por defecto.
 */
function fichaEnBlanco() {
    return {
        id: null,
        nombre: "",
        apellidos: "",
        titulo: "",
        nacimiento: "",
        faccion: "",
        alineamiento: "",
        raza: "",
        subraza: "",
        transformacion: "",
        clase: "",
        nivel: 1,
        experiencia: 0,
        pt: PtInicial,
        pools: {
            pa: 5, pd: 2, ph: 10, phm: 1,
            pmye: 3, pha: 5, ppo: 2, pco: 5,
            magiaPrestada: false
        },
        atributos: {
            vigor: 1, destreza: 1, inteligencia: 1, voluntad: 1,
            percepcion: 1, carisma: 1, aguante: 1, energia: 1
        },
        defensas: {
            parada_bloqueo: 0, esquivar: 0, metamagia: 0
        },
        habilidades: {
            atletismo: 0, sigilo: 0, juego_de_manos: 0,
            subsistencia: 0, acrobacias: 0, buscar: 0, alerta: 0,
            aprendizaje: 0, interpretacion: 0, subterfugio: 0,
            trato_con_animales: 0, intimidacion: 0, diplomacia: 0,
            perspicacia: 0
        },
        magia: {
            taumaturgia: 0, fe: 0, espiritualidad: 0, naturaleza: 0, caos: 0
        },
        mye: [],
        armasHabilidades: [],
        profesiones: [],
        conocimientos: [],
        resistencias: {
            res_fisica: 0, res_arcana: 0, res_fuego: 0, res_frio: 0,
            res_vil: 0, res_sombra: 0, res_naturaleza: 0, res_luz: 0
        },
        actual: {
            saludExtra: 0,
            energiaExtra: 0,
            manaExtra: 0,
            velocidadExtra: 0,
            armadura: 0,
            armaduraExtra: 0,
            tipoArmadura: "",
            escudo: false,
            yelmo: "", torso: "", manos: "", pies: "", capa: "", escudoNombre: ""
        },
        descripcion: "",
        trasfondo: "",
        inventario: "",
        objetosInventario: [],
        equipamiento: {},
        armasReserva: [],
        seguidores: [],
        conjurosFacultades: [],
        estadosActivos: [],
        dinero: { oro: 0, plata: 0, cobre: 0 },
        historial: [],
        bonosEleccion: {}
    };
}

/**
 * Devuelve la velocidad de la ficha (subraza si existe, si no raza).
 */
function velocidadDe(Ficha) {
    if (!Ficha) return 0;

    // 1. Transformación activa (sobrescribe todo)
    if (Ficha.transformacion && Datos && Datos.razas) {
        const Transformacion = Datos.razas.find(Raza => Raza.id === Ficha.transformacion);
        if (Transformacion && Transformacion.velocidad) return parseInt(Transformacion.velocidad, 10) || 0;
    }

    // 2. Subraza
    if (Ficha.subraza) {
        const Subraza = subrazasDe(Ficha.raza).find(Elemento => Elemento.id === Ficha.subraza);
        if (Subraza && Subraza.velocidad) return parseInt(Subraza.velocidad, 10) || 0;
    }

    // 3. Raza
    if (Ficha.raza && Datos) {
        const Raza = Datos.razas.find(Elemento => Elemento.id === Ficha.raza);
        if (Raza && Raza.velocidad) return parseInt(Raza.velocidad, 10) || 0;
    }

    return 0;
}


// -----------------------------------------------------------
// ADMINISTRACIÓN DE FICHAS
// -----------------------------------------------------------

async function obtenerFichasAdministracion() {
    const Resultado = await enviarOperacionFichas({
        action: "admin_list"
    });

    return Resultado.fichas || [];
}

async function obtenerUsuariosAdministracion() {
    const Resultado = await enviarOperacionFichas({
        action: "admin_users"
    });

    return Resultado.usuarios || [];
}

async function asignarPropietarioFicha(Id, PropietarioId) {
    return await enviarOperacionFichas({
        action: "admin_assign",
        id: Id,
        propietarioId: PropietarioId || ""
    });
}

/**
 * Devuelve el cupo máximo de seguidores según la clase de la ficha.
 */
function maxSeguidoresDe(Ficha) {
    const Base = 5;
    if (!Ficha || !Ficha.clase) return Base;

    const Extras = {
        brujo: 5,
        cazador: 3,
    };

    return Base + (Extras[Ficha.clase] || 0);
}

/**
 * Devuelve el máximo de puntos base para una habilidad según el nivel.
 * Nivel 1: 3. Cada nivel extra sube el tope en 1, hasta un máximo de 5 (o el que quieras).
 */
function maxBaseHabilidad(Ficha) {
    const Nivel = (Ficha && Ficha.nivel) ? parseInt(Ficha.nivel, 10) || 1 : 1;
    const Tope = Math.min(3 + (Nivel - 1), 5);
    // Si es ficha nueva (sin id) y nivel 1, tope 3
    if (!Ficha.id && Nivel === 1) return 3;
    return Tope;
}

function maxBaseHabilidad(Ficha) {
    const Nivel = (Ficha && Ficha.nivel) ? parseInt(Ficha.nivel, 10) || 1 : 1;
    return Math.min(3 + (Nivel - 1), 5);
}

function esTopePorNivel(Ficha, ValorActual) {
    return ValorActual >= maxBaseHabilidad(Ficha) && ValorActual < 5;
}