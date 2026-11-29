# Shallow resource URLs; the Menu URL carries only the Cabinet id

Ownership is authorization, not addressing. So the Owner-facing API does not put the Owner in the path. `GET /api/cabinets` lists the signed-in Owner's Cabinets. Collections nest one level only, to list or create: `/api/cabinets/{id}/bottles`. Single resources live under their own globally unique id: `/api/bottles/{id}`, so moving a Bottle between Cabinets is a field change.

The Guest-facing Menu is its own resource, `GET /api/menus/{cabinetId}`, shown at the page `/menu/{cabinetId}` that the QR code on the Cover Page points to. Cabinet ids are random v4 GUIDs: time-ordered v7 GUIDs would be partly predictable.

We rejected `/owners/{id}/cabinets/{id}/…` for three reasons:

- it duplicates the signed-in identity
- it exposes Owner ids to Guests and lengthens the QR code
- it would break printed QR codes if a Cabinet ever changed hands

## Consequences

Printed QR codes make the Menu URL permanent. Never rename that route; if it must change, keep a redirect forever.
