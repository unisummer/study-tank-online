/* =========================================================
   공부하는 탱크 — 온라인 (서버에서 열었을 때만 보임)
   1·2단계: 입장 · 멀티 기록(싱글과 따로) · 로비 · 방 · 채팅 · 반 코드
   3단계: 온라인 대전 (서버가 계산, 휴대폰은 보여 주기)
   ========================================================= */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const ON={token:null,name:null,ws:null,channel:'public',className:'',rooms:[],online:[],room:null,you:null,saveT:0,retry:0,classCode:''};
window.ONLINE=ON;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MAPNAME={random:'랜덤',hills:'언덕 평원',sky:'층층 하늘섬',canyon:'절벽 계곡',towers:'탑과 다리',scorched:'스코치드 협곡',donuts:'도넛 섬',sphinx:'스핑크스 계단',logbridge:'외나무다리',island:'구름 섬',grave:'비석 언덕',wisland:'웜즈 섬',wcave:'웜즈 동굴',cheese:'치즈 섬',wland:'웜즈 대지',flower:'꽃밭',rainbow:'무지개 다리'};
const DATANAME={phon:'음운의 변동',add1:'덧셈 (한 자리)',add2:'덧셈 (두 자리)',sub1:'뺄셈',gugu:'구구단',div1:'나눗셈',emath:'초등 복합 수학',pos:'품사',roma:'로마자 표기법',free:'자유 문제',eng:'고1 영단어'};
const QUICK=['안녕!','잘했어!','한 판 더!','문제 풀고 올게','준비됐어?','좋은 게임!'];

/* ---------- 화면 ---------- */
const css=`
.on-col{display:grid;grid-template-columns:1.6fr 1fr;gap:14px}
/* 포트리스식 대기실: 위 게임방, 아래 대화·상점, 오른쪽 접속자 */
.fl-wrap{max-width:1180px}.fl-btns{margin-top:8px;gap:6px}.fl-btns .btn{padding:8px 12px;font-size:14px}
.fl-set{margin-top:8px;background:rgba(15,27,45,.7);border-radius:12px;padding:8px 12px}.fl-set summary{cursor:pointer;font-weight:800}
.fl-grid{display:grid;grid-template-columns:1fr 230px;gap:12px;margin-top:10px}.fl-main{display:flex;flex-direction:column;gap:12px;min-width:0}
.fl-panel{background:linear-gradient(180deg,#1b4f7a,#163d62);border:3px solid #2b6d9e;border-radius:14px;padding:10px;box-shadow:inset 0 0 0 2px rgba(255,255,255,.06)}
.fl-h{font-weight:900;font-size:17px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;color:#e9f6ff}
.bigact{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}.bigact .btn{font-size:18px;font-weight:900;padding:14px 8px;border-radius:14px;min-height:56px;box-shadow:0 3px 0 rgba(0,0,0,.35)}.bigact .shopbig{background:#1fa64a;color:#fff;border:2px solid #8ff0a8}.bigact .quizbig{border:2px solid #ffd8a8}.bigact .one{grid-column:1/-1}
.fl-roomgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px;max-height:300px;overflow:auto}
.fl-room{background:#1f5f8f;border:2px solid #3f8cc4;border-radius:12px;padding:7px 10px;cursor:pointer;text-align:left;color:#fff;display:flex;flex-direction:column;gap:5px}
.fl-room .t{display:flex;gap:8px;align-items:baseline;font-weight:900;font-size:16px;overflow:hidden;white-space:nowrap}.fl-room .no{color:#ffe066;font-family:monospace;font-size:17px}
.fl-room .fbar{background:linear-gradient(180deg,#ffb020,#f08a00);border:2px solid #ffd77a;border-radius:8px;padding:3px 10px;display:flex;justify-content:space-between;font-weight:900;color:#fff;text-shadow:0 1px 0 #7a3d00;font-size:14px}
.fl-room.play .fbar{background:linear-gradient(180deg,#5f6b7a,#46505c);border-color:#8895a4}.fl-room .s{font-size:12px;color:#bfe3ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fl-room:not(.play):hover{border-color:#ffd43b}.fl-room.play{cursor:default;opacity:.85}
.fl-bottom{display:grid;grid-template-columns:1.3fr 1fr;gap:12px}.fl-bottom .on-chat{height:190px}
.fl-shop{display:flex;flex-direction:column;gap:5px;max-height:262px;overflow:auto}
.fl-shop .it{display:flex;align-items:center;gap:6px;background:#1f5f8f;border-radius:9px;padding:5px 8px;font-size:13px}.fl-shop .it b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fl-shop .it .hv{color:#bfe3ff;font-size:12px}
.fl-shop .it button{border:0;border-radius:8px;background:#2ecc71;color:#fff;font-weight:800;padding:4px 8px;font-size:12px;white-space:nowrap}.fl-shop .it button.no{background:#e67e22}
.fl-side{max-height:640px;overflow:auto}.fl-users{display:flex;flex-direction:column;gap:6px}
.fl-user{background:#2560a0;border:2px solid #4b8fd0;border-radius:10px;padding:6px 8px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:14px}.fl-user.me{border-color:#ffd43b}.fl-user .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fl-user .rm{font-size:11px;color:#ffd77a}
.fl-user .tb{font-size:10.5px;font-weight:900;padding:1px 5px;border-radius:6px;background:var(--tc);color:#fff;text-shadow:0 1px 1px #000;white-space:nowrap}
.fr-top{display:flex;align-items:center;gap:10px;background:linear-gradient(180deg,#1b4f7a,#163d62);border:3px solid #2b6d9e;border-radius:14px;padding:8px 12px}
.fr-no{background:#0f2a45;color:#ffe066;font-family:monospace;font-weight:900;font-size:20px;padding:2px 10px;border-radius:8px}
.fr-grid{grid-template-columns:1.55fr 1fr}.fr-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.fr-slots{display:flex;flex-direction:column;gap:5px}
.fr-row{display:grid;grid-template-columns:34px 14px minmax(110px,170px) 1fr;gap:6px;align-items:center;background:#1f5f8f;border:2px solid #2e75aa;border-radius:10px;padding:4px 6px;min-height:42px}
.fr-row.me{border-color:#ffd43b}.fr-row.empty{background:rgba(15,42,69,.55);border-style:dashed;border-color:#2d5c86}
.fr-ic{width:34px;height:34px;border-radius:8px;background:#0f2a45;display:flex;align-items:center;justify-content:center;font-size:20px}
.fr-lamp{width:12px;height:30px;border-radius:6px;background:#56636f;box-shadow:inset 0 0 0 2px rgba(255,255,255,.2)}.fr-lamp.on{background:linear-gradient(#7dff9b,#1fae4a)}.fr-lamp.host{background:linear-gradient(#ffe066,#f08a00)}
.fr-nm{min-width:0;font-weight:800;font-size:14px;line-height:1.15;overflow:hidden}.fr-nm .n{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fr-nm .st{font-size:11px;color:#bfe3ff;font-weight:600}
.fr-nm .on-tag{font-size:10px;padding:0 4px}
.fr-tb{display:grid;grid-template-columns:repeat(8,1fr);gap:3px}
.fr-tb button{border:0;border-radius:5px;background:#b8c4cf;color:#4a5866;font-weight:900;font-size:12px;padding:5px 0;cursor:pointer;min-width:0}
.fr-tb button.sel{background:var(--tc);color:#fff;text-shadow:0 1px 1px #000;box-shadow:0 0 0 2px #fff}
.fr-tb button:disabled{cursor:default}.fr-tb.off button{opacity:.35}.fr-tb.solo{display:flex;align-items:center;justify-content:center;color:#bfe3ff;font-size:12px}
.fr-tb .kick{display:none}
.fr-acts{display:flex;gap:4px;margin-top:3px}.fr-acts button{font-size:11px;padding:1px 6px}
.fr-teamhelp{margin:-2px 0 6px}
@media (max-width:640px){.fr-row{grid-template-columns:30px 10px 1fr;}.fr-tb{grid-column:1/-1}}
@media (min-width:901px){body:has(#cBoard:not(.hidden):not(.fold)) .fl-wrap{max-width:none;margin-left:12px;margin-right:250px}}
@media (max-width:900px){.fl-grid{grid-template-columns:1fr}.fl-side{max-height:200px}.fl-users{flex-direction:row;flex-wrap:wrap}.fl-user{flex:0 0 auto}}
@media (max-width:640px){.fl-roomgrid{grid-template-columns:1fr}.fl-bottom{grid-template-columns:1fr}}
@media (max-width:760px){.on-col{grid-template-columns:1fr}}
#onBoardWrap{position:fixed;inset:0;background:rgba(5,10,20,.7);z-index:60;display:flex;align-items:center;justify-content:center}#onBoardWrap.hidden{display:none}.on-board{background:#16243d;border-radius:16px;padding:14px;width:min(560px,94vw);max-height:86vh;overflow:auto;color:#fff}.on-board td{padding:4px 6px}
.on-room{background:#22365a;border-radius:14px;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:10px}
.on-room b{font-size:17px}.on-room .sub{font-size:13px}
.on-chat{height:220px;overflow:auto;background:#0f1b2d;border-radius:12px;padding:8px 10px;font-size:14px;line-height:1.5;touch-action:pan-y}
.on-chat .sys{color:#9cc3ff}.on-chat b{color:#ffd43b}
.on-slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.on-slot{background:#22365a;border-radius:12px;padding:10px;min-height:58px}
.on-slot.empty{background:transparent;border:2px dashed #2d4670;color:#7f97bd}
.on-slot.ready{outline:3px solid #22a559}
.on-slot.t0{border-left:6px solid #3fa7ff}.on-slot.t1{border-left:6px solid #ff5a5f}
.on-tag{font-size:12px;border-radius:8px;padding:1px 6px;background:rgba(255,255,255,.12);margin-left:4px}
#cBoard{position:fixed;top:10px;right:10px;width:230px;max-height:calc(100vh - 20px);overflow:auto;background:rgba(12,20,38,.94);border:2px solid #f5c542;border-radius:12px;z-index:40;color:#fff;font-size:13px;box-shadow:0 6px 20px rgba(0,0,0,.4)}
#cBoard .cb-head{display:flex;justify-content:space-between;align-items:center;padding:7px 10px;background:#f5c542;color:#2a1d00;position:sticky;top:0}
#cBoard .cb-fold{background:none;border:0;font-size:16px;cursor:pointer;color:#2a1d00}#cBoard.fold .cb-body{display:none}#cBoard.fold .cb-fold{transform:rotate(180deg)}
#cBoard .cb-body{padding:6px 8px}#cBoard .cb-row{display:flex;align-items:center;gap:6px;padding:3px 2px;border-bottom:1px solid rgba(255,255,255,.08)}
#cBoard .cb-row.me{background:rgba(245,197,66,.18);border-radius:6px}#cBoard .cb-rk{width:22px;text-align:right;font-weight:900;color:#f5c542}
#cBoard .cb-tier{font-size:11px;font-weight:800;padding:1px 5px;border-radius:6px;color:#fff;white-space:nowrap;text-shadow:0 1px 1px #000}
#cBoard .cb-nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#cBoard .cb-sc{font-weight:900;color:#7dffb1}
#cBoard .cb-note,#cBoard .cb-empty{font-size:11px;color:#9fb0cc;margin-top:5px;text-align:center}
@media (max-width:820px){#cBoard{width:180px;font-size:12px;top:6px;right:6px}#cBoard:not(.fold) .cb-body{max-height:45vh;overflow:auto}}
.on-badge{display:inline-block;background:#2b6de8;border-radius:8px;padding:2px 8px;font-weight:800;font-size:13px}
#onChoose{margin-top:14px}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const html=`
<div id="onChoose" class="card hidden">
  <div class="row" style="justify-content:space-between"><b>🌐 멀티 플레이 (친구들과 온라인)</b><button class="chip" id="bTitleBack2">← 처음으로</button></div>
  <div class="sub">친구들과 방을 만들어 대전해요. 온라인 골드·장비는 혼자 하기와 따로예요.</div>
  <label class="f"><span class="gnum">1</span>학번과 이름</label><input class="inp" id="onName" maxlength="12" placeholder="예: 10305김공부" autocomplete="off">
  <div class="guide"><span class="gnum">1</span>학번과 이름을 쓰세요. <small>예: 10305김공부 (띄어 쓰지 않아도 돼요)</small></div>
  <label class="f"><span class="gnum">2</span>내 비밀번호</label><input class="inp" id="onPw" type="password" maxlength="30" placeholder="숫자나 글자 4개 이상" autocomplete="off">
  <div class="guide warn"><span class="gnum">2</span>접속할 비밀번호를 넣어 주세요. <small>비밀번호를 잊으면 다시 접속할 수 없어요! 꼭 기억해 두세요.</small></div>
  <label class="f"><span class="gnum">3</span>반 코드</label><input class="inp" id="onClass" maxlength="8" placeholder="없으면 비워 두세요" autocomplete="off" style="text-transform:uppercase">
  <div class="guide"><span class="gnum">3</span>선생님이 알려 준 반 코드를 적어 주세요. <small>학급 활동이 아닌 경우에는 안 적어도 돼요. 반 코드를 적지 않으면 전체 공간에서 플레이하게 돼요.</small></div>
  <div class="row" style="margin-top:12px"><button class="btn big" id="onLogin" style="flex:1">온라인 입장</button></div>
  <div class="guide"><span class="gnum">4</span>다 적었으면 「온라인 입장」! <small>처음이면 이 이름으로 계정이 새로 만들어지고, 다음부터는 같은 이름·비밀번호로 들어와요.</small></div>
  <div class="sub" id="onMsg" style="margin-top:8px;min-height:20px"></div>
