import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyCors from '@fastify/cors';
import fastifyFormbody from '@fastify/formbody';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { db, ensureSchema } from './db.js';
import { nanoid } from 'nanoid';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = Fastify({ logger: true });
app.register(fastifyCors, { origin: true });
app.register(fastifyFormbody);

const PORT = process.env.APP_PORT || 8080;
const IS_PROD = process.env.NODE_ENV === 'production';
const DISABLE_CACHE = (process.env.DISABLE_STATIC_CACHE||'').toString().toLowerCase() === 'true' || process.env.DISABLE_STATIC_CACHE === '1';

// Serve static frontend
const enableCaching = IS_PROD && !DISABLE_CACHE;
app.register(fastifyStatic, {
  root: join(__dirname, 'public'),
  prefix: '/',
  cacheControl: enableCaching,
  etag: enableCaching,
  lastModified: enableCaching,
  maxAge: enableCaching ? 3600000 : 0
});

// Health
app.get('/api/health', async () => ({ ok: true }));

// === Projects ===
app.get('/api/projects', async () => {
  const rows = db.prepare('SELECT * FROM projects ORDER BY name').all();
  rows.forEach(r => {
    if (r.rules) r.rules = JSON.parse(r.rules);
    if (r.metrics) r.metrics = JSON.parse(r.metrics);
  });
  return rows;
});

app.post('/api/projects', async (req, reply) => {
  const { name, start_date, weeks = 7,
          rules = { success:'mvd_plus_two', score_threshold:7 },
          metrics = [] } = req.body||{};
  if (!name || !start_date) return reply.code(400).send({ error: 'name and start_date required' });
  const id = 'prj_' + nanoid(8);
  db.prepare('INSERT INTO projects (id,name,start_date,weeks,rules,metrics) VALUES (?,?,?,?,?,?)')
    .run(id, name, start_date, weeks, JSON.stringify(rules), JSON.stringify(metrics));
  return { id };
});

// === Save daily plan ===
app.post('/api/plan', async (req, reply) => {
  const body = req.body || {};
  if (body.schema !== 'daily_plan.v1') return reply.code(400).send({ error: 'schema must be daily_plan.v1' });
  const { project, date } = body;
  if (!project || !date) return reply.code(400).send({ error: 'project and date required' });
  const projectRow = db.prepare('SELECT id FROM projects WHERE name=?').get(project);
  if (!projectRow) return reply.code(404).send({ error: 'project not found' });
  const pid = projectRow.id;
  db.prepare(`INSERT INTO days(project_id,date,data)
              VALUES (?,?,?)
              ON CONFLICT(project_id,date)
              DO UPDATE SET data=excluded.data`)
    .run(pid, date, JSON.stringify(body));
  return { ok: true };
});

// === Save daily report ===
app.post('/api/report', async (req, reply) => {
  const body = req.body || {};
  if (body.schema !== 'daily_report.v1') return reply.code(400).send({ error: 'schema must be daily_report.v1' });
  const { project, date } = body;
  if (!project || !date) return reply.code(400).send({ error: 'project and date required' });
  const projectRow = db.prepare('SELECT id FROM projects WHERE name=?').get(project);
  if (!projectRow) return reply.code(404).send({ error: 'project not found' });
  const pid = projectRow.id;
  db.prepare(`INSERT INTO reports(project_id,date,data)
              VALUES (?,?,?)
              ON CONFLICT(project_id,date)
              DO UPDATE SET data=excluded.data`)
    .run(pid, date, JSON.stringify(body));
  return { ok: true };
});

// === Save wellness ===
app.post('/api/wellness', async (req, reply) => {
  const { project, date, data } = req.body||{};
  if (!project || !date || !data) return reply.code(400).send({ error: 'project, date, data required' });
  const projectRow = db.prepare('SELECT id FROM projects WHERE name=?').get(project);
  if (!projectRow) return reply.code(404).send({ error: 'project not found' });
  const pid = projectRow.id;
  db.prepare(`INSERT INTO wellness(project_id,date,data)
              VALUES (?,?,?)
              ON CONFLICT(project_id,date)
              DO UPDATE SET data=excluded.data`)
    .run(pid, date, JSON.stringify(data));
  return { ok: true };
});

