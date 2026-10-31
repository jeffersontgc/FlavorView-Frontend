const CONTROL_OPENING_TAG = /<(input|select|textarea)\b/i;

// Controls arrive as slot HTML, so their link to the help and error text is added to the first one
export const linkControlToMessages = (controlHtml: string, describedBy: string | undefined, hasError: boolean): string => {
  const attributes = [describedBy && `aria-describedby="${describedBy}"`, hasError && 'aria-invalid="true"']
    .filter(Boolean)
    .join(' ');
  if (!attributes) return controlHtml;
  return controlHtml.replace(CONTROL_OPENING_TAG, (openingTag) => `${openingTag} ${attributes}`);
};
