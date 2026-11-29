# FSR Quản lý project tạo phụ đề và lồng tiếng Trung sang Việt

## 1. Mục tiêu và phạm vi

Ứng dụng chạy local trên Windows và mở vào **Dashboard**. Người dùng tạo nhiều project, nhập nhiều video vào mỗi project và lưu các bộ cấu hình xử lý để dùng lại. Khi chọn một video và profile, pipeline tạo phụ đề Việt, MP4 lồng tiếng Việt hoặc cả hai. Mỗi video có timeline và lịch sử xuất riêng.

Cấu hình dev dùng CPU trên Intel Core Ultra 9 285H. Cấu hình tăng tốc dùng một GPU NVIDIA CUDA khoảng 8 GB VRAM. Cả hai dùng cùng API, schema dữ liệu và định dạng đầu ra. Bản đầu hỗ trợ một giọng mặc định hoặc gán nhiều người nói thủ công, căn lời theo timeline và trộn track nền có sẵn. Gợi ý người nói tự động, tách nhạc nền bằng model, OCR phụ đề cháy, nhân bản giọng và lip-sync nằm ở các mốc mở rộng.

| Chế độ | Đầu ra bắt buộc khi hoàn tất |
| --- | --- |
| `sub` | `vi.srt` dạng UTF-8 |
| `dub` | MP4 với track tiếng Việt mặc định |
| `both` | `vi.srt` và MP4 với track tiếng Việt mặc định |

## 2. Yêu cầu chức năng

### FR-01 · Quản lý media và tài nguyên đầu vào

- Tạo project trống trước hoặc nhập media ngay sau khi tạo. Một project có nhiều media. Mỗi media đại diện cho một video nguồn bất biến. Khi muốn xử lý video khác, thêm media mới vào cùng project.
- SRT Trung và track nền rời được gắn vào media tương ứng. Khi tạo job, người dùng chọn trong các file nguồn của media đó. Trang Media hiển thị tên, thời lượng, nguồn nhập, trạng thái xử lý gần nhất và link tới lịch sử job.
- Chấp nhận MP4, MOV hoặc MKV nếu FFmpeg mở được. Dùng `ffprobe` lấy thời lượng, codec, stream index và mốc bắt đầu audio/video. Khi có nhiều track audio, nhận chỉ định track hoặc chọn mặc định một cách ổn định. Trả metadata để người dùng kiểm tra lựa chọn.
- Chấp nhận video thiếu audio ở cả ba mode nếu có SRT Trung hợp lệ. Track Việt khi đó được tạo từ bản dịch. Nếu thiếu cả audio và SRT, trả `SOURCE_DIALOGUE_MISSING`.
- Sao chép đầu vào vào thư mục quản lý của project, dùng tên do backend cấp, tính SHA-256 và ghi kích thước file. Nhận UTF-8 hoặc UTF-8 BOM cho SRT. Nếu lỗi mã hóa, trả lỗi kèm cách xử lý.
- Giới hạn dung lượng và thời lượng là cấu hình triển khai. Giá trị khởi điểm đề xuất là 2 GiB và 120 phút. Kiểm tra dung lượng còn trống trước khi xử lý. Dùng test 1–2 phút cho vòng lặp dev và 5–10 phút cho benchmark.

### FR-02 · Tạo và theo dõi job

- Client chọn media và **profile xử lý** của project. Lấy mode, giọng mặc định và tùy chọn từ profile, rồi áp các tùy chọn được chỉnh riêng cho job như track audio hoặc file SRT. Dùng **profile phần cứng** `cpu` hoặc `cuda_8gb` từ Cài đặt hoặc lựa chọn riêng của job.
- Chốt cấu hình khi tạo job. Lưu ID profile xử lý vào `jobs.processing_profile_id`, mode vào `jobs.mode`, profile phần cứng vào `jobs.profile` và cấu hình hiệu lực gồm thư mục output vào `jobs.options_json`. Worker thử lại một bước trong cùng job bằng cấu hình đã chốt.
- Mỗi media có tối đa một job đang xếp hàng hoặc đang chạy. Có thể xếp hàng các video khác nhau của cùng project. Worker local xử lý tuần tự một job trên máy. Client xem trạng thái, bước hiện tại, lỗi và đầu ra từ danh sách Jobs hoặc trang media.
- Lệnh tạo job mang `Idempotency-Key` theo từng media. Gửi lại cùng key và nội dung trả cùng job. Dùng lại key với nội dung khác trên cùng media trả `409 IDEMPOTENCY_CONFLICT`. Job ở trạng thái cuối có thể được chạy lại bằng job mới và key mới.
- Người dùng có thể hủy job chờ hoặc yêu cầu hủy job đang chạy. Giữ đầu ra đã xác minh và kết quả trung gian có thể tái sử dụng. Tài nguyên tạm chưa hoàn chỉnh được thu dọn theo chính sách ở mục 7.

### FR-03 · Nhận dạng và chuẩn hóa transcript

- Ưu tiên SRT Trung nếu job chọn SRT. Kiểm tra cue có text, `0 ≤ start_ms < end_ms ≤ duration_ms`, bảo toàn chữ Hán và báo số dòng khi lỗi. Import thành đoạn thoại rồi ghi bước nhận dạng là `skipped` với lý do `provided_srt`.
- Với ASR, chọn một track, chuẩn hóa khi cần sang mono 16 kHz và chạy Faster-Whisper với `language=zh`, task nhận dạng và VAD. Đưa timestamp kết quả về timeline video gốc, kể cả track audio bắt đầu lệch mốc hình.
- Chuẩn hóa ranh giới theo chỗ ngắt lời. Giữ thứ tự của câu khi trùng mốc. Cảnh báo vùng ASR có chất lượng thấp hoặc thoại chồng nhau nếu có đủ dữ liệu phát hiện. Video có track audio nhưng không tìm được lời và không có SRT trả `NO_SPEECH_DETECTED`.
- Tạo segment có ID ổn định và revision đầu. Khi người dùng đổi nguồn transcript hoặc yêu cầu nhận dạng lại toàn bộ, xác nhận việc thay timeline trước khi thao tác. Thực hiện retire các đoạn cũ và thêm đoạn mới trong một transaction, giữ lịch sử cho các bản xuất cũ.

### FR-04 · Dịch và xuất phụ đề

- Gửi nhóm câu liền nhau kèm `segment_id`, ngữ cảnh và bảng thuật ngữ nếu có. Bản dịch giữ nguyên ý, tên riêng, số và cách xưng hô nhất quán. Mốc thời gian thuộc dữ liệu của backend.
- Kiểm tra JSON đầu ra và đối chiếu tập ID. Nhóm lỗi định dạng được thử lại với nhóm nhỏ hơn theo giới hạn retry. Một câu thiếu bản dịch chặn xuất SRT và chặn TTS cho câu đó. Giữ các nhóm dịch hợp lệ để lần sau tiếp tục.
- Lưu `text_vi_sub` cho phụ đề. `text_vi_dub` là lời đọc chỉnh riêng. Khi trường này rỗng, dùng `text_vi_sub` làm lời đọc. Chuẩn hóa số, đơn vị và ký tự cho TTS sau khi chọn lời đọc.
- Xuất SRT theo thứ tự timeline, đánh số cue liên tục, định dạng `HH:MM:SS,mmm`. Nếu thay đổi cách ngắt dòng phụ đề thì vẫn giữ ngữ nghĩa và không làm thay đổi lời đọc đã lưu.

### FR-05 · Tạo giọng Việt

- VieNeu-TTS nhận lời đọc đã chuẩn hóa và ID giọng. Mỗi đoạn tạo một WAV và lưu thời lượng đo từ audio thực tế. Khi dùng nhiều người nói, ưu tiên giọng ghi đè của câu, sau đó đến giọng của người nói, rồi đến giọng mặc định của job theo FR-13.
- CPU chạy ONNX FP32 làm mặc định. INT8 là tùy chọn sau khi xác nhận runtime và nghe thử giọng. RTX chạy CUDA và gom các câu cùng giọng vào batch. Nếu thiếu VRAM, giảm batch về mức tối thiểu. Nếu vẫn thiếu, ghi lỗi rõ và cho phép chạy lại bằng profile CPU.
- Tra cache theo text đã chuẩn hóa, model và phiên bản, backend/precision, giọng và cấu hình sinh audio. Chỉ tái sử dụng nếu file còn đọc được và khớp fingerprint. Các câu đã có audio hợp lệ giữ nguyên khi một câu trong batch lỗi.

