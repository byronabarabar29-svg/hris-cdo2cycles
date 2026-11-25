import './SkeletonList.css'

/** Loading placeholder for lists (DESIGN.md §4 Feedback: "skeleton blocks
    matching the final layout"). Static grey blocks, no shimmer loop; they fade
    in after a short delay so fast responses never flash a skeleton.
    `framed` adds the card border for use outside an existing list container. */
export const SkeletonList = ({ rows = 5, label = 'Loading…', avatar = true, framed = false }) => (
  <div role="status" className={`skeleton-list${framed ? ' skeleton-list--framed' : ''}`}>
    <span className="sr-only">{label}</span>
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="skeleton-row" aria-hidden="true">
        {avatar && <span className="skeleton skeleton--circle" />}
        <span className="skeleton-row__lines">
          <span className="skeleton skeleton--line" />
          <span className="skeleton skeleton--line skeleton--short" />
        </span>
      </div>
    ))}
  </div>
)
