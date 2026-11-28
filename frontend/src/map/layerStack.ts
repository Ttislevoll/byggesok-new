import { lagTiltaksdellag } from './drawingSetup'
import { lagEiendomsgrenser, lagPlanlag, lagTeiglag } from './mapSetup'

/** Kartlagene over bakgrunnskartet. Rekkefølgen på feltene er rekkefølgen i kartet, nedenfra og opp. */
export function lagKartlagene() {
  return {
    kommuneplan: lagPlanlag('kommuneplan'),
    reguleringsplan: lagPlanlag('reguleringsplan'),
    eiendomsgrenser: lagEiendomsgrenser(),
    lagrede: lagTeiglag('lagrede'),
    forhåndsvisning: lagTeiglag('forhåndsvisning'),
    fremhevet: lagTeiglag('fremhevet'),
    tiltaksdeler: lagTiltaksdellag(),
  }
}
