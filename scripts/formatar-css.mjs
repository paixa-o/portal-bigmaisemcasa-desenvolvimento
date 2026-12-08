// Formatação conservadora: altera somente espaços entre blocos e declarações.
// Não reescreve valores, seletores, comentários ou strings.
export function formatarCss(source) {
  let depth=0, paren=0, bracket=0, start=0;
  const parts=[];
  function emit(end, delimiter) {
    const raw=source.slice(start,end);
    const value=raw.trim();
    if (/^--[-\w]+\s*:\s*$/.test(value)) {
      throw new Error('Propriedade personalizada sem valor exige revisão manual');
    }
    if(delimiter==='{'){
      parts.push('  '.repeat(depth)+value+' {');
      depth++;
    } else if(delimiter===';'){
      parts.push('  '.repeat(depth)+value+';');
    } else if(delimiter==='}'){
      if(value)parts.push('  '.repeat(depth)+value);
      if(--depth<0)throw new Error('Chave de fechamento inesperada');
      parts.push('  '.repeat(depth)+'}');
    }
    start=end+1;
  }
  for(let i=0;i<source.length;i++){
    const c=source[i];
    if(c==='\\'){i++;continue;}
    if(c==='/'&&source[i+1]==='*'){
      const end=source.indexOf('*/',i+2);
      if(end<0)throw new Error('Comentário não fechado');
      i=end+1;continue;
    }
    if(c==='"'||c==="'"){
      const quote=c;let closed=false;
      for(i++;i<source.length;i++){
        if(source[i]==='\\'){i++;continue;}
        if(source[i]===quote){closed=true;break;}
      }
      if(!closed)throw new Error('String não fechada');
      continue;
    }
    if(c==='(')paren++;
    else if(c===')')paren--;
    else if(c==='[')bracket++;
    else if(c===']')bracket--;
    if(paren<0||bracket<0)throw new Error('Delimitador inesperado');
    if(paren===0&&bracket===0&&'{;}'.includes(c))emit(i,c);
  }
  if(depth||paren||bracket)throw new Error('Delimitador não fechado');
  if(source.slice(start).trim())parts.push(source.slice(start).trim());
  return parts.join('\n')+'\n';
}
