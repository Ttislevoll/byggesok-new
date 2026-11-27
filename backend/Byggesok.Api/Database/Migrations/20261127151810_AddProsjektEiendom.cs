using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;
using NetTopologySuite.Geometries;

#nullable disable

namespace Byggesok.Api.Database.Migrations
{
    /// <inheritdoc />
    public partial class AddProsjektEiendom : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Kommunenavn",
                table: "Prosjekter",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ProsjektEiendommer",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProsjektId = table.Column<Guid>(type: "uuid", nullable: false),
                    Kommunenummer = table.Column<string>(type: "text", nullable: false),
                    Gnr = table.Column<int>(type: "integer", nullable: false),
                    Bnr = table.Column<int>(type: "integer", nullable: false),
                    Festenr = table.Column<int>(type: "integer", nullable: false),
                    Adresser = table.Column<List<string>>(type: "text[]", nullable: false),
                    Kilde = table.Column<string>(type: "text", nullable: false),
                    LagtTil = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProsjektEiendommer", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ProsjektEiendommer_Prosjekter_ProsjektId",
                        column: x => x.ProsjektId,
                        principalTable: "Prosjekter",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Teigkopier",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProsjektEiendomId = table.Column<Guid>(type: "uuid", nullable: false),
                    Geometri = table.Column<Polygon>(type: "geometry(Polygon, 25832)", nullable: false),
                    Hentet = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    Kilde = table.Column<string>(type: "text", nullable: false),
                    LokalId = table.Column<long>(type: "bigint", nullable: false),
                    Nøyaktighetsklasse = table.Column<string>(type: "text", nullable: true),
                    KildeOppdatert = table.Column<DateOnly>(type: "date", nullable: true),
                    FlereMatrikkelenheter = table.Column<bool>(type: "boolean", nullable: false),
                    UregistrertJordsameie = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Teigkopier", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Teigkopier_ProsjektEiendommer_ProsjektEiendomId",
                        column: x => x.ProsjektEiendomId,
                        principalTable: "ProsjektEiendommer",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ProsjektEiendommer_ProsjektId_Kommunenummer_Gnr_Bnr_Festenr",
                table: "ProsjektEiendommer",
                columns: new[] { "ProsjektId", "Kommunenummer", "Gnr", "Bnr", "Festenr" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Teigkopier_ProsjektEiendomId",
                table: "Teigkopier",
                column: "ProsjektEiendomId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Teigkopier");

            migrationBuilder.DropTable(
                name: "ProsjektEiendommer");

            migrationBuilder.DropColumn(
                name: "Kommunenavn",
                table: "Prosjekter");
        }
    }
}
