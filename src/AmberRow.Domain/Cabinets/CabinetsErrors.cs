namespace AmberRow.Domain.Cabinets;

public static class CabinetsErrors
{
    public static readonly Error NameRequired = new("cabinets.name-required", ErrorKind.Invalid);

    public static readonly Error NameTooLong = new("cabinets.name-too-long", ErrorKind.Invalid);

    public static readonly Error LastMember = new("cabinets.last-member", ErrorKind.Conflict);

    public static readonly Error NotFound = new("cabinets.not-found", ErrorKind.NotFound);
}
