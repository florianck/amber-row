namespace AmberRow.Application;

using AmberRow.Domain.Auth.Events;
using AmberRow.Domain.Cabinets.Events;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

public static class ApplicationServices
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.AddScoped<Auth.Auth>();
        services.AddScoped<Cabinets.Cabinets>();
        services.AddScoped<
            IInTransactionHandler<OwnerDeleted>,
            Cabinets.EndTheMembershipsOfADeletedOwner
        >();
        services.AddScoped<
            IInTransactionHandler<InvitationAccepted>,
            Cabinets.AddTheAccepterAsMember
        >();
        services.AddScoped<
            IInTransactionHandler<MembershipEnded>,
            Auth.WithdrawTheCabinetInvitationsOfAnEndedMembership
        >();
        services.AddScoped<
            IInTransactionHandler<CabinetDeleted>,
            Auth.WithdrawTheCabinetInvitationsOfADeletedCabinet
        >();
        services.AddScoped<Bottles.Bottles>();
        services.AddScoped<
            IInTransactionHandler<CabinetDeleted>,
            Bottles.RemoveTheBottlesOfADeletedCabinet
        >();
        services.AddScoped<Autofill.Autofill>();
        services.AddScoped<
            IInTransactionHandler<OwnerDeleted>,
            Autofill.RemoveTheAllowancesOfADeletedOwner
        >();
        services.AddScoped<Tastings.Tastings>();
        services.AddScoped<
            IInTransactionHandler<OwnerDeleted>,
            Tastings.RemoveTheTastingAllowancesOfADeletedOwner
        >();
        services.AddScoped<
            IInTransactionHandler<CabinetDeleted>,
            Tastings.RemoveTheTastingsOfADeletedCabinet
        >();
        services.AddScoped<Menus.Menus>();
        services.AddScoped<Status.Status>();
        services.AddScoped<ErrorReporting.ErrorReporting>();
        return services;
    }
}
