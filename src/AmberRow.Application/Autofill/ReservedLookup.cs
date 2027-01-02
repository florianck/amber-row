namespace AmberRow.Application.Autofill;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Autofill;

public sealed record ReservedLookup(
    LabelFacts Facts,
    OwnerId Owner,
    CalendarMonth Month,
    int Remaining
);
