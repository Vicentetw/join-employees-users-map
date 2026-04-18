const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

/**
 * 📊 USERS CON ESTADO + FILTROS
 */
app.get('/users', async (req, res) => {
  const { status, search } = req.query;

  let where = '';
  let params = [];

  if (search) {
    where += `WHERE u.Badgenumber LIKE ?`;
    params.push(`%${search}%`);
  }

  const [rows] = await db.query(`
    SELECT 
      u.USERID,
      u.Badgenumber,
      u.Name,
      m.employee_id,
      m.ignored,

      CASE 
        WHEN m.ignored = 1 THEN 'IGNORADO'
        WHEN m.employee_id IS NOT NULL THEN 'MATCHEADO'
        WHEN dup.total > 1 THEN 'DUPLICADO'
        ELSE 'NUEVO'
      END as estado

    FROM users u

    LEFT JOIN user_employee_map m 
      ON u.USERID = m.USERID

    LEFT JOIN (
      SELECT Badgenumber, COUNT(*) as total
      FROM users
      GROUP BY Badgenumber
    ) dup ON dup.Badgenumber = u.Badgenumber

    ${where}
  `, params);

  let filtered = rows;
  if (status) {
    filtered = rows.filter(r => r.estado === status);
  }

  res.json(filtered);
});

/**
 * 👨‍💼 EMPLOYEES
 */
app.get('/employees', async (req, res) => {
  const { search } = req.query;

  let query = 'SELECT * FROM employees';
  let params = [];

  if (search) {
    query += ' WHERE employee_id LIKE ? OR nombre LIKE ?';
    params = [`%${search}%`, `%${search}%`];
  }

  const [rows] = await db.query(query, params);
  res.json(rows);
});

/**
 * 🔗 MATCH
 */
app.post('/match', async (req, res) => {
  const { USERID, employee_id } = req.body;

  await db.query(`
    INSERT INTO user_employee_map (USERID, employee_id, match_type)
    VALUES (?, ?, 'manual')
    ON DUPLICATE KEY UPDATE employee_id = ?, ignored = false
  `, [USERID, employee_id, employee_id]);

  res.json({ ok: true });
});

/**
 * 🚫 IGNORAR
 */
app.post('/ignore', async (req, res) => {
  const { USERID } = req.body;

  await db.query(`
    INSERT INTO user_employee_map (USERID, ignored)
    VALUES (?, true)
    ON DUPLICATE KEY UPDATE ignored = true
  `, [USERID]);

  res.json({ ok: true });
});

/**
 * ♻️ DESHACER
 */
app.post('/unmatch', async (req, res) => {
  const { USERID } = req.body;

  await db.query(`DELETE FROM user_employee_map WHERE USERID = ?`, [USERID]);

  res.json({ ok: true });
});

/**
 * 🤖 AUTO MATCH
 */
app.post('/auto-match', async (req, res) => {
  await db.query(`
    INSERT INTO user_employee_map (USERID, employee_id, match_type)
    SELECT u.USERID, e.id, 'auto'
    FROM users u
    JOIN employees e 
      ON TRIM(u.Badgenumber) = TRIM(e.employee_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM user_employee_map m WHERE m.USERID = u.USERID
    )
  `);

  res.json({ ok: true });
});

app.listen(3000, () => console.log('API en http://localhost:3000'));