/* =========================================================
   FICHATECA - Generadores de traits para DiceMaster
   ========================================================= */

// -----------------------------------------------------------
// TRAIT BASE (estructura común a todos los traits)
// -----------------------------------------------------------
function generarTraitBase(Nombre, Icono, Descripcion) {
    return {
        secret1Enabled: false,
        secret1Active: false,
        icon: Icono,
        usage: "PASSIVE",
        castTime: "NONE",
        effects: {
            removebuff: {
                name: "",
                count: 1
            },
            buff: {
                range: 0,
                blank: true,
                desc: "",
                cancelable: true,
                duration: 1,
                name: "",
                target: true,
                aoe: false,
                stackable: false,
                icon: "Interface/Icons/inv_misc_questionmark",
                skillRank: 0,
                statAmount: 0,
                stat: ""
            }
        },
        range: "NONE",
        desc: Descripcion,
        secret3Active: false,
        secret2Active: false,
        secret3Enabled: false,
        name: Nombre,
        approved: false,
        cooldown: "NONE",
        secret2Enabled: false
    };
}

// -----------------------------------------------------------
// TRAIT: RASGOS DE RAZA
// -----------------------------------------------------------
function generarTraitRaza(Ficha) {
    // 1. Averiguar el origen racial (subraza si existe, si no raza)
    const OrigenId = Ficha.subraza || Ficha.raza;
    if (!OrigenId) return null;

    // 2. Buscar el nombre visible del origen
    const NombreVisible = nombreVisibleDeOrigen(OrigenId);

    // 3. Sacar la descripción de raciales_especiales.csv
    const DescripcionBruta = racialesEspecialesDe(OrigenId) || "Sin raciales especiales.";

    // 4. Formatear la descripción con el estilo DiceMaster
    const DescripcionFormateada = formatearDescripcionTrait(
        "Características raciales",
        DescripcionBruta
    );

    // 5. Nombre del trait
    const NombreTrait = "Rasgos de Raza: " + NombreVisible;

    // 6. Icono
    const Icono = "Interface/Icons/ability_defend";

    // 7. Devolver el trait completo
    return generarTraitBase(NombreTrait, Icono, DescripcionFormateada);
}


// -----------------------------------------------------------
// UTILIDADES
// -----------------------------------------------------------

/**
 * Devuelve el nombre visible de una raza/subraza dado su id.
 */
function nombreVisibleDeOrigen(OrigenId) {
    if (!Datos) return OrigenId;

    // Buscar en razas
    const Raza = Datos.razas.find(R => R.id === OrigenId);
    if (Raza) return Raza.nombre;

    // Buscar en subrazas
    const Subraza = Datos.subrazas.find(S => S.id === OrigenId);
    if (Subraza) {
        // Devolver "Raza Subraza" para que quede claro
        const RazaPadre = Datos.razas.find(R => R.id === Subraza.raza_id);
        if (RazaPadre) return RazaPadre.nombre + " de " + Subraza.nombre;
        return Subraza.nombre;
    }

    return OrigenId;
}

/**
 * Formatea una descripción al estilo DiceMaster.
 * Añade el <color=ffffff>, el título, y separa por saltos de línea.
 */
function formatearDescripcionTrait(Titulo, Texto) {
    // Separar por " | " que es lo que usamos en raciales_especiales.csv
    const Partes = Texto
        .split(" | ")
        .map(P => P.trim())
        .filter(P => P.length > 0);

    let Desc = "<color=ffffff>" + Titulo + ":\n\n";

    Partes.forEach(Parte => {
        Desc += "<*> " + Parte + "\n";
    });

    Desc += "</color>";
    return Desc;
}

// -----------------------------------------------------------
// TRAIT: RASGOS DE CLASE
// -----------------------------------------------------------
function generarTraitClase(Ficha) {
    if (!Ficha.clase || !Datos) return null;

    const NombreClase = nombreVisibleDeClase(Ficha.clase);
    const NombreTrait = "Rasgos de Clase: " + NombreClase;
    const Icono = iconoDeClase(Ficha.clase);

    const BonosClase = (Datos.bonosClase || [])
        .filter(Bono => Bono.clase_id === Ficha.clase);

    if (!BonosClase.length) {
        return generarTraitBase(
            NombreTrait,
            Icono,
            "<color=ffffff>Sin rasgos definidos para esta clase.</color>"
        );
    }

    const Correcciones = {
        "Subterfugio": "Engañar"
    };

    // Agrupar por tipo para que quede más legible (opcional)
    const Lineas = BonosClase.map(Bono => {
        const Nombre = humanizarColumna(Bono.columna);
        const Valor = parseInt(Bono.valor, 10) || 0;
        const Signo = Valor >= 0 ? "+" : "";
        return "<*> " + Signo + Valor + " " + Nombre;
    });

    const Descripcion =
        "<color=ffffff><b>Bonos de clase (" + NombreClase + "):</b>\n" +
        Lineas.join("\n") +
        "</color>";

    return generarTraitBase(NombreTrait, Icono, Descripcion);
}

