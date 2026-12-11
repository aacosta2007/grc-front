// Constantes de negocio del MVP GRC (fuente: Analisis_Requisitos_Completo.pdf)

// Paleta del diseño "Servimacromotor GRC"
export const COLORS = {
  bg: '#0D0D0D',
  card: '#262626',
  line: '#595959',
  lineSoft: '#333333',
  text: '#F2F2F2',
  sub: '#BFBFBF',
  accent: '#FF6B1A',
  red: '#E5484D',
  green: '#3FB950',
  accentBgSoft: '#2b2119',
  lockedBg: '#141414',
};

export const FONTS = {
  body: "'Barlow', system-ui, sans-serif",
  condensed: "'Barlow Condensed', 'Barlow', sans-serif",
  mono: "'IBM Plex Mono', monospace",
};

export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  GERENTE: 'GERENTE',
  ASESOR: 'ASESOR',
  TECNICO: 'TECNICO',
};

// Roles que se pueden asignar desde el formulario de Usuarios (TECNICO oculto en el MVP)
export const ROLES_ASIGNABLES = [ROLES.ADMIN, ROLES.ASESOR, ROLES.GERENTE];

export const ESPECIALIDADES = [
  'ARMADOR',
  'LATONERO',
  'MECANICO',
  'ALISTADOR',
  'PINTOR',
  'CONTROL_CALIDAD',
  // Solo para responsables de citas: no se ofrecen al asignar técnico en etapas
  'ASESOR_SERVICIO',
  'VALORADOR_DANOS',
];

export const ESPECIALIDAD_LABEL = {
  ARMADOR: 'Armador',
  LATONERO: 'Latonero',
  MECANICO: 'Mecánico',
  ALISTADOR: 'Alistador',
  PINTOR: 'Pintor',
  CONTROL_CALIDAD: 'Control de calidad',
  ASESOR_SERVICIO: 'Asesor de servicio',
  VALORADOR_DANOS: 'Valorador de daños',
};

// Catálogo de las 10 etapas reales, en orden de flujo.
// especialidad: null => la etapa no lleva técnico (Bancada) o no aplica.
// diasLimiteCritico: null => sin umbral (Entregado).
export const ETAPAS = [
  { id: 1, nombre: 'Desarme', orden: 1, especialidad: 'ARMADOR', diasLimiteCritico: 2 },
  { id: 2, nombre: 'Latonería', orden: 2, especialidad: 'LATONERO', diasLimiteCritico: 3 },
  { id: 3, nombre: 'Bancada', orden: 3, especialidad: null, diasLimiteCritico: 1 },
  { id: 4, nombre: 'Electromecánica', orden: 4, especialidad: 'MECANICO', diasLimiteCritico: 5 },
  { id: 5, nombre: 'Alistamiento de superficies', orden: 5, especialidad: 'ALISTADOR', diasLimiteCritico: 2 },
  { id: 6, nombre: 'Pintura', orden: 6, especialidad: 'PINTOR', diasLimiteCritico: 4 },
  { id: 7, nombre: 'Armado', orden: 7, especialidad: 'ARMADOR', diasLimiteCritico: 2 },
  { id: 8, nombre: 'Control de calidad', orden: 8, especialidad: 'CONTROL_CALIDAD', diasLimiteCritico: 1 },
  { id: 9, nombre: 'Listo para entregar', orden: 9, especialidad: null, diasLimiteCritico: 2 },
  { id: 10, nombre: 'Entregado', orden: 10, especialidad: null, diasLimiteCritico: null },
];

export const ETAPA_BANCADA_ID = 3;
export const ETAPA_ENTREGADO_ID = 10;

// Etapas de la ficha y del tablero. La entrega no es una etapa: se registra como una fecha
// (PATCH /orden/{id}/entregar-orden). ETAPAS conserva "Entregado" para el mock.
export const ETAPAS_REPARACION = ETAPAS.filter((e) => e.id !== ETAPA_ENTREGADO_ID);

// Etapas en las que el modal de cambio de etapa exige técnico.
// Bancada no lleva técnico; "Listo para entregar" y "Entregado" no tienen especialidad asociada.
export const etapaRequiereTecnico = (idEtapa) => {
  const e = ETAPAS.find((x) => x.id === idEtapa);
  return !!(e && e.especialidad);
};

export const getEtapa = (idEtapa) => ETAPAS.find((e) => e.id === idEtapa) || null;

// Columna calculada del Kanban (no es etapa real del catálogo)
export const COLUMNA_ASIGNADO = { id: null, nombre: 'Asignado' };

// Etapas mostradas en el panel "Carga por etapa" del Dashboard
export const ETAPAS_CARGA = [
  'Latonería',
  'Pintura',
  'Desarme',
  'Electromecánica',
  'Armado',
  'Control de calidad',
  'Alistamiento de superficies',
];

export const DIAS_PROXIMO_A_VENCER = 3;

export const UBICACION = {
  EN_TALLER: 'EN_TALLER',
  FUERA_DE_TALLER: 'FUERA_DE_TALLER',
};

