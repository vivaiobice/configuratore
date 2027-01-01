// conteggi/model.js
var CountsError = class extends Error {
  constructor(code, message = code, details = null) {
    super(message);
    this.name = "CountsError";
    this.code = code;
    this.details = details;
  }
};
var CATEGORY_LABELS = Object.freeze({ plants: "Barbatelle / Viti", posts: "Pali", other: "Altro" });
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var fail = (message) => {
  throw new CountsError("VALIDATION_ERROR", `VALIDATION_ERROR: ${message}`);
};
function keys(value, allowed) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("Oggetto richiesto");
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`Proprietà non ammessa: ${key}`);
}
function id(value) {
  if (typeof value !== "string" || !UUID.test(value)) fail("Identificatore non valido");
  return value;
}
function text(value, max, { required = false, trim = false } = {}) {
  if (typeof value !== "string") fail("Testo richiesto");
  const result = trim ? value.trim() : value;
  if ([...result].length > max || required && !result.trim()) fail(`Testo fuori limite (1–${max})`);
  return result;
}
function quantity(value) {
  if (typeof value === "string") {
    if (!/^\d+$/.test(value)) fail("Inserisci un intero non negativo");
    value = Number(value);
  }
  if (!Number.isSafeInteger(value) || value < 0) fail("Inserisci un intero non negativo rappresentabile esattamente");
  return value;
}
function quantityAfter(current, action, value) {
  quantity(current);
  if (action === "set") return quantity(value);
  if (action === "increment") return quantity(current + 1);
  if (action === "decrement") return Math.max(0, current - 1);
  fail("Azione sconosciuta");
}
function fieldAssociation(value) {
  if (value === null) return null;
  keys(value, ["projectId", "fieldId", "projectLabel", "fieldLabel", "varietyLabel", "associationStatus", "localRef"]);
  if (!["verified", "pending", "unavailable"].includes(value.associationStatus)) fail("Stato campo non valido");
  const result = { projectId: value.projectId ?? null, fieldId: value.fieldId ?? null, projectLabel: text(value.projectLabel ?? "", 200), fieldLabel: text(value.fieldLabel ?? "", 200), associationStatus: value.associationStatus };
  if (result.projectId !== null) id(result.projectId);
  if (result.fieldId !== null) text(result.fieldId, 200, { required: true });
  if (value.associationStatus === "verified" && (!result.projectId || !result.fieldId)) fail("Campo verificato senza identificatori");
  if (value.varietyLabel !== void 0) result.varietyLabel = text(value.varietyLabel, 200);
  if (value.localRef) {
    keys(value.localRef, ["localProjectId", "localFieldId"]);
    result.localRef = { localProjectId: text(value.localRef.localProjectId, 200, { required: true }), localFieldId: text(value.localRef.localFieldId, 200, { required: true }) };
  }
  return result;
}
function validateCountPatch(patch) {
  keys(patch, ["title", "titleMode", "varietyLabel", "rootstockLabel", "postType", "postMaterial", "componentType", "category", "listId", "quantity", "notes", "field"]);
  const next = {};
  if ("category" in patch) {
    if (!Object.hasOwn(CATEGORY_LABELS, patch.category)) fail("Categoria non valida");
    next.category = patch.category;
  }
  if ("listId" in patch) next.listId = id(patch.listId);
  if ("title" in patch) next.title = text(patch.title, 200, { required: true, trim: true });
  if ("titleMode" in patch) {
    if (!["auto", "manual"].includes(patch.titleMode)) fail("Modalità del nome non valida");
    next.titleMode = patch.titleMode;
  }
  if ("varietyLabel" in patch) next.varietyLabel = patch.varietyLabel === null ? null : text(patch.varietyLabel, 200, { required: true, trim: true });
  if ("rootstockLabel" in patch) next.rootstockLabel = patch.rootstockLabel === null ? null : text(patch.rootstockLabel, 200, { required: true, trim: true });
  for (const key of ["postType", "postMaterial", "componentType"]) if (key in patch) next[key] = patch[key] === null ? null : text(patch[key], 80, { required: true, trim: true });
  if ("quantity" in patch) next.quantity = quantity(patch.quantity);
  if ("notes" in patch) next.notes = text(patch.notes, 1e4);
  if ("field" in patch) next.field = fieldAssociation(patch.field);
  return next;
}
function validateListPatch(patch) {
  keys(patch, ["title", "status"]);
  const next = {};
  if ("title" in patch) next.title = text(patch.title, 200, { required: true, trim: true });
  if ("status" in patch) {
    if (!["open", "closed"].includes(patch.status)) fail("Stato lista non valido");
    next.status = patch.status;
  }
  return next;
}
function patchCount(record2, patch, now = (/* @__PURE__ */ new Date()).toISOString()) {
  const clean2 = validateCountPatch(patch);
  if ("title" in clean2 && !("titleMode" in clean2)) clean2.titleMode = "manual";
  return { ...record2, ...clean2, localRevision: record2.localRevision + 1, updatedAt: now };
}
function newCount(input, now = (/* @__PURE__ */ new Date()).toISOString()) {
  keys(input, ["countId", "listId", "category", "title", "titleMode", "varietyLabel", "rootstockLabel", "postType", "postMaterial", "componentType", "quantity", "notes", "field"]);
  id(input.countId);
  id(input.listId);
  if (!Object.hasOwn(CATEGORY_LABELS, input.category)) fail("Categoria non valida");
  const { countId, listId, category, ...patch } = input;
  return { countId, listId, category, title: CATEGORY_LABELS[category], varietyLabel: null, quantity: 0, notes: "", field: null, ...validateCountPatch(patch), revision: 0, localRevision: 0, syncState: "local", updatedAt: now, deleted: false };
}
function newList({ listId, title }, now = (/* @__PURE__ */ new Date()).toISOString()) {
  return { listId: id(listId), title: text(title, 200, { required: true, trim: true }), status: "open", revision: 0, localRevision: 0, syncState: "local", updatedAt: now, deleted: false };
}
function countDetailLines(record2) {
  const details = { plants: [["varietyLabel", "Vitigno"], ["rootstockLabel", "Portainnesto"]], posts: [["postType", "Tipo palo"], ["postMaterial", "Materiale"]], other: [["componentType", "Componente"]] };
  return (details[record2.category] ?? []).filter(([key]) => record2[key]).map(([key, label]) => `${label}: ${record2[key]}`);
}
function summarizeCounts(rows) {
  return Object.keys(CATEGORY_LABELS).map((category) => {
    const items = rows.filter((r) => !r.deleted && r.category === category);
    return { category, items, totalQuantity: items.reduce((sum, r) => sum + BigInt(quantity(r.quantity)), 0n).toString() };
  });
}

