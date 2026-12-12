// Bounded local parser. User input is never evaluated as JavaScript.
import {readNumber} from "./math-answer.js";
const fmt=n=>Object.is(n,-0) ? "0" : Number(n.toPrecision(12)).toString();
const fail = message => { throw new RangeError(message); };
const C=(r=0,i=0)=>[r,i];
function checked(r,i=0) {
  if(!Number.isFinite(r)||!Number.isFinite(i)||Math.abs(r)>1e48||Math.abs(i)>1e48) fail("That value exceeds the calculator range.");
  return [r,i];
}
const plus=(a,b,k=1)=>checked(a[0]+k*b[0],a[1]+k*b[1]);
const mul=(a,b)=>checked(a[0]*b[0]-a[1]*b[1],a[0]*b[1]+a[1]*b[0]);
const zero=a=>a[0]===0&&a[1]===0;
function div(a,b) {
  if(zero(b))fail("Division by zero is undefined.");
  const scale=Math.max(Math.abs(b[0]),Math.abs(b[1])), r=b[0]/scale, i=b[1]/scale, d=(r*r+i*i)*scale;
  return checked((a[0]*r+a[1]*i)/d,(a[1]*r-a[0]*i)/d);
}
function power(a,n) {
  if(!Number.isInteger(n)||Math.abs(n)>64)fail("Use an integer exponent from −64 to 64 here.");
  if(zero(a)&&n===0)fail("Zero to the zeroth power is undefined here.");
  if(n<0)return power(div(C(1),a),-n);
  let out=C(1);
  for(let k=n;k>0;k>>=1) {
    if(k&1)out=mul(out,a);
    if(k>1)a=mul(a,a);
  }
  return out;
}
const root=([r,i])=>{
  if(i===0)return r<0?C(0,Math.sqrt(-r)):C(Math.sqrt(r),0);
  const u=Math.sqrt((Math.hypot(r,i)+Math.abs(r))/2);
  return r>=0?C(u,i/(2*u)):C(Math.abs(i)/(2*u),Math.sign(i)*u);
};
function complexText([r,i]) {
  if(!i)return fmt(r);
  const imag=Math.abs(i)===1?"i":fmt(Math.abs(i))+"i";
  return r ? fmt(r)+(i<0?" − ":" + ")+imag : (i<0?"−":"")+imag;
}

