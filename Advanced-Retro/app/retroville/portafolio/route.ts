import portfolio from './portfolio.json';
export function GET() {
  return new Response(portfolio, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