// conteggi/model.js?v=1.3.13
var CountsError2 = class extends Error {
  constructor(code, message = code, details = null) {
    super(message);
    this.name = "CountsError";
    this.code = code;
    this.details = details;
  }
};
var CATEGORY_LABELS2 = Object.freeze({ plants: "Barbatelle / Viti", posts: "Pali", other: "Altro" });
var UUID2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var fail2 = (message) => {
  throw new CountsError2("VALIDATION_ERROR", `VALIDATION_ERROR: ${message}`);
};
function keys2(value, allowed) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail2("Oggetto richiesto");
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail2(`Proprietà non ammessa: ${key}`);
}
function id2(value) {
  if (typeof value !== "string" || !UUID2.test(value)) fail2("Identificatore non valido");
  return value;
}
function text2(value, max, { required = false, trim = false } = {}) {
  if (typeof value !== "string") fail2("Testo richiesto");
  const result = trim ? value.trim() : value;
  if ([...result].length > max || required && !result.trim()) fail2(`Testo fuori limite (1–${max})`);
  return result;
}
function quantity2(value) {
  if (typeof value === "string") {
    if (!/^\d+$/.test(value)) fail2("Inserisci un intero non negativo");
    value = Number(value);
  }
  if (!Number.isSafeInteger(value) || value < 0) fail2("Inserisci un intero non negativo rappresentabile esattamente");
  return value;
}
function quantityAfter2(current, action, value) {
  quantity2(current);
  if (action === "set") return quantity2(value);
  if (action === "increment") return quantity2(current + 1);
  if (action === "decrement") return Math.max(0, current - 1);
  fail2("Azione sconosciuta");
}
function fieldAssociation2(value) {
  if (value === null) return null;
  keys2(value, ["projectId", "fieldId", "projectLabel", "fieldLabel", "varietyLabel", "associationStatus", "localRef"]);
  if (!["verified", "pending", "unavailable"].includes(value.associationStatus)) fail2("Stato campo non valido");
  const result = { projectId: value.projectId ?? null, fieldId: value.fieldId ?? null, projectLabel: text2(value.projectLabel ?? "", 200), fieldLabel: text2(value.fieldLabel ?? "", 200), associationStatus: value.associationStatus };
  if (result.projectId !== null) id2(result.projectId);
  if (result.fieldId !== null) text2(result.fieldId, 200, { required: true });
  if (value.associationStatus === "verified" && (!result.projectId || !result.fieldId)) fail2("Campo verificato senza identificatori");
  if (value.varietyLabel !== void 0) result.varietyLabel = text2(value.varietyLabel, 200);
  if (value.localRef) {
    keys2(value.localRef, ["localProjectId", "localFieldId"]);
    result.localRef = { localProjectId: text2(value.localRef.localProjectId, 200, { required: true }), localFieldId: text2(value.localRef.localFieldId, 200, { required: true }) };
  }
  return result;
}
function validateCountPatch2(patch) {
  keys2(patch, ["title", "titleMode", "varietyLabel", "rootstockLabel", "postType", "postMaterial", "componentType", "category", "listId", "quantity", "notes", "field"]);
  const next = {};
  if ("category" in patch) {
    if (!Object.hasOwn(CATEGORY_LABELS2, patch.category)) fail2("Categoria non valida");
    next.category = patch.category;
  }
  if ("listId" in patch) next.listId = id2(patch.listId);
  if ("title" in patch) next.title = text2(patch.title, 200, { required: true, trim: true });
  if ("titleMode" in patch) {
    if (!["auto", "manual"].includes(patch.titleMode)) fail2("Modalità del nome non valida");
    next.titleMode = patch.titleMode;
  }
  if ("varietyLabel" in patch) next.varietyLabel = patch.varietyLabel === null ? null : text2(patch.varietyLabel, 200, { required: true, trim: true });
  if ("rootstockLabel" in patch) next.rootstockLabel = patch.rootstockLabel === null ? null : text2(patch.rootstockLabel, 200, { required: true, trim: true });
  for (const key of ["postType", "postMaterial", "componentType"]) if (key in patch) next[key] = patch[key] === null ? null : text2(patch[key], 80, { required: true, trim: true });
  if ("quantity" in patch) next.quantity = quantity2(patch.quantity);
  if ("notes" in patch) next.notes = text2(patch.notes, 1e4);
  if ("field" in patch) next.field = fieldAssociation2(patch.field);
  return next;
}
function validateListPatch2(patch) {
  keys2(patch, ["title", "status"]);
  const next = {};
  if ("title" in patch) next.title = text2(patch.title, 200, { required: true, trim: true });
  if ("status" in patch) {
    if (!["open", "closed"].includes(patch.status)) fail2("Stato lista non valido");
    next.status = patch.status;
  }
  return next;
}
function patchCount2(record2, patch, now = (/* @__PURE__ */ new Date()).toISOString()) {
  const clean2 = validateCountPatch2(patch);
  if ("title" in clean2 && !("titleMode" in clean2)) clean2.titleMode = "manual";
  return { ...record2, ...clean2, localRevision: record2.localRevision + 1, updatedAt: now };
}
function newCount2(input, now = (/* @__PURE__ */ new Date()).toISOString()) {
  keys2(input, ["countId", "listId", "category", "title", "titleMode", "varietyLabel", "rootstockLabel", "postType", "postMaterial", "componentType", "quantity", "notes", "field"]);
  id2(input.countId);
  id2(input.listId);
  if (!Object.hasOwn(CATEGORY_LABELS2, input.category)) fail2("Categoria non valida");
  const { countId, listId, category, ...patch } = input;
  return { countId, listId, category, title: CATEGORY_LABELS2[category], varietyLabel: null, quantity: 0, notes: "", field: null, ...validateCountPatch2(patch), revision: 0, localRevision: 0, syncState: "local", updatedAt: now, deleted: false };
}
function newList2({ listId, title }, now = (/* @__PURE__ */ new Date()).toISOString()) {
  return { listId: id2(listId), title: text2(title, 200, { required: true, trim: true }), status: "open", revision: 0, localRevision: 0, syncState: "local", updatedAt: now, deleted: false };
}
function countDetailLines2(record2) {
  const details = { plants: [["varietyLabel", "Vitigno"], ["rootstockLabel", "Portainnesto"]], posts: [["postType", "Tipo palo"], ["postMaterial", "Materiale"]], other: [["componentType", "Componente"]] };
  return (details[record2.category] ?? []).filter(([key]) => record2[key]).map(([key, label]) => `${label}: ${record2[key]}`);
}
function summarizeCounts2(rows) {
  return Object.keys(CATEGORY_LABELS2).map((category) => {
    const items = rows.filter((r) => !r.deleted && r.category === category);
    return { category, items, totalQuantity: items.reduce((sum, r) => sum + BigInt(quantity2(r.quantity)), 0n).toString() };
  });
}

