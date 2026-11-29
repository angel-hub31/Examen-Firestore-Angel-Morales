export interface Proveedor {
    nombre: string;
    ciudad: string;
}

export interface ProductoNuevo {
    nombre: string;
    categoria: string;
    precio: number;
    stock: number;
    proveedor?: Proveedor;
}

export interface Producto extends ProductoNuevo {
    id: string;
}