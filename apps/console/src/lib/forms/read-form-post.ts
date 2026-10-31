const FORM_CONTENT_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data'];

export const INVALID_FORM_STATUS = 400;

const isFormPost = (request: Request): boolean =>
  request.method === 'POST' && FORM_CONTENT_TYPES.some((type) => request.headers.get('content-type')?.startsWith(type));

// undefined: not a form post. null: a form post whose body cannot be parsed. Never throws.
export const readFormPost = async (request: Request): Promise<FormData | null | undefined> => {
  if (!isFormPost(request)) return undefined;
  try {
    return await request.clone().formData();
  } catch {
    return null;
  }
};
