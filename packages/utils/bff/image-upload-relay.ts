import { buildImageUploadApiUrl, MAX_IMAGE_UPLOAD_BODY_BYTES } from '../image-upload';
import { errorResponse, isSameOriginRequest } from './bff-response';
import { relayMultipart } from './multipart-relay';

type ImageUploadRelayInput = {
  request: Request;
  // The request URL (behind a proxy, publicOrigin is what the browser states)
  url: URL;
  accessToken: string | undefined;
  // FLAVORVIEW_API_URL
  apiUrl: string;
  publicOrigin: string | undefined;
};

// POST /api/uploads/images of the admin and the console: the browser never calls the API; the middleware already
// confirmed the session, the API checks the role and the restaurant
export const relayImageUpload = ({ request, url, accessToken, apiUrl, publicOrigin }: ImageUploadRelayInput): Promise<Response> | Response => {
  if (!isSameOriginRequest(request, url, { isMutation: true, publicOrigin })) return errorResponse(403);
  if (!accessToken) return errorResponse(401);
  return relayMultipart({
    request,
    apiUrl: buildImageUploadApiUrl(apiUrl),
    accessToken,
    maxBodyBytes: MAX_IMAGE_UPLOAD_BODY_BYTES,
  });
};
