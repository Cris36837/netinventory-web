import { useEffect, useState } from 'react';
import ReactFlow, { Background, Controls, MiniMap } from 'reactflow';
import 'reactflow/dist/style.css';

function subnetFor(ip) {
  if (!ip) return 'Sin IP';
  const parts = ip.split('.');
  return parts.length === 4 ? `${parts.slice(0, 3).join('.')}.0/24` : ip;
}

export default function TopologyMap({ apiRequest }) {
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDevice, setSelectedDevice] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const devices = await apiRequest('/api/v1/monitoring/status');
        if (!active) return;

        const groups = new Map();
        devices.forEach((device) => {
          const subnet = subnetFor(device.ip_gestion);
          if (!groups.has(subnet)) groups.set(subnet, []);
          groups.get(subnet).push(device);
        });

        const generatedNodes = [];
        const generatedEdges = [];
        [...groups.entries()].forEach(([subnet, devicesInSubnet], subnetIndex) => {
          const clusterId = `subnet-${subnetIndex}`;
          generatedNodes.push({
            id: clusterId,
            data: { label: subnet },
            position: { x: subnetIndex * 300 + 30, y: 40 },
            style: {
              background: '#172554',
              color: '#bfdbfe',
              border: '1px solid #60a5fa',
              borderRadius: '999px',
              padding: '9px 14px',
              fontSize: '12px',
              fontWeight: 800,
            },
          });

          devicesInSubnet.forEach((device, deviceIndex) => {
            const available = device.ultimo_sondeo?.estado === 'disponible';
            const probed = Boolean(device.ultimo_sondeo);
            const deviceId = `device-${device.id_dispositivo}`;
            generatedNodes.push({
              id: deviceId,
              data: {
                label: (
                  <div>
                    <strong>{device.nombre_host}</strong>
                    <small>{device.ip_gestion || 'Sin IP'}</small>
                  </div>
                ),
              },
              position: { x: subnetIndex * 300 + 40, y: 150 + deviceIndex * 110 },
              style: {
                background: probed ? (available ? '#064e3b' : '#7f1d1d') : '#1e293b',
                color: '#f8fafc',
                border: `1px solid ${probed ? (available ? '#34d399' : '#fb7185') : '#64748b'}`,
                borderRadius: '10px',
                minWidth: '150px',
                padding: '10px',
                textAlign: 'center',
                fontSize: '12px',
              },
            });
            generatedEdges.push({
              id: `edge-${clusterId}-${deviceId}`,
              source: clusterId,
              target: deviceId,
              animated: probed && available,
              style: { stroke: probed ? (available ? '#34d399' : '#fb7185') : '#64748b' },
            });
          });
        });

        setNodes(generatedNodes);
        setEdges(generatedEdges);
        setError('');
      } catch (requestError) {
        setError(requestError.message || 'No se pudo cargar la topología.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const timer = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [apiRequest]);

  if (loading) return <div className="muted">Cargando topología lógica de red…</div>;
  if (error) return <div className="error-box page-message">{error}</div>;

  return (
    <div className="topology-container">
      <div className="panel-heading topology-heading">
        <div>
          <h2>Topología lógica de red</h2>
          <p className="muted">Nodos agrupados por segmento /24 y coloreados según el último sondeo.</p>
        </div>
        <div className="topology-legend">
          <span><i className="available" />Disponible</span>
          <span><i className="unavailable" />Sin respuesta</span>
          <span><i className="pending" />Pendiente</span>
        </div>
      </div>
      {selectedDevice ? (
        <div className="topology-selection">
          <strong>{selectedDevice.nombre_host}</strong>
          <span>{selectedDevice.ip_gestion || 'Sin IP'}</span>
          <span>{selectedDevice.ultimo_sondeo?.estado === 'disponible'
            ? `Disponible · ${selectedDevice.ultimo_sondeo.latencia_ms ?? '—'} ms`
            : selectedDevice.ultimo_sondeo ? 'Sin respuesta' : 'Pendiente'}</span>
        </div>
      ) : null}
      <div className="topology-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          onNodeClick={(_, node) => {
            if (!node.id.startsWith('device-')) return;
            const id = Number(node.id.replace('device-', ''));
            apiRequest('/api/v1/monitoring/status')
              .then((devices) => setSelectedDevice(devices.find((device) => device.id_dispositivo === id) || null))
              .catch(() => setSelectedDevice(null));
          }}
        >
          <Background color="#334155" gap={18} />
          <Controls />
          <MiniMap
            style={{ background: '#0f172a' }}
            nodeColor={(node) => (
              node.style?.border?.includes('#34d399')
                ? '#34d399'
                : node.style?.border?.includes('#fb7185')
                  ? '#fb7185'
                  : '#64748b'
            )}
          />
        </ReactFlow>
      </div>
    </div>
  );
}
