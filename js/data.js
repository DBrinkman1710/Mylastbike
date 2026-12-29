// ─────────────────────────────────────────────────────────────
// MY LAST BIKE — alle veranderlijke cijfers staan in dit bestand.
// Pas een waarde aan, deploy opnieuw, klaar.
// Geen enkele andere file hoeft aangeraakt te worden.
// ─────────────────────────────────────────────────────────────
window.SITE_DATA = {

  // Prijs en levering
  prijs: "vanaf €5.499",
  basis_prijs: 5499,          // zelfde bedrag als getal, voor het totaal in de configurator
  levertijd: "wordt nog bepaald",

  // CO2 en duurzaamheid
  co2_status: "nog geen gemeten cijfers",
  co2_toelichting: "Zodra onze eerste meting er is, staat het getal hier. Niet eerder.",

  // Frame
  bandenruimte_road: "ontworpen voor banden tot 45 mm",
  bandenruimte_gravel: "ontworpen voor banden tot 45 mm",
  framegewicht: "volgt na weging",
  legering: "3Al/2.5V titanium",

  // Geometrie: waarden volgen na de eerste meetronde met bikefitters
  geometrie: [
    { maat: "S",  stack: "volgt", reach: "volgt", zithoek: "volgt", balhoofd: "volgt" },
    { maat: "M",  stack: "volgt", reach: "volgt", zithoek: "volgt", balhoofd: "volgt" },
    { maat: "L",  stack: "volgt", reach: "volgt", zithoek: "volgt", balhoofd: "volgt" },
    { maat: "XL", stack: "volgt", reach: "volgt", zithoek: "volgt", balhoofd: "volgt" }
  ],

  // Contact
  mailadres: "info@mylastbike.com",

  // Yippie lead capture. De formulieren sturen leads rechtstreeks naar Yippie.
  // De slug staat in Yippie bij Instellingen → Workspace → Enquiry form snippet.
  // yippie_stage_* moeten exact overeenkomen met de Kanban stagenamen in Yippie.
  yippie_api: "https://app.getyippie.com/api/v1/public/lead/",
  yippie_slug: "my-last-bike",
  yippie_stage_aanvraag: "Aanvragen",
  yippie_stage_interesse: "Interesse",

  // Configurator — alleen de keuzes met echte impact staan als selectie.
  // De definitieve specificatie leggen we altijd samen vast tijdens het intakegesprek.
  // Prijzen zijn indicatief.
  configurator: {
    groepenset: "Shimano 105, mechanisch, 2x12",
    extra_set_prijs: null,      // prijs van een tweede, derde of vierde set. null = op aanvraag
    categorieen: [
      {
        id: "wielset",
        naam: "Wielset",
        meervoud: true,          // meer dan een set tegelijk mag, minstens een blijft altijd staan
        uitleg: "Kies één set of meer. Wil je alleen carbon, zet aluminium dan uit. Een extra set krijg je er los bij.",
        opties: [
          { id: "alu_road", wiel: "alu", mode: "road", naam: "Aluminium, road", omschrijving: "DT Swiss GR 1600 Spline 25 met wegbanden.", prijs_delta: 0, standaard: true },
          { id: "alu_gravel", wiel: "alu", mode: "gravel", naam: "Aluminium, gravel", omschrijving: "Dezelfde DT Swiss set met gravelbanden.", prijs_delta: 0 },
          { id: "carbon_road", wiel: "carbon", mode: "road", naam: "Carbon, road", omschrijving: "Scope R4.A, 45 mm hoog, met wegbanden.", prijs_delta: 1000 },
          { id: "carbon_gravel", wiel: "carbon", mode: "gravel", naam: "Carbon, gravel", omschrijving: "Dezelfde Scope set met gravelbanden.", prijs_delta: 1000 }
        ]
      }
    ],

    // Vaste onderdelen: geen keuze, alleen een korte toelichting.
    toelichting: [
      {
        naam: "Groepenset",
        tekst: "Standaard Shimano 105, mechanisch, met hydraulische schijfremmen. De 105 bestaat sinds 1982 en staat bekend als betrouwbaar. Geen accu, en slijtdelen vervang je los, dus met goed onderhoud rijd je er lang mee. Liever een andere groepenset? Vraag het aan, dan kijken we samen wat past."
      },
      {
        naam: "Eigen serienummer",
        tekst: "Elke fiets krijgt een eigen nummer, achterop in het frame gegraveerd. Voorop staat ons logo."
      },
      {
        naam: "Stuur",
        tekst: "Eén cockpit, carbon en geïntegreerd met het frame. Breedte en reach bepalen we op basis van jouw bikefit."
      },
      {
        naam: "Zadel",
        tekst: "Standaard een neutrale Selle Italia, of we monteren je eigen zadel. Tijdens de intake stemmen we het definitieve zadel op je af."
      },
      {
        naam: "Banden",
        tekst: "Schwalbe of Continental. De maat en het profiel kiezen we samen tijdens de intake. Een extra paar banden voor dezelfde wielen kan ook."
      }
    ]
  }
};
