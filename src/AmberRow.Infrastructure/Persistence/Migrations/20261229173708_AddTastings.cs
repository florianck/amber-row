using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AmberRow.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTastings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "tastings",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    cabinet_id = table.Column<Guid>(type: "uuid", nullable: false),
                    title = table.Column<string>(
                        type: "character varying(80)",
                        maxLength: 80,
                        nullable: false
                    ),
                    thread = table.Column<string>(
                        type: "character varying(500)",
                        maxLength: 500,
                        nullable: true
                    ),
                    tasters = table.Column<int>(type: "integer", nullable: false),
                    created_at = table.Column<DateTimeOffset>(
                        type: "timestamp with time zone",
                        nullable: false
                    ),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tastings", x => x.id);
                }
            );

            migrationBuilder.CreateTable(
                name: "drams",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    position = table.Column<int>(type: "integer", nullable: false),
                    bottle_id = table.Column<Guid>(type: "uuid", nullable: true),
                    name = table.Column<string>(
                        type: "character varying(100)",
                        maxLength: 100,
                        nullable: false
                    ),
                    producer = table.Column<string>(
                        type: "character varying(100)",
                        maxLength: 100,
                        nullable: true
                    ),
                    style = table.Column<string>(
                        type: "character varying(60)",
                        maxLength: 60,
                        nullable: true
                    ),
                    country = table.Column<string>(
                        type: "character varying(2)",
                        maxLength: 2,
                        nullable: true
                    ),
                    region = table.Column<string>(
                        type: "character varying(60)",
                        maxLength: 60,
                        nullable: true
                    ),
                    age_in_years = table.Column<int>(type: "integer", nullable: true),
                    alcohol_by_volume = table.Column<decimal>(
                        type: "numeric(4,1)",
                        precision: 4,
                        scale: 1,
                        nullable: true
                    ),
                    smoke = table.Column<string>(
                        type: "character varying(20)",
                        maxLength: 20,
                        nullable: true
                    ),
                    richness = table.Column<string>(
                        type: "character varying(20)",
                        maxLength: 20,
                        nullable: true
                    ),
                    story = table.Column<string>(
                        type: "character varying(2000)",
                        maxLength: 2000,
                        nullable: true
                    ),
                    nose = table.Column<string>(
                        type: "character varying(500)",
                        maxLength: 500,
                        nullable: true
                    ),
                    palate = table.Column<string>(
                        type: "character varying(500)",
                        maxLength: 500,
                        nullable: true
                    ),
                    finish = table.Column<string>(
                        type: "character varying(500)",
                        maxLength: 500,
                        nullable: true
                    ),
                    tasting_id = table.Column<Guid>(type: "uuid", nullable: false),
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_drams", x => x.id);
                    table.ForeignKey(
                        name: "fk_drams_tastings_tasting_id",
                        column: x => x.tasting_id,
                        principalTable: "tastings",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade
                    );
                }
            );

            migrationBuilder.CreateIndex(
                name: "ix_drams_bottle_id",
                table: "drams",
                column: "bottle_id"
            );

            migrationBuilder.CreateIndex(
                name: "ix_drams_tasting_id",
                table: "drams",
                column: "tasting_id"
            );

            migrationBuilder.CreateIndex(
                name: "ix_tastings_cabinet_id",
                table: "tastings",
                column: "cabinet_id"
            );

            // The Tastings model does not relate a Dram to a Bottle, another feature's entity, so this key exists only in
            // the database. A Dram outlives its Bottle and keeps its own copy.
            migrationBuilder.AddForeignKey(
                name: "fk_drams_bottles_bottle_id",
                table: "drams",
                column: "bottle_id",
                principalTable: "bottles",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull
            );

            // The Tastings feature removes a Cabinet's Tastings itself, so this key does not cascade. It is checked at commit:
            // the reactions to one event run in no guaranteed order.
            migrationBuilder.Sql(
                """
                ALTER TABLE tastings
                    ADD CONSTRAINT fk_tastings_cabinets_cabinet_id FOREIGN KEY (cabinet_id)
                    REFERENCES cabinets (id) DEFERRABLE INITIALLY DEFERRED
                """
            );
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "drams");

            migrationBuilder.DropTable(name: "tastings");
        }
    }
}