// === Read a day ===
app.get('/api/day', async (req, reply) => {
  const { project, date } = req.query;
  if (!project || !date) return reply.code(400).send({ error: 'project and date required' });
  const projectRow = db.prepare('SELECT id FROM projects WHERE name=?').get(project);
  if (!projectRow) return reply.code(404).send({ error: 'project not found' });
  const pid = projectRow.id;
  const plan = db.prepare('SELECT data FROM days WHERE project_id=? AND date=?').get(pid, date);
  const report = db.prepare('SELECT data FROM reports WHERE project_id=? AND date=?').get(pid, date);
  const wel = db.prepare('SELECT data FROM wellness WHERE project_id=? AND date=?').get(pid, date);
  return {
    plan: plan ? JSON.parse(plan.data) : null,
    report: report ? JSON.parse(report.data) : null,
    wellness: wel ? JSON.parse(wel.data) : null
  };
});


// === Weekly metrics ===
app.post('/api/week', async (req, reply) => {
  const { project, week_index, metrics_done, expected_progress_pct, actual_progress_pct } = req.body||{};
  if (project==null || week_index==null) return reply.code(400).send({ error:'project and week_index required' });
  const projectRow = db.prepare('SELECT id FROM projects WHERE name=?').get(project);
  if (!projectRow) return reply.code(404).send({ error: 'project not found' });
  const pid = projectRow.id;
  db.prepare(`INSERT INTO weeks(project_id,idx,metrics_done,expected_pct,actual_pct)
              VALUES (?,?,?,?,?)
              ON CONFLICT(project_id,idx)
              DO UPDATE SET metrics_done=excluded.metrics_done,
                            expected_pct=excluded.expected_pct,
                            actual_pct=excluded.actual_pct`)
    .run(pid, week_index, JSON.stringify(metrics_done||{}),
         expected_progress_pct||0, actual_progress_pct||0);
  return { ok: true };
});

app.get('/api/week', async (req, reply) => {
  const { project, week_index } = req.query;
  if (!project || typeof week_index === 'undefined')
    return reply.code(400).send({ error:'project and week_index required' });
  const projectRow = db.prepare('SELECT id FROM projects WHERE name=?').get(project);
  if (!projectRow) return reply.code(404).send({ error: 'project not found' });
  const pid = projectRow.id;
  const row = db.prepare('SELECT * FROM weeks WHERE project_id=? AND idx=?')
                .get(pid, Number(week_index));
  if (!row) return { metrics_done:{}, expected_progress_pct:0, actual_progress_pct:0 };
  return {
    week_index: row.idx,
    metrics_done: JSON.parse(row.metrics_done||'{}'),
    expected_progress_pct: row.expected_pct,
    actual_progress_pct: row.actual_pct
  };
});

// === Export everything ===
app.get('/api/export', async () => {
  const projects = db.prepare('SELECT * FROM projects').all();
  const projectMap = {};
  projects.forEach(p => projectMap[p.id]=p.name);

  const days = db.prepare('SELECT * FROM days').all();
  const reports = db.prepare('SELECT * FROM reports').all();
  const wellness = db.prepare('SELECT * FROM wellness').all();
  const weeks = db.prepare('SELECT * FROM weeks').all();

  return {
    projects: projects.map(p => ({
      ...p,
      rules: p.rules?JSON.parse(p.rules):null,
      metrics: p.metrics?JSON.parse(p.metrics):null
    })),
    days: days.map(d => ({ project: projectMap[d.project_id], date: d.date, data: JSON.parse(d.data) })),
    reports: reports.map(r => ({ project: projectMap[r.project_id], date: r.date, data: JSON.parse(r.data) })),
    wellness: wellness.map(w => ({ project: projectMap[w.project_id], date: w.date, data: JSON.parse(w.data) })),
    weeks: weeks.map(w => ({ project: projectMap[w.project_id], index: w.idx,
                             metrics_done: JSON.parse(w.metrics_done||'{}'),
                             expected_progress_pct: w.expected_pct,
                             actual_progress_pct: w.actual_pct }))
  };
});

ensureSchema();
app.listen({ port: PORT, host: '0.0.0.0' }).then(() => {
  app.log.info(`Server listening on ${PORT}`);
});
