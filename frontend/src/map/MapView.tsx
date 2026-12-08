import { defaults as standardKontroller } from 'ol/control/defaults'
import { boundingExtent } from 'ol/extent'
import { defaults as standardInteraksjoner } from 'ol/interaction/defaults'
import Map from 'ol/Map'
import { unByKey } from 'ol/Observable'
import type BaseLayer from 'ol/layer/Base'
import Overlay from 'ol/Overlay'
import 'ol/ol.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Geometri } from '@/drawing/api'
import { DrawingToolbar } from '@/drawing/DrawingToolbar'
import { planslag } from '@/plans/kinds'
import { nyttSenter, startTegning, tiltaksdelFeature } from './drawingSetup'
import { startRedigering } from './editingSetup'
import type { Feillag, Kartlag, MapContent } from './mapContent'
import {
  kanVelges,
  lagBakgrunnskart,
  lagKartvisning,
  norge,
  prøvIgjen,
  teigFeatures,
  utstrekning,
} from './mapSetup'
import { formaterKoordinat } from './coordinate'
import { lagKartlagene } from './layerStack'
import { startMåling } from './measureSetup'

/** Lagene som sier fra når kartbildene uteblir */
const feillag: Feillag[] = [...planslag, 'eiendomsgrenser', 'bakgrunnskart']

// minResolution: små eiendommer skal vises med litt omgivelser
// Ekstra plass til venstre, så søkeboksen ikke dekker det som vises
const vis = (kart: Map, område: number[]) =>
  kart.getView().fit(område, { padding: [60, 60, 60, 400], minResolution: 0.33, duration: 400 })

