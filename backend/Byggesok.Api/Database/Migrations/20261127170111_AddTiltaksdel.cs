using System;
using Microsoft.EntityFrameworkCore.Migrations;
using NetTopologySuite.Geometries;

#nullable disable

namespace Byggesok.Api.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddTiltaksdel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Tiltaksdeler",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProsjektId = table.Column<Guid>(type: "uuid", nullable: false),
                    Tiltakstype = table.Column<string>(type: "text", nullable: false),
                    Navn = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Beskrivelse = table.Column<string>(type: "text", nullable: true),
                    Geometri = table.Column<Geometry>(type: "geometry(Geometry, 25832)", nullable: false),
                    Opprettet = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Endret = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Tiltaksdeler", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Tiltaksdeler_Prosjekter_ProsjektId",
                        column: x => x.ProsjektId,
                        principalTable: "Prosjekter",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Tiltaksdeler_ProsjektId",
                table: "Tiltaksdeler",
                column: "ProsjektId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Tiltaksdeler");
        }
    }
}
