import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import type { Producto } from "../types/producto";

interface ProductoListaProps {
    onEditar?: (producto: Producto) => void;
    onEliminar?: (id: string) => void;
}

export function ProductoLista({ onEditar, onEliminar }: ProductoListaProps) {
    const [productos, setProductos] = useState<Producto[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const productosRef = collection(db, "productos");

        const unsubscribe = onSnapshot(
            productosRef,
            (snapshot) => {
                const lista: Producto[] = snapshot.docs.map((doc) => {
                    const data = doc.data();
                    return {
                        id: doc.id,
                        nombre: String(data.nombre ?? ""),
                        categoria: String(data.categoria ?? ""),
                        precio: Number(data.precio ?? 0),
                        stock: Number(data.stock ?? 0),
                        proveedor: data.proveedor
                            ? {
                                nombre: String(data.proveedor.nombre ?? ""),
                                ciudad: String(data.proveedor.ciudad ?? ""),
                            }
                            : undefined,
                    };
                });

                setProductos(lista);
                setCargando(false);
                setError("");
            },
            () => {
                setError("Error al cargar los productos desde Firestore.");
                setCargando(false);
            }
        );

        return () => unsubscribe();
    }, []);

    if (cargando) {
        return <p>Cargando productos...</p>;
    }

    if (error) {
        return <p>{error}</p>;
    }

    return (
        <section>
            <h2>Lista de productos</h2>

            {productos.length === 0 ? (
                <p>No hay productos registrados todavía.</p>
            ) : (
                <ul>
                    {productos.map((producto) => (
                        <li key={producto.id}>
                            <p>
                                <strong>{producto.nombre}</strong> — Categoría: {producto.categoria}
                            </p>
                            <p>
                                Precio: ${producto.precio} | Stock: {producto.stock}
                            </p>
                            {producto.proveedor && (
                                <p>
                                    Proveedor: {producto.proveedor.nombre} ({producto.proveedor.ciudad})
                                </p>
                            )}
                            {onEditar && (
                                <button type="button" onClick={() => onEditar(producto)}>
                                    Editar
                                </button>
                            )}
                            {onEliminar && (
                                <button type="button" onClick={() => onEliminar(producto.id)}>
                                    Eliminar
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}