namespace ChoDoCu.Domain.Models;

/// <summary>Tổng hợp giao dịch thanh toán thành công trong một tháng.</summary>
public sealed record DichVuDoanhThuThangThongKe(int Thang, decimal DoanhThu, int LuotMua);
