import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AgendasPage from './AgendasPage';

const matchMediaOriginal = window.matchMedia;
const simularPantalla = (movil) => {
  window.matchMedia = vi.fn((query) => ({ matches: movil, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
};

const pintar = () => render(<MemoryRouter><AgendasPage /></MemoryRouter>);

beforeEach(() => {
  window.localStorage.clear();
  simularPantalla(false);
});
afterEach(() => {
  window.matchMedia = matchMediaOriginal;
});

describe('AgendasPage (mock)', () => {
  it('muestra la semana con siete días y citas', async () => {
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.agenda-dia')).toHaveLength(7));
    await waitFor(() => expect(document.querySelectorAll('.agenda-card').length).toBeGreaterThan(0));
    expect(screen.getByRole('button', { name: /semana siguiente/i })).toBeInTheDocument();
    expect(screen.getByText(/AGENDAR CITA/)).toBeInTheDocument();
  });

  it('filtra por tipo con los chips', async () => {
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.agenda-card').length).toBeGreaterThan(0));
    const antes = document.querySelectorAll('.agenda-card').length;
    const grupo = screen.getByRole('group', { name: /filtrar por tipo/i });
    fireEvent.click(within(grupo).getByRole('button', { name: /^valoración/i }));
    await waitFor(() => expect(document.querySelectorAll('.agenda-card').length).toBeLessThan(antes));
  });

  it('abre el detalle de una cita', async () => {
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.agenda-card').length).toBeGreaterThan(0));
    fireEvent.click(document.querySelector('.agenda-card'));
    expect(await screen.findByText('Detalle de la cita')).toBeInTheDocument();
  });

  it('no muestra el botón de configurar agenda', async () => {
    pintar();
    await waitFor(() => expect(document.querySelectorAll('.agenda-dia')).toHaveLength(7));
    expect(screen.queryByText(/CONFIGURAR/)).toBeNull();
  });

  it('en móvil muestra la tira de días', async () => {
    simularPantalla(true);
    pintar();
    expect(await screen.findByRole('group', { name: /días de la semana/i })).toBeInTheDocument();
  });
});
