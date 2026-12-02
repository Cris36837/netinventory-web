import { useState } from 'react';
import { Link } from 'react-router-dom';
import './Landing.css';

const capabilities = [
  {
    icon: 'inventory',
    eyebrow: 'Control de activos',
    title: 'Un inventario que sí puedes consultar.',
    description:
      'Reúne la información importante de cada equipo: nombre, tipo, IP de gestión, MAC, serie, estado y ubicación en rack.',
    points: [
      'Registra y actualiza activos desde un solo panel.',
      'Busca y pagina los listados para encontrar equipos rápidamente.',
    ],
  },
  {
    icon: 'import',
    eyebrow: 'Importación guiada',
    title: 'Carga tus activos con validación previa.',
    description:
      'Importa archivos CSV y revisa el resultado antes de confirmar. La aplicación señala filas inválidas y duplicados.',
    points: [
      'Vista previa antes de guardar los registros.',
      'Admite archivos de hasta 1,000 filas y 2 MB.',
    ],
  },
  {
    icon: 'ipam',
    eyebrow: 'Direcciones IP',
    title: 'Subredes y reservas, en orden.',
    description:
      'Organiza subredes por CIDR, VLAN y segmento, consulta direcciones disponibles y lleva el control de las reservas.',
    points: [
      'Reserva una dirección con su propósito.',
      'Libera direcciones cuando vuelven a estar disponibles.',
    ],
  },
  {
    icon: 'diagnostics',
    eyebrow: 'Diagnóstico de red',
    title: 'Comprueba conectividad desde el panel.',
    description:
      'Ejecuta pruebas manuales sobre activos registrados con IP de gestión y consulta los resultados recientes.',
    points: [
      'Pruebas de disponibilidad mediante ping ICMP.',
      'Escaneos TCP o UDP de hasta 100 puertos únicos.',
    ],
  },
  {
    icon: 'sandbox',
    eyebrow: 'Cambios bajo prueba',
    title: 'Ensaya configuraciones sin tocar producción.',
    description:
      'Genera o importa plantillas de configuración y simula cambios en un entorno aislado antes de llevarlos a revisión.',
    points: [
      'Conserva resultados e historial de simulaciones.',
      'La simulación no aplica cambios al entorno real.',
    ],
  },
  {
    icon: 'audit',
    eyebrow: 'Gobernanza y trazabilidad',
    title: 'Permisos claros. Actividad consultable.',
    description:
      'Administra cuentas con roles diferenciados y consulta los eventos registrados para dar seguimiento a la operación.',
    points: [
      'Roles disponibles: Admin, Técnico y Auditor.',
      'Filtros de auditoría y exportación de resultados a CSV.',
    ],
  },
];

const flowSteps = [
  {
    number: '01',
    title: 'Registra',
    description: 'Crea fichas de activos o prepara una importación CSV con vista previa.',
  },
  {
    number: '02',
    title: 'Organiza',
    description: 'Relaciona equipos con sus datos de red, subredes y reservas IP.',
  },
  {
    number: '03',
    title: 'Opera con contexto',
    description: 'Ejecuta diagnósticos, prueba configuraciones y consulta la bitácora.',
  },
];

const previewModules = [
  { icon: 'inventory', name: 'Activos de red', detail: 'Inventario centralizado' },
  { icon: 'ipam', name: 'IPAM', detail: 'Subredes y reservas' },
  { icon: 'diagnostics', name: 'Diagnóstico', detail: 'Pruebas e historial' },
];

const iconPaths = {
  inventory: (
    <>
      <rect x="4" y="4" width="16" height="6" rx="1.5" />
      <rect x="4" y="14" width="16" height="6" rx="1.5" />
      <path d="M8 7h.01M8 17h.01M12 7h4M12 17h4" />
    </>
  ),
  import: (
    <>
      <path d="M12 15V3m0 0L7 8m5-5 5 5" />
      <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </>
  ),
  ipam: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5a13 13 0 0 1 0 17M12 3.5a13 13 0 0 0 0 17" />
    </>
  ),
  diagnostics: (
    <>
      <path d="M3 12h4l2.5-7 5 14 2.5-7h4" />
      <path d="M3 5v14h18" />
    </>
  ),
  sandbox: (
    <>
      <path d="M9 3h6m-5 0v6l-5.5 9.2A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.8L14 9V3" />
      <path d="M8 15h8" />
    </>
  ),
  audit: (
    <>
      <path d="M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M15 3v5h5M9 12h6M9 16h6" />
    </>
  ),
};

