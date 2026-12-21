import { useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

export const NAV = [
  { to: "/", label: "Home" },
  { to: "/analyse", label: "Analyse" },
  { to: "/about", label: "About" },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const home = useLocation().pathname === "/";
  return (
    <div className="min-h-screen flex flex-col">
      <header className="site-header">
        <div className="site-header-inner">
          <Link to="/" className="site-brand" aria-label="FRSS Pakistan home">
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="34" height="34" />
            <span>FRSS <b>Pakistan</b></span>
          </Link>
          <button className="nav-toggle" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>Menu</button>
          <nav id="main-nav" className={`site-nav ${open ? "is-open" : ""}`}>
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === "/"} onClick={() => setOpen(false)}
                className={({ isActive }) => isActive ? "nav-link is-active" : "nav-link"}>
                {n.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className={home ? "flex-1 w-full" : "flex-1 w-full max-w-[1360px] mx-auto px-5 md:px-8 py-8 md:py-12"}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="site-footer-inner">
          <div><b>FRSS Pakistan</b><p>Final Year Project · University of Gujrat</p></div>
          <p>Sentinel-1 &amp; Sentinel-2 · Dynamic World · NASA FIRMS &amp; MODIS</p>
          <Link to="/about" className="text-brand font-medium hover:underline">Project information</Link>
        </div>
      </footer>
    </div>
  );
}
