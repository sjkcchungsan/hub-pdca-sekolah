// Rekod PDCA Sekolah - backend Google Apps Script (deployment berasingan).
// Jalankan setupSystem() sekali, kemudian tetapkan ORGANIZER_PIN dan ADMIN_PIN
// dalam Project Settings > Script properties sebelum deployment.
const SHEETS = {
  Activities: ['Timestamp','Activity ID','Nama Aktiviti','Tarikh','Penganjur'],
  Evaluations: ['Timestamp','Activity ID','Ratings JSON','Cadangan'],
  PDCA: ['Timestamp','Activity ID','Tarikh','Nama Aktiviti','Panitia/Penganjur','PIC Utama','Keperluan','Objektif','KPI/Sasaran','Sumber/Risiko','Bukti Plan','Pelaksanaan','Variasi/Isu','Bilangan Peserta','Bukti Do','Hasil Sebenar','Kekuatan','Kelemahan','Rumusan Maklum Balas','Refleksi Penganjur','Tindakan Susulan','PIC Tindakan','Tarikh Sasaran','Status Tindakan','Bukti Tindakan'],
  Monitoring: ['Timestamp','Activity ID','Nama Aktiviti','Tarikh Pemantauan','Fasa','Pemantau','Bukti URL','M1','M2','M3','M4','M5','M6','Kekuatan','Kelemahan','Cadangan Pemantau','Semakan Tindakan']
};

function setupSystem() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create('Rekod PDCA Sekolah - SJK(C) Chung San');
  if (!id) props.setProperty('SPREADSHEET_ID', ss.getId());
  Object.keys(SHEETS).forEach(function(name) {
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, SHEETS[name].length).setValues([SHEETS[name]]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, SHEETS[name].length).setFontWeight('bold').setBackground('#164e63').setFontColor('#ffffff');
    }
  });
  var first = ss.getSheets()[0];
  if (!SHEETS[first.getName()] && first.getLastRow() === 0) ss.deleteSheet(first);
  Logger.log('Spreadsheet URL: ' + ss.getUrl());
  return ss.getUrl();
}

