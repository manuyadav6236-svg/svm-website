/**
 * SVM Smart Digital School Diary — SVM Digital Campus Application
 * Connected directly to Supabase PostgreSQL + Auth + RLS + Storage.
 * Zero fake records or non-functional buttons. Strictly role-scoped UI + RLS.
 */
(function (global) {
  'use strict';

  var rootEl = null;
  var statusStripEl = null;

  var state = {
    viewMode: 'auto', // 'auto' | 'setup'
    authTab: 'signin', // 'signin' | 'bootstrap' | 'signup'
    activeTab: '',
    loading: true,
    busy: false,
    banner: null, // { type: 'info'|'warn'|'error'|'success', text: '' }
    config: null,
    session: null,
    user: null,
    profile: null,
    hasAdmin: true,
    pendingVerifyEmail: '',
    filters: {
      search: '',
      classId: '',
      subjectId: '',
      date: '',
      month: new Date().toISOString().slice(0, 7),
      examId: '',
      noticeCat: 'ALL',
      dayOfWeek: ''
    },
    data: {
      schoolSettings: null,
      classes: [],
      subjects: [],
      teachers: [],
      teacherAssignments: [],
      students: [],
      profiles: [],
      adminInvites: [],
      studentRow: null,
      teacherRow: null,
      timetables: [],
      dailyDiary: [],
      homework: [],
      homeworkSubmissions: [],
      attendance: [],
      notices: [],
      studyMaterials: [],
      exams: [],
      examSchedules: [],
      examResults: [],
      holidays: [],
      academicEvents: [],
      birthdays: [],
      achievements: [],
      lostAndFound: [],
      galleryItems: [],
      fees: [],
      messages: [],
      parentFeedback: []
    }
  };

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function todayDayName() {
    var names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return names[new Date().getDay()] || 'Monday';
  }

  function fmtDate(val) {
    if (!val) return '—';
    var d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function computeGrade(obt, max) {
    var m = Number(max || 100);
    if (m <= 0) return '—';
    var pct = (Number(obt || 0) / m) * 100;
    if (pct >= 91) return 'A1';
    if (pct >= 81) return 'A2';
    if (pct >= 71) return 'B1';
    if (pct >= 61) return 'B2';
    if (pct >= 51) return 'C1';
    if (pct >= 41) return 'C2';
    if (pct >= 33) return 'D';
    return 'E';
  }

  function mapById(list) {
    var map = {};
    (list || []).forEach(function (item) {
      if (item && item.id != null) map[item.id] = item;
    });
    return map;
  }

  function classLabel(cls) {
    if (!cls) return 'All Classes';
    return cls.class_name + (cls.section ? ' - ' + cls.section : '');
  }

  function notify(text, type) {
    state.banner = text ? { type: type || 'info', text: text } : null;
    if (text && typeof global.svmShowToast === 'function') {
      global.svmShowToast(text);
    }
  }

  function isCloudMode() {
    return Boolean(state.config && state.config.configured);
  }

  function getBackend() {
    return isCloudMode() ? global.SVMSupabase : global.SVMLocalBackend;
  }

  function safeSelect(table, opts) {
    return getBackend().select(table, opts).catch(function () {
      return [];
    });
  }

  async function refreshAllData() {
    if (!state.profile) return;
    var role = state.profile.role;

    var base = await Promise.all([
      safeSelect('school_settings', { filters: { id: 'eq.1' }, limit: 1 }),
      safeSelect('classes', { order: 'class_name.asc,section.asc' }),
      safeSelect('subjects', { order: 'subject_name.asc' }),
      safeSelect('teachers', { order: 'teacher_name.asc' }),
      safeSelect('teacher_assignments', { order: 'created_at.asc' }),
      safeSelect('notices', { order: 'publish_date.desc,created_at.desc' }),
      safeSelect('holidays', { order: 'holiday_date.asc' }),
      safeSelect('academic_events', { order: 'event_date.asc' }),
      safeSelect('birthdays', { order: 'birth_date.asc' }),
      safeSelect('gallery_items', { order: 'created_at.desc' }),
      safeSelect('lost_and_found', { order: 'reported_date.desc,created_at.desc' }),
      safeSelect('exams', { order: 'start_date.desc,created_at.desc' }),
      safeSelect('timetables', { order: 'period_no.asc' }),
      safeSelect('daily_diary', { order: 'diary_date.desc,created_at.desc', limit: 150 }),
      safeSelect('homework', { order: 'due_date.asc,created_at.desc', limit: 150 }),
      safeSelect('homework_submissions', { order: 'submitted_at.desc', limit: 250 }),
      safeSelect('student_attendance', { order: 'attendance_date.desc', limit: 400 }),
      safeSelect('study_materials', { order: 'created_at.desc', limit: 150 }),
      safeSelect('exam_schedules', { order: 'exam_date.asc' }),
      safeSelect('exam_results', { order: 'created_at.desc', limit: 400 }),
      safeSelect('messages', { order: 'created_at.desc', limit: 150 }),
      safeSelect('parent_feedback', { order: 'created_at.desc', limit: 150 }),
      safeSelect('students', { order: 'roll_no.asc,student_name.asc' }),
      safeSelect('student_achievements', { order: 'achieved_date.desc' }),
      safeSelect('fee_records', { order: 'due_date.desc,created_at.desc' }),
      role === 'admin' || role === 'teacher'
        ? safeSelect('profiles', { order: 'full_name.asc' })
        : Promise.resolve([]),
      role === 'admin'
        ? safeSelect('admin_invites', { order: 'created_at.desc' })
        : Promise.resolve([])
    ]);

    var d = state.data;
    d.schoolSettings = (base[0] && base[0][0]) || null;
    d.classes = base[1] || [];
    d.subjects = base[2] || [];
    d.teachers = base[3] || [];
    d.teacherAssignments = base[4] || [];
    d.notices = base[5] || [];
    d.holidays = base[6] || [];
    d.academicEvents = base[7] || [];
    d.birthdays = base[8] || [];
    d.galleryItems = base[9] || [];
    d.lostAndFound = base[10] || [];
    d.exams = base[11] || [];
    d.timetables = base[12] || [];
    d.dailyDiary = base[13] || [];
    d.homework = base[14] || [];
    d.homeworkSubmissions = base[15] || [];
    d.attendance = base[16] || [];
    d.studyMaterials = base[17] || [];
    d.examSchedules = base[18] || [];
    d.examResults = base[19] || [];
    d.messages = base[20] || [];
    d.parentFeedback = base[21] || [];
    d.students = base[22] || [];
    d.achievements = base[23] || [];
    d.fees = base[24] || [];
    d.profiles = base[25] || [];
    d.adminInvites = base[26] || [];

    d.studentRow = d.students.find(function (s) { return s.profile_id === state.profile.id; }) || null;
    d.teacherRow = d.teachers.find(function (t) { return t.profile_id === state.profile.id; }) || null;

    if (!state.filters.examId && d.exams.length) {
      state.filters.examId = d.exams[0].id;
    }

    if (role === 'teacher' && d.teacherRow) {
      var myAsg = d.teacherAssignments.filter(function (a) { return a.teacher_id === d.teacherRow.id; });
      if (!state.filters.classId && myAsg.length) {
        state.filters.classId = myAsg[0].class_id;
      }
      if (!state.filters.subjectId && myAsg.length) {
        var matching = myAsg.find(function (a) { return a.class_id === state.filters.classId; }) || myAsg[0];
        state.filters.subjectId = matching.subject_id;
      }
    }
  }

  async function bootstrapApp() {
    state.loading = true;
    state.config = global.SVM_SUPABASE_CONFIG.load();
    render();

    var api = getBackend();
    var hashResult = null;
    if (isCloudMode() && typeof global.SVMSupabase.consumeAuthHashFromUrl === 'function') {
      hashResult = global.SVMSupabase.consumeAuthHashFromUrl();
    }

    try {
      state.hasAdmin = Boolean(await api.rpc('has_any_admin', {}));
    } catch (_) {
      state.hasAdmin = true;
    }

    var user = await api.getUser();
    if (user && user.id) {
      state.user = user;
      if (!state.hasAdmin && isCloudMode()) {
        try {
          state.profile = await api.rpc('bootstrap_first_admin', {
            admin_full_name: (user.user_metadata && user.user_metadata.full_name) || (user.email || 'Admin').split('@')[0],
            admin_email: user.email || ''
          });
          state.hasAdmin = true;
          notify('Gmail verified! Your Primary School Admin account is now active & listed.', 'success');
        } catch (_) {
          // Will fall through to normal profile check
        }
      }

      if (!state.profile) {
        var savedInvite = '';
        try { savedInvite = (global.localStorage && global.localStorage.getItem('svm_pending_invite_code')) || ''; } catch (_) {}
        if (savedInvite) {
          try {
            state.profile = await api.rpc('redeem_admin_invite', { code_input: savedInvite });
            try { if (global.localStorage) global.localStorage.removeItem('svm_pending_invite_code'); } catch (_) {}
            notify('Gmail verified & Admin Invite Code activated! Your Admin account is now listed.', 'success');
          } catch (_) {
            // Fall through to profile fetch
          }
        }
      }

      if (!state.profile) {
        var profRows = await safeSelect('profiles', { filters: { id: 'eq.' + user.id }, limit: 1 });
        state.profile = profRows && profRows[0] ? profRows[0] : null;
      }

      if (state.profile) {
        if (hashResult && state.banner == null) {
          notify('Gmail verified and signed in to SVM Digital Campus!', 'success');
        }
        if (!state.profile.is_active) {
          notify('Your account is currently deactivated. Please contact SVM School Administration.', 'error');
          await api.signOut();
          state.user = null;
          state.profile = null;
        } else {
          await refreshAllData();
          ensureDefaultTab();
        }
      }
    } else {
      state.user = null;
      state.profile = null;
    }

    if (!state.profile && !state.hasAdmin) {
      state.authTab = 'bootstrap';
    } else if (!state.profile && state.hasAdmin && state.authTab === 'bootstrap') {
      state.authTab = 'signin';
    }
    state.loading = false;
    render();
  }

  function getTabsForRole(role) {
    if (role === 'student') {
      return [
        { id: 'summary', group: 'Student Diary', label: 'Daily Summary' },
        { id: 'diary', group: 'Student Diary', label: 'Classwork & Homework' },
        { id: 'timetable', group: 'Academics', label: 'Timetable & Exams' },
        { id: 'attendance', group: 'Academics', label: 'Attendance Record' },
        { id: 'results', group: 'Academics', label: 'Results & Report Card' },
        { id: 'materials', group: 'Resources', label: 'Study Materials (PDF)' },
        { id: 'calendar', group: 'Campus', label: 'Notices & Calendar' },
        { id: 'campus', group: 'Campus', label: 'Gallery, Achievements & L&F' },
        { id: 'profile', group: 'Account', label: 'Profile, Fees & Messages' }
      ];
    }
    if (role === 'teacher') {
      return [
        { id: 't-overview', group: 'Teacher Portal', label: 'Profile & Assignments' },
        { id: 't-attendance', group: 'Daily Teaching', label: 'Student Attendance' },
        { id: 't-diary', group: 'Daily Teaching', label: 'Daily Classwork & Prep' },
        { id: 't-homework', group: 'Daily Teaching', label: 'Homework & Submissions' },
        { id: 't-materials', group: 'Resources', label: 'Upload Study Materials' },
        { id: 't-marks', group: 'Examinations', label: 'Exam Marks & Reports' },
        { id: 't-students', group: 'Class Oversight', label: 'Student List & Perf.' },
        { id: 't-notices', group: 'Communication', label: 'Notices, Calendar & Chat' }
      ];
    }
    if (role === 'admin') {
      return [
        { id: 'a-overview', group: 'Overview', label: 'Analytics & Reports' },
        { id: 'a-users', group: 'Directory', label: 'Users, Students & Teachers' },
        { id: 'a-academics', group: 'Academics', label: 'Classes, Subjects & Timetable' },
        { id: 'a-diary', group: 'Daily Operations', label: 'Diary, Homework & Attendance' },
        { id: 'a-exams', group: 'Examinations', label: 'Exams, Schedules & Results' },
        { id: 'a-comms', group: 'Announcements', label: 'Notices, Holidays & Events' },
        { id: 'a-resources', group: 'Campus Media', label: 'Gallery, Materials & L&F' },
        { id: 'a-finance', group: 'Office & Config', label: 'Fees, Feedback & Settings' }
      ];
    }
    return [];
  }

  function ensureDefaultTab() {
    if (!state.profile) return;
    var tabs = getTabsForRole(state.profile.role);
    if (!tabs.some(function (t) { return t.id === state.activeTab; })) {
      state.activeTab = tabs[0] ? tabs[0].id : '';
    }
  }

  // ---- Status Strip & Top Actions ----
  function renderStatusStrip() {
    if (!statusStripEl) return;
    var pills = [];
    if (isCloudMode()) {
      pills.push('<span class="diary-pill connected"><span class="dot"></span>Supabase Cloud Connected</span>');
    } else {
      pills.push('<span class="diary-pill connected"><span class="dot"></span>Built-in Device Mode (Zero URL)</span>');
    }

    if (state.profile) {
      var role = state.profile.role;
      pills.push('<span class="diary-pill role-' + esc(role) + '">' + esc(role.toUpperCase()) + ': ' + esc(state.profile.full_name) + '</span>');
      pills.push('<button class="diary-btn-sm secondary" type="button" data-action="refresh-all">Refresh</button>');
      if (role === 'admin') {
        pills.push('<button class="diary-btn-sm secondary" type="button" data-action="open-setup">Cloud Sync (Optional)</button>');
      }
      pills.push('<button class="diary-btn-sm danger" type="button" data-action="sign-out">Sign Out</button>');
    } else {
      pills.push('<button class="diary-btn-sm secondary" type="button" data-action="open-setup">Cloud Sync (Optional)</button>');
    }

    statusStripEl.innerHTML = pills.join('');
  }

  function renderBannerHtml() {
    if (!state.banner) return '';
    return (
      '<div class="diary-alert ' + esc(state.banner.type) + '" role="status">' +
      esc(state.banner.text) +
      '</div>'
    );
  }

  // ---- Screen 1: Setup / Connect Supabase ----
  function renderSetupScreen() {
    var cfg = state.config || { url: '', anonKey: '', configured: false };
    return (
      renderBannerHtml() +
      '<div class="diary-auth-wrap">' +
        '<div class="diary-card">' +
          '<div class="diary-card-head">' +
            '<h2>Optional Cloud Sync (Supabase Backend)</h2>' +
            '<button class="diary-btn-sm secondary" type="button" data-action="back-from-setup">← Back to Portal</button>' +
          '</div>' +
          '<p class="diary-subtext" style="margin-bottom:16px">SVM Digital Campus stores all student diaries, attendance, homework, exam marks, notices, and PDF materials in your school’s own PostgreSQL + Supabase project with strict Row-Level Security.</p>' +
          '<form class="diary-form" id="setupForm">' +
            '<div class="field">' +
              '<label for="cfgUrl">Supabase Project URL</label>' +
              '<input id="cfgUrl" name="url" type="url" required placeholder="https://your-project-ref.supabase.co" value="' + esc(cfg.url) + '">' +
            '</div>' +
            '<div class="field">' +
              '<label for="cfgKey">Supabase Anon / Publishable Key</label>' +
              '<input id="cfgKey" name="anonKey" type="text" required placeholder="eyJhbGciOi..." value="' + esc(cfg.anonKey) + '">' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:10px">' +
              '<button class="btn primary" type="submit"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'Testing Connection…' : 'Save & Test Connection') + '</button>' +
              (cfg.configured ? '<button class="btn secondary" type="button" data-action="clear-config">Disconnect Saved Keys</button>' : '') +
            '</div>' +
          '</form>' +
        '</div>' +
        '<div class="diary-card">' +
          '<div class="diary-card-head"><h3>4-Step Setup Guide</h3></div>' +
          '<ol style="padding-left:18px;display:grid;gap:10px;font-size:0.92rem;color:var(--muted)">' +
            '<li>Create a free project at <a href="https://supabase.com" target="_blank" rel="noopener" style="color:var(--teal);font-weight:700">supabase.com</a>.</li>' +
            '<li>Open <strong>SQL Editor</strong> in Supabase and run the complete schema file <a href="supabase/schema.sql" target="_blank" rel="noopener" style="color:var(--teal);font-weight:700">supabase/schema.sql</a>.</li>' +
            '<li>In <strong>Project Settings → API</strong>, copy your Project URL and Anon Key and paste them on the left.</li>' +
            '<li>After connecting, create your first <strong>School Admin</strong> account right on the next screen — no fake demo data is injected.</li>' +
          '</ol>' +
          '<div class="diary-alert info" style="margin-top:16px;margin-bottom:0">' +
            'Tip for permanent deployment: once ready, you can also put your public URL &amp; Anon Key in <code>js/supabase-config.js</code> so students and teachers on any phone connect automatically without typing keys.' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ---- Screen 2: Auth & First-Run Admin Bootstrap ----
  function renderAuthScreen() {
    var tab = state.authTab;
    var verifyBanner = state.pendingVerifyEmail
      ? (
        '<div class="diary-alert info" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">' +
          '<span>Verification link sent to <strong>' + esc(state.pendingVerifyEmail) + '</strong>. Open your Gmail inbox, tap the verification link, and you will be redirected back automatically.</span>' +
          (isCloudMode() ? '<button class="diary-btn-sm secondary" type="button" data-action="resend-verification">Resend Gmail Link</button>' : '') +
        '</div>'
      )
      : '';

    var modeHint = !isCloudMode()
      ? '<div class="diary-alert warn" style="margin-bottom:14px">Running in <strong>Built-in Device Mode</strong> (saves locally on this device without sending emails). Want real Gmail verification links sent to users? <button class="diary-btn-sm secondary" type="button" data-action="open-setup" style="margin-left:6px">Connect Supabase (2 min)</button></div>'
      : '';

    return (
      renderBannerHtml() +
      verifyBanner +
      '<div class="diary-auth-wrap">' +
        '<div class="diary-card">' +
          '<div class="diary-seg" role="tablist">' +
            (!state.hasAdmin ? '<button type="button" class="' + (tab === 'bootstrap' ? 'active' : '') + '" data-auth-tab="bootstrap">1st-Run Admin Setup</button>' : '') +
            '<button type="button" class="' + (tab === 'signin' ? 'active' : '') + '" data-auth-tab="signin">Portal Sign In</button>' +
            '<button type="button" class="' + (tab === 'signup' ? 'active' : '') + '" data-auth-tab="signup">Create Account (Gmail)</button>' +
          '</div>' +
          (tab === 'bootstrap' && !state.hasAdmin
            ? (
              '<div class="diary-alert info">No School Administrator exists yet. Create the primary Admin account with your Gmail — once verified, your account is automatically activated and listed as Portal Admin.</div>' +
              modeHint +
              '<form class="diary-form" id="bootstrapAdminForm">' +
                '<div class="field"><label for="bootName">Administrator Full Name</label><input id="bootName" name="full_name" required placeholder="e.g. Lalla Yadav / Principal"></div>' +
                '<div class="field"><label for="bootEmail">Gmail / Official Email</label><input id="bootEmail" name="email" type="email" required placeholder="yourname@gmail.com"></div>' +
                '<div class="field"><label for="bootPass">Password (min 6 characters)</label><input id="bootPass" name="password" type="password" minlength="6" required></div>' +
                '<button class="btn primary" type="submit"' + (state.busy ? ' disabled' : '') + '>Create &amp; Verify Primary Admin</button>' +
              '</form>'
            )
            : tab === 'signup'
            ? (
              '<p class="diary-subtext" style="margin-bottom:12px">Register with your Gmail address. After verifying your Gmail, enter a <strong>School Admin Invite Code</strong> for instant Admin activation, or request approval from an existing Admin.</p>' +
              modeHint +
              '<form class="diary-form" id="signUpForm">' +
                '<div class="field"><label for="upName">Full Name</label><input id="upName" name="full_name" required placeholder="Full Name"></div>' +
                '<div class="field"><label for="upEmail">Gmail / Email Address</label><input id="upEmail" name="email" type="email" required placeholder="yourname@gmail.com"></div>' +
                '<div class="field"><label for="upPass">Password (min 6 characters)</label><input id="upPass" name="password" type="password" minlength="6" required></div>' +
                '<div class="diary-form-row">' +
                  '<div class="field"><label for="upPurpose">Account Purpose</label><select id="upPurpose" name="purpose"><option value="admin_request">Request School Admin Account</option><option value="student">Student / Parent Account</option></select></div>' +
                  '<div class="field"><label for="upInvite">Admin Invite Code (Optional)</label><input id="upInvite" name="invite_code" placeholder="e.g. SVM-ADM-XXXX"></div>' +
                '</div>' +
                '<button class="btn primary" type="submit"' + (state.busy ? ' disabled' : '') + '>Create &amp; Verify Account</button>' +
              '</form>'
            )
            : (
              '<p class="diary-subtext" style="margin-bottom:14px">Sign in with your SVM Digital Campus credentials. Your verified Student, Teacher, or Admin workspace loads automatically.</p>' +
              '<form class="diary-form" id="signInForm">' +
                '<div class="field"><label for="inEmail">Gmail / Email Address</label><input id="inEmail" name="email" type="email" required placeholder="yourname@gmail.com"></div>' +
                '<div class="field"><label for="inPass">Password</label><input id="inPass" name="password" type="password" required></div>' +
                '<button class="btn primary" type="submit"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'Signing In…' : 'Sign In to Digital Diary') + '</button>' +
              '</form>'
            )) +
        '</div>' +
        '<div class="diary-card">' +
          '<div class="diary-card-head"><h3>How Verified Admin Listing Works</h3></div>' +
          '<div class="diary-item-list">' +
            '<div class="diary-item"><strong>1. Primary Admin Bootstrap</strong><span class="diary-subtext">The first Gmail-verified user automatically becomes School Admin and is listed in the Portal Admins directory.</span></div>' +
            '<div class="diary-item"><strong>2. Invite Code or Approval</strong><span class="diary-subtext">Additional admins verify their Gmail first, then either enter a School Admin Invite Code or get 1-click approval from an existing Admin so strangers cannot hijack admin rights.</span></div>' +
            '<div class="diary-item"><strong>3. Strict Role Scoping</strong><span class="diary-subtext">Students see only their own records; Teachers see only assigned classes/subjects; Admins manage the entire school.</span></div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  // ---- Screen 3: Role-Scoped Portal Views ----
  function renderPortalShell() {
    var role = state.profile.role;
    var tabs = getTabsForRole(role);
    var lastGroup = '';
    var navHtml = tabs.map(function (t) {
      var groupHtml = '';
      if (t.group !== lastGroup) {
        lastGroup = t.group;
        groupHtml = '<div class="diary-nav-group-label">' + esc(t.group) + '</div>';
      }
      return groupHtml +
        '<button type="button" class="diary-tab-btn' + (state.activeTab === t.id ? ' active' : '') + '" data-tab="' + esc(t.id) + '">' +
        '<span>' + esc(t.label) + '</span>' +
        '</button>';
    }).join('');

    var subMeta = state.profile.email;
    var clsMap = mapById(state.data.classes);
    if (role === 'student' && state.data.studentRow) {
      var sc = clsMap[state.data.studentRow.class_id];
      subMeta = 'Adm: ' + state.data.studentRow.admission_no + ' · ' + classLabel(sc) + ' · Roll ' + state.data.studentRow.roll_no;
    } else if (role === 'teacher' && state.data.teacherRow) {
      subMeta = state.data.teacherRow.employee_code + ' · ' + (state.data.teacherRow.department || state.data.teacherRow.designation);
    }

    var bodyHtml = '';
    if (role === 'student') bodyHtml = renderStudentTab(state.activeTab);
    else if (role === 'teacher') bodyHtml = renderTeacherTab(state.activeTab);
    else bodyHtml = renderAdminTab(state.activeTab);

    return (
      renderBannerHtml() +
      '<div class="diary-shell">' +
        '<aside class="diary-sidebar" aria-label="Digital Diary Modules">' +
          '<div class="diary-user-box">' +
            '<div class="name">' + esc(state.profile.full_name) + '</div>' +
            '<div class="meta">' + esc(subMeta) + '</div>' +
          '</div>' +
          '<div class="diary-nav-list">' + navHtml + '</div>' +
        '</aside>' +
        '<div class="diary-content">' + bodyHtml + '</div>' +
      '</div>'
    );
  }

  // ==================== STUDENT DASHBOARD ====================
  function renderStudentTab(tab) {
    var d = state.data;
    var student = d.studentRow;
    var clsMap = mapById(d.classes);
    var subjMap = mapById(d.subjects);
    var teachMap = mapById(d.teachers);
    var unlinkedBanner = !student
      ? '<div class="diary-alert warn">Your account is signed in as a Student, but your Admission Record &amp; Class have not been linked by the School Admin yet. Class-specific diary, homework, and marks will appear automatically once linked.</div>'
      : '';

    var today = todayIso();
    var todayDay = todayDayName();
    var myClass = student ? clsMap[student.class_id] : null;
    var q = state.filters.search.trim().toLowerCase();

    if (tab === 'summary') {
      var attTotal = d.attendance.length;
      var attPresent = d.attendance.filter(function (a) { return a.status === 'Present' || a.status === 'Late'; }).length;
      var attPct = attTotal ? Math.round((attPresent / attTotal) * 100) + '%' : '—';
      var subByHw = {};
      d.homeworkSubmissions.forEach(function (s) { subByHw[s.homework_id] = s; });
      var pendingHw = d.homework.filter(function (h) {
        var sub = subByHw[h.id];
        return !sub || sub.status === 'Pending' || sub.status === 'Resubmit';
      });
      var todaysDiary = d.dailyDiary.filter(function (item) { return item.diary_date === today; });
      if (!todaysDiary.length && d.dailyDiary.length) todaysDiary = d.dailyDiary.slice(0, 3);
      var todayTT = d.timetables.filter(function (t) { return t.day_of_week === todayDay; });

      return unlinkedBanner +
        '<div class="diary-kpi-grid">' +
          '<div class="diary-kpi"><div class="label">Class &amp; Roll</div><div class="value">' + esc(student ? classLabel(myClass) : 'Unlinked') + '</div><div class="sub">' + esc(student ? 'Roll No. ' + student.roll_no : 'Awaiting Admin link') + '</div></div>' +
          '<div class="diary-kpi"><div class="label">Attendance</div><div class="value">' + esc(attPct) + '</div><div class="sub">' + esc(attPresent + ' / ' + attTotal + ' marked days') + '</div></div>' +
          '<div class="diary-kpi gold"><div class="label">Pending Homework</div><div class="value">' + esc(pendingHw.length) + '</div><div class="sub">' + esc(d.homework.length + ' total assigned') + '</div></div>' +
          '<div class="diary-kpi coral"><div class="label">Active Notices</div><div class="value">' + esc(d.notices.length) + '</div><div class="sub">' + esc(d.academicEvents.length + ' upcoming events') + '</div></div>' +
        '</div>' +
        '<div class="diary-grid-2">' +
          '<div class="diary-card">' +
            '<div class="diary-card-head"><h3>Daily Summary &amp; Tomorrow’s Preparation</h3><span class="diary-badge">' + esc(fmtDate(today)) + '</span></div>' +
            (todaysDiary.length ? '<div class="diary-item-list">' + todaysDiary.map(function (entry) {
              var sub = subjMap[entry.subject_id];
              return '<div class="diary-item">' +
                '<div class="diary-item-top"><strong>' + esc(sub ? sub.subject_name : 'General Class Activity') + '</strong><span class="diary-badge muted">' + esc(fmtDate(entry.diary_date)) + '</span></div>' +
                (entry.activities ? '<div><b>Today\'s Activities:</b> ' + esc(entry.activities) + '</div>' : '') +
                '<div><b>Classwork:</b> ' + esc(entry.classwork) + '</div>' +
                (entry.instructions ? '<div><b>Teacher Instructions:</b> ' + esc(entry.instructions) + '</div>' : '') +
                (entry.reminders ? '<div><b>Important Reminders:</b> ' + esc(entry.reminders) + '</div>' : '') +
                (entry.tomorrow_prep ? '<div><b>Tomorrow\'s Preparation:</b> ' + esc(entry.tomorrow_prep) + '</div>' : '') +
                (entry.things_to_bring ? '<div><b>Things to Bring Tomorrow:</b> ' + esc(entry.things_to_bring) + '</div>' : '') +
              '</div>';
            }).join('') + '</div>' : '<div class="diary-empty">No daily diary entries posted for your class yet.</div>') +
          '</div>' +
          '<div class="diary-card">' +
            '<div class="diary-card-head"><h3>Today’s Timetable (' + esc(todayDay) + ')</h3><button class="diary-btn-sm secondary" type="button" data-tab="timetable">Full Timetable</button></div>' +
            (todayTT.length ? '<div class="diary-item-list">' + todayTT.map(function (tt) {
              return '<div class="diary-item"><div class="diary-item-top"><strong>Period ' + esc(tt.period_no) + ': ' + esc(subjMap[tt.subject_id] ? subjMap[tt.subject_id].subject_name : 'Activity') + '</strong><span class="diary-badge">' + esc(tt.time_slot) + '</span></div>' +
                '<span class="diary-subtext">Teacher: ' + esc(teachMap[tt.teacher_id] ? teachMap[tt.teacher_id].teacher_name : 'TBA') + '</span></div>';
            }).join('') + '</div>' : '<div class="diary-empty">No classes scheduled for ' + esc(todayDay) + '.</div>') +
            '<div class="diary-card-head" style="margin-top:18px"><h3>Latest Notices &amp; Birthdays</h3></div>' +
            '<div class="diary-item-list">' +
              d.notices.slice(0, 3).map(function (n) {
                return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(n.title) + '</strong><span class="diary-badge">' + esc(n.category) + '</span></div><span class="diary-subtext">' + esc(fmtDate(n.publish_date)) + ' — ' + esc(n.description) + '</span></div>';
              }).join('') +
            '</div>' +
          '</div>' +
        '</div>';
    }

    if (tab === 'diary') {
      var subMapHw = {};
      d.homeworkSubmissions.forEach(function (s) { subMapHw[s.homework_id] = s; });
      var filteredHw = d.homework.filter(function (h) {
        if (state.filters.subjectId && h.subject_id !== state.filters.subjectId) return false;
        if (q && (h.title + ' ' + h.description + ' ' + h.instructions).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      var filteredDiary = d.dailyDiary.filter(function (item) {
        if (state.filters.subjectId && item.subject_id !== state.filters.subjectId) return false;
        if (q && (item.classwork + ' ' + item.activities + ' ' + item.instructions + ' ' + item.tomorrow_prep).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });

      return unlinkedBanner +
        '<div class="diary-card">' +
          '<div class="diary-toolbar">' +
            '<input class="grow" type="search" data-filter="search" placeholder="Search classwork, homework, instructions, reminders…" value="' + esc(state.filters.search) + '">' +
            '<select data-filter="subjectId"><option value="">All Subjects</option>' +
              d.subjects.map(function (s) {
                return '<option value="' + esc(s.id) + '"' + (state.filters.subjectId === s.id ? ' selected' : '') + '>' + esc(s.subject_name) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="diary-card-head"><h3>Subject-wise Homework &amp; Submission Status</h3></div>' +
          (filteredHw.length ? '<div class="diary-item-list">' + filteredHw.map(function (hw) {
            var sub = subjMap[hw.subject_id];
            var submit = subMapHw[hw.id];
            var status = submit ? submit.status : 'Pending';
            var badgeCls = status === 'Checked' ? '' : (status === 'Submitted' ? 'gold' : 'coral');
            return '<div class="diary-item">' +
              '<div class="diary-item-top"><strong>' + esc(sub ? sub.subject_name : 'Subject') + ': ' + esc(hw.title) + '</strong><span class="diary-badge ' + badgeCls + '">' + esc(status) + ' · Due ' + esc(fmtDate(hw.due_date)) + '</span></div>' +
              '<div>' + esc(hw.description) + '</div>' +
              (hw.instructions ? '<div class="diary-subtext"><b>Teacher Instructions:</b> ' + esc(hw.instructions) + '</div>' : '') +
              (submit && submit.teacher_remark ? '<div class="diary-alert success" style="margin:6px 0"><b>Teacher Remark:</b> ' + esc(submit.teacher_remark) + '</div>' : '') +
              (student ? (
                '<form class="hw-submit-form" data-hw-id="' + esc(hw.id) + '" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">' +
                  '<input type="text" name="student_note" placeholder="Add completion note / page ref" value="' + esc(submit ? submit.student_note : '') + '" style="flex:1 1 200px;padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:var(--white);color:var(--ink)">' +
                  '<button class="diary-btn-sm" type="submit">' + (submit ? 'Update Submission' : 'Mark Completed & Submit') + '</button>' +
                '</form>'
              ) : '') +
            '</div>';
          }).join('') + '</div>' : '<div class="diary-empty">No homework matches your current filters.</div>') +
        '</div>' +
        '<div class="diary-card">' +
          '<div class="diary-card-head"><h3>Subject-wise Classwork &amp; Preparation Log</h3></div>' +
          (filteredDiary.length ? '<div class="diary-item-list">' + filteredDiary.map(function (item) {
            var sub = subjMap[item.subject_id];
            return '<div class="diary-item">' +
              '<div class="diary-item-top"><strong>' + esc(sub ? sub.subject_name : 'General') + '</strong><span class="diary-badge muted">' + esc(fmtDate(item.diary_date)) + '</span></div>' +
              (item.activities ? '<div><b>Activities:</b> ' + esc(item.activities) + '</div>' : '') +
              '<div><b>Classwork:</b> ' + esc(item.classwork) + '</div>' +
              (item.instructions ? '<div><b>Instructions:</b> ' + esc(item.instructions) + '</div>' : '') +
              (item.reminders ? '<div><b>Reminders:</b> ' + esc(item.reminders) + '</div>' : '') +
              (item.tomorrow_prep ? '<div><b>Tomorrow’s Preparation:</b> ' + esc(item.tomorrow_prep) + '</div>' : '') +
              (item.things_to_bring ? '<div><b>Things to Bring Tomorrow:</b> ' + esc(item.things_to_bring) + '</div>' : '') +
            '</div>';
          }).join('') + '</div>' : '<div class="diary-empty">No classwork diary entries recorded yet.</div>') +
        '</div>';
    }

    if (tab === 'timetable') {
      var dayFilter = state.filters.dayOfWeek;
      var ttList = d.timetables.filter(function (t) { return !dayFilter || t.day_of_week === dayFilter; });
      return unlinkedBanner +
        '<div class="diary-card">' +
          '<div class="diary-card-head"><h3>Class Timetable</h3></div>' +
          '<div class="diary-toolbar">' +
            '<select data-filter="dayOfWeek"><option value="">All Days (Mon–Sat)</option>' +
              ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(function (day) {
                return '<option value="' + day + '"' + (dayFilter === day ? ' selected' : '') + '>' + day + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          (ttList.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Subject</th><th>Teacher</th></tr></thead><tbody>' +
            ttList.map(function (t) {
              return '<tr><td>' + esc(t.day_of_week) + '</td><td>P' + esc(t.period_no) + '</td><td>' + esc(t.time_slot) + '</td><td>' + esc(subjMap[t.subject_id] ? subjMap[t.subject_id].subject_name : '—') + '</td><td>' + esc(teachMap[t.teacher_id] ? teachMap[t.teacher_id].teacher_name : '—') + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' : '<div class="diary-empty">No timetable entries available for your class yet.</div>') +
        '</div>' +
        '<div class="diary-card">' +
          '<div class="diary-card-head"><h3>Examination Timetable</h3></div>' +
          (d.examSchedules.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Exam</th><th>Subject</th><th>Date</th><th>Time Slot</th><th>Room</th></tr></thead><tbody>' +
            d.examSchedules.map(function (es) {
              var ex = d.exams.find(function (x) { return x.id === es.exam_id; });
              return '<tr><td>' + esc(ex ? ex.exam_name : 'Exam') + '</td><td>' + esc(subjMap[es.subject_id] ? subjMap[es.subject_id].subject_name : '—') + '</td><td>' + esc(fmtDate(es.exam_date)) + '</td><td>' + esc(es.time_slot) + '</td><td>' + esc(es.room_no || '—') + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' : '<div class="diary-empty">No examination schedule published for your class yet.</div>') +
        '</div>';
    }

    if (tab === 'attendance') {
      var monthFilter = state.filters.month;
      var byMonth = {};
      d.attendance.forEach(function (a) {
        var ym = String(a.attendance_date || '').slice(0, 7);
        if (!ym) return;
        if (!byMonth[ym]) byMonth[ym] = { present: 0, total: 0 };
        byMonth[ym].total += 1;
        if (a.status === 'Present' || a.status === 'Late') byMonth[ym].present += 1;
      });
      var filteredAtt = d.attendance.filter(function (a) {
        return !monthFilter || String(a.attendance_date || '').indexOf(monthFilter) === 0;
      });
      var mTotal = filteredAtt.length;
      var mPres = filteredAtt.filter(function (a) { return a.status === 'Present' || a.status === 'Late'; }).length;
      var mPct = mTotal ? ((mPres / mTotal) * 100).toFixed(1) + '%' : '—';

      return unlinkedBanner +
        '<div class="diary-card">' +
          '<div class="diary-card-head"><h3>Monthly Attendance Summary &amp; Daily Record</h3>' +
            '<input type="month" data-filter="month" value="' + esc(monthFilter) + '" style="padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:var(--paper);color:var(--ink)">' +
          '</div>' +
          '<div class="diary-kpi-grid" style="margin-bottom:18px">' +
            '<div class="diary-kpi"><div class="label">Selected Month %</div><div class="value">' + esc(mPct) + '</div><div class="sub">' + esc(mPres + ' / ' + mTotal + ' days') + '</div></div>' +
            Object.keys(byMonth).sort().reverse().slice(0, 3).map(function (ym) {
              var row = byMonth[ym];
              var pct = row.total ? Math.round((row.present / row.total) * 100) + '%' : '—';
              return '<div class="diary-kpi"><div class="label">' + esc(ym) + '</div><div class="value">' + esc(pct) + '</div><div class="sub">' + esc(row.present + ' / ' + row.total + ' days') + '</div></div>';
            }).join('') +
          '</div>' +
          (filteredAtt.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Date</th><th>Status</th></tr></thead><tbody>' +
            filteredAtt.map(function (a) {
              var cls = a.status === 'Present' ? '' : (a.status === 'Absent' ? 'coral' : 'gold');
              return '<tr><td>' + esc(fmtDate(a.attendance_date)) + '</td><td><span class="diary-badge ' + cls + '">' + esc(a.status) + '</span></td></tr>';
            }).join('') +
          '</tbody></table></div>' : '<div class="diary-empty">No attendance records marked for this period yet.</div>') +
        '</div>';
    }

    if (tab === 'results') {
      var selectedExamId = state.filters.examId;
      var selectedExam = d.exams.find(function (e) { return e.id === selectedExamId; }) || d.exams[0] || null;
      var rows = d.examResults.filter(function (r) { return !selectedExam || r.exam_id === selectedExam.id; });
      var totalObt = rows.reduce(function (acc, r) { return acc + Number(r.marks_obtained || 0); }, 0);
      var totalMax = rows.reduce(function (acc, r) { return acc + Number(r.max_marks || 100); }, 0);
      var pct = totalMax > 0 ? ((totalObt / totalMax) * 100).toFixed(2) + '%' : '—';

      return unlinkedBanner +
        '<div class="diary-card">' +
          '<div class="diary-toolbar no-print">' +
            '<select class="grow" data-filter="examId">' +
              (d.exams.length ? d.exams.map(function (ex) {
                return '<option value="' + esc(ex.id) + '"' + (selectedExam && selectedExam.id === ex.id ? ' selected' : '') + '>' + esc(ex.exam_name + ' (' + ex.academic_session + ')') + '</option>';
              }).join('') : '<option value="">No Examinations Created</option>') +
            '</select>' +
            '<button class="diary-btn-sm" type="button" data-action="download-report-pdf"' + (rows.length ? '' : ' disabled') + '>Download PDF Report Card</button>' +
            '<button class="diary-btn-sm secondary" type="button" data-action="print-report"' + (rows.length ? '' : ' disabled') + '>Print Report Card</button>' +
          '</div>' +
          '<div class="report-card-box">' +
            '<div class="report-card-header">' +
              '<h3>' + esc((d.schoolSettings && d.schoolSettings.school_name) || 'Saraswati Vidya Mandir') + ' — Digital Report Card</h3>' +
              '<p class="diary-subtext">' + esc((d.schoolSettings && d.schoolSettings.address) || 'Birsa Dahar, Rourkela - 769012, Odisha') + ' · Affiliation No.: ' + esc((d.schoolSettings && d.schoolSettings.affiliation_no) || '1530015') + '</p>' +
            '</div>' +
            '<div class="report-card-meta">' +
              '<div><strong>Student:</strong> ' + esc(student ? student.student_name : state.profile.full_name) + '</div>' +
              '<div><strong>Admission No.:</strong> ' + esc(student ? student.admission_no : '—') + '</div>' +
              '<div><strong>Class &amp; Section:</strong> ' + esc(classLabel(myClass)) + '</div>' +
              '<div><strong>Roll No.:</strong> ' + esc(student ? student.roll_no : '—') + '</div>' +
              '<div><strong>Examination:</strong> ' + esc(selectedExam ? selectedExam.exam_name : '—') + '</div>' +
              '<div><strong>Overall Score:</strong> ' + esc(rows.length ? (totalObt + ' / ' + totalMax + ' (' + pct + ')') : '—') + '</div>' +
            '</div>' +
            (rows.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Subject</th><th>Marks Obtained</th><th>Max Marks</th><th>Grade</th><th>Remarks</th></tr></thead><tbody>' +
              rows.map(function (r) {
                var s = subjMap[r.subject_id];
                var g = r.grade || computeGrade(r.marks_obtained, r.max_marks);
                return '<tr><td>' + esc(s ? s.subject_name : 'Subject') + '</td><td>' + esc(r.marks_obtained) + '</td><td>' + esc(r.max_marks) + '</td><td><span class="diary-badge">' + esc(g) + '</span></td><td>' + esc(r.remarks || '—') + '</td></tr>';
              }).join('') +
            '</tbody></table></div>' : '<div class="diary-empty">No examination marks entered for this exam yet.</div>') +
          '</div>' +
        '</div>';
    }

    if (tab === 'materials') {
      var mats = d.studyMaterials.filter(function (m) {
        if (state.filters.subjectId && m.subject_id !== state.filters.subjectId) return false;
        if (q && (m.title + ' ' + m.description + ' ' + m.file_name).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      return unlinkedBanner +
        '<div class="diary-card">' +
          '<div class="diary-card-head"><h3>Study Materials &amp; Downloadable PDFs</h3></div>' +
          '<div class="diary-toolbar">' +
            '<input class="grow" type="search" data-filter="search" placeholder="Search study materials or PDFs…" value="' + esc(state.filters.search) + '">' +
            '<select data-filter="subjectId"><option value="">All Subjects</option>' +
              d.subjects.map(function (s) {
                return '<option value="' + esc(s.id) + '"' + (state.filters.subjectId === s.id ? ' selected' : '') + '>' + esc(s.subject_name) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          (mats.length ? '<div class="diary-item-list">' + mats.map(function (m) {
            var s = subjMap[m.subject_id];
            return '<div class="diary-item">' +
              '<div class="diary-item-top"><strong>' + esc(m.title) + '</strong><span class="diary-badge">' + esc(s ? s.subject_name : 'Study Material') + '</span></div>' +
              (m.description ? '<div class="diary-subtext">' + esc(m.description) + '</div>' : '') +
              '<div><a class="diary-btn-sm" href="' + esc(m.file_url) + '" target="_blank" rel="noopener" download="' + esc(m.file_name) + '">Download PDF / File (' + esc(m.file_name) + ')</a></div>' +
            '</div>';
          }).join('') + '</div>' : '<div class="diary-empty">No study materials uploaded for your class yet.</div>') +
        '</div>';
    }

    if (tab === 'calendar') {
      var nList = d.notices.filter(function (n) {
        if (state.filters.noticeCat !== 'ALL' && n.category !== state.filters.noticeCat) return false;
        if (q && (n.title + ' ' + n.description).toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
      return '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>School &amp; Class Notice Board</h3></div>' +
        '<div class="diary-toolbar">' +
          '<input class="grow" type="search" data-filter="search" placeholder="Search notices…" value="' + esc(state.filters.search) + '">' +
          '<select data-filter="noticeCat"><option value="ALL">All Categories</option>' +
            ['General', 'Class', 'Holiday', 'Emergency', 'Event', 'Important'].map(function (c) {
              return '<option value="' + c + '"' + (state.filters.noticeCat === c ? ' selected' : '') + '>' + c + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        (nList.length ? '<div class="diary-item-list">' + nList.map(function (n) {
          var badge = n.category === 'Emergency' ? 'coral' : (n.category === 'Important' ? 'gold' : '');
          return '<div class="diary-item">' +
            '<div class="diary-item-top"><strong>' + esc(n.title) + '</strong><span class="diary-badge ' + badge + '">' + esc(n.category + (n.class_id ? ' · Class Notice' : '')) + ' · ' + esc(fmtDate(n.publish_date)) + '</span></div>' +
            '<div>' + esc(n.description) + '</div>' +
          '</div>';
        }).join('') + '</div>' : '<div class="diary-empty">No notices match your filter.</div>') +
      '</div>' +
      '<div class="diary-grid-3">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Holiday Calendar</h3></div>' +
          (d.holidays.length ? '<div class="diary-item-list">' + d.holidays.map(function (h) {
            return '<div class="diary-item"><strong>' + esc(h.title) + '</strong><span class="diary-badge gold">' + esc(fmtDate(h.holiday_date)) + '</span>' + (h.description ? '<span class="diary-subtext">' + esc(h.description) + '</span>' : '') + '</div>';
          }).join('') + '</div>' : '<div class="diary-empty">No holidays listed yet.</div>') +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Upcoming School Events</h3></div>' +
          (d.academicEvents.length ? '<div class="diary-item-list">' + d.academicEvents.map(function (ev) {
            return '<div class="diary-item"><strong>' + esc(ev.title) + '</strong><span class="diary-badge">' + esc(ev.event_type) + ' · ' + esc(fmtDate(ev.event_date)) + '</span>' + (ev.description ? '<span class="diary-subtext">' + esc(ev.description) + '</span>' : '') + '</div>';
          }).join('') + '</div>' : '<div class="diary-empty">No upcoming events posted yet.</div>') +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Birthday Corner</h3></div>' +
          (d.birthdays.length ? '<div class="diary-item-list">' + d.birthdays.map(function (b) {
            return '<div class="diary-item"><strong>' + esc(b.person_name) + '</strong><span class="diary-badge">' + esc(b.role_label + (b.class_label ? ' · ' + b.class_label : '')) + '</span><span class="diary-subtext">Date: ' + esc(fmtDate(b.birth_date)) + '</span></div>';
          }).join('') + '</div>' : '<div class="diary-empty">No upcoming birthdays listed yet.</div>') +
        '</div>' +
      '</div>';
    }

    if (tab === 'campus') {
      return '<div class="diary-grid-2">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Student Achievements</h3></div>' +
          (d.achievements.length ? '<div class="diary-item-list">' + d.achievements.map(function (a) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(a.title) + '</strong><span class="diary-badge gold">' + esc(a.category) + ' · ' + esc(fmtDate(a.achieved_date)) + '</span></div><div>' + esc(a.description) + '</div></div>';
          }).join('') + '</div>' : '<div class="diary-empty">No achievements recorded yet.</div>') +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Lost &amp; Found</h3></div>' +
          '<form class="diary-form" id="lostFoundForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row">' +
              '<div class="field"><label for="lfName">Item Name</label><input id="lfName" name="item_name" required placeholder="e.g. Geometry Box / Water Bottle"></div>' +
              '<div class="field"><label for="lfStatus">Type</label><select id="lfStatus" name="status"><option value="Lost">Lost</option><option value="Found">Found</option></select></div>' +
            '</div>' +
            '<div class="field"><label for="lfLoc">Location &amp; Description</label><input id="lfLoc" name="location_note" required placeholder="Classroom / Playground + color/details"></div>' +
            '<button class="diary-btn-sm" type="submit">Report Lost / Found Item</button>' +
          '</form>' +
          (d.lostAndFound.length ? '<div class="diary-item-list">' + d.lostAndFound.map(function (item) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(item.item_name) + '</strong><span class="diary-badge ' + (item.status === 'Returned' ? '' : (item.status === 'Lost' ? 'coral' : 'gold')) + '">' + esc(item.status) + ' · ' + esc(fmtDate(item.reported_date)) + '</span></div><span class="diary-subtext">' + esc(item.location_note + (item.description ? ' — ' + item.description : '')) + '</span></div>';
          }).join('') + '</div>' : '<div class="diary-empty">No Lost &amp; Found reports right now.</div>') +
        '</div>' +
      '</div>' +
      '<div class="diary-card"><div class="diary-card-head"><h3>Digital Campus Gallery</h3><a class="diary-btn-sm secondary" href="gallery.html">School Website Gallery ↗</a></div>' +
        (d.galleryItems.length ? '<div class="diary-gallery-grid">' + d.galleryItems.map(function (g) {
          return '<div class="diary-gallery-card"><img src="' + esc(g.image_url) + '" alt="' + esc(g.title) + '" loading="lazy"><div class="cap"><strong>' + esc(g.title) + '</strong><span>' + esc(g.category + (g.subtitle ? ' · ' + g.subtitle : '')) + '</span></div></div>';
        }).join('') + '</div>' : '<div class="diary-empty">Admin has not added Digital Campus gallery photos yet.</div>') +
      '</div>';
    }

    // profile tab: Student Profile + Fee Records + Messages + Parent Feedback
    return '<div class="diary-grid-2">' +
      '<div class="diary-card"><div class="diary-card-head"><h3>Student Profile</h3></div>' +
        (student ? (
          '<div class="diary-item-list">' +
            '<div class="diary-item"><strong>Name:</strong> ' + esc(student.student_name) + '</div>' +
            '<div class="diary-item"><strong>Admission No.:</strong> ' + esc(student.admission_no) + ' · <strong>Roll No.:</strong> ' + esc(student.roll_no) + '</div>' +
            '<div class="diary-item"><strong>Class &amp; Section:</strong> ' + esc(classLabel(myClass)) + '</div>' +
            '<div class="diary-item"><strong>Parent / Guardian:</strong> ' + esc(student.parent_name || '—') + ' (' + esc(student.parent_phone || '—') + ')</div>' +
            '<div class="diary-item"><strong>Address:</strong> ' + esc(student.address || '—') + '</div>' +
          '</div>'
        ) : '<div class="diary-empty">Student profile details will appear once linked by School Admin.</div>') +
        '<div class="diary-card-head" style="margin-top:18px"><h3>Fee Information</h3></div>' +
        (d.fees.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Term</th><th>Amount (₹)</th><th>Status</th><th>Receipt</th></tr></thead><tbody>' +
          d.fees.map(function (f) {
            return '<tr><td>' + esc(f.term_label) + '</td><td>₹' + esc(f.amount) + '</td><td><span class="diary-badge ' + (f.status === 'Paid' ? '' : (f.status === 'Partial' ? 'gold' : 'coral')) + '">' + esc(f.status) + '</span></td><td>' + esc(f.receipt_no || '—') + '</td></tr>';
          }).join('') +
        '</tbody></table></div>' : '<div class="diary-empty">No fee records posted for your account yet.</div>') +
        '<div class="diary-card-head" style="margin-top:18px"><h3>Admin Access &amp; Invite Code</h3></div>' +
        '<p class="diary-subtext" style="margin-bottom:10px">Verification: <strong>' + (state.profile.email_verified ? 'Email Verified' : (isCloudMode() ? 'Pending Gmail Verification' : 'Built-in Device Account')) + '</strong> · Admin Request Status: <strong>' + esc(state.profile.admin_request_status || 'none') + '</strong></p>' +
        '<form class="diary-form" id="redeemAdminInviteForm">' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
            '<input type="text" name="invite_code" required placeholder="Enter School Admin Invite Code" style="flex:1 1 180px;padding:9px 12px;border-radius:10px;border:1px solid var(--line);background:var(--paper);color:var(--ink)">' +
            '<button class="diary-btn-sm" type="submit"' + (state.busy ? ' disabled' : '') + '>Activate Admin Role</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
      '<div class="diary-card"><div class="diary-card-head"><h3>Teacher-Parent Communication &amp; Feedback</h3></div>' +
        '<form class="diary-form" id="parentFeedbackForm" style="margin-bottom:16px">' +
          '<div class="field"><label for="fbTopic">Subject / Topic</label><input id="fbTopic" name="topic" required placeholder="e.g. Leave request / Academic query"></div>' +
          '<div class="field"><label for="fbMsg">Message to Teacher / School Admin</label><textarea id="fbMsg" name="message" rows="3" required></textarea></div>' +
          '<button class="diary-btn-sm" type="submit">Send Message / Feedback</button>' +
        '</form>' +
        '<div class="diary-item-list">' +
          d.messages.map(function (m) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(m.subject) + '</strong><span class="diary-badge">' + esc(fmtDate(m.created_at)) + '</span></div><div>' + esc(m.body) + '</div></div>';
          }).join('') +
          d.parentFeedback.map(function (fb) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>Feedback: ' + esc(fb.topic) + '</strong><span class="diary-badge ' + (fb.status === 'Reviewed' ? '' : 'gold') + '">' + esc(fb.status) + '</span></div><div>' + esc(fb.message) + '</div>' + (fb.admin_reply ? '<div class="diary-alert success" style="margin:6px 0 0"><b>School Reply:</b> ' + esc(fb.admin_reply) + '</div>' : '') + '</div>';
          }).join('') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  // ==================== TEACHER DASHBOARD ====================
  function renderTeacherTab(tab) {
    var d = state.data;
    var teacher = d.teacherRow;
    var clsMap = mapById(d.classes);
    var subjMap = mapById(d.subjects);
    var stuMap = mapById(d.students);
    var profMap = mapById(d.profiles);

    if (!teacher) {
      return '<div class="diary-card"><h3>Teacher Record Not Linked Yet</h3><p class="diary-subtext">Your account role is <strong>Teacher</strong>, but the School Admin has not linked your Employee Code and Assigned Classes/Subjects yet. Please contact the Administrator.</p></div>';
    }

    var myAssignments = d.teacherAssignments.filter(function (a) { return a.teacher_id === teacher.id; });
    var myClassIds = [];
    myAssignments.forEach(function (a) {
      if (myClassIds.indexOf(a.class_id) === -1) myClassIds.push(a.class_id);
    });
    var activeClassId = myClassIds.indexOf(state.filters.classId) !== -1 ? state.filters.classId : (myClassIds[0] || '');
    var mySubjectsForClass = myAssignments.filter(function (a) { return a.class_id === activeClassId; });
    var activeSubjectId = mySubjectsForClass.some(function (a) { return a.subject_id === state.filters.subjectId; })
      ? state.filters.subjectId
      : (mySubjectsForClass[0] ? mySubjectsForClass[0].subject_id : '');

    var scopeSelectorHtml = '<div class="diary-toolbar">' +
      '<select data-filter="classId">' +
        myClassIds.map(function (cid) {
          return '<option value="' + esc(cid) + '"' + (cid === activeClassId ? ' selected' : '') + '>' + esc(classLabel(clsMap[cid])) + '</option>';
        }).join('') +
      '</select>' +
      '<select data-filter="subjectId">' +
        mySubjectsForClass.map(function (a) {
          var s = subjMap[a.subject_id];
          return '<option value="' + esc(a.subject_id) + '"' + (a.subject_id === activeSubjectId ? ' selected' : '') + '>' + esc(s ? s.subject_name : 'Subject') + '</option>';
        }).join('') +
      '</select>' +
    '</div>';

    if (tab === 't-overview') {
      var myTT = d.timetables.filter(function (t) { return t.teacher_id === teacher.id; });
      return '<div class="diary-kpi-grid">' +
          '<div class="diary-kpi"><div class="label">Assigned Classes</div><div class="value">' + esc(myClassIds.length) + '</div><div class="sub">Strictly RLS-scoped</div></div>' +
          '<div class="diary-kpi"><div class="label">Assigned Subjects</div><div class="value">' + esc(myAssignments.length) + '</div><div class="sub">Class-subject pairs</div></div>' +
          '<div class="diary-kpi gold"><div class="label">Students</div><div class="value">' + esc(d.students.length) + '</div><div class="sub">In assigned classes</div></div>' +
          '<div class="diary-kpi coral"><div class="label">Homework Posted</div><div class="value">' + esc(d.homework.length) + '</div><div class="sub">' + esc(d.homeworkSubmissions.length + ' submissions') + '</div></div>' +
        '</div>' +
        '<div class="diary-grid-2">' +
          '<div class="diary-card"><div class="diary-card-head"><h3>Teacher Profile &amp; Assignments</h3></div>' +
            '<p class="diary-subtext" style="margin-bottom:12px"><b>Name:</b> ' + esc(teacher.teacher_name) + ' · <b>Employee Code:</b> ' + esc(teacher.employee_code) + ' · <b>Dept:</b> ' + esc(teacher.department || '—') + '</p>' +
            (myAssignments.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Class</th><th>Subject</th><th>Role</th></tr></thead><tbody>' +
              myAssignments.map(function (a) {
                return '<tr><td>' + esc(classLabel(clsMap[a.class_id])) + '</td><td>' + esc(subjMap[a.subject_id] ? subjMap[a.subject_id].subject_name : '—') + '</td><td><span class="diary-badge">' + (a.is_class_teacher ? 'Class Teacher' : 'Subject Teacher') + '</span></td></tr>';
              }).join('') +
            '</tbody></table></div>' : '<div class="diary-empty">No class/subject assignments configured yet.</div>') +
          '</div>' +
          '<div class="diary-card"><div class="diary-card-head"><h3>Your Teaching Timetable</h3></div>' +
            (myTT.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Day</th><th>Period</th><th>Time</th><th>Class</th><th>Subject</th></tr></thead><tbody>' +
              myTT.map(function (t) {
                return '<tr><td>' + esc(t.day_of_week) + '</td><td>P' + esc(t.period_no) + '</td><td>' + esc(t.time_slot) + '</td><td>' + esc(classLabel(clsMap[t.class_id])) + '</td><td>' + esc(subjMap[t.subject_id] ? subjMap[t.subject_id].subject_name : '—') + '</td></tr>';
              }).join('') +
            '</tbody></table></div>' : '<div class="diary-empty">No timetable slots assigned yet.</div>') +
          '</div>' +
        '</div>';
    }

    if (tab === 't-attendance') {
      var attDate = state.filters.date || todayIso();
      var classStudents = d.students.filter(function (s) { return s.class_id === activeClassId; });
      var existingByStudent = {};
      d.attendance.forEach(function (a) {
        if (a.attendance_date === attDate && a.class_id === activeClassId) {
          existingByStudent[a.student_id] = a.status;
        }
      });

      return '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Daily Student Attendance Management</h3></div>' +
        '<div class="diary-toolbar">' +
          '<select data-filter="classId">' + myClassIds.map(function (cid) { return '<option value="' + esc(cid) + '"' + (cid === activeClassId ? ' selected' : '') + '>' + esc(classLabel(clsMap[cid])) + '</option>'; }).join('') + '</select>' +
          '<input type="date" data-filter="date" value="' + esc(attDate) + '">' +
          '<button class="diary-btn-sm secondary" type="button" data-action="mark-all-present">Mark All Present</button>' +
        '</div>' +
        (classStudents.length ? (
          '<form id="teacherAttendanceForm" data-class-id="' + esc(activeClassId) + '" data-date="' + esc(attDate) + '">' +
            '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Roll</th><th>Student Name</th><th>Admission No.</th><th>Status</th></tr></thead><tbody>' +
            classStudents.map(function (s) {
              var cur = existingByStudent[s.id] || 'Present';
              return '<tr><td>' + esc(s.roll_no) + '</td><td>' + esc(s.student_name) + '</td><td>' + esc(s.admission_no) + '</td><td>' +
                '<select class="att-status-select" name="att_' + esc(s.id) + '" data-student-id="' + esc(s.id) + '" style="padding:7px 10px;border-radius:10px;border:1px solid var(--line);background:var(--paper);color:var(--ink)">' +
                  ['Present', 'Absent', 'Late', 'Leave'].map(function (st) {
                    return '<option value="' + st + '"' + (cur === st ? ' selected' : '') + '>' + st + '</option>';
                  }).join('') +
                '</select></td></tr>';
            }).join('') +
            '</tbody></table></div>' +
            '<div style="margin-top:14px"><button class="btn primary" type="submit"' + (state.busy ? ' disabled' : '') + '>Save Attendance for ' + esc(fmtDate(attDate)) + '</button></div>' +
          '</form>'
        ) : '<div class="diary-empty">No students enrolled in this class yet.</div>') +
      '</div>';
    }

    if (tab === 't-diary') {
      var entries = d.dailyDiary.filter(function (item) {
        return !activeClassId || item.class_id === activeClassId;
      });
      return '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Add Daily Classwork, Instructions &amp; Tomorrow’s Prep</h3></div>' +
        scopeSelectorHtml +
        '<form class="diary-form" id="teacherDiaryForm" data-class-id="' + esc(activeClassId) + '" data-subject-id="' + esc(activeSubjectId) + '">' +
          '<div class="diary-form-row">' +
            '<div class="field"><label for="tdDate">Date</label><input id="tdDate" name="diary_date" type="date" required value="' + esc(todayIso()) + '"></div>' +
            '<div class="field"><label for="tdAct">Today’s Activities</label><input id="tdAct" name="activities" placeholder="Lab experiment / Group reading"></div>' +
          '</div>' +
          '<div class="field"><label for="tdCw">Classwork Covered</label><textarea id="tdCw" name="classwork" rows="2" required placeholder="Topics & exercises taught today"></textarea></div>' +
          '<div class="diary-form-row">' +
            '<div class="field"><label for="tdInst">Teacher Instructions</label><input id="tdInst" name="instructions" placeholder="Special note for students"></div>' +
            '<div class="field"><label for="tdRem">Important Reminders</label><input id="tdRem" name="reminders" placeholder="e.g. Notebook check on Friday"></div>' +
          '</div>' +
          '<div class="diary-form-row">' +
            '<div class="field"><label for="tdPrep">Tomorrow’s Preparation</label><input id="tdPrep" name="tomorrow_prep" placeholder="Chapters to revise"></div>' +
            '<div class="field"><label for="tdBring">Things to Bring Tomorrow</label><input id="tdBring" name="things_to_bring" placeholder="e.g. Graph notebook / Geometry kit"></div>' +
          '</div>' +
          '<div><button class="btn primary" type="submit"' + (state.busy || !activeSubjectId ? ' disabled' : '') + '>Publish Daily Diary Entry</button></div>' +
        '</form>' +
      '</div>' +
      '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Recent Diary Entries</h3></div>' +
        (entries.length ? '<div class="diary-item-list">' + entries.map(function (e) {
          return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(subjMap[e.subject_id] ? subjMap[e.subject_id].subject_name : 'Subject') + ' · ' + esc(classLabel(clsMap[e.class_id])) + '</strong>' +
            '<div><span class="diary-badge muted">' + esc(fmtDate(e.diary_date)) + '</span> <button class="diary-btn-sm danger" type="button" data-delete-table="daily_diary" data-delete-id="' + esc(e.id) + '">Delete</button></div></div>' +
            '<div><b>Classwork:</b> ' + esc(e.classwork) + '</div>' +
            (e.instructions ? '<div class="diary-subtext"><b>Instructions:</b> ' + esc(e.instructions) + '</div>' : '') +
          '</div>';
        }).join('') + '</div>' : '<div class="diary-empty">No diary entries posted for this class yet.</div>') +
      '</div>';
    }

    if (tab === 't-homework') {
      var classHws = d.homework.filter(function (h) { return !activeClassId || h.class_id === activeClassId; });
      return '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Upload Homework &amp; Set Deadlines</h3></div>' +
        scopeSelectorHtml +
        '<form class="diary-form" id="teacherHomeworkForm" data-class-id="' + esc(activeClassId) + '" data-subject-id="' + esc(activeSubjectId) + '">' +
          '<div class="diary-form-row">' +
            '<div class="field"><label for="thTitle">Homework Title</label><input id="thTitle" name="title" required placeholder="e.g. Chapter 4 Exercise 4.2"></div>' +
            '<div class="field"><label for="thDue">Submission Deadline</label><input id="thDue" name="due_date" type="date" required value="' + esc(todayIso()) + '"></div>' +
          '</div>' +
          '<div class="field"><label for="thDesc">Homework Details</label><textarea id="thDesc" name="description" rows="2" required></textarea></div>' +
          '<div class="field"><label for="thInst">Teacher Instructions</label><input id="thInst" name="instructions" placeholder="Complete neatly in fair copy"></div>' +
          '<div><button class="btn primary" type="submit"' + (state.busy || !activeSubjectId ? ' disabled' : '') + '>Assign Homework</button></div>' +
        '</form>' +
      '</div>' +
      '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Assigned Homework &amp; Student Submissions</h3></div>' +
        (classHws.length ? '<div class="diary-item-list">' + classHws.map(function (hw) {
          var subs = d.homeworkSubmissions.filter(function (s) { return s.homework_id === hw.id; });
          return '<div class="diary-item">' +
            '<div class="diary-item-top"><strong>' + esc(subjMap[hw.subject_id] ? subjMap[hw.subject_id].subject_name : 'Subject') + ': ' + esc(hw.title) + '</strong>' +
            '<div><span class="diary-badge gold">Due ' + esc(fmtDate(hw.due_date)) + '</span> <button class="diary-btn-sm danger" type="button" data-delete-table="homework" data-delete-id="' + esc(hw.id) + '">Delete</button></div></div>' +
            '<div>' + esc(hw.description) + '</div>' +
            '<div class="diary-subtext"><b>Submissions (' + subs.length + '):</b></div>' +
            (subs.length ? subs.map(function (s) {
              var st = stuMap[s.student_id];
              return '<form class="teacher-review-sub-form" data-sub-id="' + esc(s.id) + '" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px;border:1px solid var(--line);border-radius:10px;background:var(--white)">' +
                '<strong style="min-width:130px">' + esc(st ? st.student_name + ' (#' + st.roll_no + ')' : 'Student') + '</strong>' +
                '<span class="diary-subtext">' + esc(s.student_note || 'Marked done') + '</span>' +
                '<select name="status" style="padding:6px 10px;border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink)">' +
                  ['Submitted', 'Checked', 'Resubmit', 'Pending'].map(function (opt) { return '<option value="' + opt + '"' + (s.status === opt ? ' selected' : '') + '>' + opt + '</option>'; }).join('') +
                '</select>' +
                '<input type="text" name="teacher_remark" placeholder="Remark" value="' + esc(s.teacher_remark || '') + '" style="flex:1 1 150px;padding:6px 10px;border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink)">' +
                '<button class="diary-btn-sm" type="submit">Save Review</button>' +
              '</form>';
            }).join('') : '<span class="diary-subtext">No submissions yet.</span>') +
          '</div>';
        }).join('') + '</div>' : '<div class="diary-empty">No homework posted yet for this class.</div>') +
      '</div>';
    }

    if (tab === 't-materials') {
      return '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Upload Study Materials (PDF / Notes to Supabase Storage)</h3></div>' +
        scopeSelectorHtml +
        '<form class="diary-form" id="teacherMaterialForm" data-class-id="' + esc(activeClassId) + '" data-subject-id="' + esc(activeSubjectId) + '">' +
          '<div class="diary-form-row">' +
            '<div class="field"><label for="tmTitle">Material Title</label><input id="tmTitle" name="title" required placeholder="e.g. Science Ch. 5 Revision Notes"></div>' +
            '<div class="field"><label for="tmFile">Select PDF or Document</label><input id="tmFile" name="file" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg" required></div>' +
          '</div>' +
          '<div class="field"><label for="tmDesc">Description</label><input id="tmDesc" name="description" placeholder="Short summary for students"></div>' +
          '<div><button class="btn primary" type="submit"' + (state.busy || !activeSubjectId ? ' disabled' : '') + '>Upload to Study Materials</button></div>' +
        '</form>' +
      '</div>' +
      '<div class="diary-card"><div class="diary-card-head"><h3>Uploaded Study Materials</h3></div>' +
        (d.studyMaterials.length ? '<div class="diary-item-list">' + d.studyMaterials.map(function (m) {
          return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(m.title) + '</strong><div><a class="diary-btn-sm secondary" href="' + esc(m.file_url) + '" target="_blank" rel="noopener">Open (' + esc(m.file_name) + ')</a> <button class="diary-btn-sm danger" type="button" data-delete-table="study_materials" data-delete-id="' + esc(m.id) + '">Delete</button></div></div><span class="diary-subtext">' + esc(classLabel(clsMap[m.class_id])) + ' · ' + esc(subjMap[m.subject_id] ? subjMap[m.subject_id].subject_name : 'Subject') + '</span></div>';
        }).join('') + '</div>' : '<div class="diary-empty">No study materials uploaded yet.</div>') +
      '</div>';
    }

    if (tab === 't-marks') {
      var examId = state.filters.examId || (d.exams[0] ? d.exams[0].id : '');
      var classStu = d.students.filter(function (s) { return s.class_id === activeClassId; });
      var existingRes = {};
      d.examResults.forEach(function (r) {
        if (r.exam_id === examId && r.class_id === activeClassId && r.subject_id === activeSubjectId) {
          existingRes[r.student_id] = r;
        }
      });

      return '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Enter Examination Marks</h3></div>' +
        '<div class="diary-toolbar">' +
          '<select data-filter="examId">' + (d.exams.length ? d.exams.map(function (ex) { return '<option value="' + esc(ex.id) + '"' + (ex.id === examId ? ' selected' : '') + '>' + esc(ex.exam_name) + '</option>'; }).join('') : '<option value="">No Exams Created by Admin</option>') + '</select>' +
          '<select data-filter="classId">' + myClassIds.map(function (cid) { return '<option value="' + esc(cid) + '"' + (cid === activeClassId ? ' selected' : '') + '>' + esc(classLabel(clsMap[cid])) + '</option>'; }).join('') + '</select>' +
          '<select data-filter="subjectId">' + mySubjectsForClass.map(function (a) { var s = subjMap[a.subject_id]; return '<option value="' + esc(a.subject_id) + '"' + (a.subject_id === activeSubjectId ? ' selected' : '') + '>' + esc(s ? s.subject_name : 'Subject') + '</option>'; }).join('') + '</select>' +
        '</div>' +
        (examId && classStu.length && activeSubjectId ? (
          '<form id="teacherMarksForm" data-exam-id="' + esc(examId) + '" data-class-id="' + esc(activeClassId) + '" data-subject-id="' + esc(activeSubjectId) + '">' +
            '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Roll</th><th>Student</th><th>Marks Obtained</th><th>Max Marks</th><th>Remarks</th></tr></thead><tbody>' +
            classStu.map(function (s) {
              var cur = existingRes[s.id];
              return '<tr><td>' + esc(s.roll_no) + '</td><td>' + esc(s.student_name) + '</td>' +
                '<td><input type="number" step="0.5" min="0" name="marks_' + esc(s.id) + '" data-student-id="' + esc(s.id) + '" value="' + esc(cur ? cur.marks_obtained : '') + '" style="width:95px;padding:7px;border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink)"></td>' +
                '<td><input type="number" step="1" min="1" name="max_' + esc(s.id) + '" value="' + esc(cur ? cur.max_marks : 100) + '" style="width:85px;padding:7px;border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink)"></td>' +
                '<td><input type="text" name="rem_' + esc(s.id) + '" value="' + esc(cur ? cur.remarks : '') + '" placeholder="Teacher remark" style="width:160px;padding:7px;border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink)"></td></tr>';
            }).join('') +
            '</tbody></table></div>' +
            '<div style="margin-top:14px"><button class="btn primary" type="submit">Save Subject Marks</button></div>' +
          '</form>'
        ) : '<div class="diary-empty">Select an exam created by Admin along with an assigned class &amp; subject that has enrolled students.</div>') +
      '</div>';
    }

    if (tab === 't-students') {
      var list = d.students.filter(function (s) {
        if (activeClassId && s.class_id !== activeClassId) return false;
        if (state.filters.search && (s.student_name + ' ' + s.admission_no + ' ' + s.roll_no).toLowerCase().indexOf(state.filters.search.toLowerCase()) === -1) return false;
        return true;
      });
      return '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Assigned Class Students &amp; Performance</h3></div>' +
        '<div class="diary-toolbar">' +
          '<input class="grow" type="search" data-filter="search" placeholder="Search student name or admission no…" value="' + esc(state.filters.search) + '">' +
          '<select data-filter="classId">' + myClassIds.map(function (cid) { return '<option value="' + esc(cid) + '"' + (cid === activeClassId ? ' selected' : '') + '>' + esc(classLabel(clsMap[cid])) + '</option>'; }).join('') + '</select>' +
        '</div>' +
        (list.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Roll</th><th>Student Name</th><th>Admission No.</th><th>Parent Contact</th><th>Recorded Marks Avg</th></tr></thead><tbody>' +
          list.map(function (s) {
            var res = d.examResults.filter(function (r) { return r.student_id === s.id; });
            var avg = '—';
            if (res.length) {
              var obt = res.reduce(function (a, r) { return a + Number(r.marks_obtained || 0); }, 0);
              var mx = res.reduce(function (a, r) { return a + Number(r.max_marks || 100); }, 0);
              avg = mx > 0 ? ((obt / mx) * 100).toFixed(1) + '%' : '—';
            }
            return '<tr><td>' + esc(s.roll_no) + '</td><td>' + esc(s.student_name) + '</td><td>' + esc(s.admission_no) + '</td><td>' + esc(s.parent_name + (s.parent_phone ? ' (' + s.parent_phone + ')' : '')) + '</td><td><span class="diary-badge">' + esc(avg) + '</span></td></tr>';
          }).join('') +
        '</tbody></table></div>' : '<div class="diary-empty">No students found in your assigned class.</div>') +
      '</div>';
    }

    // t-notices: Class Notice, Parent Communication, Academic Calendar
    return '<div class="diary-grid-2">' +
      '<div class="diary-card"><div class="diary-card-head"><h3>Publish Class Notice</h3></div>' +
        '<form class="diary-form" id="teacherNoticeForm" data-class-id="' + esc(activeClassId) + '">' +
          '<div class="field"><label for="tnClass">Assigned Class</label><select id="tnClass" name="class_id">' + myClassIds.map(function (cid) { return '<option value="' + esc(cid) + '"' + (cid === activeClassId ? ' selected' : '') + '>' + esc(classLabel(clsMap[cid])) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label for="tnTitle">Notice Title</label><input id="tnTitle" name="title" required></div>' +
          '<div class="field"><label for="tnDesc">Description</label><textarea id="tnDesc" name="description" rows="2" required></textarea></div>' +
          '<button class="btn primary" type="submit">Publish Class Notice</button>' +
        '</form>' +
        '<div class="diary-card-head" style="margin-top:18px"><h3>School &amp; Academic Calendar</h3></div>' +
        '<div class="diary-item-list">' +
          d.holidays.map(function (h) { return '<div class="diary-item"><strong>Holiday: ' + esc(h.title) + '</strong><span class="diary-badge gold">' + esc(fmtDate(h.holiday_date)) + '</span></div>'; }).join('') +
          d.academicEvents.map(function (ev) { return '<div class="diary-item"><strong>' + esc(ev.event_type + ': ' + ev.title) + '</strong><span class="diary-badge">' + esc(fmtDate(ev.event_date)) + '</span></div>'; }).join('') +
        '</div>' +
      '</div>' +
      '<div class="diary-card"><div class="diary-card-head"><h3>Parent Communication &amp; Feedback</h3></div>' +
        '<form class="diary-form" id="directMessageForm" style="margin-bottom:14px">' +
          '<div class="field"><label for="tmRecipClass">Message Whole Assigned Class</label><select id="tmRecipClass" name="class_id">' + myClassIds.map(function (cid) { return '<option value="' + esc(cid) + '">' + esc(classLabel(clsMap[cid])) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label for="tmSub">Subject</label><input id="tmSub" name="subject" required></div>' +
          '<div class="field"><label for="tmBody">Message</label><textarea id="tmBody" name="body" rows="2" required></textarea></div>' +
          '<button class="diary-btn-sm" type="submit">Send Class Message</button>' +
        '</form>' +
        (d.parentFeedback.length ? '<div class="diary-item-list">' + d.parentFeedback.map(function (fb) {
          var p = profMap[fb.profile_id];
          return '<form class="feedback-reply-form diary-item" data-fb-id="' + esc(fb.id) + '">' +
            '<div class="diary-item-top"><strong>' + esc(fb.topic) + '</strong><span class="diary-badge">' + esc(p ? p.full_name : 'Parent/Student') + '</span></div>' +
            '<div>' + esc(fb.message) + '</div>' +
            '<input type="text" name="admin_reply" placeholder="Reply to parent/student…" value="' + esc(fb.admin_reply || '') + '" style="padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--white);color:var(--ink)">' +
            '<button class="diary-btn-sm" type="submit">Save Reply</button>' +
          '</form>';
        }).join('') + '</div>' : '<div class="diary-empty">No parent feedback messages yet.</div>') +
      '</div>' +
    '</div>';
  }

  // ==================== ADMIN DASHBOARD ====================
  function renderAdminTab(tab) {
    var d = state.data;
    var clsMap = mapById(d.classes);
    var subjMap = mapById(d.subjects);
    var teachMap = mapById(d.teachers);
    var stuMap = mapById(d.students);
    var profMap = mapById(d.profiles);

    if (tab === 'a-overview') {
      var paidFees = d.fees.filter(function (f) { return f.status === 'Paid'; }).reduce(function (a, f) { return a + Number(f.amount || 0); }, 0);
      var openFb = d.parentFeedback.filter(function (f) { return f.status === 'Open'; }).length;
      return '<div class="diary-kpi-grid">' +
          '<div class="diary-kpi"><div class="label">Total Students</div><div class="value">' + esc(d.students.length) + '</div><div class="sub">' + esc(d.profiles.filter(function (p) { return p.role === 'student'; }).length + ' student logins') + '</div></div>' +
          '<div class="diary-kpi"><div class="label">Total Teachers</div><div class="value">' + esc(d.teachers.length) + '</div><div class="sub">' + esc(d.teacherAssignments.length + ' subject mappings') + '</div></div>' +
          '<div class="diary-kpi gold"><div class="label">Total Classes</div><div class="value">' + esc(d.classes.length) + '</div><div class="sub">' + esc(d.subjects.length + ' active subjects') + '</div></div>' +
          '<div class="diary-kpi coral"><div class="label">Notices / Fees Paid</div><div class="value">₹' + esc(paidFees) + '</div><div class="sub">' + esc(d.notices.length + ' notices · ' + openFb + ' open feedback') + '</div></div>' +
        '</div>' +
        '<div class="diary-card">' +
          '<div class="diary-card-head"><h3>School Reports &amp; Analytics</h3><button class="diary-btn-sm secondary no-print" type="button" data-action="print-report">Print School Summary</button></div>' +
          '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Class</th><th>Enrolled Students</th><th>Assigned Teachers</th><th>Diary Entries</th><th>Homework</th></tr></thead><tbody>' +
            (d.classes.length ? d.classes.map(function (c) {
              var sCount = d.students.filter(function (s) { return s.class_id === c.id; }).length;
              var tSet = {};
              d.teacherAssignments.forEach(function (a) { if (a.class_id === c.id) tSet[a.teacher_id] = true; });
              var dCount = d.dailyDiary.filter(function (x) { return x.class_id === c.id; }).length;
              var hCount = d.homework.filter(function (x) { return x.class_id === c.id; }).length;
              return '<tr><td><strong>' + esc(classLabel(c)) + '</strong></td><td>' + sCount + '</td><td>' + Object.keys(tSet).length + '</td><td>' + dCount + '</td><td>' + hCount + '</td></tr>';
            }).join('') : '<tr><td colspan="5">Add classes in Academics Management to view class-wise analytics.</td></tr>') +
          '</tbody></table></div>' +
        '</div>';
    }

    if (tab === 'a-users') {
      var listedAdmins = d.profiles.filter(function (p) { return p.role === 'admin'; });
      var pendingAdmins = d.profiles.filter(function (p) { return p.admin_request_status === 'pending' && p.role !== 'admin'; });
      return '<div class="diary-grid-2">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Listed Portal Admins (' + listedAdmins.length + ')</h3></div>' +
          (listedAdmins.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Admin Name</th><th>Gmail / Email</th><th>Verification</th><th>Status</th></tr></thead><tbody>' +
            listedAdmins.map(function (adm) {
              return '<tr><td><strong>' + esc(adm.full_name) + '</strong></td><td>' + esc(adm.email) + '</td><td><span class="diary-badge ' + (adm.email_verified ? '' : 'gold') + '">' + (adm.email_verified ? 'Gmail Verified' : 'Local / Direct') + '</span></td><td><span class="diary-badge">' + (adm.is_active ? 'Active' : 'Disabled') + '</span></td></tr>';
            }).join('') +
          '</tbody></table></div>' : '<div class="diary-empty">No admin accounts listed yet.</div>') +
          '<div class="diary-card-head" style="margin-top:18px"><h3>Pending Admin Access Requests (' + pendingAdmins.length + ')</h3></div>' +
          (pendingAdmins.length ? '<div class="diary-item-list">' + pendingAdmins.map(function (req) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(req.full_name + ' (' + req.email + ')') + '</strong><span class="diary-badge ' + (req.email_verified ? '' : 'gold') + '">' + (req.email_verified ? 'Gmail Verified' : 'Pending Email Verify') + '</span></div>' +
              '<div style="display:flex;gap:8px"><button class="diary-btn-sm" type="button" data-approve-admin="' + esc(req.id) + '" data-approve-val="true">Approve as Admin</button><button class="diary-btn-sm danger" type="button" data-approve-admin="' + esc(req.id) + '" data-approve-val="false">Reject</button></div>' +
            '</div>';
          }).join('') + '</div>' : '<div class="diary-empty">No pending Admin access requests right now.</div>') +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>School Admin Invite Codes</h3></div>' +
          '<p class="diary-subtext" style="margin-bottom:12px">Share an Invite Code with trusted staff. After verifying their Gmail account, entering this code promotes them to Admin and lists them automatically.</p>' +
          '<form class="diary-form" id="adminGenerateInviteForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row-3">' +
              '<div class="field"><label for="invCode">Invite Code (or leave auto)</label><input id="invCode" name="invite_code" placeholder="SVM-ADM-' + Math.floor(1000 + Math.random() * 9000) + '"></div>' +
              '<div class="field"><label for="invLabel">Label</label><input id="invLabel" name="label" value="Office / Staff Admin"></div>' +
              '<div class="field"><label for="invMax">Max Uses</label><input id="invMax" name="max_uses" type="number" min="1" max="50" value="5"></div>' +
            '</div>' +
            '<button class="diary-btn-sm" type="submit">Generate Admin Invite Code</button>' +
          '</form>' +
          (d.adminInvites.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Code</th><th>Label</th><th>Uses</th><th>Action</th></tr></thead><tbody>' +
            d.adminInvites.map(function (inv) {
              return '<tr><td><strong>' + esc(inv.invite_code) + '</strong></td><td>' + esc(inv.label) + '</td><td>' + esc(inv.uses_count + ' / ' + inv.max_uses) + '</td><td><button class="diary-btn-sm danger" type="button" data-delete-table="admin_invites" data-delete-id="' + esc(inv.id) + '">Revoke</button></td></tr>';
            }).join('') +
          '</tbody></table></div>' : '<div class="diary-empty">No Admin Invite Codes generated yet.</div>') +
        '</div>' +
      '</div>' +
      '<div class="diary-card">' +
        '<div class="diary-card-head"><h3>Create User Account (Auth + Profile + Role Link)</h3></div>' +
        '<p class="diary-subtext" style="margin-bottom:12px">Note: If Supabase Auth "Confirm email" is turned on in your Supabase Dashboard, have the user confirm their email first, or disable "Confirm email" for instant Admin onboarding.</p>' +
        '<form class="diary-form" id="adminCreateUserForm">' +
          '<div class="diary-form-row-3">' +
            '<div class="field"><label for="acuName">Full Name</label><input id="acuName" name="full_name" required></div>' +
            '<div class="field"><label for="acuEmail">Email</label><input id="acuEmail" name="email" type="email" required></div>' +
            '<div class="field"><label for="acuPass">Initial Password</label><input id="acuPass" name="password" type="password" minlength="6" required></div>' +
          '</div>' +
          '<div class="diary-form-row-3">' +
            '<div class="field"><label for="acuRole">Role</label><select id="acuRole" name="role"><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option></select></div>' +
            '<div class="field"><label for="acuCode">Admission No. / Employee Code</label><input id="acuCode" name="code" placeholder="SVM-STU-001 or SVM-TCH-01"></div>' +
            '<div class="field"><label for="acuClass">Student Class / Teacher Dept</label><select id="acuClass" name="class_id"><option value="">None / Teacher</option>' + d.classes.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(classLabel(c)) + '</option>'; }).join('') + '</select></div>' +
          '</div>' +
          '<div><button class="btn primary" type="submit"' + (state.busy ? ' disabled' : '') + '>Create Account &amp; Profile</button></div>' +
        '</form>' +
      '</div>' +
      '<div class="diary-grid-2">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Student Management</h3></div>' +
          '<form class="diary-form" id="adminStudentForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row"><div class="field"><label for="asName">Student Name</label><input id="asName" name="student_name" required></div><div class="field"><label for="asAdm">Admission No.</label><input id="asAdm" name="admission_no" required></div></div>' +
            '<div class="diary-form-row-3"><div class="field"><label for="asRoll">Roll No.</label><input id="asRoll" name="roll_no" required></div>' +
              '<div class="field"><label for="asCls">Class</label><select id="asCls" name="class_id" required><option value="">Select Class</option>' + d.classes.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(classLabel(c)) + '</option>'; }).join('') + '</select></div>' +
              '<div class="field"><label for="asProf">Link Login Profile</label><select id="asProf" name="profile_id"><option value="">Optional (Link later)</option>' + d.profiles.filter(function (p) { return p.role === 'student'; }).map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.full_name + ' (' + p.email + ')') + '</option>'; }).join('') + '</select></div>' +
            '</div>' +
            '<div class="diary-form-row"><div class="field"><label for="asPName">Parent Name</label><input id="asPName" name="parent_name"></div><div class="field"><label for="asPPhone">Parent Phone</label><input id="asPPhone" name="parent_phone"></div></div>' +
            '<button class="diary-btn-sm" type="submit">Add Student</button>' +
          '</form>' +
          (d.students.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Adm / Roll</th><th>Name</th><th>Class</th><th>Action</th></tr></thead><tbody>' +
            d.students.map(function (s) {
              return '<tr><td>' + esc(s.admission_no + ' / ' + s.roll_no) + '</td><td>' + esc(s.student_name) + '</td><td>' + esc(classLabel(clsMap[s.class_id])) + '</td><td><button class="diary-btn-sm danger" type="button" data-delete-table="students" data-delete-id="' + esc(s.id) + '">Remove</button></td></tr>';
            }).join('') +
          '</tbody></table></div>' : '<div class="diary-empty">No students added yet.</div>') +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Teacher Management</h3></div>' +
          '<form class="diary-form" id="adminTeacherForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row"><div class="field"><label for="atName">Teacher Name</label><input id="atName" name="teacher_name" required></div><div class="field"><label for="atCode">Employee Code</label><input id="atCode" name="employee_code" required></div></div>' +
            '<div class="diary-form-row-3"><div class="field"><label for="atDept">Department</label><input id="atDept" name="department" placeholder="Mathematics / Science"></div><div class="field"><label for="atDesig">Designation</label><input id="atDesig" name="designation" value="Teacher"></div>' +
              '<div class="field"><label for="atProf">Link Login Profile</label><select id="atProf" name="profile_id"><option value="">Optional (Link later)</option>' + d.profiles.filter(function (p) { return p.role === 'teacher'; }).map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.full_name + ' (' + p.email + ')') + '</option>'; }).join('') + '</select></div>' +
            '</div>' +
            '<button class="diary-btn-sm" type="submit">Add Teacher</button>' +
          '</form>' +
          (d.teachers.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Code</th><th>Teacher</th><th>Dept</th><th>Action</th></tr></thead><tbody>' +
            d.teachers.map(function (t) {
              return '<tr><td>' + esc(t.employee_code) + '</td><td>' + esc(t.teacher_name) + '</td><td>' + esc(t.department || t.designation) + '</td><td><button class="diary-btn-sm danger" type="button" data-delete-table="teachers" data-delete-id="' + esc(t.id) + '">Remove</button></td></tr>';
            }).join('') +
          '</tbody></table></div>' : '<div class="diary-empty">No teachers added yet.</div>') +
        '</div>' +
      '</div>' +
      '<div class="diary-card"><div class="diary-card-head"><h3>User Account Roles &amp; Activation</h3></div>' +
        '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Update</th></tr></thead><tbody>' +
          d.profiles.map(function (p) {
            return '<tr><td>' + esc(p.full_name) + '</td><td>' + esc(p.email) + '</td><td>' +
              '<form class="admin-profile-form" data-profile-id="' + esc(p.id) + '" style="display:flex;gap:6px;align-items:center">' +
                '<select name="role" style="padding:6px;border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink)">' +
                  ['student', 'teacher', 'admin'].map(function (r) { return '<option value="' + r + '"' + (p.role === r ? ' selected' : '') + '>' + r + '</option>'; }).join('') +
                '</select></td><td>' +
                '<select name="is_active" style="padding:6px;border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--ink)">' +
                  '<option value="true"' + (p.is_active ? ' selected' : '') + '>Active</option><option value="false"' + (!p.is_active ? ' selected' : '') + '>Disabled</option>' +
                '</select></td><td>' +
                '<button class="diary-btn-sm" type="submit">Save</button></form></td></tr>';
          }).join('') +
        '</tbody></table></div>' +
      '</div>';
    }

    if (tab === 'a-academics') {
      return '<div class="diary-grid-2">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Class &amp; Section Management</h3></div>' +
          '<form class="diary-form" id="adminClassForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row-3"><div class="field"><label for="acName">Class</label><input id="acName" name="class_name" required placeholder="Class 10"></div><div class="field"><label for="acSec">Section</label><input id="acSec" name="section" value="A" required></div><div class="field"><label for="acRoom">Room No.</label><input id="acRoom" name="room_no" placeholder="101"></div></div>' +
            '<button class="diary-btn-sm" type="submit">Add Class</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.classes.map(function (c) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(classLabel(c) + (c.room_no ? ' (Room ' + c.room_no + ')' : '')) + '</strong><button class="diary-btn-sm danger" type="button" data-delete-table="classes" data-delete-id="' + esc(c.id) + '">Delete</button></div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Subject Management</h3></div>' +
          '<form class="diary-form" id="adminSubjectForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row"><div class="field"><label for="asubName">Subject Name</label><input id="asubName" name="subject_name" required placeholder="Mathematics"></div><div class="field"><label for="asubCode">Subject Code</label><input id="asubCode" name="subject_code" required placeholder="MATH-10"></div></div>' +
            '<button class="diary-btn-sm" type="submit">Add Subject</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.subjects.map(function (s) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(s.subject_name + ' (' + s.subject_code + ')') + '</strong><button class="diary-btn-sm danger" type="button" data-delete-table="subjects" data-delete-id="' + esc(s.id) + '">Delete</button></div></div>';
          }).join('') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="diary-grid-2">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Teacher Assignments</h3></div>' +
          '<form class="diary-form" id="adminAssignForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row-3">' +
              '<div class="field"><label>Teacher</label><select name="teacher_id" required><option value="">Select</option>' + d.teachers.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.teacher_name) + '</option>'; }).join('') + '</select></div>' +
              '<div class="field"><label>Class</label><select name="class_id" required><option value="">Select</option>' + d.classes.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(classLabel(c)) + '</option>'; }).join('') + '</select></div>' +
              '<div class="field"><label>Subject</label><select name="subject_id" required><option value="">Select</option>' + d.subjects.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.subject_name) + '</option>'; }).join('') + '</select></div>' +
            '</div>' +
            '<label style="display:flex;align-items:center;gap:8px;font-size:0.9rem"><input type="checkbox" name="is_class_teacher"> Mark as Class Teacher</label>' +
            '<button class="diary-btn-sm" type="submit">Assign Teacher</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.teacherAssignments.map(function (a) {
            return '<div class="diary-item"><div class="diary-item-top"><span><strong>' + esc(teachMap[a.teacher_id] ? teachMap[a.teacher_id].teacher_name : 'Teacher') + '</strong> → ' + esc(classLabel(clsMap[a.class_id])) + ' · ' + esc(subjMap[a.subject_id] ? subjMap[a.subject_id].subject_name : 'Subject') + '</span><button class="diary-btn-sm danger" type="button" data-delete-table="teacher_assignments" data-delete-id="' + esc(a.id) + '">Remove</button></div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Timetable Management</h3></div>' +
          '<form class="diary-form" id="adminTimetableForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row-3">' +
              '<div class="field"><label>Class</label><select name="class_id" required>' + d.classes.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(classLabel(c)) + '</option>'; }).join('') + '</select></div>' +
              '<div class="field"><label>Day</label><select name="day_of_week">' + ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></div>' +
              '<div class="field"><label>Period No.</label><input type="number" name="period_no" min="1" max="10" value="1" required></div>' +
            '</div>' +
            '<div class="diary-form-row-3">' +
              '<div class="field"><label>Time Slot</label><input name="time_slot" required placeholder="08:00 - 08:45 AM"></div>' +
              '<div class="field"><label>Subject</label><select name="subject_id">' + d.subjects.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.subject_name) + '</option>'; }).join('') + '</select></div>' +
              '<div class="field"><label>Teacher</label><select name="teacher_id">' + d.teachers.map(function (t) { return '<option value="' + esc(t.id) + '">' + esc(t.teacher_name) + '</option>'; }).join('') + '</select></div>' +
            '</div>' +
            '<button class="diary-btn-sm" type="submit">Add Timetable Slot</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.timetables.slice(0, 20).map(function (t) {
            return '<div class="diary-item"><div class="diary-item-top"><span>' + esc(classLabel(clsMap[t.class_id])) + ' · ' + esc(t.day_of_week) + ' P' + esc(t.period_no) + ' (' + esc(t.time_slot) + ') — ' + esc(subjMap[t.subject_id] ? subjMap[t.subject_id].subject_name : '—') + '</span><button class="diary-btn-sm danger" type="button" data-delete-table="timetables" data-delete-id="' + esc(t.id) + '">Delete</button></div></div>';
          }).join('') + '</div>' +
        '</div>' +
      '</div>';
    }

    if (tab === 'a-diary') {
      return '<div class="diary-grid-2">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Daily Diary Oversight (' + esc(d.dailyDiary.length) + ')</h3></div>' +
          (d.dailyDiary.length ? '<div class="diary-item-list">' + d.dailyDiary.slice(0, 20).map(function (e) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(classLabel(clsMap[e.class_id])) + ' · ' + esc(subjMap[e.subject_id] ? subjMap[e.subject_id].subject_name : 'General') + '</strong><div><span class="diary-badge muted">' + esc(fmtDate(e.diary_date)) + '</span> <button class="diary-btn-sm danger" type="button" data-delete-table="daily_diary" data-delete-id="' + esc(e.id) + '">Delete</button></div></div><div>' + esc(e.classwork) + '</div></div>';
          }).join('') + '</div>' : '<div class="diary-empty">No diary entries yet.</div>') +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Homework &amp; Attendance Oversight</h3></div>' +
          (d.homework.length ? '<div class="diary-item-list">' + d.homework.slice(0, 15).map(function (h) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(h.title) + ' (' + esc(classLabel(clsMap[h.class_id])) + ')</strong><button class="diary-btn-sm danger" type="button" data-delete-table="homework" data-delete-id="' + esc(h.id) + '">Delete</button></div><span class="diary-subtext">Due: ' + esc(fmtDate(h.due_date)) + ' · ' + esc(h.description) + '</span></div>';
          }).join('') + '</div>' : '<div class="diary-empty">No homework posted yet.</div>') +
          '<div class="diary-card-head" style="margin-top:16px"><h3>Recent Student Attendance (' + esc(d.attendance.length) + ')</h3></div>' +
          (d.attendance.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Date</th><th>Student</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
            d.attendance.slice(0, 15).map(function (a) {
              return '<tr><td>' + esc(fmtDate(a.attendance_date)) + '</td><td>' + esc(stuMap[a.student_id] ? stuMap[a.student_id].student_name : 'Student') + '</td><td>' + esc(a.status) + '</td><td><button class="diary-btn-sm danger" type="button" data-delete-table="student_attendance" data-delete-id="' + esc(a.id) + '">Delete</button></td></tr>';
            }).join('') +
          '</tbody></table></div>' : '<div class="diary-empty">No attendance records marked yet.</div>') +
        '</div>' +
      '</div>';
    }

    if (tab === 'a-exams') {
      return '<div class="diary-grid-2">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Examination Management</h3></div>' +
          '<form class="diary-form" id="adminExamForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row-3"><div class="field"><label>Exam Name</label><input name="exam_name" required placeholder="Mid-Term Examination"></div><div class="field"><label>Start Date</label><input type="date" name="start_date"></div><div class="field"><label>End Date</label><input type="date" name="end_date"></div></div>' +
            '<label style="display:flex;align-items:center;gap:8px;font-size:0.9rem"><input type="checkbox" name="is_published" checked> Publish Exam &amp; Results</label>' +
            '<button class="diary-btn-sm" type="submit">Create Examination</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.exams.map(function (ex) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(ex.exam_name + ' (' + ex.academic_session + ')') + '</strong><div><span class="diary-badge">' + (ex.is_published ? 'Published' : 'Draft') + '</span> <button class="diary-btn-sm danger" type="button" data-delete-table="exams" data-delete-id="' + esc(ex.id) + '">Delete</button></div></div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Exam Timetable Schedule</h3></div>' +
          '<form class="diary-form" id="adminExamSchedForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row-3">' +
              '<div class="field"><label>Exam</label><select name="exam_id" required>' + d.exams.map(function (e) { return '<option value="' + esc(e.id) + '">' + esc(e.exam_name) + '</option>'; }).join('') + '</select></div>' +
              '<div class="field"><label>Class</label><select name="class_id" required>' + d.classes.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(classLabel(c)) + '</option>'; }).join('') + '</select></div>' +
              '<div class="field"><label>Subject</label><select name="subject_id" required>' + d.subjects.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.subject_name) + '</option>'; }).join('') + '</select></div>' +
            '</div>' +
            '<div class="diary-form-row-3">' +
              '<div class="field"><label>Exam Date</label><input type="date" name="exam_date" required></div>' +
              '<div class="field"><label>Time Slot</label><input name="time_slot" required placeholder="09:00 - 12:00 PM"></div>' +
              '<div class="field"><label>Room No.</label><input name="room_no" placeholder="Hall A"></div>' +
            '</div>' +
            '<button class="diary-btn-sm" type="submit">Add Exam Slot</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.examSchedules.map(function (es) {
            return '<div class="diary-item"><div class="diary-item-top"><span>' + esc(classLabel(clsMap[es.class_id])) + ' · ' + esc(subjMap[es.subject_id] ? subjMap[es.subject_id].subject_name : 'Subject') + ' · ' + esc(fmtDate(es.exam_date)) + '</span><button class="diary-btn-sm danger" type="button" data-delete-table="exam_schedules" data-delete-id="' + esc(es.id) + '">Delete</button></div></div>';
          }).join('') + '</div>' +
        '</div>' +
      '</div>';
    }

    if (tab === 'a-comms') {
      return '<div class="diary-card"><div class="diary-card-head"><h3>School Notice Board Management</h3></div>' +
          '<form class="diary-form" id="adminNoticeForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row-3"><div class="field"><label>Notice Title</label><input name="title" required></div>' +
              '<div class="field"><label>Category</label><select name="category"><option>General</option><option>Important</option><option>Holiday</option><option>Emergency</option><option>Event</option><option>Class</option></select></div>' +
              '<div class="field"><label>Class Scope</label><select name="class_id"><option value="">All School</option>' + d.classes.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(classLabel(c)) + '</option>'; }).join('') + '</select></div></div>' +
            '<div class="diary-form-row"><div class="field"><label>Publish Date</label><input type="date" name="publish_date" value="' + esc(todayIso()) + '" required></div><div class="field"><label>Description</label><input name="description" required></div></div>' +
            '<button class="diary-btn-sm" type="submit">Publish Notice</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.notices.map(function (n) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(n.title) + '</strong><div><span class="diary-badge">' + esc(n.category) + ' · ' + esc(fmtDate(n.publish_date)) + '</span> <button class="diary-btn-sm danger" type="button" data-delete-table="notices" data-delete-id="' + esc(n.id) + '">Delete</button></div></div><div>' + esc(n.description) + '</div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="diary-grid-3">' +
          '<div class="diary-card"><div class="diary-card-head"><h3>Holiday Management</h3></div>' +
            '<form class="diary-form" id="adminHolidayForm" style="margin-bottom:12px">' +
              '<div class="field"><label>Holiday Title</label><input name="title" required></div>' +
              '<div class="field"><label>Date</label><input type="date" name="holiday_date" required></div>' +
              '<div class="field"><label>Note</label><input name="description"></div>' +
              '<button class="diary-btn-sm" type="submit">Add Holiday</button>' +
            '</form>' +
            d.holidays.map(function (h) { return '<div class="diary-item" style="margin-bottom:8px"><div class="diary-item-top"><strong>' + esc(h.title) + '</strong><button class="diary-btn-sm danger" type="button" data-delete-table="holidays" data-delete-id="' + esc(h.id) + '">×</button></div><span class="diary-subtext">' + esc(fmtDate(h.holiday_date)) + '</span></div>'; }).join('') +
          '</div>' +
          '<div class="diary-card"><div class="diary-card-head"><h3>Event Management</h3></div>' +
            '<form class="diary-form" id="adminEventForm" style="margin-bottom:12px">' +
              '<div class="field"><label>Event Title</label><input name="title" required></div>' +
              '<div class="field"><label>Type</label><select name="event_type"><option>Function</option><option>Sports</option><option>Competition</option><option>Meeting</option><option>Exam</option><option>Other</option></select></div>' +
              '<div class="field"><label>Date</label><input type="date" name="event_date" required></div>' +
              '<button class="diary-btn-sm" type="submit">Add Event</button>' +
            '</form>' +
            d.academicEvents.map(function (ev) { return '<div class="diary-item" style="margin-bottom:8px"><div class="diary-item-top"><strong>' + esc(ev.title) + '</strong><button class="diary-btn-sm danger" type="button" data-delete-table="academic_events" data-delete-id="' + esc(ev.id) + '">×</button></div><span class="diary-subtext">' + esc(ev.event_type + ' · ' + fmtDate(ev.event_date)) + '</span></div>'; }).join('') +
          '</div>' +
          '<div class="diary-card"><div class="diary-card-head"><h3>Birthday Management</h3></div>' +
            '<form class="diary-form" id="adminBirthdayForm" style="margin-bottom:12px">' +
              '<div class="field"><label>Name</label><input name="person_name" required></div>' +
              '<div class="field"><label>Role / Class</label><input name="class_label" placeholder="Class 8-A / Teacher"></div>' +
              '<div class="field"><label>Birth Date</label><input type="date" name="birth_date" required></div>' +
              '<button class="diary-btn-sm" type="submit">Add Birthday</button>' +
            '</form>' +
            d.birthdays.map(function (b) { return '<div class="diary-item" style="margin-bottom:8px"><div class="diary-item-top"><strong>' + esc(b.person_name) + '</strong><button class="diary-btn-sm danger" type="button" data-delete-table="birthdays" data-delete-id="' + esc(b.id) + '">×</button></div><span class="diary-subtext">' + esc(b.class_label + ' · ' + fmtDate(b.birth_date)) + '</span></div>'; }).join('') +
          '</div>' +
        '</div>';
    }

    if (tab === 'a-resources') {
      return '<div class="diary-grid-2">' +
        '<div class="diary-card"><div class="diary-card-head"><h3>School Gallery Management</h3></div>' +
          '<form class="diary-form" id="adminGalleryForm" style="margin-bottom:14px">' +
            '<div class="field"><label>Photo Title</label><input name="title" required></div>' +
            '<div class="diary-form-row"><div class="field"><label>Category</label><input name="category" value="Campus"></div><div class="field"><label>Upload Image (or paste URL below)</label><input type="file" name="file" accept="image/*"></div></div>' +
            '<div class="field"><label>Image URL (optional if uploading file)</label><input name="image_url" placeholder="https://..."></div>' +
            '<button class="diary-btn-sm" type="submit">Add Gallery Item</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.galleryItems.map(function (g) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(g.title) + '</strong><button class="diary-btn-sm danger" type="button" data-delete-table="gallery_items" data-delete-id="' + esc(g.id) + '">Remove</button></div></div>';
          }).join('') + '</div>' +
        '</div>' +
        '<div class="diary-card"><div class="diary-card-head"><h3>Student Achievements &amp; Lost &amp; Found</h3></div>' +
          '<form class="diary-form" id="adminAchievementForm" style="margin-bottom:14px">' +
            '<div class="diary-form-row"><div class="field"><label>Student</label><select name="student_id" required>' + d.students.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.student_name) + '</option>'; }).join('') + '</select></div><div class="field"><label>Category</label><input name="category" value="Academic"></div></div>' +
            '<div class="field"><label>Achievement Title</label><input name="title" required></div>' +
            '<button class="diary-btn-sm" type="submit">Add Achievement</button>' +
          '</form>' +
          '<div class="diary-item-list">' + d.lostAndFound.map(function (lf) {
            return '<div class="diary-item"><div class="diary-item-top"><strong>' + esc(lf.item_name + ' (' + lf.status + ')') + '</strong><button class="diary-btn-sm danger" type="button" data-delete-table="lost_and_found" data-delete-id="' + esc(lf.id) + '">Delete</button></div><span class="diary-subtext">' + esc(lf.location_note) + '</span></div>';
          }).join('') + '</div>' +
        '</div>' +
      '</div>';
    }

    // a-finance: Fees, Parent Feedback, School Settings
    var ss = d.schoolSettings || {};
    return '<div class="diary-grid-2">' +
      '<div class="diary-card"><div class="diary-card-head"><h3>Fee Information Management</h3></div>' +
        '<form class="diary-form" id="adminFeeForm" style="margin-bottom:14px">' +
          '<div class="diary-form-row"><div class="field"><label>Student</label><select name="student_id" required>' + d.students.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.student_name + ' (' + s.admission_no + ')') + '</option>'; }).join('') + '</select></div><div class="field"><label>Term Label</label><input name="term_label" required placeholder="Q1 Tuition Fee 2026-27"></div></div>' +
          '<div class="diary-form-row-3"><div class="field"><label>Amount (₹)</label><input type="number" name="amount" required></div><div class="field"><label>Status</label><select name="status"><option>Pending</option><option>Paid</option><option>Partial</option></select></div><div class="field"><label>Receipt No.</label><input name="receipt_no"></div></div>' +
          '<button class="diary-btn-sm" type="submit">Save Fee Record</button>' +
        '</form>' +
        (d.fees.length ? '<div class="diary-table-wrap"><table class="diary-table"><thead><tr><th>Student</th><th>Term</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>' +
          d.fees.map(function (f) {
            return '<tr><td>' + esc(stuMap[f.student_id] ? stuMap[f.student_id].student_name : 'Student') + '</td><td>' + esc(f.term_label) + '</td><td>₹' + esc(f.amount) + '</td><td>' + esc(f.status) + '</td><td><button class="diary-btn-sm danger" type="button" data-delete-table="fee_records" data-delete-id="' + esc(f.id) + '">Delete</button></td></tr>';
          }).join('') +
        '</tbody></table></div>' : '<div class="diary-empty">No fee records yet.</div>') +
      '</div>' +
      '<div class="diary-card"><div class="diary-card-head"><h3>School Settings</h3></div>' +
        '<form class="diary-form" id="adminSettingsForm">' +
          '<div class="diary-form-row"><div class="field"><label>School Name</label><input name="school_name" value="' + esc(ss.school_name || 'Saraswati Vidya Mandir') + '" required></div><div class="field"><label>Platform Name</label><input name="platform_name" value="' + esc(ss.platform_name || 'SVM Digital Campus') + '" required></div></div>' +
          '<div class="field"><label>Address</label><input name="address" value="' + esc(ss.address || 'Birsa Dahar, Rourkela - 769012, Odisha') + '" required></div>' +
          '<div class="diary-form-row"><div class="field"><label>CBSE Affiliation No.</label><input name="affiliation_no" value="' + esc(ss.affiliation_no || '1530015') + '" required></div><div class="field"><label>Academic Session</label><input name="academic_session" value="' + esc(ss.academic_session || '2026-2027') + '" required></div></div>' +
          '<div class="diary-form-row"><div class="field"><label>Helpline</label><input name="helpline" value="' + esc(ss.helpline || '+91 7538-9971-69') + '"></div><div class="field"><label>Email</label><input name="email" value="' + esc(ss.email || 'svmrkl@gmail.com') + '"></div></div>' +
          '<button class="btn primary" type="submit">Update School Settings</button>' +
        '</form>' +
        (!isCloudMode() ? (
          '<div class="diary-card-head" style="margin-top:18px"><h3>Device Storage Backup &amp; Restore (.json)</h3></div>' +
          '<p class="diary-subtext" style="margin-bottom:10px">You are running in <strong>Built-in Device Mode</strong> (no external URL required). Export a backup to move records to another laptop/phone or restore anytime.</p>' +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">' +
            '<button class="diary-btn-sm" type="button" data-action="export-backup">Export Backup (.json)</button>' +
            '<label class="diary-btn-sm secondary" style="cursor:pointer">Import Backup (.json)<input type="file" id="importBackupInput" accept=".json,application/json" style="display:none"></label>' +
          '</div>'
        ) : '') +
        '<div class="diary-card-head" style="margin-top:18px"><h3>Parent Feedback &amp; Messages</h3></div>' +
        (d.parentFeedback.length ? '<div class="diary-item-list">' + d.parentFeedback.map(function (fb) {
          var p = profMap[fb.profile_id];
          return '<form class="feedback-reply-form diary-item" data-fb-id="' + esc(fb.id) + '">' +
            '<div class="diary-item-top"><strong>' + esc(fb.topic) + '</strong><span class="diary-badge">' + esc(p ? p.full_name : 'User') + '</span></div>' +
            '<div>' + esc(fb.message) + '</div>' +
            '<input type="text" name="admin_reply" placeholder="Reply…" value="' + esc(fb.admin_reply || '') + '" style="padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--white);color:var(--ink)">' +
            '<button class="diary-btn-sm" type="submit">Save Reply</button>' +
          '</form>';
        }).join('') + '</div>' : '<div class="diary-empty">No parent feedback submitted yet.</div>') +
      '</div>' +
    '</div>';
  }

  // ---- Main Render & Event Wiring ----
  function render() {
    renderStatusStrip();
    if (!rootEl) return;

    if (state.loading) {
      rootEl.innerHTML = '<div class="diary-card"><h2>Loading SVM Digital Campus…</h2><p class="diary-subtext">Syncing session and database state.</p></div>';
      return;
    }

    if (state.viewMode === 'setup') {
      rootEl.innerHTML = renderSetupScreen();
    } else if (!state.profile) {
      rootEl.innerHTML = renderAuthScreen();
    } else {
      rootEl.innerHTML = renderPortalShell();
    }
    bindEvents();
  }

  function formToObject(form) {
    var obj = {};
    var fd = new FormData(form);
    fd.forEach(function (val, key) {
      obj[key] = typeof val === 'string' ? val.trim() : val;
    });
    return obj;
  }

  async function runBusy(fn, successMsg) {
    state.busy = true;
    render();
    try {
      await fn();
      if (successMsg) notify(successMsg, 'success');
      if (state.profile) await refreshAllData();
    } catch (err) {
      notify(err && err.message ? err.message : 'Operation failed.', 'error');
    } finally {
      state.busy = false;
      render();
    }
  }

  function bindEvents() {
    if (!rootEl) return;

    // Header actions
    document.querySelectorAll('[data-action]').forEach(function (el) {
      el.onclick = function () {
        var act = el.getAttribute('data-action');
        if (act === 'open-setup') {
          state.viewMode = 'setup';
          render();
        } else if (act === 'back-from-setup') {
          state.viewMode = 'auto';
          render();
        } else if (act === 'clear-config') {
          global.SVM_SUPABASE_CONFIG.clear();
          global.SVMSupabase.saveSession(null);
          state.config = global.SVM_SUPABASE_CONFIG.load();
          state.user = null;
          state.profile = null;
          state.viewMode = 'auto';
          notify('Switched back to Built-in Device Mode (Zero URL required).', 'info');
          bootstrapApp();
          return;
        } else if (act === 'refresh-all') {
          runBusy(function () { return Promise.resolve(); }, 'Portal data refreshed.');
        } else if (act === 'export-backup') {
          var jsonStr = global.SVMLocalBackend.exportDbJson();
          var bBlob = new Blob([jsonStr], { type: 'application/json' });
          var bUrl = URL.createObjectURL(bBlob);
          var dl = document.createElement('a');
          dl.href = bUrl;
          dl.download = 'svm-digital-diary-backup-' + todayIso() + '.json';
          document.body.appendChild(dl);
          dl.click();
          dl.remove();
          setTimeout(function () { URL.revokeObjectURL(bUrl); }, 1500);
          notify('School database backup downloaded (.json).', 'success');
        } else if (act === 'sign-out') {
          getBackend().signOut().then(function () {
            state.user = null;
            state.profile = null;
            state.activeTab = '';
            state.pendingVerifyEmail = '';
            notify('Signed out of SVM Digital Campus.', 'info');
            render();
          });
        } else if (act === 'resend-verification') {
          if (!state.pendingVerifyEmail || !isCloudMode()) return;
          runBusy(function () {
            return global.SVMSupabase.resendVerificationEmail(state.pendingVerifyEmail);
          }, 'Verification link resent to ' + state.pendingVerifyEmail + '!');
        } else if (act === 'print-report') {
          if (typeof global.print === 'function') global.print();
        } else if (act === 'download-report-pdf') {
          downloadStudentReportCardPdf();
        } else if (act === 'mark-all-present') {
          document.querySelectorAll('.att-status-select').forEach(function (sel) { sel.value = 'Present'; });
        }
      };
    });

    // Auth tabs & Portal sidebar tabs
    rootEl.querySelectorAll('[data-auth-tab]').forEach(function (btn) {
      btn.onclick = function () {
        state.authTab = btn.getAttribute('data-auth-tab');
        state.banner = null;
        render();
      };
    });

    rootEl.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.onclick = function () {
        state.activeTab = btn.getAttribute('data-tab');
        state.banner = null;
        render();
      };
    });

    // Filters
    rootEl.querySelectorAll('[data-filter]').forEach(function (inp) {
      var key = inp.getAttribute('data-filter');
      var handler = function () {
        state.filters[key] = inp.value;
        render();
      };
      if (inp.type === 'search') inp.oninput = handler;
      else inp.onchange = handler;
    });

    // Generic delete buttons
    rootEl.querySelectorAll('[data-delete-table]').forEach(function (btn) {
      btn.onclick = function () {
        var table = btn.getAttribute('data-delete-table');
        var id = btn.getAttribute('data-delete-id');
        runBusy(function () {
          return getBackend().remove(table, { id: 'eq.' + id });
        }, 'Record deleted.');
      };
    });

    // Setup Form
    var setupForm = document.getElementById('setupForm');
    if (setupForm) {
      setupForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(setupForm);
        runBusy(async function () {
          state.config = global.SVM_SUPABASE_CONFIG.save(v.url, v.anonKey);
          await global.SVMSupabase.testConnection();
          state.hasAdmin = Boolean(await global.SVMSupabase.rpc('has_any_admin', {}).catch(function () { return false; }));
          state.viewMode = 'auto';
          state.authTab = state.hasAdmin ? 'signin' : 'bootstrap';
        }, 'Connected to SVM Supabase Backend successfully!');
      };
    }

    // Approve / Reject Pending Admin Request
    rootEl.querySelectorAll('[data-approve-admin]').forEach(function (btn) {
      btn.onclick = function () {
        var pid = btn.getAttribute('data-approve-admin');
        var approve = btn.getAttribute('data-approve-val') === 'true';
        runBusy(function () {
          return getBackend().rpc('approve_admin_request', { target_profile_id: pid, approve: approve });
        }, approve ? 'User approved and listed as Portal Admin!' : 'Admin request rejected.');
      };
    });

    // Generate Admin Invite Code
    var genInvForm = document.getElementById('adminGenerateInviteForm');
    if (genInvForm) {
      genInvForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(genInvForm);
        var finalCode = (v.invite_code || ('SVM-ADM-' + Math.floor(1000 + Math.random() * 9000))).toUpperCase();
        runBusy(function () {
          return getBackend().insert('admin_invites', {
            invite_code: finalCode,
            label: v.label || 'Office / Staff Admin',
            max_uses: Number(v.max_uses || 5),
            created_by: state.profile.id
          });
        }, 'Admin Invite Code created: ' + finalCode);
      };
    }

    // Redeem Admin Invite Code (from Profile)
    var redeemForm = document.getElementById('redeemAdminInviteForm');
    if (redeemForm) {
      redeemForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(redeemForm);
        runBusy(async function () {
          var updatedProf = await getBackend().rpc('redeem_admin_invite', { code_input: v.invite_code });
          state.profile = updatedProf;
          ensureDefaultTab();
        }, 'Invite code verified! Your Admin account is now active & listed.');
      };
    }

    // First-run Admin Bootstrap Form
    var bootForm = document.getElementById('bootstrapAdminForm');
    if (bootForm) {
      bootForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(bootForm);
        runBusy(async function () {
          var res = await getBackend().signUp(v.email, v.password, { full_name: v.full_name, admin_request_status: 'approved' });
          if (res.emailConfirmationRequired) {
            state.pendingVerifyEmail = v.email;
            state.authTab = 'signin';
            notify('Check your Gmail (' + v.email + ') and click the verification link! Once verified, your Primary Admin account activates automatically.', 'warn');
            return;
          }
          var prof = await getBackend().rpc('bootstrap_first_admin', {
            admin_full_name: v.full_name,
            admin_email: v.email
          });
          state.profile = prof;
          state.user = res.user;
          state.hasAdmin = true;
          state.pendingVerifyEmail = '';
          ensureDefaultTab();
          notify('Primary School Admin account verified & listed!', 'success');
        });
      };
    }

    // Sign In
    var signInForm = document.getElementById('signInForm');
    if (signInForm) {
      signInForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(signInForm);
        runBusy(async function () {
          var api = getBackend();
          var session = await api.signIn(v.email, v.password);
          state.user = session.user || await api.getUser();
          state.pendingVerifyEmail = '';
          var anyAdmin = await api.rpc('has_any_admin', {}).catch(function () { return true; });
          if (!anyAdmin && state.user) {
            state.profile = await api.rpc('bootstrap_first_admin', {
              admin_full_name: (state.user.user_metadata && state.user.user_metadata.full_name) || v.email.split('@')[0],
              admin_email: state.user.email || v.email
            });
            state.hasAdmin = true;
          } else {
            var rows = await api.select('profiles', { filters: { id: 'eq.' + state.user.id }, limit: 1 });
            state.profile = rows && rows[0] ? rows[0] : null;
          }
          if (!state.profile) throw new Error('Profile row missing. Check backend schema initialization.');
          if (!state.profile.is_active) {
            await api.signOut();
            state.profile = null;
            throw new Error('Your account is currently disabled by School Admin.');
          }
          ensureDefaultTab();
        }, 'Welcome to SVM Digital Campus!');
      };
    }

    // Sign Up (Gmail Verified Registration + Optional Admin Invite / Request)
    var signUpForm = document.getElementById('signUpForm');
    if (signUpForm) {
      signUpForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(signUpForm);
        runBusy(async function () {
          var api = getBackend();
          var wantsAdminReq = v.purpose === 'admin_request' ? 'pending' : 'none';
          var res = await api.signUp(v.email, v.password, {
            full_name: v.full_name,
            admin_request_status: wantsAdminReq
          });
          if (res.emailConfirmationRequired) {
            if (v.invite_code) {
              try { if (global.localStorage) global.localStorage.setItem('svm_pending_invite_code', v.invite_code); } catch (_) {}
            }
            state.pendingVerifyEmail = v.email;
            state.authTab = 'signin';
            notify('Verification link sent to ' + v.email + '. Confirm your Gmail first — your account will then sign in cleanly.', 'info');
            return;
          }
          state.user = res.user;
          state.pendingVerifyEmail = '';
          if (v.invite_code) {
            state.profile = await api.rpc('redeem_admin_invite', { code_input: v.invite_code });
            notify('Account verified & Admin Invite Code activated! You are now listed as Portal Admin.', 'success');
          } else {
            var rows = await api.select('profiles', { filters: { id: 'eq.' + res.user.id }, limit: 1 });
            state.profile = rows && rows[0] ? rows[0] : null;
            if (wantsAdminReq === 'pending') {
              notify('Account created! Your request for Admin role is pending approval by an existing Admin.', 'info');
            }
          }
          ensureDefaultTab();
        });
      };
    }

    // Student Forms
    rootEl.querySelectorAll('.hw-submit-form').forEach(function (f) {
      f.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(f);
        var hwId = f.getAttribute('data-hw-id');
        runBusy(function () {
          return getBackend().upsert('homework_submissions', {
            homework_id: hwId,
            student_id: state.data.studentRow.id,
            status: 'Submitted',
            student_note: v.student_note || 'Completed',
            submitted_at: new Date().toISOString()
          }, 'homework_id,student_id');
        }, 'Homework submission updated!');
      };
    });

    bindSimpleInsert('lostFoundForm', 'lost_and_found', function (v) {
      return { item_name: v.item_name, status: v.status, location_note: v.location_note, reported_by: state.profile.id };
    }, 'Lost & Found item reported.');

    bindSimpleInsert('parentFeedbackForm', 'parent_feedback', function (v) {
      return {
        student_id: state.data.studentRow ? state.data.studentRow.id : null,
        profile_id: state.profile.id,
        topic: v.topic,
        message: v.message
      };
    }, 'Message sent to School Teachers & Admin.');

    // Teacher Forms
    var tAttForm = document.getElementById('teacherAttendanceForm');
    if (tAttForm) {
      tAttForm.onsubmit = function (e) {
        e.preventDefault();
        var cid = tAttForm.getAttribute('data-class-id');
        var dt = tAttForm.getAttribute('data-date');
        var payload = [];
        tAttForm.querySelectorAll('.att-status-select').forEach(function (sel) {
          payload.push({
            attendance_date: dt,
            class_id: cid,
            student_id: sel.getAttribute('data-student-id'),
            status: sel.value,
            marked_by: state.profile.id
          });
        });
        runBusy(function () {
          return getBackend().upsert('student_attendance', payload, 'attendance_date,student_id');
        }, 'Attendance saved for ' + fmtDate(dt) + '!');
      };
    }

    var tDiaryForm = document.getElementById('teacherDiaryForm');
    if (tDiaryForm) {
      tDiaryForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(tDiaryForm);
        runBusy(function () {
          return getBackend().insert('daily_diary', {
            diary_date: v.diary_date,
            class_id: tDiaryForm.getAttribute('data-class-id'),
            subject_id: tDiaryForm.getAttribute('data-subject-id'),
            teacher_id: state.data.teacherRow.id,
            activities: v.activities,
            classwork: v.classwork,
            instructions: v.instructions,
            reminders: v.reminders,
            tomorrow_prep: v.tomorrow_prep,
            things_to_bring: v.things_to_bring
          });
        }, 'Daily diary entry published!');
      };
    }

    var tHwForm = document.getElementById('teacherHomeworkForm');
    if (tHwForm) {
      tHwForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(tHwForm);
        runBusy(function () {
          return getBackend().insert('homework', {
            due_date: v.due_date,
            class_id: tHwForm.getAttribute('data-class-id'),
            subject_id: tHwForm.getAttribute('data-subject-id'),
            teacher_id: state.data.teacherRow.id,
            title: v.title,
            description: v.description,
            instructions: v.instructions
          });
        }, 'Homework assigned successfully!');
      };
    }

    rootEl.querySelectorAll('.teacher-review-sub-form').forEach(function (f) {
      f.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(f);
        var id = f.getAttribute('data-sub-id');
        runBusy(function () {
          return getBackend().update('homework_submissions', { id: 'eq.' + id }, {
            status: v.status,
            teacher_remark: v.teacher_remark
          });
        }, 'Submission reviewed.');
      };
    });

    var tMatForm = document.getElementById('teacherMaterialForm');
    if (tMatForm) {
      tMatForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(tMatForm);
        var fileInp = tMatForm.querySelector('input[type="file"]');
        var file = fileInp && fileInp.files && fileInp.files[0];
        if (!file) return;
        runBusy(async function () {
          var cid = tMatForm.getAttribute('data-class-id');
          var sid = tMatForm.getAttribute('data-subject-id');
          var path = 'materials/' + cid + '/' + Date.now() + '_' + file.name;
          var api = getBackend();
          var uploaded = await api.uploadFile(api.DEFAULT_BUCKET, path, file);
          await api.insert('study_materials', {
            class_id: cid,
            subject_id: sid,
            teacher_id: state.data.teacherRow.id,
            title: v.title,
            description: v.description,
            file_url: uploaded.publicUrl,
            file_name: file.name
          });
        }, 'Study material uploaded!');
      };
    }

    var tMarksForm = document.getElementById('teacherMarksForm');
    if (tMarksForm) {
      tMarksForm.onsubmit = function (e) {
        e.preventDefault();
        var exId = tMarksForm.getAttribute('data-exam-id');
        var clsId = tMarksForm.getAttribute('data-class-id');
        var subId = tMarksForm.getAttribute('data-subject-id');
        var rows = [];
        tMarksForm.querySelectorAll('input[data-student-id]').forEach(function (inp) {
          if (inp.value === '') return;
          var stId = inp.getAttribute('data-student-id');
          var maxInp = tMarksForm.querySelector('input[name="max_' + stId + '"]');
          var remInp = tMarksForm.querySelector('input[name="rem_' + stId + '"]');
          var obt = Number(inp.value);
          var mx = Number((maxInp && maxInp.value) || 100);
          rows.push({
            exam_id: exId,
            student_id: stId,
            class_id: clsId,
            subject_id: subId,
            marks_obtained: obt,
            max_marks: mx,
            grade: computeGrade(obt, mx),
            remarks: remInp ? remInp.value.trim() : '',
            entered_by: state.profile.id
          });
        });
        if (!rows.length) {
          notify('Enter marks for at least one student before saving.', 'warn');
          return;
        }
        runBusy(function () {
          return getBackend().upsert('exam_results', rows, 'exam_id,student_id,subject_id');
        }, 'Examination marks saved!');
      };
    }

    bindSimpleInsert('teacherNoticeForm', 'notices', function (v) {
      return { title: v.title, category: 'Class', class_id: v.class_id, publish_date: todayIso(), description: v.description, created_by: state.profile.id };
    }, 'Class notice published.');

    bindSimpleInsert('directMessageForm', 'messages', function (v) {
      return { sender_id: state.profile.id, class_id: v.class_id, subject: v.subject, body: v.body };
    }, 'Class message sent.');

    rootEl.querySelectorAll('.feedback-reply-form').forEach(function (f) {
      f.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(f);
        var id = f.getAttribute('data-fb-id');
        runBusy(function () {
          return getBackend().update('parent_feedback', { id: 'eq.' + id }, {
            admin_reply: v.admin_reply,
            status: 'Reviewed'
          });
        }, 'Feedback reply saved.');
      };
    });

    // Admin Forms
    var acuForm = document.getElementById('adminCreateUserForm');
    if (acuForm) {
      acuForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(acuForm);
        runBusy(async function () {
          var api = getBackend();
          var created = await api.createAccountWithoutSwitchingSession(v.email, v.password, { full_name: v.full_name });
          if (!created.userId) throw new Error('Authentication did not return a user ID. Check Email Confirmation settings in Supabase Auth.');
          await api.upsert('profiles', {
            id: created.userId,
            email: v.email.toLowerCase(),
            full_name: v.full_name,
            role: v.role,
            is_active: true
          }, 'id');
          if (v.role === 'student' && v.code) {
            await api.insert('students', {
              profile_id: created.userId,
              admission_no: v.code,
              roll_no: '1',
              student_name: v.full_name,
              class_id: v.class_id || null
            });
          } else if (v.role === 'teacher' && v.code) {
            await api.insert('teachers', {
              profile_id: created.userId,
              employee_code: v.code,
              teacher_name: v.full_name
            });
          }
        }, 'User account created and role assigned!');
      };
    }

    rootEl.querySelectorAll('.admin-profile-form').forEach(function (f) {
      f.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(f);
        var id = f.getAttribute('data-profile-id');
        runBusy(function () {
          return getBackend().update('profiles', { id: 'eq.' + id }, {
            role: v.role,
            is_active: v.is_active === 'true'
          });
        }, 'User account updated.');
      };
    });

    bindSimpleInsert('adminStudentForm', 'students', function (v) {
      return { student_name: v.student_name, admission_no: v.admission_no, roll_no: v.roll_no, class_id: v.class_id, profile_id: v.profile_id || null, parent_name: v.parent_name || '', parent_phone: v.parent_phone || '' };
    }, 'Student record added.');

    bindSimpleInsert('adminTeacherForm', 'teachers', function (v) {
      return { teacher_name: v.teacher_name, employee_code: v.employee_code, department: v.department || '', designation: v.designation || 'Teacher', profile_id: v.profile_id || null };
    }, 'Teacher record added.');

    bindSimpleInsert('adminClassForm', 'classes', function (v) {
      return { class_name: v.class_name, section: v.section || 'A', room_no: v.room_no || '' };
    }, 'Class added.');

    bindSimpleInsert('adminSubjectForm', 'subjects', function (v) {
      return { subject_name: v.subject_name, subject_code: v.subject_code };
    }, 'Subject added.');

    bindSimpleInsert('adminAssignForm', 'teacher_assignments', function (v) {
      var cb = document.querySelector('#adminAssignForm input[name="is_class_teacher"]');
      return { teacher_id: v.teacher_id, class_id: v.class_id, subject_id: v.subject_id, is_class_teacher: Boolean(cb && cb.checked) };
    }, 'Teacher assigned to class & subject.');

    bindSimpleInsert('adminTimetableForm', 'timetables', function (v) {
      return { class_id: v.class_id, day_of_week: v.day_of_week, period_no: Number(v.period_no), time_slot: v.time_slot, subject_id: v.subject_id || null, teacher_id: v.teacher_id || null };
    }, 'Timetable slot added.');

    bindSimpleInsert('adminExamForm', 'exams', function (v) {
      var cb = document.querySelector('#adminExamForm input[name="is_published"]');
      return { exam_name: v.exam_name, start_date: v.start_date || null, end_date: v.end_date || null, is_published: Boolean(cb && cb.checked) };
    }, 'Examination created.');

    bindSimpleInsert('adminExamSchedForm', 'exam_schedules', function (v) {
      return { exam_id: v.exam_id, class_id: v.class_id, subject_id: v.subject_id, exam_date: v.exam_date, time_slot: v.time_slot, room_no: v.room_no || '' };
    }, 'Exam schedule added.');

    bindSimpleInsert('adminNoticeForm', 'notices', function (v) {
      return { title: v.title, category: v.category, class_id: v.class_id || null, publish_date: v.publish_date || todayIso(), description: v.description, created_by: state.profile.id };
    }, 'Notice published.');

    bindSimpleInsert('adminHolidayForm', 'holidays', function (v) {
      return { title: v.title, holiday_date: v.holiday_date, description: v.description || '' };
    }, 'Holiday added.');

    bindSimpleInsert('adminEventForm', 'academic_events', function (v) {
      return { title: v.title, event_type: v.event_type, event_date: v.event_date };
    }, 'Event added.');

    bindSimpleInsert('adminBirthdayForm', 'birthdays', function (v) {
      return { person_name: v.person_name, class_label: v.class_label || '', birth_date: v.birth_date };
    }, 'Birthday added.');

    var galForm = document.getElementById('adminGalleryForm');
    if (galForm) {
      galForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(galForm);
        var fInp = galForm.querySelector('input[type="file"]');
        var file = fInp && fInp.files && fInp.files[0];
        runBusy(async function () {
          var imgUrl = v.image_url;
          var api = getBackend();
          if (file) {
            var up = await api.uploadFile(api.DEFAULT_BUCKET, 'gallery/' + Date.now() + '_' + file.name, file);
            imgUrl = up.publicUrl;
          }
          if (!imgUrl) throw new Error('Please upload an image file or provide an image URL.');
          await api.insert('gallery_items', { title: v.title, category: v.category || 'Campus', image_url: imgUrl });
        }, 'Gallery photo added.');
      };
    }

    bindSimpleInsert('adminAchievementForm', 'student_achievements', function (v) {
      return { student_id: v.student_id, title: v.title, category: v.category || 'Academic' };
    }, 'Student achievement added.');

    bindSimpleInsert('adminFeeForm', 'fee_records', function (v) {
      return { student_id: v.student_id, term_label: v.term_label, amount: Number(v.amount), status: v.status, receipt_no: v.receipt_no || '' };
    }, 'Fee record saved.');

    var setForm = document.getElementById('adminSettingsForm');
    if (setForm) {
      setForm.onsubmit = function (e) {
        e.preventDefault();
        var v = formToObject(setForm);
        runBusy(function () {
          return getBackend().update('school_settings', { id: 'eq.1' }, {
            school_name: v.school_name,
            platform_name: v.platform_name,
            address: v.address,
            affiliation_no: v.affiliation_no,
            academic_session: v.academic_session,
            helpline: v.helpline,
            email: v.email,
            updated_at: new Date().toISOString()
          });
        }, 'School settings updated.');
      };
    }
    var importInp = document.getElementById('importBackupInput');
    if (importInp) {
      importInp.onchange = function () {
        var file = importInp.files && importInp.files[0];
        if (!file) return;
        file.text().then(function (txt) {
          global.SVMLocalBackend.importDbJson(txt);
          state.user = null;
          state.profile = null;
          state.activeTab = '';
          notify('Backup restored! Please sign in with an account from the restored backup.', 'success');
          bootstrapApp();
        }).catch(function (err) {
          notify(err && err.message ? err.message : 'Failed to import backup.', 'error');
        });
      };
    }
  }

  function bindSimpleInsert(formId, table, mapFn, successMsg) {
    var form = document.getElementById(formId);
    if (!form) return;
    form.onsubmit = function (e) {
      e.preventDefault();
      var v = formToObject(form);
      runBusy(function () {
        return getBackend().insert(table, mapFn(v));
      }, successMsg);
    };
  }

  function downloadStudentReportCardPdf() {
    var d = state.data;
    var student = d.studentRow;
    var clsMap = mapById(d.classes);
    var subjMap = mapById(d.subjects);
    var exam = d.exams.find(function (e) { return e.id === state.filters.examId; }) || d.exams[0];
    var rows = d.examResults.filter(function (r) { return !exam || r.exam_id === exam.id; }).map(function (r) {
      return {
        subject_name: subjMap[r.subject_id] ? subjMap[r.subject_id].subject_name : 'Subject',
        marks_obtained: r.marks_obtained,
        max_marks: r.max_marks,
        grade: r.grade || computeGrade(r.marks_obtained, r.max_marks),
        remarks: r.remarks
      };
    });
    var attPres = d.attendance.filter(function (a) { return a.status === 'Present' || a.status === 'Late'; }).length;
    var blob = global.SVMSupabase.generateReportCardPdfBlob({
      schoolName: (d.schoolSettings && d.schoolSettings.school_name) || 'SARASWATI VIDYA MANDIR, BIRSA DAHAR, ROURKELA',
      affiliation: 'CBSE Affiliation No.: ' + ((d.schoolSettings && d.schoolSettings.affiliation_no) || '1530015'),
      studentName: student ? student.student_name : state.profile.full_name,
      admissionNo: student ? student.admission_no : '-',
      className: student ? classLabel(clsMap[student.class_id]) : '-',
      rollNo: student ? student.roll_no : '-',
      examName: exam ? exam.exam_name : 'Academic Assessment',
      attendanceSummary: d.attendance.length ? (attPres + ' / ' + d.attendance.length + ' days (' + Math.round((attPres / d.attendance.length) * 100) + '%)') : 'Not marked yet',
      rows: rows
    });

    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'SVM-Report-Card-' + ((student && student.admission_no) || 'Student') + '.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    notify('Digital Report Card PDF downloaded.', 'success');
  }

  function init() {
    rootEl = document.getElementById('diaryApp');
    statusStripEl = document.getElementById('diaryStatusStrip');
    if (!rootEl) return;
    bootstrapApp();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  global.SVMDiary = {
    init: init,
    render: render,
    getState: function () { return state; },
    computeGrade: computeGrade
  };
})(typeof window !== 'undefined' ? window : globalThis);
