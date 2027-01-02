namespace AmberRow.Domain.Bottles;

using AmberRow.Domain.Cabinets;

public sealed partial class Bottle
{
    public const int NameMaximumLength = 100;
    public const int ProducerMaximumLength = 100;
    public const int StyleMaximumLength = 60;
    public const int RegionMaximumLength = 60;
    public const int PrivateNoteMaximumLength = 1000;
    public const int MaximumAgeInYears = 100;
    public const decimal MaximumAlcoholByVolume = 100;
    public const int MaximumVolumeInMillilitres = 10_000;
    public const int MaximumStock = 99;
    private readonly List<BottleTexts> texts = [];
    private readonly List<FurtherPhoto> furtherPhotos = [];

    private Bottle(
        BottleId id,
        CabinetId cabinet,
        string name,
        SpiritCategory spiritCategory,
        LanguageTag sourceLanguage
    )
    {
        Id = id;
        Cabinet = cabinet;
        Name = name;
        SpiritCategory = spiritCategory;
        SourceLanguage = sourceLanguage;
    }

    public BottleId Id { get; private set; }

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

    public PhotoKey? MainPhoto { get; private set; }

    public IReadOnlyList<FurtherPhoto> FurtherPhotos => furtherPhotos;

    public IReadOnlyList<PhotoKey> Photos =>
        MainPhoto is null
            ? []
            :
            [
                MainPhoto,
                .. furtherPhotos.OrderBy(photo => photo.Position).Select(photo => photo.Key),
            ];

    public int Stock { get; private set; } = 1;

    public bool IsOffMenu { get; private set; }

    public bool IsFinished { get; private set; }

    public bool IsOnMenu => !IsOffMenu && !IsFinished;

    public LanguageTag SourceLanguage { get; private set; }

    public IReadOnlyList<BottleTexts> Texts => texts;

    public static Result<Bottle> Add(
        CabinetId cabinet,
        bool addedByAMember,
        BottleDraft draft,
        IReadOnlyCollection<PhotoKey> storedPhotos
    )
    {
        if (OpenedByAMember(addedByAMember).IsFailure(out var notAMember))
        {
            return notAMember;
        }

        if (Validated(draft).IsFailure(out var invalid, out var valid))
        {
            return invalid;
        }

        var bottle = new Bottle(
            BottleId.NewRandom(),
            cabinet,
            valid.Name,
            valid.SpiritCategory,
            LanguageTag.SourceLanguage
        )
        {
            IsOffMenu = false,
            IsFinished = false,
        };
        if (bottle.AddPhotos(draft, storedPhotos).IsFailure(out var refusedPhoto))
        {
            return refusedPhoto;
        }

        bottle.Take(valid);
        if (!bottle.texts.Exists(entry => entry.Language == LanguageTag.SourceLanguage))
        {
            bottle.texts.Insert(0, BottleTexts.Empty(LanguageTag.SourceLanguage));
        }

        bottle.Prove(before: null, draft.Receipts);

        return bottle;
    }

    public Result Change(BottleChanges changes, bool movedByAMemberOfTheTarget)
    {
        CheckedDraft? correction = null;
        if (changes.Draft is { } draft)
        {
            if (Validated(draft).IsFailure(out var invalid, out var valid))
            {
                return invalid;
            }

            correction = valid;
        }

        var stock = correction is null ? Stock : correction.Stock;
        if (changes.OpenNext)
        {
            if (stock == 1)
            {
                return BottlesErrors.NoNextBottle;
            }

            stock--;
        }

        var finished = changes.Finished ?? IsFinished;
        if (finished && stock > 1)
        {
            return BottlesErrors.NextBottleLeft;
        }

        if (
            changes.Cabinet is { } cabinet
            && MoveTo(cabinet, movedByAMemberOfTheTarget).IsFailure(out var refusedMove)
        )
        {
            return refusedMove;
        }

        if (correction is not null)
        {
            var before = ProvableValues();
            Name = correction.Name;
            SpiritCategory = correction.SpiritCategory;
            Take(correction);
            Prove(before, correction.Draft.Receipts);
        }

        Stock = stock;
        IsOffMenu = changes.OffMenu ?? IsOffMenu;
        IsFinished = finished;
        return Result.Success;
    }

    public static Result OpenedByAMember(bool isMember) =>
        isMember ? Result.Success : BottlesErrors.CabinetNotFound;

    public Result MoveTo(CabinetId cabinet, bool movedByAMemberOfTheTarget)
    {
        if (OpenedByAMember(movedByAMemberOfTheTarget).IsFailure(out var notAMember))
        {
            return notAMember;
        }

        Cabinet = cabinet;
        return Result.Success;
    }

