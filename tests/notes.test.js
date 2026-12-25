// node --test tests/notes.test.js   Every note here is made up.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const near=f=>[path.join(__dirname,'..',f),path.join(__dirname,f)].find(fs.existsSync);
const {checkNotes}=require(near('notes.js'));
const cases=JSON.parse(fs.readFileSync(path.join(__dirname,'notes.cases.json'),'utf8'));
const right=(f,want)=>f.now===want||want==='stand-in'&&/stand-in/.test(f.now)||want==='late'&&f.kind==='late';

for(const c of cases)test(`${c.name}: finds the old lines, and no sure flag is wrong`,()=>{
  const found=checkNotes(c.before,c.after,c.lines.map(l=>l.text).join('\n')),missed=[];
  c.lines.forEach((l,i)=>{const sure=found.filter(f=>f.line===i+1&&f.sure);
    if(!l.want)assert.deepEqual(sure,[],`wrongly flagged: ${l.text}`);
    else if(!sure.some(f=>right(f,l.want)))missed.push(l.text)});
  assert.deepEqual(missed,c.missed,'the known misses changed');
});
for(const c of cases)test(`${c.name}: every step and order, old date flagged and new date left alone, in five date styles`,()=>{
  const M=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const styles=[d=>d,d=>`${+d.slice(5,7)}/${+d.slice(8)}`,d=>`${M[d.slice(5,7)-1]} ${+d.slice(8)}`,d=>`${+d.slice(8)} ${M[d.slice(5,7)-1].slice(0,3)}`,d=>`${M[d.slice(5,7)-1].slice(0,3)} ${+d.slice(8)}th`];
  const B=c.before.things,A=c.after.things,name=(l,id)=>l.find(x=>x.id===id).name;
  for(const say of styles)for(const s of B.step){const n=A.step.find(x=>x.id===s.id),j=name(B.job,s.job);
    const was=checkNotes(c.before,c.after,`${j}: ${s.name} starts ${say(s.start)}`),now=checkNotes(c.before,c.after,`${j}: ${s.name} starts ${say(n.start)}`);
    assert.equal(was.some(f=>f.sure&&f.now===n.start),s.start!==n.start,`${j} ${s.name} ${say(s.start)}`);
    assert.deepEqual(now.filter(f=>f.kind==='date'),[],`${j} ${s.name} ${say(n.start)}`)}
  for(const o of B.order){const n=A.order.find(x=>x.id===o.id);
    assert.equal(checkNotes(c.before,c.after,`${o.id} lands ${o.due}`).some(f=>f.now===n.due),o.due!==n.due,o.id);
    assert.deepEqual(checkNotes(c.before,c.after,`${o.id} lands ${n.due}`),[])}
});
test('the same plan before and after flags nothing',()=>{for(const c of cases)assert.deepEqual(checkNotes(c.before,c.before,c.lines.map(l=>l.text).join('\n')),[])});
test('odd text does not break it',()=>{const c=cases[0];for(const t of ['','\n\n','13/45 99/99 2027-02-31','(((','$&.*+?[','\u0000','é'.repeat(5000),'1/1/1/1','PO-','WO-2043 '.repeat(500)])assert.ok(Array.isArray(checkNotes(c.before,c.after,t)))});
test('day first dates are read when asked',()=>{const c=cases[0];assert.equal(checkNotes(c.before,c.after,'Bookcases band edges 20/1',{dates:'dmy'})[0]?.now,'2027-01-27')});
test('a long file is checked quickly',()=>{const c=cases[0],t=Array(40).fill(c.lines.map(l=>l.text).join('\n')).join('\n'),at=Date.now();checkNotes(c.before,c.after,t);assert.ok(Date.now()-at<4000)});

const seno=near('model.js');
if(seno){const reader=require(seno);
test('the model: loose words get the right step, and other events stay unsure',()=>{const c=cases[1];
  const ask=t=>checkNotes(c.before,c.after,t,{reader})[0];
  const legs=ask('Plan on two welders for the legs job starting the 25th');assert.deepEqual([legs.sure,legs.by,legs.now],[true,'model','2027-01-29']);
  const call=ask('Bench frames - customer call 1/18 at 2pm');assert.ok(!call||!call.sure)});
for(const c of cases)test(`${c.name}: the model adds no wrong sure flag`,()=>{const f=checkNotes(c.before,c.after,c.lines.map(l=>l.text).join('\n'),{reader});
  c.lines.forEach((l,i)=>{if(!l.want)assert.deepEqual(f.filter(x=>x.line===i+1&&x.sure),[],l.text)})});
test('a weekday alone is never sure',()=>{const c=cases[1],f=checkNotes(c.before,c.after,'Bench frames hit powder Thursday',{reader});assert.equal(f.length,1);assert.equal(f[0].sure,false)});}

test('dates people write: ranges, weekdays with a number, and words that only look like dates',()=>{const {readDates}=require(near('notes.js')),d=t=>readDates(t,'2027-03-01');
  for(const [t,want,loose=false] of [['pack Mar 12-14',['2027-03-12','2027-03-14']],['3/12-3/14 paint',['2027-03-12','2027-03-14']],['3/12-14 paint',['2027-03-12','2027-03-14']],['sat 13 move',['2027-03-13']],['Mon 8 paint',['2027-03-08']],['tomorrow',['2027-03-02'],true],['in two weeks',['2027-03-15'],true],['Fri paint',['2027-03-05'],true],['mon 8am call',[]],['the sun is out',[]],['sat down with Ben',[]],['3/4 cup sugar',[]],['every Monday',[]],['May 3 to 4 people',['2027-05-03']]]){const r=d(t);assert.deepEqual([r.dates,r.loose],[want,loose],t)}});
