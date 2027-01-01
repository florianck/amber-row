namespace AmberRow.Infrastructure.Autofill;

using AmberRow.Domain.Autofill;

internal sealed record LookupAnswer(bool Found, IReadOnlyList<Claim> Claims);
