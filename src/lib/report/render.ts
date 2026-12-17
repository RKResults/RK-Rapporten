import type { RapportData, Blok, Impact } from "./types";

const NAVY = "#0E1A2F";
const GOLD = "#F2B705";
const GOLD_LIGHT = "#FFF4CC";
const GREY = "#F3F5F8";
const TEXT = "#1F2937";
const MUTED = "#5B6676";
const LINE = "#E2E6EC";

const IMPACT_KLEUR: Record<Impact, string> = {
  hoog: "#C0392B",
  middel: "#B7791F",
  laag: "#4B7A3F",
};

/** Vervangt [niche], [bedrijfsnaam] en de andere plaatshouders door echte waarden. */
export function vulPlaatshouders<T>(waarde: T, d: RapportData): T {
  const kaart: Record<string, string> = {
    niche: d.niche || "[niche]",
    bedrijfsnaam: d.bedrijfsnaam || "[bedrijfsnaam]",
    zoekopdracht: d.zoekterm || "[zoekopdracht]",
    zoekterm: d.zoekterm || "[zoekterm]",
    plaats: d.plaats || "[plaats]",
    positie: d.positie || "[positie]",
    volume: d.volume || "",
    datum: d.datum || "[datum]",
  };
  const vervang = (t: string) =>
    t.replace(/\[([a-zA-Z]+)\]/g, (heel, naam) => {
      const sleutel = String(naam).toLowerCase();
      return sleutel in kaart ? kaart[sleutel] : heel;
    });

  const loop = (v: unknown): unknown => {
    if (typeof v === "string") return vervang(v);
    if (Array.isArray(v)) return v.map(loop);
    if (v && typeof v === "object") {
      const uit: Record<string, unknown> = {};
      for (const [k, w] of Object.entries(v)) uit[k] = loop(w);
      return uit;
    }
    return v;
  };
  return loop(waarde) as T;
}