</div>
<div id="sOnLobby" class="screen hidden"><div class="wrap fl-wrap">
  <div class="fl-top">
    <div class="row" style="justify-content:space-between;align-items:flex-end">
      <div><h1 style="font-size:26px;margin:0">스터디 탱크 <span class="on-badge">온라인</span></h1><div class="sub" id="olWho"></div></div>
      <div style="text-align:right"><div class="goldtag" style="font-size:22px" id="olGold">0G</div><div class="sub" id="olRank"></div></div>
    </div>
    <div class="row fl-btns">
      <button class="btn green" id="olCreate">＋ 방 만들기</button>
      <button class="btn orange claimBtn hidden" id="olClaim"></button><button class="btn orange" id="olQuiz">📝 문제 풀고 골드</button><button class="btn" id="olVocab" style="background:#2f7fe0">📘 고1 영단어</button>
      <button class="btn" id="olUp">🔧 강화</button><button class="btn" id="olMake">✏️ 문제 만들기</button>
      <button class="btn ghost" id="olTut">❓ 처음 안내</button><button class="btn ghost" id="olOut">나가기</button>
    </div>
    <details class="fl-set"><summary>⚙ 문제 데이터 · 내 캐릭터 <span class="sub" id="olSetSum"></span></summary>
      <div style="margin-top:8px"><b>문제 데이터</b> <span class="sub">방에 들어가면 방장이 고른 문제로 바뀌어요</span><div id="olData" style="margin-top:8px"></div></div>
      <div style="margin-top:8px"><b>내 캐릭터</b> <span class="sub">대전에서 내가 탈 캐릭터</span><div class="chips" id="olSkin" style="margin-top:6px"></div></div>
    </details>
  </div>
  <div class="fl-grid">
    <div class="fl-main">
      <div class="fl-panel"><div class="fl-h">🎮 게임방 <span class="sub" id="olRoomN"></span></div><div id="olRooms" class="fl-roomgrid"></div></div>
      <div class="fl-bottom">
        <div class="fl-panel"><div class="fl-h">💬 대화보기</div><div class="on-chat" id="olChat"></div>
          <div class="chips" id="olQuick" style="margin-top:6px"></div>
          <div class="row" style="margin-top:6px;flex-wrap:nowrap"><input class="inp" id="olText" maxlength="120" placeholder="채팅 (고운 말!)"><button class="btn" id="olSend">보내기</button></div></div>
        <div class="fl-panel"><div class="fl-h">🛒 상점</div><div class="bigact"><button class="btn shopbig one" id="olShop">🛒 전체 상점 가기</button></div><div id="olMiniShop" class="fl-shop"></div></div>
      </div>
    </div>
    <div class="fl-panel fl-side"><div class="fl-h">👥 접속 <span class="sub" id="olCount"></span></div><div id="olUsers" class="fl-users"></div></div>
  </div>
</div></div>
<div id="sOnRoom" class="screen hidden"><div class="wrap fl-wrap">
  <div class="fr-top"><span class="fr-no" id="orNo">001</span><h2 id="orTitle" style="margin:0;flex:1">방</h2><span class="goldtag" id="orGold" style="font-size:18px">0G</span><button class="btn ghost" id="orLeave">방 나가기</button></div>
  <div class="fl-grid fr-grid">
    <div class="fl-main">
      <div class="fl-panel"><div class="fl-h">👥 자리 <span class="sub" id="orInfo"></span></div>
        <div class="fr-teamhelp sub" id="orTeamHelp"></div>
        <div id="orSlots" class="fr-slots"></div></div>
      <div class="fl-panel"><div class="fl-h">💬 방 채팅</div><div class="on-chat" id="orChat" style="height:150px"></div>
        <div class="chips" id="orQuick" style="margin-top:6px"></div>
        <div class="row" style="margin-top:6px;flex-wrap:nowrap"><input class="inp" id="orText" maxlength="120" placeholder="방 채팅"><button class="btn" id="orSend">보내기</button></div></div>
    </div>
    <div class="fr-side">
      <div class="fl-panel">
        <div class="go-row" style="margin:0"><button class="go-btn" id="orStart">▶ 게임 시작!</button><button class="go-btn ready" id="orReady">✋ 준비</button></div>
        <div class="sub" id="orReadyInfo" style="margin-top:6px;text-align:center"></div>
        <div class="sub" id="orMsg" style="min-height:16px;text-align:center"></div>
        <div class="row fl-btns" style="justify-content:center"><button class="btn hidden" id="orTeam">팀 바꾸기</button><button class="btn" id="orFill">🤖 빈자리 컴퓨터</button><button class="btn ghost" id="orClear">컴퓨터 빼기</button></div>
      </div>
      <div class="fl-panel"><div class="bigact" style="margin:0"><button class="btn shopbig" id="orShop">🛒 상점 가기</button><button class="btn orange quizbig" id="orQuiz">📝 문제 풀고 골드</button></div></div>
      <div class="fl-panel hidden" id="orHostSet"><div class="fl-h">⚙ 방 설정 (방장)</div>
        <div class="sub">대결 방식</div><div class="chips" id="orMode"></div>
        <div class="sub" style="margin-top:6px">인원</div><div class="chips" id="orMax"></div>
        <div class="sub" style="margin-top:6px">라운드 · 턴 시간</div><div class="row" style="gap:6px"><div class="chips" id="orRounds"></div><div class="chips" id="orTurn"></div></div>
        <details style="margin-top:6px"><summary class="sub" style="cursor:pointer">🗺 맵 · 📚 문제 데이터 바꾸기</summary>
          <div class="sub" style="margin-top:6px">맵</div><div class="chips" id="orMap"></div>
          <div class="sub" style="margin-top:6px">문제 데이터</div><div class="chips" id="orData"></div></details>
      </div>
      <div class="fl-panel"><div class="fl-h">🛒 바로 사기</div><div id="orMiniShop" class="fl-shop" style="max-height:230px"></div>
        <div class="row fl-btns" style="margin-top:8px">
          <button class="btn orange" id="orSupply">📝 보급 (3문제)</button><button class="btn orange claimBtn hidden" id="orClaim"></button>
          <button class="btn" id="orUp">🔧 강화</button><button class="btn" id="orVocab" style="background:#2f7fe0">📘 영단어</button><button class="btn ghost" id="orTut">❓ 안내</button></div></div>
    </div>
  </div>
