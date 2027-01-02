namespace AmberRow.Domain.Autofill;

using System.Text.RegularExpressions;
using AmberRow.Domain.Bottles;

public sealed partial class LookupCheck
{
    private const int QuoteMaximumWords = 40;
    private const int QuoteMaximumLength = 400;
    private const int AddressMaximumLength = 2000;
    private const int EvidenceMaximum = 2;

    private readonly LabelFacts label;
    private readonly IReadOnlyList<CheckedClaim> claims;
    private readonly Editions editions;

    private LookupCheck(LabelFacts label, IReadOnlyList<CheckedClaim> claims, Editions editions)
    {
        this.label = label;
        this.claims = claims;
        this.editions = editions;
    }

    public IReadOnlyList<ClaimToJudge> ForJudge => [.. claims.Select(claim => claim.ToJudge)];

    public static LookupCheck Of(
        LabelFacts label,
        IEnumerable<Claim> claims,
        IEnumerable<OpenedPage> pages,
        IEnumerable<Claim>? quotedEarlier = null
    )
    {
        var allClaims = claims.ToList();
        var opened = pages
            .Select(page =>
                (
                    Addresses: new[] { page.Address, page.FinalAddress }
                        .Select(PlaceOnTheWeb)
                        .OfType<string>()
                        .ToList(),
                    Page: new SourcePage(page)
                )
            )
            .ToList();

        var open = label.OpenFields;
        var checkedClaims = new List<CheckedClaim>();
        foreach (
            var claim in allClaims
                .DistinctBy(claim => claim.Field)
                .Where(claim => open.Contains(claim.Field))
        )
        {
            var parts = PartsOf(claim);
            var quotes = claim
                .Evidence.Select(evidence => Check(label, claim, evidence, opened))
                .OfType<QuoteToJudge>()
                .ToList();
            if (parts.Length > 0 && quotes.Count > 0)
            {
                checkedClaims.Add(
                    new CheckedClaim(claim.Value, new ClaimToJudge(claim.Field, parts, quotes))
                );
            }
        }

        var found = Editions.None;
        if (label.AlcoholByVolume is null)
        {
            var quoted = allClaims
                .Concat(quotedEarlier ?? [])
                .Where(claim => ProvenValues.DependsOnTheEdition(claim.Field))
                .SelectMany(claim => claim.Evidence)
                .Select(evidence => PlaceOnTheWeb(evidence.Address))
                .OfType<string>()
                .ToHashSet(StringComparer.Ordinal);
            found = Editions.Of(
                opened
                    .Where(one =>
                        one.Addresses.Exists(quoted.Contains)
                        || BottleStrengths.Names(one.Page, label.Name)
                    )
                    .Select(one => one.Page),
                label.Name
            );
        }

        return new LookupCheck(label, checkedClaims, found);
    }

    public ProvenValues Settle(IEnumerable<Judgement> judgements)
    {
        var verdicts = judgements
            .DistinctBy(judgement => judgement.Field)
            .ToDictionary(judgement => judgement.Field);
        var producers = new[]
        {
            label.Name,
            label.Producer,
            claims.FirstOrDefault(claim => claim.ToJudge.Field == LookupField.Producer)?.Value,
        }
            .OfType<string>()
            .ToList();
        var kept = new Dictionary<LookupField, (string Value, IReadOnlyList<Evidence> Evidence)>();
        foreach (var (_, claim) in claims)
        {
            if (
                verdicts.TryGetValue(claim.Field, out var verdict)
                && Kept(claim, verdict, producers) is { } proven
            )
            {
                kept.Add(claim.Field, proven);
            }
        }

        var values = ValuesOf(kept);
        return editions.Disagree ? values.WithoutEditionValues() : values;
    }

