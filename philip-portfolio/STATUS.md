# Gemellix Portfolio — Statusrapport

En sida, ren HTML/CSS/JS (ingen ramverk, inget byggsteg). Huvudfilen är `index.html`. Detta dokument beskriver exakt vad som finns byggt just nu.

---

## 1. Sektioner på sidan

Sidan är en enda scrollbar sida (`index.html`) med följande sektioner i ordning:

| Sektion | id | Innehåll |
|---|---|---|
| **Intro** (splash, försvinner efter första besöket i sessionen) | `#intro` | Se avsnitt 2 |
| **Header** (fast, alltid synlig) | `#header` | Logga + "GEMELLIX"-ord till vänster, "MENU"-knapp till höger |
| **Hero** | `#home` | Bakgrundsbild, kicker-text ("App & Webb Utvecklare · Stockholm"), H1 ("Jag bygger appar och hemsidor — skarpa, moderna, byggda för framtiden."), skrivmaskins-undertext, tre statistik-siffror, scroll-hint |
| **Om oss** | `#about` | Rubrik "Vem är Gemellix?", tre stycken brödtext (presentation av Philip, no-middleman-budskap, pågående projekt), tag-lista med tekniker (React Native, Expo, TypeScript, Supabase, JavaScript, UI/UX, AI-integration) |
| **Utvalda projekt** | `#projects` | Två projektkort: **Bemanningssystem** (eget projekt, ingen länk) och **Velora** (klickbar länk till https://velorashop.se/) |
| **Tjänster** | `#services` | Rubrik "Vad jag hjälper till med", fyra rader utan numrering: App-utveckling, Webbutveckling, System & plattformar |
| **Kontakt** | `#contact` | Rubrik "Har du en idé?", brödtext, mailto-knapp ("Kontakta mig här" → info.gemellix@gmail.com) |
| **Footer** | — | Varumärkesnamn, fyra ankarlänkar till sektionerna, copyright-text |

**Navigering:** MENU-knappen öppnar en fullskärms-overlay (`#menuOverlay`) med samma fyra länkar (Om oss / Projekt / Tjänster / Kontakt), inte en vanlig dropdown.

---

## 2. Animationer & interaktioner

### Intro-sekvens (körs vid varje sidladdning, ~3.15s)
Tre steg i `#intro`, styrda av `setTimeout`-kedja i `<script>`:
1. **Text** (0.1s–1.15s): "GEMELLIX" skrivs fram bokstav för bokstav (varje bokstav egen `<span>`, staggrad `transition-delay` via `--i`).
2. **Logga** (1.45s–2.85s): Loggan (`media/logo.png`) tonar in, pulserar med en guldfärgad "uppladdningsglöd" (`glow-charge`-keyframes, tre intensitetsnivåer) plus tre genomskinliga "eko"-kopior (`.ripple`) som expanderar utåt och tonar bort i loop (`ripple-wave`-keyframes).
3. **Flyg-övergång** (2.85s–3.15s): Loggan skalas upp 10x och tonar bort samtidigt (`.flying`-klass), sedan tas hela intro-elementet bort ur DOM:en.

Respekterar `prefers-reduced-motion` — hoppar direkt till slutläget om användaren har det inställt.

### Header
- `position: fixed`, ingen bakgrundsfärg — bara `backdrop-filter: blur(6px)` så texten är läsbar oavsett vad som scrollar bakom.
- Loggan har en kontinuerlig långsam guld-glöd-puls (`logo-pulse`, 4s loop, alltid på).

### MENU-overlay
- Fullskärms `<div>` (`#menuOverlay`) som täcker hela viewporten med sidans egen bakgrundsfärg (ingen separat "ruta"-känsla).
- Länkarna sveper in i tur och ordning (staggrad `transition-delay`) när overlayen öppnas.
- Hover på en länk: förstoras lätt (`scale(1.08)`) + vit glöd.
- Stängs via: klick på MENU-knappen igen (blir "CLOSE"), klick på en länk, eller Escape-tangenten.

### Bakgrundseffekter (sitewide, syns genom hela scrollen)
- **Hero-bakgrund**: en statisk bildfil (`media/hero-bg.jpg`, en cyberpunk-styled utvecklar-arbetsplats-bild) med `background-size:cover`, `position:fixed` så den ligger kvar bakom allt innehåll vid scroll, plus en mörk overlay (`rgba(10,10,10,0.68)`) för textläsbarhet.
- **Ambient-orbs**: tre stora, suddiga (blur 120px), färgade cirklar som långsamt flyter runt i bakgrunden (44–58s loopar), lila/blå toner, låg opacitet.
- **Partikel-nätverk** (`<canvas id="particles">`): ~90 guldfärgade prickar som driver runt, drar mot muspekaren, och ritar tunna linjer mellan varandra när de är nära (klassisk "neural network"-look). Pausar automatiskt när fliken inte är synlig (`visibilitychange`).

### Scroll-reveal
Generisk `IntersectionObserver` (`.reveal-section`, `.reveal-up`, `.reveal-left`, `.reveal-right`, `.line-mask`) — element tonar in + glider in första gången de blir synliga vid scroll, sen slutar observeras (kör bara en gång per element).

### Skrivmaskins-effekt
`.typed`-elementet skriver ut en mening bokstav för bokstav (38ms/tecken). Markören (`.typed-cursor`) slutar blinka och göms automatiskt (`display:none`) när texten är färdigskriven.

---

## 3. Designstil

**Färger** (CSS custom properties i `:root`):
| Variabel | Värde | Användning |
|---|---|---|
| `--bg` | `#0a0a0a` | Sidbakgrund |
| `--bg-soft` | `#101010` | Kort-bakgrunder (projekt) |
| `--text` | `rgba(255,255,255,0.97)` | Primär text |
| `--text-dim` | `rgba(255,255,255,0.78)` | Brödtext |
| `--text-faint` | `rgba(255,255,255,0.58)` | Sekundär/meta-text |
| `--accent` | `#c9a96e` (varmt guld) | Genomgående accentfärg — hover-states, ikoner, markering, loggans glöd |
| `--accent-soft` | `rgba(201,169,110,0.18)` | Subtila hover-bakgrunder |

Loggan själv använder en bredare guld-gradient (`#D4AF37 → #FFD86B → #A67C00`) i sina statiska filversioner.

**Typsnitt** (Google Fonts, laddade via `<link>`):
- **Bricolage Grotesque** — alla rubriker (h1–h3), knappar, skrivmaskins-text
- **Genos** — loggans ord ("GEMELLIX") och MENU-knappen, versaler, brett bokstavsavstånd (0.3–0.35em)
- **Inter** — brödtext (`body`-standard)
- **Syncopate** — bara i intro-textens "GEMELLIX" och i den fristående `gemellix-logo.html`
- (Michroma/Orbitron laddas men används inte längre — kvarleva från ett tidigare typsnittsexperiment)

**Spacing/layout:**
- Sektioner: `padding: 160px 8vw` (110px/7vw på ≤900px, se responsiva brytpunkter)
- Korthörn: `border-radius: 18px` (projektkort), `999px` (piller/taggar/knappar)
- Genomgående `cubic-bezier(0.16, 1, 0.3, 1)` easing-kurva (`--ease`) för mjuka övergångar

**Inga synliga borders någonstans** — all visuell avgränsning görs med subtila bakgrundstoner (`rgba(255,255,255,0.06)`) eller skuggor istället för kant-linjer (medvetet designval).

---

## 4. Känt ofärdigt / platshållare

- **Projekt-sektionen har bara 2 kort.** Ett tredje/fjärde riktigt projekt (t.ex. fransar/frisör-sajter, om de är riktiga betalande kunduppdrag) kan läggas till senare — se till att bara lägga till sådant som faktiskt är byggt och sant, sajten har medvetet städats från ett tidigare påhittat "spa-bokningsplattform"-kundcase.
- **`gemellix-logo.html`** är en fristående showcase-sida för bara loggan (inte länkad från huvudsidan) — användbar som ren logotyp-export/demo, inte en del av användarflödet.
- **`og-image.svg`** (social media-förhandsvisning) refererar till `media/logo.png` via `<image href>` — fungerar i moderna webbläsare, men vissa äldre/strikta OG-scrapers (t.ex. äldre Facebook-crawlers) hanterar ibland inte inbäddade rasterbilder i SVG perfekt. Fungerar bra för Twitter/LinkedIn/moderna klienter.
- **Ingen egentlig "till-göra"-lista finns** utöver ovanstående — sidan är i ett komplett, sammanhängande skick just nu.

---

## 5. Filstruktur

```
philip-portfolio/
├── index.html              Huvudsidan — allt innehåll, CSS och JS i en fil
├── gemellix-logo.html       Fristående logotyp-showcase (ej länkad från index.html)
├── og-image.svg             Social media-förhandsvisningsbild (1200×630)
├── STATUS.md                Den här filen
└── media/
    ├── logo.png              Huvudloggan, guldfärgad, transparent bakgrund (~1.5MB, källupplösning)
    ├── logo-black.png        Samma logga, ren svart fyllning (transparent bakgrund) — oanvänd i nuvarande version men tillgänglig
    ├── logo-white.png        Samma logga, ren vit fyllning — oanvänd i nuvarande version men tillgänglig
    ├── favicon.png           Nedskalad (256×256) version av logo-white.png, används som webbläsarikon
    └── hero-bg.jpg            Hero-sektionens bakgrundsbild (aktivt använd)
```

**Externa beroenden:** Endast Google Fonts (via CDN-länk). Inga npm-paket, inget bygg-verktyg, ingen server-kod. Kan öppnas direkt i webbläsaren eller driftsättas som statisk sajt (t.ex. Netlify Drop) genom att dra hela `philip-portfolio`-mappen.
