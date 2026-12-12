import Script from 'next/script';

export const dynamic = 'force-dynamic';

const V = (process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || 'dev').slice(0, 12);

export default function Home() {
  return (
    <>
      <div className="shell">
        <aside className="side" id="side"></aside>
        <main className="main" id="main">
          <div className="loading"><div><div className="orbwrap orb" aria-hidden="true"><i className="r1"></i><i className="r2"></i><i className="core"></i></div><p>Loading your Notion…</p></div></div>
        </main>
      </div>
      <div id="modal"></div>
      <div id="toast"></div>
      <Script src={'/app.js?v=' + V} strategy="afterInteractive" />
    </>
  );
}
