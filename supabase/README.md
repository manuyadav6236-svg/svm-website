# SVM Smart Digital School Diary — Supabase Backend Setup

This Digital School Diary (`diary.html`) connects directly to **Supabase** (PostgreSQL + Row Level Security + Auth + Storage) so the static GitHub Pages frontend has a real, secure multi-user backend with zero fake student records.

## Setup Steps

1. **Create a free Supabase project** at https://supabase.com/dashboard.
2. **Run the Database Schema:**
   - Open your Supabase Project → **SQL Editor → New Query**.
   - Paste the entire contents of `supabase/schema.sql` and click **Run**.
   - This creates all 26 tables, Row Level Security (RLS) policies (isolating Student, Teacher, and Admin data), Storage bucket `svm-materials`, the `bootstrap_first_admin` function, and seeds only the genuine Saraswati Vidya Mandir school info & 4 existing notices.
3. **Enable Real Gmail Verification & Redirect URL:**
   - In Supabase **Authentication → Providers → Email**, keep **Confirm email** enabled so real verification links are sent to users' Gmail addresses.
   - In **Authentication → URL Configuration → Redirect URLs**, add your live portal URL:  
     `https://manuyadav6236-svg.github.io/svm-website/diary.html`
4. **Connect & Create Verified Admins:**
   - Open `diary.html`, tap **Cloud Sync (Optional)**, and enter your **Project URL** + **Publishable / Anon Key** (or save them inside `js/supabase-config.js`).
   - Register the **1st School Admin** with a Gmail address — clicking the verification link in Gmail activates and lists the Admin automatically.
   - Existing Admins can generate **Admin Invite Codes** or approve verified Admin requests in **Admin → Users, Students & Teachers**.
