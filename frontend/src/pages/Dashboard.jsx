import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import IpamPanel from '../components/IpamPanel';
import MonitoringPanel from '../components/MonitoringPanel';
import RackElevationPanel from '../components/RackElevationPanel';
import AuditPanel from '../components/AuditPanel';
import SandboxPanel from '../components/SandboxPanel';
import DeviceImportPanel from '../components/DeviceImportPanel';
import ListControls from '../components/ListControls';
import { formatApiError } from '../utils/errors';
import useSearchPagination from '../utils/useSearchPagination';
import TopologyMap from '../TopologyMap';

const emptyDevice = {
  id_tipo: '',
  id_rack: '',
  nombre_host: '',
  fqdn: '',
  numero_serie: '',
  ip_gestion: '',
  mac_address: '',
  ru_inicio: '',
  posicion_rack: 'frontal',
  estado_operativo: 'activo',
};

const menuIcons = {
  overview: <><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" /></>,
  devices: <><rect x="3" y="4" width="18" height="6" rx="1.5" /><rect x="3" y="14" width="18" height="6" rx="1.5" /><path d="M7 7h.01M7 17h.01M11 7h6M11 17h6" /></>,
  'device-import': <><path d="M12 15V3m0 0L7 8m5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></>,
  ipam: <><circle cx="12" cy="12" r="8.5" /><path d="M3.8 12h16.4M12 3.5a13 13 0 0 1 0 17M12 3.5a13 13 0 0 0 0 17" /></>,
  monitoring: <><path d="M3 12h4l2.5-7 5 14 2.5-7h4" /><path d="M3 4v16h18" /></>,
  topology: <><circle cx="12" cy="5" r="2" /><circle cx="5" cy="18" r="2" /><circle cx="19" cy="18" r="2" /><path d="m11 7-5 9m7-9 5 9M7 18h10" /></>,
  racks: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 12h8M8 17h8M6.5 7h.01M6.5 12h.01M6.5 17h.01" /></>,
  sandbox: <><path d="M9 3h6m-5 0v6l-5.5 9.2A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.8L14 9V3" /><path d="M8 15h8" /></>,
  audit: <><path d="M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M15 3v5h5M9 12h6M9 16h6" /></>,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3.5 20a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8" /></>,
};

function MenuIcon({ name }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {menuIcons[name]}
    </svg>
  );
}

function csvCell(value) {
  const text = String(value ?? '');
  const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('netinventory_token');
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    throw new Error(formatApiError(data?.detail));
  }
  return data;
}

function toDevicePayload(form) {
  return {
    id_tipo: Number(form.id_tipo),
    id_rack: form.id_rack ? Number(form.id_rack) : null,
    nombre_host: form.nombre_host.trim(),
    fqdn: form.fqdn.trim() || null,
    numero_serie: form.numero_serie.trim() || null,
    ip_gestion: form.ip_gestion.trim() || null,
    mac_address: form.mac_address.trim() || null,
    ru_inicio: form.id_rack && form.ru_inicio ? Number(form.ru_inicio) : null,
    posicion_rack: form.posicion_rack,
    estado_operativo: form.estado_operativo,
  };
}