// conteggi/submission.js
function snapshotRecord(record2) {
  const { syncState, localRevision, conflict, deleted, ...value } = record2;
  return structuredClone(value);
}
function buildSubmission({ list, counts, contact, message = "", noticeVersion, submissionId = crypto.randomUUID() }) {
  if (!counts.length || counts.length > 500) throw new CountsError2("VALIDATION_ERROR", "Seleziona da 1 a 500 conteggi");
  if (list.syncState !== "synced" || counts.some((c) => c.syncState !== "synced")) throw new CountsError2("SYNC_UNAVAILABLE", "Sincronizza prima le righe selezionate e verifica il riepilogo");
  const result = { submissionId, snapshot: { listId: list.listId, listTitle: list.title, entries: counts.map(snapshotRecord) }, contact, message, noticeVersion };
  validateSubmission(result);
  return result;
}
function validateSubmission(value) {
  keys2(value, ["submissionId", "snapshot", "contact", "message", "noticeVersion"]);
  id2(value.submissionId);
  keys2(value.snapshot, ["listId", "listTitle", "entries"]);
  id2(value.snapshot.listId);
  text2(value.snapshot.listTitle, 200, { required: true });
  text2(value.message, 5e3);
  text2(value.noticeVersion, 200, { required: true });
  if (!Array.isArray(value.snapshot.entries) || value.snapshot.entries.length < 1 || value.snapshot.entries.length > 500) throw new CountsError2("VALIDATION_ERROR");
  const seen = /* @__PURE__ */ new Set();
  for (const record2 of value.snapshot.entries) {
    keys2(record2, ["countId", "listId", "category", "title", "titleMode", "varietyLabel", "rootstockLabel", "postType", "postMaterial", "componentType", "quantity", "notes", "field", "revision", "updatedAt"]);
    const { revision, updatedAt, ...input } = record2;
    newCount2(input);
    if (record2.listId !== value.snapshot.listId || !Number.isSafeInteger(revision) || revision < 1 || seen.has(record2.countId) || !Number.isFinite(Date.parse(updatedAt))) throw new CountsError2("VALIDATION_ERROR");
    seen.add(record2.countId);
  }
  keys2(value.contact, ["firstName", "lastName", "phone", "email", "companyName"]);
  for (const [key, max] of [["firstName", 160], ["lastName", 160], ["phone", 32], ["email", 254], ["companyName", 160]]) text2(value.contact[key] ?? "", max, { required: key !== "companyName" });
  return value;
}

