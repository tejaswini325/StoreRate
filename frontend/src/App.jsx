import { useEffect, useState } from "react";
import { api } from "./api";

const blank = {
  name: "",
  email: "",
  address: "",
  password: "",
  role: "NORMAL_USER"
};
function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
  });
  const [page, setPage] = useState("login");
  const [message, setMessage] = useState("");

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setPage("login");
    setMessage("You have logged out.");
  }

  function loggedIn(data) {
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
    setMessage("");
  }

  return <div className="app">
    <header>
      <div className="brand">★ StoreRate</div>
      {user && <div className="header-right"><span>{user.name} · {user.role.replaceAll("_", " ")}</span><button className="secondary" onClick={logout}>Log out</button></div>}
    </header>
    <main>
      {message && <p className="notice">{message}</p>}
      {!user ? <Auth page={page} setPage={setPage} onLogin={loggedIn} setMessage={setMessage} /> :
        user.role === "SYSTEM_ADMIN" ? <Admin /> :
        user.role === "NORMAL_USER" ? <NormalUser /> : <Owner />}
      {user && <PasswordChange />}
    </main>
    <footer>StoreRate · Simple store rating platform</footer>
  </div>;
}

function Auth({ page, setPage, onLogin, setMessage }) {
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function change(e) { setForm({ ...form, [e.target.name]: e.target.value }); }
  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      if (page === "signup") {
        await api("/auth/signup", {
  method: "POST",
  body: JSON.stringify({
    name: form.name,
    email: form.email,
    address: form.address,
    password: form.password,
    role: form.role
  })
});
        setMessage("Account created. Please log in.");
        setPage("login");
      } else {
        const data = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: form.email, password: form.password }) });
        onLogin(data);
      }
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="auth card">
    <p className="eyebrow">WELCOME</p><h1>{page === "signup" ? "Create your account" : "Sign in to StoreRate"}</h1>
    <p className="muted">One login for administrators, users and store owners.</p>
    {page === "login" && (
  <div className="demo-box">
    <h2>Demo Login Credentials</h2>
    <p><strong>Admin:</strong> admin@example.com / Admin@123</p>
    <p><strong>Normal User:</strong> tejaswini.test01@gmail.com / Test@1234</p>
    <p><strong>Store Owner:</strong> owner1@example.com / Owner@123</p>
  </div>
)}
    <form onSubmit={submit}>
      {page === "signup" && <>
  <label>Full name (20–60 characters)</label>
  <input
    name="name"
    value={form.name}
    onChange={change}
    minLength="20"
    maxLength="60"
    required
  />

  <label>Address</label>
  <textarea
    name="address"
    value={form.address}
    onChange={change}
    maxLength="400"
    required
  />

  <label>Select Account Type</label>
  <select
    name="role"
    value={form.role}
    onChange={change}
    required
  >
    <option value="NORMAL_USER">Normal User</option>
    <option value="STORE_OWNER">Store Owner</option>
  </select>
</>}
      <label>Email</label><input name="email" type="email" value={form.email} onChange={change} required />
      <label>Password</label><input name="password" type="password" value={form.password} onChange={change} minLength="8" maxLength="16" required />
      {page === "signup" && <small className="muted">8–16 characters, at least one uppercase letter and one special character.</small>}
      {error && <p className="error">{error}</p>}
      <button disabled={busy}>{busy ? "Please wait..." : page === "signup" ? "Create account" : "Log in"}</button>
    </form>
    <p className="switch">{page === "signup" ? "Already registered?" : "New here?"} <button className="link" onClick={() => { setError(""); setPage(page === "signup" ? "login" : "signup"); }}>{page === "signup" ? "Log in" : "Create an account"}</button></p>
  </section>;
}