### FR-06 · Căn timeline

- Mỗi đoạn audio đặt tại `start_ms` tuyệt đối. Giới hạn cuối dựa trên `end_ms` gốc, khoảng nghỉ được phép mượn, thời điểm bắt đầu câu tiếp theo và thời lượng video. Mặc định đề xuất mượn tối đa 400 ms và chừa 100 ms trước câu sau nếu có khoảng nghỉ. Nếu nguồn có đoạn chồng nhau thì ưu tiên đánh dấu để chỉnh.
- Nếu WAV vượt khung, thử rút gọn lời đọc, giữ thông tin chính và tạo lại WAV đúng đoạn. Mặc định đề xuất tối đa một lần viết lại. Nếu còn tràn nhẹ, áp tempo ở mức cấu hình, khởi điểm tối đa `1.12×`. Đo lại thời lượng sau xử lý.
- Ví dụ đoạn bắt đầu ở 12.400 ms, kết thúc ở 14.800 ms, câu kế bắt đầu ở 15.100 ms. Sau khi chừa 100 ms, đoạn có 2.600 ms để đọc. WAV 3.300 ms cần rút gọn lời đọc. WAV mới 2.700 ms cần tempo khoảng `1.04×`.
- Đoạn vẫn tràn hoặc có khung không hợp lệ sinh issue `ALIGNMENT_OVERFLOW` hoặc `INVALID_TIMELINE_WINDOW`. Job vào `needs_review` nếu dub chưa xuất được. Trong chế độ `both`, SRT đã xác minh vẫn tải được. Giữ thứ tự và mốc của các câu sau.

### FR-07 · Trộn và xuất MP4

- Đặt WAV lên track đúng offset, chuẩn hóa sample rate phục vụ trộn âm, chừa im lặng ở vùng không có thoại và giữ track đúng thời lượng hình. Chặn clipping khi trộn.
- Hỗ trợ `voice_only` mặc định và `provided_background` cho track nền do người dùng nhập. Track nền rời bắt đầu theo mốc 0, đệm im lặng hoặc cắt về thời lượng hình khi cần. Giữ track Trung gốc là tùy chọn, xuất dưới dạng track audio riêng.
- Ghép video bằng FFmpeg và streamcopy hình nếu codec/container tương thích. Nếu cần chuyển mã để ra MP4 tương thích, ghi codec và thời gian encode vào metrics. Bản đầu xuất SRT rời.
- Xác minh SRT đọc được, MP4 có stream hình và audio Việt, track Việt được chọn mặc định và audio đúng mốc. Mặc định đề xuất sai lệch thời lượng đầu ra tối đa 250 ms. Xuất file manifest gồm revision đầu vào của các đoạn, clip đã dùng, fingerprint của từng đầu ra, cấu hình hiệu lực và ID artifact.

### FR-08 · Sửa đoạn và chạy lại

- API chỉnh câu Trung, bản dịch phụ đề, lời đọc, giọng hoặc mốc thời gian. Client gửi revision đang thấy. Nếu đã có revision mới thì trả `409 REVISION_CONFLICT`. Một thao tác ghi revision mới và tăng `media_items.timeline_version` trong cùng transaction.
- Khi sửa câu Trung, xóa bản dịch cũ và chuyển đoạn về `pending` trừ khi request cung cấp bản dịch thay thế. Khi sửa timestamp, kiểm tra giới hạn video. Giữ nguyên đoạn cạnh bên và kiểm tra lại các khoảng căn giờ có liên quan.
- Khóa timeline của media có job đang hoạt động. Người dùng vẫn chỉnh video khác trong cùng project. Sau khi sửa, tạo job mới để xuất lại. Mỗi đầu ra báo độ hiện hành dựa trên fingerprint của dữ liệu nó phụ thuộc.
- Khi chạy lại, tái sử dụng file và kết quả có fingerprint còn hợp lệ. Khi chỉ sửa lời đọc, tạo lại WAV cho câu bị sửa rồi chạy căn, trộn và ghép. Khi chỉ sửa phụ đề, MP4 có thể dùng lại nếu lời đọc hiệu lực của mọi câu giữ nguyên. Kết quả xuất cũ vẫn gắn với job cũ.

### FR-11 · Dashboard và không gian làm việc của project

| Màn hình | Nội dung và thao tác chính |
| --- | --- |
| **Dashboard** | Danh sách project, ô tìm theo tên và nút **Tạo project**. Mỗi project hiện số media, số job đang chờ hoặc đang chạy và lần cập nhật gần nhất |
| **Project / Media** | Nhập video, chọn từ thư mục input, tìm theo tên hoặc lọc trạng thái. Chọn một video để xem preview, timeline, SRT nguồn, track nền và các bản xuất |
| **Project / Profiles** | Tạo, sửa, đặt mặc định và lưu trữ các profile xử lý của project |
| **Project / Jobs** | Xem job của toàn project, lọc theo media hoặc trạng thái, vào chi tiết job và tải đầu ra |

- Tạo project với tên và mô tả tùy chọn. Cho phép đổi tên hoặc lưu trữ project sau khi các job đã kết thúc. Project đã lưu trữ vẫn xem được lịch sử. Mở lại project để nhập media, chỉnh cấu hình hoặc tạo job mới.
- Cho phép chuyển project từ Dashboard. Khi mở một project, media, job và profile đều lấy theo ID của project trên URL để có thể tải lại trang hoặc mở link thẳng.
- Màn hình chi tiết media dùng bố cục studio với preview, danh sách câu Trung và Việt theo timestamp, timeline bên dưới và lịch sử xuất. Có nút tạo job và liên kết tới Resource Monitoring khi đang xử lý. Người dùng có thể mở media bất kỳ từ hàng đợi của project.

### FR-12 · Profile xử lý theo project

- Project có thể lưu nhiều profile có tên riêng. Mỗi profile chọn một mode **Chỉ phụ đề** (`sub`), **Chỉ lồng tiếng** (`dub`) hoặc **Phụ đề và lồng tiếng** (`both`). Ví dụ một project có profile **Phụ đề kiểm tra** và **Bản Việt hoàn chỉnh**.
- Profile giữ thiết lập tái sử dụng gồm mode, nguồn transcript mặc định, thuật ngữ, cách xưng hô, giọng preset, chế độ nền và các tùy chọn xuất. ID của SRT và track nền đến từ media khi tạo job. Profile có thể đặt làm mặc định của project. Nếu chưa có mặc định thì người dùng chọn profile khi tạo job.
- Khi sửa profile, cấu hình mới áp dụng cho job tạo sau. Lưu trữ profile loại nó khỏi danh sách chọn của job mới và lịch sử job vẫn hiển thị cấu hình lúc chạy. Một job chỉ dùng được profile thuộc project của media đó.
- Các profile dùng chung timeline đã duyệt của từng media. Job dùng fingerprint để nhận biết thay đổi model dịch, thuật ngữ hoặc tùy chọn giọng. Transcript gốc có thể dùng lại và các câu sửa tay được giữ theo quy tắc tại mục 5.

### FR-13 · Người nói và gán giọng Việt

| Chế độ | Hành vi |
| --- | --- |
| `single` · Một giọng | Mặc định. Dùng cùng giọng preset cho toàn bộ lời thoại. Job có thể xử lý video có nhiều người nói bằng giọng thuyết minh chung |
| `manual` · Gán nhiều người | Tạo hoặc đặt tên Người A, Người B… theo từng media, chọn giọng Việt cho mỗi người và gán từng câu hoặc một nhóm câu trên timeline |
| `assisted` · Gợi ý để duyệt | Mở rộng sau. Hệ thống đề xuất nhãn người nói và đánh dấu các câu cần xem lại. Người dùng xác nhận hoặc sửa nhãn trước khi dùng để tạo giọng |

