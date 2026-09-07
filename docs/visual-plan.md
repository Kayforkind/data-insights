# The Institute at Night

## A visual plan for DataInsights — WebGL, motion, and the whole building

*The narrative version. This is a plan, not a spec you must obey line by line — but every line is a decision, and each one has a reason.*

---

## Part I — The story we are telling

Every product has a plot, whether it admits one or not. Right now ours is "a dashboard with some gold on it," and you can feel it — that's why the visuals don't land. Dashboards have no weather, no time of day, no one home.

Here is the plot we should be telling instead:

> **Every night, a research institute that never sleeps reads everything. Every morning, you walk in and the briefing is already on your desk.**

The agents are the night staff. The site is the building. The visitor is a researcher arriving in the morning — expected, catered for, handed a folder. That is the emotional core of this product already: agents read a hundred sources while you slept and left you a briefing. The visuals just have to stop denying it.

Once we commit, every visual decision gets a single test:

> **Does this make the building feel inhabited, and the visitor feel expected?**

A dashboard fails the test — nobody lives in a dashboard. A Wikipedia dump fails it — nobody lives there either. A hall of fame passes: someone was found, inducted, given a wing you can walk. That's why the Hall of Fame layout is the one thing you've liked. The job of this plan is to make the whole site pass the same test.

**The building:** DataInsights is an institute — a private research institute whose staff never sleeps. Each page is a room:

| Page | The room | In one line |
|---|---|---|
| Home | **The Atrium** | You walk in; today's briefing is already on the front desk |
| Daily / Weekly | **The Briefing Room** | The reading room where the day's dossier is laid out |
| Trends | **The Observatory** | Instruments pointed at the sky of topics |
| Ideas | **The Workshop** | A workbench with index cards pinned to it |
| Inspiration | **The Hall of Fame** | The wing you already approved — the crown jewel |
| Agents | **The Engine Room** | Where the night staff actually works; you can hear the machinery |
| Search | **The Catalog** | The card catalog: pull a drawer, cards slide out |
| History | **The Archive** | The basement vault: shelves, spines, cold light |
| Command Center | **The Control Room** | The status board; the big brass switch |
| Admin | **Staff Only** | A door marked with a brass sign; it should feel like one |

The nav is the building directory. The wire ticker is the dispatches strip. Nothing else needs explaining to a visitor — the rooms explain themselves.

---

## Part II — The design language: what stays, what changes

**The palette does not change — it finally gets a thesis.** Deep navy walls. Warm lamplight gold. Paper surfaces. Brass fittings. We already own every one of these colors; what's missing is commitment. Today the pages are "cards floating on a background." After this plan, every surface is a **room**: it has walls, a light source, and objects in it. That's the whole shift.

What gets formalized as tokens (one-time work in `globals.css`, then everything else just consumes them):

- **Light** is a token. Every room declares one light source — a lamp pool, a window, a screen glow — and every shadow on that surface agrees with it. No more omnidirectional gray shadows; a shadow always falls away from the lamp.
- **Texture** is a token. One paper-grain (an inline SVG `feTurbulence`, ~3% opacity) overlaid on surfaces; one wall texture for dark rooms. Textures are tokens, not per-page one-offs.
- **Depth** is a token. Museum glass: objects sit under glass (hairline gold border + faint top sheen), plaques sit on walls (flat, engraved), documents sit on desks (soft directional shadow). Three depths only, reused everywhere.
- **The museum label** is a token. The caption style already scattered through the pages — 10–11px, uppercase, 0.14–0.22em tracking, gold or muted — becomes a single `.museum-label` class. Every object on the site gets labeled like a museum exhibit: what it is, when, from where.

**Typography:** Source Serif 4 for anything engraved or read aloud (inductions, citations, section titles — already loaded), Geist for labels and data, and one new rule: **numbers are set in serif with tabular figures when they're "exhibit facts"** (a scored claim, a date on a plaque), in Geist when they're UI (a count, a progress bar). Serif numbers feel engraved; sans numbers feel operational. That one rule does a lot of quiet work.

**Theme:** dark is the default — the institute at night. Light mode is not an inverted palette; it is **the institute by day** — morning light through tall windows, cream paper, the same rooms with the lamps off. The existing theme toggle already does the mechanics; the plan gives both modes a reason to exist.

---

## Part III — One clock: the motion system

Right now motion is ad hoc — a Reveal here, a marquee there, hover lifts wherever. The fix is not more motion; it is **one clock**.

