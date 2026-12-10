import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NuevaOrdenPage from './NuevaOrdenPage';
import * as ordenService from '../services/ordenService';

vi.mock('../services/ordenService', () => ({
  buscarVehiculoPorPlaca: vi.fn(),
  buscarClientePorDocumento: vi.fn(),
  crearOrden: vi.fn(),
  getOrdenesDePlaca: vi.fn(),
}));

const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({
    matches: movil,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
};

beforeEach(() => {
  ordenService.buscarVehiculoPorPlaca.mockResolvedValue(null);
  ordenService.buscarClientePorDocumento.mockResolvedValue(null);
  ordenService.crearOrden.mockResolvedValue({ id: 2494 });
  ordenService.getOrdenesDePlaca.mockResolvedValue([]);
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
  vi.clearAllMocks();
});

const pintar = () =>
  render(
    <MemoryRouter>
      <NuevaOrdenPage />
    </MemoryRouter>
  );

const escribir = (label, valor) => fireEvent.change(screen.getByLabelText(label), { target: { value: valor } });

// Placa nueva + documento no registrado → pide cliente y vehículo
async function llegarAFormularioCompleto() {
  escribir('PLACA DEL VEHÍCULO', 'abc123');
  await screen.findByText('PLACA NO REGISTRADA · SE CREARÁ EL VEHÍCULO');
  escribir('DOCUMENTO DE QUIEN TRAE EL VEHÍCULO', '1032456789');
  fireEvent.blur(screen.getByLabelText('DOCUMENTO DE QUIEN TRAE EL VEHÍCULO'));
  await screen.findByText('DATOS DEL CLIENTE NUEVO');
}

describe('NuevaOrdenPage · escritorio', () => {
  it('CREAR ORDEN deshabilitado hasta completar y payload intacto', async () => {
    pintar();
    const crear = screen.getByRole('button', { name: 'CREAR ORDEN' });
    expect(crear).toBeDisabled();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

    await llegarAFormularioCompleto();
    expect(ordenService.buscarVehiculoPorPlaca).toHaveBeenCalledWith('ABC123');
    expect(ordenService.buscarClientePorDocumento).toHaveBeenCalledWith('1032456789');
    expect(crear).toBeDisabled();

    escribir('NOMBRE COMPLETO', 'Diana Rojas');
    escribir('CELULAR', '3104452210');
    escribir('MARCA', 'Chevrolet');
    escribir('MODELO', 'Onix');
    expect(crear).toBeDisabled();
    escribir('COLOR', 'Gris');
    expect(crear).toBeEnabled();

    fireEvent.click(crear);
    await screen.findByText('ORDEN CREADA');
    expect(ordenService.crearOrden).toHaveBeenCalledWith({
      placa: 'ABC123',
      cliente: { documento: '1032456789', nombre: 'Diana Rojas', celular: '3104452210', correo: undefined },
      vehiculo: { marca: 'Chevrolet', modelo: 'Onix', color: 'Gris', anio: undefined, vin: undefined },
    });
  });

  it('tipos de teclado correctos en cada campo', async () => {
    pintar();
    await llegarAFormularioCompleto();
    expect(screen.getByLabelText('DOCUMENTO DE QUIEN TRAE EL VEHÍCULO')).toHaveAttribute('inputmode', 'numeric');
    const cel = screen.getByLabelText('CELULAR');
    expect(cel).toHaveAttribute('type', 'tel');
    expect(cel).toHaveAttribute('inputmode', 'tel');
    expect(screen.getByLabelText('CORREO (OPCIONAL)')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('AÑO (OPCIONAL)')).toHaveAttribute('inputmode', 'numeric');
  });

  it('error de campo enlazado con aria-invalid y aria-describedby', async () => {
    pintar();
    await llegarAFormularioCompleto();
    const correo = screen.getByLabelText('CORREO (OPCIONAL)');
    expect(correo).not.toHaveAttribute('aria-invalid');
    escribir('CORREO (OPCIONAL)', 'no-es-correo');
    expect(correo).toHaveAttribute('aria-invalid', 'true');
    expect(correo).toHaveAccessibleDescription('Correo con formato inválido.');
  });
});

describe('NuevaOrdenPage · corregir sin perder lo escrito (HU-35)', () => {
  it('borrar y reescribir el último dígito del documento conserva nombre y celular', async () => {
    pintar();
    await llegarAFormularioCompleto();
    escribir('NOMBRE COMPLETO', 'Diana Rojas');
    escribir('CELULAR', '3104452210');

    escribir('DOCUMENTO DE QUIEN TRAE EL VEHÍCULO', '10324');
    expect(screen.getByText(/CORRIGIENDO EL DOCUMENTO/)).toBeInTheDocument();
    escribir('DOCUMENTO DE QUIEN TRAE EL VEHÍCULO', '1032456789');

    expect(await screen.findByLabelText('NOMBRE COMPLETO')).toHaveValue('Diana Rojas');
    expect(screen.getByLabelText('CELULAR')).toHaveValue('3104452210');
    // el documento ya estaba en la caché: no se vuelve a consultar
    expect(ordenService.buscarClientePorDocumento).toHaveBeenCalledTimes(1);
  });

  it('borrar y reescribir un carácter de la placa conserva documento, cliente y vehículo', async () => {
    pintar();
    await llegarAFormularioCompleto();
    escribir('NOMBRE COMPLETO', 'Diana Rojas');
    escribir('CELULAR', '3104452210');
    escribir('MARCA', 'Chevrolet');
    escribir('MODELO', 'Onix');
    escribir('COLOR', 'Gris');

    escribir('PLACA DEL VEHÍCULO', 'ABC12');
    expect(screen.getByText(/CORRIGIENDO LA PLACA/)).toBeInTheDocument();
    escribir('PLACA DEL VEHÍCULO', 'ABC123');

    expect(await screen.findByLabelText('DOCUMENTO DE QUIEN TRAE EL VEHÍCULO')).toHaveValue('1032456789');
    expect(screen.getByLabelText('NOMBRE COMPLETO')).toHaveValue('Diana Rojas');
    expect(screen.getByLabelText('MARCA')).toHaveValue('Chevrolet');
    expect(screen.getByLabelText('MODELO')).toHaveValue('Onix');
    expect(screen.getByLabelText('COLOR')).toHaveValue('Gris');
    expect(screen.getByRole('button', { name: 'CREAR ORDEN' })).toBeEnabled();
    expect(ordenService.buscarVehiculoPorPlaca).toHaveBeenCalledTimes(1);
  });

  it('avisa de las órdenes activas de la placa y bloquea un vehículo desactivado', async () => {
    ordenService.buscarVehiculoPorPlaca.mockResolvedValue({
      vehiculo: { id: 1, placa: 'ABC123', marca: 'Kia', modelo: 'Rio', anio: 2020, color: 'Rojo', activo: false },
      cliente: { id: 5, nombre: 'Ana', documento: '123456', celular: '+573001112233', activo: true },
    });
    ordenService.getOrdenesDePlaca.mockResolvedValue([{ id: 2401, estado: 'ACTIVA', fechaEntregaReal: null }]);
    pintar();
    escribir('PLACA DEL VEHÍCULO', 'ABC123');
    expect(await screen.findByText(/ya tiene una orden activa/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'SÍ' }));
    expect(screen.getByText(/vehículo está desactivado/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'CREAR ORDEN' })).toBeDisabled();
  });

  it('valida en vivo el nombre y el celular y muestra el celular normalizado', async () => {
    pintar();
    await llegarAFormularioCompleto();
    escribir('NOMBRE COMPLETO', 'Diana 3');
    expect(screen.getByText('Solo letras y espacios.')).toBeInTheDocument();
    escribir('CELULAR', '3001112233');
    expect(screen.getByText('Se guardará como +57 300 111 2233')).toBeInTheDocument();
  });
});

