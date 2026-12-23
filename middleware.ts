import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy, createCspNonce } from './lib/security/security-policy';

export function middleware(request: NextRequest) {
  const nonce = createCspNonce();
  const policy = contentSecurityPolicy(nonce, process.env.NODE_ENV === 'development');
  const requestHeaders = new Headers(request.headers);
  // Always replace, rather than trust, any incoming nonce or CSP headers.
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', policy);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', policy);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|pdfjs/|icons/|favicon.ico|icon.svg|apple-icon.png|moniq-social.png|manifest.webmanifest|robots.txt|sitemap.xml).*)',
  ],
};
