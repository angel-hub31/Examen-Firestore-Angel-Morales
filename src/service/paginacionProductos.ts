import {
    collection,
    endBefore,
    getDocs,
    limit,
    limitToLast,
    orderBy,
    query,
    startAfter,
    type DocumentData,
    type QueryDocumentSnapshot
} from "firebase/firestore";
import { db } from "../firebase";
import type { Producto } from "../types/producto";

export const TAMANO_PAGINA = 5;

interface CursoresPagina {
    primero: QueryDocumentSnapshot<DocumentData>;
    ultimo: QueryDocumentSnapshot<DocumentData>;
}

// Almacena los cursores de cada página visitada para recorrer sin repetir ni omitir
const cursoresPorPagina = new Map<number, CursoresPagina>();

function mapearDocumento(docSnap: QueryDocumentSnapshot<DocumentData>): Producto {
    const data = docSnap.data();

    return {
        id: docSnap.id,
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

export function limpiarCursoresPaginacion(): void {
    cursoresPorPagina.clear();
}


export async function obtenerPaginaProductos(
    numeroPagina: number,
    direccion: "inicial" | "siguiente" | "anterior" = "inicial"
): Promise<{ productos: Producto[]; pagina: number }> {
    const productosRef = collection(db, "productos");
    let consulta;

    if (numeroPagina <= 1 || direccion === "inicial") {
        consulta = query(
            productosRef,
            orderBy("nombre", "asc"),
            orderBy("__name__", "asc"),
            limit(TAMANO_PAGINA)
        );
    } else if (direccion === "siguiente") {
        const cursorAnterior = cursoresPorPagina.get(numeroPagina - 1)?.ultimo;
        if (!cursorAnterior) {
            throw new Error(`No hay cursor guardado para la página ${numeroPagina - 1}.`);
        }

        consulta = query(
            productosRef,
            orderBy("nombre", "asc"),
            orderBy("__name__", "asc"),
            startAfter(cursorAnterior),
            limit(TAMANO_PAGINA)
        );
    } else {
        const cursorActual = cursoresPorPagina.get(numeroPagina + 1)?.primero;
        if (!cursorActual) {
            throw new Error(`No hay cursor guardado para retroceder a la página ${numeroPagina}.`);
        }

        consulta = query(
            productosRef,
            orderBy("nombre", "asc"),
            orderBy("__name__", "asc"),
            endBefore(cursorActual),
            limitToLast(TAMANO_PAGINA)
        );
    }

    const snapshot = await getDocs(consulta);
    const docs = snapshot.docs;

    if (docs.length > 0) {
        cursoresPorPagina.set(numeroPagina, {
            primero: docs[0],
            ultimo: docs[docs.length - 1],
        });
    }

    return {
        productos: docs.map(mapearDocumento),
        pagina: numeroPagina,
    };
}


export async function recorrerPaginasEnCodigo(): Promise<Producto[]> {
    limpiarCursoresPaginacion();

    const p1 = await obtenerPaginaProductos(1, "inicial");
    const p2 = await obtenerPaginaProductos(2, "siguiente");
    const regresoP1 = await obtenerPaginaProductos(1, "anterior");

    console.log("Página 1:", p1.productos.map((p) => p.nombre));
    console.log("Página 2 (startAfter):", p2.productos.map((p) => p.nombre));
    console.log("Regreso a Página 1 (endBefore):", regresoP1.productos.map((p) => p.nombre));

    return p2.productos;
}