/** HTML-escape, daarna **vet** omzetten naar <strong>. */
export function inline(raw: string): string {
  const esc = (raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return esc.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

/** Losse alinea's op lege regel splitsen. */
function alineas(raw: string): string {
  return (raw ?? "")
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => `<p>${inline(s.replace(/\n/g, " "))}</p>`)
    .join("");
}

function blokHtml(b: Blok): string {
  if (b.type === "p") return alineas(b.tekst);
  const items = (b.items ?? [])
    .filter((i) => (i.tekst ?? "").trim() || (i.lead ?? "").trim())
    .map(
      (i) =>
        `<li>${i.lead ? `<strong>${inline(i.lead)}</strong> ` : ""}${inline(
          i.tekst
        )}</li>`
    )
    .join("");
  return items ? `<ul>${items}</ul>` : "";
}

export interface RenderOpties {
  /** absolute of relatieve url naar het logo */
  logoUrl?: string;
  /** afbeeldingen van het resultaat bij Atlas Coaching */
  bewijsVoor?: string;
  bewijsNa?: string;
  bewijsBalk?: string;
  /** true als het voor de schermpreview is in plaats van de pdf */
  preview?: boolean;
}

export function renderRapport(ruw: RapportData, opt: RenderOpties = {}): string {
  const d = vulPlaatshouders(ruw, ruw);
  const logo = opt.logoUrl ?? "/logo-wit.png";

  const statBlokken = [
    {
      groot: d.positie || "–",
      klein: `plek in Google Maps<br>bij "${d.zoekterm}"`,
    },
    { groot: "Top 5", klein: "krijgt de meeste<br>aanvragen" },
  ];

  const kaarten = (d.klantkaarten ?? [])
    .filter((k) => k.titel?.trim())
    .map(
      (k) => `<div class="kaart">
        <div class="kaart-titel">${inline(k.titel)}</div>
        <div class="kaart-tekst">${inline(k.tekst)}</div>
      </div>`
    )
    .join("");

  const rijen = [...(d.concurrenten ?? []), d.eigenRij]
    .filter(Boolean)
    .map((r, i, arr) => {
      const eigen = i === arr.length - 1;
      const naamRuw = r.naam ?? "";
      const naam =
        eigen && (d.positie || "").trim() && !/^\s*\d/.test(naamRuw)
          ? ((d.positie || "").trim().replace(/\.$/, "") + ". " + naamRuw)
          : naamRuw;
      return `<tr class="${eigen ? "eigen" : i % 2 === 1 ? "zebra" : ""}">
        <td class="naam">${inline(naam)}</td>
        <td>${inline(r.reviews)}</td>
        <td>${inline(r.score)}</td>
        <td>${inline(r.extra)}</td>
      </tr>`;
    })
    .join("");

  const punten = (d.verbeterpunten ?? [])
    .filter((p) => p.titel?.trim())
    .map((p, i) => {
      const kleur = IMPACT_KLEUR[p.impact] ?? IMPACT_KLEUR.middel;
      const toel = p.impactToelichting?.trim()
        ? `, ${inline(p.impactToelichting)}`
        : "";
      return `<section class="punt">
        <div class="punt-nr">${i + 1}</div>
        <div class="punt-body">
          <h3>${inline(p.titel)}</h3>
          <div class="impact" style="color:${kleur}">
            <span class="dot">&#9679;</span> IMPACT: ${p.impact.toUpperCase()}${toel}
          </div>
          ${(p.blokken ?? []).map(blokHtml).join("")}
          ${
            p.todo?.trim()
              ? `<div class="todo"><strong>Wat u zelf kunt doen:</strong> ${inline(
                  p.todo
                )}</div>`
              : ""
          }
        </div>
      </section>`;
    })
    .join("");

  const extra = d.extraBlok?.titel?.trim()
    ? `<div class="infoblok">
         <div class="infoblok-titel">${inline(d.extraBlok.titel)}</div>
         ${alineas(d.extraBlok.tekst)}
       </div>`
    : "";

  const subtitel = [d.bedrijfsnaam, d.plaats].filter(Boolean).join(", ");
  const metaRegel = [
    d.aanhef ? `Vrijblijvend opgesteld voor ${d.aanhef}` : "Vrijblijvend opgesteld",
    d.datum,
  ]
    .filter(Boolean)
    .join("&nbsp;&nbsp;|&nbsp;&nbsp;");

  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<title>Vindbaarheidsrapport ${inline(d.bedrijfsnaam)}</title>
<style>
  @page { size: A4; margin: 12mm 17mm 13mm 17mm; }

  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: Carlito, Calibri, "Segoe UI", Arial, sans-serif;
    font-size: 10pt;
    line-height: 1.42;
    color: ${TEXT};
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  p { margin: 0 0 6pt; }
  p:last-child { margin-bottom: 0; }
  strong { font-weight: 700; }

  ul { margin: 2pt 0 6pt; padding-left: 14pt; }
  li { margin-bottom: 2.5pt; }
  li::marker { color: ${NAVY}; }

  /* ---------- kop ---------- */
  .banner {
    background: ${NAVY};
    border-bottom: 4pt solid ${GOLD};
    padding: 13pt 16pt 13pt 18pt;
    display: flex;
    align-items: center;
    gap: 14pt;
  }
  .banner-tekst { flex: 1; min-width: 0; }
  .banner h1 {
    margin: 0;
    font-size: 25pt;
    font-weight: 700;
    color: #fff;
    letter-spacing: -0.3pt;
  }
  .banner .sub {
    margin-top: 1pt;
    font-size: 13.5pt;
    color: ${GOLD};
  }
  .banner .meta {
    margin-top: 4pt;
    font-size: 8pt;
    font-style: italic;
    color: #AEB8C8;
  }
  .banner img { width: 112pt; display: block; }

  /* ---------- koppen ---------- */
  h2 {
    margin: 12pt 0 5pt;
    padding-left: 9pt;
    border-left: 4pt solid ${GOLD};
    font-size: 14.5pt;
    font-weight: 700;
    color: ${NAVY};
    break-after: avoid;
    page-break-after: avoid;
  }
  h2:first-of-type { margin-top: 11pt; }

  /* ---------- cijferblokken ---------- */
  .stats { display: flex; gap: 2pt; margin: 6pt 0 7pt; break-inside: avoid; }
  .stat {
    flex: 1;
    background: ${NAVY};
    padding: 8pt 6pt 9pt;
    text-align: center;
  }
  .stat .groot {
    font-size: 24pt;
    font-weight: 700;
    color: ${GOLD};
    line-height: 1.1;
  }
  .stat .klein {
    margin-top: 2pt;
    font-size: 8.5pt;
    color: #DDE3EC;
    line-height: 1.3;
  }

  /* ---------- kaart ---------- */
  .kaart-wrap { text-align: center; margin: 0 0 5pt; break-inside: avoid; }
  .kaart-wrap img { max-width: 100%; display: inline-block; }

  /* ---------- infoblok ---------- */
  .infoblok {
    background: ${GREY};
    border-left: 4pt solid ${NAVY};
    padding: 7pt 11pt 8pt 12pt;
    margin: 8pt 0 0;
    font-size: 9.5pt;
    break-inside: avoid;
  }
  .infoblok-titel { font-weight: 700; font-size: 11pt; color: ${NAVY}; margin-bottom: 2pt; }

  /* ---------- klantkaarten ---------- */
  .kaarten {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 2pt;
    margin-top: 6pt;
    break-inside: avoid;
  }
  .kaart {
    background: ${GOLD_LIGHT};
    border-left: 3pt solid ${GOLD};
    padding: 7pt 10pt 8pt 11pt;
  }
  .kaart-titel { font-weight: 700; font-size: 10.5pt; color: ${NAVY}; }
  .kaart-tekst { font-size: 9.5pt; margin-top: 1pt; }

  /* ---------- tabel ---------- */
  table { width: 100%; border-collapse: collapse; margin-top: 2pt; break-inside: avoid; page-break-inside: avoid; }
  thead { display: table-header-group; }
  th, td {
    padding: 4.5pt 7pt;
    font-size: 10pt;
    text-align: center;
    vertical-align: middle;
  }
  th {
    background: ${NAVY};
    color: #fff;
    font-size: 9.5pt;
    font-weight: 700;
  }
  th.naam, td.naam { text-align: left; }
  tbody tr { border-bottom: 0.5pt solid ${LINE}; }
  tbody tr.zebra { background: ${GREY}; }
  tbody tr.eigen { background: ${GOLD}; border-bottom: none; }
  tbody tr.eigen td { font-weight: 700; color: ${NAVY}; }
  .na-tabel { margin-top: 7pt; }

  /* ---------- verbeterpunten ---------- */
  .punt {
    display: flex;
    margin-bottom: 6pt;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .punt-nr {
    width: 30pt;
    flex: none;
    background: ${NAVY};
    color: ${GOLD};
    font-size: 26pt;
    font-weight: 700;
    text-align: center;
    padding-top: 6pt;
    line-height: 1.1;
  }
  .punt-body {
    flex: 1;
    background: ${GREY};
    padding: 7pt 12pt 8pt 13pt;
    min-width: 0;
  }
  .punt-body h3 {
    margin: 0;
    font-size: 12pt;
    font-weight: 700;
    color: ${NAVY};
  }
  .impact {
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.2pt;
    margin: 1pt 0 5pt;
  }
  .impact .dot { font-size: 7pt; }
  .todo {
    background: ${GOLD_LIGHT};
    border-left: 3pt solid ${GOLD};
    padding: 5pt 9pt 6pt 10pt;
    margin-top: 4pt;
  }
  .todo strong { color: ${NAVY}; }

  /* ---------- bewijs ---------- */
  h3.sub {
    margin: 10pt 0 3pt;
    font-size: 12.5pt;
    font-weight: 700;
    color: ${NAVY};
    break-after: avoid;
    page-break-after: avoid;
  }
  .bewijs-blok { break-inside: avoid; page-break-inside: avoid; }
  .bewijs { margin-top: 5pt; }
  .bewijs-rij { display: flex; gap: 6pt; max-width: 86%; margin: 0 auto; }
  .bewijs-kolom { flex: 1; min-width: 0; }
  .bewijs-label {
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: 0.2pt;
    text-transform: uppercase;
    padding: 2.5pt 0;
    text-align: center;
    color: #fff;
  }
  .bewijs-label.voor { background: #9B2C2C; }
  .bewijs-label.na { background: #2F7A4D; }
  .bewijs-kolom img { width: 100%; display: block; }
  .bewijs-balk {
    margin-top: 6pt;
    max-width: 86%;
    margin-left: auto;
    margin-right: auto;
    border: 0.75pt solid ${LINE};
  }
  .bewijs-balk img { width: 100%; display: block; }

  /* ---------- investering ---------- */
  .prijs {
    background: ${NAVY};
    color: #fff;
    font-weight: 700;
    font-size: 11pt;
    padding: 6pt 11pt;
    margin-top: 4pt;
    break-inside: avoid;
  }
  .prijs .bedrag { color: ${GOLD}; }
  .inv-punten { margin: 5pt 0 7pt; padding-left: 14pt; }
  .garantie {
    background: ${GOLD_LIGHT};
    border-left: 4pt solid ${GOLD};
    padding: 7pt 11pt 8pt 12pt;
    margin-top: 7pt;
    break-inside: avoid;
  }
  .garantie strong { color: ${NAVY}; }
  .voorwaarde {
    margin-top: 4pt;
    font-size: 8.5pt;
    font-style: italic;
    color: ${MUTED};
  }

  /* ---------- slot ---------- */
  .cta {
    background: ${NAVY};
    border-left: 5pt solid ${GOLD};
    color: #fff;
    padding: 10pt 15pt 11pt 16pt;
    margin-top: 9pt;
    font-size: 11.5pt;
    font-weight: 700;
    line-height: 1.35;
    break-inside: avoid;
  }
  .cta .label { color: ${GOLD}; }
  .afsluiting { break-inside: avoid; page-break-inside: avoid; }
  .groet { margin-top: 12pt; }
  .naamregel { margin-top: 9pt; font-weight: 700; color: ${NAVY}; }

  .voet {
    margin-top: 10pt;
    padding-top: 5pt;
    border-top: 0.5pt solid ${LINE};
    font-size: 8pt;
    color: ${MUTED};
    text-align: center;
  }

  .blad { zoom: ${Number(d.zoom) > 0 ? Number(d.zoom) : 1}; }
</style>
</head>
<body>
<div class="blad">

<div class="banner">
  <div class="banner-tekst">
    <h1>Vindbaarheidsrapport</h1>
    ${subtitel ? `<div class="sub">${inline(subtitel)}</div>` : ""}
    <div class="meta">${metaRegel}</div>
  </div>
  <img src="${logo}" alt="RK Results">
</div>

<h2>Waar staat u nu?</h2>
<p>Bij de zoekopdracht "${inline(d.zoekterm)}" staat ${inline(
    d.bedrijfsnaam
  )} op plek ${inline(d.positie)} in Google Maps.</p>

<div class="stats">
  ${statBlokken
    .map(
      (s) =>
        `<div class="stat"><div class="groot">${inline(
          s.groot
        )}</div><div class="klein">${s.klein}</div></div>`
    )
    .join("")}
</div>

${
  d.heatmapUrl
    ? `<div class="kaart-wrap"><img src="${d.heatmapUrl}" style="width:${
        d.heatmapBreedte || 115
      }mm" alt="Heatmap"></div>`
    : ""
}

${alineas(d.tekstOnderKaart)}
${extra}

<h2>Wat krijgen de top 5 bedrijven?</h2>
${alineas(d.top3Intro)}
<p>Dit zijn de klanten waar de top 5 de meeste aanvragen van krijgt:</p>
<div class="kaarten">${kaarten}</div>

<h2>${inline(d.tabelTitel)}</h2>
<table>
  <thead>
    <tr>
      <th class="naam">Bedrijf</th>
      <th>Google-reviews</th>
      <th>Gemiddelde score</th>
      <th>${inline(d.kolomExtra)}</th>
    </tr>
  </thead>
  <tbody>${rijen}</tbody>
</table>
<div class="na-tabel">${alineas(d.tekstOnderTabel)}</div>

<h2>${inline(d.verbeterpuntenTitel)}</h2>
${punten}

<h2>${inline(d.slotTitel)}</h2>
${
  d.slotBasis?.trim()
    ? `<p>U heeft de belangrijkste basis al: ${inline(
        d.slotBasis
      )}. Met de bovenstaande verbeterpunten komt u al hoger te staan dan nu, en dit kunt u zelf (laten) uitvoeren.</p>`
    : ""
}
${alineas(d.slotMidden)}

${
  d.bewijs
    ? `<section class="bewijs-blok">
       <h3 class="sub">${inline(d.bewijs.titel)}</h3>
       ${alineas(d.bewijs.tekst)}
       <div class="bewijs">
         <div class="bewijs-rij">
           <div class="bewijs-kolom">
             <div class="bewijs-label voor">${inline(d.bewijs.labelVoor)}</div>
             <img src="${opt.bewijsVoor ?? "/atlas-voor.png"}" alt="Heatmap bij de start">
           </div>
           <div class="bewijs-kolom">
             <div class="bewijs-label na">${inline(d.bewijs.labelNa)}</div>
             <img src="${opt.bewijsNa ?? "/atlas-na.png"}" alt="Heatmap na drie maanden">
           </div>
         </div>
         <div class="bewijs-balk">
           <img src="${opt.bewijsBalk ?? "/atlas-balk.png"}" alt="Gemiddelde positie">
         </div>
       </div>
       </section>`
    : ""
}

${alineas(d.slotExclusiviteit)}

${
  d.investering
    ? `<h2>${inline(d.investering.titel)}</h2>
       <div class="prijs">${inline(d.investering.eenmaligRegel)}</div>
       <ul class="inv-punten">${(d.investering.punten ?? [])
         .filter((p) => p.trim())
         .map((p) => `<li>${inline(p)}</li>`)
         .join("")}</ul>
       <div class="prijs">${inline(d.investering.maandRegel)}</div>
       <p style="margin-top:5pt">${inline(d.investering.maandTekst)}</p>
       <div class="garantie">${inline(d.investering.garantie)}</div>
       <p class="voorwaarde">${inline(d.investering.voorwaarde)}</p>`
    : ""
}

<div class="cta"><span class="label">Volgende stap:</span> ${inline(
    d.volgendeStap
  )}</div>

<div class="afsluiting">
<p class="groet">Met vriendelijke groet,</p>
<p class="naamregel">${inline(d.ondertekening)}</p>

<div class="voet">RK Results&nbsp;&nbsp;|&nbsp;&nbsp;Online marketing&nbsp;&nbsp;|&nbsp;&nbsp;rkresults.com</div>
</div>

</div>
</body>
</html>`;
}