function Admin() {
  const [stats, setStats] = useState({ users: 0, stores: 0, ratings: 0 });
  const [users, setUsers] = useState([]);
  const [stores, setStores] = useState([]);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("users");
  const [notice, setNotice] = useState("");
  const [userForm, setUserForm] = useState({ name:"",email:"",address:"",password:"",role:"NORMAL_USER" });
  const [storeForm, setStoreForm] = useState({ name:"",email:"",address:"",ownerId:"" });
  const [owners, setOwners] = useState([]);

  async function load() {
    try {
      const [s,u,t,o] = await Promise.all([
        api("/admin/dashboard"),
        api(`/admin/users?search=${encodeURIComponent(search)}`),
        api(`/admin/stores?search=${encodeURIComponent(search)}`),
        api("/admin/users?role=STORE_OWNER")
      ]);
      setStats(s); setUsers(u); setStores(t); setOwners(o);
    } catch (e) { setNotice(e.message); }
  }
  useEffect(() => { load(); }, [search]);
  async function addUser(e) {
    e.preventDefault(); setNotice("");
    try { await api("/admin/users", { method:"POST", body:JSON.stringify(userForm) }); setNotice("User added."); setUserForm({name:"",email:"",address:"",password:"",role:"NORMAL_USER"}); load(); }
    catch(e) { setNotice(e.message); }
  }
  async function addStore(e) {
    e.preventDefault(); setNotice("");
    try { await api("/admin/stores", { method:"POST", body:JSON.stringify(storeForm) }); setNotice("Store added."); setStoreForm({name:"",email:"",address:"",ownerId:""}); load(); }
    catch(e) { setNotice(e.message); }
  }
  return <section>
    <p className="eyebrow">ADMINISTRATION</p><h1>Admin dashboard</h1>
    <div className="stats">
      <Stat label="Total users" value={stats.users} /><Stat label="Total stores" value={stats.stores} /><Stat label="Ratings submitted" value={stats.ratings} />
    </div>
    {notice && <p className="notice">{notice}</p>}
    <div className="tabs">
      {["users","stores","add-user","add-store"].map(x=><button key={x} className={tab===x?"active":"secondary"} onClick={()=>setTab(x)}>{x.replace("-", " ")}</button>)}
    </div>
    {(tab==="users" || tab==="stores") && <>
      <input className="search" placeholder="Search name, email or address..." value={search} onChange={e=>setSearch(e.target.value)} />
      {tab==="users" ? <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Address</th><th>Role</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.address}</td><td>{u.role.replaceAll("_"," ")}</td></tr>)}</tbody></table></div> :
      <div className="table-wrap"><table><thead><tr><th>Store</th><th>Email</th><th>Address</th><th>Average rating</th></tr></thead><tbody>{stores.map(s=><tr key={s.id}><td>{s.name}</td><td>{s.email}</td><td>{s.address}</td><td>⭐ {s.average_rating}</td></tr>)}</tbody></table></div>}
    </>}
    {tab==="add-user" && <form className="card form-card" onSubmit={addUser}><h2>Add a user</h2>
      <label>Name (20–60 characters)</label><input minLength="20" maxLength="60" required value={userForm.name} onChange={e=>setUserForm({...userForm,name:e.target.value})}/>
      <label>Email</label><input type="email" required value={userForm.email} onChange={e=>setUserForm({...userForm,email:e.target.value})}/>
      <label>Address</label><textarea maxLength="400" required value={userForm.address} onChange={e=>setUserForm({...userForm,address:e.target.value})}/>
      <label>Password</label><input type="password" minLength="8" maxLength="16" required value={userForm.password} onChange={e=>setUserForm({...userForm,password:e.target.value})}/>
      <label>Role</label><select value={userForm.role} onChange={e=>setUserForm({...userForm,role:e.target.value})}><option value="NORMAL_USER">Normal user</option><option value="SYSTEM_ADMIN">Admin</option><option value="STORE_OWNER">Store owner</option></select>
      <button>Add user</button></form>}
    {tab==="add-store" && <form className="card form-card" onSubmit={addStore}><h2>Add a store</h2>
      <label>Store name</label><input required value={storeForm.name} onChange={e=>setStoreForm({...storeForm,name:e.target.value})}/>
      <label>Store email</label><input type="email" required value={storeForm.email} onChange={e=>setStoreForm({...storeForm,email:e.target.value})}/>
      <label>Address</label><textarea maxLength="400" required value={storeForm.address} onChange={e=>setStoreForm({...storeForm,address:e.target.value})}/>
      <label>Store owner (optional)</label><select value={storeForm.ownerId} onChange={e=>setStoreForm({...storeForm,ownerId:e.target.value})}><option value="">No owner assigned</option>{owners.map(o=><option key={o.id} value={o.id}>{o.name} ({o.email})</option>)}</select>
      <button>Add store</button></form>}
  </section>;
}

