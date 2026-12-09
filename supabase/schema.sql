-- ============================================================================
-- SARASWATI VIDYA MANDIR — SVM SMART DIGITAL SCHOOL DIARY (SVM Digital Campus)
-- Complete PostgreSQL Schema, Row Level Security (RLS), Storage & Bootstrap RPC
-- Run this entire script inside your Supabase Project -> SQL Editor.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Core Profiles (Linked 1:1 with Supabase auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  full_name text not null,
  role text not null check (role in ('admin', 'teacher', 'student')) default 'student',
  phone text default '',
  avatar_url text default '',
  email_verified boolean not null default false,
  admin_request_status text not null check (admin_request_status in ('none', 'pending', 'approved', 'rejected')) default 'none',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists email_verified boolean not null default false;
alter table public.profiles add column if not exists admin_request_status text not null default 'none';

-- 1b. Admin Invite Codes (Only Admins can create/view/revoke; verified users redeem via RPC)
create table if not exists public.admin_invites (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null,
  label text default 'School Staff Admin Invite',
  max_uses int not null default 5,
  uses_count int not null default 0,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2. School Settings (Genuine SVM Details Seeded)
create table if not exists public.school_settings (
  id int primary key default 1 check (id = 1),
  school_name text not null default 'Saraswati Vidya Mandir',
  platform_name text not null default 'SVM Digital Campus',
  address text not null default 'Birsa Dahar, Rourkela - 769012, Odisha',
  organised_by text not null default 'Haryana Nagarik Sangh (Rourkela - 769001)',
  affiliation_no text not null default '1530015',
  helpline text not null default '+91 7538-9971-69',
  email text not null default 'svmrkl@gmail.com',
  office_hours text not null default '8:00 AM to 12:00 NOON',
  academic_session text not null default '2026-2027',
  updated_at timestamptz not null default now()
);

-- 3. Classes & Sections
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  class_name text not null,
  section text not null default 'A',
  room_no text default '',
  created_at timestamptz not null default now(),
  unique (class_name, section)
);

-- 4. Subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  subject_name text not null,
  subject_code text unique not null,
  created_at timestamptz not null default now()
);

-- 5. Students (1:1 or linked to profiles)
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  admission_no text unique not null,
  roll_no text not null,
  student_name text not null,
  class_id uuid references public.classes(id) on delete set null,
  parent_name text default '',
  parent_phone text default '',
  dob date,
  address text default '',
  created_at timestamptz not null default now()
);

-- 6. Teachers (1:1 or linked to profiles)
create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  employee_code text unique not null,
  teacher_name text not null,
  department text default '',
  designation text default 'Teacher',
  phone text default '',
  created_at timestamptz not null default now()
);

-- 7. Teacher Assignments (Scoping which classes & subjects a teacher manages)
create table if not exists public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  is_class_teacher boolean not null default false,
  created_at timestamptz not null default now(),
  unique (teacher_id, class_id, subject_id)
);

-- 8. Class Timetables
create table if not exists public.timetables (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday')),
  period_no int not null check (period_no > 0),
  time_slot text not null,
  subject_id uuid references public.subjects(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 9. Daily School Diary & Classwork
create table if not exists public.daily_diary (
  id uuid primary key default gen_random_uuid(),
  diary_date date not null default current_date,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  activities text default '',
  classwork text not null,
  instructions text default '',
  reminders text default '',
  tomorrow_prep text default '',
  things_to_bring text default '',
  created_at timestamptz not null default now()
);

-- 10. Homework & Deadlines
create table if not exists public.homework (
  id uuid primary key default gen_random_uuid(),
  assigned_date date not null default current_date,
  due_date date not null,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid references public.teachers(id) on delete set null,
  title text not null,
  description text not null,
  instructions text default '',
  created_at timestamptz not null default now()
);

-- 11. Homework Submissions (Student own records + Teacher tracking)
create table if not exists public.homework_submissions (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.homework(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('Pending','Submitted','Checked','Resubmit')) default 'Submitted',
  student_note text default '',
  teacher_remark text default '',
  submitted_at timestamptz not null default now(),
  unique (homework_id, student_id)
);

-- 12. Student Attendance
create table if not exists public.student_attendance (
  id uuid primary key default gen_random_uuid(),
  attendance_date date not null,
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('Present','Absent','Late','Leave')),
  marked_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (attendance_date, student_id)
);

-- 13. Notices & Announcements
create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('General','Class','Holiday','Emergency','Event','Important')) default 'General',
  class_id uuid references public.classes(id) on delete cascade,
  publish_date date not null default current_date,
  description text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 14. Study Materials & Downloadable PDFs