    public Result AddPhoto(PhotoKey photo, bool isStored)
    {
        if (Photos.Contains(photo))
        {
            return PhotoErrors.KeyReused;
        }

        if (Photos.Count == Photo.MaximumPerBottle)
        {
            return BottlesErrors.TooManyPhotos;
        }

        if (!isStored)
        {
            return PhotoErrors.NotFound;
        }

        if (MainPhoto is null)
        {
            MainPhoto = photo;
        }
        else
        {
            furtherPhotos.Add(FurtherPhoto.After(furtherPhotos, photo));
        }

        return Result.Success;
    }

    private Result AddPhotos(BottleDraft draft, IReadOnlyCollection<PhotoKey> storedPhotos)
    {
        var photos = draft.Photos.ToList();
        if (draft.MainPhoto is { } main && !photos.Remove(main))
        {
            return PhotoErrors.NotFound;
        }

        if (draft.MainPhoto is not null)
        {
            photos.Insert(0, draft.MainPhoto);
        }

        foreach (var photo in photos)
        {
            if (AddPhoto(photo, storedPhotos.Contains(photo)).IsFailure(out var refused))
            {
                return refused;
            }
        }

        return Result.Success;
    }

    public Result RemovePhoto(PhotoKey photo)
    {
        if (photo == MainPhoto)
        {
            var promoted = FurtherPhotos.OrderBy(further => further.Position).FirstOrDefault();
            MainPhoto = promoted?.Key;
            if (promoted is not null)
            {
                furtherPhotos.Remove(promoted);
            }

            return Result.Success;
        }

        return furtherPhotos.RemoveAll(further => further.Key == photo) == 0
            ? PhotoErrors.NotFound
            : Result.Success;
    }

    public Result MarkAsMainPhoto(PhotoKey photo)
    {
        if (photo == MainPhoto)
        {
            return Result.Success;
        }

        if (
            MainPhoto is not { } demoted
            || furtherPhotos.Find(further => further.Key == photo) is not { } starred
        )
        {
            return PhotoErrors.NotFound;
        }

        furtherPhotos.Remove(starred);
        furtherPhotos.Add(FurtherPhoto.Before(furtherPhotos, demoted));
        MainPhoto = photo;
        return Result.Success;
    }

    public Result ReplacePhoto(PhotoKey photo, PhotoKey replacement, bool replacementIsStored)
    {
        if (!Photos.Contains(photo))
        {
            return PhotoErrors.NotFound;
        }

        if (Photos.Contains(replacement))
        {
            return PhotoErrors.KeyReused;
        }

        if (!replacementIsStored)
        {
            return PhotoErrors.NotFound;
        }

        if (photo == MainPhoto)
        {
            MainPhoto = replacement;
        }
        else
        {
            var replaced = furtherPhotos.FindIndex(further => further.Key == photo);
            furtherPhotos[replaced] = furtherPhotos[replaced].ReplacedBy(replacement);
        }

        return Result.Success;
    }

    public BottleTexts TextsIn(LanguageTag language) =>
        Translations.In(texts, entry => entry.Language, language, SourceLanguage);

    private void Take(CheckedDraft valid)
    {
        Producer = Typed.Text(valid.Draft.Producer);
        Style = Typed.Text(valid.Draft.Style);
        Country = valid.Country;
        Region = Typed.Text(valid.Draft.Region);
        AgeInYears = valid.Draft.AgeInYears;
        AlcoholByVolume = valid.Draft.AlcoholByVolume;
        VolumeInMillilitres = valid.Draft.VolumeInMillilitres;
        PrivateNote = Typed.Text(valid.Draft.PrivateNote);
        Stock = valid.Stock;
        foreach (var entry in valid.Texts)
        {
            if (texts.Find(existing => existing.Language == entry.Language) is { } existing)
            {
                existing.Replace(entry);
            }
            else
            {
                texts.Add(entry);
            }
        }
    }

    private static Result<CheckedDraft> Validated(BottleDraft draft)
    {
        if (Problem(draft) is { } problem)
        {
            return problem;
        }

        if (CountryOf(draft.Country).IsFailure(out var unknownCountry, out var country))
        {
            return unknownCountry;
        }

        if (TextsOf(draft.Texts).IsFailure(out var invalidTexts, out var typedTexts))
        {
            return invalidTexts;
        }

        var valid = new CheckedDraft(draft, country.Code, typedTexts);
        return valid;
    }

    private sealed record CheckedDraft(
        BottleDraft Draft,
        CountryCode? Country,
        IReadOnlyList<BottleTexts> Texts
    )
    {
        public string Name => Draft.Name.Trim();

        public SpiritCategory SpiritCategory => Draft.SpiritCategory.GetValueOrDefault();

        public int Stock => Draft.Stock ?? 1;
    }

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
            OutOfRange(draft.Stock, MaximumStock, BottlesErrors.StockInvalid),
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

        return created;
    }
}
