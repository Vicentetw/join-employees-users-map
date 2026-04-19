let selectedUser = null;

/**
 * 🔹 Cargar USERS
 */
async function loadUsers() {
  const search = document.getElementById('search').value;
  const filter = document.getElementById('filter').value;

  const res = await fetch(`http://localhost:3000/users?search=${search}`);
  let data = await res.json();

  if (filter) {
    data = data.filter(u => u.estado === filter);
  }

  const table = document.getElementById('usersTable');
  table.innerHTML = '';

  data.forEach(u => {
    const row = document.createElement('tr');

    row.innerHTML = `
      <td>${u.Badgenumber}</td>
      <td>${u.Name || ''}</td>
      <td><span class="badge ${u.estado}">${u.estado}</span></td>
      <td>
        <button onclick="event.stopPropagation(); ignore(${u.USERID})">🚫</button>
        <button onclick="event.stopPropagation(); unmatch(${u.USERID})">♻️</button>
      </td>
    `;

    row.onclick = () => {
      selectedUser = u;

      document.querySelectorAll('#usersTable tr')
        .forEach(r => r.classList.remove('selected'));

      row.classList.add('selected');
    };

    table.appendChild(row);
  });
}

/**
 * 🔹 Cargar EMPLOYEES
 */
async function loadEmployees() {
  const search = document.getElementById('empSearch').value;

  const res = await fetch(`http://localhost:3000/employees?search=${search}`);
  const data = await res.json();

  const table = document.getElementById('employeesTable');
  table.innerHTML = '';

  data.forEach(e => {
    const row = document.createElement('tr');

    // 🔒 bloquear si ya está usado
    if (e.ya_matcheado) {
      row.style.opacity = 0.4;
      row.style.pointerEvents = 'none';
    }

    row.innerHTML = `
      <td>${e.employee_id}</td>
      <td>${e.nombre}</td>
      <td>${e.ya_matcheado ? '🔒' : ''}</td>
    `;

    row.onclick = async () => {
      if (!selectedUser) {
        alert('Seleccioná un user primero');
        return;
      }

      if (e.ya_matcheado) {
        alert('Este empleado ya está asignado');
        return;
      }

      const res = await fetch('http://localhost:3000/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          USERID: selectedUser.USERID,
          employee_id: e.id
        })
      });

      const result = await res.json();

      if (!res.ok) {
        alert(result.error || 'Error al matchear');
        return;
      }

      selectedUser = null;

      loadUsers();
      loadEmployees();
    };

    table.appendChild(row);
  });
}

/**
 * 🚫 IGNORAR
 */
async function ignore(id) {
  await fetch('http://localhost:3000/ignore', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ USERID: id })
  });

  loadUsers();
}

/**
 * ♻️ DESHACER MATCH
 */
async function unmatch(id) {
  await fetch('http://localhost:3000/unmatch', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ USERID: id })
  });

  loadUsers();
  loadEmployees();
}

/**
 * 🤖 AUTO MATCH
 */
async function autoMatch() {
  await fetch('http://localhost:3000/auto-match', { method: 'POST' });

  loadUsers();
  loadEmployees();
}

/**
 * 🔍 EVENTOS
 */
document.getElementById('search').oninput = loadUsers;
document.getElementById('filter').onchange = loadUsers;
document.getElementById('empSearch').oninput = loadEmployees;

/**
 * 🚀 INIT
 */
loadUsers();
loadEmployees();