create table if not exists public.study_materials (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  teacher_id uuid references public.teachers(id) on delete set null,
  title text not null,
  description text default '',
  file_url text not null,
  file_name text not null,
  created_at timestamptz not null default now()
);

-- 15. Examinations & Schedules
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  exam_name text not null,
  academic_session text not null default '2026-2027',
  start_date date,
  end_date date,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.exam_schedules (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  exam_date date not null,
  time_slot text not null,
  room_no text default '',
  created_at timestamptz not null default now()
);

-- 16. Examination Results
create table if not exists public.exam_results (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  marks_obtained numeric(6,2) not null,
  max_marks numeric(6,2) not null default 100,
  grade text default '',
  remarks text default '',
  entered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (exam_id, student_id, subject_id)
);

-- 17. Holiday Calendar & Upcoming Events
create table if not exists public.holidays (
  id uuid primary key default gen_random_uuid(),
  holiday_date date not null,
  title text not null,
  description text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.academic_events (
  id uuid primary key default gen_random_uuid(),
  event_date date not null,
  title text not null,
  event_type text not null check (event_type in ('Function','Sports','Competition','Meeting','Exam','Other')) default 'Function',
  description text default '',
  created_at timestamptz not null default now()
);

-- 18. Birthdays, Achievements, Lost & Found, Gallery, Fees, Messages & Feedback
create table if not exists public.birthdays (
  id uuid primary key default gen_random_uuid(),
  person_name text not null,
  role_label text not null default 'Student',
  class_label text default '',
  birth_date date not null,
  created_at timestamptz not null default now()
);

create table if not exists public.student_achievements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null,
  category text default 'Academic',
  achieved_date date default current_date,
  description text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.lost_and_found (
  id uuid primary key default gen_random_uuid(),
  item_name text not null,
  status text not null check (status in ('Lost','Found','Returned')) default 'Found',
  location_note text default '',
  description text default '',
  reported_by uuid references public.profiles(id) on delete set null,
  reported_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text default '',
  category text default 'Campus',
  image_url text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.fee_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_label text not null,
  amount numeric(10,2) not null,
  status text not null check (status in ('Pending','Paid','Partial')) default 'Pending',
  due_date date,
  receipt_no text default '',
  notes text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete cascade,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.parent_feedback (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete set null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null,
  message text not null,
  admin_reply text default '',
  status text not null check (status in ('Open','Reviewed')) default 'Open',
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Seed ONLY Genuine School Information & 4 Existing School Notices (0 Fake Records)
-- ============================================================================
insert into public.school_settings (id) values (1) on conflict (id) do nothing;

insert into public.notices (title, category, publish_date, description)
select 'Book Lists & Price for All Classes', 'General', date '2026-03-18', 'Prescribed books for course work along with MRP and discount details.'
where not exists (select 1 from public.notices where title = 'Book Lists & Price for All Classes');

insert into public.notices (title, category, publish_date, description)
select '44th Annual Athletic Meet', 'Event', date '2025-12-08', 'Students celebrated annual sports with enthusiasm and outdoor play.'
where not exists (select 1 from public.notices where title = '44th Annual Athletic Meet');

insert into public.notices (title, category, publish_date, description)
select 'Health & Lifestyle Session', 'General', date '2025-11-17', 'Awareness program organised with Marwari Yuva Manch at school premises.'
where not exists (select 1 from public.notices where title = 'Health & Lifestyle Session');

insert into public.notices (title, category, publish_date, description)
select 'Parent-Teacher Meeting', 'Important', date '2025-10-11', 'Midterm result declaration and interaction at SVM Rourkela.'
where not exists (select 1 from public.notices where title = 'Parent-Teacher Meeting');

-- ============================================================================
-- Helper Security Functions (SECURITY DEFINER)
-- ============================================================================
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active = true);
$$;

create or replace function public.current_student_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.students where profile_id = auth.uid() limit 1;
$$;

create or replace function public.current_student_class_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select class_id from public.students where profile_id = auth.uid() limit 1;
$$;

create or replace function public.current_teacher_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id from public.teachers where profile_id = auth.uid() limit 1;
$$;

create or replace function public.teacher_has_class(target_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teacher_assignments ta
    join public.teachers t on t.id = ta.teacher_id
    where t.profile_id = auth.uid() and ta.class_id = target_class_id
  );
$$;

create or replace function public.teacher_has_assignment(target_class_id uuid, target_subject_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.teacher_assignments ta
    join public.teachers t on t.id = ta.teacher_id
    where t.profile_id = auth.uid()
      and ta.class_id = target_class_id
      and ta.subject_id = target_subject_id
  );
$$;

-- First-Run Admin Bootstrap RPC: ONLY works when ZERO admins exist yet.
create or replace function public.has_any_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where role = 'admin');
$$;

create or replace function public.bootstrap_first_admin(admin_full_name text, admin_email text)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.profiles;
  is_verified boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  select (email_confirmed_at is not null) into is_verified from auth.users where id = auth.uid();
  if not coalesce(is_verified, false) then
    raise exception 'Please verify your Gmail address via the confirmation link before activating Admin access.';
  end if;
  if exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'An administrator already exists';
  end if;
  insert into public.profiles (id, email, full_name, role, email_verified, admin_request_status, is_active)
  values (auth.uid(), admin_email, admin_full_name, 'admin', true, 'approved', true)
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email,
        role = 'admin',
        email_verified = true,
        admin_request_status = 'approved',
        is_active = true
  returning * into result;
  return result;
end;
$$;

-- Verified Gmail user redeems an active School Admin Invite Code
create or replace function public.redeem_admin_invite(code_input text)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.admin_invites;
  result public.profiles;
  is_verified boolean;
begin
  if auth.uid() is null then
    raise exception 'Please sign in first.';
  end if;
  select (email_confirmed_at is not null) into is_verified from auth.users where id = auth.uid();
  if not coalesce(is_verified, false) then
    raise exception 'Verify your Gmail address before redeeming an Admin Invite Code.';
  end if;
  select * into inv
  from public.admin_invites
  where upper(trim(invite_code)) = upper(trim(code_input))
    and is_active = true
    and uses_count < max_uses
  limit 1;
  if inv.id is null then
    raise exception 'Invalid, expired, or exhausted Admin Invite Code.';
  end if;

  update public.admin_invites set uses_count = uses_count + 1 where id = inv.id;

  update public.profiles
  set role = 'admin',
      email_verified = true,
      admin_request_status = 'approved',
      is_active = true
  where id = auth.uid()
  returning * into result;

  return result;
end;
$$;

-- Existing Admin approves or rejects a pending Admin access request
create or replace function public.approve_admin_request(target_profile_id uuid, approve boolean)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Only an existing School Administrator can approve Admin accounts.';
  end if;
  update public.profiles
  set role = case when approve then 'admin' else role end,
      admin_request_status = case when approve then 'approved' else 'rejected' end,
      is_active = case when approve then true else is_active end
  where id = target_profile_id
  returning * into result;
  return result;
end;
$$;

-- Trigger to auto-create basic profile row on auth signup & sync Gmail verification
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  req_status text;
begin
  req_status := case
    when (new.raw_user_meta_data->>'admin_request_status') = 'pending' then 'pending'
    else 'none'
  end;
  insert into public.profiles (id, email, full_name, role, email_verified, admin_request_status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'User'), '@', 1)),
    'student',
    (new.email_confirmed_at is not null),
    req_status
  )
  on conflict (id) do update
    set email_verified = (new.email_confirmed_at is not null);
  return new;
