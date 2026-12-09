---
status: accepted
amends: Autofill's label photo in ADR-0003, the photo sub-resource of ADR-0005, replacing a photo and the sweep's referenced keys in ADR-0013, and the Autofill request of ADR-0019
---

# A Bottle has up to three photos, one of them its Main Photo; Autofill reads them all in one call

The back label holds what an Owner wants on a Bottle's page (strength, volume, age, cask, region), but a Bottle had one photo and Autofill read only that one. The owner asked on 2026-12-07 for up to three photos per Bottle, all shown digitally, all read by Autofill, and one on the Printed Menu (spec #136). This supersedes the requirements line "Claude Sonnet fills in the details from a photo of the whole bottle with its label readable": Autofill reads all of a Bottle's photos.

## Decisions

- **Up to three photos, one Main Photo.** A Bottle has no photo or up to three, and when it has any, exactly one is its **Main Photo**, which the Owner marks with a star. The Main Photo stands for the Bottle wherever one picture is shown: the Cabinet's and the Menu's Bottle lists and the Menu Page. Apart from the Main Photo, the order does not matter to the owner.
- **The aggregate keeps the invariants.** At most three photos, no key twice, further photos only beside a Main Photo, and an added key must be in the bucket and not already on the Bottle. The first photo added becomes the Main Photo. Starring a further photo makes it the Main Photo and puts the old Main Photo first among the further photos. Removing the Main Photo promotes the first further photo: the earliest added, or the one that lost the star most recently, so removing a wrongly starred photo gives the star back. Removing the last photo leaves the Bottle without one. A fourth photo is `bottles.too-many-photos` (400); removing or starring a key the Bottle does not have is `photos.not-found` (404).
- **Schema, expand only.** `bottles.photo_key` keeps meaning the Main Photo. The further photos live in the owned table `bottle_photos` (Bottle id, key, position), keyed by Bottle and key, cascading with its Bottle like `bottle_texts`. Everything that shows one picture keeps reading `photo_key`, so the version still running during a deploy (ADR-0021) reads valid data.
- **Three sub-resources** replace `PUT /api/bottles/{id}/photo`: `POST /api/bottles/{id}/photos` `{ key }` adds, `DELETE /api/bottles/{id}/photos/{key}` removes and `PUT /api/bottles/{id}/main-photo` `{ key }` stars. Each answers with the Bottle, whose `photos` lists `{ key, url, main }` with the Main Photo first. The listed Bottle's `photoUrl` is the Main Photo's.
- **One Autofill for all photos.** Autofill sends all of a Bottle's photos to Claude in one message and tells Claude they show one bottle from different sides. The call counts once against the Autofill Allowance and the Autofill Budget, however many photos it carries. `POST /api/autofill` takes the photo keys, and re-running Autofill on the edit page sends the Bottle's stored keys.
- **A new Bottle brings its photos at once.** `POST /api/cabinets/{id}/bottles` takes `photos` and `mainPhoto` under the same invariants as adding a photo. The Owner takes up to three shots in the camera or chooses up to three from the library, and Autofill starts once by itself with all of them; photos added later on the form do not start it again (owner, 2026-12-07).
- **Eval waived once.** The owner waived the ADR-0020 eval before merging this prompt change (owner, 2026-12-07). The waiver covers this change only; later prompt or model changes run the eval again.

## Considered options

- **One Autofill per photo** was rejected: it costs up to three Autofills and needs a merge of contradicting answers.
- **A position-ordered list whose first photo is the Main Photo** was rejected: the owner wants an explicit star, and the order otherwise does not matter.
- **Every key in one table with an `is_main` flag** was rejected: it is a contract change, the old version would read no photo during the deploy window, and "exactly one Main Photo" would need a partial unique index instead of following from one column.

## Consequences

- **ADR-0003:** Autofill uses the Bottle's photos, not "the label photo".
- **ADR-0005:** the photo sub-resource changes from replacing one photo to adding, removing and starring photos.
- **ADR-0013:** "replacing its photo" becomes "adding a photo": the key must be in the bucket and not already on the Bottle. The daily sweep keeps every key in `photo_key` or `bottle_photos`; a removed photo is swept like a replaced one was.
- **ADR-0019:** `POST /api/autofill` takes the Bottle's photo keys, and re-running Autofill reuses the stored keys.
- An Autofill carries up to three images, so it costs more than before while the Budget still counts Autofills (ADR-0015). The Operator checks the Budget against the Claude Console after the first month.
