export class ApiError extends Error {
  status: number;
  data?: any;
  constructor(message: string, status = 400, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiFetch<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(url, { ...options, cache: 'no-store', headers });
  } catch {
    throw new ApiError('Mất kết nối tới máy chủ ứng dụng. Vui lòng kiểm tra mạng.', 0);
  }

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    if (response.status === 404 || text.trim().startsWith('<')) {
      throw new ApiError(
        `Không tìm thấy API backend (${url} · HTTP ${response.status}). Nếu đang triển khai trên Vercel, hãy đảm bảo dự án có thư mục api/ và file vercel.json để chạy Serverless Function.`,
        response.status
      );
    }
    throw new ApiError(`Máy chủ trả về lỗi không xác định (HTTP ${response.status}).`, response.status);
  }

  if (!response.ok || (data && data.ok === false)) {
    throw new ApiError(data?.error || `Lỗi máy chủ (HTTP ${response.status}).`, response.status, data);
  }

  return data as T;
}

export async function apiDownloadBlob(
  url: string,
  body: Record<string, any>,
  defaultFileName: string
): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text();
    let msg = `Tải file thất bại (HTTP ${response.status}).`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.error) msg = parsed.error;
    } catch {}
    throw new ApiError(msg, response.status);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const fileName = match ? match[1] : defaultFileName;

  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}