end;
$$;

create or replace function public.handle_auth_user_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is not null and old.email_confirmed_at is null then
    update public.profiles
    set email_verified = true
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

drop trigger if exists on_auth_user_verified on auth.users;
create trigger on_auth_user_verified
  after update of email_confirmed_at on auth.users
  for each row execute function public.handle_auth_user_verified();

-- ============================================================================
-- Enable Row Level Security (RLS) on Every Table
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.admin_invites enable row level security;
alter table public.school_settings enable row level security;
alter table public.classes enable row level security;
alter table public.subjects enable row level security;
alter table public.students enable row level security;
alter table public.teachers enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.timetables enable row level security;
alter table public.daily_diary enable row level security;
alter table public.homework enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.student_attendance enable row level security;
alter table public.notices enable row level security;
alter table public.study_materials enable row level security;
alter table public.exams enable row level security;
alter table public.exam_schedules enable row level security;
alter table public.exam_results enable row level security;
alter table public.holidays enable row level security;
alter table public.academic_events enable row level security;
alter table public.birthdays enable row level security;
alter table public.student_achievements enable row level security;
alter table public.lost_and_found enable row level security;
alter table public.gallery_items enable row level security;
alter table public.fee_records enable row level security;
alter table public.messages enable row level security;
alter table public.parent_feedback enable row level security;