// supabase/functions/_shared/production-lots-2026.js
var PRODUCTION_LOTS_2026 = [
  [
    "MOSCATO BIANCO B.",
    "I - CVT AT 57",
    "KOBER 5 BB",
    "R01/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - CVT 190",
    "KOBER 5 BB",
    "R02/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - MartiniRossi CVT G3",
    "KOBER 5 BB",
    "R03/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Martini Rossi CVT 61",
    "KOBER 5 BB",
    "R04/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "KOBER 5 BB",
    "R05/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "KOBER 5 BB",
    "R06-L/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - MartiniRossi CVT G9",
    "KOBER 5 BB",
    "R07-R/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - CVT AT 57",
    "KOBER 5 BB",
    "R08-L-R/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - CVT 190",
    "775 PAULSEN",
    "R09/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Martini Rossi CVT 61",
    "775 PAULSEN",
    "R10/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Martini Rossi CVT 70",
    "775 PAULSEN",
    "R11/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "775 PAULSEN",
    "R12/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "775 PAULSEN",
    "R13/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "775 PAULSEN",
    "R14/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "775 PAULSEN",
    "R15-L/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - MartiniRossi CVT G3",
    "775 PAULSEN",
    "R16-R/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Martini Rossi CVT 70",
    "779 PAULSEN",
    "R17/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "779 PAULSEN",
    "R18/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - CVT AT 57",
    "1103 PAULSEN",
    "R19/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - CVT 190",
    "1103 PAULSEN",
    "R20/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Martini Rossi CVT 61",
    "1103 PAULSEN",
    "R21/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Martini Rossi CVT 70",
    "1103 PAULSEN",
    "R22/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "1103 PAULSEN",
    "R23/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "1103 PAULSEN",
    "R24-L/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - CVT AT 57",
    "S.O.4",
    "R25/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - MartiniRossi CVT G3",
    "S.O.4",
    "R26/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "S.O.4",
    "R27/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "S.O.4",
    "R28-L/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - Standard",
    "157.11 C.",
    "R29/26"
  ],
  [
    "MOSCATO BIANCO B.",
    "I - CVT AT 57",
    "110 RICHTER",
    "R30/26"
  ],
  [
    "BARBERA N.",
    "I - AT 84",
    "KOBER 5 BB",
    "R31/26"
  ],
  [
    "BARBERA N.",
    "I - AT 84",
    "KOBER 5 BB",
    "R32/26"
  ],
  [
    "BARBERA N.",
    "I - CVT 83",
    "KOBER 5 BB",
    "R33/26"
  ],
  [
    "BARBERA N.",
    "I - CVT GJ1",
    "KOBER 5 BB",
    "R34/26"
  ],
  [
    "BARBERA N.",
    "I - CVT MCC 3",
    "KOBER 5 BB",
    "R35/26"
  ],
  [
    "BARBERA N.",
    "I - CVT MCC 3",
    "775 PAULSEN",
    "R36/26"
  ],
  [
    "BARBERA N.",
    "I - AT 84",
    "1103 PAULSEN",
    "R37/26"
  ],
  [
    "BARBERA N.",
    "I - CVT 83",
    "1103 PAULSEN",
    "R38/26"
  ],
  [
    "BARBERA N.",
    "I - CVT GJ1",
    "1103 PAULSEN",
    "R39/26"
  ],
  [
    "BARBERA N.",
    "I - CVT MCC 3",
    "1103 PAULSEN",
    "R40/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CN 36",
    "KOBER 5 BB",
    "R41/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CVT CN 230",
    "KOBER 5 BB",
    "R42/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CVT 71 (Michet)",
    "KOBER 5 BB",
    "R43/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CVT 423 (Picotener)",
    "KOBER 5 BB",
    "R44/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CN 36",
    "775 PAULSEN",
    "R45/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CVT CN 230",
    "775 PAULSEN",
    "R46-L/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CN 36",
    "1103 PAULSEN",
    "R47/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CVT CN 230",
    "1103 PAULSEN",
    "R48/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CVT 71 (Michet)",
    "1103 PAULSEN",
    "R49/26"
  ],
  [
    "NEBBIOLO N.",
    "I - CVT 308 (Picotener)",
    "1103 PAULSEN",
    "R50/26"
  ],
  [
    "DOLCETTO N.",
    "I - CVT 8",
    "KOBER 5 BB",
    "R51/26"
  ],
  [
    "DOLCETTO N.",
    "I - CVT 8",
    "1103 PAULSEN",
    "R52/26"
  ],
  [
    "DOLCETTO N.",
    "I - CVT CN 22",
    "775 PAULSEN",
    "R53-L/26"
  ],
  [
    "PINOT NERO N.",
    "I - Standard",
    "775 PAULSEN",
    "R54/26"
  ],
  [
    "PINOT NERO N.",
    "I - Standard",
    "775 PAULSEN",
    "R55-L/26"
  ],
  [
    "FREISA N.",
    "I - Standard",
    "775 PAULSEN",
    "R56-R/26"
  ],
  [
    "BRACHETTO N.",
    "I - Standard",
    "775 PAULSEN",
    "R57-R/26"
  ],
  [
    "GAMBA ROSSA N.",
    "I - Standard",
    "775 PAULSEN",
    "R58/26"
  ],
  [
    "GRIGNOLINO N.",
    "I - CVT AT 261",
    "775 PAULSEN",
    "R59/26"
  ],
  [
    "CABERNET SAUVIGNON N.",
    "I - ISV-F-V5",
    "775 PAULSEN",
    "R60-R/26"
  ],
  [
    "MERLOT N.",
    "I - Ampelos TEA 13",
    "775 PAULSEN",
    "R61-R/26"
  ],
  [
    "FAVORITA B.",
    "I - CVT 14",
    "KOBER 5 BB",
    "R62/26"
  ],
  [
    "FAVORITA B.",
    "I - CVT 14",
    "775 PAULSEN",
    "R63/26"
  ],
  [
    "FAVORITA B.",
    "I - CVT 14",
    "1103 PAULSEN",
    "R64/26"
  ],
  [
    "CORTESE B.",
    "I - Standard",
    "KOBER 5 BB",
    "R65/26"
  ],
  [
    "CORTESE B.",
    "I - Standard",
    "775 PAULSEN",
    "R66/26"
  ],
  [
    "ARNEIS B.",
    "I - CVT CN 32",
    "775 PAULSEN",
    "R67/26"
  ],
  [
    "ARNEIS B.",
    "I - CVT CN 15",
    "775 PAULSEN",
    "R68/26"
  ],
  [
    "ARNEIS B.",
    "I - CVT CN 32",
    "775 PAULSEN",
    "R69-R/26"
  ],
  [
    "CHARDONNAY B.",
    "I - ISV CONEGLIANO 1",
    "S.O.4",
    "R70/26"
  ],
  [
    "CHARDONNAY B.",
    "I - ISV CONEGLIANO 1",
    "775 PAULSEN",
    "R71/26"
  ],
  [
    "CHARDONNAY B.",
    "I - Standard",
    "775 PAULSEN",
    "R72/26"
  ],
  [
    "VIOGNIER B.",
    "I - Standard",
    "775 PAULSEN",
    "R73/26"
  ],
  [
    "SAUVIGNON B.",
    "I - Enotria 565",
    "775 PAULSEN",
    "R74-R/26"
  ],
  [
    "TIMORASSO B.",
    "I - Standard",
    "KOBER 5 BB",
    "R75/26"
  ],
  [
    "TIMORASSO B.",
    "I - Standard",
    "S.O.4",
    "R76/26"
  ],
  [
    "REGINA B.",
    "I - Standard",
    "775 PAULSEN",
    "R77/26"
  ],
  [
    "ITALIA B.",
    "I - Standard",
    "775 PAULSEN",
    "R78/26"
  ],
  [
    "VICTORIA B.",
    "I - Standard",
    "775 PAULSEN",
    "R79/26"
  ],
  [
    "PIZZUTELLO BIANCO B.",
    "I - Standard",
    "775 PAULSEN",
    "R80/26"
  ],
  [
    "S. ANNA DI LIPSIA B.",
    "I - Standard",
    "775 PAULSEN",
    "R81/26"
  ],
  [
    "SULTANINA BIANCA B.",
    "I - Standard",
    "775 PAULSEN",
    "R82/26"
  ],
  [
    "CARDINAL N.",
    "I - Standard",
    "775 PAULSEN",
    "R83/26"
  ],
  [
    "MOSCATO D AMBURGO N.",
    "I - Standard",
    "775 PAULSEN",
    "R84/26"
  ],
  [
    "ISABELLA N.",
    "I - Standard",
    "775 PAULSEN",
    "R85/26"
  ],
  [
    "RED FLAME N.",
    "I - Standard",
    "775 PAULSEN",
    "R86/26"
  ],
  [
    "MICHELE PALIERI N.",
    "I - Standard",
    "775 PAULSEN",
    "R87/26"
  ],
  [
    "BLACK MAGIC N.",
    "I - Standard",
    "775 PAULSEN",
    "R88/26"
  ]
];

