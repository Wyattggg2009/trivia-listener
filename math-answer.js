// Local, bounded arithmetic. No eval, code generation, or web requests.
const small = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const numbers = new Map([...small.map((w,n)=>[w,n]), ...tens.map((w,n)=>[w,20+n*10])]);
const scales = new Map([["thousand",1000],["million",1000000]]);
function wordsNumber(words) {
  const [before, fraction] = words.split(/\bpoint\b/);
  let total = 0, group = 0, previous = "start";
  for (const word of before.trim().split(/\s+/).filter(Boolean)) {
    if (word === "and" && ["scale","hundred"].includes(previous)) { previous = "and"; continue; }
    if (word === "hundred" && previous === "one" && group % 100 < 10 && group > 0) {
      group *= 100; previous = "hundred"; continue;
    }
    if (scales.has(word) && group > 0 && previous !== "and") {
      const scale = scales.get(word);
      if (total && scale >= 1000000) return null;
      total += group * scale; group = 0; previous = "scale"; continue;
    }
    if (!numbers.has(word)) return null;
    const n = numbers.get(word);
    if (!["start","hundred","and","scale"].includes(previous) && !(previous === "ten" && n > 0 && n < 10)) return null;
    group += n; previous = n >= 20 ? "ten" : "one";
  }
  if (previous === "and" || (previous === "start" && fraction == null)) return null;
  if (fraction == null) return String(total + group);
  const tail = fraction.trim().split(/\s+/);
  if (tail.some(w=>!numbers.has(w)||numbers.get(w)>9)) return null;
  return String(total + group) + "." + tail.map(w=>numbers.get(w)).join("");
}

export function readNumber(value) {
  const raw=String(value ?? "").toLowerCase().trim().replace(/(?<=\d),(?=\d{3}(?:\D|$))/g,"");
  if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw)) return Number(raw);
  const sign=raw.startsWith("negative ") ? -1 : 1;
  const words=raw.replace(/^negative /,"").replaceAll("-"," ");
  const n=wordsNumber(words);
  return n==null ? NaN : sign*Number(n);
}