</div></div>`;
document.body.insertAdjacentHTML('beforeend',html);
$('#singleCard').after($('#onChoose'));$('#bTitleBack2').onclick=()=>showTitle();

/* ---------- 서버에서 열렸는지 확인 ---------- */
fetch('/healthz',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.ok){window.ONLINE_AVAILABLE=true;const last=localStorageGet('gt_on_last');if(last)$('#onName').value=last}}).catch(()=>{});
function localStorageGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function localStorageSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}

/* ---------- 입장 ---------- */
const ERR={name:'이름은 2~12글자(한글·영어·숫자)로 써 주세요.',reserved:'그 이름은 쓸 수 없어요.',pw_format:'비밀번호는 4글자 이상으로 정해 주세요.',pw:'비밀번호가 달라요.',locked:'여러 번 틀려서 잠깐 잠겼어요. 조금 뒤에 다시 해 주세요.'};
$('#onLogin').onclick=async()=>{
  const name=$('#onName').value.trim(),pw=$('#onPw').value,code=$('#onClass').value.trim().toUpperCase();const msg=$('#onMsg');msg.textContent='서버에 연결하는 중… (처음엔 1분쯤 걸릴 수 있어요)';
  try{
    if(code){const r=await fetch('/api/class',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});if(!r.ok){msg.textContent='반 코드가 맞지 않거나 닫혀 있어요.';return}}
    const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,pw})});const j=await r.json();
    if(!r.ok){msg.textContent=(ERR[j.err]||'입장하지 못했어요.')+(j.left!==undefined?` (남은 기회 ${j.left}번)`:'');return}
    ON.token=j.token;ON.name=j.name;ON.classCode=code;localStorageSet('gt_on_last',j.name);
    // 온라인 기록 불러오기 (혼자 하기 기록과 따로)
    const d=await (await fetch('/api/multi',{headers:{Authorization:'Bearer '+ON.token}})).json();
    enterOnline(j.name,d.data,j.isNew);$('#onPw').value='';msg.textContent='';
  }catch(e){msg.textContent='서버에 연결하지 못했어요. 잠시 뒤 다시 눌러 주세요.'}
};
$('#onPw').addEventListener('keydown',e=>{if(e.key==='Enter')$('#onLogin').click()});

/* ---------- 혼자 하기 함수들을 온라인용으로 감싸기 ---------- */
const saveLocal=window.saveNow, openLobbyLocal=window.openLobby;
function enterOnline(name,data,isNew){
  window.ONLINE_MODE=true;me=name;
  D=merge(DEFAULT_DATA(),data||{});if(!data){D.gold=300}
  saveNow=function(){if(!window.ONLINE_MODE)return saveLocal();clearTimeout(ON.saveT);ON.saveT=setTimeout(pushSave,800)};
  openLobby=function(){if(!window.ONLINE_MODE)return openLobbyLocal();showOnLobby()};
  if(isNew)toast(`${name}님, 온라인에 오신 걸 환영해요! 300G를 드려요`,2600);
  saveNow();connect();showOnLobby();
}
async function pushSave(){try{await fetch('/api/multi',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+ON.token},body:JSON.stringify({data:D})})}catch(e){}}
function leaveOnline(){window.ONLINE_MODE=false;try{const v=JSON.parse(localStorage.getItem('gt_grades')||'null');setVisGrades(Array.isArray(v)?v:null,false)}catch(e){setVisGrades(null,false)}try{ON.ws&&ON.ws.close()}catch(e){}ON.ws=null;ON.token=null;me=null;D=null;saveNow=saveLocal;openLobby=openLobbyLocal;showScreen('#sLogin');renderLogin()}

/* ---------- 연결 ---------- */
function connect(){
  const proto=location.protocol==='https:'?'wss':'ws';
  const ws=new WebSocket(`${proto}://${location.host}/ws?token=${ON.token}`+(ON.classCode?`&class=${ON.classCode}`:''));ON.ws=ws;
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(_){return}onMsg(m)};
  ws.onclose=()=>{if(ON.ws!==ws||!window.ONLINE_MODE)return;ON.ws=null;toast('연결이 끊겼어요. 다시 연결할게요…',2000);setTimeout(()=>{if(window.ONLINE_MODE&&!ON.ws)connect()},Math.min(8000,1500*(++ON.retry)))};
  ws.onopen=()=>{ON.retry=0};
}
function send(o){if(ON.ws&&ON.ws.readyState===1)ON.ws.send(JSON.stringify(o))}
setInterval(()=>send({t:'ping'}),25000);
function onMsg(m){
  switch(m.t){
    case 'my_tier':if(ON.you){ON.you.tier=m.tier;renderLobbyOn()}break;
    case 'rank':showBoard(m);break;
    case 'cboard':ON.cboard=m;renderCBoard();break;
    case 'grades':setVisGrades(m.grades,false);toast('선생님이 고를 수 있는 문제 범위를 바꿨어요',2200);if(ON.room)renderRoom();break;
    case 'hello':if(m.grades)setVisGrades(m.grades,false);ON.you=m.you;ON.channel=m.channel;ON.className=m.className;ON.rooms=m.rooms;ON.online=m.online;$('#olChat').innerHTML='';m.chat.forEach(c=>addChat('#olChat',c));if(m.chatOff)addSys('#olChat','지금은 선생님이 채팅을 꺼 두었어요.');renderLobbyOn();break;
    case 'rooms':ON.rooms=m.rooms;ON.online=m.online;renderLobbyOn();break;
    case 'room':{const was=ON.room;ON.room=m.room;const newRoom=!was||was.id!==m.room.id;if(newRoom){$('#orChat').innerHTML=''}
      // 방 정보가 바뀔 때마다 방 화면으로 끌어오지 않음 — 상점·강화·영단어·문제 만들기·설정에 있는 사람은 그대로 둠 (8명 이상이면 방 소식이 잦음)
      if(!(G&&G.online)&&(newRoom||(m.room.state==='wait'&&(was.state!=='wait'||!inRoomSide()))))showRoom();renderRoom();break}
    case 'left':ON.room=null;if(m.why)toast(m.why);showOnLobby();break;
    case 'chat':addChat(m.scope==='room'?'#orChat':'#olChat',m);break;
    case 'sys':addSys(ON.room?'#orChat':'#olChat',m.text);break;
    case 'err':toast(m.text,2200);$('#orMsg').textContent=m.text;break;
    case 'start':onStart(m);break;
    default:if(m.t&&m.t.startsWith('b_')&&window.__onBattle)window.__onBattle(m);break;
    case 'dup':toast('다른 창에서 같은 이름으로 들어와서 이 창은 연결을 끊어요.',3000);ON.ws=null;break;
    case 'auth_fail':toast('다시 입장해 주세요.');leaveOnline();break;
    case 'class_fail':toast('반 코드가 닫혔어요. 다시 입장해 주세요.',3000);leaveOnline();break;
  }
}
function addChat(box,c){if(c&&c.n&&c.n!==me)sfx('chat');const el=$(box);const d=document.createElement('div');d.innerHTML=`<b>${esc(c.n)}</b> ${esc(c.text)}`;el.appendChild(d);el.scrollTop=el.scrollHeight;while(el.children.length>80)el.firstChild.remove()}
function addSys(box,t){const el=$(box);const d=document.createElement('div');d.className='sys';d.textContent='· '+t;el.appendChild(d);el.scrollTop=el.scrollHeight}

/* ---------- 로비 ---------- */
function showOnLobby(){if(ON.room){showRoom();return}showScreen('#sOnLobby');$('#sOnLobby').classList.remove('hidden');renderLobbyOn();setTimeout(()=>{if(!$('#sOnLobby').classList.contains('hidden'))tutMaybe('olobby')},1800)}
['#sOnLobby','#sOnRoom'].forEach(id=>SCREENS.push(id));
// ── 우리 반 플레이 점수 순위표 (반 코드로 들어왔을 때만, 화면 오른쪽 위)
function renderCBoard(){let el=$('#cBoard');const show=ON.channel&&ON.channel.startsWith('class:')&&ON.cboard&&!(G&&G.online)&&(!$('#sOnLobby').classList.contains('hidden')||!$('#sOnRoom').classList.contains('hidden'));
  if(!show){if(el)el.classList.add('hidden');return}
  if(!el){el=document.createElement('div');el.id='cBoard';document.body.appendChild(el);el.onclick=e=>{if(e.target.closest('.cb-fold'))el.classList.toggle('fold')}}
  el.classList.remove('hidden');const m=ON.cboard;
  const rows=m.list.length?m.list.map(o=>`<div class="cb-row${o.me?' me':''}"><span class="cb-rk">${o.rank}</span><span class="cb-tier" style="background:${o.color}">${esc(o.tier)}</span><span class="cb-nm">${esc(o.player)}</span><span class="cb-sc">${o.score}</span></div>`).join(''):'<div class="cb-empty">아직 경기 기록이 없어요.<br>한 판 하면 순위가 생겨요!</div>';
  const mine=m.me?(m.me.rank>15?`<div class="cb-row me"><span class="cb-rk">${m.me.rank}</span><span class="cb-tier" style="background:#556">?</span><span class="cb-nm">나</span><span class="cb-sc">${m.me.score}</span></div><div class="cb-note">16위부터는 순위·계급이 나에게만 보여요</div>`:''):'<div class="cb-note">나는 아직 기록이 없어요</div>';
  el.innerHTML=`<div class="cb-head"><b>🏆 우리 반 플레이 점수</b><button class="cb-fold" title="접기/펴기">▾</button></div><div class="cb-body">${rows}${mine}<div class="cb-note">참여 ${m.of}명 · 점수 = 참여+승리+피해+처치+골드+승률</div></div>`}
setInterval(renderCBoard,1500);
function renderLobbyOn(){if(!D)return;fixDataChoice();if($('#olSkin'))renderSkinChips($('#olSkin'));if($('#olData'))renderDataPicker($('#olData'),D.set.data,v=>{D.set.data=v;saveNow();renderLobbyOn()},false);
  const ri=rankOf(D.honor);
  $('#olWho').innerHTML=`<b>${esc(me)}</b> 님 · ${ON.className?`<span class="on-badge">${esc(ON.className)} 학급 모임방</span>`:'모두의 로비'}`;
  $('#olGold').textContent=D.gold+'G';const T=ON.you&&ON.you.tier;$('#olRank').innerHTML=T?`${tierBadge(T)} `+(T.rank?`${T.of}명 중 ${T.rank}등 · ${T.r}점 · <u>순위표</u>`:`첫 판을 하면 티어가 생겨요 · <u>순위표</u>`):'';void ri;
  // 게임방: 포트리스처럼 2줄 카드 — 번호·방 이름 / 대기 중·게임 중 띠 + 인원
  const box=$('#olRooms');box.innerHTML='';$('#olRoomN').textContent=ON.rooms.length?`${ON.rooms.length}개`:'';
  if(!ON.rooms.length)box.innerHTML='<div class="sub" style="grid-column:1/-1">아직 방이 없어요. ‘＋ 방 만들기’를 눌러 보세요!</div>';
  ON.rooms.forEach(r=>{const d=document.createElement('button');const play=r.state!=='wait';d.className='fl-room'+(play?' play':'');
    d.innerHTML=`<div class="t"><span class="no">${String(r.id).padStart(3,'0')}</span><span>${esc(r.name)}</span></div>
      <div class="fbar"><span>${play?'⚔ 게임 중':'✋ 대기 중'}</span><span>${r.n+(r.ai||0)} / ${r.max}</span></div>
      <div class="s">${r.mode==='team'?'팀전':'개인전'} · ${MAPNAME[r.map]||''} · ${DATANAME[r.data]||''}${r.ai?` · 컴퓨터 ${r.ai}`:''}</div>`;
    d.onclick=()=>{if(!play)send({t:'join',id:r.id})};box.appendChild(d)});
  // 접속자: 오른쪽 세로 목록 (티어 배지 + 이름, 방에 있으면 표시)
  $('#olCount').textContent=`${ON.online.length}명`;const ub=$('#olUsers');ub.innerHTML='';
  ON.online.forEach(u=>{const d=document.createElement('div');d.className='fl-user'+(u.name===ON.name?' me':'');const T=u.tier;
    d.innerHTML=`${T?`<span class="tb" style="--tc:${T.color}">${esc(T.short||'?')}</span>`:''}<span class="nm">${esc(u.name)}</span>${u.room?'<span class="rm">방</span>':''}`;ub.appendChild(d)});
  renderMiniShop();
  const ss=$('#olSetSum');if(ss)ss.textContent=`· ${DATANAME[D.set.data]||''}`;
}
// 대기실 작은 상점: 포탄·아이템을 한 줄씩, 바로 사기
function renderMiniShop(){['#olMiniShop','#orMiniShop'].forEach(renderMiniShopIn)}
function renderMiniShopIn(sel){const box=$(sel);if(!box||!D)return;box.innerHTML='';
  const row=(name,have,price,buy)=>{const d=document.createElement('div');d.className='it';const can=D.gold>=price;d.innerHTML=`<b>${name}</b><span class="hv">${have}</span>`;const b=document.createElement('button');b.className=can?'':'no';b.textContent=can?`${price}G`:'골드 부족';
    b.onclick=()=>{if(D.gold>=price){D.gold-=price;buy();saveNow();sfx('coin');$('#olGold').textContent=D.gold+'G';if($('#orGold'))$('#orGold').textContent=D.gold+'G';renderMiniShop()}else openQuiz({title:'골드 채우기',earn:true})};d.appendChild(b);box.appendChild(d)};
  WORDER.filter(k=>k!=='basic'&&!WEAPONS[k].hidden&&WEAPONS[k].price).forEach(k=>{const W=WEAPONS[k];row(`${ICO(k,22)||SLOT_IC[k]||'💣'} ${W.name} ×${W.pack}`,`${D.ammo[k]||0}발`,W.price,()=>{D.ammo[k]=(D.ammo[k]||0)+W.pack})});
  IORDER.forEach(k=>{const I=ITEMS[k];row(`${ICO(k,22)||SLOT_IC[k]||'🧰'} ${I.name}`,`${D.items[k]||0}개`,I.price,()=>{D.items[k]=(D.items[k]||0)+1})})}