// supabase/functions/_shared/lot-lookup.js
function normalized(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
function cloneKey(value) {
  return normalized(value).replace(/^i /, "");
}
function resolveProductionLot({ variety, clone, rootstock } = {}) {
  if (!variety || !clone || !rootstock || [variety, clone, rootstock].some((value) => normalized(value) === "altro"))
    return { status: "unknown", lot: null, candidates: [] };
  const key = [normalized(variety), cloneKey(clone), normalized(rootstock)].join("|");
  const candidates = [...new Set(PRODUCTION_LOTS_2026.filter(([v, c, r]) => [normalized(v), cloneKey(c), normalized(r)].join("|") === key).map(([, , , lot]) => lot))];
  if (candidates.length === 1) return { status: "unique", lot: candidates[0], candidates };
  if (candidates.length > 1) return { status: "ambiguous", lot: null, candidates };
  return { status: "unknown", lot: null, candidates: [] };
}

// supabase/functions/_shared/quote-request.js
var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
var clean = (value, max = 160) => String(value ?? "").trim().slice(0, max);
function validateQuoteContact(raw = {}) {
  const contact = {
    firstName: clean(raw.firstName),
    lastName: clean(raw.lastName),
    companyName: clean(raw.companyName),
    phone: clean(raw.phone, 32),
    email: clean(raw.email, 254).toLowerCase()
  };
  if (!contact.firstName) throw new TypeError("Nome obbligatorio");
  if (!contact.lastName) throw new TypeError("Cognome obbligatorio");
  if (!contact.phone) throw new TypeError("Telefono obbligatorio");
  if (!EMAIL.test(contact.email)) throw new TypeError("E-mail non valida");
  return contact;
}
function buildQuoteRequest({ project, fields, fieldIds, contact }) {
  const person = validateQuoteContact(contact);
  const wanted = [...new Set(fieldIds ?? [])];
  if (!wanted.length || wanted.length > 50) throw new TypeError("Seleziona almeno un campo");
  const byId = new Map((fields ?? []).map((field) => [String(field.client_field_id), field]));
  if (wanted.some((id3) => !byId.has(String(id3)))) throw new TypeError("Campo non appartenente al progetto");
  const details = wanted.map((id3) => {
    const field = byId.get(String(id3)), design = field.design_data ?? {};
    const lot = resolveProductionLot({ variety: design.grapeVariety, clone: design.cloneSelection, rootstock: design.rootstock });
    const plants = Math.max(0, Math.round(Number(field.simulated_plants) || 0));
    const commercial = Math.max(0, Math.round(Number(field.commercial_plants_25) || 0)) || Math.ceil(plants / 25) * 25;
    const lines = [
      `Campo: ${clean(field.label, 120) || "Campo"}`,
      `Superficie: ${Math.round(Number(field.gross_area_m2) || 0)} m²`,
      `Quantità commerciale barbatelle: ${commercial}`,
      `Vitigno: ${clean(design.grapeVariety) || "Da definire"}`,
      `Clone: ${clean(design.cloneSelection) || "Da definire"}`,
      `Portainnesto: ${clean(design.rootstock) || "Da definire"}`,
      `Lotto univoco: ${lot.lot ?? "Da assegnare (verificare in vivaio)"}`
    ];
    return { id: String(id3), lotStatus: lot.status, lot: lot.lot, candidates: lot.candidates, lines };
  });
  const text3 = [
    `Richiesta preventivo · ${clean(project?.public_code) || "progetto senza codice"}`,
    `Progetto: ${clean(project?.name) || "Il mio impianto"}`,
    `Cliente: ${person.firstName} ${person.lastName}`,
    `Azienda: ${person.companyName || "—"}`,
    `Telefono: ${person.phone}`,
    `E-mail: ${person.email}`,
    "",
    ...details.flatMap((detail) => [...detail.lines, ""]),
    "Lotti e quantità sono indicativi: verificare la disponibilità commerciale prima di formulare un’offerta."
  ].join("\n");
  return { fieldIds: wanted.map(String), contact: person, details, text: text3 };
}

// supabase/functions/_shared/counts-email.js
var escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function composeCountsEmail(submission, { from, assetBase = "https://progettaimpianto.vivaiobice.com/" } = {}) {
  const { snapshot, contact, message, acceptedAt, submissionId } = submission;
  const year = new Date(acceptedAt).getFullYear();
  const lines = snapshot.entries.map((row) => [`${CATEGORY_LABELS[row.category]} · ${row.title}`, `Quantità: ${row.quantity}`, ...countDetailLines(row), row.field ? `Campo: ${row.field.associationStatus === "unavailable" ? "non disponibile" : row.field.fieldLabel}` : "", row.notes ? `Note: ${row.notes}` : ""].filter(Boolean).join("\n"));
  const signature = `Uno strumento Vivai Obice
© ${year} Vivai Obice. Tutti i diritti riservati.`;
  const content = [`Conteggi | Vivai Obice`, `Rimesse, pali e appunti di campo`, `Lista: ${snapshot.listTitle}`, `Riepilogo trasmesso: ${acceptedAt}`, `Riferimento: ${submissionId}`, ...lines, "", `Da: ${contact.firstName} ${contact.lastName}`, contact.companyName ? `Azienda: ${contact.companyName}` : "", `Telefono: ${contact.phone}`, `E-mail: ${contact.email}`, message ? `Messaggio: ${message}` : "", "L’invio non costituisce un ordine.", signature].filter(Boolean).join("\n\n");
  return { from, to: ["info@vivaiobice.com"], reply_to: contact.email, subject: "Conteggi | Vivai Obice", text: content, html: `<div style="font-family:Arial,sans-serif;color:#142019;max-width:680px"><img src="${escape(new URL("assets/logo-vivai-obice-v14.png", assetBase).href)}" width="230" alt="Vivai Obice"><h1>Conteggi</h1><p>Rimesse, pali e appunti di campo</p><div style="white-space:pre-wrap">${escape(content)}</div><p><a href="https://www.vivaiobice.com/">Sito</a> · <a href="https://www.vivaiobice.com/contatti">Contatti</a> · <a href="https://www.vivaiobice.com/privacypolicy">Privacy</a></p></div>` };
}
async function deliverWithResend(body, { apiKey, idempotencyKey, fetch = globalThis.fetch }) {
  const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey }, body: JSON.stringify(body) });
  if (!response.ok) {
    const error = new Error("Invio non confermato");
    error.definitive = response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429;
    throw error;
  }
  const result = await response.json();
  if (!result.id) throw new Error("Risposta provider non confermata");
  return result;
}

