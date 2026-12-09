# SVM Smart Digital School Diary — Supabase Backend Setup

This Digital School Diary (`diary.html`) connects directly to **Supabase** (PostgreSQL + Row Level Security + Auth + Storage) so the static GitHub Pages frontend has a real, secure multi-user backend with zero fake student records.

## Setup Steps

1. **Create a free Supabase project** at https://supabase.com/dashboard.
2. **Run the Database Schema:**
   - Open your Supabase Project → **SQL Editor → New Query**.
   - Paste the entire contents of `supabase/schema.sql` and click **Run**.
   - This creates all 26 tables, Row Level Security (RLS) policies (isolating Student, Teacher, and Admin data), Storage bucket `svm-materials`, the `bootstrap_first_admin` function, and seeds only the genuine Saraswati Vidya Mandir school info & 4 existing notices.
3. **Authentication Email Settings (Recommended for Fast Testing):**
   - In Supabase **Authentication → Providers → Email**, disable "Confirm email" if you want immediate account creation without waiting for confirmation emails, or confirm via email when signing up.
4. **Connect the Website:**
   - Open `diary.html` in your browser and paste your **Project URL** (`https://xxxx.supabase.co`) and **Publishable / Anon Key** into the **Connect Supabase Backend** form (or save them directly in `js/supabase-config.js`).
   - Sign up on the **First-Run Admin Setup** screen to create the initial School Admin account (this bootstrap option locks permanently once an Admin exists).
   - Log in as Admin to create real Classes, Subjects, Teachers, Teacher Assignments, Students, Timetables, Notices, Holidays, Events, and Study Materials.
