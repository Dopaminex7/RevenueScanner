import type { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";

export function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand" aria-label="Revenue Scanner inicio">
          <span className="brand-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="3" width="18" height="18" rx="5" fill="#0F766E" />
              <path d="M8 12.5l2.6 2.6L16 9.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="brand-text">
            Revenue <strong>Scanner</strong>
          </span>
        </Link>
        <nav className="main-nav" aria-label="Navegación principal">
          <NavLink to="/" end>
            Inicio
          </NavLink>
          <NavLink to="/analizar">Analizar</NavLink>
          <NavLink to="/como-funciona">¿Cómo funciona?</NavLink>
          <NavLink to="/contacto">Contacto</NavLink>
        </nav>
        <Link to="/analizar" className="btn btn-primary btn-sm header-cta">
          Analiza gratis
        </Link>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <p className="footer-brand">Revenue Scanner</p>
          <p className="muted">Encuentra las ventas que estás dejando escapar en WhatsApp.</p>
          <p className="muted small">Hecho para negocios en México y LATAM.</p>
        </div>
        <nav aria-label="Enlaces legales">
          <Link to="/privacidad">Privacidad</Link>
          <Link to="/terminos">Términos</Link>
          <Link to="/contacto">Contacto</Link>
          <Link to="/como-funciona">Ayuda para exportar</Link>
        </nav>
      </div>
      <div className="container footer-bottom">
        <small>© {new Date().getFullYear()} Revenue Scanner. Todos los derechos reservados.</small>
      </div>
    </footer>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="page">{children}</div>;
}
