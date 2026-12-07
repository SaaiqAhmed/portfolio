/**
 * PLACEHOLDER art: a labelled block that fills the space of an image not yet supplied.
 * It is drawn by the browser from the palette, so no stand-in picture ever ships.
 */
export function Placeholder({ label }: { label: string }) {
  return (
    <div
      role="img"
      aria-label={`Placeholder for ${label}`}
      className="placeholder grain relative grid size-full place-items-center"
    >
      <p className="relative z-1 rounded-chip bg-void/80 px-3 py-2 text-center text-micro">
        Placeholder
        <br />
        {label}
      </p>
    </div>
  )
}