function doGet() {
  return json_({ok:true, app:'Rekod PDCA Sekolah', version:1, ready:!!PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID')});
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '{}';
    if (raw.length > 250000) throw new Error('Data melebihi had saiz.');
    var req = JSON.parse(raw), data = req.data || {}, action = String(req.action || '');
    if (action === 'login') return json_(login_(data));
    if (action === 'listActivities') return json_(listActivities_());
    if (action === 'submitEvaluation') return json_(submitEvaluation_(data));
    var role = requireRole_(req.token);
    if (action === 'saveActivity') { if (role !== 'organizer' && role !== 'admin') throw new Error('Akses penganjur diperlukan.'); return json_(saveActivity_(data)); }
    if (action === 'savePdca') { if (role !== 'organizer' && role !== 'admin') throw new Error('Akses penganjur diperlukan.'); return json_(savePdca_(data)); }
    if (action === 'saveMonitoring') { if (role !== 'admin') throw new Error('Akses pentadbir diperlukan.'); return json_(saveMonitoring_(data)); }
    if (action === 'dashboard') { if (role !== 'admin') throw new Error('Akses pentadbir diperlukan.'); return json_(dashboard_()); }
    if (action === 'listInternal') return json_(listInternal_(role));
    throw new Error('Tindakan tidak dikenali.');
  } catch (err) {
    return json_({ok:false, error:String(err && err.message || err)});
  }
}

function login_(data) {
  var role = String(data.role || ''), pin = String(data.pin || ''), propName = role === 'organizer' ? 'ORGANIZER_PIN' : role === 'admin' ? 'ADMIN_PIN' : '';
  if (!propName) throw new Error('Peranan tidak sah.');
  var expected = PropertiesService.getScriptProperties().getProperty(propName);
  if (!expected) throw new Error('Kod akses belum ditetapkan oleh pentadbir sistem.');
  if (pin !== expected) throw new Error('Kod akses tidak betul.');
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('pdca_' + token, role, 21600);
  return {ok:true, token:token, role:role, expiresIn:21600};
}

function requireRole_(token) {
  if (!token) throw new Error('Sila log masuk semula.');
  var role = CacheService.getScriptCache().get('pdca_' + String(token));
  if (!role) throw new Error('Sesi tamat. Sila log masuk semula.');
  return role;
}

function submitEvaluation_(d) {
  requireText_(d.activityId, 'ID Aktiviti', 80);
  var activity = findActivity_(d.activityId);
  if (!activity) throw new Error('Aktiviti tidak dijumpai. Sila pilih aktiviti yang disenaraikan oleh penganjur.');
  var ratings = d.ratings || {}, keys = ['overall','organization','benefit'];
  keys.forEach(function(k) { var n = Number(ratings[k]); if (!Number.isInteger(n) || n < 1 || n > 5) throw new Error('Sila lengkapkan semua skor penilaian.'); });
  append_('Evaluations', [new Date(), clean_(d.activityId,80), JSON.stringify(ratings), clean_(d.suggestion,1200)]);
  return {ok:true, message:'Penilaian diterima.'};
}

function saveActivity_(d) {
  ['activityId','title','date'].forEach(function(k){requireText_(d[k],k,k==='title'?180:80);});
  var id=clean_(d.activityId,80);
  if(findActivity_(id)) throw new Error('ID aktiviti ini sudah digunakan. Pilih ID yang lain.');
  append_('Activities',[new Date(),id,clean_(d.title,180),clean_(d.date,30),clean_(d.organizer,120)]);
  return {ok:true};
}

function listActivities_() {
  var rows=rows_('Activities');
  return {ok:true,activities:rows.slice(-200).reverse().map(function(r){return {activityId:String(r[1]),title:String(r[2]),date:String(r[3])};})};
}

function findActivity_(id) {
  var rows=rows_('Activities'),needle=String(id||'').trim();
  for(var i=rows.length-1;i>=0;i--) if(String(rows[i][1])===needle) return {activityId:String(rows[i][1]),title:String(rows[i][2]),date:String(rows[i][3])};
  return null;
}

function savePdca_(d) {
  ['activityId','date','title','planNeed','objectives','implementation','actualResult','strengths','weaknesses','actionPlan','actionPic'].forEach(function(k) { requireText_(d[k], k, k === 'title' ? 180 : 1800); });
  if(!findActivity_(d.activityId)) throw new Error('Simpan aktiviti dalam senarai terlebih dahulu.');
  var row = [new Date(), clean_(d.activityId,80), clean_(d.date,30), clean_(d.title,180), clean_(d.organizer,120), clean_(d.pic,120), clean_(d.planNeed,1800), clean_(d.objectives,1800), clean_(d.target,1000), clean_(d.resources,1800), clean_(d.planEvidence,500), clean_(d.implementation,1800), clean_(d.variance,1500), numberOrBlank_(d.participantCount), clean_(d.doEvidence,500), clean_(d.actualResult,1800), clean_(d.strengths,1800), clean_(d.weaknesses,1800), clean_(d.feedbackSummary,1800), clean_(d.organizerReflection,1800), clean_(d.actionPlan,1800), clean_(d.actionPic,120), clean_(d.dueDate,30), clean_(d.actionStatus,50), clean_(d.actionEvidence,500)];
  append_('PDCA', row); return {ok:true};
}

function saveMonitoring_(d) {
  ['activityId','title','monitorDate','monitorName','strengths','weaknesses','recommendation'].forEach(function(k) { requireText_(d[k], k, 1800); });
  var ratings = d.ratings || {};
  for (var i=1;i<=6;i++) { var v=String(ratings['m'+i] || 'TB'); if (v !== 'TB' && !/^[1-4]$/.test(v)) throw new Error('Skor pemantauan tidak sah.'); }
  append_('Monitoring', [new Date(),clean_(d.activityId,80),clean_(d.title,180),clean_(d.monitorDate,30),clean_(d.phase,50),clean_(d.monitorName,120),clean_(d.evidenceUrl,500),ratings.m1||'TB',ratings.m2||'TB',ratings.m3||'TB',ratings.m4||'TB',ratings.m5||'TB',ratings.m6||'TB',clean_(d.strengths,1800),clean_(d.weaknesses,1800),clean_(d.recommendation,1800),clean_(d.followupReview,1800)]);
  return {ok:true};
}

function dashboard_() {
  var evalRows = rows_('Evaluations'), pdcaRows = rows_('PDCA'), aspects = {overall:0,organization:0,benefit:0}, counts = {overall:0,organization:0,benefit:0}, sum=0,total=0, open=0;
  evalRows.forEach(function(r) { var scores; try { scores=JSON.parse(r[2] || '{}'); } catch (_) { scores={}; } Object.keys(aspects).forEach(function(k) { var n=Number(scores[k]); if (n>=1 && n<=5) { aspects[k]+=n; counts[k]++; sum+=n; total++; } }); });
  pdcaRows.forEach(function(r) { var status=String(r[23]||'').toLowerCase(); if (status && status !== 'selesai' && status !== 'tidak dapat dilaksanakan') open++; });
  var labels={overall:'Keberkesanan keseluruhan',organization:'Pengurusan aktiviti',benefit:'Manfaat kepada peserta'}, by={};
  Object.keys(aspects).forEach(function(k){by[labels[k]]={average:counts[k]?Math.round(aspects[k]/counts[k]*100)/100:0,count:counts[k]};});
  return {ok:true,responses:evalRows.length,average:total?sum/total:0,actionsOpen:open,byAspect:by};
}

function listInternal_(role) {
  var p = rows_('PDCA'), m = role === 'admin' ? rows_('Monitoring') : [];
  return {ok:true,pdca:p.slice(-100).map(function(r){return {activityId:r[1],date:r[2],title:r[3],organizer:r[4],pic:r[5],actionPlan:r[20],actionPic:r[21],dueDate:r[22],actionStatus:r[23],actionEvidence:r[24]};}),monitoring:m.slice(-100).map(function(r){return {activityId:r[1],title:r[2],monitorDate:r[3],phase:r[4],monitorName:r[5],recommendation:r[15]};})};
}

function append_(name, row) {
  var id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (!id) throw new Error('Data belum disediakan. Jalankan setupSystem() dalam Apps Script.');
  var lock=LockService.getScriptLock(); lock.waitLock(20000);
  try { var sheet=SpreadsheetApp.openById(id).getSheetByName(name); if (!sheet) throw new Error('Tab data tiada: '+name); sheet.appendRow(row); }
  finally { lock.releaseLock(); }
}
function rows_(name) { var id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'); if(!id)throw new Error('Data belum disediakan.'); var s=SpreadsheetApp.openById(id).getSheetByName(name); if(!s||s.getLastRow()<2)return []; return s.getRange(2,1,s.getLastRow()-1,s.getLastColumn()).getValues(); }
function requireText_(v,label,max) { if (!String(v||'').trim()) throw new Error('Ruangan wajib belum diisi: '+label); if(String(v).length>max) throw new Error('Ruangan terlalu panjang: '+label); }
function clean_(v,max) { var s=String(v==null?'':v).trim().slice(0,max||2000); return /^[=+@]/.test(s) ? "'"+s : s; }
function numberOrBlank_(v) { if(v===''||v==null)return ''; var n=Number(v); if(!Number.isFinite(n)||n<0||n>1000000)throw new Error('Bilangan peserta tidak sah.'); return n; }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
