const db = require('../db');

function randomTime(baseDate, hour, minuteRange = 15) {
  const date = new Date(baseDate);
  date.setHours(hour);
  date.setMinutes(Math.floor(Math.random() * minuteRange));
  return date;
}

async function seedCheckins() {
  try {
    console.log('🧹 Limpiando checkins...');
    await db.query('DELETE FROM checkins');

    const [users] = await db.query(`
      SELECT USERID FROM user_employee_map 
      WHERE ignored = 0
    `);

    const days = 5; // últimos 5 días

    for (const user of users) {
      for (let d = 0; d < days; d++) {
        const baseDate = new Date();
        baseDate.setDate(baseDate.getDate() - d);

        // Entrada (8:00 aprox)
        const entrada = randomTime(baseDate, 8);

        // Salida (17:00 aprox)
        const salida = randomTime(baseDate, 17);

        await db.query(`
          INSERT INTO checkins (USERID, CHECKTIME)
          VALUES (?, ?), (?, ?)
        `, [user.USERID, entrada, user.USERID, salida]);
      }
    }

    console.log('✅ Checkins generados');
    process.exit();

  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

seedCheckins();