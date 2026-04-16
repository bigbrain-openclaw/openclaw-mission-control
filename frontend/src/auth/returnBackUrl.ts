export function buildReturnBackUrl(
  request: Pick<Request, "url" | "headers">,
): string {
  const url = new URL(request.url);
  return `${url.origin}${url.pathname}${url.search}${url.hash}`;
}
