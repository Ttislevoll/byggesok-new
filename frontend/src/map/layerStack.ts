import { lagTiltaksdellag } from './drawingSetup'
import { lagEiendomsgrenser, lagPlanlag, lagTeiglag } from './mapSetup'

/** Kartlagene over bakgrunnskartet. Rekkefølgen på feltene er rekkefølgen i kartet, nedenfra og opp. */
export function lagKartlagene() {
  return {
    kommuneplan: lagPlanlag('kommuneplan'),
    reguleringsplan: lagPlanlag('reguleringsplan'),
    eiendomsgrenser: lagEiendomsgrenser(),
    eiendommer: lagTeiglag('eiendommer'),
    forhåndsvisning: lagTeiglag('forhåndsvisning'),
    fremhevet: lagTeiglag('fremhevet'),
    tiltaksdeler: lagTiltaksdellag(),
  }
}
