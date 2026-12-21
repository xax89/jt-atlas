export type MapLink = { from: string; to: string; type: string; id: string }

// Filter before drawing. Keep each original event and direction, even when
// several events connect the same two places.
export function mapLinks(links: MapLink[], center: string, showAll = false): MapLink[] {
  if (!center || showAll) return links
  return links.filter(({ from, to }) => from === center || to === center)
}
