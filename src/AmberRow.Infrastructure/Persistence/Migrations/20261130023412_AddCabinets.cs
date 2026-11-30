using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCabinets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "cabinets",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    owner_id = table.Column<Guid>(type: "uuid", nullable: false),
                    name = table.Column<string>(
                        type: "character varying(40)",
                        maxLength: 40,
                        nullable: false
                    ),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cabinets", x => x.id);
                }
            );

            migrationBuilder.CreateIndex(
                name: "ix_cabinets_owner_id",
                table: "cabinets",
                column: "owner_id"
            );

            // EF Core cannot relate the converted OwnerId column to Identity's Guid key, so this key exists only in the
            // database. It does not cascade: the Cabinets feature removes an Owner's Cabinets when the Owner is deleted.
            migrationBuilder.AddForeignKey(
                name: "fk_cabinets_owners_owner_id",
                table: "cabinets",
                column: "owner_id",
                principalTable: "owners",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "cabinets");
        }
    }
}
