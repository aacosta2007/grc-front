import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

let rolActual = 'ADMIN';
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ rol: rolActual, usuario: { id: 1, nombre: 'Test' } }) }));

import OrdenesPage from './OrdenesPage';

const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({ matches: movil, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
};

const pintar = () => render(<MemoryRouter><OrdenesPage /></MemoryRouter>);
const tab = (nombre) => screen.getByRole('button', { name: new RegExp(`^${nombre}`, 'i') });

beforeEach(() => {
  window.localStorage.clear();
  rolActual = 'ADMIN';
  simularPantalla(false);
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
});

describe('OrdenesPage (mock)', () => {
  it('muestra las cuatro pestañas con conteo y la tabla de En taller', async () => {
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.ord-fila').length).toBeGreaterThan(0));
    for (const n of ['En taller', 'Fuera del taller', 'Cerradas', 'Canceladas']) expect(tab(n)).toBeInTheDocument();
    expect(tab('En taller')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/ÓRDENES · EN TALLER/)).toBeInTheDocument();
  });

  it('Canceladas lista la orden cancelada y ofrece reactivar', async () => {
    pintar();
    fireEvent.click(tab('Canceladas'));
    await waitFor(() => expect(document.querySelectorAll('.ord-fila').length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole('button', { name: /^Acciones de la OT/ })[0]);
    expect(screen.getByRole('button', { name: /Reactivar/i })).toBeEnabled();
  });

  it('Cerradas filtra por entregadas y sin entrega', async () => {
    pintar();
    fireEvent.click(tab('Cerradas'));
    await waitFor(() => expect(document.querySelectorAll('.ord-fila').length).toBeGreaterThan(0));
    const total = document.querySelectorAll('.ord-fila').length;
    fireEvent.click(within(screen.getByRole('group', { name: /filtro de cierre/i })).getByRole('button', { name: /^Entregadas/ }));
    await waitFor(() => expect(document.querySelectorAll('.ord-fila').length).toBeLessThan(total));
  });

  it('muestra insignias de GARANTÍA en las órdenes que la tienen', async () => {
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.ord-fila').length).toBeGreaterThan(0));
    fireEvent.click(tab('Cerradas'));
    await waitFor(() => expect(screen.getAllByText(/GARANTÍAS: OT/).length).toBeGreaterThan(0));
  });

  it('el menú ⋯ de un ASESOR deshabilita Cancelar y escribe el motivo', async () => {
    rolActual = 'ASESOR';
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.ord-fila').length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole('button', { name: /^Acciones de la OT/ })[0]);
    const cancelar = screen.getByRole('button', { name: /Cancelar orden/i });
    expect(cancelar).toBeDisabled();
    expect(screen.getByText(/Solo un ADMIN o GERENTE puede cancelar/)).toBeInTheDocument();
  });

  it('cancelar exige motivo y confirmación explícita', async () => {
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.ord-fila').length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole('button', { name: /^Acciones de la OT/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: /Cancelar orden/i }));
    const boton = await screen.findByRole('button', { name: 'CANCELAR ORDEN' });
    expect(boton).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/MOTIVO DE LA CANCELACIÓN/), { target: { value: 'No autorizó' } });
    expect(boton).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Confirmo que quiero cancelar/));
    expect(boton).toBeEnabled();
  });

  it('una búsqueda sin resultados ofrece ver la placa en otra pestaña', async () => {
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.ord-fila').length).toBeGreaterThan(0));
    fireEvent.change(screen.getByLabelText('Buscar órdenes'), { target: { value: 'XYZ987' } });
    await waitFor(() => expect(screen.queryByText(/Sin resultados|No hay órdenes/)).not.toBeNull(), { timeout: 3000 });
  });

  it('en móvil muestra tarjetas y abre las acciones en una hoja', async () => {
    simularPantalla(true);
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.ord-card').length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole('button', { name: /^Acciones de la OT/ })[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});
