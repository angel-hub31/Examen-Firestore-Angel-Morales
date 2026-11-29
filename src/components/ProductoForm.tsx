import { useState, type FormEvent } from "react";
import { collection, addDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { ProductoNuevo } from "../types/producto";


export function ProductoForm() {
    const [nombre, setNombre] = useState("");
    const [categoria, setCategoria] = useState("");
    const [precio, setPrecio] = useState("");
    const [stock, setStock] = useState("");
    const [error, setError] = useState("");
    const [mensajeExito, setMensajeExito] = useState("");
    const [guardando, setGuardando] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError("");
        setMensajeExito("");

        const nombreLimpio = nombre.trim();
        const categoriaLimpia = categoria.trim();
        const precioNumero = Number(precio);
        const stockNumero = Number(stock);

        if (!nombreLimpio) {
            setError("El nombre del producto es obligatorio.");
            return;
        }

        if (!categoriaLimpia) {
            setError("La categoría del producto es obligatoria.");
            return;
        }

        if (precio.trim() === "" || Number.isNaN(precioNumero) || precioNumero < 0) {
            setError("El precio debe ser un número mayor o igual a 0.");
            return;
        }

        if (stock.trim() === "" || Number.isNaN(stockNumero) || stockNumero < 0) {
            setError("El stock debe ser un número mayor o igual a 0.");
            return;
        }

        const nuevoProducto: ProductoNuevo = {
            nombre: nombreLimpio,
            categoria: categoriaLimpia,
            precio: precioNumero,
            stock: stockNumero,
        };

        try {
            setGuardando(true);

            const productosRef = collection(db, "productos");
            await addDoc(productosRef, nuevoProducto);

            setMensajeExito("Producto registrado correctamente en Firestore.");
            setNombre("");
            setCategoria("");
            setPrecio("");
            setStock("");
        } catch {
            setError("Error al registrar el producto en Firestore.");
        } finally {
            setGuardando(false);
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <h2>Registrar producto</h2>

            <div>
                <label htmlFor="nombre">Nombre</label>
                <input
                    id="nombre"
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                />
            </div>

            <div>
                <label htmlFor="categoria">Categoría</label>
                <input
                    id="categoria"
                    type="text"
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                />
            </div>

            <div>
                <label htmlFor="precio">Precio</label>
                <input
                    id="precio"
                    type="number"
                    step="any"
                    value={precio}
                    onChange={(e) => setPrecio(e.target.value)}
                />
            </div>

            <div>
                <label htmlFor="stock">Stock</label>
                <input
                    id="stock"
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                />
            </div>

            {error && <p>{error}</p>}
            {mensajeExito && <p>{mensajeExito}</p>}

            <button type="submit" disabled={guardando}>
                {guardando ? "Guardando..." : "Guardar producto"}
            </button>
        </form>
    );
}