-- Profiles Policies
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin() or (public.current_user_role() = 'teacher'));
create policy "profiles_update_own_safe_or_admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (public.is_admin() or (id = auth.uid() and role = public.current_user_role()));
create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

create policy "admin_invites_admin_all" on public.admin_invites
  for all using (public.is_admin()) with check (public.is_admin());

-- School Settings, Classes, Subjects, Holidays, Events, Birthdays, Gallery (Readable by authenticated users, managed by Admin)
create policy "school_settings_read" on public.school_settings for select using (true);
create policy "school_settings_admin" on public.school_settings for all using (public.is_admin()) with check (public.is_admin());

create policy "classes_read_auth" on public.classes for select using (auth.uid() is not null);
create policy "classes_admin" on public.classes for all using (public.is_admin()) with check (public.is_admin());

create policy "subjects_read_auth" on public.subjects for select using (auth.uid() is not null);
create policy "subjects_admin" on public.subjects for all using (public.is_admin()) with check (public.is_admin());

create policy "holidays_read_auth" on public.holidays for select using (auth.uid() is not null);
create policy "holidays_admin" on public.holidays for all using (public.is_admin()) with check (public.is_admin());

create policy "events_read_auth" on public.academic_events for select using (auth.uid() is not null);
create policy "events_admin" on public.academic_events for all using (public.is_admin()) with check (public.is_admin());

create policy "birthdays_read_auth" on public.birthdays for select using (auth.uid() is not null);
create policy "birthdays_admin" on public.birthdays for all using (public.is_admin()) with check (public.is_admin());

create policy "gallery_read_all" on public.gallery_items for select using (true);
create policy "gallery_admin" on public.gallery_items for all using (public.is_admin()) with check (public.is_admin());

-- Students (Strict: own record for student, assigned classes for teacher, all for admin)
create policy "students_select_scoped" on public.students
  for select using (
    profile_id = auth.uid()
    or public.is_admin()
    or public.teacher_has_class(class_id)
  );
create policy "students_admin_write" on public.students
  for all using (public.is_admin()) with check (public.is_admin());

-- Teachers & Assignments
create policy "teachers_select_auth" on public.teachers for select using (auth.uid() is not null);
create policy "teachers_admin_write" on public.teachers for all using (public.is_admin()) with check (public.is_admin());