// supabase/functions/_shared/counts-handler.js
var status = { AUTH_REQUIRED: 401, NOT_FOUND_OR_FORBIDDEN: 404, VERSION_CONFLICT: 409, FIELD_UNAVAILABLE: 409, NOTICE_REQUIRED: 403, ADMIN_REQUIRED: 403, SERVICE_DISABLED: 503, SYNC_UNAVAILABLE: 503, VALIDATION_ERROR: 400 };
function verifiedCountsIdentity(user) {
  return user?.id ? { id: user.id, isAnonymous: user.is_anonymous !== false, isAdmin: user.app_metadata?.role === "admin" } : null;
}
function createCountsHandler({ flags, authenticate, repository, deliver = null, composeEmail = composeCountsEmail }, mode = "api") {
  return async (request) => {
    const origin = request.headers.get("Origin");
    const headers = { "Content-Type": "application/json", "Cache-Control": "no-store", "Vary": "Origin" };
    const respond = (body, code = 200) => new Response(JSON.stringify(body), { status: code, headers });
    try {
      if (origin && !flags.allowedOrigins?.includes(origin)) throw new CountsError("NOT_FOUND_OR_FORBIDDEN");
      if (origin) headers["Access-Control-Allow-Origin"] = origin;
      headers["Access-Control-Allow-Headers"] = "authorization, apikey, content-type, x-client-info";
      headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
      if (request.method !== "POST") return respond({ code: "VALIDATION_ERROR", error: "Metodo non consentito" }, 405);
      if (!flags.sync || mode === "admin" && !flags.admin || mode === "submit" && !flags.submit) throw new CountsError("SERVICE_DISABLED", "Servizio non ancora attivato");
      const user = await authenticate(request.headers.get("Authorization"));
      if (!user?.id) throw new CountsError("AUTH_REQUIRED", "Sessione non valida");
      if (mode === "admin" && (user.isAnonymous || !user.isAdmin)) throw new CountsError("ADMIN_REQUIRED", "Accesso amministrativo non autorizzato");
      const raw = await request.text();
      if (new TextEncoder().encode(raw).length > 2e6) throw new CountsError("VALIDATION_ERROR", "Richiesta troppo grande");
      let body;
      try {
        body = JSON.parse(raw);
      } catch {
        throw new CountsError("VALIDATION_ERROR");
      }
      keys(body, ["action", "input", "environment"]);
      if (body.environment !== flags.environment) throw new CountsError("VALIDATION_ERROR", "Ambiente non valido");
      const context = { owner: user.id, environment: flags.environment };
      const { action, input = {} } = body;
      if (mode === "admin") return respond(await repository.admin(action, input, context));
      if (mode === "api" && action === "capabilities") {
        keys(input, []);
        return respond({ sync: Boolean(flags.sync), submit: Boolean(flags.submit), emailReady: Boolean(flags.emailEnabled && deliver), noticeVersion: flags.noticeVersion, environment: flags.environment });
      }
      if (mode === "api" && action === "notice") {
        keys(input, ["version"]);
        if (input.version !== flags.noticeVersion) throw new CountsError("VALIDATION_ERROR", "Avviso non aggiornato");
        await repository.notice({ ...context, version: input.version });
        return respond({ acknowledged: true });
      }
      if (user.isAnonymous !== false && !await repository.hasNotice({ ...context, version: flags.noticeVersion })) throw new CountsError("NOTICE_REQUIRED", "Leggi l’avviso prima della sincronizzazione");
      if (mode === "submit") {
        validateSubmission(input);
        let contact;
        try {
          contact = validateQuoteContact(input.contact);
        } catch (error) {
          throw new CountsError("VALIDATION_ERROR", error.message);
        }
        for (const key of Object.keys(contact)) if (contact[key] !== String(input.contact[key] ?? "").trim() && (key !== "email" || contact[key] !== input.contact[key].trim().toLowerCase())) throw new CountsError("VALIDATION_ERROR", "Recapito fuori limite");
        const accepted = await repository.acceptSubmission({ ...context, ...input, contact, requiredNoticeVersion: flags.noticeVersion });
        if (!deliver) return respond({ ...accepted, emailState: "pending" });
        const body2 = composeEmail(accepted, flags.email);
        const claim = await repository.claimDelivery({ ...context, submissionId: accepted.submissionId, body: body2 });
        if (!claim.send) return respond({ ...accepted, emailState: claim.state, providerAcceptedAt: claim.providerAcceptedAt });
        let state, providerId = null;
        try {
          const result = await deliver(claim.body, `counts:${accepted.submissionId}`);
          providerId = result.id;
          state = "provider_accepted";
        } catch (error) {
          state = error.definitive ? "failed" : "uncertain";
        }
        await repository.finishDelivery({ ...context, submissionId: accepted.submissionId, state, providerId });
        return respond({ ...accepted, emailState: state });
      }
      if (action === "pull") {
        keys(input, ["cursor"]);
        return respond(await repository.pull(context, input));
      }
      if (action === "mutate") {
        keys(input, ["operationId", "kind", "entityId", "expectedRevision", "value", "blocked"]);
        id(input.operationId);
        id(input.entityId);
        if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 0) throw new CountsError("VALIDATION_ERROR");
        const v = input.value;
        let value;
        if (input.kind === "list") {
          keys(v, ["listId", "title", "status", "deleted", "revision", "localRevision", "syncState", "updatedAt"]);
          newList(v);
          value = { listId: id(v.listId), ...validateListPatch({ title: v.title, status: v.status }), deleted: v.deleted ?? false };
        } else if (input.kind === "count") {
          keys(v, ["countId", "listId", "category", "title", "titleMode", "varietyLabel", "rootstockLabel", "postType", "postMaterial", "componentType", "quantity", "notes", "field", "deleted", "revision", "localRevision", "syncState", "updatedAt"]);
          const { revision, localRevision, syncState, updatedAt, deleted, ...inputCount } = v;
          const created = newCount(inputCount);
          const { revision: r, localRevision: l, syncState: s, updatedAt: u, ...clean2 } = created;
          value = { ...clean2, deleted: deleted ?? false };
          if (value.field && repository.validateField) value.field = await repository.validateField({ ...context, value });
        } else throw new CountsError("VALIDATION_ERROR");
        if (typeof value.deleted !== "boolean" || (value.countId ?? value.listId) !== input.entityId) throw new CountsError("VALIDATION_ERROR");
        return respond(await repository.apply({ ...context, kind: input.kind, operationId: input.operationId, expectedRevision: input.expectedRevision, value }));
      }
      throw new CountsError("VALIDATION_ERROR", "Operazione non consentita");
    } catch (error) {
      const code = error.code ?? "SYNC_UNAVAILABLE";
      return respond({ code, error: error.code ? error.message : "Servizio temporaneamente non disponibile", ...code === "VERSION_CONFLICT" ? { details: error.details } : {} }, status[code] ?? 503);
    }
  };
}

