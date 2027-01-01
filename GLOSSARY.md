# Amber Row

Amber Row lets people manage the spirits in their home bar and show them to guests as a menu, on screen or on paper. German UI terms are given in brackets.

## Language

### People

**Owner** (Besitzer):
A person with an account.
_Avoid_: User, admin, host

**Operator** (Betreiber):
The person who runs Amber Row and pays for Claude. Inside the app the Operator is an ordinary **Owner** with no extra rights.
_Avoid_: Admin, host

**Invitation** (Einladung):
A single-use, time-limited link with which an **Owner** lets one person become an **Owner**. Nobody can become an Owner without one. A **Cabinet Invitation** is one kind of Invitation.
_Avoid_: Invite code, referral, sign-up code

**Cabinet Invitation** (Barschrank-Einladung):
An **Invitation** that also makes whoever accepts it a **Member** of one **Cabinet**. An existing Owner can accept one too.
_Avoid_: Share link, join code

**Bootstrap Code** (Einrichtungscode):
A secret from the configuration with which the **Operator** registers the first **Owner**. It works only while no Owner exists.
_Avoid_: Setup token, admin code, sign-up code

**Recovery Code** (Wiederherstellungscode):
A code shown to an **Owner** exactly once, at registration, with which they reset a forgotten password. Each reset replaces it with a new one, also shown once. Amber Row keeps only its hash.
_Avoid_: Backup code, reset token

**Guest** (Gast):
Someone browsing a Cabinet's Menu without an account. Guests only look; they never act.
_Avoid_: Visitor, customer

### Collection

**Cabinet** (Barschrank):
A collection of Bottles kept in one place, shared by one or more **Members**, such as the bar at home, in the office or of a whisky club.
_Avoid_: Bar, collection, inventory, Schrank

**Member** (Mitglied):
An **Owner** who shares a **Cabinet**. Every Member of a Cabinet has the same rights in it, and a Cabinet always has at least one.
_Avoid_: Co-owner, collaborator, participant, user

**Bottle** (Flasche):
One bottle in a Cabinet, together with everything that describes the spirit inside it. Further unopened bottles of the same spirit are counted by its **Stock**.
_Avoid_: Drink, product, item, whisky (as a generic term)

**Spirit Category** (Spirituosenart):
The kind of spirit in a Bottle, chosen from a fixed list: Whisky, Brandy & Cognac, Rum, Gin, Vodka, Tequila & Mezcal, Liqueur, Other. The Menu is grouped by it.
_Avoid_: Type, sort, Drink type

**Style** (Stil):
A free-text refinement of the Spirit Category, such as Single Malt or Bourbon. Shown on the Bottle's page, never used for grouping.
_Avoid_: Subcategory, subtype

**Finished** (Ausgetrunken):
The state of a Bottle that has been emptied with no **Stock** left behind it. It stays in the Cabinet's history but is never on the Menu. Emptying a Bottle whose Stock is above 1 opens the next one instead (Nächste öffnen), which lowers the Stock by 1.
_Avoid_: Deleted, archived, empty

**Stock** (Bestand):
How many identical bottles of a **Bottle**'s spirit the **Owner** has, the open one included: 4 means the open bottle plus 3 sealed spares. It is at least 1, and **Guests** never see it.
_Avoid_: Count, quantity, inventory, Anzahl, Vorrat

**Main Photo** (Hauptfoto):
The one photo of a **Bottle** that stands for it wherever a single picture is shown, such as a **Menu Page** or the list of a **Cabinet**'s Bottles. A Bottle has up to three photos, and the Owner marks the Main Photo with a star.
_Avoid_: Cover photo, Titelbild, primary photo, thumbnail

**Off-menu** (Nicht auf der Karte):
A Bottle the Owner keeps out of the Menu without it being Finished.
_Avoid_: Hidden, private

**Autofill** (Automatisch ausfüllen):
Claude's suggestion of a Bottle's details from the Bottle's photos, which the Owner reviews before saving. Every Autofill Claude answers counts against the **Autofill Allowance**, even one that recognised nothing; one that failed does not.
_Avoid_: AI import, scan, recognition

**Autofill Allowance** (Autofill-Kontingent):
How many Autofills an Owner may use in one calendar month. Once it is used up, Autofill is refused until the next month; the Owner can still add Bottles by hand.
_Avoid_: Quota, credits, limit

