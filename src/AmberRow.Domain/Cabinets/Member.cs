namespace AmberRow.Domain.Cabinets;

using AmberRow.Domain.Auth;

public sealed class Member
{
    internal Member(OwnerId owner)
    {
        Owner = owner;
    }

    public OwnerId Owner { get; private set; }
}
