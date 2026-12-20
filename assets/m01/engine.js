(()=>{'use strict';
const mode=document.body.dataset.lab, inv=mode==='inventory', $=id=>document.getElementById(id);
const G='192.168.10.1', DNS='192.168.20.53', EXT='203.0.113.10', PEER='192.168.10.11', SITE='https://status.example.com';
const hostname=inv?'WS-001':'WS-012', user=inv?'networks\\trainee':'networks\\anna', initialIP=inv?PEER:'192.168.10.12';
let state,seen,history,hi,first,verified=false,changed=false;
const initial=()=>({ip:initialIP,mask:'255.255.255.0',gateway:inv?G:'192.168.10.254'});
function cardOK(){return inv&&['host','user','ip','gateway'].every((k,i)=>$(k).value.trim().toLowerCase()===[hostname,user,initialIP,G][i].toLowerCase());}
const steps = inv ? [
 ['Соберите сведения о ПК', 'Рекомендуется: в терминале узнайте имя компьютера, учётную запись и параметры сети.'],
 ['Заполните карточку', 'Заполните четыре поля во вкладке «Карточка». Возьмите значения из вывода команд.'],
 ['Подтвердите результат', 'Нажмите «Проверить карточку». Симулятор сверит сведения и проверит связь со шлюзом.']
] : [
 ['Исследуйте неисправность', 'Рекомендуется: посмотрите конфигурацию и сравните ответы соседнего ПК и внешнего IP.'],
 ['Восстановите доступ', 'Приведите настройки рабочего места в соответствие с корпоративной документацией.'],
 ['Подтвердите результат', 'Нажмите «Проверить заявку». Симулятор проверит внешний IP и учебный сайт.']
];
const route = window.ITShiftRoute?.mount($('objectives'), steps);
function render(){
 const observed=inv?seen.name&&seen.user&&seen.config:seen.config&&seen.local&&(seen.failed||(seen.snapshot&&seen.external));
 const correct=inv?cardOK():internetOK();
 const statuses=[observed,correct,verified&&correct];
 if(route) route.update(statuses);
 else {
 const rows=[[observed,inv?'Получите сведения о ПК':'Исследуйте исходную неисправность',inv?'Рекомендуется: имя, учётная запись, параметры сети.':'Рекомендуется: сравните параметры с документами, проверьте локальную и внешнюю связь. После исправления можно свериться со снимком исходных настроек.'],[correct,inv?'Заполните карточку':'Восстановите доступ',inv?'Обязательно: четыре верных поля во вкладке «Карточка».':'Обязательно: приведите конфигурацию к корпоративному стандарту.'],[verified&&correct,'Подтвердите результат',inv?'Обязательно: нажмите «Проверить карточку». Симулятор сам проверит связь со шлюзом.':'Обязательно: нажмите «Проверить заявку». Симулятор сам проверит внешний IP и учебный сайт.']];
 const el=$('objectives');el.replaceChildren();rows.forEach(([done,title,desc],i)=>{let item=document.createElement('div');item.className='objective'+(done?' done':'');let b=document.createElement('strong');b.textContent=(done?'✓ ':i===0?'○ ':'□ ')+(i+1)+'. '+title;let small=document.createElement('small');small.textContent=desc;item.append(b,small);el.append(item);});
 }

 const count=Number(correct)+Number(verified&&correct);$('fill').style.width=(count*50)+'%';$('progress').setAttribute('aria-valuenow',String(count));$('progress-text').textContent='Обязательные цели: '+count+ ' из 2. Закрыто этапов: '+statuses.filter(Boolean).length+' из '+statuses.length+'. Диагностика: '+(observed?'выполнена':'рекомендуется, не блокирует прохождение')+'.';
 if(!inv)$('snapshot').hidden=!changed;
}
function invalidate(){verified=false;$('result').className='';$('result').textContent='Данные изменены. Проверьте заявку повторно.';if(inv)$('auto-evidence').textContent='Автоматическая проверка ещё не выполнена.';}
function start(){route?.reset();state=initial();verified=false;changed=false;seen={name:false,user:false,config:false,gw:false,local:false,failed:false,external:false,web:false,snapshot:false};history=[];hi=0;first=true;$('output').textContent='Microsoft Windows [учебная имитация]\nNETWORKS GROUP · '+hostname+'\nВведите команду. Справочник доступен во вкладке «Команды».\n';$('cmd').value='';$('notice').textContent='Дмитрий: ориентируйтесь на цели заявки. Диагностика полезна, но порядок команд выбираете вы.';$('result').className='';$('result').textContent='Заявка ещё не проверена.';if(inv){$('inventory').reset();$('auto-evidence').textContent='Автоматическая проверка ещё не выполнена.';}else{$('address').value='';$('browser-result').textContent='Введите адрес учебного сайта.';$('snapshot').open=false;$('initial').textContent=config(true,initial());}render(); }
function write(s){const el=$('output');el.textContent+=s+'\n';el.scrollTop=el.scrollHeight;}
function config(full=true, data=state){return (full?'Windows IP Configuration\n\n   Host Name . . . . . . . . . : '+hostname+'\n\n':'Windows IP Configuration\n\n')+'Ethernet adapter Ethernet:\n   DHCP Enabled. . . . . . . . : No\n   IPv4 Address. . . . . . . . : '+data.ip+' (Preferred)\n   Subnet Mask . . . . . . . . : '+data.mask+'\n   Default Gateway . . . . . . : '+data.gateway+(full?'\n   DNS Servers . . . . . . . . : '+DNS:'');}
function localOK(){return state.ip===initialIP&&state.mask==='255.255.255.0';}
function internetOK(){return localOK()&&state.gateway===G;}
function validIPv4(x){return /^(\d{1,3}\.){3}\d{1,3}$/.test(x)&&x.split('.').every(n=>+n<=255&&String(+n)===n);}
function validMask(x){if(!validIPv4(x))return false;let bits=x.split('.').map(n=>(+n).toString(2).padStart(8,'0')).join('');return /^1+0+$/.test(bits);}
function note(msg){$('notice').textContent='Дмитрий: '+msg;}
function good(){if(first){note('Первая полезная команда! Терминал больше не выглядит таким загадочным, правда?');first=false;}}
function execute(raw){let c=raw.trim().replace(/\s+/g,' '),lc=c.toLowerCase();if(!c)return;history.push(c);hi=history.length;write('C:\\> '+c);let m;
 if(lc==='cls'){$('output').textContent='';return;}
 if(lc==='help'){write('Список поддерживаемых команд — во вкладке «Команды».');return;}
 if(lc==='hostname'){seen.name=true;write(hostname);good();return;}
 if(lc==='whoami'){seen.user=true;write(user);good();return;}
 if(lc==='ipconfig'||lc==='ipconfig /all'){seen.config=true;write(config(lc.endsWith('/all')));good();return;}
 if(!inv&&lc==='netsh interface ipv4 show config'){seen.config=true;write('Configuration for interface "Ethernet"\n    DHCP enabled: No\n    IP Address: '+state.ip+'\n    Subnet Prefix: '+state.mask+'\n    Default Gateway: '+state.gateway+'\n    Statically Configured DNS Servers: '+DNS);good();return;}
 if((m=lc.match(/^ping (?:[/-]n ([1-9]|10) )?(\d{1,3}(?:\.\d{1,3}){3})(?: [/-]n ([1-9]|10))?$/))&&validIPv4(m[2])&&!(m[1]&&m[3])){let target=m[2],ok=false;if(target===state.ip)ok=true;else if(target===G||target===PEER)ok=localOK();else if(!inv&&target===EXT)ok=internetOK();else if(target===DNS)ok=internetOK();let n=Number(m[1]||m[3]||4);write('Pinging '+target+' with 32 bytes of data:');for(let i=0;i<n;i++)write(ok?'Reply from '+target+': bytes=32 time<1ms TTL='+(target===EXT?'53':'128'):'Request timed out.');write('Packets: Sent = '+n+', Received = '+(ok?n:0)+', Lost = '+(ok?0:n)+' ('+(ok?0:100)+'% loss)');if(ok&&target===G)seen.gw=true;if(!inv&&ok&&target===PEER)seen.local=true;if(!inv&&target===EXT){if(ok)seen.external=true;else if(state.ip===initialIP&&state.mask==='255.255.255.0'&&state.gateway==='192.168.10.254'){seen.failed=true;note('Вы обнаружили важный симптом. Сопоставьте его с результатами локальных проверок.');}}good();return;}
 if(!inv&&lc.startsWith('netsh interface ipv4 set address ')){
 let tail=c.slice('netsh interface ipv4 set address '.length),parts={},bad=false;for(let p of tail.match(/(?:[^\s"]+|"[^"]*")+/g)||[]){let a=p.match(/^([a-z]+)=(?:"([^"]*)"|([^"\s]+))$/i);if(!a||parts[a[1].toLowerCase()]!==undefined){bad=true;break;}parts[a[1].toLowerCase()]=a[2]??a[3];}
 if(bad||Object.keys(parts).length!==5||parts.name?.toLowerCase()!=='ethernet'||parts.source?.toLowerCase()!=='static'||!validIPv4(parts.address||'')||!validMask(parts.mask||'')||!validIPv4(parts.gateway||'')){write('The parameter is incorrect. Проверьте имя интерфейса, синтаксис и параметры по справочнику. Настройки не изменены.');return;}
 state={ip:parts.address,mask:parts.mask,gateway:parts.gateway};changed=true;seen.external=false;seen.web=false;invalidate();$('browser-result').textContent='Проверьте учебный сайт заново.';write('Ok.');note('Конфигурация обновлена. Теперь проверьте, что связь действительно восстановлена.');return;
 }
 write('Команда не поддерживается или введена с ошибкой. Проверьте справочник. Настройки не изменены.');
}
$('terminal-form').addEventListener('submit',e=>{e.preventDefault();const c=$('cmd').value;$('cmd').value='';execute(c);render();$('cmd').focus();});$('cmd').addEventListener('keydown',e=>{if(e.key==='ArrowUp'){e.preventDefault();hi=Math.max(0,hi-1);$('cmd').value=history[hi]||'';}else if(e.key==='ArrowDown'){e.preventDefault();hi=Math.min(history.length,hi+1);$('cmd').value=history[hi]||'';}});
const tabs=[...document.querySelectorAll('[data-tab]')];for(const b of tabs)b.addEventListener('click',()=>{for(const t of tabs){let active=t===b;t.setAttribute('aria-selected',String(active));$(t.dataset.tab).hidden=!active;}if(b.dataset.tab==='terminal')$('cmd').focus();});
function result(ok,msg){$('result').className=ok?'ok':'warn';$('result').textContent=msg;if(ok)note(inv?'Первая инвентаризация готова. Компьютер официально с вами познакомился!':'Отдел продаж снова в сети. Анна: «Спасибо! Кофе с меня — виртуальный!»');}
if(inv){
 $('inventory').addEventListener('input',()=>{if(verified)invalidate();render();});
 $('inventory').addEventListener('submit',e=>{e.preventDefault();const correct=cardOK();verified=correct&&localOK();
 $('auto-evidence').textContent=verified?'✓ Автопроверка: шлюз '+G+' отвечает на ICMP-запросы (4 из 4 ответов).':'Карточка не подтверждена. Автопроверка связи выполняется после заполнения правильных данных.';
 if(verified)write('[Автопроверка] Шлюз '+G+': ICMP, 4 из 4 ответов.');
 result(verified,verified?'✓ Заявка закрыта! Карточка заполнена верно, шлюз отвечает. Перейдите к заданиям Stepik.':'Карточка пока не совпадает с данными учебной станции. Сверьте записи с терминалом.');render();});
}else{
 $('snapshot').addEventListener('toggle',()=>{if($('snapshot').open){seen.snapshot=true;render();}});
 $('browser-form').addEventListener('submit',e=>{e.preventDefault();let a=$('address').value.trim().toLowerCase().replace(/\/$/,'');if(a!==SITE&&a!=='status.example.com'){ $('browser-result').textContent='В этой учебной среде доступен только сайт из документации.';return;}seen.web=internetOK();$('browser-result').textContent=seen.web?'✓ NETWORKS GROUP · Внешний сервис доступен. Состояние: ONLINE.':'Не удалось открыть страницу: ERR_CONNECTION_TIMED_OUT (учебная имитация).';render();});
 $('check').addEventListener('click',()=>{verified=internetOK();if(!verified){result(false,'Связь ещё не восстановлена. Сравните текущие параметры с документацией. Предварительная диагностика не обязательна.');render();return;}
 $('browser-result').textContent='✓ Автопроверка: '+EXT+' отвечает (4 из 4 ответов).\n✓ '+SITE+' открывается. Состояние: ONLINE.';
 write('[Автопроверка] Внешний IP '+EXT+': ICMP, 4 из 4 ответов.\n[Автопроверка] '+SITE+': ONLINE.');
 result(true,'✓ Заявка закрыта! Конфигурация соответствует документам, внешний IP и сайт доступны. Перейдите к заданиям Stepik.');render();});
}
$('check-local').addEventListener('click',()=>{let work=document.querySelector('[data-tab=work]');work.click();if(inv){if($('inventory').reportValidity())$('inventory').requestSubmit();}else $('check').click();});
$('reset').addEventListener('click',()=>{if(confirm('Сбросить все действия этой практики?'))start();});start();})();