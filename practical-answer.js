import { readNumber } from "./math-answer.js";

const unit = new Map();
const nist = "https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors";
const register = (kind, name, plural, scale, aliases = []) => {
  for (const key of [name, plural, ...aliases]) unit.set(key,{kind,name,plural,scale});
};
register("length","meter","meters",1,["m","metre","metres"]);
register("length","millimeter","millimeters",.001,["mm","millimetres"]);
register("length","centimeter","centimeters",.01,["cm","centimetres"]);
register("length","kilometer","kilometers",1000,["km","kilometres"]);
register("length","inch","inches",.0254,["in"]);
register("length","foot","feet",.3048,["ft"]);
register("length","yard","yards",.9144,["yd"]);
register("length","mile","miles",1609.344,["mi"]);
register("length","nautical mile","nautical miles",1852,["nmi"]);
register("area","square meter","square meters",1,["m²","m2","square metres"]);
register("area","square foot","square feet",.09290304,["ft²","ft2"]);
register("area","square kilometer","square kilometers",1e6,["km²","km2"]);
register("area","square mile","square miles",2589988.110336,["mi²","mi2"]);
register("area","hectare","hectares",10000,["ha"]);
register("area","acre","acres",4046.8564224);
register("mass","kilogram","kilograms",1,["kg","kilo","kilos"]);
register("mass","gram","grams",.001,["g"]);
register("mass","milligram","milligrams",.000001,["mg"]);
register("mass","pound","pounds",.45359237,["lb","lbs"]);
register("mass","ounce","ounces",.028349523125,["oz"]);
register("mass","metric ton","metric tons",1000,["tonne","tonnes"]);
register("volume","liter","liters",1,["l","litre","litres"]);
register("volume","milliliter","milliliters",.001,["ml","millilitres"]);
register("volume","U.S. gallon","U.S. gallons",3.785411784,["gallon","gallons","gal","us gallon","us gallons"]);
register("volume","imperial gallon","imperial gallons",4.54609,["uk gallon","uk gallons"]);
register("volume","U.S. quart","U.S. quarts",.946352946,["quart","quarts","qt"]);
register("volume","U.S. pint","U.S. pints",.473176473,["pint","pints","pt"]);
register("volume","U.S. cup","U.S. cups",.2365882365,["cup","cups"]);
register("volume","U.S. fluid ounce","U.S. fluid ounces",.0295735295625,["fluid ounce","fluid ounces","fl oz"]);
register("volume","U.S. tablespoon","U.S. tablespoons",.01478676478125,["tablespoon","tablespoons","tbsp"]);
register("volume","U.S. teaspoon","U.S. teaspoons",.00492892159375,["teaspoon","teaspoons","tsp"]);
register("time","millisecond","milliseconds",.001,["ms"]);
register("time","second","seconds",1,["s","sec","secs"]);
register("time","minute","minutes",60,["min","mins"]);
register("time","hour","hours",3600,["hr","hrs","h"]);
register("time","day","days",86400);
register("time","week","weeks",604800);
register("speed","meter per second","meters per second",1,["m/s"]);
register("speed","mile per hour","miles per hour",.44704,["mph"]);
register("speed","kilometer per hour","kilometers per hour",1/3.6,["kph","km/h"]);
register("speed","knot","knots",1852/3600,["kt","kts"]);

const get = s => unit.get(s.toLowerCase().trim().replace(/^degrees? /,"").replace(/\.$/,""));
const temp = s => new Map([["c","celsius"],["celsius","celsius"],["centigrade","celsius"],["f","fahrenheit"],["fahrenheit","fahrenheit"],["k","kelvin"],["kelvin","kelvin"],["kelvins","kelvin"]]).get(s.replace(/^degrees? /,"").replace(/^°\s*/,"").trim());
const title = s => s[0].toUpperCase()+s.slice(1);
const commonNumber = "(?:-?\\d[\\d,]*(?:\\.\\d+)?|(?:negative )?[a-z]+(?:[ -][a-z]+){0,5})";
const number = value => {
  const parsed = readNumber(value);
  return Number.isFinite(parsed) && Math.abs(parsed) <= 1e14 ? parsed : NaN;
};
const valid = values => values.every(Number.isFinite);
const format = x => Number(x.toPrecision(9)).toString();
const calc = (text, detail, term = false) => ({text, detail, term, label:"Calculator"});
const clean = s => String(s ?? "").replaceAll("’","'").trim().toLowerCase().replace(/[?!.]+$/,"").replace(/^(?:okay|so|well)[, ]+/,"");