const spokenNums="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million and point".split(" ");
const numRun=new RegExp("\\b(?:"+spokenNums.join("|")+")(?:\\s+(?:"+spokenNums.join("|")+"))*\\b","g");
export function normalizeAdvanced(input) {
  return String(input??"").toLowerCase().trim().replace(/[?!.]+$/,"")
   .replace(/[−–]/g,"-").replace(/[×·]/g,"*").replace(/÷/g,"/").replace(/[π]/g,"pi")
   .replace(/[²³⁴]/g,c=>({"²":"^2","³":"^3","⁴":"^4"})[c])
   .replace(/\b(?:d\s*\/\s*d\s*x)\b/g,"derivative of ")
   .replace(/\bto the (?:power of|power)\b/g,"^").replace(/\bsquared\b/g,"^2").replace(/\bcubed\b/g,"^3")
   .replace(/\b(?:multiplied by|times)\b/g,"*").replace(/\b(?:divided by|over)\b/g,"/")
   .replace(/\bplus\b/g,"+").replace(/\b(?:minus|negative)\b/g,"-").replace(/\b(?:equals|is equal to)\b/g,"=")
   .replace(/\b(?:left|open) parenthes(?:is|es)\b/g,"(").replace(/\b(?:right|close) parenthes(?:is|es)\b/g,")")
   .replace(numRun,m=>{const value=readNumber(m);return Number.isFinite(value)?String(value):m.split(/\b(and)\b/).map(part=>{const n=readNumber(part);return Number.isFinite(n)?(" "+String(n)+" "):part}).join("");})
   .replace(/\b(?:the )?square root of\b|√/g,"sqrt ")
   .replace(/\b(?:the )?natural log of\b/g,"ln ").replace(/\b(?:the )?log base ten of\b/g,"log ")
   .replace(/\b(sqrt|ln|log|sin|cos|tan|abs)\s+(of\s+)?(-?\s*(?:\d+(?:\.\d+)?|\.\d+)(?:\s*deg(?:rees?)?)?|pi|i)(?=\s|$|[+*/-])/g,
      (_,fn,_of,val)=>fn+"("+val+")")
   .replace(/\bdegrees?\b/g,"deg").replace(/\s+/g," ").trim();
}
const tokenRx=/\s*(\d+\.?(?:\d+)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[a-z]+|[-+*/^()%])/gy;
function tokens(input) {
  const value=input.trim(), ts=[];
  for(let at=0;at<value.length;){
    tokenRx.lastIndex=at;const m=tokenRx.exec(value);if(!m)fail("Check the symbols in the expression.");
    ts.push(m[1]);at=tokenRx.lastIndex;if(ts.length>100)fail("This expression is too long.");
  }
  return ts;
}
const funcs=new Set(["sqrt","abs","sin","cos","tan","log","ln","exp"]);
const numeric=s=>/^(?:\d|\.\d)/.test(s||"");
function parse(value, d) {
  const ts=tokens(value);let at=0,depth=0;
  const peek=()=>ts[at];
  const rec=fn=>{if(++depth>25)fail("This expression is nested too deeply.");try{return fn();}finally{depth--;}};
  function paren(){const x=rec(sum);if(ts[at++]!==")")fail("Check the parentheses.");return x;}
  function atom(){
    const t=ts[at++];
    if(t==="(")return paren();
    if(numeric(t))return d.constant(Number(t),t);
    if(funcs.has(t)){if(ts[at++]!=="(")fail("Put the function’s input in parentheses.");return d.fn(t,paren());}
    return d.symbol(t);
  }
  function factor(){
    const t=peek();if(t==="+"||t==="-"){at++;const x=rec(factor);return t==="-"?d.scale(x,-1):x;}
    let x=atom();
    if(peek()==="%"){at++;x=d.scale(x,.01);}
    if(peek()==="deg"){at++;x=d.scale(x,Math.PI/180);}
    if(peek()==="^"){at++;x=d.pow(x,rec(factor));}
    return x;
  }
  function term(){
    let x=factor();
    for(let t=peek();t==="*"||t==="/"||t==="("||["x","y","i","pi","e"].includes(t)||funcs.has(t);t=peek()){
      const implicit=t!=="*"&&t!=="/";if(!implicit)at++;
      const v=factor();
      x=t==="/"?d.div(x,v):d.mul(x,v);
    }
    return x;
  }
  function sum(){let x=term();for(let t=peek();t==="+"||t==="-";t=peek()){at++;x=d.plus(x,term(),t==="+"?1:-1);}return x;}
  const x=sum();if(at!==ts.length)fail("Check the operators and parentheses.");return x;
}
const complex={
 constant:n=>checked(n), symbol:s=>s==="i"?C(0,1):s==="pi"?C(Math.PI):s==="e"?C(Math.E):fail("Use numbers, pi, e or i."),
 scale:(a,n)=>mul(a,C(n)), plus,mul,div,
 pow:(a,b)=>b[1]===0?power(a,b[0]):fail("Complex exponents are not supported here."),
 fn:(s,a)=>{
   if(s==="sqrt")return root(a);
   if(s==="abs")return checked(Math.hypot(...a));
   if(a[1])fail("Use a real input for this function.");
   const f={sin:Math.sin,cos:Math.cos,tan:Math.tan,log:Math.log10,ln:Math.log,exp:Math.exp}[s];
   if((s==="log"||s==="ln")&&a[0]<=0)fail("Real logarithms need a positive input.");
   if(s==="tan"&&Math.abs(Math.cos(a[0]))<1e-14)fail("Tangent is undefined at this angle.");
   const v=f(a[0]);
   return checked(Math.abs(v)<1e-15&&["sin","cos"].includes(s)?0:v);
 }
};
// BigInt fractions keep long arithmetic exact; both size and exponent are bounded.
const absInt=n=>n<0n?-n:n;
function ratio(n,d=1n){
 if(!d)fail("Division by zero is undefined.");
 if(d<0n){n=-n;d=-d;}
 let a=absInt(n),b=d;
 while(b){[a,b]=[b,a%b];}
 n/=a;d/=a;
 if(n.toString().length>151||d.toString().length>150)fail("Exact math is limited to 150 digits.");
 return [n,d];
}
function decimal(raw) {
 const m=String(raw).match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/);
 if(!m||!(m[2]||m[3]))fail("Use exact numbers and arithmetic symbols.");
 const digits=(m[2]||"")+(m[3]||""), exp=Number(m[4]||0)-(m[3]?.length||0);
 if(digits.length>150||!Number.isSafeInteger(exp)||Math.abs(exp)>150)fail("Exact math is limited to 150 digits.");
 const n=BigInt((m[1]==="-"?"-":"")+digits);
 return exp>=0?ratio(n*10n**BigInt(exp)):ratio(n,10n**BigInt(-exp));
}
const rMul=(a,b)=>ratio(a[0]*b[0],a[1]*b[1]);
const rationals={
 constant:(_,t)=>decimal(t),symbol:()=>fail("Exact arithmetic supports numbers only."),
 scale:(a,k)=>rMul(a,decimal(k)),mul:rMul,
 plus:(a,b,k=1)=>ratio(a[0]*b[1]+BigInt(k)*b[0]*a[1],a[1]*b[1]),
 div:(a,b)=>ratio(a[0]*b[1],a[1]*b[0]),
 pow:(a,b)=>{
  if(b[1]!==1n||absInt(b[0])>64n)fail("Exact powers need an integer exponent from −64 to 64.");
  if(!a[0]&&!b[0])fail("Zero to the zeroth power is undefined here.");
  let n=absInt(b[0]), out=ratio(1n);
  if(b[0]<0n)a=ratio(a[1],a[0]);
  for(;n>0n;n>>=1n){if(n&1n)out=rMul(out,a);if(n>1n)a=rMul(a,a);}
  return out;
 },
 fn:()=>fail("Exact fraction mode supports arithmetic and integer powers.")
};
function exactDisplay([n,d]) {
 if(d===1n)return String(n);
 // Render a terminating result when reasonably short, otherwise keep the exact fraction.
 let remaining=d, twos=0, fives=0;
 while(remaining%2n===0n){remaining/=2n;twos++;}
 while(remaining%5n===0n){remaining/=5n;fives++;}
 const places=Math.max(twos,fives);
 if(remaining!==1n||places>30)return n+"/"+d;
 const digits=(absInt(n)*10n**BigInt(places)/d).toString().padStart(places+1,"0");
 return (n<0n?"-":"")+digits.slice(0,-places)+"."+digits.slice(-places);
}
const pConst=n=>new Map(n===0?[]:[[0,checked(n)[0]]]);
const pAdd=(a,b,k=1)=>{
  const c=new Map(a);for(const [i,v] of b){const value=checked((c.get(i)||0)+k*v)[0];if(value)c.set(i,value);else c.delete(i);}return c;
};
const pScale=(a,n)=>new Map(Array.from(a,([i,v])=>[i,checked(n*v)[0]]).filter(([,v])=>v!==0));
function pMul(a,b) {
 const out=new Map();
 for(const [i,v] of a)for(const [j,w] of b){
   const x=Math.floor(i/16)+Math.floor(j/16), y=i%16+j%16;
   if(x+y>12)fail("Polynomials can go up to degree 12.");
   const k=16*x+y, ans=checked((out.get(k)||0)+v*w)[0];
   if(ans)out.set(k,ans);else out.delete(k);
 }
 return out;
}
const pReal=a=>{if([...a.keys()].some(k=>k!==0))fail("Use a constant here.");return a.get(0)||0;};
const poly={
 constant:pConst,symbol:s=>s==="x"?new Map([[16,1]]):s==="y"?new Map([[1,1]]):s==="pi"?pConst(Math.PI):s==="e"?pConst(Math.E):fail("Use x or y for variables."),
 scale:pScale,plus:pAdd,mul:pMul,
 div:(a,b)=>{const n=pReal(b);if(n===0)fail("Division by zero is undefined.");return pScale(a,1/n);},
 pow:(a,b)=>{const n=pReal(b);if(!Number.isInteger(n)||n<0||n>12)fail("Polynomial powers must be whole numbers from 0 to 12.");let out=pConst(1);for(let i=0;i<n;i++)out=pMul(out,a);return out;},
 fn:(s,a)=>{const v=complex.fn(s,C(pReal(a)));if(v[1])fail("Polynomial coefficients must be real.");return pConst(v[0]);}
};
const equation=input=>{const pair=input.split("=");if(pair.length!==2||pair.some(x=>!x.trim()))fail("Give both sides of each equation.");return pAdd(parse(pair[0],poly),parse(pair[1],poly),-1);};
const pText=p=>{
 const parts=[...p].sort(([a],[b])=>b-a);
 return parts.map(([k,v],i)=>{
   const x=Math.floor(k/16),y=k%16, vars=(x?"x"+(x===1?"":"^"+x):"")+(y?"y"+(y===1?"":"^"+y):"");
   const magnitude=vars&&Math.abs(v)===1?"":fmt(Math.abs(v));
   return (i?(v<0?" − ":" + "):(v<0?"−":""))+magnitude+vars;
 }).join("")||"0";
};
export function voiceMath(text){
  return text.replace(/\b\d{16,}\b/g,n=>(n.match(/.{1,4}/g)||[]).map(part=>[...part].join(", ")).join(". "))
    .replace(/\b(\d+)\/(\d+)\b/g,"$1 divided by $2")
    .replace(/([xy])\^(\d+)/g,(_,v,p)=>v+(p==="2"?" squared":p==="3"?" cubed":" to the power of "+p))
    .replace(/([0-9])([xyi])\b/g,"$1 $2").replace(/\b([xy])\b/g,(_,v)=>v==="x"?"ex":"why")
    .replace(/\bi\b/g,"eye").replaceAll("="," equals ").replaceAll("−"," minus ")
    .replace(/(^| )-(?=\d)/g,"$1negative ").replaceAll("+"," plus ").replace(/\s+/g," ").trim();
}
const answer=(text,detail,term=false)=>({text,detail,term,spoken:voiceMath(text),label:"Calculator",kind:"CALCULATED ON THIS DEVICE"});
const error=err=>({text:err.message,label:"Calculator",kind:"CHECK THE EXPRESSION",term:false});
function calculus(q){
 const dx=q.match(/^(?:(?:find |what is )?(?:the )?(?:(second) )?derivative of|differentiate)\s+(.+)$/);
 if(dx){
  const cut=dx[2].match(/^(.+?)\s+(?:at\s+)?x\s*=\s*(.+)$/), input=(cut?.[1]??dx[2]).replace(/\s+(?:with respect to x|wrt x)$/,"");
  let p=parse(input,poly);
  if([...p.keys()].some(k=>k%16))fail("Use only x for this derivative.");
  for(let i=0;i<(dx[1]?2:1);i++)p=new Map([...p].filter(([k])=>k).map(([k,v])=>[k-16,checked(v*k/16)[0]]));
  if(cut){
    const n=pReal(parse(cut[2],poly)), value=[...p].reduce((m,[k,v])=>m+v*n**(k/16),0);
    const t=fmt(checked(value)[0]);return answer(t,"Derivative: "+pText(p)+"; evaluated at x = "+fmt(n)+".",t);
  }
  return answer(pText(p),"Polynomial power rule: differentiate each term; constants become zero.");
 }
 const int=q.match(/^(?:(?:find |what is )?(?:the )?(?:definite |indefinite )?integral of|integrate)\s+(.+)$/);
 if(int){
   const range=int[1].match(/^(.+?)\s+from\s+(.+?)\s+to\s+(.+)$/), expr=(range?.[1]??int[1]).replace(/\s+(?:d\s*x|with respect to x)$/,"");
   const p=parse(expr,poly);if([...p.keys()].some(k=>k%16))fail("Use only x for this integral.");
   const ant=new Map([...p].map(([k,v])=>[k+16,v/(k/16+1)]));
   if(!range)return answer(pText(ant)+" + C","Polynomial antiderivative, with an arbitrary constant C.");
   const evalAt=b=>{const n=pReal(parse(b,poly));return [...ant].reduce((m,[k,v])=>m+v*n**(k/16),0)};
   const t=fmt(checked(evalAt(range[3])-evalAt(range[2]))[0]);return answer(t,"Antiderivative: "+pText(ant)+". The definite integral is F(upper) − F(lower).",t);
 }
 return null;
}
function equations(q) {
 const sides=q.replace(/^solve(?: (?:the )?system(?: of equations)?| for (?:x(?: and y)?|y))?[: ,]+/,"").split(/\s*(?:;|\band\b|,)\s*/);
 if(sides.length===2&&sides.every(s=>s.includes("="))){
   const ps=sides.map(equation);
   if(ps.some(p=>[...p.keys()].some(k=>![0,1,16].includes(k))))fail("This solver supports two linear equations in x and y.");
   const [[a,b,c],[d,e,f]]=ps.map(p=>[p.get(16)||0,p.get(1)||0,-(p.get(0)||0)]);
   if((!a&&!b&&c)||(!d&&!e&&f))return answer("No solution.","One equation contradicts itself.");
   const D=a*e-b*d, X=c*e-b*f, Y=a*f-c*d;
   if(!D)return answer(X||Y?"No solution.":"Infinitely many solutions.","The two equations do not determine a unique intersection.");
   return answer("x = "+fmt(checked(X/D)[0])+", y = "+fmt(checked(Y/D)[0]),"Solved both linear equations together.");
 }
 if(!/x/.test(sides[0])||!sides[0].includes("="))return null;
 const p=equation(sides[0]);
 if([...p.keys()].some(k=>![0,16,32].includes(k)))fail("Use a linear or quadratic equation in x, or two linear equations in x and y.");
 const a=p.get(32)||0,b=p.get(16)||0,c=p.get(0)||0;
 if(!a)return null; // Keep the existing linear solver's formatting and safeguards.
 const delta=b*b-4*a*c;
 if(delta<0){
  const r=b===0?0:-b/(2*a), i=Math.sqrt(-delta)/(2*Math.abs(a));
  return answer("x = "+complexText(checked(r,i))+" or "+complexText(checked(r,-i)),"Discriminant "+fmt(delta)+": two complex roots.");
 }
 const s=Math.sqrt(delta);
 if(!s)return answer("x = "+fmt(checked(-b/(2*a))[0]),"Discriminant 0: one repeated root.");
 const stable=-0.5*(b+(b<0?-s:s)), roots=[stable/a,c/stable].sort((x,y)=>x-y);
 return answer("x = "+roots.map(v=>fmt(checked(v)[0])).join(" or "),"Discriminant "+fmt(delta)+": two real roots.");
}
export function advancedMath(question) {
 const q=normalizeAdvanced(question);
 if(!q||q.length>280)return null;
 const calculusIntent=/^(?:(?:find |what is )?(?:the )?(?:second |definite |indefinite )?(?:derivative|integral) of|differentiate |integrate )/.test(q);
 const numericIntent=/^(?:what is |what's |calculate |compute |evaluate |simplify |solve |find )?(?:[\d(i.\-+]|e\b|pi\b)/.test(q);
 const expr=q.replace(/^(?:what is |what's |calculate |compute |evaluate |simplify |find )/,"");
 const exactInput=expr.replace(/^exact(?:ly)?\s+(?:(?:calculate|compute|evaluate)\s+)?/,"");
 const exactIntent=(exactInput!==expr||/\d{16,}/.test(expr))&&/^[\d.e+\-*/^%()\s]+$/.test(exactInput);
 const complexIntent=(/(?<![a-z])i\b|\b(?:pi|e|sin|cos|tan|log|ln|exp|abs)\b|\bsqrt\s*\(\s*-/.test(expr) &&
  /^(?:\+|-|\(|\d|\.\d|i\b|e\b|pi\b|(?:sqrt|abs|sin|cos|tan|log|ln|exp)\()/.test(expr)
  && !/[a-z]{4,}/.test(expr.replaceAll("sqrt","").replaceAll("deg","")));
 const eqIntent=q.includes("=")&&(/^(?:solve\b|[\dxy.(+\-])/.test(q))&&(/\bx\b|\d+x|x\^/.test(q))&&(/x\s*\^|\bx\s*\*\s*x\b|[;,]|\band\b|\([^=]*x[^=]*\)\s*\^/.test(q)||q.includes("y"));
 try{
  if(calculusIntent)return calculus(q);
  if(exactIntent){
    const v=parse(exactInput,rationals), out=exactDisplay(v);
    return answer(out,"Exact arithmetic; no rounding or web lookup.",out.length<=22?out:false);
  }
  if(eqIntent)return equations(q);
  if(complexIntent&&(numericIntent||/^[a-z]+\(/.test(expr))){
    const v=parse(expr,complex), t=complexText(v);
    return answer(t,v[1]?"i is the imaginary unit (i² = −1). Numerical results may be rounded.":/\b(?:sin|cos|tan)\b/.test(expr)?"Angles are radians unless you write degrees. Numerical results may be rounded.":"Numerical results may be rounded.",v[1]?false:t);
  }
 }catch(err){if(err instanceof RangeError)return error(err);throw err;}
 return null;
}