function quick(box,scope){const el=$(box);el.innerHTML='';QUICK.forEach(q=>{const b=document.createElement('button');b.className='chip';b.textContent=q;b.onclick=()=>send({t:'chat',text:q,scope});el.appendChild(b)})}
quick('#olQuick','lobby');quick('#orQuick','room');
function chatSend(inp,scope){const v=$(inp).value.trim();if(!v)return;send({t:'chat',text:v,scope});$(inp).value=''}
$('#olSend').onclick=()=>chatSend('#olText','lobby');$('#olText').addEventListener('keydown',e=>{if(e.key==='Enter')chatSend('#olText','lobby')});
$('#orSend').onclick=()=>chatSend('#orText','room');$('#orText').addEventListener('keydown',e=>{if(e.key==='Enter')chatSend('#orText','room')});
$('#olCreate').onclick=()=>{fixDataChoice();send({t:'create',name:`${me}의 방`,max:4,mode:'solo',map:'random',rounds:3,data:D.set.data||'phon',turn:20})};
$('#olQuiz').onclick=()=>openQuiz({title:'문제 풀고 골드 받기',earn:true});
$('#olVocab').onclick=()=>openVocab('#sOnLobby');
// 방 안에서 상점·강화·문제 풀기 (방을 나가지 않음). 준비한 상태로 가면 준비가 풀림 → 다 사고 다시 준비
function roomUnready(){const r=ON.room;if(!r)return;const m=r.slots.find(s=>s.uid===ON.you.id);if(m&&m.ready&&r.host!==ON.you.id){send({t:'ready',v:false});toast('준비가 풀렸어요. 다 끝나면 다시 「준비」를 눌러요',2400)}}
$('#orShop').onclick=()=>{roomUnready();shopBack='#sOnRoom';openShop()};
$('#orUp').onclick=()=>{roomUnready();showScreen('#sUpgrade');renderUpgrade()};
$('#orQuiz').onclick=()=>openQuiz({title:'문제 풀고 골드 받기',earn:true});
$('#orVocab').onclick=()=>openVocab('#sOnRoom');
$('#olTut').onclick=()=>tutMaybe('olobby',true);$('#orTut').onclick=()=>tutMaybe('room',true);
$('#olShop').onclick=()=>{shopBack='#sOnLobby';openShop()};
$('#olUp').onclick=()=>{showScreen('#sUpgrade');renderUpgrade()};
$('#olMake').onclick=()=>{makeMode='screen';mkSet=D.set.data;showScreen('#sMake');renderMake()};
$('#olOut').onclick=()=>leaveOnline();
// 상점에서 돌아올 때
const shBack=$('#shBack').onclick;$('#shBack').onclick=()=>{if(shopBack==='#battle')return shBack();if(window.ONLINE_MODE&&shopBack==='#sRound'){shopLeftRound();return shBack()}if(window.ONLINE_MODE){if(ON.room)showRoom();else showOnLobby();return}shBack()};
// 골드 표시 갱신에 온라인 로비도 포함
const rgv=window.refreshGoldViews;refreshGoldViews=function(){rgv();if(window.ONLINE_MODE&&D){$('#olGold').textContent=D.gold+'G';if($('#orGold'))$('#orGold').textContent=D.gold+'G';renderMiniShop()}};

/* ---------- 방 ---------- */
function inRoomSide(){return ['#sShop','#sUpgrade','#sMake','#sVocab','#sSettings'].some(id=>{const e=$(id);return e&&!e.classList.contains('hidden')})}
function showRoom(){hideAllScreens();$('#sOnRoom').classList.remove('hidden');setTimeout(()=>{if(ON.room&&!$('#sOnRoom').classList.contains('hidden'))tutMaybe('room')},500)}
function chipsTo(box,items,cur,cb,enabled){const el=$(box);el.innerHTML='';items.forEach(([v,l])=>{const b=document.createElement('button');b.className='chip'+(String(v)===String(cur)?' on':'');b.textContent=l;b.disabled=!enabled;b.onclick=()=>cb(v);el.appendChild(b)})}
function renderRoom(){const r=ON.room;if(!r)return;if(r.data&&DATASETS[r.data]&&D&&D.set.data!==r.data){D.set.data=r.data;saveNow()}const host=r.host===ON.you.id;const mine=r.slots.find(s=>s.uid===ON.you.id);
  $('#orTitle').textContent=r.name;
  $('#orInfo').innerHTML=`${r.mode==='team'?'팀전 '+teamSplit(r.slots):'개인전'} · 맵 ${MAPNAME[r.map]} · 라운드 ${r.rounds} · 턴 ${r.turn}초 · 문제 ${DATANAME[r.data]} · ${r.slots.length}/${r.max}명`+(r.state==='playing'?' · <b>대전 중</b>':'');
  $('#orHostSet').classList.toggle('hidden',!host||r.state!=='wait');
  if(host){chipsTo('#orMode',[['solo','개인전'],['team','팀전']],r.mode,v=>send({t:'set',mode:v}),true);
    chipsTo('#orMax',[2,3,4,5,6,7,8].map(n=>[n,n+'명']),r.max,v=>send({t:'set',max:v}),true);
    chipsTo('#orRounds',[[1,'1'],[3,'3'],[5,'5']],r.rounds,v=>send({t:'set',rounds:v}),true);
    chipsTo('#orTurn',[[15,'15초'],[20,'20초'],[30,'30초']],r.turn,v=>send({t:'set',turn:v}),true);
    chipsTo('#orMap',Object.keys(MAPNAME).map(k=>[k,MAPNAME[k]]),r.map,v=>send({t:'set',map:v}),true);
    chipsTo('#orData',Object.keys(DATANAME).filter(k=>dataAllowed(k)).sort((x,y)=>{const o={elem:0,mid:1,high:2,all:3};return o[(DATASETS[x]||{}).grade||'all']-o[(DATASETS[y]||{}).grade||'all']}).map(k=>[k,(DATASETS[k]&&DATASETS[k].grade!=='all'?GRADES[DATASETS[k].grade].split(' ')[1]+' · ':'')+DATANAME[k]]),r.data,v=>send({t:'set',data:v}),true)}
  // 포트리스2식 자리 목록: 아이콘 · 준비등 · 이름 · 팀 막대(A~H)
  const box=$('#orSlots');box.innerHTML='';const team=r.mode==='team',wait=r.state==='wait';
  $('#orTeamHelp').innerHTML=team?'팀 글자(A~H)를 눌러 팀을 골라요. 같은 글자끼리 한 팀! 예) 잘하는 친구 1명 vs 2명 팀 → <b>2:1:1:1</b>도 돼요'+(host?' · 방장은 컴퓨터 자리 팀도 바꿀 수 있어요':''):'개인전: 모두가 서로 적이에요. 팀을 나누려면 방장이 ‘팀전’을 고르세요.';
  for(let i=0;i<Math.max(r.max,r.slots.length);i++){const s=r.slots[i];const d=document.createElement('div');
    if(!s){d.className='fr-row empty';d.innerHTML='<div class="fr-ic"></div><div class="fr-lamp"></div><div class="fr-nm sub">빈자리</div><div></div>';box.appendChild(d);continue}
    const isMe=s.uid===ON.you.id&&!s.ai,isHost=s.uid===r.host;d.className='fr-row'+(isMe?' me':'');
    const lamp=isHost?'host':(s.ai||s.ready?'on':'');
    d.innerHTML=`<div class="fr-ic">${s.ai?'🤖':isHost?'👑':'🙂'}</div><div class="fr-lamp ${lamp}" title="${isHost?'방장':s.ready?'준비 완료':'기다리는 중'}"></div>
      <div class="fr-nm"><span class="n">${s.tier&&!s.ai?tierBadge(s.tier)+' ':''}${esc(s.name)}</span><span class="st">${s.ai?'컴퓨터':isHost?'방장':s.ready?'준비 완료':'기다리는 중'}${s.away?' · 연결 끊김':''}</span></div>`;
    const tb=document.createElement('div');
    if(team){tb.className='fr-tb';const can=wait&&(isMe||(host&&s.ai));
      for(let k=0;k<8;k++){const bt=document.createElement('button');bt.textContent='ABCDEFGH'[k];bt.style.setProperty('--tc',OTC[k]);if(s.team===k)bt.className='sel';bt.disabled=!can;bt.title=can?`${'ABCDEFGH'[k]}팀으로`:'';
        bt.onclick=()=>send(s.ai?{t:'team',team:k,slot:i}:{t:'team',team:k});tb.appendChild(bt)}
      if(!can)tb.classList.add('off')}
    else{tb.className='fr-tb solo';tb.textContent='개인전 · 모두가 상대'}
    d.appendChild(tb);
    if(host&&!s.ai&&!isMe&&wait){const ac=document.createElement('div');ac.className='fr-acts';const k=document.createElement('button');k.className='chip';k.textContent='내보내기';k.onclick=()=>send({t:'kick',uid:s.uid});const h=document.createElement('button');h.className='chip';h.textContent='👑 방장 넘기기';h.onclick=()=>{if(confirm(s.name+' 님에게 방장을 넘길까요?'))send({t:'host',uid:s.uid})};ac.append(k,h);d.querySelector('.fr-nm').appendChild(ac)}
    box.appendChild(d)}
  $('#orNo').textContent=String(r.id).padStart(3,'0');if($('#orGold'))$('#orGold').textContent=D.gold+'G';renderMiniShop();
  const rd=$('#orReady');rd.classList.toggle('hidden',host);rd.textContent=mine&&mine.ready?'✅ 준비 완료 (누르면 취소)':'✋ 준비하기';rd.classList.toggle('done',!!(mine&&mine.ready));{const others=r.slots.filter(s=>!s.ai&&s.uid!==r.host),rn=others.filter(s=>s.ready).length;const ri=$('#orReadyInfo');if(ri)ri.innerHTML=r.state!=='wait'?'':(others.length?`준비 ${rn} / ${others.length}명`+(host?(rn===others.length?' · <b style="color:#5be38a">모두 준비 완료! 시작할 수 있어요</b>':' · 모두 준비하면 시작할 수 있어요'):(mine&&mine.ready?' · 방장이 시작하기를 기다려요':' · 상점·문제 풀기를 마치면 「준비」를 눌러요')):'')}
  $('#orTeam').classList.toggle('hidden',r.mode!=='team');
  ['#orFill','#orClear','#orStart'].forEach(b=>$(b).classList.toggle('hidden',!host));{const others=r.slots.filter(s=>!s.ai&&s.uid!==r.host);const all=others.every(s=>s.ready)&&r.slots.length>=2;$('#orStart').classList.toggle('wait',!all);$('#orStart').textContent=all?'▶ 게임 시작!':(r.slots.length<2?'▶ 게임 시작 (2명 이상 필요)':'▶ 게임 시작 (준비 기다리는 중)')}
  $('#orStart').disabled=r.state!=='wait';$('#orMsg').textContent=r.state==='playing'?'대전 중이에요.':'';
}
$('#orReady').onclick=()=>{const m=ON.room&&ON.room.slots.find(s=>s.uid===ON.you.id);send({t:'ready',v:!(m&&m.ready)})};
$('#orTeam').onclick=()=>{const m=ON.room&&ON.room.slots.find(s=>s.uid===ON.you.id);send({t:'team',team:m?(m.team+1)%8:0})};
// 팀 A~H: 색과 이름
const OTC=['#3fa7ff','#ff5a5f','#3ccf6e','#ffd43b','#a77bff','#ff9a2e','#2ee6d6','#ff6fc8'];
const OTN=k=>`${'ABCDEFGH'[k]||'?'}팀`;const OTI=k=>`<b style="color:${OTC[k]}">${'ABCDEFGH'[k]||'?'}</b>`;
function teamSplit(sl){const c={};sl.forEach(s=>c[s.team]=(c[s.team]||0)+1);return '('+Object.keys(c).sort().map(k=>`${OTI(+k)}${c[k]}`).join(' : ')+')'}
$('#orFill').onclick=()=>send({t:'fill_ai'});$('#orClear').onclick=()=>send({t:'clear_ai'});
$('#orStart').onclick=()=>send({t:'start'});
$('#orLeave').onclick=()=>send({t:'leave'});
$('#orSupply').onclick=()=>openQuiz({title:'보급 받기',goal:3,earn:false,onDone:()=>{D.items.repairS++;D.items.scope++;saveNow();toast('보급 완료! 수리 키트 소 +1, 조준경 +1')}});

/* =========================================================
   3단계: 온라인 대전 — 서버가 계산한 결과를 받아 그대로 보여 준다
   ========================================================= */
