# AGENTS.md — Quy tắc dự án Document Integrity Blockchain

Tài liệu này là quy ước bắt buộc cho mọi phiên làm việc trên kho mã nguồn `doc-integrity-blockchain`. Đọc kỹ và tuân thủ nghiêm ngặt trước khi tạo, sửa hoặc xóa bất kỳ tệp nào.

---

## 1. Quy tắc làm việc bắt buộc (Strict Rules)

1. **Hỏi trước khi làm (Ask Before Acting):**
   - Nếu yêu cầu còn thiếu thông số, chưa rõ ràng, hoặc có nhiều phương án triển khai (ví dụ: chọn mạng Testnet, thêm trường metadata, đổi thư viện), **KHÔNG tự ý suy đoán hay tự quyết định**.
   - Dừng lại, liệt kê ngắn gọn các điểm cần xác nhận kèm đề xuất, và chờ người dùng đồng ý trước khi viết code.

2. **Tuân thủ tuyệt đối cấu trúc thư mục:**
   - Đặt mã nguồn đúng đường dẫn quy định tại Mục 2.
   - Không tự ý đổi tên thư mục gốc, không tạo tệp thừa ngoài danh sách. Nếu cần thêm tệp mới, phải nêu rõ lý do và xin xác nhận trước.

3. **Triển khai theo từng giai đoạn (Phased Execution):**
   - **Phase 1:** Khởi tạo cấu trúc + Smart Contract (`DocumentRegistry.sol`) + Script deploy.
   - **Phase 2:** Unit Test đầy đủ + Cấu hình `hardhat-gas-reporter` + Chạy test pass 100%.
   - **Phase 3:** Frontend DApp (tách luồng Đọc/Ghi, SHA-256 client-side, Pinata IPFS, QR Code).
   - **Phase 4:** Hoàn thiện `.env.example`, `README.md` và kiểm tra build toàn dự án.
   - Kết thúc mỗi Phase phải báo cáo kết quả lệnh kiểm tra và chờ xác nhận mới chuyển Phase tiếp theo.

4. **Bảo mật & Chất lượng mã nguồn:**
   - **Cấm tuyệt đối** hardcode Private Key, RPC URL, Pinata JWT/API Key. Mọi khóa cấu hình phải đọc từ `.env`, đồng bộ đầy đủ trong `.env.example` và chặn commit bằng `.gitignore`.
   - Smart Contract bắt buộc dùng `@openzeppelin/contracts` (`AccessControl`) và viết đầy đủ comment chuẩn NatSpec.
   - Không kết luận "hoàn thành" khi chưa chạy kiểm chứng thực tế bằng lệnh biên dịch/kiểm thử.

---

## 2. Cấu trúc thư mục chuẩn

```text
doc-integrity-blockchain/
├── AGENTS.md
├── README.md
├── .gitignore
├── blockchain/
│   ├── contracts/
│   │   └── DocumentRegistry.sol
│   ├── scripts/
│   │   └── deploy.ts
│   ├── test/
│   │   └── DocumentRegistry.test.ts
│   ├── hardhat.config.ts
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── abi/
    │   │   └── DocumentRegistry.json
    │   ├── config/
    │   │   └── web3.ts
    │   ├── services/
    │   │   ├── hashService.ts
    │   │   ├── ipfsService.ts
    │   │   └── contractService.ts
    │   ├── components/
    │   │   ├── Navbar.tsx
    │   │   ├── WalletConnect.tsx
    │   │   └── QRCodeDisplay.tsx
    │   ├── pages/
    │   │   ├── VerifyPage.tsx
    │   │   ├── IssuePage.tsx
    │   │   └── AdminPage.tsx
    │   ├── App.tsx
    │   └── main.tsx
    ├── package.json
    └── .env.example