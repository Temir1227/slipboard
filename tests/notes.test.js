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
