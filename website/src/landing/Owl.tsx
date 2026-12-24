import type { Ref } from 'react'
import { EYES, eyePath } from './owlRig'
import { OWL_PARTS } from './owlParts'

interface OwlProps {
  ref?: Ref<SVGGElement>
  glasses?: boolean
  headphones?: boolean
}

/** The logo, drawn in parts. Colors come from --owl and --owl-ink. */
export function Owl({ ref, glasses, headphones }: OwlProps) {
  return (
    <g ref={ref} className="owl">
      <path className="owl-fill" d={OWL_PARTS.footLeft} />
      <path className="owl-fill" d={OWL_PARTS.footRight} />
      <path className="owl-fill" d={OWL_PARTS.body} />
      <path data-part="beak" className="owl-ink" d={OWL_PARTS.beak} />
      <g data-part="face">
        {(['left', 'right'] as const).map((side) => (
          <g key={side}>
            <path
              data-part={`eye-${side}`}
              className="owl-ink"
              d={eyePath(EYES[side].x, EYES[side].y, 0)}
            />
            <circle
              data-part={`glint-${side}`}
              className="owl-fill"
              cx={EYES[side].x + EYES[side].glint}
              cy={EYES[side].y - 20}
              r={12.5}
            />
          </g>
        ))}
        {glasses && (
          <g className="owl-frames">
            <circle cx={EYES.left.x} cy={EYES.left.y} r={74} />
            <circle cx={EYES.right.x} cy={EYES.right.y} r={74} />
            <path d="M206 204Q236 188 265 204" />
          </g>
        )}
      </g>
      <path data-part="wing-left" className="owl-wing" d={OWL_PARTS.wingLeft} />
      <path
        data-part="wing-right"
        className="owl-wing"
        d={OWL_PARTS.wingRight}
      />
      <path data-part="brow" className="owl-fill" d={OWL_PARTS.brow} />
      {headphones && (
        <g className="owl-headphones">
          <path d="M20 214C20 60 110 4 236 4S452 60 452 214" />
          <rect x="-8" y="176" width="58" height="116" rx="24" />
          <rect x="422" y="176" width="58" height="116" rx="24" />
        </g>
      )}
    </g>
  )
}
