import { writeURL } from '../../lib/cache';
import { articleUrl } from '../../lib/url';

export const prerender = false;

const ok = 200;
const badRequest = 400;
const unavailable = 503;

const jsonHeaders = { 'Content-Type': 'application/json' };

const cacheHeaders = {
  ...jsonHeaders,
  'Cache-Control': 'public, max-age=86400',
  'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=86400',
};

export async function GET({
  request,
}: {
  request: Request;
}): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const url = articleUrl(searchParams.get('url'));
  if (!url) {
    return new Response(
      JSON.stringify({
        error: 'Invalid URL',
        usage: 'Add ?url=ARTICLE_URL',
      }),
      { status: badRequest, headers: jsonHeaders },
    );
  }

  const id = await writeURL(url);
  if (!id) {
    return new Response(JSON.stringify({ error: 'Could not save the link' }), {
      status: unavailable,
      headers: jsonHeaders,
    });
  }

  return new Response(JSON.stringify({ path: `/s/${id}` }), {
    status: ok,
    headers: cacheHeaders,
  });
}
