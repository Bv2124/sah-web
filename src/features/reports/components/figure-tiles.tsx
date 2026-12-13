import type { Figure } from "../figures";

/** A row of figure tiles. Each tile is a term and its values in one description list, so it reads well aloud too. */
export function FigureTiles({ figures, columns }: { figures: Figure[]; columns: 3 | 4 }) {
  return (
    <dl className={columns === 4 ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-4" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"}>
      {figures.map((figure) => (
        <div key={figure.label} className="flex flex-col rounded-xl border bg-card p-4 shadow-sm">
          <dt className="text-sm font-medium text-muted-foreground">{figure.label}</dt>
          <dd className="mt-2 text-3xl font-semibold tracking-tight">{figure.value}</dd>
          {figure.detail ? <dd className="text-sm">{figure.detail}</dd> : null}
          <dd className="mt-2 text-xs text-muted-foreground">{figure.hint}</dd>
        </div>
      ))}
    </dl>
  );
}
