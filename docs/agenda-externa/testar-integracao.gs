// Homologação: executar manualmente. Não instalar gatilho nesta etapa.
const AGENDA_INSTITUCIONAL = 'bigmaisecommerce@gmail.com';
const ENDPOINT_AGENDA = 'https://lnvasplogizmwksncqhs.supabase.co/functions/v1/agenda-externa-sync';

function testarIntegracaoPortal() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) throw new Error('Já existe uma sincronização em execução.');
  try {
    const secret = PropertiesService.getScriptProperties().getProperty('AGENDA_SYNC_SECRET');
    if (!secret || secret.length < 40) throw new Error('Configure AGENDA_SYNC_SECRET nas propriedades do script.');
    const headers = {'x-agenda-sync': secret};
    const resposta = (opcoes) => {
      const r = UrlFetchApp.fetch(ENDPOINT_AGENDA, {...opcoes, headers, muteHttpExceptions:true});
      if (r.getResponseCode() !== 200) throw new Error('Portal: HTTP ' + r.getResponseCode());
      return JSON.parse(r.getContentText());
    };
    const permitidos = new Set(resposta({method:'get'}).remetentes.map(e=>e.toLowerCase()));
    if (!permitidos.size) {
      console.log('Conexão aprovada. Nenhum remetente autorizado no portal. Nenhum evento enviado.');
      return;
    }
    const agora = new Date();
    const limite = new Date(agora.getTime()+90*86400000);
    const eventos = [];
    let token, paginas = 0;
    do {
      const args = {timeMin:agora.toISOString(),timeMax:limite.toISOString(),singleEvents:true,showDeleted:false,maxResults:250,fields:'nextPageToken,items(id,status,visibility,eventType,summary,organizer(email),attendees(email,self,responseStatus),start(date,dateTime),end(date,dateTime))'};
      if (token) args.pageToken=token;
      const pagina = Calendar.Events.list(AGENDA_INSTITUCIONAL,args);
      for (const ev of pagina.items || []) {
        const email = String(ev.organizer?.email || '').toLowerCase();
        if (!permitidos.has(email) || ev.status==='cancelled' || ev.visibility==='private' || ev.visibility==='confidential' || (ev.eventType && ev.eventType!=='default')) continue;
        if (!(ev.attendees || []).some(a=>(a.self || String(a.email||'').toLowerCase()===AGENDA_INSTITUCIONAL) && a.responseStatus!=='declined')) continue;
        const diaInteiro=Boolean(ev.start?.date);
        const inicio=diaInteiro?ev.start.date+'T00:00:00-03:00':ev.start?.dateTime;
        const fim=diaInteiro?ev.end?.date+'T00:00:00-03:00':ev.end?.dateTime;
        if (!ev.id || !inicio || !fim) throw new Error('Evento sem período completo. Nenhum lote enviado.');
        eventos.push({id:ev.id,organizador:email,titulo:String(ev.summary||'Compromisso').trim().slice(0,160)||'Compromisso',inicio,fim,dia_inteiro:diaInteiro});
        if(eventos.length>500) throw new Error('Limite de homologação excedido. Nenhum lote enviado.');
      }
      token=pagina.nextPageToken;
      if(++paginas>40 && token) throw new Error('Limite de páginas excedido. Nenhum lote enviado.');
    } while(token);
    const resultado=resposta({method:'post',contentType:'application/json',payload:JSON.stringify({agenda:AGENDA_INSTITUCIONAL,completo:true,eventos})});
    console.log('Conexão e importação concluídas. Remetentes autorizados: '+permitidos.size+'; importados: '+resultado.importados+'; desativados: '+resultado.desativados);
  } finally {
    lock.releaseLock();
  }
}
