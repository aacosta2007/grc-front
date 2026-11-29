// Sesión del usuario autenticado (sessionStorage: se pierde al cerrar la pestaña)
const KEY = 'grc_session';
const KEY_TALLER = 'grc_taller_activo';

export function getSession() {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function setSession(session) {
  try {
    if (session) window.sessionStorage.setItem(KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(KEY);
  } catch (e) {
    /* almacenamiento no disponible */
  }
}

export const getSessionUser = () => (getSession() || {}).usuario || null;
export const getToken = () => (getSession() || {}).token || null;

// Taller que el superadmin está "visitando" (drill-down). Se envía como X-Taller-Id.
export function getTallerActivo() {
  try {
    const raw = window.sessionStorage.getItem(KEY_TALLER);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function setTallerActivo(taller) {
  try {
    if (taller) window.sessionStorage.setItem(KEY_TALLER, JSON.stringify(taller));
    else window.sessionStorage.removeItem(KEY_TALLER);
  } catch (e) {
    /* almacenamiento no disponible */
  }
}