- Profile xử lý của project giữ chế độ mặc định. Người dùng có thể đổi cho từng video trước khi tạo job. Tách `speaker_id` của người trong video khỏi `voice_id` của giọng Việt. Nhãn A/B chỉ có nghĩa trong media hiện tại. Khi đổi chế độ, giữ cấu hình người nói để có thể quay lại mà không phải gán lại.
- Trong chế độ nhiều người, câu chưa xác định có thể dùng giọng mặc định nếu người dùng chọn rõ cho câu đó hoặc cho toàn job. Nếu chưa chọn cách xử lý, đánh dấu **Chưa gán người**. Job cần dub chuyển `needs_review` nếu còn câu chưa có cách đọc. Mode `sub` vẫn xuất được phụ đề và có thể dùng nhãn đã xác nhận để hỗ trợ dịch xưng hô.
- Đổi giọng của một người chỉ làm mất hiệu lực cache audio của các câu có giọng hiệu lực thay đổi. Đổi nhãn hoặc tên người mà giữ cùng lời đọc và giọng có thể dùng lại WAV. Lưu snapshot mode, nhãn và giọng hiệu lực theo job để kết quả cũ vẫn truy vết được.
- Khi bật hỗ trợ tự động, nhận dạng **ai nói lúc nào** từ audio bằng speaker diarization, rồi đối chiếu mốc với ASR. Ví dụ, WhisperX gán nhãn người nói vào các đoạn có timestamp. Lưu đề xuất cùng `segment_id`, revision đầu vào, nguồn và lý do. [WhisperX](https://github.com/m-bain/whisperX#python-usage)
- LLM chạy sau đó để flag dấu hiệu như đổi lượt bất thường, xưng hô mâu thuẫn hoặc câu có thể gộp hai lượt. LLM chỉ có transcript có thể gợi ý từ ngữ cảnh. Nhãn từ audio và nhãn người dùng đã xác nhận có ưu tiên cao hơn. Gợi ý không tự ghi đè revision đã duyệt. Nếu revision đổi, đánh dấu gợi ý cũ để đối chiếu lại.
- Đánh dấu vùng thoại chồng, đoạn quá ngắn hoặc khi tín hiệu audio và ngữ cảnh mâu thuẫn. Đánh giá trên clip tiếng Trung thực tế trước khi bật bất kỳ xác nhận tự động nào. So tỷ lệ gán sai, câu phải sửa, câu bị bỏ sót và thời gian duyệt giữa các clip thoại rõ, nhạc nền và thoại chồng. [Giới hạn WhisperX](https://github.com/m-bain/whisperX#limitations-)

## 3. Trạng thái và hợp đồng chạy lại

| Trạng thái job | Ý nghĩa |
| --- | --- |
| `queued` | Đã lưu cấu hình, chờ worker |
| `running` | Worker giữ lease và đang thực thi |
| `completed` | Tất cả đầu ra bắt buộc đã được xác minh và ghi vào thư mục output đã chốt |
| `needs_review` | Có vấn đề nội dung hoặc timeline cần sửa, có thể còn đầu ra đã xác minh |
| `failed` | Lỗi kỹ thuật sau khi hết retry hoặc lỗi không thể tự khắc phục |
| `cancelled` | Đã dừng theo yêu cầu người dùng |

- Chuyển trạng thái `queued → running` khi worker nhận lease. Từ `running` có thể chuyển sang trạng thái cuối hoặc về `queued` nếu lease hết hạn và còn ngân sách thử lại. Hủy job chờ chuyển thẳng sang `cancelled`.
- Quy trình `prepare → transcribe → translate` dùng chung. Sau đó `sub` chạy `export_sub → verify`. `dub` chạy `synthesize → align → mix → mux → verify`. `both` xuất và xác minh SRT trước, tiếp tục chuỗi dub rồi xác minh các đầu ra bắt buộc.
- Mỗi lần xử lý một bước có một hàng `stage_runs`. Nếu dùng lại cache, ghi `skipped` và lý do. Nếu tiến trình chết, lần đang chạy được ghi `interrupted` khi thu hồi lease. Các lần thử kế tiếp tăng số `attempt`.
- Worker lấy job trong transaction ngắn bằng `SELECT … FOR UPDATE SKIP LOCKED`, chọn hàng `queued` theo `created_at, id`, tăng `lease_version` của job thêm 1, đặt hạn lease và chuyển `running` trước khi commit. Mặc định đề xuất lease 90 giây, gia hạn mỗi 15 giây bằng transaction riêng, với đúng `lease_version` đã nhận. Đo hạn từ đồng hồ PostgreSQL. Worker phải khóa hàng job và kiểm tra `lease_version`, trạng thái, yêu cầu hủy và hạn lease trước khi lưu kết quả. Giải phóng kết nối trong lúc chạy model hoặc FFmpeg. [PostgreSQL SELECT](https://www.postgresql.org/docs/15/sql-select.html)
- Tạo job và sửa timeline khóa hàng media bằng `FOR UPDATE` trước khi kiểm tra job đang hoạt động. Nếu cần khóa cả hàng media và job, khóa media trước. Thao tác lưu trữ project và tạo job dùng khóa project tương thích với thứ tự project → media → job để không nhận job mới vào project vừa lưu trữ. Khi thu hồi lease, khóa job, ghi bước đang chạy thành `interrupted` rồi xếp hàng lại hoặc kết thúc, đồng thời xóa hạn lease.
- Lỗi tạm thời có thể thử lại tối đa hai lần cho mỗi bước sau lần đầu. Lỗi đầu vào, hết dung lượng, timeline cần sửa và lỗi thiếu VRAM sau khi giảm batch phải có mã lỗi cụ thể. Các bước đã lưu thành công có thể dùng lại nếu hợp lệ.
- Với `both`, chỉ cấp link tải SRT giữa chừng sau khi SRT đã vượt kiểm tra của `export_sub`. Nếu bước sau lỗi hoặc bị hủy, SRT vẫn là artifact của job đó. Lần kiểm tra cuối chỉ đánh dấu `completed` khi đủ đầu ra theo mode.

| Thay đổi | Bước phải chạy lại |
| --- | --- |
| Video nguồn | Tạo media mới trong project. Video và lịch sử cũ vẫn xem được |
| Profile xử lý hoặc mode | Tạo job mới từ profile đã chọn. Dùng lại transcript, bản dịch hoặc clip nếu còn khớp fingerprint |
| Track nguồn hoặc SRT Trung | Chuẩn hóa lại timeline, dịch và tạo đầu ra theo mode |
| Model ASR hoặc cấu hình VAD | Chạy lại ASR khi đang dùng nguồn ASR, sau đó làm mới các kết quả phụ thuộc |
| Một câu Trung | Dịch lại nhóm chứa câu đó, rồi cập nhật các đầu ra có fingerprint đổi |
| Phụ đề Việt | Xuất SRT. Chạy TTS lại cho câu đó nếu lời đọc hiệu lực đổi |
| Lời đọc hoặc giọng | Tạo lại WAV của các câu đổi, căn, trộn và ghép |
| Timestamp | Xuất lại SRT, căn lại vùng ảnh hưởng, giữ WAV nếu fingerprint TTS còn hợp lệ |
| Track nền hoặc tùy chọn mix | Trộn và ghép lại, giữ transcript và WAV |
| Codec hoặc tùy chọn đóng gói | Ghép và xác minh lại video |

## 4. API dự kiến

| API | Hợp đồng |
| --- | --- |
| `GET /projects` | Liệt kê project cho Dashboard, có tìm kiếm, phân trang và số lượng media/job |
| `POST /projects` | Tạo project với tên và mô tả tùy chọn |
| `GET /projects/{id}`, `PATCH /projects/{id}` | Đọc chi tiết, cập nhật thông tin hoặc thay đổi trạng thái lưu trữ |
| `GET /projects/{id}/media`, `POST /projects/{id}/media` | Liệt kê media hoặc nhập video tải lên hay video đã chọn từ thư mục input |
| `GET /projects/{id}/media/{media_id}` | Trả metadata, tài nguyên đầu vào và bản xuất gần nhất của media |
| `POST /projects/{id}/media/{media_id}/assets` | Gắn SRT Trung hoặc track nền vào media |
| `GET /projects/{id}/profiles`, `POST /projects/{id}/profiles` | Liệt kê hoặc tạo profile xử lý thuộc project |
| `PATCH /projects/{id}/profiles/{profile_id}` | Sửa profile, đặt mặc định hoặc lưu trữ |
| `GET /projects/{id}/jobs` | Liệt kê job của project, lọc theo media và trạng thái |
| `POST /projects/{id}/media/{media_id}/jobs` | Nhận ID profile xử lý và các tùy chọn job. Dùng profile xử lý mặc định của project nếu có. Trả `202` với job ID |
| `GET /jobs/{id}` | Trả trạng thái, bước hiện tại, số lần thử, issues và đầu ra đã công bố |
| `POST /jobs/{id}/cancel` | Ghi yêu cầu dừng hoặc hủy ngay khi còn chờ. Gọi lại cho cùng kết quả |
| `GET /projects/{id}/media/{media_id}/segments` | Trả timeline theo thứ tự, hỗ trợ phân trang và kèm revision |
| `PATCH /projects/{id}/media/{media_id}/segments/{segment_id}` | Sửa đoạn với revision dự kiến. Trả `409` nếu revision cũ hoặc media đang có job hoạt động |
| `GET /projects/{id}/media/{media_id}/speakers`, `POST /projects/{id}/media/{media_id}/speakers` | Liệt kê hoặc thêm người nói thuộc media |
| `PATCH /projects/{id}/media/{media_id}/speakers/{speaker_id}` | Đổi nhãn hoặc gán preset giọng Việt. Gán người vào câu qua API sửa segment |
| `GET /jobs/{id}/outputs` | Liệt kê file đã xác minh, thông tin độ hiện hành và trạng thái sẵn có |
| `GET /assets/{id}/download` | Đọc file quản lý theo ID. Dùng `404` khi ID không tồn tại và `410` khi file đã mất hoặc bị xóa |
| `GET /system/resources` | Trả mẫu tài nguyên mới nhất của máy chạy backend, thời điểm đo và job hiện tại nếu có. Chi tiết ở mục 6.1 |
| `GET /settings` | Trả thư mục input, thư mục output, profile phần cứng mặc định và trạng thái khả dụng của CUDA |
| `PATCH /settings` | Kiểm tra và lưu các trường cài đặt đã thay đổi. Trả lỗi theo trường nếu cấu hình không hợp lệ |
| `GET /settings/input/videos` | Liệt kê video ở thư mục input đã cấu hình để người dùng nhập vào project |

Lỗi trả một mã ổn định, thông báo dễ đọc và chi tiết an toàn theo từng trường hoặc đoạn. API mặc định phục vụ localhost. Tiến độ ban đầu dùng polling. Mỗi request có ID truy vết trong log.

Ví dụ tạo job cho một media. Profile xử lý số 7 thuộc cùng project và đã cấu hình mode `both`. Trường `profile` trong payload là chế độ phần cứng.

```json
{
  "processing_profile_id": 7,
  "profile": "cpu",
  "options": {
    "transcript_source": "srt",
    "source_sub_asset_id": 12,
    "replace_transcript": false,
    "default_voice_id": "<preset_voice_id>",
    "mix_mode": "provided_background",
    "background_asset_id": 13,
    "keep_original_audio": true
  }
}
```

Với `transcript_source=asr`, client có thể chỉ định `source_audio_stream_index`. Nếu media đã có timeline và fingerprint nguồn mới khác fingerprint đang dùng, API trả `409 TRANSCRIPT_REPLACEMENT_REQUIRED`. Client gửi lại job mới với `replace_transcript=true` sau khi người dùng xác nhận thay timeline. Tùy chọn đầu vào được xác thực theo mode trước khi đưa vào hàng đợi.

## 5. Thiết kế database

PostgreSQL 15+ lưu metadata, lịch sử và liên kết file trong schema `dubbing`. Video và WAV nằm trên đĩa. Backend dùng SQLAlchemy 2.x async với asyncpg và Alembic. `DATABASE_URL` dùng dạng `postgresql+asyncpg://…` và trỏ tới database đã được tạo. Ở Phase 1, tạo migration Alembic cho schema này. Sau khi có migration, chạy `uv run alembic upgrade head` từ thư mục `backend`.

Schema cho pipeline dự kiến có 13 bảng nghiệp vụ trong `dubbing`. Alembic theo dõi phiên bản trong `public.alembic_version` trên cấu hình mặc định. Tài khoản chạy migration cần quyền tạo schema trong database đích. CPU và CUDA dùng chung cơ chế migration.

| Bảng | Vai trò |
| --- | --- |
| `projects` | Tên, mô tả và trạng thái lưu trữ của project |
| `media_items` | Video thuộc project, metadata, phiên bản timeline và fingerprint nguồn transcript đang dùng |
| `processing_profiles` | Bộ cấu hình xử lý của project, gồm tên, mode, thiết lập mặc định, cờ mặc định và trạng thái lưu trữ |
| `jobs` | Media, profile xử lý, mode và profile phần cứng đã chốt, trạng thái, khóa idempotency, lease và lỗi |
| `stage_runs` | Một lần chạy bước, fingerprint, cấu hình thực tế, metrics và lỗi |
| `assets` | File đầu vào, WAV, track mix, file đầu ra và manifest, kèm checksum, đường dẫn tương đối và trạng thái |
| `job_assets` | Gắn file theo vai trò. Job mới có thể tham chiếu đầu ra hợp lệ của job cũ trên cùng media |
| `segments` | ID ổn định, thứ tự timeline của media và revision hiện tại. Retire khi thay transcript |
| `media_speakers` | Nhãn người nói theo từng media, tên hiển thị và preset giọng Việt |
| `segment_revisions` | Lịch sử timestamp, text Trung, phụ đề Việt, lời dub, người đã gán và giọng ghi đè |
| `tts_clips` | WAV của câu, revision đã dùng khi tạo, thời lượng và fingerprint cache |
| `alignments` | Mốc đặt audio, khung được phép, tempo và kết quả căn theo lần chạy |
| `job_issues` | Cảnh báo hoặc lỗi cần người dùng xử lý, có thể gắn với từng câu |

### ERD PostgreSQL dự kiến

Sơ đồ hiển thị 13 bảng nghiệp vụ và quan hệ khi chạy pipeline. Job tham chiếu media và profile xử lý qua khóa ghép có `project_id`. Các bảng xử lý timeline, người nói và file dùng `media_id` để giữ đúng ngữ cảnh video.

```mermaid
erDiagram
    PROJECTS {
        bigint id PK
        text name
        text description
        timestamptz archived_at
    }
    MEDIA_ITEMS {
        bigint id PK
        bigint project_id FK
        text name
        bigint duration_ms
        bigint timeline_version
        text transcript_fingerprint
    }
    PROCESSING_PROFILES {
        bigint id PK
        bigint project_id FK
        text name
        text mode
        jsonb options_json
        boolean is_default
        timestamptz archived_at
    }
    JOBS {
        bigint id PK
        bigint project_id FK
        bigint media_id FK
        bigint processing_profile_id FK
        text mode
        text status
        text profile
        jsonb options_json
        bigint lease_version
        timestamptz lease_expires_at
    }
    STAGE_RUNS {
        bigint id PK
        bigint media_id FK
        bigint job_id FK
        text stage
        int attempt
        text status
        jsonb metrics_json
    }
    ASSETS {
        bigint id PK
        bigint media_id FK
        bigint job_id FK
        bigint stage_run_id FK
        text kind
        text relative_path
        text sha256
        bigint byte_size
    }
    JOB_ASSETS {
        bigint job_id PK, FK
        text role PK, FK
        bigint media_id FK
        bigint asset_id FK
        text input_fingerprint
    }
    SEGMENTS {
        bigint id PK, FK
        bigint media_id FK
        int position
        int current_revision FK
        timestamptz retired_at
    }
    MEDIA_SPEAKERS {
        bigint id PK
        bigint media_id FK
        text label
        text voice_id
    }
    SEGMENT_REVISIONS {
        bigint media_id PK, FK
        bigint segment_id PK, FK
        int revision PK
        bigint stage_run_id FK
        bigint start_ms
        bigint end_ms
        text text_zh
        text text_vi_sub
        text text_vi_dub
        bigint speaker_id FK
        text voice_id
    }
    TTS_CLIPS {
        bigint id PK
        bigint media_id FK
        bigint segment_id FK
        int segment_revision FK
        bigint asset_id FK
        text input_fingerprint
        bigint duration_ms
    }
    ALIGNMENTS {
        bigint stage_run_id PK, FK
        bigint segment_id PK, FK
        bigint media_id FK
        int segment_revision FK
        bigint tts_clip_id FK
        bigint start_ms
        bigint allowed_end_ms
        numeric tempo
        text status
    }
    JOB_ISSUES {
        bigint id PK
        bigint media_id FK
        bigint job_id FK
        bigint stage_run_id FK
        bigint segment_id FK
        text severity
        text code
    }
    PROJECTS ||--o{ JOBS : "có job"
    PROJECTS ||--o{ MEDIA_ITEMS : "có video"
    PROJECTS ||--o{ PROCESSING_PROFILES : "lưu cấu hình"
    MEDIA_ITEMS ||--o{ JOBS : "được xử lý"
    PROCESSING_PROFILES ||--o{ JOBS : "cấu hình job"
    MEDIA_ITEMS ||--o{ ASSETS : "lưu file"
    MEDIA_ITEMS ||--o{ SEGMENTS : "có timeline"
    MEDIA_ITEMS ||--o{ MEDIA_SPEAKERS : "có người nói"
    MEDIA_SPEAKERS |o--o{ SEGMENT_REVISIONS : "được gán câu"
    JOBS ||--o{ STAGE_RUNS : "có lần chạy"
    JOBS ||--o{ JOB_ASSETS : "gắn file"
    JOBS |o--o{ ASSETS : "sinh file"
    JOBS ||--o{ JOB_ISSUES : "ghi lỗi"
    ASSETS ||--o{ JOB_ASSETS : "được tham chiếu"
    ASSETS ||--o| TTS_CLIPS : "chứa WAV"
    STAGE_RUNS |o--o{ ASSETS : "tạo file"
    STAGE_RUNS |o--o{ SEGMENT_REVISIONS : "ghi bản sửa"
    STAGE_RUNS ||--o{ ALIGNMENTS : "căn lời"
    STAGE_RUNS |o--o{ JOB_ISSUES : "ghi nhận"
    SEGMENTS ||--|{ SEGMENT_REVISIONS : "có lịch sử"
    SEGMENT_REVISIONS ||..o| SEGMENTS : "bản đang dùng"
    SEGMENT_REVISIONS ||--o{ TTS_CLIPS : "tạo lời đọc"
    SEGMENT_REVISIONS ||--o{ ALIGNMENTS : "cung cấp mốc"
    TTS_CLIPS ||--o{ ALIGNMENTS : "được đặt vào timeline"
    SEGMENTS |o--o{ JOB_ISSUES : "có cảnh báo"
```

### Ràng buộc và quy tắc ghi

- Dùng khóa ngoại ghép để job chỉ tham chiếu media và profile xử lý thuộc cùng project. Tương tự, asset, step run, issue và timeline của job dùng khóa ngoại ghép chứa `media_id` để ngăn gắn nhầm dữ liệu của video khác. Mỗi asset chỉ gắn vào vai trò phù hợp với loại file.
- `segment_revisions.speaker_id` cho phép để trống. Khóa ngoại ghép `(media_id, speaker_id)` bảo đảm người được gán thuộc đúng video. Nhãn người nói là duy nhất trong mỗi media. Lưu trường hợp người dùng chọn giọng mặc định riêng với trạng thái chưa gán.
- Partial unique index giới hạn mỗi media một video nguồn và một job đang hoạt động, mỗi job một bước đang chạy và mỗi vị trí timeline một segment đang dùng. Mỗi project có tối đa một profile mặc định chưa lưu trữ. Đặt mặc định mới cùng transaction với việc bỏ cờ mặc định cũ. [PostgreSQL Partial Indexes](https://www.postgresql.org/docs/15/indexes-partial.html)
- Các bảng có khóa chính `id` dùng `BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`. Khóa ngoại trỏ tới các ID này dùng `BIGINT` và nhận ID từ bản ghi được tham chiếu. Các bảng có khóa chính ghép như `job_assets`, `segment_revisions` và `alignments` dùng các cột hiện có. [PostgreSQL CREATE TABLE](https://www.postgresql.org/docs/15/sql-createtable.html)
- `jobs.lease_version` là bộ đếm `BIGINT NOT NULL DEFAULT 0` của từng job. Worker chỉ tăng giá trị này khi nhận job.
- Dùng `TIMESTAMPTZ` cho thời điểm, `BIGINT` cho mili giây và byte, `JSONB` cho cấu hình và metrics. Khóa ngoại tới revision hiện tại được hoãn đến lúc commit, cho phép thêm segment và revision đầu trong cùng transaction. [PostgreSQL Constraints](https://www.postgresql.org/docs/15/ddl-constraints.html)
- Dùng `segment_revisions` theo kiểu thêm bản ghi mới. Khi chỉnh tay, cập nhật revision hiện tại có điều kiện theo revision người dùng gửi. Khi cập nhật nhiều câu trong một bước dịch, chỉ tăng `timeline_version` một lần cho transaction có thay đổi.
- Khi thay nguồn transcript, cập nhật `transcript_fingerprint` cùng lúc với các đoạn mới. Lưu `translation_fingerprint` cho bản dịch tự động để dùng lại hoặc xác định nhóm cần dịch lại. Bản dịch phụ đề được sửa tay để fingerprint rỗng và được giữ khi chạy lại. Nếu câu Trung thay đổi, áp dụng quy tắc FR-08. Sửa lời đọc hoặc timestamp vẫn giữ fingerprint bản dịch phụ đề nếu nội dung phụ đề giữ nguyên.
- Database kiểm tra kiểu dữ liệu, khóa ngoại, JSON object, trạng thái và giới hạn thời lượng cơ bản. Worker và service kiểm tra chuyển trạng thái, giới hạn video, độ đầy đủ đầu ra, khớp cache và quyền ghi theo lease.
- Fingerprint tính bằng SHA-256 của JSON chuẩn hóa và có phiên bản công thức. ASR gồm checksum audio nguồn, stream index, model và VAD. Dịch gồm câu, ngữ cảnh, thuật ngữ và cấu hình model. TTS dùng đầu vào như FR-05. SRT dùng thứ tự, timestamp, phụ đề và tùy chọn định dạng. MP4 dùng checksum nguồn, các clip và offset sau căn, nền và tùy chọn ghép. Lưu fingerprint cho file đầu ra trong `job_assets`.
- Xác định độ hiện hành từng đầu ra bằng fingerprint. `output_timeline_version` ghi revision toàn timeline tại thời điểm kết thúc job để truy vết. Ví dụ chỉnh mỗi phụ đề trong khi đã có lời dub ghi riêng có thể làm SRT cũ, còn MP4 vẫn hiện hành.

## 6. Yêu cầu vận hành local

| Hạng mục | Cấu hình khởi điểm |
| --- | --- |
| CPU 285H | Faster-Whisper `small` INT8, model dịch 4B bản 4-bit chạy local, VieNeu-TTS ONNX FP32 |
| RTX 8 GB | Faster-Whisper `large-v2` CUDA INT8 batch 4, model dịch 4B bản 4-bit, VieNeu-TTS CUDA batch khởi điểm 8 |
| Bộ nhớ GPU | Chạy model GPU tuần tự. Giải phóng model của bước trước khi VRAM không đủ cho bước sau |
| So sánh hiệu năng | Đo từng bước, thời gian nạp model, thời gian toàn job, peak RAM/VRAM và tỷ lệ câu tràn timeline |
| Chất lượng | Kiểm tra clip thoại nhanh, nhiều nhạc nền, tên riêng, số tiền, khoảng nghỉ dài và track có offset |
| Phục hồi | Thử dừng worker giữa ASR, TTS và lúc xuất, rồi khởi động lại và kiểm tra cache cùng trạng thái |

Batch, model, giới hạn upload và ngưỡng căn timeline trong FSR là giá trị khởi điểm để đo trên máy thật. Metrics của bước lưu thời lượng, số đoạn xử lý, cache hits, số câu tràn và cấu hình CPU/GPU thực tế. Mục tiêu nghiệm thu hiệu năng chốt sau khi có baseline trên clip đại diện.

### 6.1. Resource Monitoring trên frontend

**FR-09.** Hiển thị một mục **Resource Monitoring** trên màn hình theo dõi job. Người dùng xem máy backend đang dùng bao nhiêu tài nguyên và job đang ở bước nào. Mục này vẫn hiện khi máy rảnh, với trạng thái **Không có job đang chạy**.

| Chỉ số | Cách hiển thị |
| --- | --- |
| CPU | Phần trăm sử dụng trên toàn máy backend |
| RAM | Đã dùng và tổng dung lượng theo GiB, kèm phần trăm |
| Ổ đĩa | Dung lượng còn trống và tổng dung lượng của ổ chứa thư mục dữ liệu media. Hiển thị thêm ổ output nếu job xuất sang ổ khác |
| GPU và VRAM | Tên GPU NVIDIA đang dùng cho pipeline, phần trăm tải GPU, VRAM đã dùng và tổng theo GiB. Trên profile CPU, ghi **Đang chạy bằng CPU** |
| Job hiện tại | ID job, bước hiện tại, thời gian đã chạy, profile đã chọn và thiết bị thực tế nếu worker có báo |

- Frontend đọc `GET /system/resources` mỗi **2 giây** khi mục đang hiển thị và tab đang hoạt động. Tạm dừng khi chuyển tab, gọi ngay khi quay lại. Dùng một request tại một thời điểm. Nếu API lỗi liên tiếp, đánh dấu mẫu cuối là **Dữ liệu cũ** sau **10 giây** và tăng khoảng thử lại, tối đa **10 giây**.
- Backend lấy mẫu độc lập với vòng xử lý job. API trả mẫu gần nhất, gồm `sampled_at` theo UTC, `cpu_usage_percent`, `memory`, `media_disk`, `output_disk` nếu khác ổ media, `gpu` và `active_job`. Dung lượng truyền theo byte để frontend quy đổi sang GiB. `active_job` là `null` khi máy rảnh. Ưu tiên ổ output đã chốt của job đang chạy. Khi máy rảnh, dùng ổ output trong Cài đặt.
- Chỉ số chưa đo được trả `null` và frontend hiển thị **Không có dữ liệu**. Nếu job chạy CUDA mà thiếu phép đo GPU, vẫn hiển thị thiết bị nếu biết và đánh dấu riêng các số đo bị thiếu. Dữ liệu đo lỗi chỉ ảnh hưởng mục theo dõi, job vẫn tiếp tục chạy.
- Số hiển thị là tải toàn máy hoặc toàn GPU. Dữ liệu peak theo từng bước dùng `stage_runs.metrics_json` để so sánh sau khi job kết thúc. Các mẫu tức thời phục vụ giao diện, lưu trong bộ nhớ backend.

### 6.2. Cài đặt thư mục và chế độ xử lý trên frontend

**FR-10.** Màn hình **Cài đặt** cho phép lưu thư mục nguồn, thư mục xuất và chế độ xử lý mặc định. Đường dẫn là thư mục trên máy chạy backend.

| Cài đặt | Hành vi |
| --- | --- |
| **Thư mục input** | Nhập đường dẫn tuyệt đối tới thư mục chứa video. Trong tab Media của project, người dùng chọn video trong thư mục này hoặc tải lên. Để trống nếu chỉ dùng upload. Mỗi video được nhập khi người dùng chọn |
| **Thư mục output** | Nhập đường dẫn tuyệt đối tới thư mục nhận SRT và MP4 sau khi xác minh. Mặc định là `data/exports` bên dưới thư mục ứng dụng. Mỗi lần xuất dùng thư mục con theo project và job để tránh trùng tên |
| **CPU only** | Ánh xạ sang profile `cpu`. Đây là mặc định ban đầu trên 285H. Job dùng CPU cho nhận dạng, dịch, tạo giọng và chuyển mã nếu cần |
| **Dùng GPU NVIDIA** | Ánh xạ sang profile `cuda_8gb`. Các bước có hỗ trợ CUDA dùng GPU theo cấu hình, các bước I/O và điều phối dùng CPU. Hiển thị thiết bị phát hiện được hoặc lý do tùy chọn chưa khả dụng |

- Lưu mặc định trong file cấu hình local `data/settings.json` bằng ghi thay thế nguyên tử. Backend kiểm tra thư mục input tồn tại và đọc được, thư mục output tồn tại và ghi được. Khi nhập video theo thư mục, resolve đường dẫn thực và chỉ nhận file nằm bên trong thư mục input đã cấu hình. Bản nguồn dùng cho project được sao chép vào vùng media quản lý theo FR-01.
- Form tạo job lấy profile mặc định từ Cài đặt và có thể chọn profile khác cho riêng job đó. Backend kiểm tra CUDA khi lưu chế độ GPU và khi tạo job GPU. Nếu runtime hoặc thiết bị mất khả dụng sau khi job đã xếp hàng, báo `GPU_UNAVAILABLE` và cho người dùng tạo job mới với **CPU only**.
- Job đã tạo giữ profile và thư mục output đã chốt, kể cả khi còn trong hàng đợi. Thay đổi Cài đặt áp dụng cho job mới. Cập nhật thư mục output không di chuyển các bản đã xuất.
- Đưa bản SRT hoặc MP4 đã xác minh vào thư mục output theo mode. Với mode `both`, SRT có thể xuất trước khi bước dub hoàn tất. Backend giữ bản quản lý để tải qua API và dùng lại cho job sau. Khi output nằm ở ổ khác, sao chép qua file tạm trên ổ đích rồi đổi tên trong cùng ổ. Nếu hết dung lượng hoặc mất quyền ghi, báo `OUTPUT_WRITE_FAILED`, giữ artifact đã tạo và cho phép chạy job mới để xuất lại từ artifact hợp lệ.

## 7. Lưu trữ và vòng đời file

- Thư mục dữ liệu quản lý tách theo project, media, job và attempt. Lưu đường dẫn tương đối trong PostgreSQL. Backend resolve đường dẫn bên dưới thư mục dữ liệu và chỉ cho tải theo asset ID.
- Worker ghi file tạm cùng volume, xác minh rồi đổi tên nguyên tử trước khi ghi metadata và công bố file trong transaction. Tên đầu ra theo attempt, tránh ghi đè kết quả cũ. Nếu rớt giữa đổi tên và commit, reconciler phát hiện file mồ côi để dọn theo thời gian lưu cấu hình.
- Nếu file metadata đã có mà file vật lý biến mất, đánh dấu `missing`, cập nhật trạng thái sẵn có của đầu ra và chạy lại bước phát sinh file khi có yêu cầu. Giữ các file gốc và đầu ra đã công bố theo lịch sử project. Dọn file tạm của attempt kết thúc hoặc lease hết hạn qua một lượt đối soát.
- Sao lưu gồm PostgreSQL, cây thư mục tài nguyên quản lý và `data/settings.json`. Tạm dừng ghi job và đối soát file, dùng `pg_dump` và sao chép các file trong cùng đợt. Kiểm tra đường dẫn input/output khi phục hồi trên máy mới. [PostgreSQL pg_dump](https://www.postgresql.org/docs/15/app-pgdump.html)

## 8. Tiêu chí nghiệm thu

| ID | Tình huống | Kết quả cần kiểm tra |
| --- | --- | --- |
| AC-01 | Video Phổ thông, mode `sub` | SRT Việt hợp lệ, timeline bám video, không nạp TTS |
| AC-02 | SRT Trung hợp lệ đi kèm video | Dùng timestamp từ SRT, ghi ASR `skipped` |
| AC-03 | Mode `dub` hoặc `both` trên clip thoại nhanh | WAV đặt theo mốc tuyệt đối, MP4 có track Việt mặc định |
| AC-04 | Câu dài hơn giới hạn sau khi đã chỉnh tempo | Issue gắn đúng câu. Job `needs_review`. Mode `both` vẫn tải được SRT đã xác minh |
| AC-05 | Sửa riêng một câu dub | Một revision mới, tạo lại WAV câu sửa, tái sử dụng các WAV còn hợp lệ |
| AC-06 | Sửa riêng text phụ đề đã có lời đọc độc lập | Xuất SRT mới. MP4 cũ vẫn hợp lệ với fingerprint hiện tại |
| AC-07 | Hai request song song cho cùng media hoặc gửi lại cùng idempotency key | Mỗi media chỉ có một job hoạt động. Request trùng nhận lại đúng job hoặc lỗi xung đột tương ứng. Video khác trong project vẫn xếp hàng được |
| AC-08 | Worker dừng giữa chừng rồi chạy lại | Thu hồi lease, giữ kết quả hợp lệ, chặn worker cũ công bố file |
| AC-09 | File mất hoặc hash sai | Trả lỗi tải rõ ràng, bỏ cache hỏng, sinh lại trong lần chạy kế tiếp |
| AC-10 | Cùng video trên CPU và CUDA | Cùng quy trình, định dạng đầu ra và quy tắc timeline. Lưu metrics riêng từng profile |
| AC-11 | Tệp có track audio lệch mốc hoặc không có track audio | Giữ offset khi nhận dạng. Video không tiếng vẫn chạy khi có SRT hợp lệ |
| AC-12 | Database mới và chạy lại `alembic upgrade head` | Revision ở head, giữ dữ liệu đã có, không tạo thêm bảng trùng |
| AC-13 | Mở Resource Monitoring khi rảnh, đang chạy job và khi mất kết nối | Thấy CPU, RAM, ổ đĩa và bước đang chạy. Profile CPU hiển thị đúng trạng thái. Dữ liệu cũ được đánh dấu và tự cập nhật khi kết nối lại |
| AC-14 | Chạy job trên laptop CUDA và thử tình huống thiếu dữ liệu GPU | Hiển thị tên GPU, tải và VRAM khi có dữ liệu. Chỉ số thiếu hiển thị rõ. Hiệu năng và kết quả job được kiểm tra cùng baseline |
| AC-15 | Lưu thư mục input/output, tạo job CPU rồi đổi Cài đặt khi job đang chờ | Chọn được đúng video nguồn. Đầu ra của job cũ vào thư mục đã chốt và job mới dùng thư mục mới. Đường dẫn sai quyền báo lỗi theo trường |
| AC-16 | Chọn chế độ GPU trên máy có và không có CUDA | Profile GPU khả dụng khi runtime và thiết bị sẵn sàng. Khi CUDA không khả dụng, giao diện báo lý do và người dùng vẫn tạo được job CPU |
| AC-17 | Tạo hai project và nhập nhiều video vào một project | Dashboard hiển thị đúng số lượng, mở lại đúng media và lịch sử theo link. Media, tài nguyên và profile của project khác bị từ chối |
| AC-18 | Tạo profile `sub`, `dub` và `both`, rồi sửa profile sau khi xếp hàng | Job cũ chạy đúng cấu hình đã chốt. Job mới dùng cấu hình mới và chỉ tạo đầu ra theo mode tương ứng |
| AC-19 | Video hội thoại hai người, đổi giữa một giọng và gán nhiều người | Chế độ một giọng dùng preset chung. Khi gán A/B thì mỗi người giữ cùng giọng qua các câu. Đổi giọng B giữ WAV của A |
| AC-20 | Gợi ý người nói trên clip có nhạc nền và thoại chồng | Flag có nguồn và lý do, sửa tay không bị ghi đè, đề xuất cũ được đánh dấu khi revision đổi. So kết quả với timeline đã gán tay |

## 9. Giai đoạn triển khai

Mỗi phase kết thúc bằng một kết quả có thể chạy và nghiệm thu. Phase 1–5 có thể làm trên Core Ultra 9 285H. Phase 6 cần laptop NVIDIA CUDA 8 GB để đo thực tế. Các mã AC tham chiếu đến tiêu chí nghiệm thu ở mục 8.

| Phase | Đầu ra sử dụng được | Điều kiện bắt đầu |
| --- | --- | --- |
| 1. Dashboard và nền tảng PostgreSQL | Tạo nhiều project, quản lý media và profile theo project, xếp hàng job | Có database dev và FFmpeg |
| 2. Phụ đề Trung → Việt | Video hoặc SRT Trung thành `vi.srt` | Phase 1 |
| 3. Lồng tiếng Việt | Video thành MP4 có track Việt | Phase 2 |
| 4. Chỉnh sửa và xuất lại | Sửa từng câu, rerun theo dữ liệu thay đổi | Phase 3 |
| 5. Phục hồi và vận hành local | Job tiếp tục sau crash, có backup, baseline CPU và Resource Monitoring | Phase 4 |
| 6. Tăng tốc trên laptop RTX | Cấu hình `cuda_8gb` được đo, frontend hiển thị GPU và VRAM | Phase 5 và máy có GPU |
| 7. Kết nối social và đăng bài | Tạo kênh đăng theo project và đăng tự động theo cấu hình đã bật | Pipeline xuất MP4 ổn định và có nền tảng social đã chọn |

### Phase 1 · Dashboard, project, media và job trên PostgreSQL

**Mục tiêu.** Người dùng mở Dashboard, tạo project, thêm nhiều video, chọn bộ cấu hình xử lý và đưa video vào hàng đợi.

- Tạo và áp dụng migration Alembic đầu tiên vào PostgreSQL 15+. Dùng ERD và các ràng buộc ở mục 5 để đối chiếu. Từ `backend`, chạy `uv run alembic upgrade head` rồi `uv run alembic current`.
- Thêm SQLAlchemy models và repositories cho `projects`, `media_items`, `processing_profiles`, `assets`, `jobs`, `job_assets` và `stage_runs`. Ánh xạ vào schema `dubbing`. Đồng bộ metadata và cấu hình Alembic trước khi dùng autogenerate.
- Tạo Dashboard và các tab Media, Profiles và Jobs trong project. Tạo, đổi tên, lưu trữ project và profile. Đặt profile mặc định theo project.
- Thêm nhập video/SRT/track nền và kiểm tra `ffprobe`. Ghi checksum, file và metadata dùng được qua API.
- Thêm màn hình Cài đặt và API để lưu thư mục input, thư mục output và profile phần cứng mặc định. Cho phép chọn video từ thư mục input. Chốt cấu hình trong từng job và chạy trước với CPU only.
- Thêm API tạo job, xem trạng thái và worker nội bộ. Transaction tạo job khóa dữ liệu theo quy tắc mục 3, transaction nhận job dùng `FOR UPDATE SKIP LOCKED`. Người dùng nhìn thấy trạng thái và lỗi chuẩn hóa media.
- Dùng database test riêng. Kiểm tra hai lần upgrade, sai loại asset, tham chiếu chéo project hoặc media, hai request tạo job cho cùng video và hai worker cùng claim một job.

**Nghiệm thu.** Database lên đúng revision. Dashboard mở được nhiều project. Có thể nhập hai clip vào một project, dùng lại profile và xếp hàng theo từng media. Kiểm tra AC-07, AC-12 và AC-17.

### Phase 2 · Transcript, dịch và phụ đề Việt

**Mục tiêu.** Có đầu ra đầu tiên để đối chiếu ngôn ngữ và timestamp trên 285H.

- Thêm import SRT UTF-8 và Faster-Whisper `small` INT8 CPU. Chuẩn hóa timestamp theo video gốc, xử lý track audio có offset, lưu segment và revision.
- Gắn model dịch local 4B bản 4-bit sau interface của bước dịch. Dịch theo nhóm câu, kiểm tra JSON và ID. Lưu kết quả theo nhóm để tái sử dụng sau lỗi.
- Xuất `vi.srt`, kiểm tra cue và tình trạng file trước khi cấp link. Ghi thời lượng từng bước và số câu.
- Dùng ít nhất một clip phải ASR và một clip có SRT Trung. Có ca audio lệch mốc và video thiếu track audio với SRT hợp lệ.

**Nghiệm thu.** Cả hai luồng xuất SRT Việt hợp lệ. Người dùng xem được câu Trung, Việt và timestamp. Kiểm tra AC-01, AC-02 và AC-11.

### Phase 3 · VieNeu-TTS, căn thoại và MP4

**Mục tiêu.** Hoàn thành phiên bản sub/dub chạy trên máy hiện tại.

- Thêm VieNeu-TTS ONNX FP32 với giọng preset, WAV theo segment và cache theo fingerprint.
- Thêm chế độ một giọng và gán nhiều người theo FR-13. Kiểm tra cache khi đổi giọng của một người. Hoàn tất AC-19.
- Căn từng WAV theo mốc tuyệt đối. Thử rút gọn một lần, áp giới hạn tempo và ghi issue theo đoạn. Kiểm tra clip thoại dày để thấy rõ sai lệch và đoạn tràn.
- Ghép audio Việt, hỗ trợ track nền rời, giữ audio Trung dưới dạng track riêng khi được chọn. Dùng streamcopy hình khi phù hợp, xác minh MP4 và kiểm tra lựa chọn audio mặc định.
- Kiểm tra SRT và MP4 được ghi vào thư mục output đã chốt. Thử đổi thư mục khi job đang chờ, hết dung lượng và mất quyền ghi. Hoàn tất AC-15.
- Chạy đủ `dub` và `both`. Kiểm tra khi dub cần chỉnh thì SRT đã xác minh vẫn tải được.

**Nghiệm thu.** Xuất được MP4 có track Việt mặc định, SRT ở mode `both`, manifest và issue theo câu. Kiểm tra AC-03, AC-04 và AC-18.

### Phase 4 · Sửa câu, cache và xuất lại

**Mục tiêu.** Sửa nội dung trong ngày mà không phải chạy lại toàn bộ video.

- Thêm API đọc và sửa timeline theo revision. Mỗi lần sửa ghi bản mới, cập nhật phiên bản timeline của media và kiểm tra job đang hoạt động trong transaction khóa media.
- Tính fingerprint độc lập cho SRT, từng WAV, alignment và MP4. Dùng lại file phù hợp khi tạo job mới. Giữ đầu ra cũ trong lịch sử.
- Kiểm tra sửa lời đọc chỉ tạo lại WAV bị thay đổi. Chỉnh phụ đề có lời đọc độc lập chỉ cần xuất lại SRT. Đổi track nền chỉ cần mix và mux.
- Xử lý mất file hoặc checksum sai, báo rõ tình trạng tải và làm mới đầu ra tại lần chạy kế tiếp.

**Nghiệm thu.** Có thể sửa một câu và đối chiếu số clip được tạo lại với số clip dùng cache. Kiểm tra AC-05, AC-06 và AC-09.

### Phase 5 · Vận hành local ổn định trên CPU

**Mục tiêu.** Giữ nhất quán giữa PostgreSQL và media khi hủy, lỗi hoặc khởi động lại.

- Thêm heartbeat, thu hồi lease, retry có giới hạn, hủy và chống worker cũ công bố kết quả. Kiểm tra chết giữa ASR, TTS và lúc xuất.
- Thêm đối soát file tạm và file mồ côi. Sao lưu PostgreSQL bằng `pg_dump` cùng cây media rồi thử phục hồi với một database khác.
- Đo trên clip 5–10 phút. Ghi model, cấu hình, RAM đỉnh, thời gian nạp model, thời gian từng bước và số câu bị tràn. So sánh lần chạy nguội với lần tái sử dụng cache.
- Thêm API lấy mẫu CPU, RAM, ổ đĩa và mục Resource Monitoring trên frontend. Kiểm tra lúc máy rảnh, lúc chạy job và khi kết nối bị gián đoạn.

**Nghiệm thu.** Worker phục hồi được từ job bị gián đoạn và kết quả đã xác minh vẫn nhất quán. Có baseline trên 285H, hiển thị tài nguyên trên frontend và đã thử khôi phục một project. Kiểm tra AC-08, AC-13 và phần CPU của AC-10.

### Phase 6 · CUDA 8 GB và chốt cấu hình

**Mục tiêu.** Rút thời gian xử lý trên máy đích bằng cách đổi profile.

- Chuyển ASR sang CUDA INT8. Thử batch 4 rồi 8. Chạy dịch và TTS theo từng bước để kiểm soát VRAM. Đo VieNeu-TTS CUDA ở batch 4, 8 và 16 nếu còn bộ nhớ.
- Lặp benchmark Phase 5 trên cùng clip, so ASR, dịch, TTS, mux, RAM/VRAM và tỷ lệ câu tràn. Kiểm tra giảm batch khi thiếu VRAM và chạy lại bằng CPU khi cần.
- Chốt cấu hình mặc định theo số liệu và kiểm tra độ tự nhiên của lời Việt sau khi đổi model ASR hoặc backend TTS.
- Bổ sung và đối chiếu tải GPU, VRAM và thiết bị chạy thực tế trong Resource Monitoring. Thử trạng thái thiếu dữ liệu GPU và tạo job CPU khi job GPU thất bại.
- Kiểm tra lựa chọn GPU trong Cài đặt và lỗi `GPU_UNAVAILABLE`. Đối chiếu profile đã chốt và thiết bị thật ở các bước model. Hoàn tất AC-16.

**Nghiệm thu.** Cùng video chạy được theo cả hai profile, giữ hợp đồng API, định dạng và timeline. Ghi batch mặc định cùng thời gian toàn job và peak VRAM trên laptop đích. Hoàn tất AC-10 và AC-14.

### Phase 7 · Kết nối social và tự động đăng bài

**Mục tiêu.** Từ một bản xuất cụ thể, mỗi project có thể đăng lên kênh của mình khi tính năng đăng tự động đã được bật.

- Thêm tab **Kênh đăng** theo project. Người dùng liên kết và ngắt liên kết tài khoản, xem tài khoản nào được dùng và tình trạng quyền đăng. Bắt đầu với một nền tảng khi đã chọn đích tích hợp.
- Tạo bản nháp từ MP4 đã xác minh. Người dùng chọn kênh, tiêu đề, mô tả, thời gian đăng và SRT kèm theo nếu nền tảng hỗ trợ. Với profile chỉ xuất SRT, yêu cầu chọn video đính kèm nếu kênh cần video.
- Cho chọn đăng thủ công, lên lịch hoặc tự động đăng khi media sẵn sàng. Người dùng bật chế độ tự động và chọn đích trong từng project. Một yêu cầu đăng giữ ID bản xuất và cấu hình kênh tại thời điểm lên lịch.
- Hàng đợi đăng có trạng thái riêng với job xử lý video. Ghi trạng thái, lần thử, mã bài đăng và link khi nhận được. Khi kết quả đăng chưa rõ do mất kết nối, đối soát hoặc yêu cầu kiểm tra trước khi thử lại để tránh tạo bài trùng.

**Nghiệm thu.** Dùng hai project với đích đăng khác nhau để kiểm tra đúng tài khoản, đúng bản xuất, đúng lịch. Việc xử lý lại video hoặc thử lại một yêu cầu không tạo thêm bài ngoài cấu hình đã chọn.

### Mở rộng · Gợi ý người nói tự động

- Thêm bước tùy chọn giữa nhận dạng và dịch. Ghép nhãn người nói từ audio vào đoạn thoại để hỗ trợ dịch xưng hô và tạo giọng. Lưu flag trong `job_issues` kèm ID người được gợi ý, revision, nguồn và lý do. Cho lọc các câu cần xem lại trong studio.
- So sánh **chỉ diarization** với **diarization + LLM flag** trên cùng tập clip tiếng Trung có nhãn tay. Chỉ dùng LLM nếu nó giúp giảm lỗi hoặc thời gian duyệt mà vẫn giữ đủ các flag quan trọng. Phiên bản đầu của chế độ này dùng xác nhận thủ công. Hoàn tất AC-20.