create policy "assignments_select_auth" on public.teacher_assignments for select using (auth.uid() is not null);
create policy "assignments_admin_write" on public.teacher_assignments for all using (public.is_admin()) with check (public.is_admin());

-- Timetables
create policy "timetables_select_scoped" on public.timetables
  for select using (
    public.is_admin()
    or class_id = public.current_student_class_id()
    or public.teacher_has_class(class_id)
  );
create policy "timetables_admin_write" on public.timetables
  for all using (public.is_admin()) with check (public.is_admin());

-- Daily Diary (Student reads own class; Teacher manages assigned class+subject; Admin all)
create policy "diary_select_scoped" on public.daily_diary
  for select using (
    public.is_admin()
    or class_id = public.current_student_class_id()
    or public.teacher_has_class(class_id)
  );
create policy "diary_teacher_insert" on public.daily_diary
  for insert with check (
    public.is_admin()
    or (subject_id is not null and public.teacher_has_assignment(class_id, subject_id))
  );
create policy "diary_teacher_update_delete" on public.daily_diary
  for update using (
    public.is_admin() or public.teacher_has_assignment(class_id, subject_id)
  ) with check (
    public.is_admin() or public.teacher_has_assignment(class_id, subject_id)
  );
create policy "diary_teacher_delete" on public.daily_diary
  for delete using (
    public.is_admin() or public.teacher_has_assignment(class_id, subject_id)
  );

-- Homework
create policy "homework_select_scoped" on public.homework
  for select using (
    public.is_admin()
    or class_id = public.current_student_class_id()
    or public.teacher_has_class(class_id)
  );
create policy "homework_teacher_write" on public.homework
  for all using (
    public.is_admin() or public.teacher_has_assignment(class_id, subject_id)
  ) with check (
    public.is_admin() or public.teacher_has_assignment(class_id, subject_id)
  );

-- Homework Submissions (Student own; Teacher for assigned homework; Admin all)
create policy "submissions_select_scoped" on public.homework_submissions
  for select using (
    public.is_admin()
    or student_id = public.current_student_id()
    or exists (
      select 1 from public.homework h
      where h.id = homework_id and public.teacher_has_assignment(h.class_id, h.subject_id)
    )
  );
create policy "submissions_student_upsert" on public.homework_submissions
  for insert with check (student_id = public.current_student_id() or public.is_admin());
create policy "submissions_update_scoped" on public.homework_submissions
  for update using (
    public.is_admin()
    or student_id = public.current_student_id()
    or exists (
      select 1 from public.homework h
      where h.id = homework_id and public.teacher_has_assignment(h.class_id, h.subject_id)
    )
  );

-- Student Attendance (Student own; Teacher for assigned class; Admin all)
create policy "attendance_select_scoped" on public.student_attendance
  for select using (
    public.is_admin()
    or student_id = public.current_student_id()
    or public.teacher_has_class(class_id)
  );
create policy "attendance_teacher_write" on public.student_attendance
  for all using (
    public.is_admin() or public.teacher_has_class(class_id)
  ) with check (
    public.is_admin() or public.teacher_has_class(class_id)
  );

-- Notices (General/Event/Holiday/Important readable by all auth users; Class notices scoped; Teachers can publish for assigned class)
create policy "notices_select_scoped" on public.notices
  for select using (
    class_id is null
    or public.is_admin()
    or class_id = public.current_student_class_id()
    or public.teacher_has_class(class_id)
  );
create policy "notices_teacher_class_insert" on public.notices
  for insert with check (
    public.is_admin()
    or (class_id is not null and public.teacher_has_class(class_id))
  );
create policy "notices_admin_modify" on public.notices
  for update using (public.is_admin()) with check (public.is_admin());
create policy "notices_admin_delete" on public.notices
  for delete using (public.is_admin());

-- Study Materials
create policy "materials_select_scoped" on public.study_materials
  for select using (
    public.is_admin()
    or class_id = public.current_student_class_id()
    or public.teacher_has_class(class_id)
  );
