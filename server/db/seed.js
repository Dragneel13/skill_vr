import bcrypt from 'bcryptjs';
import { query, initSchema } from './index.js';

export async function seedDatabase() {
  await initSchema();

  const existing = await query('SELECT COUNT(*)::int AS count FROM users');
  if (existing.rows[0].count > 0) {
    return;
  }

  const passwordHash = await bcrypt.hash('password123', 10);

  // 1. Users (Individuals, Org Admin, Moderator)
  const usersData = [
    {
      name: 'Maya Lin',
      email: 'maya@skillweave.dev',
      role: 'individual',
      headline: 'Full-Stack Engineer & System Design Mentor',
      bio: 'Building distributed web apps for 7 years. Love teaching React architecture and PostgreSQL tuning while learning UI/UX motion design and Spanish.',
      location: 'San Francisco, CA',
      availability: 'Tue/Thu 6pm-9pm PST, Sat mornings',
      learning_preferences: 'Project-based pairing, code reviews',
      verification_tier: 'mentor_certified',
      reputation_score: 4.92,
      credit_balance: 120,
    },
    {
      name: 'Mateo Alvarez',
      email: 'mateo@skillweave.dev',
      role: 'individual',
      headline: 'Product Designer & Design Systems Lead',
      bio: 'Design systems & Figma prototyping specialist. Looking to exchange UI/UX mentorship for PostgreSQL and backend API fundamentals.',
      location: 'Austin, TX',
      availability: 'Mon/Wed 5pm-8pm CST',
      learning_preferences: 'Live design critiques, hands-on workshops',
      verification_tier: 'id_verified',
      reputation_score: 4.85,
      credit_balance: 85,
    },
    {
      name: 'Priya Nair',
      email: 'priya@skillweave.dev',
      role: 'individual',
      headline: 'Data Scientist & Applied ML Practitioner',
      bio: 'Specializing in Python, SQL analytics, and interpretable ML. Seeking conversational Mandarin and public speaking coaching.',
      location: 'Bengaluru, IN',
      availability: 'Weekdays 7pm-10pm IST, Weekends flexible',
      learning_preferences: 'Milestone projects, structured rubrics',
      verification_tier: 'mentor_certified',
      reputation_score: 4.96,
      credit_balance: 150,
    },
    {
      name: 'Elena Rostova',
      email: 'elena@skillweave.dev',
      role: 'org_admin',
      headline: 'Director of Curriculum @ OpenCraft Academy',
      bio: 'Leading cohort-based engineering and product training programs for career switchers and teams.',
      location: 'Berlin, DE',
      availability: 'Mon-Fri 10am-4pm CET',
      learning_preferences: 'Cohort workshops, peer-reviewed capstones',
      verification_tier: 'mentor_certified',
      reputation_score: 4.88,
      credit_balance: 200,
    },
    {
      name: 'Liam OConnor',
      email: 'liam@skillweave.dev',
      role: 'moderator',
      headline: 'Community Trust Lead & Technical Writer',
      bio: 'Ensuring high-integrity peer reviews, transparent dispute resolution, and clear technical documentation.',
      location: 'Dublin, IE',
      availability: 'Weekdays 9am-5pm GMT',
      learning_preferences: 'Async reviews, structured writing',
      verification_tier: 'id_verified',
      reputation_score: 4.90,
      credit_balance: 95,
    },
  ];

  const userIds = [];
  for (const u of usersData) {
    const res = await query(
      `INSERT INTO users (name, email, password_hash, role, headline, bio, location, availability, learning_preferences, verification_tier, reputation_score, credit_balance)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [
        u.name,
        u.email,
        passwordHash,
        u.role,
        u.headline,
        u.bio,
        u.location,
        u.availability,
        u.learning_preferences,
        u.verification_tier,
        u.reputation_score,
        u.credit_balance,
      ]
    );
    userIds.push(res.rows[0].id);
  }
  const [mayaId, mateoId, priyaId, elenaId, liamId] = userIds;

  // 2. Skills catalog
  const skillsData = [
    ['React & Frontend Architecture', 'Engineering', 'Component design, state management, performance optimization'],
    ['PostgreSQL & Data Modeling', 'Engineering', 'Relational schemas, indexing, query optimization, transactions'],
    ['Figma & Design Systems', 'Design', 'Component libraries, tokens, auto-layout, interactive prototyping'],
    ['Python & Applied ML', 'Data Science', 'Data pipelines, scikit-learn, model evaluation, experimentation'],
    ['Technical Writing & Docs', 'Communication', 'API docs, architecture RFCs, clear tutorials'],
    ['Conversational Spanish', 'Languages', 'Everyday fluency, pronunciation, practical dialogue'],
    ['Public Speaking & Pitching', 'Communication', 'Storytelling, slide structure, Q&A confidence'],
  ];

  const skillIds = [];
  for (const [name, category, description] of skillsData) {
    const res = await query(
      `INSERT INTO skills (name, category, description) VALUES ($1,$2,$3) RETURNING id`,
      [name, category, description]
    );
    skillIds.push(res.rows[0].id);
  }
  const [reactId, pgId, figmaId, mlId, writingId, spanishId, speakingId] = skillIds;

  // 3. User Skills
  const userSkills = [
    [mayaId, reactId, 'teach', 'expert', 6.5, 'independently_verified', 25, 65, 'Production React & architecture reviews'],
    [mayaId, pgId, 'teach', 'advanced', 5.0, 'peer_reviewed', 20, 55, 'Schema design & query tuning'],
    [mayaId, figmaId, 'learn', 'beginner', 0.5, 'self_declared', 0, 0, 'Want to build clean design tokens & prototypes'],
    [mayaId, spanishId, 'learn', 'beginner', 0.5, 'self_declared', 0, 0, 'Conversational practice 2x/week'],

    [mateoId, figmaId, 'teach', 'expert', 7.0, 'independently_verified', 25, 70, 'Design systems, Figma variables, handoff'],
    [mateoId, speakingId, 'teach', 'advanced', 4.0, 'peer_reviewed', 15, 40, 'Design critiques & stakeholder storytelling'],
    [mateoId, reactId, 'learn', 'intermediate', 1.0, 'self_declared', 0, 0, 'Bridge Figma tokens into React components'],
    [mateoId, pgId, 'learn', 'beginner', 0.0, 'self_declared', 0, 0, 'Understand relational databases for side projects'],

    [priyaId, mlId, 'teach', 'expert', 6.0, 'independently_verified', 30, 80, 'End-to-end ML workflows & evaluation'],
    [priyaId, pgId, 'teach', 'advanced', 4.5, 'peer_reviewed', 20, 50, 'Analytical SQL & window functions'],
    [priyaId, writingId, 'learn', 'intermediate', 1.5, 'self_declared', 0, 0, 'Write clearer ML case studies'],
    [priyaId, speakingId, 'learn', 'beginner', 0.5, 'self_declared', 0, 0, 'Conference talk prep'],

    [elenaId, writingId, 'teach', 'expert', 8.0, 'independently_verified', 20, 60, 'Curriculum & technical documentation'],
    [elenaId, mlId, 'learn', 'beginner', 0.5, 'self_declared', 0, 0, 'AI literacy for curriculum leaders'],

    [liamId, writingId, 'teach', 'advanced', 5.0, 'peer_reviewed', 15, 45, 'Clear docs & editing'],
    [liamId, spanishId, 'teach', 'advanced', 6.0, 'peer_reviewed', 15, 35, 'Practical conversation & grammar'],
  ];

  for (const us of userSkills) {
    await query(
      `INSERT INTO user_skills (user_id, skill_id, direction, proficiency_level, years_experience, verification_status, hourly_rate_credits, hourly_rate_usd, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      us
    );
  }

  // 4. Organizations & Members
  const orgRes = await query(
    `INSERT INTO organizations (name, slug, org_type, description, verified, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [
      'OpenCraft Academy',
      'opencraft-academy',
      'bootcamp',
      'An open-access engineering & design collective offering structured project-based cohorts and verified competency portfolios.',
      true,
      elenaId,
    ]
  );
  const orgId = orgRes.rows[0].id;

  await query(
    `INSERT INTO org_members (org_id, user_id, org_role) VALUES ($1,$2,'admin'), ($1,$3,'instructor'), ($1,$4,'learner')`,
    [orgId, elenaId, mayaId, mateoId]
  );

  // 5. Courses, Multi-Section Modules & Rich Lessons (Videos, Materials, Downloads, Assignments)
  const course1 = await query(
    `INSERT INTO courses (creator_id, org_id, skill_id, title, subtitle, description, category, level, pricing_model, price_usd, price_credits, learning_path, preview_content, rating_avg, rating_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
    [
      mayaId,
      orgId,
      reactId,
      'Production React & Component Architecture',
      'Design scalable, accessible React applications with clean state boundaries',
      'A hands-on course covering component composition, custom hooks, performance profiling, and real-world architecture patterns with video lectures, downloadable checklists, and peer-reviewed capstones.',
      'Engineering',
      'intermediate',
      'credits',
      49.0,
      30,
      'Full-Stack Builder Path',
      'Preview: Learn the 3 rules of state colocation and how to eliminate prop drilling without over-engineering.',
      4.9,
      1,
    ]
  );
  const c1Id = course1.rows[0].id;

  const c1m1 = await query(
    `INSERT INTO course_modules (course_id, title, description, sort_order) VALUES ($1,$2,$3,1) RETURNING id`,
    [c1Id, 'Section 1: Component Boundaries & State Colocation', 'Learn how to structure reusable UI trees without prop-drilling.']
  );
  await query(
    `INSERT INTO course_lessons (module_id, title, lesson_type, duration_minutes, content, video_url, resource_content, resource_filename, is_preview, sort_order)
     VALUES
     ($1, 'Video Lecture: Thinking in Component Trees', 'video', 14, 'In this video lecture we walk through splitting complex screens into pure presentational primitives, feature containers, and colocated state hooks.\n\nKey Takeaways:\n1. Keep state as close as possible to where it is read.\n2. Lift state only to the lowest common ancestor.\n3. Prefer composition (children/slots) before reaching for global context.', 'interactive://react-component-trees', '', '', true, 1),
     ($1, 'Reading: Composition Patterns & Cheat Sheet', 'article', 18, '### Why Composition Beats Configuration\nInstead of passing 14 boolean props to a Card or Modal component, pass structured slots or children.\n\n### Checklist Before Creating a Context\n- Is the state genuinely cross-cutting (theme, auth, toast)?\n- Can component composition solve this in 5 lines?', '', '# React Component Architecture Checklist\n\n- [ ] Colocate state near consumers\n- [ ] Avoid derived state in useEffect\n- [ ] Use semantic HTML buttons/labels for keyboard accessibility\n- [ ] Memoize expensive list derivations only after profiling', 'react-architecture-checklist.md', true, 2)`,
    [c1m1.rows[0].id]
  );

  const c1m2 = await query(
    `INSERT INTO course_modules (course_id, title, description, sort_order) VALUES ($1,$2,$3,2) RETURNING id`,
    [c1Id, 'Section 2: Performance, Live Lab & Capstone', 'Apply profiling techniques and submit your verified project.']
  );
  await query(
    `INSERT INTO course_lessons (module_id, title, lesson_type, duration_minutes, content, video_url, resource_content, resource_filename, is_preview, sort_order)
     VALUES
     ($1, 'Video Lecture: Eliminating Unnecessary Re-renders', 'video', 22, 'We use React DevTools Profiler to identify hot render paths, stabilize callback identities selectively, and structure memoized filter grids.', 'interactive://react-render-profiling', '', '', false, 1),
     ($1, 'Downloadable Starter Kit & Test Harness', 'resource', 10, 'Download the starter project rubric and test scenarios to verify your filterable grid implementation locally.', '', '# Starter Kit Guide\n\n1. Create FilterBar and SkillGrid components.\n2. Ensure keyboard Tab/Enter navigation works on all filter pills.\n3. Add unit tests for empty-state and multi-filter queries.', 'starter-kit-guide.md', false, 2),
     ($1, 'Live Architecture Pairing Lab', 'live_session', 45, 'Join the weekly peer pairing room to refactor a real marketplace dashboard together.', '', '', '', false, 3),
     ($1, 'Capstone: Build a Modular Filterable Grid', 'assignment', 60, 'Submit a repository URL and summary for structured peer & mentor rubric review.', '', '', '', false, 4)`,
    [c1m2.rows[0].id]
  );

  const course2 = await query(
    `INSERT INTO courses (creator_id, org_id, skill_id, title, subtitle, description, category, level, pricing_model, price_usd, price_credits, learning_path, preview_content, rating_avg, rating_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
    [
      mateoId,
      null,
      figmaId,
      'Design Systems in Figma: Tokens to Handoff',
      'Build maintainable multi-brand component libraries',
      'Master Figma variables, auto-layout, accessibility contrast tokens, and developer handoff workflows with step-by-step video walkthroughs and downloadable token templates.',
      'Design',
      'beginner',
      'exchange',
      0.0,
      20,
      'Product Craft Path',
      'Preview: Setting up semantic color tokens (surface, ink, accent) that map 1:1 to CSS custom properties.',
      4.8,
      1,
    ]
  );
  const c2Id = course2.rows[0].id;
  const c2m1 = await query(
    `INSERT INTO course_modules (course_id, title, description, sort_order) VALUES ($1,$2,$3,1) RETURNING id`,
    [c2Id, 'Section 1: Semantic Design Tokens', 'Bridge brand primitives to production CSS variables.']
  );
  await query(
    `INSERT INTO course_lessons (module_id, title, lesson_type, duration_minutes, content, video_url, resource_content, resource_filename, is_preview, sort_order)
     VALUES
     ($1, 'Video Lecture: Primitives vs. Semantic Tokens', 'video', 16, 'Learn why naming colors --surface-card and --ink-primary scales cleanly across light/dark themes and multi-brand products.', 'interactive://design-tokens-intro', '', '', true, 1),
     ($1, 'Design System Token Starter JSON', 'resource', 10, 'Downloadable semantic token starter file ready for Figma Variables and CSS custom properties.', '', '{\n  "surface": { "bg": "#F7F5F0", "card": "#FFFFFF" },\n  "ink": { "primary": "#181A1F", "muted": "#5A606D" },\n  "accent": { "primary": "#1D4ED8" }\n}', 'design-tokens-starter.json', false, 2)`,
    [c2m1.rows[0].id]
  );

  const course3 = await query(
    `INSERT INTO courses (creator_id, org_id, skill_id, title, subtitle, description, category, level, pricing_model, price_usd, price_credits, learning_path, preview_content, rating_avg, rating_count)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
    [
      priyaId,
      orgId,
      mlId,
      'Applied Machine Learning Evaluation Lab',
      'Go beyond accuracy: precision-recall, calibration, and error analysis',
      'Free community workshop series on evaluating ML models rigorously in production with recorded lectures and error-analysis templates.',
      'Data Science',
      'intermediate',
      'free',
      0.0,
      0,
      'AI Practitioner Path',
      'Preview: Why 98% accuracy fails on imbalanced fraud datasets and how to design cost-sensitive metrics.',
      4.95,
      1,
    ]
  );
  const c3Id = course3.rows[0].id;
  const c3m1 = await query(
    `INSERT INTO course_modules (course_id, title, description, sort_order) VALUES ($1,$2,$3,1) RETURNING id`,
    [c3Id, 'Section 1: Beyond Accuracy', 'Design business-aligned evaluation pipelines.']
  );
  await query(
    `INSERT INTO course_lessons (module_id, title, lesson_type, duration_minutes, content, video_url, resource_content, resource_filename, is_preview, sort_order)
     VALUES
     ($1, 'Video Lecture: Precision-Recall Tradeoffs & Calibration', 'video', 24, 'Walk through real imbalanced classification datasets, PR-AUC curves, and threshold tuning for real business costs.', 'interactive://ml-evaluation-metrics', '', '', true, 1),
     ($1, 'Error Analysis Matrix Template', 'resource', 15, 'Download a structured slice-by-slice error analysis worksheet.', '', '# ML Error Analysis Worksheet\n\n1. Slice validation errors by segment.\n2. Inspect top 20 false negatives.\n3. Check label noise vs feature leakage.', 'ml-error-analysis.md', true, 2)`,
    [c3m1.rows[0].id]
  );

  // Enroll Maya in Course 2 and Mateo in Course 1 so both have active courses to continue right away
  await query(
    `INSERT INTO enrollments (course_id, user_id, payment_mode, progress_pct, completed_lessons)
     VALUES ($1,$2,'credits',17,'[1]'), ($3,$4,'exchange',50,'[7]')`,
    [c1Id, mateoId, c2Id, mayaId]
  );

  // Course reviews
  await query(
    `INSERT INTO course_reviews (course_id, user_id, rating, comment)
     VALUES
     ($1, $2, 5, 'Clear architecture breakdown — the state colocation section immediately cleaned up my side project.'),
     ($3, $4, 5, 'Super practical token naming guide that translates cleanly to CSS!')`,
    [c1Id, mateoId, c2Id, mayaId]
  );

  // 6. Assessments, Submissions & Peer Reviews
  const rubric = JSON.stringify([
    { criterion: 'Architecture & Modularity', max_score: 40, description: 'Clear separation of concerns and reusable components' },
    { criterion: 'Accessibility & UX', max_score: 30, description: 'Keyboard navigation, semantic HTML, contrast' },
    { criterion: 'Code Clarity & Tests', max_score: 30, description: 'Readable code, edge-case handling, test coverage' },
  ]);

  const assessRes = await query(
    `INSERT INTO assessments (course_id, skill_id, creator_id, title, project_brief, rubric_json, passing_score)
     VALUES ($1,$2,$3,$4,$5,$6,75) RETURNING id`,
    [
      c1Id,
      reactId,
      mayaId,
      'Modular Skill Directory & Filterable Grid',
      'Build an accessible, responsive React component that filters skills by category and verification tier without unnecessary re-renders.',
      rubric,
    ]
  );
  const assessId = assessRes.rows[0].id;

  const subRes = await query(
    `INSERT INTO submissions (assessment_id, learner_id, artifact_url, summary, status, avg_score)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
    [
      assessId,
      mateoId,
      'https://github.com/mateo-design/react-skill-grid',
      'Implemented keyboard-accessible filter pills, memoized selector, and 6 unit tests.',
      'verified',
      91.0,
    ]
  );
  const subId = subRes.rows[0].id;

  await query(
    `INSERT INTO peer_reviews (submission_id, reviewer_id, reviewer_role, rubric_scores_json, total_score, feedback)
     VALUES ($1,$2,'mentor',$3,91,'Clean component boundaries and great keyboard focus states. Consider extracting the filter state into a custom hook.')`,
    [
      subId,
      mayaId,
      JSON.stringify({ 'Architecture & Modularity': 36, 'Accessibility & UX': 29, 'Code Clarity & Tests': 26 }),
    ]
  );

  // 7. Learning Arrangements & Messages & Credit Transactions
  const arrRes = await query(
    `INSERT INTO learning_arrangements (requester_id, provider_id, requested_skill_id, offered_skill_id, arrangement_type, credit_amount, cash_amount_usd, scheduled_at, duration_minutes, meeting_link, prep_materials, session_goals_json, deliverables_json, action_items, meeting_notes, notes, status)
     VALUES
     ($1, $2, $3, $4, 'direct_exchange', 0, 0, NOW() + INTERVAL '2 days', 60, 'https://meet.jit.si/skillweave-maya-mateo-swap', 'Bring your current component token sheet & React Card example.', $7, '[]', '1. Export semantic color tokens to CSS\n2. Refactor FilterCard to use slot composition', 'Shared agenda:\n1. Review Figma token structure (30m)\n2. Refactor React state boundaries (30m)', '1-hour Figma tokens walkthrough in exchange for React state architecture review.', 'accepted'),
     ($2, $5, $6, NULL, 'credits', 20, 0, NOW() - INTERVAL '3 days', 60, 'https://meet.jit.si/skillweave-mateo-priya-sql', 'Schema diagram draft', '[{"id":"g1","text":"Normalize user_skills join table","done":true},{"id":"g2","text":"Add composite index for matching query","done":true}]', '[{"title":"Normalized SQL Schema","url":"https://github.com/mateo-design/portfolio-schema"}]', 'Run EXPLAIN ANALYZE on search queries.', 'Covered B-tree indexes & foreign key normalization.', 'PostgreSQL schema design review for portfolio app.', 'completed')
     RETURNING id`,
    [
      mayaId,
      mateoId,
      figmaId,
      reactId,
      priyaId,
      pgId,
      JSON.stringify([
        { id: 'g1', text: 'Audit semantic color & spacing tokens in Figma', done: true },
        { id: 'g2', text: 'Map tokens 1:1 into CSS custom properties', done: false },
        { id: 'g3', text: 'Refactor React FilterCard state boundaries', done: false },
      ]),
    ]
  );
  const activeArrId = arrRes.rows[0]?.id || null;
  const completedArrId = arrRes.rows[1]?.id || null;

  await query(
    `INSERT INTO messages (sender_id, recipient_id, arrangement_id, body, is_read)
     VALUES
     ($1, $2, $3, 'Hi Maya! Excited for our Figma <-> React swap. I put together a starter token file we can walk through.', false),
     ($2, $1, $3, 'Awesome Mateo! Looking forward to it — I also shared my React component checklist in the course section.', true)`,
    [mateoId, mayaId, activeArrId]
  );

  await query(
    `INSERT INTO credit_transactions (user_id, related_arrangement_id, tx_type, amount, balance_after, description)
     VALUES
     ($1, NULL, 'signup_bonus', 50, 50, 'Welcome community starter credits'),
     ($2, $3, 'spent_learning', -20, 85, 'PostgreSQL schema review session with Priya Nair'),
     ($4, $3, 'earned_teaching', 20, 150, 'Taught PostgreSQL schema design to Mateo Alvarez')`,
    [mayaId, mateoId, completedArrId, priyaId]
  );

  // 8. Community Threads
  const thRes = await query(
    `INSERT INTO community_threads (author_id, skill_id, org_id, thread_type, title, body)
     VALUES
     ($1, $2, $3, 'study_group', 'Weekly React + Design Tokens Study Group', 'Looking for 3-4 peers to pair on bridging Figma variables directly into CSS & React components every Thursday.'),
     ($4, $5, NULL, 'project_collab', 'Open-Source Civic Data Dashboard — Need Frontend & Writing Peers', 'We have cleaned municipal transit datasets in Python/Postgres and want collaborators for visualization and documentation.')
     RETURNING id`,
    [mayaId, reactId, orgId, priyaId, mlId]
  );

  await query(
    `INSERT INTO thread_replies (thread_id, author_id, body)
     VALUES ($1, $2, 'Count me in! I can bring our Figma token starter kit.')`,
    [thRes.rows[0].id, mateoId]
  );

  // 9. Trust & Safety Report example
  await query(
    `INSERT INTO trust_reports (reporter_id, target_type, target_id, reason, details, status, resolution_notes)
     VALUES ($1, 'course', $2, 'Quality check', 'Verified that preview content matches full module syllabus.', 'resolved', 'Reviewed by moderation team — syllabus accurate.')`,
    [liamId, c3Id]
  );
}
