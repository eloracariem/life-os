export const dynamic = 'force-dynamic';

export default function Login({ searchParams }) {
  const e = searchParams && searchParams.e;
  const msg = e === 'setup' ? 'APP_PASSWORD is not set on the server yet.' : e ? 'That password is not right.' : '';
  return (
    <div className="login">
      <form className="card" method="post" action="/api/login">
        <div className="orbwrap orb" style={{ width: 110 }} aria-hidden="true"><i className="r1"></i><i className="r2"></i><i className="core"></i></div>
        <div className="hello" style={{ margin: 0 }}>Welcome back,<span>Carole</span></div>
        <label className="f" style={{ textAlign: 'left' }}>Password
          <input className="in" type="password" name="password" autoComplete="current-password" autoFocus required />
        </label>
        <p className="err" role="alert">{msg}</p>
        <button className="btn pri" type="submit" style={{ justifyContent: 'center' }}>Open Life OS</button>
      </form>
    </div>
  );
}
