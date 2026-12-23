# DocVerify — Document Integrity Blockchain

Ứng dụng phi tập trung (DApp) đăng ký, xác minh tính toàn vẹn và thu hồi tài liệu bằng Ethereum Smart Contract. Đã thực hiện demo trên Hardhat Local và Sepolia công khai; Pinata lưu **tài liệu mẫu công khai** lên IPFS thực tế. Kết quả giao dịch Sepolia được kiểm chứng trực tiếp bằng RPC (mục 9).

## 1. Kiến trúc và chức năng

```mermaid
flowchart LR
    F[File mẫu] --> D[React DApp]
    D --> H[SHA-256 tại trình duyệt]
    D -->|Chữ ký ví và file| B[Express API local]
    B -->|Kiểm tra quyền và SHA-256| C[DocumentRegistry]
    B -->|JWT chỉ ở server| P[Pinata IPFS công khai]
    P -->|CID| B
    B -->|CID| D
    H --> D
    D -->|MetaMask ký giao dịch| C
    D -->|RPC chỉ đọc| C
    D --> Q[QR chứa URL tra cứu Hash]
```

- **Phát hành:** trình duyệt tính SHA-256 của toàn bộ byte file. Issuer ký thông điệp xác thực upload, backend kiểm tra chữ ký, quyền, dung lượng, định dạng cơ bản và hash trước khi upload lên Pinata. Sau khi có CID, Issuer ký giao dịch đăng ký trên Blockchain.
- **Xác minh:** nạp file để tính SHA-256 và tra cứu trực tiếp qua RPC; hoặc nhập mã SHA-256 / mở đường dẫn QR để tra cứu hồ sơ. Luồng đọc không cần MetaMask, không phát sinh giao dịch và không upload file xác minh.
- **Quản trị:** Admin cấp/thu hồi quyền Issuer, tra cứu và thu hồi tài liệu. Issuer chỉ có thể thu hồi tài liệu do chính mình phát hành và phải còn quyền Issuer.

| Vai trò | Đăng ký | Cấp/thu hồi quyền Issuer | Thu hồi tài liệu | Xác minh |
|---|---|---|---|---|
| Admin | Chỉ khi được cấp thêm Issuer | Có | Mọi tài liệu | Có |
| Issuer | Có | Không | Tài liệu của mình | Có |
| Người dùng không có vai trò | Không | Không | Không | Có |

Smart Contract sử dụng OpenZeppelin `AccessControl`. SHA-256 (`bytes32`) là khóa của mapping; metadata gồm `ipfsCid`, `issuer`, `issuedAt` (timestamp block), `status`. Trạng thái: `0` NotRegistered, `1` Active, `2` Revoked. Không được đăng ký trùng hash, kể cả hash đã thu hồi. Thu hồi không xóa lịch sử hoặc CID.

## 2. Công nghệ và cấu trúc

- Node.js 22 LTS, npm, Hardhat 2 (Solidity 0.8.28), OpenZeppelin Contracts 5.4.0, Mocha, hardhat-gas-reporter.
- React, TypeScript, Vite, ethers v6, MetaMask, qrcode.react; Express và Pinata API.

| Đường dẫn | Mục đích |
|---|---|
| `blockchain/contracts/DocumentRegistry.sol` | Hợp đồng, phân quyền, metadata và trạng thái |
| `blockchain/scripts/deploy.ts` | Deploy và kiểm tra quyền Admin ban đầu |
| `blockchain/test/DocumentRegistry.test.ts` | Unit Test và Gas Report |
| `blockchain/hardhat.config.ts` | Compiler, network, gas reporter |
| `frontend/src/config/web3.ts` | RPC, chain ID, địa chỉ hợp đồng và cấu hình QR |
| `frontend/src/abi/DocumentRegistry.json` | ABI giao tiếp với Smart Contract |
| `frontend/src/services/` | SHA-256, tra cứu/giao dịch và IPFS |
| `frontend/src/components/` | Kết nối ví, thanh điều hướng và QR |
| `frontend/src/pages/` | Màn hình xác minh, phát hành và quản trị |
| `frontend/server/index.ts` | API upload được bảo vệ bằng chữ ký ví |
| `frontend/vite.config.ts` | Dev server, proxy `/api`, build |
| `.env.example` trong mỗi thư mục | Mẫu cấu hình không chứa bí mật |

