-- Homeroom, in its own schema: the Supabase project is shared by the portfolio's apps.
create schema if not exists homeroom;
grant usage on schema homeroom to anon, authenticated, service_role;

create table homeroom.classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  subject text not null check (char_length(subject) between 1 and 40),
  created_at timestamptz not null default clock_timestamp(),
  unique (owner_id, id)
);
-- When a class is taught. Monday is 1.
create table homeroom.lessons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  class_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7),
  starts time not null,
  ends time not null check (ends > starts),
  room text not null default '' check (char_length(room) <= 20),
  foreign key (owner_id, class_id) references homeroom.classes (owner_id, id) on delete cascade
);
create table homeroom.students (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  class_id uuid not null,
  name text not null check (char_length(name) between 1 and 60),
  -- The family's page. It can't be guessed.
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (owner_id, class_id) references homeroom.classes (owner_id, id) on delete cascade,
  -- So that marks can only be for a student of the same class.
  unique (owner_id, class_id, id)
);
create table homeroom.attendance (
  owner_id uuid not null,
  class_id uuid not null,
  student_id uuid not null,
  day date not null,
  mark text not null check (mark in ('here', 'late', 'away')),
  primary key (student_id, day),
  foreign key (owner_id, class_id, student_id) references homeroom.students (owner_id, class_id, id) on delete cascade
);
create table homeroom.tests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  class_id uuid not null,
  title text not null check (char_length(title) between 1 and 40),
  out_of smallint not null check (out_of between 1 and 1000),
  held_on date not null default current_date,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (owner_id, class_id) references homeroom.classes (owner_id, id) on delete cascade,
  unique (owner_id, class_id, id)
);
create table homeroom.scores (
  owner_id uuid not null default auth.uid(),
  class_id uuid not null,
  test_id uuid not null,
  student_id uuid not null,
  points numeric(6, 2) not null check (points >= 0),
  primary key (test_id, student_id),
  foreign key (owner_id, class_id, test_id) references homeroom.tests (owner_id, class_id, id) on delete cascade,
  foreign key (owner_id, class_id, student_id) references homeroom.students (owner_id, class_id, id) on delete cascade
);
create table homeroom.homework (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  class_id uuid not null,
  title text not null check (char_length(title) between 1 and 200),
  due_on date not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (owner_id, class_id) references homeroom.classes (owner_id, id) on delete cascade
);
create index lessons_class_idx on homeroom.lessons (owner_id, class_id);
create index attendance_class_idx on homeroom.attendance (owner_id, class_id, student_id);
create index scores_class_idx on homeroom.scores (owner_id, class_id, student_id);
create index scores_test_idx on homeroom.scores (owner_id, class_id, test_id);
create index homework_class_idx on homeroom.homework (owner_id, class_id, due_on);

alter table homeroom.classes enable row level security;
alter table homeroom.lessons enable row level security;
alter table homeroom.students enable row level security;
alter table homeroom.attendance enable row level security;
alter table homeroom.tests enable row level security;
alter table homeroom.scores enable row level security;
alter table homeroom.homework enable row level security;
grant select, delete, insert (name, subject), update (name, subject) on homeroom.classes to authenticated;
grant select, delete, insert (class_id, weekday, starts, ends, room) on homeroom.lessons to authenticated;
grant select, delete, insert (class_id, name), update (name) on homeroom.students to authenticated;
grant select on homeroom.attendance to authenticated;
grant select, delete, insert (class_id, title, out_of, held_on) on homeroom.tests to authenticated;
grant select on homeroom.scores to authenticated;
grant select, delete, insert (class_id, title, due_on) on homeroom.homework to authenticated;
grant all on all tables in schema homeroom to service_role;
create policy "Teachers keep their classes" on homeroom.classes for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Teachers keep their timetable" on homeroom.lessons for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Teachers keep their students" on homeroom.students for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Teachers read their register" on homeroom.attendance for select to authenticated using (owner_id = (select auth.uid()));
create policy "Teachers keep their tests" on homeroom.tests for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Teachers read their marks" on homeroom.scores for select to authenticated using (owner_id = (select auth.uid()));
create policy "Teachers set homework" on homeroom.homework for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- The whole register of a day at once: {student: mark}.
create function homeroom.save_register(class uuid, day date, marks jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into homeroom.attendance (owner_id, class_id, student_id, day, mark)
  select s.owner_id, s.class_id, s.id, save_register.day, m.value from jsonb_each_text(marks) m join homeroom.students s on s.id::text = m.key
  where s.class_id = class and s.owner_id = (select auth.uid())
  on conflict (student_id, day) do update set mark = excluded.mark;
$$;
-- One mark; null takes it out.
create function homeroom.set_score(test uuid, student uuid, points numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t homeroom.tests;
begin
  select * into t from homeroom.tests where id = test and owner_id = (select auth.uid());
  if not found then raise exception 'Not your test' using errcode = '42501'; end if;
  if points is null then
    delete from homeroom.scores where test_id = test and student_id = student;
    return;
  end if;
  if points > t.out_of then raise exception 'Too many points' using errcode = '22003'; end if;
  insert into homeroom.scores (owner_id, class_id, test_id, student_id, points) values (t.owner_id, t.class_id, test, student, set_score.points)
  on conflict (test_id, student_id) do update set points = excluded.points;
end $$;
-- For whoever has a family's link: their own child, and nobody else's.
create function homeroom.family_view(token text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', s.name, 'class', c.name, 'subject', c.subject,
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', a.day, 'mark', a.mark) order by a.day) from homeroom.attendance a where a.student_id = s.id), '[]'),
    'tests', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'outOf', t.out_of, 'heldOn', t.held_on, 'points', x.points) order by t.held_on desc, t.created_at desc)
      from homeroom.scores x join homeroom.tests t on t.id = x.test_id where x.student_id = s.id), '[]'),
    'homework', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'title', h.title, 'dueOn', h.due_on) order by h.due_on) from homeroom.homework h where h.class_id = c.id and h.due_on >= current_date), '[]'))
  from homeroom.students s join homeroom.classes c on c.id = s.class_id where s.token = family_view.token;