    private ProvenValues ValuesOf(
        Dictionary<LookupField, (string Value, IReadOnlyList<Evidence> Evidence)> kept
    )
    {
        return new ProvenValues
        {
            Producer = Text(LookupField.Producer, Bottle.ProducerMaximumLength),
            Country = Proven(LookupField.Country, CountryCodes.Assigned),
            Region = Text(LookupField.Region, Bottle.RegionMaximumLength),
            Style = Text(LookupField.Style, Bottle.StyleMaximumLength),
            AgeInYears = kept.TryGetValue(LookupField.AgeInYears, out var age)
                ? AgeOf(age.Value, age.Evidence)
                : null,
            AlcoholByVolume =
                kept.TryGetValue(LookupField.AlcoholByVolume, out var strength)
                && StrengthOf(strength.Value, strength.Evidence) is { } stated
                && editions.Allows(stated.Value)
                    ? stated
                    : null,
            Description = German(LookupField.Description, BottleTexts.DescriptionMaximumLength),
            Nose = German(LookupField.Nose, BottleTexts.TastingNoteMaximumLength),
            Palate = German(LookupField.Palate, BottleTexts.TastingNoteMaximumLength),
            Finish = German(LookupField.Finish, BottleTexts.TastingNoteMaximumLength),
        };

        Proven<string>? Proven(LookupField field, Func<string, string?> valid) =>
            kept.TryGetValue(field, out var one) && valid(one.Value) is { } value
                ? new Proven<string>(value, one.Evidence)
                : null;

        Proven<string>? German(LookupField field, int maximumLength) =>
            Text(field, maximumLength) is { } text
                ? text with
                {
                    Value = DecimalPoints().Replace(text.Value, ","),
                }
                : null;

        Proven<string>? Text(LookupField field, int maximumLength) =>
            Proven(field, value =>
                value.Trim() is { Length: > 0 } text && text.Length <= maximumLength ? text : null
            );
    }

    private static Proven<int?>? AgeOf(string value, IReadOnlyList<Evidence> evidence) =>
        (value, StatedNumbers.FirstNumberIn(value)) switch
        {
            ("", _) => new Proven<int?>(Value: null, evidence),
            (_, { } age) when age is >= 1 and <= Bottle.MaximumAgeInYears => new Proven<int?>(
                (int)age,
                evidence
            ),
            _ => null,
        };

    private static Proven<decimal>? StrengthOf(string value, IReadOnlyList<Evidence> evidence) =>
        StatedNumbers.FirstNumberIn(value) is { } strength
        && strength > 0
        && strength <= Bottle.MaximumAlcoholByVolume
        && strength * 10 % 1 == 0
            ? new Proven<decimal>(strength, evidence)
            : null;

    private static string[] PartsOf(Claim claim) =>
        (claim.Field, claim.Value?.Trim()) switch
        {
            (LookupField.AgeInYears, null) => [""],
            (_, null or "") => [],
            ({ } field, { } value) when IsTaste(field) => value.Split(
                ',',
                StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries
            ),
            (LookupField.Description, { } value) => SentenceEnds().Split(value),
            (_, { } value) => [value],
        };

    private static bool IsTaste(LookupField field) =>
        field is LookupField.Nose or LookupField.Palate or LookupField.Finish;

    private static string? PlaceOnTheWeb(string? address) =>
        Uri.TryCreate(address, UriKind.Absolute, out var uri)
        && (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp)
            ? HostOf(uri) + uri.AbsolutePath.TrimEnd('/')
            : null;

    private static string HostOf(Uri uri) =>
        uri.Host.StartsWith("www.", StringComparison.Ordinal) ? uri.Host[4..] : uri.Host;

    private static QuoteToJudge? Check(
        LabelFacts label,
        Claim claim,
        Evidence evidence,
        IReadOnlyList<(List<string> Addresses, SourcePage Page)> opened
    )
    {
        var (address, quote) = evidence;
        if (
            address.Length > AddressMaximumLength
            || !Uri.TryCreate(address, UriKind.Absolute, out var uri)
            || uri.Scheme != Uri.UriSchemeHttps
            || quote.Length > QuoteMaximumLength
            || quote.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length
                > QuoteMaximumWords
            || !ShowsTheNumber(label, claim, quote)
        )
        {
            return null;
        }

        var host = HostOf(uri);
        if (
            SourceSites.IsBlocked(host)
            || (
                SourceSites.IsWikipedia(host)
                && claim.Field
                    is not (LookupField.Producer or LookupField.Country or LookupField.Region)
            )
        )
        {
            return null;
        }

        var wanted = HostOf(uri) + uri.AbsolutePath.TrimEnd('/');
        foreach (
            var (_, page) in opened.Where(one =>
                one.Addresses.Contains(wanted, StringComparer.Ordinal)
            )
        )
        {
            if (
                page.Find(quote) is { } place
                && !page.IsByReader(place)
                && !(
                    label.AlcoholByVolume is { } strength
                    && BottleStrengths.StatesOnlyOtherStrengths(page, label.Name, strength)
                )
            )
            {
                return new QuoteToJudge(
                    address,
                    host,
                    page.Title,
                    page.HeadingAbove(place),
                    page.Before(place),
                    quote,
                    page.After(place)
                );
            }
        }

        return null;
    }