// -----------------------------------------------------------
// TRAIT: ESTADÍSTICAS
// -----------------------------------------------------------
function generarTraitEstadisticas(Ficha, Resumen) {
    if (!Resumen) return null;

    const NombreTrait = "Estadísticas";
    const Icono = "Interface/Icons/70_professions_scroll_03";

    const Res = Ficha.resistencias || {};
    const Bonos = calcularBonos(Ficha);
    const BonosEquipoResistencia = Resumen.bonosResistencia || {};
    const TotalRes = (Id, NombreColumnaBono) =>
        (Number(Res[Id]) || 0) +
        (Number(Bonos[NombreColumnaBono]) || 0) +
        (Number(BonosEquipoResistencia[Id]) || 0);
    const Fila = (Nombre, Valor) =>
        "       <*> " + Nombre.padEnd(22, " ") + " " + Valor;
    const FilaRes = (Nombre, Valor) =>
        "       <*> " + Nombre.padEnd(18, " ") + " " + Valor;
    const ConSigno = Valor => (Valor > 0 ? "+" : "") + Valor;

    const Lineas = [
        "<color=ffffff>",
        "Daño físico (Vigor " + Resumen.vigor + ")",
        ""
    ];

    if (Resumen.danoFisico.length) {
        Resumen.danoFisico.forEach(function (Entrada) {
            Lineas.push(Fila(Entrada.nombre, Entrada.valor));
        });
    } else {
        Lineas.push("       <*> (ninguno)");
    }

    Lineas.push("");
    Lineas.push("Daño mágico (Inteligencia +" + Resumen.inteligencia + ")");
    const DanioMagico = Resumen.danoMagico;
    let TieneBonoMagico = false;
    if (DanioMagico.general) {
        Lineas.push(Fila("Bonificación general", ConSigno(DanioMagico.general)));
        TieneBonoMagico = true;
    }
    DanioMagico.porTipo.forEach(function (Entrada) {
        Lineas.push(Fila(Entrada.nombre, Entrada.valor));
        TieneBonoMagico = true;
    });
    if (!TieneBonoMagico) Lineas.push("       <*> Sin mejoras mágicas.");

    Lineas.push("");
    Lineas.push("Resistencias");
    Lineas.push(FilaRes("Res. física", TotalRes("res_fisica", "Resistencia_fisica")));
    Lineas.push(FilaRes("Res. arcana", TotalRes("res_arcana", "Resistencia_arcana")));
    Lineas.push(FilaRes("Res. fuego", TotalRes("res_fuego", "Resistencia_al_fuego")));
    Lineas.push(FilaRes("Res. frío", TotalRes("res_frio", "Resistencia_al_frio")));
    Lineas.push(FilaRes("Res. vil", TotalRes("res_vil", "Resistencia_a_lo_vil")));
    Lineas.push(FilaRes("Res. sombra", TotalRes("res_sombra", "Resistencia_a_la_sombra")));
    Lineas.push(FilaRes("Res. naturaleza", TotalRes("res_naturaleza", "Resistencia_a_la_naturaleza")));
    Lineas.push(FilaRes("Res. luz", TotalRes("res_luz", "Resistencia_a_la_luz")));

    Lineas.push("");
    Lineas.push("Velocidad");
    Lineas.push(Fila("Base", Resumen.velocidad.base));
    Resumen.velocidad.modificadores.forEach(function (Modificador) {
        Lineas.push(Fila(Modificador.nombre, ConSigno(Modificador.valor)));
    });
    Lineas.push(Fila("Total", Resumen.velocidad.total));
    Lineas.push("</color>");

    const Descripcion = Lineas.join("\n");

    return generarTraitBase(NombreTrait, Icono, Descripcion);
}

