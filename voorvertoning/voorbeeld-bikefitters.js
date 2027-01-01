// Verzonnen bikefitters, alleen voor de voorvertoning. voorvertoning/start.py voegt dit bestand toe.
// Zet het nooit in index.html: op de echte site komen de bikefitters uit de Google Sheet.
// De kaart zonder bikefitters bekijken: zet ?kaart=leeg achter het adres.
window.MLB_VOORBEELD_BIKEFITTERS = /[?&]kaart=leeg\b/.test(location.search) ? [] : [
  ["Utrecht", "030-0000000", "3511 AB"],
  ["Amsterdam", "020-0000000", "1012 AB"],
  ["Rotterdam", "010-0000000", "3011 AB"],
  ["Groningen", "050-0000000", "9711 AB"],
  ["Zwolle", "038-0000000", "8011 AB"],
  ["Arnhem", "026-0000000", "6811 AB"],
  ["Middelburg", "0118-000000", "4331 AB"],
  ["Maastricht", "043-0000000", "6211 AB"]
].map(function (r) {
  return {
    bedrijfsnaam: "Voorbeeld Bikefit " + r[0],
    naam: "Naam Achternaam",
    straat: "Voorbeeldstraat 1",
    postcode: r[2],
    plaats: r[0],
    telefoon: r[1],
    email: r[0].toLowerCase() + "@voorbeeld.nl"
  };
});