function LandingIcon({ name, className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconPaths[name]}
    </svg>
  );
}

export default function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="landing">
      <header className="landing-header">
        <div className="landing-header-inner">
          <a className="landing-brand" href="#inicio" onClick={closeMenu}>
            <span className="landing-brand-mark" aria-hidden="true">NI</span>
            <span>NetInventory<span className="landing-brand-accent"> Web</span></span>
          </a>

          <button
            className="landing-menu-button"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="landing-navigation"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>

          <nav
            id="landing-navigation"
            className={`landing-navigation${menuOpen ? ' is-open' : ''}`}
            aria-label="Navegación principal"
          >
            <a href="#capacidades" onClick={closeMenu}>Funcionalidades</a>
            <a href="#flujo" onClick={closeMenu}>Cómo funciona</a>
            <a href="#seguridad" onClick={closeMenu}>Acceso y seguridad</a>
            <Link className="landing-login-link" to="/login" onClick={closeMenu}>
              Acceso
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </nav>
        </div>
      </header>

      <section className="landing-hero" id="inicio">
        <div className="landing-hero-glow landing-hero-glow-one" />
        <div className="landing-hero-glow landing-hero-glow-two" />
        <div className="landing-hero-grid">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">
              <span className="landing-eyebrow-dot" />
              Plataforma de operaciones de red
            </p>
            <h1>
              Toda tu red.
              <span> bajo control.</span>
            </h1>
            <p className="landing-hero-description">
              Inventario, IPAM, diagnóstico y auditoría en un solo espacio.
              Dale a tu equipo una visión más clara de la infraestructura que opera.
            </p>
            <div className="landing-hero-actions">
              <Link className="landing-button landing-button-primary" to="/login">
                Acceso a la plataforma
                <span aria-hidden="true">&rarr;</span>
              </Link>
              <a className="landing-button landing-button-secondary" href="#capacidades">
                Explorar funcionalidades
              </a>
            </div>
            <p className="landing-hero-note">
              ¿Aún no tienes cuenta? Solicita acceso al administrador de tu organización.
            </p>
          </div>

          <div
            className="landing-product-preview"
            aria-label="Vista ilustrativa de los módulos de NetInventory Web"
          >
            <div className="landing-product-chrome">
              <div className="landing-window-dots" aria-hidden="true">
                <span /><span /><span />
              </div>
              <span className="landing-chrome-title">NETINVENTORY / OPERACIONES</span>
              <span className="landing-preview-badge">VISTA ILUSTRATIVA</span>
            </div>
            <div className="landing-product-layout">
              <aside className="landing-product-sidebar" aria-hidden="true">
                <span className="landing-product-side-brand">NI</span>
                <span className="landing-side-item is-active"><i />Resumen</span>
                <span className="landing-side-item"><i />Activos</span>
                <span className="landing-side-item"><i />IPAM</span>
                <span className="landing-side-item"><i />Diagnóstico</span>
                <span className="landing-side-item"><i />Auditoría</span>
              </aside>
              <div className="landing-product-main">
                <div className="landing-product-heading">
                  <div>
                    <span className="landing-preview-kicker">ESPACIO DE TRABAJO</span>
                    <h2>Infraestructura de red</h2>
                  </div>
                  <span className="landing-product-avatar" aria-hidden="true">NI</span>
                </div>
                <div className="landing-product-module-list">
                  {previewModules.map((module) => (
                    <div className="landing-product-module" key={module.name}>
                      <span className="landing-product-module-icon">
                        <LandingIcon name={module.icon} />
                      </span>
                      <span className="landing-product-module-copy">
                        <strong>{module.name}</strong>
                        <small>{module.detail}</small>
                      </span>
                      <span className="landing-product-module-arrow" aria-hidden="true">&rarr;</span>
                    </div>
                  ))}
                </div>
                <div className="landing-network-card">
                  <div className="landing-network-heading">
                    <span>RELACIÓN DE ACTIVOS</span>
                    <span>VISTA DE EJEMPLO</span>
                  </div>
                  <div className="landing-network-graph" aria-hidden="true">
                    <span className="landing-network-line landing-network-line-left" />
                    <span className="landing-network-line landing-network-line-right" />
                    <span className="landing-network-node landing-node-router">
                      <LandingIcon name="diagnostics" />
                    </span>
                    <span className="landing-network-node landing-node-switch">
                      <LandingIcon name="inventory" />
                    </span>
                    <span className="landing-network-node landing-node-server">
                      <LandingIcon name="inventory" />
                    </span>
                    <span className="landing-network-label landing-label-router">Red</span>
                    <span className="landing-network-label landing-label-switch">Switch</span>
                    <span className="landing-network-label landing-label-server">Servidor</span>
                  </div>
                </div>
              </div>
            </div>
            <p className="landing-preview-disclaimer">
              Interfaz conceptual. La información real depende de los activos registrados.
            </p>
          </div>
        </div>
        <a className="landing-scroll-cue" href="#capacidades">
          <span aria-hidden="true">&darr;</span>
          Conoce lo que puedes gestionar
        </a>
      </section>

      <section className="landing-value-strip" aria-label="Módulos de la plataforma">
        <div className="landing-value-strip-inner">
          <span>Una plataforma para conectar:</span>
          <strong>Inventario</strong>
          <i />
          <strong>Direccionamiento IP</strong>
          <i />
          <strong>Diagnóstico</strong>
          <i />
          <strong>Auditoría</strong>
        </div>
      </section>

      <section className="landing-capabilities" id="capacidades">
        <div className="landing-section-heading">
          <p className="landing-eyebrow">Todo el contexto, una sola plataforma</p>
          <h2>Herramientas para cada parte de tu operación.</h2>
          <p>
            Consulta y organiza la información de red, ejecuta tareas con controles
            claros y conserva el contexto para el equipo.
          </p>
        </div>
        <div className="landing-capability-grid">
          {capabilities.map((capability, index) => (
            <article className="landing-capability-card" key={capability.icon}>
              <div className="landing-capability-top">
                <span className={`landing-capability-icon capability-tone-${index + 1}`}>
                  <LandingIcon name={capability.icon} />
                </span>
                <span className="landing-capability-eyebrow">{capability.eyebrow}</span>
                <span className="landing-capability-index">
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>
              <h3>{capability.title}</h3>
              <p className="landing-capability-description">{capability.description}</p>
              <ul>
                {capability.points.map((point) => (
                  <li key={point}>
                    <span aria-hidden="true">✓</span>
                    {point}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-workflow" id="flujo">
        <div className="landing-workflow-intro">
          <p className="landing-eyebrow">De la información a la acción</p>
          <h2>Una operación más ordenada, paso a paso.</h2>
          <p>
            NetInventory ayuda a reunir el trabajo de infraestructura en un flujo
            fácil de consultar para los equipos autorizados.
          </p>
        </div>
        <div className="landing-step-list">
          {flowSteps.map((step) => (
            <article className="landing-step" key={step.number}>
              <span className="landing-step-number">{step.number}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </div>
              <span className="landing-step-arrow" aria-hidden="true">&rarr;</span>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-security" id="seguridad">
        <div className="landing-security-icon" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <path d="M24 5 39 11v11c0 10-6.4 17-15 21C15.4 39 9 32 9 22V11l15-6Z" />
            <path d="m17 24 5 5 10-11" />
          </svg>
        </div>
        <div className="landing-security-copy">
          <p className="landing-eyebrow">Acceso para tu equipo</p>
          <h2>La información interna no es pública.</h2>
          <p>
            Esta página presenta la plataforma. Para usar los módulos operativos
            se requiere una cuenta habilitada; las acciones dependen del rol asignado.
          </p>
        </div>
        <div className="landing-security-roles">
          <span>Roles disponibles</span>
          <strong>Admin</strong>
          <strong>Técnico</strong>
          <strong>Auditor</strong>
        </div>
      </section>

      <section className="landing-final-cta">
        <div className="landing-final-cta-orbit" aria-hidden="true" />
        <div className="landing-final-cta-copy">
          <p className="landing-eyebrow">NetInventory Web</p>
          <h2>Ten el control de tu infraestructura desde un solo lugar.</h2>
          <p>
            Entra a la plataforma con tu cuenta o solicita acceso a la persona
            que administra NetInventory en tu organización.
          </p>
        </div>
        <Link className="landing-button landing-button-primary" to="/login">
          Acceso a la plataforma
          <span aria-hidden="true">&rarr;</span>
        </Link>
      </section>

      <footer className="landing-footer">
        <a className="landing-brand" href="#inicio">
          <span className="landing-brand-mark" aria-hidden="true">NI</span>
          <span>NetInventory<span className="landing-brand-accent"> Web</span></span>
        </a>
        <span>Gestión de infraestructura de red.</span>
        <Link to="/login">Acceso</Link>
      </footer>
    </main>
  );
}