function convert(s) {
  let raw = s.replace(/^(?:convert|change)\s+/,"").replace(/^(?:what (?:is|are)|what's)\s+/,"");
  let [a,b,amount] = [];
  const many = raw.match(/^how many (.+?) (?:are (?:there )?in|in|is) (.+)$/);
  const simple = raw.match(/^(.+?)\s+(?:to|into|in)\s+(.+)$/);
  if (many) { a=many[2].replace(/^(?:a|an|one) /,""); b=many[1]; amount=1; }
  else if (simple) { a=simple[1]; b=simple[2]; }
  else return null;
  const dest=get(b), destTemp=temp(b);
  if (!dest && !destTemp) return null;
  const match = a.match(new RegExp("^(" + commonNumber + ")\\s*(.+)$"));
  let rawSource = a;
  if (match && Number.isFinite(number(match[1])) && (get(match[2]) || temp(match[2]))) {
    amount=number(match[1]); rawSource=match[2];
  } else {
    for(let i = 1; i<a.length; i++){
      if (!/\s/.test(a[i])) continue;
      const suffix=a.slice(i+1);
      if (!get(suffix) && !temp(suffix)) continue;
      const n=number(a.slice(0,i));
      if (Number.isFinite(n)) {amount=n;rawSource=suffix;break;}
    }
  }
  if (!Number.isFinite(amount)) return null;
  const srcTemp=temp(rawSource);
  if (destTemp && srcTemp) {
    const c=srcTemp==="fahrenheit"?(amount-32)*5/9:srcTemp==="kelvin"?amount-273.15:amount;
    if(c< -273.15-1e-9) return calc("That temperature is below absolute zero.","Check the starting temperature.");
    const value=destTemp==="fahrenheit"?c*9/5+32:destTemp==="kelvin"?c+273.15:c;
    return {...calc(`${format(value)} ${destTemp==="kelvin"?"kelvin":"degrees "+title(destTemp)}.`,`${amount} ${title(srcTemp)} converted to ${title(destTemp)}.`,format(value)),url:nist};
  }
  const src=get(rawSource);
  if (!src || !dest) return null;
  if (src.kind !== dest.kind) return calc("Those units measure different things.","For example, convert miles to kilometers, not miles to pounds.");
  const value=amount*src.scale/dest.scale;
  return {...calc(`${format(value)} ${Math.abs(value)===1?dest.name:dest.plural}.`,`${amount} ${Math.abs(amount)===1?src.name:src.plural} converted to ${dest.plural}; rounded when necessary.`,format(value)),url:nist};
}

const price = s => number(s.replace(/\$/g,"").replace(/\s+(?:u s )?dollars?$/,""));
const money = n => "$" + n.toFixed(2);
function everyday(s) {
  let m = s.match(/^(?:what is |calculate )?(?:a )?(.+?)\s*(?:%|percent)\s+(tip|discount|off|tax)(?:\s+(?:on|of|a|an))?\s+(?:a\s+)?(.+?)(?:\s+bill)?$/);
  if (m) {
    const percent=number(m[1]), start=price(m[3]);
    if(valid([percent,start]) && start>=0 && percent>=0 && percent<=1000 && (!["discount","off"].includes(m[2]) || percent<=100)) {
      const change=start*percent/100, off=["discount","off"].includes(m[2]);
      return calc(off?`${money(start-change)} after the discount.`:`${money(change)} ${m[2]}.`,off?`You save ${money(change)} before tax.`:`The new total is ${money(start+change)}.`,(off?start-change:change).toFixed(2));
    }
  }
  m = s.match(/^(?:what is|what's|find) (?:the )?(average|mean|median|range) of (.+)$/);
  if (m) {
    const values=m[2].split(/,\s*(?:and\s+)?|\s+and\s+/).map(number);
    if(values.length>=2 && values.length<=20 && valid(values)){
      const ordered=values.slice().sort((a,b)=>a-b), middle=ordered.length/2;
      const result=m[1]==="range"?ordered.at(-1)-ordered[0]:m[1]==="median"?(middle%1?ordered[Math.floor(middle)]:(ordered[middle-1]+ordered[middle])/2):values.reduce((a,b)=>a+b,0)/values.length;
      return calc(format(result),`${title(m[1])} of ${values.join(", ")}.`,format(result));
    }
  }
  m = s.match(/^(?:what is|what's|find) (?:the )?(?:percent|percentage) (?:change|increase|decrease) from (.+?) to (.+)$/);
  if(m){
    const start=number(m[1]), end=number(m[2]);
    if(valid([start,end])&&start>0){const delta=(end-start)/start*100;
      return calc(delta===0?"No change.":`${format(Math.abs(delta))}% ${delta>0?"increase":"decrease"}.`,`Compared with the starting value, ${start}.`,format(Math.abs(delta)));
    }
  }
  m = s.match(/^(?:what percent is|what percentage is) (.+?) of (.+)$/);
  if(m){
    const part=number(m[1]),whole=number(m[2]);
    if(valid([part,whole])&&whole!==0) return calc(`${format(part/whole*100)}%.`,`${part} ÷ ${whole} × 100.`,format(part/whole*100));
  }
  return null;
}

function geometry(s) {
  const m = s.match(/^(?:what is|what's|find|calculate) (?:the )?(area|perimeter|circumference|volume) of (?:an? )?(square|rectangle|circle|triangle|cube|sphere) (?:with|of) (.+)$/);
  if (!m) return null;
  const [, property, shape, measurements] = m;
  const measures=measurements.toLowerCase().replace(/^(?:a |an )/,"");
  let formula, result;
  const single=measures.match(/^(?:side(?: length)?|radius|diameter)(?: of| is| =)? (.+)$/);
  const duo=measures.match(/^(length|width|base|height)(?: of| is| =)? (.+?)\s*(?:,|and)\s*(length|width|base|height)(?: of| is| =)? (.+)$/);
  if(single){
    const n=number(single[1]); if(!valid([n])||n<0)return null;
    const named=measures.split(" ")[0];
    if(named==="side"&&shape==="square"&&property==="area"){result=n*n;formula="side × side";}
    else if(named==="side"&&shape==="square"&&property==="perimeter"){result=4*n;formula="4 × side";}
    else if(named==="side"&&shape==="cube"&&property==="volume"){result=n**3;formula="side³";}
    else if(["radius","diameter"].includes(named)&&["circle","sphere"].includes(shape)){
      const r=named==="diameter"?n/2:n;
      if(shape==="circle"&&property==="area"){result=Math.PI*r*r;formula="π × radius²";}
      else if(shape==="circle"&&["circumference","perimeter"].includes(property)){result=2*Math.PI*r;formula="2 × π × radius";}
      else if(shape==="sphere"&&property==="volume"){result=4/3*Math.PI*r**3;formula="4/3 × π × radius³";}
    }
  } else if(duo){
    const a=number(duo[2]),b=number(duo[4]),dims=new Set([duo[1],duo[3]]);
    if(!valid([a,b])||a<0||b<0||dims.size!==2)return null;
    if(shape==="rectangle"&&dims.has("length")&&dims.has("width")){
      if(property==="area"){result=a*b;formula="length × width";}
      else if(property==="perimeter"){result=2*(a+b);formula="2 × (length + width)";}
    } else if(shape==="triangle"&&property==="area"&&dims.has("base")&&dims.has("height")){result=a*b/2;formula="base × height ÷ 2";}
  }
  if (!Number.isFinite(result)) return null;
  return calc(`${formula.includes("π")?"About ":""}${format(result)} ${property==="area"?"square units":property==="volume"?"cubic units":"units"}.`,`Formula: ${formula}.`,format(result));
}

export function practicalAnswer(question) {
  const q=clean(question);
  if(!q || q.length>250)return null;
  return convert(q) ?? everyday(q) ?? geometry(q);
}
