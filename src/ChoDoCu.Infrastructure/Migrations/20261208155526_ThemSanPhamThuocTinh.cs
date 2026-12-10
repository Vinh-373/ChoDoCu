using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ChoDoCu.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ThemSanPhamThuocTinh : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "sanPhamThuocTinh",
                columns: table => new
                {
                    idSanPham = table.Column<int>(type: "int", nullable: false),
                    idThuocTinh = table.Column<int>(type: "int", nullable: false),
                    giaTri = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_sanPhamThuocTinh", x => new { x.idSanPham, x.idThuocTinh });
                    table.ForeignKey(
                        name: "FK_sanPhamThuocTinh_sanPham_idSanPham",
                        column: x => x.idSanPham,
                        principalTable: "sanPham",
                        principalColumn: "idSanPham",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_sanPhamThuocTinh_thuocTinh_idThuocTinh",
                        column: x => x.idThuocTinh,
                        principalTable: "thuocTinh",
                        principalColumn: "idThuocTinh",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_sanPhamThuocTinh_idThuocTinh",
                table: "sanPhamThuocTinh",
                column: "idThuocTinh");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "sanPhamThuocTinh");
        }
    }
}
