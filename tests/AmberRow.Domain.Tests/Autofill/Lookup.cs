namespace AmberRow.Domain.Tests.Autofill;

using AmberRow.Domain.Autofill;

/// <summary>One claim with one quote from one page, judged as saying every part.</summary>
internal sealed record Lookup
{
    public const string ShopAddress = "https://www.whisky.de/p/birkenthal";

    public LabelFacts Label { get; init; } = new("Birkenthal 10");

    public LookupField Field { get; init; } = LookupField.Region;

    public string? Value { get; init; } = "Islay";

    public string Quote { get; init; } = "Region: Islay";

    public string Address { get; init; } = ShopAddress;

    public string? Text { get; init; }

    public SpeakerKind Speaker { get; init; } = SpeakerKind.Catalogue;

    public OpenedPage Page =>
        new(Address, Address, "Birkenthal", Text ?? $"# Birkenthal 10\n\n{Quote}\n");

    public LookupCheck Check(params OpenedPage[] pages) =>
        LookupCheck.Of(
            Label,
            [new Claim(Field, Value, [new Evidence(Address, Quote)])],
            pages.Length == 0 ? [Page] : pages
        );

    public ProvenValues Settle(params OpenedPage[] pages)
    {
        var check = Check(pages);
        return check.Settle(check.ForJudge.Select(claim => Agreeing(claim, Speaker)));
    }

    public static Judgement Agreeing(ClaimToJudge claim, SpeakerKind speaker) =>
        new(
            claim.Field,
            [.. claim.Quotes.Select(_ => speaker)],
            [
                .. claim.Parts.Select(_ =>
                    (IReadOnlyList<int>)[.. Enumerable.Range(0, claim.Quotes.Count)]
                ),
            ]
        );

    public static T Given<T>(T? proven)
        where T : class =>
        proven ?? throw new InvalidOperationException("The value was not proven.");

    public bool IsProven() => Settle() != new ProvenValues();
}
