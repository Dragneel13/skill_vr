-- SkillWeave: Unified Peer-to-Peer Skill Exchange & Learning Ecosystem
-- PostgreSQL Schema

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(180) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'individual', -- individual | org_admin | moderator
  bio TEXT DEFAULT '',
  headline VARCHAR(200) DEFAULT '',
  location VARCHAR(120) DEFAULT 'Remote',
  availability TEXT DEFAULT 'Weekdays 6pm-9pm',
  learning_preferences TEXT DEFAULT 'Hands-on projects, live pairing',
  verification_tier VARCHAR(32) NOT NULL DEFAULT 'email_verified', -- unverified | email_verified | id_verified | mentor_certified
  reputation_score NUMERIC(4,2) NOT NULL DEFAULT 5.00,
  credit_balance INTEGER NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS skills (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) UNIQUE NOT NULL,
  category VARCHAR(80) NOT NULL,
  description TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS user_skills (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  direction VARCHAR(16) NOT NULL CHECK (direction IN ('teach', 'learn')),
  proficiency_level VARCHAR(32) NOT NULL DEFAULT 'intermediate', -- beginner | intermediate | advanced | expert
  years_experience NUMERIC(4,1) NOT NULL DEFAULT 1.0,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'self_declared', -- self_declared | peer_reviewed | independently_verified
  hourly_rate_credits INTEGER NOT NULL DEFAULT 15,
  hourly_rate_usd NUMERIC(8,2) NOT NULL DEFAULT 0.00,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, skill_id, direction)
);

CREATE TABLE IF NOT EXISTS organizations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(120) UNIQUE NOT NULL,
  org_type VARCHAR(48) NOT NULL DEFAULT 'community', -- university | company | bootcamp | community
  description TEXT DEFAULT '',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS org_members (
  id SERIAL PRIMARY KEY,
  org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  org_role VARCHAR(32) NOT NULL DEFAULT 'learner', -- admin | instructor | learner
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(org_id, user_id)
);

CREATE TABLE IF NOT EXISTS courses (
  id SERIAL PRIMARY KEY,
  creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  org_id INTEGER REFERENCES organizations(id) ON DELETE SET NULL,
  skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL,
  title VARCHAR(200) NOT NULL,
  subtitle VARCHAR(300) DEFAULT '',
  description TEXT NOT NULL,
  category VARCHAR(80) NOT NULL,
  level VARCHAR(32) NOT NULL DEFAULT 'intermediate',
  pricing_model VARCHAR(32) NOT NULL DEFAULT 'credits', -- free | paid | credits | exchange
  price_usd NUMERIC(8,2) NOT NULL DEFAULT 0.00,
  price_credits INTEGER NOT NULL DEFAULT 20,
  learning_path VARCHAR(120) DEFAULT '',
  preview_content TEXT DEFAULT '',
  rating_avg NUMERIC(3,2) NOT NULL DEFAULT 0.00,
  rating_count INTEGER NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS course_modules (
  id SERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  description TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS course_lessons (
  id SERIAL PRIMARY KEY,
  module_id INTEGER NOT NULL REFERENCES course_modules(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  lesson_type VARCHAR(32) NOT NULL DEFAULT 'article', -- video | article | live_session | assignment | resource
  duration_minutes INTEGER NOT NULL DEFAULT 20,
  content TEXT DEFAULT '',
  video_url TEXT DEFAULT '',
  resource_url TEXT DEFAULT '',
  resource_content TEXT DEFAULT '',
  resource_filename VARCHAR(160) DEFAULT '',
  is_preview BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS enrollments (
  id SERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  payment_mode VARCHAR(32) NOT NULL DEFAULT 'credits',
  progress_pct INTEGER NOT NULL DEFAULT 0,
  completed_lessons TEXT DEFAULT '[]',
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(course_id, user_id)
);

CREATE TABLE IF NOT EXISTS course_reviews (
  id SERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(course_id, user_id)
);

CREATE TABLE IF NOT EXISTS learning_arrangements (
  id SERIAL PRIMARY KEY,
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL,
  offered_skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL,
  arrangement_type VARCHAR(32) NOT NULL CHECK (arrangement_type IN ('paid', 'free', 'direct_exchange', 'credits')),
  credit_amount INTEGER NOT NULL DEFAULT 0,
  cash_amount_usd NUMERIC(8,2) NOT NULL DEFAULT 0.00,
  scheduled_at TIMESTAMPTZ,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  meeting_link TEXT DEFAULT '',
  prep_materials TEXT DEFAULT '',
  session_goals_json TEXT DEFAULT '[]',
  deliverables_json TEXT DEFAULT '[]',
  action_items TEXT DEFAULT '',
  meeting_notes TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'pending', -- pending | accepted | completed | disputed | cancelled
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS arrangement_reviews (
  id SERIAL PRIMARY KEY,
  arrangement_id INTEGER NOT NULL REFERENCES learning_arrangements(id) ON DELETE CASCADE,
  reviewer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(arrangement_id, reviewer_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  arrangement_id INTEGER REFERENCES learning_arrangements(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS credit_transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  related_arrangement_id INTEGER REFERENCES learning_arrangements(id) ON DELETE SET NULL,
  tx_type VARCHAR(48) NOT NULL, -- signup_bonus | earned_teaching | spent_learning | escrow_hold | escrow_release | refund | course_purchase | course_revenue | paid_session
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assessments (
  id SERIAL PRIMARY KEY,
  course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200) NOT NULL,
  project_brief TEXT NOT NULL,
  rubric_json TEXT NOT NULL, -- JSON array of {criterion, max_score, description}
  passing_score INTEGER NOT NULL DEFAULT 70,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS submissions (
  id SERIAL PRIMARY KEY,
  assessment_id INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  learner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  artifact_url TEXT DEFAULT '',
  summary TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'submitted', -- submitted | peer_reviewed | verified | needs_revision
  avg_score NUMERIC(5,2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS peer_reviews (
  id SERIAL PRIMARY KEY,
  submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  reviewer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_role VARCHAR(32) NOT NULL DEFAULT 'peer', -- peer | mentor | org_evaluator
  rubric_scores_json TEXT NOT NULL,
  total_score INTEGER NOT NULL,
  feedback TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(submission_id, reviewer_id)
);

CREATE TABLE IF NOT EXISTS community_threads (
  id SERIAL PRIMARY KEY,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL,
  org_id INTEGER REFERENCES organizations(id) ON DELETE SET NULL,
  thread_type VARCHAR(32) NOT NULL DEFAULT 'discussion', -- discussion | study_group | project_collab | mentorship
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS thread_replies (
  id SERIAL PRIMARY KEY,
  thread_id INTEGER NOT NULL REFERENCES community_threads(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trust_reports (
  id SERIAL PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type VARCHAR(32) NOT NULL, -- user | course | review | arrangement
  target_id INTEGER NOT NULL,
  reason VARCHAR(80) NOT NULL,
  details TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'open', -- open | under_review | resolved | dismissed
  resolution_notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
