
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import App from "./App.jsx";
import CitizenPortal from "./pages/CitizenPortal.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/citizen-portal" element={<CitizenPortal />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);

