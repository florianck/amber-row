namespace AmberRow.Domain.Autofill;

internal sealed class Editions
{
    private readonly HashSet<decimal>? shared;

    private Editions(HashSet<decimal>? strengths)
    {
        shared = strengths;
    }

    public static Editions None { get; } = new(strengths: null);

    public bool Disagree => shared is { Count: 0 };

    public static Editions Of(IEnumerable<SourcePage> pages, string name)
    {
        HashSet<decimal>? common = null;
        foreach (var page in pages)
        {
            var own = BottleStrengths.Own(page, name).ToHashSet();
            if (own.Count == 0)
            {
                continue;
            }

            if (common is null)
            {
                common = own;
            }
            else
            {
                common.IntersectWith(own);
            }
        }

        return new Editions(common);
    }

    public bool Allows(decimal strength) =>
        shared is null || (shared.Count == 1 && shared.Contains(strength));
}
