import React, { useMemo, useState } from 'react';
import { sugerirPiezas } from '../../utils/piezasCatalogo';

// Campo "nombre de la pieza" con sugerencias del catálogo (combobox accesible).
// Flechas navegan, Enter elige la sugerencia marcada o, si no hay ninguna marcada, llama a onEnter
// (agregar la pieza con el texto escrito), Esc cierra la lista. El texto libre siempre se permite.
// excluir: piezas que no se sugieren (las ya agregadas con la misma acción).
export default function PiezaAutocomplete({ id, value, onChange, onEnter, excluir = [], placeholder, className, autoFocus }) {
  const [abierta, setAbierta] = useState(false);
  const [activa, setActiva] = useState(-1);
  const listaId = `${id}-sugerencias`;

  const sugerencias = useMemo(() => sugerirPiezas(value, { excluir }), [value, excluir]);
  const visible = abierta && sugerencias.length > 0;

  const cerrar = () => {
    setAbierta(false);
    setActiva(-1);
  };

  const elegir = (pieza) => {
    onChange(pieza);
    cerrar();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!sugerencias.length) return;
      e.preventDefault();
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      setAbierta(true);
      setActiva((i) => {
        if (!visible) return paso === 1 ? 0 : sugerencias.length - 1;
        return (i + paso + sugerencias.length) % sugerencias.length;
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (visible && activa >= 0 && sugerencias[activa]) elegir(sugerencias[activa]);
      else {
        cerrar();
        if (onEnter) onEnter();
      }
    } else if (e.key === 'Escape' && visible) {
      // Solo cierra la lista: no debe cerrar también la hoja inferior que la contiene
      e.preventDefault();
      e.stopPropagation();
      cerrar();
    }
  };

  return (
    <div className="pieza-ac">
      <input
        id={id}
        className={className}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setAbierta(true);
          setActiva(-1);
        }}
        onKeyDown={onKeyDown}
        onBlur={cerrar}
        placeholder={placeholder}
        autoComplete="off"
        autoFocus={autoFocus}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible}
        aria-controls={listaId}
        aria-activedescendant={visible && activa >= 0 ? `${listaId}-${activa}` : undefined}
      />
      {visible && (
        <ul id={listaId} className="pieza-ac-lista" role="listbox" aria-label="Piezas sugeridas">
          {sugerencias.map((pieza, i) => (
            <li
              key={pieza}
              id={`${listaId}-${i}`}
              role="option"
              aria-selected={i === activa}
              className={i === activa ? 'is-activa' : ''}
              // mousedown en vez de click: elige antes de que el blur del input cierre la lista
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(pieza);
              }}
            >
              {pieza}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
