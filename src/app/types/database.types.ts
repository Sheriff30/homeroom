export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  homeroom: {
    Tables: {
      attendance: {
        Row: {
          owner_id: string;
          class_id: string;
          student_id: string;
          day: string;
          mark: 'here' | 'late' | 'away';
        };
        Insert: {
          owner_id: string;
          class_id: string;
          student_id: string;
          day: string;
          mark: 'here' | 'late' | 'away';
        };
        Update: {
          owner_id?: string;
          class_id?: string;
          student_id?: string;
          day?: string;
          mark?: 'here' | 'late' | 'away';
        };
        Relationships: [
          {
            foreignKeyName: 'attendance_owner_id_class_id_student_id_fkey';
            columns: ['owner_id', 'class_id', 'student_id'];
            isOneToOne: false;
            referencedRelation: 'students';
            referencedColumns: ['id', 'owner_id', 'class_id'];
          },
        ];
      };
      classes: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          subject: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          name: string;
          subject: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          subject?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      homework: {
        Row: {
          id: string;
          owner_id: string;
          class_id: string;
          title: string;
          due_on: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          class_id: string;
          title: string;
          due_on: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          class_id?: string;
          title?: string;
          due_on?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'homework_owner_id_class_id_fkey';
            columns: ['owner_id', 'class_id'];
            isOneToOne: false;
            referencedRelation: 'classes';
            referencedColumns: ['id', 'owner_id'];
          },
        ];
      };
      lessons: {
        Row: {
          id: string;
          owner_id: string;
          class_id: string;
          weekday: number;
          starts: string;
          ends: string;
          room: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          class_id: string;
          weekday: number;
          starts: string;
          ends: string;
          room?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          class_id?: string;
          weekday?: number;
          starts?: string;
          ends?: string;
          room?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lessons_owner_id_class_id_fkey';
            columns: ['owner_id', 'class_id'];
            isOneToOne: false;
            referencedRelation: 'classes';
            referencedColumns: ['id', 'owner_id'];
          },
        ];
      };
      scores: {
        Row: {
          owner_id: string;
          class_id: string;
          test_id: string;
          student_id: string;
          points: number;
        };
        Insert: {
          owner_id?: string;
          class_id: string;
          test_id: string;
          student_id: string;
          points: number;
        };
        Update: {
          owner_id?: string;
          class_id?: string;
          test_id?: string;
          student_id?: string;
          points?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'scores_owner_id_class_id_student_id_fkey';
            columns: ['owner_id', 'class_id', 'student_id'];
            isOneToOne: false;
            referencedRelation: 'students';
            referencedColumns: ['id', 'owner_id', 'class_id'];
          },
          {
            foreignKeyName: 'scores_owner_id_class_id_test_id_fkey';
            columns: ['owner_id', 'class_id', 'test_id'];
            isOneToOne: false;
            referencedRelation: 'tests';
            referencedColumns: ['id', 'owner_id', 'class_id'];
          },
        ];
      };
      students: {
        Row: {
          id: string;
          owner_id: string;
          class_id: string;
          name: string;
          token: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          class_id: string;
          name: string;
          token?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          class_id?: string;
          name?: string;
          token?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'students_owner_id_class_id_fkey';
            columns: ['owner_id', 'class_id'];
            isOneToOne: false;
            referencedRelation: 'classes';
            referencedColumns: ['id', 'owner_id'];
          },
        ];
      };
      tests: {
        Row: {
          id: string;
          owner_id: string;
          class_id: string;
          title: string;
          out_of: number;
          held_on: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          class_id: string;
          title: string;
          out_of: number;
          held_on?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          class_id?: string;
          title?: string;
          out_of?: number;
          held_on?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tests_owner_id_class_id_fkey';
            columns: ['owner_id', 'class_id'];
            isOneToOne: false;
            referencedRelation: 'classes';
            referencedColumns: ['id', 'owner_id'];
          },
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      family_view: {
        Args: { token: string };
        Returns: Json;
      };
      fill_demo: {
        Args: { language: string };
        Returns: undefined;
      };
      save_register: {
        Args: { class: string; day: string; marks: Json };
        Returns: undefined;
      };
      set_score: {
        Args: { test: string; student: string; points: number };
        Returns: undefined;
      };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
