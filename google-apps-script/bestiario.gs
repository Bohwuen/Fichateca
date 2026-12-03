function doGet(e) {
  var callback = e && e.parameter ? String(e.parameter.callback || "") : "";

  try {
    var accion = e && e.parameter ? String(e.parameter.action || "") : "";
    if (accion !== "list") {
      throw new Error("Acción GET no válida.");
    }
    return responderBestiario_({
      ok: true,
      criaturas: listarCriaturas_()
    }, callback);
  } catch (error) {
    return responderBestiario_({
      ok: false,
      error: error.message || String(error)
    }, callback);
  }
}

function doPost(e) {
  try {
    var contenido = e && e.postData ? e.postData.contents : "";
    if (!contenido) throw new Error("La solicitud no contiene datos.");

    var solicitud = JSON.parse(contenido);
    if (!solicitud || typeof solicitud !== "object" || Array.isArray(solicitud)) {
      throw new Error("El cuerpo de la solicitud no es válido.");
    }
    if (solicitud.action !== "save") {
      throw new Error("Acción POST no válida.");
    }
    return responderBestiario_(guardarCriatura_(solicitud.criatura));
  } catch (error) {
    return responderBestiario_({
      ok: false,
      error: error.message || String(error)
    });
  }
}

function listarCriaturas_() {
  var hoja = obtenerHojaBestiario_();
  var ultimaFila = hoja.getLastRow();
  if (ultimaFila < 2) return [];

  return hoja.getRange(2, 1, ultimaFila - 1, 3).getValues().map(function (fila) {
    var criatura;
    try {
      criatura = JSON.parse(String(fila[2] || ""));
    } catch (error) {
      throw new Error("La criatura con ID " + fila[0] + " contiene datos JSON inválidos.");
    }
    if (!criatura || typeof criatura !== "object" || Array.isArray(criatura)) {
      throw new Error("La criatura con ID " + fila[0] + " no tiene un formato válido.");
    }
    criatura.id = String(fila[0]);
    return criatura;
  });
}

function guardarCriatura_(criatura) {
  if (!criatura || typeof criatura !== "object" || Array.isArray(criatura)) {
    throw new Error("La criatura enviada no es válida.");
  }

  var bloqueo = LockService.getScriptLock();
  bloqueo.waitLock(10000);
  try {
    var hoja = obtenerHojaBestiario_();
    var id = String(criatura.id || "").trim();
    if (!id) {
      id = "b_" + Utilities.getUuid();
      criatura.id = id;
    }
    if (!criatura.fechaCreacion) criatura.fechaCreacion = new Date().toISOString();

    var ultimaFila = hoja.getLastRow();
    var filaExistente = -1;
    if (ultimaFila >= 2) {
      var ids = hoja.getRange(2, 1, ultimaFila - 1, 1).getDisplayValues();
      for (var indice = 0; indice < ids.length; indice++) {
        if (ids[indice][0] === id) {
          filaExistente = indice + 2;
          break;
        }
      }
    }

    var valores = [[id, new Date().toISOString(), JSON.stringify(criatura)]];
    if (filaExistente < 0) {
      hoja.appendRow(valores[0]);
    } else {
      hoja.getRange(filaExistente, 1, 1, 3).setValues(valores);
    }
    return { ok: true, id: id };
  } finally {
    bloqueo.releaseLock();
  }
}

function obtenerHojaBestiario_() {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  if (!libro) {
    throw new Error("Vincula este script al archivo de Google Sheets del bestiario.");
  }

  var hoja = libro.getSheetByName("Bestiario");
  if (!hoja) hoja = libro.insertSheet("Bestiario");

  var cabeceras = ["id", "actualizado", "criatura_json"];
  if (hoja.getLastRow() === 0) {
    hoja.getRange(1, 1, 1, cabeceras.length).setValues([cabeceras]);
  } else {
    var existentes = hoja.getRange(1, 1, 1, cabeceras.length).getDisplayValues()[0];
    if (cabeceras.some(function (cabecera, indice) {
      return existentes[indice] !== cabecera;
    })) {
      throw new Error("La pestaña Bestiario ya existe con cabeceras distintas.");
    }
  }
  return hoja;
}

function responderBestiario_(datos, callback) {
  var salida = ContentService.createTextOutput();
  if (callback) {
    if (!/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) {
      datos = { ok: false, error: "Callback JSONP no válido." };
      return salida.setContent(JSON.stringify(datos))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return salida.setContent(callback + "(" + JSON.stringify(datos) + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return salida.setContent(JSON.stringify(datos))
    .setMimeType(ContentService.MimeType.JSON);
}
