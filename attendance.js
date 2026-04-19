async function loadAttendance() {
  const date = document.getElementById('date').value;

  if (!date) {
    alert('Seleccioná una fecha');
    return;
  }

  const res = await fetch(`http://localhost:3000/attendance?date=${date}`);
  const data = await res.json();

  const tbody = document.querySelector('#table tbody');
  tbody.innerHTML = '';

  let totalHoras = 0;

  data.forEach(r => {
    totalHoras += parseFloat(r.horas);

    const row = document.createElement('tr');
    row.className = r.estado;

    row.innerHTML = `
      <td>${r.nombre}</td>
      <td>${r.employee_id}</td>
      <td>${new Date(r.entrada).toLocaleTimeString()}</td>
      <td>${new Date(r.salida).toLocaleTimeString()}</td>
      <td>${r.horas}</td>
      <td>${r.estado}</td>
    `;

    tbody.appendChild(row);
  });

  console.log('Total horas:', totalHoras);
}