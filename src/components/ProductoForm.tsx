import { useState, type FormEvent } from "react";
import { collection, addDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { ProductoNuevo } from "../types/producto";


export function ProductoForm() {
    const [nombre, setNombre] = useState("");
    const [categoria, setCategoria] = useState("");
    const [precio, setPrecio] = useState("");
    const [stock, setStock] = useState("");

    const [proveedorNombre, setProveedorNombre] = useState("");
    const [proveedorCiudad, setProveedorCiudad] = useState("");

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

        const provNombreLimpio = proveedorNombre.trim();
        const provCiudadLimpia = proveedorCiudad.trim();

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

        if ((provNombreLimpio && !provCiudadLimpia) || (!provNombreLimpio && provCiudadLimpia)) {
            setError("Completa tanto el nombre como la ciudad del proveedor, o deja ambos vacíos.");
            return;
        }


        const nuevoProducto: ProductoNuevo = {
            nombre: nombreLimpio,
            categoria: categoriaLimpia,
            precio: precioNumero,
            stock: stockNumero,
        };

        if (provNombreLimpio && provCiudadLimpia) {
            nuevoProducto.proveedor = {
                nombre: provNombreLimpio,
                ciudad: provCiudadLimpia,
            };
        }

        try {
            setGuardando(true);

            const productosRef = collection(db, "productos");
            await addDoc(productosRef, nuevoProducto);

            setMensajeExito("Producto registrado correctamente en Firestore.");
            setNombre("");
            setCategoria("");
            setPrecio("");
            setStock("");

            setProveedorNombre("");
            setProveedorCiudad("");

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

            <fieldset>

                <div>
                    <label htmlFor="proveedorNombre">Nombre proveedor</label>
                    <input
                        id="proveedorNombre"
                        type="text"
                        value={proveedorNombre}
                        onChange={(e) => setProveedorNombre(e.target.value)}
                    />
                </div>

                <div>
                    <label htmlFor="proveedorCiudad">Ciudad proveedor</label>
                    <input
                        id="proveedorCiudad"
                        type="text"
                        value={proveedorCiudad}
                        onChange={(e) => setProveedorCiudad(e.target.value)}
                    />
                </div>
            </fieldset>

            {error && <p>{error}</p>}
            {mensajeExito && <p>{mensajeExito}</p>}

            <button type="submit" disabled={guardando}>
                {guardando ? "Guardando..." : "Guardar producto"}
            </button>
        </form>
    );
}