    private static bool ShowsTheNumber(LabelFacts label, Claim claim, string quote) =>
        (claim.Field, claim.Value) switch
        {
            (LookupField.AgeInYears, null) => label.AgeInYears is null
                && !StatedNumbers.ContainsAnAge(quote),
            (LookupField.AgeInYears or LookupField.AlcoholByVolume, { } value) =>
                StatedNumbers.FirstNumberIn(value) is { } number
                    && StatedNumbers.Shows(quote, number),
            _ => true,
        };

    private (string Value, IReadOnlyList<Evidence> Evidence)? Kept(
        ClaimToJudge claim,
        Judgement verdict,
        IReadOnlyList<string> producers
    )
    {
        bool Counts(int quote) =>
            quote >= 0
            && quote < claim.Quotes.Count
            && Allows(
                claim.Field,
                quote < verdict.Speakers.Count ? verdict.Speakers[quote] : SpeakerKind.Unclear,
                claim.Quotes[quote].Host,
                producers
            );

        var isDescription = claim.Field == LookupField.Description;
        var used = new List<int>();
        var parts = new List<string>();
        foreach (var (part, saying) in claim.Parts.Zip(verdict.Parts))
        {
            var counting = saying.Where(Counts).Distinct().ToList();
            if (
                counting.Count == 0
                || (isDescription && counting.Count != saying.Distinct().Count())
            )
            {
                continue;
            }

            var added = AddedQuotes(claim, counting, used);
            if (used.Union(added).Count() > EvidenceMaximum)
            {
                continue;
            }

            used = [.. used.Union(added)];
            parts.Add(part);
        }

        if (parts.Count == 0)
        {
            return null;
        }

        var separator = isDescription ? " " : ", ";
        var value = string.Join(separator, parts);
        Evidence[] evidence =
        [
            .. used.Order()
                .Select(quote => new Evidence(
                    claim.Quotes[quote].Address,
                    claim.Quotes[quote].Quote
                )),
        ];
        return isDescription && !NumbersAreProven(value, evidence) ? null : (value, evidence);
    }

    private static IEnumerable<int> AddedQuotes(
        ClaimToJudge claim,
        List<int> counting,
        List<int> used
    ) =>
        (claim.Field, claim.Parts.Count) switch
        {
            (LookupField.Description, _) => counting,
            (_, 1) => counting.Take(EvidenceMaximum),
            _ => counting.Exists(used.Contains) ? [] : counting.Take(1),
        };

    private bool NumbersAreProven(string text, Evidence[] evidence)
    {
        var proven = evidence
            .Select(one => one.Quote)
            .Append(label.Name)
            .SelectMany(StatedNumbers.NumbersIn)
            .ToHashSet();
        return StatedNumbers.NumbersIn(text).All(proven.Contains);
    }

    private static bool Allows(
        LookupField field,
        SpeakerKind speaker,
        string host,
        IReadOnlyList<string> producers
    )
    {
        var counted =
            speaker == SpeakerKind.Producer && !SourceSites.LooksLikeTheHostOf(host, producers)
                ? SpeakerKind.Editorial
                : speaker;
        var isFact = !IsTaste(field);
        return (counted == SpeakerKind.Producer)
            || (counted == SpeakerKind.Catalogue && isFact)
            || (
                counted == SpeakerKind.Editorial
                && (isFact || SourceSites.PublishesTastingNotes(host))
            );
    }

    [GeneratedRegex(@"(?<=[a-zäöüß0-9)]{3}[.!?])\s+(?=[A-ZÄÖÜ„""])", RegexOptions.None, 1000)]
    private static partial Regex SentenceEnds();

    // Only before a unit, as a batch or version number keeps its point.
    [GeneratedRegex(
        @"(?<=(?<![\d.])\d+)\.(?=\d{1,2}\s*(?:%|vol|jahr|monat|liter|c?l\b))",
        RegexOptions.IgnoreCase,
        1000
    )]
    private static partial Regex DecimalPoints();

    private sealed record CheckedClaim(string? Value, ClaimToJudge ToJudge);
}
