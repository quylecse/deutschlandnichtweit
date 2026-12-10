import { NextRequest, NextResponse } from 'next/server';

function getBackendUrl(): string {
  let url = (
    process.env.BACKEND_URL ||
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'https://deutschlandnichtweit.onrender.com/api'
  )
    .trim()
    .replace(/\/$/, '');

  if (!url.endsWith('/api')) {
    url = `${url}/api`;
  }
  return url;
}

const BACKEND_URL = getBackendUrl();

const SECURITY_HEADERS = {
  'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
  'Cache-Control': 'private, no-store, no-cache, must-revalidate',
};

async function proxyCtestRequest(req: NextRequest, endpoint: string) {
  try {
    const searchParams = req.nextUrl.search;
    const targetUrl = `${BACKEND_URL}/ctest/${endpoint}${searchParams}`;
    const headers = new Headers();

    const contentType = req.headers.get('content-type');
    if (contentType) headers.set('content-type', contentType);

    const cookie = req.headers.get('cookie');
    if (cookie) headers.set('cookie', cookie);

    const userAgent = req.headers.get('user-agent');
    if (userAgent) headers.set('user-agent', userAgent);

    let body: string | undefined;
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      body = await req.text();
    }

    const backendRes = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
    });

    const resContentType = backendRes.headers.get('content-type') || '';
    const resText = await backendRes.text();

    let data: unknown;
    if (resContentType.includes('application/json')) {
      try {
        data = JSON.parse(resText);
      } catch {
        data = { message: 'INTERNAL_SERVER_ERROR' };
      }
    } else {
      data = {
        message: backendRes.ok
          ? 'SUCCESS'
          : `BACKEND_UNAVAILABLE (${backendRes.status})`,
      };
    }

    return NextResponse.json(data, {
      status: backendRes.status,
      headers: SECURITY_HEADERS,
    });
  } catch (error) {
    console.error(`Lỗi proxy ctest endpoint ${endpoint}:`, error);
    return NextResponse.json(
      { message: 'CANNOT_CONNECT_TO_SERVER' },
      { status: 503, headers: SECURITY_HEADERS },
    );
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  return proxyCtestRequest(req, path.join('/'));
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  return proxyCtestRequest(req, path.join('/'));
}
