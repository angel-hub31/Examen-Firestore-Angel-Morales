import { ProductoForm } from "./components/ProductoForm";
import { ProductoLista } from "./components/ProductoLista";

export function App() {
  return (
    <main>
      <h1>MiniStock</h1>
      <ProductoForm />
      <ProductoLista />

    </main>
  );
}

export default App;