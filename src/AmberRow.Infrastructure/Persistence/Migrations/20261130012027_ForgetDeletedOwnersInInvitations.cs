using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ForgetDeletedOwnersInInvitations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<Guid>(
                name: "sender_id",
                table: "invitations",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid"
            );

            // As in AddInvitations, these keys exist only in the database. An accepted Invitation outlives its sender.
            migrationBuilder.DropForeignKey(
                name: "fk_invitations_owners_sender_id",
                table: "invitations"
            );

            migrationBuilder.AddForeignKey(
                name: "fk_invitations_owners_sender_id",
                table: "invitations",
                column: "sender_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_invitations_owners_sender_id",
                table: "invitations"
            );

            migrationBuilder.Sql("DELETE FROM invitations WHERE sender_id IS NULL");

            migrationBuilder.AlterColumn<Guid>(
                name: "sender_id",
                table: "invitations",
                type: "uuid",
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true
            );

            migrationBuilder.AddForeignKey(
                name: "fk_invitations_owners_sender_id",
                table: "invitations",
                column: "sender_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade
            );
        }
    }
}
