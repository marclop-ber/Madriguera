/* ============================================================
   Madriguera · puente con la nube (Supabase)
   Da a la app las mismas piezas que tenía dentro de Claude
   (usuario, guardado, archivos y descargas), pero usando tu
   propio proyecto de Supabase. Si no hay configuración o eliges
   "usar sin cuenta", todo se guarda solo en este dispositivo.
   ============================================================ */
(function () {
  'use strict';
  var CFG = window.MADRIGUERA_CONFIG || {};
  var BUCKET = 'materiales';
  var DOC_KEYS = ['cursos', 'docentes', 'tareas', 'grupos', 'recs', 'mats', 'cfg', 'hist'];
  var LOCAL_FLAG = 'madriguera.soloLocal';
  var configured = !!(CFG.supabaseUrl && CFG.supabaseAnonKey &&
    !/^TU_/.test(CFG.supabaseUrl) && !/^TU_/.test(CFG.supabaseAnonKey) && window.supabase);

  var sb = null;
  if (configured) {
    try {
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
    } catch (e) { console.error('Madriguera: no se pudo iniciar Supabase', e); sb = null; }
  }

  var resolveUser;
  var userReady = new Promise(function (r) { resolveUser = r; });
  var currentUser = null;

  function setMode(m) {
    var h = document.documentElement;
    h.classList.remove('sb-in', 'sb-out', 'sb-off');
    h.classList.add(m);
  }
  setMode(configured ? 'sb-out' : 'sb-off');

  /* ---------- descargas (respaldo, reporte, calendario) ---------- */
  var MIME = { json: 'application/json', html: 'text/html', ics: 'text/calendar', csv: 'text/csv', txt: 'text/plain' };
  var downloadsApi = {
    save: function (o) {
      return new Promise(function (resolve) {
        var name = (o && o.filename) || 'archivo.txt';
        var ext = (name.split('.').pop() || '').toLowerCase();
        var blob = o.data instanceof Blob ? o.data : new Blob([o.data], { type: (MIME[ext] || 'application/octet-stream') + ';charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = name; a.style.display = 'none';
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 4000);
        resolve({ ok: true });
      });
    }
  };

  /* ---------- guardado sincronizado ---------- */
  function makeDb(user) {
    var subs = {};
    var channel = null;
    function snap(row) {
      return { exists: !!row, data: function () { return row ? row.data : undefined; },
        metadata: { fromCache: false, hasPendingWrites: false } };
    }
    function emit(key, row) { (subs[key] || []).forEach(function (f) { try { f(snap(row)); } catch (e) { console.error(e); } }); }
    function netErr(error) {
      var e = new Error(error && error.message || 'error');
      e.code = /fetch|network|timeout|offline|failed/i.test(e.message) ? 'unavailable' : 'other';
      return e;
    }
    function ensureChannel() {
      if (channel) return;
      channel = sb.channel('docs-' + user.id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + user.id }, function (p) {
          var row = p.new && p.new.key ? p.new : null;
          var key = (p.new && p.new.key) || (p.old && p.old.key);
          if (key) emit(key, row);
        })
        .subscribe();
    }
    function refetchAll() {
      sb.from('docs').select('key,data').eq('user_id', user.id).then(function (r) {
        if (r.error || !r.data) return;
        r.data.forEach(function (row) { emit(row.key, row); });
      });
    }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') refetchAll(); });
    window.addEventListener('online', refetchAll);
    return {
      doc: function (path) {
        var key = String(path).split('/').pop();
        return {
          set: function (obj) {
            return sb.from('docs').upsert({ user_id: user.id, key: key, data: obj, updated_at: new Date().toISOString() })
              .then(function (r) { if (r.error) throw netErr(r.error); });
          },
          onSnapshot: function (cb, onErr) {
            (subs[key] = subs[key] || []).push(cb);
            ensureChannel();
            sb.from('docs').select('data').eq('user_id', user.id).eq('key', key).maybeSingle().then(function (r) {
              if (r.error) { if (onErr) onErr(r.error); return; }
              cb(snap(r.data ? { data: r.data.data } : null));
            });
            return function () {};
          }
        };
      }
    };
  }

  /* ---------- archivos (Materiales) ---------- */
  function makeAssets(user) {
    var FIVE_YEARS = 60 * 60 * 24 * 365 * 5;
    return {
      upload: function (file) {
        var safe = String(file.name || 'archivo').normalize('NFD').replace(/[̀-ͯ]/g, '')
          .replace(/[^\w.\-]+/g, '_').slice(-80);
        var path = user.id + '/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '-' + safe;
        return sb.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false })
          .then(function (r) {
            if (r.error) throw new Error(r.error.message);
            return sb.storage.from(BUCKET).createSignedUrl(path, FIVE_YEARS);
          })
          .then(function (r) {
            if (r.error) throw new Error(r.error.message);
            return { id: path, url: r.data.signedUrl, sizeBytes: file.size, contentType: file.type || 'application/octet-stream' };
          });
      },
      delete: function (id) {
        return sb.storage.from(BUCKET).remove([id]).then(function (r) { if (r.error) throw new Error(r.error.message); });
      },
      list: function () {
        return sb.storage.from(BUCKET).list(user.id, { limit: 1000 }).then(function (r) {
          if (r.error) throw new Error(r.error.message);
          return { assets: (r.data || []).map(function (f) { return { id: user.id + '/' + f.name, sizeBytes: f.metadata && f.metadata.size }; }), usage: null };
        });
      }
    };
  }

  /* ---------- lo que la app pide con claude.use(...) ---------- */
  window.claude = {
    use: function (name) {
      if (name === 'downloads') return Promise.resolve(downloadsApi);
      if (name === 'user') return userReady.then(function (u) { return u ? { id: function () { return Promise.resolve(u.id); } } : null; });
      if (name === 'db') return userReady.then(function (u) { return u ? makeDb(u) : null; });
      if (name === 'assets') return userReady.then(function (u) { return u ? makeAssets(u) : null; });
      return Promise.resolve(null);
    }
  };

  /* ---------- pantalla de entrada ---------- */
  var css = [
    '#sbAuth{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:20px;background:rgba(40,22,58,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}',
    '#sbAuth .box{width:min(420px,100%);background:var(--card,#fff);color:var(--ink,#1d1f24);border-radius:22px;padding:26px 22px;box-shadow:0 24px 60px rgba(0,0,0,.3);display:grid;gap:12px}',
    '#sbAuth h2{font:600 26px Fredoka,Nunito,sans-serif;margin:0;display:flex;align-items:center;gap:10px}',
    '#sbAuth p{margin:0;color:var(--mut,#625f55);font-size:15px}',
    '#sbAuth label{display:grid;gap:4px;font-weight:800;font-size:14px}',
    '#sbAuth input{font:inherit;padding:11px 13px;border-radius:12px;border:2px solid var(--line,#f0e4b6);background:var(--bg,#fffbea);color:inherit}',
    '#sbAuth input:focus{outline:none;border-color:var(--blue,#734a8f)}',
    '#sbAuth .b{font:800 16px Nunito,sans-serif;border:0;border-radius:99px;padding:12px 16px;cursor:pointer;background:var(--blue,#734a8f);color:#fff}',
    '#sbAuth .b.alt{background:var(--card2,#fff3c4);color:var(--ink,#1d1f24)}',
    '#sbAuth .lnk{background:none;border:0;color:var(--blueT,#5c3878);font:700 14px Nunito,sans-serif;cursor:pointer;padding:4px;text-decoration:underline}',
    '#sbAuth .msg{min-height:20px;font-weight:700;font-size:14px}',
    '#sbAuth .msg.err{color:var(--red,#d8333a)}',
    '#sbAuth .row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    'html.sb-in .sb-only-out,html.sb-out .sb-only-in,html.sb-off .sb-only-in,html.sb-off .sb-only-out{display:none!important}'
  ].join('\n');
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var FOX = '<svg width="40" height="40" viewBox="20 6 60 60" aria-hidden="true"><path d="M27 34 31 8 47 26ZM73 34 69 8 53 26Z" fill="#e59a3a" stroke="#4a1f14" stroke-width="2" stroke-linejoin="round"/><path d="M22 40C22 26 34 22 50 22S78 26 78 40C78 52 64 62 50 62S22 52 22 40Z" fill="#e59a3a" stroke="#4a1f14" stroke-width="2"/><path d="M34 50c5 7 11 9 16 9s11-2 16-9c-5 2-10 3-16 3s-11-1-16-3z" fill="#f4efe8"/><circle cx="40" cy="41" r="4" fill="#2b1407"/><circle cx="60" cy="41" r="4" fill="#2b1407"/><circle cx="41.4" cy="39.6" r="1.4" fill="#fff"/><circle cx="61.4" cy="39.6" r="1.4" fill="#fff"/><ellipse cx="50" cy="50" rx="3" ry="2.2" fill="#2b1407"/></svg>';

  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  var box = null;
  function closeAuth() { if (box) { box.remove(); box = null; } }
  function say(msg, err) { var m = box && box.querySelector('.msg'); if (m) { m.textContent = msg || ''; m.classList.toggle('err', !!err); } }
  function busy(on) { if (box) box.querySelectorAll('button').forEach(function (b) { b.disabled = on; }); }

  var ERR = {
    'Invalid login credentials': 'Correo o contraseña incorrectos.',
    'Email not confirmed': 'Primero confirma tu correo: revisa tu bandeja (y spam).',
    'User already registered': 'Ese correo ya tiene cuenta. Toca "Entrar".',
    'Password should be at least 6 characters.': 'La contraseña debe tener al menos 6 caracteres.'
  };
  function tr(e) { var m = (e && e.message) || String(e); return ERR[m] || (/fetch/i.test(m) ? 'Sin conexión. Revisa tu internet.' : m); }

  function showLogin(mode) {
    closeAuth();
    box = el('<div id="sbAuth" role="dialog" aria-modal="true" aria-labelledby="sbT"><form class="box" novalidate>' +
      '<h2 id="sbT">' + FOX + 'Madriguera</h2>' +
      '<p>' + (mode === 'reset' ? 'Escribe tu nueva contraseña.' : 'Entra con tu correo para tener tu carrera sincronizada en el celular y la compu.') + '</p>' +
      (mode === 'reset' ? '' : '<label>Correo<input type="email" name="e" autocomplete="email" required></label>') +
      '<label>' + (mode === 'reset' ? 'Nueva contraseña' : 'Contraseña') + '<input type="password" name="p" autocomplete="' + (mode === 'reset' ? 'new-password' : 'current-password') + '" minlength="6" required></label>' +
      '<div class="msg" role="status"></div>' +
      (mode === 'reset'
        ? '<button class="b" type="submit" data-a="newpass">Guardar contraseña</button>'
        : '<div class="row2"><button class="b" type="submit" data-a="in">Entrar</button><button class="b alt" type="button" data-a="up">Crear cuenta</button></div>' +
          '<button class="lnk" type="button" data-a="forgot">Olvidé mi contraseña</button>' +
          '<button class="lnk" type="button" data-a="local">Usar sin cuenta (solo en este dispositivo)</button>') +
      '</form></div>');
    document.body.appendChild(box);
    var f = box.querySelector('form');
    setTimeout(function () { var i = f.querySelector('input'); if (i) i.focus(); }, 50);
    function val(n) { var i = f.querySelector('[name=' + n + ']'); return i ? i.value.trim() : ''; }
    function act(a) {
      var email = val('e'), pass = f.querySelector('[name=p]').value;
      if (a === 'local') { try { localStorage.setItem(LOCAL_FLAG, '1'); } catch (e) {} closeAuth(); setMode('sb-out'); resolveUser(null); return; }
      if (a === 'forgot') {
        if (!email) { say('Escribe tu correo arriba y vuelve a tocar "Olvidé mi contraseña".', true); return; }
        busy(true);
        sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }).then(function (r) {
          busy(false); if (r.error) say(tr(r.error), true); else say('Te enviamos un correo para cambiar tu contraseña.');
        });
        return;
      }
      if (a === 'newpass') {
        if (pass.length < 6) { say('La contraseña debe tener al menos 6 caracteres.', true); return; }
        busy(true);
        sb.auth.updateUser({ password: pass }).then(function (r) {
          busy(false); if (r.error) { say(tr(r.error), true); return; }
          closeAuth(); signedIn(r.data.user);
        });
        return;
      }
      if (!email || pass.length < 6) { say('Escribe tu correo y una contraseña de al menos 6 caracteres.', true); return; }
      busy(true); say(a === 'up' ? 'Creando tu cuenta…' : 'Entrando…');
      var p = a === 'up'
        ? sb.auth.signUp({ email: email, password: pass, options: { emailRedirectTo: location.origin + location.pathname } })
        : sb.auth.signInWithPassword({ email: email, password: pass });
      p.then(function (r) {
        busy(false);
        if (r.error) { say(tr(r.error), true); return; }
        if (r.data && r.data.session && r.data.user) { closeAuth(); signedIn(r.data.user); return; }
        say('¡Cuenta creada! Te enviamos un correo: confírmalo y luego toca "Entrar".');
      }).catch(function (e) { busy(false); say(tr(e), true); });
    }
    f.addEventListener('submit', function (e) { e.preventDefault(); var b = f.querySelector('button[type=submit]'); act(b.dataset.a); });
    box.querySelectorAll('button[type=button]').forEach(function (b) { b.addEventListener('click', function () { act(b.dataset.a); }); });
  }

  function signedIn(user) {
    currentUser = user;
    try { localStorage.removeItem(LOCAL_FLAG); } catch (e) {}
    setMode('sb-in');
    resolveUser(user);
  }

  /* Botones que la app muestra en Ajustes */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sb]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.sb === 'logout' && sb) {
      sb.auth.signOut().finally(function () {
        try { localStorage.removeItem('agendaU'); localStorage.removeItem(LOCAL_FLAG); } catch (er) {}
        location.reload();
      });
    }
    if (b.dataset.sb === 'login') {
      try { localStorage.removeItem(LOCAL_FLAG); } catch (er) {}
      if (sb) location.reload(); else alert('Primero pega tus datos de Supabase en config.js (mira GUIA.md).');
    }
  });

  /* ---------- arranque ---------- */
  function start() {
    if (!sb) { resolveUser(null); return; }
    sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') showLogin('reset'); });
    sb.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (/type=recovery/.test(location.hash)) return; // lo atiende PASSWORD_RECOVERY
      if (s && s.user) { signedIn(s.user); return; }
      var local = false; try { local = localStorage.getItem(LOCAL_FLAG) === '1'; } catch (e) {}
      if (local) { resolveUser(null); return; }
      showLogin();
    }).catch(function () { resolveUser(null); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* ---------- app instalable y avisos en el celular ---------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
