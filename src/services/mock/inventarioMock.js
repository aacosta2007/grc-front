// Inventario de ingreso simulado. Responde con la misma forma que el backend (contrato del brief §2)
// y aplica sus reglas: 404 sin acta, 409 de negocio, 400 de validación y 403 para el ASESOR al eliminar.
// Las fotos y las firmas se guardan como data-URL y se devuelven como Blob, como las descargas reales.
import { db, persist, nextId, delay } from './db';
import { dataUrlABlob, firmaEjemplo, placeholderFotoBase64 } from './placeholders';
import {
  CATEGORIA_INVENTARIO,
  ESTADO_ORDEN,
  FOTOS_MAX_CANTIDAD,
  KILOMETRAJE_MAX,
  NIVELES_COMBUSTIBLE,
  TIPOS_DANO,
  TIPO_OBSERVACION,
  ROLES,
} from '../../utils/constants';

class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const clone = (x) => JSON.parse(JSON.stringify(x));
const nombreUsuario = (id) => (db.usuarios.find((u) => u.id === id) || {}).nombre || '—';
// dd/MM/yyyy HH:mm, como el texto de la observación del backend
const fechaHoraCorta = (iso) => {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const now = () => new Date().toISOString();

const { TESTIGO, VIDRIO, ACCESORIO, CARROCERIA } = CATEGORIA_INVENTARIO;

// Catálogo provisional (los códigos definitivos salen del SQL del bloque 2 del backend)
const DEF_CATALOGO = [
  [TESTIGO, [
    ['CHECK_ENGINE', 'Check Engine'], ['ABS', 'ABS'], ['AIRBAG', 'Airbag'], ['DIRECCION', 'Dirección'], ['FRENO', 'Freno'],
    ['BATERIA', 'Batería'], ['PRESION_ACEITE', 'Presión de aceite'], ['TEMPERATURA', 'Temperatura'], ['OTROS', 'Otros'],
  ]],
  [VIDRIO, [
    ['PARABRISAS', 'Parabrisas'], ['VIDRIO_TRASERO', 'Vidrio trasero'], ['VIDRIO_PUERTA_DEL_IZQ', 'Puerta delantera izq.'],
    ['VIDRIO_PUERTA_DEL_DER', 'Puerta delantera der.'], ['VIDRIO_PUERTA_TRAS_IZQ', 'Puerta trasera izq.'], ['VIDRIO_PUERTA_TRAS_DER', 'Puerta trasera der.'],
  ]],
  [ACCESORIO, [
    ['LLAVE_PRINCIPAL', 'Llave principal'], ['LLAVE_REPUESTO', 'Llave de repuesto'], ['CONTROL_ALARMA', 'Control (alarma)'],
    ['MANUAL_PROPIETARIO', 'Manual de propietario'], ['GATO', 'Gato'], ['LLAVE_TUERCAS', 'Llave de tuercas'], ['RUEDA_REPUESTO', 'Rueda de repuesto'],
    ['TRIANGULO_SEGURIDAD', 'Triángulo de seguridad'], ['TAPETES', 'Tapetes'], ['KIT_CARRETERA', 'Kit de carretera'], ['PLANTA', 'Planta'],
    ['BANDEJA', 'Bandeja'], ['PROTECTOR_RTO', 'Protector RTO'], ['ANTENA', 'Antena'], ['EXPLORADORAS', 'Exploradoras'],
    ['VEHICULO_LIMPIO', 'Vehículo limpio'], ['HERRAMIENTA', 'Herramienta'], ['RADIO', 'Radio'], ['COJINERIA_ACCESORIOS', 'Cojinería / Accesorios'],
  ]],
  [CARROCERIA, [
    ['BUMPER_DEL', 'Bumper delantero'], ['GUARDAFANGO_DEL_IZQ', 'Guardafango del. izq.'], ['CAPO', 'Capó'],
    ['GUARDAFANGO_DEL_DER', 'Guardafango del. der.'], ['PUERTA_DEL_IZQ', 'Puerta del. izq.'], ['TECHO', 'Techo'],
    ['PUERTA_DEL_DER', 'Puerta del. der.'], ['PUERTA_TRAS_IZQ', 'Puerta tras. izq.'], ['PUERTA_TRAS_DER', 'Puerta tras. der.'],
    ['GUARDAFANGO_TRAS_IZQ', 'Guardafango tras. izq.'], ['BAUL', 'Baúl / Compuerta'], ['GUARDAFANGO_TRAS_DER', 'Guardafango tras. der.'],
    ['BUMPER_TRAS', 'Bumper trasero'], ['ESPEJO_IZQ', 'Espejo izq.'], ['ESPEJO_DER', 'Espejo der.'], ['FAROLAS', 'Farolas'],
    ['STOPS', 'Stops'], ['RINES', 'Rines'], ['ESTRIBOS', 'Estribos'],
  ]],
];

let idItem = 0;
export const CATALOGO_INVENTARIO_MOCK = DEF_CATALOGO.map(([categoria, items]) => ({
  categoria,
  items: items.map(([codigo, nombre], i) => ({ idItemInventario: ++idItem, codigo, nombre, orden: i + 1, categoria })),
}));
const ITEMS = CATALOGO_INVENTARIO_MOCK.flatMap((g) => g.items);
const itemPorId = (id) => ITEMS.find((i) => i.idItemInventario === Number(id));

// Acta de ejemplo en la orden 2478 (activa, con ingreso al taller): daños, testigos, firmas y 3 fotos.
// La 2481 queda sin acta para probar el formulario.
const ID_ORDEN_SEMILLA = 2478;
function inventariosSemilla() {
  const orden = db.ordenes.find((o) => o.id === ID_ORDEN_SEMILLA);
  if (!orden || !orden.fechaIngresoReparacion) return [];
  const fecha = orden.fechaIngresoReparacion;
  const cliente = db.clientes.find((c) => c.id === orden.idCliente) || {};
  const porCodigo = (codigo) => ITEMS.find((i) => i.codigo === codigo).idItemInventario;
  const marcados = new Set(['CHECK_ENGINE', 'FRENO', 'PARABRISAS', 'LLAVE_PRINCIPAL', 'MANUAL_PROPIETARIO', 'GATO', 'LLAVE_TUERCAS', 'RUEDA_REPUESTO', 'TAPETES', 'ANTENA', 'RADIO']);
  const danos = [
    ['BUMPER_DEL', 'RAYON'], ['BUMPER_DEL', 'GOLPE'], ['CAPO', 'ABOLLADURA'], ['GUARDAFANGO_DEL_IZQ', 'GOLPE'],
    ['FAROLAS', 'ROTO_FALTANTE'], ['PUERTA_DEL_IZQ', 'RAYON'],
  ];
  const fotos = ['FRENTE', 'LATERAL IZQ', 'TABLERO'];
  return [
    {
      idInventario: 1,
      idOrden: orden.id,
      createAt: fecha,
      idUsuario: 2,
      kilometraje: 48210,
      nivelCombustible: 'UN_CUARTO',
      observaciones: 'Vehículo ingresa sin tapa de gasolina. Rayones previos en puerta delantera izquierda.',
      nombreFirmaCliente: cliente.nombre || 'Cliente de prueba',
      documentoFirmaCliente: cliente.documento || '1032456789',
      detalles: ITEMS.filter((i) => i.categoria !== CARROCERIA).map((i) => ({ idItemInventario: i.idItemInventario, marcado: marcados.has(i.codigo) })),
      danos: danos.map(([codigo, tipoDano]) => ({ idItemInventario: porCodigo(codigo), tipoDano })),
      imagenes: fotos.map((f, i) => ({ id: i + 1, url: placeholderFotoBase64(`INV ${f}`, i), nombre: `inventario_${orden.id}_${i + 1}.svg`, fecha })),
      firmaTaller: firmaEjemplo(0),
      firmaCliente: firmaEjemplo(1),
    },
  ];
}

const inventarios = () => {
  // Bases guardadas antes de este módulo o recién sembradas: se siembra el acta de ejemplo
  if (!db.inventarios) db.inventarios = inventariosSemilla();
  return db.inventarios;
};

const getOrden = (idOrden) => {
  const o = db.ordenes.find((x) => x.id === Number(idOrden));
  if (!o) throw new ApiError(`No existe la orden de reparación con id ${idOrden}`, 404);
  return o;
};
const ordenAbierta = (o) => o.estado === ESTADO_ORDEN.ACTIVA && !o.fechaEntregaReal;

const leerComoDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

// Respuesta del GET (misma forma que InventarioResponseDto)
function aRespuesta(inv) {
  const orden = db.ordenes.find((o) => o.id === inv.idOrden) || {};
  const veh = db.vehiculos.find((v) => v.id === orden.idVehiculo) || {};
  const cli = db.clientes.find((c) => c.id === orden.idCliente) || {};
  const usuario = db.usuarios.find((u) => u.id === inv.idUsuario) || {};
  const marcados = Object.fromEntries(inv.detalles.map((d) => [d.idItemInventario, d.marcado]));
  const detalles = CATALOGO_INVENTARIO_MOCK.filter((g) => g.categoria !== CARROCERIA).map((g) => ({
    categoria: g.categoria,
    items: g.items.map((i) => ({ idItemInventario: i.idItemInventario, codigo: i.codigo, nombre: i.nombre, marcado: !!marcados[i.idItemInventario] })),
  }));
  const porPieza = new Map();
  inv.danos.forEach((d) => {
    if (!porPieza.has(d.idItemInventario)) porPieza.set(d.idItemInventario, []);
    porPieza.get(d.idItemInventario).push(d.tipoDano);
  });
  const danos = ITEMS.filter((i) => porPieza.has(i.idItemInventario)).map((i) => ({
    idItemInventario: i.idItemInventario,
    codigo: i.codigo,
    nombre: i.nombre,
    tiposDano: porPieza.get(i.idItemInventario),
  }));
  return {
    idInventario: inv.idInventario,
    createAt: inv.createAt,
    usuario: { idUsuario: usuario.id, nombreCompleto: usuario.nombre },
    vehiculo: { idVehiculo: veh.id, placa: veh.placa, marca: veh.marca, modelo: veh.modelo, anio: veh.anio, color: veh.color, vin: veh.vin },
    cliente: { idPersona: cli.id, documento: cli.documento, nombreCompleto: cli.nombre, celular: cli.celular, correo: cli.correo },
    kilometraje: inv.kilometraje,
    nivelCombustible: inv.nivelCombustible,
    observaciones: inv.observaciones,
    nombreFirmaCliente: inv.nombreFirmaCliente,
    documentoFirmaCliente: inv.documentoFirmaCliente,
    detalles,
    danos,
    piezasConDano: danos.length,
    // Como el backend: sin `nombre`
    imagenes: inv.imagenes.map((img) => ({ id: img.id, url: `/api/inventario/imagenes/${img.id}`, fecha: img.fecha })),
  };
}

export async function getCatalogoInventario() {
  await delay();
  return CATALOGO_INVENTARIO_MOCK.map((g) => ({ categoria: g.categoria, items: g.items.map((i) => ({ idItemInventario: i.idItemInventario, codigo: i.codigo, nombre: i.nombre, orden: i.orden })) }));
}

export async function getInventario(idOrden) {
  await delay();
  getOrden(idOrden);
  const inv = inventarios().find((i) => i.idOrden === Number(idOrden));
  if (!inv) throw new ApiError(`La orden ${idOrden} no tiene inventario`, 404);
  return aRespuesta(inv);
}

function validarDatos(datos) {
  const campos = {};
  const km = datos.kilometraje;
  if (!Number.isInteger(km) || km < 0 || km > KILOMETRAJE_MAX) campos.kilometraje = `Debe estar entre 0 y ${KILOMETRAJE_MAX}`;
  if (!NIVELES_COMBUSTIBLE.some((n) => n.id === datos.nivelCombustible)) campos.nivelCombustible = 'Nivel de combustible inválido';
  if ((datos.observaciones || '').length > 500) campos.observaciones = 'Máximo 500 caracteres';
  const nombre = (datos.nombreFirmaCliente || '').trim();
  if (!nombre || nombre.length > 100) campos.nombreFirmaCliente = 'Obligatorio, máximo 100 caracteres';
  if (!/^\d{1,10}$/.test(datos.documentoFirmaCliente || '')) campos.documentoFirmaCliente = 'Solo dígitos, máximo 10';
  if (Object.keys(campos).length) throw Object.assign(new ApiError('Datos inválidos', 400), { campos });

  // Hoja completa: cada ítem de TESTIGO, VIDRIO y ACCESORIO exactamente una vez
  const esperados = ITEMS.filter((i) => i.categoria !== CARROCERIA).map((i) => i.idItemInventario);
  const vistos = new Set();
  (datos.detalles || []).forEach((d) => {
    const item = itemPorId(d.idItemInventario);
    if (!item) throw new ApiError(`El ítem ${d.idItemInventario} no existe o está inactivo`, 409);
    if (item.categoria === CARROCERIA) throw new ApiError('La carrocería va en "danos", no en "detalles"', 409);
    if (vistos.has(item.idItemInventario)) throw new ApiError(`El ítem ${item.nombre} está repetido`, 409);
    vistos.add(item.idItemInventario);
  });
  if (esperados.some((id) => !vistos.has(id))) throw new ApiError('La hoja está incompleta: faltan ítems del inventario', 409);

  const combinaciones = new Set();
  (datos.danos || []).forEach((d) => {
    const item = itemPorId(d.idItemInventario);
    if (!item || item.categoria !== CARROCERIA) throw new ApiError('Solo las piezas de carrocería pueden tener daños', 409);
    if (!TIPOS_DANO.some((t) => t.id === d.tipoDano)) throw new ApiError('Tipo de daño inválido', 400);
    const clave = `${d.idItemInventario}-${d.tipoDano}`;
    if (combinaciones.has(clave)) throw new ApiError(`Daño repetido en ${item.nombre}`, 409);
    combinaciones.add(clave);
  });
}

export async function crearInventario(idOrden, { datos, firmaTaller, firmaCliente, archivos = [] }, usuario) {
  await delay(400);
  const orden = getOrden(idOrden);
  if (!ordenAbierta(orden)) throw new ApiError('La orden no está activa o ya fue entregada', 409);
  if (!orden.fechaIngresoReparacion) throw new ApiError('La orden aún no tiene ingreso al taller', 409);
  if (inventarios().some((i) => i.idOrden === orden.id)) throw new ApiError('La orden ya tiene inventario', 409);
  if (!firmaTaller || !firmaCliente) throw new ApiError('Faltan las firmas del taller y del cliente', 400);
  if ((archivos || []).length > FOTOS_MAX_CANTIDAD) throw new ApiError(`Máximo ${FOTOS_MAX_CANTIDAD} fotos por envío`, 409);
  validarDatos(datos);

  const fecha = now();
  const idImg = inventarios().flatMap((i) => i.imagenes).reduce((max, img) => Math.max(max, img.id), 0);
  const imagenes = await Promise.all(
    (archivos || []).map(async (f, i) => ({ id: idImg + i + 1, url: await leerComoDataUrl(f), nombre: f.name || `inventario_${i + 1}.jpg`, fecha }))
  );
  const inv = {
    idInventario: inventarios().reduce((max, i) => Math.max(max, i.idInventario), 0) + 1,
    idOrden: orden.id,
    createAt: fecha,
    idUsuario: usuario ? usuario.id : null,
    kilometraje: datos.kilometraje,
    nivelCombustible: datos.nivelCombustible,
    observaciones: datos.observaciones || null,
    nombreFirmaCliente: datos.nombreFirmaCliente.trim(),
    documentoFirmaCliente: datos.documentoFirmaCliente,
    detalles: clone(datos.detalles),
    danos: clone(datos.danos || []),
    imagenes,
    firmaTaller: await leerComoDataUrl(firmaTaller),
    firmaCliente: await leerComoDataUrl(firmaCliente),
  };
  inventarios().push(inv);
  persist();
  return aRespuesta(inv);
}

export async function eliminarInventario(idOrden, motivo, usuario) {
  await delay(300);
  if (!usuario || usuario.rol === ROLES.ASESOR) throw new ApiError('No tienes permiso para eliminar el inventario', 403);
  const orden = getOrden(idOrden);
  const lista = inventarios();
  const idx = lista.findIndex((i) => i.idOrden === orden.id);
  if (idx < 0) throw new ApiError('La orden no tiene inventario', 404);
  if (!ordenAbierta(orden)) throw new ApiError('La orden no está activa o ya fue entregada', 409);
  const texto = (motivo || '').trim();
  if (!texto) throw Object.assign(new ApiError('Escribe el motivo', 400), { campos: { motivo: 'Obligatorio' } });
  // Se borran el acta, sus fotos y sus firmas; queda una observación automática
  const [inv] = lista.splice(idx, 1);
  db.observaciones.push({
    id: nextId(db.observaciones),
    idOrden: orden.id,
    idEtapa: null,
    tipo: TIPO_OBSERVACION.INGRESO_TALLER,
    idUsuario: usuario.id,
    fecha: now(),
    texto: `Inventario de ingreso eliminado (registrado el ${fechaHoraCorta(inv.createAt)} por ${nombreUsuario(inv.idUsuario)}). Motivo: ${texto}`,
    visibleCliente: false,
    ubicacion: null,
    imagenes: [],
  });
  persist();
}

export async function getImagenInventarioBlob(idImagen) {
  await delay(60);
  const img = inventarios().flatMap((i) => i.imagenes).find((x) => x.id === Number(idImagen));
  if (!img) throw new ApiError('La imagen no existe', 404);
  return dataUrlABlob(img.url);
}

export async function getFirmaInventarioBlob(idInventario, quien) {
  await delay(60);
  const inv = inventarios().find((i) => i.idInventario === Number(idInventario));
  if (!inv) throw new ApiError('El inventario no existe', 404);
  return dataUrlABlob(quien === 'taller' ? inv.firmaTaller : inv.firmaCliente);
}

// Fotos del acta para la galería consolidada (origen "Inventario"; las firmas no salen)
export const fotosInventarioDeOrden = (idOrden) => {
  const inv = inventarios().find((i) => i.idOrden === Number(idOrden));
  return inv ? inv.imagenes.map((img) => ({ id: `inv-${img.id}`, url: img.url, nombre: img.nombre, origen: 'Inventario', fecha: img.fecha })) : [];
};
