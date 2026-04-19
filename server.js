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

  let query = `
    SELECT 
      e.*,
      CASE 
        WHEN m.employee_id IS NOT NULL THEN 1
        ELSE 0
      END as ya_matcheado
    FROM employees e
    LEFT JOIN user_employee_map m
      ON m.employee_id = e.id
  `;

  let params = [];

  if (search) {
    query += ' WHERE e.employee_id LIKE ? OR e.nombre LIKE ?';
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

  try {
    // 🔒 1. evitar que un employee se use 2 veces
    const [used] = await db.query(
      'SELECT * FROM user_employee_map WHERE employee_id = ?',
      [employee_id]
    );

    if (used.length > 0) {
      return res.status(400).json({
        error: 'Este empleado ya está matcheado'
      });
    }

    // 🔍 2. obtener badge del user
    const [[user]] = await db.query(
      'SELECT Badgenumber FROM users WHERE USERID = ?',
      [USERID]
    );

    const badge = user.Badgenumber;

    // ✅ 3. matchear seleccionado
    await db.query(`
      INSERT INTO user_employee_map (USERID, employee_id, ignored, match_type)
      VALUES (?, ?, false, 'manual')
      ON DUPLICATE KEY UPDATE employee_id = ?, ignored = false
    `, [USERID, employee_id, employee_id]);

    // 🚫 4. ignorar duplicados automáticamente
    const [duplicates] = await db.query(
      'SELECT USERID FROM users WHERE Badgenumber = ?',
      [badge]
    );

    for (const d of duplicates) {
      if (d.USERID !== USERID) {
        await db.query(`
          INSERT INTO user_employee_map (USERID, ignored)
          VALUES (?, true)
          ON DUPLICATE KEY UPDATE ignored = true
        `, [d.USERID]);
      }
    }

    res.json({ ok: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error en match' });
  }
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

app.get('/attendance', async (req, res) => {
  const { date } = req.query;

  const [rows] = await db.query(`
    SELECT 
      e.nombre,
      e.employee_id,
      DATE(c.CHECKTIME) as fecha,

      MIN(c.CHECKTIME) as entrada,
      MAX(c.CHECKTIME) as salida

    FROM checkins c

    JOIN users u ON u.USERID = c.USERID

    JOIN user_employee_map m 
      ON m.USERID = u.USERID
      AND m.ignored = 0

    JOIN employees e 
      ON e.id = m.employee_id

    WHERE DATE(c.CHECKTIME) = ?

    GROUP BY e.id, DATE(c.CHECKTIME)
    ORDER BY entrada ASC
  `, [date]);

  const result = rows.map(r => {
    const entrada = new Date(r.entrada);
    const salida = new Date(r.salida);

    const diffMs = salida - entrada;
    const hours = diffMs / (1000 * 60 * 60);

    let estado = 'OK';

    if (entrada.getHours() >= 9) estado = 'TARDE';
    if (hours < 4) estado = 'INCOMPLETO';

    return {
      ...r,
      horas: hours.toFixed(2),
      estado
    };
  });

  res.json(result);
});

app.listen(3000, () => console.log('API en http://localhost:3000'));