create policy "materials_teacher_write" on public.study_materials
  for all using (
    public.is_admin() or (subject_id is not null and public.teacher_has_assignment(class_id, subject_id))
  ) with check (
    public.is_admin() or (subject_id is not null and public.teacher_has_assignment(class_id, subject_id))
  );

-- Exams, Schedules & Results
create policy "exams_read_auth" on public.exams for select using (auth.uid() is not null);
create policy "exams_admin" on public.exams for all using (public.is_admin()) with check (public.is_admin());

create policy "exam_sched_read_scoped" on public.exam_schedules
  for select using (
    public.is_admin()
    or class_id = public.current_student_class_id()
    or public.teacher_has_class(class_id)
  );
create policy "exam_sched_admin" on public.exam_schedules for all using (public.is_admin()) with check (public.is_admin());

create policy "results_select_scoped" on public.exam_results
  for select using (
    public.is_admin()
    or student_id = public.current_student_id()
    or public.teacher_has_assignment(class_id, subject_id)
  );
create policy "results_teacher_write" on public.exam_results
  for all using (
    public.is_admin() or public.teacher_has_assignment(class_id, subject_id)
  ) with check (
    public.is_admin() or public.teacher_has_assignment(class_id, subject_id)
  );

-- Student Achievements
create policy "achievements_select_scoped" on public.student_achievements
  for select using (
    public.is_admin()
    or student_id = public.current_student_id()
    or exists (
      select 1 from public.students s where s.id = student_id and public.teacher_has_class(s.class_id)
    )
  );
create policy "achievements_admin_write" on public.student_achievements
  for all using (public.is_admin()) with check (public.is_admin());

-- Lost & Found (Authenticated users can read & report; Admin manages)
create policy "lost_found_read_auth" on public.lost_and_found for select using (auth.uid() is not null);
create policy "lost_found_insert_auth" on public.lost_and_found for insert with check (reported_by = auth.uid() or public.is_admin());
create policy "lost_found_admin_update" on public.lost_and_found for update using (public.is_admin()) with check (public.is_admin());
create policy "lost_found_admin_delete" on public.lost_and_found for delete using (public.is_admin());

-- Fee Records (Strict: Student sees ONLY own fees; Admin manages all)
create policy "fees_select_own_or_admin" on public.fee_records
  for select using (public.is_admin() or student_id = public.current_student_id());
create policy "fees_admin_write" on public.fee_records
  for all using (public.is_admin()) with check (public.is_admin());

-- Communication Messages (Sender/Recipient or Assigned Class)
create policy "messages_select_scoped" on public.messages
  for select using (
    public.is_admin()
    or sender_id = auth.uid()
    or recipient_id = auth.uid()
    or (class_id is not null and (class_id = public.current_student_class_id() or public.teacher_has_class(class_id)))
  );
create policy "messages_insert_auth" on public.messages
  for insert with check (sender_id = auth.uid() or public.is_admin());

-- Parent Feedback
create policy "feedback_select_scoped" on public.parent_feedback
  for select using (
    public.is_admin()
    or profile_id = auth.uid()
    or public.current_user_role() = 'teacher'
  );
create policy "feedback_insert_own" on public.parent_feedback
  for insert with check (profile_id = auth.uid() or public.is_admin());
create policy "feedback_reply_staff" on public.parent_feedback
  for update using (public.is_admin() or public.current_user_role() = 'teacher');

-- ============================================================================
-- Storage Bucket for Study Materials & Gallery Uploads
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('svm-materials', 'svm-materials', true)
on conflict (id) do nothing;

create policy "svm_materials_read" on storage.objects
  for select using (bucket_id = 'svm-materials');
create policy "svm_materials_staff_upload" on storage.objects
  for insert with check (
    bucket_id = 'svm-materials'
    and (public.is_admin() or public.current_user_role() = 'teacher')
  );
create policy "svm_materials_staff_delete" on storage.objects
  for delete using (
    bucket_id = 'svm-materials'
    and (public.is_admin() or public.current_user_role() = 'teacher')
  );
