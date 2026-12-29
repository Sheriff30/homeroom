import { inject, Service } from '@angular/core';

import type { Database } from '@/types/database.types';

import { SUPABASE } from './supabase';

type Tables = Database['homeroom']['Tables'];

export const MARKS = ['here', 'late', 'away'] as const;
export type Mark = (typeof MARKS)[number];
export type Lesson = { id: string; weekday: number; starts: string; ends: string; room: string };
export type ClassDetails = Pick<Tables['classes']['Row'], 'name' | 'subject'>;
export type SchoolClass = ClassDetails & { id: string; students: number; lessons: Lesson[] };
export type Student = { id: string; name: string; token: string };
export type Test = { id: string; title: string; outOf: number; heldOn: string };
export type Score = { test: string; student: string; points: number };
export type Homework = { id: string; title: string; dueOn: string };
export type HomeworkOf = Homework & { class: { id: string; name: string } };
/** How often someone wasn't there, of the days that were marked. */
export type Absence = { id: string; name: string; class: { id: string; name: string }; away: number; days: number };
export type FamilyPage = ClassDetails & {
  name: string;
  class: string;
  days: { day: string; mark: Mark }[];
  tests: (Test & { points: number })[];
  homework: Homework[];
};

const CLASS = 'id, name, subject, students (count), lessons (id, weekday, starts, ends, room)';

@Service()
export class SchoolApi {
  private readonly supabase = inject(SUPABASE);

  async classes(): Promise<SchoolClass[]> {
    const client = await this.supabase();
    const { data, error } = await client.from('classes').select(CLASS).order('created_at').order('id');
    if (error) throw error;
    return data.map(({ students, lessons, ...rest }) => ({
      ...rest,
      students: students[0]?.count ?? 0,
      // Without the seconds.
      lessons: lessons
        .map((lesson) => ({ ...lesson, starts: lesson.starts.slice(0, 5), ends: lesson.ends.slice(0, 5) }))
        .sort((a, b) => a.weekday - b.weekday || a.starts.localeCompare(b.starts)),
    }));
  }

  async addClass(details: ClassDetails): Promise<string> {
    const client = await this.supabase();
    const { data, error } = await client.from('classes').insert(details).select('id').single();
    if (error) throw error;
    return data.id;
  }

  async removeClass(id: string): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('classes').delete().eq('id', id);
    if (error) throw error;
  }

  async addLesson(classId: string, lesson: Omit<Lesson, 'id'>): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('lessons').insert({ ...lesson, class_id: classId });
    if (error) throw error;
  }

  async removeLesson(id: string): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('lessons').delete().eq('id', id);
    if (error) throw error;
  }

  async students(classId: string): Promise<Student[]> {
    const client = await this.supabase();
    const { data, error } = await client
      .from('students')
      .select('id, name, token')
      .eq('class_id', classId)
      .order('name')
      .order('id');
    if (error) throw error;
    return data;
  }

  /** One name each: a whole list can be pasted at once. */
  async addStudents(classId: string, names: string[]): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('students').insert(names.map((name) => ({ class_id: classId, name })));
    if (error) throw error;
  }

  async removeStudent(id: string): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('students').delete().eq('id', id);
    if (error) throw error;
  }

  async register(classId: string, day: string): Promise<Record<string, Mark>> {
    const client = await this.supabase();
    const { data, error } = await client
      .from('attendance')
      .select('student_id, mark')
      .eq('class_id', classId)
      .eq('day', day);
    if (error) throw error;
    return Object.fromEntries(data.map(({ student_id, mark }) => [student_id, mark]));
  }

  async saveRegister(classId: string, day: string, marks: Record<string, Mark>): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.rpc('save_register', { class: classId, day, marks });
    if (error) throw error;
  }

  async gradebook(classId: string): Promise<{ tests: Test[]; scores: Score[] }> {
    const client = await this.supabase();
    const [tests, scores] = await Promise.all([
      client
        .from('tests')
        .select('id, title, out_of, held_on')
        .eq('class_id', classId)
        .order('held_on')
        .order('created_at'),
      client.from('scores').select('test_id, student_id, points').eq('class_id', classId).limit(5000),
    ]);
    if (tests.error) throw tests.error;
    if (scores.error) throw scores.error;
    return {
      tests: tests.data.map(({ out_of: outOf, held_on: heldOn, ...test }) => ({ ...test, outOf, heldOn })),
      scores: scores.data.map(({ test_id: test, student_id: student, points }) => ({ test, student, points })),
    };
  }

  async addTest(classId: string, { title, outOf, heldOn }: Omit<Test, 'id'>): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('tests').insert({ class_id: classId, title, out_of: outOf, held_on: heldOn });
    if (error) throw error;
  }

  async removeTest(id: string): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('tests').delete().eq('id', id);
    if (error) throw error;
  }

  /** Null takes the mark out. */
  async score(test: string, student: string, points: number | null): Promise<void> {
    const client = await this.supabase();
    // The generated type doesn't know that a function's argument may be null.
    const { error } = await client.rpc('set_score', { test, student, points: points as number });
    if (error) throw error;
  }

  async homework(classId: string): Promise<Homework[]> {
    const client = await this.supabase();
    const { data, error } = await client
      .from('homework')
      .select('id, title, due_on')
      .eq('class_id', classId)
      .order('due_on', { ascending: false })
      .order('id')
      .limit(100);
    if (error) throw error;
    return data.map(({ due_on: dueOn, ...each }) => ({ ...each, dueOn }));
  }

  /** What is due from this day on, in every class. */
  async homeworkDue(from: string): Promise<HomeworkOf[]> {
    const client = await this.supabase();
    const { data, error } = await client
      .from('homework')
      .select('id, title, due_on, class:classes (id, name)')
      .gte('due_on', from)
      .order('due_on')
      .order('id')
      .limit(20);
    if (error) throw error;
    return data.map(({ due_on: dueOn, ...each }) => ({ ...each, dueOn }));
  }

  async addHomework(classId: string, { title, dueOn }: Omit<Homework, 'id'>): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('homework').insert({ class_id: classId, title, due_on: dueOn });
    if (error) throw error;
  }

  async removeHomework(id: string): Promise<void> {
    const client = await this.supabase();
    const { error } = await client.from('homework').delete().eq('id', id);
    if (error) throw error;
  }

  /** Everyone who was away since then, and how often. */
  async absences(since: string): Promise<Absence[]> {
    const client = await this.supabase();
    const { data, error } = await client
      .from('students')
      .select('id, name, class:classes (id, name), attendance (mark)')
      .gte('attendance.day', since)
      .limit(1000);
    if (error) throw error;
    return data.map(({ attendance, ...student }) => ({
      ...student,
      days: attendance.length,
      away: attendance.filter(({ mark }) => mark === 'away').length,
    }));
  }

  /** For whoever has a family's link. */
  async family(token: string): Promise<FamilyPage | null> {
    const client = await this.supabase();
    const { data, error } = await client.rpc('family_view', { token });
    if (error) throw error;
    return data as unknown as FamilyPage | null;
  }
}
