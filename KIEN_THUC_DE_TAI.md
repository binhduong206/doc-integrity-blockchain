# DOCVERIFY — KIẾN THỨC TOÀN BỘ ĐỀ TÀI DOCUMENT INTEGRITY BLOCKCHAIN

**Tài liệu ôn tập, xây dựng báo cáo môn Blockchain và chuẩn bị bảo vệ.**  
**Phạm vi:** phiên bản đã kiểm thử Hardhat Local và Ethereum Sepolia, ngày 23/12/2026.  
**Tài liệu vận hành:** [README.md](README.md). **Quy tắc dự án:** [AGENTS.md](AGENTS.md).

> Cách sử dụng: đọc chương 1 và 13 trước để hình dung hệ thống, sau đó học kiến thức nền ở chương 2–12, đối chiếu code ở chương 14, xem bằng chứng thực nghiệm tại chương 15, đọc hạn chế ở chương 16 và tự trả lời chương 17. Các câu lệnh và đoạn code trong tài liệu là trích đoạn hoặc ví dụ giải thích, không yêu cầu sửa chương trình. Đường dẫn tương đối trỏ tới file trong project; số dòng là vị trí ở phiên bản hiện tại, có thể thay đổi nếu chỉnh sửa code. Không cần mở file `.env` chứa khóa bí mật khi trình bày.

## Mục lục

1. Bài toán, mục tiêu và lý do sử dụng Blockchain
2. Blockchain từ nền tảng
3. Ethereum, EVM, block, transaction và trạng thái
4. Hàm băm và thuật toán SHA-256
5. IPFS, CID và Pinata
6. Private Key, Public Key, địa chỉ và chữ ký số
7. Solidity và Smart Contract DocumentRegistry
8. Phân quyền Admin/Issuer bằng OpenZeppelin AccessControl
9. Gas, Gas Price, phí giao dịch và cách đọc receipt
10. Node.js, npm, Hardhat, compile, deploy và test
11. MetaMask, ethers.js, JSON-RPC và ABI
12. React, TypeScript, Vite, Express và công nghệ hỗ trợ
13. Kiến trúc, nơi lưu dữ liệu và toàn bộ luồng chạy
14. Phân tích mã nguồn, thuật toán và xử lý lỗi theo từng chức năng
15. Kiểm thử, Gas Report và bằng chứng thực nghiệm
16. Bảo mật, giới hạn, đánh giá và hướng phát triển
17. Câu hỏi bảo vệ, đáp án và kịch bản demo

---

## 1. Bài toán, mục tiêu và lý do sử dụng Blockchain

### 1.1 Bài toán đặt ra

Giả sử trường học A cấp một tài liệu mẫu cho sinh viên. Người nhận muốn kiểm tra xem file đang cầm có khớp với bản đã được đăng ký hay không, tài khoản nào đăng ký file, đăng ký lúc nào và hồ sơ hiện còn hiệu lực hay đã thu hồi. Nếu file bị thay đổi một byte, hệ thống cần nhận biết rằng file đó không còn khớp bản đăng ký. Chỉ người có quyền mới được phát hành, chỉ người có thẩm quyền mới được thu hồi. Đây là bài toán **kiểm tra tính toàn vẹn của tài liệu và quản lý trạng thái hồ sơ phát hành**, không phải bài toán xác định nội dung đúng sự thật hay hệ thống chữ ký điện tử có giá trị pháp lý.

Ví dụ: file A chứa `Version: 1.0`, file B chứa `Version: 2.0`. Khi byte của A và B khác nhau, SHA-256 của chúng gần như chắc chắn khác nhau. Nếu chỉ A được đăng ký thì B tra cứu sẽ không tìm thấy. Nếu A được thu hồi, hash của A vẫn tồn tại nhưng trạng thái chuyển thành Revoked; hai kết quả khác nhau về ý nghĩa.

### 1.2 Yêu cầu đã thực hiện

| Chức năng | Người thao tác | Đầu vào | Đầu ra / dữ liệu ghi |
|---|---|---|---|
| Đăng ký | Issuer | File mẫu, địa chỉ ví | CID, hash, issuer, timestamp, Active; transaction và event |
| Xác minh | Bất kỳ ai | File hoặc hash/QR | Metadata và trạng thái; không ghi Blockchain |
| Cấp/thu hồi quyền | Admin | Địa chỉ ví | Trạng thái thành viên ISSUER_ROLE, event |
| Thu hồi tài liệu | Admin / Issuer gốc còn quyền | SHA-256 đã đăng ký | Revoked, event; không xóa metadata |
| Chia sẻ QR | Người phát hành hoặc người tra cứu | Hash đã đăng ký | URL chứa hash, chain ID và contract |

Phạm vi file: PDF, DOCX, TXT UTF-8, PNG, JPG/JPEG, GIF, WebP; không rỗng, tối đa 10 MiB = 10.485.760 byte. Chỉ dùng dữ liệu mẫu công khai. Giao diện tiếng Việt, tên biến/hàm tiếng Anh.

### 1.3 Nếu chỉ dùng database thông thường thì sao?

| Tiêu chí | Database tập trung | Phương án DocVerify |
|---|---|---|
| Quản trị dữ liệu | Một hệ thống quản lý DB | Quyền ghi theo contract; Ethereum công khai có nhiều node xác minh |
| Sửa dữ liệu | Chủ DB có thể sửa theo quyền DB, có thể triển khai audit log | Quy tắc contract cấm ghi đè hash; lịch sử giao dịch/event có thể kiểm tra độc lập |
| Đọc | API phụ thuộc hệ thống được vận hành | Đọc contract qua RPC, không cần Pinata/MetaMask để tra cứu metadata |
| Lưu trữ file lớn | File server/object storage/DB | File ngoài chain, IPFS; chain giữ dấu vết nhỏ |
| Chi phí và độ phức tạp | Thường dễ vận hành hơn, tốc độ cao | Tốn gas khi ghi, cần ví, RPC, chờ xác nhận và cơ chế quản lý khóa |
| Giới hạn niềm tin | Tin quản trị DB, backup, audit | Vẫn phải tin tổ chức quản lý Admin/Issuer và dữ liệu họ đăng ký; không loại bỏ mọi điểm tin cậy |

**Lý do lựa chọn:** đề tài Blockchain cần chứng minh rằng một hồ sơ nhỏ có thể được đăng ký và kiểm tra trên sổ cái dùng chung, với quy tắc phân quyền được thực thi ở Smart Contract thay vì chỉ tin giao diện. Nếu chỉ có một tổ chức độc lập và yêu cầu sửa/xóa riêng tư mạnh, database kèm audit log/chữ ký có thể là phương án thực tế hơn. Không khẳng định blockchain luôn tốt hơn database.

### 1.4 Tóm tắt giải pháp bằng ba câu

1. Trình duyệt tính dấu vân tay SHA-256 của toàn bộ byte tài liệu; file mẫu được upload qua backend đến Pinata/IPFS, nhận CID.
2. Issuer ký giao dịch để ghi hash làm khóa và metadata vào Smart Contract; Ethereum/Hardhat xác thực quy tắc phân quyền và trạng thái.
3. Người xác minh tự tính hash của file rồi tra cứu; Admin hoặc Issuer gốc có thể chuyển trạng thái thành Revoked, không sửa file gốc hay xóa lịch sử.

**Tự kiểm tra:** Nếu chỉ nhìn QR hoặc biết hash, đã kiểm tra được file đang cầm chưa? Tại sao? (Đáp án: chưa, chỉ tra hồ sơ; phải tính hash trên byte file đang cầm.)

## 2. Blockchain từ nền tảng

### 2.1 Sổ cái, block, hash liên kết

Blockchain là một hệ thống lưu lịch sử giao dịch theo các block, với quy tắc để các node thống nhất lịch sử và trạng thái. Một block có header, thông tin liên kết tới block cha và các cam kết mật mã về dữ liệu/trạng thái. Mô hình minh họa (đã lược bỏ nhiều trường Ethereum):

```text
Block N-1                    Block N                       Block N+1
[hash header cũ] <---------- [parentHash = H(N-1)] <------ [parentHash = H(N)]
                             [giao dịch + commitments]
                             [stateRoot, receiptsRoot...]
```

Nếu sửa giao dịch trong block cũ, các cam kết mật mã và hash header liên quan thay đổi; những block sau không còn liên kết đúng. Tuy nhiên hash liên kết **không tự nó tạo ra an toàn**: còn phải có đồng thuận, xác thực chữ ký, quy tắc thực thi và giả định về mạng/validator. Ethereum tính hash block từ header theo giao thức, không phải chỉ nối file rồi SHA-256. Hash tài liệu của project là một thứ riêng.

### 2.2 Node, đồng thuận, tính bất biến

- Node là chương trình tham gia mạng: nhận block/giao dịch, kiểm tra hoặc lưu dữ liệu theo vai trò. Một full node kiểm tra quy tắc và duy trì trạng thái; không bắt buộc mọi node giữ toàn bộ lịch sử/archive giống nhau.
- Ethereum dùng Proof of Stake: validator đề xuất/chứng thực block, mạng phối hợp chọn chain và đạt finality theo giao thức. Sepolia là testnet công khai, quyền validator không giống mạng sản xuất; Hardhat Local chỉ mô phỏng môi trường EVM trên máy, không có mạng validator độc lập thực sự.
- Transaction thay đổi trạng thái khi được chấp nhận; block đã được xác nhận chưa nhất thiết đã finalized, có khả năng reorg trước finality. `tx.wait()` mặc định chờ xác nhận theo thư viện, không đồng nghĩa tuyệt đối không đảo ngược.
- Giao dịch đã ghi lịch sử không bị xóa bằng giao dịch khác; **trạng thái hiện hành có thể thay đổi theo quy tắc**. Sự bất biến của lịch sử không đồng nghĩa biến Solidity chỉ ghi một lần.

Ví dụ trạng thái của một hash ở các thời điểm:

```text
Trước deploy/đăng ký: chưa có hồ sơ
Block 12391797: DocumentRegistered -> status = Active
Block 12391810: DocumentRevoked    -> status = Revoked
```

Sau thu hồi không còn hiệu lực, nhưng giao dịch phát hành vẫn tồn tại trong lịch sử. Mạng local có thể reset toàn bộ khi tắt node; đó không phải hành vi của testnet đang hoạt động.

### 2.3 On-chain và off-chain

- On-chain: code/bytecode contract, trạng thái mapping, role, metadata, tx receipt/log trên chain. Chi phí ghi gas, không dùng để lưu file lớn.
- Off-chain: file trên máy người dùng, trên IPFS; SHA-256 được tính ở trình duyệt và kiểm tra ở backend; chữ ký thông điệp, challenge, React state và file env nằm ngoài chain.
- DApp (decentralized application) phối hợp giao diện với Smart Contract. DocVerify là kiến trúc **lai**: phần quy tắc, hồ sơ trên chain; frontend và backend chạy local, Pinata là nhà cung cấp tập trung. Không nên gọi toàn hệ thống hoàn toàn phi tập trung.