const TE=window.TankEngine;
const BT={pmap:new Map(),play:null,lastPos:0,posKey:'',fell:false,aiAim:null,myI:-1};
const NAMEW=k=>(WEAPONS[k]||WEAPONS.basic).name;
function sendLoadout(){if(!D)return;send({t:'loadout',up:{armor:D.up.armor|0,barrel:D.up.barrel|0,engine:D.up.engine|0},startShield:(D.items.startShield||0)>0,startSh:(BT.sentSh=pickStartSh())?STARTSH[BT.sentSh]:'',startBoat:(D.items.startBoat||0)>0,skin:D.skin||'tank'})} /* 시작 방어막 슬롯 + 시작 구명정 */
window.onSkinChange=()=>{if(ON.room)sendLoadout()};
function onStart(m){addSys('#orChat','대전 시작! 맵을 만드는 중…');const r=m.room||ON.room;BT.eng=!!(r&&r.data==='eng');
  if(BT.eng){D.gold=Math.max(0,D.gold-ENG_FEE);saveNow();toast(`📘 영단어 버전: 참가비 ${ENG_FEE}G를 냈어요. 보상은 경기가 끝나고 영단어 ${ENG_CLAIM}문제로 받아요`,3200)}else toast('대전 시작!',1500)}

// 서버와 같은 맵을 만들고, 혼자 하기와 같은 색으로 칠한다
function buildTerrain(world){
  WW=world.WW;WH=world.WH;solid=world.solid;bedrockY=world.bedrockY;mapKind=world.kind;valleys=world.valleys;theme=THEMES[world.themeIdx%THEMES.length];
  const R=TE.rng(world.seed+7);hillSeed=[R()*6,R()*6,R()*6];
  terrain=document.createElement('canvas');terrain.width=WW;terrain.height=WH;tctx=terrain.getContext('2d');TERRMAT=world.mat;watchTerrain();
  const img=tctx.createImageData(WW,WH),d=img.data,mat=world.mat,th=theme;
  const c1=hexRgb(th.d1),c2=hexRgb(th.d2),ct=hexRgb(th.top),st=[126,130,142],wd=[156,108,62];
  for(let x=0;x<WW;x++){let depth=-1;
    for(let y=0;y<WH;y++){const i=y*WW+x,j=i*4,m=mat[i];
      if(m){depth=depth<0?0:depth+1;const nz=((x*73856093^y*19349663)>>>0)%23-11;let col;
        if(m>=4){col=exCol(m,x,y,depth,nz)}
        else if(m===3){col=wd;const dark=(x%64<2)||depth>=17;col=[col[0]-(dark?35:0)+nz,col[1]-(dark?30:0)+nz,col[2]-(dark?20:0)+nz];if(depth<4)col=[ct[0],ct[1],ct[2]]}
        else if(m===2){const row=Math.floor(y/26);const mortar=(y%26<2)||((x+(row%2)*24)%48<2);col=mortar?[90,92,102]:[st[0]+nz,st[1]+nz,st[2]+nz]}
        else{const t=y/WH;col=[c1[0]+(c2[0]-c1[0])*t+nz,c1[1]+(c2[1]-c1[1])*t+nz,c1[2]+(c2[2]-c1[2])*t+nz];if(depth<7)col=ct}
        d[j]=col[0];d[j+1]=col[1];d[j+2]=col[2];d[j+3]=255}
      else depth=-1}}
  tctx.putImageData(img,0,0);miniDirty=true;WEAPONS.nuke.r=world.nukeR;
}
function mkTank(v,players){const p=players[v.i]||(players[v.i]={name:v.name,points:0,kills:0,dmg:0,isAI:v.isAI});
  return {i:v.i,uid:v.uid,p,team:v.team,name:v.name,color:v.color,isAI:v.isAI,x:v.x,y:v.y,vx:0,vy:0,air:false,peak:v.y,hp:v.hp,hpMax:v.hpMax,alive:v.alive,angle:v.angle,
    dmgMul:v.dmgMul,fuelMax:v.fuelMax,fuel:0,shield:v.shield,mshield:v.mshield||0,rainbow:v.rainbow,chute:v.chute,boat:!!v.boat,buried:!!v.buried,spider:v.spider,rot:v.rot||0,roundKills:v.roundKills||0,tier:v.tier||null,skin:v.skin||'tank',lastHit:null,deathOrder:0,tx:v.x,ty:v.y}}
function setFromView(t,v){Object.assign(t,{x:v.x,y:v.y,tx:v.x,ty:v.y,hp:v.hp,alive:v.alive,shield:v.shield,mshield:v.mshield||0,rainbow:v.rainbow,chute:v.chute,boat:!!v.boat,buried:!!v.buried,spider:v.spider,rot:v.rot||0,isAI:v.isAI,frozen:v.frozen||0});if(t!==G.me||G.cur!==G.me)t.angle=v.angle;t.vx=0;t.vy=0;t.air=false}

function onRound(info){
  BT.eng=!!(ON.room&&ON.room.data==='eng');
  if(info.round===1)setTimeout(()=>{if(G&&G.online)tutMaybe('battle')},900);
  if(typeof QZ!=='undefined'&&QZ)closeQuiz();
  const world=TE.genWorld(info.seed,info.mapArg,info.tanks.length);buildTerrain(world);
  const players=G&&G.online&&G.players?G.players:[];
  G={online:true,players,round:info.round,totalRounds:info.total,teamMode:info.teamMode,teamWins:info.teamWins.slice(),matchGold:G&&G.online?G.matchGold:0,
    proj:[],delayed:[],crates:info.crates.map(c=>({id:c.id,x:c.x,y:c.y,ty:c.y,landed:true})),parts:[],texts:[],ghost:null,state:'wait',turn:-1,cycle:1,
    roundGold:{},roundGoldTotal:0,doubled:false,weapon:'basic',shake:0,flash:0,panHold:0,timer:0,wind:0,turnSec:info.turnSec,twisters:info.tw||[],env:info.env||{list:[],water:null}};
  G.tanks=info.tanks.map(v=>mkTank(v,players));
  BT.myI=G.tanks.findIndex(t=>t.uid===ON.you.id);G.me=G.tanks[BT.myI]||G.tanks[0];G.cur=null;BT.pmap.clear();BT.play=null;BT.fell=false;BT.aiAim=null;
  document.body.classList.add('battle');hideAllScreens();$('#hud').classList.remove('hidden');
  cam.z=0.8;cam.x=G.me.x;cam.y=G.me.y-150;G.teleArm=false;mapView=null;$('#bMap').textContent='🗺 전체 맵';
  addText(G.me.x,G.me.y-80,`라운드 ${G.round} · ${MAPS[world.kind].name}`,'#fff',2.4,26);
  addText(G.me.x,G.me.y-50,G.teamMode?`나는 ${OTN(G.me.team)}`:'내 탱크는 여기!','#bfe2ff',2.4,18);
  if(!G.me.isAI){const k=BT.sentSh,on=k&&((k==='startShield'&&G.me.shield)||(k==='startMshield'&&G.me.mshield)||(k==='startRainbow'&&G.me.rainbow>0));useStartItems(G.me,false,on?k:null,!!G.me.boat)}
  updateHud();
}
function onTurn(m){if(!G||!G.online)return;finishPlay();if(m.msh)m.msh.forEach((v,i)=>{if(G.tanks[i])G.tanks[i].mshield=v});if(typeof wordTipNext==='function')wordTipNext();if(m.tw)G.twisters=m.tw;if(m.env)G.env=m.env;if(m.twNew&&typeof addText==='function'){const t=m.tw[m.tw.length-1];if(t)addText(t.x,t.base-t.h-20,m.twNew===2?'🔥 불꽃 회오리 등장! 피해 2배':'🌪 회오리 등장!',m.twNew===2?'#ff8a3d':'#d8ecff',2.2,22)}
  const t=G.tanks[m.i];G.turn=m.i;G.cur=t;G.order=m.order||[];G.wind=m.wind;G.cycle=m.cycle;G.timer=m.ms/1000;G.timerMax=G.timer;G.camManual=false;G.zoomHold=0;if(m.ms>0&&typeof turnBannerFor==='function')setTimeout(()=>{if(G&&G.cur===t)turnBannerFor(t)},300);
  G.state=(t===G.me&&t.isAI)?'wait':'aim';G.scope=false;G.double=false;G.warp=false;G.teleArm=false;G.repairUsed=false;aim=null;closeTray();
  for(const o of G.tanks)if(o.rope)releaseRope(o,true);G.ropeArm=false;ropeV=0;
  markFirstTurn(t);t.fuel=t.fuelMax;BT.fell=false;BT.posKey='';for(const o of G.tanks)o.iceT=0;if(m.frz){t.frozen=0;t.iceT=1;t.fuel=0;addText(t.x,t.y-80,t===G.me?'🧊 얼어서 이번 차례엔 못 움직여요 (발사는 돼요)':'🧊 얼어서 못 움직여요','#cff4ff',2,18)}
  if(m.extra){if(m.extra.survive&&G.me.alive&&!G.me.isAI)myGold('생존',m.extra.survive);
    if(m.extra.crate){const c={id:m.extra.crate.id,x:m.extra.crate.x,y:mapKind==='wcave'?m.extra.crate.y-200:-60,ty:m.extra.crate.y,landed:false};G.crates.push(c);if(mapKind!=='wcave'&&typeof deliverCrate==='function')deliverCrate(c);else addText(t.x,t.y-90,'하늘에서 보급 상자가 내려와요!','#ffd43b',2,18)}}
  if(t===G.me&&!t.isAI){sfx('ok');if(mapView){cam.z=mapView.z;mapView=null;$('#bMap').textContent='🗺 전체 맵'}G.panHold=0}
  updateHud()}
function myGold(l,a){if(a<=0)return;G.roundGold[l]=(G.roundGold[l]||0)+a;G.roundGoldTotal+=a;if(l!=='피해 보상'){addText(G.me.x,G.me.y-60,`+${a}G ${l}`,'#ffd43b',1.6,18);sfx('coin')}coinFly(a)}

/* ---- 사건 하나 보여 주기 (폭발 · 피해 · 격파 · 상자 · 골드) ---- */
function boomFx(e){const W=WEAPONS[e.w]||{r:e.r};const r=e.r;
  if(e.w==='drillt'){drillDust(e.x,e.y);return}
  if(e.w==='ultc'){carve(e.x,e.y,r);if(r>=40)addBoomSprite(e.x,e.y,r);return}
  if(e.dirt){addDirt(e.x,e.y,r);if(e.w==='dirtX')bigDirtFx(e.x,e.y,r);for(const t of G.tanks)if(t.alive&&Math.hypot(t.x-e.x,t.y-10-e.y)<r)addText(t.x,t.y-46,'흙에 묻힘!','#ffe8b0',1.2,16);
    for(let i=0;i<Math.round(r*0.5);i++)G.parts.push({x:e.x,y:e.y,vx:rand(-r*2,r*2),vy:rand(-r*3.5,-40),life:0.9,max:0.9,size:rand(3,8),color:theme.d1,grav:500});G.shake=Math.min(14,r/8);sfx('boom');return}
  carve(e.x,e.y,r);addBoomSprite(e.x,e.y,r);G.shake=Math.max(G.shake||0,Math.min(e.w==='nuke'?30:18,r/3));boomSnd(e.w,r);
  if(e.w==='nuke'){addText(e.x,e.y-90,'💥','#fff',1.5,60);G.flash=0.9;G.shake=30;nukeFx(e.x,e.y,r);for(let i=0;i<70;i++){const a=rand(Math.PI*1.1,Math.PI*1.9),sp=rand(80,420);G.parts.push({x:e.x+rand(-40,40),y:e.y,vx:Math.cos(a)*sp*0.5,vy:Math.sin(a)*sp,life:rand(1,2),max:2,size:rand(14,30),color:i%2?'rgba(255,170,60,.55)':'rgba(90,80,80,.5)',grav:-40})}}
  if(e.w==='tri3')G.shake=20;
  const n=Math.min(120,Math.round(r*0.9));for(let i=0;i<n;i++){const a=rand(0,7),s=rand(40,320);G.parts.push({x:e.x,y:e.y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-60,life:rand(0.4,0.9),max:0.9,size:rand(3,8),color:Math.random()<0.5?'#ffb347':'#ff6b3d',grav:300})}
  for(let i=0;i<14;i++)G.parts.push({x:e.x+rand(-r/2,r/2),y:e.y+rand(-r/2,r/2),vx:rand(-30,30),vy:rand(-60,-20),life:1.2,max:1.2,size:rand(8,16),color:'rgba(80,80,80,.5)',grav:-30});
  void W}
