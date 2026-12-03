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
            const Columna = Fila.columna;
            const Valor = parseInt(Fila.valor, 10);
            if (!Columna || isNaN(Valor)) return;
            Acumulado[Columna] = (Acumulado[Columna] || 0) + Valor;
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
        energia: "Energia"
    };
    (Array.isArray(Ficha.estadosActivos) ? Ficha.estadosActivos : []).forEach(Estado => {
        (Array.isArray(Estado.afijos) ? Estado.afijos : []).forEach(Afijo => {
            const IdAfijo = String(Afijo.id_base || "").trim().toLowerCase();
            const Variables = Afijo.variables && typeof Afijo.variables === "object"
                ? Afijo.variables
                : {};
            const Nombre = String(Afijo.nombre || "");
            const Coincidencia = Nombre.match(/^Amplificado\s+(.+?)\s+([+-]?\d+)$/i);
            if (IdAfijo !== "amplificado" && !Coincidencia) return;

            const Cualidad = String(Variables.Cualidad || (Coincidencia && Coincidencia[1]) || "")
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "");
            const Valor = parseInt(Variables.X || (Coincidencia && Coincidencia[2]), 10);
            const Columna = ColumnasAtributo[Cualidad];
            if (!Columna || isNaN(Valor)) return;
            Acumulado[Columna] = (Acumulado[Columna] || 0) + Valor;
        });
    });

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
// ESTADO DE LA FICHA (localStorage)
// -----------------------------------------------------------

const ClaveFichas = "fichateca_fichas";

/**
 * Devuelve todas las fichas guardadas como array.
 */
function obtenerFichas() {
    const Texto = localStorage.getItem(ClaveFichas);
    return Texto ? JSON.parse(Texto) : [];
}

/**
 * Guarda o actualiza una ficha. Si lleva `id`, reemplaza; si no, crea.
 * Devuelve el id.
 */
function guardarFicha(Ficha) {
    const Fichas = obtenerFichas();
    if (!Ficha.id) {
        Ficha.id = "f_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
        Ficha.fechaCreacion = new Date().toISOString();
        Fichas.push(Ficha);
    } else {
        const Indice = Fichas.findIndex(Elemento => Elemento.id === Ficha.id);
        if (Indice >= 0) Fichas[Indice] = Ficha;
        else Fichas.push(Ficha);
    }
    localStorage.setItem(ClaveFichas, JSON.stringify(Fichas));
    return Ficha.id;
}

/**
 * Devuelve una ficha por id, o null.
 */
function obtenerFicha(Id) {
    return obtenerFichas().find(Ficha => Ficha.id === Id) || null;
}

/**
 * Borra una ficha por id.
 */
function borrarFicha(Id) {
    const Fichas = obtenerFichas().filter(Ficha => Ficha.id !== Id);
    localStorage.setItem(ClaveFichas, JSON.stringify(Fichas));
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
            pmye: 3, pha: 5, ppo: 2, pco: 5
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
            trato_con_animales: 0, intimidacion: 0, diplomacia: 0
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
            armadura: 0,
            tipoArmadura: "",
            escudo: false,
            yelmo: "", torso: "", manos: "", pies: "", capa: "", escudoNombre: ""
        },
        descripcion: "",
        trasfondo: "",
        inventario: "",
        objetosInventario: [],
        equipamiento: {},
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