// Estado de la orden tal como lo manda el backend. Entregar la orden la deja CERRADA con
// fechaEntregaReal; cerrar sin entregar la deja CERRADA sin fecha de entrega.
export const ESTADO_ORDEN = {
  ACTIVA: 'ACTIVA',
  CERRADA: 'CERRADA',
  CANCELADA: 'CANCELADA',
};

export const TIPO_ORDEN = {
  NORMAL: 'NORMAL',
  GARANTIA: 'GARANTIA',
};

// Motivo de cancelar, cerrar sin entregar o abrir garantía (mismo tope que el backend)
export const MOTIVO_ORDEN_MAX = 300;
// La columna "Entregado" del tablero muestra las entregadas de los últimos N días (hoy incluido)
export const DIAS_ENTREGADAS_TABLERO = 7;

export const ACCION_PIEZA = {
  SUSTITUIR: 'SUSTITUIR',
  REPARAR: 'REPARAR',
  PINTAR: 'PINTAR',
  DESMONTE_MONTE: 'D/M', // desmonte y monte
};

export const GRAVEDADES = ['LEVE', 'MEDIA', 'GRAVE'];

// Reparar y pintar se valoran con gravedad; sustituir y D/M no (el backend responde 409 si llega).
export const accionLlevaGravedad = (accion) => accion === ACCION_PIEZA.REPARAR || accion === ACCION_PIEZA.PINTAR;

// Cantidad de una pieza: mismo rango que valida el backend (ValoracionDetalleRequestDto: @Min(1) @Max(999))
export const CANTIDAD_MAX = 999;
// Devuelve la cantidad como entero si es válida, o null
export const cantidadValida = (valor) => {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= CANTIDAD_MAX ? n : null;
};

// Tipos de alerta / listas filtradas desde el Dashboard
export const TIPOS_AVISO = {
  critico: { id: 'critico', label: 'Críticos', titulo: 'Órdenes críticas', dot: COLORS.red },
  vencido: { id: 'vencido', label: 'Vencidos', titulo: 'Órdenes vencidas', dot: COLORS.red },
  proximo: { id: 'proximo', label: 'Próximos a vencer', titulo: 'Próximas a vencer', dot: COLORS.accent },
  proceso: { id: 'proceso', label: 'En proceso', titulo: 'Órdenes en proceso', dot: COLORS.sub },
  taller: { id: 'taller', label: 'En taller', titulo: 'Vehículos en taller', dot: COLORS.text },
  fuera: { id: 'fuera', label: 'Fuera del taller', titulo: 'Fuera del taller', dot: COLORS.line },
};

// Filtros del módulo Valoración
export const FILTROS_VALORACION = {
  SIN_VALORAR: 'Sin valorar',
  SIN_CARGAR: 'Sin cargar a CESVI',
  CARGADAS: 'Cargadas a CESVI',
};

// Tipo de una observación (ObservacionRequestDto.tipo). Solo ETAPA lleva idEtapa.
export const TIPO_OBSERVACION = {
  ETAPA: 'ETAPA',
  INGRESO_COTIZAR: 'INGRESO_COTIZAR',
  INGRESO_TALLER: 'INGRESO_TALLER',
  ENTREGA: 'ENTREGA',
  TALLER: 'TALLER', // nota interna de la orden: sin etapa ni fechas; en ACTIVA y CERRADA, nunca en CANCELADA
  AGENDA: 'AGENDA', // la crea solo el sistema (POST /observacion con AGENDA → 409)
};

// Etiqueta de las observaciones sin etapa (las de ETAPA usan el nombre de la etapa)
export const TIPO_OBSERVACION_LABEL = {
  INGRESO_COTIZAR: 'Ingreso a cotizar',
  INGRESO_TALLER: 'Ingreso al taller',
  ENTREGA: 'Entrega',
  TALLER: 'Taller',
  AGENDA: 'Agenda',
};

// Límites de notas y fotos (mismos que valida el backend)
export const NOTA_MAX = 500;
export const FOTO_TIPOS = ['image/jpeg', 'image/png'];
export const FOTO_MAX_BYTES = 10 * 1024 * 1024; // 10 MB por foto (ya comprimida)
export const FOTOS_MAX_TOTAL_BYTES = 200 * 1024 * 1024; // 200 MB por envío (nginx y Spring tienen el mismo tope)
export const FOTOS_MAX_CANTIDAD = 150; // fotos por envío (el backend responde 409 si se pasa)
// Compresión en el navegador antes de subir (utils/comprimirImagen.js)
export const FOTO_LADO_MAX_PX = 1920;
export const FOTO_CALIDAD_JPEG = 0.8;
export const MSG_FOTOS_SIN_NOTA = 'Para adjuntar fotos escribe una nota.';

