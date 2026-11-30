using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAutofillAllowances : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "autofill_allowances",
                columns: table => new
                {
                    owner_id = table.Column<Guid>(type: "uuid", nullable: false),
                    month = table.Column<DateOnly>(type: "date", nullable: false),
                    used = table.Column<int>(type: "integer", nullable: false),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_autofill_allowances", x => new { x.owner_id, x.month });
                }
            );

            // EF Core cannot relate the converted OwnerId column to Identity's Guid key, so this key exists only in the
            // database. It does not cascade: the Autofill feature removes an Owner's Allowances when the Owner is deleted.
            migrationBuilder.AddForeignKey(
                name: "fk_autofill_allowances_owners_owner_id",
                table: "autofill_allowances",
                column: "owner_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "autofill_allowances");
        }
    }
}
