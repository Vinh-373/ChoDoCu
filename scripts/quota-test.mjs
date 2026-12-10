import { execFileSync } from "node:child_process";

const BASE = "http://localhost:5059/api";
const results = [];
const createdPosts = [];
const timestamp = Date.now();
const randomDigits = Math.floor(Math.random() * 100_000_000)
  .toString()
  .padStart(8, "0");
const testAccount = {
  hoTen: "Tài khoản kiểm thử lượt",
  email: `quota+${timestamp}@test.local`,
  soDienThoai: `09${randomDigits}`,
  matKhau: "Test@123",
  ngaySinh: "2000-01-01",
  gioiTinh: "Nam",
};

let testToken;
let adminToken;
let userId;
let idDanhMucLaptop;
let purchaseId;
let packageLuotDang;
let packageLuotDay;
let packageDuration;
let freeRefreshAfterReset;

class TestFailure extends Error {
  constructor(context, actual) {
    super(actual);
    this.context = context;
    this.actual = actual;
  }
}

function oneLine(value) {
  return String(value ?? "").replace(/\s+/g, " ").replace(/\|/g, "/").trim();
}

function summarize(body, text) {
  if (body && typeof body === "object") {
    const message = body.message ?? body.title ?? body.error;
    if (message) return oneLine(message);
    return oneLine(JSON.stringify(body));
  }
  return oneLine(text) || "(rỗng)";
}

async function request(path, { method = "GET", token, body, form } = {}) {
  const headers = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
  } catch (error) {
    throw new TestFailure(`${method} ${path}`, error?.message ?? String(error));
  }

  const text = await response.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  return {
    method,
    path,
    status: response.status,
    body: parsed,
    text,
    message: summarize(parsed, text),
  };
}

function expectStatus(response, expected) {
  if (response.status !== expected) {
    throw new TestFailure(
      `${response.method} ${response.path}`,
      `HTTP ${response.status}; mong đợi ${expected}; response=${response.message}`,
    );
  }
}

function expect(condition, context, actual) {
  if (!condition) throw new TestFailure(context, actual);
}

async function sql(query) {
  try {
    return execFileSync(
      "docker",
      [
        "exec",
        "chodocu-sql",
        "/opt/mssql-tools18/bin/sqlcmd",
        "-S",
        "localhost",
        "-U",
        "sa",
        "-P",
        "ChoDoCu@2026",
        "-C",
        "-d",
        "ChoDoCu",
        "-h",
        "-1",
        "-W",
        "-Q",
        "SET NOCOUNT ON; " + query,
      ],
      { encoding: "utf8", maxBuffer: 1024 * 1024 },
    ).trim();
  } catch (error) {
    const output = [error.stdout, error.stderr, error.message].filter(Boolean).join(" ");
    throw new TestFailure(`SQL: ${query}`, oneLine(output));
  }
}

async function check(code, description, action) {
  try {
    const detail = await action();
    results.push({ code, passed: true });
    console.log(`[PASS] ${code} - ${description}${detail ? ` - ${oneLine(detail)}` : ""}`);
  } catch (error) {
    const context = error instanceof TestFailure ? error.context : "Script";
    const actual = error instanceof TestFailure ? error.actual : error?.stack ?? String(error);
    results.push({ code, passed: false });
    console.log(`[FAIL] ${code} - ${description} - (${oneLine(context)}; ${oneLine(actual)})`);
  }
}

async function login(email, matKhau) {
  const response = await request("/auth/dang-nhap", {
    method: "POST",
    body: { email, matKhau },
  });
  expectStatus(response, 200);
  expect(Boolean(response.body?.token), "POST /auth/dang-nhap", `không có token: ${response.message}`);
  return response.body.token;
}

async function getMe() {
  const response = await request("/nguoi-dung/me", { token: testToken });
  expectStatus(response, 200);
  return response.body;
}

async function uploadAnh() {
  const base64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "image/png" }), "quota-test.png");
  const response = await request("/bai-dang/tep", {
    method: "POST",
    token: testToken,
    form,
  });
  expectStatus(response, 200);
  expect(Boolean(response.body?.duongDan), "POST /bai-dang/tep", response.message);
  return response.body.duongDan;
}

function findCategory(categories, name) {
  for (const category of categories ?? []) {
    if (category.tenDanhMuc === name) return category;
    const child = findCategory(category.danhMucCons, name);
    if (child) return child;
  }
  return null;
}

async function getLaptopId() {
  if (idDanhMucLaptop) return idDanhMucLaptop;
  const response = await request("/danh-muc");
  expectStatus(response, 200);
  const laptop = findCategory(response.body, "Laptop");
  expect(Boolean(laptop?.id), "GET /danh-muc", "không tìm thấy danh mục Laptop");
  idDanhMucLaptop = laptop.id;
  return idDanhMucLaptop;
}

