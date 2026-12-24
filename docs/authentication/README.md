# Thiết kế đăng nhập và đăng ký cho Sổ Tiền

Phân tích nhánh `main` tại commit `d95e11da97e67e57c77a5d832134dca87673e756`. Xác thực hiện có đủ để truy cập các màn hình dùng dữ liệu mẫu. Trước khi phục vụ dữ liệu tài chính thật, đề xuất xác minh quyền sở hữu email, xác thực và phân quyền trên từng API nghiệp vụ, đồng thời bổ sung cách thu hồi phiên trên mọi thiết bị. Giữ phiên opaque trong PostgreSQL cho giai đoạn này.

## Sơ đồ tương tác

| Sơ đồ | Phạm vi |
| --- | --- |
| [1. Kiến trúc xác thực](01-kien-truc.html) | Expo, Zustand, kho phiên theo nền tảng, Express, dịch vụ xác thực, Prisma, PostgreSQL và Google |
| [2. Trình tự đăng ký](02-dang-ky.html) | Tạo tài khoản bằng mật khẩu, phản hồi lỗi và thiết kế xác minh email hai bước |
| [3. Trình tự đăng nhập và vòng đời phiên](03-dang-nhap.html) | Kiểm tra mật khẩu, cấp phiên, khôi phục, hết hạn và thu hồi |
| [4. Trình tự xác thực Google](04-google.html) | Web dùng OAuth authorization code với PKCE, Android dùng SDK lấy ID token, hai nền tảng cùng phân giải tài khoản |
| [5. Quan hệ dữ liệu xác thực](05-erd.html) | Bốn bảng hiện có và hai bảng đề xuất cho xác minh email, liên kết Google |

Mỗi HTML chạy độc lập trong trình duyệt. Chọn một thành phần để xem đoạn mã hoặc tài liệu làm căn cứ tại commit đã ghim. Vùng, dải hoặc nhãn **Đề xuất** chỉ phần thiết kế. Các tham chiếu ở phần này dẫn đến hiện trạng làm căn cứ, còn các quan hệ trong ERD dùng nét đứt theo ngữ nghĩa khóa ngoại không định danh. Tất cả sơ đồ đã qua xác thực cấu trúc, kiểm tra tệp và kiểm tra trình duyệt của Archify. Nội dung sơ đồ bằng tiếng Việt. Một số điều khiển của trình xem dùng tiếng Anh.

## Phân công trong monorepo

| Thành phần | Trách nhiệm đã triển khai | Điểm mở rộng |
| --- | --- | --- |
| `apps/client` | Expo Router điều hướng, màn hình kiểm tra form, Zustand giữ trạng thái phiên trong bộ nhớ. Client chọn URL API và cách gửi thông tin phiên theo nền tảng. | Thêm màn hình xác minh email và xác nhận liên kết. Tập trung xử lý `401` cho các API bảo vệ. |
| `packages/shared` | Zod kiểm tra kiểu dữ liệu đầu vào, kết quả phiên và mã lỗi. Client và API cùng dùng hợp đồng này. | Bổ sung schema riêng cho các yêu cầu xác minh và liên kết. Giữ mã lỗi theo trường cho lỗi cú pháp. |
| `apps/api` | Express gắn `/api/auth`, giới hạn JSON 16 KiB, xử lý CORS, kiểm tra Origin cho yêu cầu xác thực phù hợp và chuyển đến các module mật khẩu, Google, phiên. | Tái sử dụng bộ đọc phiên trong middleware cấp quyền. Cấu hình hạn mức chung khi chạy nhiều tiến trình. |
| PostgreSQL qua Prisma | Giữ người dùng, danh tính Google, hash token phiên và thử thách OAuth. Ràng buộc duy nhất quyết định kết quả khi có yêu cầu đồng thời. | Bổ sung dữ liệu xác minh, thời điểm hoạt động của phiên và yêu cầu liên kết Google. |

