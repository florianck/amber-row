namespace AmberRow.Domain.Tests.Cabinets;

using AmberRow.Domain;
using AmberRow.Domain.Cabinets;

public sealed class CabinetsErrorTests
{
    public static TheoryData<Error, string, ErrorKind> Refusals =>
        new()
        {
            { CabinetsErrors.NameRequired, "cabinets.name-required", ErrorKind.Invalid },
            { CabinetsErrors.NameTooLong, "cabinets.name-too-long", ErrorKind.Invalid },
            { CabinetsErrors.NotFound, "cabinets.not-found", ErrorKind.NotFound },
            { CabinetsErrors.LastMember, "cabinets.last-member", ErrorKind.Conflict },
        };

    [Theory]
    [MemberData(nameof(Refusals))]
    public void Every_refusal_keeps_the_code_the_client_translates_and_its_kind(
        Error refusal,
        string code,
        ErrorKind kind
    ) => Assert.Equal(new Error(code, kind), refusal);
}