async function getThuocTinhs(idDanhMuc) {
  const response = await request(`/danh-muc/${idDanhMuc}/thuoc-tinh`);
  expectStatus(response, 200);
  const attributes = [...(response.body ?? [])].sort(
    (left, right) => left.thuTu - right.thuTu || left.id - right.id,
  );
  const thuocTinhs = [];

  for (const attribute of attributes) {
    if (attribute.kieuDuLieu === "So") {
      thuocTinhs.push({
        idThuocTinh: attribute.id,
        giaTri: attribute.tenThuocTinh?.includes("Năm") ? "2020" : "1000",
      });
    } else if (attribute.kieuDuLieu === "Text") {
      thuocTinhs.push({ idThuocTinh: attribute.id, giaTri: "Test" });
    } else if (attribute.kieuDuLieu === "LuaChon") {
      const selected = attribute.danhSachLuaChon?.[0];
      if (!selected && attribute.batBuoc) {
        throw new TestFailure(
          `GET /danh-muc/${idDanhMuc}/thuoc-tinh`,
          `không có lựa chọn cho thuộc tính bắt buộc "${attribute.tenThuocTinh}"`,
        );
      }
      if (selected) thuocTinhs.push({ idThuocTinh: attribute.id, giaTri: selected.giaTri });
    } else if (attribute.batBuoc) {
      throw new TestFailure(
        `GET /danh-muc/${idDanhMuc}/thuoc-tinh`,
        `kiểu dữ liệu không hỗ trợ cho thuộc tính bắt buộc "${attribute.tenThuocTinh}"`,
      );
    }
  }
  return thuocTinhs;
}

async function taoTin(tieuDe) {
  const idDanhMuc = await getLaptopId();
  const [thuocTinhs, citiesResponse] = await Promise.all([
    getThuocTinhs(idDanhMuc),
    request("/dia-chi/thanh-pho"),
  ]);
  expectStatus(citiesResponse, 200);
  const idThanhPho = citiesResponse.body?.[0]?.id;
  expect(Boolean(idThanhPho), "GET /dia-chi/thanh-pho", "không có thành phố");

  const duongDan = await uploadAnh();
  const response = await request("/bai-dang", {
    method: "POST",
    token: testToken,
    body: {
      idDanhMuc,
      tieuDe,
      moTa: `Mô tả kiểm thử lượt ${tieuDe}`,
      gia: 10_000_000,
      coThuongLuong: false,
      giaChotNhanh: false,
      idThanhPho,
      idPhuongXa: null,
      diaChiChiTiet: "Địa chỉ kiểm thử",
      soDienThoaiLienHe: testAccount.soDienThoai,
      choPhepChat: true,
      danhSachHinhAnh: [{ duongDan, laVideo: false, laAnhBia: true }],
      thuocTinhs,
    },
  });
  if (response.status === 201 && response.body?.id) createdPosts.push(response.body.id);
  return response;
}

function dateValue(value) {
  if (typeof value !== "string") return NaN;
  const hasTimezone = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);
  return Date.parse(hasTimezone ? value : `${value}+07:00`);
}

function closeTo(actualDate, expectedTime, toleranceMs = 120_000) {
  const actualTime = dateValue(actualDate);
  return Number.isFinite(actualTime) && Math.abs(actualTime - expectedTime) <= toleranceMs;
}

async function sqlPurchaseInfo() {
  const output = await sql(
    "SELECT CONCAT(idDichVu, '|', luotDang, '|', luotDay, '|', thoiGianDichVu) " +
      "FROM dichVu WHERE tenDichVu=N'Gói đẩy tin 7 ngày';",
  );
  const [id, luotDang, luotDay, duration] = output.split("|").map(Number);
  expect(
    [id, luotDang, luotDay, duration].every(Number.isFinite),
    "SQL: SELECT dịch vụ Gói đẩy tin 7 ngày",
    `kết quả không hợp lệ: ${output || "(rỗng)"}`,
  );
  return { id, luotDang, luotDay, duration };
}

await check("SETUP", "Đăng ký tài khoản test mới", async () => {
  const response = await request("/auth/dang-ky", {
    method: "POST",
    body: testAccount,
  });
  expectStatus(response, 201);
  testToken = response.body?.token;
  userId = response.body?.idNguoiDung;
  if (!testToken) testToken = await login(testAccount.email, testAccount.matKhau);
  expect(Number.isInteger(userId), "POST /auth/dang-ky", "response không có idNguoiDung");
  return `email=${testAccount.email}; idNguoiDung=${userId}`;
});