**Motion tokens** (into `globals.css`, consumed by framer-motion and CSS alike):

- `--dur-micro: 120ms` — presses, toggles, chip flips
- `--dur-control: 200ms` — hovers, menus, switches
- `--dur-object: 320ms` — cards, drawers, catalog cards
- `--dur-room: 560ms` — section reveals, folder opens
- `--dur-induction: 900ms` — the one big moment, used sparingly
- Easing tokens: **enter** `cubic-bezier(0.22, 1, 0.36, 1)` (already proven in `Reveal`), **exit** `cubic-bezier(0.4, 0, 1, 1)`, **room-walk** `cubic-bezier(0.65, 0, 0.35, 1)` for page transitions.

**Choreography rules:**

- Stagger is 40ms, and at most **3 items** stagger at once. A wall of forty cards doing a wave is a screensaver, not choreography.
- Every animation must communicate a state change or direct attention. Motion that communicates nothing gets deleted. This is the hall's rule — *"honor is a tone, not an exemption from judgment"* — applied to motion.
- All animation is transform/opacity only. No layout-thrashing animation, ever.

**Page transitions = walking between rooms.** The View Transitions API (Next.js 16 supports it) gives us this nearly free: a 560ms **door-wipe** — a dark edge sweeps across the viewport like passing through a door frame — instead of a content flash. Fallback for non-supporting browsers: a 200ms fade. This one change does more for "the site is a building" than any other single item, because the *navigation itself* becomes the metaphor.

**Scroll choreography:** the existing `Reveal` component becomes the standard — every room reveals once, on entry, 560ms, 40ms stagger, max 3 concurrent. The Hall of Fame gets one extra: a sticky **floor-plan rail** — a thin vertical map of the wing's rooms on the left edge, the current room's lamp lit gold as you pass it. It doubles as navigation (click a room, scroll to it) and as the floor plan.

---

## Part IV — The WebGL inventory: candlelight, not wallpaper

WebGL is candlelight. It lights a room; it is not wallpaper. Budget and rules:

- **Max 2 live GL contexts at any moment.** The Atrium and the Hall's portrait light are the two permanent ones; the Observatory's constellation only runs while visible.
- **Raw single-quad shaders only** — the pattern `InspirationHero` already proved (one fullscreen quad, one fragment shader, no scene graph). three.js stays banned except for one candidate (below), and even there only lazy-loaded on its route.
- **DPR capped at 1.5.** Pause rendering when the tab is hidden and when the canvas scrolls off-screen (IntersectionObserver). Below-the-fold GL is banned except the Hall's portrait light.
- `prefers-reduced-motion` → render one static frame. Every GL surface has a static poster frame; the shader's first frame *is* the poster (the hero already does this).

The inventory — where WebGL earns its keep:

1. **The Atrium (Home) — "the institute at night."** The existing aurora shader generalizes. Same shader family (we keep the proven single-quad pattern), but the aurora becomes the **sky seen through the atrium skylight**: the aurora bands stay, and the shader gains a horizon line and a row of tiny lit windows along the horizon — a building silhouette where a few windows flicker slowly, like someone still working. The pointer parallax already in the shader becomes "looking around the atrium." Cost: an evolution of a proven shader, ~1 day.
2. **The Hall of Fame — the portrait light.** The portrait gets a lamplight layer: a second small GL canvas behind the portrait — a warm radial pool of light with a barely-perceptible flicker (a slow noise-driven intensity wobble, ±4%), pointer parallax so the light "follows" your eye. Plus the **induction moment**: when a wing opens, one 900ms sequence — the lamp warms up (light pool expands), then the citation fades in last. One-time per visit, 900ms, then the page is still. Cost: a second single-quad shader, ~1 day.
3. **The Observatory (Trends) — the constellation.** Behind the charts: a starfield where **each tracked topic is a star** — brightness mapped to momentum, thin faint lines connecting correlated topics, slow pointer parallax. This is the only page where the GL carries *data*, so it gets an honesty rule of its own: star positions and brightness are computed from real momentum scores, and the layer has a toggle ("instruments / constellation view"). The charts themselves stay recharts — data belongs in charts, not in shaders. Cost: ~2 days.
4. **The Engine Room (Agents) — the machinery.** The one candidate for three.js: a particle field where agent activity is particles flowing along rails, each agent a colored stream that brightens while its task runs. If we'd rather not pay three.js's weight, the fallback is SVG gears driven by real agent status — and honestly, the SVG version may be better, because it can be labeled. Decide at build time; budget exists for either. Cost: ~2 days.
5. **Everywhere else: no WebGL.** The Archive's dust-in-the-light is CSS (a light beam gradient + a few blurred specks drifting on CSS animation). The Workshop's texture is CSS. Discipline is the plan: **max 2 live GL contexts, DPR cap 1.5, pause when the tab hides or the canvas leaves the viewport, nothing below the fold except the Hall's portrait light.**

