/** Slagene av arealplaner, øverste lag i kartet først */
export const planslag = ['reguleringsplan', 'kommuneplan'] as const

export type Planslag = (typeof planslag)[number]

export const plantitler: Record<Planslag, string> = {
  reguleringsplan: 'Reguleringsplan',
  kommuneplan: 'Kommuneplan',
}

export const erPlanslag = (verdi: string): verdi is Planslag => (planslag as readonly string[]).includes(verdi)

/** Kildehenvisningen til plandataene fra DiBK */
export const plankilde = 'Kilde: Direktoratet for byggkvalitet og kommunene'
