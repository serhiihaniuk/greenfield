import "./features/interview-lab/field-guide.css"
import "./features/interview-lab/debug-workbench.css"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import App from "@/app/App"
import { ThemeProvider } from "@/app/providers/theme-provider"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider defaultTheme="system" storageKey="greenfield-theme">
      <App />
    </ThemeProvider>
  </StrictMode>
)
