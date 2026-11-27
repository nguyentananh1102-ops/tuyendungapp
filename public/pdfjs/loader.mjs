// Nạp thư viện pdf.js (bộ đọc PDF mã nguồn mở của Mozilla, giấy phép Apache-2.0) nằm cùng thư mục này.
// Trang web chỉ nạp file này khi người dùng bấm "Đọc CV" với file PDF; không gửi dữ liệu đi đâu.
import * as pdfjs from "./pdf.min.mjs";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("./pdf.worker.min.mjs", import.meta.url).href;
window.__pdfjs = pdfjs;
window.dispatchEvent(new Event("pdfjs-san-sang"));
