import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";
import "react-datepicker/dist/react-datepicker.css";

import App from "./App.jsx";

import { Toaster } from "sonner";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />

    <Toaster
      position="top-right"
      richColors
      closeButton
      duration={3000}
      expand={false}
    />
  </StrictMode>
);