function applyEv(e){const t=e.i!==undefined?G.tanks[e.i]:null;
  switch(e.e){
    case 'boom':boomFx(e);break;
    case 'boat':if(!t)break;raftAt(e.x,e.top);t.boat=false;t.x=t.tx=e.x;t.y=t.ty=e.top;t.vy=0;t.vx=0;t.air=false;if(typeof splashFx==='function')splashFx(e.x,e.top+10);break;
    case 'hit':if(!t)break;
      if(e.rb!==undefined&&!e.d){t.rainbow=e.rb;addText(t.x,t.y-58,e.rb?`무지개 방어막! (남은 ${e.rb}번)`:'무지개 방어막 깨짐!','#ffd6ff',1.2,16);break}
      if(e.sh===2){t.mshield=2;addText(t.x,t.y-62,'🔰 강화 방어막! 이번 차례 피해 모두 절반','#9fd0ff',1.6,16)}else if(e.sh===3){t.mshield=2;addText(t.x,t.y-62,'🔰 절반!','#9fd0ff',0.8,14)}
      else if(e.sh){t.shield=false;addText(t.x,t.y-58,'방어막!','#8ff',1,16)}
      if(e.cov)addText(t.x,t.y-76,'엄폐! 피해 '+e.cov+'% 줄임','#bfe2ff',1.4,14);
      t.hp=e.hp;addText(t.x+rand(-8,8),t.y-44,'-'+e.d,'#ff6b6b',1.2,20);break;
    case 'ff':if(e.by===BT.myI)addText(t.x,t.y-60,'아군이에요!','#ffb3b3',1,14);break;
    case 'kill':{if(!t)break;t.alive=false;t.hp=0;const k=G.tanks[e.by];if(k&&k!==t){k.roundKills++;k.p.kills++}if(t!==G.me)koFx(t,k);
      if(e.why==='fall'){const wy=G.env&&G.env.water!=null?G.env.water:WH;addText(t.x,wy-40,'풍덩! 물에 빠졌어요','#bfe9ff',1.6,22);for(let i=0;i<24;i++)G.parts.push({x:t.x,y:WH-10,vx:rand(-140,140),vy:rand(-320,-120),life:0.8,max:0.8,size:rand(3,7),color:'#bfe9ff',grav:600})}
      addText(t.x,Math.min(t.y,WH-40)-70,t===G.me?'내 탱크 격파…':'격파!','#fff',1.6,24);G.shake=16;sfx('bigboom');
      for(let i=0;i<50;i++){const a=rand(0,7),s=rand(60,380);G.parts.push({x:t.x,y:Math.min(t.y,WH)-10,vx:Math.cos(a)*s,vy:Math.sin(a)*s-100,life:rand(0.6,1.2),max:1.2,size:rand(3,9),color:i%3?t.color:'#ffb347',grav:400})}break}
    case 'drill':drillStartFx(e.x,e.y);break;
    case 'ult':if(e.k==='zeus'){zeusRing(e.x,e.y);const o=G.tanks[e.i];setTimeout(()=>{if(G)startCutscene('zeus',o,e.x,e.y)},ZEUS_PRE*1000)}else startCutscene(e.k,G.tanks[e.i],e.x,e.y);break;
    case 'bolt':boltFx(e.x,e.y,!!e.c);break;
    case 'sunray':sunrayFx(e.x,e.y);break;
    case 'earth':earthApply(e.d,(e.bur||[]).map(i=>G.tanks[i]).filter(Boolean));break;
    case 'wave':waveFx(e.d);break;
    case 'shock':shockFx(e.x,e.y,e.R);break;
    case 'frozen':if(t){t.frozen=1;freezeFx(t)}break;
    case 'split':addText(e.x,e.y-(e.big?30:20),e.big?'대분열!!':'분열!',e.big?'#ffd43b':'#fff',e.big?1.2:0.8,e.big?26:16);if(e.big)G.shake=8;break;
    case 'warp':if(!t)break;for(let i=0;i<16;i++)G.parts.push({x:e.x,y:e.y-10,vx:rand(-90,90),vy:rand(-90,90),life:0.6,max:0.6,size:5,color:'#c9a6ff',grav:0});addText(e.x,e.y-50,'도착!','#c9a6ff',1.2,18);sfx('ok');break;
    case 'crate':{const c=G.crates.find(c=>c.id===e.id);G.crates=G.crates.filter(c=>c.id!==e.id);const k=e.item;let label=k==='gold'?'+150G':k==='repair'?'수리 키트 중':NAMEW(k);
      if(e.i===BT.myI&&!G.me.isAI){if(k==='repair'){D.items.repair=(D.items.repair||0)+1;saveNow()}else if(k!=='gold'){D.ammo[k]=(D.ammo[k]||0)+1;saveNow()}}
      const x=c?c.x:(t?t.x:0),y=c?c.y:(t?t.y:0);addText(x,y-40,`${e.i===BT.myI?'획득!':(t?t.name:'')+' 획득'} ${label}`,'#ffd43b',2,20);sfx('coin');break}
    case 'crate_gone':G.crates=G.crates.filter(c=>c.id!==e.id);break;
    case 'gold':if(e.i===BT.myI&&!G.me.isAI)myGold(e.l,e.a);break;
    case 'text':addText(e.x,e.y,e.s,e.c,1.4,e.z);break;
    case 'fire2':sfx('fire');break;
    case 'fill':fillRectT(e.x1,e.y1,e.x2,e.y2);break;
    case 'clear':clearRectT(e.x1,e.y1,e.x2,e.y2);break;
    case 'splash':splashFx(e.x,e.y);break;
    case 'envset':{const o=G.env&&G.env.list.find(o=>o.id===e.id);if(o)o.hp=e.hp;break}
    case 'gas':if(G.env){G.env.gas=G.env.gas||[];if(!G.env.gas.some(o=>o.id===e.g.id)){G.env.gas.push(e.g);superFx(e.g.q,e.px!=null?e.px:e.g.x,e.py!=null?e.py:e.g.y)}}break;
    case 'envgone':if(G.env)G.env.list=G.env.list.filter(o=>o.id!==e.id);break;
    case 'envhp':{const o=G.env&&G.env.list.find(o=>o.id===e.id);if(o)o.hp=e.hp;addText(e.x+rand(-20,20),e.y-30,'-'+e.d,'#ffb3b3',1,20);break}
    case 'coin':{const t=G.tanks[e.i];if(t)coinGot(t,e.ids,e.x,e.y);break}
    case 'coinset':if(G.env)G.env.coins=e.coins;break;
    case 'prize':{if(G.env)G.env.list=G.env.list.filter(o=>o.id!==e.id);const mine=e.i===BT.myI&&!G.me.isAI;const nm=t?t.name:'';
      if(e.src==='balloon'){balloonPop(e.x,e.y,mine,nm);if(e.coins&&G.env){const t0=performance.now();G.env.coins=(G.env.coins||[]).concat(e.coins.map(c=>Object.assign({t0},c)))}}
      else if(e.src==='qbox'){popFx(e.x,e.y,'#c9a6ff');if(mine){addText(e.x,e.y-40,'❓ 퀴즈 상자 열림! 문제를 맞혀요','#e5d4ff',2,20);envQuizPrize()}else addText(e.x,e.y-40,e.item==='none'?`❓ ${nm} 오답!`:e.item==='quiz'?`❓ ${nm} 퀴즈 상자 열림!`:`❓ ${nm} 정답! ${envPrizeName(e.item)}`,'#e5d4ff',2,18)}
      else if(e.src==='boss'){G.shake=18;popFx(e.x,e.y,'#ffd43b');popFx(e.x,e.y,'#ff6b3d');sfx('bigboom');addText(e.x,e.y-40,`👑 보스 격추! ${mine?'+'+(e.g||1500)+'G':nm}`,'#ffe08a',2.4,28)}
      break}
  }}

/* ---- 발사 장면 다시 보기 ---- */
function onShot(m){if(!G||!G.online)return;finishPlay();aim=null;if(typeof dirShot==='function')dirShot(G.tanks[m.i]);
  const t=G.tanks[m.i];t.angle=m.a;t.showPow=0;BT.aiAim=null;if(m.w)t.lastW=m.w;
  if(t.isAI||t!==G.me)addText(t.x,t.y-56,m.warp?'이동 포탄':NAMEW(m.w),'#fff',1,14);
  const mz=t;for(let i=0;i<10;i++)G.parts.push({x:mz.x+Math.cos(m.a)*22,y:mz.y-10+Math.sin(m.a)*22,vx:Math.cos(m.a)*rand(40,160)+rand(-30,30),vy:Math.sin(m.a)*rand(40,160)+rand(-30,30),life:0.4,max:0.4,size:rand(3,6),color:'rgba(230,230,230,.8)',grav:-20});
  fireSnd(m.w);BT.pmap.clear();
  BT.play={t:0,k:0,j:0,res:m.res,final:m.final,mine:t===G.me,track:[]};G.state='fly';G.panHold=0;updateHud()}
function onEnv(m){if(!G||!G.online)return;finishPlay();aim=null;if(m.env)G.env=m.env;
  BT.pmap.clear();BT.play={t:0,k:0,j:0,res:m.res,final:m.final,mine:false,track:[]};G.state='fly';G.panHold=0;if(!m.res.fired)finishPlay()}
function finishPlay(){const P=BT.play;if(!P)return;BT.play=null;
  while(P.j<P.res.ev.length)applyEv(P.res.ev[P.j++]);
  P.final.forEach(v=>{const t=G.tanks[v.i];if(t)setFromView(t,v)});
  if(P.mine&&P.track.length>3)G.ghost=P.track;
  G.proj=[];BT.pmap.clear();G.state='wait'}
function stepPlay(dt){const P=BT.play;if(!P)return;P.t+=dt*FLYSPD;const F=P.res.frames;
  while(P.k<F.length-2&&F[P.k+1][0]<=P.t)P.k++;
  const a=F[P.k],b=F[Math.min(F.length-1,P.k+1)];const span=Math.max(1e-6,b[0]-a[0]);const f=clamp((P.t-a[0])/span,0,1);
  // 탱크 위치
  a[2].forEach((pa,i)=>{const t=G.tanks[i];if(!t||!pa)return;const pb=b[2][i]||pa;t.x=pa[0]+(pb[0]-pa[0])*f;t.y=pa[1]+(pb[1]-pa[1])*f;t.rot=pa[2];t.chuteOpen=!!pa[3];t.air=!!pa[3]});
  // 포탄
  const bm=new Map(b[1].map(q=>[q[0],q]));const live=[];
  for(const q of a[1]){const qb=bm.get(q[0])||q;let o=BT.pmap.get(q[0]);if(!o){o={trail:[]};BT.pmap.set(q[0],o)}
    o.x=q[1]+(qb[1]-q[1])*f;o.y=q[2]+(qb[2]-q[2])*f;o.w=q[3];o.trail.push(o.x,o.y);if(o.trail.length>40)o.trail.splice(0,2);live.push(o);
    if(P.mine&&q[0]===a[1][0][0]&&P.track.length<4000)P.track.push(o.x,o.y)}
  G.proj=live;
  while(P.j<P.res.ev.length&&P.res.ev[P.j].t<=P.t)applyEv(P.res.ev[P.j++]);
  if(P.t>=P.res.dur+0.05)finishPlay()}

