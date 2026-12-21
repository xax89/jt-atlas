import { GlossaryText } from './GlossaryText'
import { ExternalLink } from 'lucide-react'
import { countries } from './CountryText'
import { followUpFor } from './editorial'

export function Afterword({ id }: { id: string }) {
  const note = followUpFor(id)
  if (!note) return null
  return (
    <aside className="afterword" aria-label="後來怎麼了">
      <div className="row between">
        <b>後來怎麼了</b>
        <time dateTime={note.date}>{note.date.replaceAll('-', '.')}</time>
      </div>
      <h3><GlossaryText text={note.title} /></h3>
      <p><GlossaryText text={note.detail} /></p>
      <a href={note.url} target="_blank" rel="noopener noreferrer">
        {countries(note.source)} <ExternalLink size={13} />
      </a>
      <small>編者補充　·　更新於 {note.checked.replaceAll('-', '.')}</small>
    </aside>
  )
}
