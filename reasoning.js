/* Deterministic, bounded numeric reasoning. No eval or model required. */
(function(root){
 "use strict";
 const J=root.AidenSafeJS||(typeof module!=="undefined"?require("./safe-js.js"):null);
 function evalExpression(expr){
  const s=String(expr).trim().replace(/×/g,"*").replace(/÷/g,"/").replace(/−/g,"-");
  if(!s||s.length>160||!/^[0-9.()+*/\s-]+$/.test(s)||/\/\/|\/\*|\*\/|\*\*|[\r\n]/.test(s))throw Error("Use a short arithmetic expression with numbers, parentheses, +, −, × or ÷.");
  const result=J.run("function calculate(){ return "+s+"; }","calculate",[]);
  if(typeof result!=="number"||!Number.isFinite(result))throw Error("The expression did not return a finite number.");
  return {expression:s,result};
 }
 function route(q){
  const text=String(q).trim().replace(/[?!]+$/,"");let m=text.match(/^(?:calculate|compute|evaluate|what is|what's)\s+(-?\d+(?:\.\d+)?)\s*%\s+of\s+(-?\d+(?:\.\d+)?)\s*\.?$/i);
  const ans=(answer,outcome="response")=>({answer,tool:"calculation",outcome});
  if(m){try{const v=evalExpression("("+m[1]+" / 100) * "+m[2]);return ans(m[1]+"% of "+m[2]+" = "+v.result+".\nCalculation: "+m[1]+" ÷ 100 × "+m[2]+" = "+v.result+".\nComputed locally, using decimal floating-point arithmetic.")}catch(e){return ans("I could not calculate that: "+e.message,"error")}}
  m=text.match(/^(?:calculate|compute|evaluate|what is|what's)\s+([0-9.()+*/×÷−\s-]+)$/i);
  if(!m||!/[+*/×÷−-]/.test(m[1]))return null;
  try{const v=evalExpression(m[1].trim().replace(/\.$/,""));return ans(v.expression+" = "+v.result+"\nComputed locally with standard arithmetic precedence and decimal floating-point arithmetic.")}
  catch(e){return ans("I could not calculate that: "+e.message,"error")}
 }
 const core={evalExpression,route};root.AidenReasoning=core;if(typeof module!=="undefined")module.exports=core;
})(globalThis);
