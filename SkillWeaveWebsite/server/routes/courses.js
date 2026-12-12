import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';

const router = Router();

router.get('/', optionalAuth, async (req, res) => {
  try {
    const { q = '', category = '', pricing_model = '', level = '' } = req.query;
    const params = [];
    const conditions = ['c.published = TRUE'];

    if (q) {
      params.push(`%${q.toLowerCase()}%`);
      conditions.push(`(LOWER(c.title) LIKE $${params.length} OR LOWER(c.description) LIKE $${params.length} OR LOWER(c.learning_path) LIKE $${params.length})`);
    }
    if (category) {
      params.push(category);
      conditions.push(`LOWER(c.category) = LOWER($${params.length})`);
    }
    if (pricing_model) {
      params.push(pricing_model);
      conditions.push(`c.pricing_model = $${params.length}`);
    }
    if (level) {
      params.push(level);
      conditions.push(`c.level = $${params.length}`);
    }

    const sql = `
      SELECT c.*, u.name AS creator_name, u.verification_tier AS creator_verification,
             o.name AS org_name, s.name AS skill_name
      FROM courses c
      JOIN users u ON u.id = c.creator_id
      LEFT JOIN organizations o ON o.id = c.org_id
      LEFT JOIN skills s ON s.id = c.skill_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY c.rating_avg DESC, c.created_at DESC
    `;
    const result = await query(sql, params);

    const enrollmentsByCourse = new Map();
    if (req.user) {
      const enr = await query('SELECT course_id, progress_pct FROM enrollments WHERE user_id = $1', [req.user.id]);
      for (const r of enr.rows) {
        enrollmentsByCourse.set(r.course_id, r.progress_pct);
      }
    }

    const courses = result.rows.map((c) => ({
      ...c,
      is_enrolled: enrollmentsByCourse.has(c.id),
      my_progress_pct: enrollmentsByCourse.get(c.id) ?? 0,
    }));

    res.json({ courses });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/lessons/:lessonId/download', async (req, res) => {
  try {
    const lessonRes = await query('SELECT * FROM course_lessons WHERE id = $1', [req.params.lessonId]);
    if (lessonRes.rows.length === 0) return res.status(404).json({ error: 'Lesson not found' });
    const lesson = lessonRes.rows[0];
    const filename = lesson.resource_filename || `lesson-${lesson.id}-material.md`;
    const body = lesson.resource_content || `# ${lesson.title}\n\n${lesson.content || 'Course resource material.'}`;
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.send(body);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const courseRes = await query(
      `SELECT c.*, u.name AS creator_name, u.headline AS creator_headline, u.verification_tier AS creator_verification,
              o.name AS org_name, s.name AS skill_name
       FROM courses c
       JOIN users u ON u.id = c.creator_id
       LEFT JOIN organizations o ON o.id = c.org_id
       LEFT JOIN skills s ON s.id = c.skill_id
       WHERE c.id = $1`,
      [req.params.id]
    );
    if (courseRes.rows.length === 0) return res.status(404).json({ error: 'Course not found' });

    const modulesRes = await query(
      'SELECT * FROM course_modules WHERE course_id = $1 ORDER BY sort_order, id',
      [req.params.id]
    );
    const lessonsRes = await query(
      `SELECT l.* FROM course_lessons l
       JOIN course_modules m ON m.id = l.module_id
       WHERE m.course_id = $1
       ORDER BY l.sort_order, l.id`,
      [req.params.id]
    );

    const lessonsByMod = new Map();
    for (const l of lessonsRes.rows) {
      if (!lessonsByMod.has(l.module_id)) lessonsByMod.set(l.module_id, []);
      lessonsByMod.get(l.module_id).push(l);
    }

    const modules = modulesRes.rows.map((m) => ({
      ...m,
      lessons: lessonsByMod.get(m.id) || [],
    }));

    const reviewsRes = await query(
      `SELECT cr.*, u.name AS reviewer_name
       FROM course_reviews cr
       JOIN users u ON u.id = cr.user_id
       WHERE cr.course_id = $1
       ORDER BY cr.created_at DESC`,
      [req.params.id]
    );

    const assessRes = await query(
      `SELECT id, title, project_brief, passing_score, rubric_json FROM assessments WHERE course_id = $1`,
      [req.params.id]
    );

    let enrollment = null;
    if (req.user) {
      const enr = await query(
        'SELECT * FROM enrollments WHERE course_id = $1 AND user_id = $2',
        [req.params.id, req.user.id]
      );
      if (enr.rows[0]) {
        enrollment = {
          ...enr.rows[0],
          completed_lesson_ids: JSON.parse(enr.rows[0].completed_lessons || '[]'),
        };
      }
    }

    res.json({
      course: courseRes.rows[0],
      modules,
      enrollment,
      reviews: reviewsRes.rows,
      assessments: assessRes.rows.map((a) => ({ ...a, rubric: JSON.parse(a.rubric_json || '[]') })),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      title,
      subtitle = '',
      description,
      category,
      level = 'intermediate',
      pricing_model = 'credits',
      price_usd = 0,
      price_credits = 20,
      learning_path = '',
      preview_content = '',
      skill_id = null,
      org_id = null,
      modules = [],
    } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({ error: 'title, description, and category are required' });
    }

    const courseRes = await query(
      `INSERT INTO courses (creator_id, org_id, skill_id, title, subtitle, description, category, level, pricing_model, price_usd, price_credits, learning_path, preview_content)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [
        req.user.id,
        org_id,
        skill_id,
        title,
        subtitle,
        description,
        category,
        level,
        pricing_model,
        price_usd,
        price_credits,
        learning_path,
        preview_content,
      ]
    );
    const course = courseRes.rows[0];

    for (let i = 0; i < modules.length; i++) {
      const mod = modules[i];
      const modRes = await query(
        'INSERT INTO course_modules (course_id, title, description, sort_order) VALUES ($1,$2,$3,$4) RETURNING *',
        [course.id, mod.title || `Section ${i + 1}`, mod.description || '', i + 1]
      );
      const lessons = mod.lessons || [];
      for (let j = 0; j < lessons.length; j++) {
        const l = lessons[j];
        await query(
          `INSERT INTO course_lessons (module_id, title, lesson_type, duration_minutes, content, video_url, resource_content, resource_filename, is_preview, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            modRes.rows[0].id,
            l.title,
            l.lesson_type || 'article',
            l.duration_minutes || 20,
            l.content || '',
            l.video_url || (l.lesson_type === 'video' ? `interactive://custom-lecture-${course.id}-${j + 1}` : ''),
            l.resource_content || '',
            l.resource_filename || '',
            Boolean(l.is_preview),
            j + 1,
          ]
        );
      }
    }

    res.status(201).json({ course });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/modules', requireAuth, async (req, res) => {
  try {
    const courseRes = await query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
    if (courseRes.rows.length === 0) return res.status(404).json({ error: 'Course not found' });
    if (courseRes.rows[0].creator_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the course creator can add sections' });
    }
    const { title, description = '' } = req.body;
    if (!title) return res.status(400).json({ error: 'Section title is required' });
    const countRes = await query('SELECT COUNT(*)::int AS cnt FROM course_modules WHERE course_id = $1', [req.params.id]);
    const modRes = await query(
      'INSERT INTO course_modules (course_id, title, description, sort_order) VALUES ($1,$2,$3,$4) RETURNING *',
      [req.params.id, title, description, countRes.rows[0].cnt + 1]
    );
    res.status(201).json({ module: modRes.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/modules/:moduleId/lessons', requireAuth, async (req, res) => {
  try {
    const modRes = await query(
      `SELECT m.*, c.creator_id FROM course_modules m JOIN courses c ON c.id = m.course_id WHERE m.id = $1`,
      [req.params.moduleId]
    );
    if (modRes.rows.length === 0) return res.status(404).json({ error: 'Section not found' });
    if (modRes.rows[0].creator_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the course creator can add lessons' });
    }

    const {
      title,
      lesson_type = 'video',
      duration_minutes = 15,
      content = '',
      video_url = '',
      resource_content = '',
      resource_filename = '',
      is_preview = false,
    } = req.body;
    if (!title) return res.status(400).json({ error: 'Lesson title is required' });

    const countRes = await query('SELECT COUNT(*)::int AS cnt FROM course_lessons WHERE module_id = $1', [req.params.moduleId]);
    const resolvedVideoUrl =
      lesson_type === 'video' && !video_url ? `interactive://lecture-${Date.now()}` : video_url;

    const lessonRes = await query(
      `INSERT INTO course_lessons (module_id, title, lesson_type, duration_minutes, content, video_url, resource_content, resource_filename, is_preview, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        req.params.moduleId,
        title,
        lesson_type,
        Number(duration_minutes),
        content,
        resolvedVideoUrl,
        resource_content,
        resource_filename,
        Boolean(is_preview),
        countRes.rows[0].cnt + 1,
      ]
    );
    res.status(201).json({ lesson: lessonRes.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/enroll', requireAuth, async (req, res) => {
  try {
    const courseRes = await query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
    if (courseRes.rows.length === 0) return res.status(404).json({ error: 'Course not found' });
    const course = courseRes.rows[0];

    const existing = await query(
      'SELECT * FROM enrollments WHERE course_id = $1 AND user_id = $2',
      [course.id, req.user.id]
    );
    if (existing.rows.length > 0) {
      return res.json({ enrollment: existing.rows[0], already_enrolled: true });
    }

    const paymentMode = req.body.payment_mode || course.pricing_model;
    if (paymentMode === 'credits' && course.price_credits > 0 && course.creator_id !== req.user.id) {
      const learnerRes = await query('SELECT credit_balance FROM users WHERE id = $1', [req.user.id]);
      const balance = learnerRes.rows[0].credit_balance;
      if (balance < course.price_credits) {
        return res.status(400).json({ error: `Insufficient credits. Need ${course.price_credits}, have ${balance}.` });
      }
      const newLearnerBal = balance - course.price_credits;
      await query('UPDATE users SET credit_balance = $1 WHERE id = $2', [newLearnerBal, req.user.id]);
      await query(
        `INSERT INTO credit_transactions (user_id, tx_type, amount, balance_after, description)
         VALUES ($1, 'course_purchase', $2, $3, $4)`,
        [req.user.id, -course.price_credits, newLearnerBal, `Enrolled in "${course.title}"`]
      );

      const creatorRes = await query('SELECT credit_balance FROM users WHERE id = $1', [course.creator_id]);
      const newCreatorBal = creatorRes.rows[0].credit_balance + course.price_credits;
      await query('UPDATE users SET credit_balance = $1 WHERE id = $2', [newCreatorBal, course.creator_id]);
      await query(
        `INSERT INTO credit_transactions (user_id, tx_type, amount, balance_after, description)
         VALUES ($1, 'course_revenue', $2, $3, $4)`,
        [course.creator_id, course.price_credits, newCreatorBal, `Course enrollment revenue: "${course.title}"`]
      );
    }

    const enrRes = await query(
      `INSERT INTO enrollments (course_id, user_id, payment_mode)
       VALUES ($1,$2,$3) RETURNING *`,
      [course.id, req.user.id, paymentMode]
    );
    res.status(201).json({ enrollment: enrRes.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/progress', requireAuth, async (req, res) => {
  try {
    const { lesson_id, completed = true } = req.body;
    if (!lesson_id) return res.status(400).json({ error: 'lesson_id is required' });

    const enrRes = await query(
      'SELECT * FROM enrollments WHERE course_id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (enrRes.rows.length === 0) return res.status(403).json({ error: 'Enroll in the course to track progress' });

    const allLessonsRes = await query(
      `SELECT l.id FROM course_lessons l
       JOIN course_modules m ON m.id = l.module_id
       WHERE m.course_id = $1`,
      [req.params.id]
    );
    const totalCount = allLessonsRes.rows.length || 1;

    const currentSet = new Set(JSON.parse(enrRes.rows[0].completed_lessons || '[]').map(Number));
    if (completed) currentSet.add(Number(lesson_id));
    else currentSet.delete(Number(lesson_id));

    const completedArr = Array.from(currentSet);
    const progressPct = Math.min(100, Math.round((completedArr.length / totalCount) * 100));

    const updated = await query(
      `UPDATE enrollments SET completed_lessons = $1, progress_pct = $2 WHERE id = $3 RETURNING *`,
      [JSON.stringify(completedArr), progressPct, enrRes.rows[0].id]
    );
    res.json({
      enrollment: {
        ...updated.rows[0],
        completed_lesson_ids: completedArr,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/reviews', requireAuth, async (req, res) => {
  try {
    const { rating, comment = '' } = req.body;
    const numericRating = Number(rating);
    if (!numericRating || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'rating between 1 and 5 is required' });
    }

    const courseRes = await query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
    if (courseRes.rows.length === 0) return res.status(404).json({ error: 'Course not found' });
    if (courseRes.rows[0].creator_id === req.user.id) {
      return res.status(400).json({ error: 'Course creators cannot review their own course' });
    }

    const enrRes = await query(
      'SELECT id FROM enrollments WHERE course_id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (enrRes.rows.length === 0) {
      return res.status(403).json({ error: 'Only enrolled learners can review this course' });
    }

    await query(
      `INSERT INTO course_reviews (course_id, user_id, rating, comment)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (course_id, user_id)
       DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment`,
      [req.params.id, req.user.id, numericRating, comment]
    );

    const allRev = await query('SELECT rating FROM course_reviews WHERE course_id = $1', [req.params.id]);
    const avg = allRev.rows.reduce((sum, r) => sum + Number(r.rating), 0) / allRev.rows.length;
    await query('UPDATE courses SET rating_avg = $1, rating_count = $2 WHERE id = $3', [
      avg.toFixed(2),
      allRev.rows.length,
      req.params.id,
    ]);

    res.status(201).json({ rating_avg: Number(avg.toFixed(2)), rating_count: allRev.rows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