---

## Part V — Room by room

### The Atrium (Home)

You walk in. The atrium is tall, dim, and warm at the top — the skylight. The hero is the "institute at night" shader (Part IV, item 1): sky through the skylight, a horizon with a few lit windows, someone still working. On the front desk: **today's briefing as a dossier folder** — a manila-folder object with a brass tab, which opens (560ms, the folder's flap lifts) to reveal the morning briefing. The stats row becomes **brass plaques** mounted on the atrium wall — flat, engraved, serif numerals, museum labels beneath — not floating stat cards. The wire ticker becomes the **dispatches strip**: a thin brass line, a small "LIVE" lamp that actually reflects the last refresh time.

### The Briefing Room (Daily / Weekly)

A reading room. The daily report is set as a **broadsheet**: a serif masthead with the date engraved, genuine column rules (1px rules *between* text columns), a drop cap on the lede. The 5W1H blocks become **museum labels** beside the story. Reading progress is a thin gold line at the top of the page that fills like a lamp warming. Weekly gets the same room with a longer table — the weekly dossier laid out as a spread. The one indulgence: the dossier cover is a **folder** — a manila folder object with a brass tab; opening the report lifts the flap (560ms) once.

### The Observatory (Trends)

Instruments pointed at the sky. Each chart sits in a **brass instrument frame**: a thin gold border with dial ticks, a small engraved caption. The stat row becomes **dials**: numbers count up on reveal (560ms), a needle arc beneath each shows its trend direction. Behind the charts, the constellation shader (Part IV, item 3) — each tracked topic a star, brightness = momentum, faint correlation lines, slow parallax, toggleable between "instruments" and "constellation" views. The charts stay recharts but get restyled once: hairline grid, gold axis line, serif tabular numerals on axis labels.

### The Workshop (Ideas)

A workbench. Idea cards become **index cards**: slight rotation (±0.6deg, deterministic per card — never random on re-render), a brass pin dot at top, hover lifts and straightens the card (320ms). Market-check chips become **stamped labels** — a rubber-stamp treatment (uppercase, slightly rough border, a stamp-in animation at 200ms on first reveal). The deep-dive expansion opens like unfolding a card: 320ms, height + opacity.

### The Hall of Fame (Inspiration)

The architecture stays — you approved it. What changes is presence:

- **The portrait light**: a small GL canvas behind the portrait — a warm radial lamplight pool with a barely-perceptible flicker (noise-driven, ±4% intensity, never faster than 3Hz), pointer parallax so the light follows the eye. This is the second permanent GL context.
- **The induction moment**: when a wing opens, one 900ms sequence — the lamp pool warms up (light pool expands from the portrait), then the citation text fades in *last*. One-time per visit, then the page is still.
- **The film room**: video cards get a **screen** treatment — on hover, a faint screen glow; the card edge carries film **sprocket holes** (a CSS repeating gradient strip). The card's study-state label (`metadata only` / `studied`) stays exactly as honest as it is today — the honesty labels are the hall's soul, the glow is just the lamp.
- **Objects get museum labels**: every artifact card's caption becomes the `.museum-label` style with a small brass pin dot.

### The Engine Room (Agents)

You hear the machinery before you see it. The agent list becomes a **live diagram**: agents as stations along rails; each agent a colored stream; while an agent runs, its stream brightens and particles flow. Three.js particle field if we want the full version; SVG rails with animated dashes as the fallback — and the SVG version can be *labeled*, which may make it better. The refresh button becomes the room's **brass switch**: a 200ms press with a spring-back, and the room's machinery visibly restarts. Task logs scroll in a small brass-framed viewport like a telegraph tape.

### The Catalog (Search)

The card catalog. The search input sits in a **catalog tray**; on search, results slide out of the drawer as **catalog cards** (320ms, 40ms stagger, max 3). Each result card is a catalog card: typed fields (source, date, score) set as a catalog-card grid, gold hairline border. Refinements are drawer dividers, not a filter sidebar.

### The Archive (History)

