import type { ReactNode } from 'react'
import { countryParts } from './countryParts'
import './CountryText.css'

// Country labels are presentation only. Keeping the emoji out of the text node
// preserves copied book passages, keyboard search and the text of new cards.
export function countries(value: string | number | undefined | null, context?: 'timeline'): ReactNode {
  if (!value || typeof value !== 'string') return value
  const parts = countryParts(value, context)
  if (!parts.some((p) => p.flag !== undefined)) return value
  const children = parts.map(({ text, flag }, i) =>
    flag === undefined ? (
      text
    ) : (
      <strong className="country-name" key={i}>
        {flag && <span aria-hidden="true" className="country-flag" data-flag={flag} />}
        {text}
      </strong>
    ),
  )
  // Mixed text must still be a single child of flex and grid controls.
  return children.length === 1 ? children[0] : <span className="country-run">{children}</span>
}
