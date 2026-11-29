import React from 'react';
import DiagramaCarroceria from './DiagramaCarroceria';
import { EMPRESA } from '../../config/empresa';
import { CATEGORIA_INVENTARIO, MSG_ARTICULOS_PERSONALES, NIVELES_COMBUSTIBLE, TIPOS_DANO } from '../../utils/constants';
import { fmtKm, indiceCombustible, itemsDe, textoTipos } from '../../utils/inventario';

const { TESTIGO, VIDRIO, ACCESORIO } = CATEGORIA_INVENTARIO;

// "29 de nov de 2026 · 12:28 p. m."
const fechaHoja = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const fecha = d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
  const hora = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  return `${fecha} · ${hora}`;
};

const Casilla = ({ on, rojo }) => (
  <span className={`hoja-casilla${on ? ' is-on' : ''}${on && rojo ? ' is-rojo' : ''}`} aria-hidden="true">
    {on ? '✓' : ''}
  </span>
);

// Hoja de inventario tamaño carta, en blanco con verde, fiel al formato impreso del taller.
// Sale del GET del acta (nada de localStorage). archivos: object URLs de firmas y fotos.
export default function HojaInventario({ numero, acta, archivos }) {
  const v = acta.vehiculo;
  const c = acta.cliente;
  const nivel = indiceCombustible(acta.nivelCombustible);
  const accesorios = itemsDe(acta.detalles, ACCESORIO);
  const mitad = Math.ceil(accesorios.length / 2);
  const columnasDocs = [accesorios.slice(0, mitad), accesorios.slice(mitad)];
  const datos = [
    ['PLACA', v.placa, 'is-placa'],
    ['VEHÍCULO', v.marca],
    ['LÍNEA', v.modelo],
    ['MODELO', v.anio],
    ['COLOR', v.color],
    ['KILOMETRAJE', fmtKm(acta.kilometraje), 'is-mono'],
    ['CLIENTE', c.nombre, 'is-doble'],
    ['C.C. / NIT', c.documento, 'is-mono'],
    ['CELULAR', c.celular, 'is-mono'],
  ];

  return (
    <>
      <article className="hoja" aria-label={`Hoja de inventario N.º ${numero}`}>
        <header className="hoja-cab">
          <div className="hoja-empresa">
            <span className="hoja-logo">{EMPRESA.sigla}</span>
            <div>
              <div className="hoja-empresa-nombre">{EMPRESA.nombre}</div>
              <div className="hoja-empresa-dato">{EMPRESA.nit}</div>
              <div className="hoja-empresa-dato">{EMPRESA.sede}</div>
            </div>
          </div>
          <div className="hoja-titulo">INVENTARIO DE VEHÍCULO</div>
          <div className="hoja-numero">
            <div className="hoja-numero-n">N.° {numero}</div>
            <div className="hoja-numero-fecha">{fechaHoja(acta.fecha)}</div>
          </div>
        </header>

        <div className="hoja-datos">
          {datos.map(([label, valor, cls]) => (
            <div key={label} className={`hoja-dato ${cls || ''}`}>
              <span className="hoja-dato-label">{label}</span>
              <span className="hoja-dato-valor">{valor || ''}</span>
            </div>
          ))}
        </div>

        <div className="hoja-medio">
          <div className="hoja-col-izq">
            <div className="hoja-barra">COMBUSTIBLE</div>
            <div className="hoja-combustible">
              {NIVELES_COMBUSTIBLE.map((n, i) => (
                <span key={n.id} className={`hoja-nivel${i <= nivel ? ' is-on' : ''}`}>
                  {n.label}
                </span>
              ))}
            </div>
            <div className="hoja-barra">TESTIGOS ACTIVOS</div>
            <ul className="hoja-testigos">
              {itemsDe(acta.detalles, TESTIGO).map((t) => (
                <li key={t.idItemInventario} className={t.marcado ? 'is-on' : ''}>
                  <Casilla on={t.marcado} rojo />
                  {t.nombre}
                </li>
              ))}
            </ul>
          </div>

          <div className="hoja-col-centro">
            <div className="hoja-barra">CARROCERÍA</div>
            <DiagramaCarroceria variante="impresa" zonas={acta.danos.map((d) => ({ codigo: d.codigo, nombre: d.nombre, tipos: d.tiposDano }))} />
            <div className="hoja-leyenda">
              {TIPOS_DANO.map((t) => (
                <span key={t.id}>
                  <span className="inv-etiqueta" style={{ background: t.color }}>
                    {t.corto}
                  </span>
                  {t.label}
                </span>
              ))}
            </div>
          </div>

          <div className="hoja-col-der">
            <div className="hoja-barra">DAÑOS REGISTRADOS</div>
            <ul className="hoja-danos">
              {acta.danos.map((d) => (
                <li key={d.idItemInventario}>
                  <span>{d.nombre}</span>
                  <span className="hoja-danos-tipos">
                    {textoTipos(d.tiposDano)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="hoja-nota">
              {acta.piezasConDano ? `${acta.piezasConDano} pieza${acta.piezasConDano > 1 ? 's' : ''} con daño.` : 'Sin daños visibles'}
            </p>
          </div>
        </div>

        <div className="hoja-tablas">
          <table className="hoja-tabla">
            <thead>
              <tr>
                <th>VIDRIOS</th>
                <th>BUENO</th>
                <th>DAÑO</th>
              </tr>
            </thead>
            <tbody>
              {itemsDe(acta.detalles, VIDRIO).map((i) => (
                <tr key={i.idItemInventario}>
                  <td>{i.nombre}</td>
                  <td>
                    <Casilla on={!i.marcado} />
                  </td>
                  <td>
                    <Casilla on={i.marcado} rojo />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="hoja-docs">
            {columnasDocs.map((col, ci) => (
              <table key={ci} className="hoja-tabla">
                <thead>
                  <tr>
                    <th>{ci === 0 ? 'DOCUMENTOS Y ACCESORIOS' : ''}</th>
                    <th>SÍ</th>
                    <th>NO</th>
                  </tr>
                </thead>
                <tbody>
                  {col.map((i) => (
                    <tr key={i.idItemInventario}>
                      <td>{i.nombre}</td>
                      <td>
                        <Casilla on={i.marcado} />
                      </td>
                      <td>
                        <Casilla on={!i.marcado} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </div>

        <div className="hoja-obs">
          <span className="hoja-dato-label">OBSERVACIONES</span>
          <p>{acta.observaciones}</p>
        </div>

        <div className="hoja-aviso">{MSG_ARTICULOS_PERSONALES.toUpperCase()}</div>

        <div className="hoja-firmas">
          <div className="hoja-firma">
            <div className="hoja-firma-img">{archivos.firmaTaller && <img src={archivos.firmaTaller} alt="Firma del taller" />}</div>
            <div className="hoja-firma-linea">
              <span>FIRMA TALLER</span>
              <span>C.C.</span>
            </div>
            <div className="hoja-firma-nombre">{acta.usuario.nombre}</div>
          </div>
          <div className="hoja-firma">
            <div className="hoja-firma-img">{archivos.firmaCliente && <img src={archivos.firmaCliente} alt="Firma del cliente" />}</div>
            <div className="hoja-firma-linea">
              <span>FIRMA CLIENTE</span>
              <span>C.C. {acta.documentoFirmaCliente}</span>
            </div>
            <div className="hoja-firma-nombre">{acta.nombreFirmaCliente}</div>
          </div>
        </div>
      </article>

      {archivos.fotos.length > 0 && (
        <article className="hoja hoja-fotos-pagina" aria-label="Registro fotográfico">
          <div className="hoja-fotos-titulo">REGISTRO FOTOGRÁFICO · N.º {numero}</div>
          <div className="hoja-fotos">
            {archivos.fotos.map((f) => (
              <figure key={f.id}>
                <img src={f.url} alt={f.nombre || 'Foto del inventario'} />
              </figure>
            ))}
          </div>
        </article>
      )}
    </>
  );
}
