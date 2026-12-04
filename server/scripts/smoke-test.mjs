// End-to-end API smoke test for The Helping Hand backend.
// Usage:  cd server && bun scripts/smoke-test.mjs
// Requires the API running at http://127.0.0.1:5000 and JWT_SECRET matching server/.env.
import '../src/loadEnv.js';
import jwt from 'jsonwebtoken';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5000';
const SECRET = process.env.JWT_SECRET;

if (!SECRET) {
  console.error('JWT_SECRET is not set. Configure server/.env before running the smoke test.');
  process.exit(1);
}

// Live credentials are never committed. Export TEST_EMAIL and TEST_PASSWORD for an
// account that exists in your own database to run the sign-in checks.
const TEST_EMAIL = process.env.TEST_EMAIL || '';
const TEST_PASSWORD = process.env.TEST_PASSWORD || '';

const tokenFor = (user) => jwt.sign(user, SECRET, { expiresIn: '1h' });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

async function call(path, { method = 'GET', token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) {
    payload = form;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

const owner = { id: 1, email: 'test-student@example.com', name: 'Test Student' };
const helper = { id: 4, email: 'test-helper@example.com', name: 'Test Helper' };

async function main() {
  const health = await call('/api/health');
  check('health endpoint', health.status === 200 && health.data.ok, JSON.stringify(health.data));

  // --- auth ---------------------------------------------------------------
  let liveToken = tokenFor(owner);
  if (TEST_EMAIL && TEST_PASSWORD) {
    const badLogin = await call('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_EMAIL, password: `${TEST_PASSWORD}-wrong` },
    });
    check('login rejects bad password', badLogin.status === 401);

    const login = await call('/api/auth/login', {
      method: 'POST',
      body: { email: TEST_EMAIL, password: TEST_PASSWORD },
    });
    check('login returns token', login.status === 200 && Boolean(login.data.token));
    liveToken = login.data?.token || tokenFor(owner);
  } else {
    console.log('SKIP  live sign-in checks — set TEST_EMAIL and TEST_PASSWORD to enable them.');
  }

  const noAuth = await call('/api/help/requests');
  check('private endpoint requires auth', noAuth.status === 401);

  const logout = await call('/api/auth/logout', { method: 'POST', token: liveToken });
  check('logout endpoint', logout.status === 200);

  // --- help requests ------------------------------------------------------
  const created = await call('/api/help/requests', {
    method: 'POST',
    token: tokenFor(owner),
    body: {
      title: 'Smoke test: need DBMS notes',
      description: 'Please share normalization notes for the midterm.',
      category: 'Academic Help',
      location: 'Library 2F',
    },
  });
  check('create help request', created.status === 201, `id=${created.data?.request?.id}`);
  const requestId = created.data?.request?.id;

  const offered = await call(`/api/help/requests/${requestId}/respond`, {
    method: 'POST',
    token: tokenFor(helper),
    body: { message: 'I can help with normalization tonight.' },
  });
  check('another student responds', offered.status === 201, String(offered.status));

  const duplicate = await call(`/api/help/requests/${requestId}/respond`, {
    method: 'POST',
    token: tokenFor(helper),
    body: { message: 'Second response should be rejected.' },
  });
  check('duplicate response rejected', duplicate.status === 409);

  const responses = await call(`/api/help/requests/${requestId}/responses`, { token: tokenFor(owner) });
  check(
    'owner sees responders',
    responses.status === 200 && responses.data.responses.length === 1,
    responses.data?.responses?.[0]?.helper_name
  );

  const foreignResponses = await call(`/api/help/requests/${requestId}/responses`, {
    token: tokenFor({ id: 2, email: 'test-other@example.com', name: 'Other Student' }),
  });
  check('outsider cannot read responders', foreignResponses.status === 403);

  const foreignEdit = await call(`/api/help/requests/${requestId}`, {
    method: 'PUT',
    token: tokenFor(helper),
    body: { title: 'hijacked' },
  });
  check('non-owner cannot edit request', foreignEdit.status === 403);

  const statusPatch = await call(`/api/help/requests/${requestId}/status`, {
    method: 'PATCH',
    token: tokenFor(owner),
    body: { status: 'Completed' },
  });
  check('owner updates status', statusPatch.status === 200 && statusPatch.data.request.status === 'Completed');

  const listed = await call('/api/help/requests?category=Academic%20Help', { token: tokenFor(owner) });
  check('category filter works', listed.status === 200 && Array.isArray(listed.data.requests));

  const deleted = await call(`/api/help/requests/${requestId}`, {
    method: 'DELETE',
    token: tokenFor(owner),
  });
  check('owner deletes request', deleted.status === 200);

  // --- volunteers ---------------------------------------------------------
  const volunteer = await call('/api/volunteers', {
    method: 'POST',
    token: tokenFor(owner),
    body: {
      department: 'Computer Science',
      semester: '6th',
      expertise: 'DBMS, Operating Systems',
      availability: 'Weekdays 6-9 PM',
      description: 'Happy to help with database design.',
    },
  });
  check('volunteer registration', [201, 409].includes(volunteer.status), String(volunteer.status));
  const volunteerId = volunteer.data?.volunteer?.id;

  const duplicateVolunteer = await call('/api/volunteers', {
    method: 'POST',
    token: tokenFor(owner),
    body: { department: 'CS', semester: '6th', expertise: 'x', availability: 'y' },
  });
  check('duplicate volunteer blocked', duplicateVolunteer.status === 409);

  if (volunteerId) {
    const volunteerUpdate = await call(`/api/volunteers/${volunteerId}`, {
      method: 'PUT',
      token: tokenFor(owner),
      body: { availability: 'Weekends 10 AM - 2 PM' },
    });
    check('volunteer update', volunteerUpdate.status === 200, volunteerUpdate.data?.volunteer?.availability);

    const volunteerList = await call('/api/volunteers', { token: tokenFor(owner) });
    check('volunteer listing', volunteerList.status === 200 && volunteerList.data.volunteers.length > 0);

    const volunteerDelete = await call(`/api/volunteers/${volunteerId}`, {
      method: 'DELETE',
      token: tokenFor(owner),
    });
    check('volunteer delete', volunteerDelete.status === 200);
  }

  // --- resources ----------------------------------------------------------
  const form = new FormData();
  form.set('title', 'Smoke test resource');
  form.set('subject', 'DBMS');
  form.set('course', 'B.Tech CSE');
  form.set('semester', '5th');
  form.set('description', 'Temporary upload created by the smoke test.');
  form.set('type', 'Study Guide');
  form.set('file', new File([new TextEncoder().encode('Normalization notes for the smoke test.')], 'notes.txt', { type: 'text/plain' }));

  const upload = await call('/api/resources', { method: 'POST', token: tokenFor(owner), form });
  check('resource upload', upload.status === 201, upload.data?.resource?.file_url || upload.data?.error);
  const resourceId = upload.data?.resource?.id;

  const badFile = new FormData();
  badFile.set('title', 'Bad file');
  badFile.set('subject', 'DBMS');
  badFile.set('description', 'Should be rejected');
  badFile.set('file', new File([new TextEncoder().encode('nope')], 'malware.exe', { type: 'application/octet-stream' }));
  const rejected = await call('/api/resources', { method: 'POST', token: tokenFor(owner), form: badFile });
  check('invalid file type rejected', rejected.status === 400);

  if (resourceId) {
    const download = await fetch(`${BASE}/api/resources/${resourceId}/download`, {
      headers: { Authorization: `Bearer ${tokenFor(helper)}` },
    });
    const body = await download.text();
    check(
      'resource download',
      download.status === 200 && body.includes('Normalization'),
      download.headers.get('content-disposition') || ''
    );

    const search = await call('/api/resources/search?search=Smoke', { token: tokenFor(owner) });
    check('resource search', search.status === 200 && search.data.resources.length >= 1);

    const foreignDelete = await call(`/api/resources/${resourceId}`, {
      method: 'DELETE',
      token: tokenFor(helper),
    });
    check('non-owner cannot delete resource', foreignDelete.status === 403);

    const ownDelete = await call(`/api/resources/${resourceId}`, {
      method: 'DELETE',
      token: tokenFor(owner),
    });
    check('owner deletes resource', ownDelete.status === 200);
  }

  // --- community ----------------------------------------------------------
  const post = await call('/api/posts', {
    method: 'POST',
    token: tokenFor(owner),
    body: { title: 'Smoke test post', content: 'Temporary community post.', tag: 'Noticeboard' },
  });
  check('create post', post.status === 201, `id=${post.data?.post?.id}`);
  const postId = post.data?.post?.id;

  if (postId) {
    const like = await call(`/api/posts/${postId}/like`, { method: 'POST', token: tokenFor(helper) });
    check('like post', like.status === 200 && like.data.liked === true);

    const unlike = await call(`/api/posts/${postId}/like`, { method: 'POST', token: tokenFor(helper) });
    check('unlike post', unlike.status === 200 && unlike.data.liked === false);

    const comment = await call(`/api/posts/${postId}/comments`, {
      method: 'POST',
      token: tokenFor(helper),
      body: { content: 'Smoke test comment' },
    });
    check('create comment', comment.status === 201);
    const commentId = comment.data?.comment?.id;

    const comments = await call(`/api/posts/${postId}/comments`, { token: tokenFor(owner) });
    check('list comments', comments.status === 200 && comments.data.comments.length === 1);

    const foreignCommentDelete = await call(`/api/comments/${commentId}`, {
      method: 'DELETE',
      token: tokenFor(owner),
    });
    check('cannot delete another student comment', foreignCommentDelete.status === 403);

    const commentDelete = await call(`/api/comments/${commentId}`, {
      method: 'DELETE',
      token: tokenFor(helper),
    });
    check('delete own comment', commentDelete.status === 200);

    const edit = await call(`/api/posts/${postId}`, {
      method: 'PUT',
      token: tokenFor(owner),
      body: { content: 'Edited by the smoke test.' },
    });
    check('edit post', edit.status === 200);

    const feed = await call('/api/posts?limit=5&offset=0', { token: tokenFor(owner) });
    check('paginated feed', feed.status === 200 && feed.data.posts.length <= 5 && 'hasMore' in feed.data);

    const foreignPostDelete = await call(`/api/posts/${postId}`, {
      method: 'DELETE',
      token: tokenFor(helper),
    });
    check('non-owner cannot delete post', foreignPostDelete.status === 403);

    const postDelete = await call(`/api/posts/${postId}`, { method: 'DELETE', token: tokenFor(owner) });
    check('owner deletes post', postDelete.status === 200);
  }

  // --- profile / settings -------------------------------------------------
  const profile = await call('/api/profile/me', { token: tokenFor(owner) });
  check('profile aggregate', profile.status === 200 && Boolean(profile.data.user));

  const profileUpdate = await call('/api/profile/me', {
    method: 'PUT',
    token: tokenFor(owner),
    body: { phone: '+1 555 010 0000', department: 'Computer Science', semester: '6th' },
  });
  check('profile update', profileUpdate.status === 200, profileUpdate.data?.user?.phone);

  const settings = await call('/api/settings', { token: tokenFor(owner) });
  check('settings load', settings.status === 200 && Boolean(settings.data.account), settings.data?.account?.email);

  const settingsUpdate = await call('/api/settings', {
    method: 'PUT',
    token: tokenFor(owner),
    body: { theme: 'light' },
  });
  check('theme update', settingsUpdate.status === 200);

  const wrongPassword = await call('/api/settings/password', {
    method: 'POST',
    token: tokenFor(owner),
    body: { currentPassword: 'not-the-password', newPassword: 'brand-new-pass-1' },
  });
  check('password change verifies current password', wrongPassword.status === 401);

  // --- AI -----------------------------------------------------------------
  const aiStatus = await call('/api/ai/status', { token: tokenFor(owner) });
  check('ai status endpoint', aiStatus.status === 200, JSON.stringify(aiStatus.data));

  const aiChat = await call('/api/ai/chat', {
    method: 'POST',
    token: tokenFor(owner),
    body: { message: 'Explain database normalization in one sentence.' },
  });
  const aiExpected = aiStatus.data?.configured ? 200 : 503;
  check('ai chat endpoint responds', aiChat.status === aiExpected, `status ${aiChat.status}`);

  const conversations = await call('/api/ai/conversations', { token: tokenFor(owner) });
  check('conversation list', conversations.status === 200);

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length) process.exitCode = 1;
}

main().catch((err) => {
  console.error('Smoke test crashed:', err);
  process.exitCode = 1;
});
