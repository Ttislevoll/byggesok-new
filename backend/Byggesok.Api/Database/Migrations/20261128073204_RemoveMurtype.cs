using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Byggesok.Api.Database.Migrations
{
    /// <inheritdoc />
    public partial class RemoveMurtype : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Murtype",
                table: "Tiltaksdeler");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Murtype",
                table: "Tiltaksdeler",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);
        }
    }
}