export function MapView(innhold: MapContent) {
  const { lagrede, forhåndsvisning, utsnitt, startutsnitt, fremhevet, boks, onKlikk, onHover } = innhold
  const { redigering, onRedigert, onFerdig, onAngre, onGjørOm, senterPå } = innhold
  const { tiltaksdeler, valgtTiltaksdel, verktøy, kartmelding, onVerktøy, onPåbegynt, onTegnet, onVelgTiltaksdel } = innhold
  const { måling, onMål, fremhevedeTeiger, synlige, onKartfeil, onKartutsnitt } = innhold
  const [målt, setMålt] = useState<Geometri | null>(null)
  const [lag] = useState(lagKartlagene)
  const [bakgrunnskart] = useState(lagBakgrunnskart)
  const feilkilder: Record<Feillag, BaseLayer> = useMemo(() => ({ ...lag, bakgrunnskart }), [lag, bakgrunnskart])
  const [velgbart, setVelgbart] = useState(false)
  // Kartet settes opp én gang, så det leser de gjeldende funksjonene herfra
  // `opptatt`: man tegner, måler eller redigerer, og klikk skal ikke velge noe
  const hendelser = useRef({ onKlikk, onHover, onVelgTiltaksdel, opptatt: false })
  useEffect(() => {
    hendelser.current = { onKlikk, onHover, onVelgTiltaksdel, opptatt: verktøy !== null || måling !== null || redigering !== null }
  }, [onKlikk, onHover, onVelgTiltaksdel, verktøy, måling, redigering])
  const kartet = useRef<Map>(null)
  const tegningSlutt = useRef(0)
  const element = useRef<HTMLDivElement>(null)
  const [peker, setPeker] = useState<number[] | null>(null)

  useEffect(() => {
    const kart = new Map({
      target: element.current!,
      layers: [bakgrunnskart, ...Object.values(lag)],
      view: lagKartvisning(),
      // Må settes selv om det er standardvalg: elementet har tabIndex for piltastene,
      // og da krever Map ellers fokus før musa virker, så første dra blir ignorert.
      // Kartet skal ikke kunne roteres.
      interactions: standardInteraksjoner({ altShiftDragRotate: false, pinchRotate: false }),
      controls: standardKontroller({
        rotate: false,
        zoomOptions: { zoomInTipLabel: 'Zoom inn', zoomOutTipLabel: 'Zoom ut' },
        attributionOptions: { tipLabel: 'Kildehenvisning' },
      }),
    })
    // Etter at kartet har fått target, så utsnittet tilpasses kartets størrelse
    kart.getView().fit(norge)
    let piksel: number[] | null = null
    let under: string | null = null
    const hold = (id: string | null) => {
      if (id !== under) hendelser.current.onHover((under = id))
    }
    kart.on('pointermove', (hendelse) => {
      piksel = hendelse.pixel
      setPeker(hendelse.coordinate)
      const teig = kart.forEachFeatureAtPixel(hendelse.pixel, (f) => f, { layerFilter: (l) => l === lag.eiendommer })
      hold((teig?.get('eiendom') as string | undefined) ?? null)
    })
    kart.getViewport()!.addEventListener('pointerleave', () => hold(null))
    kart.on('singleclick', (hendelse) => {
      // Et dobbeltklikk avslutter tegningen på første klikk. Det andre skal ikke velge noe.
      if (hendelser.current.opptatt || Date.now() - tegningSlutt.current < 600) return
      // En tiltaksdel går foran eiendommen under den
      const tegnet = kart.forEachFeatureAtPixel(hendelse.pixel, (f) => f, {
        layerFilter: (l) => l === lag.tiltaksdeler,
        hitTolerance: 6,
      })
      if (tegnet) hendelser.current.onVelgTiltaksdel(tegnet.get('tiltaksdel') as string)
      else if (kanVelges(kart.getView().getResolution()!)) hendelser.current.onKlikk(hendelse.coordinate)
    })
    // Zoom og piltaster flytter kartet under en peker som står i ro
    kart.on('moveend', () => {
      const oppløsning = kart.getView().getResolution()!
      setVelgbart(kanVelges(oppløsning))
      for (const navn of feillag) prøvIgjen(feilkilder[navn], oppløsning)
      if (piksel) setPeker((forrige) => forrige && kart.getCoordinateFromPixel(piksel!))
    })
    kartet.current = kart
    return () => kart.setTarget(undefined)
  }, [lag, bakgrunnskart, feilkilder])

  // Står foran effekten som setter synligheten, så en feil som glemmes der også blir meldt
  useEffect(() => {
    const lyttere = feillag.map((navn) =>
      feilkilder[navn].on('propertychange', () => onKartfeil(navn, feilkilder[navn].get('feilet') as boolean)),
    )
    return () => unByKey(lyttere)
  }, [feilkilder, onKartfeil])

  // Meldes også med en gang: et nytt prosjekt flytter ikke nødvendigvis kartet
  useEffect(() => {
    const kart = kartet.current!
    const meld = () => {
      const størrelse = kart.getSize()
      if (!størrelse?.[0] || !størrelse[1]) return
      const [bredde, høyde] = størrelse.map(Math.round)
      onKartutsnitt({ område: kart.getView().calculateExtent(størrelse).map(Math.round), bredde, høyde })
    }
    meld()
    const lytter = kart.on('moveend', meld)
    return () => unByKey(lytter)
  }, [onKartutsnitt])

  useEffect(() => {
    for (const navn of Object.keys(synlige) as Kartlag[]) lag[navn].setVisible(synlige[navn])
  }, [lag, synlige])

  useEffect(() => {
    const kilde = lag.eiendommer.getSource()!
    kilde.clear()
    for (const { id, teiger } of lagrede) {
      const features = teigFeatures(teiger)
      features.forEach((f) => f.set('eiendom', id))
      kilde.addFeatures(features)
    }
  }, [lag, lagrede])

  useEffect(() => {
    const kilde = lag.fremhevet.getSource()!
    kilde.clear()
    kilde.addFeatures(teigFeatures(lagrede.find((e) => e.id === fremhevet)?.teiger ?? fremhevedeTeiger))
  }, [lag, lagrede, fremhevet, fremhevedeTeiger])

  useEffect(() => {
    const kilde = lag.tiltaksdeler.getSource()!
    kilde.clear()
    kilde.addFeatures(
      tiltaksdeler.map((del) => {
        const feature = tiltaksdelFeature(del)
        feature.set('valgt', del.id === valgtTiltaksdel)
        return feature
      }),
    )
  }, [lag, tiltaksdeler, valgtTiltaksdel])

  // Etter at tiltaksdelene er lagt i kartet
  useEffect(() => {
    if (!redigering || !valgtTiltaksdel) return
    return startRedigering(kartet.current!, lag.tiltaksdeler.getSource()!, valgtTiltaksdel, redigering, {
      onRedigert,
      onFerdig,
    })
  }, [lag, tiltaksdeler, valgtTiltaksdel, redigering, onRedigert, onFerdig])

  useEffect(() => {
    if (!senterPå) return
    const visning = kartet.current!.getView()
    const senter = nyttSenter(visning.calculateExtent(kartet.current!.getSize()), senterPå)
    if (senter) visning.animate({ center: senter, duration: 400 })
  }, [senterPå])

  useEffect(() => {
    if (!verktøy) return
    return startTegning(kartet.current!, lag.tiltaksdeler.getSource()!, verktøy, {
      onPåbegynt,
      onTegnet: (geometri) => {
        tegningSlutt.current = Date.now()
        onTegnet(geometri)
      },
      onAvbrutt: () => onVerktøy?.(null),
    })
  }, [lag, verktøy, onPåbegynt, onTegnet, onVerktøy])

  useEffect(() => {
    if (!måling) return
    return startMåling(kartet.current!, lag.tiltaksdeler, måling, {
      onMålt: setMålt,
      onAvsluttet: () => onMål(null),
    })
  }, [lag, måling, onMål])

  useEffect(() => {
    // Boksen er i veien mens man tegner, måler eller redigerer
    if (!boks || verktøy || måling || redigering) return
    const overlegg = new Overlay({
      element: boks.element,
      position: boks.posisjon,
      positioning: 'bottom-center',
      offset: [0, -8],
      autoPan: { animation: { duration: 200 } },
    })
    const kart = kartet.current!
    kart.addOverlay(overlegg)
    // Boksen fylles etter at den er lagt på kartet, så den panoreres inn når den vokser.
    // Ikke når den krymper: kartet skal stå stille etter «Legg til».
    let høyde = 0
    const størrelse = new ResizeObserver(() => {
      if (boks.element.offsetHeight <= høyde) return
      høyde = boks.element.offsetHeight
      overlegg.panIntoView({ animation: { duration: 200 } })
    })
    størrelse.observe(boks.element)
    return () => {
      størrelse.disconnect()
      kart.removeOverlay(overlegg)
    }
  }, [boks, verktøy, måling, redigering])

  useEffect(() => {
    const kilde = lag.forhåndsvisning.getSource()!
    kilde.clear()
    kilde.addFeatures(teigFeatures(forhåndsvisning))
  }, [lag, forhåndsvisning])

  useEffect(() => {
    if (utsnitt?.length) vis(kartet.current!, utstrekning(utsnitt))
  }, [utsnitt])

  useEffect(() => {
    if (startutsnitt?.length) vis(kartet.current!, boundingExtent(startutsnitt))
  }, [startutsnitt])

  return (
    <div className="relative h-full">
      <div
        ref={element}
        className="h-full"
        tabIndex={0}
        role="application"
        aria-label="Kart"
        onPointerLeave={() => setPeker(null)}
      />
      {!velgbart && (
        <p className="pointer-events-none absolute bottom-11 left-1/2 -translate-x-1/2 rounded-md border bg-background/90 px-2 py-1 text-xs">
          Zoom inn for å velge eiendom, tegne og redigere
        </p>
      )}
      {onVerktøy && (
        <DrawingToolbar
          verktøy={verktøy}
          måling={måling}
          målt={målt}
          onMål={onMål}
          nærNok={velgbart}
          melding={kartmelding}
          onVelg={onVerktøy}
          onAngre={onAngre}
          onGjørOm={onGjørOm}
        />
      )}
      <p className="absolute bottom-2 left-2 rounded-md border bg-background/90 px-2 py-1 text-xs whitespace-pre tabular-nums">
        EUREF89 UTM 32{'  '}
        {peker ? formaterKoordinat(peker) : 'Hold pekeren over kartet'}
      </p>
    </div>
  )
}
