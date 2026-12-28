/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  type PropsWithChildren,
  type ReactNode,
} from "react"

import type { PrimitiveFrameState } from "@/entities/visualization/types"
import { cn } from "@/shared/lib/utils"

export type PrimitiveRole = "primary" | "secondary" | "reference"

export const PrimitiveRoleContext = createContext<PrimitiveRole | undefined>(
  undefined
)
export const SelectedPrimitiveIdContext = createContext<string | undefined>(
  undefined
)

type PrimitiveShellProps = PropsWithChildren<{
  primitive: PrimitiveFrameState
  footer?: ReactNode
  className?: string
}>

export function PrimitiveShell({
  primitive,
  footer,
  className,
  children,
}: PrimitiveShellProps) {
  const role = useContext(PrimitiveRoleContext)
  const selectedPrimitiveId = useContext(SelectedPrimitiveIdContext)
  const isSelected = selectedPrimitiveId === primitive.id
  const showHeader =
    role !== "reference" && (primitive.title || primitive.subtitle)

  return (
    <section
      data-testid={`primitive-${primitive.id}`}
      data-primitive-kind={primitive.kind}
      data-primitive-role={role ?? "standalone"}
      data-selected-primitive={isSelected ? "true" : "false"}
      className={cn(
        role === "primary" &&
          "studio-primitive studio-primitive-primary min-w-0",
        role === "secondary" &&
          "studio-primitive studio-primitive-secondary min-w-0",
        role === "reference" && "flex min-h-0 flex-1 flex-col p-2",
        !role &&
          "rounded-2xl border border-border/80 bg-card/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]",
        isSelected &&
          "rounded-2xl ring-2 ring-cyan-400/60 ring-offset-2 ring-offset-background",
        className
      )}
    >
      {showHeader ? (
        <header
          className={cn(
            "flex flex-col gap-1",
            role ? "studio-primitive-title" : "mb-4"
          )}
        >
          {primitive.title ? (
            <h2 className="text-sm font-medium tracking-tight text-foreground">
              {primitive.title}
            </h2>
          ) : null}
          {primitive.subtitle ? (
            <p className="text-xs text-muted-foreground">
              {primitive.subtitle}
            </p>
          ) : null}
        </header>
      ) : null}

      <div
        data-primitive-body
        className={cn(
          role === "reference" && "flex min-h-0 flex-1 flex-col",
          role === "primary" && "flex min-h-0 min-w-0 flex-1 flex-col"
        )}
      >
        {children}
      </div>

      {footer ? (
        <footer className="mt-3 flex flex-wrap gap-2 border-t border-border/60 pt-3">
          {footer}
        </footer>
      ) : null}
    </section>
  )
}
