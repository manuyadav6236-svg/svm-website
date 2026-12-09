/**
 * SVM Digital Campus — Native Fetch Supabase Client & Report Card PDF Generator
 * Zero external dependencies. Supports Auth, PostgREST CRUD, RPCs, Storage, and valid PDF-1.4 export.
 */
(function (global) {
  'use strict';

  var SESSION_KEY = 'svm_supabase_session';
  var DEFAULT_BUCKET = 'svm-materials';

  function getFetch() {
    if (typeof global.fetch === 'function') return global.fetch.bind(global);
    throw new Error('Fetch API is unavailable in this environment.');
  }

  function getConfig() {
    if (!global.SVM_SUPABASE_CONFIG) {
      throw new Error('SVM_SUPABASE_CONFIG is not loaded.');
    }
    return global.SVM_SUPABASE_CONFIG.load();
  }

  function requireConfigured() {
    var cfg = getConfig();
    if (!cfg.configured) {
      throw new Error('Supabase backend is not configured yet. Please connect your Supabase project first.');
    }
    return cfg;
  }

  function loadSession() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !parsed.access_token) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (!global.localStorage) return;
      if (!session) {
        global.localStorage.removeItem(SESSION_KEY);
      } else {
        global.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      }
    } catch (_) {
      // Ignore storage failures
    }
  }

  function computeExpiresAt(data) {
    if (data && data.expires_at) return Number(data.expires_at);
    var ttl = Number((data && data.expires_in) || 3600);
    return Math.floor(Date.now() / 1000) + ttl;
  }

  function normalizeSession(data) {
    if (!data || !data.access_token) return null;
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token || '',
      token_type: data.token_type || 'bearer',
      expires_in: Number(data.expires_in || 3600),
      expires_at: computeExpiresAt(data),
      user: data.user || null
    };
  }

  function parseErrorPayload(payload, status, fallbackText) {
    if (payload && typeof payload === 'object') {
      return (
        payload.error_description ||
        payload.msg ||
        payload.message ||
        payload.error ||
        payload.hint ||
        ('Request failed (' + status + ')')
      );
    }
    if (fallbackText) return fallbackText;
    return 'Request failed with HTTP ' + status;
  }

  async function rawRequest(path, options, useAuthSession) {
    var cfg = requireConfigured();
    var opts = options || {};
    var headers = Object.assign({
      apikey: cfg.anonKey
    }, opts.headers || {});

    if (useAuthSession !== false) {
      var session = await ensureFreshSession();
      if (session && session.access_token) {
        headers.Authorization = 'Bearer ' + session.access_token;
      } else {
        headers.Authorization = 'Bearer ' + cfg.anonKey;
      }
    } else if (!headers.Authorization) {
      headers.Authorization = 'Bearer ' + cfg.anonKey;
    }

    var res = await getFetch()(cfg.url + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body
    });

    var text = await res.text();
    var data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (_) {
        data = text;
      }
    }

    if (!res.ok) {
      var err = new Error(parseErrorPayload(data, res.status, typeof data === 'string' ? data : ''));
      err.status = res.status;
      err.payload = data;
      throw err;
    }
    return data;
  }

  var refreshPromise = null;

  async function refreshSession() {
    if (refreshPromise) return refreshPromise;
    var current = loadSession();
    if (!current || !current.refresh_token) {
      saveSession(null);
      return null;
    }

    refreshPromise = (async function () {
      try {
        var data = await rawRequest('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: current.refresh_token })
        }, false);
        var next = normalizeSession(data);
        if (next) {
          saveSession(next);
          return next;
        }
        saveSession(null);
        return null;
      } catch (_) {
        saveSession(null);
        return null;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  }

  async function ensureFreshSession() {
    var session = loadSession();
    if (!session) return null;
    var now = Math.floor(Date.now() / 1000);
    if (session.expires_at && session.expires_at - now <= 60) {
      return refreshSession();
    }
    return session;
  }

  async function testConnection() {
    var data = await rawRequest('/rest/v1/school_settings?select=id,school_name&limit=1', {
      method: 'GET'
    }, false);
    return Array.isArray(data) ? data[0] || null : data;
  }

  function getRedirectUrl(explicit) {
    if (explicit) return explicit;
    if (global.location && global.location.href) {
      return String(global.location.href).split('#')[0].split('?')[0];
    }
    return '';
  }

  async function signUp(email, password, metadata, redirectTo) {
    var redir = getRedirectUrl(redirectTo);
    var endpoint = '/auth/v1/signup' + (redir ? '?redirect_to=' + encodeURIComponent(redir) : '');
    var data = await rawRequest(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: String(email || '').trim().toLowerCase(),
        password: String(password || ''),
        data: metadata || {}
      })
    }, false);
    var session = normalizeSession(data);
    if (session) {
      saveSession(session);
    }
    return {
      session: session,
      user: (session && session.user) || (data && data.user) || data || null,
      emailConfirmationRequired: !session
    };
  }

  async function resendVerificationEmail(email, redirectTo) {
    var redir = getRedirectUrl(redirectTo);
    var endpoint = '/auth/v1/resend' + (redir ? '?redirect_to=' + encodeURIComponent(redir) : '');
    return rawRequest(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'signup',
        email: String(email || '').trim().toLowerCase()
      })
    }, false);
  }

  function consumeAuthHashFromUrl() {
    try {
      if (!global.location || !global.location.hash) return null;
      var rawHash = String(global.location.hash).replace(/^#/, '');
      if (rawHash.indexOf('access_token=') === -1) return null;
      var params = new URLSearchParams(rawHash);
      var accessToken = params.get('access_token');
      if (!accessToken) return null;
      var session = normalizeSession({
        access_token: accessToken,
        refresh_token: params.get('refresh_token') || '',
        token_type: params.get('token_type') || 'bearer',
        expires_in: Number(params.get('expires_in') || 3600)
      });
      saveSession(session);
      if (global.history && typeof global.history.replaceState === 'function') {
        global.history.replaceState(null, '', String(global.location.href).split('#')[0]);
      }
      return {
        session: session,
        type: params.get('type') || 'signup'
      };
    } catch (_) {
      return null;
    }
  }

  // Creates an Auth user via signup WITHOUT overwriting the current Admin's active session.
  async function createAccountWithoutSwitchingSession(email, password, metadata) {
    var data = await rawRequest('/auth/v1/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: String(email || '').trim().toLowerCase(),
        password: String(password || ''),
        data: metadata || {}
      })
    }, false);
    var userObj = (data && data.user) || data || null;
    return {
      user: userObj,
      userId: userObj && userObj.id ? userObj.id : null,
      emailConfirmationRequired: !(data && data.access_token)
    };
  }

  async function signIn(email, password) {
    var data = await rawRequest('/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: String(email || '').trim().toLowerCase(),
        password: String(password || '')
      })
    }, false);
    var session = normalizeSession(data);
    if (!session) {
      throw new Error('Authentication succeeded but no session token was returned.');
    }
    saveSession(session);
    return session;
  }

  async function signOut() {
    var session = loadSession();
    try {
      if (session && session.access_token) {
        await rawRequest('/auth/v1/logout', { method: 'POST' }, true);
      }
    } catch (_) {
      // Clear local session regardless of remote logout status
    } finally {
      saveSession(null);
    }
  }

  async function getUser() {
    var session = await ensureFreshSession();
    if (!session) return null;
    try {
      var user = await rawRequest('/auth/v1/user', { method: 'GET' }, true);
      if (user && user.id) {
        session.user = user;
        saveSession(session);
      }
      return user;
    } catch (err) {
      if (err && err.status === 401) {
        var refreshed = await refreshSession();
        if (refreshed) {
          return rawRequest('/auth/v1/user', { method: 'GET' }, true);
        }
        saveSession(null);
      }
      return null;
    }
  }

  function encodeQueryParams(params) {
    var parts = [];
    Object.keys(params || {}).forEach(function (key) {
      var val = params[key];
      if (val !== undefined && val !== null && val !== '') {
        parts.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(val)));
      }
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  async function rpc(fnName, params) {
    return rawRequest('/rest/v1/rpc/' + encodeURIComponent(fnName), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params || {})
    }, true);
  }

  async function select(table, options) {
    var opts = options || {};
    var query = Object.assign({}, opts.filters || {});
    query.select = opts.select || '*';
    if (opts.order) query.order = opts.order;
    if (opts.limit !== undefined && opts.limit !== null) query.limit = opts.limit;
    if (opts.offset !== undefined && opts.offset !== null) query.offset = opts.offset;

    return rawRequest('/rest/v1/' + encodeURIComponent(table) + encodeQueryParams(query), {
      method: 'GET'
    }, opts.useAuth !== false);
  }

  async function insert(table, rows) {
    return rawRequest('/rest/v1/' + encodeURIComponent(table), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(rows)
    }, true);
  }

  async function upsert(table, rows, onConflict) {
    var qs = onConflict ? '?on_conflict=' + encodeURIComponent(onConflict) : '';
    return rawRequest('/rest/v1/' + encodeURIComponent(table) + qs, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify(rows)
    }, true);
  }

  async function update(table, matchFilters, patch) {
    return rawRequest('/rest/v1/' + encodeURIComponent(table) + encodeQueryParams(matchFilters), {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'return=representation'
      },
      body: JSON.stringify(patch)
    }, true);
  }

  async function remove(table, matchFilters) {
    return rawRequest('/rest/v1/' + encodeURIComponent(table) + encodeQueryParams(matchFilters), {
      method: 'DELETE',
      headers: {
        Prefer: 'return=representation'
      }
    }, true);
  }

  function sanitizeStoragePath(path) {
    return String(path || '')
      .replace(/^\/+/, '')
      .split('/')
      .map(function (seg) {
        return encodeURIComponent(seg.replace(/[^a-zA-Z0-9._-]/g, '_'));
      })
      .join('/');
  }

  function getPublicUrl(bucket, objectPath) {
    var cfg = requireConfigured();
    var b = encodeURIComponent(bucket || DEFAULT_BUCKET);
    return cfg.url + '/storage/v1/object/public/' + b + '/' + sanitizeStoragePath(objectPath);
  }

  async function uploadFile(bucket, objectPath, file) {
    var cfg = requireConfigured();
    var session = await ensureFreshSession();
    if (!session || !session.access_token) {
      throw new Error('You must sign in to upload files.');
    }
    var b = encodeURIComponent(bucket || DEFAULT_BUCKET);
    var safePath = sanitizeStoragePath(objectPath);
    var res = await getFetch()(cfg.url + '/storage/v1/object/' + b + '/' + safePath, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: 'Bearer ' + session.access_token,
        'Content-Type': (file && file.type) || 'application/octet-stream',
        'x-upsert': 'true'
      },
      body: file
    });
    var text = await res.text();
    var data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
    if (!res.ok) {
      throw new Error(parseErrorPayload(data, res.status, 'File upload failed.'));
    }
    return {
      path: objectPath,
      publicUrl: cfg.url + '/storage/v1/object/public/' + b + '/' + safePath,
      data: data
    };
  }

  async function removeFile(bucket, objectPath) {
    var b = encodeURIComponent(bucket || DEFAULT_BUCKET);
    return rawRequest('/storage/v1/object/' + b + '/' + sanitizeStoragePath(objectPath), {
      method: 'DELETE'
    }, true);
  }

  // ---- Pure Client-Side Valid PDF-1.4 Generator for Digital Report Cards ----
  function pdfAscii(str) {
    return String(str == null ? '' : str)
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function buildPdfBytes(lines) {
    var commands = [];
    commands.push('BT');
    var y = 785;
    for (var i = 0; i < lines.length; i++) {
      var item = lines[i];
      if (y < 48) break;
      var font = item.bold ? '/F2' : '/F1';
      var size = item.size || 10;
      var x = item.x || 44;
      commands.push(font + ' ' + size + ' Tf');
      commands.push('1 0 0 1 ' + x + ' ' + y + ' Tm');
      commands.push('(' + pdfAscii(item.text) + ') Tj');
      y -= (item.gap || (size + 6));
    }
    commands.push('ET');
    var stream = commands.join('\n');

    var objs = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
      '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
      '6 0 obj\n<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream\nendobj\n'
    ];

    var pdf = '%PDF-1.4\n';
    var offsets = [0];
    for (var j = 0; j < objs.length; j++) {
      offsets.push(pdf.length);
      pdf += objs[j];
    }
    var xrefPos = pdf.length;
    pdf += 'xref\n0 ' + (objs.length + 1) + '\n';
    pdf += '0000000000 65535 f \n';
    for (var k = 1; k < offsets.length; k++) {
      pdf += String(offsets[k]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';

    var bytes = new Uint8Array(pdf.length);
    for (var b = 0; b < pdf.length; b++) {
      bytes[b] = pdf.charCodeAt(b) & 0x7f;
    }
    return bytes;
  }

  function generateReportCardPdfBlob(report) {
    var r = report || {};
    var rows = Array.isArray(r.rows) ? r.rows : [];
    var lines = [
      { text: r.schoolName || 'SARASWATI VIDYA MANDIR, BIRSA DAHAR, ROURKELA', bold: true, size: 14, gap: 18 },
      { text: (r.affiliation || 'CBSE Affiliation No.: 1530015') + '   |   SVM Digital Campus', size: 9, gap: 16 },
      { text: 'OFFICIAL DIGITAL REPORT CARD', bold: true, size: 13, gap: 18 },
      { text: '--------------------------------------------------------------------------------------------------', size: 9, gap: 14 },
      { text: 'Student Name : ' + (r.studentName || '-') + '       Admission No.: ' + (r.admissionNo || '-'), bold: true, size: 10, gap: 15 },
      { text: 'Class & Sec  : ' + (r.className || '-') + '       Roll No.: ' + (r.rollNo || '-') + '       Exam: ' + (r.examName || '-'), size: 10, gap: 18 },
      { text: '--------------------------------------------------------------------------------------------------', size: 9, gap: 14 },
      { text: 'SUBJECT                              OBTAINED       MAX MARKS      GRADE    REMARKS', bold: true, size: 9.5, gap: 14 },
      { text: '--------------------------------------------------------------------------------------------------', size: 9, gap: 14 }
    ];

    var totalObt = 0;
    var totalMax = 0;
    rows.forEach(function (item) {
      var obt = Number(item.marks_obtained || 0);
      var max = Number(item.max_marks || 100);
      totalObt += obt;
      totalMax += max;
      var subj = String(item.subject_name || 'Subject').slice(0, 32).padEnd(34, ' ');
      var obtStr = String(obt).padEnd(14, ' ');
      var maxStr = String(max).padEnd(14, ' ');
      var gradeStr = String(item.grade || '-').padEnd(8, ' ');
      var remStr = String(item.remarks || '').slice(0, 22);
      lines.push({
        text: subj + ' ' + obtStr + ' ' + maxStr + ' ' + gradeStr + ' ' + remStr,
        size: 9.5,
        gap: 15
      });
    });

    var pct = totalMax > 0 ? ((totalObt / totalMax) * 100).toFixed(2) : '0.00';
    lines.push({ text: '--------------------------------------------------------------------------------------------------', size: 9, gap: 15 });
    lines.push({ text: 'Total Marks Obtained : ' + totalObt + ' / ' + totalMax + '       Overall Percentage : ' + pct + '%', bold: true, size: 11, gap: 18 });
    lines.push({ text: 'Attendance Summary   : ' + (r.attendanceSummary || 'Recorded in SVM Digital Campus'), size: 10, gap: 18 });
    lines.push({ text: 'Generated On         : ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC', size: 8.5, gap: 14 });
    lines.push({ text: 'Note: System-generated digital academic statement from SVM Digital Campus.', size: 8.5, gap: 14 });

    var bytes = buildPdfBytes(lines);
    if (typeof Blob !== 'undefined') {
      return new Blob([bytes], { type: 'application/pdf' });
    }
    return bytes;
  }

  global.SVMSupabase = {
    DEFAULT_BUCKET: DEFAULT_BUCKET,
    getConfig: getConfig,
    loadSession: loadSession,
    saveSession: saveSession,
    ensureFreshSession: ensureFreshSession,
    refreshSession: refreshSession,
    testConnection: testConnection,
    signUp: signUp,
    resendVerificationEmail: resendVerificationEmail,
    consumeAuthHashFromUrl: consumeAuthHashFromUrl,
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
    removeFile: removeFile,
    getPublicUrl: getPublicUrl,
    generateReportCardPdfBlob: generateReportCardPdfBlob
  };
})(typeof window !== 'undefined' ? window : globalThis);
