import { useEffect, useState } from "react";
import {
    collection,
    deleteDoc,
    doc,
    endBefore,
    getDocs,
    limit,
    limitToLast,
    onSnapshot,
    orderBy,
    query,
    startAfter,
    where,
    type DocumentData,
    type QueryDocumentSnapshot
} from "firebase/firestore";

import { db } from "../firebase";
import type { Producto } from "../types/producto";

interface ProductoListaProps {
    onEditar: (producto: Producto) => void;
}

/* [CAMBIO 1] Tipos para los 3 modos de vista sin romper Actividades 2, 3 y 4 */
type ModoVista = "todos" | "tecnologia" | "paginado";

/* [CAMBIO 2] Estructura para conservar los cursores de cada página visitada */
interface CursorPagina {
    primero: QueryDocumentSnapshot<DocumentData>;
    ultimo: QueryDocumentSnapshot<DocumentData>;
}

const TAMANO_PAGINA = 5;

function mapearProducto(documento: QueryDocumentSnapshot<DocumentData>): Producto {
    const data = documento.data();

    return {
        id: documento.id,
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
}

export function ProductoLista({ onEditar }: ProductoListaProps) {
    const [productos, setProductos] = useState<Producto[]>([]);
    /* [CAMBIO 3] Reemplaza el booleano por ModoVista para soportar todos, tecnología y paginado */
    const [modoVista, setModoVista] = useState<ModoVista>("todos");

    /* [CAMBIO 4] Estados de paginación mediante cursores de Firestore */
    const [paginaActual, setPaginaActual] = useState(1);
    const [historialPaginas, setHistorialPaginas] = useState<CursorPagina[]>([]);
    const [haySiguiente, setHaySiguiente] = useState(false);

    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [eliminandoId, setEliminandoId] = useState<string | null>(null);

    /* Actividad 3: consulta filtrada */
    const cargarConsultaFiltrada = async () => {
        setCargando(true);
        setError("");

        try {
            const productosRef = collection(db, "productos");

            const consultaTecnologia = query(
                productosRef,
                where("categoria", "==", "Tecnología"),
                where("stock", ">", 0),
                orderBy("stock", "asc")
            );

            const snapshot = await getDocs(consultaTecnologia);
            const lista = snapshot.docs.map(mapearProducto);

            setProductos(lista);
        } catch (err) {
            console.error("Error al ejecutar consulta filtrada:", err);
            setError(
                "Error al consultar Tecnología con stock. Revisa la consola del navegador por si Firestore solicita crear el índice compuesto."
            );
        } finally {
            setCargando(false);
        }
    };

    /* [CAMBIO 5] Comprueba si existe al menos un documento después del último cursor de la página actual */
    const verificarSiHaySiguiente = async (
        ultimoDoc: QueryDocumentSnapshot<DocumentData>
    ) => {
        const productosRef = collection(db, "productos");
        const consultaSiguiente = query(
            productosRef,
            orderBy("nombre", "asc"),
            startAfter(ultimoDoc),
            limit(1)
        );
        const snapshot = await getDocs(consultaSiguiente);
        setHaySiguiente(!snapshot.empty);
    };

    /* [CAMBIO 6] Carga una página usando limit(5) y cursores startAfter() / endBefore() */
    const cargarPagina = async (
        direccion: "inicial" | "siguiente" | "anterior" = "inicial",
        cursorReferencia?: QueryDocumentSnapshot<DocumentData>,
        numeroPaginaDestino = 1
    ) => {
        setCargando(true);
        setError("");

        try {
            const productosRef = collection(db, "productos");
            let consultaPaginada;

            if (direccion === "siguiente" && cursorReferencia) {
                // Avanza después del último documento de la página actual
                consultaPaginada = query(
                    productosRef,
                    orderBy("nombre", "asc"),
                    startAfter(cursorReferencia),
                    limit(TAMANO_PAGINA)
                );
            } else if (direccion === "anterior" && cursorReferencia) {
                // Retrocede antes del primer documento de la página actual
                consultaPaginada = query(
                    productosRef,
                    orderBy("nombre", "asc"),
                    endBefore(cursorReferencia),
                    limitToLast(TAMANO_PAGINA)
                );
            } else {
                // Primera página con orden estable y límite de 5
                consultaPaginada = query(
                    productosRef,
                    orderBy("nombre", "asc"),
                    limit(TAMANO_PAGINA)
                );
            }

            const snapshot = await getDocs(consultaPaginada);
            const docs = snapshot.docs;

            if (docs.length === 0) {
                setProductos([]);
                setHaySiguiente(false);
                return;
            }

            const primero = docs[0];
            const ultimo = docs[docs.length - 1];

            setProductos(docs.map(mapearProducto));
            setPaginaActual(numeroPaginaDestino);

            // Guarda o actualiza el cursor de la página en el historial conservado
            setHistorialPaginas((prev) => {
                const copia = [...prev];
                copia[numeroPaginaDestino - 1] = { primero, ultimo };
                return copia;
            });

            await verificarSiHaySiguiente(ultimo);
        } catch (err) {
            console.error("Error al paginar productos:", err);
            setError("Error al cargar la página de productos desde Firestore.");
        } finally {
            setCargando(false);
        }
    };

    /* [CAMBIO 7] Manejadores de los botones Siguiente y Anterior */
    const handleSiguiente = () => {
        const cursorActual = historialPaginas[paginaActual - 1];
        if (!cursorActual || !haySiguiente) return;

        void cargarPagina(
            "siguiente",
            cursorActual.ultimo,
            paginaActual + 1
        );
    };

    const handleAnterior = () => {
        if (paginaActual <= 1) return;

        const cursorActual = historialPaginas[paginaActual - 1];
        if (!cursorActual) return;

        void cargarPagina(
            "anterior",
            cursorActual.primero,
            paginaActual - 1
        );
    };

    /* [CAMBIO 8] Coordina el modo activo: tiempo real (onSnapshot), filtro o paginación */
    useEffect(() => {
        if (modoVista === "tecnologia") {
            void cargarConsultaFiltrada();
            return;
        }

        if (modoVista === "paginado") {
            setHistorialPaginas([]);
            setPaginaActual(1);
            void cargarPagina("inicial", undefined, 1);
            return;
        }

        // Modo "todos": suscripción en tiempo real (Actividad 4)
        setCargando(true);
        const productosRef = collection(db, "productos");

        const unsubscribe = onSnapshot(
            productosRef,
            (snapshot) => {
                const lista = snapshot.docs.map(mapearProducto);
                setProductos(lista);
                setCargando(false);
                setError("");
            },
            (err) => {
                console.error("Error al consultar productos:", err);
                setError("Error al cargar los productos desde Firestore.");
                setCargando(false);
            }
        );

        return () => {
            unsubscribe();
        };
    }, [modoVista]);

    const handleEliminar = async (id: string) => {
        const confirmar = window.confirm(
            "¿Estás seguro de que deseas eliminar este producto?"
        );

        if (!confirmar) return;

        setError("");

        try {
            setEliminandoId(id);

            const productoDocRef = doc(db, "productos", id);
            await deleteDoc(productoDocRef);

            if (modoVista === "tecnologia") {
                setProductos((prev) => prev.filter((item) => item.id !== id));
            } else if (modoVista === "paginado") {
                void cargarPagina("inicial", undefined, 1);
            }
        } catch (err) {
            console.error("Error al eliminar producto:", err);
            setError("Error al eliminar el producto en Firestore.");
        } finally {
            setEliminandoId(null);
        }
    };

    return (
        <section className="panel">
            <p className="panel-label">Controles de consulta</p>

            <div className="controls-bar">
                <h2 className="panel-heading" style={{ margin: 0 }}>
                    Lista de productos
                </h2>

                {/* [CAMBIO 9] Botones para alternar entre tiempo real, filtro y paginación */}
                <div className="btn-row">
                    <button
                        type="button"
                        className={modoVista === "todos" ? "btn-primary" : "btn-secondary"}
                        onClick={() => setModoVista("todos")}
                        disabled={modoVista === "todos"}
                    >
                        Ver todos
                    </button>

                    <button
                        type="button"
                        className={modoVista === "tecnologia" ? "btn-primary" : "btn-secondary"}
                        onClick={() => setModoVista("tecnologia")}
                        disabled={modoVista === "tecnologia"}
                    >
                        Tecnología con stock disponible
                    </button>

                    <button
                        type="button"
                        className={modoVista === "paginado" ? "btn-primary" : "btn-secondary"}
                        onClick={() => setModoVista("paginado")}
                        disabled={modoVista === "paginado"}
                    >
                        Paginación (5 por página)
                    </button>
                </div>
            </div>

            {cargando && <p className="msg-empty">Cargando productos...</p>}

            {error && <p className="msg-error">{error}</p>}

            {!cargando && productos.length === 0 ? (
                <p className="msg-empty">
                    {modoVista === "tecnologia"
                        ? "No hay productos de categoría Tecnología con stock mayor a 0."
                        : "No hay productos registrados todavía."}
                </p>
            ) : (
                !cargando && (
                    <>
                        <div className="table-wrapper">
                            <table className="stock-table">
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Nombre</th>
                                        <th>Categoría</th>
                                        <th>Precio</th>
                                        <th>Stock</th>
                                        <th>Disponible</th>
                                        <th>Proveedor</th>
                                        <th>Acciones</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {productos.map((producto) => {
                                        const disponible = producto.stock > 0;

                                        return (
                                            <tr key={producto.id}>
                                                <td className="cell-id">
                                                    {producto.id.slice(0, 8)}
                                                </td>
                                                <td className="cell-strong">
                                                    {producto.nombre}
                                                </td>
                                                <td>{producto.categoria}</td>
                                                <td>${producto.precio}</td>
                                                <td>{producto.stock}</td>
                                                <td>
                                                    <span
                                                        className={
                                                            disponible
                                                                ? "badge badge-ok"
                                                                : "badge badge-empty"
                                                        }
                                                    >
                                                        {disponible ? "Sí" : "No"}
                                                    </span>
                                                </td>
                                                <td>
                                                    {producto.proveedor
                                                        ? `${producto.proveedor.nombre} · ${producto.proveedor.ciudad}`
                                                        : "Sin proveedor"}
                                                </td>
                                                <td>
                                                    <div className="actions-cell">
                                                        <button
                                                            type="button"
                                                            className="btn-edit"
                                                            onClick={() => onEditar(producto)}
                                                        >
                                                            Editar
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="btn-delete"
                                                            disabled={eliminandoId === producto.id}
                                                            onClick={() => handleEliminar(producto.id)}
                                                        >
                                                            {eliminandoId === producto.id
                                                                ? "Eliminando..."
                                                                : "Eliminar"}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* [CAMBIO 10] Barra de navegación con botones Anterior y Siguiente */}
                        {modoVista === "paginado" && (
                            <div
                                className="controls-bar"
                                style={{ marginTop: "16px", marginBottom: 0 }}
                            >
                                <span className="msg-empty" style={{ margin: 0 }}>
                                    Página {paginaActual} · Máximo {TAMANO_PAGINA} productos por página
                                </span>

                                <div className="btn-row">
                                    <button
                                        type="button"
                                        className="btn-secondary"
                                        onClick={handleAnterior}
                                        disabled={paginaActual <= 1}
                                    >
                                        Anterior
                                    </button>

                                    <button
                                        type="button"
                                        className="btn-primary"
                                        onClick={handleSiguiente}
                                        disabled={!haySiguiente}
                                    >
                                        Siguiente
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )
            )}
        </section>
    );
}