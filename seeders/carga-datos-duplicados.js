const db = require('../db');

function randomDNI() {
  return Math.floor(20000000 + Math.random() * 20000000).toString();
}

function randomName() {
  const nombres = ['Juan', 'Pedro', 'Luis', 'Carlos', 'Diego', 'Sofia', 'Ana', 'Lucia', 'Maria', 'Laura'];
  const apellidos = ['Perez', 'Gomez', 'Lopez', 'Martinez', 'Garcia', 'Rodriguez', 'Fernandez'];

  return `${nombres[Math.floor(Math.random() * nombres.length)]} ${apellidos[Math.floor(Math.random() * apellidos.length)]}`;
}

async function seed() {
  try {
    console.log('🧹 Limpiando...');
    await db.query('DELETE FROM user_employee_map');
    await db.query('DELETE FROM employees');
    await db.query('DELETE FROM users');

    console.log('👨‍💼 Creando empleados (50)...');

    for (let i = 1; i <= 50; i++) {
      await db.query(
        `INSERT INTO employees (employee_id, nombre, documento)
         VALUES (?, ?, ?)`,
        [
          (1000 + i).toString(),
          randomName(),
          randomDNI()
        ]
      );
    }

    console.log('👤 Creando users...');

    // 🟢 30 MATCH PERFECTOS
    for (let i = 1; i <= 30; i++) {
      const badge = (1000 + i).toString();

      await db.query(
        `INSERT INTO users (Badgenumber, Name)
         VALUES (?, ?)`,
        [badge, `User OK ${i}`]
      );
    }

    // ⚠️ 10 DUPLICADOS (mismo badge repetido)
    for (let i = 1; i <= 10; i++) {
      const badge = (1000 + Math.floor(Math.random() * 15)).toString();

      await db.query(
        `INSERT INTO users (Badgenumber, Name)
         VALUES (?, ?)`,
        [badge, `Duplicado ${i}`]
      );
    }

    // ❌ 10 BASURA (no existen en employees)
    for (let i = 1; i <= 10; i++) {
      const badge = (9000 + i).toString();

      await db.query(
        `INSERT INTO users (Badgenumber, Name)
         VALUES (?, ?)`,
        [badge, `Basura ${i}`]
      );
    }

    console.log('✅ Datos generados correctamente');
    process.exit();

  } catch (err) {
    console.error('❌ Error:', err);
    process.exit(1);
  }
}

seed();