$$;

-- Sample data for someone trying the app without an account: three classes, a month into the term. Once each.
create function homeroom.fill_demo(language text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  is_ar boolean := language = 'ar';
  c uuid;
  names text[] := case when is_ar then array['آدم سامي','بيتر هوفمان','تيم لارسن','جاد حداد','حمزة علي','زياد نور','سيف كريم','عمر فؤاد','فارس أمين','كينجي موري','لوكا روسي','ماركو سيلفا','نوح برايت','هاني رضا','ياسين فهمي','يوسف عادل']
    else array['Adam Samy','Fares Amin','Hamza Ali','Hany Reda','Jad Haddad','Kenji Mori','Luca Rossi','Marco Silva','Noah Bright','Omar Fouad','Peter Hoffmann','Seif Karim','Tim Larsen','Yassin Fahmy','Youssef Adel','Ziad Nour'] end;
  n integer;
  d integer;
  k integer;
  who uuid;
  exam uuid;
begin
  if me is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if exists (select 1 from homeroom.classes where owner_id = me) then return; end if;
  for k in 1..3 loop
    insert into homeroom.classes (owner_id, name, subject)
    values (me, (array['7B', '8A', '9C'])[k], case when is_ar then (array['رياضيات', 'علوم', 'رياضيات'])[k] else (array['Maths', 'Science', 'Maths'])[k] end) returning id into c;
    insert into homeroom.lessons (owner_id, class_id, weekday, starts, ends, room)
    select me, c, w, time '08:00' + make_interval(mins => 55 * ((w + k * 2) % 6)), time '08:45' + make_interval(mins => 55 * ((w + k * 2) % 6)), (array['12', '3', '12'])[k] from generate_series(1, 7) w where w <= 5 and (w + k) % 3 <> 0 or w = extract(isodow from current_date);
    for n in 1..16 loop
      if (n + k) % (5 - k) = 0 then continue; end if;
      insert into homeroom.students (owner_id, class_id, name) values (me, c, names[n]) returning id into who;
      for d in 1..28 loop
        if extract(isodow from current_date - d) > 5 or (d + k) % 3 = 0 then continue; end if;
        insert into homeroom.attendance (owner_id, class_id, student_id, day, mark)
        values (me, c, who, current_date - d, case when (n * 7 + d * 5 + k) % 23 = 0 or (n = 3 + k * 3 and d % 4 = 0) then 'away' when (n * 3 + d * 11) % 19 = 0 then 'late' else 'here' end);
      end loop;
    end loop;
    for d in 1..4 loop
      insert into homeroom.tests (owner_id, class_id, title, out_of, held_on)
      values (me, c, case when is_ar then (array['اختبار قصير 1', 'واجب كبير', 'اختبار قصير 2', 'امتحان الشهر'])[d] else (array['Quiz 1', 'Project', 'Quiz 2', 'Monthly test'])[d] end, (array[10, 20, 10, 50])[d], current_date - (29 - d * 7)) returning id into exam;
      insert into homeroom.scores (owner_id, class_id, test_id, student_id, points)
      select me, c, exam, s.id, round((array[10, 20, 10, 50])[d] * (55 + (ascii(substr(s.name, 2)) * 7 + ascii(substr(s.name, 4)) * 3 + d * 13) % 46) / 100.0 * 2) / 2 from homeroom.students s
      where s.class_id = c and not (d = 4 and k = 1 and ascii(substr(s.name, 3)) % 5 = 0);
    end loop;
    insert into homeroom.homework (owner_id, class_id, title, due_on) values
    (me, c, case when is_ar then (array['تمارين الكسور صفحة 34', 'ارسم دورة الماء', 'معادلات صفحة 58، الأولى إلى الثامنة'])[k] else (array['Fractions, page 34', 'Draw the water cycle', 'Equations, page 58, one to eight'])[k] end, current_date + k),
    (me, c, case when is_ar then (array['راجع جدول الضرب', 'اقرأ الفصل الثالث', 'أحضر المسطرة والمنقلة'])[k] else (array['Revise the times tables', 'Read chapter three', 'Bring a ruler and a protractor'])[k] end, current_date + k + 4);
  end loop;
end $$;

revoke execute on all functions in schema homeroom from public;
grant execute on function homeroom.family_view to anon, authenticated;
grant execute on function homeroom.save_register, homeroom.set_score, homeroom.fill_demo to authenticated;
