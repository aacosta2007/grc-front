import { ROLES } from './constants';

const { ADMIN, GERENTE, ASESOR, SUPER_ADMIN } = ROLES;

// Acceso por módulo (sección 1 del análisis de requisitos).
// TECNICO no tiene acceso web a ningún módulo. SUPER_ADMIN solo entra a la
// consola global de talleres (las rutas de taller quedan para sus usuarios).
export const MODULOS = [
  { id: 'talleres', path: '/talleres', label: 'Talleres', roles: [SUPER_ADMIN] },
  { id: 'alertas', path: '/alertas', label: 'Alertas', roles: [ADMIN, GERENTE, ASESOR] },
  { id: 'backlog', path: '/backlog', label: 'Backlog', roles: [ADMIN, GERENTE, ASESOR] },
  { id: 'ficha', path: '/ficha', label: 'Buscar placa', roles: [ADMIN, GERENTE, ASESOR] },
  { id: 'ordenes', path: '/ordenes', label: 'Órdenes', roles: [ADMIN, GERENTE, ASESOR] },
  // Nueva orden se abre desde Órdenes y desde el botón del encabezado: no va en el menú lateral
  { id: 'nueva', path: '/nueva-orden', label: 'Nueva orden', roles: [ADMIN, GERENTE, ASESOR], oculto: true },
  { id: 'valoracion', path: '/valoracion', label: 'Valoración', roles: [ADMIN, GERENTE, ASESOR] },
  { id: 'agendas', path: '/agendas', label: 'Agendas', roles: [ADMIN, GERENTE, ASESOR] },
  { id: 'tecnicos', path: '/tecnicos', label: 'Técnicos', roles: [ADMIN, GERENTE, ASESOR] },
  { id: 'usuarios', path: '/usuarios', label: 'Usuarios', roles: [ADMIN, GERENTE] },
  // SUPER_ADMIN entra dentro de un taller como ADMIN (rol efectivo)
  { id: 'configuracion', path: '/configuracion', label: 'Configuración', roles: [ADMIN, GERENTE] },
];

export const puedeAcceder = (rol, moduloId) => {
  const m = MODULOS.find((x) => x.id === moduloId);
  return !!(m && rol && m.roles.includes(rol));
};

export const modulosPara = (rol) => MODULOS.filter((m) => m.roles.includes(rol));

// Módulos para el menú lateral / hoja "Más". En modo taller (superadmin dentro de un
// taller) el módulo "Usuarios" es global y mostraría usuarios de TODOS los talleres; se
// reemplaza por "Usuarios del taller", que apunta a la lista filtrada de ese taller.
export const modulosParaNav = (rol, tallerActivo = null) =>
  modulosPara(rol).filter((m) => !m.oculto).flatMap((m) => {
    if (tallerActivo && m.id === 'usuarios') {
      return [
        {
          id: 'usuarios-taller',
          path: `/talleres/${tallerActivo.id}/usuarios`,
          label: 'Usuarios del taller',
        },
      ];
    }
    return [m];
  });

// Técnicos: ADMIN/GERENTE CRUD; ASESOR solo lectura
export const puedeEditarTecnicos = (rol) => rol === ADMIN || rol === GERENTE;

// Usuarios: solo ADMIN/GERENTE
export const puedeGestionarUsuarios = (rol) => rol === ADMIN || rol === GERENTE;

// Inventario de ingreso: lo crean ADMIN, GERENTE y ASESOR; solo ADMIN/GERENTE lo eliminan
export const puedeCrearInventario = (rol) => rol === ADMIN || rol === GERENTE || rol === ASESOR;
export const puedeEliminarInventario = (rol) => rol === ADMIN || rol === GERENTE;

// Configuración del taller (horario de la agenda, días cerrados): ADMIN/GERENTE (y SUPER_ADMIN dentro de un taller)
export const puedeConfigurarAgenda = (rol) => rol === ADMIN || rol === GERENTE;

// Consola global de talleres: solo el superadmin.
export const esSuperAdmin = (rol) => rol === SUPER_ADMIN;

// Tiene acceso web (el superadmin entra a la consola global; los módulos de
// taller se controlan aparte con puedeAcceder).
export const tieneAccesoWeb = (rol) =>
  rol === ADMIN || rol === GERENTE || rol === ASESOR || rol === SUPER_ADMIN;
