// fetch reports no upload progress: XHR does. Resolves with the status (0 when nothing answered) and the JSON body

export type UploadResponse = { status: number; body: unknown };

type UploadInput = {
  url: string;
  body: FormData;
  onProgress: (loaded: number, total: number) => void;
  signal: AbortSignal;
};

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

export class UploadAbortedError extends Error {}

export const sendWithProgress = ({ url, body, onProgress, signal }: UploadInput): Promise<UploadResponse> =>
  new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', url);
    request.responseType = 'text';
    request.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(event.loaded, event.total);
    });
    request.addEventListener('load', () => resolve({ status: request.status, body: parseJson(request.responseText) }));
    request.addEventListener('error', () => resolve({ status: 0, body: null }));
    request.addEventListener('abort', () => reject(new UploadAbortedError('Upload canceled')));
    signal.addEventListener('abort', () => request.abort(), { once: true });
    request.send(body);
  });
