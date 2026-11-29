import { useState } from "react";
import { ProductoForm } from "./components/ProductoForm";
import { ProductoLista } from "./components/ProductoLista";
import type { Producto } from "./types/producto";
import "./index.css";

export function App() {
    const [productoEditando, setProductoEditando] =
        useState<Producto | null>(null);

    const handleEditar = (producto: Producto) => {
        setProductoEditando(producto);

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    const handleCancelar = () => {
        setProductoEditando(null);
    };

    return (
        /* [CAMBIO UI] Contenedor principal oscuro centrado */
        <main className="app-container">
            <h1 className="app-title">MiniStock — Inventario en Firestore</h1>

            <ProductoForm
                productoEditar={productoEditando}
                onCancelar={handleCancelar}
            />

            <ProductoLista
                onEditar={handleEditar}
            />
        </main>
    );
}

export default App;