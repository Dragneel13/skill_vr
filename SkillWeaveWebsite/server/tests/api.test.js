import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../index.js';
import { resetInMemoryDb } from '../db/index.js';
import { seedDatabase } from '../db/seed.js';

let server;
let baseUrl;

async function req(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

describe('SkillWeave Full-Stack API Integration Tests', () => {
  before(async () => {
    process.env.USE_IN_MEMORY_DB = 'true';
    await resetInMemoryDb();
    await seedDatabase();
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api`;
        resolve();
      });
    });
  });

  after(() => {
    server?.close();
  });

  it('health endpoint returns ok', async () => {
    const { status, data } = await req('/health');
    assert.equal(status, 200);
    assert.equal(data.status, 'ok');
  });

  it('registers a new user with 50 starter credits and logs in', async () => {
    const reg = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Alex Rivera',
        email: 'alex@skillweave.dev',
        password: 'password123',
        headline: 'Backend Developer',
      }),
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.user.credit_balance, 50);
    assert.ok(reg.data.token);

    const login = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'maya@skillweave.dev', password: 'password123' }),
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.name, 'Maya Lin');
  });

  it('computes reciprocal skill matches for Maya Lin', async () => {
    const login = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'maya@skillweave.dev', password: 'password123' }),
    });
    const token = login.data.token;

    const matchesRes = await req('/matches', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(matchesRes.status, 200);
    const topMatch = matchesRes.data.matches[0];
    assert.equal(topMatch.peer.name, 'Mateo Alvarez');
    assert.equal(topMatch.is_reciprocal, true);
    assert.ok(topMatch.can_teach_me.length > 0);
    assert.ok(topMatch.wants_to_learn_from_me.length > 0);
  });

  it('supports credit escrow on learning arrangements and release on completion', async () => {
    const alexLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'alex@skillweave.dev', password: 'password123' }),
    });
    const alexToken = alexLogin.data.token;

    const mayaLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'maya@skillweave.dev', password: 'password123' }),
    });
    const mayaId = mayaLogin.data.user.id;
    const mayaToken = mayaLogin.data.token;
    const mayaInitialBal = mayaLogin.data.user.credit_balance;

    // Alex proposes 20-credit session with Maya
    const createArr = await req('/arrangements', {
      method: 'POST',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({
        provider_id: mayaId,
        arrangement_type: 'credits',
        credit_amount: 20,
        notes: 'React architecture review',
      }),
    });
    assert.equal(createArr.status, 201);
    const arrId = createArr.data.arrangement.id;

    // Alex balance should now be 30 (50 - 20 escrow)
    const alexMe = await req('/auth/me', { headers: { Authorization: `Bearer ${alexToken}` } });
    assert.equal(alexMe.data.user.credit_balance, 30);

    // Maya completes the arrangement -> earns 20 credits
    const complete = await req(`/arrangements/${arrId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(complete.status, 200);
    assert.equal(complete.data.arrangement.status, 'completed');

    const mayaAfter = await req('/auth/me', { headers: { Authorization: `Bearer ${mayaToken}` } });
    assert.equal(mayaAfter.data.user.credit_balance, mayaInitialBal + 20);
  });

  it('creates a course and handles credit enrollment', async () => {
    const mayaLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'maya@skillweave.dev', password: 'password123' }),
    });
    const mayaToken = mayaLogin.data.token;

    const createCourse = await req('/courses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({
        title: 'PostgreSQL Indexing Deep Dive',
        description: 'Practical B-Tree and GIN indexing workshop',
        category: 'Engineering',
        pricing_model: 'credits',
        price_credits: 10,
      }),
    });
    assert.equal(createCourse.status, 201);
    const courseId = createCourse.data.course.id;

    const alexLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'alex@skillweave.dev', password: 'password123' }),
    });
    const alexToken = alexLogin.data.token;

    const enroll = await req(`/courses/${courseId}/enroll`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({ payment_mode: 'credits' }),
    });
    assert.equal(enroll.status, 201);
    assert.equal(enroll.data.enrollment.course_id, courseId);
  });

  it('verifies practical competency via rubric-scored mentor review', async () => {
    const alexLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'alex@skillweave.dev', password: 'password123' }),
    });
    const alexToken = alexLogin.data.token;
    const alexId = alexLogin.data.user.id;

    const assessList = await req('/assessments');
    const assessId = assessList.data.assessments[0].id;

    const submit = await req(`/assessments/${assessId}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({
        artifact_url: 'https://github.com/alex/react-grid',
        summary: 'Accessible grid with unit tests',
      }),
    });
    assert.equal(submit.status, 201);
    const subId = submit.data.submission.id;

    const mayaLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'maya@skillweave.dev', password: 'password123' }),
    });
    const mayaToken = mayaLogin.data.token;

    const review = await req(`/assessments/submissions/${subId}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({
        reviewer_role: 'mentor',
        rubric_scores: { 'Architecture & Modularity': 35, 'Accessibility & UX': 28, 'Code Clarity & Tests': 25 },
        feedback: 'Solid modular implementation and accessibility.',
      }),
    });
    assert.equal(review.status, 201);
    assert.equal(review.data.status, 'verified');
    assert.equal(review.data.avg_score, 88);

    const portfolio = await req(`/assessments/portfolio/${alexId}`);
    assert.equal(portfolio.status, 200);
    assert.ok(portfolio.data.competencies.some((c) => c.verification_status === 'independently_verified'));
  });

  it('supports community threads, organization dashboards, and trust reports', async () => {
    const orgs = await req('/community/organizations');
    assert.equal(orgs.status, 200);
    assert.ok(orgs.data.organizations.length >= 1);

    const dash = await req(`/community/organizations/${orgs.data.organizations[0].id}/dashboard`);
    assert.equal(dash.status, 200);
    assert.ok(dash.data.members.length >= 1);

    const threads = await req('/community/threads');
    assert.equal(threads.status, 200);
    assert.ok(threads.data.threads.length >= 1);

    const reports = await req('/community/reports');
    assert.equal(reports.status, 200);
    assert.ok(reports.data.reports.length >= 1);
  });

  it('supports peer chat, arrangement session notes, and org member management', async () => {
    const mayaLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'maya@skillweave.dev', password: 'password123' }),
    });
    const mayaToken = mayaLogin.data.token;

    const mateoLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'mateo@skillweave.dev', password: 'password123' }),
    });
    const mateoId = mateoLogin.data.user.id;

    // Maya sends chat message to Mateo
    const sendMsg = await req('/messages', {
      method: 'POST',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({ recipient_id: mateoId, body: 'Ready for our live session!' }),
    });
    assert.equal(sendMsg.status, 201);

    const thread = await req(`/messages/thread/${mateoId}`, {
      headers: { Authorization: `Bearer ${mayaToken}` },
    });
    assert.equal(thread.status, 200);
    assert.ok(thread.data.messages.some((m) => m.body === 'Ready for our live session!'));
    assert.ok(thread.data.arrangements.length >= 1);

    // Save collaborative session notes
    const arrId = thread.data.arrangements[0].id;
    const notesRes = await req(`/arrangements/${arrId}/notes`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({ meeting_notes: 'Updated shared agenda with code examples' }),
    });
    assert.equal(notesRes.status, 200);
    assert.equal(notesRes.data.arrangement.meeting_notes, 'Updated shared agenda with code examples');

    // Add Alex to OpenCraft Academy org
    const orgs = await req('/community/organizations');
    const orgId = orgs.data.organizations[0].id;
    const addMember = await req(`/community/organizations/${orgId}/members`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({ email: 'alex@skillweave.dev', org_role: 'learner' }),
    });
    assert.equal(addMember.status, 201);
    assert.equal(addMember.data.member.org_role, 'learner');
  });

  it('supports adding course sections/videos, progress tracking, downloads, and course reviews', async () => {
    const mayaLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'maya@skillweave.dev', password: 'password123' }),
    });
    const mayaToken = mayaLogin.data.token;

    const alexLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'alex@skillweave.dev', password: 'password123' }),
    });
    const alexToken = alexLogin.data.token;

    // Create course, add section & video lesson
    const createCourse = await req('/courses', {
      method: 'POST',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({
        title: 'Full-Stack Testing Workshop',
        description: 'End-to-end testing with Node and React',
        category: 'Engineering',
        pricing_model: 'free',
        price_credits: 0,
      }),
    });
    assert.equal(createCourse.status, 201);
    const courseId = createCourse.data.course.id;

    const addSec = await req(`/courses/${courseId}/modules`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({ title: 'Section 1: API Tests' }),
    });
    assert.equal(addSec.status, 201);
    const modId = addSec.data.module.id;

    const addLesson = await req(`/courses/modules/${modId}/lessons`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${mayaToken}` },
      body: JSON.stringify({
        title: 'Video Lecture: Writing Integration Tests',
        lesson_type: 'video',
        content: 'Step 1: Boot Express\nStep 2: Assert PostgreSQL state',
        resource_content: '# Testing Checklist',
        resource_filename: 'testing-checklist.md',
      }),
    });
    assert.equal(addLesson.status, 201);
    const lessonId = addLesson.data.lesson.id;

    // Download resource
    const dl = await fetch(`${baseUrl}/courses/lessons/${lessonId}/download`);
    assert.equal(dl.status, 200);
    const dlText = await dl.text();
    assert.equal(dlText, '# Testing Checklist');

    // Alex enrolls, marks lesson complete (100%), and leaves a 5-star review
    const enroll = await req(`/courses/${courseId}/enroll`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({ payment_mode: 'free' }),
    });
    assert.equal(enroll.status, 201);

    const prog = await req(`/courses/${courseId}/progress`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({ lesson_id: lessonId, completed: true }),
    });
    assert.equal(prog.status, 200);
    assert.equal(prog.data.enrollment.progress_pct, 100);

    const rev = await req(`/courses/${courseId}/reviews`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({ rating: 5, comment: 'Awesome video walkthrough!' }),
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.data.rating_avg, 5);
  });

  it('supports post-acceptance session workspace (room link, goals, deliverables, peer review)', async () => {
    const alexLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'alex@skillweave.dev', password: 'password123' }),
    });
    const alexToken = alexLogin.data.token;

    const priyaLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'priya@skillweave.dev', password: 'password123' }),
    });
    const priyaId = priyaLogin.data.user.id;
    const priyaToken = priyaLogin.data.token;

    // Alex proposes direct exchange with Priya
    const createArr = await req('/arrangements', {
      method: 'POST',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({
        provider_id: priyaId,
        arrangement_type: 'direct_exchange',
        notes: 'SQL window functions swap',
      }),
    });
    assert.equal(createArr.status, 201);
    const arrId = createArr.data.arrangement.id;

    // Priya accepts -> auto-provisions meeting_link
    const accepted = await req(`/arrangements/${arrId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${priyaToken}` },
      body: JSON.stringify({ status: 'accepted' }),
    });
    assert.equal(accepted.status, 200);
    assert.ok(accepted.data.arrangement.meeting_link.includes('skillweave-session-'));

    // Update session goals, prep materials, deliverables, and action items
    const sessionUpdate = await req(`/arrangements/${arrId}/session`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({
        duration_minutes: 45,
        prep_materials: 'Sample Postgres dataset SQL',
        session_goals: [{ id: 'g1', text: 'Write RANK() partition query', done: true }],
        deliverables: [{ title: 'Query Gist', url: 'https://gist.github.com/alex/sql' }],
        action_items: 'Practice LAG/LEAD queries',
        meeting_notes: 'Covered framing & partitions',
      }),
    });
    assert.equal(sessionUpdate.status, 200);
    assert.equal(sessionUpdate.data.arrangement.duration_minutes, 45);
    assert.equal(sessionUpdate.data.arrangement.session_goals[0].done, true);
    assert.equal(sessionUpdate.data.arrangement.deliverables[0].title, 'Query Gist');

    // Complete and submit peer review
    await req(`/arrangements/${arrId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${priyaToken}` },
      body: JSON.stringify({ status: 'completed' }),
    });

    const peerRev = await req(`/arrangements/${arrId}/review`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${alexToken}` },
      body: JSON.stringify({ rating: 5, feedback: 'Super clear explanation of SQL windows!' }),
    });
    assert.equal(peerRev.status, 201);
    assert.equal(peerRev.data.reputation_score, 5);
  });
});
