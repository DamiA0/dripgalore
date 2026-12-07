import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ProductsProvider } from "./context/ProductsContext";
import { BasketProvider } from "./context/BasketContext";
import { registerServiceWorker } from "./pwa";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ProductsProvider>
        <BasketProvider>
          <App />
        </BasketProvider>
      </ProductsProvider>
    </BrowserRouter>
  </StrictMode>
);

registerServiceWorker();