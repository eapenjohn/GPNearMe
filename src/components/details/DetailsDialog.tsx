import { useEffect, useRef } from 'react'
import type { DetailTarget, Place, PriceInfo, Rating, Specialty } from '../../types'
import DetailsPanel from './DetailsPanel'

export interface DetailsDialogProps {
  open: DetailTarget | null
  onClose: () => void
  spec: Specialty
  demo: boolean
  rating: Rating | null
  price: PriceInfo | null
  all?: Place[]
  radiusMi: number
  onOpen: (d: DetailTarget) => void
}

/** A modal dialog with details for a practice, or a doctor at a practice. */
export default function DetailsDialog({ open, onClose, all = [], ...rest }: DetailsDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
    d.scrollTop = 0
  }, [open])

  const place = open?.place, doctor = open?.doctor
  return (
    <dialog ref={ref} className="details" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="details-title">
      {place && (
        <DetailsPanel key={place.id + (doctor || '')} place={place} doctor={doctor} onClose={onClose} all={all} {...rest} />
      )}
    </dialog>
  )
}
