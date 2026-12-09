export function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function serverError(error) {
  console.error('API request failed:', error);
  return json({ error: 'Service is unavailable. Please try again later.' }, 503);
}

export async function readJson(request, maxLength = 16_384) {
  const body = await request.text();
  if (body.length > maxLength) throw new Error('Request body is too large');
  return JSON.parse(body);
}

export function returnOrigin() {
  const value = process.env.PAYMENT_RETURN_ORIGIN;
  if (!value) throw new Error('PAYMENT_RETURN_ORIGIN is not configured');
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('PAYMENT_RETURN_ORIGIN must be a site origin');
  }
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error('PAYMENT_RETURN_ORIGIN must use HTTPS');
  }
  return url.origin;
}
