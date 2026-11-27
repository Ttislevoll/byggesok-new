using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Byggesok.Api.Database.Migrations
{
    /// <inheritdoc />
    public partial class OptionalKommunenummer : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Kommunenummer",
                table: "Prosjekter",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Kommunenummer",
                table: "Prosjekter",
                type: "text",
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);
        }
    }
}