// -----------------------------------------------------------
// TRAIT: PROFESIONES Y CONOCIMIENTOS
// -----------------------------------------------------------
function generarTraitProfesiones(Ficha) {
    const NombreTrait = "Profesiones y conocimientos";
    const Icono = "Interface/Icons/achievement_guildperk_workingovertime";

    // ----- Listas -----
    const Profesiones = (Ficha.profesiones || [])
        .filter(P => P.valor > 0);
    const Conocimientos = (Ficha.conocimientos || [])
        .filter(C => C.valor > 0);

    // ----- Nombre visible de una entrada -----
    const NombreVisible = (Entrada, Campo) => {
        if (!Datos || !Datos[Campo]) return Entrada.id;
        const Fila = Datos[Campo].find(E => E.id === Entrada.id);
        return Fila ? Fila.nombre : Entrada.id;
    };

    // ----- Alineado -----
    const ANCHO = 22;
    const Fila = (Texto, Valor) =>
        "       <*> " + Texto.padEnd(ANCHO, " ") + " " + Valor;

    // ----- Construir líneas -----
    const Lineas = [];
    Lineas.push("<color=ffffff>Profesiones");
    Lineas.push("");

    if (Profesiones.length === 0) {
        Lineas.push("       <*> (ninguna)");
    } else {
        Profesiones.forEach(P => {
            const Nombre = NombreVisible(P, "profesiones");
            Lineas.push(Fila(Nombre, P.valor));
        });
    }

    Lineas.push("");
    Lineas.push("Conocimientos");
    Lineas.push("");

    if (Conocimientos.length === 0) {
        Lineas.push("       <*> (ninguno)");
    } else {
        Conocimientos.forEach(C => {
            const Nombre = NombreVisible(C, "conocimientos");
            Lineas.push(Fila(Nombre, C.valor));
        });
    }

    Lineas.push("</color>");

    return generarTraitBase(NombreTrait, Icono, Lineas.join("\n"));
}

// -----------------------------------------------------------
// TRAIT: CONOCIMIENTO EN MAGIA Y ESTILOS
// -----------------------------------------------------------
function generarTraitMagiaEstilos(Ficha) {
    const NombreTrait = "Estilos marciales y magia";
    const Icono = "Interface/Icons/spell_holy_arcaneintellect";

    // ----- Separar MYE en magia y estilo -----
    const Mye = Ficha.mye || [];

    const EsCategoria = (Entrada, Cat) => {
        if (!Datos || !Datos.magias) return false;
        const Opcion = Datos.magias.find(M => M.id === Entrada.id);
        return Opcion && Opcion.categoria === Cat;
    };

    const NombreVisible = (Entrada) => {
        if (!Datos || !Datos.magias) return Entrada.id;
        const Opcion = Datos.magias.find(M => M.id === Entrada.id);
        return Opcion ? Opcion.nombre : Entrada.id;
    };

    const Magias   = Mye.filter(E => E.valor > 0 && EsCategoria(E, "magia"));
    const Estilos  = Mye.filter(E => E.valor > 0 && EsCategoria(E, "estilo"));

    // ----- Alineado -----
    const ANCHO = 22;
    const Fila = (Texto, Valor) =>
        "       <*> " + Texto.padEnd(ANCHO, " ") + " " + Valor;

    // ----- Construir líneas -----
    const Lineas = [];
    Lineas.push("<color=ffffff>Magia");
    Lineas.push("");

    if (Magias.length === 0) {
        Lineas.push("       <*> (ninguna)");
    } else {
        Magias.forEach(M => Lineas.push(Fila(NombreVisible(M), M.valor)));
    }

    Lineas.push("");
    Lineas.push("Estilos marciales y magia");
    Lineas.push("");

    if (Estilos.length === 0) {
        Lineas.push("       <*> (ninguno)");
    } else {
        Estilos.forEach(E => Lineas.push(Fila(NombreVisible(E), E.valor)));
    }

    Lineas.push("</color>");

    return generarTraitBase(NombreTrait, Icono, Lineas.join("\n"));
}

// -----------------------------------------------------------
// UTILIDADES DE CLASE
// -----------------------------------------------------------

function nombreVisibleDeClase(ClaseId) {
    if (!Datos) return ClaseId;
    const Clase = Datos.clases.find(C => C.id === ClaseId);
    return Clase ? Clase.nombre : ClaseId;
}

const ICONOS_CLASE = {
    guerrero:         "Interface/Icons/classicon_warrior",
    cazador:          "Interface/Icons/classicon_hunter",
    chaman:           "Interface/Icons/classicon_shaman",
    mago:             "Interface/Icons/classicon_mage",
    brujo:            "Interface/Icons/classicon_warlock",
    sacerdote:        "Interface/Icons/classicon_priest",
    paladin:          "Interface/Icons/classicon_paladin",
    picaro:           "Interface/Icons/classicon_rogue",
    druida:           "Interface/Icons/classicon_druid",
    caballero_muerte: "Interface/Icons/spell_deathknight_classicon",
    cazador_demonios: "Interface/Icons/classicon_demonhunter",
    evocador:         "Interface/Icons/classicon_evoker",
    monje:            "Interface/Icons/classicon_monk"
};

function iconoDeClase(ClaseId) {
    return ICONOS_CLASE[ClaseId] || "Interface/Icons/inv_misc_questionmark";
}