Trạng thái `signed-in` mở màn hình nội bộ trong Expo Router. Khi có API tài chính, Express phải xác minh phiên hợp lệ trên mỗi yêu cầu bảo vệ và lấy `userId` từ phiên. Các truy vấn phải lọc theo quyền sở hữu dữ liệu, kể cả khi client gửi ID của một bản ghi hợp lệ. `401` dành cho phiên thiếu hoặc mất hiệu lực, còn `403` dành cho phiên hợp lệ thiếu quyền. Cấu hình CORS giúp kiểm soát trình duyệt; API vẫn phải tự kiểm tra xác thực và quyền với mọi client. [Layout của Expo](../../apps/client/src/app/_layout.tsx) · [Điểm gắn router](../../apps/api/src/app.ts) · [Hợp đồng Zod](../../packages/shared/src/auth.ts)

## Đăng ký bằng email và mật khẩu

**Hiện có.** Người dùng nhập email, mật khẩu và xác nhận. Schema bỏ khoảng trắng hai đầu email, chuyển chữ thường và kiểm tra định dạng. Mật khẩu cần ít nhất 15 ký tự Unicode, tối đa 1.024 đơn vị mã UTF-16, có ký tự khác khoảng trắng và khớp chính xác với xác nhận. Client hiển thị lỗi ngay tại form. `POST /api/auth/register` chạy lại schema, kiểm tra nền tảng và giới hạn tần suất. API băm mật khẩu bằng Argon2id với 19 MiB bộ nhớ, 2 lượt và độ song song 1. Sau đó Prisma thử ghi `users`. PostgreSQL kiểm tra email chuẩn hóa và `UNIQUE(email)`. Prisma `P2002` được ánh xạ thành `409 EMAIL_ALREADY_REGISTERED`. Việc dựa vào ràng buộc lúc ghi xử lý cả hai yêu cầu đến cùng lúc. `201` với body rỗng đưa người dùng về đăng nhập. Tài khoản mật khẩu dùng được ngay sau khi tạo. [Form đăng ký](../../apps/client/src/screens/register.tsx#L32) · [Router và phản hồi](../../apps/api/src/auth/routes.ts#L109) · [Argon2id và thao tác ghi](../../apps/api/src/auth/password.ts#L7) · [Ràng buộc SQL](../../apps/api/prisma/migrations/20261116000100_enable_registration/migration.sql#L16)

**Đề xuất.** Yêu cầu chứng minh quyền truy cập hộp thư trước khi tạo tài khoản mật khẩu. Việc đợi tới lúc này mới đặt mật khẩu tránh gắn mật khẩu do một người khác chọn vào tài khoản của chủ hộp thư.

1. `POST /api/auth/register/start` nhận email đã chuẩn hóa và nền tảng. Sau kiểm tra cú pháp và hạn mức, trả cùng `202` và cùng nội dung cho email mới và email đã có. Xử lý gửi thư bất đồng bộ để việc gửi thư không tạo chênh lệch rõ ràng về thời gian phản hồi. Nội dung phản hồi hướng dẫn kiểm tra hộp thư nếu địa chỉ đủ điều kiện.
2. Bộ gửi thư tạo mã ngẫu nhiên 32 byte, chỉ lưu SHA-256 của mã với mục đích `register` và thời hạn ngắn. Mốc khởi điểm đề xuất là 30 phút. Chỉ gửi liên kết HTTPS đến origin Sổ Tiền đã cấu hình. Giới hạn gửi lại theo IP và email. Khi gửi thư lỗi, xử lý thử lại ở hàng đợi và giữ phản hồi công khai nhất quán.
3. Mở liên kết chỉ hiển thị form đặt mật khẩu; việc xem trước hoặc quét thư không tiêu thụ mã. `POST /api/auth/register/complete` nhận mã và cặp mật khẩu, kiểm tra lại Zod rồi băm. Trong một giao dịch PostgreSQL, tiêu thụ mã hợp lệ đúng mục đích, ghi `users` với `email_verified_at` và vô hiệu hóa lượt đăng ký còn lại cho địa chỉ đó. Dùng email từ bản ghi đã xác minh và giữ kiểm tra UNIQUE khi ghi. Chỉ một yêu cầu có thể tiêu thụ mã và tạo người dùng. Khi một luồng khác đã tạo tài khoản, trả kết quả chung và hướng dẫn đăng nhập.
4. Thành công trả `201` và chuyển về đăng nhập. Mã sai, hết hạn hoặc đã dùng trả chung `400 INVALID_OR_EXPIRED_CHALLENGE`. Giữ lỗi chi tiết dành cho cú pháp mật khẩu và xác nhận. Cấu hình `Referrer-Policy: no-referrer` cho trang xử lý liên kết và che mã trong log.

Gửi thư thêm độ trễ và phụ thuộc vào khả năng phát thư. Bù lại, email đã xác minh dùng được cho thông báo bảo mật hoặc phục hồi tài khoản. Cần chọn cách chuyển đổi tài khoản cũ có `email_verified_at` rỗng, cho phép xác minh lại sau khi đăng nhập và bắt buộc hoàn thành trước khi sử dụng các chức năng tài chính nhạy cảm. Giữ luồng cũ chỉ trong giai đoạn tương thích đã định trước, rồi đóng endpoint tạo tài khoản trực tiếp để kết thúc đường vòng. Phục hồi mật khẩu là luồng riêng, nên dùng mã một lần đúng mục đích và thu hồi các phiên còn lại sau khi đổi mật khẩu thành công. [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) · [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)

## Đăng nhập và quản lý phiên

### Hiện có

1. `POST /api/auth/login` nhận email, mật khẩu và nền tảng. API đọc hash theo email chuẩn hóa và chạy Argon2id. Khi email không tồn tại hoặc là tài khoản chỉ dùng Google, API kiểm tra với hash giả. Các trường hợp đó và mật khẩu sai cùng nhận `401 INVALID_CREDENTIALS`.
2. Khi hợp lệ, API sinh token ngẫu nhiên 32 byte, ghi SHA-256 vào `auth_sessions` và trả người dùng cùng `expiresAt`. Hạn tuyệt đối là 7 ngày. Khi Web đăng nhập lại và gửi được cookie cũ, việc thu hồi phiên cũ và tạo phiên mới nằm trong cùng giao dịch. Token Sổ Tiền hiện là một thông tin phiên opaque.
3. **Web** nhận cookie `HttpOnly; SameSite=Strict`. Trong HTTPS, cookie có `Secure` và tiền tố `__Host-`. Client xác nhận lại bằng `GET /api/auth/session` trước khi đặt `signed-in`. **Android** nhận token trong JSON, lưu vào SecureStore và gửi `Authorization: Bearer`. Nếu lưu thất bại, Android thử thu hồi token vừa nhận và hiển thị lỗi lưu trữ. Zustand giữ người dùng và hạn trong bộ nhớ.
4. Khi khởi động hoặc vào lại ứng dụng, Web hỏi `GET /api/auth/session` bằng cookie, Android hỏi khi có token. API tra hash và yêu cầu phiên chưa thu hồi, chưa hết hạn. `401` hoặc bộ hẹn giờ hết hạn đưa về đăng nhập. Lỗi mạng khi đã có phiên trong bộ nhớ và còn hạn giữ màn hình hiện tại. Lỗi mạng khi chưa khôi phục được phiên hiển thị nút thử lại.
5. `POST /api/auth/logout` đặt `revoked_at` cho phiên hiện tại rồi trả `204`. Web xóa cookie. Android thử xóa SecureStore sau khi API phản hồi, rồi Zustand chuyển về `signed-out`. Khi yêu cầu API thất bại, người dùng có thể thử lại. Tiến trình API dọn phiên và thử thách OAuth hết hạn mỗi giờ.

[Tra cứu mật khẩu](../../apps/api/src/auth/password.ts#L27) · [Cookie và vòng đời phiên](../../apps/api/src/auth/routes.ts#L37) · [Giao dịch phiên](../../apps/api/src/auth/sessions.ts) · [Zustand](../../apps/client/src/hooks/use-auth.ts#L39) · [Dọn dữ liệu hết hạn](../../apps/api/src/index.ts#L14)

### Thiết kế đề xuất và đánh đổi

| Phương án | Lợi ích | Chi phí và giới hạn |
| --- | --- | --- |
| **Chọn cho giai đoạn đầu.** Dùng một phiên opaque như hiện tại, thêm hạn nhàn rỗi phía server, thu hồi một phiên hoặc mọi phiên. Giữ hạn tuyệt đối, đặt hạn nhàn rỗi theo chính sách sản phẩm và cập nhật `last_seen_at` có giãn cách. | PostgreSQL là nguồn quyết định. Thu hồi có hiệu lực ở lần kiểm tra tiếp theo. Dùng chung cơ chế cho Web và Android, dễ áp dụng giới hạn quyền theo người dùng. | Mỗi yêu cầu bảo vệ cần tra phiên. Cập nhật lần hoạt động tạo thêm ghi DB. Nếu thêm cache sau này, phải xác định độ trễ nhận biết thu hồi. |
| **Chỉ xem xét khi tách dịch vụ.** Access token có hạn khoảng 5–10 phút và refresh token opaque với hạn tuyệt đối lẫn hạn nhàn rỗi. | Dịch vụ có thể kiểm tra quyền hạn token ngắn tại chỗ. Người dùng có thể duy trì đăng nhập mà không nhập lại mật khẩu thường xuyên. | Thêm quản lý khóa, scope, audience, đồng thời khi làm mới, xử lý phát lại và thu hồi. Access token đã phát có thể còn hiệu lực đến `exp` nếu API không kiểm tra trạng thái trung tâm. |

Nếu chọn phương án refresh sau này, giữ bảng phiên hoặc nhóm token theo từng thiết bị. Lưu hash refresh token, mã nhóm, quan hệ token kế tiếp, hạn, thời điểm tiêu thụ và thu hồi. Xoay vòng bằng giao dịch có kiểm tra trạng thái, cấp mới và vô hiệu token cũ nguyên tử. Khi một token cũ bị dùng lại, thu hồi cả nhóm và yêu cầu đăng nhập lại. Client chỉ chạy một yêu cầu refresh tại một thời điểm cho mỗi phiên, kể cả nhiều tab Web nếu chúng chia sẻ phiên. Mất phản hồi sau khi xoay vòng có thể buộc đăng nhập lại. Đây là đánh đổi của phương án từ chối phát lại mặc định. Thu hồi nhóm khi đăng xuất, thu hồi tất cả nhóm khi người dùng yêu cầu hoặc sau sự kiện bảo mật như đổi mật khẩu. Trên Web, ưu tiên giữ phiên trong cookie HttpOnly và để backend quản lý refresh nếu cần. Trên Android, giữ refresh token trong SecureStore và access token trong bộ nhớ. [RFC 9700 §4.14.2](https://datatracker.ietf.org/doc/html/rfc9700#section-4.14.2) · [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

Giai đoạn dùng phiên opaque cần dọn token Android khi nhận `401` chắc chắn hoặc hết hạn và xóa cookie không còn hợp lệ bằng phản hồi máy chủ. Xử lý lỗi mạng riêng với lỗi phiên để tránh đăng xuất nhầm. Nếu hỗ trợ khóa cục bộ lúc mất mạng, khóa ngay UI và ngăn tự khôi phục phiên đó. Chỉ báo hoàn tất đăng xuất phía máy chủ sau khi nhận xác nhận thu hồi. Với token còn trên máy vì xóa thất bại, ghi nhận trạng thái cần dọn và thử lại. Áp dụng xác thực lại cho liên kết danh tính hoặc thay đổi thông tin bảo mật.

## Google OAuth và OpenID Connect

**Hiện có.** Hai nền tảng bắt đầu bằng `POST /api/auth/google/attempts`. Server tạo thử thách ngẫu nhiên với hạn 5 phút, gắn nền tảng, mục đích `login` hoặc `register` và hash nonce. **Web** nhận URL và cookie chứng minh `HttpOnly; SameSite=Lax`, đi qua Google với `state`, nonce và PKCE S256. Callback kiểm tra cookie và state, xóa thử thách còn hạn một cách nguyên tử và đổi mã bằng verifier. **Android** dùng client ID và nonce do API trả để lấy ID token qua SDK Google, rồi gửi `attempt` và `idToken` về `/google/login`. Server xóa thử thách đúng nền tảng trước khi xác minh và cấp phiên. [Route Google](../../apps/api/src/auth/routes.ts#L119) · [Attempt và PKCE](../../apps/api/src/auth/google.ts#L19) · [Web](../../apps/client/src/services/google-login.web.ts) · [Android](../../apps/client/src/services/google-login.ts)

Backend dùng `google-auth-library` để xác minh chữ ký, issuer, audience đã cấu hình và hạn ID token. Mã Sổ Tiền kiểm tra thêm nonce và `sub`. `provider = google` và `provider_subject = sub` xác định danh tính. ID token là bằng chứng từ Google để đổi lấy phiên Sổ Tiền trong luồng xác thực. Google chưa cấu hình, hủy chọn, token sai hoặc thử thách bị dùng lại đều kết thúc trước khi cấp phiên. [Xác minh ID token](../../apps/api/src/auth/google.ts#L31) · [Kiểm tra nonce](../../apps/api/src/auth/routes.ts#L71) · [Kiểm thử bộ xác minh trong kho mã](../../apps/api/test/auth.test.mjs#L335) · [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)

| Tình huống | Kết quả hiện tại | Quy tắc đề xuất |
| --- | --- | --- |
| `(google, sub)` đã liên kết | Cấp phiên cho user đã liên kết, kể cả khi vào từ nút đăng ký. | Giữ nhận diện theo `sub`. Khi email Google đổi, xử lý cập nhật email liên hệ theo luồng xác minh riêng. |
| `sub` chưa liên kết và người dùng chọn đăng nhập | Trả `GOOGLE_NOT_LINKED`. | Hướng dẫn chung để đăng nhập bằng cách cũ hoặc bắt đầu đăng ký. |
| `sub` chưa liên kết và chọn đăng ký với email chưa dùng | Tạo `users` và `auth_identities` trong cùng thao tác khi email hợp lệ và `email_verified=true`. Yêu cầu đồng thời cùng `sub` sẽ tra lại danh tính. | Cho phép tạo trực tiếp với email hợp lệ đã xác minh thuộc Gmail hoặc Google Workspace có `hd` đã kiểm tra. Với địa chỉ ngoài phạm vi Google có thẩm quyền, yêu cầu đăng ký email có xác minh rồi liên kết chủ động. |
| Email trùng tài khoản cũ | Từ chối với lỗi trùng email. Tài khoản giữ nguyên chủ sở hữu. | Trả hướng dẫn chung ở giao diện công khai. Chủ tài khoản đăng nhập và xác thực lại trước khi bắt đầu liên kết. Tuyệt đối không hợp nhất dựa trên email. |

[Phân giải tài khoản Google](../../apps/api/src/auth/google.ts#L86) · [Thẩm quyền xác minh email của Google](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

**Liên kết chủ động đề xuất.** Chủ tài khoản đăng nhập Sổ Tiền, xác thực lại gần thời điểm thao tác, rồi chọn liên kết Google. Server tạo attempt cùng yêu cầu liên kết, gắn với `userId` và hash của đúng phiên. Khi Google trả về, kiểm tra state hoặc attempt, PKCE khi dùng Web, nonce, chữ ký, issuer, audience và hạn. Ghi `sub` đã xác minh vào yêu cầu chờ. Web quay về trang cùng origin để hiển thị tài khoản Google và xác nhận. Bước callback chỉ chuẩn bị yêu cầu liên kết nên không cần dựa vào cookie phiên `SameSite=Strict` trong chuyển hướng từ Google. Lệnh `POST` xác nhận phải còn đúng phiên, đúng người dùng, còn trong khoảng xác thực lại và phiên chưa bị thu hồi. Trong giao dịch, khóa yêu cầu chưa tiêu thụ, kiểm tra không có `(google, sub)` thuộc người khác và ghi định danh. Nếu cùng user đã liên kết thì coi là hoàn tất. Nếu thuộc user khác thì từ chối, giữ nguyên danh tính và ghi sự kiện bảo mật. Bước hủy liên kết cũng cần xác thực lại và phải chừa ít nhất một cách đăng nhập còn dùng được. [RFC 9700 §2.1.1](https://datatracker.ietf.org/doc/html/rfc9700#section-2.1.1)

Thiết kế này giữ OAuth trong các module hiện có và giới hạn quyền Google theo nhu cầu xác thực. Dùng callback HTTPS chính xác đã đăng ký. Tách cấu hình phát triển và sản xuất, đặt Google client secret ở API và cấu hình đúng chữ ký bản Android. Tránh ghi callback URL có mã hoặc ID token vào log. [Tài liệu triển khai trong kho mã](../dang-nhap.md#thiết-lập-google)

## Mô hình dữ liệu và chuyển đổi

| Bảng | Trạng thái | Bất biến chính |
| --- | --- | --- |
| `users` | Hiện có | `id` UUID là PK. Email chuẩn hóa và duy nhất. `password_hash` có thể rỗng với tài khoản chỉ có Google. |
| `auth_identities` | Hiện có | PK ghép `(provider, provider_subject)`; mỗi danh tính thuộc đúng một user. Mỗi user có 0..n danh tính. |
| `auth_sessions` | Hiện có | PK `token_hash`; mỗi phiên thuộc đúng một user. Mỗi user có 0..n phiên. `expires_at` bắt buộc, `revoked_at` có thể rỗng. |
| `oauth_attempts` | Hiện có | PK `token_hash`; bảng độc lập, chưa gắn user lúc bắt đầu. `browser_hash` và `verifier` có thể rỗng. Có index thời hạn. |
| `email_verification_challenges` | Đề xuất | PK `token_hash`; email chuẩn hóa, mục đích, thời hạn và mốc tiêu thụ. `user_id` có thể rỗng cho đăng ký. Nếu xác minh lại, bắt buộc gắn đúng user và đúng email sẽ xác minh. |
| `google_link_tickets` | Đề xuất | PK UUID. `attempt_hash` duy nhất đối chiếu lượt OAuth, không làm FK vì attempt được xóa khi dùng. Có FK đến user và phiên. Kiểm tra hai FK cùng chủ sở hữu trong giao dịch xác nhận. `provider_subject` có thể rỗng cho tới khi Google đã được xác minh. |

Hiện PostgreSQL xóa dây chuyền danh tính và phiên khi xóa user. Đề xuất thêm `users.email_verified_at` và `auth_sessions.last_seen_at` theo migration tương thích, bắt đầu cho phép giá trị rỗng, rồi áp dụng quy tắc xác minh và hết hạn sau khi client/API đã cập nhật. Thêm index theo thời hạn cho hai bảng đề xuất để dọn dữ liệu ngắn hạn. Có thể dùng xóa dây chuyền cho ticket khi xóa phiên hoặc tài khoản. Lưu nhật ký bảo mật tối thiểu ở kênh riêng với chính sách lưu giữ, tránh làm phụ thuộc lịch sử kiểm toán vào dữ liệu thử thách tạm thời. [Prisma schema](../../apps/api/prisma/schema.prisma) · [Migration tạo bảng](../../apps/api/prisma/migrations/20261116000000_create_auth/migration.sql) · [Migration đăng ký](../../apps/api/prisma/migrations/20261116000100_enable_registration/migration.sql)

## Rủi ro và điều kiện trước triển khai

| Ưu tiên | Bằng chứng và rủi ro | Hướng xử lý và đánh đổi |
| --- | --- | --- |
| Cao | Đăng ký mật khẩu tạo user ngay. Email chưa xác minh có thể bị người khác đăng ký trước. `409` tiết lộ email đã tồn tại ngay cả khi sửa câu chữ ở UI. | Xác minh trước khi ghi user, dùng cùng status, body và đặc tính thời gian cho yêu cầu khởi tạo. Bù lại cần theo dõi gửi thư và phục hồi. |
| Cao | Sổ Tiền hiện tách route xác thực với giao diện dùng dữ liệu mẫu. Màn hình được mở khi có Zustand `signed-in`. | Bắt buộc kiểm tra phiên, quyền và phạm vi truy vấn theo user trong API tài chính. Kiểm thử truy cập ngang bằng hai tài khoản và cookie hoặc token đã thu hồi. |
| Cao | Client mặc định URL tương đối ở Web. API dùng cấu hình origin/cookie; Express khởi động HTTP phía sau hạ tầng dự kiến. Kết quả kiểm tra mã không xác nhận cấu hình proxy đang chạy. | Dùng HTTPS cho toàn bộ luồng sản xuất, Web và API cùng origin như tài liệu. Dùng HSTS ở cạnh, kiểm tra Origin khi ghi và kiểm chứng thuộc tính cookie sau proxy. Chỉ tin số chặng proxy đã biết, ghi đè các header chuyển tiếp và chặn truy cập trực tiếp nếu proxy là điểm vào. |
| Cao | Google dùng `sub` và chặn ghép email. Tự động tạo hiện dựa vào `email_verified`, kể cả email bên thứ ba. Chưa có luồng chủ tài khoản tự liên kết. | Áp dụng quy tắc thẩm quyền email và liên kết có xác thực lại. Kiểm thử hai user cùng tranh một `sub` và trường hợp phiên bị thu hồi trong khi OAuth đang chạy. |
| Vừa | Đăng nhập, đăng ký và Google Android dùng hạn mức 10/phút, tạo Google attempt dùng 15/phút. Hạn mức theo IP và riêng từng tiến trình; giới hạn hiện tại không bao phủ trực tiếp lượt callback. | Dùng hạn mức chung khi có nhiều instance, nhiều tín hiệu cho đăng nhập và gửi thư. Kết hợp hạn IP với hạn theo định danh đã chuẩn hóa và giới hạn đồng thời cho phép băm. Theo dõi nguy cơ khóa nhầm người dùng chung IP và tránh khóa cứng theo email mà kẻ tấn công có thể kích hoạt. Tách mã `429` và dùng `Retry-After` khi có. |
| Vừa | Tham số Argon2id đúng mức tối thiểu OWASP nêu. Tấn công qua nhiều phép băm đồng thời vẫn có thể gây tải RAM/CPU. | Giữ Argon2id, đo tải ở môi trường triển khai và giới hạn đồng thời. Khi đổi tham số, băm lại sau lần xác thực mật khẩu thành công. `scrypt` là phương án thay thế khi Argon2id không khả dụng. |
| Vừa | Hạn phiên tuyệt đối, thu hồi theo token hiện tại và xử lý lỗi khôi phục đã có. Timer chỉ đổi trạng thái và lỗi xóa token có thể bị bỏ qua khi đăng xuất. | Thêm hạn nhàn rỗi, thu hồi mọi thiết bị và dọn thông tin cục bộ có kiểm soát. Xác nhận server từ chối phiên hết hạn ngay cả khi UI còn giữ màn hình. |
| Vừa | API chuẩn hóa lỗi thành `{ error }`, giới hạn kích thước JSON và dùng `no-store` cho phản hồi xác thực. Mã lỗi Google qua query chỉ dùng để hiển thị. | Chuẩn hóa lỗi công khai và mã tương quan nội bộ. Tránh lộ password, cookie, bearer, ID token, code OAuth, mã email hoặc email đầy đủ qua log và thông báo. Đo thất bại đăng nhập, hạn mức và thu hồi mà không ghi bí mật. |

[Hạn mức và lỗi](../../apps/api/src/auth/routes.ts#L19) · [Cấu hình HTTPS và proxy](../../apps/api/src/config.ts) · [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) · [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)

## Trình tự triển khai khi được yêu cầu

1. Chốt chính sách xác minh email, thời hạn phiên và cách chuyển đổi tài khoản cũ. Giữ hợp đồng cũ trong thời gian chuyển đổi có kiểm soát và bổ sung migration cập nhật theo giai đoạn.
2. Thêm kiểm tra phiên và quyền truy cập ở server trước API tài chính. Kiểm thử cookie trên Web cùng origin HTTPS và bearer trên Android ở bản phát hành.
3. Đưa xác minh email và phản hồi chống dò tài khoản vào luồng đăng ký. Kiểm thử mã hết hạn, phát lại, gửi lại, hai lần hoàn tất đồng thời, lỗi gửi mail và email đã có. Sau khi cập nhật client, ngừng đường dẫn tạo tài khoản không xác minh.
4. Thêm thu hồi mọi phiên, dọn thông tin cục bộ và kiểm thử các trường hợp 401, mất mạng, khởi động lại, đăng xuất và thu hồi giữa phiên.
5. Thêm xác thực lại và liên kết Google có xác nhận. Kiểm thử state, nonce, sai audience, sai cookie, dùng lại attempt, cạnh tranh giữa hai user và mất quyền giữa callback và xác nhận.

Phân tích đối chiếu mã kiểm thử hiện có cho mật khẩu, hạn mức, phiên, OAuth và cạnh tranh khi đăng ký. Phạm vi xác nhận của tài liệu là mã nguồn và năm sơ đồ. Kiểm thử tích hợp PostgreSQL, trình duyệt Web và bản Android kết nối Google thuộc giai đoạn triển khai. [Bộ kiểm thử API](../../apps/api/test/auth.test.mjs) · [Hướng dẫn kiểm thử dự án](../dang-nhap.md#kiểm-thử-và-triển-khai)
