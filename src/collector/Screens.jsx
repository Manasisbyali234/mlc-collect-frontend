import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
export { default as CustomerProfileDetail } from './CustomerProfileDetail.jsx';
export { default as LoanReportPage } from './LoanReportPage.jsx';
export { LoanCollection, NewMemberForm, LoanApplicationForm, DraftApplications, EditDraftForm } from './LoanCollectionScreens.jsx';
function PageHeader({ title, sub, children }) {
  return (
    <div className="page-header">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="right">{children}</div>}
    </div>
  );
}

/* ---------- 1. Home ---------- */
export function Home() {
  const [stats, setStats] = useState(null);
  const nav = useNavigate();
  const user = JSON.parse(localStorage.getItem('mlc_user') || '{"name":"Collector","id":"COL-001"}');
  useEffect(() => { api.getDashboard({ collectorId: user.id }).then(setStats).catch(() => {}); }, []);
  return (
    <>
      <PageHeader title={`Namaskara, ${user.name}`} sub={`Collector · ${user.branch || ''} · ${new Date().toLocaleDateString('en-IN', { weekday:'short', day:'2-digit', month:'short', year:'numeric' })}`}>
        <Link to="/app/loan-collection" className="btn gold" style={{ padding: '14px 28px', fontSize: 17 }}>Loan Collection →</Link>
      </PageHeader>

      <div className="cols">
        <div className="panel pad span2 stat-card" style={{ marginBottom: 18 }} onClick={() => nav('/app/loan-collection')} role="button" tabIndex={0} onKeyDown={e => e.key === 'Enter' && nav('/app/loan-collection')}>
          <div className="row between" style={{ marginBottom: 14 }}>
            <div>
              <div className="eyebrow">Loan Applications</div>
              <div className="big" style={{ fontSize: 44, margin: '6px 0 2px' }}>{stats ? stats.totalApplications : '–'}</div>
              <div className="muted">Total submitted · {stats ? stats.pendingApproval : 0} pending approval</div>
            </div>
            <div
              style={{ textAlign: 'right', cursor: 'pointer' }}
              onClick={e => { e.stopPropagation(); nav('/app/loan-collection?status=Approved'); }}
              role="button" tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && (e.stopPropagation(), nav('/app/loan-collection?status=Approved'))}
            >
              <div className="muted" style={{ fontSize: 14 }}>Approved</div>
              <div className="mono" style={{ fontSize: 32, fontWeight: 700 }}>{stats ? stats.approved : '–'}</div>
            </div>
          </div>
        </div>

        <div className="panel pad stat-card" onClick={() => nav('/app/customers')} role="button" tabIndex={0} onKeyDown={e => e.key === 'Enter' && nav('/app/customers')}>
          <div className="eyebrow">Members</div>
          <div className="stat-num">{stats ? stats.totalMembers : '–'}</div>
          <div className="muted">registered</div>
        </div>
        <div className="panel pad stat-card" onClick={() => nav('/app/loan-collection?status=Disbursed')} role="button" tabIndex={0} onKeyDown={e => e.key === 'Enter' && nav('/app/loan-collection?status=Disbursed')}>
          <div className="eyebrow">Disbursed</div>
          <div className="stat-num">{stats ? stats.disbursed : '–'}</div>
          <div className="muted">loans disbursed</div>
        </div>
      </div>
    </>
  );
}

