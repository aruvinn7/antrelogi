// Tinjauan kritis model (docs/mesin-dan-data.md 5.5): selang kepercayaan, koper, mulai kosong, batas gate, hari yang beragam, jadwal menurut yang terlambat. Hanya mencetak.
import {jalankan,penumpang,BAWAAN} from './mesin.mjs'
import {cariJadwal} from './jadwal.mjs'
const I=[5,5,8,8,5,5,7,7,8,8,3,3],N=40
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length
const run=(u,n=N,s0=1)=>Array.from({length:n},(_,i)=>{const o=penumpang({...BAWAAN,...u,seed:s0+i});return {h:jalankan({...u,seed:s0+i,orang:o}),o}})
const ci=(x,y)=>{const d=x.map((v,i)=>v-y[i]),m=avg(d),sd=Math.sqrt(d.reduce((a,b)=>a+(b-m)**2,0)/(d.length-1)),e=2.023*sd/Math.sqrt(d.length);return `${m.toFixed(2)} [${(m-e).toFixed(2)}; ${(m+e).toFixed(2)}] sd ${sd.toFixed(1)} positif ${d.filter(v=>v>0).length} nol ${d.filter(v=>v===0).length}`}
const K={awal:{},jadwal:{meja:I},paket:{meja:I,baki:3},satu:{antre:'satu'},baki:{baki:3},tambah1:{meja:Array(12).fill(7)},ban:{lajuBan:1}}
const R=Object.fromEntries(Object.entries(K).map(([n,u])=>[n,run(u)])),g=(n,k)=>R[n].map(r=>r.h[k]),nol=Array(N).fill(0)
console.log('A CI');for(const n in K)console.log(' rata',n,'telat',ci(g(n,'telat'),nol).slice(0,22),'ci',ci(g(n,'ciRata'),nol).slice(0,22),'koper',ci(g(n,'bagTelat'),nol).slice(0,22))
for(const [a,b,k] of [['awal','jadwal','telat'],['awal','paket','telat'],['jadwal','paket','telat'],['baki','jadwal','telat'],['tambah1','jadwal','telat'],['satu','awal','telat'],['satu','awal','ciRata'],['awal','jadwal','ciRata'],['tambah1','jadwal','ciRata'],['awal','jadwal','bagTelat'],['awal','ban','bagTelat']])console.log(' ',a,'-',b,k,ci(g(a,k),g(b,k)))
console.log(' sd antarpagi awal, korelasi awal-jadwal');{const x=g('awal','telat'),y=g('jadwal','telat'),mx=avg(x),my=avg(y),c=avg(x.map((v,i)=>(v-mx)*(y[i]-my)));console.log('  r',c/Math.sqrt(avg(x.map(v=>(v-mx)**2))*avg(y.map(v=>(v-my)**2))))}
const late=p=>p.tolak||p.gerbang>p.berangkat-600
const bersihKoper=p=>p.tiba+25+5+p.ci+80+9+(p.periksa?120:0)+120+15>p.berangkat-1200
console.log('B koper');for(const n of ['awal','jadwal','paket'])console.log(' ',n,'tertinggal',avg(R[n].map(r=>r.o.filter(p=>p.koperTelat).length)).toFixed(1),'tanpa antre pun tertinggal',avg(R[n].map(r=>r.o.filter(p=>p.koperTelat&&bersihKoper(p)).length)).toFixed(1),'koper tertinggal pemilik naik',avg(R[n].map(r=>r.o.filter(p=>p.koperTelat&&!late(p)).length)).toFixed(1),'terlambat kopernya ikut',avg(R[n].map(r=>r.o.filter(p=>p.koper&&!p.koperTelat&&late(p)).length)).toFixed(1),'telat tanpa koper',avg(R[n].map(r=>r.o.filter(p=>!p.koper&&late(p)).length)).toFixed(1))
console.log('C per penerbangan');for(const n of ['awal','jadwal','paket'])console.log(' ',n,'telat',[0,1,2,3,4,5,6,7].map(f=>avg(R[n].map(r=>r.o.filter(p=>p.f===f&&late(p)).length)).toFixed(1)).join(' '))
console.log('D sesudah 10.00 / lembur');for(const n of ['awal','jadwal'])console.log(' ',n,'mulai CI >=10.00',avg(R[n].map(r=>r.o.filter(p=>p.koper&&p.mulaiCI>=21600).length)).toFixed(2),'pada 06.00 antre',avg(R[n].map(r=>r.o.filter(p=>p.koper&&p.antreCI<7200&&p.mulaiCI>=7200).length)).toFixed(1),'09.00 antre',avg(R[n].map(r=>r.o.filter(p=>p.koper&&p.antreCI<18000&&p.mulaiCI>=18000).length)).toFixed(1),'tiba di 04.00 (dijepit)',avg(R[n].map(r=>r.o.filter(p=>p.tiba===0).length)).toFixed(1))
console.log('E mulai kosong: pintu buka 60 menit lebih awal dengan jadwal digeser');
{const T=BAWAAN.terbang.map(x=>x+60),F=[...Array(14).fill(6)],J=[6,6,...I];const a=run({terbang:T,meja:F}),j=run({terbang:T,meja:J}),p=run({terbang:T,meja:J,baki:3});console.log(' ',...[a,j,p].map(r=>avg(r.map(x=>x.h.telat)).toFixed(1)))}
console.log('F tutup gate');for(const t of [5,10,15,20]){console.log(' ',t,...['awal','jadwal','paket'].map(n=>avg(R[n].map(r=>r.o.filter(p=>p.tolak||p.gerbang>p.berangkat-t*60).length)).toFixed(1)))}
console.log('G hari berbeda-beda: isi 0,75-0,95 & layanan 0,93-1,07 acak per pagi');
{const x={awal:[],jadwal:[],paket:[]};let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=1;i<=200;i++){const isi=.75+.2*r(),f=.93+.14*r(),c=BAWAAN.checkin;for(const n in x)x[n].push(jalankan({...K[n],seed:i,isi,checkin:{m:c.m*f,sd:c.sd*f,g:c.g,lo:c.lo*f,hi:c.hi*f}}).telat)}
for(const n in x){const v=[...x[n]].sort((a,b)=>a-b);console.log(' ',n,avg(v).toFixed(1),'p5',v[10],'p95',v[190])}console.log('  membaik',x.awal.filter((v,i)=>x.jadwal[i]<v).length,'sama',x.awal.filter((v,i)=>x.jadwal[i]===v).length,'/200',ci(x.awal,x.jadwal))}
console.log('H jadwal dicari untuk terlambat');
const tl=u=>avg(run(u).map(r=>r.h.telat)).toFixed(1)
for(const [n,o] of [['36 jam',{total:72}],['36 jam+baki',{total:72,ubah:{baki:3}}],['30 jam+baki',{total:60,ubah:{baki:3}}],['24 jam+baki',{total:48,ubah:{baki:3}}]]){const m=cariJadwal({...o,nilai:h=>h.telat+h.ciRata/100}).meja;console.log(' ',n,m.filter((_,i)=>i%2===0).join(' '),'telat',tl({...o.ubah,meja:m}))}
console.log('I kedatangan')
const S40=Array.from({length:40},(_,i)=>i+1)
const jam=[],geser=[],blok=Array(12).fill(0)
for(const s of S40){const t=penumpang({...BAWAAN,seed:s}).map(p=>p.tiba),c=Array(6).fill(0);for(const x of t){c[Math.min(5,x/3600|0)]++;blok[Math.min(11,x/1800|0)]+=2/40}
jam.push(Math.max(...c));let m=0;for(let a=0;a<=18000;a+=300)m=Math.max(m,t.filter(x=>x>=a&&x<a+3600).length);geser.push(m)}
console.log('jam bulat tersibuk',avg(jam),'60 menit tersibuk',avg(geser),'laju per blok',blok.map(Math.round).join(' '))