function normalizeMath(question) {
  let s = String(question ?? "").trim().toLowerCase().replace(/[?!]$/, "").replace(/\.$/, "");
  let asked = false;
  s = s.replace(/^(?:(?:hey trivia listener|okay|ok|so|well|um|uh)[, ]+)+/, "");
  s = s.replace(/^(?:what (?:is|are)\s+|what's\s+|how much is\s+|calculate\s+|compute\s+|evaluate\s+|solve(?: for x)?[: ,]+|can you (?:calculate|solve)\s+)/, () => { asked = true; return ""; });
  s = s.replace(/\s+(?:please|equal(?:s)?(?: what)?|come to)$/, "")
    .replace(/(?<=\d),(?=\d{3}(?:\D|$))/g, "")
    .replace(/[−–]/g,"-").replace(/[×·]/g,"*").replace(/÷/g,"/")
    .replace(/\bone[ -]half\b/g,"(1/2)").replace(/\bone[ -]quarter\b/g,"(1/4)")
    .replace(/\bthree[ -]quarters\b/g,"(3/4)")
    .replace(/\b(?:the )?(?:square root of)\s+/g,"√")
    .replace(/\bsquared\b/g,"^2").replace(/\bcubed\b/g,"^3")
    .replace(/\b(?:to the power of|raised to the power of)\b/g,"^")
    .replace(/\b(?:multiplied by|times)\b/g,"*")
    .replace(/\b(?:divided by|over)\b|\//g,"/")
    .replace(/\b(?:plus|added to)\b/g,"+")
    .replace(/\b(?:minus|negative)\b/g,"-")
    .replace(/\bper[ -]?cent\b/g,"%")
    .replace(/%\s*of\b/g,"%*")
    .replace(/\b(?:equals|is equal to)\b/g,"=")
    .replace(/\b(?:open|left) (?:parenthesis|parentheses|bracket)\b/g,"(")
    .replace(/\b(?:close|right) (?:parenthesis|parentheses|bracket)\b/g,")")
    .replace(/\b([a-z]+)-([a-z]+)\b/g, (_, a, b)=>numbers.has(a)&&numbers.has(b)?a+" "+b:a+"-"+b);
  const numberWord = "(?:" + [...numbers.keys(),...scales.keys(),"hundred","and","point"].join("|") + ")";
  s = s.replace(new RegExp("\\b" + numberWord + "(?:\\s+" + numberWord + ")*\\b","g"), words => wordsNumber(words) ?? words);
  s = s.replace(/(\d)\s+x\s+(?=\d)/g,"$1*").replace(/(\d)\s*x\b/g,"$1*x");
  if (!/\d/.test(s) || !/[+\-*/^%=√]/.test(s) || (!asked && !/^[0-9x√.(+\-\s]/.test(s))) return null;
  if (!/^[\d.x+\-*/^%()=√\s]+$/.test(s) || s.length > 120) return null;
  return s;
}

class MathProblem extends Error {}
const fmt = n => Number(n.toPrecision(12)).toString();
const constant = n => [0,n];
const nonLinear = () => { throw new MathProblem("I can solve linear equations in x, but not this kind of equation yet."); };
const check = value => {
  if (value.some(n => !Number.isFinite(n) || Math.abs(n) > 1e24)) throw new MathProblem("That number is outside my calculator’s range.");
  return value;
};
function evaluate(tokens) {
  let at = 0, depth = 0;
  const peek = () => tokens[at];
  function nested(parse) {
    if (++depth > 24) throw new MathProblem("That calculation is nested too deeply.");
    try { return parse(); } finally { depth--; }
  }
  function atom() {
    const token = tokens[at++];
    if (token === "(") {
      const result = nested(sum);
      if (tokens[at++] !== ")") throw new MathProblem("Check the parentheses.");
      return result;
    }
    if (token === "x") return [1,0];
    if (!token || !/^\d|^\.\d/.test(token)) throw new MathProblem("That calculation looks incomplete.");
    return check(constant(Number(token)));
  }
  function unary() {
    const token = peek();
    if (token === "+" || token === "-" || token === "√") {
      at++;
      const value = nested(unary);
      if (token === "√") {
        if (value[0]) return nonLinear();
        if (value[1]<0) throw new MathProblem("There’s no real square root of a negative number.");
        return constant(Math.sqrt(value[1]));
      }
      return token === "-" ? value.map(n=>-n) : value;
    }
    let result = atom();
    if (peek() === "%") { at++; result = result.map(n=>n/100); }
    if (peek() === "^") {
      at++;
      const power = nested(unary);
      if (power[0] || (result[0] && ![0,1].includes(power[1]))) return nonLinear();
      if (Math.abs(power[1]) > 32) throw new MathProblem("That exponent is outside my calculator’s range.");
      return result[0] && power[1] === 1 ? result : check(constant(result[1] ** power[1]));
    }
    return result;
  }
  function product() {
    let result = unary();
    while (["*","/"].includes(peek())) {
      const op = tokens[at++], right = unary();
      if (op === "/") {
        if (right[0]) return nonLinear();
        if (!right[1]) throw new MathProblem("You can’t divide by zero.");
        result = check(result.map(n=>n/right[1]));
      } else {
        if (result[0] && right[0]) return nonLinear();
        result = check([result[0]*right[1]+right[0]*result[1],result[1]*right[1]]);
      }
    }
    return result;
  }
  function sum() {
    let result = product();
    while (["+", "-"].includes(peek())) {
      const sign = tokens[at++] === "+" ? 1 : -1, right = product();
      result = check(result.map((n,i)=>n+sign*right[i]));
    }
    return result;
  }
  const result = sum();
  if (at !== tokens.length) throw new MathProblem("Write a multiplication sign between factors and check the parentheses.");
  return result;
}
const tokensOf = s => s.match(/\d+(?:\.\d+)?|\.\d+|[x+\-*/^%()√]|\S/g) ?? [];

export function mathAnswer(question) {
  const expression = normalizeMath(question);
  if (!expression) {
    if (/^(?:solve(?: for x)?|calculate|compute|evaluate)\b/i.test(String(question ?? "").trim())) {
      return {text:"Try an arithmetic expression or an equation in x, such as 2x + 3 = 11.",label:"Calculator",kind:"CHECK THE EXPRESSION",term:false};
    }
    return null;
  }
  const equation = expression.split("=");
  const label = "Calculator";
  try {
    if (equation.length > 2) throw new MathProblem("Use at most one equals sign in a calculation.");
    const left = evaluate(tokensOf(equation[0]));
    const shown = expression.trim().replace(/\*/g,"×").replace(/\//g,"÷");
    if (equation.length === 2) {
      const right = evaluate(tokensOf(equation[1]));
      const coeff = left[0]-right[0], value = right[1]-left[1];
      const hasX = /x/.test(expression);
      if (!hasX) return { text: Math.abs(value) < 1e-12*Math.max(1, Math.abs(left[1]), Math.abs(right[1])) ? "True." : "False.", detail: `${fmt(left[1])} versus ${fmt(right[1])}.`, label };
      if (Math.abs(coeff) < 1e-14 * Math.max(Math.abs(left[0]), Math.abs(right[0]))) {
        return { text:Math.abs(value) < 1e-12*Math.max(1,Math.abs(left[1]),Math.abs(right[1])) ? "Infinitely many solutions." : "No solution.", detail:shown, label };
      }
      if (!coeff) return { text: value ? "No solution." : "Infinitely many solutions.", detail:shown, label };
      return { text:`x = ${fmt(value/coeff)}`, spoken:`x equals ${fmt(value/coeff)}.`, detail:shown, label };
    }
    if (left[0]) throw new MathProblem("To solve for x, include both sides of the equation, such as 2x + 3 = 7.");
    const answer = fmt(left[1]);
    return { text:answer, term:answer, detail:`${shown} = ${answer}`, label };
  } catch (error) {
    if (!(error instanceof MathProblem)) throw error;
    return { text:error.message, label, kind:"CHECK THE EXPRESSION", term:false };
  }
}
