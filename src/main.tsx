import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css"; // <-- Verifica que esta línea exista y coincida con el nombre del archivo
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);