// supabase/functions/_shared/counts-repository.js
var codes = ["VALIDATION_ERROR", "NOT_FOUND_OR_FORBIDDEN", "VERSION_CONFLICT", "FIELD_UNAVAILABLE", "NOTICE_REQUIRED"];
function unwrap({ data, error }) {
  if (error) {
    const code = codes.find((c) => error.message?.includes(c)) ?? "SYNC_UNAVAILABLE";
    let details;
    try {
      details = JSON.parse(error.details);
    } catch {
    }
    throw new CountsError(code, code, details);
  }
  return data;
}
var record = (row) => ({ ...row.data, revision: Number(row.revision), updatedAt: row.updated_at });
function createCountsRepository(client) {
  const owned = (table, context) => client.from(table).select("*").eq("owner_user_id", context.owner).eq("environment", context.environment);
  const rpc = async (name, params) => unwrap(await client.rpc(name, params));
  async function safeField(field, context) {
    if (!field || field.associationStatus !== "verified") return field;
    const project = unwrap(await client.from("projects").select("id").eq("id", field.projectId).eq("owner_user_id", context.owner).eq("environment", context.environment).is("deleted_at", null).maybeSingle());
    const row = project && unwrap(await client.from("project_fields").select("client_field_id").eq("project_id", field.projectId).eq("client_field_id", field.fieldId).eq("owner_user_id", context.owner).is("deleted_at", null).maybeSingle());
    return row ? field : { projectId: field.projectId, fieldId: field.fieldId, projectLabel: "", fieldLabel: "", associationStatus: "unavailable" };
  }
  return {
    async notice({ owner, environment, version }) {
      unwrap(await client.from("counts_notice_receipts").upsert({ owner_user_id: owner, environment, version }, { onConflict: "owner_user_id,environment,version" }));
    },
    async hasNotice(context) {
      return Boolean(unwrap(await owned("counts_notice_receipts", context).eq("version", context.version).maybeSingle()));
    },
    async apply({ owner, environment, operationId, kind, expectedRevision, value }) {
      try {
        return await rpc("counts_apply", { p_owner: owner, p_environment: environment, p_operation: operationId, p_kind: kind, p_expected: expectedRevision, p_value: value });
      } catch (error) {
        if (error.details?.current?.field) error.details.current.field = await safeField(error.details.current.field, { owner, environment });
        throw error;
      }
    },
    async pull(context, { cursor = {} } = {}) {
      const tables = ["counts_lists", "counts_entries", "counts_submissions"];
      const arrays = await Promise.all(tables.map(async (table) => {
        let query = owned(table, context).order("id").limit(201);
        if (cursor[table]) query = query.gt("id", cursor[table]);
        if (cursor[table] === "done") return [];
        return unwrap(await query);
      }));
      const nextCursor = {};
      let more = false;
      for (let i = 0; i < tables.length; i++) {
        const rows = arrays[i];
        if (rows.length > 200) {
          rows.pop();
          nextCursor[tables[i]] = rows.at(-1).id;
          more = true;
        } else nextCursor[tables[i]] = "done";
      }
      const [lists, entries, submissions] = arrays;
      const counts = await Promise.all(entries.map(async (row) => {
        const value = record(row);
        value.field = await safeField(value.field, context);
        return value;
      }));
      const deliveries = submissions.length ? unwrap(await owned("counts_deliveries", context).in("submission_id", submissions.map((s) => s.id))) : [];
      const byId = new Map(deliveries.map((d) => [d.submission_id, d]));
      return { lists: lists.map(record), counts, submissions: submissions.map((s) => ({ submissionId: s.id, snapshot: s.snapshot, contact: s.contact, message: s.message, noticeVersion: s.notice_version, acceptedAt: s.accepted_at, emailState: byId.get(s.id)?.state ?? "pending", providerAcceptedAt: byId.get(s.id)?.provider_accepted_at })), nextCursor: more ? nextCursor : null };
    },
    acceptSubmission: ({ owner, environment, submissionId, snapshot, contact, message, noticeVersion, requiredNoticeVersion }) => rpc("counts_accept_submission", { p_owner: owner, p_environment: environment, p_key: submissionId, p_snapshot: snapshot, p_contact: contact, p_message: message, p_notice: noticeVersion, p_required_notice: requiredNoticeVersion }),
    claimDelivery: ({ owner, environment, submissionId, body }) => rpc("counts_claim_delivery", { p_owner: owner, p_environment: environment, p_key: submissionId, p_body: body }),
    finishDelivery: ({ owner, environment, submissionId, state, providerId }) => rpc("counts_finish_delivery", { p_owner: owner, p_environment: environment, p_key: submissionId, p_state: state, p_provider_id: providerId }),
    async admin(action, input, context) {
      const allowed = { listUserLists: ["ownerKind", "from", "to", "listStatus", "hasSubmission", "cursor", "limit"], getUserList: ["listId"], listSubmissions: ["ownerKind", "from", "to", "emailState", "cursor", "limit"], getSubmission: ["submissionId"] }[action];
      if (!allowed) throw new CountsError("VALIDATION_ERROR");
      keys(input, allowed);
      for (const k of ["listId", "submissionId", "cursor"]) if (input[k]) id(input[k]);
      for (const k of ["from", "to"]) if (input[k] && !Number.isFinite(Date.parse(input[k]))) throw new CountsError("VALIDATION_ERROR");
      if (input.limit !== void 0 && (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 100)) throw new CountsError("VALIDATION_ERROR");
      if (input.ownerKind && !["guest", "user"].includes(input.ownerKind)) throw new CountsError("VALIDATION_ERROR");
      if (input.listStatus && !["open", "closed"].includes(input.listStatus)) throw new CountsError("VALIDATION_ERROR");
      if (input.hasSubmission !== void 0 && typeof input.hasSubmission !== "boolean") throw new CountsError("VALIDATION_ERROR");
      const result = await rpc("counts_admin_read", { p_environment: context.environment, p_action: action, p_input: input });
      if (result.counts) result.counts = result.counts.map((count) => ({ ...count, field: count.field ? { associationStatus: "unavailable", projectId: null, fieldId: null, projectLabel: "", fieldLabel: "" } : null }));
      return result;
    }
  };
}

