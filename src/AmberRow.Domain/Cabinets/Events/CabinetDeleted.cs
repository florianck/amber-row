namespace AmberRow.Domain.Cabinets.Events;

public sealed record CabinetDeleted(CabinetId Cabinet) : IDomainEvent
{
    string IDomainEvent.Name => "cabinets.cabinet-deleted";
}
