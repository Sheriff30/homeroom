import { screen, waitFor } from '@testing-library/angular';
import axe from 'axe-core';

import { type FamilyPage, type Mark, SchoolApi, type SchoolClass } from '@/core/school.api';
import { LINA, renderApp } from '@testing/render-app';

const CLASS: SchoolClass = { id: 'c1', name: '7B', subject: 'Maths', students: 2, lessons: [] };
const fakeApi = () => ({
  classes: vi.fn(async () => [CLASS]),
  students: vi.fn(async () => [
    { id: 's1', name: 'Adam', token: 'a' },
    { id: 's2', name: 'Omar', token: 'b' },
  ]),
  register: vi.fn(async (): Promise<Record<string, Mark>> => ({})),
  saveRegister: vi.fn(async () => undefined),
  gradebook: vi.fn(async () => ({
    tests: [{ id: 't1', title: 'Quiz', outOf: 10, heldOn: '2026-01-01' }],
    scores: [{ test: 't1', student: 's1', points: 8 }],
  })),
  score: vi.fn(async () => undefined),
  addStudents: vi.fn(async () => undefined),
  family: vi.fn(async (): Promise<FamilyPage | null> => null),
});
const open = (path: string, api = fakeApi()) =>
  renderApp(path, { user: LINA, providers: [{ provide: SchoolApi, useValue: api }] });

describe('the register', () => {
  it('has everyone here until marked otherwise', async () => {
    const api = fakeApi();
    const { person, container } = await open('/app/classes/c1', api);
    expect(await screen.findByText('2 of 2 here')).toBeTruthy();
    const omar = screen.getByRole('radiogroup', { name: 'Omar' });
    await person.click(omar.querySelector('[aria-label="Away"]') ?? omar);
    expect(screen.getByText('1 of 2 here')).toBeTruthy();
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
    await person.click(screen.getByRole('button', { name: 'Save the register' }));
    expect(api.saveRegister).toHaveBeenCalledWith('c1', expect.any(String), { s1: 'here', s2: 'away' });
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Saved' }).disabled).toBe(true));
  });
});

describe('the gradebook', () => {
  it('takes marks down the column, and refuses what is no mark', async () => {
    const api = fakeApi();
    const { person } = await open('/app/classes/c1?tab=marks', api);
    const adam = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Adam, Quiz, of 10' });
    const omar = screen.getByRole('textbox', { name: 'Omar, Quiz, of 10' });
    expect(adam.value).toBe('8');
    await person.clear(adam);
    await person.type(adam, '12{Enter}');
    expect(await screen.findByText(/no higher than the test allows/)).toBeTruthy();
    expect(document.activeElement).toBe(omar);
    await person.type(omar, '4{Enter}');
    await waitFor(() => expect(api.score).toHaveBeenCalledWith('t1', 's2', 4));
    expect(api.score).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('row', { name: /^Omar/ }).textContent).toContain('40%');
  });
});

describe('a new class', () => {
  it('starts from a pasted list', async () => {
    const api = fakeApi();
    const { person } = await open('/app/classes/c1?tab=students', api);
    await person.type(await screen.findByLabelText('Add students'), '1. Noah{Enter}2. Tim');
    await person.click(screen.getByRole('button', { name: 'Add 2 students' }));
    expect(api.addStudents).toHaveBeenCalledWith('c1', ['Noah', 'Tim']);
  });
});

describe('a family’s page', () => {
  it('has their own child, or nothing', async () => {
    const api = fakeApi();
    await open('/family/nothing', api);
    expect(await screen.findByText('This link leads nowhere')).toBeTruthy();
  });
});
