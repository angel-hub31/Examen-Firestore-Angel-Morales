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
    type QueryConstraint,
    type QueryDocumentSnapshot
} from "firebase/firestore";

import { db } from "../firebase";
import type { Producto } from "../types/producto";

interface ProductoListaProps {
    onEditar: (producto: Producto) => void;
}

interface CursorPagina {
    primero: QueryDocumentSnapshot<DocumentData>;
    ultimo: QueryDocumentSnapshot<DocumentData>;
}

type CampoProveedor = "ciudad" | "nombre";

/* [CONFIGURACIÓN EN CÓDIGO] Cambia aquí la cantidad de registros por página (ej. 5, 7, 10 o 15) */
const LIMITE_LISTA = 5;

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

    /* Estados de paginación con cursores */
    const [paginaActual, setPaginaActual] = useState(1);
    const [historialPaginas, setHistorialPaginas] = useState<CursorPagina[]>([]);
    const [haySiguiente, setHaySiguiente] = useState(false);

    /* Estados de filtros aplicados en Firestore antes de paginar */
    const [filtroCategoria, setFiltroCategoria] = useState("");
    const [precioMaximo, setPrecioMaximo] = useState("");
    const [filtroDisponible, setFiltroDisponible] = useState<"todos" | "si" | "no">("todos");
    const [campoProveedor, setCampoProveedor] = useState<CampoProveedor>("ciudad");
    const [filtroProveedor, setFiltroProveedor] = useState("");

    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState("");
    const [eliminandoId, setEliminandoId] = useState<string | null>(null);

    const limpiarFiltros = () => {
        setFiltroCategoria("");
        setPrecioMaximo("");
        setFiltroDisponible("todos");
        setCampoProveedor("ciudad");
        setFiltroProveedor("");
    };

    /* [MISMA LÓGICA EN TODOS LOS FILTROS] Construye where + orderBy antes de limit y cursores */
    const construirRestriccionesBase = (): QueryConstraint[] => {
        const constraints: QueryConstraint[] = [];
        const catLimpia = filtroCategoria.trim();
        const provLimpio = filtroProveedor.trim();
        const precioNum = Number(precioMaximo);
        const tienePrecioMax =
            precioMaximo.trim() !== "" && Number.isFinite(precioNum) && precioNum >= 0;

        if (catLimpia) {
            constraints.push(where("categoria", "==", catLimpia));
        }

        if (provLimpio) {
            const rutaCampo = campoProveedor === "ciudad" ? "proveedor.ciudad" : "proveedor.nombre";
            constraints.push(where(rutaCampo, "==", provLimpio));
        }

        if (filtroDisponible === "no") {
            constraints.push(where("stock", "==", 0));
        }

        // Si hay precio máximo, aplicamos desigualdad sobre precio y ordenamos primero por precio
        if (tienePrecioMax) {
            constraints.push(where("precio", "<=", precioNum));
            if (filtroDisponible === "si") {
                constraints.push(where("stock", ">", 0));
            }
            constraints.push(orderBy("precio", "asc"));
            constraints.push(orderBy("__name__", "asc"));
            return constraints;
        }

        // Si no hay precio máximo pero sí "Sí (con stock)", ordenamos primero por stock
        if (filtroDisponible === "si") {
            constraints.push(where("stock", ">", 0));
            constraints.push(orderBy("stock", "asc"));
            constraints.push(orderBy("__name__", "asc"));
            return constraints;
        }

        // Resto de casos: orden estable por nombre y luego ID de documento
        constraints.push(orderBy("nombre", "asc"));
        constraints.push(orderBy("__name__", "asc"));
        return constraints;
    };

    const crearConsultaPaginada = (
        direccion: "inicial" | "siguiente" | "anterior",
        cursorReferencia?: QueryDocumentSnapshot<DocumentData>
    ) => {
        const productosRef = collection(db, "productos");
        const base = construirRestriccionesBase();

        if (direccion === "siguiente" && cursorReferencia) {
            return query(
                productosRef,
                ...base,
                startAfter(cursorReferencia),
                limit(LIMITE_LISTA)
            );
        }

        if (direccion === "anterior" && cursorReferencia) {
            return query(
                productosRef,
                ...base,
                endBefore(cursorReferencia),
                limitToLast(LIMITE_LISTA)
            );
        }

        return query(
            productosRef,
            ...base,
            limit(LIMITE_LISTA)
        );
    };

    const verificarSiHaySiguiente = async (
        ultimoDoc: QueryDocumentSnapshot<DocumentData>
    ) => {
        const productosRef = collection(db, "productos");
        const base = construirRestriccionesBase();

        const consultaSiguiente = query(
            productosRef,
            ...base,
            startAfter(ultimoDoc),
            limit(1)
        );
        const snapshot = await getDocs(consultaSiguiente);
        setHaySiguiente(!snapshot.empty);
    };

    const cargarPaginaConCursor = async (
        direccion: "inicial" | "siguiente" | "anterior" = "inicial",
        cursorReferencia?: QueryDocumentSnapshot<DocumentData>,
        numeroPaginaDestino = 1
    ) => {
        setCargando(true);
        setError("");

        try {
            const consultaPaginada = crearConsultaPaginada(direccion, cursorReferencia);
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

            setHistorialPaginas((prev) => {
                const copia = [...prev];
                copia[numeroPaginaDestino - 1] = { primero, ultimo };
                return copia;
            });

            await verificarSiHaySiguiente(ultimo);
        } catch (err) {
            console.error("Error al paginar productos:", err);
            setError(
                "Error al consultar/paginar en Firestore. Revisa la consola del navegador por si se requiere un índice compuesto."
            );
        } finally {
            setCargando(false);
        }
    };

    const handleSiguiente = () => {
        const cursorActual = historialPaginas[paginaActual - 1];
        if (!cursorActual || !haySiguiente) return;

        void cargarPaginaConCursor("siguiente", cursorActual.ultimo, paginaActual + 1);
    };

    const handleAnterior = () => {
        if (paginaActual <= 1) return;

        const cursorActual = historialPaginas[paginaActual - 1];
        if (!cursorActual) return;

        void cargarPaginaConCursor("anterior", cursorActual.primero, paginaActual - 1);
    };

    /* Sincronización en tiempo real respetando LIMITE_LISTA y todos los filtros activos */
    useEffect(() => {
        setCargando(true);
        setPaginaActual(1);
        setHistorialPaginas([]);

        const productosRef = collection(db, "productos");
        const base = construirRestriccionesBase();
        const consultaEnTiempoReal = query(
            productosRef,
            ...base,
            limit(LIMITE_LISTA)
        );

        const unsubscribe = onSnapshot(
            consultaEnTiempoReal,
            (snapshot) => {
                const docs = snapshot.docs;
                setProductos(docs.map(mapearProducto));

                if (docs.length > 0) {
                    const primero = docs[0];
                    const ultimo = docs[docs.length - 1];
                    setHistorialPaginas([{ primero, ultimo }]);
                    void verificarSiHaySiguiente(ultimo);
                } else {
                    setHaySiguiente(false);
                }

                setCargando(false);
                setError("");
            },
            (err) => {
                console.error("Error al consultar productos:", err);
                setError(
                    "Error al cargar productos desde Firestore. Revisa la consola si se requiere un índice compuesto."
                );
                setCargando(false);
            }
        );

        return () => {
            unsubscribe();
        };
    }, [filtroCategoria, precioMaximo, filtroDisponible, campoProveedor, filtroProveedor]);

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

            if (paginaActual > 1) {
                const cursorActual = historialPaginas[paginaActual - 1];
                if (cursorActual) {
                    void cargarPaginaConCursor("siguiente", cursorActual.ultimo, paginaActual);
                }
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
            </div>

            <div className="form-grid" style={{ marginBottom: "12px" }}>
                <div className="field-group">
                    <label htmlFor="filtroCategoria">Categoría (exacta)</label>
                    <input
                        id="filtroCategoria"
                        type="text"
                        placeholder="Ej. Tecnología"
                        value={filtroCategoria}
                        onChange={(e) => setFiltroCategoria(e.target.value)}
                    />
                </div>

                <div className="field-group">
                    <label htmlFor="precioMaximo">Precio máx. ($)</label>
                    <input
                        id="precioMaximo"
                        type="number"
                        min="0"
                        step="any"
                        placeholder="Ej. 500"
                        value={precioMaximo}
                        onChange={(e) => setPrecioMaximo(e.target.value)}
                    />
                </div>

                <div className="field-group">
                    <label htmlFor="filtroDisponible">Disponible</label>
                    <select
                        id="filtroDisponible"
                        className="filter-select"
                        value={filtroDisponible}
                        onChange={(e) =>
                            setFiltroDisponible(e.target.value as "todos" | "si" | "no")
                        }
                    >
                        <option value="todos">Todos</option>
                        <option value="si">Sí (con stock)</option>
                        <option value="no">No (sin stock)</option>
                    </select>
                </div>

                <div className="field-group">
                    <label htmlFor="campoProveedor">Buscar proveedor por</label>
                    <select
                        id="campoProveedor"
                        className="filter-select"
                        value={campoProveedor}
                        onChange={(e) => setCampoProveedor(e.target.value as CampoProveedor)}
                    >
                        <option value="ciudad">Ciudad (proveedor.ciudad)</option>
                        <option value="nombre">Nombre (proveedor.nombre)</option>
                    </select>
                </div>

                <div className="field-group">
                    <label htmlFor="filtroProveedor">
                        {campoProveedor === "ciudad" ? "Ciudad proveedor" : "Nombre proveedor"}
                    </label>
                    <input
                        id="filtroProveedor"
                        type="text"
                        placeholder={
                            campoProveedor === "ciudad" ? "Ej. guayaquil" : "Ej. samsung"
                        }
                        value={filtroProveedor}
                        onChange={(e) => setFiltroProveedor(e.target.value)}
                    />
                </div>
            </div>

            <div className="btn-row" style={{ marginBottom: "14px" }}>
                <button
                    type="button"
                    className="btn-secondary"
                    onClick={limpiarFiltros}
                >
                    Limpiar filtros
                </button>
            </div>

            {cargando && <p className="msg-empty">Cargando productos...</p>}
            {error && <p className="msg-error">{error}</p>}

            {!cargando && productos.length === 0 ? (
                <p className="msg-empty">
                    No hay productos que coincidan con la consulta o filtros actuales.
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

                        <div
                            className="controls-bar"
                            style={{ marginTop: "16px", marginBottom: 0 }}
                        >
                            <span className="msg-empty" style={{ margin: 0 }}>
                                Página {paginaActual} · Máximo {LIMITE_LISTA} por página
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
                    </>
                )
            )}
        </section>
    );
}