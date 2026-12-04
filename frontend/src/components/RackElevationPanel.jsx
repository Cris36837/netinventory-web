import { useState } from 'react';
import { formatApiError } from '../utils/errors';

const emptyRack = {
  identificador: '',
  unidades_ru: '42',
  nombre_centro_datos: '',
  codigo_sala: '',
  numero_fila: '',
  potencia_max_watt: '',
};

const emptyMount = { id_dispositivo: '', ru_inicio: '', posicion_rack: 'frontal' };

export default function RackElevationPanel({
  apiRequest,
  racks,
  devices,
  deviceTypes,
  user,
  onChanged,
}) {
  const canEdit = ['Admin', 'Técnico'].includes(user?.rol);
  const [rackForm, setRackForm] = useState(emptyRack);
  const [mountForm, setMountForm] = useState(emptyMount);
  const [selectedRackId, setSelectedRackId] = useState('');
  const [selectedFace, setSelectedFace] = useState('frontal');
  const [typeHeights, setTypeHeights] = useState(() => Object.fromEntries(deviceTypes.map((type) => [
    type.id_tipo,
    type.altura_ru ? String(type.altura_ru) : '',
  ])));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);

  const activeRackId = racks.some((rack) => String(rack.id_rack) === selectedRackId)
    ? selectedRackId
    : String(racks[0]?.id_rack || '');
  const selectedRack = racks.find((rack) => String(rack.id_rack) === activeRackId);
  const rackDevices = devices.filter((device) => device.id_rack === selectedRack?.id_rack);
  const unresolvedRackDevices = rackDevices.filter(
    (device) => !device.ru_inicio || !device.altura_ru,
  );
  const unmountedDevices = devices.filter((device) => !device.id_rack);
  const occupiedSlots = rackDevices.filter((device) => device.posicion_rack === selectedFace);
  const faceOccupied = (face) => rackDevices
    .filter((device) => device.posicion_rack === face)
    .reduce((sum, device) => sum + (device.altura_ru || 0), 0);

  const createRack = async (event) => {
    event.preventDefault();
    setWorking(true);
    setError('');
    setNotice('');
    try {
      const rack = await apiRequest('/api/v1/racks', {
        method: 'POST',
        body: JSON.stringify({
          ...rackForm,
          unidades_ru: Number(rackForm.unidades_ru),
          potencia_max_watt: rackForm.potencia_max_watt
            ? Number(rackForm.potencia_max_watt)
            : null,
          numero_fila: rackForm.numero_fila.trim() || null,
        }),
      });
      setRackForm(emptyRack);
      setSelectedRackId(String(rack.id_rack));
      await onChanged();
      setNotice(`Rack ${rack.identificador} creado.`);
    } catch (requestError) {
      setError(formatApiError(requestError));
    } finally {
      setWorking(false);
    }
  };

  const mountDevice = async (event) => {
    event.preventDefault();
    const device = unmountedDevices.find(
      (item) => String(item.id_dispositivo) === mountForm.id_dispositivo,
    );
    if (!device || !selectedRack || !mountForm.ru_inicio) return;
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/v1/devices/${device.id_dispositivo}`, {
        method: 'PATCH',
        body: JSON.stringify({
          id_rack: selectedRack.id_rack,
          ru_inicio: Number(mountForm.ru_inicio),
          posicion_rack: mountForm.posicion_rack,
        }),
      });
      setMountForm(emptyMount);
      await onChanged();
      setNotice(`${device.nombre_host} montado en ${selectedRack.identificador}.`);
    } catch (requestError) {
      setError(formatApiError(requestError));
    } finally {
      setWorking(false);
    }
  };

  const unmountDevice = async (device) => {
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/v1/devices/${device.id_dispositivo}`, {
        method: 'PATCH',
        body: JSON.stringify({ id_rack: null, ru_inicio: null }),
      });
      await onChanged();
      setNotice(`${device.nombre_host} retirado del rack.`);
    } catch (requestError) {
      setError(formatApiError(requestError));
    } finally {
      setWorking(false);
    }
  };

  const saveTypeHeight = async (type) => {
    const height = Number(typeHeights[type.id_tipo]);
    if (!Number.isInteger(height) || height < 1 || height > 100) {
      setError('La altura del equipo debe estar entre 1 y 100 RU.');
      return;
    }
    setWorking(true);
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/v1/device-types/${type.id_tipo}`, {
        method: 'PATCH',
        body: JSON.stringify({ altura_ru: height }),
      });
      await onChanged();
      setNotice(`Dimensión física guardada para ${type.categoria} ${type.modelo}.`);
    } catch (requestError) {
      setError(formatApiError(requestError));
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="rack-panel">
      {error ? <div className="error-box page-message" role="alert">{error}</div> : null}
      {notice ? <div className="success-box page-message" role="status">{notice}</div> : null}

      {canEdit ? (
        <section className="panel">
          <h2>Crear gabinete / rack</h2>
          <p className="muted">Define la ubicación y capacidad física del gabinete en unidades RU.</p>
          <form className="data-form" onSubmit={createRack}>
            <label>Identificador<input required maxLength="80" value={rackForm.identificador} onChange={(event) => setRackForm({ ...rackForm, identificador: event.target.value })} placeholder="Rack-A1" /></label>
            <label>Capacidad (RU)<input required type="number" min="1" max="100" value={rackForm.unidades_ru} onChange={(event) => setRackForm({ ...rackForm, unidades_ru: event.target.value })} /></label>
            <label>Centro de datos<input required maxLength="120" value={rackForm.nombre_centro_datos} onChange={(event) => setRackForm({ ...rackForm, nombre_centro_datos: event.target.value })} /></label>
            <label>Sala<input required maxLength="80" value={rackForm.codigo_sala} onChange={(event) => setRackForm({ ...rackForm, codigo_sala: event.target.value })} /></label>
            <label>Fila (opcional)<input maxLength="40" value={rackForm.numero_fila} onChange={(event) => setRackForm({ ...rackForm, numero_fila: event.target.value })} /></label>
            <label>Potencia máxima (W)<input type="number" min="1" value={rackForm.potencia_max_watt} onChange={(event) => setRackForm({ ...rackForm, potencia_max_watt: event.target.value })} /></label>
            <div className="form-actions"><button type="submit" disabled={working}>{working ? 'Creando…' : 'Crear rack'}</button></div>
          </form>
        </section>
      ) : null}

      {!racks.length ? (
        <section className="panel"><p className="muted">No hay racks registrados.</p></section>
      ) : (
        <>
          <section className="panel rack-controls">
            <label>
              Rack
              <select value={activeRackId} onChange={(event) => setSelectedRackId(event.target.value)}>
                {racks.map((rack) => (
                  <option key={rack.id_rack} value={rack.id_rack}>
                    {rack.identificador} — {rack.nombre_centro_datos}, {rack.codigo_sala}
                  </option>
                ))}
              </select>
            </label>
            {selectedRack ? (
              <div className="rack-capacity-summary">
                <strong>{selectedRack.unidades_ru} RU</strong>
                <span>Frontal: {faceOccupied('frontal')} / {selectedRack.unidades_ru} RU ocupadas</span>
                <span>Trasero: {faceOccupied('trasero')} / {selectedRack.unidades_ru} RU ocupadas</span>
              </div>
            ) : null}
          </section>

          <div className="rack-layout">
            <section className="panel rack-elevation">
              <div className="panel-heading">
                <div>
                  <h2>{selectedRack?.identificador}</h2>
                  <p className="muted">{selectedRack?.numero_fila ? `Fila ${selectedRack.numero_fila} · ` : ''}{selectedRack?.nombre_centro_datos} / {selectedRack?.codigo_sala}</p>
                </div>
                <label className="rack-face-select">
                  Vista
                  <select value={selectedFace} onChange={(event) => setSelectedFace(event.target.value)}>
                    <option value="frontal">Frontal</option>
                    <option value="trasero">Trasera</option>
                  </select>
                </label>
              </div>
              <div className="rack-slots">
                {Array.from({ length: selectedRack?.unidades_ru || 0 }, (_, index) => {
                  const ru = (selectedRack?.unidades_ru || 0) - index;
                  const asset = occupiedSlots.find(
                    (device) => device.ru_inicio >= ru
                      && ru > device.ru_inicio - (device.altura_ru || 0),
                  );
                  const assetLabel = asset && ru === asset.ru_inicio;
                  return (
                    <div className="rack-slot-row" key={ru}>
                      <button
                        type="button"
                        disabled={!canEdit || Boolean(asset)}
                        onClick={() => setMountForm({
                          ...mountForm,
                          ru_inicio: String(ru),
                          posicion_rack: selectedFace,
                        })}
                        className={`rack-slot ${asset ? 'occupied' : ''} ${mountForm.ru_inicio === String(ru) && mountForm.posicion_rack === selectedFace ? 'selected' : ''}`}
                        aria-label={asset ? `RU ${ru}, ocupado por ${asset.nombre_host}` : `Seleccionar RU ${ru}`}
                      >
                        <span className="rack-slot-number">RU {ru}</span>
                        <span className="rack-slot-content">
                          {assetLabel ? `${asset.nombre_host} · ${asset.categoria} · ${asset.altura_ru} RU` : asset ? 'Ocupado' : 'Libre'}
                        </span>
                      </button>
                      {assetLabel && canEdit ? (
                        <button
                          type="button"
                          className="rack-unmount"
                          aria-label={`Retirar ${asset.nombre_host}`}
                          onClick={() => unmountDevice(asset)}
                          disabled={working}
                        >×</button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {!rackDevices.length ? <p className="muted">Este rack aún no tiene activos montados.</p> : null}
              {unresolvedRackDevices.length ? (
                <div className="import-warning" role="alert">
                  <strong>Hay activos con datos físicos incompletos</strong>
                  {unresolvedRackDevices.map((device) => (
                    <span key={device.id_dispositivo}>
                      {device.nombre_host}: completa RU y dimensión del tipo o retíralo del rack.
                      {canEdit ? (
                        <button type="button" className="small-button" disabled={working} onClick={() => unmountDevice(device)}>
                          Retirar del rack
                        </button>
                      ) : null}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>

            {canEdit ? (
              <section className="panel">
                <h2>Montar un activo</h2>
                <p className="muted">Solo se pueden montar activos con altura RU configurada y espacio libre.</p>
                <form className="rack-mount-form" onSubmit={mountDevice}>
                  <label>
                    Activo sin rack
                    <select required value={mountForm.id_dispositivo} onChange={(event) => setMountForm({ ...mountForm, id_dispositivo: event.target.value })}>
                      <option value="">Selecciona un activo</option>
                      {unmountedDevices.map((device) => (
                        <option key={device.id_dispositivo} value={device.id_dispositivo} disabled={!device.altura_ru}>
                          {device.nombre_host} · {device.categoria} · {device.altura_ru ? `${device.altura_ru} RU` : 'dimensión sin configurar'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>RU inicial (superior)<input required type="number" min="1" max={selectedRack?.unidades_ru || 100} value={mountForm.ru_inicio} onChange={(event) => setMountForm({ ...mountForm, ru_inicio: event.target.value })} /></label>
                  <label>
                    Posición
                    <select value={mountForm.posicion_rack} onChange={(event) => setMountForm({ ...mountForm, posicion_rack: event.target.value })}>
                      <option value="frontal">Frontal</option>
                      <option value="trasero">Trasera</option>
                    </select>
                  </label>
                  <button type="submit" disabled={working || !unmountedDevices.some((device) => String(device.id_dispositivo) === mountForm.id_dispositivo && device.altura_ru)}>
                    {working ? 'Procesando…' : 'Montar activo'}
                  </button>
                </form>
              </section>
            ) : null}
          </div>
        </>
      )}

      {canEdit ? (
        <section className="panel">
          <h2>Dimensiones de los tipos de equipo</h2>
          <p className="muted">Indica la altura RU del modelo antes de montarlo. Los equipos sin dimensión no se pueden asignar a un rack.</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Tipo</th><th>Fabricante / modelo</th><th>Altura (RU)</th><th /></tr></thead>
              <tbody>
                {deviceTypes.map((type) => (
                  <tr key={type.id_tipo}>
                    <td>{type.categoria}</td>
                    <td>{type.fabricante} {type.modelo}</td>
                    <td><input aria-label={`Altura RU ${type.categoria} ${type.modelo}`} type="number" min="1" max="100" value={typeHeights[type.id_tipo] ?? ''} onChange={(event) => setTypeHeights({ ...typeHeights, [type.id_tipo]: event.target.value })} /></td>
                    <td><button type="button" className="small-button" disabled={working || !typeHeights[type.id_tipo]} onClick={() => saveTypeHeight(type)}>Guardar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
