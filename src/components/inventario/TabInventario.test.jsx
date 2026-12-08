import React, { forwardRef, useImperativeHandle } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

vi.mock('../../services/inventarioService', () => ({
  getInventario: vi.fn(),
  getCatalogo: vi.fn(),
  crearInventario: vi.fn(),
  eliminarInventario: vi.fn(),
  getFirmaBlob: vi.fn(),
  getImagenBlob: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
// jsdom no dibuja en canvas: la firma se simula con un botón "Firmar"
vi.mock('./FirmaCanvas', () => ({
  default: forwardRef(function FirmaFalsa({ etiqueta, onCambio }, ref) {
    useImperativeHandle(ref, () => ({ aBlob: async () => new Blob(['png'], { type: 'image/png' }), vacio: () => false, limpiar: () => {} }));
    return (
      <button type="button" onClick={() => onCambio(true)}>
        Firmar {etiqueta}
      </button>
    );
  }),
}));

import * as inventarioService from '../../services/inventarioService';
import { useAuth } from '../../context/AuthContext';
import TabInventario from './TabInventario';

const catalogo = [
  { categoria: 'TESTIGO', items: [{ idItemInventario: 1, codigo: 'CHECK_ENGINE', nombre: 'Check Engine', orden: 1 }] },
  { categoria: 'VIDRIO', items: [{ idItemInventario: 2, codigo: 'PARABRISAS', nombre: 'Parabrisas', orden: 1 }] },
  { categoria: 'ACCESORIO', items: [{ idItemInventario: 3, codigo: 'GATO', nombre: 'Gato', orden: 1 }] },
  {
    categoria: 'CARROCERIA',
    items: [
      { idItemInventario: 4, codigo: 'TECHO', nombre: 'Techo', orden: 1 },
      { idItemInventario: 5, codigo: 'ESPEJO_IZQ', nombre: 'Espejo izq.', orden: 2 },
    ],
  },
];

const orden = {
  id: 2481,
  numero: 2481,
  placa: 'ABC123',
  estado: 'ACTIVA',
  fechaIngresoReparacion: '2026-11-20T08:00:00',
  fechaEntregaReal: null,
  vehiculo: { marca: 'Renault', modelo: 'Duster', anio: 2020, color: 'Blanco' },
  cliente: { nombre: 'Adrian', documento: '2020193133', celular: '31034568790' },
};

const acta = {
  idInventario: 12,
  fecha: '2026-11-29T10:15:00',
  usuario: { id: 1, nombre: 'Andrés Villalba' },
  vehiculo: { placa: 'ABC123', marca: 'Renault', modelo: 'Duster', anio: 2020, color: 'Blanco' },
  cliente: { nombre: 'Adrian', documento: '2020193133', celular: '31034568790' },
  kilometraje: 40000,
  nivelCombustible: 'MEDIO',
  observaciones: '',
  nombreFirmaCliente: 'Diana Rojas',
  documentoFirmaCliente: '1032456789',
  detalles: [
    { categoria: 'TESTIGO', items: [{ idItemInventario: 1, codigo: 'CHECK_ENGINE', nombre: 'Check Engine', marcado: true }] },
    { categoria: 'VIDRIO', items: [{ idItemInventario: 2, codigo: 'PARABRISAS', nombre: 'Parabrisas', marcado: false }] },
    { categoria: 'ACCESORIO', items: [{ idItemInventario: 3, codigo: 'GATO', nombre: 'Gato', marcado: true }] },
  ],
  danos: [{ idItemInventario: 4, codigo: 'TECHO', nombre: 'Techo', tiposDano: ['RAYON', 'GOLPE'] }],
  piezasConDano: 1,
  imagenes: [],
};

const pintar = (props = {}) => render(<TabInventario orden={orden} recargar={vi.fn()} irATab={vi.fn()} {...props} />);
// Escritorio: sin acta se ve el estado vacío; el formulario se abre con CREAR INVENTARIO
const abrirFormulario = async () => fireEvent.click(await screen.findByRole('button', { name: '+ CREAR INVENTARIO' }));

beforeEach(() => {
  useAuth.mockReturnValue({ rol: 'ADMIN', usuario: { id: 1, nombre: 'Andrés Villalba', rol: 'ADMIN' } });
  inventarioService.getCatalogo.mockResolvedValue(catalogo);
  inventarioService.getFirmaBlob.mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.clearAllMocks());

describe('TabInventario · estados', () => {
  it('sin ingreso al taller muestra el aviso y no el formulario', async () => {
    inventarioService.getInventario.mockResolvedValue(null);
    pintar({ orden: { ...orden, fechaIngresoReparacion: null } });
    expect(await screen.findByText(/Marca primero el ingreso al taller/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /FINALIZAR/ })).not.toBeInTheDocument();
  });

  it('sin acta muestra el estado vacío y el formulario se abre con CREAR INVENTARIO', async () => {
    inventarioService.getInventario.mockResolvedValue(null);
    pintar();
    expect(await screen.findByText('Sin acta de inventario')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'FINALIZAR E IMPRIMIR' })).not.toBeInTheDocument();
    await abrirFormulario();
    expect(await screen.findByRole('button', { name: 'FINALIZAR E IMPRIMIR' })).toBeInTheDocument();
  });

  it('orden entregada y sin acta: "Esta orden no tiene inventario"', async () => {
    inventarioService.getInventario.mockResolvedValue(null);
    pintar({ orden: { ...orden, estado: 'ENTREGADA', fechaEntregaReal: '2026-11-28T10:00:00' } });
    expect(await screen.findByText(/Esta orden no tiene inventario/)).toBeInTheDocument();
  });

  it('con acta: solo lectura con varios daños por pieza y sin eliminar para el ASESOR', async () => {
    useAuth.mockReturnValue({ rol: 'ASESOR', usuario: { id: 2, nombre: 'Laura', rol: 'ASESOR' } });
    inventarioService.getInventario.mockResolvedValue(acta);
    pintar();
    expect(await screen.findByRole('button', { name: 'VISTA PREVIA / IMPRIMIR' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ELIMINAR INVENTARIO' })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Techo: Rayón, Golpe' })).toBeInTheDocument();
    expect(screen.getByText('Diana Rojas')).toBeInTheDocument();
    expect(screen.getByText('C.C. 1032456789')).toBeInTheDocument();
    expect(screen.getByText('40.000')).toBeInTheDocument();
  });

  it('orden entregada con acta: sin botón de eliminar aunque sea ADMIN', async () => {
    inventarioService.getInventario.mockResolvedValue(acta);
    pintar({ orden: { ...orden, estado: 'ENTREGADA', fechaEntregaReal: '2026-11-28T10:00:00' } });
    expect(await screen.findByRole('button', { name: 'VISTA PREVIA / IMPRIMIR' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ELIMINAR INVENTARIO' })).not.toBeInTheDocument();
  });
});

describe('TabInventario · formulario', () => {
  it('se habilita con la checklist completa, confirma y envía la hoja armada desde el catálogo', async () => {
    inventarioService.getInventario.mockResolvedValue(null);
    inventarioService.crearInventario.mockResolvedValue(acta);
    pintar();
    await abrirFormulario();

    const finalizar = await screen.findByRole('button', { name: 'FINALIZAR E IMPRIMIR' });
    expect(finalizar).toBeDisabled();
    // Prellenado con el cliente de la orden
    expect(screen.getByLabelText('NOMBRE DE QUIEN FIRMA')).toHaveValue('Adrian');
    expect(screen.getByLabelText('C.C.')).toHaveValue('2020193133');

    fireEvent.change(screen.getByLabelText('KILOMETRAJE'), { target: { value: '85.320 km' } });
    expect(screen.getByLabelText('KILOMETRAJE')).toHaveValue('85320');
    fireEvent.click(screen.getByRole('radio', { name: 'Nivel 1/2' }));
    fireEvent.click(screen.getByRole('button', { name: /Check Engine/ }));
    // Dos daños en la misma pieza
    fireEvent.click(screen.getByRole('radio', { name: /Rayón/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Techo: sin daño' }));
    fireEvent.click(screen.getByRole('radio', { name: /Golpe/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Techo: Rayón' }));
    expect(screen.getByRole('button', { name: 'Techo: Rayón, Golpe' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'TODOS BUENOS' }));
    fireEvent.click(screen.getByRole('button', { name: 'TODO SÍ' }));
    fireEvent.click(screen.getByRole('button', { name: /Firmar FIRMA TALLER/ }));
    expect(finalizar).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Firmar FIRMA CLIENTE/ }));
    fireEvent.change(screen.getByLabelText('NOMBRE DE QUIEN FIRMA'), { target: { value: 'Diana Rojas' } });

    expect(finalizar).toBeEnabled();
    fireEvent.click(finalizar);
    const dialogo = screen.getByRole('dialog');
    expect(within(dialogo).getByText(/El acta no se podrá modificar después de guardarla/)).toBeInTheDocument();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'GUARDAR E IMPRIMIR' }));

    await waitFor(() => expect(inventarioService.crearInventario).toHaveBeenCalled());
    const [idOrden, { datos, firmaTaller, firmaCliente, archivos }] = inventarioService.crearInventario.mock.calls[0];
    expect(idOrden).toBe(2481);
    expect(datos).toEqual({
      kilometraje: 85320,
      nivelCombustible: 'MEDIO',
      observaciones: null,
      nombreFirmaCliente: 'Diana Rojas',
      documentoFirmaCliente: '2020193133',
      detalles: [
        { idItemInventario: 1, marcado: true },
        { idItemInventario: 2, marcado: false },
        { idItemInventario: 3, marcado: true },
      ],
      danos: [
        { idItemInventario: 4, tipoDano: 'RAYON' },
        { idItemInventario: 4, tipoDano: 'GOLPE' },
      ],
    });
    expect(firmaTaller.type).toBe('image/png');
    expect(firmaCliente.type).toBe('image/png');
    expect(archivos).toEqual([]);

    // Pasa a solo lectura y abre la vista previa
    expect(await screen.findByRole('dialog', { name: 'HOJA DE INVENTARIO · N.º 2481' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'VISTA PREVIA / IMPRIMIR' })).toBeInTheDocument();
    expect(document.body).toHaveClass('inv-imprimiendo');
    fireEvent.click(screen.getByRole('button', { name: 'CERRAR' }));
    expect(document.body).not.toHaveClass('inv-imprimiendo');
  });

  it('"sin daños visibles" cuenta para la carrocería y el error del backend se muestra sin perder datos', async () => {
    inventarioService.getInventario.mockResolvedValue(null);
    inventarioService.crearInventario.mockRejectedValue(Object.assign(new Error('La orden ya tiene inventario'), { status: 409 }));
    pintar();
    await abrirFormulario();
    fireEvent.change(await screen.findByLabelText('KILOMETRAJE'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Nivel Lleno' }));
    fireEvent.click(screen.getByRole('button', { name: 'SIN DAÑOS VISIBLES' }));
    fireEvent.click(screen.getByRole('button', { name: 'TODOS BUENOS' }));
    fireEvent.click(screen.getByRole('button', { name: 'TODO SÍ' }));
    fireEvent.click(screen.getByRole('button', { name: /Firmar FIRMA TALLER/ }));
    fireEvent.click(screen.getByRole('button', { name: /Firmar FIRMA CLIENTE/ }));
    fireEvent.click(screen.getByRole('button', { name: 'FINALIZAR E IMPRIMIR' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'GUARDAR E IMPRIMIR' }));

    expect(await screen.findByText('La orden ya tiene inventario')).toBeInTheDocument();
    expect(inventarioService.crearInventario.mock.calls[0][1].datos.danos).toEqual([]);
    expect(screen.getByLabelText('KILOMETRAJE')).toHaveValue('0');
  });
});

describe('TabInventario · dos personas a la vez', () => {
  it('ante el 409 genérico recarga y muestra el acta que guardó la otra persona', async () => {
    inventarioService.getInventario.mockResolvedValueOnce(null).mockResolvedValueOnce(acta);
    inventarioService.crearInventario.mockRejectedValue(Object.assign(new Error('El registro ya existe'), { status: 409 }));
    pintar();
    await abrirFormulario();
    fireEvent.change(await screen.findByLabelText('KILOMETRAJE'), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Nivel Lleno' }));
    fireEvent.click(screen.getByRole('button', { name: 'SIN DAÑOS VISIBLES' }));
    fireEvent.click(screen.getByRole('button', { name: 'TODOS BUENOS' }));
    fireEvent.click(screen.getByRole('button', { name: 'TODO SÍ' }));
    fireEvent.click(screen.getByRole('button', { name: /Firmar FIRMA TALLER/ }));
    fireEvent.click(screen.getByRole('button', { name: /Firmar FIRMA CLIENTE/ }));
    fireEvent.click(screen.getByRole('button', { name: 'FINALIZAR E IMPRIMIR' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'GUARDAR E IMPRIMIR' }));

    expect(await screen.findByText(/Otra persona ya registró el inventario/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'VISTA PREVIA / IMPRIMIR' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('TabInventario · eliminar', () => {
  it('pide motivo, elimina y recarga la ficha', async () => {
    const recargar = vi.fn();
    inventarioService.getInventario.mockResolvedValue(acta);
    inventarioService.eliminarInventario.mockResolvedValue(undefined);
    pintar({ recargar });
    fireEvent.click(await screen.findByRole('button', { name: 'ELIMINAR INVENTARIO' }));
    const dialogo = screen.getByRole('dialog');
    const confirmar = within(dialogo).getByRole('button', { name: 'ELIMINAR INVENTARIO' });
    expect(confirmar).toBeDisabled();
    fireEvent.change(within(dialogo).getByLabelText(/Motivo/), { target: { value: '  Kilometraje mal  ' } });
    fireEvent.click(confirmar);
    await waitFor(() => expect(recargar).toHaveBeenCalled());
    expect(inventarioService.eliminarInventario).toHaveBeenCalledWith(2481, 'Kilometraje mal');
  });
});
