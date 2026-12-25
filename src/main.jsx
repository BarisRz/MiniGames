import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { ChampionsProvider } from "./contexts/ChampionsContext.jsx";
import App from "./pages/App.jsx";
import Home from "./pages/Home.jsx";
import Game1Infinite from "./pages/Game1Infinite.jsx";
import ErrorPage from "./pages/ErrorPage.jsx";
import About from "./pages/About.jsx";
import Game2Voice from "./pages/Game2Voice.jsx";
import "./index.scss";

const router = createBrowserRouter([
  {
    element: <App />,
    children: [
      {
        path: "/",
        element: <Home />,
      },
      {
        path: "/game1/infinite",
        element: <Game1Infinite key="all" />,
      },
      {
        // Partie rapide : 10 champions tirés au hasard parmi tous
        path: "/game1/quick",
        element: <Game1Infinite key="quick" championCount={10} />,
      },
      {
        // Blindtest vocal : 10 champions tirés au hasard
        path: "/game2/quick",
        element: <Game2Voice championCount={10} />,
      },
      {
        path: "/propos",
        element: <About />,
      },
      {
        path: "*",
        element: <ErrorPage />,
      },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <ChampionsProvider>
    <RouterProvider router={router} />
  </ChampionsProvider>,
);