/* ---- 매 화면마다 (게임 loop 대신) ---- */
window.onlineStep=function(dt){
  if(G.state==='aim'||G.state==='sent'){G.timer=Math.max(0,G.timer-dt);const t=G.cur;
    if(t===G.me&&G.state==='aim'&&t.alive){
      if(moveDir&&!aim&&!QZ)moveTank(t,moveDir,dt);else{t.crawlDir=0;t.crawlSense=0;iceIdle(t,dt)}
      tankPhysics(t,dt);
      if(!t.alive&&!BT.fell){BT.fell=true;send({t:'b_fell'})}
      const now=performance.now();const key=Math.round(t.x)+','+Math.round(t.y)+','+t.angle.toFixed(2);
      if(key!==BT.posKey&&now-BT.lastPos>110){BT.posKey=key;BT.lastPos=now;send({t:'b_pos',x:+t.x.toFixed(1),y:+t.y.toFixed(1),a:+t.angle.toFixed(3),r:+(t.rot||0).toFixed(2)})}
      $('#fuelBar').style.width=(t.fuel/t.fuelMax*100)+'%';const tm=$('#hTimer');if(tm)tm.textContent=Math.ceil(G.timer)}
    else if(t){t.x+=(t.tx-t.x)*Math.min(1,dt*10);t.y+=(t.ty-t.y)*Math.min(1,dt*10)}}
  if(BT.aiAim){const A=BT.aiAim,t=G.tanks[A.i];A.t+=dt;const k=Math.min(1,A.t/0.6);t.angle=A.from+(A.to-A.from)*k;t.showPow=A.pw*k}
  stepPlay(dt);
  // 상자 떨어지기 (보이기만, 줍기는 서버가 정함)
  if(typeof updFlyers==='function')updFlyers(dt);
  for(const c of G.crates){if(c.hold)continue;if(c.y<c.ty){c.y=Math.min(c.ty,c.y+60*dt);c.landed=c.y>=c.ty}else if(!isSolid(c.x,c.y+1)&&!isSolid(c.x-10,c.y+1)&&!isSolid(c.x+10,c.y+1)&&c.y<WH+20){c.y+=90*dt;c.ty=c.y;c.landed=false}else c.landed=true}
  G.flash=Math.max(0,(G.flash||0)-dt);
  partsStep(dt);
  for(const tx of G.texts){tx.life-=dt;tx.y-=26*dt}G.texts=G.texts.filter(t=>t.life>0);
  G.shake=Math.max(0,(G.shake||0)-dt*40);
  if(G.panHold>0)G.panHold-=dt;else{const c=G.cur||G.me;let tx=c?c.x:cam.x,ty=c?c.y-120:cam.y;if(G.proj.length){tx=G.proj[0].x;ty=G.proj[0].y}
    camFollow(dt,tx,ty)}
  clampCam();
  const now=performance.now();if(Math.floor(now/250)!==Math.floor((now-dt*1000)/250))updateHud();
};
window.onlineFire=function(ang,pow,w){if(!G||G.state!=='aim'||G.cur!==G.me)return;const me2=G.me;
  if(!haveAmmo(me2,w))w='basic';const warp=G.warp;if(warp)w='basic';
  let w2=null;useAmmo(me2,w);if(G.double&&!warp){w2=haveAmmo(me2,w)?w:'basic';useAmmo(me2,w2)}
  if(G.weapon!=='basic'&&!haveAmmo(me2,G.weapon))G.weapon='basic';
  me2.angle=ang;me2.lastPow=pow;G.ghost=null;G.state='sent';
  send({t:'b_fire',a:+ang.toFixed(4),pw:pow,w,x:+me2.x.toFixed(1),y:+me2.y.toFixed(1),dbl:!!w2,w2:w2||undefined,warp:!!warp});updateHud()};
window.onlineBoat=function(x){send({t:'b_boat',x:+x.toFixed(1)})};
window.onlineSkip=function(){if(!G||G.state!=='aim'||G.cur!==G.me)return;const t=G.me;G.ghost=null;send({t:'b_pos',x:+t.x.toFixed(1),y:+t.y.toFixed(1),a:+t.angle.toFixed(3),r:+(t.rot||0).toFixed(2)});send({t:'b_skip'});G.state='sent';updateHud()};
window.onlineItem=function(k){const t=G.me;if(k==='bless'&&(t.blessN||0)>=1){toast('유하영의 축복은 한 라운드에 1번만 쓸 수 있어요');return}if(k==='prank'&&(t.prankN||0)>=1){toast('유호연의 장난은 한 라운드에 1번만 쓸 수 있어요');return}
  if(ITEMS[k].heal&&(t.healN||0)>=3){toast('수리는 한 라운드에 3번까지예요');return}if((k==='shield'||k==='rainbow'||k==='mshield')&&(t.shieldN||0)>=3){toast('방어막은 한 라운드에 3번까지예요');return}
  if(ITEMS[k].heal){if(G.repairUsed){toast('수리는 한 턴에 한 번만 할 수 있어요');return}if(t.hp>=t.hpMax){toast('체력이 가득해요');return}}
  if((k==='shield'||k==='rainbow'||k==='mshield')&&anySh(t)){toast('방어막은 겹쳐 쓸 수 없어요');return}
  send({t:'b_item',k})};
function onItemRes(m){if(!G||!G.online)return;const t=G.tanks[m.i];if(!t)return;const mine=m.i===BT.myI;if(m.ok){if(ITEMS[m.k]&&ITEMS[m.k].heal)t.healN=(t.healN||0)+1;if(m.k==='shield'||m.k==='rainbow'||m.k==='mshield')t.shieldN=(t.shieldN||0)+1}
  if(!m.ok){if(mine)toast('지금은 쓸 수 없어요');return}
  const v=m.tank;t.hp=v.hp;t.shield=v.shield;t.mshield=v.mshield||0;if(m.k==='mshield'&&v.mshield)addText(t.x,t.y-50,'🔰 강화 방어막!','#9fd0ff',1.4,17);t.rainbow=v.rainbow;t.chute=v.chute;t.boat=!!v.boat;if(v.spider&&!t.spider){t.spider=true;t.detachT=0}
  if(m.k==='bless'&&m.team){t.blessN=1;const L=[];for(const tv of m.team){const o=G.tanks[tv.i];if(o){o.hp=tv.hp;o.shield=tv.shield;L.push(o)}}startCutscene('bless',t,t.x,t.y);setTimeout(()=>{if(G)L.forEach(blessFx)},1900)}
  if(m.k==='prank'&&m.team){t.prankN=1;const P=m.team;startCutscene('prank',t,t.x,t.y);for(const c of P.cv||[])carve(c[0],c[1],c[2]);
    /* 내 탱크가 옮겨지면 바로 맞춤(내가 움직여 옛 자리를 서버로 보내지 않게), 나머지는 컷신 끝에 펑! */
    for(const tv of P.views||[]){const o=G.tanks[tv.i];if(o&&o===G.me){setFromView(o,tv);o.detachT=0}}
    setTimeout(()=>{if(!G)return;const L=[];for(const tv of P.views||[]){const o=G.tanks[tv.i];if(!o)continue;prankPoof(o);setFromView(o,tv);o.detachT=0;L.push(o)}L.forEach(prankPoof)},1900)}
  const k=m.k,I=ITEMS[k]||{name:k};
  if(mine){D.items[k]=Math.max(0,(D.items[k]||0)-1);saveNow();
    if(I.heal){G.repairUsed=true;addText(t.x,t.y-50,`+${I.heal} 수리`,'#7dffb1',1.2,18)}
    else if(k==='scope'){G.scope=true;addText(t.x,t.y-50,'조준경!','#fff',1,16)}
    else if(k==='double'){G.double=true;addText(t.x,t.y-50,'두 번 쏘기 준비!','#fff',1,16)}
    else if(k==='warp'){G.warp=true;addText(t.x,t.y-50,'이동 포탄 장전!','#c9a6ff',1.2,16)}
    else if(k==='rope'){G.ropeArm=true;addText(t.x,t.y-50,'🕸 거미줄 준비! 조준해서 놓으면 발사','#fff',1.6,16)}
    else addText(t.x,t.y-50,I.name+'!','#8ff',1.2,16)}
  else addText(t.x,t.y-50,`${I.name}!`,'#fff',1.2,15);
  updateHud()}

