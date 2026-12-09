import React from 'react';
import HorarioSemanal from './HorarioSemanal';
import DiasCerrados from './DiasCerrados';
import FestivosAnio from './FestivosAnio';

// Sección "Agenda" de la configuración del taller: horario semanal, días cerrados y festivos.
export default function SeccionAgenda() {
  return (
    <div className="config-grid">
      <HorarioSemanal />
      <DiasCerrados />
      <FestivosAnio />
    </div>
  );
}
