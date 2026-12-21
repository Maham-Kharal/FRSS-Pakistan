import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import AnalysisWorkspace from "./pages/AnalysisWorkspace";
import About from "./pages/About";

/** Preserve legacy links, including selected cells and other query parameters. */
function Moved({ to, view }: { to: string; view?: string }) {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  if (view) params.set("view", view);
  return <Navigate to={to + (params.size ? "?" + params : "")} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/analyse" element={<AnalysisWorkspace />} />
        <Route path="/about" element={<About />} />
        {["/maps", "/forest", "/forest-map", "/land-cover", "/change", "/forest-change"].map((p) => <Route key={p} path={p} element={<Moved to="/analyse" view="layers" />} />)}
        {["/fires", "/wildfire", "/burned-area"].map((p) => <Route key={p} path={p} element={<Moved to="/analyse" view="fires" />} />)}
        {["/statistics", "/data", "/dataset", "/reports"].map((p) => <Route key={p} path={p} element={<Moved to="/about" />} />)}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