await check("ADMIN", "Đăng nhập tài khoản admin", async () => {
  adminToken = await login("admin@chodocu.local", "Admin@123");
  return "đăng nhập thành công";
});

await check("P1", "Tài khoản mới có 3 lượt đăng miễn phí, 0 lượt đẩy và chưa có gói", async () => {
  const me = await getMe();
  const quota = me?.thongTinLuot;
  expect(
    me?.luotDang === 3 && me?.luotDay === 0 && Array.isArray(quota?.goi) && quota.goi.length === 0,
    "GET /nguoi-dung/me",
    `luotDang=${me?.luotDang}; luotDay=${me?.luotDay}; goi=${JSON.stringify(quota?.goi)}`,
  );
  return "luotDang=3; luotDay=0; goi=0";
});

await check("P2", "Mua gói trong SQL và xác nhận lượt/hạn dùng qua hồ sơ", async () => {
  const service = await sqlPurchaseInfo();
  packageLuotDang = service.luotDang;
  packageLuotDay = service.luotDay;
  packageDuration = service.duration;
  const inserted = await sql(
    "DECLARE @now datetime2 = DATEADD(hour, 7, GETUTCDATE()); " +
      `INSERT INTO muaDichVu (idDichVu, idNguoiDung, ngayMua, ngayHetHan, trangThai, luotDang, luotDay, luotDangConLai, luotDayConLai) ` +
      `SELECT ${service.id}, ${userId}, @now, DATEADD(day, ${service.duration}, @now), N'ThanhCong', ${service.luotDang}, ${service.luotDay}, ${service.luotDang}, ${service.luotDay}; ` +
      "SELECT CONVERT(varchar(20), SCOPE_IDENTITY());",
  );
  purchaseId = Number(inserted);
  expect(Number.isInteger(purchaseId) && purchaseId > 0, "SQL: INSERT INTO muaDichVu", `id trả về=${inserted}`);

  const me = await getMe();
  const packages = me?.thongTinLuot?.goi;
  expect(
    me?.luotDang === 3 + service.luotDang &&
      me?.luotDay === service.luotDay &&
      Array.isArray(packages) &&
      packages.length === 1 &&
      packages[0]?.tenDichVu === "Gói đẩy tin 7 ngày" &&
      closeTo(packages[0]?.ngayHetHan, Date.now() + service.duration * 86_400_000),
    "GET /nguoi-dung/me",
    `luotDang=${me?.luotDang}; luotDay=${me?.luotDay}; goi=${JSON.stringify(packages)}`,
  );
  return `luotDang=${me.luotDang}; luotDay=${me.luotDay}; idMuaDichVu=${purchaseId}`;
});

await check("P3", "Tạo tin và admin duyệt; trừ lượt gói, giữ nguyên lượt miễn phí", async () => {
  const create = await taoTin(`Quota ${timestamp} package`);
  expectStatus(create, 201);
  const postId = create.body?.id;
  expect(Boolean(postId), "POST /bai-dang", `không có id tin: ${create.message}`);
  const approval = await request(`/bai-dang/${postId}/duyet`, {
    method: "PUT",
    token: adminToken,
  });
  expectStatus(approval, 204);
  const me = await getMe();
  expect(
    me?.luotDang === 3 + packageLuotDang - 1 &&
      me?.thongTinLuot?.luotDangMienPhi === 3 &&
      me?.luotDay === packageLuotDay,
    "GET /nguoi-dung/me",
    `luotDang=${me?.luotDang}; luotDangMienPhi=${me?.thongTinLuot?.luotDangMienPhi}; luotDay=${me?.luotDay}`,
  );
  return `tin=${postId}; luotDang=${me.luotDang}; luotDangMienPhi=3`;
});

await check("5.1", "Gói hết hạn được loại khỏi lượt khả dụng", async () => {
  const affected = await sql(
    "DECLARE @now datetime2 = DATEADD(hour, 7, GETUTCDATE()); " +
      `UPDATE muaDichVu SET ngayHetHan=DATEADD(minute, -1, @now) WHERE idMuaDichVu=${purchaseId} AND idNguoiDung=${userId}; ` +
      "SELECT CONVERT(varchar(10), @@ROWCOUNT);",
  );
  expect(Number(affected) === 1, `SQL: UPDATE muaDichVu idMuaDichVu=${purchaseId}`, `số dòng cập nhật=${affected}`);
  const me = await getMe();
  expect(
    me?.luotDang === 3 &&
      me?.luotDay === 0 &&
      Array.isArray(me?.thongTinLuot?.goi) &&
      me.thongTinLuot.goi.length === 0,
    "GET /nguoi-dung/me",
    `luotDang=${me?.luotDang}; luotDay=${me?.luotDay}; goi=${JSON.stringify(me?.thongTinLuot?.goi)}`,
  );
  return "luotDang=3; luotDay=0; goi=0";
});

