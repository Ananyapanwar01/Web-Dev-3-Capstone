// Campus Management - single-page frontend (plain JS, no build step).
// Flow: boot() -> route() (hash router) -> page function renders into #page.
(function () {
  'use strict';

  // ======================= helpers =======================
  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const raw = (html) => ({ html }); // marks a table cell as trusted HTML (build it with esc()!)
  const fmtDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
  const fmtTime = (d) => (d ? new Date(d).toLocaleString() : '');
  const badge = (text, cls = '') => raw(`<span class="badge ${cls}">${esc(text)}</span>`);

  const state = { user: null, profile: null, socket: null, path: '' };
  const app = $('#app');

  function table(headers, rows, empty = 'No records found.') {
    if (!rows.length) return `<p class="muted">${esc(empty)}</p>`;
    const cell = (c) => (c && c.html !== undefined ? c.html : esc(c));
    return `<div class="tablewrap"><table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr${r.cls ? ` class="${r.cls}"` : ''}>${r.map((c) => `<td>${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  function pager(meta) {
    if (!meta || meta.totalPages <= 1) return meta ? `<p class="muted">${meta.total} record(s)</p>` : '';
    return `<div class="pager">
      <button class="btn secondary sm" data-page="${meta.page - 1}" ${meta.page <= 1 ? 'disabled' : ''}>Prev</button>
      <span>Page ${meta.page} of ${meta.totalPages} (${meta.total} records)</span>
      <button class="btn secondary sm" data-page="${meta.page + 1}" ${meta.page >= meta.totalPages ? 'disabled' : ''}>Next</button></div>`;
  }

  function flash(root, msg, type = 'error') {
    const el = $('#msg', root);
    if (el) el.innerHTML = msg ? `<div class="alert ${type}">${esc(msg)}</div>` : '';
    if (msg) window.scrollTo(0, 0);
  }

  // Runs an action; shows an error (or success message) in the page's #msg box.
  async function run(root, fn, okMsg) {
    try { await fn(); flash(root, okMsg || '', 'success'); } catch (e) { flash(root, Api.errorText(e)); }
  }

  function toast(text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    $('#toasts').appendChild(el);
    setTimeout(() => el.remove(), 5000);
  }

  // Builds one form field. f = { name, label, type, required, source, label(fn), options }
  function fieldHtml(f, options) {
    const req = f.required ? 'required' : '';
    let input;
    if (f.source || f.options) {
      const opts = options || f.options;
      input = `<select name="${f.name}" ${req}><option value="">${f.required ? '-- select --' : '-- none --'}</option>
        ${opts.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select>`;
    } else if (f.type === 'textarea') {
      input = `<textarea name="${f.name}" ${req}></textarea>`;
    } else {
      input = `<input name="${f.name}" type="${f.type || 'text'}" ${req}>`;
    }
    return `<label>${esc(f.title)}${f.required ? ' *' : ''}${input}</label>`;
  }

  // Reads a form into an object; empty optional fields are omitted (the API rejects empty strings).
  function readForm(form, fields) {
    const out = {};
    fields.forEach((f) => {
      const v = form.elements[f.name].value.trim();
      if (v === '') return;
      out[f.name] = f.type === 'number' ? Number(v) : v;
    });
    return out;
  }

  const loadOptions = async (f) => (await Api.get(f.source, { limit: 100 })).data.map((x) => ({ value: x._id, label: f.label(x) }));

  // ======================= generic admin CRUD page =======================
  function resourcePage(cfg) {
    return async (root) => {
      let page = 1;
      let search = '';
      const opts = {};
      for (const f of cfg.fields) if (f.source) opts[f.name] = await loadOptions(f);

      root.innerHTML = `<h2>${esc(cfg.title)}</h2><div id="msg"></div>
        <details class="card"><summary>+ Add new</summary>
          <form id="createForm">${cfg.fields.map((f) => fieldHtml(f, opts[f.name])).join('')}<button class="btn">Create</button></form></details>
        ${cfg.search ? '<form id="searchForm" class="row card"><label>Search<input name="q" placeholder="Type and press Search"></label><button class="btn secondary">Search</button></form>' : ''}
        <div id="list"></div>`;

      async function load() {
        const res = await Api.get(cfg.path, { page, limit: 10, search });
        const rows = res.data.map((r) => {
          const row = cfg.row(r);
          if (!cfg.canDelete || cfg.canDelete(r)) row.push(raw(`<button class="btn danger sm" data-del="${esc(r._id)}">${esc(cfg.deleteLabel)}</button>`));
          else row.push('');
          return row;
        });
        $('#list', root).innerHTML = table([...cfg.headers, 'Action'], rows) + pager(res.meta);
      }

      root.onsubmit = (e) => {
        e.preventDefault();
        if (e.target.id === 'searchForm') { search = e.target.elements.q.value.trim(); page = 1; return run(root, load); }
        return run(root, async () => {
          await Api.post(cfg.path, readForm(e.target, cfg.fields));
          e.target.reset();
          await load();
        }, `${cfg.single} created.`);
      };
      root.onclick = (e) => {
        const del = e.target.closest('[data-del]');
        const pg = e.target.closest('[data-page]');
        if (pg) { page = Number(pg.dataset.page); run(root, load); }
        if (del && window.confirm(`${cfg.deleteLabel} this ${cfg.single.toLowerCase()}?`)) {
          run(root, async () => { await Api.del(`${cfg.path}/${del.dataset.del}`); await load(); }, `${cfg.single}: ${cfg.deleteLabel.toLowerCase()} done.`);
        }
      };
      await load();
    };
  }

  const studentLabel = (s) => `${s.studentId} - ${s.userId?.name || ''}`;

  const cfgStudents = {
    title: 'Students', single: 'Student', path: '/students', search: true, deleteLabel: 'Deactivate',
    headers: ['Student ID', 'Name', 'Email', 'Department', 'Year', 'Section', 'Active'],
    row: (r) => [r.studentId, r.userId?.name, r.userId?.email, r.department, r.academicYear, r.sectionId?.sectionCode || '-', r.userId?.isActive ? badge('Yes', 'ok') : badge('No', 'bad')],
    canDelete: (r) => r.userId?.isActive,
    fields: [
      { name: 'name', title: 'Name', required: true }, { name: 'email', title: 'Email', type: 'email', required: true },
      { name: 'password', title: 'Password (8+ chars, letter + number)', type: 'password', required: true },
      { name: 'studentId', title: 'Student ID (e.g. S2024011)', required: true }, { name: 'department', title: 'Department', required: true },
      { name: 'academicYear', title: 'Academic year (1-8)', type: 'number', required: true }, { name: 'phone', title: 'Phone' },
      { name: 'sectionId', title: 'Section', source: '/sections', label: (s) => `${s.sectionCode} - ${s.sectionName}` },
    ],
  };
  const cfgFaculty = {
    title: 'Faculty', single: 'Faculty member', path: '/faculty', search: true, deleteLabel: 'Deactivate',
    headers: ['Faculty ID', 'Name', 'Email', 'Department', 'Designation', 'Active'],
    row: (r) => [r.facultyId, r.userId?.name, r.userId?.email, r.department, r.designation, r.userId?.isActive ? badge('Yes', 'ok') : badge('No', 'bad')],
    canDelete: (r) => r.userId?.isActive,
    fields: [
      { name: 'name', title: 'Name', required: true }, { name: 'email', title: 'Email', type: 'email', required: true },
      { name: 'password', title: 'Password (8+ chars, letter + number)', type: 'password', required: true },
      { name: 'facultyId', title: 'Faculty ID (e.g. F004)', required: true }, { name: 'department', title: 'Department', required: true },
      { name: 'designation', title: 'Designation', required: true }, { name: 'phone', title: 'Phone' },
    ],
  };
  const cfgCourses = {
    title: 'Courses', single: 'Course', path: '/courses', search: true, deleteLabel: 'Delete',
    headers: ['Code', 'Name', 'Department', 'Credits', 'Year'],
    row: (r) => [r.courseCode, r.courseName, r.department, r.credits, r.academicYear ?? '-'],
    fields: [
      { name: 'courseName', title: 'Course name', required: true }, { name: 'courseCode', title: 'Course code', required: true },
      { name: 'department', title: 'Department', required: true }, { name: 'credits', title: 'Credits (1-10)', type: 'number' },
      { name: 'academicYear', title: 'Academic year (1-8)', type: 'number' }, { name: 'description', title: 'Description', type: 'textarea' },
    ],
  };
  const cfgSections = {
    title: 'Sections', single: 'Section', path: '/sections', search: true, deleteLabel: 'Delete',
    headers: ['Code', 'Name', 'Department', 'Year'],
    row: (r) => [r.sectionCode, r.sectionName, r.department, r.academicYear],
    fields: [
      { name: 'sectionName', title: 'Section name', required: true }, { name: 'sectionCode', title: 'Section code', required: true },
      { name: 'department', title: 'Department', required: true }, { name: 'academicYear', title: 'Academic year (1-8)', type: 'number', required: true },
    ],
  };
  const cfgAssignments = {
    title: 'Teaching Assignments', single: 'Assignment', path: '/assignments', deleteLabel: 'Remove',
    headers: ['Faculty', 'Course', 'Section'],
    row: (r) => [`${r.facultyId?.facultyId || ''} - ${r.facultyId?.userId?.name || ''}`, `${r.courseId?.courseCode} - ${r.courseId?.courseName}`, r.sectionId?.sectionCode],
    fields: [
      { name: 'facultyId', title: 'Faculty', required: true, source: '/faculty', label: (f) => `${f.facultyId} - ${f.userId?.name || ''}` },
      { name: 'courseId', title: 'Course', required: true, source: '/courses', label: (c) => `${c.courseCode} - ${c.courseName}` },
      { name: 'sectionId', title: 'Section', required: true, source: '/sections', label: (s) => `${s.sectionCode} - ${s.sectionName}` },
    ],
  };
  const cfgEnrolments = {
    title: 'Enrolments', single: 'Enrolment', path: '/enrolments', deleteLabel: 'Drop',
    headers: ['Student', 'Course', 'Section', 'Status', 'Enrolled'],
    row: (r) => [`${r.studentId?.studentId || ''} - ${r.studentId?.userId?.name || ''}`, `${r.courseId?.courseCode} - ${r.courseId?.courseName}`,
      r.sectionId?.sectionCode, badge(r.status, r.status === 'active' ? 'ok' : 'bad'), fmtDate(r.enrolledAt)],
    canDelete: (r) => r.status === 'active',
    fields: [
      { name: 'studentId', title: 'Student', required: true, source: '/students', label: studentLabel },
      { name: 'courseId', title: 'Course', required: true, source: '/courses', label: (c) => `${c.courseCode} - ${c.courseName}` },
      { name: 'sectionId', title: "Section (default: student's section)", source: '/sections', label: (s) => `${s.sectionCode} - ${s.sectionName}` },
    ],
  };

  // ======================= login =======================
  function renderLogin() {
    app.innerHTML = `<div class="login card"><h2>Campus Management</h2><div id="msg"></div>
      <form id="loginForm">
        <label>Email<input name="email" type="email" required autofocus></label>
        <label>Password<input name="password" type="password" required></label>
        <button class="btn">Log in</button></form>
      <p class="muted">Demo (after <code>npm run seed</code>): admin@campus.test, faculty1@campus.test, student1@campus.test &mdash; password Password@123</p></div>`;
    app.onsubmit = (e) => {
      e.preventDefault();
      run(app, async () => {
        const res = await Api.post('/auth/login', { email: e.target.elements.email.value.trim(), password: e.target.elements.password.value });
        Api.tokens.set(res.data.accessToken, res.data.refreshToken);
        await loadMe();
        connectSocket();
        location.hash = '#/dashboard';
      });
    };
  }

  async function loadMe() {
    const res = await Api.get('/users/me');
    state.user = res.data.user;
    state.profile = res.data.profile;
  }

  async function logout() {
    const refreshToken = Api.tokens.refresh;
    if (refreshToken) { try { await Api.post('/auth/logout', { refreshToken }); } catch (e) { /* ignore */ } }
    endSession();
    location.hash = '#/login';
  }

  function endSession() {
    Api.tokens.clear();
    state.user = null; state.profile = null;
    if (state.socket) { state.socket.disconnect(); state.socket = null; }
  }

  // ======================= real time (Socket.IO) =======================
  function connectSocket() {
    if (typeof io === 'undefined') return; // socket.io client script not loaded
    if (state.socket) state.socket.disconnect();
    let retries = 0;
    const socket = io(Api.base || undefined, { auth: (cb) => cb({ token: Api.tokens.access }) });
    state.socket = socket;
    socket.on('connect', () => { retries = 0; });
    // A rejected handshake (e.g. expired access token) is not retried automatically: refresh, then reconnect.
    socket.on('connect_error', () => {
      if (retries++ >= 2) return;
      Api.refreshSession().then(() => socket.connect()).catch(() => {});
    });
    socket.on('announcement:new', (a) => {
      toast(`New announcement: ${a.title}`);
      if (state.path === '/announcements') route();
    });
    socket.on('attendance:updated', (u) => {
      toast(`Your attendance was ${u.action}: ${u.attendance.status}`);
      if (state.path === '/my-attendance') route();
    });
  }

  // ======================= pages =======================
  async function dashboardPage(root) {
    const { user, profile } = state;
    let html = `<h2>Welcome, ${esc(user.name)}</h2>
      <div class="card"><b>Role:</b> ${esc(user.role)} &nbsp; <b>Email:</b> ${esc(user.email)}`;
    if (user.role === 'student') html += ` &nbsp; <b>Student ID:</b> ${esc(profile.studentId)} &nbsp; <b>Section:</b> ${esc(profile.sectionId?.sectionCode || '-')}`;
    if (user.role === 'faculty') html += ` &nbsp; <b>Faculty ID:</b> ${esc(profile.facultyId)} &nbsp; <b>Designation:</b> ${esc(profile.designation)}`;
    html += '</div>';

    if (user.role === 'admin') {
      const [enr, sec] = await Promise.all([Api.get('/reports/course-enrolments'), Api.get('/reports/section-summary')]);
      html += `<h3>Enrolments per course</h3>${table(['Code', 'Course', 'Department', 'Enrolled', 'Sections'], enr.data.map((r) => [r.courseCode, r.courseName, r.department, r.enrolledStudents, r.sectionCount]))}
        <h3>Section summary</h3>${table(['Code', 'Name', 'Students', 'Courses', 'Faculty', 'Active enrolments'], sec.data.map((r) => [r.sectionCode, r.sectionName, r.studentCount, r.courseCount, r.facultyCount, r.activeEnrolments]))}`;
    } else if (user.role === 'faculty') {
      const res = await Api.get('/faculty/my-courses');
      html += `<h3>My classes</h3>${table(['Course', 'Section', 'Enrolled students'], res.data.map((r) => [`${r.course.courseCode} - ${r.course.courseName}`, r.section.sectionCode, r.enrolledStudents]))}`;
    } else {
      const res = await Api.get('/enrolments/my-courses');
      html += `<h3>My courses</h3>${table(['Course', 'Credits', 'Section', 'Faculty'], res.data.map((r) => [`${r.course.courseCode} - ${r.course.courseName}`, r.course.credits, r.section.sectionCode, r.faculty.map((f) => f.name).join(', ')]))}`;
    }
    root.innerHTML = html;
  }

  // ---- student: own attendance ----
  async function myAttendancePage(root) {
    let page = 1;
    const summary = (await Api.get(`/attendance/summary/${state.profile._id}`)).data;
    root.innerHTML = `<h2>My Attendance</h2>
      <p>Overall: <b>${summary.overall.percentage}%</b> (${summary.overall.attended} of ${summary.overall.totalRecords} classes). Minimum required: ${summary.threshold}%.</p>
      ${table(['Course', 'Classes', 'Attended', 'Absent', 'Percentage', 'Status'],
    summary.subjects.map((s) => Object.assign([`${s.courseCode} - ${s.courseName}`, s.totalClasses, s.attended, s.absent, `${s.percentage}%`,
      s.belowThreshold ? badge('Below threshold', 'bad') : badge('OK', 'ok')], { cls: s.belowThreshold ? 'low' : '' })), 'No attendance recorded yet.')}
      <h3>Records</h3><div id="list"></div>`;
    async function load() {
      const res = await Api.get('/attendance', { page, limit: 10 });
      $('#list', root).innerHTML = table(['Date', 'Session', 'Course', 'Section', 'Status'],
        res.data.map((r) => [fmtDate(r.sessionDate), r.sessionNumber, r.courseId?.courseCode, r.sectionId?.sectionCode, badge(r.status, r.status === 'present' ? 'ok' : 'bad')])) + pager(res.meta);
    }
    root.onclick = (e) => { const pg = e.target.closest('[data-page]'); if (pg) { page = Number(pg.dataset.page); run(root, load); } };
    await load();
  }

  // ---- faculty: mark attendance for a whole class ----
  async function markAttendancePage(root) {
    const assigns = (await Api.get('/faculty/my-courses')).data;
    if (!assigns.length) { root.innerHTML = '<h2>Mark Attendance</h2><p class="muted">You have no assigned classes yet.</p>'; return; }
    const today = new Date().toISOString().slice(0, 10); // UTC date, matches the server's "no future dates" rule
    root.innerHTML = `<h2>Mark Attendance</h2><div id="msg"></div>
      <form id="loadForm" class="card row">
        <label>Class<select name="cls">${assigns.map((a, i) => `<option value="${i}">${esc(a.course.courseCode)} / ${esc(a.section.sectionCode)} (${a.enrolledStudents} students)</option>`).join('')}</select></label>
        <label>Date<input type="date" name="date" value="${today}" max="${today}" required></label>
        <label>Session no.<input type="number" name="session" value="1" min="1" max="10"></label>
        <button class="btn">Load students</button></form>
      <form id="markForm" hidden></form>`;
    let current = null;
    root.onsubmit = (e) => {
      e.preventDefault();
      if (e.target.id === 'loadForm') {
        return run(root, async () => {
          const f = e.target.elements;
          const a = assigns[f.cls.value];
          const res = await Api.get(`/courses/${a.course._id}/students`, { sectionId: a.section._id, limit: 100 });
          current = { courseId: a.course._id, sectionId: a.section._id, sessionDate: f.date.value, sessionNumber: Number(f.session.value) || 1 };
          const form = $('#markForm', root);
          form.hidden = false;
          form.innerHTML = `<h3>${esc(a.course.courseCode)} / ${esc(a.section.sectionCode)} &mdash; ${esc(current.sessionDate)}, session ${current.sessionNumber}</h3>
            ${table(['Student ID', 'Name', 'Present', 'Absent'], res.data.map((en) => {
    const id = en.studentId._id;
    return Object.assign([en.studentId.studentId, en.studentId.userId?.name,
      raw(`<input type="radio" name="s_${esc(id)}" value="present" checked>`), raw(`<input type="radio" name="s_${esc(id)}" value="absent">`)], { id });
  }), 'No enrolled students in this class.')}
            ${res.data.length ? '<button class="btn">Submit attendance</button>' : ''}`;
          form.dataset.ids = JSON.stringify(res.data.map((en) => en.studentId._id));
        });
      }
      return run(root, async () => {
        const ids = JSON.parse(e.target.dataset.ids);
        const records = ids.map((id) => ({ studentId: id, status: e.target.querySelector(`input[name="s_${id}"]:checked`).value }));
        await Api.post('/attendance', { ...current, records });
        e.target.hidden = true; e.target.innerHTML = '';
      }, 'Attendance saved. Students were notified in real time.');
    };
  }

  // ---- admin / faculty: browse + correct attendance records ----
  async function attendanceRecordsPage(root) {
    let page = 1;
    let courseId = '';
    const courses = (await Api.get('/courses', { limit: 100 })).data;
    root.innerHTML = `<h2>Attendance Records</h2><div id="msg"></div>
      <form id="filterForm" class="card row"><label>Course<select name="courseId"><option value="">All courses</option>
        ${courses.map((c) => `<option value="${esc(c._id)}">${esc(c.courseCode)} - ${esc(c.courseName)}</option>`).join('')}</select></label>
        <button class="btn secondary">Filter</button></form><div id="list"></div>`;
    async function load() {
      const res = await Api.get('/attendance', { page, limit: 10, courseId });
      $('#list', root).innerHTML = table(['Date', 'Session', 'Student', 'Course', 'Section', 'Status', 'Corrections', 'Action'],
        res.data.map((r) => [fmtDate(r.sessionDate), r.sessionNumber, `${r.studentId?.studentId || ''} - ${r.studentId?.userId?.name || ''}`,
          r.courseId?.courseCode, r.sectionId?.sectionCode, badge(r.status, r.status === 'present' ? 'ok' : 'bad'), r.history.length,
          raw(`<button class="btn sm secondary" data-fix="${esc(r._id)}" data-to="${r.status === 'present' ? 'absent' : 'present'}">Mark ${r.status === 'present' ? 'absent' : 'present'}</button>`)])) + pager(res.meta);
    }
    root.onsubmit = (e) => { e.preventDefault(); courseId = e.target.elements.courseId.value; page = 1; run(root, load); };
    root.onclick = (e) => {
      const pg = e.target.closest('[data-page]');
      const fix = e.target.closest('[data-fix]');
      if (pg) { page = Number(pg.dataset.page); run(root, load); }
      if (fix) {
        const reason = window.prompt(`Reason for changing this record to "${fix.dataset.to}" (min 3 characters):`);
        if (reason) run(root, async () => { await Api.patch(`/attendance/${fix.dataset.fix}`, { status: fix.dataset.to, reason }); await load(); }, 'Record corrected.');
      }
    };
    await load();
  }

  // ---- announcements ----
  async function announcementsPage(root) {
    const { user } = state;
    const canPost = user.role !== 'student';
    let page = 1;
    let courses = []; let sections = [];
    if (canPost) [courses, sections] = (await Promise.all([Api.get('/courses', { limit: 100 }), Api.get('/sections', { limit: 100 })])).map((r) => r.data);
    const targets = user.role === 'admin' ? ['university', 'course', 'section'] : ['course', 'section'];
    root.innerHTML = `<h2>Announcements</h2><div id="msg"></div>
      ${canPost ? `<details class="card"><summary>+ New announcement</summary><form id="createForm">
        <label>Title *<input name="title" required maxlength="150"></label>
        <label>Content *<textarea name="content" required></textarea></label>
        <label>Audience *<select name="targetType">${targets.map((t) => `<option value="${t}">${t}</option>`).join('')}</select></label>
        <label id="courseBox">Course<select name="courseId">${courses.map((c) => `<option value="${esc(c._id)}">${esc(c.courseCode)} - ${esc(c.courseName)}</option>`).join('')}</select></label>
        <label id="sectionBox">Section<select name="sectionId">${sections.map((s) => `<option value="${esc(s._id)}">${esc(s.sectionCode)} - ${esc(s.sectionName)}</option>`).join('')}</select></label>
        <button class="btn">Publish</button></form></details>` : ''}
      <div id="list"></div>`;

    const syncTarget = () => {
      const form = $('#createForm', root);
      if (!form) return;
      $('#courseBox', root).hidden = form.elements.targetType.value !== 'course';
      $('#sectionBox', root).hidden = form.elements.targetType.value !== 'section';
    };
    syncTarget();

    async function load() {
      const res = await Api.get('/announcements', { page, limit: 10 });
      $('#list', root).innerHTML = (res.data.length ? res.data.map((a) => {
        const target = a.targetType === 'course' ? `Course ${a.courseId?.courseCode || ''}` : a.targetType === 'section' ? `Section ${a.sectionId?.sectionCode || ''}` : 'University';
        const mine = user.role === 'admin' || a.createdBy?._id === user._id;
        return `<div class="card"><b>${esc(a.title)}</b> <span class="badge">${esc(target)}</span>
          <p>${esc(a.content).replace(/\n/g, '<br>')}</p>
          <span class="muted">By ${esc(a.createdBy?.name)} (${esc(a.createdBy?.role)}) &middot; ${esc(fmtTime(a.createdAt))}</span>
          ${mine ? ` <button class="btn danger sm" data-del="${esc(a._id)}">Delete</button>` : ''}</div>`;
      }).join('') : '<p class="muted">No announcements.</p>') + pager(res.meta);
    }

    root.onchange = (e) => { if (e.target.name === 'targetType') syncTarget(); };
    root.onsubmit = (e) => {
      e.preventDefault();
      run(root, async () => {
        const f = e.target.elements;
        const body = { title: f.title.value.trim(), content: f.content.value.trim(), targetType: f.targetType.value };
        if (body.targetType === 'course') body.courseId = f.courseId.value;
        if (body.targetType === 'section') body.sectionId = f.sectionId.value;
        await Api.post('/announcements', body);
        e.target.reset(); syncTarget(); page = 1;
        await load();
      }, 'Announcement published.');
    };
    root.onclick = (e) => {
      const pg = e.target.closest('[data-page]');
      const del = e.target.closest('[data-del]');
      if (pg) { page = Number(pg.dataset.page); run(root, load); }
      if (del && window.confirm('Delete this announcement?')) run(root, async () => { await Api.del(`/announcements/${del.dataset.del}`); await load(); }, 'Announcement deleted.');
    };
    await load();
  }

  // ---- reports (admin / faculty) ----
  async function reportsPage(root) {
    let threshold = '';
    let page = 1;
    root.innerHTML = `<h2>Reports</h2><div id="msg"></div>
      <h3>Subject-wise attendance</h3><div id="summary"></div>
      <h3>Low attendance</h3>
      <form id="lowForm" class="card row"><label>Threshold % (blank = default)<input name="t" type="number" min="0" max="100"></label><button class="btn secondary">Apply</button></form>
      <div id="low"></div>`;
    const summary = (await Api.get('/reports/attendance-summary')).data;
    $('#summary', root).innerHTML = table(['Course', 'Students', 'Classes', 'Attended', 'Absent', 'Percentage'],
      summary.subjects.map((s) => Object.assign([`${s.courseCode} - ${s.courseName}`, s.studentCount, s.totalClasses, s.attended, s.absent, `${s.percentage}%`], { cls: s.belowThreshold ? 'low' : '' })));
    async function loadLow() {
      const res = await Api.get('/reports/low-attendance', { threshold, page, limit: 10 });
      $('#low', root).innerHTML = `<p class="muted">Students below ${res.meta.threshold}%</p>` +
        table(['Student ID', 'Name', 'Course', 'Classes', 'Attended', 'Percentage'],
          res.data.map((r) => [r.studentId, r.name, `${r.courseCode} - ${r.courseName}`, r.totalClasses, r.attended, `${r.percentage}%`])) + pager(res.meta);
    }
    root.onsubmit = (e) => { e.preventDefault(); threshold = e.target.elements.t.value; page = 1; run(root, loadLow); };
    root.onclick = (e) => { const pg = e.target.closest('[data-page]'); if (pg) { page = Number(pg.dataset.page); run(root, loadLow); } };
    await loadLow();
  }

  // ---- profile ----
  async function profilePage(root) {
    const { user, profile } = state;
    root.innerHTML = `<h2>My Profile</h2><div id="msg"></div>
      <div class="card"><b>${esc(user.name)}</b> (${esc(user.role)})<br>${esc(user.email)}
        ${profile?.studentId ? `<br>Student ID: ${esc(profile.studentId)}` : ''}${profile?.facultyId ? `<br>Faculty ID: ${esc(profile.facultyId)}` : ''}
        ${profile?.department ? `<br>Department: ${esc(profile.department)}` : ''}</div>
      <form id="detailsForm" class="card"><h3>Update details</h3>
        <label>Name<input name="name" value="${esc(user.name)}" required minlength="2"></label>
        ${profile ? `<label>Phone<input name="phone" value="${esc(profile.phone || '')}"></label>` : ''}
        <button class="btn">Save</button></form>
      <form id="passwordForm" class="card"><h3>Change password</h3>
        <label>Current password<input name="currentPassword" type="password" required></label>
        <label>New password (8+ chars, letter + number)<input name="password" type="password" required></label>
        <button class="btn">Change password</button></form>`;
    root.onsubmit = (e) => {
      e.preventDefault();
      const f = e.target.elements;
      if (e.target.id === 'detailsForm') {
        run(root, async () => {
          const body = { name: f.name.value.trim() };
          if (f.phone && f.phone.value.trim()) body.phone = f.phone.value.trim();
          await Api.patch('/users/me', body);
          await loadMe();
        }, 'Profile updated.');
      } else {
        run(root, async () => {
          await Api.patch('/users/me', { currentPassword: f.currentPassword.value, password: f.password.value });
          endSession(); // the server revoked every session: log in again
          alert('Password changed. Please log in again.');
          location.hash = '#/login';
        });
      }
    };
  }

  // ======================= router =======================
  const ALL = ['admin', 'faculty', 'student'];
  const routes = {
    '/dashboard': { label: 'Dashboard', roles: ALL, render: dashboardPage },
    '/students': { label: 'Students', roles: ['admin'], render: resourcePage(cfgStudents) },
    '/faculty': { label: 'Faculty', roles: ['admin'], render: resourcePage(cfgFaculty) },
    '/courses': { label: 'Courses', roles: ['admin'], render: resourcePage(cfgCourses) },
    '/sections': { label: 'Sections', roles: ['admin'], render: resourcePage(cfgSections) },
    '/assignments': { label: 'Assignments', roles: ['admin'], render: resourcePage(cfgAssignments) },
    '/enrolments': { label: 'Enrolments', roles: ['admin'], render: resourcePage(cfgEnrolments) },
    '/mark-attendance': { label: 'Mark Attendance', roles: ['faculty'], render: markAttendancePage },
    '/attendance': { label: 'Attendance Records', roles: ['admin', 'faculty'], render: attendanceRecordsPage },
    '/my-attendance': { label: 'My Attendance', roles: ['student'], render: myAttendancePage },
    '/announcements': { label: 'Announcements', roles: ALL, render: announcementsPage },
    '/reports': { label: 'Reports', roles: ['admin', 'faculty'], render: reportsPage },
    '/profile': { label: 'Profile', roles: ALL, render: profilePage },
  };

  function renderShell(path) {
    const links = Object.entries(routes).filter(([, r]) => r.roles.includes(state.user.role))
      .map(([p, r]) => `<a href="#${p}" class="${p === path ? 'active' : ''}">${esc(r.label)}</a>`).join('');
    app.innerHTML = `<div class="topbar"><b>University Campus Management</b>
        <span>${esc(state.user.name)} (${esc(state.user.role)}) <button class="btn secondary sm" id="logoutBtn">Logout</button></span></div>
      <div class="layout"><nav class="nav">${links}</nav><main class="content" id="page"></main></div>`;
    $('#logoutBtn').onclick = logout;
  }

  async function route() {
    const path = location.hash.replace(/^#/, '') || '/dashboard';
    state.path = path;
    app.onsubmit = null;
    if (!state.user) {
      if (path !== '/login') { location.hash = '#/login'; return; }
      renderLogin();
      return;
    }
    const r = routes[path];
    if (!r || !r.roles.includes(state.user.role)) { location.hash = '#/dashboard'; return; }
    renderShell(path);
    const root = $('#page');
    root.innerHTML = '<p class="muted">Loading...</p>';
    try { await r.render(root); } catch (e) { root.innerHTML = `<div class="alert error">${esc(Api.errorText(e))}</div>`; }
  }

  async function boot() {
    if (Api.tokens.access || Api.tokens.refresh) {
      try { await loadMe(); connectSocket(); } catch (e) { endSession(); }
    }
    window.addEventListener('hashchange', route);
    window.addEventListener('session-expired', () => { endSession(); location.hash = '#/login'; });
    route();
  }

  boot();
}());
