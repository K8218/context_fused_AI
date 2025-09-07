import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import App from "./App.tsx"
import "./index.css"

// Only run in the browser, and only mount if the #root container exists.
// This prevents "Target container is not a DOM element" when index.html isn't used (e.g., Next.js preview).
if (typeof document !== "undefined") {
  const mount = () => {
    const container = document.getElementById("root")
    if (!container) return
    createRoot(container).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true })
  } else {
    mount()
  }
}
