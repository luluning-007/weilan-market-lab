// Recursive descent arithmetic only: no eval, functions, property access or executable code.
export function formulaValue(text,row,allowed){
 if(typeof text!=='string'||!text.trim()||text.length>240)throw Error('公式须为1–240字符');
 const tokens=text.match(/\d+(?:\.\d+)?|[A-Za-z][A-Za-z0-9]*|[()+*/-]/g)||[];
 if(tokens.join('')!==text.replace(/\s/g,''))throw Error('公式仅支持指标英文名、数字、括号与 + - * /');let pos=0;
 const calc=(a,b,op)=>a==null||b==null?null:op==='+'?a+b:op==='-'?a-b:op==='*'?a*b:b===0?null:a/b;
 function atom(){const token=tokens[pos++];if(token==='('){const v=expression();if(tokens[pos++]!==')')throw Error('公式括号不匹配');return v;}if(token==='-'||token==='+'){const v=atom();return v==null?null:token==='-'?-v:v;}if(token&&/^\d/.test(token))return Number(token);if(!token||!allowed.has(token))throw Error('公式包含未知指标：'+String(token));const v=row[token];return typeof v==='number'&&Number.isFinite(v)?v:null;}
 function product(){let v=atom();while(['*','/'].includes(tokens[pos])){const op=tokens[pos++];v=calc(v,atom(),op);}return v;}
 function expression(){let v=product();while(['+','-'].includes(tokens[pos])){const op=tokens[pos++];v=calc(v,product(),op);}return v;}
 const result=expression();if(pos!==tokens.length)throw Error('公式语法错误');return Number.isFinite(result)?result:null;
}