The basement vault — the one deliberately cold room. Cooler light, dimmer, slower. Years become **shelves**; records become **spines** on the shelf (a horizontal strip per month; each record a spine whose width is its importance). Hovering a spine tilts it out (200ms) and shows its museum label. The room's atmosphere is **dust in the light**: a light-beam gradient from the top and a few blurred specks drifting on CSS — CSS only, no GL down here. This room is deliberately the coldest and quietest in the building; contrast is what makes the Hall of Fame feel warm when you walk back up.

### The Control Room (Command Center)

The status board. Source health, agent status, and pipeline state become a **status board in brass frames** — rows of indicator lamps (green/amber/red lamps that are actually informative: lamp state = real pipeline state), dials for the counts, and the refresh as the room's **big brass switch** (200ms press, spring back, machinery restarts). This is the room where the "one clock" motion system pays off most: every state change on the board uses the same 200ms control duration, so the whole board feels like one instrument.

### Staff Only (Admin)

A door marked with a brass sign. Smaller type, denser tables, no decoration — the one room where the institute shows its work clothes. It should feel like walking through the door marked "Staff Only" — same building, different light.

---

## Part VI — The component kit

Everything above is built from eight reusable objects. Define each once:

1. **The plaque** — the museum label: `.museum-label` (10–11px, uppercase, 0.14–0.22em tracking, gold or muted) + a brass pin dot. Every object gets one.
2. **The dossier folder** — manila folder with brass tab; opens once, 560ms.
3. **The instrument frame** — thin gold border with dial ticks; wraps charts and dials.
4. **The dial** — serif tabular numeral + needle arc; the Trends stat.
5. **The catalog card** — typed-field grid card with gold hairline border; Search results, index cards.
6. **The spine** — History's record-as-book-spine; width = importance.
7. **The brass switch** — the refresh/toggle control; 200ms press, spring back.
8. **The lamp pool** — the radial light object; portrait light, room light sources, the LIVE lamp.

Eight objects, defined once, reused in every room. This is what makes the site feel like one building instead of ten pages.

---

## Part VII — Discipline (what we refuse)

- **No motion that communicates nothing.** Every animation communicates a state change or directs attention; everything else gets deleted. Honor is a tone, not an exemption from judgment — the hall's rule applies to the whole building.
- **No WebGL wallpaper.** Below the fold there is no GL. Max 2 live contexts. DPR cap 1.5. Pause on hidden tab and off-screen canvas. Every GL surface has a static poster frame.
- **`prefers-reduced-motion` kills all ambient motion** — shaders render one static frame, reveals appear without travel, the marquee stops. The building is still fully usable; it just holds still.
- **No fake precision.** No gauges with decimal-point confidence, no dials measuring nothing. A dial only exists where a real number backs it. (The hall's rule about fake-precise confidence scores, site-wide.)
- **No autoplaying sound, no scroll-hijacking, no cursor theatrics.** The institute is quiet. The machinery hums; it does not perform.

---

## Part VIII — The build order

Each phase ships independently; nothing waits for the whole plan.

- **Phase 0 — the clock (1 day).** Motion tokens + easing tokens into `globals.css`; the `.museum-label` class; View Transitions door-wipe wired into navigation; grain texture token. Everything later consumes these.
- **Phase 1 — the shell (2 days).** Nav as building directory (current room lit), the ambient lamp layer + grain, dispatches ticker restyle, dark-as-default with "institute by day" light mode pass.
- **Phase 2 — the Atrium (2 days).** Home: shader v2 ("the institute at night"), dossier-folder briefing, brass plaques.
- **Phase 3 — the Hall (2 days).** Portrait light + induction moment + film-room screens + museum labels on objects.
- **Phase 4 — the Briefing Room (2 days).** Daily/Weekly broadsheet treatment.
- **Phase 5 — the Observatory (2 days).** Trends: instrument frames, dials, constellation layer + view toggle.
- **Phase 6 — the Engine Room & Control Room (2 days).** Agents machinery + Command status board + brass switch.
- **Phase 7 — Catalog, Archive, Workshop (2 days).** Search catalog cards, History vault + dust, Ideas index cards.
- **Phase 8 — polish (1 day).** Reduced-motion audit, perf pass (GL budget verification), mobile pass.

**~2 weeks of focused work, eight shippable phases.** Phase 0+1 alone will already change how the site feels; Phase 3 completes the room you already like.

---

## The one-sentence version

> Stop decorating a dashboard; build the institute: every page a room with one light source, every object labeled like a museum exhibit, every animation on one clock, WebGL as candlelight in exactly three rooms — and the visitor should leave every room feeling *expected*.