Đọc thêm: [Ethereum – intro](https://ethereum.org/developers/docs/intro-to-ethereum/), [blocks](https://ethereum.org/developers/docs/blocks/), [Proof of stake](https://ethereum.org/developers/docs/consensus-mechanisms/pos/).

**Tự kiểm tra:** Vì sao Admin có thể thu hồi hồ sơ mà không “phá” tính bất biến? (Gửi giao dịch thay đổi trạng thái, không sửa block cũ.)

## 3. Ethereum, EVM, block, transaction và trạng thái

### 3.1 Ethereum là gì?

Ethereum là nền tảng blockchain hỗ trợ thực thi Smart Contract theo cùng quy tắc EVM (Ethereum Virtual Machine). ETH là đồng bản địa dùng trả gas; project không phát hành token riêng, không dùng Bitcoin và không làm NFT. Mỗi chain có không gian trạng thái độc lập; chain ID chống nhầm miền giao dịch.

| Thuộc tính | Hardhat Local | Sepolia |
|---|---|---|
| Chain ID | 31337 | 11155111 |
| Node | Tiến trình Hardhat máy cá nhân | RPC tới các node testnet công khai |
| Tài khoản | Các key mặc định đã biết | Tài khoản test mới của người dùng |
| ETH | ETH giả lập | ETH thử nghiệm từ faucet; không phải tài sản thật |
| Địa chỉ DocumentRegistry đã demo | `0x5FbDB2315678afecb367f032d93F642f64180aa3` | `0x88c75A2bdabae819E6310b32ACa672F6e9380F16` |
| Vận hành | Node dừng/reset mất trạng thái demo | Dữ liệu tồn tại khi mạng còn hoạt động |

Địa chỉ ví có thể giống nhau trên hai chain do cùng khóa, nhưng số dư, nonce, code, role, mapping trên hai mạng độc lập. Chain ID và contract cùng hash tạo thành định danh hồ sơ thực tế.

### 3.2 Tài khoản và EVM

Tài khoản do khóa điều khiển thường gọi là EOA; contract có địa chỉ và code. Ethereum hiện hỗ trợ thêm cơ chế ủy quyền/luồng tài khoản thông minh, nên không suy luận chỉ từ `to` của giao dịch rằng không có contract khác được gọi bên trong. EVM thực thi bytecode từ compiler Solidity với mô hình stack (word 256 bit), memory tạm thời, storage trạng thái bền vững, calldata tham số đọc và môi trường block/transaction.

| Thành phần | Đặc điểm | Áp dụng |
|---|---|---|
| Stack/memory EVM | Tạm khi thực thi | Giá trị tính toán, struct trả về từ getDocument |
| Calldata | Byte đầu vào lời gọi, đọc | `documentHash` và `string calldata ipfsCid` |
| Storage | Trạng thái của contract theo địa chỉ trên chain | `documents`, role AccessControl |
| Event log | Log kèm receipt khi giao dịch được xác nhận | DocumentRegistered, DocumentRevoked, RoleGranted, RoleRevoked |

EVM không tự gọi HTTP/Pinata hay đọc ổ đĩa máy người dùng. Đó là lý do upload và tính hash nằm ngoài chain. EVM có toán tử và precompile cho hàm hash/chữ ký, nhưng project tính SHA-256 off-chain để không phải gửi toàn bộ file vào chain.

### 3.3 Đường đi của một giao dịch

```mermaid
sequenceDiagram
    participant A as DApp
    participant M as MetaMask
    participant N as Node Ethereum / RPC
    participant E as EVM
    A->>M: Yêu cầu gọi registerDocument(hash,cid)
    M->>M: Hiển thị yêu cầu, người dùng xác nhận và ký
    M->>N: Gửi giao dịch đã ký
    N->>N: Kiểm tra quy tắc và đưa vào block (mô hình rút gọn)
    N->>E: Thực thi với msg.sender, calldata, state
    E-->>N: Cập nhật trạng thái hoặc revert, log, gas
    N-->>A: Receipt / kết quả qua ethers
```

Các trường thường gặp: `from` (địa chỉ gắn với người gửi), `to` (đích giao dịch ngoài cùng; trống khi deploy dạng chuẩn), `nonce` (thứ tự giao dịch tài khoản), `data` (ABI-encoded call hoặc creation bytecode), `value` (ETH chuyển kèm), gas limit, giá/giới hạn phí và chữ ký. Trong code contract, `msg.sender` là địa chỉ gọi **ở ngữ cảnh lời gọi đó**, không nhất thiết luôn bằng `from` ngoài cùng khi gọi qua contract trung gian. Không dùng `tx.origin` thay cho `msg.sender` trong phân quyền.

Receipt gồm `status` (1 thành công, 0 thất bại), block number, gasUsed, logs, transaction hash, contractAddress khi triển khai phù hợp. Giao dịch revert đã vào block vẫn có thể tốn gas, nhưng thay đổi trạng thái/log của lời gọi revert không được áp dụng. Một hash giao dịch chỉ chứng minh đã có định danh; cần xem receipt và state mới biết đã thành công.

### 3.4 Luồng đọc và ghi khác nhau

| Đọc (`eth_call`) | Ghi (transaction) |
|---|---|
| Mô phỏng thực thi trên trạng thái tại node | Thực thi trong chain, thay đổi trạng thái nếu thành công |
| Không ký, người dùng không trả phí on-chain | Cần signer, chữ ký và gas |
| `getDocument`, `hasRole`, `verifyDocument` | `registerDocument`, `grantRole`, `revokeRole`, `revokeDocument` |
| Có thể dùng khi chưa cài MetaMask | Cần ví (hoặc signer khi deploy) |

Đọc RPC có chi phí hạ tầng/giới hạn tần suất, không phải miễn phí tuyệt đối cho nhà cung cấp. Có thể gọi một hàm view từ transaction khác và khi đó phần thực thi vẫn tiêu tốn gas của transaction ngoài cùng. DApp xác minh gọi `getDocument` để phân biệt 3 trạng thái thay vì chỉ dùng `verifyDocument()` trả bool.

Nguồn: [Ethereum accounts](https://ethereum.org/developers/docs/accounts/), [transactions](https://ethereum.org/developers/docs/transactions/), [EVM](https://ethereum.org/developers/docs/evm/), [networks](https://ethereum.org/developers/docs/networks/).

## 4. Hàm băm và thuật toán SHA-256

### 4.1 Hàm băm, mã hóa và chữ ký khác nhau thế nào?

Hash là hàm biến một dãy byte có độ dài tùy ý thành chuỗi bit độ dài cố định: `H: {0,1}* -> {0,1}^256`. SHA-256 sinh 256 bit = 32 byte = 64 chữ số hex; tiền tố `0x` chỉ báo dạng hex, không tính vào 32 byte. Không có khóa để “giải mã” hash ngược về file. Mã hóa cần khóa và mục tiêu bảo mật nội dung; chữ ký dùng khóa riêng xác thực một thông điệp. Hash dùng đối chiếu, không tự có tính bí mật/nguồn gốc.

Các tính chất mong muốn: tất định (cùng byte cho cùng hash); khó tìm tiền ảnh (biết hash khó tìm input); khó tìm tiền ảnh thứ hai (biết input khó tìm input khác cùng hash); khó tìm va chạm (tìm hai input bất kỳ cùng hash). Do số input vô hạn và đầu ra hữu hạn, va chạm tồn tại về toán học, **không thể nói hoàn toàn không có va chạm**. Trong mô hình hàm ngẫu nhiên lý tưởng, tìm tiền ảnh xấp xỉ 2^256, va chạm kiểu birthday xấp xỉ 2^128 phép thử; đây là độ phức tạp tổng quát, không phải cam kết tuyệt đối. Avalanche: sửa nhẹ input thường thay đổi nhiều bit output.

### 4.2 Ví dụ đã tính với Node.js

```text
SHA-256("abc") = ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
SHA-256("abd") = a52d159f262b2c6ddb724a61840befc36eb30c88877a4030b65cbe86298449c9
```

Đã kiểm tra bằng `node:crypto` trên chuỗi UTF-8 không kèm dấu xuống dòng. Nếu dùng Notepad ghi file có BOM, CRLF, LF khác, metadata ZIP của DOCX khác, dù văn bản mắt người nhìn giống, byte có thể khác và hash đổi. Đổi **tên file** không đổi byte bên trong thì hash không đổi; SHA-256 của project không ghép tên file vào nội dung.

### 4.3 Thuật toán SHA-256 theo FIPS 180-4 (lý thuyết, không tự viết trong project)

1. **Padding:** input độ dài L bit, nối bit `1`, rồi k bit `0` sao cho `(L + 1 + k) mod 512 = 448`. Nối biểu diễn 64 bit big-endian của L. Tổng độ dài chia hết cho 512.
2. **Chia block:** mỗi block 512 bit thành 16 word 32 bit big-endian `W[0..15]`. Mở rộng thành 64 word bằng phép cộng modulo 2^32:

```text
W[t] = sigma1(W[t−2]) + W[t−7] + sigma0(W[t−15]) + W[t−16]   (mod 2^32)
sigma0(x) = ROTR7(x) XOR ROTR18(x) XOR SHR3(x)
sigma1(x) = ROTR17(x) XOR ROTR19(x) XOR SHR10(x)
```

3. **Khởi tạo:** tám word trạng thái 32 bit chuẩn `H0..H7`, lần lượt `6a09e667 bb67ae85 3c6ef372 a54ff53a 510e527f 9b05688c 1f83d9ab 5be0cd19` (hex). Sao trạng thái vào biến làm việc `a,b,c,d,e,f,g,h`; mỗi block thực hiện 64 vòng với hằng số `K[t]` từ tiêu chuẩn (không phải khóa bí mật).

```text
Ch(x,y,z)  = (x AND y) XOR ((NOT x) AND z)
Maj(x,y,z) = (x AND y) XOR (x AND z) XOR (y AND z)
Sigma0(x) = ROTR2(x) XOR ROTR13(x) XOR ROTR22(x)
Sigma1(x) = ROTR6(x) XOR ROTR11(x) XOR ROTR25(x)
T1 = h + Sigma1(e) + Ch(e,f,g) + K[t] + W[t]
T2 = Sigma0(a) + Maj(a,b,c)
(a,b,c,d,e,f,g,h) <- (T1+T2,a,b,c,d+T1,e,f,g)
```

Tất cả phép cộng word đều modulo 2^32; phép gán đồng thời dựa trên giá trị vòng cũ. ROTR quay vòng bit, SHR dịch phải chèn 0. Sau mỗi block cộng tám biến làm việc vào tám word trạng thái; sau block cuối ghép tám word theo thứ tự, ra 256 bit.

Ví dụ padding `abc`: 3 byte `61 62 63` hex, L=24, k=423; byte tiếp theo `80`, sau đó các byte 0, cuối block độ dài `00 00 00 00 00 00 00 18`. Một block 512 bit, W[0]=`61626380`, W[15]=`00000018`. Có thể tự minh họa bằng phép bit, tương tự khi học thanh ghi/bitwise trong C. Độ phức tạp thời gian tuyến tính theo byte input (64 vòng cho mỗi block cố định); lý thuyết có thể xử lý từng block với bộ nhớ phụ cố định, nhưng **code thực tế đọc toàn bộ file vào ArrayBuffer** và backend Buffer nên bộ nhớ tăng theo dung lượng file. Giới hạn 10 MiB giúp kiểm soát lượng dữ liệu.

### 4.4 Áp dụng trong source

**Frontend:** [hashService.ts](frontend/src/services/hashService.ts), dòng 3/10/17.

```typescript
const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
return "0x" + Array.from(new Uint8Array(hash),
  byte => byte.toString(16).padStart(2, "0")).join("");
```

`File` đại diện byte file do người dùng chọn, `arrayBuffer()` đọc byte, `crypto.subtle.digest()` gọi Web Crypto API của trình duyệt (secure context, localhost/HTTPS), trả ArrayBuffer 32 byte. Uint8Array chuyển thành từng byte số 0–255, mỗi byte in đúng 2 chữ số hex. `validateFile` kiểm tra đuôi file, dung lượng/rỗng, không kiểm tra nội dung sâu. `normalizeHash` bỏ `0x` nếu có, kiểm tra đúng 64 hex, lowercase và thêm tiền tố. Không tin string tùy ý người dùng nhập.

**Backend:** [server/index.ts](frontend/server/index.ts), `/api/upload` dòng 85–103, tự tính lại trên Buffer:

```typescript
"0x" + createHash("sha256").update(data).digest("hex") !== challenge.hash
```

Mã sai -> HTTP 400, không upload. Kiểm tra này ngăn client ký hash A nhưng gửi byte B. Không dùng Keccak-256 để hash file. Trong Solidity, `keccak256("ISSUER_ROLE")` phục vụ định danh role, Ethereum và ABI cũng dùng Keccak-256 cho mục đích khác. SHA-256, Keccak-256 và SHA3-256 không phải ba tên của cùng một thuật toán.

**Smart Contract:** [DocumentRegistry.sol](blockchain/contracts/DocumentRegistry.sol), nhận `bytes32` đã tính off-chain, không tự tính lại từ file. Key mapping là hash; khi xác minh, dựa vào key và status. Điều kiện ứng dụng: `H(file) = h_đăng_ký` và `status(h_đăng_ký) = Active`. Nếu status Revoked vẫn khớp file gốc nhưng không còn hiệu lực.

Nguồn: [NIST FIPS 180-4 Secure Hash Standard](https://doi.org/10.6028/NIST.FIPS.180-4), [MDN SubtleCrypto.digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest).

## 5. IPFS, CID và Pinata

### 5.1 Tại sao không gửi nguyên file lên Smart Contract?

File 10 MiB chứa hơn 10 triệu byte; ghi vào storage on-chain vừa tốn chi phí, chậm, công khai vĩnh viễn và gặp giới hạn giao dịch/block. Hệ thống chỉ cần điểm tham chiếu và dấu vân tay: SHA-256 luôn 32 byte, địa chỉ 20 byte, timestamp uint256, status và CID chuỗi. File giữ ngoài chain. Không có phép nào biến file thành hash rồi giải ngược để lấy file; CID là định danh để tìm byte trên IPFS.

### 5.2 IPFS content addressing

HTTP thông thường định vị theo nơi lưu (URL host/path). IPFS (InterPlanetary File System) tham chiếu theo nội dung (content addressing). Khi import, dữ liệu có thể được chia thành các block và tổ chức Merkle DAG/UnixFS; CID của root xác định phiên bản nội dung theo cách import. Node/gateway tìm nội dung theo CID; pin giữ dữ liệu không bị garbage collection tại node/dịch vụ pinning. CID không chứa địa chỉ server, không tự đảm bảo còn node phục vụ hoặc tồn tại vĩnh viễn. IPFS không phải blockchain và không có Smart Contract/gas cho việc lưu file của đề tài.

### 5.3 CID khác SHA-256 như thế nào? Ví dụ thực nghiệm

| SHA-256 tài liệu | CID IPFS |
|---|---|
| Dấu vân tay 32 byte của file nguyên gốc | Định danh nội dung IPFS có thông tin phiên bản, codec, multihash và biểu diễn |
| Dùng làm khóa mapping và đối chiếu byte | Dùng truy xuất nội dung đã pin |
| Hex 64 chữ số (+ 0x) | Có thể biểu diễn qua nhiều dạng, ví dụ CIDv1 base32 bắt đầu `b` |
| Không phụ thuộc cách chia block IPFS | Có thể đổi nếu cách chunking/codec/DAG khác, dù file gốc giống nhau |

Mẫu đã phát hành trên Local và Sepolia:

```text
SHA-256 = 0x04251e54c3868c23bbf44505e4b3c0d8dc0e5088d0297d909a33bfcb207f49a2
CID = bafkreiaeeupfjq4grqr3x5cfaxslhqgy3qhfbcgqff6zbgrtx7fsa72jui
```

Đã giải mã base32 của CID này (bỏ multibase `b`; kiểm tra bằng script chỉ đọc): byte `01 55 12 20` + `04251e54...7f49a2`. Giải nghĩa: CIDv1 (01), codec raw (55), mã multihash SHA2-256 (12), độ dài digest 32 byte (20 hex), tiếp theo là digest. **Ở file nhỏ cụ thể này**, CID raw chứa đúng SHA-256 file; không được suy rộng cho mọi CID (với UnixFS/DAG root, multihash có thể hash block root thay vì toàn file gốc). Cùng CID của mẫu xuất hiện trên hai mạng vì IPFS không phụ thuộc Chain ID. Không gọi CID là SHA-256 dạng hex.

### 5.4 Pinata làm gì và làm thế nào?

Pinata là nhà cung cấp pinning/IPFS API. Trong project, frontend không gọi trực tiếp Pinata vì JWT sẽ bị lộ; Express backend nhận file đã xác thực, tạo `FormData` đặt `network=public`, `file` là Blob byte gốc, POST endpoint upload v3 kèm header Authorization Bearer từ biến `PINATA_JWT`. Backend lấy `payload.data.cid`, kiểm tra chuỗi ký tự/dung lượng theo regex rồi trả JSON `{cid}` về frontend. Mã nguồn [server/index.ts](frontend/server/index.ts), dòng 107–123; dịch vụ gọi API [ipfsService.ts](frontend/src/services/ipfsService.ts), dòng 11.

JWT là thông tin xác thực **dịch vụ Pinata**, khác khóa ví và khác chữ ký tài liệu. JWT không phải thứ contract kiểm tra, không được đưa vào `VITE_`. Giao dịch on-chain chỉ ghi CID và metadata sau khi upload. Pinata có thể pin/deduplicate file cùng CID; project không quản lý danh sách pin hoặc unpin tự động. Backend không lưu file lâu dài hoặc lập DB nội bộ: Buffer trong RAM, rồi gửi đi. Pinata có bản file public; người khác có thể lấy/sao chép/pin. Thu hồi trên chain không gọi Pinata để xóa. Không có chức năng tải lại file IPFS ngay trong DApp, chỉ hiển thị CID; có thể xem file mẫu qua Pinata hoặc gateway hỗ trợ. Không upload file nhạy cảm, không xem “không biết CID” là biện pháp bảo mật.

Nguồn: [IPFS content addressing](https://docs.ipfs.tech/concepts/content-addressing/), [IPFS persistence/pinning](https://docs.ipfs.tech/concepts/persistence/), [Pinata quickstart](https://docs.pinata.cloud/quickstart).

## 6. Private Key, Public Key, địa chỉ và chữ ký số

### 6.1 Mô hình khóa bất đối xứng

Private Key là bí mật giúp ký; Public Key dùng xác minh. Ethereum dùng ECDSA trên đường cong secp256k1 cho chữ ký tài khoản theo mô hình EOA thông thường. Khóa riêng là số d trong miền hợp lệ, public key Q = d·G (phép nhân điểm elliptic). Ethereum lấy 20 byte cuối của Keccak-256 trên biểu diễn public key không nén (64 byte tọa độ x,y, bỏ prefix 04) làm địa chỉ. Địa chỉ công khai không thể thay cho private key, biết địa chỉ không giúp ký tùy ý. Checksum hex dùng để giảm lỗi gõ, không phải mã hóa. Seed phrase dùng khôi phục nhóm khóa, không gửi cho ứng dụng/faucet.

Chữ ký ECDSA về bản chất dùng hash thông điệp z, nonce mật mã k và private key d để sinh (r,s): `R=kG`, `r=x_R mod n`, `s=k^(-1)(z+r*d) mod n`, với n là bậc nhóm và k phải hợp lệ, bí mật/không tái sử dụng nguy hiểm. Xác minh: `w=s^(-1)`, `u1=z*w`, `u2=r*w`, tính `u1G+u2Q` và so hoành độ mod n với r, kèm các kiểm tra hợp lệ. Ethereum chữ ký có thông tin khôi phục/chọn public key; thư viện đảm nhiệm. Đây chỉ là nguyên lý giáo dục, **project không tự cài đặt ECDSA**. Nonce mật mã k khác transaction nonce và UUID challenge của API.

### 6.2 Hai chữ ký khi phát hành

| | Lần 1: signMessage | Lần 2: ký transaction |
|---|---|---|
| Mục đích | Chứng minh ví chấp thuận upload cụ thể | Chấp thuận gọi Smart Contract |
| Nội dung | Thông điệp challenge có chain, contract, ví, hash, tên, size, nonce, hạn dùng | Thông tin giao dịch gồm calldata, chain ID, nonce, phí... |
| Nơi xác minh | Backend `verifyMessage(message, signature)` | Quy tắc Ethereum/contract |
| Gas | Không có transaction on-chain | Có gas từ ví test |
| Lưu | Challenge Map/RAM tạm, chữ ký HTTP tạm | Transaction/receipt trên chain |

`signMessage` của ethers/MetaMask thông thường ký thông điệp theo quy ước Ethereum signed message (EIP-191: prefix `\x19Ethereum Signed Message:\n` và độ dài byte trước khi băm). Backend dùng ethers `verifyMessage` trên **cùng message** để khôi phục địa chỉ ký. Không nhầm chữ ký này với SHA-256 file và không coi là chữ ký số pháp lý của tài liệu. Smart Contract dựa vào `msg.sender` và AccessControl, không nhận signature upload trong hàm đăng ký. Giao thức upload không thể tự động tạo quyền Issuer.

### 6.3 Khóa nằm đâu và ai quản lý?

- Ví MetaMask giữ khóa riêng thuộc quyền người dùng. Frontend `window.ethereum` gửi đề nghị/chữ ký, không đọc private key. User xác nhận hoặc từ chối.
- Hardhat deploy local sử dụng tài khoản mặc định; khóa thử đã công khai. Sepolia deploy bằng private key **tài khoản test chuyên dụng** được đọc từ `blockchain/.env`; chỉ Hardhat cần đọc. Không dùng tài khoản chứa tài sản thật, không chia sẻ khóa hoặc seed, không chụp vào báo cáo. Cẩn trọng khi đã export khóa, tách biệt môi trường. DApp không cần khóa này để hoạt động sau deploy.
- Pinata JWT chỉ backend đọc từ `frontend/.env`; không thuộc blockchain wallet.

Nguồn: [Ethereum accounts](https://ethereum.org/developers/docs/accounts/), [ethers v6 signing messages](https://docs.ethers.org/v6/getting-started/), [EIP-191](https://eips.ethereum.org/EIPS/eip-191).

## 7. Solidity và Smart Contract DocumentRegistry

### 7.1 Kiến thức ngôn ngữ và cấu trúc

Solidity là ngôn ngữ hướng contract, biên dịch thành EVM bytecode và ABI. `pragma solidity ^0.8.28` giới hạn phiên bản tương thích; hardhat.config cố định compiler 0.8.28, optimizer bật 200 runs (không phải chạy test 200 lần). `contract DocumentRegistry is AccessControl` kế thừa cơ chế quyền. NatSpec `@notice`, `@dev`, `@param`, `@return` mô tả API cho người đọc/công cụ. `external` cho gọi từ ngoài; `view` đọc không thay đổi trạng thái, `private` giới hạn truy cập theo ngôn ngữ chứ **không mã hóa** trên mạng công khai. `bytes32` 32 byte, `address` 20 byte, `uint256` 256 bit không âm, `string` động, `enum` các trạng thái quy ước. `calldata` tránh bản sao tham số không cần thiết; `memory` bản trả tạm; `storage` tham chiếu trạng thái.

### 7.2 Schema on-chain (không phải SQL)

Nguồn [DocumentRegistry.sol](blockchain/contracts/DocumentRegistry.sol), dòng 13–30:

```solidity
enum DocumentStatus { NotRegistered, Active, Revoked }
struct Document {
    string ipfsCid;
    address issuer;
    uint256 issuedAt;
    DocumentStatus status;
}
mapping(bytes32 => Document) private documents;
```

| Trường | Kiểu / nơi lưu | Cách lấy | Ý nghĩa |
|---|---|---|---|
| `documentHash` | `bytes32`, key mapping (không lưu lặp trong struct) | Từ SHA-256 file hoặc QR | Khóa định danh hồ sơ trong contract |
| `ipfsCid` | `string` trong storage | `getDocument` | Tham chiếu file IPFS |
| `issuer` | `address` trong storage | `getDocument`, `msg.sender` lúc phát hành | Người phát hành theo địa chỉ |
| `issuedAt` | `uint256` storage, timestamp block | `getDocument` | Giây Unix, không phải timestamp máy người dùng |
| `status` | enum storage | `getDocument` hoặc `verifyDocument` | 0 chưa có, 1 hoạt động, 2 thu hồi |

Giá trị mapping chưa từng ghi trả mặc định: CID rỗng, zero address, timestamp 0, status 0. `documents` không có danh sách key/đếm số bản ghi tự động. Muốn danh sách cần event query hoặc indexer (chưa có UI lịch sử). `mapping private` không cung cấp getter tự động nhưng có `getDocument` public/external. Cấu trúc mapping dùng một slot nền p theo layout Solidity; vị trí giá trị của key bytes32 k bắt đầu tại `keccak256(abi.encode(k,p))`, mỗi member theo quy tắc layout; string ngắn/dài dùng layout riêng. Công thức mô tả cách EVM định vị key, không phải dùng SHA-256 thêm một lần để kiểm tra tính toàn vẹn. Không đoán p khi chưa xem layout compiler, vì còn state của AccessControl. Tra cứu qua key không phải quét tất cả bản ghi, về mô hình số lần truy cập storage không tăng tuyến tính theo số hồ sơ; độ dài CID và RPC vẫn ảnh hưởng.

### 7.3 Máy trạng thái hồ sơ

```mermaid
stateDiagram-v2
    [*] --> NotRegistered
    NotRegistered --> Active: registerDocument (Issuer, hash hợp lệ, CID không rỗng)
    Active --> Revoked: revokeDocument (Admin hoặc Issuer gốc còn quyền)
    Revoked --> Revoked: Lịch sử và metadata giữ nguyên
```

Mã không có hàm khôi phục status Active, không ghi đè/re-register hash đã từng phát hành. Mỗi chain/contract có mapping riêng. `Revoked --> Revoked` trên sơ đồ chỉ thể hiện trạng thái cuối giữ nguyên, không phải thao tác thu hồi lặp được chấp nhận (code revert khi lặp).

### 7.4 Hàm của Smart Contract và kết quả

| Hàm | Dòng | Đầu vào | Thao tác | Điều kiện |
|---|---:|---|---|---|
| `constructor(admin)` | 76 | Địa chỉ Admin | `_grantRole(DEFAULT_ADMIN_ROLE, admin)` | Khác zero address |
| `registerDocument` | 86 | Hash, CID | Ghi struct Active, emit DocumentRegistered | Issuer, hash khác 0, CID không rỗng, status 0 |
| `revokeDocument` | 110 | Hash | `document.status=Revoked`, emit DocumentRevoked | Đã tồn tại, Admin hoặc issuer gốc còn quyền, chưa thu hồi |
| `verifyDocument` | 133 | Hash | Trả true nếu status Active | Không giới hạn người đọc |
| `getDocument` | 141 | Hash | Trả struct memory | Không giới hạn người đọc |

Mỗi custom error cho một lỗi cụ thể (`InvalidAdmin`, `InvalidDocumentHash`, `EmptyIpfsCid`, `DocumentAlreadyRegistered`, `DocumentNotFound`, `DocumentAlreadyRevoked`, `UnauthorizedRevocation`); `onlyRole` của OpenZeppelin phát lỗi từ thư viện nếu thiếu quyền. Revert không cho phép ghi một phần. Event là bằng chứng lịch sử có trong receipt, không thay thế storage để xác minh trạng thái hiện tại. `indexed` giúp lọc theo hash và issuer/revokedBy; CID dạng string không indexed lưu trong data event lúc phát hành. `block.timestamp` là timestamp block, dùng hiển thị ngày, không chính xác tới từng thao tác người dùng và không phải chứng nhận thời gian pháp lý.

Nguồn: [Solidity 0.8.28 documentation](https://docs.soliditylang.org/en/v0.8.28/), [storage layout](https://docs.solidity.org/en/latest/internals/layout_in_storage.html).

## 8. Phân quyền Admin/Issuer bằng OpenZeppelin AccessControl

### 8.1 RBAC (Role-Based Access Control)

RBAC phân quyền theo vai trò: người dùng có thể mang nhiều role, với các thao tác được phân cho từng role. `DEFAULT_ADMIN_ROLE` là bytes32 zero theo AccessControl; `ISSUER_ROLE = keccak256("ISSUER_ROLE")` có giá trị `0x114e74f6ea3bd819998f78687bfcb11b140da08e9b7d222fa9c1f1ba1f2aa122` (đã in trong deploy). Đây là định danh công khai, không phải mật khẩu. Role membership lưu trong contract (`AccessControl` sử dụng các mapping trạng thái cho role và account). Khi deploy constructor cấp Admin ban đầu, không tự cấp Issuer. `grantRole(role, account)` và `revokeRole(role, account)` là API kế thừa, kiểm tra role admin của role đích. Ngoài ra AccessControl có `renounceRole` (tự từ bỏ quyền) nhưng DApp không làm giao diện này.

| Tài khoản | Phát hành | Cấp/thu hồi Issuer qua DApp | Thu hồi tài liệu | Xác minh |
|---|---|---|---|---|
| Admin (không có Issuer) | Không | Có | Mọi hồ sơ Active | Có |
| Issuer | Có | Không | Chỉ hồ sơ của mình, nếu vẫn là Issuer | Có |
| Admin + Issuer | Có | Có | Mọi hồ sơ Active | Có |
| Không có role / đã mất Issuer | Không | Không | Không (trừ khi là Admin) | Có |

Nguồn: [OpenZeppelin Contracts 5.x – Access Control](https://docs.openzeppelin.com/contracts/5.x/access-control), file [DocumentRegistry.sol](blockchain/contracts/DocumentRegistry.sol). Role được quản lý riêng mỗi contract và mạng. Không cần server login/password hay DB user. MetaMask account chỉ là địa chỉ có thể ký; vai trò nằm trên chain.

### 8.2 Công thức kiểm tra quyền thu hồi

Cho `A=hasRole(DEFAULT_ADMIN_ROLE, caller)`, `I=hasRole(ISSUER_ROLE, caller)` và `O=(document.issuer == caller)`. Điều kiện quyền `A OR (I AND O)`. Điều kiện cuối để thao tác hợp lệ còn yêu cầu status Active. Đọc mã Solidity dòng 110–128:

```solidity
bool isAdmin = hasRole(DEFAULT_ADMIN_ROLE, msg.sender);
bool isOriginalIssuer = hasRole(ISSUER_ROLE, msg.sender)
    && document.issuer == msg.sender;
if (!isAdmin && !isOriginalIssuer) {
    revert UnauthorizedRevocation(msg.sender, documentHash);
}
```

| A | I | O | Có quyền nếu hồ sơ Active? | Ví dụ |
|---|---|---|---|---|
| 1 | bất kỳ | bất kỳ | Có | Admin thu hồi document của Issuer B |
| 0 | 1 | 1 | Có | Issuer A thu hồi file mình đã phát hành |
| 0 | 1 | 0 | Không | Issuer A không thu hồi của B |
| 0 | 0 | 1 | Không | Issuer đã bị tước quyền |
| 0 | 0 | 0 | Không | Người ngoài |

Phân biệt **thu hồi quyền Issuer** (`revokeRole`) và **thu hồi tài liệu** (`revokeDocument`): bỏ quyền Issuer không làm toàn bộ hồ sơ cũ tự chuyển Revoked, vì kiểm tra hiệu lực dựa trên status document. Nếu cần vô hiệu hóa hồ sơ cũ, Admin thu hồi từng hash; hiện không có chức năng thu hồi hàng loạt. Không trộn lẫn hai nghiệp vụ.

### 8.3 Vì sao kiểm tra quyền ở ba lớp?

1. UI: `WalletProvider.getRoles` từ RPC và `canIssue`, `canAdmin`, `canRevoke` để gợi ý/disable nút. Dữ liệu UI có thể cũ hoặc bị sửa DevTools.
2. Backend upload: sau chữ ký hợp lệ, đọc `hasRole` ở contract để từ chối sử dụng JWT upload nếu người gọi không có role. Backend không có quyền cấp role.
3. Smart Contract: `onlyRole(ISSUER_ROLE)`, điều kiện `revokeDocument` và AccessControl kiểm tra người gọi thực tế; đây mới là ràng buộc các lời gọi on-chain không thể bỏ bằng cách sửa UI. Có thể gọi contract trực tiếp, vì vậy validation chỉ frontend/backend không thay thế contract.

### 8.4 Rủi ro của Admin

Admin mặc định là quyền mạnh: có thể cấp role, kể cả cấp thêm Admin qua hàm kế thừa. UI chỉ cung cấp quản lý Issuer, không giới hạn API kế thừa của contract. Nếu mất key Admin sẽ khó khôi phục; nếu lộ key, có thể cấp Issuer xấu/thu hồi. Demo chưa triển khai multisig, delay quản trị hoặc recovery. Có thể nghiên cứu AccessControlDefaultAdminRules, multisig, governance/quy trình định danh tổ chức trong tương lai. Không khẳng định cứ dùng OpenZeppelin là hệ thống được audit toàn bộ.

## 9. Gas, Gas Price, phí giao dịch và cách đọc receipt

### 9.1 Gas là đơn vị công việc, không phải ETH

Mỗi thao tác EVM (tính toán, đọc/ghi storage, calldata, event, deploy code...) có chi phí gas theo quy tắc mạng. Gas limit là mức gas tối đa mà giao dịch cho phép; gas used là số thực tế ghi trên receipt; giá mỗi gas thường biểu diễn bằng gwei. `1 ETH = 10^18 wei`, `1 gwei = 10^9 wei`, `1 ETH = 10^9 gwei`. Sau EIP-1559, base fee do giao thức điều chỉnh, priority fee là phần thưởng tip; sender đặt max fee và max priority fee. Với giao dịch kiểu thông thường, `effectiveGasPrice = min(maxFeePerGas, baseFeePerGas + maxPriorityFeePerGas)`, phí thực tế `gasUsed × effectiveGasPrice` (wei); phí base fee bị burn và tip trả theo quy tắc mạng. Đối với loại giao dịch khác, có thể có các thành phần phí bổ sung; trong bảng bên dưới dùng trực tiếp receipt của giao dịch demo.

Ví dụ minh họa, không phải số liệu giao dịch: gasUsed 100.000, giá 2 gwei -> 200.000 gwei = 0,0002 ETH. Nếu revert sau khi đã được đưa vào block, vẫn trả gas đã tiêu tốn. Đọc `eth_call` không phát sinh giao dịch on-chain, người đọc không nộp gas.

### 9.2 Vì sao register thường tốn hơn revoke?

Register ghi metadata (string CID, issuer, timestamp, status) vào storage chưa có dữ liệu và emit event. Revoke chủ yếu đọc quyền, đọc document rồi cập nhật status và emit event, nên thường ít công việc ghi hơn. Deploy lưu bytecode và khởi tạo quyền. Grant/revoke role ghi/cập nhật state role. Gas còn phụ thuộc compiler optimizer, độ dài CID, trạng thái storage trước đó, calldata, fork/rules, wrapper/kiểu transaction, hoàn gas và các yếu tố thực thi. Không suy đoán mỗi hàm có một lượng gas cố định hoặc phí ETH cố định.

### 9.3 Cách tính phí Sepolia từ số liệu kiểm tra trực tiếp

Đã truy vấn receipt của bốn giao dịch Sepolia ngày 23/12/2026 qua RPC. Đây là ETH thử nghiệm; không quy đổi thành VND/USD. `effectiveGasPrice` sau khi đổi hex sang decimal (wei/gas):

| Giao dịch | Gas Used | Effective Gas Price (wei/gas) | Phí (ETH Sepolia, phép nhân thực tế) |
|---|---:|---:|---:|
| Deploy | 5.196.369 | 1.000.000.000 | 0,005196369 |
| Cấp Issuer | 355.872 | 1.500.000.026 | 0,000533808009252672 |
| Phát hành | 906.989 | 1.500.000.024 | 0,001360483521767736 |
| Thu hồi | 37.065 | 1.500.000.025 | 0,000055597500926625 |

Ví dụ thu hồi: `37065 × 1500000025 = 55597500926625 wei`, chia `10^18` -> `0,000055597500926625 ETH`. Gas Used là tổng của giao dịch receipt, **không** tự động bằng gas riêng đoạn code `revokeDocument`. Hai giao dịch grant/issue trên Sepolia có `to` là địa chỉ trung gian `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3`, nhưng event phát từ đúng DocumentRegistry và trạng thái đã thay đổi. Chưa phân tích trace nên không khẳng định loại wrapper/cơ chế riêng tư của ví hay nguyên nhân chính xác của gas cao. Đây là điều cần trung thực khi so sánh với Gas Reporter local. Bằng chứng tx ở chương 15.

Nguồn: [Ethereum gas and fees](https://ethereum.org/developers/docs/gas/), [EIP-1559](https://eips.ethereum.org/EIPS/eip-1559).

## 10. Node.js, npm, Hardhat, compile, deploy và test

### 10.1 Công cụ phát triển

Node.js là runtime JavaScript ngoài trình duyệt, được dùng chạy Hardhat, Vite, Express, TypeScript toolchain. npm quản lý thư viện và script. `package.json` mô tả scripts, dependencies và engines (`node: 22.x`); `package-lock.json` chốt cây dependency; `npm ci` tái tạo theo lockfile. `node_modules` là thư viện đã tải, không commit. `fnm` quản lý phiên bản Node theo môi trường shell; mất lựa chọn khi mở terminal mới nếu không tự động cấu hình. Node 26 khiến EBADENGINE vì project yêu cầu 22, không phải lỗi Solidity. Sử dụng `npm.cmd` trong PowerShell tránh policy chặn `npm.ps1`.

| Công cụ thực tế | Vai trò | Vị trí |
|---|---|---|
| Node v22.24.0 | Runtime/toolchain | Hai thư mục package |
| Hardhat 2.30.0 + hardhat-ethers | Compile, node local, deploy, test, ethers integration | [blockchain/package.json](blockchain/package.json) |
| Solidity 0.8.28 | Viết contract, compiler | [hardhat.config.ts](blockchain/hardhat.config.ts) |
| OpenZeppelin 5.4.0 | AccessControl | [DocumentRegistry.sol](blockchain/contracts/DocumentRegistry.sol) |
| TypeScript / ts-node | Config, deploy, test | [blockchain/tsconfig.json](blockchain/tsconfig.json) |
| Mocha + Node assert | Unit Test, hook beforeEach, kiểm assertions | [DocumentRegistry.test.ts](blockchain/test/DocumentRegistry.test.ts) |
| hardhat-gas-reporter 2.3.0 | Tổng hợp gas offline từ test | [hardhat.config.ts](blockchain/hardhat.config.ts) |
| dotenv | Đọc `.env` vào process.env | deploy config/backend |

Không đổi Node/Hardhat theo lời nhắc `npm audit fix --force`: đã từng giảm audit nhờ overrides đã duyệt, còn advisory low của dependency cũ. Không hy sinh tương thích mà không test. Hardhat 2 là phiên bản chủ đích của môn học; cân nhắc nâng lên Hardhat 3 riêng khi phù hợp.

### 10.2 Compile tạo gì?

```text
Solidity source + OpenZeppelin -> compiler solc 0.8.28 -> artifacts + cache
                                                |         |
                                                |         +-- thông tin build/debug, ABI, bytecode
                                                +-- ABI chép vào frontend/src/abi/DocumentRegistry.json
```

`npm.cmd run compile` gọi Hardhat, nạp config, phân tích import, compiler và optimizer, sinh artifact `artifacts/contracts/DocumentRegistry.sol/DocumentRegistry.json`. Creation bytecode dùng deploy, deployed bytecode là code chạy tại địa chỉ sau deploy. ABI (Application Binary Interface) là mô tả giao tiếp, không phải bytecode và không chứa key. Cache cho compile gia tăng; khi source không đổi có thể trả `Nothing to compile`. Đã có lần `compile -- --force` biên dịch sạch 6 file Solidity thành công bằng compiler 0.8.28 cache đã được kiểm tra. UI dùng riêng ABI JSON đã đối chiếu; nếu thay contract cần compile, cập nhật ABI frontend, deploy lại nếu cần; không tự động lấy code mới chỉ vì sửa file `.sol`.

### 10.3 Deploy (mã [deploy.ts](blockchain/scripts/deploy.ts), dòng 3–41)

1. Chọn `network.name` theo npm script. Hardhat config (dòng 6–31) đọc env; `localhost` chỉ có khi `LOCAL_RPC_URL` có giá trị; Sepolia chỉ kích hoạt khi RPC + private key test hợp lệ theo regex.
2. Lấy signer đầu tiên do Hardhat cung cấp, địa chỉ admin là deployer. Đọc chain ID; từ chối sai chain, Sepolia kiểm tra số dư khác 0 (chưa đảm bảo đủ gas, node còn kiểm tra khi deploy).
3. `ethers.deployContract("DocumentRegistry", [adminAddress])` gửi giao dịch creation/constructor. Constructor cấp DEFAULT_ADMIN_ROLE.
4. `await registry.waitForDeployment()` chờ deployment. Lấy địa chỉ, kiểm tra `hasRole(adminRole, adminAddress)` và `getCode(address)!="0x"`, in ra chain ID, admin, contract, tx hash, issuer role.
5. Người dùng chép địa chỉ vào `.env` hoặc `.env.sepolia` frontend; UI và backend restart khi config đổi. Địa chỉ không phải Private Key. Sepolia có địa chỉ test đã ghi trong README; không deploy lại mỗi lần mở website.

### 10.4 `deploy:local` và `deploy:localhost` khác nhau?

| Lệnh trong blockchain | Network | Thời gian sống |
|---|---|---|
| `npm.cmd run deploy:local` | `hardhat` in-process | Chỉ tồn tại trong tiến trình deploy, không dùng địa chỉ phục vụ DApp |
| `npm.cmd run node` | Hardhat node RPC 8545 | Tồn tại khi node đang chạy |
| `npm.cmd run deploy:localhost` | Node RPC localhost | Contract tồn tại trong node đang chạy |
| `npm.cmd run deploy:sepolia` | Sepolia public | Contract tồn tại trên mạng, không phụ thuộc việc mở terminal của máy |
| `npm.cmd test` | Hardhat default | Network test riêng; không tác động bản deploy Sepolia / node đang chạy |

Đọc thêm: [Hardhat 2 docs](https://v2.hardhat.org/docs), [Hardhat 2 configuration](https://v2.hardhat.org/hardhat-runner/docs/config), [Node.js](https://nodejs.org/).

### 10.5 Thói quen chạy thử

Mỗi terminal mới trong PowerShell nên kiểm tra phiên bản:

```powershell
fnm env --shell powershell | Out-String | Invoke-Expression
fnm use 22
node -v
```

`npm.cmd run typecheck` kiểm tra kiểu TypeScript, không phải test logic; `npm.cmd run compile` kiểm tra compile Solidity; `npm.cmd test` kiểm tra nghiệp vụ, không chứng minh toàn bộ bảo mật hay giao diện. Khi mạng local reset, deploy/cấp role/đăng ký lại; Pinata và Sepolia không reset theo. Không gửi file `.env` trong báo cáo hoặc commit. Xem lệnh đầy đủ [README.md](README.md).

## 11. MetaMask, ethers.js, JSON-RPC và ABI

### 11.1 MetaMask và EIP-1193

MetaMask là ví mở rộng trình duyệt; cung cấp provider giao tiếp qua `window.ethereum.request({method, params})`. `eth_requestAccounts` yêu cầu quyền truy cập địa chỉ; `eth_accounts` trả tài khoản đã được cấp quyền cho origin đó; `eth_chainId` trả chain dưới dạng hex; `wallet_switchEthereumChain` đổi chain cho kết nối DApp; nếu báo 4902 thiếu network, code thử `wallet_addEthereumChain`. Người dùng chọn ví, network và xác nhận mỗi yêu cầu. Không bao giờ truyền private key vào frontend để ký. Khi đổi tài khoản trong MetaMask mà UI vẫn hiện Admin, có thể DApp vẫn chỉ có quyền xem Admin: vào Permissions của `127.0.0.1:5174`, cấp quyền chỉ Issuer, refresh; quyền truy cập ví không phải role trên chain. User có thể đọc metadata kể cả không cài MetaMask.

Nguồn: [EIP-1193](https://eips.ethereum.org/EIPS/eip-1193), [MetaMask manage permissions](https://support.metamask.com/more-web3/dapps/manage-dapp-permissions).

### 11.2 Provider và Signer trong ethers v6

[web3.ts](frontend/src/config/web3.ts) lấy public RPC/Chain ID/contract từ `import.meta.env`; `readProvider()` tạo và tái sử dụng `JsonRpcProvider(RPC_URL)` để đọc. [contractService.ts](frontend/src/services/contractService.ts): `reader()` kiểm tra network, code rồi `new Contract(address,abi,provider)`. Với ghi, `walletSigner(expectedAccount)` bọc MetaMask bằng `BrowserProvider`, kiểm tra đúng chain, lấy signer, đối chiếu địa chỉ đã chốt và `getCode`, `writer(account)` tạo Contract có signer. Sau `tx.wait()` trả `receipt.hash` nếu `status=1`. Backend dùng riêng `JsonRpcProvider` chỉ đọc quyền/trạng thái; không deploy/ký on-chain giúp người dùng.

| Thành phần | Nhận dữ liệu | Làm gì | Không làm gì |
|---|---|---|---|
| JsonRpcProvider | URL RPC công khai | Đọc chain, `eth_call`, state/code, receipt | Không có private key người dùng |
| BrowserProvider | injected MetaMask | Kênh ví EIP-1193 | Không giữ key thay ví |
| Signer | account được phép | Yêu cầu ký message/gửi transaction | Không tự cấp quyền contract |
| Contract | address + ABI + runner | Mã hóa/giải mã hàm và kết quả/log | Không lưu file gốc |

### 11.3 JSON-RPC là giao thức gì?

RPC là cách gọi phương thức ở tiến trình/nút mạng từ xa. JSON-RPC 2.0 request/response qua HTTP; example minh họa đọc `eth_chainId`:

```json
{"jsonrpc":"2.0","method":"eth_chainId","params":[],"id":1}
```

Sepolia trả `"result":"0xaa36a7"` (=11155111 decimal). Các method liên quan: `eth_getCode` kiểm tra bytecode, `eth_getBalance` số dư wei, `eth_call` chạy view/simulation, `eth_getTransactionReceipt` kiểm tra receipt, `eth_getLogs` đọc event, `eth_sendRawTransaction` gửi bytes giao dịch đã ký (MetaMask có thể dùng cơ chế gửi phù hợp của ví). Không phải mọi method đều được DApp gọi trực tiếp; ethers và MetaMask chuyển đổi lời gọi mức cao thành RPC phù hợp. RPC khác REST HTTP của Express: cả hai vận chuyển dữ liệu nhưng API Express `/api/upload` phục vụ pinning/challenge, RPC Ethereum đọc/gửi giao dịch. Không gọi RPC Pinata thay thế Ethereum RPC. RPC có thể lỗi mạng/giới hạn truy vấn; không đồng nghĩa dữ liệu hợp đồng đã mất.

### 11.4 ABI và calldata

ABI của `registerDocument(bytes32,string)` mô tả kiểu, tên hàm, mutability, event/error; ethers tính 4 byte selector là 4 byte đầu của Keccak-256 của signature canonical `registerDocument(bytes32,string)` rồi mã hóa tham số: hash bytes32 1 word; offset tới dữ liệu string động; độ dài string, dữ liệu và padding 32 byte. Không dùng SHA-256 file để tính selector. Khi gọi view, ethers decode ABI tuple thành `ipfsCid`, `issuer`, `issuedAt` bigint, `status`. Event topic0 là Keccak-256 signature event; indexed lưu topic, các trường còn lại ABI encode vào data. Node không chạy TypeScript/React; nó thực thi bytecode bằng calldata đã mã hóa.

Ví dụ pseudo call trong [contractService.ts](frontend/src/services/contractService.ts), dòng 45:

```typescript
const contract = await writer(account);
const tx = await contract.registerDocument(normalizeHash(hash), cid);
const receipt = await tx.wait();
```

`tx` có hash ngay khi gửi thành công, receipt xuất hiện khi được đưa vào block. Project chờ receipt trước khi báo phát hành thành công. Sau đó hash giao dịch và message chỉ nằm trong React state hiển thị; chuyển trang làm mất UI, không xóa transaction. Có thể truy xuất lại event như quá trình kiểm thử đã làm.

Nguồn: [ethers v6 docs](https://docs.ethers.org/v6/getting-started/), [Ethereum JSON-RPC](https://ethereum.org/developers/docs/apis/json-rpc/), [Solidity ABI specification](https://docs.soliditylang.org/en/v0.8.28/abi-spec.html).

## 12. React, TypeScript, Vite, Express và công nghệ hỗ trợ

### 12.1 Frontend: từng công nghệ để làm gì?

| Công nghệ/thư viện | Trách nhiệm cụ thể |
|---|---|
| HTML/CSS | Giao diện form, thông báo, bố cục, màu trạng thái; [index.html](frontend/index.html), [styles.css](frontend/src/styles.css) |
| JavaScript/TypeScript | Hàm bất đồng bộ async/await, kiểu File, kiểu DocumentInfo, Promise, bigint; TypeScript kiểm lỗi kiểu lúc build, trình duyệt chạy JS |
| React 19 | Render component, state, effect, JSX và form theo trạng thái; không phải DB |
| React DOM | Gắn React root vào DOM qua `createRoot` [main.tsx](frontend/src/main.tsx) |
| React Router | Điều hướng SPA `/verify`, `/issue`, `/admin`; `/` chuyển sang `/verify`, query QR |
| React Context | `WalletContext` chia sẻ wallet/account/roles chung; đổi trang giữ Provider nhưng page state unmount |
| ethers v6 | Blockchain reads/writes và chữ ký ví |
| qrcode.react | QRCodeCanvas từ URL; mức sửa lỗi M, size 148, margin 4; không mã hóa tài liệu hay xác thực chữ ký |
| Web Crypto | Tính SHA-256 file ở browser |
| Vite | Dev server, hot reload, bundle, mode và HTTP proxy; không phải pinning hoặc blockchain node |
| tsx | Chạy TypeScript backend trên Node |

React `useState` giữ snapshot state trong component; setter tạo render mới. `useEffect` đăng ký/cleanup listener ví và tự tra cứu khi query QR đổi; `useRef` lưu revision/generation chống kết quả async cũ ghi đè sau đổi wallet/query. `useCallback` ổn định hàm refresh dùng trong effect. Async/await chờ các network promises không khóa render toàn bộ ứng dụng; `busy` disable nút để giảm thao tác trùng, không thay thế bảo vệ contract. UI hiện thực chức năng bằng event `onClick`/`onChange`, không có localStorage/indexedDB lưu lịch sử. Hash và CID giữ trong `IssuePage` state, kết quả mở QR ở `VerifyPage`, `AdminPage` giữ lookup và message. Khi reload/đổi trang, state của page mất; thông tin on-chain vẫn còn.

### 12.2 Backend Express và các API

Express chạy trong Node, cung cấp REST API local. [server/index.ts](frontend/server/index.ts) đọc config theo profile, app.listen host `127.0.0.1`, port mặc định 3001 (Local) / 3002 (Sepolia). Node HTTP nhận request `express.json` tối đa 8 KiB hoặc `express.raw` tối đa 10 MiB, sau đó validate, trả JSON. Middleware `/api` thiết lập `Cache-Control: no-store`, kiểm tra origin/host khi có Origin; kiểm tra này không phải lớp xác thực duy nhất. Backend không cần private key blockchain, không đăng ký on-chain, không lưu file vào đường dẫn disk, không dùng SQL/NoSQL/ORM. Dùng crypto `createHash`, `randomUUID`, thư viện ethers `verifyMessage`, `JsonRpcProvider`, `Contract`, `FormData`/`Blob`/`fetch` của Node, timeout 90 giây.

| Endpoint | HTTP / payload | Thành công | Lỗi phổ biến |
|---|---|---|---|
| `/api/health` | GET | `ok`, chainId, cờ blockchainConfigured/pinataConfigured | cờ chỉ cấu hình có mặt, không đảm bảo RPC/JWT hoạt động |
| `/api/challenge` | POST JSON `{address,hash,name,size}` | `{id,message,chainId,contract}` | 400 input; 503 cấu hình; 429 vượt 1000 challenge |
| `/api/upload` | POST octet-stream, header `X-Challenge-Id`, `X-Wallet-Signature` | `{cid}` | 401 challenge/chữ ký; 400 mismatch; 403 quyền; 409 trùng; 413 quá lớn; 502 dịch vụ; 503 RPC/contract |

Không có API `/register` hoặc `/verify` lưu database: giao dịch qua ví và tra cứu qua RPC trực tiếp. Cổng Express khác cổng Vite: browser dùng `fetch('/api/...')` tới cùng origin Vite, Vite chuyển tiếp đúng backend. Điều này giảm vấn đề CORS và không để JWT trong JS trình duyệt.

### 12.3 Cấu hình build và môi trường

| Môi trường | Blockchain | API host:port | Vite dev | Build folder |
|---|---|---|---|---|
| Local | `127.0.0.1:8545` | `127.0.0.1:3001` | 5173 (URL in ra có thể khác nếu port bận) | `frontend/dist/` |
| Sepolia | RPC public chọn trong `.env.sepolia` | `127.0.0.1:3002` | 5174 (strictPort) | `frontend/dist-sepolia/` |

Frontend public variables `VITE_RPC_URL`, `VITE_CHAIN_ID`, `VITE_CONTRACT_ADDRESS`, `VITE_PUBLIC_APP_URL` có thể xuất hiện trong bundle, không chứa key riêng/JWT. RPC public cho Sepolia không yêu cầu key. Vite `loadEnv` đọc theo mode; `--mode sepolia` ưu tiên `.env.sepolia`; vite.config kiểm tra chain và port, chọn outDir. Express chạy `--sepolia` đọc profile trước rồi `.env` để lấy JWT, với quy tắc thông thường dotenv không ghi đè biến đã tồn tại; không tự đọc tất cả mode của Vite. Cấu hình trong môi trường shell có thể ưu tiên hơn file, vì vậy code kiểm tra chain ID và API port. Hardhat config dùng `blockchain/.env` riêng. Các mẫu [blockchain/.env.example](blockchain/.env.example), [frontend/.env.example](frontend/.env.example), [frontend/.env.sepolia.example](frontend/.env.sepolia.example) không chứa bí mật.

JWT và private key thật chỉ có trong `.env` local cần thiết. [.gitignore](.gitignore) chặn `.env`, `.env.*` ngoại trừ các file mẫu; dist, artifacts, cache, node_modules không commit. Lúc Phase 4 workspace không có Git metadata nên chưa kiểm tra lịch sử commit, không được coi .gitignore là công cụ xóa key đã từng commit. Build cuối đã rà soát **giá trị JWT và key test Sepolia hiện tại** không xuất hiện trong hai bundle (không in giá trị). `build` chạy typecheck rồi Vite; `build:sepolia` chạy typecheck rồi Vite mode Sepolia. Preview để kiểm thử bản build, không phải production hosting. `VITE_PUBLIC_APP_URL` đặt origin QR nếu có; localhost không thể chia sẻ qua điện thoại khác trừ khi triển khai một origin thực sự truy cập được và cấu hình mạng thích hợp.

Nguồn: [React state](https://react.dev/learn/state-as-a-snapshot), [TypeScript handbook](https://www.typescriptlang.org/docs/handbook/intro.html), [Vite env and modes](https://vite.dev/guide/env-and-mode.html), [Express](https://expressjs.com/), [Node.js crypto](https://nodejs.org/api/crypto.html), [Pinata upload files](https://docs.pinata.cloud/files/uploading-files).

## 13. Kiến trúc, nơi lưu dữ liệu và toàn bộ luồng chạy

### 13.1 Sơ đồ tổng thể

```mermaid
flowchart TD
    U[Người dùng chọn file / nhập hash / quét QR] --> UI[React DApp trong browser]
    UI --> H[Web Crypto SHA-256]
    UI -->|eth_call đọc metadata/role| R[RPC Local hoặc Sepolia]
    R --> C[DocumentRegistry trên EVM]
    UI -->|Xin ký message hoặc transaction| M[MetaMask giữ khóa ví]
    M -->|Giao dịch ghi đã ký| R
    UI -->|HTTP /api/challenge, /api/upload| V[Vite proxy]
    V --> B[Express backend]
    B -->|SHA-256, verifyMessage, đọc quyền/status| R
    B -->|FormData public và JWT server-only| P[Pinata]
    P --> IP[IPFS file public được pin]
    P -->|CID| B
    B -->|CID JSON| UI
    C -->|metadata/status/receipt qua RPC| R
    UI --> QR[URL hash+chainId+contract / QR PNG]
```

Mô hình có ba đường giao tiếp: (1) browser đọc Ethereum RPC; (2) browser xin ví ký để ghi Ethereum; (3) browser gửi file qua Express/Vite proxy để pin IPFS. Express cũng đọc Ethereum RPC nhằm kiểm tra quyền, không ký giao dịch. Smart Contract không biết HTTP Pinata, không gọi backend, không nhận byte file gốc. Khi xác minh file, đường (3) không tham gia. Không cần Pinata hoạt động chỉ để đọc metadata Blockchain; truy xuất bản file từ CID lại cần node/provider đang lưu.

### 13.2 Bảng quan trọng nhất: dữ liệu nào được lưu ở đâu?

| Dữ liệu | Nguồn tạo | Nơi tồn tại/lưu bền | Mục đích và thời gian sống |
|---|---|---|---|
| File gốc | Người dùng tạo/chọn | Ổ đĩa máy người dùng; file public được pin ở Pinata/IPFS sau upload | Chứa byte gốc. Không ghi file vào EVM, không lưu DB backend |
| File `File`/ArrayBuffer | File input của browser | RAM/quyền truy cập do browser cấp trong page; ArrayBuffer tạm | Đọc byte và tính SHA-256; xác minh không upload |
| SHA-256 | Web Crypto; backend tính lại | State React tạm; trở thành key `documents` và xuất hiện trong calldata/event on-chain | Định danh byte file và tra cứu |
| CID | Pinata/IPFS trả từ upload | React state; Pinata/IPFS; `Document.ipfsCid` và log đăng ký | Tham chiếu nội dung, không phải file/raw bytes |
| Issuer | `msg.sender` lúc đăng ký | `Document.issuer` và event | Xác định địa chỉ phát hành, do contract lấy, không do client tự khai |
| IssuedAt | `block.timestamp` | `Document.issuedAt` + event | Thời gian block lúc phát hành, timestamp giây; UI format locale |
| Status | Contract | `Document.status` | 0/1/2; chỉ giao dịch hợp lệ đổi 0→1→2 |
| Role | Constructor, grantRole, revokeRole | AccessControl storage | Quyền của địa chỉ trên từng mạng/contract |
| Transaction hash/receipt/log | Ethereum/Hardhat | Blockchain/history/receipt node; UI tạm | Bằng chứng giao dịch và kết quả; có thể đọc RPC/explorer, không lưu vào struct |
| **Private Key** | Wallet test | Trình quản lý ví và, để deploy Sepolia bằng Hardhat, blockchain `.env` local test-only | Ký; bí mật, không được ghi ra chain hoặc frontend |
| Public address | Từ public key, wallet trả | MetaMask, React state, role, metadata/tx on-chain | Ví được kết nối/phân quyền |
| **Pinata JWT** | Pinata cấp token API | `frontend/.env`, `process.env` backend RAM | Xác thực HTTP Pinata; không đưa cho MetaMask/Smart Contract/Frontend bundle |
| Upload challenge (UUID, message, expires, size, name, hash, address) | Express API | `Map<string, Challenge>` RAM trong backend | Hạn 120 giây, tối đa 1.000 challenge chưa hết hạn, xóa khi dùng; restart mất |
| Chữ ký upload | MetaMask ký challenge | Trả browser và header HTTP đến backend, xử lý tạm | Xác thực thông điệp; không lưu vào mapping/DB, không có gas |
| Raw upload Buffer/form | Express nhận và dựng | RAM backend, gửi HTTP Pinata | So hash/size/định dạng; không ghi file vào thư mục `frontend/server` |
| Tên/kích thước file | Người dùng/browser | State, signed challenge, metadata của request upload/Pinata | Validate/chỉ dẫn; không phải trường contract riêng |
| QR PNG/URL | React `QRCodeCanvas`, config `verificationUrl` | Canvas RAM; file PNG trên máy khi user nhấn tải; URL có thể được copy/chia sẻ | Tra cứu hash, chain ID, contract; không chứa key/JWT/CID nguyên file |
| RPC URL, Chain ID, contract address | Env profile | Public config Frontend bundle và Node process env | Chọn mạng/contract, không phải dữ liệu người dùng |
| Thông báo, busy, lỗi, kết quả tra cứu, tx hash đang hiển thị | Component state | RAM browser | Reload/đổi page mất; không phải Blockchain bị mất |
| Build artifact/ABI | Compiler Hardhat | `blockchain/artifacts`, ABI JSON frontend | Code deploy và giao diện gọi hàm |

**Không có database MySQL/SQLite/MongoDB trong project.** Nếu hỏi "file lưu ở máy hay blockchain?": bản file ban đầu ở máy bạn, bản mẫu được pin IPFS qua Pinata, blockchain chỉ lưu hồ sơ metadata. Nếu hỏi "quyền admin lưu đâu?": contract storage trên chain, không lưu trong React, không nằm ở MetaMask (ví chỉ quản lý khóa/kết nối). Khi Local reset, tài liệu trên IPFS và file trên ổ đĩa vẫn còn, nhưng state chain local biến mất. Khi frontend/backend tắt, Sepolia vẫn tồn tại; backend restart làm mất challenge còn chờ, không mất hồ sơ. Nếu Pinata không trả file, metadata vẫn tra được nhưng có thể không lấy được nội dung IPFS nếu không còn node phục vụ.

### 13.3 Luồng 0 — Khởi động, build, chọn môi trường

**Local:** mở node `blockchain/npm.cmd run node`; deploy `deploy:localhost`; set địa chỉ trong `frontend/.env`; chạy API `npm.cmd run api` và frontend `npm.cmd run dev`. **Sepolia:** không chạy node local; deploy `deploy:sepolia` một lần bằng test wallet; set `frontend/.env.sepolia` địa chỉ; chạy API `npm.cmd run api:sepolia`, frontend `npm.cmd run dev:sepolia`. Hai API port, profile và chain khác nhau. `main.tsx` render App; App chứa BrowserRouter + WalletProvider, `/` điều hướng `/verify`. Navbar hiển thị route, địa chỉ rút gọn, role (ưu tiên nhãn Admin nếu có cả hai quyền). `configReady` kiểm tra URL, valid address, chain phù hợp mode; reader kiểm tra RPC trả đúng network và code tồn tại. Không mở `.env` để dán key vào giao diện.

### 13.4 Luồng 1 — Kết nối ví và kiểm tra role

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant UI as WalletProvider
    participant M as MetaMask
    participant R as RPC / Registry
    U->>UI: Kết nối ví
    UI->>M: eth_requestAccounts
    M-->>UI: Tài khoản được cấp quyền
    UI->>M: eth_accounts + eth_chainId
    M-->>UI: Địa chỉ, Chain ID
    UI->>R: hasRole(Admin), hasRole(Issuer)
    R-->>UI: 2 boolean
    UI-->>U: Hiển thị vai trò và thao tác được phép
```

1. Nếu chưa có MetaMask, DApp báo lỗi khi bấm kết nối; trang xác minh vẫn dùng RPC đọc độc lập.
2. `connect` xin địa chỉ, `refresh` lấy tài khoản đầu tiên đã cấp và chain hiện tại; khởi tạo roles false, chỉ hỏi role nếu account tồn tại và chain đúng. Nếu sai chain, nút đổi mạng gọi `wallet_switchEthereumChain` hoặc thêm network khi code 4902, rồi refresh.
3. Sự kiện `accountsChanged`, `chainChanged`, `disconnect` kích hoạt refresh; useRef revision bỏ kết quả async cũ, tránh role ví trước ghi đè role hiện tại. Bấm chip địa chỉ cũng refresh. Wallet context lưu account/chain/role/busy/error trong RAM. MetaMask Permissions cho phép từng origin truy cập đúng account; không cần chạy lại deploy khi đổi ví.
4. DApp dùng role để bật nút, nhưng ghi thực tế kiểm tra lại `walletSigner(expectedAccount)`, nếu ví đổi giữa chừng thì yêu cầu thử lại. On-chain quyền không mất khi đóng tab, disconnect chỉ làm mất kết nối.

### 13.5 Luồng 2 — Admin cấp/thu hồi quyền Issuer

Admin chọn tab `/admin`, nhập địa chỉ Issuer, nhấn cấp/thu hồi. UI kiểm tra canAdmin; gọi `changeIssuerRole(account,address,grant)` validate address khác zero, lấy ISSUER_ROLE từ contract, ký transaction `grantRole` hoặc `revokeRole` qua MetaMask, chờ receipt. AccessControl kiểm tra caller có admin role. Thành công -> role membership đổi trong storage, event RoleGranted/RoleRevoked; frontend báo hash và refresh. Địa chỉ Issuer không cần gửi key, Admin không nhận khóa Issuer. Khi Issuer kết nối đúng account, `getRoles` đọc lại -> quyền phát hành. Nếu user từ chối hoặc thiếu Gas/quyền, role không được cấp. Thu hồi quyền không tự thu hồi tài liệu của Issuer.

### 13.6 Luồng 3 — Phát hành tài liệu (chi tiết từng request)

```mermaid
sequenceDiagram
    actor U as Issuer
    participant F as IssuePage + services
    participant W as MetaMask
    participant B as Express
    participant R as RPC / Registry
    participant P as Pinata/IPFS
    U->>F: Chọn file mẫu, đồng ý công khai
    F->>F: validateFile, SHA-256 byte
    F->>R: getRoles + getDocument(hash)
    R-->>F: Issuer=true, status=0
    F->>B: POST /api/challenge(address,hash,name,size)
    B-->>F: id, message, chainId, contract
    F->>W: signMessage(message)
    W-->>F: Signature
    F->>B: POST /api/upload (file bytes + id + signature)
    B->>B: expiry, single use, verifyMessage, hash/size/type
    B->>R: chain/code/role/status
    R-->>B: hợp lệ
    B->>P: POST FormData file, network=public, JWT
    P-->>B: CID
    B-->>F: CID
    F->>W: registerDocument(hash,cid)
    W->>R: Gửi giao dịch ký bởi ví
    R-->>F: receipt, event, state Active
    F-->>U: hash, CID, TX, mã QR
```

**Tiền kiểm ở frontend:** `choose(file)` reset trạng thái file cũ, validate rỗng/size/extension. `issue()` chỉ chạy khi file, checkbox public sample, chain/account đúng và Issuer, không busy. Chụp `account` của lần thao tác. `sha256File` tính digest, `getRoles(account)` kiểm tra quyền mới nhất và `getDocument(digest)` yêu cầu status=0; nếu Active hoặc Revoked -> dừng, tránh upload thừa. State setHash/digest được giữ ở browser, không ghi chain ở bước này.

**Xin quyền upload:** `uploadPublicSample` lấy signer đúng account, POST JSON qua Vite proxy tới `/api/challenge`. Client chọn tên, size, hash và địa chỉ (không gửi file hay khóa ở bước này). Server checkConfig, validate input, xóa challenge hết hạn, giới hạn số challenge, tạo UUID/expiration và message ràng buộc contract, chain, wallet, hash, name, bytes, nonce, expires. Trả JSON. Frontend kiểm phản hồi `chainId`/`contract` đúng cấu hình trước khi xin MetaMask ký message. Chữ ký này không có gas và chưa tạo hồ sơ. Nếu reject -> lỗi, không upload/đăng ký.

**Upload thật:** gửi raw byte `application/octet-stream` và 2 header; backend lấy challenge, kiểm hết hạn, xóa một lần trước cả khi kiểm chữ ký, verifyMessage phải khôi phục đúng địa chỉ. Buffer phải đúng length/size/giới hạn, có magic bytes/định dạng cơ bản phù hợp tên và SHA-256 giống challenge. Server tiếp tục dùng RPC xác minh chain, bytecode contract, hasRole ISSUER_ROLE và status=0. Chỉ sau mọi điều kiện mới gửi FormData + JWT qua HTTPS Pinata. File tới IPFS, nhận CID, backend kiểm tra response rồi trả JSON CID. Browser giữ cid/uploadedBy state. Nếu server trả lỗi, chưa gửi transaction; nếu upload đã đi xa nhưng response lỗi, có thể còn file đã pin.

**Ghi hồ sơ:** frontend gọi `registerDocument(account,digest,cid)`; signer kiểm chain/account/code lần nữa; người dùng ký giao dịch. Contract thực thi `onlyRole`, không cho hash zero, CID rỗng, hoặc hash đã có; tự gán issuer và timestamp, status Active, emit event. Chờ receipt thành công rồi UI báo Tx và QR. Chỉ các metadata nhỏ vào chain, không có file/JWT/challenge. Tra cứu getDocument đã có Active.

**Nhánh lỗi/khôi phục:** upload và register là hai dịch vụ, không phải một transaction atomic. Nếu upload thành công nhưng từ chối signature transaction, CID vẫn có thể public, hồ sơ chưa ghi. Trong cùng page/lần chọn file, `issue()` có thể dùng lại CID nếu hash và account khớp, không upload lại; sau reload/chọn file khác mất cache. Nếu hai issuer cùng đẩy file giống nhau, tiền kiểm có thể cùng pass trước lần ghi; contract chặn đăng ký trùng ở thời điểm giao dịch, không chặn được mọi upload thừa. Sau revoke không thể re-register cùng byte; sửa file trở thành hash khác cần hồ sơ mới, không ghi đè lịch sử. Không xóa file IPFS tự động.

### 13.7 Luồng 4 — Xác minh bằng file

```mermaid
sequenceDiagram
    actor V as Người xác minh
    participant F as VerifyPage
    participant R as RPC / Registry
    V->>F: Chọn file cần kiểm tra
    F->>F: validateFile + SHA-256 local
    F->>R: eth_call getDocument(hash)
    R-->>F: metadata + status
    F-->>V: NotRegistered / Active / Revoked
```

Không upload file, không cần MetaMask, không có CID download bắt buộc. File đọc vào browser, hash normalize rồi gửi trong calldata eth_call. Hệ thống không gửi byte file cho backend/Pinata trong luồng xác minh. RPC nhận hash và các thông tin request mạng, nên không coi tra cứu là hoàn toàn ẩn danh. Kết quả status=1 + hash từ file -> trùng khớp và còn hiệu lực; status=0 -> không tìm thấy chính hash này trên registry hiện tại, không thể biết file từng bị chỉnh sửa từ bản nào; status=2 -> hồ sơ tồn tại nhưng không hiệu lực. Không tìm thấy cũng có thể do file chưa đăng ký, nhầm mạng/contract, chứ không chứng minh người sửa có ý gian lận. `getDocument` trả CID, issuer, issuedAt để hiển thị nếu status khác 0. Nếu không kết nối RPC, hiển thị lỗi, không giả định “chưa đăng ký”.

### 13.8 Luồng 5 — Xác minh hash/QR và tải QR

Khi có kết quả hồ sơ đã đăng ký, QRCodeDisplay gọi `verificationUrl(hash)`:

```text
http://127.0.0.1:5174/verify?hash=0x...&chainId=11155111&contract=0x88c75A2...
```

URL minh họa (rút gọn hash/contract). Origin lấy `VITE_PUBLIC_APP_URL` hoặc `window.location.origin`; kiểm protocol HTTP/HTTPS. Các tham số đầy đủ gồm hash, chainId, contract. QRCodeCanvas mã hóa **URL**, nút sao chép dùng Clipboard API, nút tải PNG lấy `canvas.toDataURL('image/png')` và tải xuống tên `docverify-<prefix>.png`. Không upload QR lên chain, QR chỉ là phương tiện điều hướng, không thay đổi khi document bị thu hồi. Người quét mở URL (browser/router), `useSearchParams` đọc các query; `checkVerificationTarget` nếu chain/contract khác đang chọn thì từ chối, QR legacy chỉ hash vẫn hỗ trợ mà không kiểm đích. UI tự gọi getDocument khi có hash. Nếu Active, ghi rõ đây chỉ là tra cứu hồ sơ, chưa so file. User đổi sang tải file và hash phải trùng QR; nếu khác báo lỗi mismatch trước truy vấn. Nút bỏ ràng buộc QR cho phép tra cứu độc lập; lúc đó người dùng phải tự đảm bảo đúng đích. QR localhost chỉ mở được trên máy host; không phải web public chỉ vì Sepolia là mạng công khai. Không có tích hợp camera scan trong project, thiết bị ngoài đọc QR URL là trách nhiệm của thiết bị/trình duyệt.

### 13.9 Luồng 6 — Thu hồi tài liệu

```mermaid
sequenceDiagram
    actor U as Admin/Issuer gốc
    participant A as AdminPage
    participant R as RPC / Registry
    participant W as MetaMask
    U->>A: Nhập SHA-256, tra cứu
    A->>R: getDocument
    R-->>A: Active + issuer + metadata
    U->>A: Tích xác nhận, Thu hồi
    A->>R: getRoles kiểm tra lại
    A->>W: revokeDocument(hash)
    W->>R: Giao dịch ký
    R->>R: kiểm tra quyền & status, ghi Revoked, emit event
    R-->>A: receipt
    A->>R: getDocument lại
    R-->>A: status=2, metadata vẫn nguyên
```

`find()` normalize hash và đọc hồ sơ. canRevoke yêu cầu kết nối đúng chain, status=1, vai trò Admin hoặc Issuer gốc. User tích checkbox xác nhận vĩnh viễn; `revoke()` đọc role mới nhất rồi gọi writer. Solidity kiểm tra không tồn tại, quyền, đã revoke, rồi cập nhật `document.status`. Metadata/issuer/issuedAt/CID không đổi, event `DocumentRevoked` lưu người thu hồi và timestamp thu hồi (không phải trường struct riêng). UI tra lại state và hiển thị. Xác minh lại file gốc -> status=2; người ngoài và Issuer khác không thể thực thi dù tự sửa UI. Pinata không được gọi, file không bị xóa. Không cần sửa file hoặc tạo file mới để đánh dấu Revoked.

### 13.10 Luồng 7 — Kiểm tra transaction sau khi chuyển trang

Khi receipt trả về, frontend giữ hash trong `useState`; navigate sang page khác làm mất state. Dữ liệu thực tế vẫn ở chain. Có thể xem lịch sử MetaMask Activity, Etherscan hoặc RPC `eth_getTransactionReceipt`; dùng ABI `queryFilter(DocumentRegistered(hash))`/`DocumentRevoked(hash)` từ block deploy hoặc khoảng phù hợp, lọc event address đúng registry rồi lấy transactionHash. Đây là phương pháp đã dùng kiểm tra hiệu lực thực tế. Không có trang lịch sử tất cả tài liệu hoặc cơ sở dữ liệu indexer trong hiện trạng.

**Bài tập Feynman:** tự vẽ lại 3 mũi tên “file → Pinata”, “hash/CID → Smart Contract”, “file kiểm tra → hash → đọc contract”. Nếu không giải thích được mũi tên nào cần MetaMask, nơi nào chứa private key, nơi nào có file, đọc lại bảng 13.2 và sơ đồ 13.6. Đây là trọng tâm của báo cáo.

## 14. Phân tích mã nguồn, thuật toán và xử lý lỗi theo từng chức năng

### 14.1 Bản đồ source code

Khi bảo vệ, có thể mở từng đường dẫn dưới đây để chỉ đúng phần cài đặt thay vì đọc toàn bộ source. Số dòng là vị trí bắt đầu tại phiên bản hiện tại; Markdown viewer không hỗ trợ nhảy dòng thì mở file và tìm tên hàm bằng Ctrl+F.

| File trong project | Dòng/hàm chính | Nhiệm vụ |
|---|---|---|
| [AGENTS.md](AGENTS.md) | Mục 1, 2 | Quy tắc làm việc từng phase, cấu trúc, bảo mật |
| [README.md](README.md) | Mục 3–9 | Setup, chạy, demo và kết quả đã đo |
| [.gitignore](.gitignore) | Env, dependency, build | Chặn file bí mật và sản phẩm build khỏi commit thông thường |
| [blockchain/package.json](blockchain/package.json) | scripts, engines, overrides | Node 22, hardhat compile/test/deploy, dependencies |
| [blockchain/hardhat.config.ts](blockchain/hardhat.config.ts) | dòng 6–34 | dotenv, compiler 0.8.28, network, gas reporter offline |
| [DocumentRegistry.sol](blockchain/contracts/DocumentRegistry.sol) | dòng 13–30, 86, 110, 133, 141 | Role/enum/struct/mapping, đăng ký, thu hồi, verify/get |
| [deploy.ts](blockchain/scripts/deploy.ts) | `main` dòng 3 | Chọn signer, kiểm mạng, deploy và kiểm code/quyền |
| [DocumentRegistry.test.ts](blockchain/test/DocumentRegistry.test.ts) | `expectRevert` 37, `beforeEach` 98, nhóm 111/168/255/292 | Test hành vi và ABI custom errors |
| [blockchain/tsconfig.json](blockchain/tsconfig.json) | compilerOptions | TypeScript cho script/config/test |
| [frontend/package.json](frontend/package.json) | scripts | API, Vite local/Sepolia, typecheck/build/preview |
| [frontend/vite.config.ts](frontend/vite.config.ts) | dòng 4–15 | Profile, chain ID/port, proxy, bundle |
| [frontend/tsconfig.json](frontend/tsconfig.json) | compilerOptions/include | Kiểm kiểu cả frontend/server/config |
| [frontend/index.html](frontend/index.html) | root | HTML shell của ứng dụng |
| [frontend/src/main.tsx](frontend/src/main.tsx) | dòng 6 | Tạo React root, StrictMode |
| [frontend/src/App.tsx](frontend/src/App.tsx) | Layout dòng 9, App dòng 18 | Router, WalletProvider, cảnh báo cấu hình và footer network |
| [frontend/src/styles.css](frontend/src/styles.css) | CSS | Layout/typography/status/responsive |
| [frontend/src/abi/DocumentRegistry.json](frontend/src/abi/DocumentRegistry.json) | abi array | Mô tả contract để ethers gọi/parse |
| [frontend/src/config/web3.ts](frontend/src/config/web3.ts) | CHAIN_ID 12; readProvider 21; registryAddress 26; verificationUrl 31; checkVerificationTarget 41 | Kết nối đúng mạng/địa chỉ và QR |
| [frontend/src/components/Navbar.tsx](frontend/src/components/Navbar.tsx) | Navbar | Điều hướng, role label và wallet button |
| [frontend/src/components/WalletConnect.tsx](frontend/src/components/WalletConnect.tsx) | WalletProvider 13, refresh 21, connect 46, switchNetwork 54 | Account, role, chain/sự kiện, request ví |
| [frontend/src/components/QRCodeDisplay.tsx](frontend/src/components/QRCodeDisplay.tsx) | Component 5, copy 10, download 14 | Sinh QR từ URL, copy clipboard, tải PNG |
| [frontend/src/services/hashService.ts](frontend/src/services/hashService.ts) | validateFile 3, sha256File 10, normalizeHash 17 | Kiểm file và SHA-256 |
| [frontend/src/services/contractService.ts](frontend/src/services/contractService.ts) | reader 9, getDocument 17, getRoles 24, walletSigner 31, writer 41, register 45, role 53, revoke 63 | Đọc/ghi qua RPC và MetaMask, kiểm receipt |
| [frontend/src/services/ipfsService.ts](frontend/src/services/ipfsService.ts) | uploadPublicSample 11 | Challenge + ký + upload |
| [frontend/src/pages/IssuePage.tsx](frontend/src/pages/IssuePage.tsx) | choose 22, issue 28 | Luồng phát hành và trạng thái/tái sử dụng CID |
| [frontend/src/pages/VerifyPage.tsx](frontend/src/pages/VerifyPage.tsx) | DocumentDetails 8, VerifyPage 16, useEffect, selectFile 42, verify 48 | Hiển thị metadata, file/hash/QR |
| [frontend/src/pages/AdminPage.tsx](frontend/src/pages/AdminPage.tsx) | updateRole 21, find 27, revoke 32 | Phân quyền và quản lý thu hồi |
| [frontend/server/index.ts](frontend/server/index.ts) | config 7, checkConfig 29, health 43, validName 47, validFileBytes 52, challenge 67, upload 85, listen 132 | JWT, challenge, xác thực, pinning API |
| `package-lock.json` hai phần project | Dependency resolution | Tái lập phiên bản cài đặt |

### 14.2 Thuật toán phát hành trên Smart Contract (giải thích từng điều kiện)

Đoạn trích hàm [registerDocument](blockchain/contracts/DocumentRegistry.sol) dòng 86–104:

```solidity
function registerDocument(bytes32 documentHash, string calldata ipfsCid)
    external
    onlyRole(ISSUER_ROLE)
{
    if (documentHash == bytes32(0)) revert InvalidDocumentHash();
    if (bytes(ipfsCid).length == 0) revert EmptyIpfsCid();
    if (documents[documentHash].status != DocumentStatus.NotRegistered) {
        revert DocumentAlreadyRegistered(documentHash);
    }
    documents[documentHash] = Document({
        ipfsCid: ipfsCid,
        issuer: msg.sender,
        issuedAt: block.timestamp,
        status: DocumentStatus.Active
    });
    emit DocumentRegistered(documentHash, msg.sender, ipfsCid, block.timestamp);
}
```

- Modifier `onlyRole` chạy kiểm role trước thân hàm; frontend có thể gửi bất kỳ calldata nào nhưng không bỏ qua điều kiện này.
- Cấm hash zero (sentinel), CID rỗng. Solidity chỉ kiểm CID không rỗng, không tự xác thực encoding hay nội dung thật; backend mới kiểm regex và bytes upload. Hash là `bytes32`, nên ABI decode xử lý kiểu trước khi chạy.
- Nếu mapping đã tồn tại Active hoặc Revoked thì không thể ghi đè. Trước khi đăng ký giá trị mặc định NotRegistered; chỉ lần đầu ghi được. Địa chỉ issuer/timestamp xác định trong EVM, không cho client tự truyền để mạo nhận.
- `emit` tạo log trong receipt để phục vụ tra cứu lịch sử; việc emit không thay cho mapping. Trong Solidity status là enum, lưu cùng struct; đọc `getDocument` trả copy memory. Ghi lỗi revert và rollback, không tạo hồ sơ nửa vời tuy IPFS có thể đã upload trước đó.

### 14.3 Thuật toán verify — đối chiếu byte rồi tra mapping

Pseudocode tương ứng [VerifyPage.tsx](frontend/src/pages/VerifyPage.tsx) dòng 48 và [contractService.ts](frontend/src/services/contractService.ts) dòng 17:

```text
IF QR có target, kiểm chainId và contract đúng (legacy chỉ hash được hỗ trợ)
IF mode == file:
    kiểm file hợp lệ
    h = SHA256(file.bytes)
ELSE:
    h = normalizeHash(input)
IF có ràng buộc QR và h != normalizeHash(qrHash): báo mismatch
doc = contract.getDocument(h) bằng eth_call
IF doc.status == 0: hiển thị Không tìm thấy
ELSE IF doc.status == 1:
    mode file -> Trùng khớp và còn hiệu lực
    mode hash -> Hồ sơ đã đăng ký và còn hiệu lực (chưa đối chiếu file)
ELSE IF doc.status == 2: Đã thu hồi
ELSE: lỗi trạng thái bất thường
```

`verifyDocument(bytes32)` dòng 133 chỉ trả bool (`status == Active`), nên bool false không phân biệt không có hồ sơ và bị thu hồi. UI sử dụng `getDocument()` để nhận metadata và enum. Trong truy vấn QR tự động, `generation` giúp chỉ nhận kết quả của lượt hiện tại. Nếu status=0 không hiển thị issuer/CID/date rỗng như người phát hành thực tế. Nếu lỗi RPC thì hiển thị lỗi chứ không trả kết quả giả. Phức tạp tính hash O(n) theo byte, tra mapping không cần vòng lặp qua N tài liệu, độ trễ thực tế là số lần RPC và mạng.

### 14.4 Thuật toán thu hồi và hai loại revoke

Pseudocode [DocumentRegistry.sol](blockchain/contracts/DocumentRegistry.sol) dòng 110:

```text
doc = reference storage documents[hash]
IF doc.status == NotRegistered: revert DocumentNotFound
A = hasRole(DEFAULT_ADMIN_ROLE, msg.sender)
I = hasRole(ISSUER_ROLE, msg.sender)
O = doc.issuer == msg.sender
IF NOT (A OR (I AND O)): revert UnauthorizedRevocation
IF doc.status == Revoked: revert DocumentAlreadyRevoked
doc.status = Revoked
emit DocumentRevoked(hash, msg.sender, block.timestamp)
```

Lý do dùng `Document storage document`: biến tham chiếu trực tiếp storage. Nếu lỡ lấy `memory`, thay đổi copy không cập nhật state. `document.status` là trường duy nhất nghiệp vụ này muốn đổi; EVM có thể thao tác slot được compiler layout. Các role admin/issuer độc lập. Thu hồi quyền qua AccessControl `revokeRole` không gọi thuật toán này, không đổi hồ sơ. Hệ thống vẫn xác minh Active cho hồ sơ cũ nếu issuer mất quyền nhưng doc chưa thu hồi (chính sách chủ đích). Cần giải thích rõ nếu giảng viên hỏi “đơn vị không còn được cấp quyền thì các bằng cũ thế nào?”.

### 14.5 Kiểm tra định dạng file ở hai phía

Frontend [hashService.ts](frontend/src/services/hashService.ts): kiểm size >0, <=10 MiB, extension trong danh sách. `accept` chỉ gợi ý file picker, không phải ràng buộc an ninh. Backend [server/index.ts](frontend/server/index.ts) `validName` dòng 47: tên string 1–180 ký tự, loại path separator và control char, đuôi cho phép. `validFileBytes` dòng 52 kiểm nhận dạng cơ bản theo bảng:

| Đuôi | Kiểm tra byte đầu hoặc nội dung cơ bản |
|---|---|
| PDF | `%PDF-` |
| DOCX | `50 4B 03 04` (ZIP local file header) |
| PNG | `89 50 4E 47 0D 0A 1A 0A` hex |
| JPG/JPEG | `FF D8 FF` hex ở đầu |
| GIF | `GIF87a` hoặc `GIF89a` |
| WebP | `RIFF` ở đầu, `WEBP` tại offset 8 |
| TXT | UTF-8 decode strict và không chứa ký tự null |

Đây không phải bộ phân tích định dạng hoàn chỉnh (DOCX ZIP signature không chứng minh đủ cấu trúc Office, PDF header không xác minh mọi section) và không phải quét virus/metadata nhạy cảm. File chỉ hash được nếu qua validation, do đó file bị sửa đổi mà sai định dạng có thể bị từ chối ngay thay vì trả NotRegistered. Đổi đuôi “.txt” không khiến byte PDF thành TXT hợp lệ. Client báo giới hạn 10 MB nhưng code dùng 10*1024*1024 byte (10 MiB). Backend parse raw giới hạn chính byte upload, không chuyển base64 toàn file, giảm overhead. Không có mã xác nhận antivirus.

### 14.6 Thuật toán challenge chống phát lại (replay)

Backend [server/index.ts](frontend/server/index.ts) dòng 67–104, client [ipfsService.ts](frontend/src/services/ipfsService.ts) dòng 11–26. Dùng UUID ngẫu nhiên `id` và time `now + 120000 ms`. Map challenge là `{address, hash, name, size, expires, message}`; key là id. Ví dụ cấu trúc **minh họa** (không phải challenge thật):

```text
DocVerify: authorize one public sample upload
Contract: <DocumentRegistry address>
Chain: 11155111
Wallet: <issuer address>
SHA-256: <digest>
File: document-demo.txt
Bytes: <size>
Nonce: <uuid>
Expires: <timestamp ISO>
```

Vấn đề nếu chỉ ký `"I am issuer"`: chữ ký cũ có thể bị lấy lại để xin upload file khác. Challenge ràng buộc đúng nội dung, đích chain/contract, account, nonce và hạn. Sau khi request upload đến, backend tìm id chưa hết hạn, xóa id **trước** verify signature (dùng một lần kể cả attempt lỗi). Khôi phục địa chỉ từ ký đúng message, so sánh với địa chỉ chuẩn hóa, rồi độc lập kiểm lại byte hash. Không cần public key truyền riêng. Để hợp lệ phải đồng thời thỏa:

```text
id còn tồn tại && now < expires
AND recoverAddress(message, sig) = storedAddress
AND Buffer(file) && file.size == storedSize && size <= 10 MiB
AND validFileBytes(name, file) && SHA256(file) == storedHash
AND rpc.chainId == configuredChain && getCode(contract) != 0x
AND hasRole(ISSUER_ROLE, storedAddress) == true
AND getDocument(storedHash).status == NotRegistered
```

Tiền kiểm challenge chỉ validate metadata/cấu hình, không kiểm role tại lúc tạo; role được kiểm tại upload trước Pinata. Nonce bị xóa khỏi Map, restart backend làm nonce mất và signature cũ không còn id hợp lệ. Map cleanup challenge hết hạn khi tạo challenge, cap 1000, không có timer dọn định kỳ/rate limit theo IP hoàn chỉnh. Chữ ký và file được gửi qua HTTP local (Pinata HTTPS), không mở port Internet; nếu triển khai production cần HTTPS, session/challenge storage phù hợp, giới hạn và logging không ghi bí mật. `Origin` check bảo vệ một số request browser nhưng client không có Origin vẫn có thể gọi; quyền/chữ ký mới là lớp bảo vệ chính. JWT không bao giờ được gửi trong `res.json`; thông báo Pinata lỗi chỉ nêu status, không in bearer token.

### 14.7 Công thức đọc hai mạng và URL QR

Hồ sơ nên được xác định theo tuple `(chainId, contractAddress, documentHash)`. Ví dụ cùng SHA-256 `0x0425...49a2` trên Local và Sepolia: hai luồng độc lập vì tuple khác nhau. [web3.ts](frontend/src/config/web3.ts) xác định expectedChain dựa trên `import.meta.env.MODE`; `configReady` kiểm đúng chain ID và valid address; `verificationUrl` chứa cả hai. `checkVerificationTarget` yêu cầu cả chain và contract khi link chứa ít nhất một; URL legacy thiếu cả hai vẫn hỗ trợ. URL tự nó có thể do người khác tạo, không có chữ ký QR riêng, cần tin đúng origin/địa chỉ registry và kiểm file. Mã QR không phải chứng minh tài liệu Active tại mọi thời điểm; mở link tra state mới.

### 14.8 Bảng lỗi khi demo và phương án xử lý

| Hiện tượng | Nguyên nhân có thể | Xử lý / vị trí |
|---|---|---|
| EBADENGINE yêu cầu 22.x | Terminal dùng Node 26 | fnm use 22 từng terminal, node -v |
| `HH502` tải compiler | Mạng/cache compiler | Dùng đúng dữ liệu compiler 0.8.28 có sẵn hoặc tải hợp lệ khi kết nối cho phép; đã từng compile sạch thành công, không sửa solc bừa |
| `Nothing to compile` | Không có source đổi | Cache bình thường, không phải thất bại |
| Network sepolia not found | Thiếu/định dạng sai env deploy key/RPC | Mở file local kiểm giá trị, không gửi key |
| Faucet giới hạn | 1 lần/ngày theo tài khoản/địa chỉ | Chờ hoặc chuyển phần nhỏ test ETH từ Admin đã có cho Issuer, đúng mạng |
| Ví báo 0 ETH trong view chung | Filter/MetaMask hiển thị tài sản nhiều mạng, hoặc chưa nhận | Dùng RPC getBalance trên địa chỉ public đúng chain; thực tế Admin có 0,05 test ETH |
| Đổi ví nhưng vẫn Admin | Quyền kết nối origin còn cấp cho Admin | Permissions đúng `127.0.0.1:5174`, chọn Issuer, refresh hoặc connect lại |
| Không thấy contract | Sai network/địa chỉ hoặc reset local | Deploy đúng mạng, kiểm chain id/getCode, update env và restart |
| Nút phát hành khóa | Chưa kết nối, sai chain, role chưa cấp, chưa chọn file/checkbox | WalletProvider, IssuePage canIssue |
| HTTP 401 upload | Hết hạn, nonce đã dùng, chữ ký sai | Bắt đầu challenge mới, ký đúng account |
| HTTP 400/413 | Hash sai, định dạng cơ bản/size không hợp lệ | Dùng file mẫu đúng, upload byte khớp; giới hạn 10 MiB |
| HTTP 403 | Origin không hợp lệ hoặc không có quyền | Kiểm proxy, chain, role và account |
| HTTP 409 / DocumentAlreadyRegistered | Hash đã tồn tại hoặc revoked | Không ghi đè, sử dụng mẫu mới khác byte |
| HTTP 502 | Pinata từ chối token / RPC lỗi / timeout | Kiểm JWT server, endpoint, mạng; không coi file chưa chắc đã upload nếu request gián đoạn |
| HTTP 503 | Config/chain/contract không đúng | Kiểm env/profile/health, RPC, code |
| `ACTION_REJECTED` | User từ chối ví | Không coi đã phát hành; nếu đã có CID thử lại cùng file/account trong page |
| QR không khớp | Đọc bằng profile khác hoặc file khác hash | Mở đúng link/origin, chain+contract, chọn file đúng |
| Mất transaction hash sau đổi tab DApp | React page state reset | Xem wallet Activity, RPC log/receipt/explorer; giao dịch vẫn tồn tại |
| Tài liệu Active dù Issuer mất role | Quyền và hiệu lực tài liệu là hai trạng thái khác | Admin thu hồi hash nếu cần, đây là chính sách nghiệp vụ |

## 15. Kiểm thử, Gas Report và bằng chứng thực nghiệm

### 15.1 Phân biệt các mức kiểm thử

Unit Test kiểm hàm hợp đồng trên Hardhat network mặc định (test độc lập). Integration test trước đó kiểm được kết nối backend, challenge, chữ ký, hash, upload thật với tài khoản Hardhat; manual E2E là người dùng thao tác UI và MetaMask, RPC xác nhận receipt/state. Không gọi toàn bộ 32 unit test là 32 test frontend, và không giả nhận đã chạy test automation MetaMask Extension: giao diện do người dùng thao tác thực tế, phản hồi đúng do người dùng xác nhận; kết quả giao dịch xác nhận độc lập bằng RPC. Không tuyên bố đã kiểm thử mọi loại file, mọi browser, public hosting hoặc mọi tấn công.

Nguồn kiểm thử: [DocumentRegistry.test.ts](blockchain/test/DocumentRegistry.test.ts) (Mocha + node:assert/strict); `beforeEach` tạo contract mới, lấy 4 signer admin, issuerA, issuerB, outsider, cấp role cho A và B theo setup. Hash mẫu dùng `ethers.sha256(ethers.toUtf8Bytes(...))`; CID `test-cid-document-a` là chuỗi test không rỗng, không phải live CID (đúng scope unit test). `expectRevert` bắt lỗi, parse ABI error name + args chứ không chỉ khẳng định Promise rejected chung. `assertEvent` lọc đúng contract address, decode log, so sánh tham số. Timestamp đối chiếu block receipt, không so máy local tùy ý. Test register/revoke chờ status=1. Bốn nhóm:

| Nhóm | Số test | Bao phủ |
|---|---:|---|
| Deploy và AccessControl | 7 | Admin ban đầu, zero address, cấp/thu hồi quyền/event, ngăn issuer và outsider cấp/revoke role hoặc tự nâng quyền |
| Registration | 11 | Lưu metadata/event, nhiều issuer, outsider/admin chưa có role bị cấm, admin được cấp role có thể register; cấm hash zero/CID rỗng, đăng ký trùng/ghi đè, former issuer không phát hành |
| Public verification | 5 | Hash Active, file sửa, unknown, public caller lấy metadata, revoked khác unknown |
| Revocation | 9 | Issuer chủ sở hữu, Admin mọi hồ sơ, A không thu hồi B, outsider/former issuer, unknown, lặp, không re-register revoked và giữ hồ sơ khác |
| Tổng | **32** | **32/32 pass** |

**Trường hợp được yêu cầu đặc biệt** — Issuer A không được thu hồi tài liệu của B (dòng 319): test đăng ký bằng issuer B; thử gọi revoke bằng A, phải revert đúng `UnauthorizedRevocation(issuerAAddress, hashB)`; xác nhận tài liệu B vẫn Active. Đây là chứng cứ thực tế chính sách phân quyền, chứ không chỉ ẩn nút UI.

### 15.2 Kết quả lệnh kiểm tra phiên bản cuối

Node v22.24.0, Hardhat 2.30.0, Solidity 0.8.28 (optimizer 200), Vite 7.3.8. Tóm tắt từ lần chạy sau Sepolia:

| Thư mục / lệnh | Kết quả quan sát |
|---|---|
| blockchain `npm.cmd run typecheck` | Exit 0 |
| blockchain `npm.cmd run compile` | Exit 0, cache hiện hành `Nothing to compile`; trước đó biên dịch sạch 6 Solidity files thành công |
| blockchain `npm.cmd test` | `32 passing`, Gas Report |
| frontend `npm.cmd run build` | Typecheck + build dist, exit 0 |
| frontend `npm.cmd run build:sepolia` | Typecheck + build dist-sepolia, exit 0 |
| Rà soát bundle | Không tìm thấy JWT hiện tại và private key Sepolia test hiện tại trong hai bundle |
| Audit Phase 4 | Blockchain 10 low; frontend 0; không có moderate/high/critical ở lần audit đó; advisory có thể đổi theo thời gian |

ABI frontend đã được kiểm tra trùng artifact từ bản compile; bytecode Sepolia lấy bằng RPC khớp deployedBytecode artifact. Không phải Etherscan source verification; chưa thực hiện công bố source để explorer tự compile so sánh. Không tuyên bố source verified trên Etherscan chỉ vì receipt thành công.

### 15.3 Gas Report môi trường Hardhat và so sánh

Gas Reporter dùng test local, `offline: true` không tính fiat. Kết quả từ lần test cuối:

| Method | Min | Max | Trung bình (gas) |
|---|---:|---:|---:|
| grantRole | 51.450 | 51.462 | 51.456 |
| registerDocument | 117.455 | 117.467 | 117.457 |
| revokeDocument | 33.711 | 35.853 | 35.051 |
| revokeRole | — | — | 29.520 |
| Constructor deploy (deployment) | — | — | 763.655 |

Nhận xét: register ghi nhiều field; revoke chỉ đổi status, nên trong test tốn ít hơn, không có thao tác upload file trong gas. Verifying là eth_call nên không có tx fee. Chuỗi CID của unit test là chuỗi giả ngắn; demo thật dùng CID dài hơn. Local MetaMask demo receipt register 162.725 gas, revoke 35.865 gas. Sepolia receipt thực tế ở bảng 15.5 khác do context/chi phí toàn giao dịch. **Không tính phần trăm tiết kiệm hay kết luận Local rẻ hơn Sepolia chỉ từ các con số này**, vì test input, fork, trạng thái trước, đường gọi không cùng điều kiện. Nếu cần so sánh công bằng, kiểm soát cùng calldata, state, opcode/gas rules, transaction trace và số lần đo.

### 15.4 Kết quả demo Local

Mạng 31337, địa chỉ registry `0x5FbDB2315678afecb367f032d93F642f64180aa3` (của lần demo, có thể khác sau reset). Admin mặc định `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, Issuer `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`. Chỉ dùng địa chỉ công khai. Các hash giao dịch đã đối chiếu trong lần chạy local, **không truy cập Etherscan để tra giao dịch local**:

| Bước | Transaction Hash / bằng chứng |
|---|---|
| Deploy | `0xfe958a304c9f56961a0a05ebf10844fe2c247ee3eb611fc1d8e6e41dc7eb54d4` (terminal deploy) |
| Cấp Issuer | `0x9446c3536a1983e7a8adb057a8e1ffd9d454a664e21649c3f3aae2cccc677963` (RPC RoleGranted) |
| Phát hành | `0xb253f61c18a79d8baf577932da70e05476bf69dcb5e0e3ebf246c3a3baac22f2` (block 3, 162.725 gas) |
| Thu hồi | `0x0adfeb859b18610b805e4916adbbc7a56656dec9cd4b9bfc95f29bf9e8604b2c` (block 4, 35.865 gas) |

File mẫu đã phát hành: hash `0x04251e54c3868c23bbf44505e4b3c0d8dc0e5088d0297d909a33bfcb207f49a2`; CID `bafkreiaeeupfjq4grqr3x5cfaxslhqgy3qhfbcgqff6zbgrtx7fsa72jui`. Local RPC phát hành status 1 (Active), sau thu hồi status 2 và `verifyDocument=false`. Local node có thể bị reset sau demo; lưu screenshot/terminal/hash trong báo cáo trước khi đóng, không nói còn truy vấn được nếu bị reset.

### 15.5 Kết quả demo Sepolia Testnet (bằng chứng công khai)

Registry: [`0x88c75A2bdabae819E6310b32ACa672F6e9380F16`](https://sepolia.etherscan.io/address/0x88c75A2bdabae819E6310b32ACa672F6e9380F16); chain ID 11155111. Admin `0xce90ce6e7C9556cb700f5F6316B91d704dCEc2Ff`, Issuer `0x2bf636CBff47fFc702eD8D6c675Dd5bef126f601`. Faucet nhận 0,05 test ETH, Admin chuyển 0,01 test ETH cho Issuer (đã kiểm tra balance), không dùng ETH thật. DApp chạy local cổng 5174/API 3002 và thực hiện giao dịch trên chain public.

| Chức năng | Block | Gas Used | Link receipt trên mạng công khai |
|---|---:|---:|---|
| Deploy | 12391756 | 5.196.369 | [0x879e...91a8](https://sepolia.etherscan.io/tx/0x879e0e3c27ae3e5590acc04eebeef70b81a39e7b06f16396ae9786df3dda91a8) |
| Grant Issuer | 12391773 | 355.872 | [0x9509...5d8e](https://sepolia.etherscan.io/tx/0x9509e8228ab46d9b99892895efd102c67cdb78fa2e8be26f362b16acec595d8e) |
| Register | 12391797 | 906.989 | [0x4042...fdfe](https://sepolia.etherscan.io/tx/0x4042c5c8d4bfca462ed646953f3122766515682e3c779f2c4e713158b67efdfe) |
| Revoke | 12391810 | 37.065 | [0x167a...be82](https://sepolia.etherscan.io/tx/0x167ab66f7d746cdfdc67b57572a52832c084a9f27f8246c67706c1b85534be82) |

Đã xác nhận receipt.status=1 toàn bộ, gas Used và effectiveGasPrice từ RPC, xem bảng chi phí thực tế Chương 9. Tài khoản deploy có DEFAULT_ADMIN_ROLE, RoleGranted log đúng role, địa chỉ Issuer đã có quyền. DocumentRegistered log `hash`, `issuer`, `cid`, `issuedAt=1797969684` (Unix seconds); metadata trả Active, `verifyDocument(hash)=true` sau đăng ký. SHA-256/CID giống mẫu Local. DocumentRevoked log cho hash trên; sau thu hồi RPC đọc status 2, CID/issuer đúng và `verifyDocument=false`. Uỷ quyền/call trung gian có thể làm receipt.to khác contract (đối với grant và register đã quan sát), kiểm log address registry và storage thay vì tin chỉ trường to. Không kết luận nguyên nhân cụ thể của chênh gas nếu chưa có trace. Địa chỉ rút gọn ở link text chỉ nhằm dễ đọc, URL chứa transaction hash đầy đủ.

### 15.6 Ma trận kiểm thử nghiệp vụ E2E

| Kịch bản | Kỳ vọng | Bằng chứng hiện có |
|---|---|---|
| Admin deploy, cấp quyền Issuer | Role true, receipt/event | RPC xác thực cả Local/Sepolia |
| Issuer ký upload, ký register file mẫu | CID, receipt Active | Pinata upload đã thành công trong demo; on-chain metadata/CID và receipt được kiểm |
| Xác minh file gốc bằng Tab Xác minh | Active, trùng byte | Người dùng xác nhận UI đúng, RPC đọc Active sau phát hành |
| Xác minh file sửa 1 ký tự | Hash khác, NotRegistered nếu chưa có | User xác nhận đúng, unit test kiểm hash thay đổi; không có ảnh UI Sepolia được lưu riêng trong tài liệu |
| Thu hồi rồi tra lại | Status=2, getDocument còn metadata | Receipt và DocumentRevoked RPC cả hai mạng; user xác nhận UI đúng |
| Issuer A thu hồi B | Revert | Unit Test pass (không tuyên bố test tay trên Sepolia với thêm Issuer B) |
| Challenge sai/hết hạn/chữ ký không khớp/role không có | Từ chối | Integration local đã kiểm challenge, signature, hash, replay, outsider; backend code có hạn dùng/validate |
| QR tạo URL và hiển thị metadata | Tra cứu theo hash, chain và contract | QR UI local đã được kiểm tra; code có đích QR (chưa xác nhận quét QR bằng một thiết bị ngoài hoặc production hosting) |

### 15.7 Ảnh minh chứng nên tự chụp khi viết báo cáo

Không dùng ảnh giả/giao diện minh họa làm minh chứng đã chạy. Chụp: (1) terminal 32 passing + gas; (2) Etherscan deploy contract/status và event; (3) Admin grant role (địa chỉ public); (4) giao diện phát hành có SHA-256/CID/TX/QR; (5) IPFS Files trên Pinata chỉ hiển thị mẫu; (6) xác minh file gốc; (7) file sửa; (8) receipt thu hồi, UI Revoked và metadata còn nguyên; (9) cấu hình/nhãn Sepolia ở footer. Nếu hồ sơ đã Revoked thì không thể đăng ký cùng hash để chụp lại Active; tạo **mẫu public mới với nội dung khác**, phát hành/verify/revoke theo thứ tự nếu cần. Không chụp private key, seed phrase, JWT/API keys, `.env`, màn hình nhập mật khẩu hoặc dữ liệu thật. Ảnh UI có thể cần căn lại browser/chọn đúng Permissions. Dùng dữ liệu công khai trên explorer để hỗ trợ bằng chứng. Tài liệu này không tự sinh screenshot hoặc bịa các ảnh chưa được lưu.

## 16. Bảo mật, giới hạn, đánh giá và hướng phát triển

### 16.1 Mô hình mối đe dọa tối giản

| Rủi ro | Bảo vệ hiện tại | Điểm còn giới hạn |
|---|---|---|
| Người ngoài tự đăng ký | Contract onlyRole + server check role | Admin có thể cấp nhầm người |
| Issuer A xóa/thu hồi B | Công thức `A OR (I AND O)` / revert | Admin có quyền thu hồi toàn bộ theo thiết kế |
| Ghi đè hash đã có | Mapping status chỉ nhận NotRegistered | Không có chức năng nâng version tự động hoặc danh sách version |
| Sửa file khi gửi Pinata | SHA-256 trên client và server, message ràng buộc hash | Pinata là dịch vụ bên ngoài; contract không đọc file để đối chiếu lại |
| Dùng lại chữ ký | Challenge UUID, expiry, one-use, scope chain/contract/account/file | RAM Map, không có hệ thống phân tán, rate limiting nghiệp vụ đầy đủ |
| Lộ JWT từ frontend | API server-only, VITE_ không có secret, scan bundle, ignore config | Nếu leak ở nơi khác phải thu hồi token và cấp lại; local env là text bí mật |
| Nhầm chain/contract | Config, provider chain ID/code, signer check, API check, QR target | Legacy QR chỉ hash không ràng buộc đích; URL không ký, có thể giả |
| Upload file độc hại/thông tin riêng tư | Giới hạn size/extension, magic header, UI cảnh báo mẫu public | Không quét malware, DOCX/header chỉ sơ bộ, không tự phát hiện dữ liệu nhạy cảm |
| IPFS mất availability | Dịch vụ pinning Pinata | Pinning có thể ngừng, bên khác giữ/xóa cache; không có backup pin đa node |
| Key ví Admin bị lộ/mất | Ví riêng, không hardcode, test-only key | Không multisig/recovery, role admin mạnh; audit đầy đủ chưa thực hiện |
| File được upload không đăng ký | Tiền kiểm và reuse CID khi thử lại | Hai hệ thống không atomic; orphan pin/ipfs public còn tồn tại |
| RPC sai/lỗi/trễ | Kiểm chain, code, role, state/receipt, thông báo lỗi | Vẫn phụ thuộc chất lượng RPC; chưa tự vận hành nhiều node/đọc đa nguồn |
| Hardhat Local reset | Hướng dẫn deploy lại và cấp quyền | Mạng mô phỏng, không phải lưu trữ bền vững; Sepolia độc lập |

### 16.2 Điều dự án thực sự bảo đảm gì?

Bảo đảm theo mô hình và giả định:

- Khi đúng registry/chain và hash của file đối chiếu trùng một hồ sơ Active, có bằng chứng byte khớp với hash mà địa chỉ có quyền đã đăng ký; timestamp và lịch sử thay đổi trạng thái có trên chain.
- Người ngoài không thể register theo logic contract; Issuer không thu hồi của người khác khi không có Admin. Kể cả giao diện bị sửa, contract vẫn thực thi role. Cấm ghi đè hồ sơ trùng hash.
- Không chứng minh nội dung tài liệu đúng sự thật, tác giả pháp lý là ai, địa chỉ ví thuộc tổ chức thật hay Issuer có ý định tốt. Nếu Issuer được cấp nhầm, họ vẫn có thể đăng ký tài liệu sai. Định danh tổ chức/giấy phép pháp lý nằm ngoài phạm vi.
- Contract **không xác minh CID thật sự chứa đúng hash**: mọi Issuer có thể gọi register trực tiếp với hash và CID không rỗng tùy họ chọn; upload standard của DApp kiểm bytes/role, nhưng contract không ép đi qua backend. Muốn ràng buộc mạnh hơn cần mô hình attestation, xác minh file/CID qua client hoặc quy trình tin cậy bổ sung; không đưa file lớn lên chain chỉ để kiểm. QR hash bằng record không tự chứng minh file đính kèm bên ngoài.
- Thu hồi đánh dấu hiệu lực, không xóa file hoặc xóa bằng chứng phát hành. `private` mapping và hash không phải bí mật; public chain metadata/event có thể đọc. SHA-256 file rất dễ đoán có thể dò bằng danh sách ứng viên; không dùng để “ẩn” dữ liệu cá nhân theo mặc định.

### 16.3 Hạn chế đã biết cho báo cáo

Phiên bản là demo học thuật local UI + backend, contract ở Local/Sepolia, không phải production. Chưa host website public/HTTPS, chưa audit Smart Contract chuyên sâu, không có xác thực tổ chức ngoài ví, không có lịch sử/cho duyệt toàn bộ hồ sơ, không có tính versioning liên kết tài liệu, không có chính sách GDPR/xóa dữ liệu cá nhân, không có download/verify CID tự động, không có scan QR bằng camera bên trong DApp, chưa kiểm thử tải lớn/concurrency hay cross-browser, không có production RPC failover. Chưa xác minh source code trên Sepolia explorer (đã đối chiếu deployed bytecode bằng RPC). Các warning audit tại Phase 4 phần blockchain thuộc low dependency chain Hardhat 2/ethers v5/elliptic; frontend audit 0 lúc đó; không dùng kết quả đó làm bằng chứng tuyệt đối không có lỗi. Chênh gas Sepolia chưa có trace; số liệu test và giao dịch thực tế là hai phép đo khác nhau.

### 16.4 Hướng phát triển có thứ tự ưu tiên

1. **Đánh giá security trước:** Admin multisig/recovery, key rotation/rbac least privilege, rate limit upload theo wallet/IP, backend HTTPS và giám sát an toàn, giới hạn pinning, kiểm tra định dạng sâu hơn/quét malware, test adversarial.
2. **Cải thiện minh chứng:** indexer đọc event/tx receipt từ block deploy tạo màn hình lịch sử/bộ lọc; đồng bộ state mới nhất bằng RPC và xử lý reorg. Tra cứu event `DocumentRegistered` không có nghĩa còn Active, cần đối chiếu `getDocument`. Đây có thể dùng DB off-chain để tối ưu tìm kiếm, nhưng nguồn trạng thái vẫn contract.
3. **Xử lý file:** chỉ cho dữ liệu đúng quyền truy cập; nếu cần tài liệu bí mật phải thiết kế mã hóa trước lưu, quản lý key, phân tích rủi ro metadata/hashes thay vì pin public. Rà soát tính sẵn sàng IPFS, pin nhiều nơi, quy trình quản lý pin orphan. Muốn đối chiếu CID và file, download từ gateway rồi tính hash lại ở client, lưu ý format/UnixFS và privacy. Không khẳng định unpin xóa khỏi internet.
4. **Mở rộng thực tế:** cấu hình frontend public origin HTTPS, backend gateway/reverse proxy trên server, mạng test riêng, QR chia sẻ qua máy khác. Xem xét xóa/bảo vệ secret sau demo và không đưa key test vào môi trường thật. Chỉ xem mainnet sau yêu cầu rõ ràng, review và đánh giá chi phí, không dùng key Hardhat.
5. **Nghiên cứu học thuật:** đo gas kiểm soát biến theo độ dài CID, số file, cùng trạng thái và cùng mạng; so sánh thiết kế lưu cả file vs chỉ hash/metadata bằng lý thuyết hoặc mẫu nhỏ; đo timeout/latency/chữ ký; so sánh DB tập trung kèm chữ ký và Blockchain; đánh giá lợi ích và giới hạn thay vì chỉ kể công nghệ.

## 17. Câu hỏi bảo vệ, đáp án và kịch bản demo

### 17.1 Bộ câu hỏi nền tảng — học theo nhóm, không học thuộc máy móc

**1. Đề tài của em giải quyết gì?**  
Đối chiếu byte file với hồ sơ được Issuer có quyền đăng ký, lưu metadata và trạng thái để công khai xác minh/thu hồi. Không xác thực chân lý nội dung hoặc chữ ký pháp lý người lập.

**2. Vì sao không dùng database?**  
Database có thể làm nghiệp vụ tương tự, thường nhanh/rẻ hơn. Blockchain cho người kiểm tra truy vấn ledger dùng chung, role và luật ghi được thực thi theo contract, lịch sử tx/event độc lập với DB riêng. Đổi lại có gas, khóa, latency và ràng buộc riêng tư. Chỉ chọn khi cần đặc tính đó.

**3. Blockchain bất biến thì update status thế nào?**  
Lịch sử block không sửa; một tx mới cập nhật state theo EVM, event lưu quá trình. Cũ Active, mới Revoked. Không xóa tx cũ.

**4. Hardhat Local và Sepolia khác gì?**  
Hardhat Local là mô phỏng EVM trên máy (31337), mất state khi reset. Sepolia 11155111 là Ethereum testnet công khai, có node/validator và receipt công khai. DApp local kết nối được cả hai; frontend không tự public chỉ vì dùng Sepolia.

**5. Ethereum và EVM?**  
Ethereum là mạng/giao thức cùng ledger và state, EVM máy thực thi bytecode contract. EVM không tải file từ internet tự động.

**6. Một transaction gồm gì?**  
Địa chỉ, nonce, calldata, value, chain/fee/gas và chữ ký theo loại tx. Kết quả xem receipt, status, gas và event. Contract kiểm msg.sender tại call.

**7. `eth_call` khác transaction?**  
RPC mô phỏng đọc state, không ghi chain, không cần người đọc ký/trả gas. Transaction thay đổi state nếu thành công, ký và cần gas. DApp xác minh dùng getDocument qua eth_call.

**8. SHA-256 số byte và độ dài hex?**  
256 bit = 32 byte = 64 hex; `0x` chỉ prefix. Áp dụng đầy đủ byte file, không phải nội dung text hiển thị hay tên file.

**9. SHA-256 có phải AES, RSA, Keccak?**  
Không. SHA-256 hash không có key ngược; AES mã hóa đối xứng, RSA bất đối xứng; ECDSA ký. Keccak-256 dùng định danh role/selector và Ethereum, project không dùng nó thay SHA-256 file.

**10. SHA-256 hoạt động ra sao?**  
Padding sao cho block đủ 512 bit, length 64 bit; 16 word mở rộng 64, 64 vòng dựa trên rotate/shift/XOR/Ch/Maj/cộng mod 2^32; 8 word trạng thái ghép thành 256 bit. Code dùng Web Crypto và Node crypto, không tự viết thuật toán.

**11. Hash giống nhau có tuyệt đối chứng minh file giống?**  
Trong thực tế hash mạnh cho mức tin cậy rất cao chống va chạm, nhưng toán học có va chạm. Cùng hash không xác thực tác giả/nguồn gốc ngoài chứng cứ issuer đăng ký.

**12. Tại sao chỉ thay một ký tự đã bị phát hiện?**  
Hash nhạy byte, output avalanche. Nếu file sửa không được đăng ký, lookup theo hash sửa trả 0. Đổi tên file mà byte giữ nguyên thì vẫn khớp. Không tìm thấy không nói được file gốc nào bị sửa.

**13. IPFS là gì và khác Pinata?**  
IPFS là hệ giao thức định danh/truy xuất theo nội dung; Pinata là dịch vụ pinning/API sử dụng IPFS. CID tham chiếu content, không phải địa điểm vật lý.

**14. CID có phải chính SHA-256 không?**  
Không nói chung. CID gồm version, codec, multihash/encoding; DAG root có thể khác SHA-256 raw file. Mẫu CIDv1 raw này giải mã ra digest trùng hash bởi cách IPFS lưu file cụ thể; hai trường vẫn có nhiệm vụ khác nhau.

**15. File lưu ở đâu? Hash lưu ở đâu?**  
File gốc ở máy, bản upload public trên IPFS/Pinata. Hash tính tại browser, backend kiểm lại, ghi key mapping on-chain. CID, issuer, time, status lưu struct. Backend RAM giữ byte khi upload, không DB.

**16. Có thể bỏ IPFS mà dùng Blockchain không?**  
Chỉ cần hash để đối chiếu file đang có thì được, nhưng sẽ mất chức năng tham chiếu nội dung đã pin. Lưu file nguyên trên chain không hợp lý chi phí/riêng tư. Hệ thống lựa chọn tách hai phần.

**17. MetaMask làm nhiệm vụ gì?**  
Quản lý khóa, cung cấp EIP-1193 provider, xin user xác nhận để ký message/transaction. Không làm nơi lưu tài liệu hay role on-chain. Role thuộc registry.

**18. Private Key khác Public Key và địa chỉ thế nào?**  
Private key d để ký, public key Q=dG để xác minh, địa chỉ lấy 20 byte cuối Keccak public key. Private key/seed không chia sẻ, địa chỉ công khai có thể gửi để cấp role hoặc nhận ETH test.

**19. Vì sao phát hành cần ký hai lần?**  
Một message upload xác thực người có quyền cho backend, không tốn gas; một transaction để contract ghi trạng thái, có gas. Chữ ký upload không tự phát hành tài liệu.

**20. ERC-191/signMessage và `verifyMessage`?**  
Ký message theo prefix/encoding Ethereum, backend khôi phục địa chỉ ký để so challenge. Challenge ràng buộc file/chain/contract và nonce; không phải chữ ký xác minh độc lập nội dung tài liệu pháp lý.

**21. Nonce challenge khác nonce transaction?**  
UUID challenge chống replay API, dùng 1 lần, hết hạn ~120 s, backend RAM; nonce transaction theo thứ tự tài khoản trên chain chống phát lại/lặp. Nonce mật mã k ECDSA là khái niệm thứ ba.

**22. ABI khác bytecode?**  
ABI mô tả kiểu và hàm/event/error để ethers mã hóa calldata và decode output. Bytecode thực thi bởi EVM. Không có ABI không tiện gọi thông qua JS, không thay đổi code on-chain. Deploy dùng creation bytecode/cấu hình constructor.

**23. RPC và API Express khác nhau như thế nào?**  
RPC hướng tới node Ethereum (`eth_call`, receipt...), API `/api/challenge`/`upload` tự viết xử lý chữ ký và IPFS. Backend không làm thay signer/Smart Contract.

**24. Struct, mapping và enum trong đề tài?**  
Mapping `bytes32=>Document` dùng hash làm key, struct 4 trường, enum 0/1/2. Không có SQL, lookup theo key không quét danh sách. Mapping không tự sinh list key.

**25. `private documents` có bảo mật dữ liệu?**  
Không. `private` kiểm phạm vi trong Solidity, dữ liệu trên public blockchain có thể quan sát. Có getDocument cho đọc công khai. Không lưu bí mật.

**26. `storage`, `memory`, `calldata` là gì?**  
Storage trạng thái bền theo chain; memory tạm trong call; calldata input read-only. Revoke dùng storage reference để đổi trạng thái thật; getDocument trả struct memory; CID input calldata.

**27. Khi nào mới gán vai trò Admin và Issuer?**  
Constructor cấp Admin ban đầu bằng deployer; admin không tự có Issuer. Grant role giao dịch độc lập; vai trò lưu on-chain thông qua OpenZeppelin.

**28. A có thu hồi B được không?**  
Không nếu A chỉ Issuer; thử test A/B đã pass. Admin được mọi hồ sơ; Issuer gốc phải còn quyền. `A OR (I AND O)` và status=Active.

**29. Thu hồi Issuer có làm các file cũ invalid ngay?**  
Không; nó tước quyền phát hành/thu hồi bằng role, file Active vẫn Active đến khi Admin hoặc đủ điều kiện thực hiện revokeDocument. Đây là chính sách đã chọn.

**30. Ai cũng có thể xem tài liệu không?**  
Ai cũng tra metadata public không cần ví; file đã pin public có thể tải thông qua IPFS, nếu còn phục vụ. Chỉ mẫu công khai, không dùng thông tin cá nhân.

**31. Nếu đổi CID trong transaction hoặc issuer cố ý ghi CID khác?**  
Transaction ký ngăn sửa calldata sau ký, UI chuẩn upload kiểm file hash; nhưng issuer có quyền có thể trực tiếp gọi contract với CID tùy ý không rỗng. Contract không xác minh file thực tế nên không bảo đảm chống issuer gian dối. Cần cơ chế đối chiếu/attestation nếu mở rộng.

**32. Nếu Pinata upload thành công nhưng hủy transaction?**  
CID có thể tồn tại trên IPFS, mapping chưa đăng ký. Trong cùng page/file/account có thể thử ký lại dùng CID cache. Hai thao tác không atomic.

**33. Tại sao JWT không để frontend?**  
Bundle JS public, bất kỳ người mở DevTools có thể lấy token và upload bằng quyền của app. Backend giữ `.env`, xác thực challenge/role/bytes rồi mới gọi IPFS.

**34. Sau thu hồi hash, IPFS file có bị xóa?**  
Không. State Revoked, không re-register cùng hash, metadata vẫn giữ. File IPFS có thể được sao chép bởi node khác. Tính toàn vẹn vẫn có thể khớp, nhưng hiệu lực bị thu hồi.

**35. Gas tính thế nào, tại sao register tốn hơn revoke?**  
Phí = gasUsed × effectiveGasPrice. Register ghi nhiều field mới, revoke cập nhật status. Gas Report local chỉ là phép đo trong test; không suy ra phí Sepolia/ETH thật hoặc kết luận nguyên nhân chênh nếu chưa trace. Bảng 9.3 cho phép làm tính tay theo receipt cụ thể.

**36. QR có chứa file hay private key không?**  
Không; QR encode URL chứa hash + chainId + contract. Người xem đọc state mới; phải chọn file để kiểm tính toàn vẹn. QR localhost không dùng như link public đại trà.

**37. Vì sao chọn Node 22, Hardhat 2?**  
Cấu hình đề tài đã duyệt, plugin và project engines tương thích. Node 22 LTS và npm giúp chạy tools/server; dùng fnm từng terminal. Không auto nâng breaking change. Unit test vẫn pass sau Phase 5.

**38. Unit Test 32 test kiểm gì?**  
Deploy/access (7), register (11), public verification (5), revoke (9), custom errors và events; không phải test frontend/Pinata tự động 32 trường hợp. Có manual MetaMask demo với receipt công khai Sepolia.

**39. Vì sao chuyển tab mất transaction hash?**  
React state thuộc khi page mount; chuyển trang reset hiển thị. Blockchain receipt/log vẫn còn, RPC `eth_getTransactionReceipt` hoặc `queryFilter` lấy lại. Không lưu lịch sử trong DB của app.

**40. Dự án có an toàn hoàn toàn và phi tập trung hoàn toàn chưa?**  
Không. Blockchain public cho state/role nhưng UI/backend/Pinata/RPC vẫn là thành phần lai, Admin có quyền lớn, upload mẫu công khai, chưa audit/host production. Các giới hạn là cơ sở đề xuất cải thiện.

### 17.2 Kịch bản demo 5–8 phút (gợi ý)

| Thời gian gợi ý | Thao tác | Ý chính cần giải thích |
|---|---|---|
| 0:00–1:00 | Giới thiệu vấn đề, sơ đồ chương 13 | File ngoài chain, hash/metadata trong chain, ai có quyền |
| 1:00–2:00 | Mở contract Solidity và explorer Sepolia | Mapping, enum, access rule, bytecode deployed, chain ID |
| 2:00–3:00 | Admin cấp Issuer (hoặc chứng minh đã cấp bằng event) | MetaMask chỉ signer; role contract; phân quyền hai lớp |
| 3:00–4:30 | Issuer chọn file mẫu mới, ký upload và transaction | Hai chữ ký, hash, Pinata CID, receipt/QR; chờ xác nhận public |
| 4:30–5:30 | Verify file gốc và bản sửa, hoặc chuẩn bị sẵn ảnh nếu thời gian hạn chế | Đọc không cần ví, SHA-256 khác hash sửa, NotRegistered khác Revoked |
| 5:30–6:30 | Thu hồi rồi verify lại file gốc | State đổi, event còn, IPFS không xóa |
| 6:30–8:00 | 32 test, Gas Report, link giao dịch và hạn chế | Không phóng đại tính xác thực, so sánh gas có điều kiện |

Nếu mạng/faucet trục trặc, demo Local với hai terminal chức năng + node (tổng 3 tiến trình), dùng giao dịch Sepolia đã xác nhận để minh chứng. Không deploy lại mỗi lần; mẫu cũ đã Revoked thì tạo file mới có hash khác, sử dụng dữ liệu demo không riêng tư. Kiểm tra trước buổi bảo vệ: Node22, API và Vite đúng profile, MetaMask đúng account/Permissions/chain, đủ test ETH, file mẫu và bản sửa, Pinata JWT hoạt động, ảnh đã chuẩn bị. Không nhập/sao chép private key khi chiếu màn hình; chỉ hiển thị địa chỉ public/receipt. Đọc README để chạy, tài liệu này để giải thích.

### 17.3 Lộ trình tự học và tự kiểm tra

| Buổi | Trọng tâm | Bài tập tự làm |
|---|---|---|
| 1 | Chương 1–3, 13.1–13.2 | Vẽ hệ thống, mô tả 4 nơi lưu dữ liệu, giải thích đọc/ghi và hai mạng |
| 2 | Chương 4–6 | Hash `abc`, `abd`, giải thích byte/bit/padding; phân biệt hash, CID, key, chữ ký, hai lần ký |
| 3 | Chương 7–8, 14.2–14.4 | Đọc Solidity, viết bảng 3 trạng thái và bảng quyền, tự giải thích A/B test |
| 4 | Chương 9–11 | Tính phí từ receipt, phân biệt compile/deploy, ABI/bytecode, provider/signer |
| 5 | Chương 12–14 | Mở từng source, lần theo issue → challenge → upload → register; chỉ nơi lưu và nhánh lỗi |
| 6 | Chương 15–16 | Đối chiếu giao dịch và test report, tự viết nhận xét điểm mạnh/giới hạn, không suy đoán gas |
| 7 | Chương 17 | Tự chạy demo, trả lời câu hỏi bằng lời mình, ghi lại câu còn chưa hiểu và học lại |

### 17.4 Câu chốt thuyết trình (tự diễn đạt)

“Hệ thống của em lưu file mẫu ở IPFS, còn blockchain lưu hash SHA-256 làm khóa và metadata phát hành, gồm CID, địa chỉ issuer, timestamp, trạng thái. Ứng dụng dùng MetaMask ký upload và giao dịch; backend kiểm chữ ký, quyền và tính toàn vẹn trước khi dùng JWT gọi Pinata. Smart Contract dùng OpenZeppelin để cưỡng chế quyền và chống ghi đè. Người xác minh chỉ cần đọc hash/status từ RPC, không cần ví và không gửi file lên IPFS. Thu hồi là giao dịch cập nhật hiệu lực, giữ lịch sử. Em đã chạy 32 test và demo Local/Sepolia bằng receipt thực tế; hệ thống vẫn là bản demo học thuật, chưa chứng nhận pháp lý, chưa public host hay kiểm toán production.”

---

**Tài liệu tham khảo chính** (liên kết đã ghi ở từng chương, dùng để đọc bản gốc; ngày đối chiếu 23/12/2026): NIST FIPS 180-4, Ethereum developer docs và EIPs, Solidity 0.8.28, OpenZeppelin Contracts 5.x, IPFS docs, Pinata docs, ethers 6, MetaMask Help Center, MDN Web Crypto, Vite, React, Express, Node.js và Hardhat 2. Kết quả cụ thể của đề tài dựa vào source code đã triển khai, lệnh kiểm thử cuối, README và receipt RPC/tx có liên kết trong chương 15; các sơ đồ là mô hình giải thích, không phải trace packet/transaction tự động. Không có số liệu ngoài phạm vi thực nghiệm được tuyên bố là đã đo.

