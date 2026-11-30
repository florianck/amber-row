namespace AmberRow.Domain.Bottles;

using AmberRow.Domain.Auth;
using AmberRow.Domain.Cabinets;

public sealed class Bottle
{
    public const int NameMaximumLength = 100;
    public const int ProducerMaximumLength = 100;
    public const int StyleMaximumLength = 60;
    public const int RegionMaximumLength = 60;
    public const int PrivateNoteMaximumLength = 1000;
    public const int MaximumAgeInYears = 100;
    public const decimal MaximumAlcoholByVolume = 100;
    public const int MaximumVolumeInMillilitres = 10_000;

    private readonly List<BottleTexts> texts = [];

    private Bottle(
        BottleId id,
        OwnerId owner,
        CabinetId cabinet,
        string name,
        SpiritCategory spiritCategory,
        LanguageTag sourceLanguage
    )
    {
        Id = id;
        Owner = owner;
        Cabinet = cabinet;
        Name = name;
        SpiritCategory = spiritCategory;
        SourceLanguage = sourceLanguage;
    }

    public BottleId Id { get; private set; }

    public OwnerId Owner { get; private set; }

    public CabinetId Cabinet { get; private set; }

    public string Name { get; private set; }

    public string? Producer { get; private set; }

    public SpiritCategory SpiritCategory { get; private set; }

    public string? Style { get; private set; }

    public CountryCode? Country { get; private set; }

    public string? Region { get; private set; }

    public int? AgeInYears { get; private set; }

    public decimal? AlcoholByVolume { get; private set; }

    public int? VolumeInMillilitres { get; private set; }

    public string? PrivateNote { get; private set; }

    public PhotoKey? Photo { get; private set; }

    public bool IsOffMenu { get; private set; }

    public bool IsFinished { get; private set; }

    public bool IsOnMenu => !IsOffMenu && !IsFinished;

    public LanguageTag SourceLanguage { get; private set; }

    public IReadOnlyList<BottleTexts> Texts => texts;

    public static Result<Bottle> Add(
        OwnerId owner,
        CabinetId cabinet,
        OwnerId? ownerOfCabinet,
        BottleDraft draft
    )
    {
        if (ownerOfCabinet != owner)
        {
            return BottlesErrors.CabinetNotFound;
        }

        if (Problem(draft) is { } problem)
        {
            return problem;
        }

        if (CountryOf(draft.Country).IsFailure(out var unknownCountry, out var country))
        {
            return unknownCountry;
        }

        if (PhotoOf(draft.Photo).IsFailure(out var invalidPhoto, out var photo))
        {
            return invalidPhoto;
        }

        if (TextsOf(draft.Texts).IsFailure(out var invalidTexts, out var typedTexts))
        {
            return invalidTexts;
        }

        var bottle = new Bottle(
            BottleId.NewRandom(),
            owner,
            cabinet,
            draft.Name.Trim(),
            draft.SpiritCategory.GetValueOrDefault(),
            LanguageTag.SourceLanguage
        )
        {
            Producer = Typed.Text(draft.Producer),
            Style = Typed.Text(draft.Style),
            Country = country.Code,
            Region = Typed.Text(draft.Region),
            AgeInYears = draft.AgeInYears,
            AlcoholByVolume = draft.AlcoholByVolume,
            VolumeInMillilitres = draft.VolumeInMillilitres,
            PrivateNote = Typed.Text(draft.PrivateNote),
            Photo = photo.Key,
            IsOffMenu = false,
            IsFinished = false,
        };
        bottle.texts.AddRange(typedTexts);
        return bottle;
    }

    public Result ReplacePhoto(string key)
    {
        if (PhotoKey.Parse(key).IsFailure(out var invalid, out var photo))
        {
            return invalid;
        }

        Photo = photo;
        return Result.Success;
    }

    public BottleTexts TextsIn(LanguageTag language) =>
        texts.Find(entry => entry.Language == language)
        ?? texts.Find(entry => entry.Language == language.Primary)
        ?? texts.Single(entry => entry.Language == SourceLanguage);

    private static Error? Problem(BottleDraft draft) =>
        new[]
        {
            NameProblem(Typed.Text(draft.Name)),
            draft.SpiritCategory is { } category && Enum.IsDefined(category)
                ? null
                : BottlesErrors.SpiritCategoryRequired,
            TooLong(draft.Producer, ProducerMaximumLength, BottlesErrors.ProducerTooLong),
            TooLong(draft.Style, StyleMaximumLength, BottlesErrors.StyleTooLong),
            TooLong(draft.Region, RegionMaximumLength, BottlesErrors.RegionTooLong),
            OutOfRange(draft.AgeInYears, MaximumAgeInYears, BottlesErrors.AgeInvalid),
            AlcoholProblem(draft.AlcoholByVolume),
            OutOfRange(
                draft.VolumeInMillilitres,
                MaximumVolumeInMillilitres,
                BottlesErrors.VolumeInvalid
            ),
            TooLong(draft.PrivateNote, PrivateNoteMaximumLength, BottlesErrors.NoteTooLong),
        }.FirstOrDefault(problem => problem is not null);

    private static Error? NameProblem(string? name) =>
        name switch
        {
            null => BottlesErrors.NameRequired,
            { Length: > NameMaximumLength } => BottlesErrors.NameTooLong,
            _ => null,
        };

    private static Error? TooLong(string? typed, int maximumLength, Error tooLong) =>
        Typed.IsLongerThan(Typed.Text(typed), maximumLength) ? tooLong : null;

    private static Error? OutOfRange(int? number, int maximum, Error invalid) =>
        number is null || (number >= 1 && number <= maximum) ? null : invalid;

    private static Error? AlcoholProblem(decimal? alcohol) =>
        alcohol is null
        || (alcohol >= 0 && alcohol <= MaximumAlcoholByVolume && alcohol * 10 % 1 == 0)
            ? null
            : BottlesErrors.AlcoholInvalid;

    private static Result<OptionalCountry> CountryOf(string? typed) =>
        Typed.Text(typed) is { } country
            ? CountryCode
                .Create(country)
                .Match<Result<OptionalCountry>>(
                    code => new OptionalCountry(code),
                    unknown => unknown
                )
            : new OptionalCountry(Code: null);

    private sealed record OptionalCountry(CountryCode? Code);

    private static Result<OptionalPhoto> PhotoOf(string? key) =>
        key is null
            ? new OptionalPhoto(Key: null)
            : PhotoKey
                .Parse(key)
                .Match<Result<OptionalPhoto>>(
                    parsed => new OptionalPhoto(parsed),
                    invalid => invalid
                );

    private sealed record OptionalPhoto(PhotoKey? Key);

    private static Result<IReadOnlyList<BottleTexts>> TextsOf(IReadOnlyList<LanguageTexts> typed)
    {
        var created = new List<BottleTexts>();
        foreach (var entry in typed)
        {
            if (BottleTexts.Create(entry).IsFailure(out var invalid, out var texts))
            {
                return invalid;
            }

            if (created.Exists(earlier => earlier.Language == texts.Language))
            {
                return BottlesErrors.LanguageRepeated;
            }

            created.Add(texts);
        }

        if (!created.Exists(entry => entry.Language == LanguageTag.SourceLanguage))
        {
            created.Insert(0, BottleTexts.Empty(LanguageTag.SourceLanguage));
        }

        return created;
    }
}