/* ---------- 2. Today's collection list ---------- */
export function Collect() {
  const [collections, setCollections] = useState([]);
  const [disbursedApps, setDisbursedApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [apps, setApps] = useState([]);
  const [verifiedDeposits, setVerifiedDeposits] = useState([]);
  const [appSearch, setAppSearch] = useState('');
  const [selectedApp, setSelectedApp] = useState(null);
  const [appDetail, setAppDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [amountPaid, setAmountPaid] = useState('');
  const [remarks, setRemarks] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [payPhoto, setPayPhoto] = useState(null);
  const [payPhotoPreview, setPayPhotoPreview] = useState(null);
  const [payLocation, setPayLocation] = useState(null);
  const [locLoading, setLocLoading] = useState(false);
  const nav = useNavigate();
  const user = JSON.parse(localStorage.getItem('mlc_user') || '{"name":"Collector","id":"COL-001"}');
  const todayKey = new Date().toLocaleDateString('en-IN');

  function load() {
    Promise.all([
      api.getCollections({ collectorId: user.id }),
      api.getApplications({ collectorId: user.id }),
      api.getDeposits(),
    ]).then(([cols, appList, deps]) => {
      setCollections(cols);
      setDisbursedApps(appList);
      setApps(appList.filter(a => ['Disbursed', 'Approved', 'Recovery'].includes(a.status)));
      setVerifiedDeposits(deps.filter(d => d.status === 'Verified' && (d.collectorId === user.id || d.collectorId === user.mobile || d.collectorName === user.name)));
    }).finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, []);

  function capturePayLocation() {
    if (!navigator.geolocation) { alert('Geolocation not supported'); return; }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos => { setPayLocation({ lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }); setLocLoading(false); },
      () => { alert('Could not get location. Please allow location access.'); setLocLoading(false); }
    );
  }

  function handlePayPhoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!['image/jpeg','image/png'].includes(file.type)) { alert('Only JPG/PNG allowed'); return; }
    if (file.size > 5 * 1024 * 1024) { alert('Max 5 MB'); return; }
    setPayPhoto(file);
    setPayPhotoPreview(URL.createObjectURL(file));
  }

  function openModal(preselect) {
    setSelectedApp(preselect || null);
    setAppDetail(null); setAmountPaid(''); setRemarks('');
    setPayDate(new Date().toISOString().slice(0, 10)); setFormErr('');
    setPayPhoto(null); setPayPhotoPreview(null); setPayLocation(null);
    setAppSearch(preselect ? preselect.memberName : '');
    if (preselect) handleSelectApp(preselect.appId, preselect);
    setShowModal(true);
  }

  function closeModal() { setShowModal(false); }

  async function handleSelectApp(appId, fallback) {
    const app = apps.find(a => a.appId === appId) || fallback || null;
    setSelectedApp(app);
    setAppDetail(null);
    if (!app) return;
    setDetailLoading(true);
    try {
      const detail = await api.getApplication(appId);
      setAppDetail(detail);
    } catch (e) { setAppDetail(null); }
    finally { setDetailLoading(false); }
  }

  async function handleSave() {
    setFormErr('');
    if (!selectedApp) { setFormErr('Please select a customer.'); return; }
    const amt = Number(amountPaid);
    if (!amt || amt <= 0) { setFormErr('Enter a valid payment amount.'); return; }
    const outstanding = appDetail ? Number(appDetail.pending || 0) : 0;
    if (outstanding > 0 && amt > outstanding) {
      setFormErr(`Amount cannot exceed outstanding balance of ₹${outstanding.toLocaleString('en-IN')}.`);
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('collectorId', user.id);
      fd.append('collectorName', user.name);
      fd.append('memberName', selectedApp.memberName);
      fd.append('memberId', selectedApp.memberId);
      fd.append('appId', selectedApp.appId);
      fd.append('amount', amt);
      fd.append('mode', 'Cash');
      fd.append('reference', remarks);
      fd.append('date', todayKey);
      fd.append('collectionDate', payDate);
      if (payLocation) fd.append('location', JSON.stringify(payLocation));
      if (payPhoto) fd.append('photo', payPhoto);
      const saved = await api.saveCollectionForm(fd);
      setCollections(p => [...p, saved]);
      closeModal();
    } catch (e) { setFormErr('Error: ' + e.message); }
    finally { setSaving(false); }
  }

  function downloadCSV() {
    const headers = ['Member Name', 'Member ID', 'App ID', 'Amount', 'Mode', 'Remarks', 'Date'];
    const rows = collections.map(c => [
      c.memberName, c.memberId, c.appId || '', c.amount, c.mode, c.reference || '', c.date
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `collections_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
  }

  const totalCollected = collections.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const totalVerifiedDeposits = verifiedDeposits.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const total = Math.max(0, totalCollected - totalVerifiedDeposits);
  console.log('[Collect] totalCollected:', totalCollected, 'verifiedDeposits:', verifiedDeposits.length, totalVerifiedDeposits, 'net:', total);
  const outstanding = appDetail ? Number(appDetail.pending || 0) : 0;
  const loanAmount = appDetail ? Number(appDetail.loanAmount || 0) : 0;
  const totalPaid = appDetail ? Number(appDetail.totalPaid || 0) : 0;
  const collectedAppIds = new Set(collections.map(c => c.appId));
  const loanCountByMember = disbursedApps.reduce((acc, a) => { acc[a.memberId] = (acc[a.memberId] || 0) + 1; return acc; }, {});

  return (
    <>
      {/* Redesigned header */}
      <div style={{
        background: 'var(--g800)', color: '#fff', borderRadius: '0 0 20px 20px',
        padding: '28px 28px 24px', marginBottom: 24,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>Today's Collections</h1>
          <p style={{ margin: '5px 0 0', color: '#cfe3d9', fontSize: 14 }}>
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {collections.length > 0 && (
            <button className="btn sm outline" style={{ background: 'rgba(255,255,255,.12)', border: '1.5px solid rgba(255,255,255,.3)', color: '#fff' }} onClick={downloadCSV}>
              ⬇ Download CSV
            </button>
          )}
          <button className="btn gold sm" onClick={() => openModal(null)}>+ Add Payment</button>
        </div>
      </div>

      {loading ? (
        <div className="panel pad" style={{ textAlign:'center', padding:48 }}><p className="muted">Loading…</p></div>
      ) : (
        <>
          {/* Disbursed loans table */}
          {disbursedApps.length > 0 && (
            <div className="panel scroll-x" style={{ marginBottom: 18 }}>
              <table className="dtable">
                <thead><tr><th>Member</th><th>App ID</th><th className="r">Loan Amount</th><th>Loans</th><th>Status</th><th>Today</th><th></th></tr></thead>
                <tbody>{disbursedApps.map(a => {
                  const paid = collectedAppIds.has(a.appId);
                  const canCollect = ['Disbursed', 'Approved', 'Recovery'].includes(a.status);
                  const sc = { Disbursed:'green', Approved:'green', Recovered:'grey', Recovery:'red', NPA:'red', Rejected:'red', Draft:'grey' };
                  return (
                    <tr key={a.appId}
                      style={{ background: paid ? 'var(--green-bg)' : 'transparent', cursor: 'pointer' }}
                      onClick={() => nav('/app/collect/member/' + a.memberId)}
                    >
                      <td>
                        <b style={{ color: 'var(--g800)', textDecoration: 'underline', cursor: 'pointer' }}>{a.memberName}</b>
                        <div className="muted" style={{ fontSize:12 }}>{a.memberId}</div>
                      </td>
                      <td className="mono" style={{ fontSize:12 }}>{a.appId}</td>
                      <td className="r mono">₹{Number(a.loanAmount).toLocaleString('en-IN')}</td>
                      <td style={{ textAlign:'center' }}><span className='pill grey'>{loanCountByMember[a.memberId] || 1}</span></td>
                      <td><span className={'pill ' + (sc[a.status] || 'grey')}>{a.status}</span></td>
                      <td>{canCollect ? (paid ? <span className="pill green">✓ Collected</span> : <span className="pill yellow">Pending</span>) : <span className="pill grey">–</span>}</td>
                      <td onClick={e => e.stopPropagation()}>
                        {canCollect && !paid && (
                          <button className="btn sm gold" onClick={() => openModal(a)}>+ Collect</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                </tbody>
              </table>
            </div>
          )}

          {/* Collections recorded today */}
          {collections.length > 0 && (
            <>
              <div style={{ fontWeight:700, fontSize:14, margin:'18px 0 10px', color:'var(--muted)' }}>Payments Recorded</div>
              <div className="panel scroll-x" style={{ marginBottom: 18 }}>
                <table className="dtable">
                  <thead><tr><th>Member</th><th>App ID</th><th className="r">Amount</th><th>Mode</th><th>Remarks</th><th>Date</th></tr></thead>
                  <tbody>{collections.map(c => (
                    <tr key={c.id}>
                      <td><b>{c.memberName}</b><div className="muted" style={{ fontSize:12 }}>{c.memberId}</div></td>
                      <td className="mono" style={{ fontSize:12 }}>{c.appId || '–'}</td>
                      <td className="r mono">₹{Number(c.amount).toLocaleString('en-IN')}</td>
                      <td>{c.mode}</td>
                      <td style={{ fontSize:13, color:'var(--muted)' }}>{c.reference || '–'}</td>
                      <td className="mono" style={{ fontSize:13 }}>{c.date}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <div className="panel pad">
                <div style={{ display: 'flex', gap: 0 }}>
                  <div style={{ flex: 1, borderRight: totalVerifiedDeposits > 0 ? '1px solid var(--line)' : 'none', paddingRight: 24 }}>
                    <div className="eyebrow">Total collected (undeposited)</div>
                    <div className="mono" style={{ fontSize: 32, fontWeight: 700, margin: '4px 0 2px' }}>₹{total.toLocaleString('en-IN')}</div>
                  </div>
                  {totalVerifiedDeposits > 0 && (
                    <div style={{ flex: 1, paddingLeft: 24 }}>
                      <div className="eyebrow">Deposited &amp; verified</div>
                      <div className="mono" style={{ fontSize: 32, fontWeight: 700, margin: '4px 0 2px', color: 'var(--green-tx)' }}>₹{totalVerifiedDeposits.toLocaleString('en-IN')}</div>
                    </div>
                  )}
                  <Link to="/app/deposit" className="btn gold" style={{ alignSelf: 'center', padding: '16px 32px', fontSize: 18, marginLeft: 24 }}>Deposit →</Link>
                </div>
              </div>
            </>
          )}

          {disbursedApps.length === 0 && collections.length === 0 && (
            <div className="panel pad" style={{ textAlign:'center', padding:48 }}>
              <p className="muted">No active loans assigned to you yet.</p>
            </div>
          )}
        </>
      )}

      {showModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.5)', zIndex:100, display:'flex', alignItems:'center', justifyContent:'center', padding:16 }} onClick={closeModal}>
          <div style={{ background:'#fff', borderRadius:20, padding:28, width:'100%', maxWidth:520, maxHeight:'90vh', overflowY:'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
              <h3 style={{ margin:0, fontSize:20, fontWeight:800 }}>Add Payment</h3>
              <button onClick={closeModal} style={{ border:0, background:'none', fontSize:22, cursor:'pointer', color:'var(--muted)', lineHeight:1 }}>✕</button>
            </div>

            <div style={{ display:'grid', gap:14 }}>
              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Selected Customer <span style={{ color:'var(--red-tx)' }}>*</span></label>
                <input className="input" style={{ padding:'10px 12px', fontSize:14, marginBottom:6 }} placeholder="Search customer name..." value={appSearch} onChange={e => { setAppSearch(e.target.value); setSelectedApp(null); setAppDetail(null); }} />
                {appSearch && (
                  <div style={{ border:'1px solid var(--line)', borderRadius:10, maxHeight:180, overflowY:'auto', background:'#fff' }}>
                    {apps.filter(a => a.memberName.toLowerCase().includes(appSearch.toLowerCase())).map(a => (
                      <div key={a.appId} style={{ padding:'9px 14px', cursor:'pointer', borderBottom:'1px solid var(--line)', fontSize:14 }}
                        onClick={() => { setAppSearch(a.memberName); handleSelectApp(a.appId); }}>
                        <b>{a.memberName}</b> <span style={{ color:'var(--muted)', fontSize:12 }}>· {a.appId}</span>
                      </div>
                    ))}
                    {apps.filter(a => a.memberName.toLowerCase().includes(appSearch.toLowerCase())).length === 0 && (
                      <div style={{ padding:'9px 14px', color:'var(--muted)', fontSize:13 }}>No match</div>
                    )}
                  </div>
                )}
              </div>

              {detailLoading && <p className="muted" style={{ fontSize:13, margin:0 }}>Loading loan details</p>}

              {appDetail && (
                <div style={{ background:'var(--soft)', borderRadius:14, padding:'14px 16px', display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:10 }}>
                  <div>
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.08em' }}>Loan Amount</div>
                    <div className="mono" style={{ fontWeight:700, fontSize:16, marginTop:3 }}>₹{loanAmount.toLocaleString('en-IN')}</div>
                  </div>
                  <div>
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.08em' }}>Total Paid</div>
                    <div className="mono" style={{ fontWeight:700, fontSize:16, marginTop:3, color:'var(--green-tx)' }}>₹{totalPaid.toLocaleString('en-IN')}</div>
                  </div>
                  <div>
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.08em' }}>Outstanding</div>
                    <div className="mono" style={{ fontWeight:700, fontSize:16, marginTop:3, color: outstanding > 0 ? 'var(--red-tx)' : 'var(--green-tx)' }}>₹{outstanding.toLocaleString('en-IN')}</div>
                  </div>
                </div>
              )}

              {selectedApp && (
                <div>
                  <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Customer Name</label>
                  <input className="input ro" style={{ padding:'10px 12px', fontSize:14 }} value={selectedApp.memberName} readOnly />
                </div>
              )}

              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Date</label>
                <input className="input" type="date" style={{ padding:'10px 12px', fontSize:14 }} value={payDate} onChange={e => setPayDate(e.target.value)} />
              </div>

              {selectedApp && (
                <div>
                  <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Amount Paid (₹) <span style={{ color:'var(--red-tx)' }}>*</span></label>
                  <input className="input mono" style={{ padding:'10px 12px', fontSize:14 }} type="number" min="1"
                    value={amountPaid} onChange={e => setAmountPaid(e.target.value)}
                    placeholder={outstanding > 0 ? `Max ₹${outstanding.toLocaleString('en-IN')}` : 'Enter amount'} />
                </div>
              )}

              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Remarks (Optional)</label>
                <input className="input" style={{ padding:'10px 12px', fontSize:14 }} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="e.g. Cash collected at door" />
              </div>

              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Live Location</label>
                {payLocation ? (
                  <div style={{ display:'flex', alignItems:'center', gap:10, border:'1px solid var(--g800)', borderRadius:12, padding:'10px 14px', background:'var(--green-bg)' }}>
                    <span style={{ fontSize:13, flex:1 }}>📍 {payLocation.lat}, {payLocation.lng}</span>
                    <button type='button' style={{ border:0, background:'none', color:'var(--red-tx)', cursor:'pointer', fontSize:12 }} onClick={() => setPayLocation(null)}>✕</button>
                  </div>
                ) : (
                  <button type='button' className="btn outline" style={{ width:'100%' }} onClick={capturePayLocation} disabled={locLoading}>
                    {locLoading ? 'Getting location' : '📍 Capture Live Location'}
                  </button>
                )}
              </div>

              <div>
                <label style={{ display:'block', fontSize:13, fontWeight:600, color:'var(--muted)', marginBottom:6 }}>Photo Proof</label>
                {payPhotoPreview ? (
                  <div>
                    <img src={payPhotoPreview} alt="proof" style={{ width:'100%', maxHeight:160, objectFit:'cover', borderRadius:12, border:'1px solid var(--line)' }} />
                    <button type='button' style={{ border:0, background:'none', color:'var(--red-tx)', cursor:'pointer', fontSize:13, marginTop:6 }} onClick={() => { setPayPhoto(null); setPayPhotoPreview(null); }}>✕ Remove photo</button>
                  </div>
                ) : (
                  <label style={{ display:'block', border:'1.5px dashed var(--line)', borderRadius:12, padding:14, textAlign:'center', cursor:'pointer', fontSize:13, color:'var(--muted)' }}>
                    📷 Take / Upload Photo (JPG/PNG, max 5MB)
                    <input type='file' accept='image/jpeg,image/png' capture='environment' style={{ display:'none' }} onChange={handlePayPhoto} />
                  </label>
                )}
              </div>

              {formErr && (
                <div style={{ background:'var(--red-bg)', color:'var(--red-tx)', borderRadius:10, padding:'10px 14px', fontSize:13, fontWeight:600 }}>{formErr}</div>
              )}
            </div>

            <div style={{ display:'flex', gap:10, justifyContent:'flex-end', marginTop:22 }}>
              <button className="btn outline" onClick={closeModal}>Cancel</button>
              <button className="btn gold" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving' : 'Save Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- 4. Customer profile ---------- */
export function Customer() {
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem('mlc_user') || '{"name":"Collector","id":"COL-001"}');
  useEffect(() => { Promise.resolve().then(() => api.getMembers({ collectorId: user.id }).then(setMembers).finally(() => setLoading(false))); }, []);
  const filtered = members.filter(m => {
    const q = search.toLowerCase();
    return !q || [m.name, m.mobile, m.memberId].some(v => v && v.toLowerCase().includes(q));
  });
  return (
    <>
      <PageHeader title="Customers" sub="Registered members" />
      <input className="search" placeholder="Search name, mobile, member ID..." style={{ marginBottom: 14 }} value={search} onChange={e => setSearch(e.target.value)} />
      {loading ? (
        <div className="panel pad" style={{ textAlign:'center', padding:48 }}><p className="muted">Loading</p></div>
      ) : filtered.length === 0 ? (
        <div className="panel pad" style={{ textAlign:'center', padding:48 }}>
          <p className="muted">{search ? 'No members match.' : 'No members yet.'}</p>
          <Link to="/app/loan-collection/new-member" className="btn gold" style={{ marginTop:16, display:'inline-block' }}>+ Register New Member</Link>
        </div>
      ) : (
        <div className="panel scroll-x">
          <table className="dtable">
            <thead><tr><th>Member ID</th><th>Name</th><th>Mobile</th><th>Village/City</th><th>District</th></tr></thead>
            <tbody>{filtered.map(m => (
              <tr key={m.memberId}>
                <td className="mono" style={{ fontSize:13 }}>{m.memberId}</td>
                <td><b>{m.name}</b></td>
                <td className="mono">{m.mobile}</td>
                <td>{m.village}</td>
                <td>{m.district}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* ---------- 3. Record collection ---------- */
const DAILY_EMI = 100;

export function Record() {
  const [apps, setApps] = useState([]);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [mode, setMode] = useState('Cash');
  const [reference, setReference] = useState('');
  const [search, setSearch] = useState('');
  const user = JSON.parse(localStorage.getItem('mlc_user') || '{"name":"Collector","id":"COL-001"}');
  const todayKey = new Date().toLocaleDateString('en-IN');

  function load() {
    Promise.all([
      api.getApplications({ collectorId: user.id }),
      api.getCollections({ collectorId: user.id, date: todayKey }),
    ]).then(([a, c]) => { setApps(a.filter(x => ['Disbursed', 'Approved'].includes(x.status))); setCollections(c); })
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  const todayPaidSet = new Set(collections.map(c => c.appId));

  const filtered = apps.filter(a => {
    const q = search.toLowerCase();
    return !q || [a.memberName, a.memberId, a.mobile].some(v => v && v.toLowerCase().includes(q));
  });

  const paidCount = filtered.filter(a => todayPaidSet.has(a.appId)).length;
  const pendingCount = filtered.length - paidCount;

  async function handleCollect(app) {
    if (todayPaidSet.has(app.appId)) return;
    if (mode === 'PhonePe' && !reference.trim()) { alert('Enter UTR / transaction ID for PhonePe'); return; }
    setSaving(p => ({ ...p, [app.appId]: true }));
    try {
      const saved = await api.saveCollection({
        collectorId: user.id,
        collectorName: user.name,
        memberName: app.memberName,
        memberId: app.memberId,
        appId: app.appId,
        amount: DAILY_EMI,
        mode,
        reference: mode === 'PhonePe' ? reference : '',
        date: todayKey,
        collectionDate: new Date().toISOString().slice(0, 10),
      });
      setCollections(p => [...p, saved]);
    } catch (e) { alert('Error: ' + e.message); }
    finally { setSaving(p => ({ ...p, [app.appId]: false })); }
  }

  if (loading) return <div className="panel pad" style={{ textAlign:'center', padding:48 }}><p className="muted">Loading</p></div>;

  return (
    <>
      <PageHeader title="Record Collection" sub={`${user.name} · ${todayKey}`} />

      <div className="stat-grid-3b">
        <div className="panel pad" style={{ textAlign:'center' }}>
          <div className="eyebrow" style={{ fontSize:11 }}>Total Due Today</div>
          <div className="mono" style={{ fontSize:28, fontWeight:700 }}>₹{(filtered.length * DAILY_EMI).toLocaleString('en-IN')}</div>
          <div className="muted" style={{ fontSize:12 }}>{filtered.length} loans × ₹{DAILY_EMI}</div>
        </div>
        <div className="panel pad" style={{ textAlign:'center', background:'var(--green-bg)' }}>
          <div className="eyebrow" style={{ fontSize:11 }}>Collected</div>
          <div className="mono" style={{ fontSize:28, fontWeight:700, color:'var(--green-tx)' }}>₹{(paidCount * DAILY_EMI).toLocaleString('en-IN')}</div>
          <div className="muted" style={{ fontSize:12 }}>{paidCount} paid</div>
        </div>
        <div className="panel pad" style={{ textAlign:'center', background: pendingCount > 0 ? 'var(--yellow-bg)' : 'var(--soft)' }}>
          <div className="eyebrow" style={{ fontSize:11 }}>Pending</div>
          <div className="mono" style={{ fontSize:28, fontWeight:700, color: pendingCount > 0 ? 'var(--yellow-tx)' : 'inherit' }}>₹{(pendingCount * DAILY_EMI).toLocaleString('en-IN')}</div>
          <div className="muted" style={{ fontSize:12 }}>{pendingCount} remaining</div>
        </div>
      </div>

      <div className="panel pad" style={{ marginBottom:18, display:'flex', gap:18, alignItems:'center', flexWrap:'wrap' }}>
        <div>
          <div className="lbl" style={{ marginBottom:6 }}>Payment mode</div>
          <div className="toggle2">
            {['Cash', 'PhonePe'].map(m => (
              <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{m}</button>
            ))}
          </div>
        </div>
        {mode === 'PhonePe' && (
          <div style={{ flex:1, minWidth:200 }}>
            <div className="lbl" style={{ marginBottom:6 }}>UTR / Transaction ID</div>
            <input className="input mono" value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. T2610081842" />
          </div>
        )}
        <div style={{ flex:1, minWidth:200 }}>
          <div className="lbl" style={{ marginBottom:6 }}>Search member</div>
          <input className="input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, mobile, member ID..." />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="panel pad" style={{ textAlign:'center', padding:48 }}>
          <p className="muted">{apps.length === 0 ? 'No disbursed loans assigned to you.' : 'No members match your search.'}</p>
        </div>
      ) : (
        <div className="panel scroll-x">
          <table className="dtable">
            <thead>
              <tr>
                <th>Member</th>
                <th>Mobile</th>
                <th>App ID</th>
                <th className="r">Daily EMI</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(a => {
                const paid = todayPaidSet.has(a.appId);
                return (
                  <tr key={a.appId} style={{ background: paid ? 'var(--green-bg)' : 'transparent' }}>
                    <td><b>{a.memberName}</b><div className="muted" style={{ fontSize:12 }}>{a.memberId}</div></td>
                    <td className="mono">{a.mobile}</td>
                    <td className="mono" style={{ fontSize:12 }}>{a.appId}</td>
                    <td className="r mono" style={{ fontWeight:700 }}>₹{DAILY_EMI}</td>
                    <td>
                      {paid
                        ? <span className="pill green">✓ Paid</span>
                        : <span className="pill yellow">Pending</span>}
                    </td>
                    <td>
                      {!paid && (
                        <button
                          className="btn sm gold"
                          onClick={() => handleCollect(a)}
                          disabled={saving[a.appId]}
                        >
                          {saving[a.appId] ? 'Saving' : `Collect ₹${DAILY_EMI}`}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* ---------- 5. Loan account ---------- */
export function LoanAccount() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const user = JSON.parse(localStorage.getItem('mlc_user') || '{"name":"Collector","id":"COL-001"}');
  useEffect(() => { Promise.resolve().then(() => api.getLoanAccounts({ collectorId: user.id }).then(setAccounts).finally(() => setLoading(false))); }, []);
  return (
    <>
      <PageHeader title="Loan Accounts" sub="All active loan accounts" />
      {loading ? (
        <div className="panel pad" style={{ textAlign:'center', padding:48 }}><p className="muted">Loading</p></div>
      ) : accounts.length === 0 ? (
        <div className="panel pad" style={{ textAlign:'center', padding:48 }}><p className="muted">No loan accounts yet.</p></div>
      ) : (
        <div className="panel scroll-x">
          <table className="dtable">
            <thead><tr><th>Loan ID</th><th>Member</th><th>Loan Type</th><th className="r">Amount</th><th>Date</th></tr></thead>
            <tbody>{accounts.map(a => (
              <tr key={a.id}>
                <td className="mono" style={{ fontSize:13 }}>{a.id}</td>
                <td><b>{a.memberName}</b></td>
                <td>{a.loanType}</td>
                <td className="r mono">Rs.{a.loanAmount}</td>
                <td className="mono" style={{ fontSize:13 }}>{a.date}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* ---------- 6. Deposit ---------- */
export function Deposit() {
  const user = JSON.parse(localStorage.getItem('mlc_user') || '{"name":"Collector","id":"COL-001"}');
  const [how, setHow] = useState('Cash');
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [collectedFrom, setCollectedFrom] = useState(user.name || '');
  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [location, setLocation] = useState(null);
  const [locLoading, setLocLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [totalCollected, setTotalCollected] = useState(0);
  const [totalVerified, setTotalVerified] = useState(0);
  const [pendingDeposits, setPendingDeposits] = useState([]);
  const [howErr, setHowErr] = useState('');
  const [newLoanPersonName, setNewLoanPersonName] = useState('');

  function loadDeposits() {
    Promise.all([api.getCollections({ collectorId: user.id }), api.getDeposits()])
      .then(([cols, deps]) => {
        const tc = cols.reduce((s, c) => s + (Number(c.amount) || 0), 0);
        setTotalCollected(tc);
        const myDeps = deps.filter(d => d.collectorId === user.id || d.collectorId === user.mobile || d.collectorName === user.name);
        const verified = myDeps.filter(d => d.status === 'Verified');
        const tv = verified.reduce((s, d) => s + (Number(d.amount) || 0), 0);
        setTotalVerified(tv);
        setPendingDeposits(myDeps.filter(d => d.status === 'To verify'));
        const net = Math.max(0, tc - tv);
        if (net > 0) setAmount(String(Math.round(net / 500) * 500));
      }).catch(() => {});
  }

  useEffect(() => { loadDeposits(); }, []);

  function captureLocation() {
    if (!navigator.geolocation) { alert('Geolocation not supported'); return; }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos => { setLocation({ lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }); setLocLoading(false); },
      () => { alert('Could not get location. Please allow location access.'); setLocLoading(false); }
    );
  }

  function handlePhoto(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!['image/jpeg','image/png'].includes(file.type)) { alert('Only JPG/PNG allowed'); return; }
    if (file.size > 5 * 1024 * 1024) { alert('Max 5 MB'); return; }
    setPhoto(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit() {
    if (!amount) { alert('Enter amount'); return; }
    if (how === 'New Loan Person' && !newLoanPersonName.trim()) { alert('Enter new loan person name'); return; }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('collectorId', user.id);
      fd.append('collectorName', user.name);
      fd.append('amount', amount);
      fd.append('method', how);
      fd.append('reference', reference);
      fd.append('collectedFrom', how === 'New Loan Person' ? newLoanPersonName : collectedFrom);
      fd.append('date', new Date().toLocaleDateString('en-IN'));
      fd.append('status', 'To verify');
      if (location) fd.append('location', JSON.stringify(location));
      if (photo) fd.append('photo', photo);
      await api.saveDepositForm(fd);
      setSubmitted(true);
    } catch (e) { alert('Error: ' + e.message); }
    finally { setSubmitting(false); }
  }

  if (submitted) return (
    <div style={{ maxWidth:500, margin:'60px auto', textAlign:'center' }}>
      <div style={{ fontSize:64 }}>&#10003;</div>
      <h2 style={{ marginTop:16 }}>Deposit Submitted!</h2>
      <p className='muted'>Accountable Officer will verify your deposit.</p>
      {how === 'New Loan Person' ? (
        <div style={{ background:'var(--yellow-bg)', border:'2px solid var(--yellow-tx)', borderRadius:14, padding:'16px 20px', marginTop:20, textAlign:'left' }}>
          <div style={{ fontWeight:700, color:'var(--yellow-tx)', fontSize:15, marginBottom:8 }}>⏳ Pending Admin Approval</div>
          <div style={{ fontSize:14, color:'var(--g800)', marginBottom:6 }}>👤 <b>{how === 'New Loan Person' ? newLoanPersonName : collectedFrom}</b></div>
          <div style={{ fontSize:13, color:'var(--muted)' }}>Amount: <b>₹{Number(amount).toLocaleString('en-IN')}</b></div>
          {reference && <div style={{ fontSize:13, color:'var(--muted)', marginTop:4 }}>Ref: {reference}</div>}
          <div style={{ fontSize:13, color:'var(--yellow-tx)', fontWeight:600, marginTop:10 }}>This deposit will remain pending until admin approves it. You can see its status on this page.</div>
        </div>
      ) : (
        <div style={{ background:'var(--yellow-bg)', border:'1.5px solid var(--yellow-tx)', borderRadius:14, padding:'14px 20px', marginTop:20, textAlign:'left' }}>
          <div style={{ fontWeight:700, color:'var(--yellow-tx)', fontSize:15, marginBottom:4 }}>⏳ Pending for Verification</div>
          <div style={{ fontSize:13, color:'var(--muted)' }}>Your deposit of <b>₹{Number(amount).toLocaleString('en-IN')}</b> is awaiting admin verification.</div>
        </div>
      )}
      <button className='btn gold' style={{ marginTop:20 }} onClick={() => { setSubmitted(false); setAmount(''); setReference(''); setNewLoanPersonName(''); setPhoto(null); setPhotoPreview(null); setLocation(null); loadDeposits(); }}>Submit Another</button>
    </div>
  );

  const undeposited = Math.max(0, totalCollected - totalVerified);

  return (
    <>
      <PageHeader title="Deposit to society" sub={`Collection date ${new Date().toLocaleDateString('en-IN')}`} />

      {pendingDeposits.filter(d => d.method === 'New Loan Person').map((d, i) => (
        <div key={d.id || i} style={{ background:'var(--yellow-bg)', border:'2px solid var(--yellow-tx)', borderRadius:14, padding:'16px 18px', marginBottom:14 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:10 }}>
            <span style={{ fontSize:20 }}>⏳</span>
            <div>
              <div style={{ fontWeight:700, color:'var(--yellow-tx)', fontSize:15 }}>New Loan Person — Pending Admin Approval</div>
              <div style={{ fontSize:12, color:'var(--muted)', marginTop:2 }}>Submitted on {d.date} · waiting for admin to verify</div>
            </div>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, background:'rgba(255,255,255,.6)', borderRadius:10, padding:'12px 14px' }}>
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.06em' }}>Person Name</div>
              <div style={{ fontWeight:700, fontSize:15, marginTop:3 }}>👤 {d.collectedFrom || '–'}</div>
            </div>
            <div>
              <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.06em' }}>Amount</div>
              <div className='mono' style={{ fontWeight:700, fontSize:15, marginTop:3 }}>₹{Number(d.amount).toLocaleString('en-IN')}</div>
            </div>
            {d.reference && (
              <div style={{ gridColumn:'1/-1' }}>
                <div style={{ fontSize:11, fontWeight:700, color:'var(--muted)', textTransform:'uppercase', letterSpacing:'.06em' }}>Reference / Loan ID</div>
                <div className='mono' style={{ fontSize:13, marginTop:3 }}>{d.reference}</div>
              </div>
            )}
          </div>
          <div style={{ marginTop:10, fontSize:13, color:'var(--yellow-tx)', fontWeight:600 }}>Admin will approve this deposit. You will see it verified once done.</div>
        </div>
      ))}

      {pendingDeposits.filter(d => d.method !== 'New Loan Person').length > 0 && (
        <div style={{ background:'var(--yellow-bg)', border:'1.5px solid var(--yellow-tx)', borderRadius:14, padding:'14px 18px', marginBottom:18 }}>
          <div style={{ fontWeight:700, color:'var(--yellow-tx)', fontSize:15, marginBottom:10 }}>⏳ Pending for Verification ({pendingDeposits.filter(d => d.method !== 'New Loan Person').length})</div>
          {pendingDeposits.filter(d => d.method !== 'New Loan Person').map((d, i) => (
            <div key={d.id || i} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderTop: i === 0 ? 'none' : '1px solid rgba(0,0,0,.08)', fontSize:14 }}>
              <div>
                <span style={{ fontWeight:600 }}>{d.method}</span>
                {d.collectedFrom && <span style={{ color:'var(--muted)', fontSize:12, marginLeft:8 }}>from {d.collectedFrom}</span>}
                <div style={{ fontSize:12, color:'var(--muted)' }}>{d.date}{d.reference ? ` · ${d.reference}` : ''}</div>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <span className='mono' style={{ fontWeight:700 }}>₹{Number(d.amount).toLocaleString('en-IN')}</span>
                <span className='pill yellow'>To verify</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalCollected > 0 && (
        <div className="panel pad" style={{ marginBottom: 18, display: 'flex', gap: 0 }}>
          <div style={{ flex: 1, borderRight: totalVerified > 0 ? '1px solid var(--line)' : 'none', paddingRight: 24 }}>
            <div className="eyebrow">Total collected (undeposited)</div>
            <div className="mono" style={{ fontSize: 32, fontWeight: 700, margin: '4px 0 2px' }}>₹{undeposited.toLocaleString('en-IN')}</div>
          </div>
          {totalVerified > 0 && (
            <div style={{ flex: 1, paddingLeft: 24 }}>
              <div className="eyebrow">Deposited &amp; verified</div>
              <div className="mono" style={{ fontSize: 32, fontWeight: 700, margin: '4px 0 2px', color: 'var(--green-tx)' }}>₹{totalVerified.toLocaleString('en-IN')}</div>
            </div>
          )}
        </div>
      )}

      <div className="cols">
        <div>
          <div className="panel pad" style={{ marginBottom: 18, background: 'var(--g900)', color: '#fff', borderColor: 'transparent' }}>
            <div style={{ color: 'var(--gold)', fontWeight: 700, fontSize: 13, letterSpacing: '.08em' }}>MAHALAXMI CO-OPERATIVE SOCIETY LTD</div>
            <div style={{ margin: '6px 0', color: '#cfe3d9' }}>Society current account (shown for reference)</div>
            <div className="mono" style={{ fontSize: 16 }}>A/c XXXXXX7731 · IFSC KVGB0001234</div>
          </div>
          <div className="panel pad" style={{ marginBottom: 18 }}>
            <div className="lbl">Collected from (person name)</div>
            <input className="input" value={collectedFrom} onChange={e => setCollectedFrom(e.target.value)} placeholder="Name of person who paid" style={{ marginBottom: collectedFrom ? 8 : 18 }} />
            {collectedFrom && (
              <div style={{ marginBottom: 18, padding: '8px 14px', background: 'var(--green-bg)', borderRadius: 10, fontSize: 14, fontWeight: 700, color: 'var(--g800)' }}>
                👤 {collectedFrom}
              </div>
            )}
            <div className="lbl">Live location</div>
            {location ? (
              <div style={{ display:'flex', alignItems:'center', gap:10, border:'1px solid var(--g800)', borderRadius:12, padding:'10px 14px', background:'var(--green-bg)', marginBottom:14 }}>
                <span style={{ fontSize:13, flex:1 }}>📍 {location.lat}, {location.lng}</span>
                <button style={{ border:0, background:'none', color:'var(--red-tx)', cursor:'pointer', fontSize:12 }} onClick={() => setLocation(null)}>✕</button>
              </div>
            ) : (
              <button className="btn outline" style={{ marginBottom:14, width:'100%' }} onClick={captureLocation} disabled={locLoading}>
                {locLoading ? 'Getting location' : '📍 Capture Live Location'}
              </button>
            )}
            <div className="lbl">Photo proof</div>
            {photoPreview ? (
              <div style={{ marginBottom:14 }}>
                <img src={photoPreview} alt="proof" style={{ width:'100%', maxHeight:200, objectFit:'cover', borderRadius:12, border:'1px solid var(--line)' }} />
                <button style={{ border:0, background:'none', color:'var(--red-tx)', cursor:'pointer', fontSize:13, marginTop:6 }} onClick={() => { setPhoto(null); setPhotoPreview(null); }}>✕ Remove photo</button>
              </div>
            ) : (
              <label style={{ display:'block', border:'1.5px dashed var(--line)', borderRadius:12, padding:14, textAlign:'center', cursor:'pointer', fontSize:13, color:'var(--muted)', marginBottom:14 }}>
                📷 Take / Upload Photo (JPG/PNG, max 5MB)
                <input type="file" accept="image/jpeg,image/png" capture="environment" style={{ display:'none' }} onChange={handlePhoto} />
              </label>
            )}
          </div>
        </div>
        <div>
          <div className="panel pad">
            <div className="lbl">Amount deposited (₹)</div>
            <div className="amt-input"><span>₹</span><input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" /></div>
            <div className="chips" style={{ marginBottom: howErr ? 6 : 18 }}>
              {['Cash', 'UPI', 'New Loan Person', 'Handed to Office'].map((h) => (
                <button key={h} className={`chip ${how === h ? 'active' : ''}`} onClick={() => {
                  if (h === 'New Loan Person' && Math.max(0, totalCollected - totalVerified) < 5500) {
                    setHowErr('New Loan Person option requires ₹5,500+ undeposited amount.');
                    return;
                  }
                  setHowErr('');
                  setHow(h);
                }}>{h}</button>
              ))}
            </div>
            {howErr && <div style={{ color: 'var(--red-tx)', fontSize: 13, fontWeight: 600, marginBottom: 14 }}>{howErr}</div>}
            {how === 'UPI' && (
              <>
                <div className="lbl">UPI ID / Transaction ID</div>
                <input className="input mono" value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. 9876543210@upi or UTR123456" style={{ marginBottom: 18 }} />
              </>
            )}
            {how === 'New Loan Person' && (
              <>
                <div className="lbl">New Loan Person Name <span style={{ color: 'var(--red-tx)' }}>*</span></div>
                <input
                  className="input"
                  value={newLoanPersonName}
                  onChange={e => setNewLoanPersonName(e.target.value)}
                  placeholder="Enter new loan person name"
                  style={{ marginBottom: newLoanPersonName ? 8 : 18 }}
                  autoFocus
                />
                {newLoanPersonName && (
                  <div style={{ marginBottom: 18, padding: '8px 14px', background: 'var(--green-bg)', borderRadius: 10, fontSize: 14, fontWeight: 700, color: 'var(--g800)' }}>
                    👤 {newLoanPersonName}
                  </div>
                )}
                <div className="lbl">Reference / Loan ID</div>
                <input className="input mono" value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. APP-XXXXXX or Loan ID" style={{ marginBottom: 18 }} />
              </>
            )}
            {how === 'Cash' && (
              <>
                <div className="lbl">Cash slip / reference (optional)</div>
                <input className="input mono" value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. slip no. or remarks" style={{ marginBottom: 18 }} />
              </>
            )}
            {how === 'Handed to Office' && (
              <>
                <div className="lbl">Received by (office person name)</div>
                <input className="input" value={reference} onChange={e => setReference(e.target.value)} placeholder="e.g. Manager name or receipt no." style={{ marginBottom: 18 }} />
              </>
            )}
            <button className="btn block" style={{ padding: 18, fontSize: 18 }} onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Submitting' : 'Submit for verification'}
            </button>
            <p className="muted" style={{ textAlign: 'center', fontSize: 14, margin: '10px 0 0' }}>Accountable Officer is emailed · today's entries lock</p>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------- 6b. Deposit History ---------- */
const DEP_TYPES = ['All', 'Cash', 'UPI', 'New Loan Person', 'Handed to Office'];
const DEP_COLOR = { Cash:'green', UPI:'yellow', 'New Loan Person':'grey', 'Handed to Office':'grey' };

export function DepositHistory() {
  const [deposits, setDeposits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('All');
  const user = JSON.parse(localStorage.getItem('mlc_user') || '{"name":"Collector","id":"COL-001"}');

  useEffect(() => {
    api.getDeposits()
      .then(all => setDeposits(all.filter(d => d.collectorId === user.id || d.collectorName === user.name)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = typeFilter === 'All' ? deposits : deposits.filter(d => d.method === typeFilter);
  const totalAmt = filtered.reduce((s, d) => s + Number(d.amount || 0), 0);
  const counts = DEP_TYPES.slice(1).reduce((acc, t) => { acc[t] = deposits.filter(d => d.method === t).length; return acc; }, {});

  return (
    <>
      <PageHeader title="Deposit History" sub="All your submitted deposits by method" />

      {/* Summary cards */}
      <div className="stat-grid-4b">
        {DEP_TYPES.slice(1).map(t => {
          const amt = deposits.filter(d => d.method === t).reduce((s,d) => s + Number(d.amount||0), 0);
          return (
            <div key={t} className={'panel pad stat-card' + (typeFilter === t ? ' stat-card-active' : '')}
              onClick={() => setTypeFilter(typeFilter === t ? 'All' : t)} role='button' tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && setTypeFilter(typeFilter === t ? 'All' : t)}
              style={{ cursor:'pointer' }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:6 }}>
                <span className={'pill ' + (DEP_COLOR[t] || 'grey')} style={{ fontSize:11 }}>{t}</span>
                <span style={{ fontSize:20, fontWeight:700 }}>{counts[t] || 0}</span>
              </div>
              <div className='mono' style={{ fontSize:16, fontWeight:700 }}>₹{amt.toLocaleString('en-IN')}</div>
            </div>
          );
        })}
      </div>

      {/* Filter tabs */}
      <div style={{ display:'flex', gap:0, borderBottom:'2px solid var(--line)', marginBottom:18 }}>
        {DEP_TYPES.map(t => (
          <button key={t} onClick={() => setTypeFilter(t)}
            style={{ padding:'9px 16px', border:0, borderBottom: typeFilter===t ? '2px solid var(--g800)' : '2px solid transparent',
              background:'transparent', fontWeight: typeFilter===t ? 700 : 400, cursor:'pointer', fontSize:13, marginBottom:-2, whiteSpace:'nowrap' }}>
            {t}{t !== 'All' && counts[t] > 0 ? ` (${counts[t]})` : ''}
          </button>
        ))}
      </div>

      {loading ? (
        <div className='panel pad' style={{ textAlign:'center', padding:48 }}><p className='muted'>Loading</p></div>
      ) : filtered.length === 0 ? (
        <div className='panel pad' style={{ textAlign:'center', padding:48 }}>
          <p className='muted'>No deposits{typeFilter !== 'All' ? ` for ${typeFilter}` : ''} yet.</p>
        </div>
      ) : (
        <>
          <div className='panel scroll-x'>
            <table className='dtable'>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Method</th>
                  <th className='r'>Amount</th>
                  <th>Collected From</th>
                  <th>Reference</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d, i) => (
                  <tr key={d.id || i}>
                    <td className='mono' style={{ fontSize:13 }}>{d.date}</td>
                    <td><span className={'pill ' + (DEP_COLOR[d.method] || 'grey')}>{d.method}</span></td>
                    <td className='r mono' style={{ fontWeight:700 }}>₹{Number(d.amount).toLocaleString('en-IN')}</td>
                    <td>{d.collectedFrom || '–'}</td>
                    <td className='mono' style={{ fontSize:12, color:'var(--muted)' }}>{d.reference || '–'}</td>
                    <td><span className={'pill ' + (d.status === 'Verified' ? 'green' : d.status === 'Rejected' ? 'red' : 'yellow')}>{d.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className='panel pad' style={{ marginTop:14, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <span className='muted' style={{ fontSize:13 }}>{filtered.length} record{filtered.length !== 1 ? 's' : ''} · {typeFilter}</span>
            <span className='mono' style={{ fontWeight:700, fontSize:18 }}>Total: ₹{totalAmt.toLocaleString('en-IN')}</span>
          </div>
        </>
      )}
    </>
  );
}

/* ---------- 7. Targets ---------- */
export function Targets() {
  const [targets, setTargets] = useState([]);
  const user = JSON.parse(localStorage.getItem('mlc_user') || '{"name":"Collector","id":"COL-001"}');
  useEffect(() => { Promise.resolve().then(() => api.getTargets().then(setTargets).catch(() => {})); }, []);
  const myTarget = targets.find(t => t.collectorId === user.id) || null;
  return (
    <>
      <PageHeader title="My targets" sub={new Date().toLocaleDateString('en-IN', { month:'long', year:'numeric' })} />
      {myTarget ? (
        <div className="panel pad">
          <div className="targets-grid">
            {[['New applicants', myTarget.newApplicants],['Approvals', myTarget.approvals],['Approved value', myTarget.approvedValue ? '₹'+myTarget.approvedValue : '–'],['Collection', myTarget.collection ? '₹'+myTarget.collection : '–'],['Efficiency target', myTarget.efficiency ? myTarget.efficiency+'%' : '–']].map(([k,v]) => (
              <div key={k}>
                <div className="eyebrow" style={{ fontSize:11 }}>{k}</div>
                <div className="mono" style={{ fontSize:28, fontWeight:700 }}>{v || '–'}</div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="panel pad" style={{ textAlign:'center', padding:48 }}>
          <p className="muted">No targets set for you yet. Contact your admin.</p>
        </div>
      )}
    </>
  );
}