## 3. Chuẩn bị môi trường (Windows PowerShell)

Cần Node.js **22.x**, npm, trình duyệt có [MetaMask](https://metamask.io/) chính thức và tài khoản [Pinata](https://app.pinata.cloud/). Không cần ETH thật cho Hardhat Local.

Nếu dùng `fnm`, chạy trong **mỗi cửa sổ PowerShell mới**:

```powershell
fnm env --shell powershell | Out-String | Invoke-Expression
fnm use 22
node -v
```

Nếu chưa có Node 22, chạy `fnm install 22` rồi `fnm use 22`. Chỉ tiếp tục khi `node -v` trả về `v22.x.x`. Dùng `npm.cmd` trên Windows để tránh lỗi PowerShell Execution Policy.

Từ thư mục gốc dự án:

```powershell
cd blockchain
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
cd ..\frontend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Không chạy `npm install` tại thư mục gốc vì mỗi phần có package.json và lockfile riêng. Không dùng `npm audit fix --force` tự động: có thể thay Hardhat 2 bằng phiên bản không tương thích.

## 4. Cấu hình

Chỉ sửa `.env` local, không ghi JWT vào mã nguồn hoặc gửi qua chat. Hai file `.env.example` được dùng làm mẫu.

**`blockchain/.env`**

```dotenv
LOCAL_RPC_URL=http://127.0.0.1:8545
```

**`frontend/.env`**

```dotenv
VITE_RPC_URL=http://127.0.0.1:8545
VITE_CHAIN_ID=31337
VITE_CONTRACT_ADDRESS=
VITE_PUBLIC_APP_URL=
API_PORT=3001
PINATA_JWT=
```

| Biến | Ý nghĩa |
|---|---|
| `LOCAL_RPC_URL` | RPC của node đang chạy, dùng cho `deploy:localhost` |
| `VITE_RPC_URL` | RPC public dùng bởi trình duyệt và API |
| `VITE_CHAIN_ID` | 31337 cho Local; cấu hình riêng 11155111 cho Sepolia |
| `VITE_CONTRACT_ADDRESS` | Địa chỉ in ra sau khi deploy (điền ở bước 5) |
| `VITE_PUBLIC_APP_URL` | Tùy chọn, origin để tạo QR; bỏ trống dùng origin hiện tại |
| `API_PORT` | Cổng backend và đích proxy của Vite (mặc định 3001) |
| `PINATA_JWT` | JWT có quyền upload file công khai, chỉ backend đọc |

Trong Pinata, tạo API key/JWT có quyền cần thiết để upload file public. Chép JWT vào `PINATA_JWT` (không thêm tiền tố `Bearer` và tuyệt đối không đổi tên thành `VITE_PINATA_JWT`). Biến `VITE_` được nhúng vào bundle nên không được dùng cho bí mật. Khởi động lại API và Vite sau khi sửa `.env`.

## 5. Khởi động hệ thống

Các lệnh dưới đây chạy từ thư mục gốc trong từng cửa sổ PowerShell riêng; kích hoạt Node 22 ở mỗi cửa sổ như mục 3.

**Terminal 1 — Blockchain:**

```powershell
cd blockchain
npm.cmd run node
```

Giữ terminal này chạy. Hardhat tạo các tài khoản test có ETH giả lập. Không dùng tài khoản này trên mạng thật.

**Terminal 2 — Deploy:**

```powershell
cd blockchain
npm.cmd run deploy:localhost
```

Chờ dòng `Deployment verified`. Chép địa chỉ `DocumentRegistry` vào `VITE_CONTRACT_ADDRESS` trong `frontend/.env`. Deployer (Account #0 mặc định) nhận quyền Admin, chưa tự động có quyền Issuer. `npm.cmd run deploy:local` chỉ deploy lên chain tạm thời trong tiến trình, không dùng địa chỉ đó để kết nối DApp.

**Terminal 2 — Backend (sau khi deploy):**

```powershell
cd ..\frontend
npm.cmd run api
```

Backend lắng nghe `127.0.0.1:3001` mặc định. Có thể kiểm tra `http://127.0.0.1:3001/api/health`; các cờ `blockchainConfigured` và `pinataConfigured` chỉ kiểm tra sự hiện diện của cấu hình, không xác thực kết nối thật.

**Terminal 3 — Frontend:**

```powershell
cd frontend
npm.cmd run dev
```

Mở `http://127.0.0.1:5173` (hoặc đúng URL Vite in ra) trong Chrome/Edge có MetaMask. Vite proxy `/api` về backend. Giữ cả ba terminal hoạt động.

## 6. Demo bằng MetaMask

Thêm mạng custom: tên `Hardhat Local`, RPC `http://127.0.0.1:8545`, Chain ID `31337`, ký hiệu `ETH`, bỏ trống block explorer. Import **chỉ** private key thử nghiệm của Account #0 và #1 từ terminal Hardhat vào MetaMask; đặt tên Admin và Issuer. Các private key mặc định này đã được biết công khai, không gửi ETH thật vào đó.

1. Chọn Admin, kết nối ví trong DApp, chuyển đúng mạng. Vào **Quản trị**, nhập địa chỉ Account #1 và chọn **Cấp quyền Issuer**. Xác nhận giao dịch trong MetaMask.
2. Đổi sang Account #1. Mở **Phát hành**, chọn một file mẫu không chứa dữ liệu cá nhân/bí mật, tối đa 10 MiB (10 × 1024 × 1024 byte). Hỗ trợ PDF, DOCX, TXT UTF-8, PNG, JPG/JPEG, GIF, WebP. Xác nhận được phép công khai. Ký thông điệp upload (không cần gas), sau đó ký giao dịch đăng ký (gas giả lập).
3. Lưu SHA-256, CID và Transaction Hash đang hiển thị; có thể tải PNG QR hoặc sao chép link. QR mới dẫn đến `/verify?hash=...&chainId=...&contract=...`, hiển thị hồ sơ theo hash và kiểm tra đúng mạng/hợp đồng, chưa chứng minh nội dung file trùng với hồ sơ cho đến khi chọn file để đối chiếu. Link cũ chỉ chứa hash vẫn được hỗ trợ nhưng không xác định mạng/hợp đồng phát hành.
4. Vào **Xác minh**, chọn file gốc: tài liệu trùng khớp và còn hiệu lực. Tạo một bản sao và sửa một ký tự: hash thay đổi, không tìm thấy hồ sơ (nếu bản sửa chưa đăng ký). Trang xác minh không cần kết nối ví.
5. Giữ Issuer hoặc chuyển Admin, vào **Quản trị**, nhập hash gốc, tra cứu, tích xác nhận và nhấn **Thu hồi tài liệu**. Ký giao dịch, sau đó xác minh lại file gốc: `Tài liệu đã bị thu hồi`.

Lịch sử giao dịch nằm trên Blockchain dù thông báo trên UI biến mất khi đổi trang. Có thể xem lịch sử giao dịch trong ví, log node hoặc truy vấn sự kiện `DocumentRegistered` / `DocumentRevoked`. Nếu tắt/restart Hardhat node thì trạng thái chain local thông thường bị reset: cần deploy, cấp quyền và đăng ký lại. CID public trên Pinata không bị reset cùng Blockchain.

## 7. Kiểm thử và build

Chạy với Node 22 trong từng thư mục tương ứng:

```powershell
# blockchain
npm.cmd run typecheck
npm.cmd run compile -- --force
npm.cmd test
```

```powershell
# frontend (TypeScript check bao gồm src, server và vite.config.ts)
npm.cmd run build
```

Build frontend tạo `frontend/dist/`. Để xem bản build thay vì dev server, chạy `npm.cmd run preview` trong frontend, giữ node và API chạy, rồi mở URL preview do Vite in ra. Preview chỉ dành cho kiểm tra local, không phải server production.

Unit test gồm 32 trường hợp: deploy/phân quyền, dữ liệu metadata, chống đăng ký trùng, xác minh công khai, thu hồi và chống vượt quyền. Đặc biệt có test Issuer A không thể thu hồi tài liệu của Issuer B. Gas Report được in trực tiếp khi chạy `npm.cmd test`, cấu hình offline không tính giá ETH/USD.

### Kết quả kiểm tra Phase 4 (23/12/2026)

| Kiểm tra thực tế | Kết quả |
|---|---|
| Môi trường | Node v22.24.0, Hardhat 2.30.0 |
| `blockchain: npm.cmd run typecheck` | Pass |
| `blockchain: npm.cmd run compile -- --force` | 6 file Solidity, EVM Paris |
| `blockchain: npm.cmd test` | 32/32 pass, có Gas Report |
| `frontend: npm.cmd run build` | Pass (Vite 7.3.8) |
| ABI frontend so với artifact mới biên dịch | Trùng khớp |
| JWT thật trong mã nguồn được kiểm tra và bundle `dist` | Không tìm thấy |
| `npm audit` blockchain | 10 low; 0 moderate, high, critical |
| `npm audit` frontend | 0 advisory |

Lần biên dịch lại ban đầu không tải được compiler trong môi trường kiểm tra; sử dụng lại compiler 0.8.28 đã tải trên máy (đúng phiên bản và hash manifest khớp) thì biên dịch thành công. Các cảnh báo low thuộc chuỗi dependency Hardhat 2/ethers v5/elliptic và gas reporter; giữ nguyên lựa chọn công cụ đã duyệt. Quy tắc `.gitignore` đã được kiểm tra bằng cách đọc file, nhưng bản workspace hiện tại không có metadata `.git` nên chưa xác nhận bằng `git status`/`git check-ignore` thực tế.

Gas trung bình từ Gas Report (đơn vị gas, không phải ETH hay tiền): `grantRole` 51.456, `registerDocument` 117.457, `revokeDocument` 35.051, `revokeRole` 29.520, deploy 763.655. Chi phí thực tế phụ thuộc dữ liệu đầu vào và trạng thái chain. Trong demo MetaMask Phase 3, phát hành thật trên local dùng 162.725 gas; thu hồi dùng 35.865 gas. File mẫu đã upload lên Pinata thực tế, giao dịch xác nhận thành công. Người dùng xác nhận file gốc và file chỉnh sửa cho kết quả đúng; trạng thái thu hồi được xác nhận bằng RPC (`status=2`, `verifyDocument=false`).

## 8. Bảo mật, giới hạn và xử lý lỗi

- `.gitignore` loại trừ `.env`, `.env.*` (ngoại trừ `.env.example`), node_modules, artifacts, cache, dist và log. Chỉ commit các mẫu env và lockfile, không commit bí mật. Nếu JWT bị lộ, thu hồi key cũ và tạo key mới.
- Backend kiểm tra chữ ký thông điệp (challenge ngẫu nhiên, hết hạn 2 phút, sử dụng một lần), hash/dung lượng/định dạng cơ bản và quyền Issuer trước upload; không phải hệ thống quét malware hoặc phân loại dữ liệu nhạy cảm.
- File IPFS công khai có thể được tải, sao chép và pin nơi khác; thu hồi hoặc unpin không đảm bảo xóa bản sao. Không dùng tài liệu thật, số định danh, hợp đồng hay dữ liệu bí mật.
- Smart Contract không tự tải IPFS để kiểm chứng CID; Issuer có thể gọi contract trực tiếp với CID bất kỳ. DApp chuẩn kiểm tra hash khi upload nhưng không chứng minh nguồn gốc, nội dung đúng sự thật hoặc chữ ký pháp lý của người lập tài liệu. SHA-256 chỉ đối chiếu byte với hồ sơ. Upload và đăng ký là hai thao tác riêng: nếu người dùng từ chối giao dịch, file có thể vẫn nằm trên IPFS.
- QR localhost chỉ mở được trên máy chạy hệ thống; không thể dùng điện thoại khác để xác minh qua QR localhost, kể cả khi hợp đồng nằm trên Sepolia. Chưa hỗ trợ public hosting, HTTPS production, quản lý khóa production, lưu lịch sử UI bền vững hoặc chống lạm dụng quy mô lớn. Cần rà soát bảo mật chuyên sâu trước khi dùng ngoài môi trường demo.
- `EBADENGINE`: kiểm tra `node -v`; chạy lại `fnm use 22` trong đúng terminal. Nếu không kết nối được RPC, kiểm tra node và Chain ID. Nếu không tìm thấy contract, deploy lại rồi cập nhật `.env` và restart API/Vite. Nếu không có quyền phát hành, cấp quyền Issuer và cập nhật kết nối ví. Nếu Pinata trả 401/403, kiểm tra JWT/quyền upload; nếu hết hạn challenge, thao tác lại. Nếu MetaMask còn lịch sử nonce của chain cũ sau reset, kiểm tra đúng mạng và chỉ xóa activity/nonce data của tài khoản thử nghiệm nếu cần.
- Chạy `npm.cmd audit` riêng trong blockchain và frontend để xem advisory hiện tại; báo cáo phụ thuộc thay đổi theo thời gian. Không coi test pass là bảo đảm không có lỗ hổng. Không nâng/downgrade phá vỡ Hardhat 2 chỉ để làm số advisory về 0.

## 9. Phase 5 — Sepolia Testnet

Sepolia là mạng thử nghiệm công khai (chain ID 11155111), khác chain local 31337. Hai mạng có địa chỉ hợp đồng, quyền và trạng thái độc lập. Không dùng private key Hardhat mặc định hoặc ví chứa tài sản thật; chỉ dùng hai tài khoản mới dành riêng cho demo testnet. Không mua ETH thật để thử nghiệm. RPC công khai tham khảo: [PublicNode Sepolia](https://ethereum.publicnode.com/?sepolia=); có thể đổi sang RPC công khai khác nếu bị giới hạn. Danh sách faucet tham khảo: [Ethereum networks](https://ethereum.org/developers/docs/networks/).

### Chuẩn bị và deploy

1. Tạo hai tài khoản test trong MetaMask, đặt tên Sepolia Admin / Sepolia Issuer. Bật hiển thị test networks nếu cần và chọn Sepolia. Dùng faucet uy tín để nhận ETH thử nghiệm cho cả hai địa chỉ. Không đưa seed phrase/private key cho faucet.
2. Trong `blockchain/.env` giữ nguyên `LOCAL_RPC_URL`, thêm hai biến sau. Điền private key của **Sepolia Admin test-only** vào file local (không gửi qua chat); không sử dụng khóa ví thực hoặc khóa của Issuer. Không dùng private key trong `VITE_`.

```dotenv
SEPOLIA_RPC_URL=https://ethereum-sepolia-rpc.publicnode.com
SEPOLIA_PRIVATE_KEY=
```

Private key phải có tiền tố `0x` và 64 ký tự hex. Cấu hình chỉ bật mạng `sepolia` khi RPC và private key đúng định dạng có mặt; nếu chưa có, Hardhat báo network không tồn tại. Deploy script kiểm tra chain ID và số dư trước deploy; số dư phải đủ trả gas, không chỉ lớn hơn 0.

3. Mở PowerShell Node 22 tại `blockchain`, chạy:

```powershell
npm.cmd run deploy:sepolia
```

Chờ được xác nhận, ghi lại địa chỉ hợp đồng, địa chỉ Admin và transaction hash. Kiểm tra giao dịch qua Sepolia explorer (ví dụ `https://sepolia.etherscan.io/`). Xác nhận deployment không đồng nghĩa với xác minh source code trên explorer.

### Chạy DApp Sepolia

Từ `frontend`, tạo profile riêng nếu chưa có:

```powershell
if (!(Test-Path .env.sepolia)) { Copy-Item .env.sepolia.example .env.sepolia }
```

Điền `VITE_CONTRACT_ADDRESS` trong `.env.sepolia` bằng địa chỉ hợp đồng Sepolia đã deploy. Profile này đặt RPC Sepolia, chain ID 11155111 và API port 3002; `PINATA_JWT` giữ nguyên trong `.env` server-only, không sao chép vào biến Vite. Không ghi đè `.env` local. Sau đó mở hai terminal riêng (Node 22):

```powershell
# frontend — terminal API
npm.cmd run api:sepolia
```

```powershell
# frontend — terminal Vite
npm.cmd run dev:sepolia
```

Truy cập `http://127.0.0.1:5174`. Profile local vẫn chạy bằng `npm.cmd run api` và `npm.cmd run dev` trên cổng cũ; nếu đang chạy phiên bản trước Phase 5 thì restart các tiến trình local để nhận giao thức API mới. Không cần node Hardhat Local để chạy Sepolia. Để build và preview Sepolia (API Sepolia phải chạy):

```powershell
npm.cmd run build:sepolia
npm.cmd run preview:sepolia
```

Build xuất ra `dist-sepolia/`, không ghi đè `dist/` local; preview chạy cổng 4174. QR mới bao gồm hash, chain ID và địa chỉ contract để từ chối tra cứu nhầm môi trường. Link local vẫn chỉ truy cập được trên máy chạy DApp. API challenge kiểm tra cùng chain ID/contract với frontend; backend kiểm tra đúng chain, hợp đồng và quyền Issuer trước upload.

### Kiểm thử thực tế Sepolia

- Admin kết nối MetaMask trên Sepolia và cấp Issuer.
- Issuer phát hành file mẫu qua Pinata; lưu CID, SHA-256 và transaction hash.
- Kiểm tra file gốc và bản sửa, tra cứu QR trên đúng profile.
- Thu hồi bằng Issuer hoặc Admin, truy vấn lại trạng thái; ghi lại gas và hash giao dịch trên explorer.
- Đối chiếu Local không bị thay đổi, kiểm tra lại test/build.

**Trạng thái kiểm tra hiện tại:** RPC công khai trả chain ID 11155111 và phản hồi CORS cho trình duyệt; typecheck blockchain, 32/32 Unit Test, build Local và build Sepolia đều pass. Hai API profile trả đúng chain ID; Local trả challenge đúng địa chỉ hợp đồng; trước deploy, Sepolia thiếu địa chỉ hợp đồng đã từ chối challenge với HTTP 503. Không tìm thấy JWT hiện tại trong hai bundle. Cấu hình địa chỉ Local được giữ nguyên.

### Kết quả cuối Phase 5 (23/12/2026)

Địa chỉ hợp đồng trên Sepolia: [`0x88c75A2bdabae819E6310b32ACa672F6e9380F16`](https://sepolia.etherscan.io/address/0x88c75A2bdabae819E6310b32ACa672F6e9380F16). RPC trả bytecode trùng artifact local, tài khoản deploy có DEFAULT_ADMIN_ROLE. Địa chỉ đã được điền trong `.env.sepolia`.

| Giao dịch | Block | Gas Used theo receipt | Bằng chứng |
|---|---:|---:|---|
| Deploy | 12391756 | 5.196.369 | [Transaction](https://sepolia.etherscan.io/tx/0x879e0e3c27ae3e5590acc04eebeef70b81a39e7b06f16396ae9786df3dda91a8) |
| Cấp Issuer | 12391773 | 355.872 | [Transaction](https://sepolia.etherscan.io/tx/0x9509e8228ab46d9b99892895efd102c67cdb78fa2e8be26f362b16acec595d8e) |
| Phát hành | 12391797 | 906.989 | [Transaction](https://sepolia.etherscan.io/tx/0x4042c5c8d4bfca462ed646953f3122766515682e3c779f2c4e713158b67efdfe) |
| Thu hồi | 12391810 | 37.065 | [Transaction](https://sepolia.etherscan.io/tx/0x167ab66f7d746cdfdc67b57572a52832c084a9f27f8246c67706c1b85534be82) |

Tất cả receipt có `status=1`. Giá trị Gas Used của cả giao dịch Sepolia không nhất thiết tương đương gas của lời gọi contract trong môi trường test: giao dịch cấp quyền/phát hành có trường `to` là địa chỉ khác contract registry nhưng log `RoleGranted` và `DocumentRegistered` được phát từ registry đúng. Không quy kết chênh lệch gas cho một nguyên nhân nếu chưa phân tích trace giao dịch.

- SHA-256: `0x04251e54c3868c23bbf44505e4b3c0d8dc0e5088d0297d909a33bfcb207f49a2`.
- IPFS CID: `bafkreiaeeupfjq4grqr3x5cfaxslhqgy3qhfbcgqff6zbgrtx7fsa72jui`.
- Người dùng xác nhận demo xác minh file gốc, file sửa và thu hồi trên UI cho kết quả đúng. RPC independently xác nhận `Active`/`verifyDocument=true` sau phát hành, rồi `Revoked`/`verifyDocument=false` sau thu hồi; dữ liệu CID và issuer được giữ nguyên. Không tuyên bố đã tự động quan sát toàn bộ thao tác UI trên Sepolia.
- Chạy lại Node 22.24.0: TypeScript blockchain, `compile` (cache hiện hành: Nothing to compile), 32/32 Unit Test và cả hai bản build đều pass; không tìm thấy giá trị JWT hoặc private key Sepolia hiện tại trong hai bundle. Local vẫn giữ cấu hình độc lập.

Phase 5 hoàn thành trong phạm vi demo đã duyệt. DApp vẫn chạy trên máy local, không phải website public; chưa xác minh source contract trên explorer hoặc thực hiện kiểm toán bảo mật production.

Quy trình và phạm vi các phase được quy định trong [AGENTS.md](AGENTS.md).