/* ---- 라운드 · 경기 끝 ---- */
function onRoundEnd(m){if(!G||!G.online)return;BT.inShop=false;BT.shopNames=[];finishPlay();G.state='over';aim=null;closeTray();
  const gold=m.gold[BT.myI]||{};G.roundGold=gold;G.roundGoldTotal=Object.values(gold).reduce((a,b)=>a+b,0);
  if(BT.eng)D.lockGold=(D.lockGold||0)+G.roundGoldTotal;else D.gold+=G.roundGoldTotal;G.matchGold+=G.roundGoldTotal;saveNow();sendLoadout();
  m.points.forEach((pt,i)=>{if(G.players[i])G.players[i].points=pt});G.teamWins=m.teamWins.slice();
  m.ranks.forEach(r=>{const t=G.tanks[r.i];t.rank=r.rank;t.roundKills=r.kills});
  const my=G.me.rank,n=G.tanks.length;$('#hud').classList.add('hidden');
  $('#rdTitle').textContent=`라운드 ${m.round} / ${m.total} 결과`+(m.why==='time'?' (시간 종료)':'');
  $('#rdRank').textContent=G.teamMode?(G.me.team===m.winTeam?'승리!':'패배'):my+'등';if(G.teamMode?G.me.team===m.winTeam:my===1)setTimeout(()=>sfx('win'),200);
  $('#rdSub').innerHTML=`처치 ${G.me.roundKills} · 받은 골드 <span class="goldtag">${G.roundGoldTotal}G</span><br>지금 골드 <span class="goldtag" id="rdGoldNow">${D.gold}G</span>`;
  let html='<tr><th>골드</th><th class="n"></th></tr>';for(const k in gold)html+=`<tr><td>${k}</td><td class="n goldtag">+${gold[k]}G</td></tr>`;
  html+='<tr><th>순위</th><th class="n">점수</th></tr>';
  if(G.teamMode){const tms=[...new Set(G.tanks.map(t=>t.team))].sort();html+=`<tr><td>${OTI(m.winTeam)}팀 승리</td><td class="n">${tms.map(k=>`${OTI(k)} ${G.teamWins[k]||0}`).join(' : ')}</td></tr>`;G.tanks.forEach(t=>html+=`<tr><td class="${t===G.me?'me':''}">[${OTI(t.team)}] ${esc(t.name)}${t.alive?'':' (격파)'}</td><td class="n">처치 ${t.roundKills}</td></tr>`)}
  else G.tanks.slice().sort((a,b)=>a.rank-b.rank).forEach(t=>html+=`<tr><td class="${t===G.me?'me':''}">${t.rank}. ${esc(t.name)}</td><td class="n">+${n-t.rank}점 (합계 ${t.p.points})</td></tr>`);
  $('#rdTable').innerHTML=html;
  const db=$('#rdDouble');db.disabled=G.roundGoldTotal<=0;db.textContent=`📝 2문제 맞히고 보상 2배 (+${G.roundGoldTotal}G)`;db.classList.toggle('hidden',!!BT.eng);
  if(BT.eng)$('#rdSub').innerHTML+=`<br>🔒 영단어 버전: 보상은 보관 중 (모두 <span class="goldtag">${D.lockGold}G</span>) — 경기가 끝나면 영단어 ${ENG_CLAIM}문제를 맞혀 받아요`;
  const nx=$('#rdNext');nx.disabled=false;nx.textContent=m.round>=m.total?'최종 결과 보기 ▶':'다음 라운드 준비 ▶';
  BT.roundEndAt=Date.now();if(inDeadShop()){shopBack='#sRound';BT.inShop=true;send({t:'b_shop',v:true})}else showScreen('#sRound');
}
function onMatchEnd(m){if(!G||!G.online)return;G.state='over';if(typeof QZ!=='undefined'&&QZ)closeQuiz();
  const st=m.standings;const mine=st.findIndex(s=>s.uid===ON.you.id);let my=mine+1;const n=st.length;
  let honor=my===1?30:my===2?12:my===3?4:0;if(my===n&&n>1)honor=-8;
  const myTeam=G.me.team;let w=-1;if(G.teamMode){const tms=[...new Set(st.map(p=>p.team))],tw=k=>m.teamWins[k]||0,best=Math.max(...tms.map(tw)),tops=tms.filter(k=>tw(k)===best);w=tops.length===1?tops[0]:(tops.includes(myTeam)?-1:-2);my=w===myTeam?1:2;honor=w===myTeam?25:w===-1?8:-5}
  D.honor=Math.max(0,D.honor+honor);if(D.stats.beat===undefined)D.stats.beat=D.stats.wins;
  const w0=w===-1;const beat=G.teamMode?(w0?0.5:(my===1?1:0)):(n>1?(n-my)/(n-1):0);
  D.stats.games++;if(my===1)D.stats.wins++;D.stats.beat+=beat;D.stats.kills+=(st[mine]||{}).kills||0;saveNow();
  const RT=(m.ratings||{})[ON.you.id];const before=RT?RT.before:ON.you.tier||{name:'첫 판 전',color:'#9aa3ad',r:0},after=RT?RT.after:before;if(RT)ON.you.tier=after;
  $('#fnRank').textContent=G.teamMode?(w0?'무승부':(my===1?'팀 승리!':'팀 패배')):my+'등';
  const chg=after.name!==before.name;const up=(after.tier||0)*4+(after.div||0)>(before.tier||0)*4+(before.div||0);setTimeout(()=>sfx(chg&&up?'tierup':my===1?'win':'tap'),300);
  $('#fnSub').innerHTML=`티어 ${tierBadge(after)}`+(chg?` (${before.name} → ${after.name})`:'')+`<br>최종 점수 ${before.r} → <b>${after.r}</b> (${RT&&RT.d>=0?'+':''}${RT?RT.d:0}) = 승률 점수 ${after.winPt} (승률 ${after.wr}% × 배점 ${after.weight}) + 플레이 점수 ${after.playPt}`+(after.rank?`<br>전체 ${after.of}명 중 ${after.rank}등 (상위 ${after.top}%)`:'')+`<br>이번 경기 골드 <span class="goldtag">${G.matchGold}G</span>`+(chg?(before.name==='첫 판 전'?`<br><span class="badge">첫 티어! ${after.name}</span>`:`<br><span class="badge">${up?'티어 상승!':'티어 하락…'} ${after.name}</span>`):'');
  let html='<tr><th>순위</th><th class="n">점수</th><th class="n">처치</th><th class="n">준 피해</th></tr>';
  st.forEach((p,i)=>html+=`<tr><td class="${p.uid===ON.you.id?'me':''}">${i+1}. ${G.teamMode?`[${OTI(p.team)}] `:''}${esc(p.name)}${p.ai&&p.uid?' (컴퓨터가 대신)':''}</td><td class="n">${p.points}</td><td class="n">${p.kills}</td><td class="n">${p.dmg}</td></tr>`);
  $('#fnTable').innerHTML=html;$('#hud').classList.add('hidden');showScreen('#sFinal');$('#fnLobby').textContent='방으로 돌아가기';if(BT.eng&&D.lockGold>0){$('#fnSub').innerHTML+=`<br>🔒 보관 중인 보상 <span class="goldtag">${D.lockGold}G</span> — 영단어 ${ENG_CLAIM}문제를 맞히면 받아요`;updClaim();setTimeout(claimLocked,900)}
}
function backToRoom(){G=null;document.body.classList.remove('battle');$('#hud').classList.add('hidden');$('#fnLobby').textContent='로비로';if(ON.room){showRoom();renderRoom()}else showOnLobby()}
function onSync(m){if(!m.info)return;onRound(m.info);if(m.tw)G.twisters=m.tw;if(m.env)G.env=m.env;
  for(const o of m.ops){if(o[0]===2)fillRectT(o[1],o[2],o[3],o[4]);else if(o[0]===3)clearRectT(o[1],o[2],o[3],o[4]);else if(o[0])addDirt(o[1],o[2],o[3]);else carve(o[1],o[2],o[3])}
  if(m.state==='aim'&&m.turn>=0){onTurn({i:m.turn,wind:m.wind,ms:m.ms,cycle:G.cycle,extra:null})}
  addText(G.me.x,G.me.y-130,'다시 연결됐어요!','#7dffb1',2,18)}

// 혼자 하기 버튼들을 온라인일 때만 다르게
const _rdNext=$('#rdNext').onclick,_fnLobby=$('#fnLobby').onclick,_mnQuit=$('#mnQuit').onclick;
$('#rdNext').onclick=()=>{if(!(G&&G.online))return _rdNext();BT.inShop=false;sendLoadout();send({t:'b_next'});const b=$('#rdNext');b.disabled=true;b.textContent='다른 친구를 기다려요… (25초 뒤 자동 시작)'};
// 라운드 사이 상점: 들어가면 서버에 알려 자동 시작을 미룸(최대 90초), 나오면 알림
const _rdShop=$('#rdShop').onclick;$('#rdShop').onclick=()=>{if(G&&G.online&&!BT.inShop){BT.inShop=true;send({t:'b_shop',v:true})}_rdShop()};
function shopLeftRound(){if(G&&G.online&&BT.inShop){BT.inShop=false;send({t:'b_shop',v:false})}}
function renderShopping(){const el=$('#rdShopping');if(!el)return;const n=BT.shopNames||[];el.textContent=n.length?`🛒 ${n.join(', ')} 상점 이용 중 — 다 살 때까지 기다려요 (최대 ${Math.max(0,Math.ceil(((BT.shopUntil||0)-Date.now())/1000))}초)`:'';el.style.display=n.length?'':'none';
  const sb=$('#shopRoundNote');if(sb){const left=Math.max(0,Math.ceil(((BT.shopUntil||0)-Date.now())/1000));sb.style.display=BT.inShop?'':'none';sb.textContent=`⏳ 라운드 사이 상점이에요 — ${left}초 안에 다 사고 「돌아가기」를 누르세요`}}
setInterval(()=>{if(G&&G.online)renderShopping()},1000);
$('#fnLobby').onclick=()=>{if(!(G&&G.online))return _fnLobby();backToRoom()};
$('#mnQuit').onclick=()=>{if(!(G&&G.online))return _mnQuit();$('#mMenu').classList.add('hidden');if(!confirmQuit())return;send({t:'leave'});ON.room=null;G=null;document.body.classList.remove('battle');$('#hud').classList.add('hidden');showOnLobby()};
function confirmQuit(){return window.__gtNoConfirm||window.confirm('대전에서 나갈까요? 내 탱크는 컴퓨터가 대신 움직여요.')}
$('#orStart').onclick=()=>{if(ON.room&&ON.room.data==='eng'&&D.gold<ENG_FEE){needFee();return}sendLoadout();send({t:'start'})};
$('#orReady').onclick=()=>{const m=ON.room&&ON.room.slots.find(s=>s.uid===ON.you.id);sfx(m&&m.ready?'off':'on');if(!(m&&m.ready)&&ON.room&&ON.room.data==='eng'&&D.gold<ENG_FEE){needFee();return}sendLoadout();send({t:'ready',v:!(m&&m.ready)})};

window.__onBattle=function(m){switch(m.t){
  case 'b_round':BT.inShop=false;BT.shopNames=[];if($('#shopRoundNote'))$('#shopRoundNote').style.display='none';onRound(m.info);if(typeof startIntro==='function')startIntro();break;
  case 'b_turn':onTurn(m);break;
  case 'b_env':onEnv(m);break;
  case 'b_coin':if(G&&G.online){const t=G.tanks[m.i];if(t){coinGot(t,m.ids,m.x,m.y);if(m.i===BT.myI&&!G.me.isAI)myGold('황금 동전',m.g)}}break;
  case 'b_haz':if(G&&G.online)for(const h of m.hz){const t=G.tanks[h.i];if(!t)continue;t.hp=h.hp;addText(t.x,t.y-46,h.s,h.fire?'#ffb347':'#b6ff6b',1.2,18);if(typeof sfx==='function')sfx('no');updateHud()}break;
  case 'b_pos':if(G&&G.online){const t=G.tanks[m.i];if(t&&t!==G.me){t.tx=m.x;t.ty=m.y;t.angle=m.a;t.rot=m.r}}break;
  case 'b_aim':if(G&&G.online){const t=G.tanks[m.i];BT.aiAim={i:m.i,from:t.angle,to:m.a,pw:m.pw,t:0}}break;
  case 'b_shot':onShot(m);break;
  case 'b_ev':if(G&&G.online)m.ev.forEach(applyEv);break;
  case 'b_item':onItemRes(m);break;
  case 'b_sys':if(G&&G.online)toast(m.text,2200);break;
  case 'b_ai':if(G&&G.online&&G.tanks[m.i]){G.tanks[m.i].isAI=true;G.tanks[m.i].p.isAI=true}break;
  case 'b_human':if(G&&G.online&&G.tanks[m.i]){G.tanks[m.i].isAI=false;G.tanks[m.i].p.isAI=false}break;
  case 'b_round_end':onRoundEnd(m);break;
  case 'b_shopping':BT.shopNames=m.names||[];BT.shopUntil=Date.now()+(m.left||0);renderShopping();break;
  case 'b_match_end':onMatchEnd(m);break;
  case 'b_sync':onSync(m);break;
}};
function showBoard(m){let html=`<div class="on-board"><div class="row" style="justify-content:space-between"><b>🏆 실시간 순위표</b><button class="chip" id="obClose">닫기</button></div>
  <div class="sub">최종 점수 = 승률 점수(승률 × 배점) + 플레이 점수(판 수 × 5). 배점은 1~9판 1,000 · 10~99판 2,000 · 100판 이상 4,000.<br>이 점수 순위로 티어가 정해져요: 상위 4% 마스터 · 8% 다이아몬드 · 13% 플래티넘 · 20% 골드 · 25% 실버 · 20% 브론즈 · 하위 10% 아이언.</div><table class="tbl"><tr><th>순위</th><th>티어</th><th>이름</th><th class="n">점수</th><th class="n">승률</th><th class="n">판</th></tr>`;
  m.board.forEach(p=>html+=`<tr><td>${p.rank}등</td><td>${tierBadge(p)}</td><td class="${p.player===me?'me':''}">${esc(p.player)}</td><td class="n">${p.r}</td><td class="n">${p.wr}%</td><td class="n">${p.games}</td></tr>`);
  if(!m.board.length)html+='<tr><td colspan="6">아직 대전을 한 사람이 없어요.</td></tr>';
  html+='</table></div>';let d=$('#onBoardWrap');if(!d){d=document.createElement('div');d.id='onBoardWrap';document.body.appendChild(d)}d.innerHTML=html;d.classList.remove('hidden');$('#obClose').onclick=()=>d.classList.add('hidden')}
$('#olRank').style.cursor='pointer';$('#olRank').onclick=()=>send({t:'rank'});
window.__gtOnline={BT,ON};
})();
