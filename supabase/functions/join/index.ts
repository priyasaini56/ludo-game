// Room invite links: https://<project>.supabase.co/functions/v1/join?code=AB12CD
//
// Chat apps only make http(s) links tappable, so the app shares this link, and this function
// bounces the tap into the app (ludoquest://join/AB12CD), which seats the player in that room.
// It reads nothing and stores nothing, so it must be deployed with JWT verification turned OFF.
//
// Android gets an intent:// link: it opens LudoQuest when installed, otherwise its Play Store page.

const SCHEME = 'ludoquest';
const ANDROID_PACKAGE = 'com.priya_14.mobile';
/** Same alphabet and length as the app's room codes (no 0/O or 1/I). */
const ROOM_CODE = /^[A-HJ-NP-Z2-9]{6}$/;

Deno.serve((request) => {
  const raw = new URL(request.url).searchParams.get('code') ?? '';
  const code = raw.replace(/\s/g, '').toUpperCase();
  // A broken code still opens the app, which says the link is broken, instead of failing silently.
  const path = `join/${ROOM_CODE.test(code) ? code : 'invalid'}`;
  const android = /android/i.test(request.headers.get('user-agent') ?? '');
  const target = android ? `intent://${path}#Intent;scheme=${SCHEME};package=${ANDROID_PACKAGE};end` : `${SCHEME}://${path}`;

  return new Response(null, {
    status: 302,
    headers: { Location: target, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
});
