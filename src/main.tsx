import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import { StudioApp } from "./studio/App";
import "./fonts.css";
import "./styles.css";

// file:// single-file build: HashRouter keeps routes working without a server.
const Router = window.location.protocol === "file:" ? HashRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Router>
      <StudioApp />
    </Router>
  </React.StrictMode>,
);
