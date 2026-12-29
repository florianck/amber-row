namespace AmberRow.Domain.Tests.Cabinets;

using AmberRow.Domain;
using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;
using AmberRow.Domain.Tests.Testing;

public sealed class CabinetNameTests
{
    private const string FortyCharacters = "1234567890123456789012345678901234567890";

    public static TheoryData<string, Error> Refusals =>
        new()
        {
            { "", CabinetsErrors.NameRequired },
            { "   ", CabinetsErrors.NameRequired },
            { FortyCharacters + "1", CabinetsErrors.NameTooLong },
        };

    [Theory]
    [InlineData("  Zuhause ", "Zuhause")]
    [InlineData("Bar im Keller", "Bar im Keller")]
    [InlineData(FortyCharacters, FortyCharacters)]
    public void A_name_is_kept_without_surrounding_spaces(string typed, string kept)
    {
        Assert.Equal(kept, Create(typed).Succeeded().Name.Value);

        var renamed = Create("Büro").Succeeded();
        renamed.Rename(typed).Succeeded();
        Assert.Equal(kept, renamed.Name.Value);
    }

    [Theory]
    [MemberData(nameof(Refusals))]
    public void A_name_that_breaks_a_rule_is_refused_and_a_Cabinet_keeps_its_old_one(
        string typed,
        Error refusal
    )
    {
        Assert.Equal(refusal, Create(typed).Failed());

        var cabinet = Create("Zuhause").Succeeded();
        Assert.Equal(refusal, cabinet.Rename(typed).Failed());
        Assert.Equal("Zuhause", cabinet.Name.Value);
    }

    private static Result<Cabinet> Create(string name) =>
        Cabinet.Create(new OwnerId(Guid.NewGuid()), name);
}
