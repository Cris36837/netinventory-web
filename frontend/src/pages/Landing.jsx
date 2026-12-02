import { useState } from 'react';
import { Link } from 'react-router-dom';
import './Landing.css';

const features = [
  {
    number: '01',
    title: 'Inventario de infraestructura',
    description:
      'Centraliza tus dispositivos, sus datos operativos y su estado en un solo panel.',
    icon: 'IN',
  },
  {
    number: '02',
    title: 'Direccionamiento IP',
    description:
      'Organiza subredes y reservas IPAM para consultar la asignación de direcciones.',
    icon: 'IP',
  },
  {
    number: '03',
    title: 'Monitoreo y diagnóstico',
    description:
      'Consulta el estado registrado de los equipos y ejecuta diagnósticos desde la aplicación.',
    icon: 'MT',
  },
  {
    number: '04',
    title: 'Acceso por roles y auditoría',
    description:
      'Administra permisos y revisa eventos de auditoría desde una plataforma autenticada.',
    icon: 'AU',
  },
];

const previewItems = [
  { label: 'Inventario', detail: 'Dispositivos y activos', state: 'Organizado' },
  { label: 'IPAM', detail: 'Subredes y reservas', state: 'Centralizado' },
  { label: 'Monitoreo', detail: 'Estado y diagnósticos', state: 'Consultable' },
];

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
            <a href="#funcionalidades" onClick={closeMenu}>Funcionalidades</a>
            <a href="#plataforma" onClick={closeMenu}>Plataforma</a>
            <Link className="landing-login-link" to="/login" onClick={closeMenu}>
              Iniciar sesión
            </Link>
          </nav>
        </div>
      </header>

      <section className="landing-hero" id="inicio">
        <div className="landing-hero-grid">
          <div className="landing-hero-copy">
            <p className="landing-eyebrow">
              <span className="landing-eyebrow-dot" />
              Gestión de infraestructura de red
            </p>
            <h1>
              Tu red, más clara.
              <span> Tu equipo, en control.</span>
            </h1>
            <p className="landing-hero-description">
              Administra inventario, direccionamiento IP, monitoreo y auditoría
              desde una sola plataforma.
            </p>
            <div className="landing-hero-actions">
              <Link className="landing-button landing-button-primary" to="/login">
                Acceder a la aplicación
                <span aria-hidden="true">&rarr;</span>
              </Link>
              <a className="landing-button landing-button-secondary" href="#funcionalidades">
                Explorar funcionalidades
              </a>
            </div>
            <p className="landing-hero-note">
              El acceso al panel requiere una cuenta habilitada.
            </p>
          </div>

          <div className="landing-preview" aria-label="Vista ilustrativa de la plataforma">
            <div className="landing-preview-topbar">
              <div className="landing-window-dots" aria-hidden="true">
                <span /><span /><span />
              </div>
              <span>NETINVENTORY / RESUMEN</span>
              <span className="landing-preview-badge">VISTA ILUSTRATIVA</span>
            </div>
            <div className="landing-preview-body">
              <div className="landing-preview-heading">
                <div>
                  <span className="landing-preview-kicker">PLATAFORMA</span>
                  <h2>Infraestructura de red</h2>
                </div>
                <span className="landing-preview-mark" aria-hidden="true">NI</span>
              </div>
              <div className="landing-preview-list">
                {previewItems.map((item, index) => (
                  <div className="landing-preview-row" key={item.label}>
                    <span className={`landing-preview-icon preview-icon-${index + 1}`}>
                      {index === 0 ? '01' : index === 1 ? '02' : '03'}
                    </span>
                    <span className="landing-preview-item">
                      <strong>{item.label}</strong>
                      <small>{item.detail}</small>
                    </span>
                    <span className="landing-preview-state">{item.state}</span>
                  </div>
                ))}
              </div>
              <div className="landing-preview-footer">
                <span className="landing-preview-indicator" />
                Funcionalidades disponibles según tu cuenta y rol
              </div>
            </div>
          </div>
        </div>
        <a className="landing-scroll-cue" href="#funcionalidades">
          <span aria-hidden="true">&darr;</span>
          Descubre la plataforma
        </a>
      </section>

      <section className="landing-features" id="funcionalidades">
        <div className="landing-section-heading">
          <p className="landing-eyebrow">Una plataforma conectada</p>
          <h2>Las herramientas de red que necesitas, en un solo lugar.</h2>
          <p>
            NetInventory Web reúne las tareas habituales de gestión de red en una
            interfaz con acceso controlado.
          </p>
        </div>
        <div className="landing-feature-grid">
          {features.map((feature) => (
            <article className="landing-feature-card" key={feature.number}>
              <div className="landing-feature-card-top">
                <span className="landing-feature-icon" aria-hidden="true">{feature.icon}</span>
                <span className="landing-feature-number">{feature.number}</span>
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-platform" id="plataforma">
        <div className="landing-platform-copy">
          <p className="landing-eyebrow">Diseñada para equipos NetOps</p>
          <h2>Visibilidad y control para tu operación diaria.</h2>
          <p>
            Consulta las herramientas disponibles para tu rol. Las operaciones
            protegidas permanecen dentro de la aplicación y requieren iniciar
            sesión.
          </p>
          <Link className="landing-button landing-button-primary" to="/login">
            Iniciar sesión
            <span aria-hidden="true">&rarr;</span>
          </Link>
        </div>
        <div className="landing-platform-aside">
          <div className="landing-aside-line">
            <span className="landing-aside-index">A</span>
            <span>Usuarios y roles</span>
            <span className="landing-aside-arrow" aria-hidden="true">&nearr;</span>
          </div>
          <div className="landing-aside-line">
            <span className="landing-aside-index">B</span>
            <span>Auditoría de actividad</span>
            <span className="landing-aside-arrow" aria-hidden="true">&nearr;</span>
          </div>
          <div className="landing-aside-line">
            <span className="landing-aside-index">C</span>
            <span>Sandbox de configuración</span>
            <span className="landing-aside-arrow" aria-hidden="true">&nearr;</span>
          </div>
          <p>El acceso a cada módulo depende de los permisos de la cuenta.</p>
        </div>
      </section>

      <footer className="landing-footer">
        <a className="landing-brand" href="#inicio">
          <span className="landing-brand-mark" aria-hidden="true">NI</span>
          <span>NetInventory<span className="landing-brand-accent"> Web</span></span>
        </a>
        <span>Gestión de infraestructura de red.</span>
        <Link to="/login">Acceso a la plataforma</Link>
      </footer>
    </main>
  );
}