// ─────────────────────────── Inventario de ingreso ───────────────────────────
export const CATEGORIA_INVENTARIO = {
  TESTIGO: 'TESTIGO',
  VIDRIO: 'VIDRIO',
  ACCESORIO: 'ACCESORIO',
  CARROCERIA: 'CARROCERIA',
};
// Niveles de combustible, de vacío a lleno (etiqueta del diseño → valor del backend)
export const NIVELES_COMBUSTIBLE = [
  { id: 'RESERVA', label: 'Reserva' },
  { id: 'UN_CUARTO', label: '1/4' },
  { id: 'MEDIO', label: '1/2' },
  { id: 'TRES_CUARTOS', label: '3/4' },
  { id: 'LLENO', label: 'Lleno' },
];
// Tipos de daño de carrocería: una pieza puede tener varios a la vez
export const TIPOS_DANO = [
  { id: 'RAYON', label: 'Rayón', corto: 'R', color: '#F5C542' },
  { id: 'ABOLLADURA', label: 'Abolladura', corto: 'A', color: '#FF6B1A' },
  { id: 'GOLPE', label: 'Golpe', corto: 'G', color: '#E5484D' },
  { id: 'ROTO_FALTANTE', label: 'Roto / Faltante', corto: 'X', color: '#B78CFF' },
];
export const KILOMETRAJE_MAX = 9999999;
export const INV_OBSERVACIONES_MAX = 500;
export const INV_NOMBRE_FIRMA_MAX = 100;
export const INV_DOCUMENTO_FIRMA_MAX = 10;
export const INV_MOTIVO_MAX = 500;
// Las dos firmas viajan en la misma petición que las fotos: se les reserva 1 MB del total
export const FIRMAS_BYTES_RESERVADOS = 1024 * 1024;
export const MSG_INVENTARIO_INMUTABLE = 'El acta no se podrá modificar después de guardarla.';
export const MSG_ARTICULOS_PERSONALES = 'La empresa no se hará responsable por artículos personales dejados dentro del vehículo.';

// ─────────────────────────── Agendas (citas) ───────────────────────────
// Colores por tipo propuestos por el diseño (Claude Design).
export const TIPOS_CITA = {
  INGRESO_COTIZAR: {
    id: 'INGRESO_COTIZAR',
    label: 'Valoración',
    corto: 'VALORACIÓN',
    mini: 'VAL',
    obs: 'valoración',
    color: 'oklch(0.78 0.11 232)',
    accion: 'Marcar ingreso a valoración',
    confirmar: 'CONFIRMAR INGRESO',
    fechaLabel: 'FECHA DE INGRESO A VALORACIÓN',
    hecho: 'Ingreso a valoración registrado.',
    especialidad: 'VALORADOR_DANOS',
    sub: 'O COTIZACIÓN',
  },
  INGRESO_REPARACION: {
    id: 'INGRESO_REPARACION',
    label: 'Ingreso a reparación',
    corto: 'INGRESO',
    mini: 'ING',
    obs: 'ingreso a reparación',
    color: 'oklch(0.74 0.14 300)',
    accion: 'Marcar ingreso a reparación',
    confirmar: 'CONFIRMAR INGRESO',
    fechaLabel: 'FECHA DE INGRESO A REPARACIÓN',
    hecho: 'Ingreso a reparación registrado.',
    especialidad: 'ASESOR_SERVICIO',
    sub: 'A REPARACIÓN',
  },
  ENTREGA: {
    id: 'ENTREGA',
    label: 'Entrega',
    corto: 'ENTREGA',
    mini: 'ENT',
    obs: 'entrega',
    color: 'oklch(0.86 0.13 95)',
    accion: 'Hacer entrega',
    confirmar: 'CONFIRMAR ENTREGA',
    fechaLabel: 'FECHA DE ENTREGA',
    hecho: 'Entrega registrada.',
    especialidad: 'ASESOR_SERVICIO',
    sub: 'DEL VEHÍCULO',
  },
};
export const TIPOS_CITA_LISTA = Object.values(TIPOS_CITA);

export const ESTADOS_CITA = {
  PROGRAMADA: { id: 'PROGRAMADA', label: 'PROGRAMADA', color: '#BFBFBF' },
  CUMPLIDA: { id: 'CUMPLIDA', label: 'CUMPLIDA', color: '#3FB950' },
  CANCELADA: { id: 'CANCELADA', label: 'CANCELADA', color: '#8F8F8F' },
  NO_ASISTIO: { id: 'NO_ASISTIO', label: 'NO ASISTIÓ', color: '#8F8F8F' },
  VENCIDA: { id: 'VENCIDA', label: 'VENCIDA', color: '#F2777B' }, // calculado: PROGRAMADA con fecha pasada
};

// 'DIA' solo existe en el front: viaja como franja null
export const FRANJAS_CITA = [
  { id: 'MANANA', label: 'Mañana' },
  { id: 'TARDE', label: 'Tarde' },
  { id: 'DIA', label: 'En el transcurso del día' },
];

export const NOTA_CITA_MAX = 140;
export const MOTIVO_CITA_MAX = 300;
export const MOTIVOS_CANCELACION = [
  'El cliente la canceló',
  'Aseguradora no autorizó',
  'Cliente reprogramará',
  'Vehículo no disponible',
  'Otro',
];
