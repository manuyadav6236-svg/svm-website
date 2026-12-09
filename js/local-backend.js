/**
 * SVM Digital Campus — Built-in Zero-URL Browser Database & Auth Engine
 * Provides real local persistence (localStorage), SHA-256 password hashing,
 * multi-role session management (Admin / Teacher / Student), RLS-equivalent scoping,
 * and JSON backup export/import when no Supabase Cloud URL is connected.
 * Pre-seeds ONLY genuine SVM school information and the 4 genuine school notices.
 */
(function (global) {
  'use strict';

  var DB_KEY = 'svm_local_campus_db_v1';
  var SESSION_KEY = 'svm_local_campus_session_v1';
  var DEFAULT_BUCKET = 'svm-materials';

  var AUTH_SECRET_PREFIX = 'svm_sha256:';

  function genId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'svm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  async function hashPassword(password, salt) {
    var input = String(salt || 'svm-salt') + ':' + String(password || '');
    if (global.crypto && global.crypto.subtle && typeof TextEncoder !== 'undefined') {
      var buf = new TextEncoder().encode(input);
      var digest = await global.crypto.subtle.digest('SHA-256', buf);
      var bytes = Array.from(new Uint8Array(digest));
      return AUTH_SECRET_PREFIX + bytes.map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    }
    // Clean deterministic fallback for non-HTTPS local preview contexts without crypto.subtle
    var h1 = 0x811c9dc5;
    for (var i = 0; i < input.length; i++) {
      h1 ^= input.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193);
    }
    return 'svm_fnv:' + (h1 >>> 0).toString(16);
  }

  function createInitialDb() {
    var now = new Date().toISOString();
    return {
      version: 1,
      users: [], // { id, email, password_hash, salt, full_name, created_at }
      tables: {
        profiles: [],
        admin_invites: [],
        school_settings: [{
          id: 1,
          school_name: 'Saraswati Vidya Mandir',
          platform_name: 'SVM Digital Campus',
          address: 'Birsa Dahar, Rourkela - 769012, Odisha',
          organised_by: 'Haryana Nagarik Sangh (Rourkela - 769001)',
          affiliation_no: '1530015',
          helpline: '+91 7538-9971-69',
          email: 'svmrkl@gmail.com',
          office_hours: '8:00 AM to 12:00 NOON',
          academic_session: '2026-2027',
          updated_at: now
        }],
        classes: [],
        subjects: [],
        students: [],
        teachers: [],
        teacher_assignments: [],
        timetables: [],
        daily_diary: [],
        homework: [],
        homework_submissions: [],
        student_attendance: [],
        notices: [
          {
            id: 'svm-notice-1',
            title: 'Book Lists & Price for All Classes',
            category: 'General',
            class_id: null,
            publish_date: '2026-03-18',
            description: 'Prescribed books for course work along with MRP and discount details.',
            created_by: null,
            created_at: now
          },
          {
            id: 'svm-notice-2',
            title: '44th Annual Athletic Meet',
            category: 'Event',
            class_id: null,
            publish_date: '2025-12-08',
            description: 'Students celebrated annual sports with enthusiasm and outdoor play.',
            created_by: null,
            created_at: now
          },
          {
            id: 'svm-notice-3',
            title: 'Health & Lifestyle Session',
            category: 'General',
            class_id: null,
            publish_date: '2025-11-17',
            description: 'Awareness program organised with Marwari Yuva Manch at school premises.',
            created_by: null,
            created_at: now
          },
          {
            id: 'svm-notice-4',
            title: 'Parent-Teacher Meeting',
            category: 'Important',
            class_id: null,
            publish_date: '2025-10-11',
            description: 'Midterm result declaration and interaction at SVM Rourkela.',
            created_by: null,
            created_at: now
          }
        ],
        study_materials: [],
        exams: [],
        exam_schedules: [],
        exam_results: [],
        holidays: [],
        academic_events: [],
        birthdays: [],
        student_achievements: [],
        lost_and_found: [],
        gallery_items: [],
        fee_records: [],
        messages: [],
        parent_feedback: []
      }
    };
  }

  function loadDb() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(DB_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.tables && parsed.tables.school_settings) {
          return parsed;
        }
      }
    } catch (_) {
      // Fall through to clean initial database
    }
    var fresh = createInitialDb();
    saveDb(fresh);
    return fresh;
  }

  function saveDb(db) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(DB_KEY, JSON.stringify(db));
      }
    } catch (err) {
      throw new Error('Browser storage limit reached. Try smaller PDF/image files or connect Supabase Cloud.');
    }
  }

  function loadSession() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.user ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (!global.localStorage) return;
      if (!session) global.localStorage.removeItem(SESSION_KEY);
      else global.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (_) {
      // Ignore storage errors
    }
  }

  function currentUserContext(db) {
    var sess = loadSession();
    if (!sess || !sess.user || !sess.user.id) {
      return { uid: null, profile: null, role: null, student: null, teacher: null, classIds: [], assignSet: {} };
    }
    var uid = sess.user.id;
    var prof = db.tables.profiles.find(function (p) { return p.id === uid; }) || null;
    var role = prof ? prof.role : null;
    var stu = db.tables.students.find(function (s) { return s.profile_id === uid; }) || null;
    var tch = db.tables.teachers.find(function (t) { return t.profile_id === uid; }) || null;
    var classIds = [];
    var assignSet = {};
    if (tch) {
      db.tables.teacher_assignments.forEach(function (a) {
        if (a.teacher_id === tch.id) {
          if (classIds.indexOf(a.class_id) === -1) classIds.push(a.class_id);
          assignSet[a.class_id + ':' + a.subject_id] = true;
        }
      });
    }
    return { uid: uid, profile: prof, role: role, student: stu, teacher: tch, classIds: classIds, assignSet: assignSet };
  }

  function isAdmin(ctx) {
    return Boolean(ctx.profile && ctx.profile.role === 'admin' && ctx.profile.is_active);
  }

  function filterRowsByRls(db, table, rows, ctx) {
    if (table === 'school_settings' || table === 'gallery_items') return rows.slice();
    if (!ctx.uid) return [];
    if (isAdmin(ctx)) return rows.slice();

    var stuClassId = ctx.student ? ctx.student.class_id : null;
    var stuId = ctx.student ? ctx.student.id : null;

    if (table === 'admin_invites') return [];
    if (table === 'profiles') {
      if (ctx.role === 'teacher') return rows.slice();
      return rows.filter(function (r) { return r.id === ctx.uid; });
    }
    if (['classes', 'subjects', 'holidays', 'academic_events', 'birthdays', 'teachers', 'teacher_assignments', 'exams', 'lost_and_found'].indexOf(table) !== -1) {
      return rows.slice();
    }
    if (table === 'students') {
      return rows.filter(function (s) {
        return s.profile_id === ctx.uid || (ctx.role === 'teacher' && ctx.classIds.indexOf(s.class_id) !== -1);
      });
    }
    if (['timetables', 'daily_diary', 'homework', 'study_materials', 'exam_schedules'].indexOf(table) !== -1) {
      return rows.filter(function (r) {
        return (stuClassId && r.class_id === stuClassId) || (ctx.role === 'teacher' && ctx.classIds.indexOf(r.class_id) !== -1);
      });
    }
    if (table === 'homework_submissions') {
      return rows.filter(function (r) {
        if (stuId && r.student_id === stuId) return true;
        if (ctx.role === 'teacher') {
          var hw = db.tables.homework.find(function (h) { return h.id === r.homework_id; });
          return Boolean(hw && ctx.assignSet[hw.class_id + ':' + hw.subject_id]);
        }
        return false;
      });
    }
    if (table === 'student_attendance') {
      return rows.filter(function (r) {
        return (stuId && r.student_id === stuId) || (ctx.role === 'teacher' && ctx.classIds.indexOf(r.class_id) !== -1);
      });
    }
    if (table === 'notices') {
      return rows.filter(function (r) {
        return !r.class_id || (stuClassId && r.class_id === stuClassId) || (ctx.role === 'teacher' && ctx.classIds.indexOf(r.class_id) !== -1);
      });
    }
    if (table === 'exam_results') {
      return rows.filter(function (r) {
        return (stuId && r.student_id === stuId) || (ctx.role === 'teacher' && ctx.assignSet[r.class_id + ':' + r.subject_id]);
      });
    }
    if (table === 'student_achievements') {
      return rows.filter(function (r) {
        if (stuId && r.student_id === stuId) return true;
        if (ctx.role === 'teacher') {
          var st = db.tables.students.find(function (s) { return s.id === r.student_id; });
          return Boolean(st && ctx.classIds.indexOf(st.class_id) !== -1);
        }
        return false;
      });
    }
    if (table === 'fee_records') {
      return rows.filter(function (r) { return stuId && r.student_id === stuId; });
    }
    if (table === 'messages') {
      return rows.filter(function (r) {
        return r.sender_id === ctx.uid || r.recipient_id === ctx.uid ||
          (r.class_id && ((stuClassId && r.class_id === stuClassId) || (ctx.role === 'teacher' && ctx.classIds.indexOf(r.class_id) !== -1)));
      });
    }
    if (table === 'parent_feedback') {
      return rows.filter(function (r) { return r.profile_id === ctx.uid || ctx.role === 'teacher'; });
    }
    return rows.slice();
  }

  function applyQueryFilters(rows, filters) {
    if (!filters) return rows;
    return rows.filter(function (row) {
      return Object.keys(filters).every(function (col) {
        var cond = String(filters[col]);
        if (cond.indexOf('eq.') === 0) {
          var target = cond.slice(3);
          return String(row[col]) === target;
        }
        return true;
      });
    });
  }

  function applySort(rows, orderStr) {
    if (!orderStr) return rows;
    var clauses = String(orderStr).split(',').map(function (part) {
      var seg = part.trim().split('.');
      return { col: seg[0], desc: seg[1] === 'desc' };
    });
    return rows.slice().sort(function (a, b) {
      for (var i = 0; i < clauses.length; i++) {
        var c = clauses[i];
        var av = a[c.col] == null ? '' : String(a[c.col]);
        var bv = b[c.col] == null ? '' : String(b[c.col]);
        if (av !== bv) {
          var cmp = av < bv ? -1 : 1;
          return c.desc ? -cmp : cmp;
        }
      }
      return 0;
    });
  }

  function checkWritePermission(db, table, row, ctx, mode) {
    if (isAdmin(ctx)) return;
    if (!ctx.uid) throw new Error('Authentication required.');

    if (table === 'lost_and_found' && mode === 'insert') return;
    if (table === 'messages' && mode === 'insert') return;
    if (table === 'parent_feedback' && mode === 'insert') return;
    if (table === 'parent_feedback' && mode === 'update' && ctx.role === 'teacher') return;

    if (table === 'homework_submissions') {
      if (ctx.student && row.student_id === ctx.student.id) return;
      if (ctx.role === 'teacher') return;
      throw new Error('Students can only update their own homework submissions.');
    }

    if (ctx.role === 'teacher') {
      if (['daily_diary', 'homework', 'study_materials', 'exam_results'].indexOf(table) !== -1) {
        if (!ctx.assignSet[row.class_id + ':' + row.subject_id]) {
          throw new Error('Teacher permission denied: you are not assigned to this class and subject.');
        }
        return;
      }
      if (table === 'student_attendance' || (table === 'notices' && mode === 'insert')) {
        if (!row.class_id || ctx.classIds.indexOf(row.class_id) === -1) {
          throw new Error('Teacher permission denied: you can only manage assigned classes.');
        }
        return;
      }
    }

    throw new Error('Permission denied for ' + table + '. Only School Admin or assigned staff can modify these records.');
  }

  function normalizeRowDefaults(table, row) {
    var copy = Object.assign({}, row);
    if (!copy.id && table !== 'school_settings') copy.id = genId();
    if (!copy.created_at) copy.created_at = new Date().toISOString();
    if (table === 'school_settings') copy.id = 1;
    if (table === 'admin_invites') {
      if (copy.is_active === undefined) copy.is_active = true;
      if (copy.uses_count === undefined) copy.uses_count = 0;
      if (copy.max_uses === undefined) copy.max_uses = 5;
    }
    if (table === 'exams' && !copy.academic_session) copy.academic_session = '2026-2027';
    if (table === 'birthdays' && !copy.role_label) copy.role_label = 'Student';
    if (table === 'parent_feedback' && !copy.status) copy.status = 'Open';
    if (table === 'lost_and_found' && !copy.reported_date) copy.reported_date = new Date().toISOString().slice(0, 10);
    return copy;
  }

  async function createAuthRecord(db, email, password, metadata) {
    var cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || cleanEmail.indexOf('@') === -1) {
      throw new Error('Please enter a valid email address.');
    }
    if (String(password || '').length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }
    if (db.users.some(function (u) { return u.email === cleanEmail; })) {
      throw new Error('An account with this email already exists.');
    }
    var uid = genId();
    var salt = genId();
    var hash = await hashPassword(password, salt);
    var fullName = (metadata && metadata.full_name) || cleanEmail.split('@')[0];
    var now = new Date().toISOString();

    db.users.push({
      id: uid,
      email: cleanEmail,
      password_hash: hash,
      salt: salt,
      full_name: fullName,
      created_at: now
    });

    db.tables.profiles.push({
      id: uid,
      email: cleanEmail,
      full_name: fullName,
      role: 'student',
      phone: '',
      avatar_url: '',
      email_verified: false,
      admin_request_status: (metadata && metadata.admin_request_status) === 'pending' ? 'pending' : 'none',
      is_active: true,
      created_at: now
    });

    saveDb(db);
    return {
      id: uid,
      email: cleanEmail,
      user_metadata: { full_name: fullName }
    };
  }

  async function signUp(email, password, metadata) {
    var db = loadDb();
    var user = await createAuthRecord(db, email, password, metadata);
    var sess = { access_token: 'local-' + user.id, user: user };
    saveSession(sess);
    return { session: sess, user: user, emailConfirmationRequired: false };
  }

  async function createAccountWithoutSwitchingSession(email, password, metadata) {
    var db = loadDb();
    var user = await createAuthRecord(db, email, password, metadata);
    return { user: user, userId: user.id, emailConfirmationRequired: false };
  }

  async function signIn(email, password) {
    var db = loadDb();
    var cleanEmail = String(email || '').trim().toLowerCase();
    var user = db.users.find(function (u) { return u.email === cleanEmail; });
    if (!user) {
      throw new Error('Invalid login credentials.');
    }
    var checkHash = await hashPassword(password, user.salt);
    if (checkHash !== user.password_hash) {
      throw new Error('Invalid login credentials.');
    }
    var sess = {
      access_token: 'local-' + user.id,
      user: { id: user.id, email: user.email, user_metadata: { full_name: user.full_name } }
    };
    saveSession(sess);
    return sess;
  }

  async function signOut() {
    saveSession(null);
  }

  async function getUser() {
    var sess = loadSession();
    return sess ? sess.user : null;
  }

  async function rpc(fnName, params) {
    var db = loadDb();
    if (!db.tables.admin_invites) db.tables.admin_invites = [];
    if (fnName === 'has_any_admin') {
      return db.tables.profiles.some(function (p) { return p.role === 'admin'; });
    }
    if (fnName === 'bootstrap_first_admin') {
      var sess = loadSession();
      if (!sess || !sess.user) throw new Error('Authentication required');
      if (db.tables.profiles.some(function (p) { return p.role === 'admin'; })) {
        throw new Error('An administrator already exists');
      }
      var prof = db.tables.profiles.find(function (p) { return p.id === sess.user.id; });
      if (prof) {
        prof.role = 'admin';
        prof.full_name = (params && params.admin_full_name) || prof.full_name;
        prof.email = (params && params.admin_email) || prof.email;
        prof.admin_request_status = 'approved';
        prof.is_active = true;
      } else {
        prof = {
          id: sess.user.id,
          email: (params && params.admin_email) || sess.user.email,
          full_name: (params && params.admin_full_name) || 'School Admin',
          role: 'admin',
          email_verified: false,
          admin_request_status: 'approved',
          is_active: true,
          created_at: new Date().toISOString()
        };
        db.tables.profiles.push(prof);
      }
      saveDb(db);
      return prof;
    }
    if (fnName === 'redeem_admin_invite') {
      var s = loadSession();
      if (!s || !s.user) throw new Error('Please sign in first.');
      var code = String((params && params.code_input) || '').trim().toUpperCase();
      var inv = db.tables.admin_invites.find(function (i) {
        return String(i.invite_code || '').trim().toUpperCase() === code && i.is_active && Number(i.uses_count || 0) < Number(i.max_uses || 1);
      });
      if (!inv) throw new Error('Invalid, expired, or exhausted Admin Invite Code.');
      inv.uses_count = Number(inv.uses_count || 0) + 1;
      var p = db.tables.profiles.find(function (x) { return x.id === s.user.id; });
      if (!p) throw new Error('Profile not found.');
      p.role = 'admin';
      p.admin_request_status = 'approved';
      p.is_active = true;
      saveDb(db);
      return p;
    }
    if (fnName === 'approve_admin_request') {
      var ctx = currentUserContext(db);
      if (!isAdmin(ctx)) throw new Error('Only an existing School Administrator can approve Admin accounts.');
      var target = db.tables.profiles.find(function (x) { return x.id === params.target_profile_id; });
      if (!target) throw new Error('Target profile not found.');
      if (params.approve) {
        target.role = 'admin';
        target.admin_request_status = 'approved';
        target.is_active = true;
      } else {
        target.admin_request_status = 'rejected';
      }
      saveDb(db);
      return target;
    }
    throw new Error('Unknown RPC function: ' + fnName);
  }

  async function select(table, options) {
    var db = loadDb();
    var opts = options || {};
    var rows = db.tables[table] || [];
    var ctx = currentUserContext(db);
    var scoped = filterRowsByRls(db, table, rows, ctx);
    var filtered = applyQueryFilters(scoped, opts.filters);
    var sorted = applySort(filtered, opts.order);
    if (opts.limit !== undefined && opts.limit !== null) {
      return sorted.slice(0, Number(opts.limit));
    }
    return sorted;
  }

  async function insert(table, rowsInput) {
    var db = loadDb();
    var ctx = currentUserContext(db);
    var items = Array.isArray(rowsInput) ? rowsInput : [rowsInput];
    var inserted = [];
    items.forEach(function (item) {
      checkWritePermission(db, table, item, ctx, 'insert');
      if (table === 'students' && db.tables.students.some(function (s) { return s.admission_no === item.admission_no; })) {
        throw new Error('A student with Admission No. "' + item.admission_no + '" already exists.');
      }
      if (table === 'teachers' && db.tables.teachers.some(function (t) { return t.employee_code === item.employee_code; })) {
        throw new Error('A teacher with Employee Code "' + item.employee_code + '" already exists.');
      }
      if (table === 'subjects' && db.tables.subjects.some(function (s) { return s.subject_code === item.subject_code; })) {
        throw new Error('Subject code "' + item.subject_code + '" already exists.');
      }
      var normalized = normalizeRowDefaults(table, item);
      db.tables[table].push(normalized);
      inserted.push(normalized);
    });
    saveDb(db);
    return inserted;
  }

  async function upsert(table, rowsInput, onConflict) {
    var db = loadDb();
    var ctx = currentUserContext(db);
    var items = Array.isArray(rowsInput) ? rowsInput : [rowsInput];
    var conflictCols = String(onConflict || 'id').split(',').map(function (c) { return c.trim(); });
    var out = [];

    items.forEach(function (item) {
      checkWritePermission(db, table, item, ctx, 'upsert');
      var existingIdx = db.tables[table].findIndex(function (r) {
        return conflictCols.every(function (c) { return r[c] === item[c]; });
      });
      if (existingIdx !== -1) {
        var updated = Object.assign({}, db.tables[table][existingIdx], item);
        db.tables[table][existingIdx] = updated;
        out.push(updated);
      } else {
        var created = normalizeRowDefaults(table, item);
        db.tables[table].push(created);
        out.push(created);
      }
    });

    saveDb(db);
    return out;
  }

  async function update(table, matchFilters, patch) {
    var db = loadDb();
    var ctx = currentUserContext(db);
    var matches = applyQueryFilters(db.tables[table] || [], matchFilters);
    var updated = [];
    matches.forEach(function (target) {
      checkWritePermission(db, table, target, ctx, 'update');
      Object.assign(target, patch);
      updated.push(target);
    });
    saveDb(db);
    return updated;
  }

  async function remove(table, matchFilters) {
    var db = loadDb();
    var ctx = currentUserContext(db);
    var rows = db.tables[table] || [];
    var toDelete = applyQueryFilters(rows, matchFilters);
    toDelete.forEach(function (target) {
      checkWritePermission(db, table, target, ctx, 'delete');
    });
    var delSet = new Set(toDelete);
    db.tables[table] = rows.filter(function (r) { return !delSet.has(r); });
    saveDb(db);
    return toDelete;
  }

  function fileToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      if (typeof FileReader !== 'undefined') {
        var reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || '')); };
        reader.onerror = function () { reject(new Error('Could not read uploaded file.')); };
        reader.readAsDataURL(file);
      } else {
        resolve('data:application/octet-stream;base64,');
      }
    });
  }

  async function uploadFile(bucket, objectPath, file) {
    if (file && file.size && file.size > 1500000) {
      throw new Error('In Built-in Browser Mode, files up to 1.5 MB can be stored locally. Connect Supabase Cloud for large files.');
    }
    var dataUrl = await fileToDataUrl(file);
    return {
      path: objectPath,
      publicUrl: dataUrl,
      data: { bucket: bucket || DEFAULT_BUCKET, local: true }
    };
  }

  function exportDbJson() {
    return JSON.stringify(loadDb(), null, 2);
  }

  function importDbJson(jsonText) {
    var parsed = JSON.parse(jsonText);
    if (!parsed || !parsed.tables || !parsed.tables.school_settings || !Array.isArray(parsed.users)) {
      throw new Error('Invalid SVM Digital Campus backup file.');
    }
    saveDb(parsed);
    saveSession(null);
    return parsed;
  }

  function resetDb() {
    var fresh = createInitialDb();
    saveDb(fresh);
    saveSession(null);
    return fresh;
  }

  function generateReportCardPdfBlob(report) {
    if (global.SVMSupabase && typeof global.SVMSupabase.generateReportCardPdfBlob === 'function') {
      return global.SVMSupabase.generateReportCardPdfBlob(report);
    }
    throw new Error('PDF generator helper not loaded.');
  }

  global.SVMLocalBackend = {
    DEFAULT_BUCKET: DEFAULT_BUCKET,
    DB_KEY: DB_KEY,
    isLocal: true,
    loadSession: loadSession,
    saveSession: saveSession,
    signUp: signUp,
    createAccountWithoutSwitchingSession: createAccountWithoutSwitchingSession,
    signIn: signIn,
    signOut: signOut,
    getUser: getUser,
    rpc: rpc,
    select: select,
    insert: insert,
    upsert: upsert,
    update: update,
    remove: remove,
    uploadFile: uploadFile,
    exportDbJson: exportDbJson,
    importDbJson: importDbJson,
    resetDb: resetDb,
    generateReportCardPdfBlob: generateReportCardPdfBlob
  };
})(typeof window !== 'undefined' ? window : globalThis);
