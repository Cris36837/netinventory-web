import { useEffect, useState } from 'react';
import ReactFlow, { Background, Controls, MiniMap } from 'reactflow';
import 'reactflow/dist/style.css';

function deviceNode(device, segmentId, segmentIndex, deviceIndex) {
  const probed = Boolean(device.ultimo_sondeo);
  const available = device.ultimo_sondeo?.estado === 'disponible';
  return {
    id: `device-${device.id_dispositivo}`,
    data: {
      kind: 'device',
      device,
      probed,
      available,
      label: (
        <div>
          <strong>{device.nombre_host}</strong>
          <small>{device.ip_gestion || 'Sin IP de gestión'}</small>
        </div>
      ),
    },
    position: { x: segmentIndex * 320 + 45, y: 145 + deviceIndex * 105 },
    style: {
      background: probed ? (available ? '#064e3b' : '#7f1d1d') : '#1e293b',
      color: '#f8fafc',
      border: `1px solid ${probed ? (available ? '#34d399' : '#fb7185') : '#64748b'}`,
      borderRadius: '10px',
      minWidth: '160px',
      padding: '10px',
      textAlign: 'center',
      fontSize: '12px',
    },
    edge: {
      id: `edge-${segmentId}-device-${device.id_dispositivo}`,
      source: segmentId,
      target: `device-${device.id_dispositivo}`,
      animated: probed && available,
      style: { stroke: probed ? (available ? '#34d399' : '#fb7185') : '#64748b' },
    },
  };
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
        const topology = await apiRequest('/api/v1/monitoring/topology');
        if (!active) return;

        const groups = [
          ...topology.segments.map((segment) => ({
            id: `segment-${segment.id_vlan}`,
            label: segment.nombre_segmento,
            detail: `VLAN ${segment.etiqueta_vlan} · ${segment.cidr}`,
            devices: segment.devices,
          })),
          ...(topology.unassigned_devices.length
            ? [{
              id: 'segment-unassigned',
              label: 'Sin segmento IPAM',
              detail: 'Activos fuera de las subredes configuradas',
              devices: topology.unassigned_devices,
            }]
            : []),
        ];
        const generatedNodes = [];
        const generatedEdges = [];
        const allDevices = [];

        groups.forEach((group, segmentIndex) => {
          generatedNodes.push({
            id: group.id,
            data: {
              kind: 'segment',
              label: (
                <div>
                  <strong>{group.label}</strong>
                  <small>{group.detail}</small>
                </div>
              ),
            },
            position: { x: segmentIndex * 320 + 30, y: 35 },
            style: {
              background: '#172554',
              color: '#bfdbfe',
              border: '1px solid #60a5fa',
              borderRadius: '10px',
              minWidth: '190px',
              padding: '10px',
              textAlign: 'center',
              fontSize: '12px',
            },
          });

          group.devices.forEach((device, deviceIndex) => {
            const node = deviceNode(device, group.id, segmentIndex, deviceIndex);
            generatedNodes.push(node);
            generatedEdges.push(node.edge);
            allDevices.push(device);
          });
        });

        setNodes(generatedNodes);
        setEdges(generatedEdges);
        setSelectedDevice((current) => (
          current
            ? allDevices.find((device) => device.id_dispositivo === current.id_dispositivo) || null
            : null
        ));
        setError('');
      } catch (requestError) {
        if (active) setError(requestError.message || 'No se pudo cargar la topología.');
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
          <p className="muted">Segmentos IPAM, activos asociados y disponibilidad del último sondeo.</p>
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
      {!nodes.length ? <p className="muted">No hay segmentos ni activos para mostrar.</p> : null}
      <div className="topology-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          onNodeClick={(_, node) => setSelectedDevice(node.data.device || null)}
          onPaneClick={() => setSelectedDevice(null)}
        >
          <Background color="#334155" gap={18} />
          <Controls />
          <MiniMap
            style={{ background: '#0f172a' }}
            nodeColor={(node) => {
              if (node.data.kind === 'segment') return '#60a5fa';
              if (!node.data.probed) return '#64748b';
              return node.data.available ? '#34d399' : '#fb7185';
            }}
          />
        </ReactFlow>
      </div>
    </div>
  );
}