// supabase/functions/_shared/counts-config.js
function resolveCountsFlags(get) {
  const enabled = (key, fallback) => get(key) ? get(key) === "true" : fallback;
  return {
    sync: enabled("COUNTS_SYNC_ENABLED", true),
    admin: enabled("COUNTS_ADMIN_ENABLED", true),
    submit: enabled("COUNTS_SUBMIT_ENABLED", true),
    environment: get("COUNTS_ENVIRONMENT") || "LIVE",
    noticeVersion: get("COUNTS_NOTICE_VERSION") || "counts-v1-2026-10-09",
    allowedOrigins: (get("COUNTS_ALLOWED_ORIGINS") || "https://progettaimpianto.vivaiobice.com").split(",").map((value) => value.trim()).filter(Boolean),
    emailEnabled: Boolean(enabled("COUNTS_EMAIL_ENABLED", true) && get("RESEND_API_KEY") && get("QUOTE_EMAIL_FROM")),
    email: { from: get("QUOTE_EMAIL_FROM"), assetBase: get("CONFIGURATOR_BASE_URL") || "https://progettaimpianto.vivaiobice.com/" }
  };
}

// supabase/functions/_shared/counts-runtime.ts
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
function countsRuntime(mode) {
  const get = (key) => Deno.env.get(key) ?? "";
  const client = createClient(get("SUPABASE_URL"), get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
  const flags = resolveCountsFlags(get);
  return createCountsHandler({ flags, repository: createCountsRepository(client), authenticate: async (header) => {
    if (!header?.startsWith("Bearer ")) return null;
    const { data, error } = await client.auth.getUser(header.slice(7));
    if (error) return null;
    return verifiedCountsIdentity(data?.user);
  }, ...flags.emailEnabled ? { deliver: (body, key) => deliverWithResend(body, { apiKey: get("RESEND_API_KEY"), idempotencyKey: key }) } : {} }, mode);
}

// supabase/functions/submit-counts/index.ts
Deno.serve(countsRuntime("submit"));