describe('NuevaOrdenPage · móvil', () => {
  beforeEach(() => simularPantalla(true));

  it('progreso, botón en la barra fija con nota y deshabilitado al inicio', () => {
    const { container } = pintar();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Paso 1 de 4: Placa del vehículo');
    const crear = screen.getByRole('button', { name: 'CREAR ORDEN' });
    expect(crear).toBeDisabled();
    expect(crear.closest('.grc-action-bar')).toHaveClass('grc-action-bar-sin-nav');
    expect(crear).toHaveAccessibleDescription('Completa los pasos anteriores para habilitar la creación.');
    expect(container.querySelector('.nueva-orden-footer')).toBeNull();
  });

  it('vehículo conocido: Sí/No con aria-pressed y crear habilitado al confirmar', async () => {
    ordenService.buscarVehiculoPorPlaca.mockResolvedValue({
      vehiculo: { marca: 'Mazda', modelo: '3', anio: 2020, color: 'Rojo' },
      cliente: { id: 7, nombre: 'Andrés Gómez', documento: '80123456' },
    });
    pintar();
    escribir('PLACA DEL VEHÍCULO', 'XYZ987');
    const si = await screen.findByRole('button', { name: 'SÍ' });
    const no = screen.getByRole('button', { name: 'NO' });
    expect(si).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'CREAR ORDEN' })).toBeDisabled();
    fireEvent.click(si);
    expect(si).toHaveAttribute('aria-pressed', 'true');
    expect(no).toHaveAttribute('aria-pressed', 'false');
    const crear = screen.getByRole('button', { name: 'CREAR ORDEN' });
    expect(crear).toBeEnabled();
    fireEvent.click(crear);
    await waitFor(() => expect(ordenService.crearOrden).toHaveBeenCalledWith({ placa: 'XYZ987', idCliente: 7 }));
    expect(await screen.findByRole('button', { name: 'VER FICHA' })).toBeInTheDocument();
  });
});
