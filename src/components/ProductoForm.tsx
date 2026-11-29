import { useEffect, useState, type FormEvent } from "react";
import {
    collection,
    addDoc,
    doc,
    updateDoc,
    deleteField
} from "firebase/firestore";

import { db } from "../firebase";
import type { Producto, ProductoNuevo } from "../types/producto";

interface ProductoFormProps {
    productoEditar: Producto | null;
    onCancelar: () => void;
}

export function ProductoForm({
    productoEditar,
    onCancelar
}: ProductoFormProps) {

    const [nombre, setNombre] = useState("");
    const [categoria, setCategoria] = useState("");
    const [precio, setPrecio] = useState("");
    const [stock, setStock] = useState("");

    const [proveedorNombre, setProveedorNombre] = useState("");
    const [proveedorCiudad, setProveedorCiudad] = useState("");

    const [error, setError] = useState("");
    const [mensajeExito, setMensajeExito] = useState("");
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        setError("");
        setMensajeExito("");

        if (productoEditar) {
            setNombre(productoEditar.nombre);
            setCategoria(productoEditar.categoria);
            setPrecio(String(productoEditar.precio));
            setStock(String(productoEditar.stock));

            setProveedorNombre(productoEditar.proveedor?.nombre ?? "");
            setProveedorCiudad(productoEditar.proveedor?.ciudad ?? "");
        } else {
            limpiarFormulario();
        }
    }, [productoEditar]);

    const limpiarFormulario = () => {
        setNombre("");
        setCategoria("");
        setPrecio("");
        setStock("");
        setProveedorNombre("");
        setProveedorCiudad("");
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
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

        if (
            precio.trim() === "" ||
            !Number.isFinite(precioNumero) ||
            precioNumero < 0
        ) {
            setError("El precio debe ser un número mayor o igual a 0.");
            return;
        }

        if (
            stock.trim() === "" ||
            !Number.isInteger(stockNumero) ||
            stockNumero < 0
        ) {
            setError("El stock debe ser un número entero mayor o igual a 0.");
            return;
        }

        if (
            (provNombreLimpio && !provCiudadLimpia) ||
            (!provNombreLimpio && provCiudadLimpia)
        ) {
            setError(
                "Completa tanto el nombre como la ciudad del proveedor, o deja ambos vacíos."
            );
            return;
        }

        const datosProducto: Omit<ProductoNuevo, "proveedor"> & {
            proveedor?: ProductoNuevo["proveedor"] | ReturnType<typeof deleteField>;
        } = {
            nombre: nombreLimpio,
            categoria: categoriaLimpia,
            precio: precioNumero,
            stock: stockNumero,
        };

        if (provNombreLimpio && provCiudadLimpia) {
            datosProducto.proveedor = {
                nombre: provNombreLimpio,
                ciudad: provCiudadLimpia,
            };
        } else if (productoEditar) {
            datosProducto.proveedor = deleteField();
        }

        try {
            setGuardando(true);

            if (productoEditar) {
                const productoRef = doc(
                    db,
                    "productos",
                    productoEditar.id
                );

                await updateDoc(productoRef, datosProducto);

                setMensajeExito("Producto actualizado correctamente.");

            } else {
                const productosRef = collection(db, "productos");

                await addDoc(productosRef, datosProducto);

                setMensajeExito("Producto registrado correctamente en Firestore.");
            }

            limpiarFormulario();

            if (productoEditar) {
                onCancelar();
            }

        } catch (error) {
            console.error("Error al guardar producto:", error);

            setError(
                productoEditar
                    ? "Error al actualizar el producto en Firestore."
                    : "Error al registrar el producto en Firestore."
            );

        } finally {
            setGuardando(false);
        }
    };

    return (
        /* [CAMBIO UI] Panel oscuro con cuadrícula de campos y botones estilizados */
        <form onSubmit={handleSubmit} className="panel">

            <p className="panel-label">Registro y edición</p>
            <h2 className="panel-heading">
                {productoEditar ? "Editar producto" : "Registrar producto"}
            </h2>

            <div className="form-grid">
                <div className="field-group">
                    <label htmlFor="nombre">Nombre del producto</label>
                    <input
                        id="nombre"
                        type="text"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        required
                    />
                </div>

                <div className="field-group">
                    <label htmlFor="categoria">Categoría</label>
                    <input
                        id="categoria"
                        type="text"
                        value={categoria}
                        onChange={(e) => setCategoria(e.target.value)}
                        required
                    />
                </div>

                <div className="field-group">
                    <label htmlFor="precio">Precio ($)</label>
                    <input
                        id="precio"
                        type="number"
                        min="0"
                        step="any"
                        value={precio}
                        onChange={(e) => setPrecio(e.target.value)}
                        required
                    />
                </div>

                <div className="field-group">
                    <label htmlFor="stock">Stock</label>
                    <input
                        id="stock"
                        type="number"
                        min="0"
                        step="1"
                        value={stock}
                        onChange={(e) => setStock(e.target.value)}
                        required
                    />
                </div>
            </div>

            <fieldset className="proveedor-box">
                <legend>Información del proveedor (opcional)</legend>

                <div className="proveedor-grid">
                    <div className="field-group">
                        <label htmlFor="proveedorNombre">
                            Nombre del proveedor
                        </label>

                        <input
                            id="proveedorNombre"
                            type="text"
                            value={proveedorNombre}
                            onChange={(e) => setProveedorNombre(e.target.value)}
                        />
                    </div>

                    <div className="field-group">
                        <label htmlFor="proveedorCiudad">
                            Ciudad del proveedor
                        </label>

                        <input
                            id="proveedorCiudad"
                            type="text"
                            value={proveedorCiudad}
                            onChange={(e) => setProveedorCiudad(e.target.value)}
                        />
                    </div>
                </div>
            </fieldset>

            {error && <p className="msg-error">{error}</p>}

            {mensajeExito && (
                <p className="msg-success">{mensajeExito}</p>
            )}

            <div className="btn-row">
                <button
                    type="submit"
                    className="btn-primary"
                    disabled={guardando}
                >
                    {guardando
                        ? "Guardando..."
                        : productoEditar
                            ? "Actualizar producto"
                            : "Guardar producto"}
                </button>

                {productoEditar && (
                    <button
                        type="button"
                        className="btn-secondary"
                        onClick={onCancelar}
                        disabled={guardando}
                    >
                        Cancelar edición
                    </button>
                )}
            </div>

        </form>
    );
}