async function fetchDashboardData() {
  const currentUser = await apiRequest('/api/v1/auth/me');
  const [assetList, typeList, rackList, recentActivity] = await Promise.all([
    apiRequest('/api/v1/devices'),
    apiRequest('/api/v1/device-types'),
    apiRequest('/api/v1/racks'),
    apiRequest('/api/v1/audit-logs/recent'),
  ]);
  let userList = [];
  let roleList = [];
  if (currentUser.rol === 'Admin') {
    [userList, roleList] = await Promise.all([
      apiRequest('/api/v1/users'),
      apiRequest('/api/v1/roles'),
    ]);
  }
  return { currentUser, assetList, typeList, rackList, userList, roleList, recentActivity };
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [devices, setDevices] = useState([]);
  const [deviceTypes, setDeviceTypes] = useState([]);
  const [racks, setRacks] = useState([]);
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [selectedDeviceIds, setSelectedDeviceIds] = useState(() => new Set());
  const [deviceForm, setDeviceForm] = useState(emptyDevice);
  const [editingDevice, setEditingDevice] = useState(null);
  const [userForm, setUserForm] = useState({ nombre_usuario: '', correo: '', password: '', id_rol: '' });
  const [userPasswords, setUserPasswords] = useState({});
  const [showInitialPassword, setShowInitialPassword] = useState(false);
  const [passwordPromptOpen, setPasswordPromptOpen] = useState(false);
  const [passwordPromptDismissed, setPasswordPromptDismissed] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ password: '', confirmation: '' });
  const [passwordError, setPasswordError] = useState('');
  const [passwordWorking, setPasswordWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('overview');
  const deviceList = useSearchPagination(devices);
  const userList = useSearchPagination(users);

  const applyDashboardData = (data) => {
    setUser(data.currentUser);
    setDevices(data.assetList);
    const availableDeviceIds = new Set(data.assetList.map((device) => device.id_dispositivo));
    setSelectedDeviceIds((current) => new Set(
      [...current].filter((deviceId) => availableDeviceIds.has(deviceId)),
    ));
    setDeviceTypes(data.typeList);
    setRacks(data.rackList);
    setUsers(data.userList);
    setRoles(data.roleList);
    setRecentActivity(data.recentActivity);
    if (data.currentUser.debe_cambiar_clave && !passwordPromptDismissed) setPasswordPromptOpen(true);
  };

  const loadData = async () => {
    const data = await fetchDashboardData();
    applyDashboardData(data);
  };

  useEffect(() => {
    let active = true;
    fetchDashboardData()
      .then((data) => {
        if (active) applyDashboardData(data);
      })
      .catch((loadError) => {
        const message = formatApiError(loadError);
        if (message.includes('Token') || message.includes('cuenta')) {
          localStorage.removeItem('netinventory_token');
          navigate('/login', { replace: true });
          return;
        }
        if (active) setError(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('netinventory_token');
    navigate('/login', { replace: true });
  };

  const handleDeviceSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      const payload = toDevicePayload(deviceForm);
      const path = editingDevice
        ? `/api/v1/devices/${editingDevice.id_dispositivo}`
        : '/api/v1/devices';
      await apiRequest(path, {
        method: editingDevice ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      setDeviceForm(emptyDevice);
      setEditingDevice(null);
      await loadData();
      setNotice(editingDevice ? 'Activo actualizado.' : 'Activo registrado.');
    } catch (requestError) {
      setError(formatApiError(requestError));
    }
  };

  const editDevice = (device) => {
    setEditingDevice(device);
    setDeviceForm({
      id_tipo: String(device.id_tipo),
      id_rack: device.id_rack ? String(device.id_rack) : '',
      nombre_host: device.nombre_host,
      fqdn: device.fqdn || '',
      numero_serie: device.numero_serie || '',
      ip_gestion: device.ip_gestion || '',
      mac_address: device.mac_address || '',
      ru_inicio: device.ru_inicio ? String(device.ru_inicio) : '',
      posicion_rack: device.posicion_rack || 'frontal',
      estado_operativo: device.estado_operativo,
    });
  };

  const deleteDevice = async (device) => {
    if (!window.confirm(`¿Eliminar el activo ${device.nombre_host}?`)) return;
    setError('');
    try {
      await apiRequest(`/api/v1/devices/${device.id_dispositivo}`, { method: 'DELETE' });
      setSelectedDeviceIds((current) => {
        const next = new Set(current);
        next.delete(device.id_dispositivo);
        return next;
      });
      await loadData();
      setNotice('Activo eliminado.');
    } catch (requestError) {
      setError(formatApiError(requestError));
    }
  };

  const createUser = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/v1/users', {
        method: 'POST',
        body: JSON.stringify({ ...userForm, id_rol: Number(userForm.id_rol) }),
      });
      setUserForm({ nombre_usuario: '', correo: '', password: '', id_rol: '' });
      setShowInitialPassword(false);
      await loadData();
      setNotice('Usuario creado. Se le solicitará cambiar su contraseña al ingresar por primera vez.');
    } catch (requestError) {
      setError(formatApiError(requestError));
    }
  };

  const updateUser = async (targetUser, updates) => {
    setError('');
    try {
      await apiRequest(`/api/v1/users/${targetUser.id_usuario}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
      await loadData();
      setNotice('Usuario actualizado.');
      return true;
    } catch (requestError) {
      setError(formatApiError(requestError));
      return false;
    }
  };

  const changeOwnPassword = async (event) => {
    event.preventDefault();
    setPasswordError('');
    if (passwordForm.password !== passwordForm.confirmation) {
      setPasswordError('Las contraseñas no coinciden.');
      return;
    }
    setPasswordWorking(true);
    try {
      await apiRequest('/api/v1/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ password: passwordForm.password }),
      });
      setPasswordForm({ password: '', confirmation: '' });
      setPasswordPromptOpen(false);
      setUser((current) => ({ ...current, debe_cambiar_clave: false }));
      setNotice('Contraseña actualizada.');
    } catch (requestError) {
      setPasswordError(formatApiError(requestError));
    } finally {
      setPasswordWorking(false);
    }
  };

  const toggleDeviceSelection = (deviceId) => {
    setSelectedDeviceIds((current) => {
      const next = new Set(current);
      if (next.has(deviceId)) next.delete(deviceId);
      else next.add(deviceId);
      return next;
    });
  };

  const toggleVisibleDeviceSelection = () => {
    const visibleIds = deviceList.pageItems.map((device) => device.id_dispositivo);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedDeviceIds.has(id));
    setSelectedDeviceIds((current) => {
      const next = new Set(current);
      visibleIds.forEach((id) => {
        if (allSelected) next.delete(id);
        else next.add(id);
      });
      return next;
    });
  };

  const downloadSelectedDevices = () => {
    const selectedDevices = devices.filter((device) => selectedDeviceIds.has(device.id_dispositivo));
    if (!selectedDevices.length) return;
    const columns = [
      ['Host', 'nombre_host'],
      ['FQDN', 'fqdn'],
      ['Tipo', 'categoria'],
      ['Fabricante', 'fabricante'],
      ['Modelo', 'modelo'],
      ['IP de gestión', 'ip_gestion'],
      ['MAC', 'mac_address'],
      ['Número de serie', 'numero_serie'],
      ['Estado', 'estado_operativo'],
      ['Rack ID', 'id_rack'],
      ['RU inicial', 'ru_inicio'],
      ['Posición rack', 'posicion_rack'],
    ];
    const csv = [
      columns.map(([label]) => csvCell(label)).join(','),
      ...selectedDevices.map((device) => columns.map(([, field]) => csvCell(device[field])).join(',')),
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'activos-seleccionados.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (loading) {
    return <main className="dashboard-shell"><p>Cargando información...</p></main>;
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <button
          className="sidebar-brand"
          type="button"
          onClick={() => setActiveSection('overview')}
        >
          <span className="brand-mark">NI</span>
          <span>NetInventory<small>Operaciones de red</small></span>
        </button>
        <p className="sidebar-label">ESPACIO DE TRABAJO</p>
        <nav className="sidebar-nav" aria-label="Navegación principal">
          {[
            { id: 'overview', label: 'Resumen', icon: 'overview' },
            { id: 'devices', label: 'Activos de red', icon: 'devices' },
            ...(['Admin', 'Técnico'].includes(user?.rol)
              ? [{ id: 'device-import', label: 'Importar activos', icon: 'device-import' }]
              : []),
            { id: 'ipam', label: 'Direcciones IP', icon: 'ipam' },
            { id: 'monitoring', label: 'Diagnóstico y monitoreo', icon: 'monitoring' },
            { id: 'topology', label: 'Topología de red', icon: 'topology' },
            { id: 'racks', label: 'Elevación de Racks', icon: 'racks' },
            { id: 'sandbox', label: 'Sandbox de configuración', icon: 'sandbox' },
            ...(user?.rol === 'Admin' || user?.rol === 'Auditor' ? [{ id: 'audit', label: 'Bitácora de auditoría', icon: 'audit' }] : []),
            ...(user?.rol === 'Admin' ? [{ id: 'users', label: 'Usuarios', icon: 'users' }] : []),
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-link ${activeSection === item.id ? 'active' : ''}`}
              onClick={() => {
                setActiveSection(item.id);
                setError('');
                setNotice('');
                if (item.id === 'overview') {
                  apiRequest('/api/v1/audit-logs/recent')
                    .then(setRecentActivity)
                    .catch((requestError) => setError(formatApiError(requestError)));
                }
              }}
              aria-current={activeSection === item.id ? 'page' : undefined}
            >
              <span className="sidebar-icon"><MenuIcon name={item.icon} /></span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-account">
          <span className="account-avatar">{user?.nombre_usuario?.slice(0, 1).toUpperCase() || 'U'}</span>
          <span className="account-name">{user?.nombre_usuario}<small>{user?.rol}</small></span>
          <button type="button" className="sidebar-logout" onClick={handleLogout} aria-label="Cerrar sesión">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6" />
            </svg>
          </button>
        </div>
      </aside>
      <div className="dashboard-content">
      <header className="topbar">
        <div>
          <p className="eyebrow">NetInventory / Sprint 9</p>
          <h1>{{
            overview: 'Resumen de infraestructura',
            devices: 'Activos de red',
            'device-import': 'Importar activos desde CSV',
            ipam: 'Gestión de direcciones IP',
            monitoring: 'Diagnóstico y monitoreo',
            topology: 'Topología lógica de red',
            racks: 'Elevación física de racks y ocupación',
            sandbox: 'Entorno de simulación de configuración',
            audit: 'Reportes de auditoría',
            users: 'Administración de usuarios',
          }[activeSection]}</h1>
        </div>
        <span className="live-indicator"><span />Sistema operativo</span>
      </header>

      {error ? <div className="error-box page-message">{error}</div> : null}
      {notice ? <div className="success-box page-message">{notice}</div> : null}

      {activeSection === 'overview' ? <section className="stats-grid">
        <article className="stat-card blue">
          <span>Activos registrados</span>
          <strong>{devices.length}</strong>
        </article>
        <article className="stat-card green">
          <span>Tipos disponibles</span>
          <strong>{deviceTypes.length}</strong>
        </article>
        {user?.rol === 'Admin' ? (
          <article className="stat-card purple">
            <span>Usuarios</span>
            <strong>{users.length}</strong>
          </article>
        ) : null}
        <article className="stat-card amber">
          <span>Activos con IP de gestión</span>
          <strong>{devices.filter((device) => device.ip_gestion).length}</strong>
        </article>
        <article className="stat-card cyan">
          <span>Activos operativos</span>
          <strong>{devices.filter((device) => device.estado_operativo === 'activo').length}</strong>
        </article>
      </section> : null}

      {activeSection === 'overview' ? (
        <section className="panel recent-activity">
          <div className="panel-heading">
            <div>
              <h2>Actividad reciente</h2>
              <p className="muted">Últimos movimientos registrados en el inventario.</p>
            </div>
          </div>
          {recentActivity.length ? (
            <ol className="activity-list">
              {recentActivity.map((item) => (
                <li key={item.id_auditoria}>
                  <span className="activity-marker" aria-hidden="true" />
                  <div>
                    <strong>{item.detalles || item.accion}</strong>
                    <span>{item.usuario} · {new Date(item.fecha_creacion).toLocaleString()}</span>
                  </div>
                </li>
              ))}
            </ol>
          ) : <p className="muted">Aún no hay movimientos registrados.</p>}
        </section>
      ) : null}

      {activeSection === 'devices' && user?.rol !== 'Auditor' ? (
        <section className="panel">
          <h2>{editingDevice ? 'Editar activo' : 'Registrar activo de red'}</h2>
          <form className="data-form" onSubmit={handleDeviceSubmit}>
            <label>
              Tipo de dispositivo
              <select
                required
                value={deviceForm.id_tipo}
                onChange={(event) => setDeviceForm({ ...deviceForm, id_tipo: event.target.value })}
              >
                <option value="">Selecciona un tipo</option>
                {deviceTypes.map((type) => (
                  <option key={type.id_tipo} value={type.id_tipo}>
                    {type.categoria} — {type.fabricante} {type.modelo}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nombre de host
              <input required maxLength="120" value={deviceForm.nombre_host} onChange={(event) => setDeviceForm({ ...deviceForm, nombre_host: event.target.value })} />
            </label>
            <label>
              FQDN
              <input maxLength="253" value={deviceForm.fqdn} onChange={(event) => setDeviceForm({ ...deviceForm, fqdn: event.target.value })} placeholder="equipo.ejemplo.local" />
            </label>
            <label>
              Número de serie
              <input maxLength="120" value={deviceForm.numero_serie} onChange={(event) => setDeviceForm({ ...deviceForm, numero_serie: event.target.value })} />
            </label>
            <label>
              IP de gestión
              <input value={deviceForm.ip_gestion} onChange={(event) => setDeviceForm({ ...deviceForm, ip_gestion: event.target.value })} placeholder="192.168.1.10" />
            </label>
            <label>
              Dirección MAC
              <input value={deviceForm.mac_address} onChange={(event) => setDeviceForm({ ...deviceForm, mac_address: event.target.value })} placeholder="AA:BB:CC:DD:EE:FF" />
            </label>
            <label>
              Rack (opcional)
              <select value={deviceForm.id_rack} onChange={(event) => setDeviceForm({
                ...deviceForm,
                id_rack: event.target.value,
                ru_inicio: event.target.value ? deviceForm.ru_inicio : '',
              })}>
                <option value="">Sin rack asignado</option>
                {racks.map((rack) => <option key={rack.id_rack} value={rack.id_rack}>{rack.identificador}</option>)}
              </select>
            </label>
            <label>
              Unidad RU inicial (base)
              <input type="number" min="1" max="100" required={Boolean(deviceForm.id_rack)} value={deviceForm.ru_inicio} onChange={(event) => setDeviceForm({ ...deviceForm, ru_inicio: event.target.value })} />
            </label>
            <label>
              Posición física
              <select value={deviceForm.posicion_rack} onChange={(event) => setDeviceForm({ ...deviceForm, posicion_rack: event.target.value })}>
                <option value="frontal">Frontal</option>
                <option value="trasero">Trasera</option>
              </select>
            </label>
            <label>
              Estado operativo
              <select value={deviceForm.estado_operativo} onChange={(event) => setDeviceForm({ ...deviceForm, estado_operativo: event.target.value })}>
                <option value="activo">Activo</option>
                <option value="mantenimiento">En mantenimiento</option>
                <option value="inactivo">Inactivo</option>
              </select>
            </label>
            <div className="form-actions">
              <button type="submit" disabled={!deviceTypes.length}>{editingDevice ? 'Guardar cambios' : 'Registrar activo'}</button>
              {editingDevice ? (
                <button type="button" className="secondary-button" onClick={() => { setEditingDevice(null); setDeviceForm(emptyDevice); }}>
                  Cancelar
                </button>
              ) : null}
            </div>
          </form>
        </section>
      ) : null}

      {activeSection === 'devices' || activeSection === 'overview' ? <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Activos registrados</h2>
            <p className="muted">Busca por host, IP, tipo, MAC, serie o estado.</p>
          </div>
          <div className="form-actions">
            <span className="muted">{selectedDeviceIds.size} seleccionados</span>
            <button type="button" className="secondary-button" onClick={downloadSelectedDevices} disabled={!selectedDeviceIds.size}>
              Descargar CSV
            </button>
          </div>
        </div>
        {devices.length ? (
          <>
          <ListControls
            search={deviceList.search}
            onSearchChange={deviceList.setSearch}
            page={deviceList.page}
            pageSize={deviceList.pageSize}
            total={deviceList.total}
            onPageChange={deviceList.setPage}
            onPageSizeChange={deviceList.setPageSize}
            placeholder="Host, IP, MAC, serie..."
            label="Buscar activos de red"
          />
          {deviceList.pageItems.length ? <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th><input type="checkbox" aria-label="Seleccionar activos visibles" checked={deviceList.pageItems.length > 0 && deviceList.pageItems.every((device) => selectedDeviceIds.has(device.id_dispositivo))} onChange={toggleVisibleDeviceSelection} /></th>
                  <th>Host</th><th>Tipo</th><th>IP de gestión</th><th>MAC</th><th>Serie</th><th>Estado</th><th>Rack / posición</th>
                  {user?.rol !== 'Auditor' ? <th>Acciones</th> : null}
                </tr>
              </thead>
              <tbody>
                {deviceList.pageItems.map((device) => (
                  <tr key={device.id_dispositivo}>
                    <td><input type="checkbox" aria-label={`Seleccionar ${device.nombre_host}`} checked={selectedDeviceIds.has(device.id_dispositivo)} onChange={() => toggleDeviceSelection(device.id_dispositivo)} /></td>
                    <td>{device.nombre_host}{device.fqdn ? <small>{device.fqdn}</small> : null}</td>
                    <td>{device.categoria} · {device.fabricante} {device.modelo}</td>
                    <td>{device.ip_gestion || '—'}</td>
                    <td>{device.mac_address || '—'}</td>
                    <td>{device.numero_serie || '—'}</td>
                    <td><span className={`status-pill ${device.estado_operativo}`}>{device.estado_operativo}</span></td>
                    <td>{device.id_rack ? `${racks.find((rack) => rack.id_rack === device.id_rack)?.identificador || device.id_rack} · RU ${device.ru_inicio ?? '—'} ${device.posicion_rack || 'frontal'}` : '—'}</td>
                    {user?.rol !== 'Auditor' ? (
                      <td className="row-actions">
                        <button type="button" className="small-button" onClick={() => editDevice(device)}>Editar</button>
                        {user?.rol === 'Admin' ? <button type="button" className="small-button danger-button" onClick={() => deleteDevice(device)}>Eliminar</button> : null}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div> : <p className="muted">No hay activos que coincidan con la búsqueda.</p>}
          </>
        ) : <p className="muted">Todavía no hay activos registrados.</p>}
      </section> : null}

      {activeSection === 'ipam' ? <IpamPanel apiRequest={apiRequest} user={user} devices={devices} /> : null}
      {activeSection === 'device-import' && ['Admin', 'Técnico'].includes(user?.rol) ? (
        <DeviceImportPanel apiRequest={apiRequest} onImported={loadData} />
      ) : null}
      {activeSection === 'monitoring' ? (
        <MonitoringPanel apiRequest={apiRequest} devices={devices} user={user} />
      ) : null}
      {activeSection === 'racks' ? (
        <RackElevationPanel
          apiRequest={apiRequest}
          racks={racks}
          devices={devices}
          deviceTypes={deviceTypes}
          user={user}
          onChanged={loadData}
        />
      ) : null}
      {activeSection === 'sandbox' ? <SandboxPanel apiRequest={apiRequest} devices={devices} user={user} /> : null}
      {activeSection === 'audit' && (user?.rol === 'Admin' || user?.rol === 'Auditor') ? <AuditPanel apiRequest={apiRequest} /> : null}
      
      {activeSection === 'topology' ? (
        <section className="panel">
          <TopologyMap apiRequest={apiRequest} />
        </section>
      ) : null}

      {activeSection === 'users' && user?.rol === 'Admin' ? (
        <section className="panel">
          <h2>Administrar usuarios</h2>
          <form className="data-form user-form" onSubmit={createUser}>
            <label>Nombre<input required minLength="2" maxLength="100" value={userForm.nombre_usuario} onChange={(event) => setUserForm({ ...userForm, nombre_usuario: event.target.value })} /></label>
            <label>Correo<input type="email" required value={userForm.correo} onChange={(event) => setUserForm({ ...userForm, correo: event.target.value })} /></label>
            <label>Contraseña inicial (mínimo 8 caracteres)<input type={showInitialPassword ? 'text' : 'password'} required minLength="8" maxLength="72" value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })} /><button type="button" className="text-button" onClick={() => setShowInitialPassword((visible) => !visible)}>{showInitialPassword ? 'Ocultar' : 'Ver'} contraseña inicial</button></label>
            <label>Rol<select required value={userForm.id_rol} onChange={(event) => setUserForm({ ...userForm, id_rol: event.target.value })}>
              <option value="">Selecciona un rol</option>
              {roles.map((role) => <option key={role.id_rol} value={role.id_rol}>{role.nombre}</option>)}
            </select></label>
            <div className="form-actions"><button type="submit">Crear usuario</button></div>
          </form>

          <ListControls
            search={userList.search}
            onSearchChange={userList.setSearch}
            page={userList.page}
            pageSize={userList.pageSize}
            total={userList.total}
            onPageChange={userList.setPage}
            onPageSizeChange={userList.setPageSize}
            placeholder="Nombre o correo"
            label="Buscar usuarios"
          />
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Contraseña</th><th>Último acceso</th></tr></thead>
              <tbody>
                {userList.pageItems.map((targetUser) => (
                  <tr key={targetUser.id_usuario}>
                    <td>{targetUser.nombre_usuario}</td>
                    <td>{targetUser.correo}</td>
                    <td>
                      <select value={targetUser.id_rol} onChange={(event) => updateUser(targetUser, { id_rol: Number(event.target.value) })}>
                        {roles.map((role) => <option key={role.id_rol} value={role.id_rol}>{role.nombre}</option>)}
                      </select>
                    </td>
                    <td>
                      <button type="button" className="small-button" onClick={() => updateUser(targetUser, { activo: !targetUser.activo })}>
                        {targetUser.activo ? 'Activo · desactivar' : 'Inactivo · activar'}
                      </button>
                    </td>
                    <td>
                      {targetUser.creado_por === user.id_usuario ? (
                        <div className="password-reset-control">
                          <input
                            type="password"
                            aria-label={`Nueva contraseña para ${targetUser.nombre_usuario}`}
                            minLength="8"
                            maxLength="72"
                            value={userPasswords[targetUser.id_usuario] || ''}
                            onChange={(event) => setUserPasswords((current) => ({ ...current, [targetUser.id_usuario]: event.target.value }))}
                            placeholder="Nueva contraseña"
                          />
                          <button
                            type="button"
                            className="small-button"
                            disabled={(userPasswords[targetUser.id_usuario] || '').length < 8}
                            onClick={async () => {
                              const saved = await updateUser(targetUser, { password: userPasswords[targetUser.id_usuario] });
                              if (saved) setUserPasswords((current) => ({ ...current, [targetUser.id_usuario]: '' }));
                            }}
                          >
                            Restablecer
                          </button>
                        </div>
                      ) : <span className="muted">No disponible</span>}
                    </td>
                    <td>{targetUser.ultimo_acceso ? new Date(targetUser.ultimo_acceso).toLocaleString() : 'Nunca'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!userList.pageItems.length ? <p className="muted">No hay usuarios que coincidan con la búsqueda.</p> : null}
        </section>
      ) : null}
      </div>
      {passwordPromptOpen ? (
        <div className="modal-backdrop">
          <section className="panel password-prompt" role="dialog" aria-modal="true" aria-labelledby="password-prompt-title">
            <h2 id="password-prompt-title">Actualiza tu contraseña</h2>
            <p className="muted">Tu administrador te asignó una contraseña inicial. Puedes cambiarla ahora o hacerlo más tarde.</p>
            {passwordError ? <div className="error-box" role="alert">{passwordError}</div> : null}
            <form className="data-form" onSubmit={changeOwnPassword}>
              <label>Nueva contraseña<input type="password" required minLength="8" maxLength="72" autoComplete="new-password" value={passwordForm.password} onChange={(event) => setPasswordForm({ ...passwordForm, password: event.target.value })} /></label>
              <label>Confirmar contraseña<input type="password" required minLength="8" maxLength="72" autoComplete="new-password" value={passwordForm.confirmation} onChange={(event) => setPasswordForm({ ...passwordForm, confirmation: event.target.value })} /></label>
              <div className="form-actions">
                <button type="submit" disabled={passwordWorking}>{passwordWorking ? 'Guardando…' : 'Cambiar contraseña'}</button>
                <button type="button" className="secondary-button" disabled={passwordWorking} onClick={() => { setPasswordPromptDismissed(true); setPasswordPromptOpen(false); setPasswordError(''); }}>Omitir por ahora</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </main>
  );
}