await check("5.2", "Đẩy tin sau khi gói hết hạn trả lỗi hết lượt đẩy", async () => {
  const postId = createdPosts[0];
  expect(Boolean(postId), "POST /bai-dang/{id}/day-tin", "không có tin đã duyệt");
  const response = await request(`/bai-dang/${postId}/day-tin`, {
    method: "POST",
    token: testToken,
  });
  expect(
    response.status === 400 && response.message.toLocaleLowerCase("vi").includes("hết lượt đẩy"),
    `POST /bai-dang/${postId}/day-tin`,
    `HTTP ${response.status}; response=${response.message}`,
  );
  return `HTTP ${response.status}; message=${response.message}`;
});

await check("5.3", "Lịch sử hiển thị gói đã hết hạn không còn lượt", async () => {
  const response = await request("/thanh-toan/lich-su-mua-dich-vu", { token: testToken });
  expectStatus(response, 200);
  const purchases = Array.isArray(response.body) ? response.body : [];
  const purchase = purchases.find((item) => item.idMuaDichVu === purchaseId);
  expect(
    purchase?.luotDangConLai === 0 &&
      purchase?.luotDayConLai === 0 &&
      dateValue(purchase?.ngayHetHan) < Date.now(),
    "GET /thanh-toan/lich-su-mua-dich-vu",
    `gói=${JSON.stringify(purchase ?? null)}`,
  );
  return `idMuaDichVu=${purchaseId}; luotDangConLai=0; luotDayConLai=0`;
});

await check("5.4", "Database đã xóa toàn bộ lượt còn lại của gói hết hạn", async () => {
  const output = await sql(
    `SELECT CONCAT(luotDangConLai, '|', luotDayConLai) FROM muaDichVu WHERE idMuaDichVu=${purchaseId} AND idNguoiDung=${userId};`,
  );
  expect(output === "0|0", `SQL: SELECT muaDichVu idMuaDichVu=${purchaseId}`, `giá trị=${output || "(rỗng)"}`);
  return "luotDangConLai=0; luotDayConLai=0";
});

await check("6.1", "Tạo 3 tin liên tiếp thành công và hết lượt đăng", async () => {
  const statuses = [];
  for (let index = 1; index <= 3; index += 1) {
    try {
      const response = await taoTin(`Quota ${timestamp} free ${index}`);
      statuses.push(`${response.status}${response.status === 201 ? "" : `:${response.message}`}`);
    } catch (error) {
      statuses.push(`ERR:${error?.message ?? String(error)}`);
    }
  }
  const me = await getMe();
  expect(
    statuses.every((status) => status === "201") && me?.luotDang === 0,
    "POST /bai-dang x3; GET /nguoi-dung/me",
    `statuses=[${statuses.join(",")}]; luotDang=${me?.luotDang}`,
  );
  return `statuses=[${statuses.join(",")}]; luotDang=0`;
});

await check("6.2", "Tin thứ tư bị từ chối vì hết lượt đăng", async () => {
  const response = await taoTin(`Quota ${timestamp} free 4`);
  expect(
    response.status === 400 && response.message.toLocaleLowerCase("vi").includes("hết lượt đăng"),
    "POST /bai-dang",
    `HTTP ${response.status}; response=${response.message}`,
  );
  return `HTTP ${response.status}; message=${response.message}`;
});

await check("6.3", "Làm mới lượt miễn phí một lần từ mốc 31 ngày trước", async () => {
  const t0 = await sql(
    `SELECT COALESCE(CONVERT(varchar(33), ngayCapLuotMienPhi, 126), 'NULL') FROM AspNetUsers WHERE idNguoiDung=${userId};`,
  );
  expect(t0 !== "", `SQL: SELECT ngayCapLuotMienPhi idNguoiDung=${userId}`, "không có giá trị T0");
  const update = await sql(
    "SET QUOTED_IDENTIFIER ON; " +
      "DECLARE @now datetime2 = DATEADD(hour, 7, GETUTCDATE()); " +
      `UPDATE AspNetUsers SET ngayCapLuotMienPhi=DATEADD(day, -31, @now) WHERE idNguoiDung=${userId}; ` +
      "SELECT CONVERT(varchar(10), @@ROWCOUNT);",
  );
  expect(Number(update) === 1, `SQL: UPDATE AspNetUsers idNguoiDung=${userId}`, `số dòng cập nhật=${update}`);
  const expectedNext = Date.now() + 29 * 86_400_000;
  const me = await getMe();
  freeRefreshAfterReset = me?.thongTinLuot?.ngayLamMoiMienPhi;
  expect(
    me?.luotDang === 3 && closeTo(freeRefreshAfterReset, expectedNext),
    "GET /nguoi-dung/me",
    `T0=${t0}; luotDang=${me?.luotDang}; ngayLamMoiMienPhi=${freeRefreshAfterReset}; expected≈${new Date(expectedNext).toISOString()}`,
  );
  return `luotDang=3; ngayLamMoiMienPhi=${freeRefreshAfterReset}`;
});