function Stat({label,value}) { return <div className="stat card"><span>{label}</span><strong>{value}</strong></div>; }

function NormalUser() {
  const [stores,setStores] = useState([]);
  const [search,setSearch] = useState("");
  const [notice,setNotice] = useState("");
  async function load() { try { setStores(await api(`/stores?search=${encodeURIComponent(search)}`)); } catch(e) { setNotice(e.message); } }
  useEffect(()=>{load();},[search]);
  async function rate(storeId,rating) {
    try { await api("/ratings",{method:"POST",body:JSON.stringify({storeId,rating:Number(rating)})}); setNotice("Your rating has been saved."); load(); }
    catch(e) { setNotice(e.message); }
  }
  return <section><p className="eyebrow">STORE DIRECTORY</p><h1>Find a store</h1><p className="muted">Browse stores and share your experience.</p>
    <input className="search" placeholder="Search by store name or address..." value={search} onChange={e=>setSearch(e.target.value)}/>
    {notice && <p className="notice">{notice}</p>}
    <div className="store-grid">{stores.map(s=><article className="card store-card" key={s.id}>
      <h3>{s.name}</h3><p className="muted">{s.address}</p><p className="rating">⭐ {s.average_rating} <small>overall rating</small></p>
      <label>Your rating</label><select value={s.my_rating || ""} onChange={e=>e.target.value && rate(s.id,e.target.value)}><option value="">Choose 1–5</option>{[1,2,3,4,5].map(n=><option value={n} key={n}>{n} star{n>1?"s":""}</option>)}</select>
      <small className="muted">{s.my_rating ? "You can change your rating anytime." : "You have not rated this store yet."}</small>
    </article>)}</div>
    {!stores.length && <p className="muted">No stores found.</p>}
  </section>;
}

function Owner() {
  const [stores,setStores] = useState([]);
  const [ratings,setRatings] = useState([]);
  const [notice,setNotice] = useState("");
  useEffect(()=>{Promise.all([api("/owner/dashboard"),api("/owner/ratings")]).then(([s,r])=>{setStores(s);setRatings(r);}).catch(e=>setNotice(e.message));},[]);
  return <section><p className="eyebrow">STORE OWNER</p><h1>Your store dashboard</h1>{notice&&<p className="notice">{notice}</p>}
    <div className="store-grid">{stores.map(s=><div className="card store-card" key={s.id}><h3>{s.name}</h3><strong className="big-rating">⭐ {s.average_rating}</strong><p className="muted">{s.total_ratings} ratings</p></div>)}</div>
    <h2>Customer ratings</h2><div className="table-wrap"><table><thead><tr><th>Store</th><th>User</th><th>Email</th><th>Rating</th></tr></thead><tbody>{ratings.map((r,i)=><tr key={i}><td>{r.store_name}</td><td>{r.user_name}</td><td>{r.email}</td><td>⭐ {r.rating}/5</td></tr>)}</tbody></table></div>
    {!ratings.length&&<p className="muted">No ratings received yet.</p>}
  </section>;
}

function PasswordChange() {
  const [currentPassword,setCurrent] = useState("");
  const [newPassword,setNew] = useState("");
  const [message,setMessage] = useState("");
  async function submit(e) {
    e.preventDefault(); setMessage("");
    try { const r=await api("/auth/password",{method:"PUT",body:JSON.stringify({currentPassword,newPassword})}); setMessage(r.message); setCurrent("");setNew(""); }
    catch(e) { setMessage(e.message); }
  }
  return <details className="card password-box"><summary>Change password</summary><form onSubmit={submit}>
    <label>Current password</label><input type="password" value={currentPassword} onChange={e=>setCurrent(e.target.value)} required/>
    <label>New password</label><input type="password" minLength="8" maxLength="16" value={newPassword} onChange={e=>setNew(e.target.value)} required/>
    <small className="muted">8–16 characters, uppercase letter and special character.</small><button>Update password</button>{message&&<p className="notice">{message}</p>}
  </form></details>;
}

export default App;
