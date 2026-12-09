import React from 'react';
import SeccionAgenda from '../components/configuracion/SeccionAgenda';
import '../styles/Configuracion.css';

// Cada sección de la configuración del taller vive en su propio componente.
// Para agregar otra: crear components/configuracion/SeccionXxx.jsx y sumarla aquí.
const SECCIONES = [{ id: 'agenda', titulo: 'Agenda', Componente: SeccionAgenda }];

export default function ConfiguracionPage() {
  return (
    <div className="config-page">
      {SECCIONES.length > 1 && (
        <nav className="config-nav" aria-label="Secciones de la configuración">
          {SECCIONES.map((s) => (
            <a key={s.id} href={`#config-${s.id}`} className="config-nav-enlace">{s.titulo}</a>
          ))}
        </nav>
      )}
      {SECCIONES.map(({ id, titulo, Componente }) => (
        <section key={id} id={`config-${id}`} aria-labelledby={`config-${id}-titulo`} className="config-seccion">
          <h2 id={`config-${id}-titulo`} className="config-seccion-titulo">{titulo}</h2>
          <Componente />
        </section>
      ))}
    </div>
  );
}