await check("6.4", "Lần đọc hồ sơ tiếp theo không làm mới/cộng dồn thêm", async () => {
  const me = await getMe();
  const current = me?.thongTinLuot?.ngayLamMoiMienPhi;
  expect(
    me?.luotDang === 3 &&
      Number.isFinite(dateValue(current)) &&
      Math.abs(dateValue(current) - dateValue(freeRefreshAfterReset)) <= 1_000,
    "GET /nguoi-dung/me (lần 2)",
    `luotDang=${me?.luotDang}; trước=${freeRefreshAfterReset}; sau=${current}`,
  );
  return `luotDang=3; ngayLamMoiMienPhi không đổi`;
});

await check("7.1", "Từ chối tin hoàn lại một lượt đăng", async () => {
  const create = await taoTin(`Quota ${timestamp} refund`);
  expectStatus(create, 201);
  const postId = create.body?.id;
  expect(Boolean(postId), "POST /bai-dang", `không có id tin: ${create.message}`);
  const afterCreate = await getMe();
  expect(afterCreate?.luotDang === 2, "GET /nguoi-dung/me sau tạo tin", `luotDang=${afterCreate?.luotDang}`);
  const rejection = await request(`/bai-dang/${postId}/tu-choi`, {
    method: "PUT",
    token: adminToken,
    body: { lyDo: "Test hoan luot" },
  });
  expectStatus(rejection, 204);
  const afterReject = await getMe();
  expect(afterReject?.luotDang === 3, "GET /nguoi-dung/me sau từ chối", `luotDang=${afterReject?.luotDang}`);
  return `tin=${postId}; luotDang=2 → 3`;
});

await check("7.2", "Hoàn lượt khi đã đủ trần không làm vượt 3 lượt", async () => {
  const create = await taoTin(`Quota ${timestamp} capped refund`);
  expectStatus(create, 201);
  const postId = create.body?.id;
  expect(Boolean(postId), "POST /bai-dang", `không có id tin: ${create.message}`);
  const before = await getMe();
  expect(before?.luotDang === 2, "GET /nguoi-dung/me sau tạo tin", `luotDang=${before?.luotDang}`);
  const update = await sql(
    `SET QUOTED_IDENTIFIER ON; UPDATE AspNetUsers SET luotDang=3 WHERE idNguoiDung=${userId}; SELECT CONVERT(varchar(10), @@ROWCOUNT);`,
  );
  expect(Number(update) === 1, `SQL: UPDATE AspNetUsers idNguoiDung=${userId}`, `số dòng cập nhật=${update}`);
  const rejection = await request(`/bai-dang/${postId}/tu-choi`, {
    method: "PUT",
    token: adminToken,
    body: { lyDo: "Test hoan luot" },
  });
  expectStatus(rejection, 204);
  const afterReject = await getMe();
  expect(afterReject?.luotDang === 3, "GET /nguoi-dung/me sau từ chối", `luotDang=${afterReject?.luotDang}`);
  return `tin=${postId}; luotDang vẫn là 3`;
});

await check("CLEANUP", "Xóa mọi tin đã tạo", async () => {
  const failures = [];
  for (const id of createdPosts) {
    try {
      const response = await request(`/bai-dang/${id}`, {
        method: "DELETE",
        token: testToken,
      });
      if (response.status !== 204) failures.push(`${id}: HTTP ${response.status} ${response.message}`);
    } catch (error) {
      failures.push(`${id}: ${error?.message ?? String(error)}`);
    }
  }
  expect(failures.length === 0, "DELETE /bai-dang/{id}", failures.join("; ") || "xóa thất bại");
  return `đã xóa ${createdPosts.length} tin`;
});

const passed = results.filter((result) => result.passed).length;
const failed = results.length - passed;
console.log(`TỔNG: PASS=${passed}; FAIL=${failed}`);
if (failed > 0) process.exitCode = 1;
