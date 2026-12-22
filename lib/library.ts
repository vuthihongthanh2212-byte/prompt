export type Template = { title: string; content: string; category: string; tags: string[] };

const t = (category: string, title: string, tags: string, content: string): Template => ({ category, title, tags: tags.split(", "), content });

/** Prompt mẫu có sẵn để gợi ý; người dùng lưu mẫu nào thì mẫu đó mới vào kho. */
export const LIBRARY: Template[] = [
  t("Viết lách", "Biên tập đoạn văn, giữ giọng tác giả", "biên tập, chính tả", `Bạn là biên tập viên. Hãy sửa đoạn văn dưới đây cho mạch lạc và đúng chính tả, giữ nguyên giọng của tác giả và không thêm ý mới.

Người đọc: {{người đọc}}

Trả về hai phần:
1. Bản đã sửa.
2. Danh sách các thay đổi đáng chú ý, mỗi thay đổi kèm một câu lý do.

Đoạn văn:
{{đoạn văn}}`),
  t("Viết lách", "Lập dàn ý bài viết", "dàn ý, blog", `Lập dàn ý cho bài viết về {{chủ đề}}, dành cho {{người đọc}}, dài khoảng {{số từ}} từ.

Mỗi mục gồm: tiêu đề, luận điểm chính trong một câu, và dẫn chứng cần tìm. Mở đầu phải nêu ngay điều người đọc nhận được. Cuối dàn ý, liệt kê những điểm bạn chưa chắc để tôi kiểm tra.`),
  t("Viết lách", "Viết lại theo giọng khác", "viết lại, giọng văn", `Viết lại văn bản sau bằng giọng {{giọng văn mong muốn}}, dài không quá {{số từ}} từ. Giữ nguyên mọi số liệu, tên riêng và trích dẫn.

Văn bản:
{{văn bản}}`),
  t("Lập trình", "Tìm nguyên nhân lỗi", "debug, sửa lỗi", `Tôi gặp lỗi khi chạy đoạn mã {{ngôn ngữ}} dưới đây.

Kết quả mong đợi: {{mong đợi}}
Kết quả thực tế hoặc thông báo lỗi: {{thông báo lỗi}}

Mã nguồn:
{{mã nguồn}}

Hãy chỉ ra nguyên nhân gốc trước, sau đó đưa bản sửa nhỏ nhất có thể và cách kiểm tra lỗi đã hết. Nếu thiếu thông tin để kết luận, hãy hỏi thay vì đoán.`),
  t("Lập trình", "Đánh giá mã nguồn", "code review", `Đóng vai kỹ sư phần mềm nhiều kinh nghiệm, hãy đánh giá đoạn mã {{ngôn ngữ}} sau. Tập trung vào lỗi logic, bảo mật và trường hợp biên; bỏ qua sở thích về cách trình bày.

Trình bày thành bảng: vị trí, vấn đề, tình huống gây lỗi, cách sửa. Xếp vấn đề nghiêm trọng lên trước.

{{mã nguồn}}`),
  t("Lập trình", "Viết unit test", "unit test, kiểm thử", `Viết unit test cho hàm dưới đây bằng {{thư viện test}}. Bao phủ trường hợp thường, giá trị biên và dữ liệu sai. Đặt tên mỗi test theo hành vi được kiểm tra. Đừng sửa hàm; nếu thấy hàm có lỗi, hãy nêu riêng ở cuối.

{{mã nguồn}}`),
  t("Lập trình", "Viết truy vấn SQL", "sql, cơ sở dữ liệu", `Cấu trúc bảng:
{{cấu trúc bảng}}

Viết truy vấn {{hệ quản trị, ví dụ PostgreSQL}} để {{yêu cầu}}. Giải thích ngắn gọn từng bước và cho biết nên tạo chỉ mục nào nếu bảng có hàng triệu dòng.`),
  t("Nghiên cứu", "Tóm tắt bài báo khoa học", "tóm tắt, bài báo", `Đọc bài báo dưới đây và tóm tắt cho người cùng ngành {{chuyên ngành}}:

- Câu hỏi nghiên cứu
- Phương pháp và các giả thiết chính
- Kết quả, kèm số liệu cụ thể
- Hạn chế: phần tác giả tự nêu, và phần bạn nhận thấy (ghi rõ là nhận xét của bạn)
- Điểm khác so với các công trình trước

Chỉ dùng thông tin có trong bài. Điều gì bài không nói thì ghi “không nêu”.

{{nội dung bài báo}}`),
  t("Nghiên cứu", "Phản biện bản thảo trước khi gửi tạp chí", "phản biện, bài báo", `Đóng vai phản biện khó tính của tạp chí {{tên tạp chí}}. Đọc bản thảo sau và viết nhận xét gồm: đánh giá chung, các vấn đề lớn, các vấn đề nhỏ.

Với mỗi vấn đề lớn, nêu câu hoặc công thức cụ thể, vì sao nó chưa thuyết phục và cần bổ sung gì. Không khen xã giao.

{{bản thảo}}`),
  t("Nghiên cứu", "Viết abstract", "abstract, bài báo", `Viết abstract tiếng Anh tối đa {{số từ}} từ cho bài báo gửi {{tên tạp chí}}. Trình tự: bối cảnh (1 câu), khoảng trống (1 câu), phương pháp, kết quả chính kèm số liệu, ý nghĩa.

Không phóng đại, không dùng “novel” hay “groundbreaking”. Chỉ dùng số liệu tôi cung cấp.

Thông tin:
{{kết quả và phương pháp}}`),
  t("Nghiên cứu", "Trả lời nhận xét của phản biện", "phản biện, tạp chí", `Soạn thư trả lời phản biện. Với mỗi nhận xét: trích lại nhận xét, trả lời thẳng vào vấn đề, chỉ rõ đã sửa gì và ở đâu. Nếu không đồng ý thì nêu lý do khoa học một cách lịch sự.

Nhận xét của phản biện:
{{nhận xét}}

Những gì tôi đã sửa:
{{các thay đổi}}`),
  t("Nghiên cứu", "Kiểm tra các bước suy luận toán", "chứng minh, công thức", `Kiểm tra từng bước biến đổi dưới đây. Với mỗi bước, ghi: đúng, sai, hoặc thiếu điều kiện. Kiểm tra cả thứ nguyên và trường hợp giới hạn {{trường hợp giới hạn}}. Dừng ở lỗi đầu tiên làm hỏng kết quả và giải thích.

Trình bày công thức bằng LaTeX.

{{các bước suy luận}}`),
  t("Giảng dạy & học tập", "Soạn giáo án", "giáo án, bài giảng", `Soạn giáo án bài {{tên bài}} cho {{đối tượng}} trong {{thời lượng}} phút.

Gồm: mục tiêu đo được, kiến thức cần có trước, tiến trình theo phút, hoạt động của người học, câu hỏi kiểm tra giữa bài và bài tập về nhà. Trình bày tiến trình dưới dạng bảng.`),
  t("Giảng dạy & học tập", "Tạo câu hỏi trắc nghiệm", "trắc nghiệm, đề thi", `Tạo {{số câu}} câu hỏi trắc nghiệm về {{chủ đề}} cho {{đối tượng}}, chia theo mức nhận biết, thông hiểu, vận dụng.

Mỗi câu có 4 phương án, một phương án đúng. Phương án sai phải ứng với một lỗi hiểu nhầm thường gặp. Sau mỗi câu, ghi đáp án và giải thích trong một câu.`),
  t("Giảng dạy & học tập", "Giải thích khái niệm khó", "giải thích, học tập", `Giải thích {{khái niệm}} cho {{người học, ví dụ sinh viên năm nhất}}.

Bắt đầu bằng ý tưởng cốt lõi trong hai câu, rồi một ví dụ cụ thể có số, sau đó mới đến định nghĩa chính xác. Nêu một chỗ người học hay hiểu sai. Kết thúc bằng hai câu hỏi để tôi tự kiểm tra.`),
  t("Giảng dạy & học tập", "Lập kế hoạch ôn thi", "ôn thi, kế hoạch", `Tôi có {{số ngày}} ngày để ôn thi môn {{môn học}}, mỗi ngày {{số giờ}} giờ. Phần tôi còn yếu: {{phần yếu}}.

Lập lịch ôn theo ngày dưới dạng bảng, có buổi ôn lại ngắt quãng và hai lần làm đề thử. Dành nhiều giờ hơn cho phần yếu.`),
  t("Công việc", "Viết email công việc", "email", `Viết email gửi {{người nhận}} về việc {{mục đích}}. Giọng {{trang trọng hay thân mật}}, tối đa 150 từ.

Câu đầu nêu rõ tôi cần gì, kèm hạn {{thời hạn}}. Đề xuất hai tiêu đề email.`),
  t("Công việc", "Tóm tắt cuộc họp", "cuộc họp, biên bản", `Từ ghi chép cuộc họp dưới đây, viết biên bản gồm: các quyết định đã chốt, việc cần làm (ai, việc gì, hạn nào) dưới dạng bảng, và vấn đề còn bỏ ngỏ.

Không suy đoán người phụ trách hay thời hạn; chỗ nào không rõ thì ghi “chưa xác định”.

{{ghi chép}}`),
  t("Công việc", "Viết báo cáo tiến độ", "báo cáo, dự án", `Viết báo cáo tiến độ dự án {{tên dự án}} gửi {{người đọc}}, không quá một trang. Trình tự: tình trạng chung, việc đã xong, rủi ro kèm hướng xử lý, việc tiếp theo, điều cần người đọc quyết định.

Dữ liệu:
{{dữ liệu}}`),
  t("Marketing", "Lên lịch nội dung mạng xã hội", "mạng xã hội, kế hoạch", `Lập lịch nội dung {{số tuần}} tuần trên {{kênh}} cho {{sản phẩm hoặc thương hiệu}}. Khách hàng mục tiêu: {{khách hàng}}.

Bảng gồm: ngày, chủ đề, thông điệp chính, dạng bài, lời kêu gọi. Mỗi tuần tối đa một bài bán hàng trực tiếp.`),
  t("Marketing", "Viết mô tả sản phẩm", "sản phẩm, bán hàng", `Viết mô tả cho {{tên sản phẩm}}, dành cho {{khách hàng}}. Đặc điểm: {{đặc điểm}}.

Nêu lợi ích trước, đặc điểm sau. Khoảng 120 từ. Không dùng từ phóng đại như “tốt nhất” và không nêu công dụng tôi chưa cung cấp.`),
  t("Hình ảnh", "Tạo ảnh minh họa", "minh họa, ảnh", `Ảnh minh họa {{chủ thể}} trong bối cảnh {{bối cảnh}}. Phong cách {{phong cách, ví dụ màu nước}}. Ánh sáng {{ánh sáng}}, góc nhìn {{góc máy}}, bảng màu {{màu chủ đạo}}. Bố cục thoáng, một điểm nhấn duy nhất, không có chữ trong ảnh. Tỉ lệ {{tỉ lệ khung hình}}.`),
  t("Hình ảnh", "Ý tưởng logo", "logo, thương hiệu", `Đề xuất 5 ý tưởng logo cho {{tên thương hiệu}}, hoạt động trong lĩnh vực {{lĩnh vực}}. Với mỗi ý tưởng, mô tả hình khối, màu sắc, lý do phù hợp và một câu lệnh tạo ảnh bằng tiếng Anh. Logo phải đọc được ở kích thước 16 pixel.`),
  t("Dịch thuật", "Dịch văn bản chuyên ngành", "dịch, thuật ngữ", `Dịch văn bản sau từ {{ngôn ngữ gốc}} sang {{ngôn ngữ đích}}, lĩnh vực {{chuyên ngành}}.

Giữ nguyên công thức, ký hiệu và tên riêng. Dùng thuật ngữ quen thuộc trong ngành. Cuối bản dịch, lập bảng những thuật ngữ có nhiều cách dịch và lý do bạn chọn.

{{văn bản}}`),
  t("Dịch thuật", "Hiệu đính tiếng Anh học thuật", "tiếng anh, học thuật", `Sửa đoạn tiếng Anh học thuật dưới đây cho tự nhiên và chính xác, giữ nguyên nghĩa khoa học. Trả về bản đã sửa, sau đó liệt kê các lỗi lặp lại của tôi kèm quy tắc ngắn gọn để tránh.

{{đoạn văn}}`),
];