**Autofill Budget** (Autofill-Budget):
How many Autofills all **Owners** together may use in one calendar month. Once it is used up, Autofill is refused for everyone, even an Owner with **Autofill Allowance** left.
_Avoid_: Global quota, cap, spend limit

**Lookup** (Nachschlagen, in the UI "Suche"):
Claude's search of the web for the details a Bottle's label does not give. It yields only values with a **Proof** and saves nothing. Once ADR-0031 is built, **Autofill** covers only what the photos show.
_Avoid_: Research, fact check, enrichment, web search

**Proof** (Beleg):
Where a value of a **Bottle** comes from: its label, a quote from a web page with its address, or the Owner's own entry. A value without one is of unknown origin. Only **Members** see Proofs.
_Avoid_: Citation, reference, evidence (for the whole)

**Receipt** (no UI term):
The signed record of the values that an **Autofill** or a **Lookup** proved. The form returns it on save, so that the Bottle keeps only true **Proofs**.
_Avoid_: Token, ticket, signature

**Lookup Allowance** (Such-Kontingent):
How many **Lookups** an **Owner** may use in one calendar month. One that failed does not count; one that found nothing or was cancelled does.
_Avoid_: Quota, credits, limit

**Lookup Budget** (Such-Budget):
How many **Lookups** all **Owners** together may use in one calendar month.
_Avoid_: Global quota, cap, spend limit

**Tasting Notes** (Verkostungsnotizen):
A Bottle's description of its nose, palate and finish, each optional.
_Avoid_: Flavour profile, review, rating

**Source Language** (Ausgangssprache):
The language a Bottle's texts were written in. They always exist in it, and a translation that is missing falls back to it.
_Avoid_: Default language, original language, locale

### Tasting

**Tasting** (Tasting, in the UI "Whisky-Tasting"):
A planned or **Completed** evening on which people try several spirits from one **Cabinet** in a set order.
_Avoid_: Verkostung, event, session

**Dram** (Probe):
One position in a **Tasting**: a spirit and what to say about it. It outlives the **Bottle** it was poured from.
_Avoid_: Pour, sample, item

**Line-up** (Reihenfolge):
A **Tasting**'s **Drams** in order, 2 to 6 of them.
_Avoid_: Flight, list, menu

**Tasting Suggestion** (Tasting-Vorschlag):
Claude's proposal of which **Bottles** to try and what to say about them, made from the Cabinet's whiskies and an optional **Wish**. Members may change its **Line-up**.
_Avoid_: Autofill, recommendation

**Thread** (Roter Faden):
The sentence or two that tie a suggested **Line-up** together. It goes when the Line-up changes.
_Avoid_: Description, theme, story

**Wish** (Wunsch):
The optional sentence telling Claude what a **Tasting** should be like. It is not kept.
_Avoid_: Prompt, filter

**Taster** (Teilnehmer):
Someone at a **Tasting**. Tasters are only counted, never named.
_Avoid_: Guest, participant

**Favourite** (Favorit des Abends):
The one **Dram** the **Tasters** agreed they liked best.
_Avoid_: Winner, rating

**Completed** (Abgeschlossen):
The state of a **Tasting** that has taken place. Its **Line-up** no longer changes.
_Avoid_: Finished, done

**Tasting Allowance** (Tasting-Kontingent):
How many **Tasting Suggestions** an **Owner** may use in one calendar month, separate from the **Autofill Allowance**. One that failed does not count.
_Avoid_: Quota, credits, limit

**Tasting Budget** (Tasting-Budget):
How many **Tasting Suggestions** all **Owners** together may use in one calendar month.
_Avoid_: Global quota, cap, spend limit

### Menu

**Menu** (Karte):
The Guest-facing view of one Cabinet's Bottles that are neither Finished nor Off-menu.
_Avoid_: Card, Speisekarte, catalog, list

**Printed Menu** (Gedruckte Karte):
The Menu of one Cabinet rendered as loose printable pages: a Cover Page plus one Menu Page per Bottle.
_Avoid_: PDF, export, print-out

**Menu Page** (Kartenseite):
The printable page of exactly one Bottle. Printed on its own when a Bottle is added, then filed into the folder by hand.
_Avoid_: Card, sheet

**Cover Page** (Titelseite):
The printable page that names the Cabinet and carries the QR code to its Menu.
_Avoid_: Title sheet, front page
