import { NextResponse } from 'next/server';

// Temporary diagnostic removed. This folder (src/app/api/dev-diag) can be deleted.
export async function GET() {
  return NextResponse.json({ ok: false }, { status: 404 });
}
