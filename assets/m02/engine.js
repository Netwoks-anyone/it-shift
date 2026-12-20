(()=>{'use strict';
const $=id=>document.getElementById(id), d=JSON.parse($('lab-data').textContent), mode=d.id, isV=mode==='vlan', isD=mode==='dhcp';
const G='192.168.10.1', DNS='192.168.20.53', PORTAL='192.168.20.10', NAME='portal.networks.local', LEASE='192.168.10.31';
let state, original, evidence, verified, changed, history, cursor, first, cli, selected, savePending;
const initial=()=>isV?{vlan:30,access:true,saved:30}:isD?{dhcp:false,ip:'192.168.50.31',mask:'255.255.255.0',gateway:'192.168.50.1',dns:DNS}:{ip:'192.168.10.25',mask:'255.255.255.0',gateway:G,dns:'192.168.20.99'};
function prompt(){return isV?'SW-01'+({user:'>',priv:'#',config:'(config)#',iface:'(config-if)#'}[cli]):'C:\\>'}
function write(text){let el=$('output');el.textContent+=text+'\n';el.scrollTop=el.scrollHeight;}
function note(text){$('notice').textContent='Дмитрий: '+text;}
function markObserved(kind){if(kind) evidence.add(kind); if(first){note('Отлично, у вас есть первые факты. Сравните их с документацией.');first=false;}}
function config(s,full=true){let out='Windows IP Configuration\n\n';if(full)out+='   Host Name . . . . . . . . . . : '+d.host+'\n\n';out+='Ethernet adapter Ethernet:\n';if(full)out+='   DHCP Enabled . . . . . . . . : '+(s.dhcp?'Yes':'No')+'\n';out+='   IPv4 Address. . . . . . . . . : '+(s.ip||'—')+'\n   Subnet Mask . . . . . . . . . : '+(s.mask||'—')+'\n   Default Gateway . . . . . . : '+(s.gateway||'—');if(full)out+='\n   DNS Servers . . . . . . . . . : '+s.dns;return out;}
function port(s){return 'Name: Fa0/7\nSwitchport: Enabled\nAdministrative Mode: '+(s.access?'static access':'dynamic auto')+'\nOperational Mode: '+(s.access?'static access':'static access')+'\nAccess Mode VLAN: '+s.vlan+' ('+({10:'OFFICE',20:'SERVERS',30:'GUEST'}[s.vlan])+')';}
function vlanList(){return 'VLAN Name                             Status    Ports\n---- -------------------------------- --------- ----------------\n1    default                          active    Fa0/1, Fa0/2\n'+[10,20,30].map(v=>String(v).padEnd(5)+({10:'OFFICE',20:'SERVERS',30:'GUEST'}[v]).padEnd(33)+'active    '+(state.vlan===v?'Fa0/7':'')).join('\n');}
function correct(){return isV?state.access&&state.vlan===10:isD?state.dhcp&&state.ip===LEASE&&state.mask==='255.255.255.0'&&state.gateway===G&&state.dns===DNS:state.dns===DNS&&state.ip==='192.168.10.25'&&state.gateway===G&&state.mask==='255.255.255.0';}
function connection(){return isV?state.access&&state.vlan===10:isD?state.ip===LEASE&&state.mask==='255.255.255.0'&&state.gateway===G:state.ip==='192.168.10.25'&&state.gateway===G&&state.mask==='255.255.255.0';}
function portalOK(){return connection()&&state.dns===DNS;}
function setResult(ok,msg){$('result').className=ok?'ok':'warn';$('result').textContent=msg;$('local-result').textContent=msg;}
const route=window.ITShiftRoute?.mount($('objectives'),d.goals);
function render(){
 const observed=isV?evidence.has('port'):isD?evidence.has('config'):evidence.has('portal-ip')&&evidence.has('lookup');
 const configured=correct(), statuses=[observed,configured,verified&&configured];
 if(route) route.update(statuses);
 else {const root=$('objectives');root.replaceChildren();d.goals.forEach(([name,desc],i)=>{const el=document.createElement('div');el.className='objective'+(statuses[i]?' done':'');const b=document.createElement('strong');b.textContent=(statuses[i]?'✓ ':i===0?'○ ':'□ ')+String(i+1)+'. '+name;const small=document.createElement('small');small.textContent=desc;el.append(b,small);root.append(el);});}
 const count=statuses.filter(Boolean).length;
 $('fill').style.width=(count/statuses.length*100)+'%';
 $('progress').setAttribute('aria-valuemax',String(statuses.length));
 $('progress').setAttribute('aria-valuenow',String(count));
 $('progress-text').textContent='Закрыто этапов: '+count+' из '+statuses.length+'.'+(observed?'':' Диагностика по желанию.');
 $('prompt').textContent=prompt();$('snapshot').hidden=!changed;
const ticket=$('ticket-status');if(ticket){const closed=statuses[2];ticket.textContent=closed?'Заявка закрыта':'В работе';ticket.classList.toggle('closed',closed);ticket.closest('main').classList.toggle('ticket-closed',closed);}}
function mutate(){changed=true;verified=false;savePending=false;$('result').className='';$('result').textContent='Настройки изменены. Проверьте заявку.';$('local-result').textContent='Настройки изменены. Проверьте заявку.';$('browser-result').textContent='Параметры изменены: проверьте связь повторно.';note('Изменение применено. Теперь можно подтвердить результат.');}
function reset(){route?.reset();state=initial();original=JSON.stringify(state);evidence=new Set();verified=false;changed=false;history=[];cursor=0;first=true;cli='user';selected=false;savePending=false;$('output').textContent=isV?'NETWORKS GROUP · Cisco IOS, учебная модель\nВводите команды без приглашения. Вкладка «Команды» содержит справочник.\n':'Microsoft Windows [учебная имитация]\nNETWORKS GROUP · '+d.host+'\nВводите команды без приглашения. Справочник — во вкладке «Команды».\n';$('cmd').value='';$('result').textContent='Заявка ещё не проверена.';$('local-result').textContent='';$('result').className='';$('browser-result').textContent='Проверка ещё не выполнялась.';if($('address'))$('address').value='';$('snapshot').open=false;$('initial').textContent=isV?port(JSON.parse(original)):config(JSON.parse(original));note('Вы можете исследовать проблему или сразу исправить известную причину. Ориентируйтесь на цели заявки.');render();}
function ipValid(s){return /^(\d{1,3}\.){3}\d{1,3}$/.test(s)&&s.split('.').every(x=>Number(x)<=255&&String(Number(x))===x);}
function args(str){const res={};let a;const re=/([a-z]+)=(?:"([^"]*)"|([^\s"]+))/gi;let end=0;while((a=re.exec(str))!==null){if(str.slice(end,a.index).trim()||Object.hasOwn(res,a[1].toLowerCase()))return null;res[a[1].toLowerCase()]=a[2]??a[3];end=re.lastIndex;}return str.slice(end).trim()?null:res;}
function ping(target,n=4){let ok=false;let resolved=target;if(!isD&&target===NAME){if(!portalOK()){write('Ping request could not find host '+target+'.');markObserved();return;}resolved=PORTAL;}if(resolved===state.ip&&state.ip)ok=true;else if(resolved===G)ok=connection();else if(!isD&&[PORTAL,DNS].includes(resolved))ok=connection();else if(isD&&resolved===DNS)ok=connection();write('Pinging '+resolved+' with 32 bytes of data:');for(let i=0;i<n;i++)write(ok?'Reply from '+resolved+': bytes=32 time<1ms TTL=128':'Request timed out.');write('Packets: Sent = '+n+', Received = '+(ok?n:0)+', Lost = '+(ok?0:n)+' ('+(ok?0:100)+'% loss)');markObserved(!isD&&target===PORTAL?'portal-ip':'');}
function acquire(){state.ip=LEASE;state.mask='255.255.255.0';state.gateway=G;}
function windows(raw,lc){let m;
 if(lc==='hostname'){write(d.host);markObserved();return;}
 if(lc==='ipconfig'||lc==='ipconfig /all'){write(config(state,lc.endsWith('/all')));markObserved(lc.endsWith('/all')?'config':'');return;}
 if(lc==='netsh interface ipv4 show config'){write('Configuration for interface "Ethernet"\n    DHCP enabled: '+(state.dhcp?'Yes':'No')+'\n    IP Address: '+(state.ip||'—')+'\n    Subnet Mask: '+(state.mask||'—')+'\n    Default Gateway: '+(state.gateway||'—')+'\n    DNS Servers: '+state.dns);markObserved('config');return;}
 if((m=lc.match(/^ping (?:[/-]n ([1-9]|10) )?([^ ]+)(?: [/-]n ([1-9]|10))?$/))&&!(m[1]&&m[3])&&(ipValid(m[2])||(!isD&&m[2]===NAME))){ping(m[2],Number(m[1]||m[3]||4));return;}
 if(isD){
  if((m=raw.match(/^netsh interface ipv4 set address\s+(.+)$/i))){const a=args(m[1]);if(!a||a.name?.toLowerCase()!=='ethernet'||a.source?.toLowerCase()!=='dhcp'||Object.keys(a).some(k=>!['name','source'].includes(k))){write('The parameter is incorrect. Учебная команда поддерживает переключение Ethernet в DHCP. Настройки не изменены.');return;}state.dhcp=true;acquire();mutate();write('Ok.');return;}
  if((m=lc.match(/^ipconfig \/(renew|release)(?: (?:"ethernet"|ethernet))?$/))){if(!state.dhcp){write('The operation failed: adapter is not configured for DHCP.');markObserved();return;}if(m[1]==='release'){state.ip='';state.mask='';state.gateway='';}else acquire();mutate();write(config(state,false));return;}
 }else{
  if((m=lc.match(/^nslookup ([^ ]+)(?: ([^ ]+))?$/))){const server=m[2]||state.dns;if(!ipValid(server)){write('В учебной модели укажите DNS-сервер в виде IPv4.');return;}write('Server:  UnKnown\nAddress: '+server+'\n');if(m[1]===NAME&&server===DNS&&connection())write('Name:    '+NAME+'\nAddress: '+PORTAL);else if(server!==DNS||!connection())write('DNS request timed out.\n*** Request to '+server+' timed-out');else write('*** UnKnown can’t find '+m[1]+': Non-existent domain');markObserved(m[1]===NAME?'lookup':'');return;}
  if((m=raw.match(/^netsh interface (?:ipv4|ip) set dnsservers\s+(.+)$/i))){const a=args(m[1]);if(!a||a.name?.toLowerCase()!=='ethernet'||a.source?.toLowerCase()!=='static'||!ipValid(a.address||'')||Object.keys(a).some(k=>!['name','source','address','validate'].includes(k))||(a.validate&&!['yes','no'].includes(a.validate.toLowerCase()))){write('The parameter is incorrect. Сверьте синтаксис и имя интерфейса. Настройки не изменены.');return;}if(a.validate?.toLowerCase()==='yes'&&a.address!==DNS){write('The configured DNS server is incorrect or does not exist.');return;}state.dns=a.address;mutate();write('Ok.');return;}
  if(lc==='ipconfig /flushdns'){write('Successfully flushed the DNS Resolver Cache.');note('Кэш очищен. Это не изменяет адрес DNS-сервера.');return;}
 }
 write('Команда не поддерживается или содержит ошибку. Откройте справочник. Настройки не изменены.');
}
function cisco(lc){let m;const portRegex='(?:fa|fastethernet)\\s*0/7';
 if(savePending){savePending=false;if(lc===''||lc==='startup-config'){state.saved=state.vlan;write('Building configuration...\n[OK]');note('Учебная конфигурация сохранена.');}else write('Сохранение отменено.');return;}
 if(lc==='enable'&&cli==='user'){cli='priv';return;}
 if((lc==='configure terminal'||lc==='conf t')&&cli==='priv'){cli='config';write('Enter configuration commands, one per line. End with CNTL/Z.');return;}
 if(lc==='end'&&['config','iface'].includes(cli)){cli='priv';selected=false;return;}
 if(lc==='exit'){if(cli==='iface'){cli='config';selected=false;}else if(cli==='config')cli='priv';else if(cli==='priv')cli='user';else write('Сеанс симулятора остаётся открытым.');return;}
 if(lc==='disable'&&cli==='priv'){cli='user';return;}
 let show=lc;if(['config','iface'].includes(cli)&&lc.startsWith('do '))show=lc.slice(3);else if(['config','iface'].includes(cli))show='';
 if(show==='show vlan brief'){write(vlanList());markObserved('port');return;}
 if(new RegExp('^show interfaces? '+portRegex+' switchport$').test(show)){write(port(state));markObserved('port');return;}
 if(new RegExp('^show running-config interface '+portRegex+'$').test(show)&&cli!=='user'){write('Building configuration...\ninterface FastEthernet0/7\n switchport access vlan '+state.vlan+(state.access?'\n switchport mode access':'')+'\nend');markObserved('port');return;}
 if(cli==='config'&&new RegExp('^(?:interface|int) '+portRegex+'$').test(lc)){cli='iface';selected=true;return;}
 if(cli==='iface'&&selected){if(lc==='switchport mode access'){if(!state.access){state.access=true;mutate();}return;}if((m=lc.match(/^switchport access vlan (\d+)$/))){let v=Number(m[1]);if(![10,20,30].includes(v)){write('% VLAN not available in this training model.');return;}state.vlan=v;mutate();return;}}
 if(cli==='priv'&&(lc==='copy running-config startup-config'||lc==='copy run start')){savePending=true;write('Destination filename [startup-config]? (нажмите Enter)');return;}
 if(cli==='priv'&&(lc==='write memory'||lc==='wr mem')){state.saved=state.vlan;write('Building configuration...\n[OK]');return;}
 write('% Invalid input or unsupported command in current mode. Проверьте справочник и приглашение CLI. Другие порты защищены в этой модели.');
}
function execute(raw){let c=raw.trim().replace(/\s+/g,' '),lc=c.toLowerCase();if(!c&&!savePending)return;history.push(c);cursor=history.length;write(prompt()+' '+c);if(lc==='help'||lc==='?'){write('Список поддерживаемых команд — во вкладке «Команды».');}else if(lc==='cls'&&!isV){$('output').textContent='';}else if(isV)cisco(lc);else windows(c,lc);render();}
$('terminal-form').addEventListener('submit',e=>{e.preventDefault();let c=$('cmd').value;$('cmd').value='';execute(c);$('cmd').focus();});$('cmd').addEventListener('keydown',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();cursor=Math.max(0,Math.min(history.length,cursor+(e.key==='ArrowUp'?-1:1)));$('cmd').value=history[cursor]||'';}});
const tabs=[...document.querySelectorAll('[data-tab]')];tabs.forEach(b=>b.addEventListener('click',()=>{tabs.forEach(t=>{let active=b===t;t.setAttribute('aria-selected',String(active));$(t.dataset.tab).hidden=!active;});if(b.dataset.tab==='terminal')$('cmd').focus();}));
function manual(){let ok=connection();$('browser-result').textContent=ok?'✓ Офисный шлюз отвечает: 4 из 4 ответов.':'Нет ответа от офисного шлюза: 0 из 4 ответов.';markObserved();render();}
if($('manual-test'))$('manual-test').addEventListener('click',manual);
if($('browser-form'))$('browser-form').addEventListener('submit',e=>{e.preventDefault();const a=$('address').value.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/\/$/,'');if(a!==NAME&&a!==PORTAL){$('browser-result').textContent='В учебной среде доступен только корпоративный портал из документации.';return;}let ok=a===PORTAL?connection():portalOK();$('browser-result').textContent=ok?'✓ Учебный портал: ONLINE.':'Страница не открывается: '+(connection()?'имя не разрешено':'соединение недоступно')+'.';markObserved();render();});
$('check').addEventListener('click',()=>{if(!correct()){verified=false;setResult(false,isV?'Порт не соответствует назначению или режиму рабочего места. Сверьте состояние с документацией.':isD?'Станция пока не получила корректные параметры автоматически. Проверьте режим IPv4 и наличие аренды.':'Разрешение имени не восстановлено. Сравните DNS с корпоративной документацией.');render();return;}const ok=isV||isD?connection():portalOK();verified=ok;if(!ok){setResult(false,'Конфигурация изменена, но контроль связи не прошёл.');render();return;}$('browser-result').textContent=isV||isD?'✓ Автопроверка: шлюз отвечает.':'✓ Автопроверка: DNS возвращает адрес портала, портал открывается по имени.';setResult(true,'✓ Заявка закрыта! '+(isD?'Получены корпоративные IPv4-параметры по DHCP, шлюз доступен.':isV?'Порт соответствует офисному подключению, шлюз доступен.':'DNS и доступ по имени восстановлены.')+' Перейдите к заданиям Stepik.');note(isD?'Первый автоматический адрес получен! Максим уже готов к работе.':isV?'Отлично! Линк горел и раньше, но теперь он действительно ведёт в нужную сеть.':'Елена: «Портал снова работает! Спасибо, инженер!»');render();});
$('check-local').addEventListener('click',()=>$('check').click());
$('reset').addEventListener('click',()=>{if(confirm('Сбросить все действия этой практики?'))reset();});reset();})();
