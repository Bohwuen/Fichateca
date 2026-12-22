/* =========================================================
   FICHATECA - Motor del sistema de hechizos y habilidades
   ========================================================= */

   const TRADUCTOR_DANIO = {
    "físico": "Físico",
    "fuego": "Fuego",
    "frío": "Frío",
    "naturaleza": "Naturaleza",
    "sombra": "Sombra",
    "arcano": "Arcano",
    "vil": "Vil",
    "luz": "Luz"
};

document.addEventListener("DOMContentLoaded", function () {
    const BASE = window.RUTA_BASE || "";
    exigirSesion(BASE + "login/signin.html");
    pintarMenu(BASE, "");
    pintarBarraSesion(BASE);

    // URL de tu Google Apps Script
    const URL_SHEETS = "https://script.google.com/macros/s/AKfycbzR0Vgu9PFm3WiLDbQtIboWnvvw8-X1XS2cQoDzSmibOwh38f_FSe-OBT_7gg2FrI7V/exec";

    // Estructura del hechizo en memoria
    const hechizo = {
        tipo: "hechizo",
        nombre: "",
        escuela: "",
        rango: "",
        efectos: [],
        descripcion: ""
    };

    let datosListos = false;
    let enviando = false;

    // 1. Cargar los datos de los CSVs
    window.EstadosDisponibles = null;
    cargarDatosMotor().then(() => {
        datosListos = true;

        // Rellenar los desplegables
        rellenarSelect(".hw-escuela", Datos.escuelas, "id", "nombre");
        rellenarSelect(".hw-rango", Datos.rangosHechizo, "id", "nombre");
        
        enlazar();

        cargarCatalogoEstados().then(estados => {
            window.EstadosDisponibles = estados;
            refrescar();
        }).catch(error => {
            window.EstadosDisponibles = [];
            console.error("Error al cargar estados:", error);
            refrescar();
        });
        
        refrescar();
    }).catch(err => {
        console.error("Error al cargar los datos:", err);
        const mensaje = document.querySelector(".hw-mensaje");
        mensaje.textContent = "No se pudieron cargar los datos del formulario: " + err.message +
            ". Abre la página desde GitHub Pages o un servidor local, no directamente como archivo.";
        mensaje.className = "hw-mensaje aviso-error";
    });

    function rellenarSelect(sel, filas, campoValor, campoTexto) {
        const el = document.querySelector(sel);
        if (!el || !filas) return;
        el.innerHTML = '<option value="">—</option>' +
            filas.map(f => `<option value="${f[campoValor]}">${f[campoTexto]}</option>`).join("");
    }

    // 2. Enlazar eventos de la interfaz
    function enlazar() {
        document.querySelector(".hw-nombre").addEventListener("input", e => { hechizo.nombre = e.target.value; refrescar(); });
        document.querySelector(".hw-escuela").addEventListener("change", e => { hechizo.escuela = e.target.value; refrescar(); });
        document.querySelector(".hw-rango").addEventListener("change", e => { hechizo.rango = e.target.value; refrescar(); });
        document.querySelector(".hw-desc").addEventListener("input", e => { hechizo.descripcion = e.target.value; refrescar(); });

        document.querySelector(".btn-hw-add-efecto").addEventListener("click", () => {
            hechizo.efectos.push(afijoEnBlanco());
            refrescar();
        });

        document.querySelector(".btn-hw-enviar").addEventListener("click", enviarAGoogleSheets);

        // NUEVO: Conectar el botón de copiar código
        document.querySelector(".btn-hw-copiar").addEventListener("click", generarCodigoImportacion);

        document.querySelector(".btn-hw-resetear").addEventListener("click", () => {
            if (confirm("¿Seguro que quieres vaciar el formulario?")) {
                location.reload();
            }
        });
    }

    // 3. Refrescar la interfaz (pintar efectos, calcular coste, generar preview)
    function refrescar() {
        if (!datosListos) return;

        const contEf = document.querySelector(".hw-efectos");
        contEf.innerHTML = "";

        // Usamos Datos.efectosHechizos (o efectosObjetos como fallback si no existe)
        const listaEfectos = Datos.efectosHechizos || Datos.efectosObjetos;
        refrescarNotasEfectos(listaEfectos);

        hechizo.efectos.forEach((ef, i) => {
            pintarFilaEfecto(hechizo, i, contEf, listaEfectos);
        });

        // Listeners para los efectos
        contEf.querySelectorAll("select, input").forEach(el => {
            el.addEventListener("change", e => {
                const ind = parseInt(e.target.dataset.indice, 10);
                const tipo = e.target.dataset.tipo;
                const valor = e.target.value;
                const ef = hechizo.efectos[ind];

                if (tipo === "efecto") ef.id = valor;
                if (tipo === "cantidad-efecto") ef.cantidad = parseInt(valor, 10) || 1;
                if (tipo === "duracion-efecto") ef.duracion = parseInt(valor, 10) || 1;
                if (tipo === "dado-efecto") ef.dado = valor;
                if (tipo === "tipodano-efecto") ef.tipoDano = valor;
                if (tipo === "cualidad-efecto") ef.cualidad = valor;
                if (tipo === "atributo-efecto") ef.atributo = valor;
                if (tipo === "arma-efecto") ef.arma = valor;
                if (tipo === "escuela-efecto") ef.escuela = valor;
                if (tipo === "estado-efecto") ef.estadoId = valor;

                refrescar();
            });
        });

        // Botones de borrar efecto
        contEf.querySelectorAll("button[data-tipo='borrar-efecto']").forEach(btn => {
            btn.addEventListener("click", () => {
                hechizo.efectos.splice(parseInt(btn.dataset.indice, 10), 1);
                refrescar();
            });
        });

        // Calcular coste total
        const costeTotal = Math.abs(calcularTotalEfectos(hechizo, listaEfectos));
        document.querySelector(".hw-coste-total").textContent = costeTotal;

        // Generar vista previa
        document.querySelector(".hw-preview").textContent = generarPreviewHechizo(hechizo, listaEfectos);

        document.querySelector(".btn-hw-enviar").disabled = enviando;
    }

    function refrescarNotasEfectos(listaEfectos) {
        const contenedorNotas = document.querySelector(".hw-notas-efectos");
        contenedorNotas.textContent = "";

        const seleccionados = hechizo.efectos.filter(efecto => efecto.id);
        if (seleccionados.length === 0) {
            contenedorNotas.textContent = "Selecciona un efecto para consultar sus notas.";
            return;
        }

        const lista = document.createElement("ul");
        seleccionados.forEach(efecto => {
            const definicion = listaEfectos.find(fila => fila.id === efecto.id);
            if (!definicion || !definicion.notas) return;

            const elemento = document.createElement("li");
            const nombre = document.createElement("strong");
            nombre.textContent = resolverNombreEfecto(efecto, listaEfectos) + ": ";
            elemento.appendChild(nombre);
            elemento.appendChild(document.createTextNode(
                resolverPlantillaEfecto(definicion.notas, efecto, definicion)
            ));
            lista.appendChild(elemento);
        });

        if (lista.children.length === 0) {
            contenedorNotas.textContent = "Los efectos seleccionados no tienen notas.";
            return;
        }

        contenedorNotas.appendChild(lista);
    }

    function resolverNombreEfecto(efecto, definiciones) {
        const definicion = definiciones.find(fila => fila.id === efecto.id);
        return definicion
            ? resolverPlantillaEfecto(definicion.nombre, efecto, definicion)
            : efecto.id;
    }

    // 4. Generar el texto de vista previa
    function generarPreviewHechizo(h, efectos) {
        const rango = Datos.rangosHechizo.find(fila => fila.id === h.rango);
        let txt = `${h.nombre || "[Sin nombre]"}\n`;
        txt += `Categoría: ${h.escuela || "—"} | Rango: ${rango ? rango.nombre : "—"}\n`;
        txt += `Coste: ${Math.abs(calcularTotalEfectos(h, efectos))}\n`;

        txt += `\n"Efectos:\n`;
        if (h.efectos.length === 0) {
            txt += `• (Sin efectos)\n`;
        } else {
            h.efectos.forEach(e => {
                txt += `• ${resolverNombreEfecto(e, efectos)}\n`;
            });
        }

        if (h.descripcion) txt += `\n${h.descripcion}`;
        txt += `"`;
        return txt;
    }

    function resolverPlantillaEfecto(texto, efecto, definicion) {
        let resultado = texto;
        const estado = Array.isArray(window.EstadosDisponibles)
            ? window.EstadosDisponibles.find(item => item.id === efecto.estadoId)
            : null;
        const valores = [
            [/\[Cualidad\]/gi, efecto.cualidad],
            [/\[Tipo\]/gi, efecto.tipoDano],
            [/\[Estado\]/gi, estado && estado.nombre],
            [/\[Beneficio\]/gi, estado && estado.nombre],
            [/\[Perjuicio\]/gi, estado && estado.nombre],
            [/\[Atributo\]/gi, efecto.atributo],
            [/\[Arma\]/gi, efecto.arma],
            [/\[Escuela\]/gi, efecto.escuela]
        ];

        valores.forEach(([marcador, valor]) => {
            if (valor) resultado = resultado.replace(marcador, valor);
        });

        const cantidad = parseInt(efecto.cantidad, 10);
        if (Number.isFinite(cantidad)) {
            resultado = resultado.replace(/X(?=D|\b)/g, String(cantidad));
        }

        let valorZ = null;
        if (definicion.requiere_dado === "true" && efecto.dado) {
            valorZ = efecto.dado.replace(/\D/g, "");
        } else if (definicion.requiere_duracion === "true") {
            valorZ = parseInt(efecto.duracion, 10);
        } else if (
            definicion.requiere_cantidad === "true" &&
            /(?:^|[^A-Za-z])Z\b/.test(definicion.nombre)
        ) {
            valorZ = cantidad;
        }
        if (valorZ !== null && valorZ !== "" && Number.isFinite(Number(valorZ))) {
            resultado = resultado.replace(/Z\b/g, String(valorZ));
        }

        resultado = resultado.replace(/\b1 (dados|estados|turnos|caras|contadores)\b/gi, (_, plural) => {
            const singular = {
                dados: "dado",
                estados: "estado",
                turnos: "turno",
                caras: "cara",
                contadores: "contador"
            };
            return "1 " + singular[plural.toLowerCase()];
        });

        return resultado;
    }

    // 5. Enviar los datos a Google Sheets
    async function enviarAGoogleSheets() {
        const btn = document.querySelector(".btn-hw-enviar");
        const mensaje = document.querySelector(".hw-mensaje");

        const camposPendientes = [];
        if (!hechizo.nombre.trim()) camposPendientes.push("nombre");
        if (!hechizo.escuela) camposPendientes.push("escuela o estilo marcial");
        if (!hechizo.rango) camposPendientes.push("rango");
        if (hechizo.efectos.length === 0) {
            camposPendientes.push("al menos un efecto");
        } else if (hechizo.efectos.some(efecto => !efecto.id)) {
            camposPendientes.push("seleccionar el tipo de cada efecto añadido");
        }

        if (camposPendientes.length > 0) {
            mensaje.textContent = "Completa antes de enviar: " + camposPendientes.join(", ") + ".";
            mensaje.className = "hw-mensaje aviso-error";
            return;
        }

        enviando = true;
        btn.disabled = true;
        btn.textContent = "Enviando...";
        mensaje.textContent = "";

        const listaEfectos = Datos.efectosHechizos || Datos.efectosObjetos;

        // Empaquetamos los datos tal y como los espera el Apps Script
        const datos = {
            nombre: hechizo.nombre,
            escuela: hechizo.escuela,
            rango: hechizo.rango,
            costeTotal: Math.abs(calcularTotalEfectos(hechizo, listaEfectos)),
            efectos: hechizo.efectos.map(e => resolverNombreEfecto(e, listaEfectos)).join(", "),
            requisito: hechizo.rango,
            descripcion: hechizo.descripcion,
            creador: obtenerUsuario() || "Anónimo"
        };

        try {
            const res = await fetch(URL_SHEETS, {
                method: "POST",
                body: JSON.stringify(datos),
                headers: { "Content-Type": "text/plain;charset=utf-8" }
            });

            const json = await res.json();

            if (json.ok) {
                btn.textContent = "✅ Enviado";
                mensaje.textContent = "Habilidad guardada correctamente.";
                mensaje.className = "hw-mensaje aviso-info";

                setTimeout(() => {
                    enviando = false;
                    btn.textContent = "Guardar";
                    btn.disabled = false;
                }, 2000);
            } else {
                throw new Error(json.error || "Error desconocido en el servidor");
            }
        } catch (err) {
            console.error(err);
            alert("No se pudo guardar: " + err.message);
            enviando = false;
            btn.disabled = false;
            btn.textContent = "Guardar";
            mensaje.textContent = "Error al guardar.";
            mensaje.className = "hw-mensaje aviso-error";
        }
    }

function generarCodigoImportacion() {
    // 1. Leer el Coste de Maná directamente del HTML
    let manaCost = 0;
    const costeTexto = document.querySelector(".hw-coste-total")?.textContent || "0";
    const matchMana = costeTexto.match(/(\d+)/);
    if (matchMana) manaCost = parseInt(matchMana[1], 10);

    // 2. Unificar Descripción y Efectos
    const efectosTexto = hechizo.efectos.map(e => resolverNombreEfecto(e, Datos.efectosHechizos)).join("\n");
    let descripcionFinal = hechizo.descripcion || "";
    if (efectosTexto) {
        descripcionFinal += "\n\n" + efectosTexto;
    }

    // 3. Detectar el Dado de Daño (ej: "Daño D4" -> "1d4")
    let rollDice = "1d6"; // Por defecto
    // Buscamos "D10", "D4", etc. en el texto de los efectos o descripción
    const matchDado = (efectosTexto + " " + descripcionFinal).match(/[dD](\d+)/);
    if (matchDado) {
        rollDice = "1d" + matchDado[1];
    }

    // 4. Detectar el Tipo de Daño (ej: "Daño de fuego" -> "Fuego")
    let damageType = "Físico"; // Por defecto
    const tipos = {
        "físico": "Físico", "fuego": "Fuego", "frío": "Frío",
        "naturaleza": "Naturaleza", "sombra": "Sombra", "arcano": "Arcano",
        "vil": "Vil", "luz": "Luz"
    };
    for (const [clave, valor] of Object.entries(tipos)) {
        if (descripcionFinal.toLowerCase().includes("daño de " + clave)) {
            damageType = valor;
            break;
        }
    }

    // 5. Construir el objeto final
    const objetoHechizo = {
        name: hechizo.nombre || "Hechizo sin nombre",
        school: hechizo.escuela || "Ninguna",
        desc: descripcionFinal,
        icon: "Interface/Icons/inv_misc_questionmark",
        castTime: 0,
        range: 0,
        cooldown: 0,
        manaCost: manaCost,       // ¡Ahora sí!
        chargeType: "none",
        rollType: "spell_damage",
        rollDice: rollDice,       // ¡Ahora sí!
        rollMod: 0,
        hitRollStat: "Inteligencia", // O "none"
        damageType: damageType    // ¡Ahora sí!
    };

    // 6. Convertir a Lua y Base64
    const stringLua = jsALua(objetoHechizo);
    const codigoBase64 = base64Encode(stringLua);

    // 7. Mostrar y copiar
    const preview = document.querySelector(".hw-preview");
    if (preview) {
        preview.textContent += "\n\n=== CÓDIGO DE IMPORTACIÓN ===\n" + codigoBase64;
    }

    navigator.clipboard.writeText(codigoBase64).then(() => {
        alert("✅ Código copiado.\nPégalo en el juego con /dmspell importdialog");
    }).catch(err => {
        console.error("Error al copiar:", err);
        alert("No se pudo copiar automáticamente.");
    });
}

});