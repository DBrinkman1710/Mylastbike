// Koppeling tussen de Google Sheet "Bikefitters" en de kaart op mylastbike.com.
// Plak dit in de sheet via Extensies > Apps Script. Uitleg staat in README.md.
const SITE = "https://mylastbike.com";

// Het menu bovenin de sheet
function onOpen() {
  SpreadsheetApp.getUi().createMenu("Website")
    .addItem("Synchroniseer nu", "synchroniseer")
    .addToUi();
}

// De website leest hier. Alleen het tabblad "Website" gaat mee, dus nooit notities of rijen zonder toestemming.
function doGet() {
  const rijen = SpreadsheetApp.getActive().getSheetByName("Website").getDataRange().getDisplayValues();
  const csv = rijen.map(r => r.map(v => '"' + v.replace(/"/g, '""') + '"').join(",")).join("\n");
  return ContentService.createTextOutput(csv).setMimeType(ContentService.MimeType.CSV);
}

// De knop: laat de website meteen opnieuw lezen en vertel wat er nu op de kaart staat
function synchroniseer() {
  const ui = SpreadsheetApp.getUi();
  SpreadsheetApp.flush();
  let uit;
  try {
    uit = JSON.parse(UrlFetchApp.fetch(SITE + "/api/bikefitters?ververs=1", { muteHttpExceptions: true }).getContentText());
  } catch (e) {
    uit = { status: "storing" };
  }
  if (uit.status === "storing") {
    ui.alert("Synchroniseren is niet gelukt", "De website kon de sheet niet lezen. Probeer het over een minuut opnieuw.", ui.ButtonSet.OK);
    return;
  }

  const opSite = uit.bikefitters.map(b => "• " + b.bedrijfsnaam + (b.plaats ? ", " + b.plaats : ""));
  const mist = [];
  const rijen = SpreadsheetApp.getActive().getSheetByName("Bikefitters").getDataRange().getDisplayValues();
  rijen.slice(1).forEach((r, i) => {
    if (r[7].trim().toLowerCase() !== "ja") return;
    const reden = !r[0].trim() ? "bedrijfsnaam ontbreekt"
      : !r[8].trim() ? "datum van toestemming ontbreekt"
      : !/^[1-9]\d{3} ?([a-z]{2})?$/i.test(r[3].trim()) ? "postcode ontbreekt of klopt niet" : "";
    if (reden) mist.push("• Rij " + (i + 2) + ": " + reden);
  });
  const n = opSite.length;
  ui.alert(
    n === 1 ? "1 bikefitter staat op de website" : n + " bikefitters staan op de website",
    (opSite.join("\n") || "De site toont nu dat het netwerk nog in opbouw is.") +
      (mist.length ? "\n\nNog niet zichtbaar:\n" + mist.join("\n") : "") +
      "\n\nBezoekers zien de wijziging binnen een minuut.",
    ui.ButtonSet.OK
  );
}
